// İSNAD Atıf Sistemi 2. Edisyon — dipnotlu (yazar-başlık) sistem
// Çıktı biçimi atif.js ile aynı "parça" dizisidir: [{t, b, i}] — i: italik
// Genel ilkeler: dipnotta künye öğeleri VİRGÜL, kaynakçada NOKTA ile ayrılır; "s." kullanılmaz;
// cilt/sayfa "2/416"; iki yazar arası " - "; 3+ yazar "vd."; kitap/dergi/tez adı italik,
// makale/bölüm/madde/sayfa adı çift tırnak; sonraki atıflarda "age." yerine kısa başlık.

const dolu = (s) => s != null && String(s).trim() !== '';
const T = (t) => ({ t });
const I = (t) => ({ t, i: true });
const tr = (s) => (s || '').trim();
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

// "12.10.2004" → "12 Ekim 2004" (tanınmazsa olduğu gibi)
export function tarihYaz(s) {
  const m = tr(s).match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (!m) return tr(s);
  const ay = AYLAR[Number(m[2]) - 1];
  return ay ? `${Number(m[1])} ${ay} ${m[3]}` : tr(s);
}

// "SOYAD" → "Soyad" (yalnız tamamı büyük yazılmışsa düzeltilir)
const duzelt = (s) => {
  s = tr(s);
  if (!s || s !== s.toLocaleUpperCase('tr-TR') || s === s.toLocaleLowerCase('tr-TR')) return s;
  return s.toLocaleLowerCase('tr-TR').replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase('tr-TR'));
};

const kisiler = (src) => (src.yazarlar || []).filter((y) => dolu(y.soyad) || dolu(y.ad));

// Editör/çevirmen alanı "SOYADI, Adı/SOYADI, Adı" biçiminde de girilmiş olabilir → "Adı Soyadı"
function serbestKisiler(metin) {
  return tr(metin).split('/').map((p) => p.trim()).filter(Boolean).map((p) => {
    const v = p.split(',');
    return v.length >= 2 ? `${tr(v.slice(1).join(','))} ${duzelt(v[0])}` : p;
  });
}
const listeBirlestir = (adlar) => (adlar.length > 2 ? `${adlar[0]} vd.` : adlar.join(' - '));

// Dipnot: "Ad Soyad" / "Ad Soyad - Ad Soyad" / "Ad Soyad vd."
function dipnotYazar(src) {
  const ys = kisiler(src);
  if (ys.length) return listeBirlestir(ys.map((y) => [tr(y.ad), duzelt(y.soyad)].filter(Boolean).join(' ')));
  if (dolu(src.kurum)) return tr(src.kurum);
  if (src.editorBasta && dolu(src.editor)) return `${listeBirlestir(serbestKisiler(src.editor))} (ed.)`;
  return '';
}
// Kaynakça: "Soyad, Ad" / "Soyad, Ad - Soyad, Ad" / "Soyad, Ad vd."
function kaynakcaYazar(src) {
  const ys = kisiler(src);
  if (ys.length) {
    const ad = (y) => (dolu(y.ad) ? `${duzelt(y.soyad)}, ${tr(y.ad)}` : duzelt(y.soyad));
    return ys.length > 2 ? `${ad(ys[0])} vd.` : ys.map(ad).join(' - ');
  }
  if (dolu(src.kurum)) return tr(src.kurum);
  if (src.editorBasta && dolu(src.editor)) {
    const e = tr(src.editor).split('/').map((p) => p.trim()).filter(Boolean).map((p) => { const v = p.split(','); return v.length >= 2 ? `${duzelt(v[0])}, ${tr(v.slice(1).join(','))}` : p; });
    return `${e.length > 2 ? `${e[0]} vd.` : e.join(' - ')} (ed.)`;
  }
  return '';
}
// Sonraki atıf yazarı: "Soyad" / "Soyad - Soyad" / "Soyad vd."
export function kisaYazarIsnad(src) {
  const ys = kisiler(src).filter((y) => dolu(y.soyad));
  if (ys.length > 2) return `${duzelt(ys[0].soyad)} vd.`;
  if (ys.length) return ys.map((y) => duzelt(y.soyad)).join(' - ');
  if (dolu(src.kurum)) return tr(src.kurum);
  if (src.editorBasta && dolu(src.editor)) { const a = serbestKisiler(src.editor); return a.length ? a[0].split(' ').pop() + (a.length > 2 ? ' vd.' : '') : ''; }
  return '';
}

const tirnak = (s) => `“${tr(s)}”`;
const basim = (s) => tr(s).replace(/Bask[ıi](?!\p{L})/giu, 'Basım');

// --- mahkeme adları ---
const MAHKEME_TAM = { 'Y.': 'Yargıtay', 'Dnş.': 'Danıştay', AYM: 'Anayasa Mahkemesi', BAM: 'Bölge Adliye Mahkemesi', BİM: 'Bölge İdare Mahkemesi', AİHM: 'Avrupa İnsan Hakları Mahkemesi' };
const MAHKEME_KISA = { Yargıtay: 'Yargıtay', Danıştay: 'Danıştay', 'Anayasa Mahkemesi': 'AYM', 'Uyuşmazlık Mahkemesi': 'UM', 'Bölge Adliye Mahkemesi': 'BAM', 'Bölge İdare Mahkemesi': 'BİM', 'Avrupa İnsan Hakları Mahkemesi': 'AİHM' };
const mahkemeTam = (m) => MAHKEME_TAM[tr(m)] || tr(m);
const mahkemeKisa = (m) => MAHKEME_KISA[mahkemeTam(m)] || tr(m);

function kararBas(src) { // "Yargıtay 4. Ceza Dairesi" / "İstanbul Bölge Adliye Mahkemesi 3. Ceza Dairesi"
  const m = mahkemeTam(src.mahkeme);
  return [dolu(src.il) && /Bölge/.test(m) ? tr(src.il) : '', m, tr(src.daire)].filter(Boolean).join(' ');
}
const kararNo = (src) => [dolu(src.esas) ? `E. ${tr(src.esas)}` : '', dolu(src.karar) ? `K. ${tr(src.karar)}` : ''].filter(Boolean).join(', ');
const basvuruAdi = (src) => tr(src.basvuruAdi) + (src.buyukDaire ? (src.mahkeme === 'AİHM' ? ' [BD]' : ' [GK]') : '');

// "(Yer: Yayınevi, Yıl)" — dipnottaki yayım parantezi
function yayimParantez(src, ekler = []) {
  const sag = [tr(src.yayinevi), ...ekler, tr(src.yil)].filter(Boolean).join(', ');
  const ic = dolu(src.sehir) ? (sag ? `${tr(src.sehir)}: ${sag}` : tr(src.sehir)) : sag;
  return ic ? ` (${ic})` : '';
}
// "Yer: Yayınevi, 9. Basım, Yıl" — kaynakçadaki yayım bilgisi
function yayimKaynakca(src) {
  const sag = [tr(src.yayinevi), dolu(src.baski) ? basim(src.baski) : '', tr(src.yil)].filter(Boolean).join(', ');
  return dolu(src.sehir) ? (sag ? `${tr(src.sehir)}: ${sag}` : tr(src.sehir)) : sag;
}
const ciltSayi = (src) => [tr(src.cilt), tr(src.sayi)].filter(Boolean).join('/');

// ---------- İLK ATIF (dipnot) ----------
function ilkAtif(src) {
  const o = [];
  const y = dipnotYazar(src);
  const virgul = () => o.length && o.push(T(', '));
  switch (src.tur) {
    case 'karar': {
      const bas = kararBas(src);
      o.push(T(`${bas} (${mahkemeKisa(src.mahkeme)})`));
      const no = kararNo(src);
      if (no) o.push(T(`, ${no}`));
      if (dolu(src.tarih)) o.push(T(` (${tarihYaz(src.tarih)})`));
      break;
    }
    case 'basvuru': {
      o.push(T(`${mahkemeTam(src.mahkeme || 'AYM')} (${mahkemeKisa(src.mahkeme || 'AYM')})`));
      if (dolu(src.basvuruAdi)) o.push(T(`, ${basvuruAdi(src)}`));
      if (dolu(src.bNo)) o.push(T(`, B. No. ${tr(src.bNo)}`));
      if (dolu(src.tarih)) o.push(T(` (${tarihYaz(src.tarih)})`));
      break;
    }
    case 'mevzuat': {
      o.push(T(tr(src.baslik) + (dolu(src.kisaAd) ? ` (${tr(src.kisaAd)})` : '')));
      if (dolu(src.rgSayi) || dolu(src.rgTarih)) o.push(T(`, Resmî Gazete ${[tr(src.rgSayi), dolu(src.rgTarih) ? `(${tarihYaz(src.rgTarih)})` : ''].filter(Boolean).join(' ')}`));
      if (dolu(src.no)) o.push(T(`, Kanun No. ${tr(src.no)}`));
      break;
    }
    case 'makale':
      if (y) o.push(T(y));
      virgul(); o.push(T(tirnak(src.baslik)));
      if (dolu(src.dergi)) { o.push(T(', ')); o.push(I(tr(src.dergi))); }
      if (ciltSayi(src)) o.push(T(` ${ciltSayi(src)}`));
      if (dolu(src.yil)) o.push(T(` (${tr(src.yil)})`));
      break;
    case 'bolum':
      if (y) o.push(T(y));
      virgul(); o.push(T(tirnak(src.baslik)));
      if (dolu(src.kitapBaslik)) { o.push(T(', ')); o.push(I(tr(src.kitapBaslik))); }
      if (dolu(src.editor)) o.push(T(`, ed. ${listeBirlestir(serbestKisiler(src.editor))}`));
      o.push(T(yayimParantez(src)));
      break;
    case 'tez':
      if (y) o.push(T(y));
      virgul(); o.push(I(tr(src.baslik)));
      if (src.yayimlanmis) { o.push(T(yayimParantez(src))); break; }
      {
        const ic = [tr(src.universite), tr(src.enstitu), tr(src.tezTuru) || 'Doktora Tezi', tr(src.yil)].filter(Boolean).join(', ');
        o.push(T(` (${dolu(src.sehir) ? `${tr(src.sehir)}: ` : ''}${ic})`));
      }
      break;
    case 'internet': {
      const ys = kisiler(src).length;
      if (y) o.push(T(y));
      if (dolu(src.baslik)) { virgul(); o.push(T(tirnak(src.baslik))); }
      if (ys && dolu(src.kurum)) o.push(T(`, ${tr(src.kurum)}`));
      if (dolu(src.erisim)) o.push(T(` (Erişim ${tarihYaz(src.erisim)})`));
      break;
    }
    default: // kitap
      if (y) o.push(T(y));
      virgul(); o.push(I(tr(src.baslik)));
      if (dolu(src.ciltAdi)) o.push(T(`, ${tr(src.ciltAdi)}`));
      if (dolu(src.cevirmen)) o.push(T(`, çev. ${listeBirlestir(serbestKisiler(src.cevirmen))}`));
      if (dolu(src.editor) && !(src.editorBasta && !kisiler(src).length && !dolu(src.kurum))) o.push(T(`, ed. ${listeBirlestir(serbestKisiler(src.editor))}`));
      o.push(T(yayimParantez(src)));
  }
  return o;
}

// ---------- SONRAKİ ATIF ----------
function sonrakiAtif(src) {
  switch (src.tur) {
    case 'karar': return [T(`${mahkemeKisa(src.mahkeme)}${dolu(src.karar) ? `, K. ${tr(src.karar)}` : dolu(src.esas) ? `, E. ${tr(src.esas)}` : ''}`)];
    case 'basvuru': return [T([mahkemeKisa(src.mahkeme || 'AYM'), tr(src.basvuruAdi)].filter(Boolean).join(', '))];
    case 'mevzuat': return [T(tr(src.kisaAd) || tr(src.baslik))];
    default: {
      const y = kisaYazarIsnad(src);
      const ad = tr(src.kisaAd) || tr(src.baslik);
      const baslik = ['makale', 'bolum', 'internet'].includes(src.tur) ? T(tirnak(ad)) : I(ad);
      if (!y) return [baslik];
      return [T(`${y}, `), baslik];
    }
  }
}

// Sayfa / madde / paragraf: "s." kullanılmaz; cilt varsa "2/416"; mevzuatta "md."; kararda "§"
function sayfaEk(sayfa, src) {
  if (!dolu(sayfa)) return [];
  let s = tr(String(sayfa));
  if (/^(ss?\.)\s*/i.test(s)) s = s.replace(/^(ss?\.)\s*/i, '');
  if (/^m\.\s*/i.test(s)) s = s.replace(/^m\.\s*/i, 'md. ');
  if (/^(md\.|N\.|kn\.|§|para)/i.test(s)) return [T(`, ${s}`)];
  if (src && (src.tur === 'karar' || src.tur === 'basvuru')) return [T(`, § ${s}`)];
  if (src && src.tur === 'mevzuat') return [T(`, md. ${s}`)];
  if (src && src.tur === 'kitap' && dolu(src.cilt) && /^\d/.test(s)) return [T(`, ${tr(src.cilt)}/${s}`)];
  return [T(`, ${s}`)];
}

function kalemParcalari(kalem, kutuphane, gorulen) {
  const src = kutuphane.find((s) => s.id === kalem.sourceId);
  if (!src) return [T('[silinmiş kaynak]')];
  const ilk = !gorulen.has(src.id);
  gorulen.add(src.id);
  return [...(ilk ? ilkAtif(src) : sonrakiAtif(src)), ...sayfaEk(kalem.sayfa, src)];
}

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
      if (i > 0 || (aciklama && !/[.!?]$/.test(aciklama))) onEk = onEk.charAt(0).toLocaleLowerCase('tr-TR') + onEk.slice(1);
      out.push(T(onEk + ' '));
    }
    out.push(...kalemParcalari(k, kutuphane, gorulen));
    if (k.aktaran && k.aktaran.sourceId) {
      out.push(T(', aktaran '));
      out.push(...kalemParcalari(k.aktaran, kutuphane, gorulen));
    }
  });
  if (out.length && !/[.!?]$/.test(out[out.length - 1].t)) out.push(T('.'));
  return out;
}

export function tumDipnotlar(dipnotlar, kutuphane) {
  const gorulen = new Set();
  return dipnotlar.map((d) => dipnotParcalari(d, kutuphane, gorulen));
}

// ---------- KAYNAKÇA ----------
export function kaynakcaParcalari(src) {
  const o = [];
  const y = kaynakcaYazar(src);
  const nokta = () => { if (o.length && !/[.!?]$/.test(o[o.length - 1].t)) o.push(T('.')); o.push(T(' ')); };
  switch (src.tur) {
    case 'karar': {
      o.push(T(`${mahkemeKisa(src.mahkeme)}, ${kararBas(src)}.`));
      const no = kararNo(src);
      o.push(T(' ' + [no, dolu(src.tarih) ? `(${tarihYaz(src.tarih)})` : ''].filter(Boolean).join(' ')));
      break;
    }
    case 'basvuru': {
      o.push(T(`${mahkemeKisa(src.mahkeme || 'AYM')}, ${mahkemeTam(src.mahkeme || 'AYM')}.`));
      const p = [dolu(src.basvuruAdi) ? basvuruAdi(src) : '', dolu(src.bNo) ? `B. No. ${tr(src.bNo)}` : ''].filter(Boolean).join(', ');
      o.push(T(' ' + [p, dolu(src.tarih) ? `(${tarihYaz(src.tarih)})` : ''].filter(Boolean).join(' ')));
      break;
    }
    case 'mevzuat': {
      o.push(T(`${dolu(src.kisaAd) ? `${tr(src.kisaAd)}, ` : ''}${tr(src.baslik)}${dolu(src.no) ? ` (Kanun No. ${tr(src.no)})` : ''}`));
      if (dolu(src.rgSayi) || dolu(src.rgTarih)) { nokta(); o.push(T(`Resmî Gazete ${[tr(src.rgSayi), dolu(src.rgTarih) ? `(${tarihYaz(src.rgTarih)})` : ''].filter(Boolean).join(' ')}`)); }
      break;
    }
    case 'makale':
      if (y) o.push(T(y));
      nokta(); o.push(T(tirnak(src.baslik) + '.'));
      if (dolu(src.dergi)) { o.push(T(' ')); o.push(I(tr(src.dergi))); }
      if (ciltSayi(src)) o.push(T(` ${ciltSayi(src)}`));
      if (dolu(src.yil)) o.push(T(` (${tr(src.yil)})`));
      if (dolu(src.sayfaAraligi)) o.push(T(`, ${tr(src.sayfaAraligi)}`));
      break;
    case 'bolum':
      if (y) o.push(T(y));
      nokta(); o.push(T(tirnak(src.baslik) + '.'));
      if (dolu(src.kitapBaslik)) { o.push(T(' ')); o.push(I(tr(src.kitapBaslik))); }
      if (dolu(src.editor)) { nokta(); o.push(T(`ed. ${listeBirlestir(serbestKisiler(src.editor))}`)); }
      if (dolu(src.sayfaAraligi)) { nokta(); o.push(T(tr(src.sayfaAraligi))); }
      if (yayimKaynakca(src)) { nokta(); o.push(T(yayimKaynakca(src))); }
      break;
    case 'tez':
      if (y) o.push(T(y));
      nokta(); o.push(I(tr(src.baslik)));
      if (src.yayimlanmis) { if (yayimKaynakca(src)) { nokta(); o.push(T(yayimKaynakca(src))); } break; }
      nokta();
      o.push(T(`${dolu(src.sehir) ? `${tr(src.sehir)}: ` : ''}${[tr(src.universite), tr(src.enstitu), tr(src.tezTuru) || 'Doktora Tezi', tr(src.yil)].filter(Boolean).join(', ')}`));
      break;
    case 'internet':
      if (y) o.push(T(y));
      if (dolu(src.baslik)) { nokta(); o.push(T(tirnak(src.baslik))); }
      if (kisiler(src).length && dolu(src.kurum)) { nokta(); o.push(T(tr(src.kurum))); }
      if (dolu(src.erisim)) { nokta(); o.push(T(`Erişim ${tarihYaz(src.erisim)}`)); }
      if (dolu(src.url)) { nokta(); o.push(T(tr(src.url))); }
      return o; // URL'den sonra nokta konmaz
    default: // kitap
      if (y) o.push(T(y));
      nokta(); o.push(I(tr(src.baslik)));
      if (dolu(src.ciltAdi)) o.push(T(`: ${tr(src.ciltAdi)}`));
      if (dolu(src.cevirmen)) { nokta(); o.push(T(`çev. ${listeBirlestir(serbestKisiler(src.cevirmen))}`)); }
      if (dolu(src.editor) && !(src.editorBasta && !kisiler(src).length && !dolu(src.kurum))) { nokta(); o.push(T(`ed. ${listeBirlestir(serbestKisiler(src.editor))}`)); }
      if (yayimKaynakca(src)) { nokta(); o.push(T(yayimKaynakca(src))); }
  }
  if (o.length && !/[.!?]$/.test(o[o.length - 1].t)) o.push(T('.'));
  return o;
}

const duz = (p) => p.map((x) => x.t).join('');

// İSNAD'da kaynakça tek liste: kanun ve kararlar da girer; alfabetik
export function kaynakca(kutuphane, kullanilanIdler) {
  const sec = kutuphane.filter((s) => !kullanilanIdler || kullanilanIdler.has(s.id));
  const satirlar = sec.map((s) => kaynakcaParcalari(s));
  satirlar.sort((a, b) => duz(a).localeCompare(duz(b), 'tr'));
  return { basili: satirlar, internet: [] };
}
