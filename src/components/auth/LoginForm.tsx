"use client";

import React, { useState } from "react";
import { Eye, EyeOff, Lock, ArrowRight } from "lucide-react";
import { MarraLogo } from "@/components/brand/MarraLogo";
import { Button } from "@/components/ui/Primitives";

export function LoginForm({
  initialError = null,
  tradeName = "ÓTICA MARRA",
  logoFileId = null,
}: {
  initialError?: string | null;
  tradeName?: string;
  logoFileId?: string | null;
}) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!password.trim()) {
      setError("Informe a senha de acesso.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(
          data?.error ||
            `Não foi possível autenticar (código HTTP ${res.status}).`
        );
        return;
      }

      window.location.assign("/");
    } catch {
      setError("Não foi possível conectar ao servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-marra-bg px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-marra-border bg-white p-7 sm:p-8 shadow-card">
        <div className="mb-6 flex flex-col items-center text-center">
          <MarraLogo
            tradeName={tradeName}
            logoFileId={logoFileId}
            publicBrandUrl
            size="lg"
            className="justify-center"
          />
          <h1 className="mt-4 text-xl font-semibold tracking-tight text-marra-text">
            Acesso ao Sistema
          </h1>
          <p className="mt-1 text-sm text-marra-muted">
            Gestão financeira e operacional exclusiva da {tradeName}
          </p>
        </div>

        <form
          method="post"
          action="/api/auth/login"
          onSubmit={handleSubmit}
          noValidate
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="block text-xs font-medium text-marra-text"
            >
              Senha de acesso
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-marra-muted" />
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Digite sua senha"
                autoFocus
                autoComplete="current-password"
                className="h-11 w-full rounded-xl border border-marra-border-strong bg-white pl-10 pr-11 text-sm text-marra-text placeholder:text-marra-muted/60 focus:border-marra-wine focus:outline-none focus:ring-2 focus:ring-marra-wine-soft"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-marra-muted hover:bg-marra-wine-soft hover:text-marra-wine-dark"
                aria-label={showPassword ? "Ocultar senha" : "Visualizar senha"}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          <Button
            type="submit"
            loading={loading}
            className="h-11 w-full justify-center"
          >
            <span>Entrar no sistema</span>
            {!loading && <ArrowRight className="h-4 w-4" />}
          </Button>
        </form>

        <div className="mt-6 border-t border-marra-border pt-4 text-center">
          <p className="text-[11px] text-marra-muted">
            Ambiente protegido • Dados e receitas armazenados com segurança
          </p>
        </div>
      </div>
    </div>
  );
}
