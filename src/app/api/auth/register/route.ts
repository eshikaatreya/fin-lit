import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { setSessionCookie, signSessionToken } from "@/lib/session";
import {
  generateAuthToken,
  getAppBaseUrl,
  sendTransactionalEmail,
} from "@/lib/email";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!fullName || fullName.length < 2) {
      return NextResponse.json(
        { error: "Please enter your full name (at least 2 characters)." },
        { status: 400 }
      );
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (!password || password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash,
        currency: "INR",
        onboardingCompleted: false,
        emailVerified: false,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        currency: true,
        onboardingCompleted: true,
        emailVerified: true,
      },
    });

    // Generate Email Verification Token (24-hour TTL)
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
      text: `Hi ${user.fullName},\n\nWelcome to Fin-Lit! Verify your email address by visiting:\n${verifyUrl}\n\nThis link expires in 24 hours.`,
      html: `<div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#1A2130;color:#FDFFE2;border-radius:16px;">
        <h2 style="margin:0 0 12px;color:#83B4FF;">Verify your Fin-Lit account</h2>
        <p style="line-height:1.6;">Hi ${user.fullName}, welcome to Fin-Lit! Click below to confirm your email address:</p>
        <p style="margin:24px 0;"><a href="${verifyUrl}" style="display:inline-block;padding:12px 24px;background:#83B4FF;color:#1A2130;text-decoration:none;border-radius:10px;font-weight:700;">Verify Email Address</a></p>
        <p style="font-size:12px;opacity:0.75;">This link expires in 24 hours.</p>
      </div>`,
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "USER_REGISTERED",
        entityType: "User",
        entityId: user.id,
        details: JSON.stringify({
          email: user.email,
          verificationEmailDelivered: dispatch.delivered,
        }),
      },
    });

    const token = await signSessionToken({ userId: user.id, email: user.email });
    const response = NextResponse.json(
      {
        success: true,
        user,
        verificationSent: dispatch.delivered,
        ...(dispatch.delivered ? {} : { verificationPreviewUrl: verifyUrl }),
      },
      { status: 201 }
    );
    setSessionCookie(response, token);

    return response;
  } catch (error: any) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Unable to create account right now. Please try again." },
      { status: 500 }
    );
  }
}
