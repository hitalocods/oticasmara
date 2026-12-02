// Service worker mínimo (v2) para permitir instalar o app (PWA).
// Não intercepta navegações nem faz respondWith(fetch) para evitar falha em
// redirecionamentos (/ -> /login) no Safari/iPadOS e tablets.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Deixa o navegador tratar todas as requisições nativamente (sem cache de dados).
});
