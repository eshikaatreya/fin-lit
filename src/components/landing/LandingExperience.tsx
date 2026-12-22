"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { useMotionShell } from "@/components/providers/MotionShellProvider";
import { playSuccessChime } from "@/lib/sound";

interface ChapterLesson {
  title: string;
  time: string;
  done: boolean;
}

interface ChapterItem {
  id: number;
  code: string;
  track: "budgeting" | "investing" | "credit";
  trackLabel: string;
  title: string;
  desc: string;
  duration: string;
  active?: boolean;
  lessons: ChapterLesson[];
}

const INITIAL_CHAPTERS: ChapterItem[] = [
  {
    id: 1,
    code: "CH 01",
    track: "budgeting",
    trackLabel: "Budgeting",
    title: "Salary & Allowance Architecture (50/30/20)",
    desc: "Route every monthly salary or student allowance into essentials, guilt-free wants, and automated savings without messy spreadsheets.",
    duration: "6 min",
    lessons: [
      { title: "Mapping Net Take-Home Pay in INR", time: "2 min", done: true },
      { title: "Balancing Fixed Rent vs. Flexible Spend", time: "2 min", done: true },
      { title: "Automating Payday UPI Transfers", time: "2 min", done: true },
    ],
  },
  {
    id: 2,
    code: "CH 02",
    track: "budgeting",
    trackLabel: "Budgeting",
    title: "High-Yield Emergency Buffer",
    desc: "Build a 3-to-6 month safety net using liquid funds or sweep-in FDs that earn real interest while staying instantly accessible.",
    duration: "5 min",
    lessons: [
      { title: "Sizing Your Baseline Monthly Buffer", time: "2 min", done: true },
      { title: "Liquid Fund vs. Savings Account", time: "2 min", done: true },
      { title: "First ₹25,000 Milestone Sprint", time: "1 min", done: true },
    ],
  },
  {
    id: 3,
    code: "CH 03",
    track: "credit",
    trackLabel: "Credit & Debt",
    title: "CIBIL Utilization & Credit APR Clarity",
    desc: "Keep your credit score above 750 by mastering statement billing dates, keeping utilization under 30%, and avoiding 42% card APR.",
    duration: "7 min",
    lessons: [
      { title: "How CIBIL Weighs Credit Utilization", time: "2 min", done: true },
      { title: "Decoding Minimum Due & Grace Periods", time: "3 min", done: true },
      { title: "Zero-Fee UPI Autopay Setup", time: "2 min", done: true },
    ],
  },
  {
    id: 4,
    code: "CH 04",
    track: "investing",
    trackLabel: "Investing",
    title: "SIP & Compound Growth Mechanics",
    desc: "See how consistent monthly SIP investments snowball over 5, 10, and 20 years—and why starting early beats timing the market.",
    duration: "8 min",
    active: true,
    lessons: [
      { title: "Principal vs. Compounded Returns", time: "3 min", done: true },
      { title: "The Rule of 72 Mental Shortcut", time: "2 min", done: true },
      { title: "10-Year SIP Step-Up Stress Test", time: "3 min", done: false },
    ],
  },
  {
    id: 5,
    code: "CH 05",
    track: "investing",
    trackLabel: "Investing",
    title: "Index Funds & Expense Ratios",
    desc: "Understand Nifty 50 index funds, Direct vs. Regular plan fee drag, and why simple diversified portfolios beat guesswork.",
    duration: "7 min",
    lessons: [
      { title: "What a Nifty 50 Index Fund Owns", time: "2 min", done: false },
      { title: "Spotting Hidden Regular-Plan Fee Drag", time: "3 min", done: false },
      { title: "Annual Portfolio Rebalancing Habit", time: "2 min", done: false },
    ],
  },
  {
    id: 6,
    code: "CH 06",
    track: "credit",
    trackLabel: "Credit & Debt",
    title: "Debt Snowball vs. Avalanche for EMIs",
    desc: "Compare highest-interest-first and smallest-balance-first payoff plans for education loans, cards, and no-cost EMIs.",
    duration: "6 min",
    lessons: [
      { title: "Listing EMIs & Interest Rates Clearly", time: "2 min", done: false },
      { title: "Running Snowball vs. Avalanche Math", time: "2 min", done: false },
      { title: "Locking Your Monthly Prepayment Target", time: "2 min", done: false },
    ],
  },
];

const FAQ_ITEMS = [
  {
    q: "How does the 50/30/20 rule work if my metro rent is high?",
    a: "Treat 50/30/20 as a starting compass, not a rigid law. If Bengaluru or Mumbai rent pushes essentials to 60%, trim discretionary wants to 25% and protect at least 15% for future savings & SIPs until your income grows.",
  },
  {
    q: "How much do I need in INR to start compounding?",
    a: "Even ₹500 or ₹1,000 a month builds real momentum. Time in the market matters far more than starting size—consistent automated monthly transfers let compound returns do the heavy lifting.",
  },
  {
    q: "Snowball vs. Avalanche: which debt payoff method is better?",
    a: "Avalanche (highest interest rate first, such as credit card dues) saves the most rupees mathematically, while Snowball (smallest EMI balance first) builds quick motivational wins. Pick whichever keeps you consistent.",
  },
  {
    q: "Does Fin-Lit ever ask for my UPI PIN, OTP, or banking password?",
    a: "Never. Fin-Lit follows a strict zero-credential privacy model. We never ask for UPI PINs, OTPs, or net-banking passwords, and tracking habits inside Fin-Lit never affects your CIBIL credit score.",
  },
];

function formatCompactINR(num: number): string {
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(1)}Cr`;
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
  if (num >= 1000) return `₹${Math.round(num / 1000)}k`;
  return `₹${Math.round(num)}`;
}

function formatFullINR(num: number): string {
  return `₹${Math.round(num).toLocaleString("en-IN")}`;
}

export default function LandingExperience() {
  const { soundEnabled, toggleSound, navigateWithCurtain } = useMotionShell();

  // Refs for landing-only canvas, scroll wash, scroll pill, and celebration confetti
  const skyCanvasRef = useRef<HTMLCanvasElement>(null);
  const celCanvasRef = useRef<HTMLCanvasElement>(null);
  const scrollGradRef = useRef<HTMLDivElement>(null);
  const bgCurveRef = useRef<SVGSVGElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const previewShellRef = useRef<HTMLDivElement>(null);
  const creamZoneRef = useRef<HTMLDivElement>(null);
  const creamFillRef = useRef<HTMLDivElement>(null);
  const creamWashRef = useRef<HTMLDivElement>(null);
  const scrollRingRef = useRef<SVGCircleElement>(null);
  const vizSvgRef = useRef<SVGSVGElement>(null);

  // Scroll UI state
  const [scrollPct, setScrollPct] = useState(0);
  const [activeNav, setActiveNav] = useState<"workspace" | "features" | "chapters" | "faq">("workspace");

  // Animated Financial Pulse counters
  const [pulseDisplay, setPulseDisplay] = useState({ savings: "24.5%", lessons: "7 / 9", credit: "760" });
  const pulseCountedRef = useRef(false);

  // Interactive INR Compound Growth Explorer (12% p.a. equity SIP educational model)
  const [monthlySIP, setMonthlySIP] = useState(5000);
  const [horizonYears, setHorizonYears] = useState<5 | 10 | 20>(10);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  // 50/30/20 Interactive Modal
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);
  const [modalIncome, setModalIncome] = useState(50000);

  // FAQ Accordion
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Guided Chapters State
  const [chapters, setChapters] = useState<ChapterItem[]>(INITIAL_CHAPTERS);
  const [trackFilter, setTrackFilter] = useState<"all" | "budgeting" | "investing" | "credit">("all");
  const [activeChapterId, setActiveChapterId] = useState<number | null>(null);

  // Toast & Confetti
  const [toast, setToast] = useState<{ visible: boolean; title: string; sub: string }>({
    visible: false,
    title: "",
    sub: "",
  });
  const toastTimerRef = useRef<number | null>(null);
  const confettiRef = useRef<
    Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      w: number;
      h: number;
      rot: number;
      vRot: number;
      color: string;
      alpha: number;
    }>
  >([]);
  const confettiRunningRef = useRef(false);

  const triggerCelebration = useCallback((title: string, sub: string, count = 44) => {
    playSuccessChime();
    setToast({ visible: true, title, sub });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 3200);

    const canvas = celCanvasRef.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const colors = ["#FDFFE2", "#83B4FF", "#5A72A0", "#FFFFFF"];
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight * 0.44;
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4;
      const speed = 4 + Math.random() * 7.5;
      confettiRef.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        w: 5 + Math.random() * 6,
        h: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.24,
        color: colors[i % colors.length],
        alpha: 1,
      });
    }

    if (!confettiRunningRef.current) {
      confettiRunningRef.current = true;
      const draw = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        confettiRef.current = confettiRef.current.filter((p) => p.alpha > 0.02);
        for (const p of confettiRef.current) {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.22;
          p.rot += p.vRot;
          p.alpha *= 0.975;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
        if (confettiRef.current.length > 0) {
          requestAnimationFrame(draw);
        } else {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          confettiRunningRef.current = false;
        }
      };
      requestAnimationFrame(draw);
    }
  }, []);

  // 1. Landing-Only Financial Motion-Picture Canvas (₹, %, +, ↗ glyphs, coin rings, breathing growth bars, mouse-linked particles)
  useEffect(() => {
    const canvas = skyCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    const mouse = { x: -9999, y: -9999 };
    const glyphs = ["₹", "%", "+", "↗", "₹", "%"];
    const paletteColors = [
      "rgba(131, 180, 255, 0.55)",
      "rgba(253, 255, 226, 0.42)",
      "rgba(90, 114, 160, 0.55)",
    ];

    let floatingParticles: Array<{
      x: number;
      y: number;
      vy: number;
      r: number;
      depth: number;
      swayAmp: number;
      swaySpeed: number;
      phase: number;
      color: string;
    }> = [];
    let nodes: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      glyph: string;
      isRing: boolean;
      color: string;
      phase: number;
    }> = [];
    let bars: Array<{ x: number; w: number; baseH: number; phase: number }> = [];

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const particleCount = Math.min(72, Math.max(36, Math.floor((width * height) / 19000)));
      floatingParticles = Array.from({ length: particleCount }, (_, i) => {
        const depth = 0.35 + Math.random() * 0.65;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vy: -(0.16 + depth * 0.32),
          r: 1.1 + depth * 2.4,
          depth,
          swayAmp: 0.14 + Math.random() * 0.28,
          swaySpeed: 0.5 + Math.random() * 0.9,
          phase: Math.random() * Math.PI * 2,
          color: i % 4 === 0 ? "#FDFFE2" : i % 2 === 0 ? "#83B4FF" : "#5A72A0",
        };
      });

      const nodeCount = Math.min(30, Math.max(16, Math.floor((width * height) / 42000)));
      nodes = Array.from({ length: nodeCount }, (_, i) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.18,
        vy: -0.22 - Math.random() * 0.34,
        size: 11 + Math.random() * 7,
        glyph: glyphs[i % glyphs.length],
        isRing: i % 3 === 0,
        color: paletteColors[i % paletteColors.length],
        phase: Math.random() * Math.PI * 2,
      }));

      const barCount = Math.max(14, Math.floor(width / 82));
      bars = Array.from({ length: barCount }, (_, i) => {
        const progress = i / Math.max(1, barCount - 1);
        return {
          x: (i + 0.5) * (width / barCount),
          w: Math.max(18, (width / barCount) * 0.42),
          baseH: 36 + Math.pow(progress, 1.45) * (height * 0.26),
          phase: i * 0.45,
        };
      });
    };

    const handleMouseMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };

    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    resize();

    let tick = 0;
    const drawFrame = () => {
      tick += 0.018;
      ctx.clearRect(0, 0, width, height);

      // 1. Breathing ascending growth bars along horizon
      for (let i = 0; i < bars.length; i++) {
        const b = bars[i];
        const h = b.baseH + Math.sin(tick + b.phase) * 14;
        const grad = ctx.createLinearGradient(0, height - h, 0, height);
        grad.addColorStop(0, "rgba(131, 180, 255, 0.13)");
        grad.addColorStop(1, "rgba(26, 33, 48, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") {
          ctx.roundRect(b.x - b.w / 2, height - h, b.w, h, [6, 6, 0, 0]);
        } else {
          ctx.rect(b.x - b.w / 2, height - h, b.w, h);
        }
        ctx.fill();
      }

      // 2. Multi-depth luminous particles with mouse-proximity links
      for (let i = 0; i < floatingParticles.length; i++) {
        const p = floatingParticles[i];
        if (!prefersReduced) {
          p.y += p.vy;
          p.x += Math.sin(tick * p.swaySpeed + p.phase) * p.swayAmp;
          if (p.y < -16) {
            p.y = height + 16;
            p.x = Math.random() * width;
          }
          if (p.x < -16) p.x = width + 16;
          if (p.x > width + 16) p.x = -16;
        }

        const dxm = p.x - mouse.x;
        const dym = p.y - mouse.y;
        const distM = Math.hypot(dxm, dym);
        const proximity = distM < 130 ? 1 - distM / 130 : 0;

        if (proximity > 0) {
          ctx.globalAlpha = proximity * 0.22;
          ctx.strokeStyle = "#83B4FF";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.stroke();
        }

        const twinkle = 0.35 + 0.3 * Math.sin(tick * 1.4 + p.phase);
        ctx.globalAlpha = Math.min(0.92, twinkle * p.depth + proximity * 0.4);
        ctx.fillStyle = p.color;
        if (p.depth > 0.78) {
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 10;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + proximity * 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // 3. Rising Indian financial glyphs (₹, %, +, ↗) & coin rings
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (!prefersReduced) {
          n.x += n.vx;
          n.y += n.vy;
          n.phase += 0.02;
          if (n.y < -24) {
            n.y = height + 24;
            n.x = Math.random() * width;
          }
          if (n.x < -24) n.x = width + 24;
          if (n.x > width + 24) n.x = -24;
        }

        const dxm = n.x - mouse.x;
        const dym = n.y - mouse.y;
        const distM = Math.hypot(dxm, dym);
        const nearMouse = distM < 150 ? (1 - distM / 150) * 0.35 : 0;
        if (!prefersReduced && distM < 130 && distM > 0) {
          n.x += (dxm / distM) * 0.35;
          n.y += (dym / distM) * 0.35;
        }

        const alpha = Math.min(0.85, 0.32 + 0.22 * Math.sin(n.phase) + nearMouse);
        ctx.globalAlpha = alpha;
        if (n.isRing) {
          ctx.strokeStyle = n.color;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.size * 0.55, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = n.color;
          ctx.font = `700 ${Math.round(n.size)}px system-ui, -apple-system, sans-serif`;
          ctx.fillText(n.glyph, n.x, n.y);
        }
      }

      ctx.globalAlpha = 1;
      if (!prefersReduced) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", handleMouseMove);
    };
  }, []);

  // 2. Scroll-linked gradient shift, parallax growth curve, 3D tilt, rising Cream wash & ring pill
  useEffect(() => {
    const ringCircumference = 69.12;

    const onScroll = () => {
      const scrollTop = window.scrollY;
      const vh = window.innerHeight;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
      const pct = Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100));
      setScrollPct(pct);

      if (scrollGradRef.current) {
        const t = pct / 100;
        const gx = 20 + t * 62;
        const gy = 16 + Math.sin(t * Math.PI) * 58;
        const g2x = 84 - t * 64;
        const g2y = 78 - t * 54;
        scrollGradRef.current.style.setProperty("--grad-x", `${gx.toFixed(1)}%`);
        scrollGradRef.current.style.setProperty("--grad-y", `${gy.toFixed(1)}%`);
        scrollGradRef.current.style.setProperty("--grad2-x", `${g2x.toFixed(1)}%`);
        scrollGradRef.current.style.setProperty("--grad2-y", `${g2y.toFixed(1)}%`);
      }

      if (bgCurveRef.current) {
        bgCurveRef.current.style.transform = `translate3d(0, ${(-scrollTop * 0.045).toFixed(1)}px, 0)`;
      }

      if (heroRef.current) {
        const heroFade = Math.min(1, scrollTop / (vh * 0.65));
        heroRef.current.style.transform = `translate3d(0, ${(heroFade * -18).toFixed(1)}px, 0) scale(${(1 - heroFade * 0.04).toFixed(3)})`;
        heroRef.current.style.opacity = (1 - heroFade * 0.45).toFixed(3);
      }

      if (previewShellRef.current) {
        const pRect = previewShellRef.current.getBoundingClientRect();
        const centerOffset = (pRect.top + pRect.height / 2 - vh / 2) / vh;
        const tilt = Math.max(-4, Math.min(5, centerOffset * 6));
        previewShellRef.current.style.setProperty("--shell-tilt", `${tilt.toFixed(2)}deg`);

        // Count up Pulse metrics once visible
        if (!pulseCountedRef.current && pRect.top < vh * 0.9) {
          pulseCountedRef.current = true;
          const start = performance.now();
          const duration = 900;
          const step = (now: number) => {
            const t = Math.min(1, (now - start) / duration);
            const eased = 1 - Math.pow(1 - t, 3);
            setPulseDisplay({
              savings: `${(24.5 * eased).toFixed(1)}%`,
              lessons: `${Math.round(7 * eased)} / 9`,
              credit: `${Math.round(760 * eased)}`,
            });
            if (t < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        }
      }

      if (scrollRingRef.current) {
        scrollRingRef.current.style.strokeDashoffset = (ringCircumference * (1 - pct / 100)).toFixed(2);
        scrollRingRef.current.style.stroke = pct > 36 && pct < 70 ? "#FDFFE2" : "#83B4FF";
      }

      if (creamZoneRef.current && creamFillRef.current) {
        const rect = creamZoneRef.current.getBoundingClientRect();
        const progress = Math.min(1, Math.max(0, (vh - rect.top) / (vh * 0.55)));
        const offset = (1 - progress) * 65;
        const scale = 0.9 + progress * 0.14;
        creamFillRef.current.style.setProperty("--rise-offset", `${offset.toFixed(1)}%`);
        creamFillRef.current.style.setProperty("--rise-scale", scale.toFixed(3));

        if (creamWashRef.current) {
          // Rise cream viewport wash entering the cream band, and glide it back down when scrolling past into dark Chapters section
          const enterProg = Math.min(1, Math.max(0, (vh * 0.92 - rect.top) / (vh * 0.65)));
          const exitProg = rect.bottom < vh * 0.85 ? Math.min(1, Math.max(0, (vh * 0.85 - rect.bottom) / (vh * 0.55))) : 0;
          const activeWash = Math.max(0, enterProg * (1 - exitProg));
          const washY = (1 - activeWash) * 105;
          const curveY = Math.round((1 - activeWash) * 110);
          const curveX = Math.round((1 - activeWash) * 45);
          creamWashRef.current.style.setProperty("--wash-y", `${washY.toFixed(1)}%`);
          creamWashRef.current.style.setProperty("--wash-radius", `${curveX}% ${curveY}px`);
        }
      }

      if (pct > 70) setActiveNav("chapters");
      else if (pct > 54) setActiveNav("faq");
      else if (pct > 34) setActiveNav("features");
      else setActiveNav("workspace");
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Escape key closes modals + clean up toast timer on unmount
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsBudgetModalOpen(false);
        setActiveChapterId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // 3. Interactive INR SIP Compound Growth Calculation (12% p.a. Indian index SIP educational estimate)
  const sipChart = useMemo(() => {
    const annualRate = 0.12;
    const r = annualRate / 12;
    const pad = { left: 56, right: 18, top: 18, bottom: 30 };
    const svgW = 760;
    const svgH = 220;
    const plotW = svgW - pad.left - pad.right;
    const plotH = svgH - pad.top - pad.bottom;

    const raw = [];
    for (let yr = 0; yr <= horizonYears; yr++) {
      const m = yr * 12;
      const contrib = monthlySIP * m;
      const balance = m === 0 ? 0 : monthlySIP * ((Math.pow(1 + r, m) - 1) / r);
      raw.push({ yr, contrib, balance, interest: balance - contrib });
    }

    const last = raw[raw.length - 1];
    const maxVal = Math.max(10000, last.balance * 1.08);

    const points = raw.map((p, idx) => {
      const x = pad.left + (idx / horizonYears) * plotW;
      const y = pad.top + plotH - (p.balance / maxVal) * plotH;
      const cy = pad.top + plotH - (p.contrib / maxVal) * plotH;
      return { ...p, x, y, cy };
    });

    let balPath = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cx = ((p0.x + p1.x) / 2).toFixed(1);
      balPath += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }
    const conPath = `M ${points.map((p) => `${p.x.toFixed(1)} ${p.cy.toFixed(1)}`).join(" L ")}`;
    const areaPath = `${balPath} L ${points[points.length - 1].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`;

    const yTicks = [0, 1, 2, 3].map((i) => ({
      val: (maxVal / 3) * i,
      y: pad.top + plotH - (i / 3) * plotH,
    }));

    const labelCount = horizonYears === 5 ? 5 : 4;
    const xTicks = Array.from({ length: labelCount + 1 }, (_, i) => {
      const yr = Math.round((horizonYears / labelCount) * i);
      return { yr, x: pad.left + (yr / horizonYears) * plotW };
    });

    return { points, last, balPath, conPath, areaPath, yTicks, xTicks, pad, svgW, svgH, plotW };
  }, [monthlySIP, horizonYears]);

  const handleChartPointer = (clientX: number) => {
    const svg = vizSvgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * sipChart.svgW;
    const clampedX = Math.max(sipChart.pad.left, Math.min(sipChart.svgW - sipChart.pad.right, relX));
    const ratio = (clampedX - sipChart.pad.left) / sipChart.plotW;
    const idx = Math.max(0, Math.min(sipChart.points.length - 1, Math.round(ratio * horizonYears)));
    setHoverIdx(idx);
  };

  // Mastery calculations for chapters
  const mastery = useMemo(() => {
    let totalLessons = 0;
    let doneLessons = 0;
    let doneChapters = 0;
    for (const ch of chapters) {
      const done = ch.lessons.filter((l) => l.done).length;
      totalLessons += ch.lessons.length;
      doneLessons += done;
      if (done === ch.lessons.length) doneChapters++;
    }
    return {
      pct: Math.round((doneLessons / Math.max(1, totalLessons)) * 100),
      doneChapters,
      totalChapters: chapters.length,
    };
  }, [chapters]);

  const visibleChapters = useMemo(
    () => chapters.filter((ch) => trackFilter === "all" || ch.track === trackFilter),
    [chapters, trackFilter]
  );

  const activeChapter = useMemo(
    () => chapters.find((c) => c.id === activeChapterId) || null,
    [chapters, activeChapterId]
  );

  const toggleLessonDone = (chapterId: number, lessonIdx: number) => {
    setChapters((prev) =>
      prev.map((ch) => {
        if (ch.id !== chapterId) return ch;
        const nextLessons = ch.lessons.map((l, idx) =>
          idx === lessonIdx ? { ...l, done: !l.done } : l
        );
        const wasAllDone = ch.lessons.every((l) => l.done);
        const nowAllDone = nextLessons.every((l) => l.done);
        if (!wasAllDone && nowAllDone) {
          triggerCelebration(`${ch.code} Completed!`, `${ch.title} is now 100% mastered.`);
        }
        return { ...ch, lessons: nextLessons };
      })
    );
  };

  const completeAllInChapter = (chapterId: number) => {
    const ch = chapters.find((c) => c.id === chapterId);
    if (!ch) return;
    setChapters((prev) =>
      prev.map((c) =>
        c.id === chapterId ? { ...c, lessons: c.lessons.map((l) => ({ ...l, done: true })) } : c
      )
    );
    setActiveChapterId(null);
    triggerCelebration(`${ch.code} Completed!`, `${ch.title} is now 100% mastered.`);
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const handleCardSpotlight = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  const scrollSectionLabel =
    scrollPct < 18
      ? "Overview"
      : scrollPct < 38
      ? "Pulse & SIP"
      : scrollPct < 66
      ? "Modules & FAQ"
      : "Chapters";

  const hoverPoint = hoverIdx !== null ? sipChart.points[hoverIdx] : null;

  return (
    <div className="fl-landing">
      {/* =========================================================
          LANDING-ONLY FINANCIAL MOTION-PICTURE BACKGROUND
          (Strictly scoped to this Landing Page — absent after login)
         ========================================================= */}
      <div className="fl-ambient-stage" aria-hidden="true">
        <div className="fl-scroll-gradient-layer" ref={scrollGradRef} />
        <div className="fl-aurora-blob fl-aurora-1" />
        <div className="fl-aurora-blob fl-aurora-2" />
        <div className="fl-aurora-blob fl-aurora-3" />
        <div className="fl-grid-overlay" />
        <svg
          ref={bgCurveRef}
          className="fl-bg-growth-curve"
          viewBox="0 0 1440 800"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="flBgArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#83B4FF" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#1A2130" stopOpacity="0" />
            </linearGradient>
          </defs>
          <line x1="0" y1="220" x2="1440" y2="220" stroke="#5A72A0" strokeWidth="0.7" strokeOpacity="0.3" />
          <line x1="0" y1="400" x2="1440" y2="400" stroke="#5A72A0" strokeWidth="0.7" strokeOpacity="0.3" />
          <line x1="0" y1="580" x2="1440" y2="580" stroke="#5A72A0" strokeWidth="0.7" strokeOpacity="0.3" />
          <path
            d="M0,710 C300,690 540,620 820,465 C1080,320 1260,185 1440,95 L1440,800 L0,800 Z"
            fill="url(#flBgArea)"
          />
          <path
            d="M0,710 C300,690 540,620 820,465 C1080,320 1260,185 1440,95"
            fill="none"
            stroke="#83B4FF"
            strokeWidth="2"
            strokeDasharray="8 8"
          />
          <path
            d="M0,745 C360,725 620,665 900,525 C1140,405 1300,295 1440,215"
            fill="none"
            stroke="#5A72A0"
            strokeWidth="1.5"
          />
          <circle cx="420" cy="635" r="4.5" fill="#83B4FF" fillOpacity="0.65" />
          <circle cx="820" cy="465" r="5.5" fill="#FDFFE2" fillOpacity="0.7" />
          <circle cx="1180" cy="242" r="5.5" fill="#83B4FF" fillOpacity="0.8" />
        </svg>
        <canvas ref={skyCanvasRef} className="fl-sky-canvas" />
      </div>

      {/* Scroll-Activated Rising Cream Viewport Wash */}
      <div className="fl-cream-scroll-wash" ref={creamWashRef} aria-hidden="true" />

      {/* Floating Scroll Progress Ring Pill */}
      <button
        type="button"
        className="fl-scroll-pill"
        aria-label="Scroll progress"
        onClick={() => {
          if (scrollPct > 80) {
            window.scrollTo({ top: 0, behavior: "smooth" });
          } else {
            window.scrollBy({ top: window.innerHeight * 0.72, behavior: "smooth" });
          }
        }}
      >
        <svg className="fl-scroll-ring" viewBox="0 0 28 28">
          <circle className="fl-scroll-ring-bg" cx="14" cy="14" r="11" />
          <circle ref={scrollRingRef} className="fl-scroll-ring-fill" cx="14" cy="14" r="11" />
        </svg>
        <span className="flex flex-col text-left leading-tight">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#83B4FF]">
            {scrollSectionLabel}
          </span>
          <span className="text-xs font-extrabold text-[#FDFFE2] tabular-nums">
            {Math.round(scrollPct)}%
          </span>
        </span>
      </button>

      {/* Main Content Layer */}
      <div className="relative z-10">
        {/* Sticky Landing Header */}
        <header className="fl-header">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="flex items-center gap-2.5 text-[#FDFFE2] font-extrabold text-lg sm:text-xl tracking-wider"
          >
            <span className="ns-logo-dot w-3 h-3 rounded-full shrink-0" />
            <span>
              FIN<span className="text-[#83B4FF]">-LIT</span>
            </span>
            <span className="hidden sm:inline-block text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#83B4FF]/15 border border-[#83B4FF]/40 text-[#83B4FF] font-bold">
              AI &bull; IN
            </span>
          </a>

          <nav className="flex items-center gap-3 sm:gap-5">
            <a
              href="#workspace"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("workspace");
              }}
              className={`fl-nav-link ns-nav-link hidden md:inline-block ${
                activeNav === "workspace" ? "is-active" : ""
              }`}
            >
              Snapshot
            </a>
            <a
              href="#features"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("features");
              }}
              className={`fl-nav-link ns-nav-link hidden md:inline-block ${
                activeNav === "features" ? "is-active" : ""
              }`}
            >
              Modules
            </a>
            <a
              href="#chapters"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("chapters");
              }}
              className={`fl-nav-link ns-nav-link hidden md:inline-block ${
                activeNav === "chapters" ? "is-active" : ""
              }`}
            >
              Chapters
            </a>

            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? "Mute button click sounds" : "Enable button click sounds"}
              title={soundEnabled ? "Sound Effects: On" : "Sound Effects: Muted"}
              className="w-9 h-9 rounded-full border border-[#5A72A0]/60 bg-[#1A2130]/75 text-[#FDFFE2] hover:border-[#83B4FF] hover:text-[#83B4FF] inline-flex items-center justify-center transition-colors"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 opacity-60" />}
            </button>

            <button
              type="button"
              onClick={() => navigateWithCurtain("/login")}
              className="fl-btn fl-btn-secondary fl-btn-sm"
            >
              <span className="fl-btn-content">Log In</span>
            </button>

            <button
              type="button"
              onClick={() => navigateWithCurtain("/signup")}
              className="fl-btn fl-btn-primary fl-btn-sm"
            >
              <span className="fl-btn-content">
                <span className="hidden sm:inline">Start Fin-Lit Free</span>
                <span className="sm:hidden">Sign Up</span>
                <span className="fl-btn-arrow">&rarr;</span>
              </span>
            </button>
          </nav>
        </header>

        {/* HERO SECTION */}
        <section
          id="top"
          ref={heroRef}
          className="max-w-[1050px] mx-auto px-[6%] pt-20 pb-12 text-center"
        >
          <div className="fl-hero-pop inline-flex items-center gap-2 bg-[#83B4FF]/15 text-[#83B4FF] border border-[#83B4FF]/40 px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold mb-6 backdrop-blur-sm">
            <span className="w-2 h-2 rounded-full bg-[#FDFFE2] shadow-[0_0_8px_#FDFFE2]" />
            <span>Financial Literacy &amp; AI Money Intelligence for India</span>
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold leading-[1.12] tracking-tight text-[#FDFFE2] mb-5">
            {["Clarity", "for", "Your"].map((word, idx) => (
              <React.Fragment key={word}>
                <span className="fl-word-wrap">
                  <span
                    className="fl-word-inner"
                    style={{ "--word-idx": idx } as React.CSSProperties}
                  >
                    {word}
                  </span>
                </span>{" "}
              </React.Fragment>
            ))}
            <span className="fl-word-wrap">
              <span
                className="fl-word-inner text-[#83B4FF]"
                style={{ "--word-idx": 3 } as React.CSSProperties}
              >
                Smartest
              </span>
            </span>{" "}
            {["Money", "Moves."].map((word, idx) => (
              <React.Fragment key={word}>
                <span className="fl-word-wrap">
                  <span
                    className="fl-word-inner"
                    style={{ "--word-idx": idx + 4 } as React.CSSProperties}
                  >
                    {word}
                  </span>
                </span>{" "}
              </React.Fragment>
            ))}
          </h1>

          <p
            className="fl-hero-pop max-w-[630px] mx-auto text-base sm:text-lg text-[#FDFFE2]/80 mb-9 leading-relaxed"
            style={{ animationDelay: "180ms" }}
          >
            Master INR budgeting, SIP compound growth, UPI expense tracking, and debt-free habits inside a calm, jargon-free financial intelligence platform.
          </p>

          <div
            className="fl-hero-pop flex justify-center gap-4 flex-wrap"
            style={{ animationDelay: "280ms" }}
          >
            <button
              type="button"
              onClick={() => navigateWithCurtain("/signup")}
              className="fl-btn fl-btn-primary"
            >
              <span className="fl-btn-content">
                Start Fin-Lit Free <span className="fl-btn-arrow">&rarr;</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => scrollToSection("chapters")}
              className="fl-btn fl-btn-secondary"
            >
              <span className="fl-btn-content">
                Explore Money Chapters <span className="fl-btn-arrow">&rarr;</span>
              </span>
            </button>
          </div>
        </section>

        {/* FINANCIAL PULSE & INTERACTIVE INR COMPOUND GROWTH EXPLORER */}
        <section id="workspace" className="max-w-[1000px] mx-auto px-[6%] mt-4 mb-20">
          <div className="fl-preview-shell" ref={previewShellRef}>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-6 border-b border-[#5A72A0]/35">
              <h2 className="text-lg font-bold text-[#FDFFE2]">Your Financial Pulse</h2>
              <button
                type="button"
                onClick={() => setIsBudgetModalOpen(true)}
                className="inline-flex items-center gap-2 bg-[#FDFFE2] text-[#1A2130] text-xs font-extrabold px-3.5 py-1.5 rounded-full hover:scale-105 hover:shadow-[0_0_18px_rgba(131,180,255,0.55)] transition-all"
              >
                <span className="w-2 h-2 rounded-full bg-[#1A2130]" />
                <span>Try 50/30/20 INR Simulator</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="fl-card" onMouseMove={handleCardSpotlight}>
                <div className="text-[11px] uppercase tracking-wider font-bold text-[#83B4FF] mb-1.5">
                  Savings Rate
                </div>
                <div className="text-3xl font-extrabold text-[#FDFFE2] mb-1 tabular-nums">
                  {pulseDisplay.savings}
                </div>
                <p className="text-xs text-[#FDFFE2]/75 leading-relaxed">
                  Automated SIPs &amp; liquid emergency fund contributions every payday.
                </p>
                <div className="fl-pulse-meter">
                  <div className="fl-pulse-fill-bar" style={{ width: "68%" }} />
                </div>
              </div>

              <div className="fl-card" onMouseMove={handleCardSpotlight}>
                <div className="text-[11px] uppercase tracking-wider font-bold text-[#83B4FF] mb-1.5">
                  Lessons Completed
                </div>
                <div className="text-3xl font-extrabold text-[#FDFFE2] mb-1 tabular-nums">
                  {pulseDisplay.lessons}
                </div>
                <p className="text-xs text-[#FDFFE2]/75 leading-relaxed">
                  2 bite-sized modules remaining in SIP &amp; Index Fund Compounding.
                </p>
                <div className="fl-pulse-meter">
                  <div className="fl-pulse-fill-bar" style={{ width: "78%" }} />
                </div>
              </div>

              <div className="fl-card" onMouseMove={handleCardSpotlight}>
                <div className="text-[11px] uppercase tracking-wider font-bold text-[#83B4FF] mb-1.5">
                  CIBIL Health Score
                </div>
                <div className="text-3xl font-extrabold text-[#FDFFE2] mb-1 tabular-nums">
                  {pulseDisplay.credit}
                </div>
                <p className="text-xs text-[#FDFFE2]/75 leading-relaxed">
                  On-time UPI autopay streak and sub-30% credit card utilization.
                </p>
                <div className="fl-pulse-meter">
                  <div className="fl-pulse-fill-bar" style={{ width: "89%" }} />
                </div>
              </div>
            </div>

            {/* Interactive INR SIP Compound Growth Explorer */}
            <div className="mt-7 pt-6 border-t border-[#5A72A0]/35">
              <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
                <div>
                  <h3 className="text-base font-bold text-[#FDFFE2]">
                    INR Compound Growth Explorer (SIP)
                  </h3>
                  <p className="text-xs text-[#FDFFE2]/70 mt-0.5">
                    Drag your monthly SIP or hover the curve to inspect year-by-year compounding at an illustrative 12% p.a. equity return.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2.5 bg-[#121824]/75 border border-[#5A72A0]/45 rounded-full px-3.5 py-1.5">
                    <span className="text-[11px] font-semibold text-[#FDFFE2]/70">Monthly SIP</span>
                    <input
                      type="range"
                      min={1000}
                      max={50000}
                      step={500}
                      value={monthlySIP}
                      onChange={(e) => setMonthlySIP(Number(e.target.value))}
                      className="fl-viz-slider"
                      aria-label="Monthly SIP investment in INR"
                    />
                    <span className="text-xs font-extrabold text-[#83B4FF] min-w-[78px] text-right tabular-nums">
                      {formatFullINR(monthlySIP)}/mo
                    </span>
                  </div>

                  <div className="inline-flex bg-[#121824]/75 border border-[#5A72A0]/45 rounded-full p-1 gap-1">
                    {([5, 10, 20] as const).map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => {
                          setHorizonYears(yr);
                          setHoverIdx(null);
                        }}
                        className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${
                          horizonYears === yr
                            ? "bg-[#83B4FF] text-[#1A2130] shadow-[0_4px_12px_rgba(131,180,255,0.35)]"
                            : "text-[#FDFFE2]/75 hover:text-[#FDFFE2]"
                        }`}
                      >
                        {yr}Y
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 3 KPI Totals */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                <div className="bg-[#121824]/60 border border-[#5A72A0]/35 rounded-xl px-4 py-3 flex items-center justify-between gap-2">
                  <span className="text-[11px] uppercase tracking-wider font-semibold text-[#FDFFE2]/65">
                    Projected Corpus
                  </span>
                  <span className="text-base font-extrabold text-[#83B4FF] tabular-nums">
                    {formatFullINR(sipChart.last.balance)}
                  </span>
                </div>
                <div className="bg-[#121824]/60 border border-[#5A72A0]/35 rounded-xl px-4 py-3 flex items-center justify-between gap-2">
                  <span className="text-[11px] uppercase tracking-wider font-semibold text-[#FDFFE2]/65">
                    Total Invested
                  </span>
                  <span className="text-base font-extrabold text-[#FDFFE2] tabular-nums">
                    {formatFullINR(sipChart.last.contrib)}
                  </span>
                </div>
                <div className="bg-[#121824]/60 border border-[#5A72A0]/35 rounded-xl px-4 py-3 flex items-center justify-between gap-2">
                  <span className="text-[11px] uppercase tracking-wider font-semibold text-[#FDFFE2]/65">
                    Est. Wealth Gain
                  </span>
                  <span className="text-base font-extrabold text-[#83B4FF] tabular-nums">
                    +{formatFullINR(sipChart.last.interest)}
                  </span>
                </div>
              </div>

              {/* SVG Chart with Interactive Hover Crosshair */}
              <div className="relative bg-[#121824]/75 border border-[#5A72A0]/40 rounded-2xl p-4 pb-3 overflow-hidden">
                <div className="flex items-center gap-5 text-xs text-[#FDFFE2]/75 mb-2">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#83B4FF]" />
                    Projected Corpus (12% est.)
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#5A72A0]" />
                    Principal Invested
                  </span>
                </div>

                {hoverPoint && (
                  <div
                    className="absolute top-3 z-10 pointer-events-none bg-[#1A2130]/95 border border-[#83B4FF]/55 rounded-xl px-3 py-2 text-xs text-[#FDFFE2] shadow-xl backdrop-blur-md min-w-[168px] -translate-x-1/2"
                    style={{
                      left: `${Math.max(18, Math.min(82, (hoverPoint.x / sipChart.svgW) * 100))}%`,
                    }}
                  >
                    <div className="font-extrabold text-[#83B4FF] mb-1">Year {hoverPoint.yr}</div>
                    <div className="flex justify-between gap-4 tabular-nums">
                      <span className="opacity-75">Corpus</span>
                      <strong>{formatFullINR(hoverPoint.balance)}</strong>
                    </div>
                    <div className="flex justify-between gap-4 tabular-nums">
                      <span className="opacity-75">Invested</span>
                      <span>{formatFullINR(hoverPoint.contrib)}</span>
                    </div>
                    <div className="flex justify-between gap-4 tabular-nums">
                      <span className="opacity-75">Gain</span>
                      <span className="text-[#83B4FF]">+{formatFullINR(hoverPoint.interest)}</span>
                    </div>
                  </div>
                )}

                <svg
                  ref={vizSvgRef}
                  viewBox={`0 0 ${sipChart.svgW} ${sipChart.svgH}`}
                  preserveAspectRatio="none"
                  className="w-full h-[220px] block cursor-crosshair overflow-visible"
                  role="img"
                  aria-label="Interactive INR compound SIP growth chart"
                  onMouseMove={(e) => handleChartPointer(e.clientX)}
                  onTouchMove={(e) => {
                    if (e.touches[0]) handleChartPointer(e.touches[0].clientX);
                  }}
                  onMouseLeave={() => setHoverIdx(null)}
                  onTouchEnd={() => setHoverIdx(null)}
                >
                  <defs>
                    <linearGradient id="flVizAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#83B4FF" stopOpacity="0.34" />
                      <stop offset="100%" stopColor="#83B4FF" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>

                  {sipChart.yTicks.map((t, idx) => (
                    <g key={idx}>
                      <line
                        x1={sipChart.pad.left}
                        y1={t.y}
                        x2={sipChart.svgW - sipChart.pad.right}
                        y2={t.y}
                        stroke="rgba(90, 114, 160, 0.24)"
                        strokeWidth="1"
                      />
                      <text
                        x={sipChart.pad.left - 8}
                        y={t.y + 4}
                        textAnchor="end"
                        fill="rgba(253, 255, 226, 0.58)"
                        fontSize="11"
                      >
                        {formatCompactINR(t.val)}
                      </text>
                    </g>
                  ))}

                  <path d={sipChart.areaPath} fill="url(#flVizAreaGrad)" />
                  <path
                    d={sipChart.conPath}
                    fill="none"
                    stroke="#5A72A0"
                    strokeWidth="2"
                    strokeDasharray="5 5"
                  />
                  <path
                    d={sipChart.balPath}
                    fill="none"
                    stroke="#83B4FF"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />

                  {hoverPoint && (
                    <>
                      <line
                        x1={hoverPoint.x}
                        y1={16}
                        x2={hoverPoint.x}
                        y2={190}
                        stroke="#FDFFE2"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                        opacity="0.85"
                      />
                      <circle
                        cx={hoverPoint.x}
                        cy={hoverPoint.cy}
                        r="4"
                        fill="#5A72A0"
                        stroke="#FDFFE2"
                        strokeWidth="1.5"
                      />
                      <circle
                        cx={hoverPoint.x}
                        cy={hoverPoint.y}
                        r="6"
                        fill="#FDFFE2"
                        stroke="#83B4FF"
                        strokeWidth="2.5"
                      />
                    </>
                  )}

                  {sipChart.xTicks.map((xTick) => (
                    <text
                      key={xTick.yr}
                      x={xTick.x}
                      y={sipChart.svgH - 6}
                      textAnchor="middle"
                      fill="rgba(253, 255, 226, 0.6)"
                      fontSize="11"
                    >
                      Yr {xTick.yr}
                    </text>
                  ))}
                </svg>
              </div>
            </div>
          </div>
        </section>

        {/* SCROLL-DRIVEN RISING CREAM (#FDFFE2) TRANSITION ZONE */}
        <div ref={creamZoneRef} className="relative z-10 mt-6">
          <div className="fl-cream-rise-stage" aria-hidden="true">
            <div className="fl-cream-rise-fill" ref={creamFillRef} />
          </div>

          <section id="features" className="fl-light-band">
            <div className="max-w-[1050px] mx-auto">
              <div className="text-center text-xs font-extrabold uppercase tracking-[1.4px] text-[#5A72A0] mb-2">
                Built for Financial Confidence
              </div>
              <h2 className="text-center text-3xl sm:text-4xl font-extrabold text-[#1A2130] tracking-tight mb-11">
                Real Money Skills, Zero Jargon
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="fl-feature-card">
                  <div className="fl-feature-fill-bar" />
                  <div>
                    <div className="fl-feature-num">01</div>
                    <h3 className="text-lg font-extrabold text-[#1A2130] mb-2">
                      Budgeting Without Guilt
                    </h3>
                    <p className="text-sm text-[#364563] leading-relaxed">
                      Use the 50/30/20 framework tailored to Indian salaries and student allowances to balance essentials, savings, and guilt-free spending.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsBudgetModalOpen(true)}
                    className="fl-btn fl-btn-dark fl-btn-sm w-fit"
                  >
                    <span className="fl-btn-content">
                      See Budget Framework <span className="fl-btn-arrow">&rarr;</span>
                    </span>
                  </button>
                </div>

                <div className="fl-feature-card">
                  <div className="fl-feature-fill-bar" />
                  <div>
                    <div className="fl-feature-num">02</div>
                    <h3 className="text-lg font-extrabold text-[#1A2130] mb-2">
                      Compound Growth Visualized
                    </h3>
                    <p className="text-sm text-[#364563] leading-relaxed">
                      Watch how small, consistent monthly INR SIPs multiply over 5, 10, and 20 years—then automate your savings goals inside Fin-Lit.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => scrollToSection("workspace")}
                    className="fl-btn fl-btn-dark fl-btn-sm w-fit"
                  >
                    <span className="fl-btn-content">
                      Try SIP Explorer <span className="fl-btn-arrow">&rarr;</span>
                    </span>
                  </button>
                </div>

                <div className="fl-feature-card">
                  <div className="fl-feature-fill-bar" />
                  <div>
                    <div className="fl-feature-num">03</div>
                    <h3 className="text-lg font-extrabold text-[#1A2130] mb-2">
                      UPI, Debt &amp; CIBIL Clarity
                    </h3>
                    <p className="text-sm text-[#364563] leading-relaxed">
                      Understand credit card APR, utilization ratios, UPI subscription leaks, and snowball vs. avalanche payoff strategies in plain language.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTrackFilter("credit");
                      scrollToSection("chapters");
                    }}
                    className="fl-btn fl-btn-dark fl-btn-sm w-fit"
                  >
                    <span className="fl-btn-content">
                      View Credit Chapters <span className="fl-btn-arrow">&rarr;</span>
                    </span>
                  </button>
                </div>
              </div>

              {/* Quick Money Questions Accordion */}
              <div id="faq" className="mt-14 max-w-[780px] mx-auto">
                <h3 className="text-center text-2xl font-extrabold text-[#1A2130] mb-6 tracking-tight">
                  Quick Money Questions
                </h3>
                <div className="flex flex-col gap-3.5">
                  {FAQ_ITEMS.map((item, idx) => {
                    const isOpen = openFaqIdx === idx;
                    return (
                      <div key={item.q} className={`fl-acc-item ${isOpen ? "is-open" : ""}`}>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                          className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left text-sm sm:text-base font-bold text-[#1A2130] hover:bg-[#83B4FF]/10 transition-colors"
                        >
                          <span>{item.q}</span>
                          <span className="fl-acc-icon">+</span>
                        </button>
                        <div className="fl-acc-panel">
                          <div className="overflow-hidden">
                            <div className="px-5 pb-5 text-sm text-[#364563] leading-relaxed">
                              {item.a}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-12 text-center">
                <button
                  type="button"
                  onClick={() => navigateWithCurtain("/signup")}
                  className="fl-btn fl-btn-dark"
                >
                  <span className="fl-btn-content">
                    Create Your Free Fin-Lit Account <span className="fl-btn-arrow">&rarr;</span>
                  </span>
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* GUIDED FINANCIAL CHAPTERS SECTION (Merged from Stitch Chapters Prototype) */}
        <section id="chapters" className="relative z-10 max-w-[1120px] mx-auto px-[6%] py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-9">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 bg-[#121824]/80 text-[#83B4FF] border border-[#83B4FF]/45 px-4 py-1.5 rounded-full text-xs font-semibold mb-4">
                <span className="w-2 h-2 rounded-full bg-[#FDFFE2] shadow-[0_0_8px_#FDFFE2]" />
                <span>Guided Financial Curriculum</span>
              </div>
              <h2 className="text-3xl sm:text-5xl font-extrabold leading-[1.12] tracking-tight text-[#FDFFE2] mb-3">
                Choose Your Next <span className="text-[#83B4FF]">Money Chapter</span>.
              </h2>
              <p className="text-sm sm:text-base text-[#FDFFE2]/75 max-w-xl">
                Work through bite-sized 6-minute INR lessons right here before signing in. Click any chapter to preview lessons and track your progress.
              </p>
            </div>

            <div className="lg:col-span-5 bg-gradient-to-br from-[#212A3D]/90 to-[#121824]/95 border border-[#5A72A0]/60 rounded-2xl p-5 shadow-2xl">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] uppercase tracking-widest font-bold text-[#83B4FF]">
                  Curriculum Mastery
                </span>
                <span className="text-xl font-extrabold text-[#FDFFE2] tabular-nums">
                  {mastery.pct}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#5A72A0]/30 overflow-hidden mb-3">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#83B4FF] to-[#FDFFE2] transition-all duration-500"
                  style={{ width: `${mastery.pct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-[#FDFFE2]/75">
                <span>
                  <strong className="text-[#FDFFE2]">{mastery.doneChapters}</strong> of{" "}
                  {mastery.totalChapters} Chapters Done
                </span>
                <span>
                  <strong className="text-[#FDFFE2]">14-Day</strong> Habit Streak
                </span>
              </div>
            </div>
          </div>

          {/* Track Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-7 border-b border-[#5A72A0]/30">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "all", label: "All Chapters" },
                  { id: "budgeting", label: "Budgeting" },
                  { id: "investing", label: "Investing" },
                  { id: "credit", label: "Credit & Debt" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTrackFilter(tab.id)}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold border transition-all ${
                    trackFilter === tab.id
                      ? "bg-[#83B4FF] border-[#83B4FF] text-[#1A2130] shadow-[0_6px_18px_rgba(131,180,255,0.28)]"
                      : "bg-[#121824]/70 border-[#5A72A0]/50 text-[#FDFFE2]/80 hover:border-[#83B4FF]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-xs font-semibold text-[#FDFFE2]/70">
              Showing {visibleChapters.length} {visibleChapters.length === 1 ? "chapter" : "chapters"}
            </span>
          </div>

          {/* Chapters Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {visibleChapters.map((ch) => {
              const done = ch.lessons.filter((l) => l.done).length;
              const total = ch.lessons.length;
              const pct = Math.round((done / total) * 100);
              const isDone = done === total;
              const isProgress = done > 0 && !isDone;
              const ctaLabel = isDone
                ? "Review Chapter"
                : isProgress
                ? "Resume Chapter"
                : "Start Chapter";

              return (
                <article
                  key={ch.id}
                  onMouseMove={handleCardSpotlight}
                  onClick={() => setActiveChapterId(ch.id)}
                  className={`fl-chapter-card ${ch.active && !isDone ? "is-active-chapter" : ""}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#83B4FF]">
                        {ch.code}
                        <span className="px-2 py-0.5 rounded-md bg-[#83B4FF]/15 text-[#FDFFE2]/85 font-semibold normal-case tracking-normal text-[11px]">
                          {ch.trackLabel}
                        </span>
                      </span>
                      <span
                        className={`text-[11px] font-bold px-3 py-1 rounded-full ${
                          isDone
                            ? "bg-[#FDFFE2] text-[#1A2130]"
                            : isProgress
                            ? "bg-[#83B4FF]/20 border border-[#83B4FF]/55 text-[#83B4FF]"
                            : "bg-[#5A72A0]/25 border border-[#5A72A0]/55 text-[#FDFFE2]"
                        }`}
                      >
                        {isDone
                          ? "✓ Completed"
                          : isProgress
                          ? `In Progress • ${pct}%`
                          : "Ready to Start"}
                      </span>
                    </div>

                    <div className="mt-4">
                      <h3 className="text-lg font-extrabold text-[#FDFFE2] leading-snug mb-1.5">
                        {ch.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#FDFFE2]/75 leading-relaxed mb-3.5">
                        {ch.desc}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {ch.lessons.map((l) => (
                          <span
                            key={l.title}
                            className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#121824]/75 border border-[#5A72A0]/35 text-[#FDFFE2]/80"
                          >
                            {l.done ? "✓ " : ""}
                            {l.title}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 pt-3.5 border-t border-[#5A72A0]/30">
                    <div className="flex-1">
                      <div className="flex justify-between text-[11px] text-[#FDFFE2]/70 font-semibold mb-1.5">
                        <span>
                          {done} / {total} lessons
                        </span>
                        <span>{ch.duration}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#5A72A0]/30 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#83B4FF] to-[#FDFFE2] transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveChapterId(ch.id);
                      }}
                      className={`fl-btn fl-btn-sm ${
                        isProgress ? "fl-btn-primary" : "fl-btn-secondary"
                      }`}
                    >
                      <span className="fl-btn-content">
                        {ctaLabel} <span className="fl-btn-arrow">&rarr;</span>
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* FOOTER & FINAL CTA */}
        <footer
          id="palette"
          className="relative z-10 bg-[#1A2130]/95 border-t border-[#5A72A0]/35 px-[6%] py-14 text-center"
        >
          <div className="max-w-2xl mx-auto mb-8">
            <h3 className="text-2xl sm:text-3xl font-extrabold text-[#FDFFE2] mb-2">
              Ready to take control of your real INR finances?
            </h3>
            <p className="text-sm text-[#FDFFE2]/75 mb-6">
              Track UPI transactions, get AI budget reallocations, monitor subscriptions, and chat with Fin-Lit AI—100% private and zero-credential.
            </p>
            <div className="flex justify-center gap-3.5 flex-wrap">
              <button
                type="button"
                onClick={() => navigateWithCurtain("/signup")}
                className="fl-btn fl-btn-primary"
              >
                <span className="fl-btn-content">
                  Create Free Account <span className="fl-btn-arrow">&rarr;</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => navigateWithCurtain("/login")}
                className="fl-btn fl-btn-secondary"
              >
                <span className="fl-btn-content">Sign In to Workspace</span>
              </button>
            </div>
          </div>

          <p className="text-xs text-[#FDFFE2]/65">
            Fin-Lit &bull; Midnight Sky &amp; Cream AI Personal Financial Intelligence Platform
          </p>
          <div className="flex justify-center gap-4 mt-2.5 text-xs">
            <a href="/privacy" className="text-[#83B4FF] hover:underline font-semibold">
              Privacy Policy
            </a>
            <span className="text-[#5A72A0]">&bull;</span>
            <a href="/terms" className="text-[#83B4FF] hover:underline font-semibold">
              Terms of Service
            </a>
            <span className="text-[#5A72A0]">&bull;</span>
            <a href="/.well-known/security.txt" className="text-[#83B4FF] hover:underline font-semibold">
              Security Contact
            </a>
          </div>
          <div className="flex justify-center gap-2.5 mt-3.5 flex-wrap">
            <span className="px-3 py-1 rounded-md text-xs font-bold bg-[#FDFFE2] text-[#1A2130]">
              #FDFFE2
            </span>
            <span className="px-3 py-1 rounded-md text-xs font-bold bg-[#83B4FF] text-[#1A2130]">
              #83B4FF
            </span>
            <span className="px-3 py-1 rounded-md text-xs font-bold bg-[#5A72A0] text-[#FDFFE2]">
              #5A72A0
            </span>
            <span className="px-3 py-1 rounded-md text-xs font-bold bg-[#1A2130] text-[#FDFFE2] border border-[#5A72A0]/50">
              #1A2130
            </span>
          </div>
        </footer>
      </div>

      {/* =========================================================
          50/30/20 INR BUDGET FRAMEWORK MODAL
         ========================================================= */}
      {isBudgetModalOpen && (
        <div
          className="fixed inset-0 z-[250] flex items-center justify-center p-5 bg-[#0E131E]/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="fl-budget-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsBudgetModalOpen(false);
          }}
        >
          <div className="fl-modal-dialog relative w-full max-w-[540px] p-7 sm:p-8">
            <button
              type="button"
              onClick={() => setIsBudgetModalOpen(false)}
              aria-label="Close modal"
              className="absolute top-5 right-5 w-9 h-9 rounded-full border border-[#5A72A0]/55 bg-[#1A2130]/80 text-[#FDFFE2] hover:bg-[#83B4FF] hover:text-[#1A2130] inline-flex items-center justify-center text-lg transition-all"
            >
              &times;
            </button>

            <div className="inline-flex items-center gap-2 bg-[#83B4FF]/15 text-[#83B4FF] border border-[#83B4FF]/40 px-3.5 py-1 rounded-full text-xs font-semibold mb-3">
              <span className="w-2 h-2 rounded-full bg-[#FDFFE2]" />
              <span>50 / 30 / 20 INR Framework</span>
            </div>

            <h2 id="fl-budget-modal-title" className="text-2xl font-extrabold text-[#FDFFE2] mb-2">
              Budgeting Without Guilt
            </h2>
            <p className="text-sm text-[#FDFFE2]/75">
              Split every monthly take-home paycheck into three clear buckets so bills, lifestyle, and SIPs stay effortlessly balanced.
            </p>

            <div className="flex flex-wrap gap-2 mt-4">
              {[25000, 50000, 85000, 120000].map((inc) => (
                <button
                  key={inc}
                  type="button"
                  onClick={() => setModalIncome(inc)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
                    modalIncome === inc
                      ? "bg-[#83B4FF] border-[#83B4FF] text-[#1A2130]"
                      : "bg-[#1A2130]/75 border-[#5A72A0]/55 text-[#FDFFE2] hover:border-[#83B4FF]"
                  }`}
                >
                  {formatFullINR(inc)} / mo
                </button>
              ))}
            </div>

            <div className="space-y-4 my-6">
              <div>
                <div className="flex justify-between text-xs font-bold mb-1.5">
                  <span>Essentials &amp; Bills</span>
                  <span className="text-[#83B4FF] tabular-nums">
                    50% &bull; {formatFullINR(modalIncome * 0.5)}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#5A72A0]/30 overflow-hidden">
                  <div className="h-full rounded-full bg-[#83B4FF]" style={{ width: "50%" }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold mb-1.5">
                  <span>Lifestyle &amp; Wants</span>
                  <span className="text-[#9BB2DC] tabular-nums">
                    30% &bull; {formatFullINR(modalIncome * 0.3)}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#5A72A0]/30 overflow-hidden">
                  <div className="h-full rounded-full bg-[#5A72A0]" style={{ width: "30%" }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold mb-1.5">
                  <span>Savings &amp; SIP Investing</span>
                  <span className="text-[#FDFFE2] tabular-nums">
                    20% &bull; {formatFullINR(modalIncome * 0.2)}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#5A72A0]/30 overflow-hidden">
                  <div className="h-full rounded-full bg-[#FDFFE2]" style={{ width: "20%" }} />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setIsBudgetModalOpen(false);
                  navigateWithCurtain("/signup");
                }}
                className="fl-btn fl-btn-primary fl-btn-sm"
              >
                <span className="fl-btn-content">
                  Apply Inside Fin-Lit <span className="fl-btn-arrow">&rarr;</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setIsBudgetModalOpen(false)}
                className="fl-btn fl-btn-secondary fl-btn-sm"
              >
                <span className="fl-btn-content">Got It</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          CHAPTER LESSON CHECKLIST MODAL
         ========================================================= */}
      {activeChapter && (
        <div
          className="fixed inset-0 z-[250] flex items-center justify-center p-5 bg-[#0E131E]/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="fl-chapter-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveChapterId(null);
          }}
        >
          <div className="fl-modal-dialog relative w-full max-w-[560px] p-7 sm:p-8">
            <button
              type="button"
              onClick={() => setActiveChapterId(null)}
              aria-label="Close chapter modal"
              className="absolute top-5 right-5 w-9 h-9 rounded-full border border-[#5A72A0]/55 bg-[#1A2130]/80 text-[#FDFFE2] hover:bg-[#83B4FF] hover:text-[#1A2130] inline-flex items-center justify-center text-lg transition-all"
            >
              &times;
            </button>

            <div className="inline-flex items-center gap-2 bg-[#83B4FF]/15 text-[#83B4FF] border border-[#83B4FF]/40 px-3.5 py-1 rounded-full text-xs font-semibold mb-3">
              <span>
                {activeChapter.code} &bull; {activeChapter.trackLabel}
              </span>
            </div>

            <h2 id="fl-chapter-modal-title" className="text-2xl font-extrabold text-[#FDFFE2] mb-1.5">
              {activeChapter.title}
            </h2>
            <p className="text-sm text-[#FDFFE2]/75 mb-5">
              {activeChapter.desc} Click any lesson below to toggle completion.
            </p>

            <ul className="space-y-2.5 mb-6">
              {activeChapter.lessons.map((lesson, idx) => (
                <li key={lesson.title}>
                  <button
                    type="button"
                    onClick={() => toggleLessonDone(activeChapter.id, idx)}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#121824]/75 border border-[#5A72A0]/45 hover:border-[#83B4FF] hover:translate-x-1 transition-all text-left"
                  >
                    <span className="flex items-center gap-3">
                      <span
                        className={`w-5 h-5 rounded-md border-2 inline-flex items-center justify-center text-xs font-extrabold shrink-0 transition-colors ${
                          lesson.done
                            ? "bg-[#FDFFE2] border-[#FDFFE2] text-[#1A2130]"
                            : "border-[#83B4FF] text-transparent"
                        }`}
                      >
                        ✓
                      </span>
                      <span
                        className={`text-sm font-medium ${
                          lesson.done ? "line-through opacity-60" : "text-[#FDFFE2]"
                        }`}
                      >
                        {lesson.title}
                      </span>
                    </span>
                    <span className="text-xs font-bold text-[#83B4FF] shrink-0">
                      {lesson.time}
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => completeAllInChapter(activeChapter.id)}
                className="fl-btn fl-btn-primary fl-btn-sm"
              >
                <span className="fl-btn-content">
                  Complete Chapter <span className="fl-btn-arrow">&rarr;</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveChapterId(null)}
                className="fl-btn fl-btn-secondary fl-btn-sm"
              >
                <span className="fl-btn-content">Back to Chapters</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confetti Canvas & Celebration Toast */}
      <canvas
        ref={celCanvasRef}
        className="fixed inset-0 w-full h-full z-[320] pointer-events-none"
        aria-hidden="true"
      />
      <div
        className={`fl-toast ${toast.visible ? "is-visible" : ""}`}
        role="status"
        aria-live="polite"
      >
        <span className="w-8 h-8 rounded-full bg-[#FDFFE2] text-[#1A2130] inline-flex items-center justify-center font-black shrink-0 shadow-[0_0_16px_rgba(253,255,226,0.45)]">
          ✓
        </span>
        <div>
          <div className="font-extrabold text-sm text-[#FDFFE2] leading-tight">
            {toast.title}
          </div>
          <div className="text-xs text-[#83B4FF] mt-0.5">{toast.sub}</div>
        </div>
      </div>
    </div>
  );
}
