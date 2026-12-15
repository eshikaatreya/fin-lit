"use client";

// Crisp, zero-dependency Web Audio API tactile UI click & celebration synthesizer
const SOUND_STORAGE_KEY = "finlit-sound-enabled";

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const stored = localStorage.getItem(SOUND_STORAGE_KEY);
    return stored === null ? true : stored === "1";
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SOUND_STORAGE_KEY, enabled ? "1" : "0");
  } catch {
    // ignore storage restrictions
  }
}

/**
 * Tactile mechanical-glass click: short woody/crystalline pitch drop + subtle click transient.
 */
export function playClickSound(variant: "primary" | "soft" = "primary"): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    // Layer 1: Clean pitched body tap
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";

    const startFreq = variant === "primary" ? 680 : 540;
    const endFreq = variant === "primary" ? 210 : 185;

    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.048);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(variant === "primary" ? 0.11 : 0.075, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.058);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);

    // Layer 2: Subtle crisp top transient
    const tick = ctx.createOscillator();
    const tickGain = ctx.createGain();
    tick.type = "sine";
    tick.frequency.setValueAtTime(1650, now);
    tick.frequency.exponentialRampToValueAtTime(620, now + 0.018);

    tickGain.gain.setValueAtTime(0.0001, now);
    tickGain.gain.linearRampToValueAtTime(0.045, now + 0.002);
    tickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);

    tick.connect(tickGain);
    tickGain.connect(ctx.destination);
    tick.start(now);
    tick.stop(now + 0.025);
  } catch {
    // Ignore audio policy errors silently
  }
}

/**
 * Gentle two-note ascending chime for lesson completions & budget approvals.
 */
export function playSuccessChime(): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const notes = [587.33, 880]; // D5 -> A5
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + i * 0.085;
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.085, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  } catch {
    // Ignore audio errors
  }
}
