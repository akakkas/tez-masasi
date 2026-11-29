// Google Drive eşitleme — sunucusuz (Google Identity Services, drive.file izni).
// Uygulama Drive'da yalnızca kendi oluşturduğu "Tez Masası/tez-masasi.json" dosyasını görür.
export const CLIENT_ID = (typeof window !== 'undefined' && window.__TEZ_CLIENT_ID) || '783479334989-i2fnrfjpjrdt536ifr6c0l8q1ooe34jg.apps.googleusercontent.com';
const KAPSAM = 'https://www.googleapis.com/auth/drive.file';
const KLASOR = 'Tez Masası';
const DOSYA = __BETA__ ? 'tez-masasi-deneme.json' : 'tez-masasi.json';
const API = 'https://www.googleapis.com/drive/v3';
const YUKLE = 'https://www.googleapis.com/upload/drive/v3';

const ls = {
  al: (k, v) => { try { const x = localStorage.getItem((__BETA__ ? 'b_' : '') + k); return x ? JSON.parse(x) : v; } catch (e) { return v; } },
  koy: (k, v) => { try { localStorage.setItem((__BETA__ ? 'b_' : '') + k, JSON.stringify(v)); } catch (e) { /* */ } },
  sil: (k) => { try { localStorage.removeItem(k); } catch (e) { /* */ } },
};

// Durum: { bagli, dosyaId, klasorId, surum (Drive sürüm no), yerelSenkron (yerel guncelleme zamanı), sonEsitleme, hesap }
export const durum = () => ls.al('drive', { bagli: false });
const durumYaz = (d) => ls.koy('drive', d);

let gisP = null;
function gisYukle() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  gisP ||= new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = () => res();
    s.onerror = () => { gisP = null; rej(new Error('Google girişi yüklenemedi (internet?)')); };
    document.head.appendChild(s);
  });
  return gisP;
}

export function tokenGecerli() {
  const t = ls.al('driveToken', null);
  return t && t.bitis > Date.now() + 60000 ? t.erisim : null;
}

// Kullanıcı dokunuşuyla çağrılmalı (açılır pencere engellenmesin)
export async function tokenAl(ilkKez) {
  if (!CLIENT_ID) throw new Error('Drive kurulumu tamamlanmadı');
  await gisYukle();
  return new Promise((res, rej) => {
    const d = durum();
    const istemci = window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: KAPSAM,
      hint: d.hesap || undefined,
      callback: (r) => {
        if (r.error) { rej(new Error(r.error)); return; }
        ls.koy('driveToken', { erisim: r.access_token, bitis: Date.now() + (Number(r.expires_in) || 3600) * 1000 });
        res(r.access_token);
      },
      error_callback: (e) => rej(new Error(e && e.type === 'popup_closed' ? 'Giriş penceresi kapatıldı' : (e && e.type) || 'Giriş yapılamadı')),
    });
    istemci.requestAccessToken({ prompt: ilkKez ? 'consent' : '' });
  });
}

async function istek(url, secenek = {}) {
  const token = tokenGecerli();
  if (!token) { const e = new Error('token-yok'); e.kod = 'token'; throw e; }
  const r = await fetch(url, { ...secenek, headers: { Authorization: `Bearer ${token}`, ...(secenek.headers || {}) } });
  if (r.status === 401) { ls.sil('driveToken'); const e = new Error('token-yok'); e.kod = 'token'; throw e; }
  if (!r.ok) throw new Error(`Drive hatası ${r.status}`);
  return r;
}

const q = (s) => encodeURIComponent(s);

async function klasorBul() {
  const d = durum();
  if (d.klasorId) return d.klasorId;
  const r = await (await istek(`${API}/files?q=${q(`mimeType='application/vnd.google-apps.folder' and name='${KLASOR}' and trashed=false`)}&fields=files(id)`)).json();
  let id = r.files && r.files[0] && r.files[0].id;
  if (!id) {
    const c = await (await istek(`${API}/files?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: KLASOR, mimeType: 'application/vnd.google-apps.folder' }) })).json();
    id = c.id;
  }
  durumYaz({ ...durum(), klasorId: id });
  return id;
}

async function dosyaBilgi() {
  const d = durum();
  if (d.dosyaId) {
    try {
      const m = await (await istek(`${API}/files/${d.dosyaId}?fields=id,version,modifiedTime,trashed`)).json();
      if (!m.trashed) return m;
    } catch (e) { if (e.kod === 'token') throw e; }
  }
  const r = await (await istek(`${API}/files?q=${q(`name='${DOSYA}' and trashed=false`)}&fields=files(id,version,modifiedTime)&orderBy=modifiedTime desc`)).json();
  const f = r.files && r.files[0];
  if (f) durumYaz({ ...durum(), dosyaId: f.id });
  return f || null;
}

async function indir(id) {
  return (await istek(`${API}/files/${id}?alt=media`)).json();
}

async function gonder(veri, id) {
  const govde = JSON.stringify(veri);
  if (id) {
    return (await istek(`${YUKLE}/files/${id}?uploadType=media&fields=id,version,modifiedTime`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: govde })).json();
  }
  const klasor = await klasorBul();
  const sinir = 'tezmasasi' + Date.now();
  const meta = { name: DOSYA, mimeType: 'application/json', parents: [klasor] };
  const body = `--${sinir}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${sinir}\r\nContent-Type: application/json\r\n\r\n${govde}\r\n--${sinir}--`;
  return (await istek(`${YUKLE}/files?uploadType=multipart&fields=id,version,modifiedTime`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${sinir}` }, body })).json();
}

/**
 * Eşitle.
 * yerel(): {veri, guncelleme}  — cihazdaki son hal
 * uygula(veri): Drive'dan geleni cihaza yükle
 * catisma(uzakVeri): Promise<'uzak'|'yerel'|null> — kullanıcıya sor
 * Dönüş: 'gonderildi' | 'alindi' | 'ayni' | 'iptal'
 */
let calisiyor = null;
export function esitle(yerel, uygula, catisma) {
  if (calisiyor) return calisiyor;
  calisiyor = (async () => {
    const d = durum();
    const meta = await dosyaBilgi();
    const { veri, guncelleme } = yerel();
    const yerelDegisti = guncelleme > (d.yerelSenkron || 0);
    const bitir = (m, g, sonuc) => { durumYaz({ ...durum(), bagli: true, dosyaId: m.id, surum: String(m.version), yerelSenkron: g, sonEsitleme: Date.now() }); return sonuc; };

    if (!meta) { const m = await gonder(veri, null); return bitir(m, guncelleme, 'gonderildi'); }
    const uzakDegisti = String(meta.version) !== String(d.surum || '');

    if (!uzakDegisti && !yerelDegisti) { durumYaz({ ...durum(), bagli: true, sonEsitleme: Date.now() }); return 'ayni'; }
    if (!uzakDegisti && yerelDegisti) { const m = await gonder(veri, meta.id); return bitir(m, guncelleme, 'gonderildi'); }

    const uzak = await indir(meta.id);
    // İlk bağlantıda iki taraf aynıysa sorma
    if (yerelDegisti && uzak.guncelleme === guncelleme) return bitir(meta, guncelleme, 'ayni');
    if (!yerelDegisti) { await uygula(uzak); return bitir(meta, uzak.guncelleme || 0, 'alindi'); }

    const secim = await catisma(uzak);
    if (secim === 'uzak') { await uygula(uzak); return bitir(meta, uzak.guncelleme || 0, 'alindi'); }
    if (secim === 'yerel') { const m = await gonder(veri, meta.id); return bitir(m, guncelleme, 'gonderildi'); }
    return 'iptal';
  })().finally(() => { calisiyor = null; });
  return calisiyor;
}

export function baglantiyiKes() {
  const t = tokenGecerli();
  if (t && window.google?.accounts?.oauth2) { try { window.google.accounts.oauth2.revoke(t, () => {}); } catch (e) { /* */ } }
  ls.sil('driveToken');
  durumYaz({ bagli: false });
}

export const klasorAdresi = () => { const d = durum(); return d.klasorId ? `https://drive.google.com/drive/folders/${d.klasorId}` : 'https://drive.google.com/'; };
