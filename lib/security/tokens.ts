import { createHash, randomBytes } from "node:crypto";
import { rules } from "@/lib/config/rules";

const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

/**
 * Random base62 string carrying at least `bits` bits of randomness, built with
 * rejection sampling so every character is equally likely.
 */
export function randomBase62(bits: number = rules.security.tokenMinBits): string {
  const length = Math.max(rules.security.slugMinChars, Math.ceil(bits / Math.log2(ALPHABET.length)));
  let out = "";
  while (out.length < length) {
    for (const byte of randomBytes(length * 2)) {
      if (byte < 248 && out.length < length) out += ALPHABET[byte % 62];
    }
  }
  return out;
}

/** Board slug for /b/[slug]: unguessable, ≥10 characters, ≥128 bits (brief → Security). */
export const generateBoardSlug = () => randomBase62();

/** Secret link token (recipient reveal links, post edit links). */
export const generateToken = () => randomBase62(rules.security.tokenMinBits + 64);

/** Tokens are stored hashed so a database leak doesn't expose working links. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
