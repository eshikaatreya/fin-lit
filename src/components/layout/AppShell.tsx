"use client";

import React from "react";
import { usePathname } from "next/navigation";
import MotionShellProvider from "@/components/providers/MotionShellProvider";
import Navbar from "@/components/layout/Navbar";
import Sidebar from "@/components/layout/Sidebar";

interface AppShellProps {
  initialAuthenticated: boolean;
  children: React.ReactNode;
}

export default function AppShell({ initialAuthenticated, children }: AppShellProps) {
  const pathname = usePathname();
  const isPublicLanding = !initialAuthenticated && pathname === "/";

  return (
    <MotionShellProvider showAppAmbient={!isPublicLanding}>
      {isPublicLanding ? (
        <>{children}</>
      ) : (
        <div className="flex min-h-screen flex-col">
          <Navbar />
          <div className="flex flex-1">
            <Sidebar />
            <main className="flex-1 pb-24 lg:pb-10 px-4 sm:px-6 lg:px-8 pt-6 max-w-7xl mx-auto w-full">
              {children}
            </main>
          </div>
        </div>
      )}
    </MotionShellProvider>
  );
}
