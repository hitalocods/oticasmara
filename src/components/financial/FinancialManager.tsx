"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Pencil,
  Plus,
  Trash2,
  Wallet,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  CurrencyInput,
  EmptyState,
  FieldLabel,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  PeriodFilterBar,
  Select,
  Textarea,
} from "@/components/ui/Primitives";
import { useToast } from "@/components/ui/ToastProvider";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHOD_LABELS,
  formatCurrency,
  formatDateBr,
  todayIsoDate,
  type PeriodPreset,
} from "@/lib/format";

type FinancialTx = {
  id: string;
  type: "INCOME" | "EXPENSE";
  category: string;
  description: string;
  amountCents: number;
  dueDate: string;
  paymentDate: string | null;
  paymentMethod: string;
  status: "PAID" | "PENDING";
  customerId: string | null;
  customerName: string | null;
  supplierId: string | null;
  supplierName: string | null;
  saleId: string | null;
  installmentId: string | null;
  notes: string | null;
  isOverdue: boolean;
};

type Summary = {
  currentBalanceCents: number;
  totalPendingExpensesCents: number;
  periodIncomesCents: number;
  periodExpensesPaidCents: number;
  periodExpensesPendingCents: number;
  periodResultCents: number;
};

export function FinancialManager({
  mode,
  title,
  description,
}: {
  mode: "ALL" | "INCOME" | "EXPENSE";
  title: string;
  description: string;
}) {
  const { toast } = useToast();
  const today = todayIsoDate();

  const [preset, setPreset] = useState<PeriodPreset>("month");
  const [customFrom, setCustomFrom] = useState(`${today.slice(0, 7)}-01`);
  const [customTo, setCustomTo] = useState(today);
  const [typeFilter, setTypeFilter] = useState<string>(
    mode === "ALL" ? "ALL" : mode
  );
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [transactions, setTransactions] = useState<FinancialTx[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [customers, setCustomers] = useState<Array<{ id: string; fullName: string }>>([]);
  const [suppliers, setSuppliers] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FinancialTx | null>(null);
  const [formType, setFormType] = useState<"INCOME" | "EXPENSE">(
    mode === "EXPENSE" ? "EXPENSE" : "INCOME"
  );
  const [category, setCategory] = useState<string>(INCOME_CATEGORIES[0]);
  const [desc, setDesc] = useState("");
  const [amountCents, setAmountCents] = useState(0);
  const [dueDate, setDueDate] = useState(today);
  const [paymentDate, setPaymentDate] = useState(today);
  const [paymentMethod, setPaymentMethod] = useState("PIX");
  const [status, setStatus] = useState<"PAID" | "PENDING">("PAID");
  const [customerId, setCustomerId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<FinancialTx | null>(null);

  // Carregar clientes e fornecedores apenas uma vez no mount
  useEffect(() => {
    let active = true;
    Promise.all([fetch("/api/customers"), fetch("/api/suppliers")])
      .then(async ([custRes, supRes]) => {
        if (!active) return;
        if (custRes.ok) {
          const json = await custRes.json();
          setCustomers(json.customers || []);
        }
        if (supRes.ok) {
          const json = await supRes.json();
          setSuppliers(json.suppliers || []);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        preset,
        type: mode === "ALL" ? typeFilter : mode,
        category: categoryFilter,
        status: statusFilter,
      });
      if (preset === "custom") {
        params.set("from", customFrom);
        params.set("to", customTo);
      }

      const finRes = await fetch(`/api/financial?${params.toString()}`);

      if (finRes.ok) {
        const json = await finRes.json();
        setTransactions(json.transactions || []);
        setSummary(json.summary || null);
      }
    } finally {
      setLoading(false);
    }
  }, [preset, customFrom, customTo, mode, typeFilter, categoryFilter, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openNewModal(defaultType: "INCOME" | "EXPENSE") {
    setEditing(null);
    setFormType(defaultType);
    setCategory(
      defaultType === "INCOME" ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]
    );
    setDesc("");
    setAmountCents(0);
    setDueDate(today);
    setPaymentDate(today);
    setPaymentMethod("PIX");
    setStatus("PAID");
    setCustomerId("");
    setSupplierId("");
    setNotes("");
    setModalOpen(true);
  }

  function openEditModal(tx: FinancialTx) {
    setEditing(tx);
    setFormType(tx.type);
    setCategory(tx.category);
    setDesc(tx.description);
    setAmountCents(tx.amountCents);
    setDueDate(tx.dueDate);
    setPaymentDate(tx.paymentDate || today);
    setPaymentMethod(tx.paymentMethod);
    setStatus(tx.status);
    setCustomerId(tx.customerId || "");
    setSupplierId(tx.supplierId || "");
    setNotes(tx.notes || "");
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!desc.trim() || amountCents <= 0) {
      toast({
        title: "Preencha descrição e valor maior que zero.",
        variant: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        type: formType,
        category,
        description: desc.trim(),
        amountCents,
        dueDate,
        paymentDate: status === "PAID" ? paymentDate : null,
        paymentMethod,
        status: formType === "INCOME" ? "PAID" : status,
        customerId: formType === "INCOME" && customerId ? customerId : null,
        supplierId: formType === "EXPENSE" && supplierId ? supplierId : null,
        notes: notes.trim(),
      };

      const url = editing ? `/api/financial/${editing.id}` : "/api/financial";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Erro ao salvar", description: json.error, variant: "error" });
        return;
      }

      toast({
        title: editing ? "Lançamento atualizado!" : "Lançamento registrado!",
      });
      setModalOpen(false);
      loadData();
    } finally {
      setSaving(false);
    }
  }

  async function handleMarkAsPaid(tx: FinancialTx) {
    const res = await fetch(`/api/financial/${tx.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "PAID", paymentDate: today }),
    });
    if (res.ok) {
      toast({ title: "Saída marcada como paga!" });
      loadData();
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    const res = await fetch(`/api/financial/${deleting.id}`, {
      method: "DELETE",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast({
        title: "Não foi possível excluir",
        description: json.error,
        variant: "error",
      });
      setDeleting(null);
      return;
    }
    toast({ title: "Lançamento removido." });
    setDeleting(null);
    loadData();
  }

  const allCategoryOptions =
    mode === "INCOME"
      ? [...INCOME_CATEGORIES]
      : mode === "EXPENSE"
        ? [...EXPENSE_CATEGORIES]
        : [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES];

  return (
    <div className="space-y-5">
      <PageHeader
        title={title}
        description={description}
        actions={
          <div className="flex flex-wrap gap-2">
            {(mode === "ALL" || mode === "INCOME") && (
              <Button
                variant={mode === "ALL" ? "secondary" : "primary"}
                onClick={() => openNewModal("INCOME")}
              >
                <Plus className="h-4 w-4" />
                Nova entrada
              </Button>
            )}
            {(mode === "ALL" || mode === "EXPENSE") && (
              <Button onClick={() => openNewModal("EXPENSE")}>
                <Plus className="h-4 w-4" />
                Nova saída
              </Button>
            )}
          </div>
        }
      />

      {/* Cards Resumo Financeiro */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-marra-muted">
            <span>Saldo atual em caixa</span>
            <Wallet className="h-4 w-4 text-marra-wine-dark" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-marra-text">
            {formatCurrency(summary?.currentBalanceCents)}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-marra-muted">
            <span>Entradas no período</span>
            <ArrowDownLeft className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-marra-wine-dark">
            {formatCurrency(summary?.periodIncomesCents)}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-marra-muted">
            <span>Saídas pagas no período</span>
            <ArrowUpRight className="h-4 w-4 text-red-700" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-marra-text">
            {formatCurrency(summary?.periodExpensesPaidCents)}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-marra-muted">
            <span>Resultado do período</span>
          </div>
          <p
            className={`mt-2 text-2xl font-bold tabular-nums ${
              (summary?.periodResultCents ?? 0) >= 0
                ? "text-marra-wine-dark"
                : "text-red-700"
            }`}
          >
            {formatCurrency(summary?.periodResultCents)}
          </p>
        </Card>
      </div>

      {/* Filtros */}
      <Card className="p-4 space-y-3">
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

        <div className="flex flex-wrap gap-2 pt-1">
          {mode === "ALL" && (
            <Select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-40"
            >
              <option value="ALL">Entradas e saídas</option>
              <option value="INCOME">Somente entradas</option>
              <option value="EXPENSE">Somente saídas</option>
            </Select>
          )}

          <Select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-52"
          >
            <option value="ALL">Todas as categorias</option>
            {allCategoryOptions.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </Select>

          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-44"
          >
            <option value="ALL">Pagos e pendentes</option>
            <option value="PAID">Somente pagos</option>
            <option value="PENDING">Somente pendentes</option>
            <option value="OVERDUE">Vencidos</option>
          </Select>
        </div>
      </Card>

      {loading ? (
        <LoadingBlock rows={5} />
      ) : transactions.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-6 w-6" />}
          title="Nenhuma movimentação encontrada"
          description="Registre entradas ou saídas para acompanhar o fluxo de caixa real da ótica."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="resp-table w-full text-left text-sm">
              <thead>
                <tr className="border-b border-marra-border bg-marra-bg/70 text-xs font-medium text-marra-muted">
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">Tipo / Categoria</th>
                  <th className="px-4 py-3">Descrição</th>
                  <th className="px-4 py-3">Forma pgto</th>
                  <th className="px-4 py-3">Situação</th>
                  <th className="px-4 py-3">Valor</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-marra-border">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-marra-bg/50">
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-marra-muted">
                      <p>{formatDateBr(tx.paymentDate || tx.dueDate)}</p>
                      {tx.status === "PENDING" && (
                        <p className="text-[11px]">
                          Venc.: {formatDateBr(tx.dueDate)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Badge tone={tx.type === "INCOME" ? "wine" : "neutral"}>
                        {tx.type === "INCOME" ? "Entrada" : "Saída"} •{" "}
                        {tx.category}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-medium text-marra-text">
                        {tx.description}
                      </p>
                      {tx.customerName && (
                        <p className="text-[11px] text-marra-muted">
                          Cliente: {tx.customerName}
                        </p>
                      )}
                      {tx.supplierName && (
                        <p className="text-[11px] text-marra-muted">
                          Fornecedor: {tx.supplierName}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-marra-muted">
                      {PAYMENT_METHOD_LABELS[tx.paymentMethod] ?? tx.paymentMethod}
                    </td>
                    <td className="px-4 py-3">
                      {tx.status === "PAID" ? (
                        <Badge tone="success">Pago</Badge>
                      ) : tx.isOverdue ? (
                        <Badge tone="danger">Vencido</Badge>
                      ) : (
                        <Badge tone="warning">Pendente</Badge>
                      )}
                    </td>
                    <td
                      className={`px-4 py-3 text-xs font-semibold tabular-nums whitespace-nowrap ${
                        tx.type === "INCOME"
                          ? "text-marra-wine-dark"
                          : "text-red-700"
                      }`}
                    >
                      {tx.type === "INCOME" ? "+" : "-"}
                      {formatCurrency(tx.amountCents)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        {tx.status === "PENDING" && (
                          <button
                            type="button"
                            onClick={() => handleMarkAsPaid(tx)}
                            className="inline-flex items-center gap-1 rounded-lg bg-marra-wine-soft px-2.5 py-1.5 text-[11px] font-medium text-marra-wine-dark hover:bg-marra-wine-light/60"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Pagar
                          </button>
                        )}
                        {tx.saleId ? (
                          <Link
                            href={`/vendas/${tx.saleId}`}
                            className="text-xs text-marra-wine-dark hover:underline px-2 py-1.5"
                          >
                            Ver venda
                          </Link>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(tx)}
                              className="rounded-lg p-2 text-marra-muted hover:bg-marra-wine-soft hover:text-marra-wine-dark"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting(tx)}
                              className="rounded-lg p-2 text-marra-muted hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Modal Lançamento Entrada / Saída */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing
            ? "Editar lançamento"
            : formType === "INCOME"
              ? "Registrar entrada financeira"
              : "Registrar saída / despesa"
        }
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editing && mode === "ALL" && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setFormType("INCOME");
                  setCategory(INCOME_CATEGORIES[0]);
                  setStatus("PAID");
                }}
                className={`rounded-xl border py-2 text-xs font-semibold ${
                  formType === "INCOME"
                    ? "border-marra-wine-light bg-marra-wine-soft text-marra-wine-dark"
                    : "border-marra-border text-marra-muted"
                }`}
              >
                Entrada
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormType("EXPENSE");
                  setCategory(EXPENSE_CATEGORIES[0]);
                }}
                className={`rounded-xl border py-2 text-xs font-semibold ${
                  formType === "EXPENSE"
                    ? "border-marra-wine-light bg-marra-wine-soft text-marra-wine-dark"
                    : "border-marra-border text-marra-muted"
                }`}
              >
                Saída / Despesa
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FieldLabel label="Categoria" required>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {(formType === "INCOME"
                  ? INCOME_CATEGORIES
                  : EXPENSE_CATEGORIES
                ).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </FieldLabel>

            <FieldLabel label="Valor" required>
              <CurrencyInput
                valueCents={amountCents}
                onChangeCents={setAmountCents}
              />
            </FieldLabel>
          </div>

          <FieldLabel label="Descrição" required>
            <Input
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder={
                formType === "INCOME"
                  ? "Ex.: Ajuste de armação, venda avulsa..."
                  : "Ex.: Aluguel da loja, conta de energia..."
              }
            />
          </FieldLabel>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FieldLabel
              label={formType === "INCOME" ? "Data" : "Data de vencimento"}
            >
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </FieldLabel>

            <FieldLabel label="Forma de pagamento">
              <Select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="PIX">PIX</option>
                <option value="DINHEIRO">Dinheiro</option>
                <option value="DEBITO">Cartão de débito</option>
                <option value="CREDITO">Cartão de crédito</option>
                <option value="TRANSFERENCIA">Transferência</option>
                <option value="OUTROS">Outros</option>
              </Select>
            </FieldLabel>

            {formType === "EXPENSE" && (
              <FieldLabel label="Situação">
                <Select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as "PAID" | "PENDING")
                  }
                >
                  <option value="PAID">Pago</option>
                  <option value="PENDING">Pendente</option>
                </Select>
              </FieldLabel>
            )}
          </div>

          {formType === "EXPENSE" && status === "PAID" && (
            <FieldLabel label="Data do pagamento">
              <Input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
              />
            </FieldLabel>
          )}

          {formType === "INCOME" ? (
            <FieldLabel label="Cliente relacionado (opcional)">
              <Select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
              >
                <option value="">Nenhum</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName}
                  </option>
                ))}
              </Select>
            </FieldLabel>
          ) : (
            <FieldLabel label="Fornecedor (opcional)">
              <Select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
              >
                <option value="">Nenhum</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </FieldLabel>
          )}

          <FieldLabel label="Observações">
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </FieldLabel>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={saving}>
              Salvar lançamento
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Excluir lançamento"
        description={`Deseja remover o lançamento "${deleting?.description}"?`}
        confirmLabel="Excluir"
      />
    </div>
  );
}
