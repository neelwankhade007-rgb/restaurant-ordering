import bcrypt from "bcryptjs";
import { Hono } from "hono";
import { getCookie } from "hono/cookie";
import {
  clearSessionCookie,
  createAdminSession,
  deleteSessionByRawToken,
  requireAdmin,
  SESSION_COOKIE_NAME,
  setSessionCookie,
  type AdminEnv,
} from "../auth";
import db from "../database";

interface AdminUserRow {
  id: number;
  username: string;
  password_hash: string;
  full_name: string | null;
  is_active: number;
}

const adminAuthRoutes = new Hono<AdminEnv>();

// Opportunistic cleanup of expired sessions on login
function pruneExpiredSessions() {
  db.prepare("DELETE FROM admin_sessions WHERE expires_at <= ?").run(
    new Date().toISOString()
  );
}

adminAuthRoutes.post("/login", async (c) => {
  c.header("Cache-Control", "no-store");

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON request body." }, 400);
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return c.json({ error: "Request body must be a JSON object." }, 400);
  }

  const raw = body as Record<string, unknown>;
  const username = typeof raw.username === "string" ? raw.username.trim() : "";
  const password = typeof raw.password === "string" ? raw.password : "";
  const rememberMe = raw.remember_me === true;

  if (!username || !password) {
    return c.json({ error: "Username and password are required." }, 400);
  }

  const user = db
    .prepare<[string], AdminUserRow>(
      `SELECT id, username, password_hash, full_name, is_active
       FROM admin_users
       WHERE username = ?`
    )
    .get(username);

  if (!user || user.is_active !== 1) {
    // Still run bcrypt compare against a dummy hash? Keep response generic and fast-safe.
    return c.json({ error: "Invalid username or password." }, 401);
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    return c.json({ error: "Invalid username or password." }, 401);
  }

  pruneExpiredSessions();
  const { rawToken, maxAgeSeconds } = createAdminSession(user.id, rememberMe);
  setSessionCookie(c, rawToken, maxAgeSeconds);

  return c.json({
    admin: {
      id: user.id,
      username: user.username,
      full_name: user.full_name,
    },
  });
});

adminAuthRoutes.post("/logout", (c) => {
  c.header("Cache-Control", "no-store");
  const rawToken = getCookie(c, SESSION_COOKIE_NAME);
  deleteSessionByRawToken(rawToken);
  clearSessionCookie(c);
  return c.json({ status: "ok" });
});

adminAuthRoutes.get("/me", requireAdmin, (c) => {
  return c.json({
    admin: c.get("admin"),
  });
});

export default adminAuthRoutes;
