import { and, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  customers,
  financialTransactions,
  installments,
  products,
  saleItems,
  salePayments,
  sales,
} from "@/lib/db/schema";
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PRODUCT_CATEGORY_LABELS,
  formatCurrency,
  formatDateBr,
  resolvePeriodRange,
  todayIsoDate,
} from "@/lib/format";

export type ReportType =
  | "revenue"
  | "cashflow"
  | "result"
  | "top_products"
  | "low_stock"
  | "top_customers"
  | "payment_methods"
  | "receivables"
  | "payables"
  | "installment_sales";

export type ReportPayload = {
  type: ReportType;
  title: string;
  subtitle: string;
  range: { from: string; to: string };
  kpis: Array<{ label: string; value: string }>;
  columns: string[];
  rows: Array<Array<string | number>>;
};

export async function buildReport(
  type: ReportType,
  preset: string | null,
  fromParam: string | null,
  toParam: string | null
): Promise<ReportPayload> {
  const db = await getDb();
  const range = resolvePeriodRange(preset || "month", fromParam, toParam);
  const today = todayIsoDate();
  const periodLabel = `Período: ${formatDateBr(range.from)} até ${formatDateBr(range.to)}`;

  if (type === "revenue") {
    const rows = await db
      .select({
        saleNumber: sales.saleNumber,
        saleDate: sales.saleDate,
        customerName: customers.fullName,
        subtotalCents: sales.subtotalCents,
        discountCents: sales.discountCents,
        totalCents: sales.totalCents,
        paidCents: sales.paidCents,
        paymentStatus: sales.paymentStatus,
      })
      .from(sales)
      .innerJoin(customers, eq(sales.customerId, customers.id))
      .where(isNull(sales.deletedAt))
      .orderBy(desc(sales.saleDate));

    const filtered = rows.filter(
      (r) =>
        r.paymentStatus !== "CANCELLED" &&
        r.saleDate >= range.from &&
        r.saleDate <= range.to
    );

    const total = filtered.reduce((acc, r) => acc + r.totalCents, 0);
    const paid = filtered.reduce((acc, r) => acc + r.paidCents, 0);

    return {
      type,
      title: "Faturamento por Período",
      subtitle: periodLabel,
      range,
      kpis: [
        { label: "Total faturado", value: formatCurrency(total) },
        { label: "Já recebido", value: formatCurrency(paid) },
        { label: "Quantidade de vendas", value: String(filtered.length) },
      ],
      columns: ["Nº Venda", "Data", "Cliente", "Desconto", "Total", "Recebido", "Situação"],
      rows: filtered.map((r) => [
        r.saleNumber,
        formatDateBr(r.saleDate),
        r.customerName,
        formatCurrency(r.discountCents),
        formatCurrency(r.totalCents),
        formatCurrency(r.paidCents),
        PAYMENT_STATUS_LABELS[r.paymentStatus] ?? r.paymentStatus,
      ]),
    };
  }

  if (type === "cashflow" || type === "result") {
    const txs = await db
      .select()
      .from(financialTransactions)
      .where(isNull(financialTransactions.deletedAt))
      .orderBy(desc(financialTransactions.dueDate));

    const paidInPeriod = txs.filter((t) => {
      if (t.status !== "PAID") return false;
      const d = t.paymentDate || t.dueDate;
      return d >= range.from && d <= range.to;
    });

    const incomes = paidInPeriod
      .filter((t) => t.type === "INCOME")
      .reduce((acc, t) => acc + t.amountCents, 0);
    const expenses = paidInPeriod
      .filter((t) => t.type === "EXPENSE")
      .reduce((acc, t) => acc + t.amountCents, 0);
    const result = incomes - expenses;

    if (type === "result") {
      // Agrupar por categoria
      const map = new Map<string, { type: string; category: string; total: number; count: number }>();
      for (const t of paidInPeriod) {
        const key = `${t.type}:${t.category}`;
        const cur = map.get(key) ?? {
          type: t.type === "INCOME" ? "Entrada" : "Saída",
          category: t.category,
          total: 0,
          count: 0,
        };
        cur.total += t.amountCents;
        cur.count += 1;
        map.set(key, cur);
      }

      const grouped = Array.from(map.values()).sort((a, b) => b.total - a.total);
      return {
        type,
        title: "Resultado Financeiro (Fluxo Realizado)",
        subtitle: periodLabel,
        range,
        kpis: [
          { label: "Total de entradas", value: formatCurrency(incomes) },
          { label: "Total de saídas", value: formatCurrency(expenses) },
          { label: "Resultado do período", value: formatCurrency(result) },
        ],
        columns: ["Tipo", "Categoria", "Qtd. Lançamentos", "Total Realizado"],
        rows: grouped.map((g) => [
          g.type,
          g.category,
          g.count,
          formatCurrency(g.total),
        ]),
      };
    }

    return {
      type,
      title: "Entradas e Saídas Realizadas",
      subtitle: periodLabel,
      range,
      kpis: [
        { label: "Entradas", value: formatCurrency(incomes) },
        { label: "Saídas", value: formatCurrency(expenses) },
        { label: "Saldo do período", value: formatCurrency(result) },
      ],
      columns: ["Data", "Tipo", "Categoria", "Descrição", "Forma Pgto", "Valor"],
      rows: paidInPeriod.map((t) => [
        formatDateBr(t.paymentDate || t.dueDate),
        t.type === "INCOME" ? "Entrada" : "Saída",
        t.category,
        t.description,
        PAYMENT_METHOD_LABELS[t.paymentMethod] ?? t.paymentMethod,
        formatCurrency(t.amountCents),
      ]),
    };
  }

  if (type === "top_products") {
    const items = await db
      .select({
        productId: saleItems.productId,
        description: saleItems.description,
        quantity: saleItems.quantity,
        totalCents: saleItems.totalCents,
        saleDate: sales.saleDate,
        paymentStatus: sales.paymentStatus,
      })
      .from(saleItems)
      .innerJoin(sales, eq(saleItems.saleId, sales.id))
      .where(isNull(sales.deletedAt));

    const filtered = items.filter(
      (i) =>
        i.paymentStatus !== "CANCELLED" &&
        i.saleDate >= range.from &&
        i.saleDate <= range.to
    );

    const map = new Map<string, { name: string; qty: number; revenueCents: number }>();
    for (const i of filtered) {
      const key = i.productId || i.description;
      const cur = map.get(key) ?? { name: i.description, qty: 0, revenueCents: 0 };
      cur.qty += i.quantity;
      cur.revenueCents += i.totalCents;
      map.set(key, cur);
    }

    const sorted = Array.from(map.values()).sort((a, b) => b.qty - a.qty);
    const totalQty = sorted.reduce((acc, s) => acc + s.qty, 0);
    const totalRev = sorted.reduce((acc, s) => acc + s.revenueCents, 0);

    return {
      type,
      title: "Produtos e Serviços Mais Vendidos",
      subtitle: periodLabel,
      range,
      kpis: [
        { label: "Itens distintos", value: String(sorted.length) },
        { label: "Unidades vendidas", value: String(totalQty) },
        { label: "Valor vendido", value: formatCurrency(totalRev) },
      ],
      columns: ["Produto / Serviço", "Quantidade Vendida", "Total Vendido"],
      rows: sorted.map((s) => [
        s.name,
        s.qty,
        formatCurrency(s.revenueCents),
      ]),
    };
  }

  if (type === "low_stock") {
    const allProds = await db
      .select()
      .from(products)
      .where(isNull(products.deletedAt))
      .orderBy(products.stockQty);

    const low = allProds.filter((p) => p.stockQty <= p.minStock);

    return {
      type,
      title: "Produtos com Estoque Baixo",
      subtitle: "Posição atual do estoque",
      range,
      kpis: [
        { label: "Produtos em alerta", value: String(low.length) },
        { label: "Total de produtos ativos", value: String(allProds.length) },
      ],
      columns: ["Código/SKU", "Produto", "Categoria", "Estoque Atual", "Estoque Mínimo", "Preço Venda"],
      rows: low.map((p) => [
        p.sku,
        p.name,
        PRODUCT_CATEGORY_LABELS[p.category] ?? p.category,
        p.stockQty,
        p.minStock,
        formatCurrency(p.salePriceCents),
      ]),
    };
  }

  if (type === "top_customers") {
    const rows = await db
      .select({
        customerId: sales.customerId,
        customerName: customers.fullName,
        phone: customers.phone,
        saleDate: sales.saleDate,
        totalCents: sales.totalCents,
        paymentStatus: sales.paymentStatus,
      })
      .from(sales)
      .innerJoin(customers, eq(sales.customerId, customers.id))
      .where(isNull(sales.deletedAt));

    const filtered = rows.filter(
      (r) =>
        r.paymentStatus !== "CANCELLED" &&
        r.saleDate >= range.from &&
        r.saleDate <= range.to
    );

    const map = new Map<string, { name: string; phone: string; count: number; totalCents: number }>();
    for (const r of filtered) {
      const cur = map.get(r.customerId) ?? {
        name: r.customerName,
        phone: r.phone || "—",
        count: 0,
        totalCents: 0,
      };
      cur.count += 1;
      cur.totalCents += r.totalCents;
      map.set(r.customerId, cur);
    }

    const sorted = Array.from(map.values()).sort((a, b) => b.totalCents - a.totalCents);

    return {
      type,
      title: "Clientes que Mais Compram",
      subtitle: periodLabel,
      range,
      kpis: [
        { label: "Clientes compradores", value: String(sorted.length) },
        {
          label: "Total em compras",
          value: formatCurrency(sorted.reduce((a, b) => a + b.totalCents, 0)),
        },
      ],
      columns: ["Cliente", "Telefone/WhatsApp", "Qtd. Compras", "Total Comprado"],
      rows: sorted.map((c) => [
        c.name,
        c.phone,
        c.count,
        formatCurrency(c.totalCents),
      ]),
    };
  }

  if (type === "payment_methods") {
    const rows = await db
      .select({
        paymentMethod: salePayments.paymentMethod,
        amountCents: salePayments.amountCents,
        saleDate: sales.saleDate,
        paymentStatus: sales.paymentStatus,
      })
      .from(salePayments)
      .innerJoin(sales, eq(salePayments.saleId, sales.id))
      .where(isNull(sales.deletedAt));

    const filtered = rows.filter(
      (r) =>
        r.paymentStatus !== "CANCELLED" &&
        r.saleDate >= range.from &&
        r.saleDate <= range.to
    );

    const map = new Map<string, { method: string; count: number; totalCents: number }>();
    for (const r of filtered) {
      const label = PAYMENT_METHOD_LABELS[r.paymentMethod] ?? r.paymentMethod;
      const cur = map.get(label) ?? { method: label, count: 0, totalCents: 0 };
      cur.count += 1;
      cur.totalCents += r.amountCents;
      map.set(label, cur);
    }

    const sorted = Array.from(map.values()).sort((a, b) => b.totalCents - a.totalCents);
    const total = sorted.reduce((acc, s) => acc + s.totalCents, 0);

    return {
      type,
      title: "Vendas por Forma de Pagamento",
      subtitle: periodLabel,
      range,
      kpis: [
        { label: "Total negociado", value: formatCurrency(total) },
        { label: "Formas utilizadas", value: String(sorted.length) },
      ],
      columns: ["Forma de Pagamento", "Qtd. Registros", "Valor Total", "Participação"],
      rows: sorted.map((m) => [
        m.method,
        m.count,
        formatCurrency(m.totalCents),
        total > 0 ? `${((m.totalCents / total) * 100).toFixed(1)}%` : "0%",
      ]),
    };
  }

  if (type === "receivables") {
    const rows = await db
      .select({
        saleNumber: sales.saleNumber,
        customerName: customers.fullName,
        customerPhone: customers.phone,
        installmentNumber: installments.installmentNumber,
        totalInstallments: installments.totalInstallments,
        amountCents: installments.amountCents,
        dueDate: installments.dueDate,
        status: installments.status,
      })
      .from(installments)
      .innerJoin(sales, eq(installments.saleId, sales.id))
      .innerJoin(customers, eq(installments.customerId, customers.id))
      .where(and(eq(installments.status, "PENDING"), isNull(sales.deletedAt)))
      .orderBy(installments.dueDate);

    const total = rows.reduce((acc, r) => acc + r.amountCents, 0);
    const overdue = rows
      .filter((r) => r.dueDate < today)
      .reduce((acc, r) => acc + r.amountCents, 0);

    return {
      type,
      title: "Contas a Receber",
      subtitle: "Parcelas pendentes e em atraso",
      range,
      kpis: [
        { label: "Total a receber", value: formatCurrency(total) },
        { label: "Em atraso", value: formatCurrency(overdue) },
        { label: "Parcelas pendentes", value: String(rows.length) },
      ],
      columns: ["Venda", "Cliente", "Telefone", "Parcela", "Vencimento", "Valor", "Situação"],
      rows: rows.map((r) => [
        r.saleNumber,
        r.customerName,
        r.customerPhone || "—",
        `${r.installmentNumber}/${r.totalInstallments}`,
        formatDateBr(r.dueDate),
        formatCurrency(r.amountCents),
        r.dueDate < today ? "Em atraso" : "A vencer",
      ]),
    };
  }

  if (type === "payables") {
    const rows = await db
      .select()
      .from(financialTransactions)
      .where(
        and(
          eq(financialTransactions.type, "EXPENSE"),
          eq(financialTransactions.status, "PENDING"),
          isNull(financialTransactions.deletedAt)
        )
      )
      .orderBy(financialTransactions.dueDate);

    const total = rows.reduce((acc, r) => acc + r.amountCents, 0);
    const overdue = rows
      .filter((r) => r.dueDate < today)
      .reduce((acc, r) => acc + r.amountCents, 0);

    return {
      type,
      title: "Contas a Pagar",
      subtitle: "Despesas pendentes e vencidas",
      range,
      kpis: [
        { label: "Total a pagar", value: formatCurrency(total) },
        { label: "Vencidas", value: formatCurrency(overdue) },
        { label: "Contas pendentes", value: String(rows.length) },
      ],
      columns: ["Vencimento", "Categoria", "Descrição", "Valor", "Situação"],
      rows: rows.map((r) => [
        formatDateBr(r.dueDate),
        r.category,
        r.description,
        formatCurrency(r.amountCents),
        r.dueDate < today ? "Vencida" : "Pendente",
      ]),
    };
  }

  // installment_sales
  const allSales = await db
    .select({
      id: sales.id,
      saleNumber: sales.saleNumber,
      saleDate: sales.saleDate,
      customerName: customers.fullName,
      totalCents: sales.totalCents,
      paidCents: sales.paidCents,
      paymentStatus: sales.paymentStatus,
    })
    .from(sales)
    .innerJoin(customers, eq(sales.customerId, customers.id))
    .where(isNull(sales.deletedAt))
    .orderBy(desc(sales.saleDate));

  const insts = await db.select().from(installments);
  const saleIdsWithInstallments = new Set(insts.map((i) => i.saleId));

  const filtered = allSales.filter(
    (s) =>
      saleIdsWithInstallments.has(s.id) &&
      s.paymentStatus !== "CANCELLED" &&
      s.saleDate >= range.from &&
      s.saleDate <= range.to
  );

  const total = filtered.reduce((acc, s) => acc + s.totalCents, 0);
  const paid = filtered.reduce((acc, s) => acc + s.paidCents, 0);

  return {
    type: "installment_sales",
    title: "Vendas Parceladas",
    subtitle: periodLabel,
    range,
    kpis: [
      { label: "Vendas parceladas", value: String(filtered.length) },
      { label: "Valor total", value: formatCurrency(total) },
      { label: "Saldo pendente", value: formatCurrency(Math.max(0, total - paid)) },
    ],
    columns: ["Nº Venda", "Data", "Cliente", "Total", "Já Recebido", "Saldo Restante", "Situação"],
    rows: filtered.map((s) => [
      s.saleNumber,
      formatDateBr(s.saleDate),
      s.customerName,
      formatCurrency(s.totalCents),
      formatCurrency(s.paidCents),
      formatCurrency(Math.max(0, s.totalCents - s.paidCents)),
      PAYMENT_STATUS_LABELS[s.paymentStatus] ?? s.paymentStatus,
    ]),
  };
}
