import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { hashAuthToken } from "@/lib/email";
import {
  assertSameOrigin,
  checkRateLimit,
  getTrustedClientIp,
  rateLimitExceededResponse,
  safeServerError,
  writeAuditLog,
} from "@/lib/security";
import { resetPasswordSchema, validationErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const ip = getTrustedClientIp(request);
    const ipLimit = await checkRateLimit({
      key: `auth:reset:ip:${ip}`,
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!ipLimit.allowed) {
      return rateLimitExceededResponse(ipLimit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = resetPasswordSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const rawToken = parsed.data.token;
    const newPassword = parsed.data.newPassword || parsed.data.password!;

    const tokenHash = hashAuthToken(rawToken);
    const now = new Date();
    const passwordHash = await bcrypt.hash(newPassword, 12);

    // Atomic single-use token consumption + sessionVersion revocation (Check 2.3, 2.5, 5.6)
    const consumedUserId = await prisma.$transaction(async (tx) => {
      const record = await tx.authToken.findUnique({
        where: { tokenHash },
      });

      if (!record || record.type !== "PASSWORD_RESET") {
        return null;
      }

      const claimed = await tx.authToken.updateMany({
        where: {
          id: record.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });

      if (claimed.count !== 1) {
        return null;
      }

      await tx.user.update({
        where: { id: record.userId },
        data: {
          passwordHash,
          emailVerified: true,
          sessionVersion: { increment: 1 },
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });

      return record.userId;
    });

    if (!consumedUserId) {
      await writeAuditLog({
        action: "PASSWORD_RESET_INVALID_TOKEN",
        entityType: "Auth",
        ipAddress: ip,
      });
      return NextResponse.json(
        { error: "This password reset link is invalid, expired, or has already been used." },
        { status: 400 }
      );
    }

    await writeAuditLog({
      userId: consumedUserId,
      action: "PASSWORD_RESET_COMPLETED",
      entityType: "User",
      entityId: consumedUserId,
      details: { sessionsRevoked: true },
      ipAddress: ip,
    });

    return NextResponse.json({
      success: true,
      message: "Password reset successful. All previous sessions have been signed out. You can now sign in with your new password.",
    });
  } catch (error) {
    return safeServerError("POST /api/auth/reset-password", error);
  }
}
