import {
  Document, Packer, Paragraph, TextRun, FootnoteReferenceRun, AlignmentType, HeadingLevel,
  Header, PageNumber, ImageRun, NumberFormat, TableOfContents, PageBreak, TabStopType, LineRuleType,
} from 'docx';
import { tumDipnotlar, kaynakca, buyuk, kullanilanKaynaklar, stilAyarla } from './atif.js';

const CM = 567; // 1 cm = 567 twip
const SATIR_15 = 360; // 1,5 satır
const SATIR_1 = 240;

const kenar = { top: 3.5 * CM, left: 3.5 * CM, right: 3 * CM, bottom: 3 * CM, header: 2.5 * CM, footer: 2.5 * CM };

function ustBilgi() {
  return new Header({
    children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ children: [PageNumber.CURRENT], font: 'Times New Roman', size: 24 })] })],
  });
}

const run = (t, o = {}) => new TextRun({ text: t, font: 'Times New Roman', size: o.size || 24, bold: o.b, italics: o.i, underline: o.u ? {} : undefined });

function parcaRuns(parcalar, size) {
  return parcalar.map((p) => run(p.t, { b: p.b, i: p.i, size }));
}

const ortaBaslik = (t, o = {}) => new Paragraph({
  alignment: AlignmentType.CENTER,
  spacing: { before: o.before ?? 0, after: o.after ?? 240, line: SATIR_1 },
  pageBreakBefore: o.yeniSayfa,
  children: [run(t, { b: true })],
});

const govdeP = (children, o = {}) => new Paragraph({
  alignment: AlignmentType.JUSTIFIED,
  spacing: { line: o.line || SATIR_15, lineRule: LineRuleType.AUTO, after: o.after ?? 0 },
  indent: o.indent || { firstLine: CM },
  children,
});

// Editör belgesindeki tüm dipnot düğümlerini sırayla bul
export function dipnotlariTopla(json) {
  const list = [];
  const gez = (n) => {
    if (n.type === 'dipnot') list.push(n.attrs?.veri || {});
    (n.content || []).forEach(gez);
  };
  gez(json);
  return list;
}

export { kullanilanKaynaklar };

// JPEG başlığından en/boy oku
function resimBoyutu(b) {
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xFF) { i++; continue; }
    const m = b[i + 1];
    if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8] };
    i += 2 + ((b[i + 2] << 8) | b[i + 3]);
  }
  return { w: 4, h: 3 };
}

const metinKelime = (t) => (t || '').trim().split(/\s+/).filter(Boolean).length;

export async function wordOlustur({ proje, doc, kaynaklar }) {
  stilAyarla(proje && proje.atifStili);
  const dnVeri = dipnotlariTopla(doc);
  const dnMetin = tumDipnotlar(dnVeri, kaynaklar);
  const footnotes = {};
  dnMetin.forEach((parcalar, i) => {
    footnotes[i + 1] = {
      children: [new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { line: SATIR_1 },
        indent: { left: 0.4 * CM, hanging: 0.4 * CM },
        children: [run(' ', { size: 20 }), ...parcaRuns(parcalar, 20)],
      })],
    };
  });

  // --- Gövde ---
  let dnSayac = 0;
  let sekilNo = 0;
  const bolumler = [[]]; // her ana bölüm ayrı Word bölümü (ilk sayfasında numara yazılmaz)
  let govde = bolumler[0];
  let ilkBolum = true;
  const satirIci = (nodes, size, koyu) => {
    const out = [];
    (nodes || []).forEach((n) => {
      if (n.type === 'text') {
        const m = (n.marks || []).map((x) => x.type);
        out.push(run(n.text, { b: koyu || m.includes('bold'), i: m.includes('italic'), u: m.includes('underline'), size }));
      } else if (n.type === 'dipnot') {
        dnSayac += 1;
        out.push(new FootnoteReferenceRun(dnSayac));
      } else if (n.type === 'hardBreak') {
        out.push(new TextRun({ break: 1 }));
      }
    });
    return out;
  };
  const blok = (n, ic = {}) => {
    if (n.type === 'heading') {
      const lv = n.attrs?.level || 1;
      if (lv === 1) {
        if (!ilkBolum || govde.length) { govde = []; bolumler.push(govde); }
        ilkBolum = false;
      }
      govde.push(new Paragraph({
        heading: [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3][lv - 1],
        alignment: lv === 1 ? AlignmentType.CENTER : AlignmentType.JUSTIFIED,
        spacing: { before: 240, after: 120, line: SATIR_1 },
        indent: lv === 1 ? undefined : { firstLine: CM },
        keepNext: lv > 1,
        children: satirIci(n.content, 24, true),
      }));
    } else if (n.type === 'paragraph') {
      const runs = satirIci(n.content, ic.size);
      if (!runs.length) return;
      if (ic.alinti) {
        govde.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { line: SATIR_1, after: 120 }, indent: { left: CM, right: CM }, children: runs }));
      } else govde.push(govdeP(runs, { after: 0 }));
    } else if (n.type === 'sekil') {
      const a = n.attrs || {};
      if (!a.src) return;
      sekilNo += 1;
      const ikili = Uint8Array.from(atob(a.src.split(',')[1] || ''), (c) => c.charCodeAt(0));
      const boyut = resimBoyutu(ikili);
      let genPx = Math.round(548 * (a.genislik || 100) / 100); // metin genişliği 14,5 cm ≈ 548 px
      let yukPx = Math.round(genPx * boyut.h / boyut.w);
      if (yukPx > 760) { genPx = Math.round(genPx * 760 / yukPx); yukPx = 760; } // sayfa yüksekliğini aşmasın
      govde.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, keepNext: true, spacing: { before: 240, after: 120, line: SATIR_1 }, children: [run(`Şekil-${sekilNo}: `, { b: true, size: 22 }), run(a.baslik || '', { b: true, size: 22 })] }));
      govde.push(new Paragraph({ alignment: AlignmentType.CENTER, keepNext: !!a.kaynak, spacing: { after: a.kaynak ? 120 : 240 }, children: [new ImageRun({ type: 'jpg', data: ikili, transformation: { width: genPx, height: yukPx } })] }));
      if (a.kaynak) govde.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { before: 120, after: 240, line: SATIR_1 }, children: [run('Kaynak: ' + a.kaynak, { size: 20 })] }));
    } else if (n.type === 'blockquote') {
      (n.content || []).forEach((c) => blok(c, { alinti: true, size: 22 }));
    } else if (n.type === 'bulletList' || n.type === 'orderedList') {
      (n.content || []).forEach((li, i) => (li.content || []).forEach((c) => {
        if (c.type === 'paragraph') {
          const isaret = n.type === 'orderedList' ? `${i + 1}. ` : '• ';
          govde.push(govdeP([run(isaret), ...satirIci(c.content)], { indent: { left: CM, hanging: 0.5 * CM } }));
        } else blok(c);
      }));
    }
  };
  (doc.content || []).forEach((n) => blok(n));

  // --- Kaynakça ---
  const kc = kaynakca(kaynaklar, kullanilanKaynaklar(dnVeri), dnVeri);
  const kcP = (parcalar) => new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: SATIR_1, after: 120 },
    indent: { left: CM, hanging: CM },
    children: parcaRuns(parcalar, 24),
  });
  const kaynakcaBolumu = [
    new Paragraph({ heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [run('KAYNAKÇA', { b: true })] }),
    ...kc.basili.map(kcP),
  ];
  if (kc.internet.length) {
    kaynakcaBolumu.push(new Paragraph({ spacing: { before: 240, after: 120 }, children: [run('İnternet Kaynakları', { b: true })] }));
    kaynakcaBolumu.push(...kc.internet.map(kcP));
  }

  // --- Ön sayfalar ---
  const p = proje || {};
  const bos = () => new Paragraph({ children: [] });
  // Dış kapak (Ek-4): kurum satırları 14 punto koyu 1,5 satır; tez adı 16 koyu; Ad SOYAD; DOKTORA TEZİ 14; Danışman; en altta Şehir-Yıl 12 koyu
  const satir = (t, size, o = {}) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { line: o.line || SATIR_15, lineRule: LineRuleType.AUTO, before: o.before || 0, after: o.after || 0 }, children: [run(t, { b: o.b !== false, size })] });
  const kapakYap = (ic) => [
    satir('T.C.', 28), satir('SELÇUK ÜNİVERSİTESİ', 28), satir('SOSYAL BİLİMLER ENSTİTÜSÜ', 28),
    satir(`${buyuk(p.anabilim || 'Kamu Hukuku')} ANABİLİM DALI`, 28),
    ...(p.bilimDali ? [satir(`${buyuk(p.bilimDali)} BİLİM DALI`, 28)] : []),
    satir(buyuk(p.baslik || 'TEZ BAŞLIĞI'), 32, { before: 2200, line: SATIR_1 }),
    satir(p.yazar || '[Ad SOYAD]', 28, { before: 1200 }),
    satir('DOKTORA TEZİ', 28, { before: 600 }),
    satir('Danışman', 24, { before: 1200 }),
    satir(p.danisman || '[Unvan Ad SOYAD]', 24, { b: false }),
    ...(ic && p.destek ? [satir(p.destek, 22, { before: 600, b: false, line: SATIR_1 })] : []),
    satir(`${p.sehir || 'Konya'}-${p.yil || new Date().getFullYear()}`, 24, { before: ic && p.destek ? 1200 : 1800 }),
  ];
  const p_ = p;
  const kapak = kapakYap(false);
  const icKapak = kapakYap(true);

  // Ön sayfa başlıkları içindekilere girsin diye başlık stiliyle yazılır
  const onBaslik = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER, spacing: { before: 0, after: 240, line: SATIR_1 }, children: [run(t, { b: true })] });
  const metinParagraflari = (t) => (t || '').split(/\n+/).filter((x) => x.trim()).map((x) => govdeP([run(x.trim())], { line: SATIR_1, after: 120 }));
  const onBolumler = [];
  if (p.onsoz && p.onsoz.trim()) onBolumler.push([onBaslik('ÖNSÖZ'), ...metinParagraflari(p.onsoz)]);
  onBolumler.push([onBaslik('ÖZET'), ortaBaslik(buyuk(p.baslik || '')), ...metinParagraflari(p.ozet),
    new Paragraph({ spacing: { before: 240 }, children: [run('Anahtar Kelimeler: ', { b: true }), run(p.anahtar || '')] })]);
  onBolumler.push([onBaslik('ABSTRACT'), ortaBaslik(buyuk(p.baslikEn || '')), ...metinParagraflari(p.abstract),
    new Paragraph({ spacing: { before: 240 }, children: [run('Keywords: ', { b: true }), run(p.keywords || '')] })]);
  onBolumler.push([ortaBaslik('İÇİNDEKİLER'), new TableOfContents('İçindekiler', { hyperlink: true, headingStyleRange: '1-3' })]);
  const kis = (p.kisaltmalar || []).filter((k) => k.k && k.a).sort((a, b) => a.k.localeCompare(b.k, 'tr'));
  if (kis.length) {
    onBolumler.push([onBaslik('KISALTMALAR'), ...kis.map((k) => new Paragraph({
      spacing: { line: SATIR_15 },
      tabStops: [{ type: TabStopType.LEFT, position: 3 * CM }],
      children: [run(k.k), run('\t: ' + k.a)],
    }))]);
  }

  // Her bölüm ayrı Word bölümü: ilk sayfa üst bilgisi boş (numara yazılmaz ama sayılır), numara devam eder
  const bosUst = () => new Header({ children: [new Paragraph({ children: [] })] });
  const bolumYap = (children, numara) => ({
    properties: { titlePage: true, page: { margin: kenar, pageNumbers: numara } },
    headers: { default: ustBilgi(), first: bosUst() },
    children,
  });
  const govdeBolumleri = bolumler.filter((b) => b.length);
  const heading = (size) => ({ run: { font: 'Times New Roman', size, bold: true, color: '000000' }, paragraph: { spacing: { before: 240, after: 120 } } });
  const d = new Document({
    creator: p_.yazar || '',
    title: p_.baslik || 'Tez',
    features: { updateFields: true },
    styles: {
      default: {
        document: { run: { font: 'Times New Roman', size: 24 } },
        heading1: heading(24), heading2: heading(24), heading3: heading(24),
      },
    },
    footnotes,
    sections: [
      { properties: { page: { margin: kenar } }, children: kapak },
      { properties: { page: { margin: kenar } }, children: [new Paragraph({ children: [] })] }, // boş sayfa (numarasız)
      { properties: { page: { margin: kenar } }, children: icKapak },
      ...onBolumler.map((c, i) => bolumYap(c, i === 0 ? { start: 1, formatType: NumberFormat.LOWER_ROMAN } : { formatType: NumberFormat.LOWER_ROMAN })),
      ...govdeBolumleri.map((c, i) => bolumYap(c, i === 0 ? { start: 1, formatType: NumberFormat.DECIMAL } : { formatType: NumberFormat.DECIMAL })),
      bolumYap(kaynakcaBolumu, { formatType: NumberFormat.DECIMAL }),
    ],
  });
  return Packer.toBlob(d);
}

export { metinKelime };
