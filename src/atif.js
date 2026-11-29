// Atıf motoru — Selçuk Üniversitesi SBE Kamu Hukuku / Özel Hukuk tez kılavuzu (kamu hukuku usulü)
// Çıktı "parça" dizisidir: [{t:'metin', b:true(koyu)}] — hem ekranda hem Word'de aynı kullanılır.

import * as ISNAD from './isnad.js';

// Atıf stili: 'selcuk' (varsayılan) | 'isnad'. Uygulama tez bilgisinden ayarlar.
export const STILLER = { selcuk: 'Selçuk SBE kılavuzu', isnad: 'İSNAD 2. Edisyon (dipnotlu)' };
let STIL = 'selcuk';
export const stilAyarla = (s) => { STIL = s === 'isnad' ? 'isnad' : 'selcuk'; };
export const stil = () => STIL;

export const TURLER = {
  kitap: 'Kitap / şerh',
  makale: 'Makale',
  bolum: 'Kitapta bölüm / armağan',
  tez: 'Tez',
  karar: 'Yargı kararı',
  basvuru: 'AYM bireysel / AİHM',
  mevzuat: 'Mevzuat',
  internet: 'İnternet kaynağı',
};
// Kaynakçaya girmeyen türler (dipnotta her seferinde tam yazılır)
export const KAYNAKCA_DISI = ['karar', 'basvuru', 'mevzuat'];

export const ON_EKLER = ['', 'Bkz.', 'Ayrıca bkz.', 'Karş.', 'Aynı yönde', 'Aksi yönde'];

export const buyuk = (s) => (s || '').toLocaleUpperCase('tr-TR');
const dolu = (s) => s != null && String(s).trim() !== '';
const T = (t) => ({ t });
const B = (t) => ({ t, b: true });

const yazarListesi = (src) => (src.yazarlar || []).filter((y) => dolu(y.soyad) || dolu(y.ad));

// Kaynakça / ilk atıf yazar biçimi: "SOYAD, Ad/SOYAD, Ad"; kurum; ya da başta editör
function yazarlar(src) {
  const ys = yazarListesi(src);
  if (ys.length) return ys.map((y) => (dolu(y.ad) ? `${buyuk(y.soyad.trim())}, ${y.ad.trim()}` : buyuk(y.soyad.trim()))).join('/');
  if (dolu(src.kurum)) return src.kurum.trim();
  if (src.editorBasta && dolu(src.editor)) return `${src.editor.trim()} (Ed.)`;
  return '';
}

// Kısa yazar: "SOYAD" — 3'ten fazla yazarda "SOYAD vd."
export function kisaYazar(src) {
  const ys = yazarListesi(src).filter((y) => dolu(y.soyad));
  if (ys.length > 3) return `${buyuk(ys[0].soyad.trim())} vd.`;
  if (ys.length) return ys.map((y) => buyuk(y.soyad.trim())).join('/');
  if (dolu(src.kurum)) return src.kurum.trim();
  if (src.editorBasta && dolu(src.editor)) return buyuk(src.editor.trim().split(/[,\s]/)[0]);
  return '';
}
const tamYazarKimligi = (src) => yazarListesi(src).map((y) => `${buyuk(y.soyad)}|${(y.ad || '').trim().toLocaleLowerCase('tr-TR')}`).join('/') || (src.kurum || '');

function yerYil(src) {
  return [src.sehir, src.yil].filter(dolu).join(' ');
}
// baskı, yayınevi, şehir yıl
function yayimBilgisi(src, add) {
  if (dolu(src.baski)) add(T(`, ${src.baski.trim()}`));
  if (dolu(src.yayinevi)) add(T(`, ${src.yayinevi.trim()}`));
  if (yerYil(src)) add(T(`, ${yerYil(src)}`));
}

export function kararMetni(src) {
  // Kılavuz: "Y.2.HD. 10.11.1999, E. 1999/9576 K. 1999/12093, (YKD., C. 26, S. 4, 2000, s. 525-527)"
  let bas = [src.mahkeme, src.il, src.daire].filter(dolu).map((x) => x.trim()).join(' ');
  if (dolu(src.tarih)) bas += (bas ? ' ' : '') + src.tarih.trim();
  const no = [dolu(src.esas) ? `E. ${src.esas.trim()}` : '', dolu(src.karar) ? `K. ${src.karar.trim()}` : ''].filter(Boolean).join(' ');
  let s = [bas, no].filter(Boolean).join(', ');
  if (dolu(src.rg)) s += `, RG ${src.rg.trim()}`;
  const yayin = [src.yayin, src.yayinDetay].filter(dolu).map((x) => x.trim()).join(', ');
  if (yayin) s += `, (${yayin})`;
  return s;
}

function basvuruMetni(src) {
  // AYM, Mehmet Yılmaz Başvurusu, B. No: 2013/1234, 12.03.2015  |  AİHM, Öcalan/Türkiye [BD], B. No: 46221/99, 12.05.2005
  const p = [src.mahkeme || 'AYM'];
  if (dolu(src.basvuruAdi)) p.push(src.basvuruAdi.trim() + (src.buyukDaire ? (src.mahkeme === 'AİHM' ? ' [BD]' : ' [GK]') : ''));
  if (dolu(src.bNo)) p.push(`B. No: ${src.bNo.trim()}`);
  if (dolu(src.tarih)) p.push(src.tarih.trim());
  return p.join(', ');
}

function mevzuatMetni(src) {
  // 5271 sayılı Ceza Muhakemesi Kanunu, RG 17.12.2004/25673
  let s = [dolu(src.no) ? `${src.no.trim()} sayılı` : '', (src.baslik || '').trim()].filter(Boolean).join(' ');
  const rg = [src.rgTarih, src.rgSayi].filter(dolu).map((x) => x.trim()).join('/');
  if (rg) s += `, RG ${rg}`;
  return s;
}

// Künyenin gövdesi (sonundaki nokta ve sayfa olmadan). tamSayfa: makale/bölüm sayfa aralığı eklensin mi
function govde(src, tamSayfa) {
  const out = [];
  const y = yazarlar(src);
  const add = (...parts) => out.push(...parts);
  const virgul = () => out.length && add(T(', '));
  switch (src.tur) {
    case 'karar': add(T(kararMetni(src))); break;
    case 'basvuru': add(T(basvuruMetni(src))); break;
    case 'mevzuat': add(T(mevzuatMetni(src))); break;
    case 'makale':
      if (y) add(T(y));
      virgul(); add(T(`"${src.baslik || ''}"`));
      if (dolu(src.dergi)) { add(T(', ')); add(B(src.dergi.trim())); }
      if (dolu(src.cilt)) add(T(`, C. ${src.cilt}`));
      if (dolu(src.sayi)) add(T(`, S. ${src.sayi}`));
      if (dolu(src.yil)) add(T(`, ${src.yil}`));
      if (tamSayfa && dolu(src.sayfaAraligi)) add(T(`, s. ${src.sayfaAraligi}`));
      break;
    case 'bolum':
      // ATEŞ, Ece, "Kast", Prof. Dr. X Armağanı, s. 10-30, (Ed. VELİ, Ali), Seçkin, Ankara 2021
      if (y) add(T(y));
      virgul(); add(T(`"${src.baslik || ''}"`));
      if (dolu(src.kitapBaslik)) { add(T(', ')); add(B(src.kitapBaslik.trim())); }
      if (tamSayfa && dolu(src.sayfaAraligi)) add(T(`, s. ${src.sayfaAraligi}`));
      if (dolu(src.editor)) add(T(`, (Ed. ${src.editor.trim()})`));
      yayimBilgisi(src, add);
      break;
    case 'tez': {
      if (y) add(T(y));
      virgul(); add(B(src.baslik || ''));
      if (src.yayimlanmis) { yayimBilgisi(src, add); break; } // yayımlanmış tez kitap gibi
      add(T(` (Yayımlanmamış ${src.tezTuru || 'Doktora Tezi'})`));
      const yer = [src.universite, src.enstitu].filter(dolu).join(' ');
      if (yer) add(T(`, ${yer}`));
      if (yerYil(src)) add(T(`, ${yerYil(src)}`));
      break;
    }
    case 'internet':
      if (y) add(T(y));
      if (dolu(src.baslik)) { virgul(); add(T(`"${src.baslik.trim()}"`)); }
      if (dolu(src.url)) { virgul(); add(T(src.url.trim())); }
      if (dolu(src.erisim)) add(T(` (Erişim Tarihi: ${src.erisim})`));
      break;
    default: // kitap / şerh
      if (y) add(T(y));
      virgul(); add(B(src.baslik || ''));
      if (dolu(src.cilt)) add(T(`, C. ${src.cilt}`));
      if (dolu(src.ciltAdi)) add(T(`, ${src.ciltAdi.trim()}`));
      if (dolu(src.cevirmen)) add(T(`, (Çev. ${src.cevirmen.trim()})`));
      if (dolu(src.editor) && !(src.editorBasta && !yazarListesi(src).length && !dolu(src.kurum))) add(T(`, (Ed. ${src.editor.trim()})`));
      yayimBilgisi(src, add);
  }
  return out;
}

// Sayfa / madde / paragraf: "45" → ", s. 45" ; "m. 141, N. 12" ya da "§ 45" olduğu gibi
function sayfaEk(sayfa, src) {
  if (!dolu(sayfa)) return [];
  const s = String(sayfa).trim();
  if (/^(s\.|ss\.|m\.|md\.|N\.|kn\.|§|para)/i.test(s)) return [T(`, ${s}`)];
  if (src && (src.tur === 'karar' || src.tur === 'basvuru')) return [T(`, § ${s}`)];
  if (src && src.tur === 'mevzuat') return [T(`, m. ${s}`)];
  return [T(`, s. ${s}`)];
}

// Kısa ad kuralı: atıf yapılan kaynaklar arasında aynı soyadlı
//  - aynı yazarın birden çok eseri varsa → "EREN, Genel Hükümler"
//  - farklı yazarlar varsa → "ERDOĞAN, Mustafa"
function kisaBicim(src, havuz) {
  const k = kisaYazar(src);
  if (!k) return { adEkle: false, eserEkle: false };
  const ayni = havuz.filter((s) => !KAYNAKCA_DISI.includes(s.tur) && kisaYazar(s) === k);
  if (ayni.length < 2) return { adEkle: false, eserEkle: src.tur === 'internet' };
  const kimlik = tamYazarKimligi(src);
  const ayniYazar = ayni.filter((s) => tamYazarKimligi(s) === kimlik);
  return { adEkle: ayniYazar.length < ayni.length, eserEkle: ayniYazar.length > 1 || src.tur === 'internet' };
}

function kisaAtif(src, havuz) {
  if (KAYNAKCA_DISI.includes(src.tur)) return govde(src, false);
  const { adEkle, eserEkle } = kisaBicim(src, havuz);
  if (!kisaYazar(src)) return [T((src.kisaAd || src.baslik || '').trim())];
  let yaz = kisaYazar(src);
  if (adEkle) {
    const ys = yazarListesi(src);
    if (ys.length === 1 && dolu(ys[0].ad)) yaz = `${buyuk(ys[0].soyad.trim())}, ${ys[0].ad.trim()}`;
  }
  const p = [T(yaz)];
  if (eserEkle) {
    const ad = src.kisaAd || src.baslik;
    if (dolu(ad)) p.push(T(`, ${ad.trim()}`));
  }
  return p;
}

function kalemParcalari(kalem, kutuphane, havuz, gorulen) {
  const src = kutuphane.find((s) => s.id === kalem.sourceId);
  if (!src) return [T('[silinmiş kaynak]')];
  const ilk = !gorulen.has(src.id);
  gorulen.add(src.id);
  const p = ilk ? govde(src, false) : kisaAtif(src, havuz);
  return [...p, ...sayfaEk(kalem.sayfa, src)];
}

// Bir dipnotun tam metni. dipnot = {aciklama, kalemler:[{sourceId, sayfa, onEk, aktaran:{sourceId, sayfa}}]}
export function dipnotParcalari(dipnot, kutuphane, gorulen, havuz) {
  if (STIL === 'isnad') return ISNAD.dipnotParcalari(dipnot, kutuphane, gorulen);
  havuz = havuz || kutuphane;
  const out = [];
  const aciklama = (dipnot.aciklama || '').trim();
  if (aciklama) out.push(T(aciklama));
  const kalemler = (dipnot.kalemler || []).filter((k) => k.sourceId);
  kalemler.forEach((k, i) => {
    if (i > 0) out.push(T('; '));
    else if (aciklama) out.push(T(/[.:;!?]$/.test(aciklama) || (k.onEk || '').trim() ? ' ' : ', '));
    let onEk = (k.onEk || '').trim();
    if (onEk) {
      if (i > 0 || (aciklama && !/[.!?]$/.test(aciklama))) onEk = onEk.charAt(0).toLocaleLowerCase('tr-TR') + onEk.slice(1);
      out.push(T(onEk + ' '));
    }
    out.push(...kalemParcalari(k, kutuphane, havuz, gorulen));
    if (k.aktaran && k.aktaran.sourceId) {
      out.push(T(', aktaran: '));
      out.push(...kalemParcalari(k.aktaran, kutuphane, havuz, gorulen));
    }
  });
  if (out.length) {
    const son = out[out.length - 1];
    if (!/[.!?]$/.test(son.t)) out.push(T('.'));
  }
  return out;
}

// Kaynakçaya girecek (okunmuş) kaynaklar: aktaran atıfta asıl eser girmez, aktaran eser girer
export function kullanilanKaynaklar(dipnotlar, aktaranDahil = false) {
  const dogrudan = new Set();
  const dolayli = new Set();
  dipnotlar.forEach((d) => (d.kalemler || []).forEach((k) => {
    if (!k.sourceId) return;
    if (k.aktaran?.sourceId) { dolayli.add(k.sourceId); dogrudan.add(k.aktaran.sourceId); } else dogrudan.add(k.sourceId);
  }));
  if (aktaranDahil) dolayli.forEach((x) => dogrudan.add(x));
  return dogrudan;
}

// Belge sırasındaki tüm dipnotları işler
export function tumDipnotlar(dipnotlar, kutuphane) {
  if (STIL === 'isnad') return ISNAD.tumDipnotlar(dipnotlar, kutuphane);
  const gorulen = new Set();
  const kullanilan = kullanilanKaynaklar(dipnotlar, true);
  const havuz = kutuphane.filter((s) => kullanilan.has(s.id));
  return dipnotlar.map((d) => dipnotParcalari(d, kutuphane, gorulen, havuz));
}

export function kaynakcaParcalari(src, havuz) {
  if (STIL === 'isnad') return ISNAD.kaynakcaParcalari(src);
  const p = [...govde(src, true), T('.')];
  if (havuz && !KAYNAKCA_DISI.includes(src.tur)) {
    const { adEkle, eserEkle } = kisaBicim(src, havuz);
    if ((eserEkle || adEkle) && src.tur !== 'internet') {
      p.pop();
      p.push(T(` (${duzMetin(kisaAtif(src, havuz))}).`));
    }
  }
  return p;
}

// Kaynakça: okunan kaynaklar (karar, başvuru, mevzuat hariç), internet ayrı başlıkta
export function kaynakca(kutuphane, kullanilanIdler, dipnotlar) {
  if (STIL === 'isnad') return ISNAD.kaynakca(kutuphane, kullanilanIdler);
  const sec = kutuphane.filter((s) => !KAYNAKCA_DISI.includes(s.tur) && (!kullanilanIdler || kullanilanIdler.has(s.id)));
  const havuzId = dipnotlar ? kullanilanKaynaklar(dipnotlar, true) : kullanilanIdler;
  const havuz = havuzId ? kutuphane.filter((s) => havuzId.has(s.id)) : kutuphane;
  const sirala = (a, b) => (yazarlar(a) || a.baslik || '').localeCompare(yazarlar(b) || b.baslik || '', 'tr');
  return {
    basili: sec.filter((s) => s.tur !== 'internet').sort(sirala).map((s) => kaynakcaParcalari(s, havuz)),
    internet: sec.filter((s) => s.tur === 'internet').sort(sirala).map((s) => kaynakcaParcalari(s, havuz)),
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
  const il = s.match(/(\p{Lu}\p{Ll}+)\s+Bölge (Adliye|İdare)/u);
  if (il) r.il = il[1];
  if (/uyap/i.test(s)) r.yayin = 'UYAP-Mevzuat';
  else if (/kazanc[ıi]/i.test(s)) r.yayin = 'Kazancı';
  return r;
}
