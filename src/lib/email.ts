import crypto from "crypto";
import { NextRequest } from "next/server";

export function generateAuthToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashAuthToken(rawToken);
  return { rawToken, tokenHash };
}

export function hashAuthToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function getAppBaseUrl(request?: NextRequest): string {
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/+$/, "");
  }
  if (request) {
    const proto = request.headers.get("x-forwarded-proto") || "https";
    const host =
      request.headers.get("x-forwarded-host") ||
      request.headers.get("host") ||
      "localhost:3000";
    return `${proto}://${host}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return "http://localhost:3000";
}

export interface EmailDispatchResult {
  delivered: boolean;
  provider: "resend" | "preview";
  error?: string;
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
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("Resend email delivery failed:", errText);
      return { delivered: false, provider: "preview", error: errText };
    }

    return { delivered: true, provider: "resend" };
  } catch (err: any) {
    console.error("Email dispatch error:", err);
    return {
      delivered: false,
      provider: "preview",
      error: err?.message || "Email dispatch failed",
    };
  }
}
