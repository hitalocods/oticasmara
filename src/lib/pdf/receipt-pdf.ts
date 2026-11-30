"use client";

import jsPDF from "jspdf";
import { formatCurrency, formatDateBr } from "@/lib/format";

export type ReceiptDocumentData = {
  receiptNumber: string;
  issueDate: string;
  customerName: string;
  customerCpf?: string | null;
  description: string;
  totalCents: number;
  receivedCents: number;
  remainingCents: number;
  paymentMethodSummary: string;
  notes?: string | null;
  saleNumber?: string;
  store?: {
    tradeName?: string | null;
    legalName?: string | null;
    cnpj?: string | null;
    phone?: string | null;
    whatsapp?: string | null;
    address?: string | null;
    receiptFooter?: string | null;
  } | null;
};

export function generateReceiptPdf(data: ReceiptDocumentData) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;

  // Cabeçalho institucional vinho escuro
  doc.setFillColor(241, 230, 233); // #F1E6E9
  doc.roundedRect(margin, 14, contentWidth, 34, 3, 3, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(113, 59, 75); // #713B4B
  doc.text(data.store?.tradeName || "ÓTICA MARRA", margin + 6, 25);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(52, 48, 52);
  const storeLine1 = [
    data.store?.legalName,
    data.store?.cnpj ? `CNPJ: ${data.store.cnpj}` : null,
  ]
    .filter(Boolean)
    .join(" • ");
  if (storeLine1) {
    doc.text(storeLine1, margin + 6, 32);
  }

  const storeLine2 = [
    data.store?.phone ? `Tel: ${data.store.phone}` : null,
    data.store?.whatsapp ? `WhatsApp: ${data.store.whatsapp}` : null,
    data.store?.address,
  ]
    .filter(Boolean)
    .join(" • ");
  if (storeLine2) {
    const splitAddr = doc.splitTextToSize(storeLine2, contentWidth - 60);
    doc.text(splitAddr, margin + 6, 38);
  }

  // Número do recibo à direita
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(113, 59, 75);
  doc.text("RECIBO", pageWidth - margin - 6, 24, { align: "right" });
  doc.setFontSize(10);
  doc.text(data.receiptNumber, pageWidth - margin - 6, 30, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(110, 101, 106);
  doc.text(`Data: ${formatDateBr(data.issueDate)}`, pageWidth - margin - 6, 36, {
    align: "right",
  });

  // Dados do cliente
  let y = 58;
  doc.setDrawColor(236, 229, 231);
  doc.roundedRect(margin, y, contentWidth, 24, 3, 3, "S");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(113, 59, 75);
  doc.text("DADOS DO CLIENTE", margin + 5, y + 7);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(52, 48, 52);
  doc.text(data.customerName, margin + 5, y + 14);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(110, 101, 106);
  const clientInfo = [
    data.customerCpf ? `CPF: ${data.customerCpf}` : "CPF: Não informado",
    data.saleNumber ? `Ref. Venda: ${data.saleNumber}` : null,
  ]
    .filter(Boolean)
    .join("   •   ");
  doc.text(clientInfo, margin + 5, y + 20);

  // Descrição
  y += 32;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(113, 59, 75);
  doc.text("DESCRIÇÃO DA COMPRA / SERVIÇO", margin, y);

  y += 4;
  const descLines = doc.splitTextToSize(data.description, contentWidth - 10);
  const descBoxHeight = Math.max(22, descLines.length * 5.5 + 10);
  doc.roundedRect(margin, y, contentWidth, descBoxHeight, 3, 3, "S");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(52, 48, 52);
  doc.text(descLines, margin + 5, y + 8);

  // Resumo financeiro
  y += descBoxHeight + 10;
  doc.setFillColor(250, 248, 248);
  doc.roundedRect(margin, y, contentWidth, 40, 3, 3, "FD");

  const col1 = margin + 6;
  const col2 = margin + contentWidth / 2 + 4;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(110, 101, 106);
  doc.text("Valor total", col1, y + 9);
  doc.text("Valor recebido", col2, y + 9);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(52, 48, 52);
  doc.text(formatCurrency(data.totalCents), col1, y + 16);
  doc.setTextColor(113, 59, 75);
  doc.text(formatCurrency(data.receivedCents), col2, y + 16);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(110, 101, 106);
  doc.text("Forma de pagamento", col1, y + 26);
  doc.text("Saldo restante", col2, y + 26);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(52, 48, 52);
  doc.text(data.paymentMethodSummary, col1, y + 33);
  doc.text(formatCurrency(data.remainingCents), col2, y + 33);

  y += 48;
  if (data.notes) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(113, 59, 75);
    doc.text("OBSERVAÇÕES", margin, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(52, 48, 52);
    const noteLines = doc.splitTextToSize(data.notes, contentWidth);
    doc.text(noteLines, margin, y);
    y += noteLines.length * 5 + 6;
  }

  // Assinatura / Rodapé
  y = Math.max(y + 12, 225);
  doc.setDrawColor(166, 107, 121);
  doc.line(margin + 30, y, pageWidth - margin - 30, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(110, 101, 106);
  doc.text(data.store?.tradeName || "ÓTICA MARRA", pageWidth / 2, y + 5, {
    align: "center",
  });

  if (data.store?.receiptFooter) {
    const footerLines = doc.splitTextToSize(data.store.receiptFooter, contentWidth);
    doc.setFontSize(8.5);
    doc.text(footerLines, pageWidth / 2, y + 16, { align: "center" });
  }

  doc.save(`recibo-${data.receiptNumber}.pdf`);
}
