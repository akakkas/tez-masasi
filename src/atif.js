// Atıf motoru — Selçuk Üniversitesi SBE Kamu Hukuku / Özel Hukuk tez kılavuzu
// Çıktı "parça" dizisidir: [{t:'metin', b:true(koyu)}] — hem ekranda hem Word'de aynı kullanılır.

export const TURLER = {
  kitap: 'Kitap',
  makale: 'Makale',
  bolum: 'Editörlü kitapta bölüm',
  tez: 'Tez',
  karar: 'Yargı kararı',
  internet: 'İnternet kaynağı',
};

export const ON_EKLER = ['', 'Bkz.', 'Ayrıca bkz.', 'Karş.', 'Aynı yönde', 'Aksi yönde'];

export const buyuk = (s) => (s || '').toLocaleUpperCase('tr-TR');
const dolu = (s) => s != null && String(s).trim() !== '';
const T = (t) => ({ t });
const B = (t) => ({ t, b: true });

function yazarlar(src) {
  const ys = (src.yazarlar || []).filter((y) => dolu(y.soyad) || dolu(y.ad));
  if (!ys.length) return dolu(src.kurum) ? src.kurum.trim() : '';
  return ys.map((y) => (dolu(y.ad) ? `${buyuk(y.soyad.trim())}, ${y.ad.trim()}` : buyuk(y.soyad.trim()))).join('/');
}

export function kisaYazar(src) {
  const ys = (src.yazarlar || []).filter((y) => dolu(y.soyad));
  if (!ys.length) return dolu(src.kurum) ? src.kurum.trim() : '';
  return ys.map((y) => buyuk(y.soyad.trim())).join('/');
}

function sehirYil(src) {
  return [src.sehir, src.yil].filter(dolu).join(' ');
}

export function kararMetni(src) {
  const p = [];
  const bas = [src.mahkeme, src.daire].filter(dolu).join(' ');
  if (bas) p.push(bas);
  if (dolu(src.tarih)) p.push(`T. ${src.tarih}`);
  if (dolu(src.esas)) p.push(`E. ${src.esas}`);
  if (dolu(src.karar)) p.push(`K. ${src.karar}`);
  let s = p.join(', ');
  if (dolu(src.yayin)) s += ` (${src.yayin})`;
  return s;
}

// Künyenin gövdesi (sonundaki nokta ve sayfa olmadan). tamSayfa: makale/bölüm için "ss." aralığı eklensin mi
function govde(src, tamSayfa) {
  const out = [];
  const y = yazarlar(src);
  const add = (...parts) => out.push(...parts);
  const virgul = () => out.length && add(T(', '));
  switch (src.tur) {
    case 'karar':
      add(T(kararMetni(src)));
      break;
    case 'makale':
      if (y) add(T(y));
      virgul(); add(T(`"${src.baslik || ''}"`));
      if (dolu(src.dergi)) { add(T(', ')); add(B(src.dergi.trim())); }
      if (dolu(src.cilt)) add(T(`, C. ${src.cilt}`));
      if (dolu(src.sayi)) add(T(`, S. ${src.sayi}`));
      if (dolu(src.yil)) add(T(`, ${src.yil}`));
      if (tamSayfa && dolu(src.sayfaAraligi)) add(T(`, ss. ${src.sayfaAraligi}`));
      break;
    case 'bolum':
      if (y) add(T(y));
      virgul(); add(T(`"${src.baslik || ''}"`));
      if (dolu(src.kitapBaslik)) { add(T(', ')); add(B(src.kitapBaslik.trim())); }
      if (dolu(src.editor)) add(T(`, (Ed. ${src.editor.trim()})`));
      if (dolu(src.baski)) add(T(`, ${src.baski}`));
      if (sehirYil(src)) add(T(`, ${sehirYil(src)}`));
      if (tamSayfa && dolu(src.sayfaAraligi)) add(T(`, ss. ${src.sayfaAraligi}`));
      break;
    case 'tez': {
      if (y) add(T(y));
      virgul(); add(B(src.baslik || ''));
      const tt = src.tezTuru || 'Doktora Tezi';
      add(T(`, (${src.yayimlanmis ? '' : 'Yayımlanmamış '}${tt})`));
      const yer = [src.universite, src.enstitu].filter(dolu).join(' ');
      if (yer) add(T(`, ${yer}`));
      if (sehirYil(src)) add(T(`, ${sehirYil(src)}`));
      break;
    }
    case 'internet':
      if (y) add(T(y));
      if (dolu(src.baslik)) { virgul(); add(T(`"${src.baslik.trim()}"`)); }
      if (dolu(src.url)) { virgul(); add(T(src.url.trim())); }
      if (dolu(src.erisim)) add(T(`, (Erişim Tarihi: ${src.erisim})`));
      break;
    default: // kitap
      if (y) add(T(y));
      virgul(); add(B(src.baslik || ''));
      if (dolu(src.cilt)) add(T(`, C. ${src.cilt}`));
      if (dolu(src.cevirmen)) add(T(`, (Çev. ${src.cevirmen.trim()})`));
      if (dolu(src.editor)) add(T(`, (Ed. ${src.editor.trim()})`));
      if (dolu(src.baski)) add(T(`, ${src.baski}`));
      if (sehirYil(src)) add(T(`, ${sehirYil(src)}`));
  }
  return out;
}

const sayfaEk = (sayfa) => (dolu(sayfa) ? [T(`, s. ${String(sayfa).trim()}`)] : []);

export function kaynakcaParcalari(src) {
  return [...govde(src, true), T('.')];
}

// Aynı kısa yazar adına sahip birden fazla eser var mı?
function kisaAdGerekli(src, kutuphane) {
  const k = kisaYazar(src);
  return kutuphane.filter((s) => s.tur !== 'karar' && kisaYazar(s) === k).length > 1;
}

function kisaAtif(src, kutuphane) {
  if (src.tur === 'karar') return [T(kararMetni(src))];
  const p = [T(kisaYazar(src) || src.baslik || '')];
  if (kisaAdGerekli(src, kutuphane) || src.tur === 'internet') {
    const ad = src.kisaAd || src.baslik;
    if (dolu(ad)) p.push(T(`, ${ad.trim()}`));
  }
  return p;
}

// Tek bir kalem (kaynak + sayfa), görülmüş kaynaklar kümesini günceller
function kalemParcalari(kalem, kutuphane, gorulen) {
  const src = kutuphane.find((s) => s.id === kalem.sourceId);
  if (!src) return [T('[silinmiş kaynak]')];
  const ilk = !gorulen.has(src.id);
  gorulen.add(src.id);
  const p = ilk ? govde(src, false) : kisaAtif(src, kutuphane);
  return [...p, ...sayfaEk(kalem.sayfa)];
}

// Bir dipnotun tam metni. dipnot = {aciklama, kalemler:[{sourceId, sayfa, onEk, aktaran:{sourceId, sayfa}}]}
export function dipnotParcalari(dipnot, kutuphane, gorulen) {
  const out = [];
  const aciklama = (dipnot.aciklama || '').trim();
  if (aciklama) out.push(T(aciklama));
  const kalemler = (dipnot.kalemler || []).filter((k) => k.sourceId);
  kalemler.forEach((k, i) => {
    if (i > 0) out.push(T('; '));
    else if (aciklama) out.push(T(/[.:;!?]$/.test(aciklama) || (k.onEk || '').trim() ? ' ' : ', '));
    let onEk = (k.onEk || '').trim();
    if (onEk) {
      if (i > 0 || aciklama) onEk = onEk.charAt(0).toLocaleLowerCase('tr-TR') + onEk.slice(1);
      out.push(T(onEk + ' '));
    }
    if (k.aktaran && k.aktaran.sourceId) {
      out.push(...kalemParcalari(k, kutuphane, gorulen));
      out.push(T(', aktaran: '));
      out.push(...kalemParcalari(k.aktaran, kutuphane, gorulen));
    } else {
      out.push(...kalemParcalari(k, kutuphane, gorulen));
    }
  });
  if (out.length) {
    const son = out[out.length - 1];
    if (!/[.!?]$/.test(son.t)) out.push(T('.'));
  }
  return out;
}

// Belge sırasındaki tüm dipnotları işler
export function tumDipnotlar(dipnotlar, kutuphane) {
  const gorulen = new Set();
  return dipnotlar.map((d) => dipnotParcalari(d, kutuphane, gorulen));
}

// Kaynakça: atıf yapılan kaynaklar (kararlar hariç), internet ayrı başlıkta
export function kaynakca(kutuphane, kullanilanIdler) {
  const sec = kutuphane.filter((s) => s.tur !== 'karar' && (!kullanilanIdler || kullanilanIdler.has(s.id)));
  const sirala = (a, b) => (yazarlar(a) || a.baslik || '').localeCompare(yazarlar(b) || b.baslik || '', 'tr');
  return {
    basili: sec.filter((s) => s.tur !== 'internet').sort(sirala).map(kaynakcaParcalari),
    internet: sec.filter((s) => s.tur === 'internet').sort(sirala).map(kaynakcaParcalari),
  };
}

export const duzMetin = (parcalar) => parcalar.map((p) => p.t).join('');

// UYAP / Kazancı vb. karar başlığından künye ayrıştırma
export function kararAyristir(metin) {
  const s = (metin || '').replace(/\s+/g, ' ').trim();
  const r = { tur: 'karar' };
  const bul = (...res) => { for (const re of res) { const m = s.match(re); if (m) return m; } return null; };
  const esas = bul(/Esas\s*(?:No|Numaras[ıi])?\s*[.:]?\s*(\d{4})\s*\/\s*(\d+)/i, /\bE\.\s*(\d{4})\s*\/\s*(\d+)/, /(\d{4})\s*\/\s*(\d+)\s*E\.?(?![a-zçğıöşü])/i);
  const karar = bul(/Karar\s*(?:No|Numaras[ıi])\s*[.:]?\s*(\d{4})\s*\/\s*(\d+)/i, /\bK\.\s*(\d{4})\s*\/\s*(\d+)/, /(\d{4})\s*\/\s*(\d+)\s*K\.?(?![a-zçğıöşü])/i);
  if (esas) r.esas = `${esas[1]}/${esas[2]}`;
  if (karar) r.karar = `${karar[1]}/${karar[2]}`;
  const tarih = s.match(/(\d{1,2})[./](\d{1,2})[./](\d{4})/);
  if (tarih) r.tarih = `${tarih[1].padStart(2, '0')}.${tarih[2].padStart(2, '0')}.${tarih[3]}`;
  const mahkemeler = ['Yargıtay', 'Danıştay', 'Anayasa Mahkemesi', 'Uyuşmazlık Mahkemesi', 'Bölge Adliye Mahkemesi', 'Bölge İdare Mahkemesi', 'AİHM'];
  for (const m of mahkemeler) if (s.toLocaleLowerCase('tr-TR').includes(m.toLocaleLowerCase('tr-TR'))) { r.mahkeme = m; break; }
  const daire = s.match(/(\d+)\.\s*(Ceza|Hukuk|İdari Dava|Vergi Dava)?\s*Dairesi/i);
  if (daire) r.daire = daire[2] ? `${daire[1]}. ${daire[2]} Dairesi` : `${daire[1]}. Daire`;
  const gk = s.match(/(Ceza Genel Kurulu|Hukuk Genel Kurulu|İçtihadı Birleştirme Büyük Genel Kurulu|İdari Dava Daireleri Kurulu|Vergi Dava Daireleri Kurulu)/i);
  if (gk) r.daire = gk[1];
  if (/uyap/i.test(s)) r.yayin = 'UYAP-Mevzuat';
  else if (/kazanc[ıi]/i.test(s)) r.yayin = 'Kazancı';
  return r;
}
