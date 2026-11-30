import React from "react";
import { requirePageAuth } from "@/lib/auth";
import { getCachedStoreSettings } from "@/lib/settings-cache";
import { AppShell } from "@/components/layout/AppShell";

export const dynamic = "force-dynamic";

export default async function DashboardGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [, settings] = await Promise.all([
    requirePageAuth(),
    getCachedStoreSettings(),
  ]);

  return <AppShell settings={settings}>{children}</AppShell>;
}
