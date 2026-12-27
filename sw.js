// Ollie: the page is kept on the phone. At each open the site is asked only whether it changed (a tiny request):
// no change opens the kept copy at once; a new version is downloaded then (with the loading ring) and kept.
// Offline, or when the site does not answer within 4 s, or the new version stops coming for 8 s, the kept copy opens. The parts (pictures) and the test recordings
// are kept, and let go, by the app itself: left alone here.
const C = 'ollie-v3';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for(const k of await caches.keys()) if(k.startsWith('ollie-') && k !== C) await caches.delete(k);
  const c = await caches.open(C);   // copies of the parts kept here by an earlier version: handed to the app (which drops the old ones)
  const own = await caches.open('tocfl-parts');
  for(const r of await c.keys()) if(new URL(r.url).pathname.includes('/parts/')){ if(!await own.match(r)) await own.put(r, await c.match(r)); await c.delete(r); }
  await self.clients.claim();
})()));
const keep = (key, res) => { if(res.ok){ const c = res.clone(); caches.open(C).then(x => x.put(key, c)); } return res; };
async function page(e){
  const r = e.request;
  const key = new URL('./', location).href, kept = await caches.match(key);
  if(!kept) return keep(key, await fetch(r));
  const h = {}, tag = kept.headers.get('ETag'), mod = kept.headers.get('Last-Modified');
  if(tag) h['If-None-Match'] = tag;
  if(mod) h['If-Modified-Since'] = mod;
  if(new URL(r.url).searchParams.has('kept')){   // the page asked for the kept copy (the new one had stopped half-way): that one now, the new one behind it
    e.waitUntil(fetch(key, {headers: h, cache: 'no-store'}).then(async res => { if(res.status === 200) await (await caches.open(C)).put(key, res); }).catch(() => {}));
    return kept;
  }
  try{
    const res = await Promise.race([fetch(key, {headers: h, cache: 'no-store'}), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 4000))]);
    return res.status === 200 ? keep(key, res) : kept;   // 304: not changed
  }catch(e){ return kept; }
}
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if(r.method !== 'GET' || u.origin !== location.origin || /\/(audio|parts)\//.test(u.pathname)) return;
  if(r.mode === 'navigate'){ e.respondWith(page(e)); return; }
  e.respondWith(caches.match(r, {ignoreSearch: true}).then(kept => kept || fetch(r).then(res => keep(r, res))));
});
