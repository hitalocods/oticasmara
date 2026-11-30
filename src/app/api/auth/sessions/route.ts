import { NextResponse, type NextRequest } from "next/server";
import { and, desc, eq, gt, isNull, ne } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { sessions } from "@/lib/db/schema";
import {
  clearSessionCache,
  getRequestMeta,
  logAuthEvent,
  requireAuth,
} from "@/lib/auth";
import { handleApiError, isValidUuid } from "@/lib/api-helpers";

export async function GET() {
  try {
    const current = await requireAuth();
    const db = await getDb();
    const now = new Date();

    const rows = await db
      .select({
        id: sessions.id,
        userAgent: sessions.userAgent,
        ipAddress: sessions.ipAddress,
        createdAt: sessions.createdAt,
        lastSeenAt: sessions.lastSeenAt,
        expiresAt: sessions.expiresAt,
      })
      .from(sessions)
      .where(and(isNull(sessions.revokedAt), gt(sessions.expiresAt, now)))
      .orderBy(desc(sessions.lastSeenAt));

    return NextResponse.json({
      currentSessionId: current.id,
      sessions: rows.map((s) => ({
        ...s,
        isCurrent: s.id === current.id,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const current = await requireAuth();
    const db = await getDb();
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    const mode = url.searchParams.get("mode");
    const now = new Date();

    if (mode === "others") {
      await db
        .update(sessions)
        .set({ revokedAt: now })
        .where(and(ne(sessions.id, current.id), isNull(sessions.revokedAt)));
      clearSessionCache();
      await logAuthEvent("REVOKE_OTHER_SESSIONS", getRequestMeta(req));
      return NextResponse.json({ ok: true });
    }

    if (!id || !isValidUuid(id)) {
      return NextResponse.json(
        { error: "Identificador de sessão inválido." },
        { status: 400 }
      );
    }

    await db
      .update(sessions)
      .set({ revokedAt: now })
      .where(eq(sessions.id, id));
    clearSessionCache(id);
    await logAuthEvent("REVOKE_SESSION", getRequestMeta(req));

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
