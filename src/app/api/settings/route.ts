import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { storeSettings } from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { invalidateStoreSettingsCache } from "@/lib/settings-cache";

const settingsUpdateSchema = z.object({
  tradeName: z.string().min(1, "Nome fantasia é obrigatório.").max(120).optional(),
  legalName: z.string().max(160).optional(),
  cnpj: z.string().max(30).optional(),
  phone: z.string().max(30).optional(),
  whatsapp: z.string().max(30).optional(),
  address: z.string().max(300).optional(),
  logoFileId: z.string().uuid().nullable().optional(),
  receiptFooter: z.string().max(500).optional(),
  receiptPrefix: z.string().min(1).max(10).optional(),
  defaultMinStock: z.number().int().min(0).max(9999).optional(),
  themeAccent: z.enum(["wine", "wine-deep", "rose-taupe"]).optional(),
  sidebarSubtitle: z.string().max(60).optional(),
  whatsappReceiptTemplate: z.string().max(600).optional(),
});

export async function GET() {
  try {
    await requireAuth();
    const db = await getDb();
    const rows = await db
      .select()
      .from(storeSettings)
      .where(eq(storeSettings.id, "default"))
      .limit(1);

    return NextResponse.json({ settings: rows[0] ?? null });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireAuth();
    const body = await req.json();
    const data = settingsUpdateSchema.parse(body);

    const db = await getDb();
    const [updated] = await db
      .update(storeSettings)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(storeSettings.id, "default"))
      .returning();

    invalidateStoreSettingsCache();
    return NextResponse.json({ settings: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
