import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  generateAuthToken,
  getAppBaseUrl,
  sendTransactionalEmail,
} from "@/lib/email";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, fullName: true },
    });

    // Always return generic success message to prevent account enumeration
    if (!user) {
      return NextResponse.json({
        success: true,
        delivered: Boolean(process.env.RESEND_API_KEY?.trim()),
        message:
          "If an account exists for that email, a password reset link has been generated.",
      });
    }

    // Invalidate existing unused reset tokens
    await prisma.authToken.updateMany({
      where: {
        userId: user.id,
        type: "PASSWORD_RESET",
        usedAt: null,
      },
      data: { usedAt: new Date() },
    });

    const { rawToken, tokenHash } = generateAuthToken();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour TTL

    await prisma.authToken.create({
      data: {
        userId: user.id,
        tokenHash,
        type: "PASSWORD_RESET",
        expiresAt,
      },
    });

    const resetUrl = `${getAppBaseUrl(request)}/reset-password?token=${rawToken}`;
    const dispatch = await sendTransactionalEmail({
      to: user.email,
      subject: "Reset your Fin-Lit password",
      text: `Hi ${user.fullName},\n\nReset your Fin-Lit password using this link (expires in 1 hour):\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
      html: `<div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#1A2130;color:#FDFFE2;border-radius:16px;">
        <h2 style="margin:0 0 12px;color:#83B4FF;">Reset your Fin-Lit password</h2>
        <p style="line-height:1.6;">Hi ${user.fullName}, we received a request to reset your password. Click below to choose a new password:</p>
        <p style="margin:24px 0;"><a href="${resetUrl}" style="display:inline-block;padding:12px 24px;background:#83B4FF;color:#1A2130;text-decoration:none;border-radius:10px;font-weight:700;">Reset Password</a></p>
        <p style="font-size:12px;opacity:0.75;">This link expires in 1 hour. If you didn't request this, ignore this email.</p>
      </div>`,
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "PASSWORD_RESET_REQUESTED",
        entityType: "User",
        entityId: user.id,
      },
    });

    return NextResponse.json({
      success: true,
      delivered: dispatch.delivered,
      message: dispatch.delivered
        ? "A password reset link has been sent to your email."
        : "Email delivery isn't configured yet (RESEND_API_KEY unset) — use the secure one-time reset link below.",
      ...(dispatch.delivered ? {} : { previewUrl: resetUrl }),
    });
  } catch (error: any) {
    console.error("Forgot password error:", error);
    return NextResponse.json(
      { error: "Unable to process password reset request." },
      { status: 500 }
    );
  }
}
