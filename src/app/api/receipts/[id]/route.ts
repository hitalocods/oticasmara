import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { customers, receipts, sales, storeSettings } from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { ApiBusinessError, handleApiError, isValidUuid } from "@/lib/api-helpers";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth();
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      throw new ApiBusinessError("Recibo não encontrado.", 404);
    }

    const db = await getDb();
    const rows = await db
      .select({
        id: receipts.id,
        receiptNumber: receipts.receiptNumber,
        saleId: receipts.saleId,
        saleNumber: sales.saleNumber,
        customerId: receipts.customerId,
        customerName: customers.fullName,
        customerCpf: customers.cpf,
        customerPhone: customers.phone,
        issueDate: receipts.issueDate,
        description: receipts.description,
        totalCents: receipts.totalCents,
        receivedCents: receipts.receivedCents,
        remainingCents: receipts.remainingCents,
        paymentMethodSummary: receipts.paymentMethodSummary,
        notes: receipts.notes,
        createdAt: receipts.createdAt,
      })
      .from(receipts)
      .innerJoin(customers, eq(receipts.customerId, customers.id))
      .innerJoin(sales, eq(receipts.saleId, sales.id))
      .where(eq(receipts.id, id))
      .limit(1);

    if (!rows[0]) {
      throw new ApiBusinessError("Recibo não encontrado.", 404);
    }

    const [settings] = await db
      .select()
      .from(storeSettings)
      .where(eq(storeSettings.id, "default"))
      .limit(1);

    return NextResponse.json({
      receipt: rows[0],
      store: settings ?? null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
