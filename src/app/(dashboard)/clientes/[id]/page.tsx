"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  Download,
  Eye,
  FileText,
  Glasses,
  Pencil,
  Phone,
  Plus,
  Receipt as ReceiptIcon,
  Shield,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
  CheckCircle2,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  FieldLabel,
  Input,
  LoadingBlock,
  Modal,
  Select,
  Textarea,
} from "@/components/ui/Primitives";
import { useToast } from "@/components/ui/ToastProvider";
import {
  CustomerFormModal,
  type CustomerRecord,
} from "@/components/customers/CustomerFormModal";
import { ReceiptModal } from "@/components/receipts/ReceiptModal";
import { CameraCaptureModal } from "@/components/camera/CameraCaptureModal";
import { compressImageForUpload } from "@/lib/image-compress";
import {
  DELIVERY_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  formatCurrency,
  formatDateBr,
  formatPhoneLink,
  todayIsoDate,
} from "@/lib/format";

type Prescription = {
  id: string;
  customerId: string;
  prescriptionDate: string | null;
  doctorName: string | null;
  doctorCrm: string | null;
  odSpherical: string | null;
  odCylindrical: string | null;
  odAxis: string | null;
  odAddition: string | null;
  oeSpherical: string | null;
  oeCylindrical: string | null;
  oeAxis: string | null;
  oeAddition: string | null;
  pd: string | null;
  mountingHeight: string | null;
  notes: string | null;
  imageFileId: string | null;
  createdAt: string;
};

type CustomerDetailPayload = {
  customer: CustomerRecord;
  summary: {
    totalPurchasedCents: number;
    totalPaidCents: number;
    totalPendingCents: number;
    salesCount: number;
    prescriptionsCount: number;
    glassesCount: number;
  };
  prescriptions: Prescription[];
  sales: Array<{
    id: string;
    saleNumber: string;
    saleDate: string;
    totalCents: number;
    paidCents: number;
    paymentStatus: string;
    isPrescriptionGlasses: boolean;
    frameDescription: string | null;
    lensDescription: string | null;
    additionalServices: string | null;
    deliveryDeadline: string | null;
    deliveryStatus: string | null;
    items: Array<{ id: string; description: string; quantity: number; totalCents: number }>;
  }>;
  installments: Array<{
    id: string;
    saleId: string;
    installmentNumber: number;
    totalInstallments: number;
    amountCents: number;
    dueDate: string;
    paidAt: string | null;
    paidMethod: string | null;
    status: string;
  }>;
  payments: Array<{
    id: string;
    description: string;
    amountCents: number;
    paymentDate: string | null;
    dueDate: string;
    paymentMethod: string;
  }>;
  receipts: Array<{
    id: string;
    receiptNumber: string;
    issueDate: string;
    description: string;
    totalCents: number;
    receivedCents: number;
    remainingCents: number;
    paymentMethodSummary: string;
  }>;
};

const EMPTY_RX = {
  prescriptionDate: "",
  doctorName: "",
  doctorCrm: "",
  odSpherical: "",
  odCylindrical: "",
  odAxis: "",
  odAddition: "",
  oeSpherical: "",
  oeCylindrical: "",
  oeAxis: "",
  oeAddition: "",
  pd: "",
  mountingHeight: "",
  notes: "",
  imageFileId: null as string | null,
};

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const customerId = params.id;
  const { toast } = useToast();

  const [data, setData] = useState<CustomerDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"rx" | "sales" | "payments" | "receipts">("rx");

  // Modais cliente / receita / imagem / recibo
  const [editCustomerOpen, setEditCustomerOpen] = useState(false);
  const [rxModalOpen, setRxModalOpen] = useState(false);
  const [editingRx, setEditingRx] = useState<Prescription | null>(null);
  const [rxForm, setRxForm] = useState(EMPTY_RX);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [savingRx, setSavingRx] = useState(false);
  const [deletingRx, setDeletingRx] = useState<Prescription | null>(null);

  // Visualizador de imagem privada
  const [viewerFileId, setViewerFileId] = useState<string | null>(null);
  const [viewerZoom, setViewerZoom] = useState(1);

  // Recibo modal
  const [receiptId, setReceiptId] = useState<string | null>(null);

  // Quitação rápida de parcela
  const [payingInstId, setPayingInstId] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState("PIX");
  const [payLoading, setPayLoading] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/customers/${customerId}`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  function openNewRx() {
    setEditingRx(null);
    setRxForm({ ...EMPTY_RX, prescriptionDate: todayIsoDate() });
    setRxModalOpen(true);
  }

  function openEditRx(rx: Prescription) {
    setEditingRx(rx);
    setRxForm({
      prescriptionDate: rx.prescriptionDate || "",
      doctorName: rx.doctorName || "",
      doctorCrm: rx.doctorCrm || "",
      odSpherical: rx.odSpherical || "",
      odCylindrical: rx.odCylindrical || "",
      odAxis: rx.odAxis || "",
      odAddition: rx.odAddition || "",
      oeSpherical: rx.oeSpherical || "",
      oeCylindrical: rx.oeCylindrical || "",
      oeAxis: rx.oeAxis || "",
      oeAddition: rx.oeAddition || "",
      pd: rx.pd || "",
      mountingHeight: rx.mountingHeight || "",
      notes: rx.notes || "",
      imageFileId: rx.imageFileId || null,
    });
    setRxModalOpen(true);
  }

  async function uploadPrescriptionFile(file: File) {
    setUploadingPhoto(true);
    try {
      const optimized = await compressImageForUpload(file);
      const fd = new FormData();
      fd.append("file", optimized);
      fd.append("category", "prescription");

      const res = await fetch("/api/files/upload", {
        method: "POST",
        credentials: "same-origin",
        body: fd,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        toast({
          title: "Falha ao enviar fotografia",
          description: json?.error || `Erro HTTP ${res.status}`,
          variant: "error",
        });
        return;
      }

      setRxForm((prev) => ({ ...prev, imageFileId: json.file.id }));
      toast({ title: "Fotografia da receita armazenada com segurança (LGPD)." });
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await uploadPrescriptionFile(file);
    } finally {
      e.target.value = "";
    }
  }

  async function handleSaveRx(e: React.FormEvent) {
    e.preventDefault();
    setSavingRx(true);
    try {
      const url = editingRx
        ? `/api/prescriptions/${editingRx.id}`
        : `/api/customers/${customerId}/prescriptions`;
      const method = editingRx ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(rxForm),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: "Erro ao salvar receita",
          description: json.error,
          variant: "error",
        });
        return;
      }

      toast({
        title: editingRx
          ? "Receita oftalmológica atualizada!"
          : "Receita oftalmológica registrada!",
      });
      setRxModalOpen(false);
      loadDetail();
    } finally {
      setSavingRx(false);
    }
  }

  async function handleDeleteRx() {
    if (!deletingRx) return;
    const res = await fetch(`/api/prescriptions/${deletingRx.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast({ title: "Receita removida." });
      setDeletingRx(null);
      loadDetail();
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
        toast({ title: "Erro ao receber parcela", description: json.error, variant: "error" });
        return;
      }
      toast({ title: "Parcela recebida e lançada no caixa!" });
      setPayingInstId(null);
      if (json.receipt?.id) {
        setReceiptId(json.receipt.id);
      }
      loadDetail();
    } finally {
      setPayLoading(false);
    }
  }

  if (loading && !data) {
    return <LoadingBlock rows={6} />;
  }

  if (!data) {
    return (
      <EmptyState
        icon={<UsersIconFallback />}
        title="Cliente não encontrado"
        description="O cadastro solicitado não existe ou foi removido."
        action={
          <Link href="/clientes">
            <Button variant="secondary">Voltar para clientes</Button>
          </Link>
        }
      />
    );
  }

  const { customer, summary, prescriptions, sales, installments, payments, receipts } =
    data;
  const today = todayIsoDate();
  const waPhone = formatPhoneLink(customer.phone);

  return (
    <div className="space-y-6">
      {/* Navegação e Ações */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/clientes"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-marra-border bg-white text-marra-muted hover:bg-marra-wine-soft hover:text-marra-wine-dark"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl font-semibold text-marra-text">
              {customer.fullName}
            </h1>
            <p className="text-xs text-marra-muted">
              Cliente desde {formatDateBr(customer.createdAt)}
              {customer.cpf ? ` • CPF: ${customer.cpf}` : ""}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {waPhone && (
            <a
              href={`https://wa.me/${waPhone}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-marra-border-strong bg-white px-4 text-sm font-medium text-marra-text hover:bg-marra-wine-soft/50"
            >
              <Phone className="h-4 w-4 text-marra-wine-dark" />
              WhatsApp
            </a>
          )}
          <Button variant="secondary" onClick={() => setEditCustomerOpen(true)}>
            <Pencil className="h-4 w-4" />
            Editar ficha
          </Button>
          <Button onClick={openNewRx}>
            <Plus className="h-4 w-4" />
            Nova receita
          </Button>
        </div>
      </div>

      {/* Resumo da Ficha */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
        <Card className="p-4 lg:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-marra-wine-dark">
            Dados cadastrais
          </p>
          <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
            <div>
              <span className="text-marra-muted">Telefone / WhatsApp:</span>{" "}
              <span className="font-medium text-marra-text">
                {customer.phone || "—"}
              </span>
            </div>
            <div>
              <span className="text-marra-muted">Nascimento:</span>{" "}
              <span className="font-medium text-marra-text">
                {formatDateBr(customer.birthDate)}
              </span>
            </div>
            <div className="sm:col-span-2">
              <span className="text-marra-muted">Endereço:</span>{" "}
              <span className="font-medium text-marra-text">
                {customer.address || "—"}
              </span>
            </div>
            {customer.notes && (
              <div className="sm:col-span-2">
                <span className="text-marra-muted">Observações:</span>{" "}
                <span className="text-marra-text">{customer.notes}</span>
              </div>
            )}
          </div>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-marra-muted">Total em compras</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-marra-text">
            {formatCurrency(summary.totalPurchasedCents)}
          </p>
          <p className="mt-1 text-xs text-marra-muted">
            {summary.salesCount} venda(s) • {summary.glassesCount} óculos de grau
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-marra-muted">Valores pendentes</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-marra-wine-dark">
            {formatCurrency(summary.totalPendingCents)}
          </p>
          <p className="mt-1 text-xs text-marra-muted">
            Já pago: {formatCurrency(summary.totalPaidCents)}
          </p>
        </Card>
      </div>

      {/* Abas da Ficha */}
      <div className="flex flex-wrap gap-2 border-b border-marra-border pb-3">
        {[
          {
            key: "rx",
            label: `Receitas Oftalmológicas (${prescriptions.length})`,
            icon: FileText,
          },
          {
            key: "sales",
            label: `Compras e Óculos (${sales.length})`,
            icon: Glasses,
          },
          {
            key: "payments",
            label: `Pagamentos e Pendências (${installments.filter((i) => i.status === "PENDING").length})`,
            icon: CheckCircle2,
          },
          {
            key: "receipts",
            label: `Recibos Emitidos (${receipts.length})`,
            icon: ReceiptIcon,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as typeof tab)}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
                active
                  ? "border-marra-wine-light bg-marra-wine-soft text-marra-wine-dark"
                  : "border-marra-border bg-white text-marra-muted hover:text-marra-text"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Conteúdo das Abas */}
      {tab === "rx" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-marra-wine-light/60 bg-marra-wine-soft/45 px-4 py-2.5 text-xs text-marra-wine-dark">
            <span className="inline-flex items-center gap-2">
              <Shield className="h-4 w-4 shrink-0" />
              As fotografias e dados das receitas ficam em armazenamento privado com acesso autenticado (LGPD).
            </span>
          </div>

          {prescriptions.length === 0 ? (
            <EmptyState
              icon={<FileText className="h-6 w-6" />}
              title="Nenhuma receita cadastrada"
              description="Fotografe ou envie a receita oftalmológica do cliente e registre os graus manualmente quando desejar."
              action={
                <Button onClick={openNewRx}>
                  <Plus className="h-4 w-4" />
                  Cadastrar primeira receita
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {prescriptions.map((rx) => (
                <Card key={rx.id} className="p-5">
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="wine">
                          Prescrição: {formatDateBr(rx.prescriptionDate) !== "—" ? formatDateBr(rx.prescriptionDate) : formatDateBr(rx.createdAt)}
                        </Badge>
                        {rx.doctorName && (
                          <span className="text-xs font-medium text-marra-text">
                            Dr(a). {rx.doctorName}
                            {rx.doctorCrm ? ` • CRM ${rx.doctorCrm}` : ""}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-marra-muted">
                        Registrada em {formatDateBr(rx.createdAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {rx.imageFileId && (
                        <>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setViewerZoom(1);
                              setViewerFileId(rx.imageFileId);
                            }}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Visualizar foto
                          </Button>
                          <a
                            href={`/api/files/${rx.imageFileId}?download=1`}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-marra-border-strong bg-white px-3 text-xs font-medium text-marra-text hover:bg-marra-wine-soft/50"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Baixar
                          </a>
                        </>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openEditRx(rx)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Editar
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setDeletingRx(rx)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-700" />
                      </Button>
                    </div>
                  </div>

                  {/* Tabela OD / OE */}
                  <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-4">
                    <div className="overflow-x-auto lg:col-span-3">
                      <table className="w-full rounded-xl border border-marra-border text-left text-xs">
                        <thead>
                          <tr className="border-b border-marra-border bg-marra-bg text-marra-muted">
                            <th className="px-3 py-2 font-medium">Olho</th>
                            <th className="px-3 py-2 font-medium">Esférico</th>
                            <th className="px-3 py-2 font-medium">Cilíndrico</th>
                            <th className="px-3 py-2 font-medium">Eixo</th>
                            <th className="px-3 py-2 font-medium">Adição</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-marra-border">
                          <tr>
                            <td className="px-3 py-2 font-semibold text-marra-wine-dark">
                              OD (Direito)
                            </td>
                            <td className="px-3 py-2">{rx.odSpherical || "—"}</td>
                            <td className="px-3 py-2">{rx.odCylindrical || "—"}</td>
                            <td className="px-3 py-2">{rx.odAxis || "—"}</td>
                            <td className="px-3 py-2">{rx.odAddition || "—"}</td>
                          </tr>
                          <tr>
                            <td className="px-3 py-2 font-semibold text-marra-wine-dark">
                              OE (Esquerdo)
                            </td>
                            <td className="px-3 py-2">{rx.oeSpherical || "—"}</td>
                            <td className="px-3 py-2">{rx.oeCylindrical || "—"}</td>
                            <td className="px-3 py-2">{rx.oeAxis || "—"}</td>
                            <td className="px-3 py-2">{rx.oeAddition || "—"}</td>
                          </tr>
                        </tbody>
                      </table>

                      <div className="mt-3 flex flex-wrap gap-4 text-xs text-marra-text">
                        <span>
                          <strong className="text-marra-muted">DP:</strong>{" "}
                          {rx.pd || "—"}
                        </span>
                        <span>
                          <strong className="text-marra-muted">
                            Altura de montagem:
                          </strong>{" "}
                          {rx.mountingHeight || "—"}
                        </span>
                        {rx.notes && (
                          <span className="w-full text-marra-muted">
                            <strong>Obs.:</strong> {rx.notes}
                          </span>
                        )}
                      </div>
                    </div>

                    {rx.imageFileId && (
                      <div className="flex items-center justify-center">
                        <button
                          type="button"
                          onClick={() => {
                            setViewerZoom(1);
                            setViewerFileId(rx.imageFileId);
                          }}
                          className="group relative overflow-hidden rounded-xl border border-marra-border bg-marra-bg"
                        >
                          <img
                            src={`/api/files/${rx.imageFileId}`}
                            alt="Fotografia da receita"
                            className="h-28 w-44 object-cover transition-transform group-hover:scale-105"
                          />
                          <span className="absolute inset-x-0 bottom-0 bg-marra-text/65 py-1 text-center text-[10px] font-medium text-white">
                            Ampliar imagem
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "sales" && (
        <div className="space-y-4">
          {sales.length === 0 ? (
            <EmptyState
              icon={<Glasses className="h-6 w-6" />}
              title="Nenhuma compra registrada"
              description="Este cliente ainda não possui vendas ou óculos adquiridos."
              action={
                <Link href="/vendas/nova">
                  <Button>Registrar venda</Button>
                </Link>
              }
            />
          ) : (
            sales.map((s) => (
              <Card key={s.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/vendas/${s.id}`}
                        className="text-sm font-semibold text-marra-wine-dark hover:underline"
                      >
                        {s.saleNumber}
                      </Link>
                      <Badge
                        tone={
                          s.paymentStatus === "PAID"
                            ? "success"
                            : s.paymentStatus === "CANCELLED"
                              ? "danger"
                              : "warning"
                        }
                      >
                        {PAYMENT_STATUS_LABELS[s.paymentStatus] ?? s.paymentStatus}
                      </Badge>
                      {s.isPrescriptionGlasses && (
                        <Badge tone="wine">
                          Óculos de grau •{" "}
                          {DELIVERY_STATUS_LABELS[s.deliveryStatus || "EM_PRODUCAO"]}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-marra-muted">
                      Data: {formatDateBr(s.saleDate)}
                      {s.deliveryDeadline
                        ? ` • Prazo de entrega: ${formatDateBr(s.deliveryDeadline)}`
                        : ""}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-base font-bold tabular-nums text-marra-text">
                      {formatCurrency(s.totalCents)}
                    </p>
                    <p className="text-xs text-marra-muted tabular-nums">
                      Recebido: {formatCurrency(s.paidCents)}
                    </p>
                  </div>
                </div>

                {s.isPrescriptionGlasses && (
                  <div className="mt-3 rounded-xl bg-marra-bg p-3 text-xs text-marra-text space-y-1">
                    {s.frameDescription && (
                      <p>
                        <strong>Armação:</strong> {s.frameDescription}
                      </p>
                    )}
                    {s.lensDescription && (
                      <p>
                        <strong>Lentes:</strong> {s.lensDescription}
                      </p>
                    )}
                    {s.additionalServices && (
                      <p>
                        <strong>Serviços adicionais:</strong> {s.additionalServices}
                      </p>
                    )}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-2 text-xs text-marra-muted">
                  {s.items.map((it) => (
                    <span
                      key={it.id}
                      className="rounded-lg border border-marra-border px-2.5 py-1"
                    >
                      {it.quantity}x {it.description} ({formatCurrency(it.totalCents)})
                    </span>
                  ))}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === "payments" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-marra-text">
              Parcelas e valores pendentes
            </h3>
            {installments.filter((i) => i.status === "PENDING").length === 0 ? (
              <p className="mt-4 rounded-xl bg-marra-bg p-4 text-xs text-marra-muted">
                Nenhuma parcela pendente para este cliente.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-marra-border">
                {installments
                  .filter((i) => i.status === "PENDING")
                  .map((inst) => {
                    const overdue = inst.dueDate < today;
                    return (
                      <div
                        key={inst.id}
                        className="flex items-center justify-between gap-3 py-3"
                      >
                        <div>
                          <p className="text-xs font-medium text-marra-text">
                            Parcela {inst.installmentNumber}/{inst.totalInstallments}
                          </p>
                          <p className="text-[11px] text-marra-muted">
                            Vencimento: {formatDateBr(inst.dueDate)}{" "}
                            {overdue && (
                              <span className="font-semibold text-red-700">
                                • Em atraso
                              </span>
                            )}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold tabular-nums text-marra-text">
                            {formatCurrency(inst.amountCents)}
                          </span>
                          <Button
                            size="sm"
                            onClick={() => setPayingInstId(inst.id)}
                          >
                            Receber
                          </Button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-semibold text-marra-text">
              Histórico de pagamentos recebidos
            </h3>
            {payments.length === 0 ? (
              <p className="mt-4 rounded-xl bg-marra-bg p-4 text-xs text-marra-muted">
                Nenhum pagamento recebido até o momento.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-marra-border">
                {payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-marra-text">
                        {p.description}
                      </p>
                      <p className="text-[11px] text-marra-muted">
                        {formatDateBr(p.paymentDate || p.dueDate)} •{" "}
                        {PAYMENT_METHOD_LABELS[p.paymentMethod] ?? p.paymentMethod}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold tabular-nums text-marra-wine-dark">
                      {formatCurrency(p.amountCents)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === "receipts" && (
        <Card className="overflow-hidden">
          {receipts.length === 0 ? (
            <div className="p-6 text-center text-xs text-marra-muted">
              Nenhum recibo emitido para este cliente.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="resp-table w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-marra-border bg-marra-bg text-xs font-medium text-marra-muted">
                    <th className="px-4 py-3">Recibo</th>
                    <th className="px-4 py-3">Data</th>
                    <th className="px-4 py-3">Descrição</th>
                    <th className="px-4 py-3">Recebido</th>
                    <th className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-marra-border">
                  {receipts.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-medium text-marra-wine-dark">
                        {r.receiptNumber}
                      </td>
                      <td className="px-4 py-3 text-xs text-marra-muted">
                        {formatDateBr(r.issueDate)}
                      </td>
                      <td className="px-4 py-3 text-xs text-marra-text">
                        {r.description}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold tabular-nums text-marra-text">
                        {formatCurrency(r.receivedCents)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setReceiptId(r.id)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Abrir recibo
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Modal de Cadastro / Edição de Receita */}
      <Modal
        open={rxModalOpen}
        onClose={() => setRxModalOpen(false)}
        title={editingRx ? "Editar receita oftalmológica" : "Nova receita oftalmológica"}
        subtitle="Todos os campos clínicos são opcionais. Você pode enviar somente a foto ou preencher manualmente."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSaveRx} className="space-y-5">
          {/* Upload / Câmera */}
          <div className="rounded-xl border border-dashed border-marra-wine-light bg-marra-bg p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold text-marra-text">
                  Fotografia ou arquivo da receita (LGPD)
                </p>
                <p className="text-[11px] text-marra-muted">
                  Armazenada em diretório privado sem exposição pública.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setCameraOpen(true)}
                  disabled={uploadingPhoto}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-marra-border-strong bg-white px-3.5 py-2 text-xs font-medium text-marra-text hover:bg-marra-wine-soft/50 disabled:opacity-50"
                >
                  <Camera className="h-3.5 w-3.5 text-marra-wine-dark" />
                  <span>{uploadingPhoto ? "Enviando..." : "Abrir câmera"}</span>
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-marra-wine-dark px-3.5 py-2 text-xs font-medium text-white hover:bg-marra-wine">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploadingPhoto ? "Enviando..." : "Enviar arquivo"}</span>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={handlePhotoUpload}
                    className="hidden"
                    disabled={uploadingPhoto}
                  />
                </label>
              </div>
            </div>

            {rxForm.imageFileId && (
              <div className="mt-3 flex items-center justify-between rounded-xl border border-marra-border bg-white p-2.5">
                <div className="flex items-center gap-3">
                  <img
                    src={`/api/files/${rxForm.imageFileId}`}
                    alt="Prévia da receita"
                    className="h-14 w-20 rounded-lg object-cover border border-marra-border"
                  />
                  <span className="text-xs font-medium text-marra-wine-dark">
                    Imagem privada vinculada à receita
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setRxForm((p) => ({ ...p, imageFileId: null }))}
                  className="text-xs text-red-700 hover:underline"
                >
                  Desvincular
                </button>
              </div>
            )}
          </div>

          {/* Médico, CRM e Data */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FieldLabel label="Data da prescrição">
              <Input
                type="date"
                value={rxForm.prescriptionDate}
                onChange={(e) =>
                  setRxForm((p) => ({ ...p, prescriptionDate: e.target.value }))
                }
              />
            </FieldLabel>
            <FieldLabel label="Médico oftalmologista">
              <Input
                value={rxForm.doctorName}
                onChange={(e) =>
                  setRxForm((p) => ({ ...p, doctorName: e.target.value }))
                }
                placeholder="Nome do médico"
              />
            </FieldLabel>
            <FieldLabel label="CRM">
              <Input
                value={rxForm.doctorCrm}
                onChange={(e) =>
                  setRxForm((p) => ({ ...p, doctorCrm: e.target.value }))
                }
                placeholder="Ex.: CRM-SP 123456"
              />
            </FieldLabel>
          </div>

          {/* Olho Direito (OD) */}
          <div className="rounded-xl border border-marra-border p-4 space-y-3">
            <p className="text-xs font-semibold text-marra-wine-dark">
              Olho Direito (OD)
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <FieldLabel label="Esférico">
                <Input
                  value={rxForm.odSpherical}
                  onChange={(e) =>
                    setRxForm((p) => ({ ...p, odSpherical: e.target.value }))
                  }
                  placeholder="-1,25"
                />
              </FieldLabel>
              <FieldLabel label="Cilíndrico">
                <Input
                  value={rxForm.odCylindrical}
                  onChange={(e) =>
                    setRxForm((p) => ({ ...p, odCylindrical: e.target.value }))
                  }
                  placeholder="-0,50"
                />
              </FieldLabel>
              <FieldLabel label="Eixo">
                <Input
                  value={rxForm.odAxis}
                  onChange={(e) =>
                    setRxForm((p) => ({ ...p, odAxis: e.target.value }))
                  }
                  placeholder="90°"
                />
              </FieldLabel>
              <FieldLabel label="Adição">
                <Input
                  value={rxForm.odAddition}
                  onChange={(e) =>
                    setRxForm((p) => ({ ...p, odAddition: e.target.value }))
                  }
                  placeholder="+2,00"
                />
              </FieldLabel>
            </div>
          </div>

          {/* Olho Esquerdo (OE) */}
          <div className="rounded-xl border border-marra-border p-4 space-y-3">
            <p className="text-xs font-semibold text-marra-wine-dark">
              Olho Esquerdo (OE)
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <FieldLabel label="Esférico">
                <Input
                  value={rxForm.oeSpherical}
                  onChange={(e) =>
                    setRxForm((p) => ({ ...p, oeSpherical: e.target.value }))
                  }
                  placeholder="-1,50"
                />
              </FieldLabel>
              <FieldLabel label="Cilíndrico">
                <Input
                  value={rxForm.oeCylindrical}
                  onChange={(e) =>
                    setRxForm((p) => ({ ...p, oeCylindrical: e.target.value }))
                  }
                  placeholder="-0,75"
                />
              </FieldLabel>
              <FieldLabel label="Eixo">
                <Input
                  value={rxForm.oeAxis}
                  onChange={(e) =>
                    setRxForm((p) => ({ ...p, oeAxis: e.target.value }))
                  }
                  placeholder="85°"
                />
              </FieldLabel>
              <FieldLabel label="Adição">
                <Input
                  value={rxForm.oeAddition}
                  onChange={(e) =>
                    setRxForm((p) => ({ ...p, oeAddition: e.target.value }))
                  }
                  placeholder="+2,00"
                />
              </FieldLabel>
            </div>
          </div>

          {/* DP, Altura e Observações */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FieldLabel label="DP (Distância Pupilar)">
              <Input
                value={rxForm.pd}
                onChange={(e) => setRxForm((p) => ({ ...p, pd: e.target.value }))}
                placeholder="Ex.: 62mm ou 31/31"
              />
            </FieldLabel>
            <FieldLabel label="Altura de montagem">
              <Input
                value={rxForm.mountingHeight}
                onChange={(e) =>
                  setRxForm((p) => ({ ...p, mountingHeight: e.target.value }))
                }
                placeholder="Ex.: 18mm"
              />
            </FieldLabel>
          </div>

          <FieldLabel label="Observações da receita">
            <Textarea
              value={rxForm.notes}
              onChange={(e) =>
                setRxForm((p) => ({ ...p, notes: e.target.value }))
              }
              placeholder="Tipo de lente recomendada, antirreflexo, multifocal, etc."
            />
          </FieldLabel>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setRxModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={savingRx}>
              {editingRx ? "Salvar alterações" : "Salvar receita"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Visualizador Seguro da Foto da Receita */}
      <Modal
        open={Boolean(viewerFileId)}
        onClose={() => setViewerFileId(null)}
        title="Visualização da Receita (Área Privada)"
        maxWidth="max-w-4xl"
      >
        {viewerFileId && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setViewerZoom((z) => Math.max(0.5, z - 0.25))}
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                  Reduzir
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setViewerZoom((z) => Math.min(2.5, z + 0.25))}
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                  Ampliar
                </Button>
                <span className="text-xs text-marra-muted">
                  {Math.round(viewerZoom * 100)}%
                </span>
              </div>
              <a
                href={`/api/files/${viewerFileId}?download=1`}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-marra-wine-dark px-3 text-xs font-medium text-white hover:bg-marra-wine"
              >
                <Download className="h-3.5 w-3.5" />
                Baixar imagem
              </a>
            </div>
            <div className="max-h-[68vh] overflow-auto rounded-xl border border-marra-border bg-marra-bg p-4 text-center">
              <img
                src={`/api/files/${viewerFileId}`}
                alt="Receita oftalmológica"
                style={{
                  transform: `scale(${viewerZoom})`,
                  transformOrigin: "top center",
                }}
                className="mx-auto max-w-full rounded-lg transition-transform"
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Modal de Quitação Rápida de Parcela */}
      <Modal
        open={Boolean(payingInstId)}
        onClose={() => setPayingInstId(null)}
        title="Confirmar recebimento de parcela"
        maxWidth="max-w-sm"
      >
        <div className="space-y-4">
          <FieldLabel label="Forma de pagamento recebida">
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

      <CustomerFormModal
        open={editCustomerOpen}
        onClose={() => setEditCustomerOpen(false)}
        initial={customer}
        onSaved={() => loadDetail()}
      />

      <ConfirmDialog
        open={Boolean(deletingRx)}
        onClose={() => setDeletingRx(null)}
        onConfirm={handleDeleteRx}
        title="Excluir receita"
        description="Deseja remover esta receita do histórico do cliente?"
        confirmLabel="Remover"
      />

      <ReceiptModal
        receiptId={receiptId}
        open={Boolean(receiptId)}
        onClose={() => setReceiptId(null)}
      />

      <CameraCaptureModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(file) => {
          void uploadPrescriptionFile(file);
        }}
      />
    </div>
  );
}

function UsersIconFallback() {
  return <FileText className="h-6 w-6" />;
}
