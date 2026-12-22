import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import {
  generateAuthToken,
  getAppBaseUrl,
  hashAuthToken,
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
  writeAuditLog,
} from "@/lib/security";
import { verifyEmailTokenSchema, validationErrorResponse } from "@/lib/validation";

export const dynamic = "force-dynamic";

// POST /api/auth/verify-email — Confirm email using raw token
export async function POST(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const ip = getTrustedClientIp(request);
    const ipLimit = await checkRateLimit({
      key: `auth:verify-confirm:ip:${ip}`,
      limit: 15,
      windowMs: 15 * 60 * 1000,
    });
    if (!ipLimit.allowed) {
      return rateLimitExceededResponse(ipLimit.retryAfterSeconds);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = verifyEmailTokenSchema.safeParse(rawBody);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const tokenHash = hashAuthToken(parsed.data.token);
    const now = new Date();

    const outcome = await prisma.$transaction(async (tx) => {
      const record = await tx.authToken.findUnique({
        where: { tokenHash },
        include: { user: { select: { id: true, email: true, fullName: true } } },
      });

      if (!record || record.type !== "EMAIL_VERIFY") {
        return { status: "invalid" as const };
      }

      if (record.usedAt) {
        return { status: "already_used" as const, user: record.user };
      }

      if (record.expiresAt <= now) {
        return { status: "expired" as const };
      }

      const claimed = await tx.authToken.updateMany({
        where: { id: record.id, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });

      if (claimed.count !== 1) {
        return { status: "already_used" as const, user: record.user };
      }

      await tx.user.update({
        where: { id: record.userId },
        data: { emailVerified: true },
      });

      return { status: "verified" as const, user: record.user };
    });

    if (outcome.status === "invalid") {
      return NextResponse.json({ error: "Invalid verification link." }, { status: 400 });
    }
    if (outcome.status === "expired") {
      return NextResponse.json(
        { error: "This verification link has expired. Please request a new one." },
        { status: 400 }
      );
    }
    if (outcome.status === "already_used") {
      return NextResponse.json({
        success: true,
        alreadyVerified: true,
      });
    }

    await writeAuditLog({
      userId: outcome.user.id,
      action: "EMAIL_VERIFIED",
      entityType: "User",
      entityId: outcome.user.id,
      ipAddress: ip,
    });

    return NextResponse.json({
      success: true,
      fullName: outcome.user.fullName,
    });
  } catch (error) {
    return safeServerError("POST /api/auth/verify-email", error);
  }
}

// PUT /api/auth/verify-email — Resend verification email for authenticated user
export async function PUT(request: NextRequest) {
  try {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    const ip = getTrustedClientIp(request);
    const userLimit = await checkRateLimit({
      key: `auth:verify-resend:user:${user.id}`,
      limit: 3,
      windowMs: 60 * 60 * 1000,
    });
    if (!userLimit.allowed) {
      return rateLimitExceededResponse(userLimit.retryAfterSeconds);
    }

    if (user.emailVerified) {
      return NextResponse.json({
        success: true,
        alreadyVerified: true,
      });
    }

    if (!process.env.RESEND_API_KEY?.trim() && !isLocalDevOnly()) {
      return NextResponse.json(
        { error: "Email delivery service is not configured yet. Please try again later." },
        { status: 503 }
      );
    }

    const { rawToken, tokenHash } = generateAuthToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await prisma.$transaction([
      prisma.authToken.updateMany({
        where: {
          userId: user.id,
          type: "EMAIL_VERIFY",
          usedAt: null,
        },
        data: { usedAt: new Date() },
      }),
      prisma.authToken.create({
        data: {
          userId: user.id,
          tokenHash,
          type: "EMAIL_VERIFY",
          expiresAt,
        },
      }),
    ]);

    const verifyUrl = `${getAppBaseUrl(request)}/verify-email?token=${rawToken}`;
    const safeName = escapeHtml(user.fullName);
    const safeUrl = escapeHtml(verifyUrl);

    const dispatch = await sendTransactionalEmail({
      to: user.email,
      subject: "Verify your Fin-Lit email address",
      text: `Hi ${user.fullName},\n\nClick the link below to verify your Fin-Lit email address:\n${verifyUrl}\n\nExpires in 24 hours.`,
      html: `<div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#1A2130;color:#FDFFE2;border-radius:16px;">
        <h2 style="margin:0 0 12px;color:#83B4FF;">Verify your Fin-Lit account</h2>
        <p style="line-height:1.6;">Hi ${safeName}, click below to confirm your email address:</p>
        <p style="margin:24px 0;"><a href="${safeUrl}" style="display:inline-block;padding:12px 24px;background:#83B4FF;color:#1A2130;text-decoration:none;border-radius:10px;font-weight:700;">Verify Email Address</a></p>
        <p style="font-size:12px;opacity:0.75;">This link expires in 24 hours.</p>
      </div>`,
    });

    await writeAuditLog({
      userId: user.id,
      action: "EMAIL_VERIFICATION_RESENT",
      entityType: "User",
      entityId: user.id,
      details: { delivered: dispatch.delivered },
      ipAddress: ip,
    });

    return NextResponse.json({
      success: true,
      delivered: dispatch.delivered,
      ...(isLocalDevOnly() && !dispatch.delivered ? { previewUrl: verifyUrl } : {}),
    });
  } catch (error) {
    return safeServerError("PUT /api/auth/verify-email", error);
  }
}
