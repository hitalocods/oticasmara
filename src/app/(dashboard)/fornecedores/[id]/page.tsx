"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  Badge,
  Card,
  LoadingBlock,
} from "@/components/ui/Primitives";
import { formatCurrency, formatDateBr, formatDateTimeBr } from "@/lib/format";

type SupplierDetail = {
  supplier: {
    id: string;
    name: string;
    document: string | null;
    phone: string | null;
    whatsapp: string | null;
    email: string | null;
    address: string | null;
    notes: string | null;
  };
  products: Array<{ id: string; name: string; sku: string; stockQty: number }>;
  stockMovements: Array<{
    id: string;
    productName: string;
    productSku: string;
    quantity: number;
    unitCostCents: number | null;
    reason: string | null;
    createdAt: string;
  }>;
  purchases: Array<{
    id: string;
    description: string;
    category: string;
    amountCents: number;
    dueDate: string;
    paymentDate: string | null;
    status: string;
  }>;
};

export default function SupplierDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<SupplierDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/suppliers/${id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => setData(json))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <LoadingBlock rows={5} />;
  if (!data) {
    return (
      <Card className="p-6 text-sm text-marra-muted">
        Fornecedor não encontrado.
      </Card>
    );
  }

  const { supplier, products, stockMovements, purchases } = data;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/fornecedores"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-marra-border bg-white text-marra-muted hover:bg-marra-wine-soft hover:text-marra-wine-dark"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-xl font-semibold text-marra-text">
            {supplier.name}
          </h1>
          <p className="text-xs text-marra-muted">
            {supplier.document || "Documento não informado"} •{" "}
            {supplier.whatsapp || supplier.phone || "Sem telefone"}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-marra-text">
            Histórico de compras financeiras ({purchases.length})
          </h2>
          {purchases.length === 0 ? (
            <p className="mt-3 text-xs text-marra-muted">
              Nenhuma compra vinculada a este fornecedor.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-marra-border">
              {purchases.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between py-2.5 text-xs"
                >
                  <div>
                    <p className="font-medium text-marra-text">{p.description}</p>
                    <p className="text-marra-muted">
                      {p.category} • Venc. {formatDateBr(p.dueDate)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold tabular-nums text-marra-text">
                      {formatCurrency(p.amountCents)}
                    </p>
                    <Badge tone={p.status === "PAID" ? "success" : "warning"}>
                      {p.status === "PAID" ? "Pago" : "Pendente"}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-marra-text">
            Entradas de estoque ({stockMovements.length})
          </h2>
          {stockMovements.length === 0 ? (
            <p className="mt-3 text-xs text-marra-muted">
              Nenhuma entrada de mercadoria vinculada.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-marra-border">
              {stockMovements.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between py-2.5 text-xs"
                >
                  <div>
                    <p className="font-medium text-marra-text">
                      {m.quantity}x {m.productName}
                    </p>
                    <p className="text-marra-muted">
                      {formatDateTimeBr(m.createdAt)} • {m.reason || "Entrada"}
                    </p>
                  </div>
                  <span className="font-medium tabular-nums text-marra-text">
                    {formatCurrency((m.unitCostCents ?? 0) * m.quantity)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-marra-text">
          Produtos vinculados ({products.length})
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {products.length === 0 ? (
            <p className="text-xs text-marra-muted">Nenhum produto vinculado.</p>
          ) : (
            products.map((p) => (
              <span
                key={p.id}
                className="rounded-xl border border-marra-border bg-marra-bg px-3 py-1.5 text-xs"
              >
                <strong>{p.name}</strong> ({p.sku}) • Saldo: {p.stockQty}
              </span>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
