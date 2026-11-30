import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  attachSessionCookie,
  checkLoginRateLimit,
  clearLoginRateLimit,
  createSession,
  getRequestMeta,
  isPasswordConfigured,
  logAuthEvent,
  recordFailedLoginAttempt,
  verifyPassword,
} from "@/lib/auth";

const loginSchema = z.object({
  password: z.string().min(1, "Informe a senha de acesso."),
});

function buildErrorResponse(
  req: NextRequest,
  isFormPost: boolean,
  message: string,
  status: number
) {
  if (isFormPost) {
    const url = new URL("/login", req.url);
    url.searchParams.set("error", message);
    return NextResponse.redirect(url, 303);
  }
  return NextResponse.json({ error: message }, { status });
}

export async function POST(req: NextRequest) {
  const contentType = (req.headers.get("content-type") || "").toLowerCase();
  const isFormPost =
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data");

  try {
    if (!isPasswordConfigured()) {
      return buildErrorResponse(
        req,
        isFormPost,
        "Senha de acesso não configurada no servidor (APP_PASSWORD ou APP_PASSWORD_HASH).",
        500
      );
    }

    const meta = getRequestMeta(req);
    const rate = checkLoginRateLimit(meta.ipAddress);
    if (!rate.allowed) {
      return buildErrorResponse(
        req,
        isFormPost,
        `Muitas tentativas de acesso. Aguarde ${rate.retryAfterSec}s e tente novamente.`,
        429
      );
    }

    let rawPassword = "";
    if (isFormPost) {
      const formData = await req.formData().catch(() => null);
      rawPassword = String(formData?.get("password") ?? "");
    } else {
      const body = await req.json().catch(() => null);
      rawPassword = typeof body?.password === "string" ? body.password : "";
    }

    const parsed = loginSchema.safeParse({ password: rawPassword });
    if (!parsed.success) {
      return buildErrorResponse(
        req,
        isFormPost,
        parsed.error.errors[0]?.message || "Informe a senha.",
        400
      );
    }

    const valid = verifyPassword(parsed.data.password);
    if (!valid) {
      recordFailedLoginAttempt(meta.ipAddress);
      await logAuthEvent("LOGIN_FAILED", meta);
      return buildErrorResponse(
        req,
        isFormPost,
        "Senha incorreta. Verifique e tente novamente.",
        401
      );
    }

    clearLoginRateLimit(meta.ipAddress);
    const { token, expiresAt } = await createSession(req);

    const response = isFormPost
      ? NextResponse.redirect(new URL("/", req.url), 303)
      : NextResponse.json({ ok: true });

    attachSessionCookie(response, token, expiresAt, req);
    return response;
  } catch (err) {
    console.error("[Auth Login Error]", err);
    return buildErrorResponse(
      req,
      isFormPost,
      "Não foi possível autenticar no momento.",
      500
    );
  }
}
