// 우리 강아지 앱 설치용 서비스 워커: 저장해 둔 앱을 바로 열고, 그 사이 새 버전이 있는지 확인해 받아 둠
const C = 'mydog-v1';
let U = Promise.resolve(false);
const tag = r => r && (r.headers.get('etag') || r.headers.get('last-modified'));
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
// 인터넷에서 받아 저장. 저장해 둔 것과 다르면 true
async function get(req, old) {
  const r = await fetch(req, { cache: 'no-cache' });
  if (r.ok) { const c = await caches.open(C); await c.put(req, r.clone()); }
  return { r, fresh: !!old && r.ok && tag(r) !== tag(old) };
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    const run = (async () => {
      const old = await caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).catch(() => null);
      const n = get(new Request(u.origin + u.pathname), old);
      U = n.then(x => x.fresh).catch(() => false);
      return { old, n };
    })();
    e.respondWith(run.then(async x => x.old || (await x.n).r));
    e.waitUntil(run.then(() => U));
    return;
  }
  e.respondWith(get(e.request).then(x => x.r).catch(() => caches.match(e.request)));
});
self.addEventListener('message', e => {
  if (e.data === 'upd') e.waitUntil(U.then(n => n && e.source.postMessage('new')));
});
