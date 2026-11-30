import { NextResponse, type NextRequest } from "next/server";
import { and, desc, eq, gte, inArray, isNull, lte } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import {
  customers,
  financialTransactions,
  installments,
  products,
  receipts,
  saleItems,
  salePayments,
  sales,
  stockMovements,
  storeSettings,
} from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { ApiBusinessError, handleApiError } from "@/lib/api-helpers";
import { generateNextReceiptNumber, generateNextSaleNumber } from "@/lib/counters";
import {
  PAYMENT_METHOD_LABELS,
  addMonthsIsoDate,
  todayIsoDate,
} from "@/lib/format";

const saleItemInputSchema = z.object({
  productId: z.string().uuid().nullable().optional().default(null),
  description: z.string().trim().min(1, "Descrição do item é obrigatória.").max(200),
  itemType: z.enum(["PRODUCT", "SERVICE", "CUSTOM"]).default("PRODUCT"),
  quantity: z.number().int().min(1, "Quantidade mínima é 1."),
  unitPriceCents: z.number().int().min(0),
});

const installmentItemInputSchema = z.object({
  installmentNumber: z.number().int().min(1),
  amountCents: z.number().int().min(1),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data de vencimento inválida."),
});

const salePaymentInputSchema = z.object({
  paymentMethod: z.enum([
    "DINHEIRO",
    "PIX",
    "DEBITO",
    "CREDITO",
    "TRANSFERENCIA",
    "PARCELAMENTO",
    "OUTROS",
  ]),
  amountCents: z.number().int().min(1, "Valor do pagamento deve ser maior que zero."),
  installmentsCount: z.number().int().min(1).max(48).default(1),
  receivedImmediately: z.boolean().default(true),
  installments: z.array(installmentItemInputSchema).optional(),
});

const createSaleSchema = z.object({
  customerId: z.string().uuid("Selecione um cliente."),
  saleDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  items: z.array(saleItemInputSchema).min(1, "Adicione ao menos um item à venda."),
  discountCents: z.number().int().min(0).default(0),
  isPrescriptionGlasses: z.boolean().default(false),
  prescriptionId: z.string().uuid().nullable().optional().default(null),
  frameDescription: z.string().trim().max(250).optional().default(""),
  lensDescription: z.string().trim().max(250).optional().default(""),
  additionalServices: z.string().trim().max(400).optional().default(""),
  deliveryDeadline: z.string().trim().max(30).optional().default(""),
  notes: z.string().trim().max(2000).optional().default(""),
  allowNegativeStock: z.boolean().default(false),
  negativeAuthReason: z.string().trim().max(300).optional().default(""),
  payments: z
    .array(salePaymentInputSchema)
    .min(1, "Informe ao menos uma forma de pagamento."),
});

function inferIncomeCategory(
  isPrescriptionGlasses: boolean,
  categories: string[]
): string {
  if (isPrescriptionGlasses) return "Venda de óculos";
  if (categories.includes("ARMACOES") && categories.includes("LENTES")) {
    return "Venda de óculos";
  }
  if (categories.includes("LENTES") && categories.length === 1) {
    return "Venda de lentes";
  }
  if (categories.includes("ARMACOES") && categories.length === 1) {
    return "Venda de armações";
  }
  if (categories.length === 0) {
    return "Serviços";
  }
  return "Venda de óculos";
}

export async function GET(req: NextRequest) {
  try {
    await requireAuth();
    const db = await getDb();
    const url = new URL(req.url);
    const status = url.searchParams.get("status");
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    const search = url.searchParams.get("search")?.trim().toLowerCase() || "";

    const conditions = [isNull(sales.deletedAt)];
    if (status && status !== "ALL") {
      conditions.push(eq(sales.paymentStatus, status));
    }
    if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) {
      conditions.push(gte(sales.saleDate, from));
    }
    if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
      conditions.push(lte(sales.saleDate, to));
    }

    const [rows, allPayments] = await Promise.all([
      db
        .select({
          id: sales.id,
          saleNumber: sales.saleNumber,
          customerId: sales.customerId,
          customerName: customers.fullName,
          customerPhone: customers.phone,
          saleDate: sales.saleDate,
          subtotalCents: sales.subtotalCents,
          discountCents: sales.discountCents,
          totalCents: sales.totalCents,
          paidCents: sales.paidCents,
          paymentStatus: sales.paymentStatus,
          isPrescriptionGlasses: sales.isPrescriptionGlasses,
          deliveryDeadline: sales.deliveryDeadline,
          deliveryStatus: sales.deliveryStatus,
          createdAt: sales.createdAt,
        })
        .from(sales)
        .innerJoin(customers, eq(sales.customerId, customers.id))
        .where(and(...conditions))
        .orderBy(desc(sales.saleDate), desc(sales.createdAt)),
      db.select().from(salePayments),
    ]);
    const payMap = new Map<string, string[]>();
    for (const p of allPayments) {
      const arr = payMap.get(p.saleId) ?? [];
      arr.push(PAYMENT_METHOD_LABELS[p.paymentMethod] ?? p.paymentMethod);
      payMap.set(p.saleId, arr);
    }

    const filtered = rows
      .map((r) => ({
        ...r,
        paymentMethodsSummary: (payMap.get(r.id) ?? []).join(" + "),
      }))
      .filter((r) => {
        if (!search) return true;
        return (
          r.saleNumber.toLowerCase().includes(search) ||
          r.customerName.toLowerCase().includes(search)
        );
      });

    return NextResponse.json({ sales: filtered });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAuth();
    const body = await req.json();
    const data = createSaleSchema.parse(body);

    const db = await getDb();
    const saleDate = data.saleDate || todayIsoDate();

    const result = await db.transaction(async (tx) => {
      // 1. Verificar cliente
      const custRows = await tx
        .select()
        .from(customers)
        .where(and(eq(customers.id, data.customerId), isNull(customers.deletedAt)))
        .limit(1);

      const customer = custRows[0];
      if (!customer) {
        throw new ApiBusinessError("Cliente selecionado não foi encontrado.", 404);
      }

      // 2. Calcular totais e verificar estoque
      let subtotalCents = 0;
      const productCategories: string[] = [];
      const resolvedItems: Array<{
        productId: string | null;
        description: string;
        itemType: string;
        quantity: number;
        unitPriceCents: number;
        unitCostCents: number;
        totalCents: number;
      }> = [];

      // Agrupar quantidades por produto para validar corretamente múltiplos itens do mesmo produto
      const qtyByProduct = new Map<string, number>();
      for (const item of data.items) {
        if (item.productId) {
          qtyByProduct.set(
            item.productId,
            (qtyByProduct.get(item.productId) ?? 0) + item.quantity
          );
        }
      }

      const productIds = Array.from(qtyByProduct.keys());
      const productMap = new Map<string, typeof products.$inferSelect>();

      if (productIds.length > 0) {
        const prodRows = await tx
          .select()
          .from(products)
          .where(and(inArray(products.id, productIds), isNull(products.deletedAt)));

        for (const p of prodRows) {
          productMap.set(p.id, p);
          productCategories.push(p.category);
        }

        const insufficient: Array<{
          productId: string;
          productName: string;
          available: number;
          requested: number;
        }> = [];

        for (const [pid, reqQty] of qtyByProduct.entries()) {
          const prod = productMap.get(pid);
          if (!prod) {
            throw new ApiBusinessError("Um dos produtos selecionados não existe.", 404);
          }
          if (prod.stockQty - reqQty < 0) {
            insufficient.push({
              productId: prod.id,
              productName: prod.name,
              available: prod.stockQty,
              requested: reqQty,
            });
          }
        }

        if (insufficient.length > 0) {
          if (!data.allowNegativeStock) {
            throw new ApiBusinessError(
              `Estoque insuficiente para ${insufficient.map((i) => `${i.productName} (disp: ${i.available}, ped: ${i.requested})`).join(", ")}.`,
              409,
              "NEGATIVE_STOCK_REQUIRES_AUTHORIZATION",
              { insufficient }
            );
          }
          if (!data.negativeAuthReason.trim()) {
            throw new ApiBusinessError(
              "Informe a justificativa para autorizar a venda com estoque negativo.",
              400
            );
          }
        }
      }

      for (const item of data.items) {
        const lineTotal = item.unitPriceCents * item.quantity;
        subtotalCents += lineTotal;
        const prod = item.productId ? productMap.get(item.productId) : undefined;
        resolvedItems.push({
          productId: item.productId ?? null,
          description: item.description,
          itemType: item.itemType,
          quantity: item.quantity,
          unitPriceCents: item.unitPriceCents,
          unitCostCents: prod?.costCents ?? 0,
          totalCents: lineTotal,
        });
      }

      if (data.discountCents > subtotalCents) {
        throw new ApiBusinessError(
          "O desconto não pode ser maior que o subtotal da venda.",
          400
        );
      }

      const totalCents = subtotalCents - data.discountCents;
      const paymentsSum = data.payments.reduce((acc, p) => acc + p.amountCents, 0);

      if (paymentsSum !== totalCents) {
        throw new ApiBusinessError(
          `A soma das formas de pagamento (${(paymentsSum / 100).toFixed(2)}) deve ser igual ao total da venda (${(totalCents / 100).toFixed(2)}).`,
          400
        );
      }

      // 3. Calcular quanto é recebido na hora vs parcelado pendente
      let paidCents = 0;
      for (const p of data.payments) {
        const isImmediate =
          p.paymentMethod === "PARCELAMENTO" ? false : p.receivedImmediately;
        if (isImmediate) {
          paidCents += p.amountCents;
        }
      }

      const paymentStatus =
        paidCents === 0
          ? "PENDING"
          : paidCents < totalCents
            ? "PARTIAL"
            : "PAID";

      const saleNumber = await generateNextSaleNumber(tx as unknown as typeof db);

      const [createdSale] = await tx
        .insert(sales)
        .values({
          saleNumber,
          customerId: customer.id,
          saleDate,
          subtotalCents,
          discountCents: data.discountCents,
          totalCents,
          paidCents,
          paymentStatus,
          isPrescriptionGlasses: data.isPrescriptionGlasses,
          prescriptionId: data.prescriptionId,
          frameDescription: data.frameDescription,
          lensDescription: data.lensDescription,
          additionalServices: data.additionalServices,
          deliveryDeadline: data.deliveryDeadline,
          deliveryStatus: data.isPrescriptionGlasses ? "EM_PRODUCAO" : "ENTREGUE",
          notes: data.notes,
        })
        .returning();

      // 4. Salvar itens e baixar estoque automaticamente
      for (const item of resolvedItems) {
        await tx.insert(saleItems).values({
          saleId: createdSale.id,
          productId: item.productId,
          description: item.description,
          itemType: item.itemType,
          quantity: item.quantity,
          unitPriceCents: item.unitPriceCents,
          unitCostCents: item.unitCostCents,
          totalCents: item.totalCents,
        });

        if (item.productId) {
          const prod = productMap.get(item.productId)!;
          const prev = prod.stockQty;
          const next = prev - item.quantity;
          prod.stockQty = next; // atualizar cópia local para próximo item caso repetido

          await tx
            .update(products)
            .set({ stockQty: next, updatedAt: new Date() })
            .where(eq(products.id, prod.id));

          await tx.insert(stockMovements).values({
            productId: prod.id,
            type: "SALE",
            quantity: item.quantity,
            previousStock: prev,
            newStock: next,
            unitCostCents: prod.costCents,
            reason: `Venda ${saleNumber} - ${customer.fullName}`,
            negativeAuthorized: next < 0 && data.allowNegativeStock,
            negativeAuthReason: next < 0 ? data.negativeAuthReason : "",
            saleId: createdSale.id,
          });
        }
      }

      // 5. Registrar pagamentos, parcelas e entradas financeiras (somente do que entrou de fato)
      const incomeCategory = inferIncomeCategory(
        data.isPrescriptionGlasses,
        productCategories
      );
      const paymentSummaryParts: string[] = [];

      for (const p of data.payments) {
        const isImmediate =
          p.paymentMethod === "PARCELAMENTO" ? false : p.receivedImmediately;
        const label = PAYMENT_METHOD_LABELS[p.paymentMethod] ?? p.paymentMethod;
        if (p.installmentsCount > 1 && !isImmediate) {
          paymentSummaryParts.push(`${label} (${p.installmentsCount}x)`);
        } else {
          paymentSummaryParts.push(label);
        }

        const [createdPayment] = await tx
          .insert(salePayments)
          .values({
            saleId: createdSale.id,
            paymentMethod: p.paymentMethod,
            amountCents: p.amountCents,
            installmentsCount: p.installmentsCount,
            receivedImmediately: isImmediate,
          })
          .returning();

        if (isImmediate) {
          await tx.insert(financialTransactions).values({
            type: "INCOME",
            category: incomeCategory,
            description: `Venda ${saleNumber} - ${customer.fullName} (${label})`,
            amountCents: p.amountCents,
            dueDate: saleDate,
            paymentDate: saleDate,
            paymentMethod: p.paymentMethod,
            status: "PAID",
            customerId: customer.id,
            saleId: createdSale.id,
            notes: data.notes,
          });
        } else {
          // Gerar parcelas pendentes
          const customInstallments =
            p.installments && p.installments.length === p.installmentsCount
              ? p.installments
              : null;

          if (customInstallments) {
            const instSum = customInstallments.reduce(
              (acc, item) => acc + item.amountCents,
              0
            );
            if (instSum !== p.amountCents) {
              throw new ApiBusinessError(
                "A soma das parcelas informadas difere do valor do pagamento parcelado.",
                400
              );
            }
            for (const inst of customInstallments) {
              await tx.insert(installments).values({
                saleId: createdSale.id,
                salePaymentId: createdPayment.id,
                customerId: customer.id,
                installmentNumber: inst.installmentNumber,
                totalInstallments: p.installmentsCount,
                amountCents: inst.amountCents,
                dueDate: inst.dueDate,
                status: "PENDING",
              });
            }
          } else {
            const count = Math.max(1, p.installmentsCount);
            const baseAmount = Math.floor(p.amountCents / count);
            const remainder = p.amountCents - baseAmount * count;
            for (let i = 1; i <= count; i++) {
              const amount = i === 1 ? baseAmount + remainder : baseAmount;
              await tx.insert(installments).values({
                saleId: createdSale.id,
                salePaymentId: createdPayment.id,
                customerId: customer.id,
                installmentNumber: i,
                totalInstallments: count,
                amountCents: amount,
                dueDate: addMonthsIsoDate(saleDate, i),
                status: "PENDING",
              });
            }
          }
        }
      }

      // 6. Gerar recibo automático da venda
      const settingsRows = await tx
        .select({ receiptPrefix: storeSettings.receiptPrefix })
        .from(storeSettings)
        .where(eq(storeSettings.id, "default"))
        .limit(1);

      const receiptNumber = await generateNextReceiptNumber(
        tx as unknown as typeof db,
        settingsRows[0]?.receiptPrefix || "REC"
      );

      const itemsSummary = resolvedItems
        .map((i) => `${i.quantity}x ${i.description}`)
        .join(", ");

      const [createdReceipt] = await tx
        .insert(receipts)
        .values({
          receiptNumber,
          saleId: createdSale.id,
          customerId: customer.id,
          issueDate: saleDate,
          description: itemsSummary,
          totalCents,
          receivedCents: paidCents,
          remainingCents: Math.max(0, totalCents - paidCents),
          paymentMethodSummary: paymentSummaryParts.join(" + "),
          notes: data.notes,
        })
        .returning();

      return { sale: createdSale, receipt: createdReceipt };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
