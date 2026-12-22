import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import {
  assertSameOrigin,
  checkRateLimit,
  getTrustedClientIp,
  rateLimitExceededResponse,
  safeServerError,
  writeAuditLog,
} from "@/lib/security";
import {
  buildOtpAuthUri,
  encryptTotpSecret,
  generateTotpSecret,
} from "@/lib/totp";
import { twoFactorSetupSchema, validationErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";

// POST /api/auth/2fa/setup — Generate an encrypted TOTP secret for authenticator enrollment (R2.4)
export async function POST(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const ip = getTrustedClientIp(request);
    const limit = await checkRateLimit({
      key: `auth:2fa-setup:user:${user.id}`,
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitExceededResponse(limit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = twoFactorSetupSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { id: true, email: true, passwordHash: true, twoFactorEnabled: true },
    });

    if (!dbUser || !dbUser.passwordHash) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    if (dbUser.twoFactorEnabled) {
      return NextResponse.json(
        { error: "Two-factor authentication is already enabled on this account." },
        { status: 400 }
      );
    }

    const validPassword = await bcrypt.compare(
      parsed.data.password,
      dbUser.passwordHash
    );
    if (!validPassword) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 401 }
      );
    }

    const secret = generateTotpSecret();
    const secretEnc = encryptTotpSecret(secret);
    const otpauthUri = buildOtpAuthUri(dbUser.email, secret);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        twoFactorSecretEnc: secretEnc,
        twoFactorEnabled: false,
      },
    });

    await writeAuditLog({
      userId: user.id,
      action: "TWO_FACTOR_SETUP_INITIATED",
      entityType: "User",
      entityId: user.id,
      ipAddress: ip,
    });

    return NextResponse.json({
      success: true,
      secret,
      otpauthUri,
      message:
        "Add this key to Google Authenticator, Authy, or 1Password, then enter the 6-digit code to activate 2FA.",
    });
  } catch (error) {
    return safeServerError("POST /api/auth/2fa/setup", error);
  }
}
