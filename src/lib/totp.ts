// Fin-Lit RFC 6238 TOTP Two-Factor Authentication (Zero External Dependencies)
// Uses Node.js built-in crypto for Base32 secrets, HMAC-SHA1 TOTP codes,
// AES-256-GCM secret encryption at rest, and SHA-256 single-use recovery codes.

import crypto from "crypto";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const TOTP_STEP_SECONDS = 30;
const TOTP_DIGITS = 6;

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";

  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

export function base32Decode(input: string): Buffer {
  const cleaned = input.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

export function generateTotpSecret(): string {
  return base32Encode(crypto.randomBytes(20));
}

export function buildOtpAuthUri(email: string, secret: string): string {
  const issuer = "Fin-Lit";
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(email)}`;
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=${TOTP_DIGITS}&period=${TOTP_STEP_SECONDS}`;
}

export function generateTotpCode(secret: string, timestampMs = Date.now()): string {
  const key = base32Decode(secret);
  const counter = Math.floor(timestampMs / 1000 / TOTP_STEP_SECONDS);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));

  const hmac = crypto.createHmac("sha1", key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const otp = binary % Math.pow(10, TOTP_DIGITS);
  return otp.toString().padStart(TOTP_DIGITS, "0");
}

export function verifyTotpCode(
  secret: string,
  code: string,
  windowSteps = 1,
  timestampMs = Date.now()
): boolean {
  const normalized = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(normalized)) return false;

  const candidateBuf = Buffer.from(normalized, "utf8");
  for (let delta = -windowSteps; delta <= windowSteps; delta++) {
    const expected = generateTotpCode(
      secret,
      timestampMs + delta * TOTP_STEP_SECONDS * 1000
    );
    const expectedBuf = Buffer.from(expected, "utf8");
    if (
      candidateBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(candidateBuf, expectedBuf)
    ) {
      return true;
    }
  }
  return false;
}

function deriveEncryptionKey(secretMaterial?: string): Buffer {
  const raw =
    secretMaterial ||
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "";

  if (!raw || raw.length < 16) {
    throw new Error("AUTH_SECRET is required for 2FA secret encryption.");
  }

  return crypto
    .createHash("sha256")
    .update(`finlit-2fa-aes-256-gcm:${raw}`)
    .digest();
}

export function encryptTotpSecret(
  plainSecret: string,
  secretMaterial?: string
): string {
  const key = deriveEncryptionKey(secretMaterial);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plainSecret, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("hex")}.${authTag.toString("hex")}.${encrypted.toString("hex")}`;
}

export function decryptTotpSecret(
  encoded: string,
  secretMaterial?: string
): string {
  const parts = encoded.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed encrypted 2FA secret.");
  }
  const [ivHex, tagHex, dataHex] = parts;
  const key = deriveEncryptionKey(secretMaterial);
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function generateBackupCodes(count = 8): {
  plainCodes: string[];
  hashedCodes: string[];
} {
  const plainCodes: string[] = [];
  const hashedCodes: string[] = [];

  for (let i = 0; i < count; i++) {
    const raw = crypto.randomBytes(4).toString("hex").toUpperCase();
    const formatted = `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
    plainCodes.push(formatted);
    hashedCodes.push(hashBackupCode(formatted));
  }

  return { plainCodes, hashedCodes };
}

export function hashBackupCode(code: string): string {
  const normalized = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return crypto.createHash("sha256").update(`finlit-backup:${normalized}`).digest("hex");
}

export function consumeBackupCode(
  inputCode: string,
  storedHashesJson: string | null | undefined
): { matched: boolean; remainingJson: string } {
  if (!storedHashesJson) {
    return { matched: false, remainingJson: "[]" };
  }

  let hashes: string[] = [];
  try {
    const parsed = JSON.parse(storedHashesJson);
    if (Array.isArray(parsed)) {
      hashes = parsed.filter((h): h is string => typeof h === "string");
    }
  } catch {
    return { matched: false, remainingJson: "[]" };
  }

  const candidateHash = hashBackupCode(inputCode);
  const candidateBuf = Buffer.from(candidateHash, "utf8");
  let matchIndex = -1;

  for (let i = 0; i < hashes.length; i++) {
    const storedBuf = Buffer.from(hashes[i], "utf8");
    if (
      storedBuf.length === candidateBuf.length &&
      crypto.timingSafeEqual(storedBuf, candidateBuf)
    ) {
      matchIndex = i;
      break;
    }
  }

  if (matchIndex === -1) {
    return { matched: false, remainingJson: JSON.stringify(hashes) };
  }

  const next = [...hashes.slice(0, matchIndex), ...hashes.slice(matchIndex + 1)];
  return { matched: true, remainingJson: JSON.stringify(next) };
}
