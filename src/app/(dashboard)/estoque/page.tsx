"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  AlertTriangle,
  Boxes,
  ShieldAlert,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CurrencyInput,
  EmptyState,
  FieldLabel,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Select,
} from "@/components/ui/Primitives";
import { useToast } from "@/components/ui/ToastProvider";
import { formatCurrency, formatDateTimeBr, todayIsoDate } from "@/lib/format";

type ProductOption = {
  id: string;
  name: string;
  sku: string;
  stockQty: number;
  minStock: number;
  costCents: number;
};

type Movement = {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  type: string;
  quantity: number;
  previousStock: number;
  newStock: number;
  unitCostCents: number | null;
  reason: string | null;
  negativeAuthorized: boolean;
  negativeAuthReason: string | null;
  supplierName: string | null;
  createdAt: string;
};

type SupplierOption = {
  id: string;
  name: string;
};

const MOVEMENT_LABELS: Record<string, { label: string; tone: "success" | "warning" | "wine" | "danger" }> = {
  IN: { label: "Entrada", tone: "success" },
  OUT: { label: "Saída manual", tone: "warning" },
  SALE: { label: "Venda", tone: "wine" },
  SALE_CANCEL: { label: "Estorno de venda", tone: "success" },
  ADJUSTMENT: { label: "Ajuste", tone: "wine" },
};

export default function StockPage() {
  const { toast } = useToast();
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);

  const [modalMode, setModalMode] = useState<"IN" | "OUT" | null>(null);
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [unitCostCents, setUnitCostCents] = useState(0);
  const [supplierId, setSupplierId] = useState("");
  const [reason, setReason] = useState("");
  const [registerExpense, setRegisterExpense] = useState(false);
  const [expenseStatus, setExpenseStatus] = useState<"PAID" | "PENDING">("PAID");
  const [expenseDueDate, setExpenseDueDate] = useState(todayIsoDate());
  const [allowNegativeStock, setAllowNegativeStock] = useState(false);
  const [negativeAuthReason, setNegativeAuthReason] = useState("");
  const [requiresAuthPrompt, setRequiresAuthPrompt] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/suppliers")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json) setSuppliers(json.suppliers || []);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const movParams = new URLSearchParams();
      if (typeFilter !== "ALL") movParams.set("type", typeFilter);

      const [prodRes, movRes] = await Promise.all([
        fetch("/api/products"),
        fetch(`/api/stock/movements?${movParams.toString()}`),
      ]);

      if (prodRes.ok) {
        const json = await prodRes.json();
        setProducts(json.products || []);
      }
      if (movRes.ok) {
        const json = await movRes.json();
        setMovements(json.movements || []);
      }
    } finally {
      setLoading(false);
    }
  }, [typeFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openMovement(mode: "IN" | "OUT") {
    setModalMode(mode);
    setProductId(products[0]?.id || "");
    setQuantity(1);
    setUnitCostCents(products[0]?.costCents || 0);
    setSupplierId("");
    setReason("");
    setRegisterExpense(false);
    setExpenseStatus("PAID");
    setExpenseDueDate(todayIsoDate());
    setAllowNegativeStock(false);
    setNegativeAuthReason("");
    setRequiresAuthPrompt(false);
  }

  async function handleSaveMovement(e: React.FormEvent) {
    e.preventDefault();
    if (!modalMode || !productId) return;

    setSaving(true);
    try {
      const res = await fetch("/api/stock/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          type: modalMode,
          quantity,
          unitCostCents,
          supplierId: supplierId || null,
          reason,
          registerExpense: modalMode === "IN" && registerExpense,
          expenseStatus,
          expenseDueDate,
          allowNegativeStock,
          negativeAuthReason,
        }),
      });
      const json = await res.json();

      if (res.status === 409 && json.code === "NEGATIVE_STOCK_REQUIRES_AUTHORIZATION") {
        setRequiresAuthPrompt(true);
        toast({
          title: "Autorização necessária",
          description: json.error,
          variant: "error",
        });
        return;
      }

      if (!res.ok) {
        toast({
          title: "Erro ao movimentar estoque",
          description: json.error,
          variant: "error",
        });
        return;
      }

      toast({
        title:
          modalMode === "IN"
            ? "Entrada de mercadoria registrada!"
            : "Saída de mercadoria registrada!",
      });
      setModalMode(null);
      loadData();
    } finally {
      setSaving(false);
    }
  }

  const lowStockProducts = products.filter((p) => p.stockQty <= p.minStock);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Controle de Estoque"
        description="Entradas, saídas, alertas de reposição e histórico completo de movimentações."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => openMovement("OUT")}
              disabled={products.length === 0}
            >
              <ArrowUpRight className="h-4 w-4 text-marra-wine-dark" />
              Registrar saída
            </Button>
            <Button
              onClick={() => openMovement("IN")}
              disabled={products.length === 0}
            >
              <ArrowDownLeft className="h-4 w-4" />
              Entrada de mercadoria
            </Button>
          </>
        }
      />

      {/* Alertas de Estoque Baixo */}
      {lowStockProducts.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/50 p-4">
          <div className="flex items-center gap-2 text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <p className="text-xs font-semibold">
              {lowStockProducts.length} produto(s) com estoque baixo ou zerado
            </p>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {lowStockProducts.map((p) => (
              <span
                key={p.id}
                className="rounded-xl border border-amber-200 bg-white px-3 py-1.5 text-xs text-marra-text"
              >
                <strong>{p.name}</strong> ({p.sku}) — Atual: {p.stockQty} / Mín:{" "}
                {p.minStock}
              </span>
            ))}
          </div>
        </Card>
      )}

      {/* Filtro */}
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="text-sm font-semibold text-marra-text">
          Histórico de movimentações
        </p>
        <Select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="w-48"
        >
          <option value="ALL">Todas as movimentações</option>
          <option value="IN">Entradas</option>
          <option value="OUT">Saídas manuais</option>
          <option value="SALE">Baixas por venda</option>
          <option value="SALE_CANCEL">Estornos</option>
        </Select>
      </Card>

      {loading ? (
        <LoadingBlock rows={5} />
      ) : movements.length === 0 ? (
        <EmptyState
          icon={<Boxes className="h-6 w-6" />}
          title="Sem movimentações de estoque"
          description="As entradas de mercadoria, saídas manuais e vendas aparecerão aqui automaticamente."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="resp-table w-full text-left text-sm">
              <thead>
                <tr className="border-b border-marra-border bg-marra-bg/70 text-xs font-medium text-marra-muted">
                  <th className="px-4 py-3">Data / Hora</th>
                  <th className="px-4 py-3">Produto</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Qtd.</th>
                  <th className="px-4 py-3">Saldo</th>
                  <th className="px-4 py-3">Motivo / Fornecedor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-marra-border">
                {movements.map((m) => {
                  const meta = MOVEMENT_LABELS[m.type] ?? {
                    label: m.type,
                    tone: "neutral" as const,
                  };
                  return (
                    <tr key={m.id} className="hover:bg-marra-bg/50">
                      <td className="px-4 py-3 text-xs text-marra-muted">
                        {formatDateTimeBr(m.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-marra-text">
                          {m.productName}
                        </p>
                        <p className="text-xs text-marra-muted">
                          SKU: {m.productSku}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold tabular-nums text-marra-text">
                        {m.type === "IN" || m.type === "SALE_CANCEL" ? "+" : "-"}
                        {m.quantity}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums text-marra-muted">
                        {m.previousStock} →{" "}
                        <span className="font-semibold text-marra-text">
                          {m.newStock}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-marra-text">
                        <p>{m.reason || "—"}</p>
                        {m.supplierName && (
                          <p className="text-[11px] text-marra-muted">
                            Fornecedor: {m.supplierName}
                          </p>
                        )}
                        {m.negativeAuthorized && (
                          <p className="text-[11px] font-medium text-amber-800">
                            Estoque negativo autorizado: {m.negativeAuthReason}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Modal Entrada / Saída */}
      <Modal
        open={Boolean(modalMode)}
        onClose={() => setModalMode(null)}
        title={
          modalMode === "IN"
            ? "Registrar entrada de mercadoria"
            : "Registrar saída manual de estoque"
        }
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveMovement} className="space-y-4">
          <FieldLabel label="Produto" required>
            <Select
              value={productId}
              onChange={(e) => {
                const pid = e.target.value;
                setProductId(pid);
                const found = products.find((p) => p.id === pid);
                if (found) setUnitCostCents(found.costCents);
              }}
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (SKU: {p.sku} • Saldo: {p.stockQty})
                </option>
              ))}
            </Select>
          </FieldLabel>

          <div className="grid grid-cols-2 gap-4">
            <FieldLabel label="Quantidade" required>
              <Input
                type="number"
                min={1}
                value={quantity}
                onChange={(e) =>
                  setQuantity(Math.max(1, Number.parseInt(e.target.value || "1", 10)))
                }
              />
            </FieldLabel>

            {modalMode === "IN" && (
              <FieldLabel label="Custo unitário">
                <CurrencyInput
                  valueCents={unitCostCents}
                  onChangeCents={setUnitCostCents}
                />
              </FieldLabel>
            )}
          </div>

          {modalMode === "IN" && (
            <>
              <FieldLabel label="Fornecedor">
                <Select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                >
                  <option value="">Opcional</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </FieldLabel>

              <div className="rounded-xl border border-marra-border bg-marra-bg p-3.5 space-y-3">
                <label className="flex items-center gap-2 text-xs font-medium text-marra-text cursor-pointer">
                  <input
                    type="checkbox"
                    checked={registerExpense}
                    onChange={(e) => setRegisterExpense(e.target.checked)}
                    className="rounded border-marra-border-strong text-marra-wine-dark focus:ring-marra-wine"
                  />
                  Lançar automaticamente como saída no financeiro (
                  {formatCurrency(unitCostCents * quantity)})
                </label>

                {registerExpense && (
                  <div className="grid grid-cols-2 gap-3">
                    <FieldLabel label="Situação">
                      <Select
                        value={expenseStatus}
                        onChange={(e) =>
                          setExpenseStatus(e.target.value as "PAID" | "PENDING")
                        }
                      >
                        <option value="PAID">Pago</option>
                        <option value="PENDING">Pendente</option>
                      </Select>
                    </FieldLabel>
                    <FieldLabel label="Vencimento">
                      <Input
                        type="date"
                        value={expenseDueDate}
                        onChange={(e) => setExpenseDueDate(e.target.value)}
                      />
                    </FieldLabel>
                  </div>
                )}
              </div>
            </>
          )}

          <FieldLabel label="Observação / Motivo">
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                modalMode === "IN"
                  ? "Ex.: Nota fiscal 1234, reposição de vitrine..."
                  : "Ex.: Avaria, brinde, troca..."
              }
            />
          </FieldLabel>

          {modalMode === "OUT" && requiresAuthPrompt && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                Saldo insuficiente — Autorização explícita obrigatória
              </div>
              <label className="flex items-center gap-2 text-xs text-amber-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowNegativeStock}
                  onChange={(e) => setAllowNegativeStock(e.target.checked)}
                />
                Autorizo explicitamente deixar o estoque negativo
              </label>
              {allowNegativeStock && (
                <Input
                  value={negativeAuthReason}
                  onChange={(e) => setNegativeAuthReason(e.target.value)}
                  placeholder="Informe o motivo da autorização..."
                />
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalMode(null)}>
              Cancelar
            </Button>
            <Button type="submit" loading={saving}>
              Confirmar movimentação
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
