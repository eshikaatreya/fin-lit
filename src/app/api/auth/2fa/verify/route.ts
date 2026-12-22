import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import {
  clearMfaPendingCookie,
  MFA_COOKIE_NAME,
  setSessionCookie,
  signSessionToken,
  verifyMfaPendingToken,
} from "@/lib/session";
import {
  assertSameOrigin,
  checkRateLimit,
  getTrustedClientIp,
  rateLimitExceededResponse,
  safeServerError,
  writeAuditLog,
} from "@/lib/security";
import {
  consumeBackupCode,
  decryptTotpSecret,
  generateBackupCodes,
  verifyTotpCode,
} from "@/lib/totp";
import { twoFactorVerifySchema, validationErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";

// POST /api/auth/2fa/verify — Activate 2FA (mode: "enable") OR complete login challenge (mode: "login")
export async function POST(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const ip = getTrustedClientIp(request);
    const ipLimit = await checkRateLimit({
      key: `auth:2fa-verify:ip:${ip}`,
      limit: 15,
      windowMs: 15 * 60 * 1000,
    });
    if (!ipLimit.allowed) {
      return rateLimitExceededResponse(ipLimit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = twoFactorVerifySchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const { code, mode } = parsed.data;
    const mfaCookie = request.cookies.get(MFA_COOKIE_NAME)?.value;

    // Mode 1: Completing Login 2FA Challenge via pending cookie
    if (mode === "login" || (!mode && mfaCookie)) {
      if (!mfaCookie) {
        return NextResponse.json(
          { error: "Two-factor challenge expired. Please sign in again." },
          { status: 401 }
        );
      }

      const pending = await verifyMfaPendingToken(mfaCookie);
      if (!pending) {
        const res = NextResponse.json(
          { error: "Two-factor challenge expired. Please sign in again." },
          { status: 401 }
        );
        clearMfaPendingCookie(res);
        return res;
      }

      const acctLimit = await checkRateLimit({
        key: `auth:2fa-login:user:${pending.userId}`,
        limit: 8,
        windowMs: 15 * 60 * 1000,
      });
      if (!acctLimit.allowed) {
        return rateLimitExceededResponse(acctLimit.retryAfterSeconds);
      }

      const dbUser = await prisma.user.findUnique({
        where: { id: pending.userId },
        select: {
          id: true,
          email: true,
          fullName: true,
          currency: true,
          onboardingCompleted: true,
          emailVerified: true,
          sessionVersion: true,
          twoFactorEnabled: true,
          twoFactorSecretEnc: true,
          twoFactorBackupHashes: true,
        },
      });

      if (
        !dbUser ||
        dbUser.sessionVersion !== pending.sv ||
        !dbUser.twoFactorEnabled ||
        !dbUser.twoFactorSecretEnc
      ) {
        const res = NextResponse.json(
          { error: "Two-factor session invalid. Please sign in again." },
          { status: 401 }
        );
        clearMfaPendingCookie(res);
        return res;
      }

      const plainSecret = decryptTotpSecret(dbUser.twoFactorSecretEnc);
      const totpValid = verifyTotpCode(plainSecret, code);
      let usedBackup = false;

      if (!totpValid) {
        const backup = consumeBackupCode(code, dbUser.twoFactorBackupHashes);
        if (!backup.matched) {
          await writeAuditLog({
            userId: dbUser.id,
            action: "LOGIN_2FA_FAILED",
            entityType: "User",
            entityId: dbUser.id,
            ipAddress: ip,
          });
          return NextResponse.json(
            { error: "Invalid 6-digit authenticator code or recovery code." },
            { status: 401 }
          );
        }
        usedBackup = true;
        await prisma.user.update({
          where: { id: dbUser.id },
          data: { twoFactorBackupHashes: backup.remainingJson },
        });
      }

      await writeAuditLog({
        userId: dbUser.id,
        action: "USER_LOGIN_2FA",
        entityType: "User",
        entityId: dbUser.id,
        details: { method: usedBackup ? "backup_code" : "totp" },
        ipAddress: ip,
      });

      const sessionToken = await signSessionToken({
        userId: dbUser.id,
        email: dbUser.email,
        sv: dbUser.sessionVersion,
      });

      const response = NextResponse.json({
        success: true,
        usedBackupCode: usedBackup,
        user: {
          id: dbUser.id,
          email: dbUser.email,
          fullName: dbUser.fullName,
          currency: dbUser.currency,
          onboardingCompleted: dbUser.onboardingCompleted,
          emailVerified: dbUser.emailVerified,
          twoFactorEnabled: true,
        },
      });
      clearMfaPendingCookie(response);
      setSessionCookie(response, sessionToken);
      return response;
    }

    // Mode 2: Confirming and enabling 2FA for authenticated user
    const activeUser = await getActiveUser(request);
    if (!activeUser) return unauthorizedResponse();

    const dbUser = await prisma.user.findUnique({
      where: { id: activeUser.id },
      select: {
        id: true,
        email: true,
        twoFactorEnabled: true,
        twoFactorSecretEnc: true,
      },
    });

    if (!dbUser || !dbUser.twoFactorSecretEnc) {
      return NextResponse.json(
        { error: "Please start 2FA setup first." },
        { status: 400 }
      );
    }

    const plainSecret = decryptTotpSecret(dbUser.twoFactorSecretEnc);
    if (!verifyTotpCode(plainSecret, code)) {
      return NextResponse.json(
        { error: "Invalid 6-digit verification code. Check your authenticator app clock and retry." },
        { status: 400 }
      );
    }

    const { plainCodes, hashedCodes } = generateBackupCodes(8);

    const updated = await prisma.user.update({
      where: { id: activeUser.id },
      data: {
        twoFactorEnabled: true,
        twoFactorBackupHashes: JSON.stringify(hashedCodes),
        sessionVersion: { increment: 1 },
      },
      select: { id: true, email: true, sessionVersion: true },
    });

    await writeAuditLog({
      userId: activeUser.id,
      action: "TWO_FACTOR_ENABLED",
      entityType: "User",
      entityId: activeUser.id,
      ipAddress: ip,
    });

    const freshToken = await signSessionToken({
      userId: updated.id,
      email: updated.email,
      sv: updated.sessionVersion,
    });

    const response = NextResponse.json({
      success: true,
      twoFactorEnabled: true,
      backupCodes: plainCodes,
      message:
        "Two-factor authentication is now enabled. Save these 8 single-use recovery codes in a safe place—they will not be shown again.",
    });
    setSessionCookie(response, freshToken);
    return response;
  } catch (error) {
    return safeServerError("POST /api/auth/2fa/verify", error);
  }
}
