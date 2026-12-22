"use client";

import React from "react";
import { usePathname } from "next/navigation";
import MotionShellProvider, {
  useMotionShell,
} from "@/components/providers/MotionShellProvider";
import Navbar from "@/components/layout/Navbar";
import Sidebar from "@/components/layout/Sidebar";

const AUTH_PATHS = [
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/onboarding",
];

const LEGAL_PATHS = ["/privacy", "/terms"];

interface AppShellProps {
  initialAuthenticated: boolean;
  children: React.ReactNode;
}

function WorkspaceMain({
  children,
  showContentWipe,
}: {
  children: React.ReactNode;
  showContentWipe: boolean;
}) {
  const pathname = usePathname();
  const { routePhase, wipePhase, targetLabel } = useMotionShell();

  const wipeClass =
    wipePhase === "entering"
      ? "is-entering"
      : wipePhase === "holding"
      ? "is-holding"
      : wipePhase === "leaving"
      ? "is-leaving"
      : "";

  return (
    <>
      {showContentWipe && (
        <div className={`ns-content-wipe ${wipeClass}`} aria-hidden="true">
          <div className="ns-wipe-panel">
            <span className="ns-wipe-edge ns-wipe-edge-left" />
            <span className="ns-wipe-edge ns-wipe-edge-right" />
            <div className="ns-wipe-label">
              <span className="ns-logo-dot w-3 h-3 rounded-full shrink-0" />
              <div className="text-left leading-tight">
                <div className="ns-wipe-eyebrow">FIN-LIT</div>
                <div className="ns-wipe-title">{targetLabel}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 pb-24 lg:pb-10 px-4 sm:px-6 lg:px-8 pt-6 max-w-7xl mx-auto w-full">
        <div
          key={pathname}
          className={routePhase === "entering" ? "ns-route-entering" : "ns-route-idle"}
        >
          {children}
        </div>
      </main>
    </>
  );
}

export default function AppShell({ initialAuthenticated, children }: AppShellProps) {
  const pathname = usePathname();
  const isPublicLanding = !initialAuthenticated && pathname === "/";
  const isAuthPage = AUTH_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
  const isPublicLegal =
    !initialAuthenticated &&
    LEGAL_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const hideWorkspaceChrome = isAuthPage || isPublicLegal;

  return (
    <MotionShellProvider
      showAppAmbient={!isPublicLanding}
      defaultTransition={isPublicLanding || hideWorkspaceChrome ? "curtain" : "content"}
    >
      {isPublicLanding ? (
        <>{children}</>
      ) : (
        <div className="flex min-h-screen flex-col">
          <Navbar authenticated={initialAuthenticated} />
          <div className="flex flex-1">
            <Sidebar authenticated={initialAuthenticated} />
            <WorkspaceMain showContentWipe={!hideWorkspaceChrome}>
              {children}
            </WorkspaceMain>
          </div>
        </div>
      )}
    </MotionShellProvider>
  );
}
