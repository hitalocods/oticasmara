import { NextResponse, type NextRequest } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { products, stockMovements } from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { ApiBusinessError, handleApiError, isValidUuid } from "@/lib/api-helpers";

const productUpdateSchema = z.object({
  name: z.string().trim().min(2).max(180).optional(),
  sku: z.string().trim().min(1).max(80).optional(),
  barcode: z.string().trim().max(80).optional(),
  category: z.enum(["ARMACOES", "LENTES", "OCULOS_SOL", "ACESSORIOS", "OUTROS"]).optional(),
  brand: z.string().trim().max(100).optional(),
  model: z.string().trim().max(100).optional(),
  color: z.string().trim().max(60).optional(),
  size: z.string().trim().max(60).optional(),
  costCents: z.number().int().min(0).optional(),
  salePriceCents: z.number().int().min(0).optional(),
  minStock: z.number().int().min(0).optional(),
  supplierId: z.string().uuid().nullable().optional(),
  description: z.string().trim().max(2000).optional(),
  imageFileId: z.string().uuid().nullable().optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth();
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      throw new ApiBusinessError("Produto inválido.", 400);
    }

    const db = await getDb();
    const rows = await db
      .select()
      .from(products)
      .where(and(eq(products.id, id), isNull(products.deletedAt)))
      .limit(1);

    if (!rows[0]) {
      throw new ApiBusinessError("Produto não encontrado.", 404);
    }

    const movements = await db
      .select()
      .from(stockMovements)
      .where(eq(stockMovements.productId, id))
      .orderBy(desc(stockMovements.createdAt))
      .limit(50);

    return NextResponse.json({ product: rows[0], movements });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth();
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      throw new ApiBusinessError("Produto inválido.", 400);
    }
    const body = await req.json();
    const data = productUpdateSchema.parse(body);

    const db = await getDb();
    const [updated] = await db
      .update(products)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(products.id, id), isNull(products.deletedAt)))
      .returning();

    if (!updated) {
      throw new ApiBusinessError("Produto não encontrado.", 404);
    }
    return NextResponse.json({ product: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth();
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      throw new ApiBusinessError("Produto inválido.", 400);
    }

    const db = await getDb();
    const [deleted] = await db
      .update(products)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(products.id, id), isNull(products.deletedAt)))
      .returning();

    if (!deleted) {
      throw new ApiBusinessError("Produto não encontrado.", 404);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
