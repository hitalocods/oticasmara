"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  Eye,
  Glasses,
  Plus,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  FieldLabel,
  LoadingBlock,
  Modal,
  Select,
} from "@/components/ui/Primitives";
import { useToast } from "@/components/ui/ToastProvider";
import { ReceiptModal } from "@/components/receipts/ReceiptModal";
import {
  DELIVERY_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  formatCurrency,
  formatDateBr,
  todayIsoDate,
} from "@/lib/format";

type SaleDetailPayload = {
  sale: {
    id: string;
    saleNumber: string;
    customerId: string;
    saleDate: string;
    subtotalCents: number;
    discountCents: number;
    totalCents: number;
    paidCents: number;
    paymentStatus: string;
    isPrescriptionGlasses: boolean;
    frameDescription: string | null;
    lensDescription: string | null;
    additionalServices: string | null;
    deliveryDeadline: string | null;
    deliveryStatus: string | null;
    notes: string | null;
  };
  customer: {
    id: string;
    fullName: string;
    cpf: string | null;
    phone: string | null;
  } | null;
  items: Array<{
    id: string;
    description: string;
    quantity: number;
    unitPriceCents: number;
    totalCents: number;
  }>;
  payments: Array<{
    id: string;
    paymentMethod: string;
    amountCents: number;
    installmentsCount: number;
    receivedImmediately: boolean;
  }>;
  installments: Array<{
    id: string;
    installmentNumber: number;
    totalInstallments: number;
    amountCents: number;
    dueDate: string;
    paidAt: string | null;
    paidMethod: string | null;
    status: string;
  }>;
  receipts: Array<{
    id: string;
    receiptNumber: string;
    issueDate: string;
    receivedCents: number;
    remainingCents: number;
  }>;
};

export default function SaleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();

  const [data, setData] = useState<SaleDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [receiptId, setReceiptId] = useState<string | null>(null);

  const [payingInstId, setPayingInstId] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState("PIX");
  const [payLoading, setPayLoading] = useState(false);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelLoading, setCancelLoading] = useState(false);

  const loadSale = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/sales/${id}`);
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadSale();
  }, [loadSale]);

  async function handleDeliveryChange(status: string) {
    const res = await fetch(`/api/sales/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deliveryStatus: status }),
    });
    if (res.ok) {
      toast({ title: "Status de entrega atualizado!" });
      loadSale();
    }
  }

  async function handlePayInstallment() {
    if (!payingInstId) return;
    setPayLoading(true);
    try {
      const res = await fetch(`/api/installments/${payingInstId}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentMethod: payMethod,
          generateReceipt: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Erro ao quitar parcela", description: json.error, variant: "error" });
        return;
      }
      toast({ title: "Parcela recebida e lançada no caixa!" });
      setPayingInstId(null);
      if (json.receipt?.id) setReceiptId(json.receipt.id);
      loadSale();
    } finally {
      setPayLoading(false);
    }
  }

  async function handleIssueReceipt() {
    const res = await fetch("/api/receipts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ saleId: id }),
    });
    const json = await res.json();
    if (res.ok && json.receipt?.id) {
      toast({ title: "Novo recibo gerado!" });
      setReceiptId(json.receipt.id);
      loadSale();
    }
  }

  async function handleCancelSale() {
    setCancelLoading(true);
    try {
      const res = await fetch(`/api/sales/${id}/cancel`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Erro ao cancelar", description: json.error, variant: "error" });
        return;
      }
      toast({ title: "Venda cancelada e estoque estornado com sucesso." });
      setCancelOpen(false);
      loadSale();
    } finally {
      setCancelLoading(false);
    }
  }

  if (loading && !data) return <LoadingBlock rows={6} />;
  if (!data) {
    return (
      <Card className="p-6 text-sm text-marra-muted">Venda não encontrada.</Card>
    );
  }

  const { sale, customer, items, payments, installments, receipts } = data;
  const today = todayIsoDate();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/vendas"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-marra-border bg-white text-marra-muted hover:bg-marra-wine-soft hover:text-marra-wine-dark"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold text-marra-text">
                {sale.saleNumber}
              </h1>
              <Badge
                tone={
                  sale.paymentStatus === "PAID"
                    ? "success"
                    : sale.paymentStatus === "CANCELLED"
                      ? "danger"
                      : "warning"
                }
              >
                {PAYMENT_STATUS_LABELS[sale.paymentStatus] ?? sale.paymentStatus}
              </Badge>
            </div>
            <p className="text-xs text-marra-muted">
              Data: {formatDateBr(sale.saleDate)} • Cliente:{" "}
              {customer ? (
                <Link
                  href={`/clientes/${customer.id}`}
                  className="font-medium text-marra-wine-dark hover:underline"
                >
                  {customer.fullName}
                </Link>
              ) : (
                "—"
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sale.paymentStatus !== "CANCELLED" && (
            <>
              <Button variant="secondary" onClick={handleIssueReceipt}>
                <Plus className="h-4 w-4" />
                Emitir novo recibo
              </Button>
              <Button variant="danger" onClick={() => setCancelOpen(true)}>
                <Ban className="h-4 w-4" />
                Cancelar venda
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Resumo Financeiro da Venda */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-marra-muted">Total da venda</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-marra-text">
            {formatCurrency(sale.totalCents)}
          </p>
          {sale.discountCents > 0 && (
            <p className="text-xs text-marra-muted">
              Desconto aplicado: {formatCurrency(sale.discountCents)}
            </p>
          )}
        </Card>

        <Card className="p-4">
          <p className="text-xs text-marra-muted">Total já recebido</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-marra-wine-dark">
            {formatCurrency(sale.paidCents)}
          </p>
          <p className="text-xs text-marra-muted">
            {payments
              .map((p) => PAYMENT_METHOD_LABELS[p.paymentMethod] ?? p.paymentMethod)
              .join(" + ")}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-marra-muted">Saldo restante</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-marra-text">
            {formatCurrency(
              sale.paymentStatus === "CANCELLED"
                ? 0
                : Math.max(0, sale.totalCents - sale.paidCents)
            )}
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Itens */}
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-marra-text">
            Itens da venda
          </h2>
          <div className="divide-y divide-marra-border">
            {items.map((it) => (
              <div
                key={it.id}
                className="flex items-center justify-between py-2.5 text-xs"
              >
                <div>
                  <p className="font-medium text-marra-text">{it.description}</p>
                  <p className="text-marra-muted">
                    {it.quantity} x {formatCurrency(it.unitPriceCents)}
                  </p>
                </div>
                <span className="font-semibold tabular-nums text-marra-text">
                  {formatCurrency(it.totalCents)}
                </span>
              </div>
            ))}
          </div>

          {sale.isPrescriptionGlasses && (
            <div className="mt-3 rounded-xl border border-marra-border bg-marra-bg p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-semibold text-marra-wine-dark">
                  <Glasses className="h-4 w-4" />
                  Especificações dos Óculos de Grau
                </span>
                <Select
                  value={sale.deliveryStatus || "EM_PRODUCAO"}
                  onChange={(e) => handleDeliveryChange(e.target.value)}
                  className="h-8 w-44 text-xs"
                >
                  <option value="EM_PRODUCAO">
                    {DELIVERY_STATUS_LABELS.EM_PRODUCAO}
                  </option>
                  <option value="PRONTO">{DELIVERY_STATUS_LABELS.PRONTO}</option>
                  <option value="ENTREGUE">{DELIVERY_STATUS_LABELS.ENTREGUE}</option>
                </Select>
              </div>
              {sale.frameDescription && (
                <p>
                  <strong>Armação:</strong> {sale.frameDescription}
                </p>
              )}
              {sale.lensDescription && (
                <p>
                  <strong>Lentes:</strong> {sale.lensDescription}
                </p>
              )}
              {sale.additionalServices && (
                <p>
                  <strong>Serviços:</strong> {sale.additionalServices}
                </p>
              )}
              {sale.deliveryDeadline && (
                <p>
                  <strong>Prazo de entrega:</strong>{" "}
                  {formatDateBr(sale.deliveryDeadline)}
                </p>
              )}
            </div>
          )}
        </Card>

        {/* Parcelas e Recibos */}
        <div className="space-y-5">
          {installments.length > 0 && (
            <Card className="p-5 space-y-3">
              <h2 className="text-sm font-semibold text-marra-text">
                Parcelas ({installments.length})
              </h2>
              <div className="divide-y divide-marra-border">
                {installments.map((inst) => {
                  const isOverdue =
                    inst.status === "PENDING" && inst.dueDate < today;
                  return (
                    <div
                      key={inst.id}
                      className="flex items-center justify-between py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-medium text-marra-text">
                          Parcela {inst.installmentNumber}/
                          {inst.totalInstallments}
                        </p>
                        <p className="text-marra-muted">
                          Venc.: {formatDateBr(inst.dueDate)}
                          {inst.paidAt
                            ? ` • Pago em ${formatDateBr(inst.paidAt)}`
                            : isOverdue
                              ? " • Em atraso"
                              : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold tabular-nums">
                          {formatCurrency(inst.amountCents)}
                        </span>
                        {inst.status === "PAID" ? (
                          <Badge tone="success">
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                            Paga
                          </Badge>
                        ) : inst.status === "CANCELLED" ? (
                          <Badge tone="danger">Cancelada</Badge>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => setPayingInstId(inst.id)}
                          >
                            Receber
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-marra-text">
              Recibos desta venda ({receipts.length})
            </h2>
            {receipts.length === 0 ? (
              <p className="text-xs text-marra-muted">Nenhum recibo emitido.</p>
            ) : (
              <div className="divide-y divide-marra-border">
                {receipts.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-marra-wine-dark">
                        {r.receiptNumber}
                      </p>
                      <p className="text-marra-muted">
                        Emissão: {formatDateBr(r.issueDate)} • Recebido:{" "}
                        {formatCurrency(r.receivedCents)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setReceiptId(r.id)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Visualizar
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Modal Quitar Parcela */}
      <Modal
        open={Boolean(payingInstId)}
        onClose={() => setPayingInstId(null)}
        title="Receber parcela"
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
            <Button variant="secondary" onClick={() => setPayingInstId(null)}>
              Cancelar
            </Button>
            <Button onClick={handlePayInstallment} loading={payLoading}>
              Confirmar recebimento
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={handleCancelSale}
        loading={cancelLoading}
        title="Cancelar venda"
        description={`Ao cancelar a venda ${sale.saleNumber}, os produtos serão devolvidos automaticamente ao estoque, parcelas pendentes serão canceladas e os lançamentos financeiros da venda serão estornados. Deseja prosseguir?`}
        confirmLabel="Confirmar cancelamento"
      />

      <ReceiptModal
        receiptId={receiptId}
        open={Boolean(receiptId)}
        onClose={() => setReceiptId(null)}
      />
    </div>
  );
}
