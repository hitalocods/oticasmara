import { NextResponse, type NextRequest } from "next/server";
import { and, asc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { customers, installments, sales } from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { todayIsoDate } from "@/lib/format";

export async function GET(req: NextRequest) {
  try {
    await requireAuth();
    const db = await getDb();
    const url = new URL(req.url);
    const statusFilter = url.searchParams.get("status") || "ALL"; // ALL | PENDING | OVERDUE | PAID
    const search = url.searchParams.get("search")?.trim().toLowerCase() || "";
    const today = todayIsoDate();

    const rows = await db
      .select({
        id: installments.id,
        saleId: installments.saleId,
        saleNumber: sales.saleNumber,
        customerId: installments.customerId,
        customerName: customers.fullName,
        customerPhone: customers.phone,
        installmentNumber: installments.installmentNumber,
        totalInstallments: installments.totalInstallments,
        amountCents: installments.amountCents,
        dueDate: installments.dueDate,
        paidAt: installments.paidAt,
        paidMethod: installments.paidMethod,
        status: installments.status,
      })
      .from(installments)
      .innerJoin(sales, eq(installments.saleId, sales.id))
      .innerJoin(customers, eq(installments.customerId, customers.id))
      .where(and(isNull(sales.deletedAt)))
      .orderBy(asc(installments.dueDate), asc(installments.installmentNumber));

    const enriched = rows
      .filter((r) => r.status !== "CANCELLED")
      .map((r) => ({
        ...r,
        isOverdue: r.status === "PENDING" && r.dueDate < today,
      }))
      .filter((r) => {
        if (statusFilter === "PENDING") return r.status === "PENDING";
        if (statusFilter === "OVERDUE") return r.isOverdue;
        if (statusFilter === "PAID") return r.status === "PAID";
        return true;
      })
      .filter((r) => {
        if (!search) return true;
        return (
          r.customerName.toLowerCase().includes(search) ||
          r.saleNumber.toLowerCase().includes(search)
        );
      });

    const totalPendingCents = enriched
      .filter((r) => r.status === "PENDING")
      .reduce((acc, r) => acc + r.amountCents, 0);
    const totalOverdueCents = enriched
      .filter((r) => r.isOverdue)
      .reduce((acc, r) => acc + r.amountCents, 0);

    return NextResponse.json({
      installments: enriched,
      summary: {
        totalPendingCents,
        totalOverdueCents,
        pendingCount: enriched.filter((r) => r.status === "PENDING").length,
        overdueCount: enriched.filter((r) => r.isOverdue).length,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
