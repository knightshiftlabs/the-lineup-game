// The Game Forge service worker.
// Pages, scripts and puzzles: network first (asking the server whether the saved copy is current), so an update or a new
// puzzle reaches players straight away. The saved copy is only a fallback when the player is offline.
// Fonts: saved copy first (they never change). Anything on another website is not touched here at all.
const CACHE = 'forge-v5';
const SHELL = [
  '/', '/lineup/', '/privacy.html', '/terms.html', '/status.html',
  '/assets/forge.css?v=5', '/assets/forge.js?v=5', '/assets/friends.js?v=5', '/assets/hub.css?v=5', '/assets/hub.js?v=5', '/assets/legal.css?v=5', '/assets/status.js?v=5', '/assets/mark.svg',
  '/lineup/lineup.css?v=5', '/lineup/boot.js?v=5', '/lineup/app.js?v=5', '/lineup/line.js?v=5', '/lineup/scoring.js?v=5', '/lineup/sound.js?v=5',
  '/lineup/mark.svg', '/lineup/data/fallback.json',
  '/cutting-chai/', '/cutting-chai/chai.css?v=5', '/cutting-chai/game.js?v=5', '/cutting-chai/daily.js?v=5', '/cutting-chai/mark-icon.svg',
  '/fonts/fonts.css?v=5', '/fonts/inter-latin-400-normal.woff2', '/fonts/inter-latin-500-normal.woff2', '/fonts/inter-latin-600-normal.woff2',
  '/fonts/inter-latin-700-normal.woff2', '/assets/art-lineup.jpg', '/assets/art-chai.jpg', '/lineup/mark-icon.svg',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      // one missing file must never block an update, so each is saved on its own
      .then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))
  );
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    const old = keys.filter(k => k !== CACHE);
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    // Players who still have the previous version open get the new one now, once.
    if (old.length > 0) {
      const open = await self.clients.matchAll({ type: 'window' });
      open.forEach(c => { try { c.navigate(c.url); } catch (err) {} });
    }
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith('/fonts/')) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }))
    );
    return;
  }

  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() =>
      caches.match(req).then(hit => hit || (req.mode === 'navigate'
        ? caches.match(url.pathname.startsWith('/lineup') ? '/lineup/' : url.pathname.startsWith('/cutting-chai') ? '/cutting-chai/' : '/')
        : Response.error()))
    )
  );
});
