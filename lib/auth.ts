import "server-only";

import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { db } from "@/lib/db";

const cookieName = "fieldwork_session";
const sessionLifetime = 7 * 24 * 60 * 60;
const attemptWindow = 15 * 60;
const maxAttempts = 10;
const scryptOptions = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, scryptOptions, (error, derived) => {
      if (error) reject(error);
      else resolve(derived);
    });
  });
}

function nowSeconds() {
  return Math.floor(Date.now() / 1000);
}

export async function hasOwner() {
  const client = await db();
  return (await client.execute("SELECT 1 FROM auth_owner WHERE id = 1")).rows.length > 0;
}

export function setupAvailable() {
  return Boolean(process.env.CRM_SETUP_CODE?.trim());
}

export function matchesSetupCode(code: string) {
  const configured = process.env.CRM_SETUP_CODE?.trim();
  return Boolean(configured && timingSafeEqual(digest(code.trim()), digest(configured)));
}

export async function allowAuthAttempt(action: "signup" | "signin") {
  const client = await db();
  const windowStart = Math.floor(nowSeconds() / attemptWindow) * attemptWindow;
  const result = await client.execute({
    sql: `INSERT INTO auth_attempts (action, window_start, count) VALUES (?, ?, 1)
      ON CONFLICT (action) DO UPDATE SET window_start = excluded.window_start,
      count = CASE WHEN auth_attempts.window_start = excluded.window_start THEN min(auth_attempts.count + 1, ?) ELSE 1 END
      RETURNING count`,
    args: [action, windowStart, maxAttempts + 1],
  });
  return Number(result.rows[0].count) <= maxAttempts;
}

export async function createOwner(email: string, password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  const client = await db();
  const result = await client.execute({
    sql: "INSERT INTO auth_owner (id, email, password_hash) VALUES (1, ?, ?) ON CONFLICT(id) DO NOTHING",
    args: [email, salt.toString("base64url") + "." + key.toString("base64url")],
  });
  return result.rowsAffected === 1;
}

export async function matchesOwner(email: string, password: string) {
  const client = await db();
  const owner = (await client.execute("SELECT email, password_hash FROM auth_owner WHERE id = 1")).rows[0];
  if (!owner) return false;
  const [salt, stored] = String(owner.password_hash).split(".");
  if (!salt || !stored) return false;
  const expected = Buffer.from(stored, "base64url");
  if (expected.length !== 64) return false;
  const candidate = await derive(password, Buffer.from(salt, "base64url"));
  return timingSafeEqual(expected, candidate) && owner.email === email;
}

function tokenHash(token?: string) {
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? digest(token).toString("hex") : "";
}

export async function isAuthenticated() {
  const key = tokenHash((await cookies()).get(cookieName)?.value);
  if (!key) return false;
  const client = await db();
  const result = await client.execute({
    sql: "SELECT 1 FROM auth_sessions WHERE token_hash = ? AND expires_at > ?",
    args: [key, nowSeconds()],
  });
  return result.rows.length > 0;
}

export async function startSession(action: "signup" | "signin") {
  const client = await db();
  const jar = await cookies();
  const oldKey = tokenHash(jar.get(cookieName)?.value);
  const token = randomBytes(32).toString("base64url");
  const now = nowSeconds();
  await client.batch([
    { sql: "DELETE FROM auth_sessions WHERE expires_at <= ? OR token_hash = ?", args: [now, oldKey] },
    { sql: "INSERT INTO auth_sessions (token_hash, expires_at) VALUES (?, ?)", args: [tokenHash(token), now + sessionLifetime] },
    { sql: "DELETE FROM auth_attempts WHERE action = ?", args: [action] },
  ], "write");
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "";
  const loopback = /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host);
  jar.set(cookieName, token, {
    httpOnly: true, secure: !loopback || requestHeaders.get("x-forwarded-proto") === "https",
    sameSite: "lax", path: "/", maxAge: sessionLifetime,
  });
}

export async function endSession() {
  const jar = await cookies();
  const key = tokenHash(jar.get(cookieName)?.value);
  if (key) {
    const client = await db();
    await client.execute({ sql: "DELETE FROM auth_sessions WHERE token_hash = ?", args: [key] });
  }
  jar.delete(cookieName);
}
