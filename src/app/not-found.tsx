import Link from "next/link";
import { MarraLogo } from "@/components/brand/MarraLogo";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-marra-bg px-4 text-center">
      <div className="w-full max-w-md rounded-2xl border border-marra-border bg-white p-8 shadow-card">
        <MarraLogo className="justify-center" />
        <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-marra-wine-dark">
          Página não encontrada
        </p>
        <h1 className="mt-2 text-2xl font-bold text-marra-text">404</h1>
        <p className="mt-2 text-sm text-marra-muted">
          O endereço acessado não existe ou foi movido.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex h-10 items-center justify-center rounded-xl bg-marra-wine-dark px-5 text-sm font-medium text-white hover:bg-marra-wine"
        >
          Voltar ao Dashboard
        </Link>
      </div>
    </div>
  );
}
