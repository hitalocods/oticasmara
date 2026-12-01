"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, ShoppingBag, Eye, Glasses } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  LoadingBlock,
  PageHeader,
  Select,
} from "@/components/ui/Primitives";
import {
  DELIVERY_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  formatCurrency,
  formatDateBr,
} from "@/lib/format";

type SaleRow = {
  id: string;
  saleNumber: string;
  customerId: string;
  customerName: string;
  saleDate: string;
  totalCents: number;
  paidCents: number;
  paymentStatus: string;
  isPrescriptionGlasses: boolean;
  deliveryDeadline: string | null;
  deliveryStatus: string | null;
  paymentMethodsSummary: string;
};

export default function SalesPage() {
  const [sales, setSales] = useState<SaleRow[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [loading, setLoading] = useState(true);

  const loadSales = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (status !== "ALL") params.set("status", status);
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`/api/sales?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setSales(json.sales || []);
      }
    } finally {
      setLoading(false);
    }
  }, [status, search]);

  useEffect(() => {
    const timer = setTimeout(() => loadSales(), 200);
    return () => clearTimeout(timer);
  }, [loadSales]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Vendas e Pedidos"
        description="Registre vendas de produtos, óculos de grau com receita, pagamentos combinados e parcelamentos."
        actions={
          <Link href="/vendas/nova">
            <Button>
              <Plus className="h-4 w-4" />
              Nova venda
            </Button>
          </Link>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-marra-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nº da venda ou nome do cliente..."
              className="pl-10"
            />
          </div>
          <Select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-56"
          >
            <option value="ALL">Todas as situações</option>
            <option value="PAID">Recebida integralmente</option>
            <option value="PARTIAL">Recebida parcialmente</option>
            <option value="PENDING">Pendente</option>
            <option value="CANCELLED">Cancelada</option>
          </Select>
        </div>
      </Card>

      {loading ? (
        <LoadingBlock rows={5} />
      ) : sales.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="h-6 w-6" />}
          title="Nenhuma venda registrada"
          description="Clique em Nova venda para registrar sua primeira venda com baixa automática no estoque e geração de recibo."
          action={
            <Link href="/vendas/nova">
              <Button>
                <Plus className="h-4 w-4" />
                Registrar venda
              </Button>
            </Link>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="resp-table w-full text-left text-sm">
              <thead>
                <tr className="border-b border-marra-border bg-marra-bg/70 text-xs font-medium text-marra-muted">
                  <th className="px-4 py-3">Venda</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Pagamento</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Recebido</th>
                  <th className="px-4 py-3">Situação</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-marra-border">
                {sales.map((s) => (
                  <tr key={s.id} className="hover:bg-marra-bg/50">
                    <td className="px-4 py-3">
                      <Link
                        href={`/vendas/${s.id}`}
                        className="font-semibold text-marra-wine-dark hover:underline"
                      >
                        {s.saleNumber}
                      </Link>
                      <p className="text-xs text-marra-muted">
                        {formatDateBr(s.saleDate)}
                      </p>
                      {s.isPrescriptionGlasses && (
                        <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-marra-wine-soft px-1.5 py-0.5 text-[10px] font-medium text-marra-wine-dark">
                          <Glasses className="h-3 w-3" />
                          {DELIVERY_STATUS_LABELS[s.deliveryStatus || "EM_PRODUCAO"]}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-marra-text">
                      <Link
                        href={`/clientes/${s.customerId}`}
                        className="hover:underline"
                      >
                        {s.customerName}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-xs text-marra-muted">
                      {s.paymentMethodsSummary || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold tabular-nums whitespace-nowrap text-marra-text">
                      {formatCurrency(s.totalCents)}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums whitespace-nowrap text-marra-wine-dark">
                      {formatCurrency(s.paidCents)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Badge
                        tone={
                          s.paymentStatus === "PAID"
                            ? "success"
                            : s.paymentStatus === "CANCELLED"
                              ? "danger"
                              : s.paymentStatus === "PARTIAL"
                                ? "wine"
                                : "warning"
                        }
                      >
                        {PAYMENT_STATUS_LABELS[s.paymentStatus] ?? s.paymentStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Link
                        href={`/vendas/${s.id}`}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium text-marra-wine-dark hover:bg-marra-wine-soft"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Detalhes
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
