import { NextResponse, type NextRequest } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import {
  financialTransactions,
  products,
  stockMovements,
  suppliers,
} from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { ApiBusinessError, handleApiError, isValidUuid } from "@/lib/api-helpers";

const supplierUpdateSchema = z.object({
  name: z.string().trim().min(2).max(180).optional(),
  document: z.string().trim().max(30).optional(),
  phone: z.string().trim().max(30).optional(),
  whatsapp: z.string().trim().max(30).optional(),
  email: z.string().trim().max(150).optional(),
  address: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth();
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      throw new ApiBusinessError("Fornecedor inválido.", 400);
    }

    const db = await getDb();
    const [rows, supplierProducts, supplierMovements, supplierExpenses] =
      await Promise.all([
        db
          .select()
          .from(suppliers)
          .where(and(eq(suppliers.id, id), isNull(suppliers.deletedAt)))
          .limit(1),
        db
          .select()
          .from(products)
          .where(and(eq(products.supplierId, id), isNull(products.deletedAt)))
          .orderBy(products.name),
        db
          .select({
            id: stockMovements.id,
            productId: stockMovements.productId,
            productName: products.name,
            productSku: products.sku,
            type: stockMovements.type,
            quantity: stockMovements.quantity,
            unitCostCents: stockMovements.unitCostCents,
            reason: stockMovements.reason,
            createdAt: stockMovements.createdAt,
          })
          .from(stockMovements)
          .innerJoin(products, eq(stockMovements.productId, products.id))
          .where(eq(stockMovements.supplierId, id))
          .orderBy(desc(stockMovements.createdAt)),
        db
          .select()
          .from(financialTransactions)
          .where(
            and(
              eq(financialTransactions.supplierId, id),
              eq(financialTransactions.type, "EXPENSE"),
              isNull(financialTransactions.deletedAt)
            )
          )
          .orderBy(desc(financialTransactions.dueDate)),
      ]);

    const supplier = rows[0];
    if (!supplier) {
      throw new ApiBusinessError("Fornecedor não encontrado.", 404);
    }

    return NextResponse.json({
      supplier,
      products: supplierProducts,
      stockMovements: supplierMovements,
      purchases: supplierExpenses,
    });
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
      throw new ApiBusinessError("Fornecedor inválido.", 400);
    }
    const body = await req.json();
    const data = supplierUpdateSchema.parse(body);

    const db = await getDb();
    const [updated] = await db
      .update(suppliers)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(suppliers.id, id), isNull(suppliers.deletedAt)))
      .returning();

    if (!updated) {
      throw new ApiBusinessError("Fornecedor não encontrado.", 404);
    }
    return NextResponse.json({ supplier: updated });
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
      throw new ApiBusinessError("Fornecedor inválido.", 400);
    }
    const db = await getDb();
    const [deleted] = await db
      .update(suppliers)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(suppliers.id, id), isNull(suppliers.deletedAt)))
      .returning();

    if (!deleted) {
      throw new ApiBusinessError("Fornecedor não encontrado.", 404);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
