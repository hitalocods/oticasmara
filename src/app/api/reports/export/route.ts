import { NextResponse, type NextRequest } from "next/server";
import ExcelJS from "exceljs";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { buildReport, type ReportType } from "@/lib/reports";

const VALID_TYPES = new Set<ReportType>([
  "revenue",
  "cashflow",
  "result",
  "top_products",
  "low_stock",
  "top_customers",
  "payment_methods",
  "receivables",
  "payables",
  "installment_sales",
]);

export async function GET(req: NextRequest) {
  try {
    await requireAuth();
    const url = new URL(req.url);
    const typeParam = (url.searchParams.get("type") || "revenue") as ReportType;
    const type: ReportType = VALID_TYPES.has(typeParam) ? typeParam : "revenue";
    const preset = url.searchParams.get("preset");
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");

    const report = await buildReport(type, preset, from, to);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "ÓTICA MARRA";
    workbook.created = new Date();

    const sheet = workbook.addWorksheet("Relatório", {
      views: [{ state: "frozen", ySplit: 5 }],
    });

    // Cabeçalho institucional ÓTICA MARRA
    sheet.mergeCells(1, 1, 1, Math.max(2, report.columns.length));
    const titleCell = sheet.getCell(1, 1);
    titleCell.value = `ÓTICA MARRA — ${report.title}`;
    titleCell.font = { bold: true, size: 14, color: { argb: "FF713B4B" } };

    sheet.mergeCells(2, 1, 2, Math.max(2, report.columns.length));
    const subCell = sheet.getCell(2, 1);
    subCell.value = report.subtitle;
    subCell.font = { size: 10, color: { argb: "FF6E656A" } };

    // KPIs na linha 3
    const kpiSummary = report.kpis.map((k) => `${k.label}: ${k.value}`).join("   |   ");
    sheet.mergeCells(3, 1, 3, Math.max(2, report.columns.length));
    const kpiCell = sheet.getCell(3, 1);
    kpiCell.value = kpiSummary;
    kpiCell.font = { bold: true, size: 10, color: { argb: "FF343034" } };

    // Cabeçalho da tabela na linha 5
    const headerRow = sheet.getRow(5);
    report.columns.forEach((col, idx) => {
      const cell = headerRow.getCell(idx + 1);
      cell.value = col;
      cell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF713B4B" },
      };
      cell.alignment = { vertical: "middle", horizontal: "left" };
    });
    headerRow.height = 24;

    // Linhas de dados
    report.rows.forEach((rowValues, rIdx) => {
      const row = sheet.getRow(6 + rIdx);
      rowValues.forEach((val, cIdx) => {
        const cell = row.getCell(cIdx + 1);
        cell.value = val;
        cell.font = { size: 10, color: { argb: "FF343034" } };
        if (rIdx % 2 === 1) {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFFAF8F8" },
          };
        }
      });
    });

    // Ajustar largura das colunas
    report.columns.forEach((col, idx) => {
      const maxLen = Math.max(
        col.length,
        ...report.rows.map((r) => String(r[idx] ?? "").length)
      );
      sheet.getColumn(idx + 1).width = Math.min(42, Math.max(14, maxLen + 4));
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const filename = `otica-marra-${type}-${report.range.from}.xlsx`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
