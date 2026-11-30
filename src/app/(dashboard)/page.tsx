"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  TrendingUp,
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  AlertCircle,
  ShoppingBag,
  Users,
  Boxes,
  Plus,
} from "lucide-react";
import {
  Card,
  PeriodFilterBar,
  Badge,
  LoadingBlock,
} from "@/components/ui/Primitives";
import { MarraLogo } from "@/components/brand/MarraLogo";
import {
  formatCurrency,
  todayIsoDate,
  type PeriodPreset,
} from "@/lib/format";
import type { DashboardChartsProps } from "@/components/dashboard/DashboardCharts";

const DashboardCharts = dynamic(
  () => import("@/components/dashboard/DashboardCharts"),
  {
    ssr: false,
    loading: () => <LoadingBlock rows={4} />,
  }
);

type DashboardData = {
  range: { from: string; to: string; preset: PeriodPreset };
  store?: {
    tradeName: string;
    logoFileId: string | null;
    subtitle: string;
  };
  indicators: {
    monthRevenueCents: number;
    periodRevenueCents: number;
    totalIncomesCents: number;
    totalExpensesCents: number;
    profitResultCents: number;
    globalBalanceCents: number;
    receivablesCents: number;
    overdueReceivablesCents: number;
    pendingTotalCents: number;
    salesCount: number;
    customersCount: number;
    lowStockCount: number;
  };
  charts: DashboardChartsProps["charts"];
  recentActivities: DashboardChartsProps["recentActivities"];
};

export default function DashboardPage() {
  const today = todayIsoDate();
  const [preset, setPreset] = useState<PeriodPreset>("month");
  const [customFrom, setCustomFrom] = useState(`${today.slice(0, 7)}-01`);
  const [customTo, setCustomTo] = useState(today);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ preset });
      if (preset === "custom") {
        params.set("from", customFrom);
        params.set("to", customTo);
      }
      const res = await fetch(`/api/dashboard?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, [preset, customFrom, customTo]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const ind = data?.indicators;

  return (
    <div className="space-y-5">
      {/* Identidade no Painel Inicial + Filtros de Período */}
      <div className="flex flex-col gap-3 rounded-2xl border border-marra-border bg-white px-4 py-3.5 shadow-card sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <MarraLogo
            tradeName={data?.store?.tradeName || "ÓTICA MARRA"}
            logoFileId={data?.store?.logoFileId}
            size="md"
          />
          <span className="hidden sm:inline-block rounded-full bg-marra-bg px-2.5 py-0.5 text-[11px] font-medium text-marra-muted border border-marra-border">
            {data?.store?.subtitle || "Gestão Ótica"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {loading && data && (
            <span className="text-[11px] text-marra-muted animate-pulse mr-1">
              Atualizando...
            </span>
          )}
          <Link
            href="/clientes"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-marra-border-strong bg-white px-3.5 py-2 text-xs font-medium text-marra-text hover:bg-marra-wine-soft/50"
          >
            <Users className="h-3.5 w-3.5 text-marra-wine-dark" />
            Novo cliente
          </Link>
          <Link
            href="/vendas/nova"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-marra-wine-dark px-3.5 py-2 text-xs font-medium text-white hover:bg-marra-wine"
          >
            <Plus className="h-3.5 w-3.5" />
            Registrar venda
          </Link>
        </div>
      </div>

      <div className="min-w-0">
        <PeriodFilterBar
          preset={preset}
          from={customFrom}
          to={customTo}
          onChangePreset={setPreset}
          onChangeCustomRange={(f, t) => {
            setCustomFrom(f);
            setCustomTo(t);
          }}
        />
      </div>

      {loading && !data ? (
        <LoadingBlock rows={6} />
      ) : (
        <>
          {/* Bloco Principal (Hero KPIs + Faixa de Indicadores) */}
          <Card className="overflow-hidden">
            <div className="grid grid-cols-1 divide-y divide-marra-border md:grid-cols-2 md:divide-x md:divide-y-0">
              <div className="flex items-center justify-between gap-4 p-5 sm:p-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-medium text-marra-muted">
                      Faturamento do mês
                    </p>
                    <Badge tone="wine">Vendas</Badge>
                  </div>
                  <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-marra-text">
                    {formatCurrency(ind?.monthRevenueCents)}
                  </p>
                  <p className="mt-1 text-xs text-marra-muted">
                    No período selecionado:{" "}
                    <span className="font-semibold text-marra-text tabular-nums">
                      {formatCurrency(ind?.periodRevenueCents)}
                    </span>
                  </p>
                </div>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-marra-wine-soft text-marra-wine-dark">
                  <TrendingUp className="h-6 w-6" />
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 p-5 sm:p-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-medium text-marra-muted">
                      Lucro / resultado do período
                    </p>
                    <Badge
                      tone={
                        (ind?.profitResultCents ?? 0) >= 0 ? "success" : "danger"
                      }
                    >
                      Fluxo realizado
                    </Badge>
                  </div>
                  <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-marra-text">
                    {formatCurrency(ind?.profitResultCents)}
                  </p>
                  <p className="mt-1 text-xs text-marra-muted">
                    Saldo atual em caixa:{" "}
                    <span className="font-semibold text-marra-wine-dark tabular-nums">
                      {formatCurrency(ind?.globalBalanceCents)}
                    </span>
                  </p>
                </div>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-marra-wine-soft text-marra-wine-dark">
                  <Wallet className="h-6 w-6" />
                </div>
              </div>
            </div>

            {/* Faixa de indicadores secundários responsiva para celular, tablet e desktop */}
            <div className="grid grid-cols-2 divide-x divide-y divide-marra-border border-t border-marra-border sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7 xl:divide-y-0">
              <Link
                href="/financeiro/entradas"
                className="p-4 transition-colors hover:bg-marra-bg"
              >
                <div className="flex items-center gap-1.5 text-xs text-marra-muted">
                  <ArrowDownLeft className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                  <span className="truncate">Total de entradas</span>
                </div>
                <p className="mt-1.5 text-base font-semibold tabular-nums text-marra-text">
                  {formatCurrency(ind?.totalIncomesCents)}
                </p>
              </Link>

              <Link
                href="/financeiro/saidas"
                className="p-4 transition-colors hover:bg-marra-bg"
              >
                <div className="flex items-center gap-1.5 text-xs text-marra-muted">
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-marra-wine-dark" />
                  <span className="truncate">Total de saídas</span>
                </div>
                <p className="mt-1.5 text-base font-semibold tabular-nums text-marra-text">
                  {formatCurrency(ind?.totalExpensesCents)}
                </p>
              </Link>

              <Link
                href="/financeiro/contas-a-receber"
                className="p-4 transition-colors hover:bg-marra-bg"
              >
                <div className="flex items-center gap-1.5 text-xs text-marra-muted">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-marra-wine" />
                  <span className="truncate">Valores a receber</span>
                </div>
                <p className="mt-1.5 text-base font-semibold tabular-nums text-marra-text">
                  {formatCurrency(ind?.receivablesCents)}
                </p>
                {(ind?.overdueReceivablesCents ?? 0) > 0 && (
                  <p className="mt-0.5 text-[11px] font-medium text-red-700 tabular-nums">
                    {formatCurrency(ind?.overdueReceivablesCents)} em atraso
                  </p>
                )}
              </Link>

              <Link
                href="/financeiro/contas-a-pagar"
                className="p-4 transition-colors hover:bg-marra-bg"
              >
                <div className="flex items-center gap-1.5 text-xs text-marra-muted">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                  <span className="truncate">Valores pendentes</span>
                </div>
                <p className="mt-1.5 text-base font-semibold tabular-nums text-marra-text">
                  {formatCurrency(ind?.pendingTotalCents)}
                </p>
              </Link>

              <Link
                href="/vendas"
                className="p-4 transition-colors hover:bg-marra-bg"
              >
                <div className="flex items-center gap-1.5 text-xs text-marra-muted">
                  <ShoppingBag className="h-3.5 w-3.5 shrink-0 text-marra-wine-dark" />
                  <span className="truncate">Vendas realizadas</span>
                </div>
                <p className="mt-1.5 text-base font-semibold tabular-nums text-marra-text">
                  {ind?.salesCount ?? 0}
                </p>
              </Link>

              <Link
                href="/clientes"
                className="p-4 transition-colors hover:bg-marra-bg"
              >
                <div className="flex items-center gap-1.5 text-xs text-marra-muted">
                  <Users className="h-3.5 w-3.5 shrink-0 text-marra-wine" />
                  <span className="truncate">Clientes cadastrados</span>
                </div>
                <p className="mt-1.5 text-base font-semibold tabular-nums text-marra-text">
                  {ind?.customersCount ?? 0}
                </p>
              </Link>

              <Link
                href="/estoque"
                className="p-4 transition-colors hover:bg-marra-bg col-span-2 sm:col-span-1"
              >
                <div className="flex items-center gap-1.5 text-xs text-marra-muted">
                  <Boxes className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                  <span className="truncate">Estoque baixo</span>
                </div>
                <p className="mt-1.5 text-base font-semibold tabular-nums text-marra-text">
                  {ind?.lowStockCount ?? 0}
                </p>
              </Link>
            </div>
          </Card>

          {data && (
            <DashboardCharts
              charts={data.charts}
              recentActivities={data.recentActivities}
            />
          )}
        </>
      )}
    </div>
  );
}
