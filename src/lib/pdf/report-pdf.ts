"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { ReportPayload } from "@/lib/reports";

export function exportReportPdf(report: ReportPayload) {
  const doc = new jsPDF({
    orientation: report.columns.length > 5 ? "landscape" : "portrait",
    unit: "mm",
    format: "a4",
  });

  const margin = 14;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(113, 59, 75);
  doc.text(`ÓTICA MARRA — ${report.title}`, margin, 18);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(110, 101, 106);
  doc.text(report.subtitle, margin, 24);

  const kpiLine = report.kpis.map((k) => `${k.label}: ${k.value}`).join("   |   ");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(52, 48, 52);
  doc.text(kpiLine, margin, 31);

  autoTable(doc, {
    startY: 36,
    head: [report.columns],
    body: report.rows.map((r) => r.map((cell) => String(cell))),
    styles: {
      fontSize: 8.5,
      textColor: [52, 48, 52],
      cellPadding: 3,
    },
    headStyles: {
      fillColor: [113, 59, 75],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [250, 248, 248],
    },
    margin: { left: margin, right: margin },
  });

  doc.save(`otica-marra-${report.type}-${report.range.from}.pdf`);
}
