import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { storeSettings } from "@/lib/db/schema";
import type { StoreSettingsInfo } from "@/components/layout/AppShell";

type SettingsCache = {
  value: StoreSettingsInfo;
  cachedUntil: number;
};

const g = globalThis as unknown as {
  __oticaMarraSettingsCache?: SettingsCache;
};

const DEFAULT_SETTINGS: StoreSettingsInfo = {
  tradeName: "ÓTICA MARRA",
  legalName: "",
  cnpj: "",
  phone: "",
  whatsapp: "",
  address: "",
  logoFileId: null,
  receiptFooter: "",
  receiptPrefix: "REC",
  defaultMinStock: 2,
  themeAccent: "wine",
  sidebarSubtitle: "Gestão Ótica",
  whatsappReceiptTemplate: "",
};

export async function getCachedStoreSettings(): Promise<StoreSettingsInfo> {
  const now = Date.now();
  if (g.__oticaMarraSettingsCache && g.__oticaMarraSettingsCache.cachedUntil > now) {
    return g.__oticaMarraSettingsCache.value;
  }

  const db = await getDb();
  const rows = await db
    .select()
    .from(storeSettings)
    .where(eq(storeSettings.id, "default"))
    .limit(1);

  const s = rows[0];
  const value: StoreSettingsInfo = s
    ? {
        tradeName: s.tradeName ?? "ÓTICA MARRA",
        legalName: s.legalName ?? "",
        cnpj: s.cnpj ?? "",
        phone: s.phone ?? "",
        whatsapp: s.whatsapp ?? "",
        address: s.address ?? "",
        logoFileId: s.logoFileId ?? null,
        receiptFooter: s.receiptFooter ?? "",
        receiptPrefix: s.receiptPrefix ?? "REC",
        defaultMinStock: s.defaultMinStock ?? 2,
        themeAccent: s.themeAccent ?? "wine",
        sidebarSubtitle: s.sidebarSubtitle ?? "Gestão Ótica",
        whatsappReceiptTemplate: s.whatsappReceiptTemplate ?? "",
      }
    : DEFAULT_SETTINGS;

  g.__oticaMarraSettingsCache = {
    value,
    cachedUntil: now + 60_000,
  };

  return value;
}

export function invalidateStoreSettingsCache(): void {
  g.__oticaMarraSettingsCache = undefined;
}
