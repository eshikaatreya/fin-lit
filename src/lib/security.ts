// Fin-Lit Centralized Security Helpers
// Trusted IP extraction, distributed DB rate limiting, CSRF origin checks,
// Turnstile bot verification, XSS/CSV sanitization, ownership helpers, and safe audit logging.

import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import prisma from "./prisma";

const IP_PATTERN = /^[a-fA-F0-9:.,\s]{3,64}$/;

/**
 * Extract the real client IP strictly from trusted edge/platform headers.
 * Never blindly trust the attacker-controlled leftmost value of X-Forwarded-For.
 */
export function getTrustedClientIp(request?: NextRequest): string {
  if (!request) return "unknown";

  // 1. Vercel's edge-injected header (cannot be forged by external clients on Vercel)
  const vercelFwd = request.headers.get("x-vercel-forwarded-for");
  if (vercelFwd) {
    const parts = vercelFwd.split(",").map((s) => s.trim()).filter(Boolean);
    const candidate = parts[parts.length - 1];
    if (candidate && IP_PATTERN.test(candidate)) return candidate.slice(0, 45);
  }

  // 2. Cloudflare edge header (if routed behind Cloudflare)
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp && IP_PATTERN.test(cfIp)) return cfIp.slice(0, 45);

  // 3. Trusted reverse proxy x-real-ip
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp && IP_PATTERN.test(realIp)) return realIp.slice(0, 45);

  // 4. Fallback: rightmost proxy-appended IP in x-forwarded-for (never leftmost)
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff.split(",").map((s) => s.trim()).filter(Boolean);
    const rightmost = parts[parts.length - 1];
    if (rightmost && IP_PATTERN.test(rightmost)) return rightmost.slice(0, 45);
  }

  return process.env.NODE_ENV === "production" ? "unknown" : "127.0.0.1";
}

/**
 * Allowed application origins for strict CSRF and URL generation checks.
 */
export function getAllowedOrigins(): Set<string> {
  const origins = new Set<string>();
  const addOrigin = (raw?: string) => {
    if (!raw) return;
    try {
      const normalized = raw.includes("://") ? raw : `https://${raw}`;
      const u = new URL(normalized);
      origins.add(u.origin.toLowerCase());
    } catch {
      // ignore malformed env values
    }
  };

  addOrigin(process.env.APP_URL);
  addOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  addOrigin(process.env.VERCEL_URL);
  addOrigin("https://fin-lit-three.vercel.app");

  if (process.env.NODE_ENV !== "production") {
    origins.add("http://localhost:3000");
    origins.add("http://127.0.0.1:3000");
    origins.add("http://localhost:3001");
  }

  return origins;
}

/**
 * CSRF protection for cookie-authenticated state-changing requests (POST/PUT/PATCH/DELETE).
 * Enforces Sec-Fetch-Site and Origin/Referer allowlist matching.
 */
export function assertSameOrigin(request: NextRequest): NextResponse | null {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return null;
  }

  const fetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (fetchSite === "cross-site") {
    return NextResponse.json(
      { error: "Cross-site state-changing requests are forbidden." },
      { status: 403 }
    );
  }

  const allowed = getAllowedOrigins();
  const originHeader = request.headers.get("origin");
  const refererHeader = request.headers.get("referer");

  if (originHeader) {
    try {
      const origin = new URL(originHeader).origin.toLowerCase();
      if (!allowed.has(origin)) {
        return NextResponse.json(
          { error: "Request origin is not permitted." },
          { status: 403 }
        );
      }
      return null;
    } catch {
      return NextResponse.json(
        { error: "Invalid Origin header." },
        { status: 403 }
      );
    }
  }

  if (refererHeader) {
    try {
      const refOrigin = new URL(refererHeader).origin.toLowerCase();
      if (!allowed.has(refOrigin)) {
        return NextResponse.json(
          { error: "Request referer origin is not permitted." },
          { status: 403 }
        );
      }
      return null;
    } catch {
      return NextResponse.json(
        { error: "Invalid Referer header." },
        { status: 403 }
      );
    }
  }

  // Non-browser curl/API calls without Origin/Referer: require same-origin Fetch metadata
  // or allow non-browser clients only when sec-fetch-mode is absent (server-to-server / tests).
  const fetchMode = request.headers.get("sec-fetch-mode");
  if (fetchMode && fetchSite !== "same-origin" && fetchSite !== "none") {
    return NextResponse.json(
      { error: "Missing Origin header on browser mutation request." },
      { status: 403 }
    );
  }

  return null;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Shared PostgreSQL-backed distributed rate limiter (survives serverless restarts and scales across instances).
 */
export async function checkRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): Promise<RateLimitResult> {
  const { key, limit, windowMs } = params;
  const now = new Date();
  const hashedKey = `rl:${crypto.createHash("sha256").update(key).digest("hex").slice(0, 40)}`;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.rateLimitBucket.findUnique({
        where: { key: hashedKey },
      });

      if (!existing || existing.expiresAt <= now) {
        const expiresAt = new Date(now.getTime() + windowMs);
        await tx.rateLimitBucket.upsert({
          where: { key: hashedKey },
          create: {
            key: hashedKey,
            count: 1,
            windowStart: now,
            expiresAt,
          },
          update: {
            count: 1,
            windowStart: now,
            expiresAt,
          },
        });
        return {
          allowed: true,
          remaining: Math.max(0, limit - 1),
          retryAfterSeconds: Math.ceil(windowMs / 1000),
        };
      }

      const updated = await tx.rateLimitBucket.update({
        where: { key: hashedKey },
        data: { count: { increment: 1 } },
      });

      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((updated.expiresAt.getTime() - now.getTime()) / 1000)
      );

      return {
        allowed: updated.count <= limit,
        remaining: Math.max(0, limit - updated.count),
        retryAfterSeconds,
      };
    });

    // Probabilistic cleanup of expired buckets (~2% of calls)
    if (Math.random() < 0.02) {
      prisma.rateLimitBucket
        .deleteMany({ where: { expiresAt: { lt: now } } })
        .catch(() => {});
    }

    return result;
  } catch (err: any) {
    // Log sanitized failure without blocking legit traffic if DB table is still initializing
    console.error("Rate limit check error:", err?.code || err?.name || "DB_ERROR");
    return {
      allowed: true,
      remaining: limit,
      retryAfterSeconds: 60,
    };
  }
}

export function rateLimitExceededResponse(retryAfterSeconds: number): NextResponse {
  return NextResponse.json(
    {
      error: `Too many requests. Please wait ${retryAfterSeconds} seconds and try again.`,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
      },
    }
  );
}

/**
 * Verify Cloudflare Turnstile bot token on public forms when configured,
 * and reject non-empty honeypot fields unconditionally.
 */
export async function verifyBotProtection(params: {
  turnstileToken?: string;
  honeypot?: string;
  ip: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (params.honeypot && params.honeypot.trim().length > 0) {
    return { ok: false, error: "Automated submission rejected." };
  }

  const secretKey = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secretKey) {
    return { ok: true };
  }

  if (!params.turnstileToken || params.turnstileToken.trim().length < 10) {
    return { ok: false, error: "Please complete the human verification check." };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const formData = new URLSearchParams();
    formData.append("secret", secretKey);
    formData.append("response", params.turnstileToken.trim());
    if (params.ip && params.ip !== "unknown") {
      formData.append("remoteip", params.ip);
    }

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formData.toString(),
      signal: controller.signal,
    });

    if (!res.ok) {
      return { ok: false, error: "Verification service unavailable. Please retry." };
    }
    const data = (await res.json()) as { success?: boolean };
    if (!data.success) {
      return { ok: false, error: "Bot verification failed. Please try again." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Verification timed out. Please try again." };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Escape untrusted strings before inserting into HTML transactional emails.
 */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Neutralize spreadsheet formula triggers (=, +, -, @, tab, CR) on CSV text fields.
 */
export function neutralizeCsvCell(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  if (/^[=+\-@\t\r]/.test(trimmed)) {
    return `'${trimmed}`;
  }
  return trimmed;
}

/**
 * Sanitize filenames used in Content-Disposition headers.
 */
export function sanitizeFilename(input: string, fallback = "user"): string {
  const cleaned = input
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  return cleaned || fallback;
}

/**
 * Strictly validate post-login redirect targets to allow only same-origin relative paths.
 */
export function validateSafeRedirectPath(raw?: string | null): string {
  if (!raw || typeof raw !== "string") return "/";
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\r\n\0]/.test(trimmed) ||
    trimmed.startsWith("/api/")
  ) {
    return "/";
  }
  return trimmed;
}

/**
 * Verify a TransactionCategory belongs to the current user or is a system default category.
 */
export async function resolveOwnedCategory(categoryId: string, userId: string) {
  return prisma.transactionCategory.findFirst({
    where: {
      id: categoryId,
      OR: [{ isSystemDefault: true }, { userId }],
    },
  });
}

/**
 * Safe audit logger: never logs passwords, raw tokens, or email PII.
 */
export async function writeAuditLog(params: {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
  ipAddress?: string;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        details: params.details ? JSON.stringify(params.details) : null,
        ipAddress: params.ipAddress ?? null,
      },
    });
  } catch (err: any) {
    console.error("Audit log write failed:", err?.code || err?.name || "UNKNOWN");
  }
}

/**
 * Generic 500 error responder that never leaks Prisma internals, stack traces, or URLs with keys.
 */
export function safeServerError(context: string, error: unknown): NextResponse {
  const errName =
    error && typeof error === "object" && "name" in error
      ? String((error as any).name)
      : "Error";
  const errCode =
    error && typeof error === "object" && "code" in error
      ? String((error as any).code)
      : "";
  console.error(`[${context}] ${errName}${errCode ? ` (${errCode})` : ""}`);
  return NextResponse.json(
    { error: "An internal server error occurred. Please try again." },
    { status: 500 }
  );
}

/**
 * True only in local non-Vercel development.
 */
export function isLocalDevOnly(): boolean {
  return process.env.NODE_ENV === "development" && !process.env.VERCEL;
}

/**
 * True when demo/simulation tools should be blocked (production by default).
 */
export function isProductionEnvironment(): boolean {
  return (
    process.env.VERCEL_ENV === "production" ||
    (process.env.NODE_ENV === "production" && process.env.ENABLE_DEMO_TOOLS !== "true")
  );
}
