"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, CreditCard, Plus } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingBlock,
  PageHeader,
} from "@/components/ui/Primitives";
import { useToast } from "@/components/ui/ToastProvider";
import { formatCurrency, formatDateBr, todayIsoDate } from "@/lib/format";
import Link from "next/link";

type Payable = {
  id: string;
  category: string;
  description: string;
  amountCents: number;
  dueDate: string;
  supplierName: string | null;
  status: string;
  isOverdue: boolean;
};

export default function PayablesPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<Payable[]>([]);
  const [loading, setLoading] = useState(true);
  const today = todayIsoDate();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        "/api/financial?type=EXPENSE&status=PENDING&allDates=1"
      );
      if (res.ok) {
        const json = await res.json();
        setItems(json.transactions || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function markPaid(id: string) {
    const res = await fetch(`/api/financial/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "PAID", paymentDate: today }),
    });
    if (res.ok) {
      toast({ title: "Conta paga e registrada no fluxo de caixa!" });
      loadData();
    }
  }

  const totalPending = items.reduce((a, b) => a + b.amountCents, 0);
  const totalOverdue = items
    .filter((i) => i.isOverdue)
    .reduce((a, b) => a + b.amountCents, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Contas a Pagar"
        description="Despesas pendentes e vencidas com baixa rápida para o caixa."
        actions={
          <Link href="/financeiro/saidas">
            <Button>
              <Plus className="h-4 w-4" />
              Lançar despesa
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="p-4">
          <p className="text-xs text-marra-muted">Total a pagar</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-marra-text">
            {formatCurrency(totalPending)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-marra-muted">Contas vencidas</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-red-700">
            {formatCurrency(totalOverdue)}
          </p>
        </Card>
      </div>

      {loading ? (
        <LoadingBlock rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="h-6 w-6" />}
          title="Nenhuma conta a pagar pendente"
          description="Todas as despesas lançadas estão quitadas."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="resp-table w-full text-left text-sm">
              <thead>
                <tr className="border-b border-marra-border bg-marra-bg/70 text-xs font-medium text-marra-muted">
                  <th className="px-4 py-3">Vencimento</th>
                  <th className="px-4 py-3">Categoria</th>
                  <th className="px-4 py-3">Descrição</th>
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
                      <Badge tone="neutral">{item.category}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-marra-text">
                      <p className="font-medium">{item.description}</p>
                      {item.supplierName && (
                        <p className="text-[11px] text-marra-muted">
                          Fornecedor: {item.supplierName}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {item.isOverdue ? (
                        <Badge tone="danger">Vencida</Badge>
                      ) : (
                        <Badge tone="warning">Pendente</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold tabular-nums text-red-700">
                      {formatCurrency(item.amountCents)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" onClick={() => markPaid(item.id)}>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Marcar como paga
                      </Button>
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
