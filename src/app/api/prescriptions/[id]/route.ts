import { NextResponse, type NextRequest } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { prescriptions } from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { ApiBusinessError, handleApiError, isValidUuid } from "@/lib/api-helpers";

const prescriptionUpdateSchema = z.object({
  prescriptionDate: z.string().trim().max(30).optional(),
  doctorName: z.string().trim().max(150).optional(),
  doctorCrm: z.string().trim().max(40).optional(),
  odSpherical: z.string().trim().max(30).optional(),
  odCylindrical: z.string().trim().max(30).optional(),
  odAxis: z.string().trim().max(30).optional(),
  odAddition: z.string().trim().max(30).optional(),
  oeSpherical: z.string().trim().max(30).optional(),
  oeCylindrical: z.string().trim().max(30).optional(),
  oeAxis: z.string().trim().max(30).optional(),
  oeAddition: z.string().trim().max(30).optional(),
  pd: z.string().trim().max(40).optional(),
  mountingHeight: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(2000).optional(),
  imageFileId: z.string().uuid().nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth();
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      throw new ApiBusinessError("Receita inválida.", 400);
    }

    const body = await req.json();
    const data = prescriptionUpdateSchema.parse(body);

    const db = await getDb();
    const [updated] = await db
      .update(prescriptions)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(and(eq(prescriptions.id, id), isNull(prescriptions.deletedAt)))
      .returning();

    if (!updated) {
      throw new ApiBusinessError("Receita não encontrada.", 404);
    }

    return NextResponse.json({ prescription: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth();
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      throw new ApiBusinessError("Receita inválida.", 400);
    }

    const db = await getDb();
    const [deleted] = await db
      .update(prescriptions)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(prescriptions.id, id), isNull(prescriptions.deletedAt)))
      .returning();

    if (!deleted) {
      throw new ApiBusinessError("Receita não encontrada.", 404);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
