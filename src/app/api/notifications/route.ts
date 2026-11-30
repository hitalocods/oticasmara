import { NextResponse } from "next/server";
import { and, eq, isNull, lte, asc } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  customers,
  financialTransactions,
  installments,
  products,
  sales,
} from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { addDaysIsoDate, todayIsoDate } from "@/lib/format";

export async function GET() {
  try {
    await requireAuth();
    const db = await getDb();
    const today = todayIsoDate();
    const soon = addDaysIsoDate(today, 5);

    const [allProducts, overdueInstallments, pendingExpenses] = await Promise.all([
      db
        .select({
          id: products.id,
          name: products.name,
          sku: products.sku,
          stockQty: products.stockQty,
          minStock: products.minStock,
        })
        .from(products)
        .where(isNull(products.deletedAt)),
      db
        .select({
          id: installments.id,
          saleId: installments.saleId,
          saleNumber: sales.saleNumber,
          customerId: installments.customerId,
          customerName: customers.fullName,
          installmentNumber: installments.installmentNumber,
          totalInstallments: installments.totalInstallments,
          amountCents: installments.amountCents,
          dueDate: installments.dueDate,
        })
        .from(installments)
        .innerJoin(customers, eq(installments.customerId, customers.id))
        .innerJoin(sales, eq(installments.saleId, sales.id))
        .where(
          and(
            eq(installments.status, "PENDING"),
            lte(installments.dueDate, today),
            isNull(sales.deletedAt)
          )
        )
        .orderBy(asc(installments.dueDate))
        .limit(20),
      db
        .select({
          id: financialTransactions.id,
          description: financialTransactions.description,
          category: financialTransactions.category,
          amountCents: financialTransactions.amountCents,
          dueDate: financialTransactions.dueDate,
        })
        .from(financialTransactions)
        .where(
          and(
            eq(financialTransactions.type, "EXPENSE"),
            eq(financialTransactions.status, "PENDING"),
            lte(financialTransactions.dueDate, soon),
            isNull(financialTransactions.deletedAt)
          )
        )
        .orderBy(asc(financialTransactions.dueDate))
        .limit(20),
    ]);

    const lowStockProducts = allProducts
      .filter((p) => p.stockQty <= p.minStock)
      .sort((a, b) => a.stockQty - b.stockQty);

    const totalCount =
      lowStockProducts.length +
      overdueInstallments.length +
      pendingExpenses.length;

    return NextResponse.json({
      totalCount,
      lowStockProducts,
      overdueInstallments,
      pendingExpenses,
      today,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
