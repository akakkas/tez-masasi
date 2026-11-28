// Cihaz içi kayıt (IndexedDB). İnternet olmadan da çalışır.
const DB = 'tez-masasi';
const VER = 1;

function ac() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, VER);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('surumler')) db.createObjectStore('surumler', { keyPath: 'zaman' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

let dbP = null;
const db = () => (dbP ||= ac());

function islem(store, mod, fn) {
  return db().then((d) => new Promise((res, rej) => {
    const tx = d.transaction(store, mod);
    const st = tx.objectStore(store);
    const out = fn(st);
    tx.oncomplete = () => res(out && 'result' in out ? out.result : out);
    tx.onerror = () => rej(tx.error);
  }));
}

export const oku = (k) => islem('kv', 'readonly', (st) => st.get(k));
export const yaz = (k, v) => islem('kv', 'readwrite', (st) => st.put(v, k));

export async function surumEkle(veri, etiket) {
  const zaman = Date.now();
  await islem('surumler', 'readwrite', (st) => st.put({ zaman, etiket: etiket || '', veri }));
  const hepsi = await surumler();
  if (hepsi.length > 40) {
    const silinecek = hepsi.slice(40);
    await islem('surumler', 'readwrite', (st) => silinecek.forEach((s) => st.delete(s.zaman)));
  }
}

export async function surumler() {
  const list = await islem('surumler', 'readonly', (st) => st.getAll());
  return (list || []).sort((a, b) => b.zaman - a.zaman);
}

export const surumSil = (zaman) => islem('surumler', 'readwrite', (st) => st.delete(zaman));

// Tarayıcıdan kalıcı depolama izni iste (silinmeye karşı)
export async function kaliciIste() {
  try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch (e) {}
  return false;
}
