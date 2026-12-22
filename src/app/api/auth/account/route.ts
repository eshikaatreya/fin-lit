import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import { clearMfaPendingCookie, clearSessionCookie } from "@/lib/session";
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
import { deleteAccountSchema, validationErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function DELETE(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const activeUser = await getActiveUser(request);
    if (!activeUser) return unauthorizedResponse();

    const ip = getTrustedClientIp(request);
    const limit = await checkRateLimit({
      key: `auth:delete-account:user:${activeUser.id}`,
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitExceededResponse(limit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = deleteAccountSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const { password, twoFactorCode } = parsed.data;

    const dbUser = await prisma.user.findUnique({
      where: { id: activeUser.id },
      select: {
        id: true,
        passwordHash: true,
        failedLoginAttempts: true,
        lockedUntil: true,
        twoFactorEnabled: true,
        twoFactorSecretEnc: true,
        twoFactorBackupHashes: true,
      },
    });

    if (!dbUser) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    if (dbUser.lockedUntil && dbUser.lockedUntil > new Date()) {
      return NextResponse.json(
        { error: "Account temporarily locked due to repeated failed attempts." },
        { status: 423 }
      );
    }

    if (dbUser.passwordHash) {
      const valid = await bcrypt.compare(password, dbUser.passwordHash);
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
          action: "ACCOUNT_DELETE_FAILED",
          entityType: "User",
          entityId: activeUser.id,
          details: { attemptCount: nextAttempts },
          ipAddress: ip,
        });
        return NextResponse.json(
          { error: "Incorrect password. Account was not deleted." },
          { status: 401 }
        );
      }
    }

    // Step-up 2FA check when enabled (Check R2.4)
    if (dbUser.twoFactorEnabled && dbUser.twoFactorSecretEnc) {
      if (!twoFactorCode) {
        return NextResponse.json(
          {
            error: "Enter your 6-digit 2FA authenticator code (or recovery code) to delete your account.",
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
      }
    }

    // Full erasure inside atomic transaction:
    // 1. Scrub PII from user's historical AuditLogs (Check 12.3 — no orphaned emails)
    // 2. Delete Transactions & custom categories (Transaction -> Category Restrict)
    // 3. Cascade delete User and all dependent financial models
    // 4. Write anonymized deletion audit event (no PII)
    await prisma.$transaction([
      prisma.auditLog.deleteMany({ where: { userId: activeUser.id } }),
      prisma.transaction.deleteMany({ where: { userId: activeUser.id } }),
      prisma.transactionCategory.deleteMany({ where: { userId: activeUser.id } }),
      prisma.user.delete({ where: { id: activeUser.id } }),
      prisma.auditLog.create({
        data: {
          userId: null,
          action: "ACCOUNT_DELETED",
          entityType: "User",
          entityId: null,
          details: JSON.stringify({ erased: true }),
          ipAddress: ip,
        },
      }),
    ]);

    const response = NextResponse.json({ success: true });
    clearSessionCookie(response);
    clearMfaPendingCookie(response);
    return response;
  } catch (error) {
    return safeServerError("DELETE /api/auth/account", error);
  }
}
