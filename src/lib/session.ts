// Edge-compatible HS256 JWT Session & Pending-MFA Cookie Management
// Check 2.5, R2.2, R2.4: No hardcoded fallback secrets, explicit HS256 algorithm check,
// jti + sessionVersion revocation support, and 24h TTL.

import { SignJWT, jwtVerify } from "jose";
import { NextResponse } from "next/server";

export const SESSION_COOKIE_NAME = "finlit_session";
export const MFA_COOKIE_NAME = "finlit_mfa_pending";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24; // 24 hours
const MFA_PENDING_MAX_AGE_SECONDS = 60 * 5; // 5 minutes

export interface SessionPayload {
  userId: string;
  email: string;
  sv: number; // User.sessionVersion for instant revocation
  jti: string;
}

export interface MfaPendingPayload {
  userId: string;
  email: string;
  sv: number;
  mfaPending: true;
  jti: string;
}

const globalForSecret = globalThis as unknown as {
  __finlitDevEphemeralSecret?: string;
};

function generateRandomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function getSecretKey(): Uint8Array {
  const configured =
    process.env.AUTH_SECRET?.trim() || process.env.NEXTAUTH_SECRET?.trim() || "";

  if (configured && configured.length >= 16) {
    return new TextEncoder().encode(configured);
  }

  // Never allow a hardcoded fallback secret anywhere.
  // In local non-production dev without AUTH_SECRET, generate a random per-process key.
  if (process.env.NODE_ENV !== "production" && !process.env.VERCEL) {
    if (!globalForSecret.__finlitDevEphemeralSecret) {
      globalForSecret.__finlitDevEphemeralSecret = generateRandomHex(32);
    }
    return new TextEncoder().encode(globalForSecret.__finlitDevEphemeralSecret);
  }

  throw new Error(
    "AUTH_SECRET environment variable must be configured with at least 16 characters."
  );
}

export async function signSessionToken(payload: {
  userId: string;
  email: string;
  sv?: number;
}): Promise<string> {
  const jti =
    typeof globalThis.crypto.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : generateRandomHex(16);

  return new SignJWT({
    userId: payload.userId,
    email: payload.email,
    sv: typeof payload.sv === "number" ? payload.sv : 1,
    jti,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });
    if (
      payload.mfaPending === true ||
      typeof payload.userId !== "string" ||
      typeof payload.email !== "string"
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      email: payload.email,
      sv: typeof payload.sv === "number" ? payload.sv : 1,
      jti: typeof payload.jti === "string" ? payload.jti : "",
    };
  } catch {
    return null;
  }
}

export async function signMfaPendingToken(payload: {
  userId: string;
  email: string;
  sv: number;
}): Promise<string> {
  const jti =
    typeof globalThis.crypto.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : generateRandomHex(16);

  return new SignJWT({
    userId: payload.userId,
    email: payload.email,
    sv: payload.sv,
    mfaPending: true,
    jti,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MFA_PENDING_MAX_AGE_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifyMfaPendingToken(
  token: string
): Promise<MfaPendingPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });
    if (
      payload.mfaPending !== true ||
      typeof payload.userId !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.sv !== "number"
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      email: payload.email,
      sv: payload.sv,
      mfaPending: true,
      jti: typeof payload.jti === "string" ? payload.jti : "",
    };
  } catch {
    return null;
  }
}

export function setSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export function setMfaPendingCookie(response: NextResponse, token: string): void {
  response.cookies.set(MFA_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MFA_PENDING_MAX_AGE_SECONDS,
  });
}

export function clearMfaPendingCookie(response: NextResponse): void {
  response.cookies.set(MFA_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}
