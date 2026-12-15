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

interface MotionShellContextValue {
  soundEnabled: boolean;
  toggleSound: () => void;
  navigateWithCurtain: (href: string) => void;
}

const MotionShellContext = createContext<MotionShellContextValue>({
  soundEnabled: true,
  toggleSound: () => {},
  navigateWithCurtain: () => {},
});

export function useMotionShell() {
  return useContext(MotionShellContext);
}

interface ProviderProps {
  children: React.ReactNode;
  showAppAmbient?: boolean;
}

export default function MotionShellProvider({
  children,
  showAppAmbient = true,
}: ProviderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [soundOn, setSoundOn] = useState(true);
  const [curtainPhase, setCurtainPhase] = useState<"idle" | "entering" | "leaving">("idle");
  const isTransitioningRef = useRef(false);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const scrollGradRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSoundOn(isSoundEnabled());
  }, []);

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

  // Left-to-right liquid curtain page transition
  const navigateWithCurtain = useCallback(
    (href: string) => {
      if (!href || href === pathname) return;

      // Respect reduced motion
      if (
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        router.push(href);
        return;
      }

      if (isTransitioningRef.current) return;
      isTransitioningRef.current = true;
      setCurtainPhase("entering");

      window.setTimeout(() => {
        router.push(href);
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
        setCurtainPhase("leaving");

        window.setTimeout(() => {
          setCurtainPhase("idle");
          isTransitioningRef.current = false;
        }, 440);
      }, 360);
    },
    [pathname, router]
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

  // Global scroll-driven blending gradient + top scroll progress bar
  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const pct = Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100));

      if (progressBarRef.current) {
        progressBarRef.current.style.width = `${pct.toFixed(2)}%`;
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

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, [pathname]);

  return (
    <MotionShellContext.Provider
      value={{ soundEnabled: soundOn, toggleSound, navigateWithCurtain }}
    >
      {/* Blending Scroll Gradient Backdrop for Logged-In App & Auth Screens (No financial motion-picture glyphs here) */}
      {showAppAmbient && (
        <div className="ns-app-ambient" aria-hidden="true">
          <div className="ns-scroll-gradient" ref={scrollGradRef} />
        </div>
      )}

      {/* Top Scroll Progress Bar */}
      <div className="ns-scroll-progress" aria-hidden="true">
        <div className="ns-scroll-progress-bar" ref={progressBarRef} />
      </div>

      {/* Left-to-Right Liquid Page Transition Curtain */}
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
            <span>FIN-LIT</span>
          </div>
        </div>
      </div>

      <div className="relative z-10 min-h-screen flex flex-col">{children}</div>
    </MotionShellContext.Provider>
  );
}
