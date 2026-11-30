import { NextResponse } from "next/server";
import { getCachedStoreSettings } from "@/lib/settings-cache";
import { readPrivateFile } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const settings = await getCachedStoreSettings();
    if (!settings.logoFileId) {
      return new NextResponse(null, { status: 404 });
    }

    const found = await readPrivateFile(settings.logoFileId);
    if (!found || found.record.category !== "logo") {
      return new NextResponse(null, { status: 404 });
    }

    return new NextResponse(new Uint8Array(found.buffer), {
      status: 200,
      headers: {
        "Content-Type": found.record.mimeType,
        "Content-Length": String(found.buffer.length),
        "Cache-Control": "public, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
