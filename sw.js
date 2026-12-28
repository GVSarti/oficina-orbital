// Gerado na build por vite.config.ts. Guarda todos os arquivos do jogo para uso 100% offline.
const VERSAO = 'b866462bb9d2';
const ARQUIVOS = [["icone-180.png","38b46098b58047887369a3ba5509a229b9278ee51932588798bf27ddcfee11ad"],["icone-192.png","d78268ce24ae6d0f6b95a431f5faaf3f437515a9be12d9e12db1cc96b8bd11db"],["icone-512.png","5cf34721141e9bcfcbfd40b376fa9f52d4e1179750a81ba973255d02f7300d12"],["icone-mascara-512.png","32e4024e9cae4c2f315d841ad6a69e3fb679f7139ada5ffb18e09ed5e66126ae"],["index.html","33d5757979416c8675d2c7f99be70b1081d8c3473d172c4e377373f3bfbe6b89"],["licencas.txt","814a0b1a9acafb20668cd3ad91b853e6b3a7629dc79045232fe18ee2d9da5761"],["manifest.json","8e6f2c5a024f1085c6d8814ac96df674409207e8d4a8db4db9e8e0cc50ad456a"]]; // [caminho, sha256]
const PREFIXO = 'oficina-orbital-', CACHE = PREFIXO + VERSAO;
const url = c => new URL(c, self.registration.scope).href;

async function avisar(m) { for (const c of await self.clients.matchAll({ includeUncontrolled: true, type: 'window' })) c.postMessage(m); }
async function baixar(cache, [caminho, soma]) {
  // o parâmetro evita receber uma cópia antiga do servidor; o hash confirma o conteúdo
  const r = await fetch(url(caminho) + '?v=' + soma.slice(0, 12), { cache: 'reload' });
  if (!r.ok) throw new Error(caminho + ': HTTP ' + r.status);
  const corpo = await r.arrayBuffer(), h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', corpo))].map(b => b.toString(16).padStart(2, '0')).join('');
  if (h !== soma) throw new Error(caminho + ': conteúdo diferente do esperado');
  await cache.put(url(caminho), new Response(corpo, { headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream' } }));
}
async function completar() {
  const cache = await caches.open(CACHE), total = ARQUIVOS.length; let n = 0;
  const fila = [];
  for (const a of ARQUIVOS) if (await cache.match(url(a[0]))) n++; else fila.push(a);
  await avisar({ tipo: 'progresso', n, total });
  let erro = null; // um arquivo com problema não impede os outros; a falha só é avisada no fim
  const lado = async () => { for (let a; (a = fila.shift());) { try { await baixar(cache, a); await avisar({ tipo: 'progresso', n: ++n, total }); } catch (e) { erro = e; } } };
  await Promise.all([lado(), lado(), lado(), lado()]);
  if (erro) { await avisar({ tipo: 'falha', n, total }); throw erro; }
}
async function estado() {
  const cache = await caches.open(CACHE); let n = 0;
  for (const a of ARQUIVOS) if (await cache.match(url(a[0]))) n++;
  return { tipo: 'estado', ok: n === ARQUIVOS.length, n, total: ARQUIVOS.length };
}

self.addEventListener('install', e => e.waitUntil(completar()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PREFIXO) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => {
  const t = e.data && e.data.tipo;
  if (t === 'atualizar') self.skipWaiting();
  if (t === 'verificar') e.waitUntil((async () => {
    let s = await estado();
    if (!s.ok) { try { await completar(); } catch { /* sem rede: informa o que falta */ } s = await estado(); }
    e.source.postMessage(s);
  })());
});
self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET' || !q.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const r = q.mode === 'navigate' ? await cache.match(url('index.html')) : await cache.match(q, { ignoreSearch: true });
    return r || fetch(q);
  })());
});
