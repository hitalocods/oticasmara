"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Palette, Upload } from "lucide-react";
import {
  Button,
  Card,
  FieldLabel,
  Input,
  LoadingBlock,
  PageHeader,
  Select,
  Textarea,
} from "@/components/ui/Primitives";
import { useToast } from "@/components/ui/ToastProvider";
import { MarraLogo } from "@/components/brand/MarraLogo";
import { compressImageForUpload } from "@/lib/image-compress";

export default function PersonalizationPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);

  const [tradeName, setTradeName] = useState("ÓTICA MARRA");
  const [logoFileId, setLogoFileId] = useState<string | null>(null);
  const [themeAccent, setThemeAccent] = useState<
    "wine" | "wine-deep" | "rose-taupe"
  >("wine");
  const [sidebarSubtitle, setSidebarSubtitle] = useState("Gestão Ótica");
  const [receiptPrefix, setReceiptPrefix] = useState("REC");
  const [defaultMinStock, setDefaultMinStock] = useState(2);
  const [whatsappReceiptTemplate, setWhatsappReceiptTemplate] = useState("");

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const s = json?.settings;
        if (s) {
          setTradeName(s.tradeName || "ÓTICA MARRA");
          setLogoFileId(s.logoFileId || null);
          setThemeAccent(s.themeAccent || "wine");
          setSidebarSubtitle(s.sidebarSubtitle || "Gestão Ótica");
          setReceiptPrefix(s.receiptPrefix || "REC");
          setDefaultMinStock(s.defaultMinStock ?? 2);
          setWhatsappReceiptTemplate(s.whatsappReceiptTemplate || "");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    setLogoError(null);
    try {
      const optimized = await compressImageForUpload(file, 800, 0.88);
      const fd = new FormData();
      fd.append("file", optimized);
      fd.append("category", "logo");
      const res = await fetch("/api/files/upload", {
        method: "POST",
        credentials: "same-origin",
        body: fd,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = json?.error || `Falha ao enviar logo (HTTP ${res.status}).`;
        setLogoError(msg);
        toast({ title: "Erro no upload", description: msg, variant: "error" });
        return;
      }

      const nextId = json.file.id as string;
      setLogoFileId(nextId);

      const patch = await fetch("/api/settings", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logoFileId: nextId }),
      });
      if (patch.ok) {
        router.refresh();
        toast({
          title: "Logo atualizada no sistema e na tela inicial!",
        });
      }
    } catch {
      setLogoError("Não foi possível enviar a logo.");
    } finally {
      setUploadingLogo(false);
      e.target.value = "";
    }
  }

  async function handleResetLogo() {
    setLogoFileId(null);
    setLogoError(null);
    const patch = await fetch("/api/settings", {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ logoFileId: null }),
    });
    if (patch.ok) {
      router.refresh();
      toast({ title: "Logo padrão restaurada." });
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          themeAccent,
          sidebarSubtitle: sidebarSubtitle.trim() || "Gestão Ótica",
          receiptPrefix: receiptPrefix.trim().toUpperCase() || "REC",
          defaultMinStock,
          whatsappReceiptTemplate,
        }),
      });
      if (!res.ok) {
        toast({ title: "Erro ao salvar preferências", variant: "error" });
        return;
      }
      toast({ title: "Preferências de personalização salvas!" });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingBlock rows={4} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Personalização"
        description="Personalize a logo do sistema/login e as preferências operacionais da ÓTICA MARRA."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Card Logo do Sistema e Login */}
        <Card className="p-6 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-marra-text">
              Logo do Sistema e Painel Inicial
            </h2>
            <p className="mt-0.5 text-xs text-marra-muted">
              Exibida na tela de login, barra lateral, dashboard e recibos.
            </p>
          </div>

          <div className="rounded-xl border border-marra-border bg-marra-bg p-4 flex flex-col items-center text-center gap-2">
            <MarraLogo
              tradeName={tradeName}
              logoFileId={logoFileId}
              size="lg"
              className="justify-center"
            />
            <span className="text-[11px] text-marra-muted">
              Prévia na tela inicial e login
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-marra-wine-dark px-3.5 py-2.5 text-xs font-medium text-white hover:bg-marra-wine">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploadingLogo ? "Enviando..." : "Alterar logo"}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="hidden"
                disabled={uploadingLogo}
              />
            </label>
            {logoFileId && (
              <Button
                size="sm"
                variant="secondary"
                onClick={handleResetLogo}
              >
                Padrão
              </Button>
            )}
          </div>

          {logoError && (
            <p className="text-xs font-medium text-red-700" role="alert">
              {logoError}
            </p>
          )}
        </Card>

        {/* Formulário de Preferências */}
        <Card className="p-6 lg:col-span-2">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FieldLabel label="Tom vinho da interface">
                <Select
                  value={themeAccent}
                  onChange={(e) =>
                    setThemeAccent(
                      e.target.value as "wine" | "wine-deep" | "rose-taupe"
                    )
                  }
                >
                  <option value="wine">Vinho Suave Clássico (Padrão)</option>
                  <option value="wine-deep">Vinho Bordô Profundo</option>
                  <option value="rose-taupe">Vinho Rosé Discreto</option>
                </Select>
              </FieldLabel>

              <FieldLabel label="Subtítulo na barra lateral">
                <Input
                  value={sidebarSubtitle}
                  onChange={(e) => setSidebarSubtitle(e.target.value)}
                  placeholder="Gestão Ótica"
                />
              </FieldLabel>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FieldLabel
                label="Prefixo dos recibos"
                hint="Ex.: REC gera REC-2026-0001"
              >
                <Input
                  value={receiptPrefix}
                  onChange={(e) =>
                    setReceiptPrefix(e.target.value.toUpperCase())
                  }
                  maxLength={10}
                />
              </FieldLabel>

              <FieldLabel label="Estoque mínimo padrão">
                <Input
                  type="number"
                  min={0}
                  value={defaultMinStock}
                  onChange={(e) =>
                    setDefaultMinStock(
                      Math.max(0, Number.parseInt(e.target.value || "0", 10))
                    )
                  }
                />
              </FieldLabel>
            </div>

            <FieldLabel
              label="Modelo de mensagem WhatsApp para recibos"
              hint="Variáveis disponíveis: {cliente}, {numero}, {otica}, {total}, {recebido}, {restante}"
            >
              <Textarea
                value={whatsappReceiptTemplate}
                onChange={(e) => setWhatsappReceiptTemplate(e.target.value)}
              />
            </FieldLabel>

            <div className="flex justify-end pt-2">
              <Button type="submit" loading={saving}>
                <Palette className="h-4 w-4" />
                Salvar personalização
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
