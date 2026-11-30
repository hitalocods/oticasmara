import { NextResponse, type NextRequest } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import {
  customers,
  financialTransactions,
  installments,
  prescriptions,
  receipts,
  saleItems,
  sales,
} from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { ApiBusinessError, handleApiError, isValidUuid } from "@/lib/api-helpers";

const customerUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(180).optional(),
  cpf: z.string().trim().max(20).optional(),
  phone: z.string().trim().max(30).optional(),
  birthDate: z.string().trim().max(20).optional(),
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
      throw new ApiBusinessError("Cliente não encontrado.", 404);
    }

    const db = await getDb();
    const [
      customerRows,
      customerPrescriptions,
      customerSales,
      customerInstallments,
      customerPayments,
      customerReceipts,
    ] = await Promise.all([
      db
        .select()
        .from(customers)
        .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
        .limit(1),
      db
        .select()
        .from(prescriptions)
        .where(
          and(eq(prescriptions.customerId, id), isNull(prescriptions.deletedAt))
        )
        .orderBy(desc(prescriptions.prescriptionDate), desc(prescriptions.createdAt)),
      db
        .select()
        .from(sales)
        .where(and(eq(sales.customerId, id), isNull(sales.deletedAt)))
        .orderBy(desc(sales.saleDate), desc(sales.createdAt)),
      db
        .select()
        .from(installments)
        .where(eq(installments.customerId, id))
        .orderBy(installments.dueDate),
      db
        .select()
        .from(financialTransactions)
        .where(
          and(
            eq(financialTransactions.customerId, id),
            eq(financialTransactions.type, "INCOME"),
            isNull(financialTransactions.deletedAt)
          )
        )
        .orderBy(desc(financialTransactions.paymentDate), desc(financialTransactions.createdAt)),
      db
        .select()
        .from(receipts)
        .where(eq(receipts.customerId, id))
        .orderBy(desc(receipts.createdAt)),
    ]);

    const customer = customerRows[0];
    if (!customer) {
      throw new ApiBusinessError("Cliente não encontrado.", 404);
    }

    const itemsBySale = new Map<string, (typeof saleItems.$inferSelect)[]>();
    if (customerSales.length > 0) {
      const allSaleItems = await db.select().from(saleItems);
      const saleIds = new Set(customerSales.map((s) => s.id));
      for (const item of allSaleItems) {
        if (saleIds.has(item.saleId)) {
          const arr = itemsBySale.get(item.saleId) ?? [];
          arr.push(item);
          itemsBySale.set(item.saleId, arr);
        }
      }
    }

    const activeSales = customerSales.filter((s) => s.paymentStatus !== "CANCELLED");
    const totalPurchasedCents = activeSales.reduce((acc, s) => acc + s.totalCents, 0);
    const totalPaidCents = activeSales.reduce((acc, s) => acc + s.paidCents, 0);
    const totalPendingCents = customerInstallments
      .filter((i) => i.status === "PENDING")
      .reduce((acc, i) => acc + i.amountCents, 0);

    return NextResponse.json({
      customer,
      summary: {
        totalPurchasedCents,
        totalPaidCents,
        totalPendingCents,
        salesCount: activeSales.length,
        prescriptionsCount: customerPrescriptions.length,
        glassesCount: activeSales.filter((s) => s.isPrescriptionGlasses).length,
      },
      prescriptions: customerPrescriptions,
      sales: customerSales.map((s) => ({
        ...s,
        items: itemsBySale.get(s.id) ?? [],
      })),
      installments: customerInstallments,
      payments: customerPayments,
      receipts: customerReceipts,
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
      throw new ApiBusinessError("Cliente inválido.", 400);
    }
    const body = await req.json();
    const data = customerUpdateSchema.parse(body);

    const db = await getDb();
    const [updated] = await db
      .update(customers)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
      .returning();

    if (!updated) {
      throw new ApiBusinessError("Cliente não encontrado.", 404);
    }

    return NextResponse.json({ customer: updated });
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
      throw new ApiBusinessError("Cliente inválido.", 400);
    }

    const db = await getDb();
    const [deleted] = await db
      .update(customers)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
      .returning();

    if (!deleted) {
      throw new ApiBusinessError("Cliente não encontrado.", 404);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
