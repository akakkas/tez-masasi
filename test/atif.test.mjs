import assert from 'node:assert/strict';
import { tumDipnotlar, kaynakca, duzMetin, kararAyristir } from '../src/atif.js';

const lib = [
  { id: 'k1', tur: 'kitap', yazarlar: [{ soyad: 'Eren', ad: 'Fikret' }], baslik: 'Borçlar Hukuku Genel Hükümler', kisaAd: 'Genel Hükümler', baski: '25. Bası', sehir: 'Ankara', yil: '2023' },
  { id: 'k2', tur: 'kitap', yazarlar: [{ soyad: 'Eren', ad: 'Fikret' }], baslik: 'Borçlar Hukuku Özel Hükümler', kisaAd: 'Özel Hükümler', sehir: 'Ankara', yil: '2022' },
  { id: 'k3', tur: 'kitap', yazarlar: [{ soyad: 'Sümer', ad: 'Ali' }, { soyad: 'Işık', ad: 'Veli' }], baslik: 'Ceza Hukuku', sehir: 'İstanbul', yil: '2024' },
  { id: 'm1', tur: 'makale', yazarlar: [{ soyad: 'Çelik', ad: 'Ayşe' }], baslik: 'Zincirleme Suç', dergi: 'SÜHFD', cilt: '30', sayi: '2', yil: '2022', sayfaAraligi: '100-140' },
  { id: 'r1', tur: 'karar', mahkeme: 'Yargıtay', daire: 'Ceza Genel Kurulu', tarih: '12.03.2024', esas: '2023/1', karar: '2024/2', yayin: 'UYAP-Mevzuat' },
  { id: 'i1', tur: 'internet', kurum: 'Adalet Bakanlığı', baslik: 'Yargı Paketi', kisaAd: 'Yargı Paketi', url: 'https://adalet.gov.tr', erisim: '01.11.2026' },
  { id: 't1', tur: 'tez', yazarlar: [{ soyad: 'Kaya', ad: 'Can' }], baslik: 'Hapis Cezası', universite: 'Selçuk Üniversitesi', enstitu: 'Sosyal Bilimler Enstitüsü', sehir: 'Konya', yil: '2020' },
  { id: 'b1', tur: 'bolum', yazarlar: [{ soyad: 'Ateş', ad: 'Ece' }], baslik: 'Kast', kitapBaslik: 'Prof. Dr. X Armağanı', editor: 'Ali VELİ', sehir: 'Ankara', yil: '2021', sayfaAraligi: '10-30' },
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
];

const out = tumDipnotlar(fn, lib).map(duzMetin);
out.forEach((s, i) => console.log(i + 1, s));

assert.equal(out[0], 'EREN, Fikret, Borçlar Hukuku Genel Hükümler, 25. Bası, Ankara 2023, s. 20.');
assert.equal(out[1], 'EREN, Genel Hükümler, s. 15.');
assert.equal(out[2], 'SÜMER, Ali/IŞIK, Veli, Ceza Hukuku, İstanbul 2024, s. 5.');
assert.equal(out[3], 'SÜMER/IŞIK, s. 6; ayrıca bkz. ÇELİK, Ayşe, "Zincirleme Suç", SÜHFD, C. 30, S. 2, 2022, s. 110.');
assert.equal(out[4], 'Yargıtay Ceza Genel Kurulu, T. 12.03.2024, E. 2023/1, K. 2024/2 (UYAP-Mevzuat).');
assert.equal(out[5], 'Aksi görüş için bkz. ÇELİK, s. 120.');
assert.equal(out[6], 'KAYA, Can, Hapis Cezası, (Yayımlanmamış Doktora Tezi), Selçuk Üniversitesi Sosyal Bilimler Enstitüsü, Konya 2020, s. 44, aktaran: ATEŞ, Ece, "Kast", Prof. Dr. X Armağanı, (Ed. Ali VELİ), Ankara 2021, s. 12.');
assert.equal(out[7], 'Adalet Bakanlığı, "Yargı Paketi", https://adalet.gov.tr, (Erişim Tarihi: 01.11.2026).');
assert.equal(out[8], 'Adalet Bakanlığı, Yargı Paketi.');
assert.equal(out[9], 'Yazarın notu.');
assert.equal(out[10], 'EREN, Fikret, Borçlar Hukuku Özel Hükümler, Ankara 2022, s. 7.');

const kc = kaynakca(lib, new Set(['k1', 'k2', 'k3', 'm1', 'r1', 'i1', 't1', 'b1']));
const kcs = kc.basili.map(duzMetin);
console.log(kcs, kc.internet.map(duzMetin));
assert.equal(kcs.length, 6); // karar ve internet ayrı
assert.ok(kcs[0].startsWith('ATEŞ'));
assert.equal(kcs.find((s) => s.startsWith('ÇELİK')), 'ÇELİK, Ayşe, "Zincirleme Suç", SÜHFD, C. 30, S. 2, 2022, ss. 100-140.');
assert.equal(kc.internet.length, 1);

const p = kararAyristir('T.C. YARGITAY 4. Ceza Dairesi Esas No: 2023/12345 Karar No: 2024/6789 Karar Tarihi: 5.3.2024 (UYAP)');
console.log(p);
assert.equal(p.esas, '2023/12345'); assert.equal(p.karar, '2024/6789'); assert.equal(p.tarih, '05.03.2024');
assert.equal(p.mahkeme, 'Yargıtay'); assert.equal(p.daire, '4. Ceza Dairesi');
const p2 = kararAyristir('Yargıtay Ceza Genel Kurulu 2019/45 E. , 2021/12 K. 15.06.2021');
assert.equal(p2.esas, '2019/45'); assert.equal(p2.karar, '2021/12'); assert.equal(p2.daire, 'Ceza Genel Kurulu');
console.log('TÜM TESTLER GEÇTİ');
