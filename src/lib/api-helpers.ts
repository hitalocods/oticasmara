import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { UnauthorizedError } from "@/lib/auth";

export function handleApiError(err: unknown) {
  if (err instanceof UnauthorizedError) {
    return NextResponse.json({ error: err.message }, { status: 401 });
  }
  if (err instanceof ZodError) {
    const first = err.errors[0];
    return NextResponse.json(
      {
        error: first?.message || "Dados inválidos enviados na requisição.",
        details: err.errors,
      },
      { status: 400 }
    );
  }
  if (err instanceof ApiBusinessError) {
    return NextResponse.json(
      { error: err.message, code: err.code, meta: err.meta },
      { status: err.status }
    );
  }
  console.error("[API Error]", err);
  const message =
    err instanceof Error ? err.message : "Erro interno no servidor.";
  return NextResponse.json({ error: message }, { status: 500 });
}

export class ApiBusinessError extends Error {
  status: number;
  code?: string;
  meta?: unknown;

  constructor(message: string, status = 400, code?: string, meta?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.meta = meta;
  }
}

export function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );
}
