"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, Search, Receipt } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  FieldLabel,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Select,
} from "@/components/ui/Primitives";
import { useToast } from "@/components/ui/ToastProvider";
import { ReceiptModal } from "@/components/receipts/ReceiptModal";
import { formatCurrency, formatDateBr } from "@/lib/format";

type InstallmentRow = {
  id: string;
  saleId: string;
  saleNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string | null;
  installmentNumber: number;
  totalInstallments: number;
  amountCents: number;
  dueDate: string;
  paidAt: string | null;
  status: string;
  isOverdue: boolean;
};

export default function ReceivablesPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<InstallmentRow[]>([]);
  const [summary, setSummary] = useState({
    totalPendingCents: 0,
    totalOverdueCents: 0,
    pendingCount: 0,
    overdueCount: 0,
  });
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [payingItem, setPayingItem] = useState<InstallmentRow | null>(null);
  const [payMethod, setPayMethod] = useState("PIX");
  const [payLoading, setPayLoading] = useState(false);
  const [receiptId, setReceiptId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ status: statusFilter });
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`/api/installments?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setItems(json.installments || []);
        if (json.summary) setSummary(json.summary);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    const timer = setTimeout(() => loadData(), 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  async function handleConfirmPayment() {
    if (!payingItem) return;
    setPayLoading(true);
    try {
      const res = await fetch(`/api/installments/${payingItem.id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentMethod: payMethod,
          generateReceipt: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Erro ao receber", description: json.error, variant: "error" });
        return;
      }
      toast({ title: "Parcela recebida e lançada no caixa!" });
      setPayingItem(null);
      if (json.receipt?.id) setReceiptId(json.receipt.id);
      loadData();
    } finally {
      setPayLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Contas a Receber"
        description="Acompanhe parcelas de vendas, valores a vencer e atrasos."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-marra-muted">Total a receber</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-marra-text">
            {formatCurrency(summary.totalPendingCents)}
          </p>
          <p className="text-xs text-marra-muted">
            {summary.pendingCount} parcela(s) pendente(s)
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-marra-muted">Em atraso</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-red-700">
            {formatCurrency(summary.totalOverdueCents)}
          </p>
          <p className="text-xs text-marra-muted">
            {summary.overdueCount} parcela(s) vencida(s)
          </p>
        </Card>

        <Card className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-marra-muted">Ação rápida</p>
            <p className="mt-1 text-sm font-medium text-marra-text">
              Baixa com recibo automático
            </p>
          </div>
          <Receipt className="h-6 w-6 text-marra-wine-dark" />
        </Card>
      </div>

      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-marra-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por cliente ou nº da venda..."
            className="pl-10"
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-48"
        >
          <option value="PENDING">Pendentes</option>
          <option value="OVERDUE">Em atraso</option>
          <option value="PAID">Já recebidas</option>
          <option value="ALL">Todas</option>
        </Select>
      </Card>

      {loading ? (
        <LoadingBlock rows={5} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Clock className="h-6 w-6" />}
          title="Nenhuma parcela encontrada"
          description="Não há parcelas para os filtros selecionados."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="resp-table w-full text-left text-sm">
              <thead>
                <tr className="border-b border-marra-border bg-marra-bg/70 text-xs font-medium text-marra-muted">
                  <th className="px-4 py-3">Vencimento</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Venda / Parcela</th>
                  <th className="px-4 py-3">Situação</th>
                  <th className="px-4 py-3">Valor</th>
                  <th className="px-4 py-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-marra-border">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-marra-bg/50">
                    <td className="px-4 py-3 text-xs font-medium text-marra-text">
                      {formatDateBr(item.dueDate)}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/clientes/${item.customerId}`}
                        className="font-medium text-marra-text hover:text-marra-wine-dark hover:underline"
                      >
                        {item.customerName}
                      </Link>
                      {item.customerPhone && (
                        <p className="text-xs text-marra-muted">
                          {item.customerPhone}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <Link
                        href={`/vendas/${item.saleId}`}
                        className="font-medium text-marra-wine-dark hover:underline"
                      >
                        {item.saleNumber}
                      </Link>
                      <span className="ml-2 text-marra-muted">
                        ({item.installmentNumber}/{item.totalInstallments})
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {item.status === "PAID" ? (
                        <Badge tone="success">
                          Paga em {formatDateBr(item.paidAt)}
                        </Badge>
                      ) : item.isOverdue ? (
                        <Badge tone="danger">Em atraso</Badge>
                      ) : (
                        <Badge tone="warning">A vencer</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold tabular-nums text-marra-text">
                      {formatCurrency(item.amountCents)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {item.status === "PENDING" ? (
                        <Button size="sm" onClick={() => setPayingItem(item)}>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Receber
                        </Button>
                      ) : (
                        <span className="text-xs text-marra-muted">Quitada</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={Boolean(payingItem)}
        onClose={() => setPayingItem(null)}
        title="Receber parcela"
        subtitle={
          payingItem
            ? `${payingItem.customerName} — ${formatCurrency(payingItem.amountCents)}`
            : undefined
        }
        maxWidth="max-w-sm"
      >
        <div className="space-y-4">
          <FieldLabel label="Forma de pagamento">
            <Select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value)}
            >
              <option value="PIX">PIX</option>
              <option value="DINHEIRO">Dinheiro</option>
              <option value="DEBITO">Cartão de débito</option>
              <option value="CREDITO">Cartão de crédito</option>
              <option value="TRANSFERENCIA">Transferência</option>
              <option value="OUTROS">Outros</option>
            </Select>
          </FieldLabel>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPayingItem(null)}>
              Cancelar
            </Button>
            <Button onClick={handleConfirmPayment} loading={payLoading}>
              Confirmar e gerar recibo
            </Button>
          </div>
        </div>
      </Modal>

      <ReceiptModal
        receiptId={receiptId}
        open={Boolean(receiptId)}
        onClose={() => setReceiptId(null)}
      />
    </div>
  );
}
