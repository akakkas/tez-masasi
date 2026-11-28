import assert from 'node:assert/strict';
import { tumDipnotlar, kaynakca, duzMetin, kararAyristir, kullanilanKaynaklar } from '../src/atif.js';

const lib = [
  { id: 'k1', tur: 'kitap', yazarlar: [{ soyad: 'Eren', ad: 'Fikret' }], baslik: 'Borçlar Hukuku Genel Hükümler', kisaAd: 'Genel Hükümler', baski: '25. Baskı', sehir: 'Ankara', yil: '2020' },
  { id: 'k2', tur: 'kitap', yazarlar: [{ soyad: 'Eren', ad: 'Fikret' }], baslik: 'Borçlar Hukuku Özel Hükümler', kisaAd: 'Özel Hükümler', sehir: 'Ankara', yil: '2022' },
  { id: 'k3', tur: 'kitap', yazarlar: [{ soyad: 'Sümer', ad: 'Halûk Hâdi' }], baslik: 'İş Hukuku Uygulamaları', baski: '7. Baskı', yayinevi: 'Seçkin Yayınevi', sehir: 'Ankara', yil: '2019' },
  { id: 'm1', tur: 'makale', yazarlar: [{ soyad: 'Çelik', ad: 'Ayşe' }], baslik: 'Zincirleme Suç', dergi: 'SÜHFD', cilt: '30', sayi: '2', yil: '2022', sayfaAraligi: '100-140' },
  { id: 'r1', tur: 'karar', mahkeme: 'Y.', daire: '2.HD.', tarih: '10.11.1999', esas: '1999/9576', karar: '1999/12093', yayin: 'YKD.', yayinDetay: 'C. 26, S. 4, 2000, s. 525-527' },
  { id: 'r2', tur: 'karar', mahkeme: 'İstanbul BAM', daire: '18.HD.', tarih: '21.01.2020', esas: '2018/13', karar: '2020/124', yayin: 'Uyap-Mevzuat Programı' },
  { id: 'i1', tur: 'internet', kurum: 'Adalet Bakanlığı', baslik: 'Yargı Paketi', kisaAd: 'Yargı Paketi', url: 'https://adalet.gov.tr', erisim: '01.11.2026' },
  { id: 't1', tur: 'tez', yazarlar: [{ soyad: 'Kaya', ad: 'Can' }], baslik: 'Hapis Cezası', universite: 'Selçuk Üniversitesi', enstitu: 'Sosyal Bilimler Enstitüsü', sehir: 'Konya', yil: '2020' },
  { id: 'b1', tur: 'bolum', yazarlar: [{ soyad: 'Ateş', ad: 'Ece' }], baslik: 'Kast', kitapBaslik: 'Prof. Dr. X Armağanı', editor: 'VELİ, Ali', yayinevi: 'Seçkin', sehir: 'Ankara', yil: '2021', sayfaAraligi: '10-30' },
  { id: 'e1', tur: 'kitap', yazarlar: [{ soyad: 'Erdoğan', ad: 'Mustafa' }], baslik: 'Ceza Hukuku', sehir: 'Ankara', yil: '2018' },
  { id: 'e2', tur: 'kitap', yazarlar: [{ soyad: 'Erdoğan', ad: 'Ali' }], baslik: 'İdare Hukuku', sehir: 'Ankara', yil: '2019' },
  { id: 'a1', tur: 'basvuru', mahkeme: 'AYM', basvuruAdi: 'Mehmet Yılmaz Başvurusu', bNo: '2013/1234', tarih: '12.03.2015' },
  { id: 'a2', tur: 'basvuru', mahkeme: 'AİHM', basvuruAdi: 'Öcalan/Türkiye', buyukDaire: true, bNo: '46221/99', tarih: '12.05.2005' },
  { id: 'v1', tur: 'mevzuat', no: '5271', baslik: 'Ceza Muhakemesi Kanunu', rgTarih: '17.12.2004', rgSayi: '25673' },
  { id: 'kv', tur: 'kitap', kurum: 'Kişisel Verileri Koruma Kurumu', baslik: 'Uygulama Rehberi', sehir: 'Ankara', yil: '2019' },
  { id: 'y1', tur: 'kitap', baslik: 'Ceza Muhakemesi Rehberi', sehir: 'Ankara', yil: '2020' },
  { id: 'y2', tur: 'kitap', baslik: 'İnfaz Rehberi', sehir: 'Ankara', yil: '2021' },
];

const fn = [
  { kalemler: [{ sourceId: 'k1', sayfa: '20' }] },
  { kalemler: [{ sourceId: 'k1', sayfa: '15' }] },
  { kalemler: [{ sourceId: 'k3', sayfa: '5' }] },
  { kalemler: [{ sourceId: 'k3', sayfa: '6' }, { sourceId: 'm1', sayfa: '110', onEk: 'Ayrıca bkz.' }] },
  { kalemler: [{ sourceId: 'r1' }] },
  { aciklama: 'Aksi görüş için', kalemler: [{ sourceId: 'm1', sayfa: '120', onEk: 'Bkz.' }] },
  { kalemler: [{ sourceId: 't1', sayfa: '44', aktaran: { sourceId: 'b1', sayfa: '12' } }] },
  { kalemler: [{ sourceId: 'i1' }] },
  { kalemler: [{ sourceId: 'i1' }] },
  { aciklama: 'Yazarın notu.' },
  { kalemler: [{ sourceId: 'k2', sayfa: '7' }] },
  { kalemler: [{ sourceId: 'e1', sayfa: '25' }] },
  { kalemler: [{ sourceId: 'e2', sayfa: '30' }] },
  { kalemler: [{ sourceId: 'e1', sayfa: '26' }] },
  { kalemler: [{ sourceId: 'a1', sayfa: '45' }] },
  { kalemler: [{ sourceId: 'a2', sayfa: '50' }] },
  { kalemler: [{ sourceId: 'v1', sayfa: '250' }] },
  { kalemler: [{ sourceId: 'r2' }] },
  { kalemler: [{ sourceId: 'k3', sayfa: 'm. 141, N. 12' }] },
  { kalemler: [{ sourceId: 'kv', sayfa: '3' }] },
  { aciklama: 'Aksi görüş için.', kalemler: [{ sourceId: 'k1', sayfa: '9', onEk: 'Bkz.' }] },
  { kalemler: [{ sourceId: 'y1', sayfa: '3' }] },
  { kalemler: [{ sourceId: 'y2', sayfa: '3' }] },
  { kalemler: [{ sourceId: 'y1', sayfa: '4' }] },
];

const out = tumDipnotlar(fn, lib).map(duzMetin);
out.forEach((s, i) => console.log(i + 1, s));

const bekle = [
  'EREN, Fikret, Borçlar Hukuku Genel Hükümler, 25. Baskı, Ankara 2020, s. 20.',
  'EREN, Genel Hükümler, s. 15.',
  'SÜMER, Halûk Hâdi, İş Hukuku Uygulamaları, 7. Baskı, Seçkin Yayınevi, Ankara 2019, s. 5.',
  'SÜMER, s. 6; ayrıca bkz. ÇELİK, Ayşe, "Zincirleme Suç", SÜHFD, C. 30, S. 2, 2022, s. 110.',
  'Y. 2.HD. 10.11.1999, E. 1999/9576 K. 1999/12093, (YKD., C. 26, S. 4, 2000, s. 525-527).',
  'Aksi görüş için bkz. ÇELİK, s. 120.',
  'KAYA, Can, Hapis Cezası (Yayımlanmamış Doktora Tezi), Selçuk Üniversitesi Sosyal Bilimler Enstitüsü, Konya 2020, s. 44, aktaran: ATEŞ, Ece, "Kast", Prof. Dr. X Armağanı, (Ed. VELİ, Ali), Seçkin, Ankara 2021, s. 12.',
  'Adalet Bakanlığı, "Yargı Paketi", https://adalet.gov.tr (Erişim Tarihi: 01.11.2026).',
  'Adalet Bakanlığı, Yargı Paketi.',
  'Yazarın notu.',
  'EREN, Fikret, Borçlar Hukuku Özel Hükümler, Ankara 2022, s. 7.',
  'ERDOĞAN, Mustafa, Ceza Hukuku, Ankara 2018, s. 25.',
  'ERDOĞAN, Ali, İdare Hukuku, Ankara 2019, s. 30.',
  'ERDOĞAN, Mustafa, s. 26.',
  'AYM, Mehmet Yılmaz Başvurusu, B. No: 2013/1234, 12.03.2015, § 45.',
  'AİHM, Öcalan/Türkiye [BD], B. No: 46221/99, 12.05.2005, § 50.',
  '5271 sayılı Ceza Muhakemesi Kanunu, RG 17.12.2004/25673, m. 250.',
  'İstanbul BAM 18.HD. 21.01.2020, E. 2018/13 K. 2020/124, (Uyap-Mevzuat Programı).',
  'SÜMER, m. 141, N. 12.',
  'Kişisel Verileri Koruma Kurumu, Uygulama Rehberi, Ankara 2019, s. 3.',
  'Aksi görüş için. Bkz. EREN, Genel Hükümler, s. 9.',
  'Ceza Muhakemesi Rehberi, Ankara 2020, s. 3.',
  'İnfaz Rehberi, Ankara 2021, s. 3.',
  'Ceza Muhakemesi Rehberi, s. 4.',
];
bekle.forEach((b, i) => assert.equal(out[i], b, `Dipnot ${i + 1}`));

const kc = kaynakca(lib, kullanilanKaynaklar(fn), fn);
const kcs = kc.basili.map(duzMetin);
console.log(kcs, kc.internet.map(duzMetin));
assert.ok(!kcs.some((s) => s.startsWith('KAYA')), 'aktarılan (okunmayan) eser kaynakçaya girmez');
assert.ok(!kcs.some((s) => s.includes('B. No') || s.includes('RG ') || s.includes('E. 1999')), 'karar/başvuru/mevzuat kaynakçaya girmez');
assert.equal(kcs.find((s) => s.includes('Genel Hükümler')), 'EREN, Fikret, Borçlar Hukuku Genel Hükümler, 25. Baskı, Ankara 2020 (EREN, Genel Hükümler).');
assert.equal(kcs.find((s) => s.startsWith('ÇELİK')), 'ÇELİK, Ayşe, "Zincirleme Suç", SÜHFD, C. 30, S. 2, 2022, s. 100-140.');
assert.equal(kcs.find((s) => s.startsWith('ATEŞ')), 'ATEŞ, Ece, "Kast", Prof. Dr. X Armağanı, s. 10-30, (Ed. VELİ, Ali), Seçkin, Ankara 2021.');
assert.equal(kcs.find((s) => s.startsWith('ERDOĞAN, Mustafa')), 'ERDOĞAN, Mustafa, Ceza Hukuku, Ankara 2018 (ERDOĞAN, Mustafa).');
assert.equal(kc.internet.length, 1);

const p = kararAyristir('T.C. YARGITAY 4. Ceza Dairesi Esas No: 2023/12345 Karar No: 2024/6789 Karar Tarihi: 5.3.2024 (UYAP)');
assert.equal(p.esas, '2023/12345'); assert.equal(p.karar, '2024/6789'); assert.equal(p.tarih, '05.03.2024');
assert.equal(p.mahkeme, 'Yargıtay'); assert.equal(p.daire, '4. Ceza Dairesi');
const p2 = kararAyristir('Yargıtay Ceza Genel Kurulu 2019/45 E. , 2021/12 K. 15.06.2021');
assert.equal(p2.esas, '2019/45'); assert.equal(p2.karar, '2021/12'); assert.equal(p2.daire, 'Ceza Genel Kurulu');
console.log('TÜM TESTLER GEÇTİ');
