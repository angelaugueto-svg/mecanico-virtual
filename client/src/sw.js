// Service worker mínimo: permite instalar el Mecánico Virtual como aplicación.
// No guarda respuestas de la API; todo pasa directo a la red.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
