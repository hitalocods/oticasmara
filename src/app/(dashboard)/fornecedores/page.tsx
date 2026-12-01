"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  Truck,
  Eye,
  Pencil,
  Trash2,
} from "lucide-react";
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  FieldLabel,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Textarea,
} from "@/components/ui/Primitives";
import { useToast } from "@/components/ui/ToastProvider";
import { formatCurrency, maskPhone } from "@/lib/format";

type Supplier = {
  id: string;
  name: string;
  document: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  productsCount: number;
  stockEntriesCount: number;
  totalPurchasesCents: number;
};

const EMPTY_FORM = {
  name: "",
  document: "",
  phone: "",
  whatsapp: "",
  email: "",
  address: "",
  notes: "",
};

export default function SuppliersPage() {
  const { toast } = useToast();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Supplier | null>(null);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`/api/suppliers?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setSuppliers(json.suppliers || []);
      }
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => loadSuppliers(), 200);
    return () => clearTimeout(timer);
  }, [loadSuppliers]);

  function openNew() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(s: Supplier) {
    setEditing(s);
    setForm({
      name: s.name,
      document: s.document || "",
      phone: s.phone || "",
      whatsapp: s.whatsapp || "",
      email: s.email || "",
      address: s.address || "",
      notes: s.notes || "",
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      toast({ title: "Informe o nome do fornecedor.", variant: "error" });
      return;
    }

    setSaving(true);
    try {
      const url = editing ? `/api/suppliers/${editing.id}` : "/api/suppliers";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Erro ao salvar", description: json.error, variant: "error" });
        return;
      }
      toast({ title: editing ? "Fornecedor atualizado!" : "Fornecedor cadastrado!" });
      setModalOpen(false);
      loadSuppliers();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    const res = await fetch(`/api/suppliers/${deleting.id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Fornecedor excluído." });
      setDeleting(null);
      loadSuppliers();
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Fornecedores"
        description="Cadastro de laboratórios, distribuidoras de lentes, armações e histórico de compras."
        actions={
          <Button onClick={openNew}>
            <Plus className="h-4 w-4" />
            Novo fornecedor
          </Button>
        }
      />

      <Card className="p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-marra-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, CNPJ/CPF ou e-mail..."
            className="pl-10"
          />
        </div>
      </Card>

      {loading ? (
        <LoadingBlock rows={4} />
      ) : suppliers.length === 0 ? (
        <EmptyState
          icon={<Truck className="h-6 w-6" />}
          title="Nenhum fornecedor cadastrado"
          description="Cadastre seus fornecedores para vincular entradas de mercadorias e despesas."
          action={
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" />
              Cadastrar fornecedor
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="resp-table w-full text-left text-sm">
              <thead>
                <tr className="border-b border-marra-border bg-marra-bg/70 text-xs font-medium text-marra-muted">
                  <th className="px-4 py-3">Fornecedor</th>
                  <th className="px-4 py-3">Contato</th>
                  <th className="px-4 py-3">Produtos</th>
                  <th className="px-4 py-3">Entradas</th>
                  <th className="px-4 py-3">Total em compras</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-marra-border">
                {suppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-marra-bg/50">
                    <td className="px-4 py-3">
                      <Link
                        href={`/fornecedores/${s.id}`}
                        className="font-medium text-marra-text hover:text-marra-wine-dark hover:underline"
                      >
                        {s.name}
                      </Link>
                      {s.document && (
                        <p className="text-xs text-marra-muted">{s.document}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-marra-text">
                      <p>{s.whatsapp || s.phone || "—"}</p>
                      {s.email && (
                        <p className="text-[11px] text-marra-muted">{s.email}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums">
                      {s.productsCount}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums">
                      {s.stockEntriesCount}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold tabular-nums text-marra-text">
                      {formatCurrency(s.totalPurchasesCents)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/fornecedores/${s.id}`}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-marra-wine-dark hover:bg-marra-wine-soft"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Histórico
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          className="rounded-lg p-1.5 text-marra-muted hover:bg-marra-wine-soft hover:text-marra-wine-dark"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(s)}
                          className="rounded-lg p-1.5 text-marra-muted hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Editar fornecedor" : "Novo fornecedor"}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <FieldLabel label="Nome ou razão social" required>
            <Input
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            />
          </FieldLabel>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FieldLabel label="CNPJ / CPF">
              <Input
                value={form.document}
                onChange={(e) =>
                  setForm((p) => ({ ...p, document: e.target.value }))
                }
              />
            </FieldLabel>
            <FieldLabel label="E-mail">
              <Input
                type="email"
                value={form.email}
                onChange={(e) =>
                  setForm((p) => ({ ...p, email: e.target.value }))
                }
              />
            </FieldLabel>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FieldLabel label="Telefone">
              <Input
                value={form.phone}
                onChange={(e) =>
                  setForm((p) => ({ ...p, phone: maskPhone(e.target.value) }))
                }
              />
            </FieldLabel>
            <FieldLabel label="WhatsApp">
              <Input
                value={form.whatsapp}
                onChange={(e) =>
                  setForm((p) => ({ ...p, whatsapp: maskPhone(e.target.value) }))
                }
              />
            </FieldLabel>
          </div>

          <FieldLabel label="Endereço">
            <Input
              value={form.address}
              onChange={(e) =>
                setForm((p) => ({ ...p, address: e.target.value }))
              }
            />
          </FieldLabel>

          <FieldLabel label="Observações">
            <Textarea
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            />
          </FieldLabel>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={saving}>
              Salvar
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Excluir fornecedor"
        description={`Deseja remover "${deleting?.name}"?`}
        confirmLabel="Excluir"
      />
    </div>
  );
}
