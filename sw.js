/* ============================================================
   SCP — Service Worker  (cache scp-v24)
   Serve dois propósitos:
     1. Torna o app instalável (o navegador exige um service worker
        com um manipulador de fetch para oferecer o botão Instalar).
     2. Abre rápido e continua abrindo com internet ruim.

   REGRA DE SEGURANÇA (camada 3): o HTML e o JS do app são
   REDE PRIMEIRO. Cache primeiro prende o usuário numa versão velha,
   e uma versão velha pode ter falha de segurança já corrigida.
   O cache só assume quando a rede falha (app offline).

   Os DADOS nunca ficam aqui: vêm sempre do Supabase, pela rede.
   Este service worker NÃO guarda nenhuma resposta da API.
   ============================================================ */

var CACHE = "scp-v24";
var ESSENCIAIS = [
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
      return Promise.all(ESSENCIAIS.map(function(a){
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
  if (url.origin !== self.location.origin) return;   // Supabase fica de fora

  // navegação e arquivos do app: REDE PRIMEIRO, cache só se falhar
  ev.respondWith(
    fetch(req).then(function(r){
      if (r && r.status === 200){
        var copia = r.clone();
        var chave = (req.mode === "navigate") ? "index.html" : req;
        caches.open(CACHE).then(function(c){ c.put(chave, copia); }).catch(function(){});
      }
      return r;
    }).catch(function(){
      return caches.match(req.mode === "navigate" ? "index.html" : req)
        .then(function(r){ return r || caches.match("index.html"); });
    })
  );
});
