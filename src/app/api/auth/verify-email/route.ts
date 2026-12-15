import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getActiveUser, unauthorizedResponse } from "@/lib/auth-helper";
import {
  generateAuthToken,
  getAppBaseUrl,
  hashAuthToken,
  sendTransactionalEmail,
} from "@/lib/email";

export const dynamic = "force-dynamic";

// POST /api/auth/verify-email — Confirm email using raw token
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const rawToken = typeof body.token === "string" ? body.token.trim() : "";

    if (!rawToken) {
      return NextResponse.json(
        { error: "Verification token is missing." },
        { status: 400 }
      );
    }

    const tokenHash = hashAuthToken(rawToken);
    const record = await prisma.authToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, email: true, fullName: true } } },
    });

    if (!record || record.type !== "EMAIL_VERIFY") {
      return NextResponse.json(
        { error: "Invalid verification link." },
        { status: 400 }
      );
    }

    if (record.usedAt) {
      return NextResponse.json({
        success: true,
        alreadyVerified: true,
        email: record.user.email,
      });
    }

    if (record.expiresAt < new Date()) {
      return NextResponse.json(
        { error: "This verification link has expired. Please request a new one." },
        { status: 400 }
      );
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { emailVerified: true },
      }),
      prisma.authToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      prisma.auditLog.create({
        data: {
          userId: record.userId,
          action: "EMAIL_VERIFIED",
          entityType: "User",
          entityId: record.userId,
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      email: record.user.email,
      fullName: record.user.fullName,
    });
  } catch (error: any) {
    console.error("Verify email error:", error);
    return NextResponse.json(
      { error: "Failed to verify email address." },
      { status: 500 }
    );
  }
}

// PUT /api/auth/verify-email — Resend verification email for authenticated user
export async function PUT(request: NextRequest) {
  try {
    const user = await getActiveUser(request);
    if (!user) return unauthorizedResponse();

    if (user.emailVerified) {
      return NextResponse.json({
        success: true,
        alreadyVerified: true,
      });
    }

    // Invalidate older unused verify tokens for this user
    await prisma.authToken.updateMany({
      where: {
        userId: user.id,
        type: "EMAIL_VERIFY",
        usedAt: null,
      },
      data: { usedAt: new Date() },
    });

    const { rawToken, tokenHash } = generateAuthToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await prisma.authToken.create({
      data: {
        userId: user.id,
        tokenHash,
        type: "EMAIL_VERIFY",
        expiresAt,
      },
    });

    const verifyUrl = `${getAppBaseUrl(request)}/verify-email?token=${rawToken}`;
    const dispatch = await sendTransactionalEmail({
      to: user.email,
      subject: "Verify your Fin-Lit email address",
      text: `Hi ${user.fullName},\n\nClick the link below to verify your Fin-Lit email address:\n${verifyUrl}\n\nExpires in 24 hours.`,
      html: `<div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#1A2130;color:#FDFFE2;border-radius:16px;">
        <h2 style="margin:0 0 12px;color:#83B4FF;">Verify your Fin-Lit account</h2>
        <p style="line-height:1.6;">Hi ${user.fullName}, click below to confirm your email address:</p>
        <p style="margin:24px 0;"><a href="${verifyUrl}" style="display:inline-block;padding:12px 24px;background:#83B4FF;color:#1A2130;text-decoration:none;border-radius:10px;font-weight:700;">Verify Email Address</a></p>
        <p style="font-size:12px;opacity:0.75;">This link expires in 24 hours.</p>
      </div>`,
    });

    return NextResponse.json({
      success: true,
      delivered: dispatch.delivered,
      ...(dispatch.delivered ? {} : { previewUrl: verifyUrl }),
    });
  } catch (error: any) {
    console.error("Resend verify error:", error);
    return NextResponse.json(
      { error: "Unable to send verification link." },
      { status: 500 }
    );
  }
}
