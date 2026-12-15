"use client";

import { useEffect, useState } from "react";

/**
 * Hydration-safe hook that runs an opening animation sequence once per browser
 * tab session for a given key. Respects prefers-reduced-motion automatically.
 */
export function useOpeningAnimation(
  storageKey: string,
  durationMs = 2400,
  ready = true
): boolean {
  const [shouldAnimate, setShouldAnimate] = useState(false);

  useEffect(() => {
    try {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
      }
      if (sessionStorage.getItem(storageKey) !== "1") {
        setShouldAnimate(true);
      }
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  useEffect(() => {
    if (!ready || !shouldAnimate) return;
    const timer = window.setTimeout(() => {
      try {
        sessionStorage.setItem(storageKey, "1");
      } catch {
        // ignore storage errors
      }
    }, durationMs);

    return () => window.clearTimeout(timer);
  }, [ready, shouldAnimate, storageKey, durationMs]);

  return ready && shouldAnimate;
}
