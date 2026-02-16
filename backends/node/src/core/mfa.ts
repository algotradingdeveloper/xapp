import crypto from "node:crypto";
import * as OTPAuth from "otpauth";

// ──────────────────────────────────────────────
// TOTP secret generation
// ──────────────────────────────────────────────

/**
 * Generate a cryptographically random TOTP secret, returned as a base32-encoded string.
 */
export function generateSecret(): string {
  const secret = new OTPAuth.Secret({ size: 20 });
  return secret.base32;
}

// ──────────────────────────────────────────────
// Provisioning URI
// ──────────────────────────────────────────────

/**
 * Build an `otpauth://totp/...` URI suitable for QR-code rendering.
 */
export function generateTotpUri(secret: string, email: string, issuer: string): string {
  const totp = new OTPAuth.TOTP({
    issuer,
    label: email,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secret),
  });

  return totp.toString();
}

// ──────────────────────────────────────────────
// TOTP verification
// ──────────────────────────────────────────────

/**
 * Verify a TOTP code against a base32-encoded secret.
 * Uses a window of 1 (accepts previous, current, and next period).
 */
export function verifyTotp(secret: string, token: string): boolean {
  const totp = new OTPAuth.TOTP({
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secret),
  });

  const delta = totp.validate({ token, window: 1 });
  return delta !== null;
}

// ──────────────────────────────────────────────
// Recovery codes
// ──────────────────────────────────────────────

/**
 * Generate a set of one-time-use recovery codes in `XXXX-XXXX` format.
 */
export function generateRecoveryCodes(count: number = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const part1 = crypto.randomBytes(2).toString("hex").toUpperCase();
    const part2 = crypto.randomBytes(2).toString("hex").toUpperCase();
    codes.push(`${part1}-${part2}`);
  }
  return codes;
}
