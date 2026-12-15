"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  isSoundEnabled,
  playClickSound,
  setSoundEnabled,
} from "@/lib/sound";

export type RouteTransitionPhase = "idle" | "entering";
export type WipePhase = "idle" | "entering" | "holding" | "leaving";
export type TransitionStyle = "content" | "curtain";

const ROUTE_LABELS: Record<string, string> = {
  "/": "Dashboard",
  "/transactions": "My Transactions",
  "/budgets": "Budgets",
  "/ai-assistant": "Fin-Lit AI",
  "/subscriptions": "Subscriptions",
  "/savings-goals": "Savings Goals",
  "/settings": "Profile & Settings",
  "/onboarding": "Onboarding Wizard",
  "/security-lab": "Security Lab",
  "/login": "Sign In",
  "/signup": "Create Account",
  "/forgot-password": "Reset Access",
  "/reset-password": "Update Password",
  "/verify-email": "Email Verification",
};

function getRouteLabel(href: string): string {
  const clean = href.split("?")[0].split("#")[0];
  return ROUTE_LABELS[clean] || "Fin-Lit";
}

interface MotionShellContextValue {
  soundEnabled: boolean;
  toggleSound: () => void;
  routePhase: RouteTransitionPhase;
  wipePhase: WipePhase;
  targetLabel: string;
  navigateWithCurtain: (href: string, style?: TransitionStyle) => void;
}

const MotionShellContext = createContext<MotionShellContextValue>({
  soundEnabled: true,
  toggleSound: () => {},
  routePhase: "idle",
  wipePhase: "idle",
  targetLabel: "",
  navigateWithCurtain: () => {},
});

export function useMotionShell() {
  return useContext(MotionShellContext);
}

interface ProviderProps {
  children: React.ReactNode;
  showAppAmbient?: boolean;
  defaultTransition?: TransitionStyle;
}

export default function MotionShellProvider({
  children,
  showAppAmbient = true,
  defaultTransition = "content",
}: ProviderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [soundOn, setSoundOn] = useState(true);
  const [curtainPhase, setCurtainPhase] = useState<"idle" | "entering" | "leaving">("idle");
  const [wipePhase, setWipePhase] = useState<WipePhase>("idle");
  const [targetLabel, setTargetLabel] = useState("");
  const [routePhase, setRoutePhase] = useState<RouteTransitionPhase>("idle");

  const isTransitioningRef = useRef(false);
  const pendingModeRef = useRef<TransitionStyle | null>(null);
  const prevPathnameRef = useRef(pathname);
  const timersRef = useRef<number[]>([]);

  const progressBarRef = useRef<HTMLDivElement>(null);
  const scrollGradRef = useRef<HTMLDivElement>(null);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    setSoundOn(isSoundEnabled());
    return () => clearTimers();
  }, [clearTimers]);

  const toggleSound = useCallback(() => {
    setSoundOn((prev) => {
      const next = !prev;
      setSoundEnabled(next);
      if (next) {
        playClickSound("primary");
      }
      return next;
    });
  }, []);

  // React smoothly when Next.js finishes switching pathname
  useEffect(() => {
    if (prevPathnameRef.current === pathname) return;
    prevPathnameRef.current = pathname;

    clearTimers();
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      setCurtainPhase("idle");
      setWipePhase("idle");
      setRoutePhase("idle");
      isTransitioningRef.current = false;
      pendingModeRef.current = null;
      return;
    }

    if (pendingModeRef.current === "curtain") {
      // Full-screen curtain (Landing -> Auth): 120ms pause then smooth 500ms exit
      scheduleTimer(() => {
        setCurtainPhase("leaving");
        scheduleTimer(() => {
          setCurtainPhase("idle");
          isTransitioningRef.current = false;
          pendingModeRef.current = null;
        }, 540);
      }, 120);
    } else if (pendingModeRef.current === "content") {
      // Content-Area Liquid Wipe: 120ms luxury pause -> 500ms glide out + 450ms incoming page glide-in
      setWipePhase("holding");
      scheduleTimer(() => {
        setWipePhase("leaving");
        setRoutePhase("entering");
        scheduleTimer(() => {
          setWipePhase("idle");
          setRoutePhase("idle");
          isTransitioningRef.current = false;
          pendingModeRef.current = null;
        }, 520);
      }, 120);
    } else {
      // Browser back/forward or unintercepted links: gentle incoming glide-in
      setRoutePhase("entering");
      scheduleTimer(() => {
        setRoutePhase("idle");
      }, 480);
    }
  }, [pathname, clearTimers, scheduleTimer]);

  // Trigger 60fps Content-Area Liquid Wipe (inside signed-in workspace) or full-screen curtain (Landing -> Auth)
  const navigateWithCurtain = useCallback(
    (href: string, style?: TransitionStyle) => {
      if (!href || href === pathname) return;

      const resolvedStyle = style ?? defaultTransition;

      if (
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        router.push(href);
        return;
      }

      if (isTransitioningRef.current) return;
      isTransitioningRef.current = true;
      pendingModeRef.current = resolvedStyle;
      clearTimers();

      const label = getRouteLabel(href);
      setTargetLabel(label);

      if (resolvedStyle === "curtain") {
        setCurtainPhase("entering");
        scheduleTimer(() => {
          router.push(href);
          // Safety release if navigation cancels or stays on same path
          scheduleTimer(() => {
            if (isTransitioningRef.current && pendingModeRef.current === "curtain") {
              setCurtainPhase("leaving");
              scheduleTimer(() => {
                setCurtainPhase("idle");
                isTransitioningRef.current = false;
                pendingModeRef.current = null;
              }, 540);
            }
          }, 1800);
        }, 500);
      } else {
        // Cinematic 60fps Content-Area Liquid Wipe: 500ms sweep in -> route switch -> 120ms pause -> 500ms sweep out
        setWipePhase("entering");
        scheduleTimer(() => {
          setWipePhase("holding");
          router.push(href);
          // Safety release if route cancels or redirects back
          scheduleTimer(() => {
            if (isTransitioningRef.current && pendingModeRef.current === "content") {
              setWipePhase("leaving");
              scheduleTimer(() => {
                setWipePhase("idle");
                setRoutePhase("idle");
                isTransitioningRef.current = false;
                pendingModeRef.current = null;
              }, 520);
            }
          }, 1800);
        }, 500);
      }
    },
    [pathname, router, defaultTransition, clearTimers, scheduleTimer]
  );

  // Global tactile click sound + ripple burst + pulse on every interactive button
  useEffect(() => {
    const handlePointerClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const interactive = target.closest(
        "button, a.ns-btn-primary, a.ns-btn-secondary, a.ns-nav-link, a.btn, a.fl-btn, [role='button']"
      ) as HTMLElement | null;

      if (!interactive || (interactive as HTMLButtonElement).disabled) return;

      const isPrimaryLike =
        interactive.classList.contains("ns-btn-primary") ||
        interactive.classList.contains("fl-btn-primary") ||
        interactive.classList.contains("fl-btn-dark") ||
        interactive.classList.contains("btn-primary") ||
        interactive.classList.contains("btn-dark");

      playClickSound(isPrimaryLike ? "primary" : "soft");

      // Spawn ripple & tactile pulse on styled buttons
      const supportsRipple =
        interactive.classList.contains("ns-btn-primary") ||
        interactive.classList.contains("ns-btn-secondary") ||
        interactive.classList.contains("ns-toggle") ||
        interactive.classList.contains("fl-btn") ||
        interactive.classList.contains("btn");

      if (supportsRipple) {
        interactive.classList.remove("is-activating");
        void interactive.offsetWidth;
        interactive.classList.add("is-activating");
        window.setTimeout(() => interactive.classList.remove("is-activating"), 460);

        const rect = interactive.getBoundingClientRect();
        const ripple = document.createElement("span");
        ripple.className = "btn-ripple";
        const size = Math.max(rect.width, rect.height, 44);
        ripple.style.width = `${size}px`;
        ripple.style.height = `${size}px`;
        ripple.style.left = `${e.clientX ? e.clientX - rect.left : rect.width / 2}px`;
        ripple.style.top = `${e.clientY ? e.clientY - rect.top : rect.height / 2}px`;
        interactive.appendChild(ripple);
        window.setTimeout(() => ripple.remove(), 540);
      }
    };

    document.addEventListener("click", handlePointerClick, true);
    return () => document.removeEventListener("click", handlePointerClick, true);
  }, []);

  // 60fps rAF-throttled scroll-driven blending gradient + top scroll progress bar
  useEffect(() => {
    let rafId = 0;

    const updateScrollVisuals = () => {
      rafId = 0;
      const scrollTop = window.scrollY;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const pct = Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100));

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${(pct / 100).toFixed(4)})`;
      }

      if (scrollGradRef.current) {
        const t = pct / 100;
        const gx = 18 + t * 64;
        const gy = 14 + Math.sin(t * Math.PI) * 58;
        const g2x = 84 - t * 62;
        const g2y = 80 - t * 56;
        scrollGradRef.current.style.setProperty("--grad-x", `${gx.toFixed(1)}%`);
        scrollGradRef.current.style.setProperty("--grad-y", `${gy.toFixed(1)}%`);
        scrollGradRef.current.style.setProperty("--grad2-x", `${g2x.toFixed(1)}%`);
        scrollGradRef.current.style.setProperty("--grad2-y", `${g2y.toFixed(1)}%`);
      }
    };

    const handleScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateScrollVisuals);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    updateScrollVisuals();
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [pathname]);

  return (
    <MotionShellContext.Provider
      value={{
        soundEnabled: soundOn,
        toggleSound,
        routePhase,
        wipePhase,
        targetLabel,
        navigateWithCurtain,
      }}
    >
      {/* Blending Scroll Gradient Backdrop for Logged-In App & Auth Screens (No financial motion-picture glyphs here) */}
      {showAppAmbient && (
        <div className="ns-app-ambient" aria-hidden="true">
          <div className="ns-scroll-gradient" ref={scrollGradRef} />
        </div>
      )}

      {/* GPU-Composited Top Scroll Progress Bar */}
      <div className="ns-scroll-progress" aria-hidden="true">
        <div className="ns-scroll-progress-bar" ref={progressBarRef} />
      </div>

      {/* Full-Screen Left-to-Right Liquid Curtain (Reserved for Public Landing -> Auth Entry) */}
      <div
        className={`ns-page-transition ${
          curtainPhase === "entering"
            ? "is-entering"
            : curtainPhase === "leaving"
            ? "is-leaving"
            : ""
        }`}
        aria-hidden="true"
      >
        <div className="ns-curtain ns-curtain-accent" />
        <div className="ns-curtain ns-curtain-main">
          <div className="ns-curtain-brand">
            <span className="ns-logo-dot w-3 h-3 rounded-full" />
            <span>{targetLabel || "FIN-LIT"}</span>
          </div>
        </div>
      </div>

      <div className="relative z-10 min-h-screen flex flex-col">{children}</div>
    </MotionShellContext.Provider>
  );
}
