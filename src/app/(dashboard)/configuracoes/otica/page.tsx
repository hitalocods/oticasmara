"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, Building2 } from "lucide-react";
import {
  Button,
  Card,
  FieldLabel,
  Input,
  LoadingBlock,
  PageHeader,
  Textarea,
} from "@/components/ui/Primitives";
import { useToast } from "@/components/ui/ToastProvider";
import { MarraLogo } from "@/components/brand/MarraLogo";
import { compressImageForUpload } from "@/lib/image-compress";
import { maskPhone } from "@/lib/format";

export default function StoreSettingsPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [tradeName, setTradeName] = useState("ÓTICA MARRA");
  const [legalName, setLegalName] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [address, setAddress] = useState("");
  const [logoFileId, setLogoFileId] = useState<string | null>(null);
  const [receiptFooter, setReceiptFooter] = useState("");

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const s = json?.settings;
        if (s) {
          setTradeName(s.tradeName || "ÓTICA MARRA");
          setLegalName(s.legalName || "");
          setCnpj(s.cnpj || "");
          setPhone(s.phone || "");
          setWhatsapp(s.whatsapp || "");
          setAddress(s.address || "");
          setLogoFileId(s.logoFileId || null);
          setReceiptFooter(s.receiptFooter || "");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);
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
        const msg =
          json?.error || `Falha ao enviar a imagem (HTTP ${res.status}).`;
        setUploadError(msg);
        toast({ title: "Erro no upload", description: msg, variant: "error" });
        return;
      }
      const nextFileId = json.file.id as string;
      setLogoFileId(nextFileId);

      // Aplicar automaticamente nas configurações para refletir na sidebar e prévia
      const patchRes = await fetch("/api/settings", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logoFileId: nextFileId }),
      });
      if (patchRes.ok) {
        router.refresh();
      }
      toast({ title: "Logo enviada e aplicada com sucesso!" });
    } catch {
      const msg = "Não foi possível enviar a imagem. Tente novamente.";
      setUploadError(msg);
      toast({ title: "Erro no upload", description: msg, variant: "error" });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!tradeName.trim()) {
      toast({ title: "Informe o nome fantasia.", variant: "error" });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tradeName: tradeName.trim(),
          legalName: legalName.trim(),
          cnpj: cnpj.trim(),
          phone: phone.trim(),
          whatsapp: whatsapp.trim(),
          address: address.trim(),
          logoFileId,
          receiptFooter: receiptFooter.trim(),
        }),
      });
      if (!res.ok) {
        toast({ title: "Erro ao salvar dados", variant: "error" });
        return;
      }
      toast({ title: "Dados da ótica atualizados!" });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingBlock rows={5} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dados da Ótica"
        description="Informações institucionais utilizadas automaticamente nos recibos, PDFs e relatórios."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FieldLabel label="Nome fantasia" required>
                <Input
                  value={tradeName}
                  onChange={(e) => setTradeName(e.target.value)}
                />
              </FieldLabel>
              <FieldLabel label="Razão social">
                <Input
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                />
              </FieldLabel>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FieldLabel label="CNPJ">
                <Input
                  value={cnpj}
                  onChange={(e) => setCnpj(e.target.value)}
                  placeholder="00.000.000/0000-00"
                />
              </FieldLabel>
              <FieldLabel label="Telefone">
                <Input
                  value={phone}
                  onChange={(e) => setPhone(maskPhone(e.target.value))}
                />
              </FieldLabel>
              <FieldLabel label="WhatsApp">
                <Input
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(maskPhone(e.target.value))}
                />
              </FieldLabel>
            </div>

            <FieldLabel label="Endereço completo">
              <Input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Rua, número, bairro, cidade - UF"
              />
            </FieldLabel>

            <FieldLabel label="Logo da ótica">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-marra-border-strong bg-white px-3.5 py-2 text-xs font-medium text-marra-text hover:bg-marra-wine-soft/50">
                    <Upload className="h-3.5 w-3.5 text-marra-wine-dark" />
                    <span>{uploading ? "Enviando..." : "Enviar logo"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                      disabled={uploading}
                    />
                  </label>
                  {logoFileId && (
                    <>
                      <img
                        src={`/api/files/${logoFileId}`}
                        alt="Logo atual"
                        className="h-10 w-10 rounded-xl border border-marra-border object-contain p-0.5 bg-white"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          setLogoFileId(null);
                          setUploadError(null);
                          await fetch("/api/settings", {
                            method: "PATCH",
                            credentials: "same-origin",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ logoFileId: null }),
                          });
                          router.refresh();
                          toast({ title: "Logo padrão restaurada." });
                        }}
                        className="text-xs text-red-700 hover:underline"
                      >
                        Usar logo padrão
                      </button>
                    </>
                  )}
                </div>
                {uploadError && (
                  <p className="text-xs font-medium text-red-700" role="alert">
                    {uploadError}
                  </p>
                )}
              </div>
            </FieldLabel>

            <FieldLabel label="Mensagem padrão no rodapé dos recibos">
              <Textarea
                value={receiptFooter}
                onChange={(e) => setReceiptFooter(e.target.value)}
              />
            </FieldLabel>

            <div className="flex justify-end pt-2">
              <Button type="submit" loading={saving}>
                <Building2 className="h-4 w-4" />
                Salvar dados da ótica
              </Button>
            </div>
          </form>
        </Card>

        {/* Prévia em tempo real */}
        <Card className="p-5 space-y-4 h-fit">
          <p className="text-xs font-semibold uppercase tracking-wider text-marra-wine-dark">
            Prévia no cabeçalho do recibo
          </p>
          <div className="rounded-xl border border-marra-border bg-marra-wine-soft/65 p-4 space-y-1.5">
            <MarraLogo tradeName={tradeName} logoFileId={logoFileId} />
            {legalName && <p className="text-xs text-marra-text">{legalName}</p>}
            {cnpj && (
              <p className="text-[11px] text-marra-muted">CNPJ: {cnpj}</p>
            )}
            {(phone || whatsapp) && (
              <p className="text-[11px] text-marra-muted">
                {[phone ? `Tel: ${phone}` : null, whatsapp ? `WhatsApp: ${whatsapp}` : null]
                  .filter(Boolean)
                  .join(" • ")}
              </p>
            )}
            {address && <p className="text-[11px] text-marra-muted">{address}</p>}
          </div>
          {receiptFooter && (
            <div className="rounded-xl border border-marra-border bg-marra-bg p-3 text-center text-[11px] text-marra-muted">
              {receiptFooter}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
