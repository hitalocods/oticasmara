"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Search,
  Glasses,
  Pencil,
  Trash2,
  Upload,
  AlertTriangle,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  CurrencyInput,
  EmptyState,
  FieldLabel,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Select,
  Textarea,
} from "@/components/ui/Primitives";
import { useToast } from "@/components/ui/ToastProvider";
import { compressImageForUpload } from "@/lib/image-compress";
import { PRODUCT_CATEGORY_LABELS, formatCurrency } from "@/lib/format";

type Product = {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  category: "ARMACOES" | "LENTES" | "OCULOS_SOL" | "ACESSORIOS" | "OUTROS";
  brand: string | null;
  model: string | null;
  color: string | null;
  size: string | null;
  costCents: number;
  salePriceCents: number;
  stockQty: number;
  minStock: number;
  supplierId: string | null;
  supplierName: string | null;
  description: string | null;
  imageFileId: string | null;
};

type SupplierOption = {
  id: string;
  name: string;
};

const EMPTY_FORM = {
  name: "",
  sku: "",
  barcode: "",
  category: "ARMACOES" as Product["category"],
  brand: "",
  model: "",
  color: "",
  size: "",
  costCents: 0,
  salePriceCents: 0,
  stockQty: 0,
  minStock: 2,
  supplierId: "",
  description: "",
  imageFileId: null as string | null,
};

export default function ProductsPage() {
  const { toast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Product | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/suppliers")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json) setSuppliers(json.suppliers || []);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (category !== "ALL") params.set("category", category);
      if (lowStockOnly) params.set("lowStock", "1");

      const prodRes = await fetch(`/api/products?${params.toString()}`);
      if (prodRes.ok) {
        const json = await prodRes.json();
        setProducts(json.products || []);
      }
    } finally {
      setLoading(false);
    }
  }, [search, category, lowStockOnly]);

  useEffect(() => {
    const timer = setTimeout(() => loadData(), 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  function openNew() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(p: Product) {
    setEditing(p);
    setForm({
      name: p.name,
      sku: p.sku,
      barcode: p.barcode || "",
      category: p.category,
      brand: p.brand || "",
      model: p.model || "",
      color: p.color || "",
      size: p.size || "",
      costCents: p.costCents,
      salePriceCents: p.salePriceCents,
      stockQty: p.stockQty,
      minStock: p.minStock,
      supplierId: p.supplierId || "",
      description: p.description || "",
      imageFileId: p.imageFileId || null,
    });
    setModalOpen(true);
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const optimized = await compressImageForUpload(file);
      const fd = new FormData();
      fd.append("file", optimized);
      fd.append("category", "product");
      const res = await fetch("/api/files/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Erro no upload", description: json.error, variant: "error" });
        return;
      }
      setForm((prev) => ({ ...prev, imageFileId: json.file.id }));
      toast({ title: "Foto do produto enviada!" });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.sku.trim()) {
      toast({ title: "Informe o nome e o código/SKU do produto.", variant: "error" });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        supplierId: form.supplierId || null,
      };
      const url = editing ? `/api/products/${editing.id}` : "/api/products";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Erro ao salvar produto", description: json.error, variant: "error" });
        return;
      }
      toast({ title: editing ? "Produto atualizado!" : "Produto cadastrado!" });
      setModalOpen(false);
      loadData();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    const res = await fetch(`/api/products/${deleting.id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Produto excluído." });
      setDeleting(null);
      loadData();
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Produtos"
        description="Catálogo de armações, lentes, óculos de sol, acessórios e controle de preços."
        actions={
          <Button onClick={openNew}>
            <Plus className="h-4 w-4" />
            Novo produto
          </Button>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-marra-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, SKU, código de barras, marca..."
              className="pl-10"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-44"
            >
              <option value="ALL">Todas as categorias</option>
              <option value="ARMACOES">Armações</option>
              <option value="LENTES">Lentes</option>
              <option value="OCULOS_SOL">Óculos de sol</option>
              <option value="ACESSORIOS">Acessórios</option>
              <option value="OUTROS">Outros</option>
            </Select>

            <button
              type="button"
              onClick={() => setLowStockOnly((v) => !v)}
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium transition-colors ${
                lowStockOnly
                  ? "border-marra-wine-light bg-marra-wine-soft text-marra-wine-dark"
                  : "border-marra-border-strong bg-white text-marra-muted hover:text-marra-text"
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Estoque baixo
            </button>
          </div>
        </div>
      </Card>

      {loading ? (
        <LoadingBlock rows={5} />
      ) : products.length === 0 ? (
        <EmptyState
          icon={<Glasses className="h-6 w-6" />}
          title="Nenhum produto encontrado"
          description="Cadastre armações, lentes, óculos de sol ou acessórios para controlar seu estoque e agilizar as vendas."
          action={
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" />
              Cadastrar produto
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="resp-table w-full text-left text-sm">
              <thead>
                <tr className="border-b border-marra-border bg-marra-bg/70 text-xs font-medium text-marra-muted">
                  <th className="px-4 py-3">Produto</th>
                  <th className="px-4 py-3">Categoria</th>
                  <th className="px-4 py-3">Marca / Modelo</th>
                  <th className="px-4 py-3">Custo</th>
                  <th className="px-4 py-3">Preço venda</th>
                  <th className="px-4 py-3">Estoque</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-marra-border">
                {products.map((p) => {
                  const isLow = p.stockQty <= p.minStock;
                  return (
                    <tr key={p.id} className="hover:bg-marra-bg/50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {p.imageFileId ? (
                            <img
                              src={`/api/files/${p.imageFileId}`}
                              alt={p.name}
                              className="h-10 w-10 rounded-lg border border-marra-border object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-marra-wine-soft text-marra-wine-dark">
                              <Glasses className="h-4 w-4" />
                            </div>
                          )}
                          <div>
                            <p className="font-medium text-marra-text">{p.name}</p>
                            <p className="text-xs text-marra-muted">
                              SKU: {p.sku}
                              {p.color ? ` • ${p.color}` : ""}
                              {p.size ? ` • Tam. ${p.size}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <Badge tone="neutral">
                          {PRODUCT_CATEGORY_LABELS[p.category] ?? p.category}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-marra-text">
                        {[p.brand, p.model].filter(Boolean).join(" / ") || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums whitespace-nowrap text-marra-muted">
                        {formatCurrency(p.costCents)}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold tabular-nums whitespace-nowrap text-marra-text">
                        {formatCurrency(p.salePriceCents)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <Badge tone={isLow ? "warning" : "success"}>
                          {p.stockQty} un. {isLow ? "(baixo)" : ""}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="rounded-lg p-2 text-marra-muted hover:bg-marra-wine-soft hover:text-marra-wine-dark"
                            title="Editar produto"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(p)}
                            className="rounded-lg p-2 text-marra-muted hover:bg-red-50 hover:text-red-700"
                            title="Excluir produto"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Editar produto" : "Novo produto"}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <FieldLabel label="Nome do produto" required>
                <Input
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Ex.: Armação Acetato Marra Classic"
                />
              </FieldLabel>
            </div>
            <FieldLabel label="Categoria" required>
              <Select
                value={form.category}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    category: e.target.value as Product["category"],
                  }))
                }
              >
                <option value="ARMACOES">Armações</option>
                <option value="LENTES">Lentes</option>
                <option value="OCULOS_SOL">Óculos de sol</option>
                <option value="ACESSORIOS">Acessórios</option>
                <option value="OUTROS">Outros</option>
              </Select>
            </FieldLabel>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FieldLabel label="Código / SKU" required>
              <Input
                value={form.sku}
                onChange={(e) => setForm((p) => ({ ...p, sku: e.target.value }))}
                placeholder="Ex.: ARM-001"
              />
            </FieldLabel>
            <FieldLabel label="Código de barras">
              <Input
                value={form.barcode}
                onChange={(e) => setForm((p) => ({ ...p, barcode: e.target.value }))}
                placeholder="Opcional"
              />
            </FieldLabel>
            <FieldLabel label="Fornecedor">
              <Select
                value={form.supplierId}
                onChange={(e) =>
                  setForm((p) => ({ ...p, supplierId: e.target.value }))
                }
              >
                <option value="">Sem fornecedor vinculado</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </FieldLabel>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <FieldLabel label="Marca">
              <Input
                value={form.brand}
                onChange={(e) => setForm((p) => ({ ...p, brand: e.target.value }))}
              />
            </FieldLabel>
            <FieldLabel label="Modelo">
              <Input
                value={form.model}
                onChange={(e) => setForm((p) => ({ ...p, model: e.target.value }))}
              />
            </FieldLabel>
            <FieldLabel label="Cor">
              <Input
                value={form.color}
                onChange={(e) => setForm((p) => ({ ...p, color: e.target.value }))}
              />
            </FieldLabel>
            <FieldLabel label="Tamanho">
              <Input
                value={form.size}
                onChange={(e) => setForm((p) => ({ ...p, size: e.target.value }))}
                placeholder="Ex.: 52-18-140"
              />
            </FieldLabel>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <FieldLabel label="Custo de aquisição">
              <CurrencyInput
                valueCents={form.costCents}
                onChangeCents={(c) => setForm((p) => ({ ...p, costCents: c }))}
              />
            </FieldLabel>
            <FieldLabel label="Preço de venda">
              <CurrencyInput
                valueCents={form.salePriceCents}
                onChangeCents={(c) =>
                  setForm((p) => ({ ...p, salePriceCents: c }))
                }
              />
            </FieldLabel>
            {!editing && (
              <FieldLabel label="Estoque inicial">
                <Input
                  type="number"
                  min={0}
                  value={form.stockQty}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      stockQty: Math.max(0, Number.parseInt(e.target.value || "0", 10)),
                    }))
                  }
                />
              </FieldLabel>
            )}
            <FieldLabel label="Estoque mínimo">
              <Input
                type="number"
                min={0}
                value={form.minStock}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    minStock: Math.max(0, Number.parseInt(e.target.value || "0", 10)),
                  }))
                }
              />
            </FieldLabel>
          </div>

          <FieldLabel label="Foto do produto">
            <div className="flex items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-marra-border-strong bg-white px-3.5 py-2 text-xs font-medium text-marra-text hover:bg-marra-wine-soft/50">
                <Upload className="h-3.5 w-3.5 text-marra-wine-dark" />
                <span>{uploading ? "Enviando..." : "Enviar foto"}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                  disabled={uploading}
                />
              </label>
              {form.imageFileId && (
                <div className="flex items-center gap-2">
                  <img
                    src={`/api/files/${form.imageFileId}`}
                    alt="Foto do produto"
                    className="h-10 w-10 rounded-lg border border-marra-border object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, imageFileId: null }))}
                    className="text-xs text-red-700 hover:underline"
                  >
                    Remover
                  </button>
                </div>
              )}
            </div>
          </FieldLabel>

          <FieldLabel label="Descrição">
            <Textarea
              value={form.description}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
            />
          </FieldLabel>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Salvar alterações" : "Cadastrar produto"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Excluir produto"
        description={`Deseja excluir o produto "${deleting?.name}"?`}
        confirmLabel="Excluir"
      />
    </div>
  );
}
