"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  Users,
  FileText,
  Eye,
  Pencil,
  Trash2,
  Phone,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  LoadingBlock,
  PageHeader,
} from "@/components/ui/Primitives";
import { useToast } from "@/components/ui/ToastProvider";
import {
  CustomerFormModal,
  type CustomerRecord,
} from "@/components/customers/CustomerFormModal";
import { formatCurrency, formatDateBr } from "@/lib/format";

type EnrichedCustomer = CustomerRecord & {
  salesCount: number;
  pendingCents: number;
  prescriptionsCount: number;
};

export default function CustomersPage() {
  const { toast } = useToast();
  const [customers, setCustomers] = useState<EnrichedCustomer[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerRecord | null>(null);
  const [deleting, setDeleting] = useState<EnrichedCustomer | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadCustomers = useCallback(async (q = search) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("search", q.trim());
      const res = await fetch(`/api/customers?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setCustomers(json.customers || []);
      }
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCustomers(search);
    }, 220);
    return () => clearTimeout(timer);
  }, [search, loadCustomers]);

  async function handleDelete() {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      const res = await fetch(`/api/customers/${deleting.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast({
          title: "Erro ao remover cliente",
          description: data.error,
          variant: "error",
        });
        return;
      }
      toast({ title: "Cliente removido com segurança." });
      setDeleting(null);
      loadCustomers();
    } finally {
      setDeleteLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Clientes"
        description="Cadastro completo, histórico de compras, pendências e receitas oftalmológicas."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Novo cliente
          </Button>
        }
      />

      <Card className="p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-marra-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, CPF ou telefone..."
            className="pl-10"
          />
        </div>
      </Card>

      {loading ? (
        <LoadingBlock rows={5} />
      ) : customers.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="Nenhum cliente encontrado"
          description={
            search
              ? "Tente alterar os termos da busca ou cadastre um novo cliente."
              : "Cadastre o primeiro cliente da ÓTICA MARRA para registrar receitas e vendas."
          }
          action={
            <Button
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Cadastrar cliente
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="resp-table w-full text-left text-sm">
              <thead>
                <tr className="border-b border-marra-border bg-marra-bg/70 text-xs font-medium text-marra-muted">
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Telefone / WhatsApp</th>
                  <th className="px-4 py-3">Receitas</th>
                  <th className="px-4 py-3">Compras</th>
                  <th className="px-4 py-3">Pendente</th>
                  <th className="px-4 py-3">Cadastro</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-marra-border">
                {customers.map((c) => (
                  <tr
                    key={c.id}
                    className="transition-colors hover:bg-marra-bg/50"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/clientes/${c.id}`}
                        className="font-medium text-marra-text hover:text-marra-wine-dark hover:underline"
                      >
                        {c.fullName}
                      </Link>
                      {c.cpf && (
                        <p className="text-xs text-marra-muted">CPF: {c.cpf}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-marra-text">
                      {c.phone ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5 text-marra-wine" />
                          {c.phone}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Badge tone={c.prescriptionsCount > 0 ? "wine" : "neutral"}>
                        <FileText className="mr-1 h-3 w-3" />
                        {c.prescriptionsCount}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium tabular-nums whitespace-nowrap text-marra-text">
                      {c.salesCount}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {c.pendingCents > 0 ? (
                        <Badge tone="warning" className="tabular-nums">
                          {formatCurrency(c.pendingCents)}
                        </Badge>
                      ) : (
                        <span className="text-xs text-marra-muted">Em dia</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-marra-muted">
                      {formatDateBr(c.createdAt)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/clientes/${c.id}`}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium text-marra-wine-dark hover:bg-marra-wine-soft"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Ficha
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(c);
                            setModalOpen(true);
                          }}
                          className="rounded-lg p-2 text-marra-muted hover:bg-marra-wine-soft hover:text-marra-wine-dark"
                          title="Editar cliente"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(c)}
                          className="rounded-lg p-2 text-marra-muted hover:bg-red-50 hover:text-red-700"
                          title="Excluir cliente"
                        >
                          <Trash2 className="h-4 w-4" />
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

      <CustomerFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initial={editing}
        onSaved={() => loadCustomers()}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        loading={deleteLoading}
        title="Excluir cliente"
        description={`Deseja realmente remover o cadastro de "${deleting?.fullName}"? O histórico financeiro e de vendas será preservado por segurança.`}
        confirmLabel="Excluir"
      />
    </div>
  );
}
