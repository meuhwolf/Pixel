/* La petite foreuse : garde le jeu sur le téléphone pour qu'il s'ouvre sans internet.
   Avec internet, on prend toujours la dernière version mise sur GitHub. */
const CACHE = 'foreuse-1';
const FICHIERS = ['index.html', 'manifest.json', 'icone-192.png', 'icone-512.png'];
const DEHORS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net', 'unpkg.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // on n'efface que les anciennes réserves de ce jeu, pas celles de tes autres pages
  e.waitUntil(caches.keys().then(l => Promise.all(l.filter(n => n.startsWith('foreuse-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;

  // l'écriture et l'outil du jeu à deux : une fois téléchargés, on les garde
  if (DEHORS.includes(u.hostname)) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const garde = await c.match(r); if (garde) return garde;
      const rep = await fetch(r); if (rep.ok || rep.type === 'opaque') c.put(r, rep.clone());
      return rep;
    }));
    return;
  }
  if (u.origin !== location.origin) return;

  // le jeu : internet d'abord, et la version gardée si ça ne répond pas en 5 secondes
  const nom = r.mode === 'navigate' ? 'index.html' : r;
  e.respondWith(caches.open(CACHE).then(async c => {
    const garde = await c.match(nom);
    const net = fetch(r.mode === 'navigate' ? new Request(r.url.split('#')[0], {cache: 'no-cache'}) : r)
      .then(rep => { if (rep.ok) return c.put(nom, rep.clone()).then(() => rep); return rep; });
    if (!garde) return net;
    net.catch(() => {});
    e.waitUntil(net.catch(() => {}));
    return Promise.race([net.then(rep => rep.ok ? rep : garde).catch(() => garde), new Promise(ok => setTimeout(() => ok(garde), 5000))]);
  }));
});
