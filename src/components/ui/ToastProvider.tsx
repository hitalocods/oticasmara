"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastVariant = "success" | "error" | "info";

type ToastItem = {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
};

type ToastContextValue = {
  toast: (opts: {
    title: string;
    description?: string;
    variant?: ToastVariant;
  }) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const remove = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    ({
      title,
      description,
      variant = "success",
    }: {
      title: string;
      description?: string;
      variant?: ToastVariant;
    }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setItems((prev) => [...prev, { id, title, description, variant }]);
      setTimeout(() => remove(id), 4500);
    },
    [remove]
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="no-print fixed bottom-4 right-4 z-[100] flex max-w-sm flex-col gap-2">
        {items.map((item) => (
          <div
            key={item.id}
            className={cn(
              "flex items-start gap-3 rounded-xl border bg-white p-3.5 shadow-popover transition-all",
              item.variant === "error"
                ? "border-red-200"
                : item.variant === "info"
                  ? "border-marra-border-strong"
                  : "border-marra-wine-light"
            )}
          >
            {item.variant === "error" ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
            ) : item.variant === "info" ? (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-marra-wine" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-marra-wine-dark" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-marra-text">{item.title}</p>
              {item.description && (
                <p className="mt-0.5 text-xs text-marra-muted">
                  {item.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => remove(item.id)}
              className="rounded-md p-0.5 text-marra-muted hover:bg-marra-wine-soft hover:text-marra-wine-dark"
              aria-label="Fechar notificação"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast deve ser utilizado dentro de ToastProvider.");
  }
  return ctx;
}
