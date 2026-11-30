import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import * as schema from "./schema";
import { runSchemaInit } from "./init";

export type AppDb = PgliteDatabase<typeof schema>;

type DbGlobals = {
  __oticaMarraDb?: AppDb;
  __oticaMarraDbUrl?: string;
  __oticaMarraInitPromise?: Promise<AppDb>;
  __oticaMarraPgPool?: Pool;
  __oticaMarraPglite?: PGlite;
};

const g = globalThis as unknown as DbGlobals;

async function createAndInitDb(): Promise<AppDb> {
  const databaseUrl = process.env.DATABASE_URL?.trim();

  const currentKey = process.env.DATABASE_URL?.trim() || "local-pglite";

  if (databaseUrl) {
    let normalizedUrl = databaseUrl;
    try {
      const parsed = new URL(databaseUrl);
      parsed.searchParams.delete("channel_binding");
      const sslMode = parsed.searchParams.get("sslmode");
      if (sslMode === "require" || sslMode === "prefer" || sslMode === "verify-ca") {
        parsed.searchParams.set("sslmode", "verify-full");
      }
      normalizedUrl = parsed.toString();
    } catch {
      normalizedUrl = databaseUrl.replace(/([?&])channel_binding=[^&]*&?/g, "$1").replace(/[?&]$/, "");
    }
    const pool =
      g.__oticaMarraPgPool ??
      new Pool({
        connectionString: normalizedUrl,
        max: 10,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 10_000,
        keepAlive: true,
      });
    g.__oticaMarraPgPool = pool;
    const db = drizzlePg(pool, { schema }) as unknown as AppDb;
    await runSchemaInit({
      isSchemaReady: async () => {
        const res = await pool.query<{ tbl: string | null }>(
          "SELECT to_regclass('public.receipts') AS tbl"
        );
        return Boolean(res.rows[0]?.tbl);
      },
      execute: async (sql: string) => {
        await pool.query(sql);
      },
    });
    g.__oticaMarraDb = db;
    g.__oticaMarraDbUrl = currentKey;
    return db;
  }

  // Fallback PostgreSQL local embarcado (PGlite) quando DATABASE_URL não está preenchida
  const dataDir = process.env.PGLITE_DATA_DIR
    ? path.resolve(process.cwd(), process.env.PGLITE_DATA_DIR)
    : path.resolve(process.cwd(), "data", "pglite");
  fs.mkdirSync(dataDir, { recursive: true });

  const client = g.__oticaMarraPglite ?? new PGlite(dataDir);
  g.__oticaMarraPglite = client;
  await client.waitReady;

  const db = drizzlePglite(client, { schema });
  await runSchemaInit({
    isSchemaReady: async () => {
      const res = await client.query<{ tbl: string | null }>(
        "SELECT to_regclass('public.receipts') AS tbl"
      );
      return Boolean(res.rows[0]?.tbl);
    },
    execute: async (sql: string) => {
      await client.exec(sql);
    },
  });
  g.__oticaMarraDb = db;
  g.__oticaMarraDbUrl = currentKey;
  return db;
}

export async function getDb(): Promise<AppDb> {
  const currentKey = process.env.DATABASE_URL?.trim() || "local-pglite";
  if (g.__oticaMarraDb && g.__oticaMarraDbUrl === currentKey) {
    return g.__oticaMarraDb;
  }
  if (g.__oticaMarraDbUrl && g.__oticaMarraDbUrl !== currentKey) {
    g.__oticaMarraDb = undefined;
    g.__oticaMarraInitPromise = undefined;
  }
  if (!g.__oticaMarraInitPromise) {
    g.__oticaMarraInitPromise = createAndInitDb().catch((err) => {
      g.__oticaMarraInitPromise = undefined;
      throw err;
    });
  }
  return g.__oticaMarraInitPromise;
}

export function getDatabaseMode(): "neon-postgres" | "local-pglite" {
  return process.env.DATABASE_URL?.trim() ? "neon-postgres" : "local-pglite";
}
