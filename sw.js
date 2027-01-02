/* ============================================================
   SCP — Service Worker
   Serve dois propósitos:
     1. Torna o app instalável (o navegador exige um service worker
        com um manipulador de fetch para oferecer o botão Instalar).
     2. Guarda os arquivos do app em cache, para abrir rápido e
        continuar abrindo mesmo com internet ruim.
   Os DADOS nunca ficam aqui: eles vêm sempre do Supabase, pela rede.
   ============================================================ */

var CACHE = "scp-v28";
var ARQUIVOS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icone-192.png",
  "icone-512.png",
  "apple-touch-icon.png",
  "favicon-32.png"
];

self.addEventListener("install", function(ev){
  ev.waitUntil(
    caches.open(CACHE).then(function(c){
      // addAll falha inteiro se um arquivo faltar: faz um por um
      return Promise.all(ARQUIVOS.map(function(a){
        return c.add(a).catch(function(){ /* segue sem esse arquivo */ });
      }));
    }).then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function(ev){
  ev.waitUntil(
    caches.keys().then(function(nomes){
      return Promise.all(nomes.map(function(n){
        if (n !== CACHE) return caches.delete(n);
      }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function(ev){
  var req = ev.request;

  // só mexe em GET do próprio site
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // navegação (abrir o app): tenta rede, cai para o cache se falhar
  if (req.mode === "navigate"){
    ev.respondWith(
      fetch(req).then(function(r){
        var copia = r.clone();
        caches.open(CACHE).then(function(c){ c.put("index.html", copia); });
        return r;
      }).catch(function(){
        return caches.match("index.html").then(function(r){
          return r || caches.match("./");
        });
      })
    );
    return;
  }

  // demais arquivos do app: cache primeiro, rede depois
  ev.respondWith(
    caches.match(req).then(function(cacheado){
      if (cacheado) return cacheado;
      return fetch(req).then(function(r){
        if (r && r.status === 200){
          var copia = r.clone();
          caches.open(CACHE).then(function(c){ c.put(req, copia); });
        }
        return r;
      }).catch(function(){ return cacheado; });
    })
  );
});
