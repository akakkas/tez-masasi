// Cihaz içi kayıt (IndexedDB). İnternet olmadan da çalışır.
const DB = __BETA__ ? 'tez-masasi-beta' : 'tez-masasi';
const VER = 2;
const EN_FAZLA_SURUM = 30;

function ac() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, VER);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('surumler')) db.createObjectStore('surumler', { keyPath: 'zaman' });
      // Sürüm listesi için hafif özet (tam veriyi belleğe almadan listelemek için)
      if (!db.objectStoreNames.contains('surumOzet')) db.createObjectStore('surumOzet', { keyPath: 'zaman' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

let dbP = null;
const db = () => (dbP ||= ac());

function islem(stores, mod, fn) {
  return db().then((d) => new Promise((res, rej) => {
    const tx = d.transaction(stores, mod);
    const out = fn(tx);
    tx.oncomplete = () => res(out && 'result' in out ? out.result : out);
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error);
  }));
}

export const oku = (k) => islem('kv', 'readonly', (tx) => tx.objectStore('kv').get(k));
export const yaz = (k, v) => islem('kv', 'readwrite', (tx) => tx.objectStore('kv').put(v, k));

const kelimeSay = (doc) => {
  let n = 0;
  const g = (x) => { if (x.text) n += x.text.trim().split(/\s+/).filter(Boolean).length; (x.content || []).forEach(g); };
  if (doc) g(doc);
  return n;
};

export async function surumEkle(veri, etiket) {
  const zaman = Date.now();
  await islem(['surumler', 'surumOzet'], 'readwrite', (tx) => {
    tx.objectStore('surumler').put({ zaman, etiket: etiket || '', veri });
    tx.objectStore('surumOzet').put({ zaman, etiket: etiket || '', kelime: kelimeSay(veri && veri.doc) });
  });
  // fazlalığı sadece anahtarlarla bul ve sil (tam veriyi belleğe almadan)
  const anahtarlar = await islem('surumOzet', 'readonly', (tx) => tx.objectStore('surumOzet').getAllKeys());
  const sirali = (anahtarlar || []).sort((a, b) => b - a);
  if (sirali.length > EN_FAZLA_SURUM) {
    const sil = sirali.slice(EN_FAZLA_SURUM);
    await islem(['surumler', 'surumOzet'], 'readwrite', (tx) => sil.forEach((z) => { tx.objectStore('surumler').delete(z); tx.objectStore('surumOzet').delete(z); }));
  }
}

// Liste: sadece özet (zaman, etiket, kelime)
export async function surumler() {
  let list = await islem('surumOzet', 'readonly', (tx) => tx.objectStore('surumOzet').getAll());
  if (!list || !list.length) {
    // eski sürümden kalan kayıtlar (özetsiz) — bir kerelik
    const eski = await islem('surumler', 'readonly', (tx) => tx.objectStore('surumler').getAllKeys());
    list = (eski || []).map((z) => ({ zaman: z, etiket: '', kelime: null }));
  }
  return list.sort((a, b) => b.zaman - a.zaman);
}

export const surumGetir = (zaman) => islem('surumler', 'readonly', (tx) => tx.objectStore('surumler').get(zaman));

// Tarayıcıdan kalıcı depolama izni iste (silinmeye karşı)
export async function kaliciIste() {
  try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch (e) { /* */ }
  return false;
}
