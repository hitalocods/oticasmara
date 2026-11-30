import React from "react";
import { Code2, Globe, Instagram, Building2, Sparkles } from "lucide-react";
import { Badge, Card, PageHeader } from "@/components/ui/Primitives";

export default function DeveloperPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Desenvolvedor"
        description="Informações institucionais e canais oficiais da empresa responsável pelo sistema."
      />

      <Card className="overflow-hidden">
        <div className="border-b border-marra-border bg-marra-wine-soft/50 px-6 py-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white border border-marra-wine-light/70 text-marra-wine-dark shadow-card">
                <Code2 className="h-6 w-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold tracking-tight text-marra-text">
                    AtlasSoftware
                  </h2>
                  <Badge tone="wine">Desenvolvedora Oficial</Badge>
                </div>
                <p className="text-xs text-marra-muted">
                  Engenharia de software sob medida para gestão comercial e financeira
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 p-6 md:grid-cols-2">
          <div className="rounded-xl border border-marra-border bg-marra-bg p-4 space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-marra-muted">
              <Building2 className="h-3.5 w-3.5 text-marra-wine-dark" />
              <span>Razão / Empresa</span>
            </div>
            <p className="text-base font-semibold text-marra-text">
              AtlasSoftware
            </p>
            <p className="text-xs text-marra-muted tabular-nums">
              CNPJ: 61.638.213/0001-38
            </p>
          </div>

          <div className="rounded-xl border border-marra-border bg-marra-bg p-4 space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-marra-muted">
              <Sparkles className="h-3.5 w-3.5 text-marra-wine-dark" />
              <span>Projeto</span>
            </div>
            <p className="text-base font-semibold text-marra-text">
              Sistema de Gestão — ÓTICA MARRA
            </p>
            <p className="text-xs text-marra-muted">
              Plataforma completa de vendas, receitas, estoque e fluxo de caixa
            </p>
          </div>

          <a
            href="https://www.atlassoftware.org"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between rounded-xl border border-marra-border bg-white p-4 transition-colors hover:border-marra-wine-light hover:bg-marra-wine-soft/35"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-marra-wine-soft text-marra-wine-dark">
                <Globe className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-marra-muted">
                  Site oficial
                </p>
                <p className="text-sm font-semibold text-marra-wine-dark">
                  www.atlassoftware.org
                </p>
              </div>
            </div>
            <span className="text-xs font-medium text-marra-wine-dark">
              Acessar →
            </span>
          </a>

          <a
            href="https://www.instagram.com/atlassoftware"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between rounded-xl border border-marra-border bg-white p-4 transition-colors hover:border-marra-wine-light hover:bg-marra-wine-soft/35"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-marra-wine-soft text-marra-wine-dark">
                <Instagram className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-marra-muted">
                  Instagram
                </p>
                <p className="text-sm font-semibold text-marra-wine-dark">
                  @atlassoftware
                </p>
              </div>
            </div>
            <span className="text-xs font-medium text-marra-wine-dark">
              Seguir →
            </span>
          </a>
        </div>
      </Card>
    </div>
  );
}
