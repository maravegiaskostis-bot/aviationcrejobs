// Logbook app: keeps the logbook page usable to open when the signal is poor.
// Flights themselves always come live from the database.
const CACHE = 'logbook-v1';
const SHELL = ['/logbook.html', '/supabase-config.js', '/icon-192.png', '/logbook-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate' || SHELL.includes(new URL(r.url).pathname)) {
    e.respondWith(fetch(r).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r.mode === 'navigate' ? '/logbook.html' : r, copy)); } return res; })
      .catch(() => caches.match(r.mode === 'navigate' ? '/logbook.html' : r)));
  }
});
