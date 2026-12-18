/* Espace Soned Afrique — Développé par Mamadou Fall. Met en cache uniquement les fichiers du site (jamais les pointages). */
const CACHE = 'espace-soned-17-1';
const FILES = ['./', 'index.html', 'style.css', 'script.js', 'admin.js', 'qr.js', 'logo.js', 'i18n.js', 'lib/jsQR.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/dev.png'];

// Met chaque fichier en cache séparément (jamais tous ensemble) : sur une connexion instable,
// un seul fichier qui échoue à charger ne doit jamais empêcher la mise en cache de tous les autres
// (contrairement à cache.addAll, qui annule tout si un seul fichier rate).
async function cacheOneWithRetry(cache, url, tries) {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url, { cache: 'no-store' }); if (r && r.ok) { await cache.put(url, r); return true; } }
    catch (e) { /* on retente */ }
    if (i < tries - 1) await new Promise(r => setTimeout(r, 400 * (i + 1)));
  }
  return false;
}
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => cacheOneWithRetry(c, f, 3)))));
  self.skipWaiting();
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;        // le script Google passe toujours par le réseau
  // Fichiers du site (js/css/lib/icônes) : on sert le cache tout de suite s'il existe (rapide, fiable même
  // sur réseau instable), et on rafraîchit le cache en arrière-plan sans bloquer l'affichage.
  // La page index.html, elle, reste réseau d'abord pour recevoir les mises à jour dès que possible.
  const isHtmlNav = e.request.mode === 'navigate' || u.pathname.endsWith('/index.html') || u.pathname === '/' || u.pathname.endsWith('/');
  if (isHtmlNav) {
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
    return;
  }
  e.respondWith(
    caches.match(e.request).then(cached => {
      const refresh = fetch(e.request).then(r => { if (r && r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; }).catch(() => null);
      return cached || refresh.then(r => r || caches.match('index.html'));
    })
  );
});
