/* Service worker: deixa o sistema instalável e abre a "casca" mesmo sem internet.
   Os dados vêm sempre do Supabase (não são guardados aqui). Arquivos do próprio site:
   rede primeiro, para as atualizações chegarem logo; cache só se a rede falhar. */
const CACHE = "gv-v2";
const CASCA = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/styles.css",
  "js/config.js",
  "js/logic.js",
  "js/utils.js",
  "js/paginacao.js",
  "js/data.js",
  "js/dashboard.js",
  "js/gerentes.js",
  "js/visitas.js",
  "js/ficha.js",
  "js/relatorios.js",
  "js/app.js",
  "js/auth.js",
  "assets/logo.svg",
  "assets/favicon.svg",
  "assets/favicon-32.png",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/icon-maskable-512.png",
  "assets/apple-touch-icon.png",
  "favicon.ico"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CASCA)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if(req.method !== "GET" || new URL(req.url).origin !== location.origin) return; // não interfere no Supabase nem nas bibliotecas externas
  e.respondWith(
    fetch(req).then(res => { if(res.ok){ const copia = res.clone(); caches.open(CACHE).then(c => c.put(req, copia)); } return res; })
      .catch(() => caches.match(req).then(r => r || caches.match("index.html")))
  );
});
