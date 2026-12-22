import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import {
  clearMfaPendingCookie,
  setMfaPendingCookie,
  setSessionCookie,
  signMfaPendingToken,
  signSessionToken,
} from "@/lib/session";
import {
  assertSameOrigin,
  checkRateLimit,
  getTrustedClientIp,
  rateLimitExceededResponse,
  safeServerError,
  verifyBotProtection,
  writeAuditLog,
} from "@/lib/security";
import { loginSchema, validationErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";

// Precomputed valid bcrypt hash (cost 12) for constant-time comparison on unknown emails
const DUMMY_BCRYPT_HASH =
  "$2a$12$C6UzMDM.H6dfI/f/IKcEe.1zK8sQ9bW6C1i1c5oF7n2b7kF4w4L9m";

const LOCKOUT_TIER_1_ATTEMPTS = 5;
const LOCKOUT_TIER_1_MS = 5 * 60 * 1000; // 5 minutes
const LOCKOUT_TIER_2_ATTEMPTS = 10;
const LOCKOUT_TIER_2_MS = 30 * 60 * 1000; // 30 minutes

export async function POST(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const ip = getTrustedClientIp(request);

    // Distributed per-IP burst rate limit (mass-login defense: 15 attempts / 15 min)
    const ipLimit = await checkRateLimit({
      key: `auth:login:ip:${ip}`,
      limit: 15,
      windowMs: 15 * 60 * 1000,
    });
    if (!ipLimit.allowed) {
      await writeAuditLog({
        action: "LOGIN_RATE_LIMITED",
        entityType: "Auth",
        details: { scope: "ip" },
        ipAddress: ip,
      });
      return rateLimitExceededResponse(ipLimit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const { email, password, turnstileToken, website } = parsed.data;

    // Bot & honeypot verification
    const botCheck = await verifyBotProtection({
      turnstileToken,
      honeypot: website,
      ip,
    });
    if (!botCheck.ok) {
      return NextResponse.json({ error: botCheck.error }, { status: 400 });
    }

    // Per-account distributed rate limit (10 attempts / 15 min)
    const acctLimit = await checkRateLimit({
      key: `auth:login:acct:${email}`,
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!acctLimit.allowed) {
      return rateLimitExceededResponse(acctLimit.retryAfterSeconds);
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        fullName: true,
        passwordHash: true,
        currency: true,
        onboardingCompleted: true,
        emailVerified: true,
        sessionVersion: true,
        failedLoginAttempts: true,
        lockedUntil: true,
        twoFactorEnabled: true,
      },
    });

    if (!user || !user.passwordHash) {
      // Constant-time dummy compare to resist timing-based account enumeration
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
      await writeAuditLog({
        action: "LOGIN_FAILED",
        entityType: "Auth",
        details: { reason: "unknown_or_no_password" },
        ipAddress: ip,
      });
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    // Enforce progressive account lockout (Password Hit Limit — R2.3)
    const now = new Date();
    if (user.lockedUntil && user.lockedUntil > now) {
      const waitMinutes = Math.max(
        1,
        Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 60_000)
      );
      await writeAuditLog({
        userId: user.id,
        action: "LOGIN_BLOCKED_LOCKOUT",
        entityType: "User",
        entityId: user.id,
        details: { remainingMinutes: waitMinutes },
        ipAddress: ip,
      });
      return NextResponse.json(
        {
          error: `Account temporarily locked due to repeated failed login attempts. Try again in ${waitMinutes} minute${waitMinutes > 1 ? "s" : ""} or reset your password.`,
        },
        { status: 423 }
      );
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      const nextAttempts = user.failedLoginAttempts + 1;
      let lockedUntil: Date | null = null;
      if (nextAttempts >= LOCKOUT_TIER_2_ATTEMPTS) {
        lockedUntil = new Date(now.getTime() + LOCKOUT_TIER_2_MS);
      } else if (nextAttempts >= LOCKOUT_TIER_1_ATTEMPTS) {
        lockedUntil = new Date(now.getTime() + LOCKOUT_TIER_1_MS);
      }

      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: nextAttempts,
          lockedUntil,
        },
      });

      await writeAuditLog({
        userId: user.id,
        action: "LOGIN_FAILED",
        entityType: "User",
        entityId: user.id,
        details: {
          attemptCount: nextAttempts,
          locked: Boolean(lockedUntil),
        },
        ipAddress: ip,
      });

      if (lockedUntil) {
        const mins = Math.ceil((lockedUntil.getTime() - now.getTime()) / 60_000);
        return NextResponse.json(
          {
            error: `Too many failed password attempts. Your account is locked for ${mins} minutes.`,
          },
          { status: 423 }
        );
      }

      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    // Reset failed login counter on password success
    if (user.failedLoginAttempts > 0 || user.lockedUntil) {
      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
    }

    // Step 2 Challenge if Two-Factor Authentication is enabled (R2.4)
    if (user.twoFactorEnabled) {
      const mfaToken = await signMfaPendingToken({
        userId: user.id,
        email: user.email,
        sv: user.sessionVersion,
      });
      await writeAuditLog({
        userId: user.id,
        action: "LOGIN_2FA_CHALLENGE_ISSUED",
        entityType: "User",
        entityId: user.id,
        ipAddress: ip,
      });
      const response = NextResponse.json({
        success: true,
        requiresTwoFactor: true,
        message: "Enter the 6-digit code from your authenticator app (or a recovery code).",
      });
      setMfaPendingCookie(response, mfaToken);
      return response;
    }

    await writeAuditLog({
      userId: user.id,
      action: "USER_LOGIN",
      entityType: "User",
      entityId: user.id,
      ipAddress: ip,
    });

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      sv: user.sessionVersion,
    });
    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        currency: user.currency,
        onboardingCompleted: user.onboardingCompleted,
        emailVerified: user.emailVerified,
        twoFactorEnabled: user.twoFactorEnabled,
      },
    });
    clearMfaPendingCookie(response);
    setSessionCookie(response, token);

    return response;
  } catch (error) {
    return safeServerError("POST /api/auth/login", error);
  }
}
