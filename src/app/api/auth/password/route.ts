import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import { setSessionCookie, signSessionToken } from "@/lib/session";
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
  verifyTotpCode,
} from "@/lib/totp";
import { changePasswordSchema, validationErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function PUT(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const activeUser = await getActiveUser(request);
    if (!activeUser) return unauthorizedResponse();

    const ip = getTrustedClientIp(request);
    const limit = await checkRateLimit({
      key: `auth:password:user:${activeUser.id}`,
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitExceededResponse(limit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = changePasswordSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const { currentPassword, newPassword, twoFactorCode } = parsed.data;

    const dbUser = await prisma.user.findUnique({
      where: { id: activeUser.id },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        sessionVersion: true,
        failedLoginAttempts: true,
        lockedUntil: true,
        twoFactorEnabled: true,
        twoFactorSecretEnc: true,
        twoFactorBackupHashes: true,
      },
    });

    if (!dbUser || !dbUser.passwordHash) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    if (dbUser.lockedUntil && dbUser.lockedUntil > new Date()) {
      return NextResponse.json(
        { error: "Account is temporarily locked due to repeated failed attempts. Try again shortly." },
        { status: 423 }
      );
    }

    const valid = await bcrypt.compare(currentPassword, dbUser.passwordHash);
    if (!valid) {
      const nextAttempts = dbUser.failedLoginAttempts + 1;
      const lockedUntil =
        nextAttempts >= 5 ? new Date(Date.now() + 10 * 60 * 1000) : null;
      await prisma.user.update({
        where: { id: activeUser.id },
        data: { failedLoginAttempts: nextAttempts, lockedUntil },
      });
      await writeAuditLog({
        userId: activeUser.id,
        action: "PASSWORD_CHANGE_FAILED",
        entityType: "User",
        entityId: activeUser.id,
        details: { attemptCount: nextAttempts },
        ipAddress: ip,
      });
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 401 }
      );
    }

    // Step-up 2FA check when enabled (Check R2.4)
    let updatedBackupHashes: string | undefined;
    if (dbUser.twoFactorEnabled && dbUser.twoFactorSecretEnc) {
      if (!twoFactorCode) {
        return NextResponse.json(
          {
            error: "Enter your 6-digit 2FA authenticator code (or recovery code) to change your password.",
            requiresTwoFactor: true,
          },
          { status: 403 }
        );
      }
      const plainSecret = decryptTotpSecret(dbUser.twoFactorSecretEnc);
      const totpOk = verifyTotpCode(plainSecret, twoFactorCode);
      if (!totpOk) {
        const backup = consumeBackupCode(twoFactorCode, dbUser.twoFactorBackupHashes);
        if (!backup.matched) {
          return NextResponse.json(
            { error: "Invalid 2FA verification code." },
            { status: 401 }
          );
        }
        updatedBackupHashes = backup.remainingJson;
      }
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    const updatedUser = await prisma.user.update({
      where: { id: activeUser.id },
      data: {
        passwordHash: newHash,
        sessionVersion: { increment: 1 },
        failedLoginAttempts: 0,
        lockedUntil: null,
        ...(updatedBackupHashes !== undefined
          ? { twoFactorBackupHashes: updatedBackupHashes }
          : {}),
      },
      select: { id: true, email: true, sessionVersion: true },
    });

    await writeAuditLog({
      userId: activeUser.id,
      action: "PASSWORD_CHANGED",
      entityType: "User",
      entityId: activeUser.id,
      details: { otherSessionsRevoked: true },
      ipAddress: ip,
    });

    // Re-issue session cookie with new sessionVersion so current device stays logged in while others are revoked
    const freshToken = await signSessionToken({
      userId: updatedUser.id,
      email: updatedUser.email,
      sv: updatedUser.sessionVersion,
    });
    const response = NextResponse.json({
      success: true,
      message: "Password updated and all other active sessions signed out.",
    });
    setSessionCookie(response, freshToken);
    return response;
  } catch (error) {
    return safeServerError("PUT /api/auth/password", error);
  }
}
