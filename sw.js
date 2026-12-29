// Moxi: the page is kept on the phone. At each open the site is asked only whether it changed (a tiny request):
// no change opens the kept copy at once; a new version is downloaded then (with the loading ring) and kept.
// Offline, or when the site does not answer within 4 s, the kept copy opens. The parts (pictures) and the test recordings
// are kept, and let go, by the app itself: left alone here.
const C = 'moxi-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  const c = await caches.open(C);
  for(const k of await caches.keys()) if(/^(ollie|moxi)-/.test(k) && k !== C){   // the copy kept under the app's earlier name (Ollie): taken over, so it opens offline all the same
    const old = await caches.open(k), key = new URL('./', location).href, page = await old.match(key);
    if(page && !await c.match(key)) await c.put(key, page);
    await caches.delete(k);
  }   // copies of the parts kept here by an earlier version: handed to the app (which drops the old ones)
  const own = await caches.open('tocfl-parts');
  for(const r of await c.keys()) if(new URL(r.url).pathname.includes('/parts/')){ if(!await own.match(r)) await own.put(r, await c.match(r)); await c.delete(r); }
  await self.clients.claim();
})()));
const keep = (key, res, e) => { if(res.ok){ const c = res.clone(); e.waitUntil(caches.open(C).then(x => x.put(key, c)).catch(() => {})); } return res; };   // the browser waits until it is stored
async function page(e){
  const r = e.request;
  const key = new URL('./', location).href, kept = await caches.match(key);
  if(!kept) return keep(key, await fetch(r), e);
  const h = {}, tag = kept.headers.get('ETag'), mod = kept.headers.get('Last-Modified');
  if(tag) h['If-None-Match'] = tag;
  if(mod) h['If-Modified-Since'] = mod;
  try{
    const res = await Promise.race([fetch(key, {headers: h, cache: 'no-store'}), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 4000))]);
    return res.status === 200 ? keep(key, res, e) : kept;   // 304: not changed
  }catch(x){ return kept; }
}
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if(r.method !== 'GET' || u.origin !== location.origin || /\/(audio|parts)\//.test(u.pathname)) return;
  if(r.mode === 'navigate'){ e.respondWith(page(e)); return; }
  if(u.pathname.endsWith('.webmanifest')){ e.respondWith(fetch(r).then(res => keep(r, res, e)).catch(() => caches.match(r, {ignoreSearch: true}).then(k => k || Response.error()))); return; }   // the app's name and icons: always the newest
  e.respondWith(caches.match(r, {ignoreSearch: true}).then(kept => kept || fetch(r).then(res => keep(r, res, e))));
});
