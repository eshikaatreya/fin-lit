"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Receipt,
  PieChart,
  Bot,
  CalendarCheck,
  Target,
  UserCheck,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import { useOpeningAnimation } from "@/lib/use-opening-animation";
import { useMotionShell } from "@/components/providers/MotionShellProvider";

const BASE_NAV_ITEMS = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "My Transactions", href: "/transactions", icon: Receipt },
  { name: "Budgets", href: "/budgets", icon: PieChart },
  { name: "Fin-Lit AI", href: "/ai-assistant", icon: Bot, isSpecial: true },
  { name: "Subscriptions", href: "/subscriptions", icon: CalendarCheck },
  { name: "Savings Goals", href: "/savings-goals", icon: Target },
  { name: "Profile & Settings", href: "/settings", icon: UserCheck },
  { name: "Onboarding Wizard", href: "/onboarding", icon: Sparkles },
];

const SHOW_SECURITY_LAB =
  process.env.NODE_ENV !== "production" ||
  process.env.NEXT_PUBLIC_SHOW_SECURITY_LAB === "true";

const NAV_ITEMS = SHOW_SECURITY_LAB
  ? [...BASE_NAV_ITEMS, { name: "Security Lab", href: "/security-lab", icon: ShieldCheck }]
  : BASE_NAV_ITEMS;

export default function Sidebar({ authenticated = true }: { authenticated?: boolean }) {
  const pathname = usePathname();
  const { navigateWithCurtain } = useMotionShell();
  const playOpening = useOpeningAnimation(
    "finlit_open_sidebar",
    2400,
    pathname === "/"
  );

  const handleNavClick = (e: React.MouseEvent, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || pathname === href) {
      return;
    }
    e.preventDefault();
    navigateWithCurtain(href);
  };

  if (
    !authenticated ||
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password" ||
    pathname === "/verify-email"
  ) {
    return null;
  }

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`ns-sidebar hidden lg:flex w-64 flex-col p-4 shrink-0 ${
          playOpening ? "ns-open-sidebar" : ""
        }`}
      >
        <div className="space-y-1.5 min-w-[14rem]">
          <div
            className={`px-3 py-2 text-[11px] font-bold text-accent-major uppercase tracking-widest ${
              playOpening ? "ns-open-nav-item" : ""
            }`}
            style={playOpening ? { animationDelay: "1360ms" } : undefined}
          >
            Workspace
          </div>
          {NAV_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={(e) => handleNavClick(e, item.href)}
                style={
                  playOpening
                    ? { animationDelay: `${1420 + idx * 50}ms` }
                    : undefined
                }
                className={`ns-nav-link flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm transition-all duration-150 ${
                  playOpening ? "ns-open-nav-item" : ""
                } ${
                  isActive
                    ? "bg-[var(--accent-major)] text-[var(--accent-major-text)] font-bold shadow-md translate-x-0.5"
                    : "text-ink-muted hover:text-accent-major hover:bg-[var(--bg-card)] hover:translate-x-0.5 font-medium"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? "" : item.isSpecial ? "text-accent-major" : "opacity-80"
                  }`}
                />
                <span>{item.name}</span>
                {item.isSpecial && (
                  <span
                    className={`ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      isActive
                        ? "bg-[var(--accent-major-text)]/15 text-[var(--accent-major-text)]"
                        : "ns-badge"
                    }`}
                  >
                    AI
                  </span>
                )}
              </Link>
            );
          })}
        </div>

        {/* Inverted Contrast Band Card (Northstar Signature) */}
        <div
          className={`ns-band mt-auto p-4 relative overflow-hidden shadow-shell whitespace-normal min-w-[14rem] ${
            playOpening ? "ns-open-sidebar-footer" : ""
          }`}
        >
          <div className="flex items-center space-x-2 text-xs font-extrabold uppercase tracking-wider mb-1.5 opacity-90">
            <Sparkles className="w-3.5 h-3.5" />
            <span>UPI Passbook Active</span>
          </div>
          <p className="text-xs leading-relaxed opacity-80">
            Unified feed for Google Pay, PhonePe, Paytm &amp; BHIM with zero-credential protection.
          </p>
          <div
            className="mt-3 pt-2.5 flex items-center justify-between text-[11px] font-bold"
            style={{ borderTop: "1px solid currentColor", opacity: 0.85 }}
          >
            <span>Zero-Credential</span>
            <span className="font-mono">100% INR</span>
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="ns-header lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-b-0 px-2 py-2 flex justify-around">
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={(e) => handleNavClick(e, item.href)}
              className={`ns-nav-link flex flex-col items-center justify-center py-1 px-2.5 rounded-xl text-[10px] transition-all ${
                isActive
                  ? "bg-[var(--accent-major)] text-[var(--accent-major-text)] font-bold"
                  : "text-ink-muted hover:text-accent-major font-medium"
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span>{item.name.split(" ")[0]}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
