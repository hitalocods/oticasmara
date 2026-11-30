import { NextResponse, type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { savePrivateFile, type FileCategory } from "@/lib/storage";

export async function POST(req: NextRequest) {
  try {
    await requireAuth();
    const formData = await req.formData();
    const file = formData.get("file");
    const categoryRaw = String(formData.get("category") || "other");
    const category: FileCategory = (
      ["prescription", "product", "logo", "other"].includes(categoryRaw)
        ? categoryRaw
        : "other"
    ) as FileCategory;

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Nenhum arquivo válido foi enviado." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const saved = await savePrivateFile({
      buffer,
      originalName: file.name || "arquivo",
      mimeType: file.type || "application/octet-stream",
      category,
    });

    return NextResponse.json(
      {
        file: {
          id: saved.id,
          category: saved.category,
          originalName: saved.originalName,
          mimeType: saved.mimeType,
          sizeBytes: saved.sizeBytes,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
