import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { authLogs, sessions } from "@/lib/db/schema";

export const SESSION_COOKIE_NAME = "otica_marra_session";

type RateEntry = {
  count: number;
  resetAt: number;
};

const globalRate = globalThis as unknown as {
  __oticaMarraLoginRate?: Map<string, RateEntry>;
};

const loginAttempts = globalRate.__oticaMarraLoginRate ?? new Map<string, RateEntry>();
globalRate.__oticaMarraLoginRate = loginAttempts;

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET?.trim() ||
    process.env.APP_PASSWORD?.trim() ||
    "otica-marra-fallback-dev-secret-key"
  );
}

function hashToken(token: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(token)
    .digest("hex");
}

function sha256(value: string): Buffer {
  return crypto.createHash("sha256").update(value, "utf8").digest();
}

export function isPasswordConfigured(): boolean {
  return Boolean(
    process.env.APP_PASSWORD_HASH?.trim() || process.env.APP_PASSWORD?.trim()
  );
}

export function verifyPassword(candidate: string): boolean {
  const hashEnv = process.env.APP_PASSWORD_HASH?.trim();
  if (hashEnv && hashEnv.startsWith("scrypt:")) {
    const parts = hashEnv.split(":");
    if (parts.length === 3) {
      const [, salt, storedHex] = parts;
      const derived = crypto.scryptSync(candidate, salt, 64);
      const storedBuf = Buffer.from(storedHex, "hex");
      if (derived.length === storedBuf.length) {
        return crypto.timingSafeEqual(derived, storedBuf);
      }
    }
    return false;
  }

  const plainEnv = process.env.APP_PASSWORD;
  if (!plainEnv) {
    return false;
  }

  const a = sha256(candidate);
  const b = sha256(plainEnv);
  return crypto.timingSafeEqual(a, b);
}

export function checkLoginRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    return { allowed: true };
  }
  if (entry.count >= 12) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((entry.resetAt - now) / 1000),
    };
  }
  return { allowed: true };
}

export function recordFailedLoginAttempt(ip: string): void {
  const now = Date.now();
  const existing = loginAttempts.get(ip);
  if (!existing || existing.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
  } else {
    existing.count += 1;
  }
}

export function clearLoginRateLimit(ip: string): void {
  loginAttempts.delete(ip);
}

export function getRequestMeta(req?: NextRequest | Request): {
  ipAddress: string;
  userAgent: string;
} {
  if (!req) return { ipAddress: "local", userAgent: "" };
  const forwarded = req.headers.get("x-forwarded-for");
  const ipAddress =
    (forwarded ? forwarded.split(",")[0]?.trim() : null) ||
    req.headers.get("x-real-ip") ||
    "local";
  const userAgent = (req.headers.get("user-agent") || "").slice(0, 240);
  return { ipAddress, userAgent };
}

export async function logAuthEvent(
  event: string,
  meta: { ipAddress?: string; userAgent?: string }
): Promise<void> {
  const db = await getDb();
  await db.insert(authLogs).values({
    event,
    ipAddress: meta.ipAddress ?? "",
    userAgent: meta.userAgent ?? "",
  });
}

export async function createSession(req?: NextRequest | Request): Promise<{
  token: string;
  sessionId: string;
  expiresAt: Date;
}> {
  const db = await getDb();
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const ttlDays = Math.max(
    1,
    Number.parseInt(process.env.SESSION_TTL_DAYS || "7", 10) || 7
  );
  const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);
  const meta = getRequestMeta(req);

  const [created] = await db
    .insert(sessions)
    .values({
      tokenHash,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      expiresAt,
    })
    .returning({ id: sessions.id });

  await logAuthEvent("LOGIN_SUCCESS", meta);

  return { token, sessionId: created.id, expiresAt };
}

function shouldUseSecureCookie(req?: NextRequest | Request): boolean {
  if (process.env.FORCE_SECURE_COOKIE === "true") return true;
  if (!req) return false;
  const proto = req.headers.get("x-forwarded-proto");
  if (proto === "https") return true;
  return req.url.startsWith("https://");
}

export function attachSessionCookie(
  res: NextResponse,
  token: string,
  expiresAt: Date,
  req?: NextRequest | Request
): void {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(req),
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie(
  res: NextResponse,
  req?: NextRequest | Request
): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(req),
    path: "/",
    maxAge: 0,
  });
}

export type ActiveSession = {
  id: string;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
};

type CachedSessionEntry = {
  session: ActiveSession;
  cachedUntil: number;
};

const globalSessionCache = globalThis as unknown as {
  __oticaMarraSessionCache?: Map<string, CachedSessionEntry>;
};

const sessionCache =
  globalSessionCache.__oticaMarraSessionCache ??
  new Map<string, CachedSessionEntry>();
globalSessionCache.__oticaMarraSessionCache = sessionCache;

const SESSION_CACHE_TTL_MS = 60_000;

export function clearSessionCache(sessionId?: string): void {
  if (!sessionId) {
    sessionCache.clear();
    return;
  }
  for (const [key, entry] of sessionCache.entries()) {
    if (entry.session.id === sessionId) {
      sessionCache.delete(key);
    }
  }
}

export async function getCurrentSession(): Promise<ActiveSession | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const tokenHash = hashToken(token);
    const nowMs = Date.now();
    const cached = sessionCache.get(tokenHash);
    if (
      cached &&
      cached.cachedUntil > nowMs &&
      new Date(cached.session.expiresAt).getTime() > nowMs
    ) {
      return cached.session;
    }

    const db = await getDb();
    const now = new Date(nowMs);

    const rows = await db
      .select({
        id: sessions.id,
        createdAt: sessions.createdAt,
        lastSeenAt: sessions.lastSeenAt,
        expiresAt: sessions.expiresAt,
        ipAddress: sessions.ipAddress,
        userAgent: sessions.userAgent,
      })
      .from(sessions)
      .where(
        and(
          eq(sessions.tokenHash, tokenHash),
          isNull(sessions.revokedAt),
          gt(sessions.expiresAt, now)
        )
      )
      .limit(1);

    const session = rows[0];
    if (!session) {
      sessionCache.delete(tokenHash);
      return null;
    }

    sessionCache.set(tokenHash, {
      session,
      cachedUntil: nowMs + SESSION_CACHE_TTL_MS,
    });

    // Atualiza last_seen_at em background no máximo a cada 5 minutos
    if (nowMs - new Date(session.lastSeenAt).getTime() > 5 * 60_000) {
      void db
        .update(sessions)
        .set({ lastSeenAt: now })
        .where(eq(sessions.id, session.id))
        .catch(() => undefined);
    }

    return session;
  } catch {
    return null;
  }
}

export class UnauthorizedError extends Error {
  constructor(message = "Sessão expirada ou não autenticada.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export async function requireAuth(): Promise<ActiveSession> {
  const session = await getCurrentSession();
  if (!session) {
    throw new UnauthorizedError();
  }
  return session;
}

export async function requirePageAuth(): Promise<ActiveSession> {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function revokeCurrentSession(req?: NextRequest | Request): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return;

  const db = await getDb();
  const tokenHash = hashToken(token);
  sessionCache.delete(tokenHash);
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(eq(sessions.tokenHash, tokenHash));

  await logAuthEvent("LOGOUT", getRequestMeta(req));
}
