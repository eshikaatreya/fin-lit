// Fin-Lit Strict Authenticated Session Resolution Helper
import { NextRequest, NextResponse } from "next/server";
import prisma from "./prisma";
import { SESSION_COOKIE_NAME, verifySessionToken } from "./session";

export async function getActiveUser(request?: NextRequest) {
  if (!request) return null;

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const session = await verifySessionToken(token);
  if (!session?.userId) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      email: true,
      fullName: true,
      age: true,
      mobileNumber: true,
      currency: true,
      financialExperience: true,
      onboardingCompleted: true,
      emailVerified: true,
      createdAt: true,
      updatedAt: true,
      userProfile: true,
      financialProfile: true,
    },
  });

  return user;
}

export function unauthorizedResponse() {
  return NextResponse.json(
    { error: "Authentication required. Please sign in to continue." },
    { status: 401 }
  );
}
