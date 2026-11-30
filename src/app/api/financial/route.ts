import { NextResponse, type NextRequest } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { customers, financialTransactions, suppliers } from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { resolvePeriodRange, todayIsoDate } from "@/lib/format";

const financialSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]),
  category: z.string().trim().min(1, "Informe a categoria.").max(100),
  description: z.string().trim().min(2, "Informe a descrição.").max(250),
  amountCents: z.number().int().min(1, "O valor deve ser maior que zero."),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
  paymentDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional()
    .default(null),
  paymentMethod: z.string().trim().min(1).max(40).default("DINHEIRO"),
  status: z.enum(["PAID", "PENDING"]).default("PAID"),
  customerId: z.string().uuid().nullable().optional().default(null),
  supplierId: z.string().uuid().nullable().optional().default(null),
  notes: z.string().trim().max(2000).optional().default(""),
});

export async function GET(req: NextRequest) {
  try {
    await requireAuth();
    const db = await getDb();
    const url = new URL(req.url);
    const typeFilter = url.searchParams.get("type") || "ALL";
    const categoryFilter = url.searchParams.get("category") || "ALL";
    const statusFilter = url.searchParams.get("status") || "ALL";
    const preset = url.searchParams.get("preset");
    const fromParam = url.searchParams.get("from");
    const toParam = url.searchParams.get("to");
    const useAllDates = url.searchParams.get("allDates") === "1";

    const range = resolvePeriodRange(preset || "month", fromParam, toParam);

    const allRows = await db
      .select({
        id: financialTransactions.id,
        type: financialTransactions.type,
        category: financialTransactions.category,
        description: financialTransactions.description,
        amountCents: financialTransactions.amountCents,
        dueDate: financialTransactions.dueDate,
        paymentDate: financialTransactions.paymentDate,
        paymentMethod: financialTransactions.paymentMethod,
        status: financialTransactions.status,
        customerId: financialTransactions.customerId,
        customerName: customers.fullName,
        supplierId: financialTransactions.supplierId,
        supplierName: suppliers.name,
        saleId: financialTransactions.saleId,
        installmentId: financialTransactions.installmentId,
        notes: financialTransactions.notes,
        createdAt: financialTransactions.createdAt,
      })
      .from(financialTransactions)
      .leftJoin(customers, eq(financialTransactions.customerId, customers.id))
      .leftJoin(suppliers, eq(financialTransactions.supplierId, suppliers.id))
      .where(isNull(financialTransactions.deletedAt))
      .orderBy(
        desc(financialTransactions.dueDate),
        desc(financialTransactions.createdAt)
      );

    // Saldo atual global: soma de todas as entradas pagas menos todas as saídas pagas
    let currentBalanceCents = 0;
    let totalPendingExpensesCents = 0;
    const today = todayIsoDate();

    for (const r of allRows) {
      if (r.status === "PAID") {
        if (r.type === "INCOME") currentBalanceCents += r.amountCents;
        if (r.type === "EXPENSE") currentBalanceCents -= r.amountCents;
      } else if (r.type === "EXPENSE" && r.status === "PENDING") {
        totalPendingExpensesCents += r.amountCents;
      }
    }

    const filtered = allRows
      .map((r) => ({
        ...r,
        effectiveDate:
          r.status === "PAID" ? r.paymentDate || r.dueDate : r.dueDate,
        isOverdue: r.status === "PENDING" && r.dueDate < today,
      }))
      .filter((r) => {
        if (typeFilter !== "ALL" && r.type !== typeFilter) return false;
        if (categoryFilter !== "ALL" && r.category !== categoryFilter)
          return false;
        if (statusFilter === "OVERDUE") {
          if (!r.isOverdue) return false;
        } else if (statusFilter !== "ALL" && r.status !== statusFilter) {
          return false;
        }
        if (!useAllDates) {
          const d = r.effectiveDate;
          if (d < range.from || d > range.to) return false;
        }
        return true;
      });

    let periodIncomesCents = 0;
    let periodExpensesPaidCents = 0;
    let periodExpensesPendingCents = 0;

    for (const r of filtered) {
      if (r.type === "INCOME" && r.status === "PAID") {
        periodIncomesCents += r.amountCents;
      } else if (r.type === "EXPENSE") {
        if (r.status === "PAID") periodExpensesPaidCents += r.amountCents;
        else periodExpensesPendingCents += r.amountCents;
      }
    }

    return NextResponse.json({
      transactions: filtered,
      range,
      summary: {
        currentBalanceCents,
        totalPendingExpensesCents,
        periodIncomesCents,
        periodExpensesPaidCents,
        periodExpensesPendingCents,
        periodResultCents: periodIncomesCents - periodExpensesPaidCents,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAuth();
    const body = await req.json();
    const data = financialSchema.parse(body);

    const paymentDate =
      data.status === "PAID"
        ? data.paymentDate || data.dueDate || todayIsoDate()
        : null;

    const db = await getDb();
    const [created] = await db
      .insert(financialTransactions)
      .values({
        type: data.type,
        category: data.category,
        description: data.description,
        amountCents: data.amountCents,
        dueDate: data.dueDate,
        paymentDate,
        paymentMethod: data.paymentMethod,
        status: data.status,
        customerId: data.customerId,
        supplierId: data.supplierId,
        notes: data.notes,
      })
      .returning();

    return NextResponse.json({ transaction: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
