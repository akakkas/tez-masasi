import { Editor, Node, Mark, mergeAttributes } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import { TURLER, ON_EKLER, tumDipnotlar, kaynakcaParcalari, duzMetin, kararAyristir, kisaYazar, stilAyarla, STILLER } from './atif.js';
import { oku, yaz, surumEkle, surumler, surumGetir, kaliciIste } from './depo.js';
import { wordOlustur, dipnotlariTopla } from './word.js';
import { ocrOku } from './ocr.js';
import * as Drive from './drive.js';

// ---------- yardımcılar ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const bugun = () => { const d = new Date(); return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`; };
const kelime = (t) => (t || '').trim().split(/\s+/).filter(Boolean).length;
const parcaHTML = (parcalar) => parcalar.map((p) => { let h = esc(p.t); if (p.i) h = `<i>${h}</i>`; if (p.b) h = `<b>${h}</b>`; return h; }).join('');
const saat = (ms) => new Date(ms).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

// ---------- veri ----------
const VARSAYILAN_DOC = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'GİRİŞ' }] },
    { type: 'paragraph' },
    { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'BİRİNCİ BÖLÜM' }] },
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '1.1. Alt Başlık' }] },
    { type: 'paragraph' },
    { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'SONUÇ' }] },
    { type: 'paragraph' },
  ],
};

const VARSAYILAN_PROJE = () => ({ baslik: '', baslikEn: '', yazar: '', danisman: '', anabilim: 'Kamu Hukuku', bilimDali: '', sehir: 'Konya', yil: String(new Date().getFullYear()), onsoz: '', ozet: '', anahtar: '', abstract: '', keywords: '', kisaltmalar: [], destek: '', atifStili: 'selcuk' });
const S = {
  proje: VARSAYILAN_PROJE(),
  kaynaklar: [],
  imlec: 1,
  guncelleme: 0,
};
let editor;

// ---------- editör uzantıları ----------
const Dipnot = Node.create({
  name: 'dipnot',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      veri: {
        default: { aciklama: '', kalemler: [] },
        parseHTML: (el) => { try { return JSON.parse(el.getAttribute('data-veri') || '{}'); } catch (e) { return {}; } },
        renderHTML: (a) => ({ 'data-veri': JSON.stringify(a.veri) }),
      },
    };
  },
  parseHTML() { return [{ tag: 'sup[data-dipnot]' }]; },
  renderHTML({ HTMLAttributes }) { return ['sup', mergeAttributes(HTMLAttributes, { 'data-dipnot': '', class: 'dn' })]; },
  addNodeView() {
    return ({ node, getPos }) => {
      let n = node;
      const dom = document.createElement('sup');
      dom.className = 'dn';
      dom.contentEditable = 'false';
      dom.title = 'Dipnotu düzenle';
      dom.addEventListener('mousedown', (e) => { e.preventDefault(); });
      dom.addEventListener('click', (e) => { e.preventDefault(); dipnotPenceresi(getPos(), n.attrs.veri); });
      return { dom, update(yeni) { if (yeni.type.name !== 'dipnot') return false; n = yeni; return true; } };
    };
  },
});

const Sekil = Node.create({
  name: 'sekil',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return { src: { default: '' }, baslik: { default: '' }, kaynak: { default: '' }, genislik: { default: 100 } };
  },
  parseHTML() { return [{ tag: 'figure[data-sekil]', getAttrs: (el) => ({ src: el.querySelector('img')?.getAttribute('src') || '', baslik: el.getAttribute('data-baslik') || '', kaynak: el.getAttribute('data-kaynak') || '', genislik: +el.getAttribute('data-genislik') || 100 }) }]; },
  renderHTML({ node }) { return ['figure', { 'data-sekil': '', 'data-baslik': node.attrs.baslik, 'data-kaynak': node.attrs.kaynak, 'data-genislik': node.attrs.genislik }, ['img', { src: node.attrs.src }]]; },
  addNodeView() {
    return ({ node, getPos }) => {
      let n = node;
      const dom = document.createElement('figure');
      dom.className = 'sekil';
      dom.contentEditable = 'false';
      const ciz = () => {
        dom.innerHTML = `<figcaption class="sekil-baslik"><b>Şekil-<span class="sekil-no"></span>:</b> ${esc(n.attrs.baslik || '(başlık yok)')}</figcaption><img alt="${esc(n.attrs.baslik)}" style="width:${n.attrs.genislik}%" src="${n.attrs.src}"><div class="sekil-kaynak">${n.attrs.kaynak ? 'Kaynak: ' + esc(n.attrs.kaynak) : ''}</div>`;
      };
      ciz();
      dom.addEventListener('click', (e) => { e.preventDefault(); sekilPenceresi(getPos(), n.attrs); });
      return { dom, update(yeni) { if (yeni.type.name !== 'sekil') return false; n = yeni; ciz(); return true; } };
    };
  },
});

const Ham = Mark.create({
  name: 'ham',
  parseHTML() { return [{ tag: 'mark.ham' }]; },
  renderHTML() { return ['mark', { class: 'ham', title: 'Ham alıntı: kendi cümlenize çevirin ya da tırnağa alın' }, 0]; },
  // Sarı metin tırnağa alınınca (başına ve sonuna tırnak) ham işareti kendiliğinden kalkar
  addProseMirrorPlugins() {
    const tip = this.type;
    return [new Plugin({ appendTransaction: (trs, eski, state) => hamTirnakTemizle(trs, state, tip) })];
  },
});

const TIRNAK = /["“”«»„‟‘’']/;
function hamTirnakTemizle(trs, state, tip) {
  if (!trs.some((t) => t.docChanged)) return null;
  const tr = state.tr;
  state.doc.descendants((blok, bpos) => {
    if (!blok.isTextblock) return true;
    const ic = bpos + 1, son = bpos + blok.nodeSize - 1;
    const parcalar = []; let p = null;
    blok.forEach((c, o) => {
      const bas = ic + o;
      if (c.isText && c.marks.some((m) => m.type === tip)) {
        if (p && p.to === bas) { p.to = bas + c.nodeSize; p.t += c.text; } else { p = { from: bas, to: bas + c.nodeSize, t: c.text }; parcalar.push(p); }
      } else p = null;
    });
    for (const g of parcalar) {
      const once = state.doc.textBetween(Math.max(ic, g.from - 3), g.from).replace(/[\s(]+$/, '').slice(-1);
      const sonra = state.doc.textBetween(g.to, Math.min(son, g.to + 3)).replace(/^\s+/, '').slice(0, 1);
      const t = g.t.replace(/^[\s(]+/, '').replace(/[\s.,;:!?)]+$/, '');
      const acik = TIRNAK.test(t[0] || '') || TIRNAK.test(once);
      const kapali = (t.length > 1 && TIRNAK.test(t.at(-1))) || TIRNAK.test(sonra);
      if (acik && kapali) tr.removeMark(g.from, g.to, tip);
    }
    return false;
  });
  return tr.docChanged ? tr : null;
}

// ---------- kayıt ----------
let kayitZamanlayici = null;
let kirli = false;
let sonKayit = 0; // bu sekmenin bildiği en son kayıt zamanı
const kanal = (() => { try { return new BroadcastChannel(__BETA__ ? 'tez-masasi-beta' : 'tez-masasi'); } catch (e) { return null; } })();
function kaydetPlanla() {
  kirli = true;
  durum('Kaydediliyor…');
  clearTimeout(kayitZamanlayici);
  kayitZamanlayici = setTimeout(kaydetSimdi, 700);
}
async function kaydetSimdi() {
  clearTimeout(kayitZamanlayici);
  if (!kirli || !editor) return;
  try {
    // Başka sekme/pencere bu arada daha yeni kaydettiyse üzerine yazma
    const db = await oku('proje');
    if (db && db.guncelleme > sonKayit) {
      await surumEkle({ ...S, doc: editor.getJSON() }, 'Başka pencereyle çakışan değişiklikler');
      kirli = false;
      kayitHatasi('Tez başka bir pencerede/sekmede değiştirilmiş. Bu penceredeki değişiklikler "Sürümler"e kaydedildi. Lütfen sayfayı yenileyin.');
      return;
    }
    S.guncelleme = Date.now();
    S.imlec = editor.state.selection.from;
    await yaz('proje', { ...S, doc: editor.getJSON() });
    sonKayit = S.guncelleme;
    kirli = false;
    if (kanal) kanal.postMessage({ guncelleme: sonKayit });
    durum('Kaydedildi ' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }), true);
    if (window.__driveDegisti) window.__driveDegisti();
  } catch (e) {
    console.error(e);
    kayitHatasi('KAYIT YAPILAMADI (cihaz hafızası dolu olabilir). Hemen Yedek → Yedeği indir yapın.');
  }
}
function kayitHatasi(t) {
  durum(t.slice(0, 40), false, true);
  let el = $('#kayit-hata');
  if (!el) { el = document.createElement('div'); el.id = 'kayit-hata'; el.className = 'kayit-hata'; document.body.prepend(el); }
  el.innerHTML = `<span></span><button class="kucuk-btn" aria-label="Kapat">✕</button>`;
  el.firstChild.textContent = t;
  el.lastChild.onclick = () => el.remove();
}
if (kanal) kanal.onmessage = async (e) => {
  if (!editor || !e.data || e.data.guncelleme <= sonKayit) return;
  if (kirli) { kayitHatasi('Tez başka bir pencerede de açık ve orada değiştirildi. Karışıklık olmaması için tek pencerede çalışın.'); return; }
  const v = await oku('proje');
  if (v) { veriyiYukle(v, true); sonKayit = v.guncelleme; durum('Diğer pencereden güncellendi', true); }
};
function durum(t, ok, hata) {
  const el = $('#durum');
  if (!el) return;
  el.textContent = t;
  el.className = 'durum' + (ok ? ' ok' : '') + (hata ? ' hata' : '');
}
window.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && editor) kaydetSimdi(); });
window.addEventListener('beforeunload', () => { if (editor) kaydetSimdi(); });

// ---------- modal ----------
const yigin = [];
let geriBekleyen = 0;
function modalAc(html, kur, kapaninca) {
  const kap = document.createElement('div');
  kap.className = 'modal-arka';
  kap.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(kap);
  yigin.push(kap);
  try { history.pushState({ modal: true }, ''); } catch (e) {}
  let kapandi = false;
  const kapat = (geriden) => {
    if (kapandi) return;
    kapandi = true;
    kap.remove(); yigin.splice(yigin.indexOf(kap), 1);
    if (kapaninca) { try { kapaninca(); } catch (e) { /* */ } }
    if (geriden !== true) { try { if (history.state && history.state.modal) { geriBekleyen++; history.back(); } } catch (e) { /* */ } }
  };
  kap.__kapat = kapat;
  kap.addEventListener('mousedown', (e) => { if (e.target === kap) kapat(); });
  $$('[data-kapat]', kap).forEach((b) => b.addEventListener('click', () => kapat()));
  if (kur) kur($('.modal', kap), kapat);
  const ilk = $('input, textarea, select', kap);
  if (ilk && window.innerWidth > 700) setTimeout(() => ilk.focus(), 30);
  return kapat;
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && yigin.length) yigin[yigin.length - 1].__kapat(); });
window.addEventListener('popstate', () => {
  if (geriBekleyen > 0) { geriBekleyen--; return; } // kendi kapattığımız pencerenin geri adımı
  if (yigin.length) yigin[yigin.length - 1].__kapat(true);
});

function onay(mesaj, evet = 'Evet', hayir = 'Vazgeç') {
  return new Promise((res) => {
    modalAc(`<h2>Emin misiniz?</h2><p>${mesaj}</p><div class="butonlar"><button class="ikincil" data-h>${hayir}</button><button class="birincil" data-e>${evet}</button></div>`, (m, kapat) => {
      $('[data-e]', m).onclick = () => { res(true); kapat(); };
      $('[data-h]', m).onclick = () => { res(false); kapat(); };
    }, () => res(false));
  });
}
function bildir(t) {
  const el = document.createElement('div');
  el.className = 'bildirim';
  el.textContent = t;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

// ---------- belge sorguları ----------
function dipnotKonumlari() {
  const list = [];
  editor.state.doc.descendants((node, pos) => { if (node.type.name === 'dipnot') list.push({ pos, veri: node.attrs.veri }); });
  return list;
}
function basliklar() {
  const list = [];
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === 'heading') list.push({ pos, level: node.attrs.level, text: node.textContent || '(başlıksız)' });
    return node.type.name !== 'heading';
  });
  return list;
}
function hamSayisi() {
  let n = 0;
  editor.state.doc.descendants((node) => { if (node.isText && node.marks.some((m) => m.type.name === 'ham')) n++; });
  return n;
}
function bulunduguBaslik(pos) {
  let b = null;
  basliklar().forEach((h) => { if (h.pos <= pos) b = h; });
  return b;
}

// ---------- paneller ----------
function planCiz() {
  const ta = $('#tez-adi'); if (ta) ta.textContent = S.proje.baslik || 'Selçuk SBE · Kamu Hukuku kılavuzu';
  const hs = basliklar();
  const aktif = bulunduguBaslik(editor.state.selection.from);
  $('#plan-liste').innerHTML = hs.length
    ? hs.map((h) => `<button class="plan-oge l${h.level}${aktif && aktif.pos === h.pos ? ' aktif' : ''}" data-pos="${h.pos}">${esc(h.text)}</button>`).join('')
    : '<p class="soluk">Henüz başlık yok. Araç çubuğundan "Bölüm" ekleyin.</p>';
  const metin = editor.state.doc.textContent;
  const dn = dipnotKonumlari().length;
  const ham = hamSayisi();
  $('#istatistik').innerHTML = `
    <div><span>Kelime</span><b>${kelime(metin).toLocaleString('tr-TR')}</b></div>
    <div><span>Dipnot</span><b>${dn}</b></div>
    <div><span>Kaynak</span><b>${S.kaynaklar.length}</b></div>
    <div><span>Özet</span><b class="${kelime(S.proje.ozet) > 250 ? 'kirmizi' : ''}">${kelime(S.proje.ozet)} / 250</b></div>
    ${ham ? `<div class="uyari"><span>Ham alıntı</span><b>${ham}</b></div>` : ''}`;
}

function dipnotlarCiz() {
  const konum = dipnotKonumlari();
  const metinler = tumDipnotlar(konum.map((k) => k.veri), S.kaynaklar);
  $('#dipnot-liste').innerHTML = konum.length
    ? konum.map((k, i) => `<button class="dn-oge" data-i="${i}"><span class="no">${i + 1}</span><span>${parcaHTML(metinler[i]) || '<i class="soluk">(boş dipnot)</i>'}</span></button>`).join('')
    : '<p class="soluk">Dipnot yok. Metinde imleci koyup "Dipnot" düğmesine basın.</p>';
}

function kaynaklarCiz() {
  const q = ($('#kaynak-ara')?.value || '').toLocaleLowerCase('tr-TR');
  const sayim = {};
  dipnotKonumlari().forEach((k) => (k.veri.kalemler || []).forEach((x) => { sayim[x.sourceId] = (sayim[x.sourceId] || 0) + 1; if (x.aktaran?.sourceId) sayim[x.aktaran.sourceId] = (sayim[x.aktaran.sourceId] || 0) + 1; }));
  const list = S.kaynaklar
    .map((s) => ({ s, metin: duzMetin(kaynakcaParcalari(s)) }))
    .filter((x) => !q || (x.metin + ' ' + (x.s.not || '')).toLocaleLowerCase('tr-TR').includes(q))
    .sort((a, b) => a.metin.localeCompare(b.metin, 'tr'));
  $('#kaynak-liste').innerHTML = list.length
    ? list.map(({ s }) => `<button class="kaynak-oge" data-id="${s.id}"><span class="rozet r-${s.tur}">${esc(TURLER[s.tur])}</span><span class="km">${parcaHTML(kaynakcaParcalari(s))}</span><span class="soluk kucuk">${sayim[s.id] ? sayim[s.id] + ' atıf' : 'henüz atıf yok'}${s.not ? ' · not var' : ''}</span></button>`).join('')
    : `<p class="soluk">${S.kaynaklar.length ? 'Aramaya uyan kaynak yok.' : 'Kütüphane boş. "+ Kaynak" ile ekleyin.'}</p>`;
}

let cizZam = null;
function hepsiniCiz() {
  clearTimeout(cizZam);
  cizZam = setTimeout(() => { planCiz(); dipnotlarCiz(); kaynaklarCiz(); araclarGuncelle(); }, 120);
}

function araclarGuncelle() {
  $$('[data-komut]').forEach((b) => {
    const k = b.dataset.komut;
    let aktif = false;
    if (k === 'bold' || k === 'italic' || k === 'underline' || k === 'ham') aktif = editor.isActive(k);
    if (k === 'alinti') aktif = editor.isActive('blockquote');
    b.classList.toggle('aktif', aktif);
  });
  const sec = $('#blok-turu');
  if (sec) sec.value = editor.isActive('heading', { level: 1 }) ? '1' : editor.isActive('heading', { level: 2 }) ? '2' : editor.isActive('heading', { level: 3 }) ? '3' : '0';
}

// ---------- kaynak seçici ----------
function kaynakSecenekleri(secili) {
  const gruplar = Object.keys(TURLER).map((t) => {
    const ks = S.kaynaklar.filter((s) => s.tur === t).sort((a, b) => duzMetin(kaynakcaParcalari(a)).localeCompare(duzMetin(kaynakcaParcalari(b)), 'tr'));
    if (!ks.length) return '';
    return `<optgroup label="${esc(TURLER[t])}">${ks.map((s) => {
      const et = ['karar', 'basvuru', 'mevzuat'].includes(s.tur) ? duzMetin(kaynakcaParcalari(s)) : `${kisaYazar(s) || '—'} · ${s.baslik || ''}`;
      return `<option value="${s.id}"${s.id === secili ? ' selected' : ''}>${esc(et.length > 90 ? et.slice(0, 88) + '…' : et)}</option>`;
    }).join('')}</optgroup>`;
  }).join('');
  return `<option value="">— kaynak seçin —</option>${gruplar}`;
}

// ---------- dipnot penceresi ----------
function dipnotPenceresi(pos, veri) {
  const duzenle = pos != null;
  const v = JSON.parse(JSON.stringify(veri || { aciklama: '', kalemler: [{ sourceId: '', sayfa: '', onEk: '' }] }));
  if (!v.kalemler) v.kalemler = [];
  const insertPos = duzenle ? pos : editor.state.selection.from;

  modalAc(`
    <h2>${duzenle ? 'Dipnotu düzenle' : 'Dipnot ekle'}</h2>
    <div id="kalemler"></div>
    <div class="satir-buton">
      <button class="ikincil" data-kalem-ekle>+ Bir kaynak daha (;)</button>
      <button class="ikincil" data-yeni-kaynak>+ Yeni kaynak oluştur</button>
    </div>
    <label class="alan">Açıklama (isteğe bağlı, kaynaktan önce yazılır)
      <textarea rows="2" data-aciklama placeholder="ör. Aksi görüş için">${esc(v.aciklama)}</textarea>
    </label>
    <div class="onizleme"><span class="soluk kucuk">Dipnotta görünecek hali</span><div data-onizleme></div></div>
    <div class="butonlar">
      ${duzenle ? '<button class="tehlike" data-sil>Sil</button>' : ''}
      <span style="flex:1"></span>
      <button class="ikincil" data-kapat>Vazgeç</button>
      <button class="birincil" data-kaydet>${duzenle ? 'Kaydet' : 'Ekle'}</button>
    </div>`, (m, kapat) => {
    const kalemCiz = () => {
      $('#kalemler', m).innerHTML = v.kalemler.map((k, i) => `
        <div class="kalem" data-i="${i}">
          <div class="kalem-ust">
            <select data-f="onEk" aria-label="Ön ek">${ON_EKLER.map((o) => `<option${o === (k.onEk || '') ? ' selected' : ''} value="${o}">${o || '(ön ek yok)'}</option>`).join('')}</select>
            ${v.kalemler.length > 1 ? `<button class="kucuk-btn" data-kaldir aria-label="Bu kaynağı çıkar">✕</button>` : ''}
          </div>
          <input type="search" class="filtre" placeholder="Kaynaklarda ara…" data-filtre>
          <select data-f="sourceId" aria-label="Kaynak">${kaynakSecenekleri(k.sourceId)}</select>
          <label class="alan dar">Sayfa / § / madde <input data-f="sayfa" inputmode="text" value="${esc(k.sayfa)}" placeholder="45 · m. 141, N. 12 · § 50"></label>
          <label class="kutu"><input type="checkbox" data-aktaran ${k.aktaran ? 'checked' : ''}> Aktaran (bu kaynağı başka bir eserden aktarıyorum)</label>
          ${k.aktaran ? `<div class="aktaran">
            <select data-af="sourceId" aria-label="Aktaran kaynak">${kaynakSecenekleri(k.aktaran.sourceId)}</select>
            <label class="alan dar">Sayfa <input data-af="sayfa" value="${esc(k.aktaran.sayfa)}"></label></div>` : ''}
        </div>`).join('') || '<p class="soluk">Kaynaksız, sadece açıklama içeren dipnot.</p>';
      onizle();
    };
    const onizle = () => {
      const konum = dipnotKonumlari();
      const liste = konum.map((k) => k.veri);
      let idx;
      if (duzenle) { idx = konum.findIndex((k) => k.pos === pos); liste[idx] = v; } else { idx = konum.filter((k) => k.pos < insertPos).length; liste.splice(idx, 0, v); }
      const out = tumDipnotlar(liste, S.kaynaklar)[idx];
      $('[data-onizleme]', m).innerHTML = `<span class="no">${idx + 1}</span> ${parcaHTML(out) || '<i class="soluk">(boş)</i>'}`;
    };
    m.addEventListener('input', (e) => {
      const el = e.target;
      const kal = el.closest('.kalem');
      if (el.matches('[data-aciklama]')) v.aciklama = el.value;
      if (kal) {
        const k = v.kalemler[+kal.dataset.i];
        if (el.dataset.f) k[el.dataset.f] = el.value;
        if (el.dataset.af) k.aktaran[el.dataset.af] = el.value;
        if (el.matches('[data-filtre]')) {
          const q = el.value.toLocaleLowerCase('tr-TR');
          const sel = $('[data-f="sourceId"]', kal);
          $$('option', sel).forEach((o) => { if (o.value) o.hidden = q && !o.textContent.toLocaleLowerCase('tr-TR').includes(q); });
          const ilk = $$('option', sel).find((o) => o.value && !o.hidden);
          if (q && ilk && !k.sourceId) { sel.value = ilk.value; k.sourceId = ilk.value; }
        }
      }
      onizle();
    });
    m.addEventListener('change', (e) => {
      const el = e.target;
      const kal = el.closest('.kalem');
      if (kal && el.dataset.f) v.kalemler[+kal.dataset.i][el.dataset.f] = el.value;
      if (kal && el.dataset.af) v.kalemler[+kal.dataset.i].aktaran[el.dataset.af] = el.value;
      if (kal && el.matches('[data-aktaran]')) {
        const k = v.kalemler[+kal.dataset.i];
        if (el.checked) k.aktaran = { sourceId: '', sayfa: '' }; else delete k.aktaran;
        kalemCiz();
        return;
      }
      onizle();
    });
    m.addEventListener('click', (e) => {
      const kal = e.target.closest('.kalem');
      if (e.target.matches('[data-kaldir]') && kal) { v.kalemler.splice(+kal.dataset.i, 1); kalemCiz(); }
    });
    $('[data-kalem-ekle]', m).onclick = () => { v.kalemler.push({ sourceId: '', sayfa: '', onEk: '' }); kalemCiz(); };
    $('[data-yeni-kaynak]', m).onclick = () => kaynakPenceresi(null, (yeni) => {
      const bos = v.kalemler.find((k) => !k.sourceId);
      if (bos) bos.sourceId = yeni.id; else v.kalemler.push({ sourceId: yeni.id, sayfa: '', onEk: '' });
      kalemCiz();
    });
    $('[data-kaydet]', m).onclick = () => {
      v.kalemler = v.kalemler.filter((k) => k.sourceId);
      v.kalemler.forEach((k) => { if (k.aktaran && !k.aktaran.sourceId) delete k.aktaran; });
      if (!v.kalemler.length && !v.aciklama.trim()) { bildir('Bir kaynak seçin ya da açıklama yazın.'); return; }
      const eksikSayfa = v.kalemler.some((k) => {
        const s = S.kaynaklar.find((x) => x.id === k.sourceId);
        return s && !['karar', 'internet', 'basvuru', 'mevzuat'].includes(s.tur) && !String(k.sayfa || '').trim();
      });
      const bitir = () => {
        if (duzenle) {
          editor.chain().focus().command(({ tr }) => { tr.setNodeMarkup(pos, undefined, { veri: v }); return true; }).run();
        } else {
          editor.chain().insertContentAt(insertPos, { type: 'dipnot', attrs: { veri: v } }).setTextSelection(insertPos + 1).focus().run();
        }
        kapat();
      };
      if (eksikSayfa) onay('Sayfa numarası girilmemiş bir kaynak var. Kılavuz atıflarda sayfa ister. Yine de kaydedilsin mi?', 'Sayfasız kaydet', 'Sayfayı gireyim').then((e) => e && bitir());
      else bitir();
    };
    const sil = $('[data-sil]', m);
    if (sil) sil.onclick = () => { editor.chain().focus().deleteRange({ from: pos, to: pos + 1 }).run(); kapat(); };
    kalemCiz();
  });
}

// ---------- şekil penceresi ----------
function resmiKucult(dosya, enFazla = 1600) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const o = Math.min(1, enFazla / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * o); c.height = Math.round(img.height * o);
      const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      res(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => rej(new Error('Resim okunamadı'));
    img.src = URL.createObjectURL(dosya);
  });
}

function sekilPenceresi(pos, attrs) {
  const duzenle = pos != null;
  const a = { src: '', baslik: '', kaynak: '', genislik: 100, ...(attrs || {}) };
  const insertPos = editor.state.selection.to;
  modalAc(`<h2>${duzenle ? 'Şekli düzenle' : 'Şekil / resim ekle'}</h2>
    <div class="satir-buton"><label class="ikincil dugme-etiket">${IKON.kamera} Fotoğraf çek<input type="file" accept="image/*" capture="environment" data-dosya hidden></label><label class="ikincil dugme-etiket">${a.src ? 'Resmi değiştir' : 'Galeriden seç'}<input type="file" accept="image/*" data-dosya hidden></label></div>
    <div class="sekil-onizleme" data-onizleme>${a.src ? `<img src="${a.src}" alt="">` : '<span class="soluk kucuk">Henüz resim seçilmedi</span>'}</div>
    <label class="alan">Şekil başlığı (resmin üstünde yazar)<input data-a="baslik" value="${esc(a.baslik)}" placeholder="ör. Suç tiplerinin dağılımı"></label>
    <label class="alan">Kaynak (resmin altında yazar, isteğe bağlı)<input data-a="kaynak" value="${esc(a.kaynak)}" placeholder="ör. Adalet İstatistikleri 2025, s. 12"></label>
    <label class="alan">Genişlik: <b data-gen>${a.genislik}%</b><input type="range" min="30" max="100" step="5" value="${a.genislik}" data-a="genislik"></label>
    <div class="butonlar">${duzenle ? '<button class="tehlike" data-sil>Sil</button>' : ''}<span style="flex:1"></span><button class="ikincil" data-kapat>Vazgeç</button><button class="birincil" data-kaydet>${duzenle ? 'Kaydet' : 'Ekle'}</button></div>`, (m, kapat) => {
    m.addEventListener('input', (e) => {
      const k = e.target.dataset.a;
      if (!k) return;
      a[k] = k === 'genislik' ? +e.target.value : e.target.value;
      if (k === 'genislik') { $('[data-gen]', m).textContent = a.genislik + '%'; const im = $('[data-onizleme] img', m); if (im) im.style.width = a.genislik + '%'; }
    });
    m.querySelectorAll('[data-dosya]').forEach((g) => g.onchange = async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      $('[data-onizleme]', m).innerHTML = '<span class="soluk kucuk">Hazırlanıyor…</span>';
      try { a.src = await resmiKucult(f); $('[data-onizleme]', m).innerHTML = `<img src="${a.src}" alt="" style="width:${a.genislik}%">`; }
      catch (err) { $('[data-onizleme]', m).innerHTML = '<span class="kirmizi">Bu dosya resim olarak okunamadı.</span>'; }
    });
    $('[data-kaydet]', m).onclick = () => {
      if (!a.src) { bildir('Önce bir resim seçin.'); return; }
      if (!a.baslik.trim()) { bildir('Kılavuz her şekle başlık ister.'); return; }
      if (duzenle) editor.chain().command(({ tr }) => { tr.setNodeMarkup(pos, undefined, { ...a }); return true; }).run();
      else editor.chain().focus().insertContentAt(insertPos, { type: 'sekil', attrs: { ...a } }).run();
      kapat();
    };
    const sil = $('[data-sil]', m);
    if (sil) sil.onclick = () => { editor.chain().deleteRange({ from: pos, to: pos + 1 }).run(); kapat(); };
  });
}

// ---------- fotoğraftan metin ----------
function ocrPenceresi() {
  const insertPos = editor.state.selection.to;
  const d = { metin: '', sourceId: '', sayfa: '' };
  modalAc(`<h2>Fotoğraftan metin</h2>
    <p class="soluk kucuk">Basılı sayfanın fotoğrafını çekin ya da seçin. Sadece alıntılayacağınız kısmı kırparak çekerseniz daha iyi okur. Okuma telefonda yapılır, fotoğraf hiçbir yere gönderilmez.</p>
    <div class="satir-buton"><label class="birincil dugme-etiket" style="color:#fff;background:var(--bordo);border:0">${IKON.kamera} Fotoğraf çek<input type="file" accept="image/*" capture="environment" data-dosya hidden></label><label class="ikincil dugme-etiket">Galeriden seç<input type="file" accept="image/*" data-dosya hidden></label></div>
    <div class="sekil-onizleme" data-onizleme><span class="soluk kucuk">Henüz fotoğraf yok</span></div>
    <div class="soluk kucuk" data-durum></div>
    <label class="alan">Okunan metin — kontrol edip düzeltin<textarea rows="7" data-metin placeholder="Okunan metin burada çıkacak"></textarea></label>
    <div class="ikili">
      <label class="alan">Kaynak (isteğe bağlı — seçilirse dipnot eklenir)<select data-k="sourceId">${kaynakSecenekleri('')}</select></label>
      <label class="alan">Sayfa<input data-k="sayfa" placeholder="ör. 45"></label>
    </div>
    <div class="dikey">
      <button class="birincil" data-ekle="alinti">Tırnaklı alıntı olarak ekle</button>
      <button class="ikincil" data-ekle="ham">Ham alıntı olarak ekle (sonra kendi cümlemle yazacağım)</button>
      <button class="ikincil" data-ekle="not">Kaynağın notuna ekle (metne girmez)</button>
    </div>
    <div class="butonlar"><button class="ikincil" data-kapat>Kapat</button></div>`, (m, kapat) => {
    const durumY = (t) => { $('[data-durum]', m).textContent = t; };
    $('[data-metin]', m).addEventListener('input', (e) => { d.metin = e.target.value; });
    m.addEventListener('input', (e) => { if (e.target.dataset.k) d[e.target.dataset.k] = e.target.value; });
    m.addEventListener('change', (e) => { if (e.target.dataset.k) d[e.target.dataset.k] = e.target.value; });
    m.querySelectorAll('[data-dosya]').forEach((g) => g.onchange = async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      let gorsel;
      try { gorsel = await resmiKucult(f, 2200); } catch (err) { durumY('Bu dosya resim olarak okunamadı.'); return; }
      $('[data-onizleme]', m).innerHTML = `<img src="${gorsel}" alt="">`;
      durumY('Okuma hazırlanıyor… (ilk seferde Türkçe okuma dosyası iner, ~6 MB)');
      try {
        const r = await ocrOku(gorsel, (x) => {
          if (x.status === 'recognizing text') durumY(`Okunuyor… %${Math.round((x.progress || 0) * 100)}`);
          else if (x.status && /load|initializ/i.test(x.status)) durumY('Hazırlanıyor… ' + (x.progress ? `%${Math.round(x.progress * 100)}` : ''));
        });
        d.metin = r.metin;
        $('[data-metin]', m).value = r.metin;
        durumY(r.metin ? `Okundu (güven %${r.guven}). Özellikle ı/i, ş/s, ğ/g harflerini kontrol edin.` : 'Metin bulunamadı. Daha net ve düz çekmeyi deneyin.');
      } catch (err) {
        console.error(err);
        durumY(/claude|usercontent/.test(location.hostname) ? 'Fotoğraftan metin bu önizlemede çalışmaz; akakkas.github.io/tez-masasi adresinde çalışır.' : 'Okuma başlatılamadı. İlk kullanımda internet gerekir.');
      }
    });
    m.addEventListener('click', (e) => {
      const tur = e.target.dataset.ekle;
      if (!tur) return;
      const metin = (d.metin || '').trim();
      if (!metin) { bildir('Önce bir fotoğraf okutun ya da metin yazın.'); return; }
      if (tur === 'not') {
        const k = S.kaynaklar.find((x) => x.id === d.sourceId);
        if (!k) { bildir('Not için bir kaynak seçin.'); return; }
        k.not = ((k.not || '') + `\n\n[s. ${d.sayfa || '?'}] ${metin}`).trim();
        kaydetPlanla(); hepsiniCiz(); kapat(); bildir('Kaynağın notuna eklendi.');
        return;
      }
      const dn = d.sourceId ? [{ type: 'dipnot', attrs: { veri: { aciklama: '', kalemler: [{ sourceId: d.sourceId, sayfa: d.sayfa, onEk: '' }] } } }] : [];
      const paragraflar = metin.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
      let icerik;
      if (tur === 'ham') {
        icerik = [{ type: 'text', text: paragraflar.join(' '), marks: [{ type: 'ham' }] }, ...dn];
      } else if (kelime(metin) > 40) {
        // uzun alıntı: blok alıntı
        icerik = [{ type: 'blockquote', content: paragraflar.map((p, i) => ({ type: 'paragraph', content: [{ type: 'text', text: p }, ...(i === paragraflar.length - 1 ? dn : [])] })) }];
      } else {
        icerik = [{ type: 'text', text: `“${paragraflar.join(' ')}”` }, ...dn];
      }
      editor.chain().focus().insertContentAt(insertPos, icerik).run();
      kapat();
      bildir(tur === 'ham' ? 'Ham alıntı eklendi (sarı). Tırnağa alınca ya da "Ham" düğmesiyle kalkar.' : 'Alıntı eklendi.');
    });
  });
}

// ---------- tanıtım / yardım ----------
const TANITIM = [
  ['Hoş geldiniz', `<p><b>Tez Masası</b>, Selçuk Üniversitesi SBE hukuk tez kılavuzuna göre çalışır: dipnot biçimi, kaynakça, kapak ve sayfa düzeni kendiliğinden kılavuza uyar.</p><p>Yazdığınız her şey <b>saniyesinde cihaza kaydedilir</b>. Uygulamayı kapatıp açtığınızda "Kaldığın yer" sizi beklediğiniz yere götürür.</p>`],
  ['Yazmak', `<p>Üstteki seçiciden <b>Bölüm başlığı / Alt başlık</b> seçerek tezin iskeletini kurun; soldaki (telefonda alttaki) <b>Plan</b> kendiliğinden oluşur.</p><p><b>Konuş</b>'a basıp dikte edebilirsiniz. Noktalama için söyleyin: <i>nokta, virgül, iki nokta, soru işareti, yeni paragraf</i>. "<i>dipnot</i>" derseniz dipnot penceresi açılır.</p>`],
  ['Kaynak ve dipnot', `<p>Önce <b>Kaynaklar</b>'dan eseri bir kez girin. Kararlarda <b>+ Karar yapıştır</b> ile UYAP'taki karar başlığını yapıştırın; daire, esas, karar ve tarih kendiliğinden ayıklanır.</p><p>Metinde imleci koyup <b>Dipnot</b>'a basın, kaynağı ve sayfayı seçin. İlk atıfta tam künye, sonrakilerde "SOYADI, s. X" kendiliğinden yazılır; numaralar kendiliğinden kayar.</p>`],
  ['Fotoğraf ve şekil', `<p><b>Fotoğraftan</b>: kitap ya da dergi sayfasının fotoğrafını çekin, metin okunur; tırnaklı alıntı, ham alıntı ya da kaynağın notu olarak ekleyin.</p><p><b>Sarı</b> işaretli metin "ham alıntı"dır; kendi cümlenize çevirince <b>Ham</b> düğmesiyle işareti kaldırın. Benzerlik raporu için önemli.</p><p><b>Şekil</b> ile resim ekleyebilirsiniz; numara ve başlık kılavuza göre yazılır.</p>`],
  ['Drive ve Word', `<p>Üstteki <b>Drive</b> yazısına dokunup Google hesabınızla bağlanın. Tez Drive'ınızdaki "Tez Masası" klasörüne kaydedilir; telefon ve bilgisayar kendiliğinden eşitlenir. Her iki cihazda da aynı hesapla bağlanın.</p><p><b>Word'e aktar</b> ile kılavuz biçiminde .docx alırsınız. Word açılınca "alanları güncelle" sorusuna <b>Evet</b> deyin; içindekiler dolar.</p><p>Bu tanıtımı tekrar görmek için: <b>Diğer → Nasıl kullanılır</b>.</p>`],
];
function tanitim() {
  let i = 0;
  modalAc(`<div data-icerik></div><div class="noktalar" data-noktalar></div><div class="butonlar"><button class="ikincil" data-geri>Geri</button><span style="flex:1"></span><button class="birincil" data-ileri>İleri</button></div>`, (m, kapat) => {
    const ciz = () => {
      $('[data-icerik]', m).innerHTML = `<h2>${TANITIM[i][0]}</h2>${TANITIM[i][1]}`;
      $('[data-noktalar]', m).innerHTML = TANITIM.map((_, j) => `<span class="${j === i ? 'aktif' : ''}"></span>`).join('');
      $('[data-geri]', m).style.visibility = i ? 'visible' : 'hidden';
      $('[data-ileri]', m).textContent = i === TANITIM.length - 1 ? 'Başlayalım' : 'İleri';
    };
    $('[data-geri]', m).onclick = () => { i = Math.max(0, i - 1); ciz(); };
    $('[data-ileri]', m).onclick = () => { if (i < TANITIM.length - 1) { i++; ciz(); } else { try { localStorage.setItem('tanitimGoruldu', '1'); } catch (e) { /* */ } kapat(); } };
    ciz();
  });
}

// ---------- Google Drive eşitleme ----------
const cihazAdi = () => (/Android|iPhone/i.test(navigator.userAgent) ? 'Telefon' : /Windows|Macintosh|Linux/i.test(navigator.userAgent) ? 'Bilgisayar' : 'Cihaz');
function driveCip(t, tur) {
  const c = $('#drive-cip');
  if (!c) return;
  c.textContent = t;
  c.className = 'drive-cip' + (tur ? ' ' + tur : '');
}
let tokenBekliyor = false;
let sonDriveHatasi = '';
let driveHataSayisi = 0;
let driveZam = null;
async function drivedenUygula(v) {
  await surumEkle({ ...S, doc: editor.getJSON() }, "Drive'dan almadan önce (" + cihazAdi() + ')');
  veriyiYukle(v, true);
  S.guncelleme = v.guncelleme || Date.now();
  await yaz('proje', { ...S, doc: editor.getJSON() });
  sonKayit = S.guncelleme;
  kirli = false;
  if (kanal) kanal.postMessage({ guncelleme: sonKayit });
}
function catismaSor(uzak) {
  return new Promise((res) => {
    const uzakT = uzak.guncelleme ? saat(uzak.guncelleme) : 'bilinmiyor';
    modalAc(`<h2>İki cihazda farklı değişiklik var</h2>
      <p>Tez hem bu cihazda hem de <b>${esc(uzak.cihaz || 'başka bir cihazda')}</b> değiştirilmiş.</p>
      <div class="surum"><div><b>Drive'daki</b><div class="soluk kucuk">${esc(uzak.cihaz || '')} · ${uzakT}</div></div></div>
      <div class="surum"><div><b>Bu cihazdaki</b><div class="soluk kucuk">${cihazAdi()} · ${saat(S.guncelleme)}</div></div></div>
      <p class="soluk kucuk">Hangisini seçerseniz seçin, diğeri "Sürümler"de saklanır; kaybolmaz.</p>
      <div class="dikey"><button class="birincil" data-s="uzak">Drive'dakini al</button><button class="ikincil" data-s="yerel">Bu cihazdakini gönder</button><button class="ikincil" data-s="">Sonra karar vereyim</button></div>`, (m, kapat) => {
      m.addEventListener('click', async (e) => {
        const v = e.target.dataset.s;
        if (v === undefined) return;
        if (v === 'yerel') await surumEkle(uzak, "Drive'daki (üzerine yazılmadan önce)");
        kapat(); res(v || null);
      });
    });
  });
}
async function driveEsitle(etkilesimli) {
  if (!Drive.CLIENT_ID) { driveCip('Drive: kurulum bekliyor', 'pasif'); return; }
  if (!Drive.durum().bagli) { driveCip('Drive bağlı değil', 'pasif'); return; }
  if (!navigator.onLine) { driveCip('Drive: çevrimdışı', 'bekle'); return; }
  if (!Drive.tokenGecerli()) {
    if (!etkilesimli) { tokenBekliyor = true; driveCip('Drive: eşitlemek için dokun', 'bekle'); return; }
    try { await Drive.tokenAl(false); } catch (e) { driveCip('Drive: giriş yapılmadı', 'hata'); return; }
  }
  driveCip('Drive: eşitleniyor…', 'bekle');
  try {
    await kaydetSimdi();
    const sonuc = await Drive.esitle(
      () => ({ veri: { ...S, doc: editor.getJSON(), cihaz: cihazAdi() }, guncelleme: S.guncelleme }),
      drivedenUygula,
      catismaSor,
    );
    const zaman = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    if (sonuc === 'alindi') durum("Drive'dan alındı", true);
    if (sonuc === 'iptal') driveCip('Drive: karar bekliyor', 'bekle');
    else driveCip('Drive ✓ ' + zaman, 'ok');
    if (sonuc === 'alindi') bildir("Diğer cihazdaki son hal Drive'dan alındı.");
  } catch (e) {
    console.error(e);
    if (e.kod === 'token') { tokenBekliyor = true; driveCip('Drive: eşitlemek için dokun', 'bekle'); return; }
    sonDriveHatasi = (e && e.message) || String(e);
    driveHataSayisi++;
    // Uygulama arka plana alınırken kesilen istekler de buraya düşer: sessizce yeniden dene
    if (driveHataSayisi <= 3) { driveCip('Drive: yeniden deneniyor…', 'bekle'); setTimeout(() => driveEsitle(false), 15000 * driveHataSayisi); }
    else driveCip('Drive: eşitlenemedi (dokun)', 'hata');
    return;
  }
  driveHataSayisi = 0;
  sonDriveHatasi = '';
}
window.__driveDegisti = () => { clearTimeout(driveZam); driveZam = setTimeout(() => driveEsitle(false), 30000); };
document.addEventListener('pointerdown', (e) => {
  if (!tokenBekliyor || e.target.closest('#drive-cip')) return;
  tokenBekliyor = false;
  driveEsitle(true);
}, true);
document.addEventListener('visibilitychange', () => { if (Drive.durum().bagli && Drive.tokenGecerli()) driveEsitle(false); });
window.addEventListener('online', () => driveEsitle(false));
setInterval(() => { if (document.visibilityState === 'visible') driveEsitle(false); }, 120000);

function drivePenceresi() {
  const d = Drive.durum();
  if (!Drive.CLIENT_ID) {
    modalAc(`<h2>Google Drive</h2><p>Drive eşitlemesi kurulum aşamasında. Kurulunca tez her değişiklikte Drive'daki "Tez Masası" klasörüne kaydedilecek ve telefonla bilgisayar arasında eşitlenecek.</p><p class="soluk kucuk">O zamana kadar cihazlar arası aktarım için Yedek → Yedeği indir / Yedekten yükle kullanın.</p><div class="butonlar"><button class="ikincil" data-kapat>Kapat</button></div>`);
    return;
  }
  modalAc(`<h2>Google Drive</h2>
    ${d.bagli ? `<p>Bağlı. Tez, Drive'ınızdaki <b>Tez Masası</b> klasöründe tek dosya olarak duruyor. Değişiklikler 30 sn içinde gönderilir; diğer cihaz açılınca ya da 2 dakikada bir kontrol edilir.</p>
      <p class="soluk kucuk">Son eşitleme: ${d.sonEsitleme ? saat(d.sonEsitleme) : '—'}</p>
      ${sonDriveHatasi ? `<p class="kirmizi kucuk">Son hata: ${esc(sonDriveHatasi)}</p>` : ''}
      <div class="dikey"><button class="birincil" data-d="esitle">Şimdi eşitle</button>
      <a class="ikincil dugme-etiket" href="${Drive.klasorAdresi()}" target="_blank" rel="noopener">Drive klasörünü aç</a>
      <button class="tehlike" data-d="kes">Bağlantıyı kes</button></div>`
    : `<p>Bağlanınca tez Google Drive'ınızdaki <b>Tez Masası</b> klasörüne kaydedilir ve telefonla bilgisayar arasında kendiliğinden eşitlenir.</p>
      <p class="soluk kucuk">Uygulama Drive'da yalnızca kendi oluşturduğu dosyayı görebilir; diğer dosyalarınıza erişemez. Her iki cihazda da aynı Google hesabıyla bağlanın.</p>
      <div class="dikey"><button class="birincil" data-d="baglan">Google hesabıyla bağlan</button></div>`}
    <div class="butonlar"><button class="ikincil" data-kapat>Kapat</button></div>`, (m, kapat) => {
    m.addEventListener('click', async (e) => {
      const k = e.target.dataset.d;
      if (!k) return;
      if (k === 'baglan') {
        try { await Drive.tokenAl(true); } catch (err) { bildir('Bağlanılamadı: ' + err.message); return; }
        const st = Drive.durum();
        localStorage.setItem((__BETA__ ? 'b_' : '') + 'drive', JSON.stringify({ ...st, bagli: true }));
        kapat(); await driveEsitle(true); bildir("Drive'a bağlandı.");
      }
      if (k === 'esitle') { kapat(); await driveEsitle(true); }
      if (k === 'kes') {
        if (!(await onay("Drive bağlantısı kesilecek. Tez bu cihazda ve Drive'da durmaya devam eder; sadece eşitleme durur.", 'Bağlantıyı kes'))) return;
        Drive.baglantiyiKes(); kapat(); driveEsitle(false);
      }
    });
  });
}

// ---------- kaynak penceresi ----------
const MAHKEMELER = ['Yargıtay', 'Danıştay', 'Anayasa Mahkemesi', 'Uyuşmazlık Mahkemesi', 'Bölge Adliye Mahkemesi', 'Bölge İdare Mahkemesi', 'Y.', 'Dnş.', 'AYM', 'BAM', 'BİM', ''];
const ALANLAR = {
  kitap: [['baslik', 'Eser adı'], ['kisaAd', 'Kısa ad (aynı yazarın birden çok eseri varsa)'], ['kurum', 'Kurum (yazar yerine kurum ise)', 'ör. Kişisel Verileri Koruma Kurumu'], ['cilt', 'Cilt', 'ör. 2'], ['ciltAdi', 'Cildin adı', 'ör. İstisna (Eser) ve Vekâlet Sözleşmeleri'], ['baski', 'Baskı', 'ör. 7. Baskı'], ['cevirmen', 'Çeviren'], ['editor', 'Editör', 'SOYADI, Adı'], ['yayinevi', 'Yayınevi'], ['sehir', 'Şehir'], ['yil', 'Yıl']],
  makale: [['baslik', 'Makale adı'], ['kisaAd', 'Kısa ad'], ['dergi', 'Dergi adı'], ['cilt', 'Cilt'], ['sayi', 'Sayı'], ['yil', 'Yıl'], ['sayfaAraligi', 'Sayfa aralığı', 'ör. 101-140']],
  bolum: [['baslik', 'Bölüm / makale adı'], ['kisaAd', 'Kısa ad'], ['kitapBaslik', 'Kitap / armağan adı'], ['sayfaAraligi', 'Sayfa aralığı'], ['editor', 'Editör(ler)', 'SOYADI, Adı'], ['baski', 'Baskı'], ['yayinevi', 'Yayınevi'], ['sehir', 'Şehir'], ['yil', 'Yıl']],
  tez: [['baslik', 'Tez adı'], ['kisaAd', 'Kısa ad'], ['tezTuru', 'Tez türü', '', ['Doktora Tezi', 'Yüksek Lisans Tezi']], ['universite', 'Üniversite'], ['enstitu', 'Enstitü'], ['yayinevi', 'Yayınevi (yayımlanmışsa)'], ['sehir', 'Şehir'], ['yil', 'Yıl']],
  karar: [['mahkeme', 'Mahkeme', '', MAHKEMELER], ['il', 'İl (BAM/BİM için)', 'ör. İstanbul'], ['daire', 'Daire / Kurul', 'ör. 4. CD veya 2.HD.'], ['tarih', 'Karar tarihi', 'gg.aa.yyyy'], ['esas', 'Esas no', 'yıl/no'], ['karar', 'Karar no', 'yıl/no'], ['rg', 'Resmî Gazete (AYM norm denetimi)', 'gg.aa.yyyy/sayı'], ['yayin', 'Yayın kaynağı', '', ['UYAP-Mevzuat', 'Kazancı', 'YKD.', 'Lexpera', 'Legalbank', 'AYM Kararlar Bilgi Bankası', '']], ['yayinDetay', 'Yayın ayrıntısı (dergi ise)', 'ör. C. 26, S. 4, 2000, s. 525-527']],
  basvuru: [['mahkeme', 'Mahkeme', '', ['AYM', 'AİHM']], ['basvuruAdi', 'Başvuru adı', 'ör. Mehmet Yılmaz Başvurusu / Öcalan/Türkiye'], ['bNo', 'Başvuru no (B. No)', 'ör. 2013/1234'], ['tarih', 'Karar tarihi', 'gg.aa.yyyy']],
  mevzuat: [['no', 'Kanun no', 'ör. 5271'], ['baslik', 'Kanunun adı', 'ör. Ceza Muhakemesi Kanunu'], ['kisaAd', 'Kısaltma (İSNAD için)', 'ör. CMK'], ['rgTarih', 'RG tarihi', 'gg.aa.yyyy'], ['rgSayi', 'RG sayısı']],
  internet: [['kurum', 'Kurum (yazar yoksa)'], ['baslik', 'Sayfa başlığı'], ['kisaAd', 'Kısa ad'], ['url', 'Adres (URL)'], ['erisim', 'Erişim tarihi', 'gg.aa.yyyy']],
};
const YAZARLI = ['kitap', 'makale', 'bolum', 'tez', 'internet'];

function kaynakPenceresi(id, sonra) {
  const mevcut = id ? S.kaynaklar.find((s) => s.id === id) : null;
  const k = mevcut ? JSON.parse(JSON.stringify(mevcut)) : { id: uid(), tur: 'kitap', yazarlar: [{ soyad: '', ad: '' }] };
  if (!k.yazarlar) k.yazarlar = [];

  modalAc(`<h2>${mevcut ? 'Kaynağı düzenle' : 'Yeni kaynak'}</h2><div data-govde></div>`, (m, kapat) => {
    const ciz = () => {
      const alanlar = ALANLAR[k.tur];
      if (k.tur === 'internet' && !k.erisim) k.erisim = bugun();
      if (k.tur === 'tez' && !k.tezTuru) k.tezTuru = 'Doktora Tezi';
      $('[data-govde]', m).innerHTML = `
        <div class="sekmeler">${Object.entries(TURLER).map(([t, ad]) => `<button class="sekme${t === k.tur ? ' aktif' : ''}" data-tur="${t}">${ad}</button>`).join('')}</div>
        ${k.tur === 'karar' ? `<label class="alan">UYAP / Kazancı'dan karar başlığını yapıştırın
            <textarea rows="2" data-yapistir placeholder="ör. Yargıtay 4. Ceza Dairesi 2023/1234 E., 2024/567 K., 12.03.2024"></textarea></label>
            <button class="ikincil" data-ayristir>Künyeyi ayıkla</button>` : ''}
        ${YAZARLI.includes(k.tur) ? `<div class="yazarlar"><div class="etiket">Yazar(lar)</div>
          ${k.yazarlar.map((y, i) => `<div class="yazar" data-i="${i}"><input data-y="soyad" placeholder="Soyadı" value="${esc(y.soyad)}"><input data-y="ad" placeholder="Adı" value="${esc(y.ad)}"><button class="kucuk-btn" data-ysil aria-label="Yazarı çıkar">✕</button></div>`).join('')}
          <button class="ikincil kucuk" data-yekle>+ Yazar</button></div>` : ''}
        <div class="alanlar">${alanlar.map(([f, et, ph, sec]) => sec
          ? `<label class="alan">${et}<select data-k="${f}">${sec.map((o) => `<option${(k[f] || '') === o ? ' selected' : ''} value="${esc(o)}">${o || '(yok)'}</option>`).join('')}</select></label>`
          : `<label class="alan">${et}<input data-k="${f}" value="${esc(k[f])}" placeholder="${esc(ph || '')}"></label>`).join('')}
          ${k.tur === 'tez' ? `<label class="kutu"><input type="checkbox" data-bayrak="yayimlanmis" ${k.yayimlanmis ? 'checked' : ''}> Yayımlanmış tez (kitap gibi gösterilir)</label>` : ''}
          ${k.tur === 'kitap' ? `<label class="kutu"><input type="checkbox" data-bayrak="editorBasta" ${k.editorBasta ? 'checked' : ''}> Yazar yok, editör başa yazılsın</label>` : ''}
          ${k.tur === 'basvuru' ? `<label class="kutu"><input type="checkbox" data-bayrak="buyukDaire" ${k.buyukDaire ? 'checked' : ''}> Büyük Daire / Genel Kurul kararı</label>` : ''}
        </div>
        <label class="alan">Notum (dipnota girmez — özet, hangi bölümde kullanacağım vb.)<textarea rows="2" data-k="not">${esc(k.not)}</textarea></label>
        <div class="onizleme"><span class="soluk kucuk">Kaynakçada</span><div data-onizleme></div></div>
        <div class="butonlar">
          ${mevcut ? '<button class="tehlike" data-sil>Sil</button>' : ''}
          <span style="flex:1"></span>
          <button class="ikincil" data-kapat>Vazgeç</button>
          <button class="birincil" data-kaydet>Kaydet</button>
        </div>`;
      $$('[data-kapat]', m).forEach((b) => b.addEventListener('click', kapat));
      onizle();
    };
    const onizle = () => { $('[data-onizleme]', m).innerHTML = parcaHTML(kaynakcaParcalari(k)); };
    m.addEventListener('input', (e) => {
      const el = e.target;
      if (el.dataset.k) k[el.dataset.k] = el.value;
      if (el.dataset.y) k.yazarlar[+el.closest('.yazar').dataset.i][el.dataset.y] = el.value;
      onizle();
    });
    m.addEventListener('change', (e) => {
      if (e.target.dataset.k) { k[e.target.dataset.k] = e.target.value; onizle(); }
      if (e.target.dataset.bayrak) { k[e.target.dataset.bayrak] = e.target.checked; onizle(); }
    });
    m.addEventListener('click', async (e) => {
      const t = e.target;
      if (t.dataset.tur) { k.tur = t.dataset.tur; if (YAZARLI.includes(k.tur) && !k.yazarlar.length) k.yazarlar.push({ soyad: '', ad: '' }); ciz(); }
      if (t.matches('[data-yekle]')) { k.yazarlar.push({ soyad: '', ad: '' }); ciz(); }
      if (t.matches('[data-ysil]')) { k.yazarlar.splice(+t.closest('.yazar').dataset.i, 1); ciz(); }
      if (t.matches('[data-ayristir]')) {
        const r = kararAyristir($('[data-yapistir]', m).value);
        Object.assign(k, Object.fromEntries(Object.entries(r).filter(([, v]) => v)));
        ciz();
        bildir('Künye ayıklandı — lütfen kontrol edin.');
      }
      if (t.matches('[data-kaydet]')) {
        if (!YAZARLI.includes(k.tur)) k.yazarlar = [];
        k.yazarlar = k.yazarlar.filter((y) => (y.soyad || '').trim() || (y.ad || '').trim());
        const eksik = k.tur === 'karar' ? !((k.mahkeme || k.daire) && (k.esas || k.karar || k.tarih)) : k.tur === 'basvuru' ? !(k.bNo || k.basvuruAdi) : !(k.baslik || '').trim();
        if (eksik) { bildir({ karar: 'Mahkeme/daire ve en az esas/karar no ya da tarih gerekli.', basvuru: 'Başvuru adı ya da numarası gerekli.', mevzuat: 'Kanunun adı gerekli.' }[k.tur] || 'Başlık gerekli.'); return; }
        if (mevcut) Object.assign(mevcut, k); else S.kaynaklar.push(k);
        kaydetPlanla(); hepsiniCiz(); kapat();
        if (sonra) sonra(k);
      }
      if (t.matches('[data-sil]')) {
        const kullanim = dipnotKonumlari().filter((d) => (d.veri.kalemler || []).some((x) => x.sourceId === k.id || x.aktaran?.sourceId === k.id)).length;
        const ok = await onay(kullanim ? `Bu kaynağa ${kullanim} dipnotta atıf var. Silerseniz o dipnotlarda "[silinmiş kaynak]" yazacak.` : 'Kaynak kütüphaneden silinecek.', 'Sil');
        if (!ok) return;
        S.kaynaklar = S.kaynaklar.filter((s) => s.id !== k.id);
        kaydetPlanla(); hepsiniCiz(); kapat();
      }
    });
    ciz();
  });
}

// ---------- tez bilgileri ----------
const ONERILEN_KISALTMALAR = [['AİHM', 'Avrupa İnsan Hakları Mahkemesi'], ['AİHS', 'Avrupa İnsan Hakları Sözleşmesi'], ['AYM', 'Anayasa Mahkemesi'], ['Bkz.', 'Bakınız'], ['C.', 'Cilt'], ['CD', 'Ceza Dairesi'], ['CGK', 'Ceza Genel Kurulu'], ['CMK', 'Ceza Muhakemesi Kanunu'], ['E.', 'Esas'], ['Ed.', 'Editör'], ['HD', 'Hukuk Dairesi'], ['HGK', 'Hukuk Genel Kurulu'], ['K.', 'Karar'], ['Karş.', 'Karşılaştırınız'], ['m.', 'Madde'], ['RG', 'Resmî Gazete'], ['S.', 'Sayı'], ['s.', 'Sayfa'], ['ss.', 'Sayfa aralığı'], ['T.', 'Tarih'], ['TCK', 'Türk Ceza Kanunu'], ['vd.', 've devamı'], ['YKD', 'Yargıtay Kararları Dergisi']];

function tezBilgileriPenceresi() {
  const p = S.proje;
  const alan = (f, et, ph = '') => `<label class="alan">${et}<input data-p="${f}" value="${esc(p[f])}" placeholder="${esc(ph)}"></label>`;
  const metin = (f, et, sayac) => `<label class="alan">${et}${sayac ? ` <span class="sayac" data-sayac="${f}"></span>` : ''}<textarea rows="5" data-p="${f}">${esc(p[f])}</textarea></label>`;
  modalAc(`<h2>Tez bilgileri ve ön sayfalar</h2>
    <label class="alan">Atıf stili (dipnot ve kaynakça biçimi)<select data-stil>${Object.entries(STILLER).map(([k, ad]) => `<option value="${k}"${(p.atifStili || 'selcuk') === k ? ' selected' : ''}>${ad}</option>`).join('')}</select></label>
    <p class="soluk kucuk">Enstitünüz hangisini istiyorsa onu seçin. Değiştirince bütün dipnotlar ve kaynakça hemen yeni biçime geçer; kaynak bilgileriniz değişmez.</p>
    <div class="ikili">${alan('baslik', 'Tez başlığı (Türkçe)')}${alan('baslikEn', 'Tez başlığı (İngilizce)')}${alan('yazar', 'Hazırlayan', 'Ad SOYAD')}${alan('danisman', 'Danışman', 'Prof. Dr. Ad SOYAD')}${alan('anabilim', 'Anabilim dalı')}${alan('bilimDali', 'Bilim dalı', 'ör. Ceza ve Ceza Muhakemesi Hukuku')}${alan('sehir', 'Şehir')}${alan('yil', 'Yıl')}</div>
    ${alan('destek', 'Destek notu (iç kapakta; ör. TÜBİTAK/BAP desteği varsa)')}
    ${metin('onsoz', 'Önsöz (isteğe bağlı)')}
    ${metin('ozet', 'Özet — en fazla 250 kelime, kaynak gösterilmez', true)}
    ${alan('anahtar', 'Anahtar kelimeler', 'virgülle ayırın')}
    ${metin('abstract', 'Abstract', true)}
    ${alan('keywords', 'Keywords')}
    <div class="etiket">Kısaltmalar</div>
    <div data-kisaltmalar></div>
    <div class="satir-buton"><button class="ikincil kucuk" data-kekle>+ Kısaltma</button><button class="ikincil kucuk" data-koner>Hukuk kısaltmalarını ekle</button></div>
    <div class="butonlar"><button class="birincil" data-kapat>Tamam</button></div>`, (m) => {
    const sayac = () => $$('[data-sayac]', m).forEach((s) => { const n = kelime(p[s.dataset.sayac]); s.textContent = `${n} / 250`; s.classList.toggle('kirmizi', n > 250); });
    const kCiz = () => {
      $('[data-kisaltmalar]', m).innerHTML = p.kisaltmalar.map((k, i) => `<div class="yazar" data-i="${i}"><input data-kk="k" value="${esc(k.k)}" placeholder="Kısaltma" style="max-width:110px"><input data-kk="a" value="${esc(k.a)}" placeholder="Açılımı"><button class="kucuk-btn" data-ksil aria-label="Sil">✕</button></div>`).join('') || '<p class="soluk kucuk">Henüz kısaltma yok.</p>';
    };
    $('[data-stil]', m).addEventListener('change', (e) => {
      p.atifStili = e.target.value; stilAyarla(p.atifStili); hepsiniCiz(); kaydetPlanla();
      bildir(`Atıf stili: ${STILLER[p.atifStili]}`);
    });
    m.addEventListener('input', (e) => {
      const el = e.target;
      if (el.dataset.p) { p[el.dataset.p] = el.value; sayac(); }
      if (el.dataset.kk) p.kisaltmalar[+el.closest('.yazar').dataset.i][el.dataset.kk] = el.value;
      kaydetPlanla();
    });
    m.addEventListener('click', (e) => {
      if (e.target.matches('[data-kekle]')) { p.kisaltmalar.push({ k: '', a: '' }); kCiz(); }
      if (e.target.matches('[data-ksil]')) { p.kisaltmalar.splice(+e.target.closest('.yazar').dataset.i, 1); kCiz(); kaydetPlanla(); }
      if (e.target.matches('[data-koner]')) {
        const var_ = new Set(p.kisaltmalar.map((k) => k.k));
        ONERILEN_KISALTMALAR.forEach(([k, a]) => { if (!var_.has(k)) p.kisaltmalar.push({ k, a }); });
        p.kisaltmalar.sort((a, b) => a.k.localeCompare(b.k, 'tr'));
        kCiz(); kaydetPlanla();
        bildir('Eklendi — kullanmadıklarınızı silin.');
      }
    });
    $$('[data-kapat]', m).forEach((b) => b.addEventListener('click', () => { planCiz(); }));
    kCiz(); sayac();
  });
}

// ---------- sürümler & yedek ----------
async function surumlerPenceresi() {
  const list = await surumler();
  modalAc(`<h2>Sürüm geçmişi</h2>
    <p class="soluk kucuk">Her gün ilk açılışta otomatik sürüm alınır. Önemli bir değişiklikten önce elle de sürüm kaydedin.</p>
    <div class="satir-buton"><input data-etiket placeholder="Sürüm adı (ör. danışmana gönderilen)" style="flex:1"><button class="birincil" data-kaydet>Şimdi kaydet</button></div>
    <div class="surum-liste">${list.length ? list.map((s) => `<div class="surum"><div><b>${saat(s.zaman)}</b><div class="soluk kucuk">${esc(s.etiket || '')}${s.kelime != null ? ' · ' + s.kelime.toLocaleString('tr-TR') + ' kelime' : ''}</div></div><button class="ikincil kucuk" data-geri="${s.zaman}">Geri yükle</button></div>`).join('') : '<p class="soluk">Henüz sürüm yok.</p>'}</div>
    <div class="butonlar"><button class="ikincil" data-kapat>Kapat</button></div>`, (m, kapat) => {
    $('[data-kaydet]', m).onclick = async () => {
      await kaydetSimdi();
      await surumEkle({ ...S, doc: editor.getJSON() }, $('[data-etiket]', m).value || 'Elle kaydedildi');
      kapat(); bildir('Sürüm kaydedildi.'); surumlerPenceresi();
    };
    m.addEventListener('click', async (e) => {
      const z = e.target.dataset.geri;
      if (!z) return;
      const s = await surumGetir(+z);
      if (!s) { bildir('Sürüm bulunamadı.'); return; }
      if (!(await onay(`${saat(s.zaman)} sürümüne dönülecek. Şu anki hali de önce sürüm olarak saklanacak, kaybolmaz.`, 'Geri yükle'))) return;
      await surumEkle({ ...S, doc: editor.getJSON() }, 'Geri yüklemeden önce');
      veriyiYukle(s.veri);
      kapat(); bildir('Sürüm geri yüklendi.');
    });
  });
}
function belgeMetni(doc) {
  let t = '';
  const g = (n) => { if (n.text) t += n.text + ' '; (n.content || []).forEach(g); };
  if (doc) g(doc);
  return t;
}
async function indir(blob, ad) {
  // Claude artifact içinde açıldıysa platformun indirme izni kullanılır
  if (window.claude && window.claude.use) {
    let d = null;
    try { d = await Promise.race([window.claude.use('downloads'), new Promise((r) => setTimeout(() => r(null), 4000))]); } catch (e) { d = null; }
    if (d) {
      try { await d.save({ filename: ad, data: blob }); } catch (e) { bildir('İndirme yapılmadı.'); }
      return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = ad;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
const dosyaTarih = () => { const d = new Date(); const z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}-${z(d.getMinutes())}`; };

function yedekPenceresi() {
  modalAc(`<h2>Yedek</h2>
    <p>Tezin tamamı (metin, dipnotlar, kaynaklar, tez bilgileri) tek dosyada. Bu dosyayla başka cihazda kaldığınız yerden devam edebilirsiniz.</p>
    <p class="soluk kucuk">Drive bağlıysa tez kendiliğinden eşitlenir. Ek güvence için ayda bir yedek indirmeniz önerilir.</p>
    <div class="satir-buton"><button class="birincil" data-indir>Yedeği indir (.json)</button>
    <label class="ikincil dugme-etiket">Yedekten yükle<input type="file" accept=".json,application/json" data-yukle hidden></label></div>
    <label class="alan">Hazır plan kodu (size verildiyse)<input data-plan placeholder="ör. infaz-plani" autocapitalize="off" autocomplete="off"></label>
    <div class="satir-buton"><button class="ikincil" data-plan-yukle>Hazır planı yükle</button></div>
    <div class="butonlar"><button class="ikincil" data-kapat>Kapat</button></div>`, (m, kapat) => {
    $('[data-plan-yukle]', m).onclick = async () => {
      const ad = ($('[data-plan]', m).value || '').trim().toLowerCase();
      if (!ad) return;
      kapat();
      await planYukle(ad, true);
    };
    $('[data-indir]', m).onclick = async () => {
      await kaydetSimdi();
      indir(new Blob([JSON.stringify({ tezMasasi: 1, ...S, doc: editor.getJSON() })], { type: 'application/json' }), `tez-yedek_${dosyaTarih()}.json`);
    };
    $('[data-yukle]', m).onchange = async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        const v = JSON.parse(await f.text());
        if (!v.doc || !v.proje) throw new Error('biçim');
        if (!(await onay('Yedekteki tez açılacak. Şu anki hali önce sürüm olarak saklanacak.', 'Yükle'))) return;
        await surumEkle({ ...S, doc: editor.getJSON() }, 'Yedek yüklemeden önce');
        veriyiYukle(v);
        kapat(); bildir('Yedek yüklendi.');
      } catch (err) { bildir('Bu dosya geçerli bir tez yedeği değil.'); }
    };
  });
}

function veriyiYukle(v, sessiz) {
  S.proje = { ...VARSAYILAN_PROJE(), ...(v.proje || {}) };
  S.kaynaklar = v.kaynaklar || [];
  stilAyarla(S.proje.atifStili);
  // Geri al geçmişine girmesin (aksi halde "geri al" metni eski haline döndürür ama kaynaklar dönmez)
  const yeni = editor.schema.nodeFromJSON(v.doc || VARSAYILAN_DOC);
  const tr = editor.state.tr.replaceWith(0, editor.state.doc.content.size, yeni.content).setMeta('addToHistory', false).setMeta('sessiz', !!sessiz);
  editor.view.dispatch(tr);
  if (!sessiz) kaydetPlanla();
  hepsiniCiz();
}

async function wordeAktar() {
  const ham = hamSayisi();
  if (ham && !(await onay(`Metinde ${ham} ham alıntı (sarı işaretli) var. Kendi cümlenize çevrilmemiş ya da tırnağa alınmamış alıntılar benzerlik raporunu yükseltir. Yine de aktarılsın mı?`, 'Aktar', 'Önce düzelteyim'))) return;
  const silinmis = dipnotKonumlari().filter((d) => (d.veri.kalemler || []).some((k) => !S.kaynaklar.find((x) => x.id === k.sourceId) || (k.aktaran?.sourceId && !S.kaynaklar.find((x) => x.id === k.aktaran.sourceId)))).length;
  if (silinmis && !(await onay(`${silinmis} dipnot silinmiş bir kaynağa atıf yapıyor; Word'de "[silinmiş kaynak]" yazacak. Yine de aktarılsın mı?`, 'Aktar', 'Önce düzelteyim'))) return;
  const bos = dipnotKonumlari().filter((d) => !(d.veri.kalemler || []).length && !(d.veri.aciklama || '').trim()).length;
  if (bos) bildir(`${bos} boş dipnot var.`);
  durum('Word dosyası hazırlanıyor…');
  try {
    await kaydetSimdi();
    const blob = await wordOlustur({ proje: S.proje, doc: editor.getJSON(), kaynaklar: S.kaynaklar });
    const ad = (S.proje.baslik || 'tez').slice(0, 40).replace(/[^\wçğıöşüÇĞİÖŞÜ -]/g, '').trim().replace(/\s+/g, '-') || 'tez';
    await indir(blob, `${ad}_${dosyaTarih()}.docx`);
    durum('Word dosyası indirildi', true);
    bildir('Word açılınca "alanları güncelle" sorusuna Evet deyin — içindekiler dolar.');
  } catch (e) {
    console.error(e);
    durum('Word dosyası oluşturulamadı', false, true);
  }
}

// ---------- konuşarak yazma ----------
let ses = null;
let sesAcik = false;
// Sesli noktalama komutları (uzundan kısaya — "noktalı virgül" "nokta"dan önce yakalanmalı)
const SES_KOMUT = [
  ['noktalı virgül', ';'], ['iki nokta üst üste', ':'], ['iki nokta', ':'], ['soru işareti', '?'], ['ünlem işareti', '!'], ['ünlem', '!'],
  ['tırnak aç', '“'], ['tırnak kapat', '”'], ['parantez aç', '('], ['parantez kapat', ')'], ['üç nokta', '…'], ['virgül', ','], ['nokta', '.'],
];
const buyukHarf = (c) => c.toLocaleUpperCase('tr-TR');
// Hukuk özel adları ve kısaltmaları (ses tanıma küçük harfle verir)
const SES_SOZLUK = ['Yargıtay', 'Danıştay', 'Anayasa Mahkemesi', 'Uyuşmazlık Mahkemesi', 'Bölge Adliye Mahkemesi', 'Ceza Genel Kurulu', 'Hukuk Genel Kurulu',
  'Türk Ceza Kanunu', 'Ceza Muhakemesi Kanunu', 'Türk Medeni Kanunu', 'Türk Borçlar Kanunu', 'Hukuk Muhakemeleri Kanunu', 'İcra ve İflas Kanunu', 'Anayasa',
  'Avrupa İnsan Hakları Mahkemesi', 'Avrupa İnsan Hakları Sözleşmesi', 'Cumhuriyet Başsavcılığı', 'Resmî Gazete', 'Türkiye', 'Türk',
  'TCK', 'CMK', 'HMK', 'İİK', 'TMK', 'TBK', 'AİHM', 'AİHS', 'AYM', 'UYAP', 'CGK', 'HGK'];
const kucuk = (x) => x.toLocaleLowerCase('tr-TR');
const SOZLUK_RE = SES_SOZLUK.slice().sort((a, b) => b.length - a.length).map((w) => [new RegExp(`(^|[\\s(“])${kucuk(w).replace(/ /g, '\\s+')}(?=$|[\\s.,;:?!)”…'’])`, 'gu'), w]);
let otoNokta = false;
try { otoNokta = localStorage.getItem('otoNokta') === '1'; } catch (e) {}
// once: imleçten önce aynı paragrafta duran metin
function sesDuzelt(t, once) {
  let s = ' ' + t.trim() + ' ';
  SES_KOMUT.forEach(([k], i) => { s = s.replace(new RegExp(`(^|\\s)${k}(?=\\s|$)`, 'giu'), `$1§${i}§`); });
  s = s.replace(/§(\d+)§/g, (_, i) => SES_KOMUT[+i][1]);
  s = s.replace(/\s+([.,;:?!)”…])/g, '$1').replace(/([(“])\s+/g, '$1').replace(/([.,;:?!…])(?=[^\s.,;:?!)”…])/g, '$1 ').replace(/\s{2,}/g, ' ').trim();
  if (!s) return '';
  const kucukS = kucuk(s);
  let sonuc = s;
  SOZLUK_RE.forEach(([re, w]) => {
    let m; re.lastIndex = 0;
    const parcalar = [];
    while ((m = re.exec(kucukS))) parcalar.push([m.index + m[1].length, m[0].length - m[1].length]);
    parcalar.forEach(([i, n]) => { sonuc = sonuc.slice(0, i) + w + sonuc.slice(i + n); });
  });
  s = sonuc;
  if (otoNokta && !/[.,;:?!…(“]$/.test(s)) s += '.';
  // cümle başı büyük harf: paragraf başı ya da . ? ! … sonrası
  const oncesi = (once || '').trimEnd();
  if (!oncesi || /[.?!…]$/.test(oncesi)) s = s.replace(/^([(“]?)(\p{L})/u, (_, a, h) => a + buyukHarf(h));
  s = s.replace(/([.?!…]\s+[(“]?)(\p{L})/gu, (_, a, h) => a + buyukHarf(h));
  // önceki metne göre boşluk
  if (oncesi && once === oncesi && !/[(“]$/.test(oncesi) && !/^[.,;:?!)”…]/.test(s)) s = ' ' + s;
  return s;
}
function imlecOncesi() {
  const $f = editor.state.selection.$from;
  return $f.parent.textBetween(0, $f.parentOffset, ' ', ' ');
}
function sesBaslat() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { bildir('Bu tarayıcı konuşarak yazmayı desteklemiyor. Chrome kullanın.'); return; }
  if (sesAcik) { sesAcik = false; ses && ses.stop(); sesDurum(); return; }
  ses = new SR();
  ses.lang = 'tr-TR';
  // Android Chrome'da sürekli mod güvenilmez (sonuç vermeyebilir/tekrar edebilir): her cümlede yeniden başlatılır
  ses.continuous = true;
  sonFinal = '';
  ses.interimResults = true;
  ses.maxAlternatives = 1;
  ses.onresult = (e) => { try { sesSonuc(e); } catch (err) {
    console.error(err);
    // biçimlendirme hata verirse metni ham haliyle yine de yaz
    for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) editor.chain().focus().insertContent(' ' + e.results[i][0].transcript).run();
    sesMesaj('Biçimlendirme hatası: ' + (err && err.message));
  } };
  ses.onend = () => { sonFinal = ''; if (sesAcik) { setTimeout(() => { if (sesAcik) { try { ses.start(); } catch (e) {} } }, 400); } else sesDurum(); };
  ses.onerror = (e) => {
    const mesajlar = { 'not-allowed': 'Mikrofon izni verilmedi.', 'service-not-allowed': 'Tarayıcı ses tanıma hizmetine izin vermiyor.', network: 'Konuşarak yazma internet bağlantısı ister.', 'audio-capture': 'Mikrofon bulunamadı ya da başka uygulama kullanıyor.', 'language-not-supported': 'Türkçe ses tanıma bu cihazda yok.' };
    if (mesajlar[e.error]) { sesAcik = false; bildir(mesajlar[e.error]); sesDurum(); }
    else if (e.error !== 'no-speech' && e.error !== 'aborted') sesMesaj('Ses hatası: ' + e.error);
  };
  sesAcik = true;
  try { ses.start(); } catch (err) { sesMesaj('Başlatılamadı: ' + err.message); }
  sesDurum();
}
let sonFinal = '';
const ANDROID = /Android/i.test(navigator.userAgent);
function sesMesaj(t) { const el = $('#ses-gecici'); if (el) el.textContent = t; }
function sesSonuc(e) {
  {
    let gecici = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      let t = r[0].transcript;
      if (r.isFinal && yigin.length) continue; // pencere açıkken arkadaki metne yazma
      if (r.isFinal) {
        // Android Chrome sürekli modda önceki cümleyi tekrar gönderebiliyor: sadece yeni kısmı al
        const tam = t.trim();
        if (ANDROID && sonFinal && tam.toLocaleLowerCase('tr-TR').startsWith(sonFinal.toLocaleLowerCase('tr-TR'))) t = tam.slice(sonFinal.length);
        if (ANDROID && sonFinal && tam.toLocaleLowerCase('tr-TR') === sonFinal.toLocaleLowerCase('tr-TR')) continue;
        sonFinal = tam;
        if (!t.trim()) continue;
        if (/(^|\s)yeni satır(?=\s|$)/iu.test(t) && !/(^|\s)yeni paragraf(?=\s|$)/iu.test(t)) {
          const parcalar = t.split(/(?:^|\s)yeni satır(?=\s|$)/iu);
          parcalar.forEach((p, j) => {
            if (p.trim()) editor.chain().focus().insertContent(sesDuzelt(p, imlecOncesi())).run();
            if (j < parcalar.length - 1) editor.chain().focus().setHardBreak().run();
          });
        } else if (/(^|\s)yeni paragraf(?=\s|$)/iu.test(t)) {
          const parcalar = t.split(/(?:^|\s)yeni paragraf(?=\s|$)/iu);
          parcalar.forEach((p, j) => {
            if (p.trim()) editor.chain().focus().insertContent(sesDuzelt(p, imlecOncesi())).run();
            if (j < parcalar.length - 1) editor.chain().focus().splitBlock().run();
          });
        } else if (/^\s*dipnot\s*$/i.test(t)) {
          sesAcik = false; try { ses.stop(); } catch (er) {} sesDurum();
          dipnotPenceresi(null, null);
        } else {
          const metin = sesDuzelt(t, imlecOncesi());
          if (metin) editor.chain().focus().insertContent(metin).run();
        }
      } else gecici += t;
    }
    $('#ses-gecici').textContent = gecici || (sonFinal ? '✓ yazıldı: ' + sonFinal.slice(-60) : '');
  }
}
function sesDurum() {
  $('#ses-btn').classList.toggle('dinliyor', sesAcik);
  $('#ses-bant').hidden = !sesAcik;
  if (!sesAcik) $('#ses-gecici').textContent = '';
}

// ---------- arayüz ----------
const IKON = {
  kamera: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  resim: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 8"/></svg>',
  mik: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  geri: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
  ileri: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/></svg>',
  alinti: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 7h4v4H7zM7 11c0 3-1 5-3 6M15 7h4v4h-4zM15 11c0 3-1 5-3 6"/></svg>',
};

function arayuz() {
  document.body.innerHTML = `
  <header class="ust">
    <div class="marka"><div class="logo">T</div><div><div class="ad">Tez Masası</div><div class="alt-ad" id="tez-adi"></div></div><button id="drive-cip" class="drive-cip" data-komut="drive" title="Google Drive eşitleme">Drive</button></div>
    <div class="arac" role="toolbar" aria-label="Biçim">
      <button class="vurgu" data-komut="dipnot" title="İmlecin olduğu yere dipnot ekle">¹ Dipnot</button>
      <button id="ses-btn" class="ses" data-komut="ses" title="Konuşarak yaz">${IKON.mik}<span>Konuş</span></button>
      <select id="blok-turu" aria-label="Paragraf türü">
        <option value="0">Normal metin</option><option value="1">Bölüm başlığı</option><option value="2">Alt başlık</option><option value="3">Alt-alt başlık</option>
      </select>
      <button data-komut="paragraf" title="Yeni paragraf (Enter)" aria-label="Yeni paragraf">¶</button>
      <button data-komut="bold" title="Kalın (Ctrl+B)"><b>K</b></button>
      <button data-komut="italic" title="İtalik (Ctrl+I)"><i>İ</i></button>
      <button data-komut="underline" title="Altı çizili (Ctrl+U)"><u>A</u></button>
      <button data-komut="alinti" title="Blok alıntı (uzun alıntılar için)">${IKON.alinti}</button>
      <button data-komut="ocr" title="Kitap/makale sayfasının fotoğrafından metin çıkar">${IKON.kamera}<span>Fotoğraftan</span></button>
      <button data-komut="sekil" title="Resim / şekil ekle">${IKON.resim}<span>Şekil</span></button>
      <button data-komut="ham" class="ham-btn" title="Seçili metni ham alıntı olarak işaretle / kaldır">Ham</button>
      <button data-komut="undo" title="Geri al" aria-label="Geri al">${IKON.geri}</button>
      <button data-komut="redo" title="Yinele" aria-label="Yinele">${IKON.ileri}</button>
    </div>
    <div class="sag-arac">
      <button data-komut="yardim" title="Nasıl kullanılır" aria-label="Nasıl kullanılır">?</button>
      <button data-komut="bilgi">Tez bilgileri</button>
      <button data-komut="surum">Sürümler</button>
      <button data-komut="yedek">Yedek</button>
      <button class="beyaz" data-komut="word">Word'e aktar</button>
      <span id="durum" class="durum">Açılıyor…</span>
    </div>
  </header>
  <div id="ses-bant" class="ses-bant" hidden><span class="nokta"></span> Dinliyorum… <span id="ses-gecici"></span><label class="kutu kucuk"><input type="checkbox" id="oto-nokta"> Duraklayınca nokta koy</label><span class="soluk kucuk">Komutlar: nokta · virgül · iki nokta · soru işareti · ünlem · tırnak aç/kapat · parantez aç/kapat · yeni paragraf · yeni satır · dipnot</span></div>
  <div class="govde">
    <aside class="panel sol" id="p-plan" aria-label="Tez planı">
      <div class="panel-baslik">TEZ PLANI</div>
      <div id="plan-liste" class="plan-liste"></div>
      <button class="ikincil kucuk" data-komut="bolum-ekle">+ Bölüm ekle</button>
      <div id="istatistik" class="istatistik"></div>
    </aside>
    <main class="orta" id="p-yaz">
      <div id="kaldigin" class="kaldigin" hidden></div>
      <div class="sayfa"><div id="editor"></div></div>
    </main>
    <aside class="panel sag" id="p-sag" aria-label="Dipnotlar ve kaynaklar">
      <div class="sekmeler ust-sekme">
        <button class="sekme aktif" data-sag="dipnot">Dipnotlar</button>
        <button class="sekme" data-sag="kaynak">Kaynaklar</button>
      </div>
      <div data-sag-icerik="dipnot"><div id="dipnot-liste" class="liste"></div></div>
      <div data-sag-icerik="kaynak" hidden>
        <div class="satir-buton"><input id="kaynak-ara" type="search" placeholder="Kaynaklarda ara…" style="flex:1"></div>
        <div class="satir-buton"><button class="birincil kucuk" data-komut="kaynak-yeni">+ Kaynak</button><button class="ikincil kucuk" data-komut="karar-yeni">+ Karar yapıştır</button></div>
        <div id="kaynak-liste" class="liste"></div>
      </div>
    </aside>
  </div>
  <nav class="alt-menu" aria-label="Bölümler">
    <button data-mobil="yaz" class="aktif">Yaz</button>
    <button data-mobil="plan">Plan</button>
    <button data-mobil="dipnot">Dipnotlar</button>
    <button data-mobil="kaynak">Kaynaklar</button>
    <button data-mobil="diger">Diğer</button>
  </nav>`;
}

function sagSekme(ad) {
  $$('[data-sag]').forEach((b) => b.classList.toggle('aktif', b.dataset.sag === ad));
  $$('[data-sag-icerik]').forEach((d) => { d.hidden = d.dataset.sagIcerik !== ad; });
}

function mobil(ad) {
  $$('[data-mobil]').forEach((b) => b.classList.toggle('aktif', b.dataset.mobil === ad));
  if (ad === 'diger') {
    modalAc(`<h2>Diğer</h2><div class="dikey">
      <button class="ikincil" data-g="yardim">Nasıl kullanılır</button>
      <button class="ikincil" data-g="bilgi">Tez bilgileri ve ön sayfalar</button>
      <button class="ikincil" data-g="surum">Sürüm geçmişi</button>
      <button class="ikincil" data-g="yedek">Yedek indir / yükle</button>
      <button class="birincil" data-g="word">Word'e aktar</button></div>
      <div class="butonlar"><button class="ikincil" data-kapat>Kapat</button></div>`, (m, kapat) => {
      m.addEventListener('click', (e) => { const g = e.target.dataset.g; if (g) { kapat(); komut(g); } });
    });
    mobil('yaz');
    return;
  }
  document.body.dataset.mobil = ad;
  if (ad === 'dipnot' || ad === 'kaynak') sagSekme(ad);
}

function komut(k) {
  const c = editor.chain().focus();
  switch (k) {
    case 'dipnot': dipnotPenceresi(null, null); break;
    case 'sekil': sekilPenceresi(null, null); break;
    case 'ocr': ocrPenceresi(); break;
    case 'drive': drivePenceresi(); break;
    case 'yardim': tanitim(); break;
    case 'ses': sesBaslat(); break;
    case 'paragraf': c.splitBlock().run(); break;
    case 'bold': c.toggleBold().run(); break;
    case 'italic': c.toggleItalic().run(); break;
    case 'underline': c.toggleUnderline().run(); break;
    case 'alinti': c.toggleBlockquote().run(); break;
    case 'ham': c.toggleMark('ham').run(); break;
    case 'undo': c.undo().run(); break;
    case 'redo': c.redo().run(); break;
    case 'bilgi': tezBilgileriPenceresi(); break;
    case 'surum': surumlerPenceresi(); break;
    case 'yedek': yedekPenceresi(); break;
    case 'word': wordeAktar(); break;
    case 'kaynak-yeni': kaynakPenceresi(null); break;
    case 'karar-yeni': kaynakPenceresi(null); setTimeout(() => { const b = $('.modal [data-tur="karar"]'); if (b) b.click(); setTimeout(() => $('.modal [data-yapistir]')?.focus(), 50); }, 20); break;
    case 'bolum-ekle': {
      const son = editor.state.doc.content.size;
      editor.chain().focus().insertContentAt(son, [{ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'YENİ BÖLÜM' }] }, { type: 'paragraph' }]).run();
      editor.commands.setTextSelection(son + 1);
      mobil('yaz');
      break;
    }
    default:
  }
}

function olaylar() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-komut]');
    if (b && !b.closest('.modal')) { komut(b.dataset.komut); return; }
    const pl = e.target.closest('.plan-oge');
    if (pl) { const pos = +pl.dataset.pos; editor.chain().focus().setTextSelection(pos + 1).scrollIntoView().run(); gorunur(pos); mobil('yaz'); return; }
    const dn = e.target.closest('.dn-oge');
    if (dn) {
      const k = dipnotKonumlari()[+dn.dataset.i];
      if (k) { editor.chain().focus().setTextSelection(k.pos).scrollIntoView().run(); gorunur(k.pos); dipnotPenceresi(k.pos, k.veri); }
      return;
    }
    const ko = e.target.closest('.kaynak-oge');
    if (ko) { kaynakPenceresi(ko.dataset.id); return; }
    const sg = e.target.closest('[data-sag]');
    if (sg) { sagSekme(sg.dataset.sag); return; }
    const mb = e.target.closest('[data-mobil]');
    if (mb) { mobil(mb.dataset.mobil); return; }
  });
  $('#blok-turu').addEventListener('change', (e) => {
    const v = +e.target.value;
    if (v) editor.chain().focus().setHeading({ level: v }).run(); else editor.chain().focus().setParagraph().run();
  });
  $('#kaynak-ara').addEventListener('input', kaynaklarCiz);
  const on = $('#oto-nokta');
  on.checked = otoNokta;
  on.addEventListener('change', () => { otoNokta = on.checked; try { localStorage.setItem('otoNokta', otoNokta ? '1' : '0'); } catch (e) {} });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); kaydetSimdi(); }
    if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 'd') { e.preventDefault(); dipnotPenceresi(null, null); }
  });
}

function gorunur(pos) {
  try {
    const dom = editor.view.domAtPos(pos).node;
    const el = dom.nodeType === 1 ? dom : dom.parentElement;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  } catch (e) {}
}

function kaldiginYer() {
  const pos = Math.min(S.imlec || 1, editor.state.doc.content.size);
  const b = bulunduguBaslik(pos);
  const kutu = $('#kaldigin');
  if (!S.guncelleme) return;
  kutu.hidden = false;
  kutu.innerHTML = `<div><b>Kaldığın yer:</b> ${esc(b ? b.text : 'tezin başı')} <span class="soluk kucuk">· son çalışma ${saat(S.guncelleme)}</span></div><button class="birincil kucuk" data-devam>Devam et</button><button class="kucuk-btn" data-gizle aria-label="Kapat">✕</button>`;
  $('[data-devam]', kutu).onclick = () => { editor.chain().focus().setTextSelection(pos).scrollIntoView().run(); gorunur(pos); kutu.hidden = true; };
  $('[data-gizle]', kutu).onclick = () => { kutu.hidden = true; };
}

async function baslat() {
  arayuz();
  if (__BETA__) { const r = document.createElement('div'); r.className = 'deneme-rozet'; r.textContent = 'DENEME SÜRÜMÜ'; document.body.appendChild(r); }
  let kayit = null;
  try { kayit = await oku('proje'); } catch (e) { console.error(e); }
  if (kayit) {
    S.proje = { ...VARSAYILAN_PROJE(), ...kayit.proje };
    S.kaynaklar = kayit.kaynaklar || [];
    S.imlec = kayit.imlec || 1;
    S.guncelleme = kayit.guncelleme || 0;
    sonKayit = S.guncelleme;
  }
  stilAyarla(S.proje.atifStili);
  editor = new Editor({
    element: $('#editor'),
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, codeBlock: false, code: false, horizontalRule: false, link: { openOnClick: false } }),
      Dipnot, Ham, Sekil,
    ],
    content: kayit?.doc || VARSAYILAN_DOC,
    editorProps: { attributes: { class: 'tez-metin', spellcheck: 'true', lang: 'tr' } },
    onUpdate: ({ transaction }) => { if (!transaction.getMeta('sessiz')) kaydetPlanla(); hepsiniCiz(); },
    onSelectionUpdate: () => { araclarGuncelle(); clearTimeout(cizZam); cizZam = setTimeout(planCiz, 250); },
  });
  window.__tez = { editor, S, sesDuzelt, otoNoktaAyarla: (v) => { otoNokta = v; } };
  olaylar();
  hepsiniCiz();
  $('#tez-adi').textContent = S.proje.baslik || 'Selçuk SBE · Kamu Hukuku kılavuzu';
  durum(kayit ? 'Cihazda kayıtlı' : 'Yeni tez', true);
  kaldiginYer();
  // günlük otomatik sürüm
  const gun = new Date().toISOString().slice(0, 10);
  try {
    if (kayit && (await oku('sonSurumGunu')) !== gun) { await surumEkle(kayit, 'Günlük otomatik'); await yaz('sonSurumGunu', gun); }
  } catch (e) {}
  kaliciIste();
  const linkten = await linktenYukle(kayit);
  driveEsitle(false);
  let gordu = false;
  try { gordu = localStorage.getItem('tanitimGoruldu') === '1'; } catch (e) { /* */ }
  if (!gordu && (!kayit || linkten)) tanitim();
}

// ?plan=ad → planlar/ad.json dosyasını sorarak yükler (önce mevcut hali sürüm olarak saklar)
const iosMu = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const uygulamaModu = () => { try { return navigator.standalone === true || matchMedia('(display-mode: standalone)').matches; } catch (e) { return false; } };

async function linktenYukle(kayit) {
  let ad = null;
  try { ad = new URLSearchParams(location.search).get('plan'); } catch (e) { return false; }
  if (!ad) return false;
  try { history.replaceState(null, '', location.pathname); } catch (e) { /* */ }
  if (!/^[a-z0-9-]{1,60}$/.test(ad)) return false;
  // iPhone: Safari ile ana ekran uygulamasının hafızası ayrı; önce ana ekrana eklenmeli
  if (iosMu() && !uygulamaModu()) {
    await new Promise((res) => modalAc(`<h2>Önce ana ekrana ekleyin</h2>
      <p>iPhone'da Safari'de yüklenen tez, ana ekrandaki uygulamaya geçmez. Bu yüzden:</p>
      <ol><li>Alttaki <b>Paylaş</b> düğmesine, sonra <b>Ana Ekrana Ekle</b>'ye dokunun.</li>
      <li>Ana ekrandaki <b>Tez Masası</b> simgesinden açın.</li>
      <li><b>Diğer → Yedek indir / yükle</b> penceresinde <b>Hazır plan kodu</b> kutusuna <b>${esc(ad)}</b> yazıp <b>Hazır planı yükle</b>'ye dokunun.</li></ol>
      <div class="butonlar"><button class="birincil" data-kapat>Anladım</button></div>`, null, res));
    return false;
  }
  return planYukle(ad, !!kayit);
}

async function planYukle(ad, veriVar) {
  if (!/^[a-z0-9-]{1,60}$/.test(ad)) { bildir('Plan kodu geçersiz.'); return false; }
  let v;
  try {
    const r = await fetch(`planlar/${ad}.json`, { cache: 'no-store' });
    if (!r.ok) throw new Error('yok');
    v = await r.json();
    if (v.tezMasasi !== 1 || !v.doc || !v.proje || !Array.isArray(v.kaynaklar)) throw new Error('biçim');
    editor.schema.nodeFromJSON(v.doc); // bozuk belge ise burada durur, mevcut veriye dokunulmaz
  } catch (e) {
    bildir('Plan açılamadı. İnternet bağlantısını ve kodu kontrol edin.');
    return false;
  }
  const dolu = veriVar && editor.getText().trim().length > 200;
  const soru = dolu
    ? 'Hazır bir tez planı yüklenecek. Ekrandaki metin değişir; şu anki hali önce Sürümler’e kaydedilir. Yüklensin mi?'
    : 'Hazır bir tez planı var (bölüm başlıkları, notlar ve kaynaklar). Yüklensin mi?';
  if (!(await onay(soru, 'Yükle', 'Vazgeç'))) { bildir('Plan yüklenmedi.'); return false; }
  try {
    if (veriVar) await surumEkle({ ...S, doc: editor.getJSON() }, 'Plan yüklemeden önce');
    veriyiYukle(v);
    await kaydetSimdi();
    const k = $('#kaldigin'); if (k) k.hidden = true;
    bildir('Plan yüklendi.');
    return true;
  } catch (e) {
    console.error(e);
    bildir('Plan yüklenirken hata oluştu.');
    return false;
  }
}

baslat();
