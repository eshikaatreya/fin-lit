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
import { twoFactorDisableSchema, validationErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";

// POST /api/auth/2fa/disable — Disable 2FA after password + TOTP/backup code confirmation
export async function POST(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const activeUser = await getActiveUser(request);
    if (!activeUser) return unauthorizedResponse();

    const ip = getTrustedClientIp(request);
    const limit = await checkRateLimit({
      key: `auth:2fa-disable:user:${activeUser.id}`,
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitExceededResponse(limit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = twoFactorDisableSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const { password, code } = parsed.data;

    const dbUser = await prisma.user.findUnique({
      where: { id: activeUser.id },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        twoFactorEnabled: true,
        twoFactorSecretEnc: true,
        twoFactorBackupHashes: true,
      },
    });

    if (!dbUser || !dbUser.passwordHash || !dbUser.twoFactorEnabled || !dbUser.twoFactorSecretEnc) {
      return NextResponse.json(
        { error: "Two-factor authentication is not active on this account." },
        { status: 400 }
      );
    }

    const validPassword = await bcrypt.compare(password, dbUser.passwordHash);
    if (!validPassword) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 401 }
      );
    }

    const plainSecret = decryptTotpSecret(dbUser.twoFactorSecretEnc);
    const totpValid = verifyTotpCode(plainSecret, code);
    if (!totpValid) {
      const backup = consumeBackupCode(code, dbUser.twoFactorBackupHashes);
      if (!backup.matched) {
        return NextResponse.json(
          { error: "Invalid 2FA authenticator or recovery code." },
          { status: 401 }
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id: activeUser.id },
      data: {
        twoFactorEnabled: false,
        twoFactorSecretEnc: null,
        twoFactorBackupHashes: null,
        sessionVersion: { increment: 1 },
      },
      select: { id: true, email: true, sessionVersion: true },
    });

    await writeAuditLog({
      userId: activeUser.id,
      action: "TWO_FACTOR_DISABLED",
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
      twoFactorEnabled: false,
      message: "Two-factor authentication has been disabled.",
    });
    setSessionCookie(response, freshToken);
    return response;
  } catch (error) {
    return safeServerError("POST /api/auth/2fa/disable", error);
  }
}
