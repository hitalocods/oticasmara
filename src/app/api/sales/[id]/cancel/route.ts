import { NextResponse, type NextRequest } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  financialTransactions,
  installments,
  products,
  saleItems,
  sales,
  stockMovements,
} from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { ApiBusinessError, handleApiError, isValidUuid } from "@/lib/api-helpers";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth();
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      throw new ApiBusinessError("Venda inválida.", 400);
    }

    const db = await getDb();
    const updatedSale = await db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(sales)
        .where(and(eq(sales.id, id), isNull(sales.deletedAt)))
        .limit(1);

      const sale = rows[0];
      if (!sale) {
        throw new ApiBusinessError("Venda não encontrada.", 404);
      }
      if (sale.paymentStatus === "CANCELLED") {
        throw new ApiBusinessError("Esta venda já está cancelada.", 400);
      }

      // 1. Estornar estoque dos itens com produto vinculado
      const items = await tx
        .select()
        .from(saleItems)
        .where(eq(saleItems.saleId, id));

      for (const item of items) {
        if (item.productId) {
          const prodRows = await tx
            .select()
            .from(products)
            .where(eq(products.id, item.productId))
            .limit(1);
          const prod = prodRows[0];
          if (prod) {
            const prev = prod.stockQty;
            const next = prev + item.quantity;
            await tx
              .update(products)
              .set({ stockQty: next, updatedAt: new Date() })
              .where(eq(products.id, prod.id));

            await tx.insert(stockMovements).values({
              productId: prod.id,
              type: "SALE_CANCEL",
              quantity: item.quantity,
              previousStock: prev,
              newStock: next,
              unitCostCents: prod.costCents,
              reason: `Estorno automático — cancelamento da venda ${sale.saleNumber}`,
              saleId: sale.id,
            });
          }
        }
      }

      // 2. Cancelar parcelas pendentes
      await tx
        .update(installments)
        .set({ status: "CANCELLED" })
        .where(and(eq(installments.saleId, id), eq(installments.status, "PENDING")));

      // 3. Exclusão lógica das entradas financeiras desta venda
      await tx
        .update(financialTransactions)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(financialTransactions.saleId, id), isNull(financialTransactions.deletedAt)));

      // 4. Atualizar venda
      const [cancelled] = await tx
        .update(sales)
        .set({
          paymentStatus: "CANCELLED",
          paidCents: 0,
          updatedAt: new Date(),
        })
        .where(eq(sales.id, id))
        .returning();

      return cancelled;
    });

    return NextResponse.json({ sale: updatedSale });
  } catch (err) {
    return handleApiError(err);
  }
}
