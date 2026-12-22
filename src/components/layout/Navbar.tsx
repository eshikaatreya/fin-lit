"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Sparkles,
  Plus,
  Moon,
  Sun,
  ChevronDown,
  AlertTriangle,
  LogOut,
  Settings,
  Volume2,
  VolumeX,
} from "lucide-react";
import AddTransactionModal from "../common/AddTransactionModal";
import { useOpeningAnimation } from "@/lib/use-opening-animation";
import { useMotionShell } from "@/components/providers/MotionShellProvider";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export default function Navbar({ authenticated = true }: { authenticated?: boolean }) {
  const pathname = usePathname();
  const isAuthPage =
    !authenticated ||
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password" ||
    pathname === "/verify-email";

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const playOpening = useOpeningAnimation("finlit_open_navbar", 900);
  const { soundEnabled, toggleSound, navigateWithCurtain } = useMotionShell();

  useEffect(() => {
    const saved = localStorage.getItem("finlit-theme");
    const initial: "dark" | "light" = saved === "light" ? "light" : "dark";
    applyTheme(initial);

    if (!isAuthPage) {
      loadUserData();
      loadNotifications();
    }
  }, [isAuthPage]);

  const applyTheme = (nextTheme: "dark" | "light") => {
    const root = document.documentElement;
    root.setAttribute("data-theme", nextTheme);
    if (nextTheme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem("finlit-theme", nextTheme);
    } catch {
      // ignore storage restrictions
    }
    setTheme(nextTheme);
  };

  const toggleTheme = () => {
    applyTheme(theme === "dark" ? "light" : "dark");
  };

  const loadUserData = async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        setCurrentUser(data.user);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const loadNotifications = async () => {
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSignOut = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      window.location.href = "/";
    } catch (e) {
      console.error(e);
    }
  };

  const markAllRead = async () => {
    try {
      await fetch("/api/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
      });
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (e) {
      console.error(e);
    }
  };

  const isLight = theme === "light";

  return (
    <>
      <header className={`ns-header sticky top-0 z-40 w-full ${playOpening ? "ns-open-header" : ""}`}>
        <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Northstar-inspired Glowing Dot Logo */}
          <div className="flex items-center space-x-3">
            <a
              href="/"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || pathname === "/") return;
                e.preventDefault();
                navigateWithCurtain("/");
              }}
              className="ns-nav-link flex items-center space-x-2.5 group"
            >
              <span
                className={`ns-logo-dot w-3 h-3 rounded-full shrink-0 ${playOpening ? "ns-open-beacon" : ""}`}
                aria-hidden="true"
              />
              <div>
                <div className="flex items-center space-x-2">
                  <span className="font-extrabold text-lg sm:text-xl tracking-wider text-ink">
                    FIN<span className="text-accent-major">-LIT</span>
                  </span>
                  <span className="ns-badge text-[10px] uppercase tracking-wider px-2 py-0.5">
                    AI &bull; IN
                  </span>
                </div>
                <p className="hidden md:block text-[11px] text-ink-subtle font-medium -mt-0.5">
                  Understand your money. Control your spending.
                </p>
              </div>
            </a>
          </div>

          {/* Right Controls */}
          <div className="flex items-center space-x-2.5 sm:space-x-3">
            {!isAuthPage && (
              <>
                {/* Quick Add Transaction Button */}
                <button
                  onClick={() => setIsAddModalOpen(true)}
                  className="ns-btn-primary inline-flex items-center space-x-1.5 px-3.5 py-2 text-xs sm:text-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span className="hidden sm:inline">Add Transaction</span>
                  <span className="sm:hidden">Add</span>
                </button>

                {/* Authenticated Account Menu */}
                <div className="relative">
                  <button
                    onClick={() => {
                      setIsUserMenuOpen(!isUserMenuOpen);
                      setIsNotifOpen(false);
                    }}
                    className="ns-card flex items-center space-x-2 px-2.5 py-1.5 text-xs sm:text-sm hover:border-[var(--accent-major)]"
                  >
                    <div className="w-6 h-6 rounded-full bg-[var(--badge-bg)] border border-[var(--badge-border)] text-accent-major flex items-center justify-center font-bold text-xs">
                      {currentUser?.fullName ? currentUser.fullName[0].toUpperCase() : "U"}
                    </div>
                    <div className="text-left hidden md:block">
                      <div className="font-semibold text-ink text-xs leading-tight">
                        {currentUser?.fullName || "Account"}
                      </div>
                      <div className="text-[10px] text-ink-subtle leading-tight">
                        {currentUser?.userProfile?.occupationType === "STUDENT"
                          ? "Student"
                          : currentUser?.userProfile?.occupationType === "WORKING_PROFESSIONAL"
                          ? "Working Professional"
                          : currentUser?.email || ""}
                      </div>
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 text-ink-subtle" />
                  </button>

                  {isUserMenuOpen && (
                    <div className="ns-shell absolute right-0 mt-2 w-60 p-2 z-50 ns-animate-in">
                      <div className="px-3 py-2">
                        <div className="text-xs font-bold text-ink truncate">
                          {currentUser?.fullName}
                        </div>
                        <div className="text-[11px] text-ink-subtle truncate">
                          {currentUser?.email}
                        </div>
                      </div>
                      <div
                        className="my-1"
                        style={{ borderTop: "1px solid var(--border-subtle)" }}
                      />
                      <Link
                        href="/settings"
                        onClick={(e) => {
                          setIsUserMenuOpen(false);
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                          e.preventDefault();
                          navigateWithCurtain("/settings");
                        }}
                        className="ns-nav-link w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-xs text-ink hover:bg-[var(--bg-card)] transition-colors"
                      >
                        <Settings className="w-3.5 h-3.5 text-accent-major" />
                        <span>Profile &amp; Settings</span>
                      </Link>
                      <Link
                        href="/onboarding"
                        onClick={(e) => {
                          setIsUserMenuOpen(false);
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                          e.preventDefault();
                          navigateWithCurtain("/onboarding");
                        }}
                        className="ns-nav-link w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-xs text-ink hover:bg-[var(--bg-card)] transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-accent-major" />
                        <span>Onboarding Wizard</span>
                      </Link>
                      <div
                        className="my-1"
                        style={{ borderTop: "1px solid var(--border-subtle)" }}
                      />
                      <button
                        onClick={handleSignOut}
                        className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold hover:bg-[var(--bg-card)] transition-colors"
                        style={{ color: "var(--status-danger)" }}
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Notification Bell */}
                <div className="relative">
                  <button
                    onClick={() => {
                      setIsNotifOpen(!isNotifOpen);
                      setIsUserMenuOpen(false);
                    }}
                    className="ns-card relative p-2 text-ink hover:border-[var(--accent-major)]"
                    aria-label="Notifications"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="ns-pill absolute -top-1.5 -right-1.5 w-4 h-4 text-[10px] flex items-center justify-center">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {isNotifOpen && (
                    <div className="ns-shell absolute right-0 mt-2 w-80 sm:w-96 p-3.5 z-50 ns-animate-in">
                      <div
                        className="flex items-center justify-between pb-2.5"
                        style={{ borderBottom: "1px solid var(--border-subtle)" }}
                      >
                        <span className="text-xs font-bold text-ink">
                          Notifications ({notifications.length})
                        </span>
                        {unreadCount > 0 && (
                          <button
                            onClick={markAllRead}
                            className="text-[11px] text-accent-major hover:underline font-semibold"
                          >
                            Mark all read
                          </button>
                        )}
                      </div>
                      <div className="max-h-72 overflow-y-auto space-y-1.5 mt-2.5">
                        {notifications.length === 0 ? (
                          <div className="py-6 text-center text-xs text-ink-subtle">
                            No notifications at this time.
                          </div>
                        ) : (
                          notifications.map((n) => (
                            <div
                              key={n.id}
                              className={`p-2.5 text-xs rounded-xl border transition-colors ${
                                !n.isRead
                                  ? "bg-[var(--badge-bg)] border-[var(--badge-border)]"
                                  : "bg-[var(--bg-card)] border-transparent"
                              }`}
                            >
                              <div className="flex items-start space-x-2">
                                <span className="mt-0.5 shrink-0">
                                  {n.type === "BUDGET_ALERT" ? (
                                    <AlertTriangle
                                      className="w-3.5 h-3.5"
                                      style={{ color: "var(--status-warn)" }}
                                    />
                                  ) : (
                                    <Sparkles className="w-3.5 h-3.5 text-accent-major" />
                                  )}
                                </span>
                                <div>
                                  <div className="font-semibold text-ink">
                                    {n.title}
                                  </div>
                                  <div className="text-ink-subtle text-[11px] mt-0.5 leading-relaxed">
                                    {n.message}
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Tactile Click Sound On/Off Toggle */}
            <button
              onClick={toggleSound}
              className="ns-toggle inline-flex items-center justify-center p-2 text-xs"
              aria-label={soundEnabled ? "Mute button click sounds" : "Enable button click sounds"}
              title={soundEnabled ? "Click Sound: On" : "Click Sound: Muted"}
              aria-pressed={soundEnabled}
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 shrink-0 opacity-60" />
              )}
            </button>

            {/* Northstar Interactive Dual-Theme Pill Toggle */}
            <button
              onClick={toggleTheme}
              className="ns-toggle inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs"
              aria-label={isLight ? "Switch to Dark Mode" : "Switch to Light Mode"}
              aria-pressed={isLight}
            >
              {isLight ? (
                <Moon className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Sun className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="hidden sm:inline">
                {isLight ? "Dark Mode" : "Light Mode"}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Add Transaction Modal */}
      {isAddModalOpen && (
        <AddTransactionModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onSuccess={() => {
            setIsAddModalOpen(false);
            window.location.reload();
          }}
        />
      )}
    </>
  );
}
