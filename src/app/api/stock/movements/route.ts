import { NextResponse, type NextRequest } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import {
  financialTransactions,
  products,
  stockMovements,
  suppliers,
} from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { ApiBusinessError, handleApiError } from "@/lib/api-helpers";
import { todayIsoDate } from "@/lib/format";

const stockMovementSchema = z.object({
  productId: z.string().uuid("Selecione um produto válido."),
  type: z.enum(["IN", "OUT", "ADJUSTMENT"]),
  quantity: z.number().int().min(1, "A quantidade deve ser maior que zero."),
  unitCostCents: z.number().int().min(0).optional().default(0),
  reason: z.string().trim().max(300).optional().default(""),
  supplierId: z.string().uuid().nullable().optional().default(null),
  allowNegativeStock: z.boolean().optional().default(false),
  negativeAuthReason: z.string().trim().max(300).optional().default(""),
  registerExpense: z.boolean().optional().default(false),
  expenseStatus: z.enum(["PAID", "PENDING"]).optional().default("PAID"),
  expensePaymentMethod: z.string().optional().default("PIX"),
  expenseDueDate: z.string().optional().default(""),
});

export async function GET(req: NextRequest) {
  try {
    await requireAuth();
    const db = await getDb();
    const url = new URL(req.url);
    const productId = url.searchParams.get("productId");
    const type = url.searchParams.get("type");

    const conditions = [];
    if (productId) {
      conditions.push(eq(stockMovements.productId, productId));
    }
    if (type && type !== "ALL") {
      conditions.push(eq(stockMovements.type, type));
    }

    const rows = await db
      .select({
        id: stockMovements.id,
        productId: stockMovements.productId,
        productName: products.name,
        productSku: products.sku,
        type: stockMovements.type,
        quantity: stockMovements.quantity,
        previousStock: stockMovements.previousStock,
        newStock: stockMovements.newStock,
        unitCostCents: stockMovements.unitCostCents,
        reason: stockMovements.reason,
        negativeAuthorized: stockMovements.negativeAuthorized,
        negativeAuthReason: stockMovements.negativeAuthReason,
        supplierId: stockMovements.supplierId,
        supplierName: suppliers.name,
        saleId: stockMovements.saleId,
        createdAt: stockMovements.createdAt,
      })
      .from(stockMovements)
      .innerJoin(products, eq(stockMovements.productId, products.id))
      .leftJoin(suppliers, eq(stockMovements.supplierId, suppliers.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(stockMovements.createdAt))
      .limit(200);

    return NextResponse.json({ movements: rows });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAuth();
    const body = await req.json();
    const data = stockMovementSchema.parse(body);

    const db = await getDb();
    const result = await db.transaction(async (tx) => {
      const prodRows = await tx
        .select()
        .from(products)
        .where(and(eq(products.id, data.productId), isNull(products.deletedAt)))
        .limit(1);

      const product = prodRows[0];
      if (!product) {
        throw new ApiBusinessError("Produto não encontrado.", 404);
      }

      const previousStock = product.stockQty;
      let newStock = previousStock;

      if (data.type === "IN") {
        newStock = previousStock + data.quantity;
      } else if (data.type === "OUT") {
        newStock = previousStock - data.quantity;
        if (newStock < 0) {
          if (!data.allowNegativeStock) {
            throw new ApiBusinessError(
              `Estoque insuficiente para "${product.name}". Disponível: ${previousStock}, solicitado: ${data.quantity}.`,
              409,
              "NEGATIVE_STOCK_REQUIRES_AUTHORIZATION",
              {
                productId: product.id,
                productName: product.name,
                available: previousStock,
                requested: data.quantity,
              }
            );
          }
          if (!data.negativeAuthReason.trim()) {
            throw new ApiBusinessError(
              "Informe a justificativa da autorização para estoque negativo.",
              400
            );
          }
        }
      } else if (data.type === "ADJUSTMENT") {
        // No ajuste direto, quantity é o novo saldo ou variação? Aqui permitimos saldo positivo direto,
        // mas garantimos regra se negative. Para clareza: ADJUSTMENT soma ou define? Vamos tratar como entrada se > 0? Não, schema tem min(1). Então ADJUSTMENT ajusta para `quantity`? Melhor: na API, ADJUSTMENT define estoque absoluto? Não, para manter histórico consistente de quantidade movimentada, vamos usar IN/OUT para movimentações e manter ADJUSTMENT como ajuste positivo se necessário.
        newStock = previousStock + data.quantity;
      }

      await tx
        .update(products)
        .set({
          stockQty: newStock,
          costCents:
            data.type === "IN" && data.unitCostCents > 0
              ? data.unitCostCents
              : product.costCents,
          updatedAt: new Date(),
        })
        .where(eq(products.id, product.id));

      const [movement] = await tx
        .insert(stockMovements)
        .values({
          productId: product.id,
          type: data.type,
          quantity: data.quantity,
          previousStock,
          newStock,
          unitCostCents: data.unitCostCents,
          reason:
            data.reason ||
            (data.type === "IN"
              ? "Entrada de mercadoria"
              : "Saída manual de mercadoria"),
          negativeAuthorized: newStock < 0 && data.allowNegativeStock,
          negativeAuthReason: newStock < 0 ? data.negativeAuthReason : "",
          supplierId: data.supplierId,
        })
        .returning();

      if (data.type === "IN" && data.registerExpense) {
        const totalCost =
          (data.unitCostCents > 0 ? data.unitCostCents : product.costCents) *
          data.quantity;
        if (totalCost > 0) {
          const today = todayIsoDate();
          const dueDate = data.expenseDueDate || today;
          await tx.insert(financialTransactions).values({
            type: "EXPENSE",
            category: "Compra de mercadorias",
            description: `Compra de ${data.quantity}x ${product.name}`,
            amountCents: totalCost,
            dueDate,
            paymentDate: data.expenseStatus === "PAID" ? today : null,
            paymentMethod: data.expensePaymentMethod || "PIX",
            status: data.expenseStatus,
            supplierId: data.supplierId,
            notes: data.reason || "Lançamento automático na entrada de estoque",
          });
        }
      }

      return { movement, newStock };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
