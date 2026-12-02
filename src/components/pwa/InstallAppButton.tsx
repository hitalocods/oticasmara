"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Share, SquarePlus, X, MoreVertical } from "lucide-react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIOS() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) // iPad com iPadOS
  );
}

export function InstallAppButton({ variant = "header" }: { variant?: "header" | "full" }) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(true); // começa oculto até checar no cliente
  const [ios, setIos] = useState(false);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    setInstalled(isStandalone());
    setIos(isIOS());

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {});
    }

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) return null;

  async function handleClick() {
    if (deferred) {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      if (choice.outcome === "accepted") setInstalled(true);
      setDeferred(null);
      return;
    }
    setHelp(true);
  }

  return (
    <>
      {variant === "header" ? (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-marra-border bg-white px-3 text-xs font-medium text-marra-wine-dark transition-colors hover:bg-marra-wine-soft"
          aria-label="Instalar app"
          title="Instalar app no celular, tablet ou computador"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Instalar app</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-marra-border bg-white px-4 py-2.5 text-sm font-medium text-marra-wine-dark transition-colors hover:bg-marra-wine-soft"
        >
          <Download className="h-4 w-4" />
          Instalar app
        </button>
      )}

      {help &&
        createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto p-4"
          style={{
            paddingTop: "max(1rem, env(safe-area-inset-top))",
            paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
          }}
          role="dialog"
          aria-modal="true"
        >
          <div className="fixed inset-0 bg-marra-text/40" onClick={() => setHelp(false)} />
          <div className="relative z-10 my-auto max-h-full w-full max-w-sm overflow-y-auto rounded-2xl border border-marra-border bg-white p-5 shadow-popover">
            <button
              type="button"
              onClick={() => setHelp(false)}
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg text-marra-muted hover:bg-marra-wine-soft"
              aria-label="Fechar"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mb-4 flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icons/icon-192.png" alt="" className="h-11 w-11 rounded-xl" />
              <div>
                <p className="text-sm font-semibold text-marra-text">Instalar Ótica Marra</p>
                <p className="text-xs text-marra-muted">Abre em tela cheia, como um aplicativo.</p>
              </div>
            </div>

            {ios ? (
              <ol className="space-y-3 text-sm text-marra-text">
                <li className="flex items-start gap-2">
                  <Share className="mt-0.5 h-4 w-4 shrink-0 text-marra-wine" />
                  <span>
                    No <b>Safari</b>, toque no botão <b>Compartilhar</b> (barra de baixo ou topo).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <SquarePlus className="mt-0.5 h-4 w-4 shrink-0 text-marra-wine" />
                  <span>
                    Escolha <b>Adicionar à Tela de Início</b> e toque em <b>Adicionar</b>.
                  </span>
                </li>
                <li className="text-xs text-marra-muted">
                  No iPhone/iPad a instalação só funciona pelo Safari.
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-sm text-marra-text">
                <li className="flex items-start gap-2">
                  <MoreVertical className="mt-0.5 h-4 w-4 shrink-0 text-marra-wine" />
                  <span>
                    Abra o menu do navegador (<b>⋮</b> no Chrome/Edge).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Download className="mt-0.5 h-4 w-4 shrink-0 text-marra-wine" />
                  <span>
                    Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.
                  </span>
                </li>
                <li className="text-xs text-marra-muted">
                  Se a opção não aparecer, recarregue a página e tente de novo (precisa estar em
                  HTTPS, como na Vercel).
                </li>
              </ol>
            )}
          </div>
        </div>,
          document.body
        )}
    </>
  );
}
