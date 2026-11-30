import { NextResponse, type NextRequest } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  customers,
  financialTransactions,
  installments,
  products,
  salePayments,
  sales,
} from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { getCachedStoreSettings } from "@/lib/settings-cache";
import {
  PAYMENT_METHOD_LABELS,
  addDaysIsoDate,
  resolvePeriodRange,
  todayIsoDate,
} from "@/lib/format";

export async function GET(req: NextRequest) {
  try {
    await requireAuth();
    const db = await getDb();
    const url = new URL(req.url);
    const presetParam = url.searchParams.get("preset") || "month";
    const fromParam = url.searchParams.get("from");
    const toParam = url.searchParams.get("to");

    const range = resolvePeriodRange(presetParam, fromParam, toParam);
    const today = todayIsoDate();
    const currentMonthPrefix = today.slice(0, 7);

    // Executar todas as consultas independentes no Neon em paralelo (1 único round-trip)
    const [
      store,
      allSales,
      allTransactions,
      pendingInstallments,
      activeCustomers,
      activeProducts,
      allPayments,
    ] = await Promise.all([
      getCachedStoreSettings(),
      db
        .select({
          id: sales.id,
          saleNumber: sales.saleNumber,
          customerId: sales.customerId,
          customerName: customers.fullName,
          saleDate: sales.saleDate,
          totalCents: sales.totalCents,
          paidCents: sales.paidCents,
          paymentStatus: sales.paymentStatus,
          createdAt: sales.createdAt,
        })
        .from(sales)
        .innerJoin(customers, eq(sales.customerId, customers.id))
        .where(isNull(sales.deletedAt))
        .orderBy(desc(sales.saleDate), desc(sales.createdAt)),
      db
        .select()
        .from(financialTransactions)
        .where(isNull(financialTransactions.deletedAt))
        .orderBy(desc(financialTransactions.createdAt)),
      db
        .select({
          amountCents: installments.amountCents,
          dueDate: installments.dueDate,
        })
        .from(installments)
        .innerJoin(sales, eq(installments.saleId, sales.id))
        .where(and(eq(installments.status, "PENDING"), isNull(sales.deletedAt))),
      db
        .select({ id: customers.id })
        .from(customers)
        .where(isNull(customers.deletedAt)),
      db
        .select({
          id: products.id,
          name: products.name,
          stockQty: products.stockQty,
          minStock: products.minStock,
        })
        .from(products)
        .where(isNull(products.deletedAt)),
      db.select().from(salePayments),
    ]);

    const activeSales = allSales.filter((s) => s.paymentStatus !== "CANCELLED");

    const periodSales = activeSales.filter(
      (s) => s.saleDate >= range.from && s.saleDate <= range.to
    );

    const monthRevenueCents = activeSales
      .filter((s) => s.saleDate.startsWith(currentMonthPrefix))
      .reduce((acc, s) => acc + s.totalCents, 0);

    const periodRevenueCents = periodSales.reduce(
      (acc, s) => acc + s.totalCents,
      0
    );

    let totalIncomesCents = 0;
    let totalExpensesCents = 0;
    let globalBalanceCents = 0;
    let pendingPayablesCents = 0;

    const expenseByCategoryMap = new Map<string, number>();

    for (const tx of allTransactions) {
      if (tx.status === "PAID") {
        if (tx.type === "INCOME") globalBalanceCents += tx.amountCents;
        else globalBalanceCents -= tx.amountCents;

        const effDate = tx.paymentDate || tx.dueDate;
        if (effDate >= range.from && effDate <= range.to) {
          if (tx.type === "INCOME") {
            totalIncomesCents += tx.amountCents;
          } else {
            totalExpensesCents += tx.amountCents;
            expenseByCategoryMap.set(
              tx.category,
              (expenseByCategoryMap.get(tx.category) ?? 0) + tx.amountCents
            );
          }
        }
      } else if (tx.type === "EXPENSE" && tx.status === "PENDING") {
        pendingPayablesCents += tx.amountCents;
      }
    }

    const profitResultCents = totalIncomesCents - totalExpensesCents;

    const receivablesCents = pendingInstallments.reduce(
      (acc, i) => acc + i.amountCents,
      0
    );
    const overdueReceivablesCents = pendingInstallments
      .filter((i) => i.dueDate < today)
      .reduce((acc, i) => acc + i.amountCents, 0);

    const pendingTotalCents = pendingPayablesCents;

    const lowStockCount = activeProducts.filter(
      (p) => p.stockQty <= p.minStock
    ).length;

    // 5. Séries diárias (Entradas e saídas por dia + Evolução do faturamento)
    const dayMap = new Map<
      string,
      { date: string; label: string; incomeCents: number; expenseCents: number; revenueCents: number }
    >();

    // Gerar dias contínuos se o intervalo for <= 90 dias; caso contrário agrupar por mês
    const startMs = new Date(`${range.from}T00:00:00`).getTime();
    const endMs = new Date(`${range.to}T00:00:00`).getTime();
    const diffDays = Math.max(
      1,
      Math.round((endMs - startMs) / (24 * 60 * 60 * 1000)) + 1
    );

    if (diffDays <= 62) {
      for (let i = 0; i < diffDays; i++) {
        const d = addDaysIsoDate(range.from, i);
        const [, mm, dd] = d.split("-");
        dayMap.set(d, {
          date: d,
          label: `${dd}/${mm}`,
          incomeCents: 0,
          expenseCents: 0,
          revenueCents: 0,
        });
      }

      for (const tx of allTransactions) {
        if (tx.status !== "PAID") continue;
        const d = tx.paymentDate || tx.dueDate;
        const bucket = dayMap.get(d);
        if (bucket) {
          if (tx.type === "INCOME") bucket.incomeCents += tx.amountCents;
          else bucket.expenseCents += tx.amountCents;
        }
      }

      for (const s of periodSales) {
        const bucket = dayMap.get(s.saleDate);
        if (bucket) {
          bucket.revenueCents += s.totalCents;
        }
      }
    } else {
      // Agrupar por mês (YYYY-MM)
      for (const tx of allTransactions) {
        if (tx.status !== "PAID") continue;
        const d = tx.paymentDate || tx.dueDate;
        if (d < range.from || d > range.to) continue;
        const ym = d.slice(0, 7);
        const [yy, mm] = ym.split("-");
        const bucket = dayMap.get(ym) ?? {
          date: ym,
          label: `${mm}/${yy.slice(2)}`,
          incomeCents: 0,
          expenseCents: 0,
          revenueCents: 0,
        };
        if (tx.type === "INCOME") bucket.incomeCents += tx.amountCents;
        else bucket.expenseCents += tx.amountCents;
        dayMap.set(ym, bucket);
      }

      for (const s of periodSales) {
        const ym = s.saleDate.slice(0, 7);
        const [yy, mm] = ym.split("-");
        const bucket = dayMap.get(ym) ?? {
          date: ym,
          label: `${mm}/${yy.slice(2)}`,
          incomeCents: 0,
          expenseCents: 0,
          revenueCents: 0,
        };
        bucket.revenueCents += s.totalCents;
        dayMap.set(ym, bucket);
      }
    }

    const dailySeries = Array.from(dayMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((item) => ({
        date: item.date,
        label: item.label,
        entradas: Number((item.incomeCents / 100).toFixed(2)),
        saidas: Number((item.expenseCents / 100).toFixed(2)),
        faturamento: Number((item.revenueCents / 100).toFixed(2)),
      }));

    // 6. Despesas por categoria
    const expensesByCategory = Array.from(expenseByCategoryMap.entries())
      .map(([category, cents]) => ({
        category,
        amountCents: cents,
        value: Number((cents / 100).toFixed(2)),
      }))
      .sort((a, b) => b.amountCents - a.amountCents);

    // 7. Vendas por forma de pagamento (no período)
    const periodSaleIds = new Set(periodSales.map((s) => s.id));
    const paymentMethodMap = new Map<string, number>();

    for (const p of allPayments) {
      if (periodSaleIds.has(p.saleId)) {
        const label = PAYMENT_METHOD_LABELS[p.paymentMethod] ?? p.paymentMethod;
        paymentMethodMap.set(
          label,
          (paymentMethodMap.get(label) ?? 0) + p.amountCents
        );
      }
    }

    const salesByPaymentMethod = Array.from(paymentMethodMap.entries())
      .map(([method, cents]) => ({
        method,
        amountCents: cents,
        value: Number((cents / 100).toFixed(2)),
      }))
      .sort((a, b) => b.amountCents - a.amountCents);

    // 8. Atividades recentes (últimas vendas, recebimentos e despesas)
    type ActivityItem = {
      id: string;
      kind: "SALE" | "INCOME" | "EXPENSE";
      title: string;
      subtitle: string;
      date: string;
      amountCents: number;
      statusLabel: string;
      href: string;
      sortTs: number;
    };

    const activities: ActivityItem[] = [];

    for (const s of activeSales.slice(0, 8)) {
      activities.push({
        id: `sale-${s.id}`,
        kind: "SALE",
        title: `Venda ${s.saleNumber}`,
        subtitle: s.customerName,
        date: s.saleDate,
        amountCents: s.totalCents,
        statusLabel:
          s.paymentStatus === "PAID"
            ? "Recebida"
            : s.paymentStatus === "PARTIAL"
              ? "Parcial"
              : "Pendente",
        href: `/vendas/${s.id}`,
        sortTs: new Date(s.createdAt).getTime(),
      });
    }

    for (const tx of allTransactions.slice(0, 12)) {
      if (tx.saleId && tx.type === "INCOME") continue; // já representado pela venda
      activities.push({
        id: `tx-${tx.id}`,
        kind: tx.type === "INCOME" ? "INCOME" : "EXPENSE",
        title: tx.description,
        subtitle: tx.category,
        date: tx.paymentDate || tx.dueDate,
        amountCents: tx.amountCents,
        statusLabel: tx.status === "PAID" ? "Pago" : "Pendente",
        href: tx.type === "INCOME" ? "/financeiro/entradas" : "/financeiro/saidas",
        sortTs: new Date(tx.createdAt).getTime(),
      });
    }

    activities.sort((a, b) => b.sortTs - a.sortTs);

    return NextResponse.json({
      range,
      store: {
        tradeName: store.tradeName,
        logoFileId: store.logoFileId,
        subtitle: store.sidebarSubtitle,
      },
      indicators: {
        monthRevenueCents,
        periodRevenueCents,
        totalIncomesCents,
        totalExpensesCents,
        profitResultCents,
        globalBalanceCents,
        receivablesCents,
        overdueReceivablesCents,
        pendingTotalCents,
        salesCount: periodSales.length,
        customersCount: activeCustomers.length,
        lowStockCount,
      },
      charts: {
        dailySeries,
        expensesByCategory,
        salesByPaymentMethod,
      },
      recentActivities: activities.slice(0, 10),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
