"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Glasses,
  Plus,
  ShieldAlert,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CurrencyInput,
  FieldLabel,
  Input,
  Select,
  Textarea,
} from "@/components/ui/Primitives";
import { useToast } from "@/components/ui/ToastProvider";
import {
  CustomerFormModal,
  type CustomerRecord,
} from "@/components/customers/CustomerFormModal";
import { ReceiptModal } from "@/components/receipts/ReceiptModal";
import {
  addMonthsIsoDate,
  formatCurrency,
  formatDateBr,
  todayIsoDate,
} from "@/lib/format";

type ProductItem = {
  id: string;
  name: string;
  sku: string;
  category: string;
  salePriceCents: number;
  stockQty: number;
};

type PrescriptionOption = {
  id: string;
  prescriptionDate: string | null;
  doctorName: string | null;
  odSpherical: string | null;
  oeSpherical: string | null;
};

type CartItem = {
  key: string;
  productId: string | null;
  description: string;
  itemType: "PRODUCT" | "SERVICE";
  quantity: number;
  unitPriceCents: number;
};

type PaymentLine = {
  key: string;
  paymentMethod:
    | "DINHEIRO"
    | "PIX"
    | "DEBITO"
    | "CREDITO"
    | "TRANSFERENCIA"
    | "PARCELAMENTO"
    | "OUTROS";
  amountCents: number;
  receivedImmediately: boolean;
  installmentsCount: number;
  installments: Array<{
    installmentNumber: number;
    amountCents: number;
    dueDate: string;
  }>;
};

function generateInstallmentsSchedule(
  totalCents: number,
  count: number,
  baseDate: string
) {
  const safeCount = Math.max(1, count);
  const base = Math.floor(totalCents / safeCount);
  const rem = totalCents - base * safeCount;
  return Array.from({ length: safeCount }).map((_, idx) => ({
    installmentNumber: idx + 1,
    amountCents: idx === 0 ? base + rem : base,
    dueDate: addMonthsIsoDate(baseDate, idx + 1),
  }));
}

export default function NewSalePage() {
  const router = useRouter();
  const { toast } = useToast();

  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [prescriptions, setPrescriptions] = useState<PrescriptionOption[]>([]);

  const [customerId, setCustomerId] = useState("");
  const [saleDate, setSaleDate] = useState(todayIsoDate());
  const [quickCustomerOpen, setQuickCustomerOpen] = useState(false);

  // Itens da venda
  const [items, setItems] = useState<CartItem[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [customServiceDesc, setCustomServiceDesc] = useState("");
  const [customServicePrice, setCustomServicePrice] = useState(0);

  // Óculos de grau
  const [isPrescriptionGlasses, setIsPrescriptionGlasses] = useState(false);
  const [prescriptionId, setPrescriptionId] = useState("");
  const [frameDescription, setFrameDescription] = useState("");
  const [lensDescription, setLensDescription] = useState("");
  const [additionalServices, setAdditionalServices] = useState("");
  const [deliveryDeadline, setDeliveryDeadline] = useState("");

  // Valores e observações
  const [discountCents, setDiscountCents] = useState(0);
  const [notes, setNotes] = useState("");

  // Pagamentos combinados
  const [payments, setPayments] = useState<PaymentLine[]>([
    {
      key: "pay-1",
      paymentMethod: "PIX",
      amountCents: 0,
      receivedImmediately: true,
      installmentsCount: 1,
      installments: [],
    },
  ]);

  // Estoque negativo
  const [needsNegativeAuth, setNeedsNegativeAuth] = useState(false);
  const [allowNegativeStock, setAllowNegativeStock] = useState(false);
  const [negativeAuthReason, setNegativeAuthReason] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [createdReceiptId, setCreatedReceiptId] = useState<string | null>(null);
  const [createdSaleId, setCreatedSaleId] = useState<string | null>(null);

  const loadBaseData = useCallback(async () => {
    const [cRes, pRes] = await Promise.all([
      fetch("/api/customers"),
      fetch("/api/products"),
    ]);
    if (cRes.ok) {
      const cJson = await cRes.json();
      setCustomers(cJson.customers || []);
    }
    if (pRes.ok) {
      const pJson = await pRes.json();
      const prods: ProductItem[] = pJson.products || [];
      setProducts(prods);
      if (prods.length > 0) setSelectedProductId(prods[0].id);
    }
  }, []);

  useEffect(() => {
    loadBaseData();
  }, [loadBaseData]);

  // Carregar receitas do cliente selecionado
  useEffect(() => {
    if (!customerId) {
      setPrescriptions([]);
      setPrescriptionId("");
      return;
    }
    fetch(`/api/customers/${customerId}/prescriptions`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.prescriptions) {
          setPrescriptions(json.prescriptions);
        }
      })
      .catch(() => undefined);
  }, [customerId]);

  const subtotalCents = items.reduce(
    (acc, it) => acc + it.unitPriceCents * it.quantity,
    0
  );
  const totalCents = Math.max(0, subtotalCents - discountCents);
  const paymentsSumCents = payments.reduce((acc, p) => acc + p.amountCents, 0);
  const diffCents = totalCents - paymentsSumCents;

  // Se existir apenas 1 pagamento à vista, sincronizar automaticamente com o total enquanto usuário não adicionou outro
  useEffect(() => {
    if (payments.length === 1 && payments[0].receivedImmediately) {
      setPayments((prev) => [
        { ...prev[0], amountCents: totalCents },
      ]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalCents]);

  function addProductToSale() {
    const prod = products.find((p) => p.id === selectedProductId);
    if (!prod) return;

    setItems((prev) => [
      ...prev,
      {
        key: `${Date.now()}-${Math.random()}`,
        productId: prod.id,
        description: prod.name,
        itemType: "PRODUCT",
        quantity: 1,
        unitPriceCents: prod.salePriceCents,
      },
    ]);

    if (prod.category === "ARMACOES" && !frameDescription) {
      setFrameDescription(`${prod.name} (${prod.sku})`);
    }
    if (prod.category === "LENTES" && !lensDescription) {
      setLensDescription(`${prod.name} (${prod.sku})`);
    }
  }

  function addServiceToSale() {
    if (!customServiceDesc.trim()) {
      toast({ title: "Informe a descrição do serviço.", variant: "error" });
      return;
    }
    setItems((prev) => [
      ...prev,
      {
        key: `${Date.now()}-${Math.random()}`,
        productId: null,
        description: customServiceDesc.trim(),
        itemType: "SERVICE",
        quantity: 1,
        unitPriceCents: customServicePrice,
      },
    ]);
    setCustomServiceDesc("");
    setCustomServicePrice(0);
  }

  function addPaymentLine() {
    const remaining = Math.max(0, totalCents - paymentsSumCents);
    setPayments((prev) => [
      ...prev,
      {
        key: `pay-${Date.now()}`,
        paymentMethod: "PARCELAMENTO",
        amountCents: remaining,
        receivedImmediately: false,
        installmentsCount: 2,
        installments: generateInstallmentsSchedule(remaining, 2, saleDate),
      },
    ]);
  }

  function updatePaymentLine(key: string, patch: Partial<PaymentLine>) {
    setPayments((prev) =>
      prev.map((p) => {
        if (p.key !== key) return p;
        const next = { ...p, ...patch };
        if (next.paymentMethod === "PARCELAMENTO") {
          next.receivedImmediately = false;
        }
        if (
          !next.receivedImmediately &&
          (patch.amountCents !== undefined ||
            patch.installmentsCount !== undefined ||
            patch.receivedImmediately !== undefined ||
            patch.paymentMethod !== undefined)
        ) {
          next.installments = generateInstallmentsSchedule(
            next.amountCents,
            next.installmentsCount,
            saleDate
          );
        }
        return next;
      })
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!customerId) {
      toast({ title: "Selecione ou cadastre um cliente.", variant: "error" });
      return;
    }
    if (items.length === 0) {
      toast({ title: "Adicione ao menos um produto ou serviço.", variant: "error" });
      return;
    }
    if (diffCents !== 0) {
      toast({
        title: "Confira os valores de pagamento",
        description: `Falta ${formatCurrency(Math.abs(diffCents))} para igualar ao total da venda.`,
        variant: "error",
      });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        customerId,
        saleDate,
        items: items.map((it) => ({
          productId: it.productId,
          description: it.description,
          itemType: it.itemType,
          quantity: it.quantity,
          unitPriceCents: it.unitPriceCents,
        })),
        discountCents,
        isPrescriptionGlasses,
        prescriptionId: isPrescriptionGlasses && prescriptionId ? prescriptionId : null,
        frameDescription: isPrescriptionGlasses ? frameDescription : "",
        lensDescription: isPrescriptionGlasses ? lensDescription : "",
        additionalServices: isPrescriptionGlasses ? additionalServices : "",
        deliveryDeadline: isPrescriptionGlasses ? deliveryDeadline : "",
        notes,
        allowNegativeStock,
        negativeAuthReason,
        payments: payments.map((p) => ({
          paymentMethod: p.paymentMethod,
          amountCents: p.amountCents,
          installmentsCount: p.receivedImmediately ? 1 : p.installmentsCount,
          receivedImmediately: p.receivedImmediately,
          installments: p.receivedImmediately ? undefined : p.installments,
        })),
      };

      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (res.status === 409 && json.code === "NEGATIVE_STOCK_REQUIRES_AUTHORIZATION") {
        setNeedsNegativeAuth(true);
        toast({
          title: "Estoque insuficiente",
          description: json.error,
          variant: "error",
        });
        return;
      }

      if (!res.ok) {
        toast({
          title: "Não foi possível concluir a venda",
          description: json.error,
          variant: "error",
        });
        return;
      }

      toast({
        title: `Venda ${json.sale.saleNumber} registrada com sucesso!`,
        description: "Estoque atualizado e recibo gerado.",
      });
      setCreatedSaleId(json.sale.id);
      setCreatedReceiptId(json.receipt?.id ?? null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/vendas"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-marra-border bg-white text-marra-muted hover:bg-marra-wine-soft hover:text-marra-wine-dark"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-xl font-semibold text-marra-text">
            Registrar Nova Venda
          </h1>
          <p className="text-xs text-marra-muted">
            Baixa automática de estoque, pagamentos combinados e recibo imediato.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Coluna Principal (Cliente, Itens, Óculos de Grau) */}
        <div className="space-y-5 xl:col-span-2">
          {/* 1. Cliente */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-marra-text">
                1. Cliente e Data
              </h2>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setQuickCustomerOpen(true)}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Cadastro rápido
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <FieldLabel label="Cliente" required>
                  <Select
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                  >
                    <option value="">Selecione um cliente...</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName} {c.phone ? `— ${c.phone}` : ""}
                      </option>
                    ))}
                  </Select>
                </FieldLabel>
              </div>
              <FieldLabel label="Data da venda">
                <Input
                  type="date"
                  value={saleDate}
                  onChange={(e) => setSaleDate(e.target.value)}
                />
              </FieldLabel>
            </div>
          </Card>

          {/* 2. Produtos e Serviços */}
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-semibold text-marra-text">
              2. Produtos e Serviços
            </h2>

            {/* Adicionar produto cadastrado */}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="flex-1"
              >
                {products.length === 0 ? (
                  <option value="">Nenhum produto cadastrado</option>
                ) : (
                  products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku}) — {formatCurrency(p.salePriceCents)} • Estoque: {p.stockQty}
                    </option>
                  ))
                )}
              </Select>
              <Button
                type="button"
                variant="secondary"
                onClick={addProductToSale}
                disabled={products.length === 0}
              >
                <Plus className="h-4 w-4" />
                Adicionar produto
              </Button>
            </div>

            {/* Adicionar serviço / lente sob encomenda */}
            <div className="grid grid-cols-1 gap-2 rounded-xl border border-marra-border bg-marra-bg p-3 sm:grid-cols-6">
              <div className="sm:col-span-3">
                <Input
                  value={customServiceDesc}
                  onChange={(e) => setCustomServiceDesc(e.target.value)}
                  placeholder="Serviço / item avulso (ex.: Montagem, Lente sob medida)"
                />
              </div>
              <div className="sm:col-span-2">
                <CurrencyInput
                  valueCents={customServicePrice}
                  onChangeCents={setCustomServicePrice}
                />
              </div>
              <Button type="button" variant="secondary" onClick={addServiceToSale}>
                <Plus className="h-4 w-4" />
                Incluir
              </Button>
            </div>

            {/* Lista de itens adicionados */}
            {items.length > 0 && (
              <div className="divide-y divide-marra-border rounded-xl border border-marra-border">
                {items.map((item) => (
                  <div
                    key={item.key}
                    className="flex flex-wrap items-center justify-between gap-3 p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-marra-text">
                        {item.description}
                      </p>
                      <Badge tone={item.itemType === "PRODUCT" ? "wine" : "neutral"}>
                        {item.itemType === "PRODUCT" ? "Produto de estoque" : "Serviço / Avulso"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) => {
                          const qty = Math.max(
                            1,
                            Number.parseInt(e.target.value || "1", 10)
                          );
                          setItems((prev) =>
                            prev.map((x) =>
                              x.key === item.key ? { ...x, quantity: qty } : x
                            )
                          );
                        }}
                        className="w-16 text-center"
                      />
                      <div className="w-32">
                        <CurrencyInput
                          valueCents={item.unitPriceCents}
                          onChangeCents={(c) =>
                            setItems((prev) =>
                              prev.map((x) =>
                                x.key === item.key ? { ...x, unitPriceCents: c } : x
                              )
                            )
                          }
                        />
                      </div>
                      <span className="w-24 text-right text-xs font-semibold tabular-nums text-marra-text">
                        {formatCurrency(item.unitPriceCents * item.quantity)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setItems((prev) => prev.filter((x) => x.key !== item.key))
                        }
                        className="rounded-lg p-1.5 text-marra-muted hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* 3. Óculos de Grau (Opcional) */}
          <Card className="p-5 space-y-4">
            <label className="flex items-center justify-between cursor-pointer">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-marra-wine-soft text-marra-wine-dark">
                  <Glasses className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-marra-text">
                    Venda de Óculos de Grau
                  </p>
                  <p className="text-xs text-marra-muted">
                    Relacione receita oftalmológica, armação, lentes, serviços e prazo de entrega
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={isPrescriptionGlasses}
                onChange={(e) => setIsPrescriptionGlasses(e.target.checked)}
                className="h-4 w-4 accent-marra-wine-dark"
              />
            </label>

            {isPrescriptionGlasses && (
              <div className="space-y-4 border-t border-marra-border pt-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FieldLabel label="Receita do cliente">
                    <Select
                      value={prescriptionId}
                      onChange={(e) => setPrescriptionId(e.target.value)}
                    >
                      <option value="">Sem receita vinculada</option>
                      {prescriptions.map((rx) => (
                        <option key={rx.id} value={rx.id}>
                          {formatDateBr(rx.prescriptionDate)}{" "}
                          {rx.doctorName ? `— Dr(a). ${rx.doctorName}` : ""}{" "}
                          {rx.odSpherical ? `(OD ${rx.odSpherical})` : ""}
                        </option>
                      ))}
                    </Select>
                  </FieldLabel>
                  <FieldLabel label="Prazo de entrega">
                    <Input
                      type="date"
                      value={deliveryDeadline}
                      onChange={(e) => setDeliveryDeadline(e.target.value)}
                    />
                  </FieldLabel>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FieldLabel label="Armação escolhida">
                    <Input
                      value={frameDescription}
                      onChange={(e) => setFrameDescription(e.target.value)}
                      placeholder="Ex.: Acetato Preto Marra"
                    />
                  </FieldLabel>
                  <FieldLabel label="Lentes escolhidas">
                    <Input
                      value={lensDescription}
                      onChange={(e) => setLensDescription(e.target.value)}
                      placeholder="Ex.: Multifocal Antirreflexo 1.67"
                    />
                  </FieldLabel>
                </div>

                <FieldLabel label="Serviços adicionais">
                  <Input
                    value={additionalServices}
                    onChange={(e) => setAdditionalServices(e.target.value)}
                    placeholder="Ex.: Tratamento filtro azul, coloração..."
                  />
                </FieldLabel>
              </div>
            )}
          </Card>
        </div>

        {/* Coluna Lateral (Resumo + Pagamentos Combinados + Finalizar) */}
        <div className="space-y-5">
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-semibold text-marra-text">
              Resumo e Pagamento
            </h2>

            <div className="space-y-2 rounded-xl bg-marra-bg p-3.5 text-xs">
              <div className="flex justify-between">
                <span className="text-marra-muted">Subtotal</span>
                <span className="font-medium tabular-nums">
                  {formatCurrency(subtotalCents)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-marra-muted">Desconto</span>
                <div className="w-32">
                  <CurrencyInput
                    valueCents={discountCents}
                    onChangeCents={setDiscountCents}
                  />
                </div>
              </div>
              <div className="flex justify-between border-t border-marra-border pt-2 text-sm font-bold text-marra-wine-dark">
                <span>Total da venda</span>
                <span className="tabular-nums">{formatCurrency(totalCents)}</span>
              </div>
            </div>

            {/* Formas de pagamento combinadas */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-marra-text">
                  Formas de pagamento
                </p>
                <button
                  type="button"
                  onClick={addPaymentLine}
                  className="text-xs font-medium text-marra-wine-dark hover:underline"
                >
                  + Combinar pagamento
                </button>
              </div>

              {payments.map((pay, idx) => (
                <div
                  key={pay.key}
                  className="space-y-2.5 rounded-xl border border-marra-border p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-marra-muted">
                      Pagamento #{idx + 1}
                    </span>
                    {payments.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPayments((prev) =>
                            prev.filter((x) => x.key !== pay.key)
                          )
                        }
                        className="text-[11px] text-red-700 hover:underline"
                      >
                        Remover
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Select
                      value={pay.paymentMethod}
                      onChange={(e) => {
                        const method = e.target.value as PaymentLine["paymentMethod"];
                        updatePaymentLine(pay.key, {
                          paymentMethod: method,
                          receivedImmediately: method !== "PARCELAMENTO",
                        });
                      }}
                    >
                      <option value="PIX">PIX</option>
                      <option value="DINHEIRO">Dinheiro</option>
                      <option value="DEBITO">Cartão de débito</option>
                      <option value="CREDITO">Cartão de crédito</option>
                      <option value="TRANSFERENCIA">Transferência</option>
                      <option value="PARCELAMENTO">Parcelamento</option>
                      <option value="OUTROS">Outros</option>
                    </Select>

                    <CurrencyInput
                      valueCents={pay.amountCents}
                      onChangeCents={(c) =>
                        updatePaymentLine(pay.key, { amountCents: c })
                      }
                    />
                  </div>

                  {pay.paymentMethod !== "PARCELAMENTO" && (
                    <label className="flex items-center gap-2 text-[11px] text-marra-text cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pay.receivedImmediately}
                        onChange={(e) =>
                          updatePaymentLine(pay.key, {
                            receivedImmediately: e.target.checked,
                          })
                        }
                      />
                      Valor recebido integralmente agora (entra no caixa hoje)
                    </label>
                  )}

                  {!pay.receivedImmediately && (
                    <div className="space-y-2 rounded-lg bg-marra-bg p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-marra-muted">
                          Parcelas:
                        </span>
                        <Input
                          type="number"
                          min={1}
                          max={48}
                          value={pay.installmentsCount}
                          onChange={(e) =>
                            updatePaymentLine(pay.key, {
                              installmentsCount: Math.max(
                                1,
                                Math.min(48, Number.parseInt(e.target.value || "1", 10))
                              ),
                            })
                          }
                          className="h-8 w-20 text-center text-xs"
                        />
                      </div>

                      <div className="max-h-44 space-y-1.5 overflow-y-auto">
                        {pay.installments.map((inst, iIdx) => (
                          <div
                            key={inst.installmentNumber}
                            className="grid grid-cols-[1.75rem_minmax(0,1fr)] items-center gap-1.5 text-[11px] sm:grid-cols-[1.75rem_minmax(0,1fr)_minmax(0,1fr)]"
                          >
                            <span className="text-marra-muted">
                              {inst.installmentNumber}x
                            </span>
                            <input
                              type="date"
                              value={inst.dueDate}
                              onChange={(e) => {
                                const nextInsts = [...pay.installments];
                                nextInsts[iIdx] = {
                                  ...inst,
                                  dueDate: e.target.value,
                                };
                                setPayments((prev) =>
                                  prev.map((p) =>
                                    p.key === pay.key
                                      ? { ...p, installments: nextInsts }
                                      : p
                                  )
                                );
                              }}
                              className="h-9 w-full min-w-0 rounded-lg border border-marra-border bg-white px-2 py-1 text-[11px]"
                            />
                            <div className="col-start-2 min-w-0 sm:col-start-auto">
                              <CurrencyInput
                                valueCents={inst.amountCents}
                                onChangeCents={(c) => {
                                  const nextInsts = [...pay.installments];
                                  nextInsts[iIdx] = { ...inst, amountCents: c };
                                  setPayments((prev) =>
                                    prev.map((p) =>
                                      p.key === pay.key
                                        ? { ...p, installments: nextInsts }
                                        : p
                                    )
                                  );
                                }}
                                className="h-7 text-[11px]"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {diffCents !== 0 && (
                <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  <span>
                    {diffCents > 0 ? "Falta alocar:" : "Excedente:"}{" "}
                    <strong>{formatCurrency(Math.abs(diffCents))}</strong>
                  </span>
                  {diffCents > 0 && payments.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const last = payments[payments.length - 1];
                        updatePaymentLine(last.key, {
                          amountCents: last.amountCents + diffCents,
                        });
                      }}
                      className="font-semibold underline"
                    >
                      Completar no último
                    </button>
                  )}
                </div>
              )}
            </div>

            <FieldLabel label="Observações da venda">
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Observações para o pedido e recibo..."
                className="min-h-[68px]"
              />
            </FieldLabel>

            {needsNegativeAuth && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  Autorização para estoque negativo
                </div>
                <label className="flex items-center gap-2 text-xs text-amber-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowNegativeStock}
                    onChange={(e) => setAllowNegativeStock(e.target.checked)}
                  />
                  Autorizo vender com estoque negativo
                </label>
                {allowNegativeStock && (
                  <Input
                    value={negativeAuthReason}
                    onChange={(e) => setNegativeAuthReason(e.target.value)}
                    placeholder="Justificativa obrigatória..."
                  />
                )}
              </div>
            )}

            <Button type="submit" loading={submitting} className="w-full h-11">
              Finalizar venda e gerar recibo
            </Button>
          </Card>
        </div>
      </form>

      <CustomerFormModal
        open={quickCustomerOpen}
        onClose={() => setQuickCustomerOpen(false)}
        onSaved={(newCust) => {
          setCustomers((prev) => [newCust, ...prev]);
          setCustomerId(newCust.id);
        }}
      />

      <ReceiptModal
        receiptId={createdReceiptId}
        open={Boolean(createdReceiptId)}
        onClose={() => {
          setCreatedReceiptId(null);
          if (createdSaleId) {
            router.push(`/vendas/${createdSaleId}`);
          } else {
            router.push("/vendas");
          }
        }}
      />
    </div>
  );
}
