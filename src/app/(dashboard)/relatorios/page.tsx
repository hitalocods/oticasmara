"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BarChart3, Download, FileSpreadsheet } from "lucide-react";
import {
  Button,
  Card,
  EmptyState,
  LoadingBlock,
  PageHeader,
  PeriodFilterBar,
} from "@/components/ui/Primitives";
import { todayIsoDate, type PeriodPreset } from "@/lib/format";
import type { ReportPayload, ReportType } from "@/lib/reports";
import { exportReportPdf } from "@/lib/pdf/report-pdf";

const REPORT_MENU: Array<{ key: ReportType; label: string }> = [
  { key: "revenue", label: "Faturamento por período" },
  { key: "cashflow", label: "Entradas e saídas" },
  { key: "result", label: "Resultado financeiro" },
  { key: "top_products", label: "Produtos mais vendidos" },
  { key: "low_stock", label: "Produtos com estoque baixo" },
  { key: "top_customers", label: "Clientes que mais compram" },
  { key: "payment_methods", label: "Vendas por forma de pagamento" },
  { key: "receivables", label: "Contas a receber" },
  { key: "payables", label: "Contas a pagar" },
  { key: "installment_sales", label: "Vendas parceladas" },
];

export default function ReportsPage() {
  const today = todayIsoDate();
  const [reportType, setReportType] = useState<ReportType>("revenue");
  const [preset, setPreset] = useState<PeriodPreset>("month");
  const [customFrom, setCustomFrom] = useState(`${today.slice(0, 7)}-01`);
  const [customTo, setCustomTo] = useState(today);
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        type: reportType,
        preset,
      });
      if (preset === "custom") {
        params.set("from", customFrom);
        params.set("to", customTo);
      }
      const res = await fetch(`/api/reports?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setReport(json.report || null);
      }
    } finally {
      setLoading(false);
    }
  }, [reportType, preset, customFrom, customTo]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  function handleExportExcel() {
    const params = new URLSearchParams({
      type: reportType,
      preset,
    });
    if (preset === "custom") {
      params.set("from", customFrom);
      params.set("to", customTo);
    }
    window.location.href = `/api/reports/export?${params.toString()}`;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Relatórios"
        description="Relatórios gerenciais, financeiros e operacionais com exportação em PDF e Excel."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={handleExportExcel}
              disabled={!report}
            >
              <FileSpreadsheet className="h-4 w-4 text-marra-wine-dark" />
              Exportar Excel
            </Button>
            <Button
              onClick={() => report && exportReportPdf(report)}
              disabled={!report}
            >
              <Download className="h-4 w-4" />
              Exportar PDF
            </Button>
          </div>
        }
      />

      {/* Seletor dos 10 relatórios */}
      <Card className="p-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          {REPORT_MENU.map((item) => {
            const active = reportType === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setReportType(item.key)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-marra-wine-light bg-marra-wine-soft text-marra-wine-dark"
                    : "border-marra-border bg-white text-marra-muted hover:text-marra-text"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="border-t border-marra-border pt-3">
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
      </Card>

      {loading && !report ? (
        <LoadingBlock rows={5} />
      ) : !report ? (
        <EmptyState
          icon={<BarChart3 className="h-6 w-6" />}
          title="Não foi possível carregar o relatório"
          description="Tente selecionar outro período."
        />
      ) : (
        <div className="space-y-4">
          {/* KPIs do relatório */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {report.kpis.map((kpi) => (
              <Card key={kpi.label} className="p-4">
                <p className="text-xs text-marra-muted">{kpi.label}</p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-marra-wine-dark">
                  {kpi.value}
                </p>
              </Card>
            ))}
          </div>

          <Card className="overflow-hidden">
            <div className="border-b border-marra-border px-5 py-3.5">
              <h2 className="text-sm font-semibold text-marra-text">
                {report.title}
              </h2>
              <p className="text-xs text-marra-muted">{report.subtitle}</p>
            </div>

            {report.rows.length === 0 ? (
              <div className="p-8 text-center text-xs text-marra-muted">
                Nenhum registro encontrado para este relatório no período selecionado.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="resp-table w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-marra-border bg-marra-bg/70 text-xs font-medium text-marra-muted">
                      {report.columns.map((col) => (
                        <th key={col} className="px-4 py-3">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-marra-border">
                    {report.rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-marra-bg/50">
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="px-4 py-3 text-xs text-marra-text tabular-nums"
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
