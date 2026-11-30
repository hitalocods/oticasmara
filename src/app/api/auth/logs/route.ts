import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { authLogs } from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    await requireAuth();
    const db = await getDb();
    const logs = await db
      .select()
      .from(authLogs)
      .orderBy(desc(authLogs.createdAt))
      .limit(40);

    return NextResponse.json({ logs });
  } catch (err) {
    return handleApiError(err);
  }
}
