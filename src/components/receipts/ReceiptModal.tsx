"use client";

import React, { useEffect, useState } from "react";
import { Download, Printer, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/Primitives";
import { MarraLogo } from "@/components/brand/MarraLogo";
import { formatCurrency, formatDateBr, formatPhoneLink } from "@/lib/format";
import { generateReceiptPdf } from "@/lib/pdf/receipt-pdf";

type ReceiptDetail = {
  id: string;
  receiptNumber: string;
  saleId: string;
  saleNumber?: string;
  customerId: string;
  customerName: string;
  customerCpf?: string | null;
  customerPhone?: string | null;
  issueDate: string;
  description: string;
  totalCents: number;
  receivedCents: number;
  remainingCents: number;
  paymentMethodSummary: string;
  notes?: string | null;
};

type StoreInfo = {
  tradeName: string;
  legalName?: string | null;
  cnpj?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  address?: string | null;
  logoFileId?: string | null;
  receiptFooter?: string | null;
  whatsappReceiptTemplate?: string | null;
};

export function ReceiptModal({
  receiptId,
  open,
  onClose,
}: {
  receiptId: string | null;
  open: boolean;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptDetail | null>(null);
  const [store, setStore] = useState<StoreInfo | null>(null);

  useEffect(() => {
    if (!open || !receiptId) return;
    setLoading(true);
    fetch(`/api/receipts/${receiptId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setReceipt(data.receipt);
          setStore(data.store);
        }
      })
      .finally(() => setLoading(false));
  }, [open, receiptId]);

  if (!open) return null;

  function handleDownloadPdf() {
    if (!receipt) return;
    generateReceiptPdf({
      receiptNumber: receipt.receiptNumber,
      issueDate: receipt.issueDate,
      customerName: receipt.customerName,
      customerCpf: receipt.customerCpf,
      description: receipt.description,
      totalCents: receipt.totalCents,
      receivedCents: receipt.receivedCents,
      remainingCents: receipt.remainingCents,
      paymentMethodSummary: receipt.paymentMethodSummary,
      notes: receipt.notes,
      saleNumber: receipt.saleNumber,
      store,
    });
  }

  function handleWhatsApp() {
    if (!receipt) return;
    const template =
      store?.whatsappReceiptTemplate ||
      "Olá {cliente}! Segue o resumo do seu recibo {numero} na {otica}: Total {total}, Recebido {recebido}, Saldo restante {restante}.";

    const message = template
      .replace("{cliente}", receipt.customerName)
      .replace("{numero}", receipt.receiptNumber)
      .replace("{otica}", store?.tradeName || "ÓTICA MARRA")
      .replace("{total}", formatCurrency(receipt.totalCents))
      .replace("{recebido}", formatCurrency(receipt.receivedCents))
      .replace("{restante}", formatCurrency(receipt.remainingCents));

    const fullMsg = `${message}\nDescrição: ${receipt.description}\nForma de pagamento: ${receipt.paymentMethodSummary}\nData: ${formatDateBr(receipt.issueDate)}`;
    const phone = formatPhoneLink(receipt.customerPhone);
    const url = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(fullMsg)}`
      : `https://wa.me/?text=${encodeURIComponent(fullMsg)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-marra-text/45 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-marra-border bg-white shadow-popover print-container">
        {/* Barra de ações (não impressa) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-marra-border bg-marra-bg px-5 py-3.5">
          <div>
            <h3 className="text-sm font-semibold text-marra-text">
              Pré-visualização do Recibo
            </h3>
            <p className="text-xs text-marra-muted">
              {receipt?.receiptNumber || "Carregando..."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => window.print()}
              disabled={!receipt}
            >
              <Printer className="h-3.5 w-3.5" />
              Imprimir
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={handleWhatsApp}
              disabled={!receipt}
            >
              <Share2 className="h-3.5 w-3.5" />
              WhatsApp
            </Button>
            <Button size="sm" onClick={handleDownloadPdf} disabled={!receipt}>
              <Download className="h-3.5 w-3.5" />
              Baixar PDF
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-marra-muted hover:bg-marra-wine-soft hover:text-marra-wine-dark"
              aria-label="Fechar recibo"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Documento do Recibo */}
        <div className="overflow-y-auto p-6 sm:p-8">
          {loading || !receipt ? (
            <div className="py-16 text-center text-sm text-marra-muted">
              Carregando recibo...
            </div>
          ) : (
            <div className="space-y-6 rounded-2xl border border-marra-border bg-white p-6">
              {/* Cabeçalho institucional */}
              <div className="flex flex-col gap-4 rounded-xl bg-marra-wine-soft/70 p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                  <MarraLogo
                    tradeName={store?.tradeName || "ÓTICA MARRA"}
                    logoFileId={store?.logoFileId}
                  />
                  {store?.legalName && (
                    <p className="text-xs text-marra-text">{store.legalName}</p>
                  )}
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-marra-muted">
                    {store?.cnpj && <span>CNPJ: {store.cnpj}</span>}
                    {store?.phone && <span>Tel: {store.phone}</span>}
                    {store?.whatsapp && <span>WhatsApp: {store.whatsapp}</span>}
                  </div>
                  {store?.address && (
                    <p className="text-[11px] text-marra-muted">{store.address}</p>
                  )}
                </div>

                <div className="sm:text-right">
                  <span className="inline-block rounded-full bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-marra-wine-dark">
                    Recibo Oficial
                  </span>
                  <p className="mt-2 text-base font-bold text-marra-wine-dark">
                    {receipt.receiptNumber}
                  </p>
                  <p className="text-xs text-marra-muted">
                    Emissão: {formatDateBr(receipt.issueDate)}
                  </p>
                </div>
              </div>

              {/* Dados do cliente */}
              <div className="rounded-xl border border-marra-border p-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-marra-wine-dark">
                  Cliente
                </p>
                <p className="mt-1 text-base font-semibold text-marra-text">
                  {receipt.customerName}
                </p>
                <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-marra-muted">
                  <span>
                    CPF: {receipt.customerCpf || "Não informado"}
                  </span>
                  {receipt.saleNumber && <span>Venda: {receipt.saleNumber}</span>}
                </div>
              </div>

              {/* Descrição */}
              <div>
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-marra-wine-dark">
                  Descrição da compra / serviço
                </p>
                <div className="rounded-xl border border-marra-border bg-marra-bg/50 p-4 text-sm leading-relaxed text-marra-text">
                  {receipt.description}
                </div>
              </div>

              {/* Valores */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-marra-border bg-marra-bg p-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-marra-muted">Valor total</p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-marra-text">
                    {formatCurrency(receipt.totalCents)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-marra-muted">Valor recebido</p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-marra-wine-dark">
                    {formatCurrency(receipt.receivedCents)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-marra-muted">Forma de pagamento</p>
                  <p className="mt-0.5 text-sm font-medium text-marra-text">
                    {receipt.paymentMethodSummary}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-marra-muted">Saldo restante</p>
                  <p className="mt-0.5 text-sm font-semibold tabular-nums text-marra-text">
                    {formatCurrency(receipt.remainingCents)}
                  </p>
                </div>
              </div>

              {receipt.notes && (
                <div>
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-marra-wine-dark">
                    Observações
                  </p>
                  <p className="text-xs leading-relaxed text-marra-muted">
                    {receipt.notes}
                  </p>
                </div>
              )}

              {/* Rodapé */}
              <div className="border-t border-marra-border pt-5 text-center">
                <div className="mx-auto mb-2 w-56 border-b border-marra-wine-light pt-4" />
                <p className="text-xs font-medium text-marra-text">
                  {store?.tradeName || "ÓTICA MARRA"}
                </p>
                {store?.receiptFooter && (
                  <p className="mt-2 text-[11px] text-marra-muted">
                    {store.receiptFooter}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
