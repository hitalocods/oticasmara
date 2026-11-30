import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import {
  customers,
  financialTransactions,
  installments,
  receipts,
  sales,
  storeSettings,
} from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { ApiBusinessError, handleApiError, isValidUuid } from "@/lib/api-helpers";
import { generateNextReceiptNumber } from "@/lib/counters";
import { PAYMENT_METHOD_LABELS, todayIsoDate } from "@/lib/format";

const payInstallmentSchema = z.object({
  paymentMethod: z
    .enum(["DINHEIRO", "PIX", "DEBITO", "CREDITO", "TRANSFERENCIA", "OUTROS"])
    .default("PIX"),
  paymentDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  generateReceipt: z.boolean().default(true),
  notes: z.string().trim().max(500).optional().default(""),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth();
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      throw new ApiBusinessError("Parcela inválida.", 400);
    }

    const body = await req.json().catch(() => ({}));
    const data = payInstallmentSchema.parse(body);
    const paymentDate = data.paymentDate || todayIsoDate();

    const db = await getDb();
    const result = await db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(installments)
        .where(eq(installments.id, id))
        .limit(1);

      const inst = rows[0];
      if (!inst) {
        throw new ApiBusinessError("Parcela não encontrada.", 404);
      }
      if (inst.status === "PAID") {
        throw new ApiBusinessError("Esta parcela já foi paga.", 400);
      }
      if (inst.status === "CANCELLED") {
        throw new ApiBusinessError("Esta parcela foi cancelada.", 400);
      }

      const [sale] = await tx
        .select()
        .from(sales)
        .where(eq(sales.id, inst.saleId))
        .limit(1);

      const [customer] = await tx
        .select()
        .from(customers)
        .where(eq(customers.id, inst.customerId))
        .limit(1);

      if (!sale || !customer) {
        throw new ApiBusinessError("Venda ou cliente vinculado não encontrado.", 404);
      }

      // 1. Marcar parcela como paga
      const [updatedInstallment] = await tx
        .update(installments)
        .set({
          status: "PAID",
          paidAt: paymentDate,
          paidMethod: data.paymentMethod,
          notes: data.notes,
        })
        .where(eq(installments.id, id))
        .returning();

      // 2. Criar entrada real no caixa
      const methodLabel =
        PAYMENT_METHOD_LABELS[data.paymentMethod] ?? data.paymentMethod;
      await tx.insert(financialTransactions).values({
        type: "INCOME",
        category: "Recebimentos de parcelas",
        description: `Parcela ${inst.installmentNumber}/${inst.totalInstallments} - ${sale.saleNumber} (${customer.fullName})`,
        amountCents: inst.amountCents,
        dueDate: inst.dueDate,
        paymentDate,
        paymentMethod: data.paymentMethod,
        status: "PAID",
        customerId: customer.id,
        saleId: sale.id,
        installmentId: inst.id,
        notes: data.notes,
      });

      // 3. Recalcular total pago da venda e status
      const newPaidCents = sale.paidCents + inst.amountCents;
      const remainingInstallments = await tx
        .select()
        .from(installments)
        .where(eq(installments.saleId, sale.id));

      const hasPending = remainingInstallments.some(
        (item) => item.id !== inst.id && item.status === "PENDING"
      );

      const newPaymentStatus =
        !hasPending && newPaidCents >= sale.totalCents ? "PAID" : "PARTIAL";

      const [updatedSale] = await tx
        .update(sales)
        .set({
          paidCents: newPaidCents,
          paymentStatus: newPaymentStatus,
          updatedAt: new Date(),
        })
        .where(eq(sales.id, sale.id))
        .returning();

      let createdReceipt = null;
      if (data.generateReceipt) {
        const settingsRows = await tx
          .select({ receiptPrefix: storeSettings.receiptPrefix })
          .from(storeSettings)
          .where(eq(storeSettings.id, "default"))
          .limit(1);

        const receiptNumber = await generateNextReceiptNumber(
          tx as unknown as typeof db,
          settingsRows[0]?.receiptPrefix || "REC"
        );

        const [rec] = await tx
          .insert(receipts)
          .values({
            receiptNumber,
            saleId: sale.id,
            customerId: customer.id,
            issueDate: paymentDate,
            description: `Recebimento da parcela ${inst.installmentNumber}/${inst.totalInstallments} referente à venda ${sale.saleNumber}`,
            totalCents: sale.totalCents,
            receivedCents: inst.amountCents,
            remainingCents: Math.max(0, sale.totalCents - newPaidCents),
            paymentMethodSummary: methodLabel,
            notes: data.notes,
          })
          .returning();
        createdReceipt = rec;
      }

      return {
        installment: updatedInstallment,
        sale: updatedSale,
        receipt: createdReceipt,
      };
    });

    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
