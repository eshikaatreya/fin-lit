import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";
import DashboardView from "@/components/dashboard/DashboardView";
import LandingExperience from "@/components/landing/LandingExperience";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (!session) {
    return <LandingExperience />;
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, onboardingCompleted: true, sessionVersion: true },
  });

  if (!user || user.sessionVersion !== session.sv) {
    return <LandingExperience />;
  }

  // First-time users are routed through Onboarding Wizard before entering the dashboard
  if (!user.onboardingCompleted) {
    redirect("/onboarding");
  }

  return <DashboardView />;
}
