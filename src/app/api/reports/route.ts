import { NextResponse, type NextRequest } from "next/server";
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
    return NextResponse.json({ report });
  } catch (err) {
    return handleApiError(err);
  }
}
