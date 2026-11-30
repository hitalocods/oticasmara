"use client";

import React, { useEffect } from "react";
import { Loader2, X, Calendar } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PeriodPreset } from "@/lib/format";

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-marra-border bg-white shadow-card",
        className
      )}
    >
      {children}
    </div>
  );
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  className,
  disabled,
  type = "button",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}) {
  const variants = {
    primary:
      "bg-marra-wine-dark text-white hover:bg-marra-wine focus-visible:ring-marra-wine-light border border-transparent",
    secondary:
      "bg-white text-marra-text border border-marra-border-strong hover:bg-marra-wine-soft/50 hover:border-marra-wine-light",
    ghost:
      "bg-transparent text-marra-muted hover:bg-marra-wine-soft/60 hover:text-marra-wine-dark border border-transparent",
    danger:
      "bg-red-700 text-white hover:bg-red-800 border border-transparent",
  };

  const sizes = {
    sm: "min-h-[36px] h-9 px-3 text-xs rounded-lg gap-1.5",
    md: "min-h-[42px] h-10 px-4 text-sm rounded-xl gap-2",
    lg: "min-h-[46px] h-11 px-5 text-sm rounded-xl gap-2",
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center font-medium transition-colors focus:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-55",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Badge({
  children,
  tone = "wine",
  className,
}: {
  children: React.ReactNode;
  tone?: "wine" | "neutral" | "success" | "warning" | "danger";
  className?: string;
}) {
  const tones = {
    wine: "bg-marra-wine-soft text-marra-wine-dark border-marra-wine-light/60",
    neutral: "bg-marra-bg text-marra-muted border-marra-border",
    success: "bg-emerald-50 text-emerald-800 border-emerald-200/80",
    warning: "bg-amber-50 text-amber-800 border-amber-200/80",
    danger: "bg-red-50 text-red-800 border-red-200/80",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function FieldLabel({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-marra-text">
        {label}
        {required && <span className="ml-0.5 text-marra-wine-dark">*</span>}
      </label>
      {children}
      {hint && <p className="text-[11px] text-marra-muted">{hint}</p>}
    </div>
  );
}

export const inputBaseClass =
  "w-full rounded-xl border border-marra-border-strong bg-white px-3 py-2 text-sm text-marra-text placeholder:text-marra-muted/60 focus:border-marra-wine focus:outline-none focus:ring-2 focus:ring-marra-wine-soft transition-colors";

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(inputBaseClass, "h-11 sm:h-10", className)} {...props} />;
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(inputBaseClass, "h-11 sm:h-10", className)} {...props}>
      {children}
    </select>
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(inputBaseClass, "min-h-[84px] py-2.5", className)}
      {...props}
    />
  );
}

export function CurrencyInput({
  valueCents,
  onChangeCents,
  placeholder = "R$ 0,00",
  className,
  disabled,
}: {
  valueCents: number;
  onChangeCents: (cents: number) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}) {
  const formatted = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format((valueCents || 0) / 100);

  return (
    <input
      type="text"
      inputMode="numeric"
      disabled={disabled}
      value={formatted}
      placeholder={placeholder}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "");
        const cents = Number.parseInt(digits || "0", 10);
        onChangeCents(Number.isNaN(cents) ? 0 : cents);
      }}
      className={cn(inputBaseClass, "h-11 sm:h-10 tabular-nums", className)}
    />
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = "max-w-lg",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-marra-text/40 p-4 backdrop-blur-[2px]">
      <div
        className={cn(
          "relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-2xl border border-marra-border bg-white shadow-popover",
          maxWidth
        )}
      >
        <div className="flex items-start justify-between border-b border-marra-border px-5 py-4">
          <div>
            <h3 className="text-base font-semibold text-marra-text">{title}</h3>
            {subtitle && (
              <p className="mt-0.5 text-xs text-marra-muted">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-marra-muted hover:bg-marra-wine-soft hover:text-marra-wine-dark"
            aria-label="Fechar janela"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirmar",
  danger = true,
  loading = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <p className="text-sm leading-relaxed text-marra-muted">{description}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          Cancelar
        </Button>
        <Button
          variant={danger ? "danger" : "primary"}
          onClick={onConfirm}
          loading={loading}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-marra-border-strong bg-white px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-marra-wine-soft text-marra-wine-dark">
        {icon}
      </div>
      <h4 className="text-sm font-semibold text-marra-text">{title}</h4>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-marra-muted">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-marra-text">
          {title}
        </h1>
        {description && (
          <p className="mt-0.5 text-sm text-marra-muted">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const PERIOD_OPTIONS: Array<{ value: PeriodPreset; label: string }> = [
  { value: "today", label: "Hoje" },
  { value: "month", label: "Este mês" },
  { value: "30d", label: "Últimos 30 dias" },
  { value: "90d", label: "Últimos 90 dias" },
  { value: "year", label: "Este ano" },
  { value: "custom", label: "Personalizar período" },
];

export function PeriodFilterBar({
  preset,
  from,
  to,
  onChangePreset,
  onChangeCustomRange,
}: {
  preset: PeriodPreset;
  from: string;
  to: string;
  onChangePreset: (p: PeriodPreset) => void;
  onChangeCustomRange: (from: string, to: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 sm:flex-wrap">
        {PERIOD_OPTIONS.map((opt) => {
          const active = preset === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChangePreset(opt.value)}
              className={cn(
                "inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full border px-3.5 py-2 sm:py-1.5 text-xs font-medium transition-colors",
                active
                  ? "border-marra-wine-light bg-marra-wine-soft text-marra-wine-dark"
                  : "border-marra-border bg-white text-marra-muted hover:border-marra-wine-light hover:text-marra-text"
              )}
            >
              {opt.value === "custom" && <Calendar className="h-3.5 w-3.5" />}
              {opt.label}
            </button>
          );
        })}
      </div>

      {preset === "custom" && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-marra-border bg-white px-3 py-1.5">
          <span className="text-xs text-marra-muted">De</span>
          <input
            type="date"
            value={from}
            onChange={(e) => onChangeCustomRange(e.target.value, to)}
            className="text-xs text-marra-text focus:outline-none"
          />
          <span className="text-xs text-marra-muted">até</span>
          <input
            type="date"
            value={to}
            onChange={(e) => onChangeCustomRange(from, e.target.value)}
            className="text-xs text-marra-text focus:outline-none"
          />
        </div>
      )}
    </div>
  );
}

export function LoadingBlock({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3 rounded-2xl border border-marra-border bg-white p-5">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-10 animate-pulse rounded-xl bg-marra-wine-soft/45"
        />
      ))}
    </div>
  );
}
