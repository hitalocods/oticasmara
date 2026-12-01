import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { getCachedStoreSettings } from "@/lib/settings-cache";
import { LoginForm } from "@/components/auth/LoginForm";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [session, settings, params] = await Promise.all([
    getCurrentSession(),
    getCachedStoreSettings(),
    searchParams,
  ]);

  if (session) {
    redirect("/");
  }

  const initialError =
    typeof params?.error === "string" && params.error.trim()
      ? params.error.trim()
      : null;

  return (
    <>
      <LoginForm
        initialError={initialError}
        tradeName={settings.tradeName}
        logoFileId={settings.logoFileId}
      />
      <div className="fixed bottom-4 right-4 z-40">
        <InstallAppButton />
      </div>
    </>
  );
}
