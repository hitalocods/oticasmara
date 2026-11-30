import { NextResponse, type NextRequest } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { customers, prescriptions } from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth";
import { ApiBusinessError, handleApiError, isValidUuid } from "@/lib/api-helpers";

const prescriptionSchema = z.object({
  prescriptionDate: z.string().trim().max(30).optional().default(""),
  doctorName: z.string().trim().max(150).optional().default(""),
  doctorCrm: z.string().trim().max(40).optional().default(""),
  odSpherical: z.string().trim().max(30).optional().default(""),
  odCylindrical: z.string().trim().max(30).optional().default(""),
  odAxis: z.string().trim().max(30).optional().default(""),
  odAddition: z.string().trim().max(30).optional().default(""),
  oeSpherical: z.string().trim().max(30).optional().default(""),
  oeCylindrical: z.string().trim().max(30).optional().default(""),
  oeAxis: z.string().trim().max(30).optional().default(""),
  oeAddition: z.string().trim().max(30).optional().default(""),
  pd: z.string().trim().max(40).optional().default(""),
  mountingHeight: z.string().trim().max(40).optional().default(""),
  notes: z.string().trim().max(2000).optional().default(""),
  imageFileId: z.string().uuid().nullable().optional().default(null),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth();
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      throw new ApiBusinessError("Cliente inválido.", 400);
    }

    const db = await getDb();
    const list = await db
      .select()
      .from(prescriptions)
      .where(
        and(eq(prescriptions.customerId, id), isNull(prescriptions.deletedAt))
      )
      .orderBy(desc(prescriptions.prescriptionDate), desc(prescriptions.createdAt));

    return NextResponse.json({ prescriptions: list });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth();
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      throw new ApiBusinessError("Cliente inválido.", 400);
    }

    const db = await getDb();
    const existingCustomer = await db
      .select({ id: customers.id })
      .from(customers)
      .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
      .limit(1);

    if (existingCustomer.length === 0) {
      throw new ApiBusinessError("Cliente não encontrado.", 404);
    }

    const body = await req.json();
    const data = prescriptionSchema.parse(body);

    const [created] = await db
      .insert(prescriptions)
      .values({
        customerId: id,
        prescriptionDate: data.prescriptionDate,
        doctorName: data.doctorName,
        doctorCrm: data.doctorCrm,
        odSpherical: data.odSpherical,
        odCylindrical: data.odCylindrical,
        odAxis: data.odAxis,
        odAddition: data.odAddition,
        oeSpherical: data.oeSpherical,
        oeCylindrical: data.oeCylindrical,
        oeAxis: data.oeAxis,
        oeAddition: data.oeAddition,
        pd: data.pd,
        mountingHeight: data.mountingHeight,
        notes: data.notes,
        imageFileId: data.imageFileId,
      })
      .returning();

    return NextResponse.json({ prescription: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
