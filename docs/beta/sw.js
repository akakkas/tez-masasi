// Çevrimdışı çalışma: önce ağ (3 sn), yoksa önbellek. Sadece sağlam yanıtlar önbelleğe yazılır.
const ONBELLEK = 'tez-masasi-beta-v18';
const DOSYALAR = ['./', './index.html', './manifest.webmanifest', './ikon-192.png', './ikon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(ONBELLEK).then((c) => c.addAll(DOSYALAR)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== ONBELLEK && k.replace(/v\d+$/, '') === ONBELLEK.replace(/v\d+$/, '')).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

function zamanAsimli(istek, ms) {
  return new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('zaman aşımı')), ms);
    fetch(istek).then((r) => { clearTimeout(t); res(r); }, (e) => { clearTimeout(t); rej(e); });
  });
}

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const buyukDosya = u.pathname.includes('/ocr/'); // OCR dosyaları büyük: önce önbellek
  if (buyukDosya) {
    e.respondWith(caches.match(e.request).then((c) => c || fetch(e.request).then((r) => {
      if (r.ok && r.type === 'basic') { const k = r.clone(); caches.open(ONBELLEK).then((x) => x.put(e.request, k)); }
      return r;
    })));
    return;
  }
  e.respondWith(
    zamanAsimli(e.request, u.pathname.includes('/planlar/') ? 15000 : 3000)
      .then((r) => {
        if (r.ok && r.type === 'basic') { const k = r.clone(); caches.open(ONBELLEK).then((c) => c.put(e.request, k)); return r; }
        return caches.match(e.request).then((c) => c || r);
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
  );
});
