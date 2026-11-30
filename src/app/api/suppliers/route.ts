import { NextResponse, type NextRequest } from "next/server";
import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { financialTransactions, products, stockMovements, suppliers } from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

const supplierSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome ou razão social.").max(180),
  document: z.string().trim().max(30).optional().default(""),
  phone: z.string().trim().max(30).optional().default(""),
  whatsapp: z.string().trim().max(30).optional().default(""),
  email: z.string().trim().max(150).optional().default(""),
  address: z.string().trim().max(300).optional().default(""),
  notes: z.string().trim().max(2000).optional().default(""),
});

export async function GET(req: NextRequest) {
  try {
    await requireAuth();
    const db = await getDb();
    const url = new URL(req.url);
    const search = url.searchParams.get("search")?.trim() || "";

    const whereClause = search
      ? and(
          isNull(suppliers.deletedAt),
          or(
            ilike(suppliers.name, `%${search}%`),
            ilike(suppliers.document, `%${search}%`),
            ilike(suppliers.email, `%${search}%`)
          )
        )
      : isNull(suppliers.deletedAt);

    const [list, allProducts, allMovements, allExpenses] = await Promise.all([
      db
        .select()
        .from(suppliers)
        .where(whereClause)
        .orderBy(desc(suppliers.createdAt)),
      db
        .select({ supplierId: products.supplierId })
        .from(products)
        .where(isNull(products.deletedAt)),
      db
        .select({ supplierId: stockMovements.supplierId })
        .from(stockMovements)
        .where(eq(stockMovements.type, "IN")),
      db
        .select({
          supplierId: financialTransactions.supplierId,
          amountCents: financialTransactions.amountCents,
        })
        .from(financialTransactions)
        .where(
          and(
            eq(financialTransactions.type, "EXPENSE"),
            isNull(financialTransactions.deletedAt)
          )
        ),
    ]);

    const prodCount = new Map<string, number>();
    for (const p of allProducts) {
      if (p.supplierId) {
        prodCount.set(p.supplierId, (prodCount.get(p.supplierId) ?? 0) + 1);
      }
    }

    const entriesCount = new Map<string, number>();
    for (const m of allMovements) {
      if (m.supplierId) {
        entriesCount.set(m.supplierId, (entriesCount.get(m.supplierId) ?? 0) + 1);
      }
    }

    const spentMap = new Map<string, number>();
    for (const e of allExpenses) {
      if (e.supplierId) {
        spentMap.set(e.supplierId, (spentMap.get(e.supplierId) ?? 0) + e.amountCents);
      }
    }

    return NextResponse.json({
      suppliers: list.map((s) => ({
        ...s,
        productsCount: prodCount.get(s.id) ?? 0,
        stockEntriesCount: entriesCount.get(s.id) ?? 0,
        totalPurchasesCents: spentMap.get(s.id) ?? 0,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAuth();
    const body = await req.json();
    const data = supplierSchema.parse(body);

    const db = await getDb();
    const [created] = await db.insert(suppliers).values(data).returning();
    return NextResponse.json({ supplier: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
