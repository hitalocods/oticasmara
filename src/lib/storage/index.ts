import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { put, del } from "@vercel/blob";
import { eq, and, isNull } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { storedFiles } from "@/lib/db/schema";
import { ApiBusinessError } from "@/lib/api-helpers";

export type FileCategory = "prescription" | "product" | "logo" | "other";

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

function getLocalStorageRoot(): string {
  const configured = process.env.STORAGE_LOCAL_DIR?.trim() || "./storage/private";
  return path.resolve(process.cwd(), configured);
}

function getFileEncryptionKey(): Buffer {
  const secret =
    process.env.SESSION_SECRET?.trim() ||
    process.env.APP_PASSWORD?.trim() ||
    "otica-marra-fallback-file-key";
  return crypto.createHash("sha256").update(secret, "utf8").digest();
}

function encryptBuffer(plain: Buffer): Buffer {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getFileEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]);
}

function decryptBuffer(payload: Buffer): Buffer {
  if (payload.length < 28) {
    throw new Error("Arquivo criptografado corrompido.");
  }
  const iv = payload.subarray(0, 12);
  const authTag = payload.subarray(12, 28);
  const ciphertext = payload.subarray(28);
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    getFileEncryptionKey(),
    iv
  );
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

function detectFileTypeFromMagicBytes(
  buffer: Buffer
): { mime: string; ext: string } | null {
  if (buffer.length < 4) return null;

  // JPEG / JFIF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  // PNG
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { mime: "image/png", ext: "png" };
  }
  // WebP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  // GIF
  if (
    buffer.length >= 6 &&
    (buffer.subarray(0, 6).toString("ascii") === "GIF87a" ||
      buffer.subarray(0, 6).toString("ascii") === "GIF89a")
  ) {
    return { mime: "image/gif", ext: "gif" };
  }
  // PDF
  if (buffer.subarray(0, 4).toString("ascii") === "%PDF") {
    return { mime: "application/pdf", ext: "pdf" };
  }

  return null;
}

export async function savePrivateFile(params: {
  buffer: Buffer;
  originalName: string;
  mimeType: string;
  category: FileCategory;
}) {
  if (params.buffer.length === 0) {
    throw new ApiBusinessError("O arquivo enviado está vazio.", 400);
  }
  if (params.buffer.length > MAX_FILE_SIZE_BYTES) {
    throw new ApiBusinessError(
      "O arquivo excede o limite máximo de 15 MB.",
      400
    );
  }

  const detected = detectFileTypeFromMagicBytes(params.buffer);
  if (!detected) {
    throw new ApiBusinessError(
      "Formato de arquivo não suportado. Envie uma imagem JPG, PNG, WebP, GIF ou PDF.",
      400
    );
  }

  const fileId = crypto.randomUUID();
  const safeCategory = ["prescription", "product", "logo", "other"].includes(
    params.category
  )
    ? params.category
    : "other";
  const storageKeyRel = `${safeCategory}/${fileId}.${detected.ext}`;
  const configuredDriver = process.env.STORAGE_DRIVER?.trim() || "local";
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();

  let storageDriver = "local";
  let storageKey = storageKeyRel;

  if (configuredDriver === "vercel-blob" && blobToken) {
    const encryptedPayload = encryptBuffer(params.buffer);
    const blobPath = `otica-marra/${safeCategory}/${fileId}.enc`;
    let blobUrl = "";

    try {
      const uploaded = await put(blobPath, encryptedPayload, {
        access: "private" as unknown as "public",
        addRandomSuffix: false,
        contentType: "application/octet-stream",
        token: blobToken,
      });
      blobUrl = uploaded.url;
      storageDriver = "vercel-blob-private";
    } catch (privateErr) {
      try {
        const uploaded = await put(blobPath, encryptedPayload, {
          access: "public",
          addRandomSuffix: false,
          contentType: "application/octet-stream",
          token: blobToken,
        });
        blobUrl = uploaded.url;
        storageDriver = "vercel-blob-enc";
      } catch (publicErr) {
        console.error("[Vercel Blob Upload Error]", privateErr, publicErr);
        throw new ApiBusinessError(
          "Não foi possível gravar o arquivo no Vercel Blob. Verifique o BLOB_READ_WRITE_TOKEN.",
          502
        );
      }
    }

    storageKey = blobUrl;
  } else {
    const root = getLocalStorageRoot();
    const fullPath = path.join(root, storageKeyRel);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, params.buffer);
  }

  const db = await getDb();
  const [record] = await db
    .insert(storedFiles)
    .values({
      id: fileId,
      category: safeCategory,
      originalName: params.originalName.slice(0, 200),
      mimeType: detected.mime,
      sizeBytes: params.buffer.length,
      storageDriver,
      storageKey,
    })
    .returning();

  return record;
}

export async function readPrivateFile(fileId: string): Promise<{
  record: typeof storedFiles.$inferSelect;
  buffer: Buffer;
} | null> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(storedFiles)
    .where(and(eq(storedFiles.id, fileId), isNull(storedFiles.deletedAt)))
    .limit(1);

  const record = rows[0];
  if (!record) return null;

  if (
    record.storageDriver === "vercel-blob-private" ||
    record.storageDriver === "vercel-blob-enc"
  ) {
    const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();
    const headers: Record<string, string> = {};
    if (blobToken && record.storageDriver === "vercel-blob-private") {
      headers.Authorization = `Bearer ${blobToken}`;
    }

    try {
      const res = await fetch(record.storageKey, { headers, cache: "no-store" });
      if (!res.ok) return null;
      const encrypted = Buffer.from(await res.arrayBuffer());
      const buffer = decryptBuffer(encrypted);
      return { record, buffer };
    } catch {
      return null;
    }
  }

  const root = getLocalStorageRoot();
  const fullPath = path.resolve(root, record.storageKey);

  if (!fullPath.startsWith(root)) {
    return null;
  }

  try {
    const buffer = await fs.readFile(fullPath);
    return { record, buffer };
  } catch {
    return null;
  }
}

export async function softDeletePrivateFile(fileId: string): Promise<boolean> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(storedFiles)
    .where(and(eq(storedFiles.id, fileId), isNull(storedFiles.deletedAt)))
    .limit(1);

  const record = rows[0];
  if (!record) return false;

  await db
    .update(storedFiles)
    .set({ deletedAt: new Date() })
    .where(eq(storedFiles.id, fileId));

  if (
    record.storageDriver === "vercel-blob-private" ||
    record.storageDriver === "vercel-blob-enc"
  ) {
    const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();
    if (blobToken) {
      await del(record.storageKey, { token: blobToken }).catch(() => undefined);
    }
    return true;
  }

  const root = getLocalStorageRoot();
  const fullPath = path.resolve(root, record.storageKey);
  if (fullPath.startsWith(root)) {
    await fs.unlink(fullPath).catch(() => undefined);
  }
  return true;
}
