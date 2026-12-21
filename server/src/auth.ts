import { createHash, randomBytes } from "node:crypto";
import type { Context, Next } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import db from "./database";

export const SESSION_COOKIE_NAME = "admin_session";
const DAY_SECONDS = 60 * 60 * 24;
const REMEMBER_SECONDS = DAY_SECONDS * 30;

export interface AuthenticatedAdmin {
  id: number;
  username: string;
  full_name: string | null;
}

export type AdminEnv = {
  Variables: {
    admin: AuthenticatedAdmin;
    sessionId: number;
  };
};

interface SessionJoinRow {
  session_id: number;
  admin_id: number;
  username: string;
  full_name: string | null;
  expires_at: string;
  is_active: number;
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createAdminSession(adminId: number, rememberMe: boolean): {
  rawToken: string;
  maxAgeSeconds: number;
  expiresAtIso: string;
} {
  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(rawToken);
  const maxAgeSeconds = rememberMe ? REMEMBER_SECONDS : DAY_SECONDS;
  const expiresAtIso = new Date(Date.now() + maxAgeSeconds * 1000).toISOString();

  db.prepare(
    `INSERT INTO admin_sessions (admin_id, token_hash, remember_me, expires_at, last_seen_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(adminId, tokenHash, rememberMe ? 1 : 0, expiresAtIso, new Date().toISOString());

  return { rawToken, maxAgeSeconds, expiresAtIso };
}

export function setSessionCookie(c: Context, rawToken: string, maxAgeSeconds: number) {
  setCookie(c, SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "Lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export function clearSessionCookie(c: Context) {
  deleteCookie(c, SESSION_COOKIE_NAME, {
    path: "/",
    httpOnly: true,
    sameSite: "Lax",
    secure: process.env.NODE_ENV === "production",
  });
}

export function deleteSessionByRawToken(rawToken: string | undefined) {
  if (!rawToken) return;
  const tokenHash = hashSessionToken(rawToken);
  db.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").run(tokenHash);
}

const selectSessionStmt = db.prepare<[string], SessionJoinRow>(
  `SELECT
     s.id AS session_id,
     u.id AS admin_id,
     u.username,
     u.full_name,
     s.expires_at,
     u.is_active
   FROM admin_sessions s
   JOIN admin_users u ON u.id = s.admin_id
   WHERE s.token_hash = ?`
);

const deleteSessionStmt = db.prepare<[number]>(
  "DELETE FROM admin_sessions WHERE id = ?"
);

const updateLastSeenStmt = db.prepare<[string, number]>(
  "UPDATE admin_sessions SET last_seen_at = ? WHERE id = ?"
);

export function getAdminFromCookie(c: Context): {
  admin: AuthenticatedAdmin;
  sessionId: number;
} | null {
  const rawToken = getCookie(c, SESSION_COOKIE_NAME);
  if (!rawToken || rawToken.length < 16) return null;

  const tokenHash = hashSessionToken(rawToken);
  const row = selectSessionStmt.get(tokenHash);
  if (!row) return null;

  const now = Date.now();
  const expiresMs = Date.parse(row.expires_at);
  if (row.is_active !== 1 || Number.isNaN(expiresMs) || expiresMs <= now) {
    deleteSessionStmt.run(row.session_id);
    return null;
  }

  updateLastSeenStmt.run(new Date(now).toISOString(), row.session_id);

  return {
    sessionId: row.session_id,
    admin: {
      id: row.admin_id,
      username: row.username,
      full_name: row.full_name,
    },
  };
}

export async function requireAdmin(c: Context<AdminEnv>, next: Next) {
  c.header("Cache-Control", "no-store");
  const session = getAdminFromCookie(c);
  if (!session) {
    return c.json({ error: "Authentication required." }, 401);
  }
  c.set("admin", session.admin);
  c.set("sessionId", session.sessionId);
  await next();
}
