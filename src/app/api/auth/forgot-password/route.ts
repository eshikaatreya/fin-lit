import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  generateAuthToken,
  getAppBaseUrl,
  sendTransactionalEmail,
} from "@/lib/email";
import {
  assertSameOrigin,
  checkRateLimit,
  escapeHtml,
  getTrustedClientIp,
  isLocalDevOnly,
  rateLimitExceededResponse,
  safeServerError,
  verifyBotProtection,
  writeAuditLog,
} from "@/lib/security";
import { forgotPasswordSchema, validationErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";

const GENERIC_RESPONSE_MESSAGE =
  "If an account exists for that email address, a password reset link has been sent. Please check your inbox and spam folder.";

export async function POST(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const ip = getTrustedClientIp(request);

    // Distributed per-IP rate limit (5 requests / 15 min)
    const ipLimit = await checkRateLimit({
      key: `auth:forgot:ip:${ip}`,
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!ipLimit.allowed) {
      return rateLimitExceededResponse(ipLimit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = forgotPasswordSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const { email, turnstileToken, website } = parsed.data;

    const botCheck = await verifyBotProtection({
      turnstileToken,
      honeypot: website,
      ip,
    });
    if (!botCheck.ok) {
      return NextResponse.json({ error: botCheck.error }, { status: 400 });
    }

    // Per-email rate limit (3 reset tokens / hour) — Check R2.3
    const emailLimit = await checkRateLimit({
      key: `auth:forgot:email:${email}`,
      limit: 3,
      windowMs: 60 * 60 * 1000,
    });
    if (!emailLimit.allowed) {
      return rateLimitExceededResponse(emailLimit.retryAfterSeconds);
    }

    // Fail closed in production if transactional email is unconfigured (Check 2.3)
    if (!process.env.RESEND_API_KEY?.trim() && !isLocalDevOnly()) {
      console.error("[POST /api/auth/forgot-password] RESEND_API_KEY is not configured in production.");
      return NextResponse.json(
        {
          error:
            "Password reset email delivery is temporarily unavailable. Please contact support.",
        },
        { status: 503 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, fullName: true },
    });

    if (!user) {
      await writeAuditLog({
        action: "PASSWORD_RESET_UNKNOWN_EMAIL",
        entityType: "Auth",
        ipAddress: ip,
      });
      return NextResponse.json({
        success: true,
        message: GENERIC_RESPONSE_MESSAGE,
      });
    }

    const { rawToken, tokenHash } = generateAuthToken();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour TTL

    await prisma.$transaction([
      prisma.authToken.updateMany({
        where: {
          userId: user.id,
          type: "PASSWORD_RESET",
          usedAt: null,
        },
        data: { usedAt: new Date() },
      }),
      prisma.authToken.create({
        data: {
          userId: user.id,
          tokenHash,
          type: "PASSWORD_RESET",
          expiresAt,
        },
      }),
    ]);

    const resetUrl = `${getAppBaseUrl(request)}/reset-password?token=${rawToken}`;
    const safeName = escapeHtml(user.fullName);
    const safeUrl = escapeHtml(resetUrl);

    const dispatch = await sendTransactionalEmail({
      to: user.email,
      subject: "Reset your Fin-Lit password",
      text: `Hi ${user.fullName},\n\nReset your Fin-Lit password using this link (expires in 1 hour):\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
      html: `<div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#1A2130;color:#FDFFE2;border-radius:16px;">
        <h2 style="margin:0 0 12px;color:#83B4FF;">Reset your Fin-Lit password</h2>
        <p style="line-height:1.6;">Hi ${safeName}, we received a request to reset your password. Click below to choose a new password:</p>
        <p style="margin:24px 0;"><a href="${safeUrl}" style="display:inline-block;padding:12px 24px;background:#83B4FF;color:#1A2130;text-decoration:none;border-radius:10px;font-weight:700;">Reset Password</a></p>
        <p style="font-size:12px;opacity:0.75;">This link expires in 1 hour. If you didn't request this, ignore this email.</p>
      </div>`,
    });

    await writeAuditLog({
      userId: user.id,
      action: "PASSWORD_RESET_REQUESTED",
      entityType: "User",
      entityId: user.id,
      details: { delivered: dispatch.delivered },
      ipAddress: ip,
    });

    // CRITICAL FIX (Check 2.3 & 6.4): NEVER return previewUrl outside local non-Vercel dev!
    return NextResponse.json({
      success: true,
      message: GENERIC_RESPONSE_MESSAGE,
      ...(isLocalDevOnly() && !dispatch.delivered ? { previewUrl: resetUrl } : {}),
    });
  } catch (error) {
    return safeServerError("POST /api/auth/forgot-password", error);
  }
}
