import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { setSessionCookie, signSessionToken } from "@/lib/session";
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
import { registerSchema, validationErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const ip = getTrustedClientIp(request);

    // Distributed per-IP signup rate limit (5 signups / hour)
    const ipLimit = await checkRateLimit({
      key: `auth:register:ip:${ip}`,
      limit: 5,
      windowMs: 60 * 60 * 1000,
    });
    if (!ipLimit.allowed) {
      return rateLimitExceededResponse(ipLimit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = registerSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const { fullName, email, password, turnstileToken, website } = parsed.data;

    const botCheck = await verifyBotProtection({
      turnstileToken,
      honeypot: website,
      ip,
    });
    if (!botCheck.ok) {
      return NextResponse.json({ error: botCheck.error }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      // Uniform non-enumerating status & message (Check 2.3)
      await bcrypt.hash(password, 12);
      await writeAuditLog({
        action: "REGISTER_DUPLICATE_ATTEMPT",
        entityType: "Auth",
        ipAddress: ip,
      });
      return NextResponse.json(
        {
          error:
            "Unable to register with these details. If you already have an account, please sign in or reset your password.",
        },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const { rawToken, tokenHash } = generateAuthToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          fullName,
          email,
          passwordHash,
          currency: "INR",
          onboardingCompleted: false,
          emailVerified: false,
          sessionVersion: 1,
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          currency: true,
          onboardingCompleted: true,
          emailVerified: true,
          sessionVersion: true,
        },
      });

      await tx.authToken.create({
        data: {
          userId: created.id,
          tokenHash,
          type: "EMAIL_VERIFY",
          expiresAt,
        },
      });

      return created;
    });

    const verifyUrl = `${getAppBaseUrl(request)}/verify-email?token=${rawToken}`;
    const safeName = escapeHtml(user.fullName);
    const safeUrl = escapeHtml(verifyUrl);

    const dispatch = await sendTransactionalEmail({
      to: user.email,
      subject: "Verify your Fin-Lit email address",
      text: `Hi ${user.fullName},\n\nWelcome to Fin-Lit! Verify your email address by visiting:\n${verifyUrl}\n\nThis link expires in 24 hours.`,
      html: `<div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#1A2130;color:#FDFFE2;border-radius:16px;">
        <h2 style="margin:0 0 12px;color:#83B4FF;">Verify your Fin-Lit account</h2>
        <p style="line-height:1.6;">Hi ${safeName}, welcome to Fin-Lit! Click below to confirm your email address:</p>
        <p style="margin:24px 0;"><a href="${safeUrl}" style="display:inline-block;padding:12px 24px;background:#83B4FF;color:#1A2130;text-decoration:none;border-radius:10px;font-weight:700;">Verify Email Address</a></p>
        <p style="font-size:12px;opacity:0.75;">This link expires in 24 hours.</p>
      </div>`,
    });

    // Never store user.email PII in AuditLog.details (Checks 1.4, 10.5, 12.3)
    await writeAuditLog({
      userId: user.id,
      action: "USER_REGISTERED",
      entityType: "User",
      entityId: user.id,
      details: { verificationEmailDelivered: dispatch.delivered },
      ipAddress: ip,
    });

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      sv: user.sessionVersion,
    });
    const response = NextResponse.json(
      {
        success: true,
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          currency: user.currency,
          onboardingCompleted: user.onboardingCompleted,
          emailVerified: user.emailVerified,
        },
        verificationSent: dispatch.delivered,
        // Strictly local non-Vercel dev only; NEVER expose token URLs in Preview/Prod (Check 2.3, 6.4)
        ...(isLocalDevOnly() && !dispatch.delivered
          ? { verificationPreviewUrl: verifyUrl }
          : {}),
      },
      { status: 201 }
    );
    setSessionCookie(response, token);

    return response;
  } catch (error) {
    return safeServerError("POST /api/auth/register", error);
  }
}
