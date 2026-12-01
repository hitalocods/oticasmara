"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingBag,
  Users,
  Glasses,
  Boxes,
  Truck,
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  Receipt,
  CreditCard,
  BarChart3,
  Building2,
  Palette,
  Code2,
  LogOut,
  Bell,
  Menu,
  X,
  Plus,
  AlertTriangle,
  Clock,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { MarraLogo } from "@/components/brand/MarraLogo";
import { TableLabeler } from "@/components/layout/TableLabeler";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";
import { formatCurrency, formatDateBr } from "@/lib/format";

export type StoreSettingsInfo = {
  tradeName: string;
  legalName: string | null;
  cnpj: string | null;
  phone: string | null;
  whatsapp: string | null;
  address: string | null;
  logoFileId: string | null;
  receiptFooter: string | null;
  receiptPrefix: string;
  defaultMinStock: number;
  themeAccent: string;
  sidebarSubtitle: string;
  whatsappReceiptTemplate: string | null;
};

type NotificationPayload = {
  totalCount: number;
  lowStockProducts: Array<{
    id: string;
    name: string;
    sku: string;
    stockQty: number;
    minStock: number;
  }>;
  overdueInstallments: Array<{
    id: string;
    saleId: string;
    saleNumber: string;
    customerName: string;
    installmentNumber: number;
    totalInstallments: number;
    amountCents: number;
    dueDate: string;
  }>;
  pendingExpenses: Array<{
    id: string;
    description: string;
    amountCents: number;
    dueDate: string;
  }>;
};

type NavItem = {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefix?: boolean;
};

type NavGroup = {
  heading: string;
  items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    heading: "VISÃO GERAL",
    items: [{ label: "Dashboard", href: "/", icon: LayoutDashboard }],
  },
  {
    heading: "OPERAÇÃO",
    items: [
      { label: "Vendas", href: "/vendas", icon: ShoppingBag, matchPrefix: true },
      { label: "Clientes", href: "/clientes", icon: Users, matchPrefix: true },
      { label: "Produtos", href: "/produtos", icon: Glasses, matchPrefix: true },
      { label: "Estoque", href: "/estoque", icon: Boxes, matchPrefix: true },
      {
        label: "Fornecedores",
        href: "/fornecedores",
        icon: Truck,
        matchPrefix: true,
      },
    ],
  },
  {
    heading: "FINANCEIRO",
    items: [
      { label: "Visão financeira", href: "/financeiro", icon: Wallet },
      {
        label: "Entradas",
        href: "/financeiro/entradas",
        icon: ArrowDownLeft,
        matchPrefix: true,
      },
      {
        label: "Saídas",
        href: "/financeiro/saidas",
        icon: ArrowUpRight,
        matchPrefix: true,
      },
      {
        label: "Contas a receber",
        href: "/financeiro/contas-a-receber",
        icon: Receipt,
        matchPrefix: true,
      },
      {
        label: "Contas a pagar",
        href: "/financeiro/contas-a-pagar",
        icon: CreditCard,
        matchPrefix: true,
      },
      {
        label: "Relatórios",
        href: "/relatorios",
        icon: BarChart3,
        matchPrefix: true,
      },
    ],
  },
  {
    heading: "CONFIGURAÇÕES",
    items: [
      {
        label: "Dados da ótica",
        href: "/configuracoes/otica",
        icon: Building2,
      },
      {
        label: "Personalização",
        href: "/configuracoes/personalizacao",
        icon: Palette,
      },
      {
        label: "Desenvolvedor",
        href: "/configuracoes/desenvolvedor",
        icon: Code2,
      },
    ],
  },
];

function getPageTitle(pathname: string): string {
  if (pathname === "/") return "Dashboard";
  if (pathname.startsWith("/vendas/nova")) return "Nova Venda";
  if (pathname.startsWith("/vendas")) return "Vendas e Pedidos";
  if (pathname.startsWith("/clientes")) return "Clientes e Receitas";
  if (pathname.startsWith("/produtos")) return "Produtos";
  if (pathname.startsWith("/estoque")) return "Controle de Estoque";
  if (pathname.startsWith("/fornecedores")) return "Fornecedores";
  if (pathname === "/financeiro") return "Visão Financeira";
  if (pathname.startsWith("/financeiro/entradas")) return "Entradas";
  if (pathname.startsWith("/financeiro/saidas")) return "Saídas";
  if (pathname.startsWith("/financeiro/contas-a-receber"))
    return "Contas a Receber";
  if (pathname.startsWith("/financeiro/contas-a-pagar")) return "Contas a Pagar";
  if (pathname.startsWith("/relatorios")) return "Relatórios";
  if (pathname.startsWith("/configuracoes/otica")) return "Dados da Ótica";
  if (pathname.startsWith("/configuracoes/personalizacao"))
    return "Personalização";
  if (pathname.startsWith("/configuracoes/desenvolvedor")) return "Desenvolvedor";
  return "ÓTICA MARRA";
}

export function AppShell({
  settings,
  children,
}: {
  settings: StoreSettingsInfo;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationPayload | null>(
    null
  );
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
  }, [pathname]);

  const fetchNotifications = React.useCallback(async () => {
    try {
      const r = await fetch("/api/notifications");
      if (r.ok) {
        const data = await r.json();
        setNotifications(data);
      }
    } catch {
      // Silenciar falha transitória de polling
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 90_000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
      window.location.assign("/login");
    } finally {
      setLoggingOut(false);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-marra-border">
      {/* Topo da Sidebar com Logo e Card da Ótica */}
      <div className="px-4 pt-5 pb-3">
        <div className="flex items-center justify-between">
          <Link href="/" className="focus:outline-none">
            <MarraLogo
              tradeName={settings.tradeName}
              logoFileId={settings.logoFileId}
            />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-marra-muted hover:bg-marra-wine-soft lg:hidden"
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-marra-border bg-marra-bg px-3 py-2.5">
          <p className="truncate text-xs font-semibold text-marra-text">
            {settings.tradeName}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-marra-muted">
            {settings.cnpj || settings.sidebarSubtitle || "Gestão Ótica"}
          </p>
        </div>
      </div>

      {/* Navegação por grupos */}
      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.heading}>
            <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-marra-muted/80">
              {group.heading}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const isActive = item.matchPrefix
                  ? pathname === item.href ||
                    pathname.startsWith(`${item.href}/`)
                  : pathname === item.href;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors",
                      isActive
                        ? "bg-marra-wine-soft text-marra-wine-dark"
                        : "text-marra-muted hover:bg-marra-bg hover:text-marra-text"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        isActive ? "text-marra-wine-dark" : "text-marra-muted"
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}

              {group.heading === "CONFIGURAÇÕES" && (
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium text-marra-muted transition-colors hover:bg-red-50 hover:text-red-700"
                >
                  <LogOut className="h-4 w-4 shrink-0" />
                  <span>{loggingOut ? "Saindo..." : "Sair"}</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen bg-marra-bg text-marra-text">
      <TableLabeler />
      {/* Sidebar Desktop / Tablet Paisagem */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden lg:block lg:w-60 xl:w-64">
        {sidebarContent}
      </aside>

      {/* Sidebar Mobile / Tablet Retrato Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-marra-text/30 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw]">{sidebarContent}</div>
        </div>
      )}

      {/* Área Principal */}
      <div className="flex min-h-screen flex-col lg:pl-60 xl:pl-64">
        {/* Header superior */}
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between border-b border-marra-border bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-marra-border text-marra-text hover:bg-marra-wine-soft lg:hidden"
              aria-label="Abrir menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="h-2 w-2 shrink-0 rounded-full bg-marra-wine" />
              <span className="truncate text-sm font-semibold text-marra-text">
                {getPageTitle(pathname)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <InstallAppButton />
            <Link
              href="/vendas/nova"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-marra-wine-dark px-3 sm:px-3.5 text-xs font-medium text-white transition-colors hover:bg-marra-wine"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Nova venda</span>
            </Link>

            {/* Notificações Reais */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !notifOpen;
                  setNotifOpen(next);
                  if (next) fetchNotifications();
                }}
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-marra-border bg-white text-marra-muted transition-colors hover:bg-marra-wine-soft hover:text-marra-wine-dark"
                aria-label="Notificações"
              >
                <Bell className="h-4 w-4" />
                {(notifications?.totalCount ?? 0) > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-marra-wine-dark px-1 text-[10px] font-semibold text-white">
                    {notifications!.totalCount > 9
                      ? "9+"
                      : notifications!.totalCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-marra-border bg-white p-3 shadow-popover z-40">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <p className="text-xs font-semibold text-marra-text">
                      Alertas operacionais
                    </p>
                    <span className="text-[11px] text-marra-muted">
                      {notifications?.totalCount ?? 0} pendências
                    </span>
                  </div>

                  {!notifications || notifications.totalCount === 0 ? (
                    <p className="rounded-xl bg-marra-bg px-3 py-5 text-center text-xs text-marra-muted">
                      Tudo em dia! Nenhum alerta no momento.
                    </p>
                  ) : (
                    <div className="max-h-80 space-y-1.5 overflow-y-auto">
                      {notifications.lowStockProducts.map((p) => (
                        <Link
                          key={`stock-${p.id}`}
                          href="/estoque"
                          className="flex items-start gap-2.5 rounded-xl p-2 hover:bg-marra-wine-soft/50"
                        >
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-marra-text">
                              Estoque baixo: {p.name}
                            </p>
                            <p className="text-[11px] text-marra-muted">
                              Atual: {p.stockQty} un. (mínimo {p.minStock})
                            </p>
                          </div>
                        </Link>
                      ))}

                      {notifications.overdueInstallments.map((inst) => (
                        <Link
                          key={`inst-${inst.id}`}
                          href="/financeiro/contas-a-receber"
                          className="flex items-start gap-2.5 rounded-xl p-2 hover:bg-marra-wine-soft/50"
                        >
                          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-marra-wine-dark" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-marra-text">
                              Parcela {inst.installmentNumber}/
                              {inst.totalInstallments} — {inst.customerName}
                            </p>
                            <p className="text-[11px] text-marra-muted">
                              {formatCurrency(inst.amountCents)} • Venc.{" "}
                              {formatDateBr(inst.dueDate)}
                            </p>
                          </div>
                        </Link>
                      ))}

                      {notifications.pendingExpenses.map((exp) => (
                        <Link
                          key={`exp-${exp.id}`}
                          href="/financeiro/contas-a-pagar"
                          className="flex items-start gap-2.5 rounded-xl p-2 hover:bg-marra-wine-soft/50"
                        >
                          <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-marra-wine" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-marra-text">
                              Conta a pagar: {exp.description}
                            </p>
                            <p className="text-[11px] text-marra-muted">
                              {formatCurrency(exp.amountCents)} • Venc.{" "}
                              {formatDateBr(exp.dueDate)}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <Link
              href="/configuracoes/otica"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-marra-border bg-white text-marra-muted transition-colors hover:bg-marra-wine-soft hover:text-marra-wine-dark"
              title="Configurações da ótica"
              aria-label="Configurações da ótica"
            >
              <Settings className="h-4 w-4" />
            </Link>
          </div>
        </header>

        {/* Conteúdo das Páginas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
