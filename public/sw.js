// Service Worker oficial da Adega da Vila (PWA instalável + notificações de entrega em segundo plano)
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Handler fetch network-first habilita o evento nativo `beforeinstallprompt` (instalação com 1 toque no Android/Chrome)
self.addEventListener("fetch", () => {
  // Pass-through para a rede sem cachear respostas dinâmicas de pagamento/estoque
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow("/");
      return undefined;
    }),
  );
});


