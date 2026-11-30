import { NextResponse, type NextRequest } from "next/server";
import { clearSessionCookie, revokeCurrentSession } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    await revokeCurrentSession(req);
  } catch {
    // Seguir limpando cookie mesmo se sessão já não existir
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res, req);
  return res;
}
