// Service worker mínimo para permitir instalar o app (PWA).
// Não guarda dados em cache: informações de clientes/receitas sempre vêm do servidor.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(fetch(event.request));
});
