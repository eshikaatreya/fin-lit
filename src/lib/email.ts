// Fin-Lit Transactional Email Helper
// Check 2.3, 5.5, R2.2, 1.4: Strict origin allowlist (never trusts spoofable Host/X-Forwarded-Host),
// sanitized error logging, and AbortController timeout.

import crypto from "crypto";
import { NextRequest } from "next/server";
import { getAllowedOrigins, isLocalDevOnly } from "./security";

export function generateAuthToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashAuthToken(rawToken);
  return { rawToken, tokenHash };
}

export function hashAuthToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

/**
 * Returns the canonical trusted application base URL.
 * NEVER trusts client-controlled Host, X-Forwarded-Host, or X-Forwarded-Proto headers.
 */
export function getAppBaseUrl(_request?: NextRequest): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "https:" || (isLocalDevOnly() && parsed.protocol === "http:")) {
        return parsed.origin;
      }
    } catch {
      // fall through to verified platform URL
    }
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    const prodOrigin = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
    if (getAllowedOrigins().has(prodOrigin.toLowerCase())) {
      return prodOrigin;
    }
  }

  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  }

  if (process.env.NODE_ENV === "production") {
    return "https://fin-lit-three.vercel.app";
  }

  return "http://localhost:3000";
}

export interface EmailDispatchResult {
  delivered: boolean;
  provider: "resend" | "preview";
}

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailDispatchResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.RESEND_FROM_EMAIL?.trim() || "Fin-Lit <onboarding@resend.dev>";

  if (!apiKey) {
    return { delivered: false, provider: "preview" };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      // Sanitized logging: log HTTP status code only, never raw provider body/secrets
      console.error(`Resend email delivery failed (HTTP ${res.status})`);
      return { delivered: false, provider: "preview" };
    }

    return { delivered: true, provider: "resend" };
  } catch (err: any) {
    console.error("Email dispatch error:", err?.name || "FETCH_FAILED");
    return { delivered: false, provider: "preview" };
  } finally {
    clearTimeout(timeout);
  }
}
