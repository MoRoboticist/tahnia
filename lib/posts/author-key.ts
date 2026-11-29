import "server-only";
import { cookies } from "next/headers";
import { generateToken } from "@/lib/security/tokens";

/**
 * Contributors' "author key": a random secret in an httpOnly cookie that lets the
 * same browser edit or delete its own posts. Stored hashed on each post.
 */
export const AUTHOR_COOKIE = "tahnia_author";
const ONE_YEAR = 60 * 60 * 24 * 365;

export async function readAuthorKey(): Promise<string | null> {
  const value = (await cookies()).get(AUTHOR_COOKIE)?.value;
  return value && /^[0-9A-Za-z]{20,64}$/.test(value) ? value : null;
}

/** Reads the key, creating it if this browser doesn't have one yet (server actions and route handlers only). */
export async function ensureAuthorKey(): Promise<string> {
  const existing = await readAuthorKey();
  if (existing) return existing;
  const key = generateToken();
  await setAuthorKey(key);
  return key;
}

export async function setAuthorKey(key: string) {
  (await cookies()).set(AUTHOR_COOKIE, key, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ONE_YEAR,
  });
}
