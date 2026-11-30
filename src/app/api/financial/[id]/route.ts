import { NextResponse, type NextRequest } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { financialTransactions } from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { ApiBusinessError, handleApiError, isValidUuid } from "@/lib/api-helpers";
import { todayIsoDate } from "@/lib/format";

const updateSchema = z.object({
  category: z.string().trim().min(1).max(100).optional(),
  description: z.string().trim().min(2).max(250).optional(),
  amountCents: z.number().int().min(1).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  paymentMethod: z.string().trim().min(1).max(40).optional(),
  status: z.enum(["PAID", "PENDING"]).optional(),
  customerId: z.string().uuid().nullable().optional(),
  supplierId: z.string().uuid().nullable().optional(),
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
      throw new ApiBusinessError("Lançamento inválido.", 400);
    }

    const db = await getDb();
    const rows = await db
      .select()
      .from(financialTransactions)
      .where(
        and(
          eq(financialTransactions.id, id),
          isNull(financialTransactions.deletedAt)
        )
      )
      .limit(1);

    if (!rows[0]) {
      throw new ApiBusinessError("Lançamento não encontrado.", 404);
    }
    return NextResponse.json({ transaction: rows[0] });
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
      throw new ApiBusinessError("Lançamento inválido.", 400);
    }

    const body = await req.json();
    const data = updateSchema.parse(body);

    const db = await getDb();
    const existingRows = await db
      .select()
      .from(financialTransactions)
      .where(
        and(
          eq(financialTransactions.id, id),
          isNull(financialTransactions.deletedAt)
        )
      )
      .limit(1);

    const existing = existingRows[0];
    if (!existing) {
      throw new ApiBusinessError("Lançamento não encontrado.", 404);
    }

    const nextStatus = data.status ?? existing.status;
    const nextPaymentDate =
      nextStatus === "PAID"
        ? data.paymentDate ?? existing.paymentDate ?? todayIsoDate()
        : null;

    const [updated] = await db
      .update(financialTransactions)
      .set({
        ...data,
        status: nextStatus,
        paymentDate: nextPaymentDate,
        updatedAt: new Date(),
      })
      .where(eq(financialTransactions.id, id))
      .returning();

    return NextResponse.json({ transaction: updated });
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
      throw new ApiBusinessError("Lançamento inválido.", 400);
    }

    const db = await getDb();
    const existingRows = await db
      .select()
      .from(financialTransactions)
      .where(
        and(
          eq(financialTransactions.id, id),
          isNull(financialTransactions.deletedAt)
        )
      )
      .limit(1);

    const existing = existingRows[0];
    if (!existing) {
      throw new ApiBusinessError("Lançamento não encontrado.", 404);
    }

    if (existing.saleId || existing.installmentId) {
      throw new ApiBusinessError(
        "Lançamentos vinculados a vendas ou parcelas devem ser gerenciados pelo cancelamento da venda.",
        409
      );
    }

    await db
      .update(financialTransactions)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(financialTransactions.id, id));

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
