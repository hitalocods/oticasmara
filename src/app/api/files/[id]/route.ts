import { NextResponse, type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth";
import { handleApiError, isValidUuid } from "@/lib/api-helpers";
import { readPrivateFile, softDeletePrivateFile } from "@/lib/storage";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth();
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: "Arquivo não encontrado." }, { status: 404 });
    }

    const found = await readPrivateFile(id);
    if (!found) {
      return NextResponse.json({ error: "Arquivo não encontrado." }, { status: 404 });
    }

    const url = new URL(req.url);
    const forceDownload = url.searchParams.get("download") === "1";
    const safeName = found.record.originalName.replace(/["\r\n]/g, "_");
    const disposition = forceDownload ? "attachment" : "inline";

    return new NextResponse(new Uint8Array(found.buffer), {
      status: 200,
      headers: {
        "Content-Type": found.record.mimeType,
        "Content-Length": String(found.buffer.length),
        "Content-Disposition": `${disposition}; filename="${safeName}"`,
        "Cache-Control": "private, no-store, no-cache, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    });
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
      return NextResponse.json({ error: "Arquivo inválido." }, { status: 400 });
    }
    const deleted = await softDeletePrivateFile(id);
    if (!deleted) {
      return NextResponse.json({ error: "Arquivo não encontrado." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
