// Service worker do app Estudos: cache-first para assets do app e arquivos versionados (?v=<hash>),
// network-first para páginas, cursos.json, catalogo.json e APIs.
const PREFIXO = "estudos-v";
const VERSAO = `${PREFIXO}1`;

const ARQUIVOS_INICIAIS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./favicon.svg",
  "./icones/icone-192.png",
  "./icones/icone-512.png",
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(caches.open(VERSAO).then((cache) => cache.addAll(ARQUIVOS_INICIAIS)));
  self.skipWaiting();
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches.keys().then((nomes) => Promise.all(nomes.filter((nome) => nome.startsWith(PREFIXO) && nome !== VERSAO).map((nome) => caches.delete(nome))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (evento) => {
  const requisicao = evento.request;
  if (requisicao.method !== "GET") return;

  const url = new URL(requisicao.url);
  const doApp = url.origin === self.location.origin && url.pathname.startsWith(new URL(self.registration.scope).pathname);

  if (requisicao.mode === "navigate") {
    evento.respondWith(redePrimeiro(requisicao, "./index.html"));
  } else if (doApp) {
    evento.respondWith(cachePrimeiro(requisicao));
  } else if (url.pathname.startsWith("/estudos-conteudo/") && /^[0-9a-f]{12}$/.test(url.searchParams.get("v") ?? "")) {
    evento.respondWith(arquivoVersionado(evento, url.searchParams.get("v")));
  } else {
    evento.respondWith(redePrimeiro(requisicao));
  }
});

async function redePrimeiro(requisicao, reserva) {
  const cache = await caches.open(VERSAO);
  try {
    const resposta = await fetch(requisicao);
    if (resposta.ok) cache.put(requisicao, resposta.clone());
    return resposta;
  } catch (erro) {
    const salva =
      (await cache.match(requisicao)) ||
      (await cache.match(requisicao, { ignoreSearch: true })) ||
      (reserva && (await cache.match(reserva)));
    if (salva) return salva;
    throw erro;
  }
}

async function cachePrimeiro(requisicao) {
  const cache = await caches.open(VERSAO);
  const salva = await cache.match(requisicao);
  if (salva) return salva;
  const resposta = await fetch(requisicao);
  if (resposta.ok) cache.put(requisicao, resposta.clone());
  return resposta;
}

async function arquivoVersionado(evento, hash) {
  const { request } = evento;
  const cache = await caches.open(VERSAO);
  const salva = await cache.match(request);
  if (salva) return salva;
  try {
    const resposta = await fetch(request);
    if (resposta.ok) evento.waitUntil(guardarArquivo(cache, request, resposta.clone(), hash).catch(() => {}));
    return resposta;
  } catch (erro) {
    const anterior = await cache.match(request, { ignoreSearch: true });
    if (anterior) return anterior;
    throw erro;
  }
}

async function guardarArquivo(cache, requisicao, resposta, hash) {
  const resumo = await crypto.subtle.digest("SHA-256", await resposta.clone().arrayBuffer());
  const hex = [...new Uint8Array(resumo)].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (!hex.startsWith(hash)) return;
  await cache.delete(requisicao, { ignoreSearch: true });
  await cache.put(requisicao, resposta);
}
