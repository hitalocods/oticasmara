export function formatCurrency(cents: number | null | undefined): string {
  const value = (cents ?? 0) / 100;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function parseCurrencyToCents(raw: string | number): number {
  if (typeof raw === "number") {
    return Math.round(raw * 100);
  }
  const cleaned = raw.replace(/[^\d,-]/g, "").replace(",", ".");
  const parsed = Number.parseFloat(cleaned);
  if (Number.isNaN(parsed)) return 0;
  return Math.round(parsed * 100);
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysIsoDate(baseDate: string, days: number): string {
  const [y, m, d] = baseDate.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

export function addMonthsIsoDate(baseDate: string, months: number): string {
  const [y, m, d] = baseDate.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1 + months, d || 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

export function formatDateBr(dateStr: string | Date | null | undefined): string {
  if (!dateStr) return "—";
  if (dateStr instanceof Date) {
    return dateStr.toLocaleDateString("pt-BR");
  }
  const match = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  const dt = new Date(dateStr);
  if (!Number.isNaN(dt.getTime())) {
    return dt.toLocaleDateString("pt-BR");
  }
  return String(dateStr);
}

export function formatDateTimeBr(dateStr: string | Date | null | undefined): string {
  if (!dateStr) return "—";
  const dt = dateStr instanceof Date ? dateStr : new Date(dateStr);
  if (Number.isNaN(dt.getTime())) return String(dateStr);
  return dt.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export type PeriodPreset = "today" | "month" | "30d" | "90d" | "year" | "custom";

export function resolvePeriodRange(
  preset: string | null | undefined,
  fromParam?: string | null,
  toParam?: string | null
): { from: string; to: string; preset: PeriodPreset } {
  const today = todayIsoDate();
  const [y, m] = today.split("-");

  switch (preset) {
    case "today":
      return { from: today, to: today, preset: "today" };
    case "30d":
      return { from: addDaysIsoDate(today, -29), to: today, preset: "30d" };
    case "90d":
      return { from: addDaysIsoDate(today, -89), to: today, preset: "90d" };
    case "year":
      return { from: `${y}-01-01`, to: today, preset: "year" };
    case "custom":
      return {
        from: fromParam && /^\d{4}-\d{2}-\d{2}$/.test(fromParam) ? fromParam : `${y}-${m}-01`,
        to: toParam && /^\d{4}-\d{2}-\d{2}$/.test(toParam) ? toParam : today,
        preset: "custom",
      };
    case "month":
    default:
      return { from: `${y}-${m}-01`, to: today, preset: "month" };
  }
}

export function sanitizeDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export function formatPhoneLink(phone: string | null | undefined): string {
  const digits = sanitizeDigits(phone ?? "");
  if (!digits) return "";
  return digits.startsWith("55") ? digits : `55${digits}`;
}

export function maskCpf(value: string): string {
  const d = sanitizeDigits(value).slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

export function maskPhone(value: string): string {
  const d = sanitizeDigits(value).slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  DINHEIRO: "Dinheiro",
  PIX: "PIX",
  DEBITO: "Cartão de débito",
  CREDITO: "Cartão de crédito",
  TRANSFERENCIA: "Transferência",
  PARCELAMENTO: "Parcelamento",
  OUTROS: "Outros",
};

export const PRODUCT_CATEGORY_LABELS: Record<string, string> = {
  ARMACOES: "Armações",
  LENTES: "Lentes",
  OCULOS_SOL: "Óculos de sol",
  ACESSORIOS: "Acessórios",
  OUTROS: "Outros",
};

export const INCOME_CATEGORIES = [
  "Venda de óculos",
  "Venda de lentes",
  "Venda de armações",
  "Serviços",
  "Recebimentos de parcelas",
  "Outras receitas",
] as const;

export const EXPENSE_CATEGORIES = [
  "Compra de mercadorias",
  "Pagamento de fornecedores",
  "Aluguel",
  "Energia",
  "Água",
  "Funcionários",
  "Manutenção",
  "Despesas diversas",
] as const;

export const DELIVERY_STATUS_LABELS: Record<string, string> = {
  EM_PRODUCAO: "Em produção / montagem",
  PRONTO: "Pronto para retirada",
  ENTREGUE: "Entregue ao cliente",
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PAID: "Recebida integralmente",
  PARTIAL: "Recebida parcialmente",
  PENDING: "Pendente",
  CANCELLED: "Cancelada",
};
