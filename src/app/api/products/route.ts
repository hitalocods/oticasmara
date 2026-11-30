import { NextResponse, type NextRequest } from "next/server";
import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { products, stockMovements, suppliers } from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

const productSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do produto.").max(180),
  sku: z.string().trim().min(1, "Informe o código/SKU.").max(80),
  barcode: z.string().trim().max(80).optional().default(""),
  category: z.enum(["ARMACOES", "LENTES", "OCULOS_SOL", "ACESSORIOS", "OUTROS"]),
  brand: z.string().trim().max(100).optional().default(""),
  model: z.string().trim().max(100).optional().default(""),
  color: z.string().trim().max(60).optional().default(""),
  size: z.string().trim().max(60).optional().default(""),
  costCents: z.number().int().min(0).default(0),
  salePriceCents: z.number().int().min(0).default(0),
  stockQty: z.number().int().min(0).default(0),
  minStock: z.number().int().min(0).default(2),
  supplierId: z.string().uuid().nullable().optional().default(null),
  description: z.string().trim().max(2000).optional().default(""),
  imageFileId: z.string().uuid().nullable().optional().default(null),
});

export async function GET(req: NextRequest) {
  try {
    await requireAuth();
    const db = await getDb();
    const url = new URL(req.url);
    const search = url.searchParams.get("search")?.trim() || "";
    const category = url.searchParams.get("category")?.trim() || "";
    const lowStockOnly = url.searchParams.get("lowStock") === "1";

    const conditions = [isNull(products.deletedAt)];
    if (search) {
      conditions.push(
        or(
          ilike(products.name, `%${search}%`),
          ilike(products.sku, `%${search}%`),
          ilike(products.barcode, `%${search}%`),
          ilike(products.brand, `%${search}%`),
          ilike(products.model, `%${search}%`)
        )!
      );
    }
    if (category && category !== "ALL") {
      conditions.push(eq(products.category, category));
    }

    const rows = await db
      .select({
        id: products.id,
        name: products.name,
        sku: products.sku,
        barcode: products.barcode,
        category: products.category,
        brand: products.brand,
        model: products.model,
        color: products.color,
        size: products.size,
        costCents: products.costCents,
        salePriceCents: products.salePriceCents,
        stockQty: products.stockQty,
        minStock: products.minStock,
        supplierId: products.supplierId,
        supplierName: suppliers.name,
        description: products.description,
        imageFileId: products.imageFileId,
        createdAt: products.createdAt,
        updatedAt: products.updatedAt,
      })
      .from(products)
      .leftJoin(suppliers, eq(products.supplierId, suppliers.id))
      .where(and(...conditions))
      .orderBy(desc(products.createdAt));

    const filtered = lowStockOnly
      ? rows.filter((p) => p.stockQty <= p.minStock)
      : rows;

    return NextResponse.json({ products: filtered });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAuth();
    const body = await req.json();
    const data = productSchema.parse(body);

    const db = await getDb();
    const created = await db.transaction(async (tx) => {
      const [prod] = await tx
        .insert(products)
        .values({
          name: data.name,
          sku: data.sku,
          barcode: data.barcode,
          category: data.category,
          brand: data.brand,
          model: data.model,
          color: data.color,
          size: data.size,
          costCents: data.costCents,
          salePriceCents: data.salePriceCents,
          stockQty: data.stockQty,
          minStock: data.minStock,
          supplierId: data.supplierId,
          description: data.description,
          imageFileId: data.imageFileId,
        })
        .returning();

      if (data.stockQty > 0) {
        await tx.insert(stockMovements).values({
          productId: prod.id,
          type: "IN",
          quantity: data.stockQty,
          previousStock: 0,
          newStock: data.stockQty,
          unitCostCents: data.costCents,
          reason: "Estoque inicial no cadastro do produto",
          supplierId: data.supplierId,
        });
      }

      return prod;
    });

    return NextResponse.json({ product: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
