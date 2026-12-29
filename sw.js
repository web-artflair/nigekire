/* 一度見た町の地図・道・避難場所を、電波がなくても出せるようにする */
const APP = 'app-v1', MAP = 'map-v1';
const HOSTS = /^(cyberjapandata\.gsi\.go\.jp|disaportaldata\.gsi\.go\.jp|fonts\.googleapis\.com|fonts\.gstatic\.com)$/;
self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(['./', 'manifest.webmanifest', 'icon.png', 'icon-192.png', 'icon-180.png'])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== APP && n !== MAP).map(n => caches.delete(n)))).then(() => self.clients.claim())));
const late = ms => new Promise((_, no) => setTimeout(no, ms, new Error('late')));
/* 新しいものを先に見て、だめなら しまってあるものを出す */
async function fresh(cache, key, req, ms) {
  const c = await caches.open(cache), net = fetch(req).then(r => { if (r.ok) c.put(key, r.clone()); return r; });
  net.catch(() => {});
  try { return await Promise.race([net, late(ms)]); } catch { return (await c.match(key)) || net; }
}
async function kept(url) {
  const c = await caches.open(MAP), hit = await c.match(url);
  if (hit) return hit;
  const r = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (r.ok || r.status === 404) { try { await c.put(url, r.clone()); } catch { /* いっぱいのときは しまわない */ } }
  return r;
}
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET') return;
  if (u.origin === location.origin) { if (q.mode === 'navigate') e.respondWith(fresh(APP, './', q, 4000)); else e.respondWith(fresh(APP, q.url, q, 4000)); return; }
  if (!HOSTS.test(u.hostname)) return;
  e.respondWith(/\/skhb\d+\//.test(u.pathname) ? fresh(MAP, q.url, new Request(q.url, { mode: 'cors', credentials: 'omit' }), 5000) : kept(q.url));
});
