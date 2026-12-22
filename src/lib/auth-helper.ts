// Fin-Lit Strict Authenticated Session Resolution Helper
// Enforces JWT HS256 signature verification, DB existence, and sessionVersion revocation (Check 2.1, 2.5).

import { NextRequest, NextResponse } from "next/server";
import prisma from "./prisma";
import { SESSION_COOKIE_NAME, verifySessionToken } from "./session";

export const SAFE_USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  age: true,
  mobileNumber: true,
  currency: true,
  financialExperience: true,
  onboardingCompleted: true,
  emailVerified: true,
  sessionVersion: true,
  twoFactorEnabled: true,
  createdAt: true,
  updatedAt: true,
  userProfile: true,
  financialProfile: true,
} as const;

export async function getActiveUser(request?: NextRequest) {
  if (!request) return null;

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const session = await verifySessionToken(token);
  if (!session?.userId) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: SAFE_USER_SELECT,
  });

  if (!user) return null;

  // Enforce server-side session revocation via User.sessionVersion
  if (session.sv !== user.sessionVersion) {
    return null;
  }

  return user;
}

export function unauthorizedResponse() {
  return NextResponse.json(
    { error: "Authentication required. Please sign in to continue." },
    { status: 401 }
  );
}

export function emailVerificationRequiredResponse() {
  return NextResponse.json(
    { error: "Please verify your email address before performing this action." },
    { status: 403 }
  );
}
