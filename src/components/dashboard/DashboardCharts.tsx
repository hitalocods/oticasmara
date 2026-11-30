"use client";

import React from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/Primitives";
import { formatCurrency, formatDateBr } from "@/lib/format";

export type DashboardChartsProps = {
  charts: {
    dailySeries: Array<{
      date: string;
      label: string;
      entradas: number;
      saidas: number;
      faturamento: number;
    }>;
    expensesByCategory: Array<{
      category: string;
      amountCents: number;
      value: number;
    }>;
    salesByPaymentMethod: Array<{
      method: string;
      amountCents: number;
      value: number;
    }>;
  };
  recentActivities: Array<{
    id: string;
    kind: "SALE" | "INCOME" | "EXPENSE";
    title: string;
    subtitle: string;
    date: string;
    amountCents: number;
    statusLabel: string;
    href: string;
  }>;
};

const WINE_CHART_PALETTE = [
  "#713B4B",
  "#A66B79",
  "#C495A1",
  "#D9BFC6",
  "#8C5463",
  "#E5D5DA",
];

function brlFormatter(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export default function DashboardCharts({
  charts,
  recentActivities,
}: DashboardChartsProps) {
  return (
    <>
      {/* Gráficos Principais */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* 1. Entradas e saídas por dia */}
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-marra-text">
                Entradas e saídas por dia
              </h2>
              <p className="text-xs text-marra-muted">
                Movimentação efetivamente paga e recebida
              </p>
            </div>
          </div>
          {!charts.dailySeries.some((d) => d.entradas > 0 || d.saidas > 0) ? (
            <div className="flex h-60 items-center justify-center rounded-xl bg-marra-bg text-xs text-marra-muted">
              Nenhuma movimentação realizada no período selecionado.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.dailySeries}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#ECE5E7"
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#6E656A" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#6E656A" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `R$ ${v}`}
                  />
                  <Tooltip
                    formatter={(val: number) => brlFormatter(val)}
                    contentStyle={{
                      borderRadius: 12,
                      borderColor: "#ECE5E7",
                      fontSize: 12,
                    }}
                  />
                  <Bar
                    dataKey="entradas"
                    name="Entradas"
                    fill="#713B4B"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="saidas"
                    name="Saídas"
                    fill="#D9BFC6"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* 2. Evolução do faturamento */}
        <Card className="p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-marra-text">
              Evolução do faturamento
            </h2>
            <p className="text-xs text-marra-muted">
              Total de vendas registradas no período
            </p>
          </div>
          {!charts.dailySeries.some((d) => d.faturamento > 0) ? (
            <div className="flex h-60 items-center justify-center rounded-xl bg-marra-bg text-xs text-marra-muted">
              Nenhuma venda registrada no período selecionado.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={charts.dailySeries}>
                  <defs>
                    <linearGradient
                      id="marraRevenueGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="#A66B79"
                        stopOpacity={0.3}
                      />
                      <stop
                        offset="95%"
                        stopColor="#A66B79"
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#ECE5E7"
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#6E656A" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#6E656A" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `R$ ${v}`}
                  />
                  <Tooltip
                    formatter={(val: number) => brlFormatter(val)}
                    contentStyle={{
                      borderRadius: 12,
                      borderColor: "#ECE5E7",
                      fontSize: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="faturamento"
                    name="Faturamento"
                    stroke="#713B4B"
                    strokeWidth={2.2}
                    fill="url(#marraRevenueGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Gráficos Secundários + Atividades Recentes (otimizado para tablet 2 cols e desktop 3 cols) */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {/* 3. Despesas por categoria */}
        <Card className="p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-marra-text">
              Despesas por categoria
            </h2>
            <p className="text-xs text-marra-muted">Saídas pagas no período</p>
          </div>
          {charts.expensesByCategory.length === 0 ? (
            <div className="flex h-52 items-center justify-center rounded-xl bg-marra-bg text-xs text-marra-muted">
              Sem despesas pagas no período.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={charts.expensesByCategory}
                      dataKey="value"
                      nameKey="category"
                      innerRadius={42}
                      outerRadius={68}
                      paddingAngle={2}
                    >
                      {charts.expensesByCategory.map((_, idx) => (
                        <Cell
                          key={idx}
                          fill={
                            WINE_CHART_PALETTE[idx % WINE_CHART_PALETTE.length]
                          }
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: number) => brlFormatter(val)}
                      contentStyle={{
                        borderRadius: 12,
                        borderColor: "#ECE5E7",
                        fontSize: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5">
                {charts.expensesByCategory.slice(0, 5).map((item, idx) => (
                  <div
                    key={item.category}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor:
                            WINE_CHART_PALETTE[idx % WINE_CHART_PALETTE.length],
                        }}
                      />
                      <span className="truncate text-marra-text">
                        {item.category}
                      </span>
                    </div>
                    <span className="font-medium tabular-nums text-marra-text">
                      {formatCurrency(item.amountCents)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* 4. Vendas por forma de pagamento */}
        <Card className="p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-marra-text">
              Vendas por forma de pagamento
            </h2>
            <p className="text-xs text-marra-muted">
              Distribuição das negociações no período
            </p>
          </div>
          {charts.salesByPaymentMethod.length === 0 ? (
            <div className="flex h-52 items-center justify-center rounded-xl bg-marra-bg text-xs text-marra-muted">
              Nenhuma venda no período.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={charts.salesByPaymentMethod}
                  layout="vertical"
                  margin={{ left: 8, right: 12 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke="#ECE5E7"
                  />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: "#6E656A" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="method"
                    width={105}
                    tick={{ fontSize: 11, fill: "#343034" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(val: number) => brlFormatter(val)}
                    contentStyle={{
                      borderRadius: 12,
                      borderColor: "#ECE5E7",
                      fontSize: 12,
                    }}
                  />
                  <Bar
                    dataKey="value"
                    name="Total"
                    fill="#A66B79"
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* Atividades Recentes */}
        <Card className="p-5 md:col-span-2 xl:col-span-1">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-marra-text">
                Atividades recentes
              </h2>
              <p className="text-xs text-marra-muted">
                Últimas vendas, recebimentos e despesas
              </p>
            </div>
            <Link
              href="/financeiro"
              className="inline-flex items-center gap-1 text-xs font-medium text-marra-wine-dark hover:underline"
            >
              Ver tudo <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {recentActivities.length === 0 ? (
            <div className="flex h-52 items-center justify-center rounded-xl bg-marra-bg text-xs text-marra-muted">
              Nenhuma atividade registrada ainda.
            </div>
          ) : (
            <div className="divide-y divide-marra-border">
              {recentActivities.slice(0, 6).map((act) => (
                <Link
                  key={act.id}
                  href={act.href}
                  className="flex items-center justify-between gap-3 py-2.5 transition-colors hover:bg-marra-bg/60 rounded-lg px-1.5 -mx-1.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-marra-text">
                      {act.title}
                    </p>
                    <p className="truncate text-[11px] text-marra-muted">
                      {act.subtitle} • {formatDateBr(act.date)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className={`text-xs font-semibold tabular-nums ${
                        act.kind === "EXPENSE"
                          ? "text-red-700"
                          : "text-marra-wine-dark"
                      }`}
                    >
                      {act.kind === "EXPENSE" ? "-" : "+"}
                      {formatCurrency(act.amountCents)}
                    </p>
                    <p className="text-[10px] text-marra-muted">
                      {act.statusLabel}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
