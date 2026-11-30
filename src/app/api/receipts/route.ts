import { NextResponse, type NextRequest } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { customers, receipts, sales, storeSettings } from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { ApiBusinessError, handleApiError } from "@/lib/api-helpers";
import { generateNextReceiptNumber } from "@/lib/counters";
import { todayIsoDate } from "@/lib/format";

const createReceiptSchema = z.object({
  saleId: z.string().uuid("Venda inválida."),
  description: z.string().trim().min(2).max(500).optional(),
  receivedCents: z.number().int().min(0).optional(),
  paymentMethodSummary: z.string().trim().min(1).max(200).optional(),
  notes: z.string().trim().max(1000).optional().default(""),
});

export async function GET(req: NextRequest) {
  try {
    await requireAuth();
    const db = await getDb();
    const url = new URL(req.url);
    const saleId = url.searchParams.get("saleId");
    const customerId = url.searchParams.get("customerId");

    let rows = await db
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
      .orderBy(desc(receipts.createdAt));

    if (saleId) {
      rows = rows.filter((r) => r.saleId === saleId);
    }
    if (customerId) {
      rows = rows.filter((r) => r.customerId === customerId);
    }

    return NextResponse.json({ receipts: rows });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAuth();
    const body = await req.json();
    const data = createReceiptSchema.parse(body);
    const db = await getDb();

    const [sale] = await db
      .select()
      .from(sales)
      .where(eq(sales.id, data.saleId))
      .limit(1);

    if (!sale) {
      throw new ApiBusinessError("Venda não encontrada.", 404);
    }

    const settingsRows = await db
      .select({ receiptPrefix: storeSettings.receiptPrefix })
      .from(storeSettings)
      .where(eq(storeSettings.id, "default"))
      .limit(1);

    const receiptNumber = await generateNextReceiptNumber(
      db,
      settingsRows[0]?.receiptPrefix || "REC"
    );

    const receivedCents = data.receivedCents ?? sale.paidCents;
    const remainingCents = Math.max(0, sale.totalCents - sale.paidCents);

    const [created] = await db
      .insert(receipts)
      .values({
        receiptNumber,
        saleId: sale.id,
        customerId: sale.customerId,
        issueDate: todayIsoDate(),
        description: data.description || `Recibo referente à venda ${sale.saleNumber}`,
        totalCents: sale.totalCents,
        receivedCents,
        remainingCents,
        paymentMethodSummary: data.paymentMethodSummary || "Conforme negociação",
        notes: data.notes,
      })
      .returning();

    return NextResponse.json({ receipt: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
