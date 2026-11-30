import { NextResponse, type NextRequest } from "next/server";
import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { customers, installments, prescriptions, sales } from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

const customerSchema = z.object({
  fullName: z.string().trim().min(2, "Informe o nome completo do cliente.").max(180),
  cpf: z.string().trim().max(20).optional().default(""),
  phone: z.string().trim().max(30).optional().default(""),
  birthDate: z.string().trim().max(20).optional().default(""),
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
          isNull(customers.deletedAt),
          or(
            ilike(customers.fullName, `%${search}%`),
            ilike(customers.cpf, `%${search}%`),
            ilike(customers.phone, `%${search}%`)
          )
        )
      : isNull(customers.deletedAt);

    const [list, allSales, pendingInstallments, allPrescriptions] =
      await Promise.all([
        db
          .select()
          .from(customers)
          .where(whereClause)
          .orderBy(desc(customers.createdAt)),
        db
          .select({
            customerId: sales.customerId,
            paymentStatus: sales.paymentStatus,
            totalCents: sales.totalCents,
          })
          .from(sales)
          .where(isNull(sales.deletedAt)),
        db
          .select({
            customerId: installments.customerId,
            amountCents: installments.amountCents,
          })
          .from(installments)
          .where(eq(installments.status, "PENDING")),
        db
          .select({
            customerId: prescriptions.customerId,
          })
          .from(prescriptions)
          .where(isNull(prescriptions.deletedAt)),
      ]);

    const salesCountMap = new Map<string, number>();
    for (const s of allSales) {
      if (s.paymentStatus !== "CANCELLED") {
        salesCountMap.set(s.customerId, (salesCountMap.get(s.customerId) ?? 0) + 1);
      }
    }

    const pendingMap = new Map<string, number>();
    for (const inst of pendingInstallments) {
      pendingMap.set(
        inst.customerId,
        (pendingMap.get(inst.customerId) ?? 0) + inst.amountCents
      );
    }

    const rxMap = new Map<string, number>();
    for (const rx of allPrescriptions) {
      rxMap.set(rx.customerId, (rxMap.get(rx.customerId) ?? 0) + 1);
    }

    const enriched = list.map((c) => ({
      ...c,
      salesCount: salesCountMap.get(c.id) ?? 0,
      pendingCents: pendingMap.get(c.id) ?? 0,
      prescriptionsCount: rxMap.get(c.id) ?? 0,
    }));

    return NextResponse.json({ customers: enriched });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAuth();
    const body = await req.json();
    const data = customerSchema.parse(body);

    const db = await getDb();
    const [created] = await db
      .insert(customers)
      .values({
        fullName: data.fullName,
        cpf: data.cpf,
        phone: data.phone,
        birthDate: data.birthDate,
        address: data.address,
        notes: data.notes,
      })
      .returning();

    return NextResponse.json({ customer: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
