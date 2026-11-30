import { NextResponse, type NextRequest } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import {
  customers,
  installments,
  prescriptions,
  receipts,
  saleItems,
  salePayments,
  sales,
} from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { ApiBusinessError, handleApiError, isValidUuid } from "@/lib/api-helpers";

const updateSaleSchema = z.object({
  deliveryStatus: z.enum(["EM_PRODUCAO", "PRONTO", "ENTREGUE"]).optional(),
  deliveryDeadline: z.string().trim().max(30).optional(),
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
      throw new ApiBusinessError("Venda não encontrada.", 404);
    }

    const db = await getDb();
    const [rows, items, payments, saleInstallments, saleReceipts] =
      await Promise.all([
        db
          .select()
          .from(sales)
          .where(and(eq(sales.id, id), isNull(sales.deletedAt)))
          .limit(1),
        db.select().from(saleItems).where(eq(saleItems.saleId, id)),
        db.select().from(salePayments).where(eq(salePayments.saleId, id)),
        db
          .select()
          .from(installments)
          .where(eq(installments.saleId, id))
          .orderBy(installments.installmentNumber),
        db
          .select()
          .from(receipts)
          .where(eq(receipts.saleId, id))
          .orderBy(desc(receipts.createdAt)),
      ]);

    const sale = rows[0];
    if (!sale) {
      throw new ApiBusinessError("Venda não encontrada.", 404);
    }

    const [customerRows, rxRows] = await Promise.all([
      db
        .select()
        .from(customers)
        .where(eq(customers.id, sale.customerId))
        .limit(1),
      sale.prescriptionId
        ? db
            .select()
            .from(prescriptions)
            .where(eq(prescriptions.id, sale.prescriptionId))
            .limit(1)
        : Promise.resolve([]),
    ]);
    const customer = customerRows[0];
    const prescription = rxRows[0] ?? null;

    return NextResponse.json({
      sale,
      customer: customer ?? null,
      items,
      payments,
      installments: saleInstallments,
      receipts: saleReceipts,
      prescription,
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
      throw new ApiBusinessError("Venda inválida.", 400);
    }
    const body = await req.json();
    const data = updateSaleSchema.parse(body);

    const db = await getDb();
    const [updated] = await db
      .update(sales)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(sales.id, id), isNull(sales.deletedAt)))
      .returning();

    if (!updated) {
      throw new ApiBusinessError("Venda não encontrada.", 404);
    }
    return NextResponse.json({ sale: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
