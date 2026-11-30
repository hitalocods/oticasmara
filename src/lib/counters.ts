import { like, desc } from "drizzle-orm";
import type { AppDb } from "@/lib/db";
import { sales, receipts } from "@/lib/db/schema";

export async function generateNextSaleNumber(db: AppDb): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `VND-${year}-`;
  const existing = await db
    .select({ saleNumber: sales.saleNumber })
    .from(sales)
    .where(like(sales.saleNumber, `${prefix}%`))
    .orderBy(desc(sales.saleNumber))
    .limit(1);

  let nextSeq = 1;
  if (existing.length > 0) {
    const parts = existing[0].saleNumber.split("-");
    const lastNum = Number.parseInt(parts[parts.length - 1] ?? "0", 10);
    if (!Number.isNaN(lastNum)) {
      nextSeq = lastNum + 1;
    }
  }
  return `${prefix}${String(nextSeq).padStart(4, "0")}`;
}

export async function generateNextReceiptNumber(
  db: AppDb,
  customPrefix = "REC"
): Promise<string> {
  const cleanPrefix = (customPrefix || "REC").replace(/[^A-Za-z0-9]/g, "").toUpperCase() || "REC";
  const year = new Date().getFullYear();
  const prefix = `${cleanPrefix}-${year}-`;
  const existing = await db
    .select({ receiptNumber: receipts.receiptNumber })
    .from(receipts)
    .where(like(receipts.receiptNumber, `${prefix}%`))
    .orderBy(desc(receipts.receiptNumber))
    .limit(1);

  let nextSeq = 1;
  if (existing.length > 0) {
    const parts = existing[0].receiptNumber.split("-");
    const lastNum = Number.parseInt(parts[parts.length - 1] ?? "0", 10);
    if (!Number.isNaN(lastNum)) {
      nextSeq = lastNum + 1;
    }
  }
  return `${prefix}${String(nextSeq).padStart(4, "0")}`;
}
