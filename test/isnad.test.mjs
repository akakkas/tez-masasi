// İSNAD 2. Edisyon dipnotlu — kılavuz örnekleriyle karşılaştırma
import assert from 'node:assert/strict';
import { stilAyarla, tumDipnotlar, kaynakca, kaynakcaParcalari, duzMetin } from '../src/atif.js';

stilAyarla('isnad');

const lib = [
  { id: 'inan', tur: 'kitap', yazarlar: [{ soyad: 'İnan', ad: 'Afet' }], baslik: 'Piri Reis’in Hayatı ve Eserleri', sehir: 'Ankara', yayinevi: 'Türk Tarih Kurumu', yil: '2018' },
  { id: 'iki', tur: 'kitap', yazarlar: [{ soyad: 'Barkan', ad: 'Ömer Lütfi' }, { soyad: 'Ayverdi', ad: 'Ekrem Hakkı' }], baslik: 'İstanbul Vakıfları Tahrir Defteri 953 Tarihli', kisaAd: 'İstanbul Vakıfları', sehir: 'İstanbul', yayinevi: 'İstanbul Fetih Cemiyeti', yil: '1973' },
  { id: 'cok', tur: 'kitap', yazarlar: [{ soyad: 'Topaloğlu', ad: 'Bekir' }, { soyad: 'Yavuz', ad: 'Yusuf Şevki' }, { soyad: 'Çelebi', ad: 'İlyas' }], baslik: 'İslam’da İnanç Esasları', sehir: 'İstanbul', yayinevi: 'MÜ İlâhiyat Fakültesi Vakfı Yayınları', yil: '1998' },
  { id: 'ed', tur: 'kitap', editorBasta: true, editor: 'KAYNAR, Mete Kaan', baslik: 'Türkiye’nin 1950’li Yılları', sehir: 'İstanbul', yayinevi: 'İletişim Yayınları', yil: '2015' },
  { id: 'cev', tur: 'kitap', yazarlar: [{ soyad: 'Dvornik', ad: 'Francis' }], baslik: 'Konsiller Tarihi, İznik’ten II. Vatikan’a', cevirmen: 'Mehmet Aydın', sehir: 'Ankara', yayinevi: 'Türk Tarih Kurumu Yayınları', yil: '1990' },
  { id: 'bas', tur: 'kitap', yazarlar: [{ soyad: 'DEMİRBAŞ', ad: 'Timur' }], baslik: 'İnfaz Hukuku', baski: '9. Baskı', sehir: 'Ankara', yayinevi: 'Seçkin', yil: '2023' },
  { id: 'mak', tur: 'makale', yazarlar: [{ soyad: 'Çiftci', ad: 'Adem' }], baslik: 'İslam Ceza Hukukunda Suç', kisaAd: 'Suç', dergi: 'Cumhuriyet İlahiyat Dergisi', cilt: '19', sayi: '1', yil: '2015', sayfaAraligi: '9-40' },
  { id: 'tez', tur: 'tez', yazarlar: [{ soyad: 'Demir', ad: 'Abdullah' }], baslik: 'Ebû İshâk Zâhid es-Saffâr’ın Kelâm Yöntemi', kisaAd: 'Kelâm Yöntemi', tezTuru: 'Doktora Tezi', sehir: 'Sivas', universite: 'Cumhuriyet Üniversitesi', enstitu: 'Sosyal Bilimler Enstitüsü', yil: '2014' },
  { id: 'web', tur: 'internet', yazarlar: [{ soyad: 'Çağrıcı', ad: 'Mustafa' }], baslik: 'İhsan', kurum: 'Türkiye Diyanet Vakfı İslâm Ansiklopedisi', url: 'https://islamansiklopedisi.org.tr/ihsan', erisim: '12.07.2019' },
  { id: 'fsek', tur: 'mevzuat', baslik: 'Fikir ve Sanat Eserleri Kanunu', kisaAd: 'FSEK', no: '5846', rgSayi: '7981', rgTarih: '13.12.1951' },
  { id: 'yar', tur: 'karar', mahkeme: 'Yargıtay', daire: '11. Hukuk Dairesi', karar: '2019/1204', tarih: '22.08.2019' },
  { id: 'aih', tur: 'basvuru', mahkeme: 'AİHM', basvuruAdi: 'Öcalan/Türkiye', buyukDaire: true, bNo: '46221/99', tarih: '12.05.2005' },
];

const fn = [
  { kalemler: [{ sourceId: 'inan', sayfa: '22' }] },
  { kalemler: [{ sourceId: 'inan', sayfa: '34' }] },
  { kalemler: [{ sourceId: 'iki', sayfa: '520' }] },
  { kalemler: [{ sourceId: 'cok', sayfa: '25' }] },
  { kalemler: [{ sourceId: 'ed', sayfa: '7' }] },
  { kalemler: [{ sourceId: 'cev', sayfa: '11' }] },
  { kalemler: [{ sourceId: 'mak', sayfa: '23' }] },
  { kalemler: [{ sourceId: 'mak', sayfa: 's. 24' }] },
  { kalemler: [{ sourceId: 'tez', sayfa: '122' }] },
  { kalemler: [{ sourceId: 'web' }] },
  { kalemler: [{ sourceId: 'fsek', sayfa: 'm. 35/4' }] },
  { kalemler: [{ sourceId: 'fsek', sayfa: '35/4' }] },
  { kalemler: [{ sourceId: 'yar' }] },
  { kalemler: [{ sourceId: 'yar' }] },
  { kalemler: [{ sourceId: 'iki', sayfa: '521' }, { sourceId: 'cok', sayfa: '26', onEk: 'Ayrıca bkz.' }] },
  { kalemler: [{ sourceId: 'aih', sayfa: '45' }] },
  { kalemler: [{ sourceId: 'bas', sayfa: '45' }] },
];
const beklenen = [
  'Afet İnan, Piri Reis’in Hayatı ve Eserleri (Ankara: Türk Tarih Kurumu, 2018), 22.',
  'İnan, Piri Reis’in Hayatı ve Eserleri, 34.',
  'Ömer Lütfi Barkan - Ekrem Hakkı Ayverdi, İstanbul Vakıfları Tahrir Defteri 953 Tarihli (İstanbul: İstanbul Fetih Cemiyeti, 1973), 520.',
  'Bekir Topaloğlu vd., İslam’da İnanç Esasları (İstanbul: MÜ İlâhiyat Fakültesi Vakfı Yayınları, 1998), 25.',
  'Mete Kaan Kaynar (ed.), Türkiye’nin 1950’li Yılları (İstanbul: İletişim Yayınları, 2015), 7.',
  'Francis Dvornik, Konsiller Tarihi, İznik’ten II. Vatikan’a, çev. Mehmet Aydın (Ankara: Türk Tarih Kurumu Yayınları, 1990), 11.',
  'Adem Çiftci, “İslam Ceza Hukukunda Suç”, Cumhuriyet İlahiyat Dergisi 19/1 (2015), 23.',
  'Çiftci, “Suç”, 24.',
  'Abdullah Demir, Ebû İshâk Zâhid es-Saffâr’ın Kelâm Yöntemi (Sivas: Cumhuriyet Üniversitesi, Sosyal Bilimler Enstitüsü, Doktora Tezi, 2014), 122.',
  'Mustafa Çağrıcı, “İhsan”, Türkiye Diyanet Vakfı İslâm Ansiklopedisi (Erişim 12 Temmuz 2019).',
  'Fikir ve Sanat Eserleri Kanunu (FSEK), Resmî Gazete 7981 (13 Aralık 1951), Kanun No. 5846, md. 35/4.',
  'FSEK, md. 35/4.',
  'Yargıtay 11. Hukuk Dairesi (Yargıtay), K. 2019/1204 (22 Ağustos 2019).',
  'Yargıtay, K. 2019/1204.',
  'Barkan - Ayverdi, İstanbul Vakıfları, 521; ayrıca bkz. Topaloğlu vd., İslam’da İnanç Esasları, 26.',
  'Avrupa İnsan Hakları Mahkemesi (AİHM), Öcalan/Türkiye [BD], B. No. 46221/99 (12 Mayıs 2005), § 45.',
  'Timur Demirbaş, İnfaz Hukuku (Ankara: Seçkin, 2023), 45.',
];
const cikti = tumDipnotlar(fn, lib).map(duzMetin);
cikti.forEach((c, i) => assert.equal(c, beklenen[i], `dipnot ${i + 1}`));

// Kitap ve dergi adı italik, makale adı tırnakta
const ilk = tumDipnotlar([fn[0]], lib)[0];
assert.ok(ilk.some((p) => p.i && p.t === 'Piri Reis’in Hayatı ve Eserleri'), 'kitap adı italik');
const mak = tumDipnotlar([fn[6]], lib)[0];
assert.ok(mak.some((p) => p.i && p.t === 'Cumhuriyet İlahiyat Dergisi'), 'dergi adı italik');

// Kaynakça
const kb = (id) => duzMetin(kaynakcaParcalari(lib.find((s) => s.id === id)));
assert.equal(kb('inan'), 'İnan, Afet. Piri Reis’in Hayatı ve Eserleri. Ankara: Türk Tarih Kurumu, 2018.');
assert.equal(kb('iki'), 'Barkan, Ömer Lütfi - Ayverdi, Ekrem Hakkı. İstanbul Vakıfları Tahrir Defteri 953 Tarihli. İstanbul: İstanbul Fetih Cemiyeti, 1973.');
assert.equal(kb('cok'), 'Topaloğlu, Bekir vd. İslam’da İnanç Esasları. İstanbul: MÜ İlâhiyat Fakültesi Vakfı Yayınları, 1998.');
assert.equal(kb('ed'), 'Kaynar, Mete Kaan (ed.). Türkiye’nin 1950’li Yılları. İstanbul: İletişim Yayınları, 2015.');
assert.equal(kb('cev'), 'Dvornik, Francis. Konsiller Tarihi, İznik’ten II. Vatikan’a. çev. Mehmet Aydın. Ankara: Türk Tarih Kurumu Yayınları, 1990.');
assert.equal(kb('bas'), 'Demirbaş, Timur. İnfaz Hukuku. Ankara: Seçkin, 9. Basım, 2023.');
assert.equal(kb('mak'), 'Çiftci, Adem. “İslam Ceza Hukukunda Suç”. Cumhuriyet İlahiyat Dergisi 19/1 (2015), 9-40.');
assert.equal(kb('tez'), 'Demir, Abdullah. Ebû İshâk Zâhid es-Saffâr’ın Kelâm Yöntemi. Sivas: Cumhuriyet Üniversitesi, Sosyal Bilimler Enstitüsü, Doktora Tezi, 2014.');
assert.equal(kb('web'), 'Çağrıcı, Mustafa. “İhsan”. Türkiye Diyanet Vakfı İslâm Ansiklopedisi. Erişim 12 Temmuz 2019. https://islamansiklopedisi.org.tr/ihsan');
assert.equal(kb('fsek'), 'FSEK, Fikir ve Sanat Eserleri Kanunu (Kanun No. 5846). Resmî Gazete 7981 (13 Aralık 1951).');
assert.equal(kb('yar'), 'Yargıtay, Yargıtay 11. Hukuk Dairesi. K. 2019/1204 (22 Ağustos 2019).');
assert.equal(kb('aih'), 'AİHM, Avrupa İnsan Hakları Mahkemesi. Öcalan/Türkiye [BD], B. No. 46221/99 (12 Mayıs 2005).');

// Kaynakça tek liste, alfabetik, kanun ve kararlar dahil
const kc = kaynakca(lib, new Set(lib.map((s) => s.id)));
assert.equal(kc.internet.length, 0);
assert.equal(kc.basili.length, lib.length);
const sira = kc.basili.map(duzMetin);
assert.deepEqual([...sira].sort((a, b) => a.localeCompare(b, 'tr')), sira);

// Selçuk'a dönünce eski biçim
stilAyarla('selcuk');
assert.equal(duzMetin(tumDipnotlar([fn[0]], lib)[0]), 'İNAN, Afet, Piri Reis’in Hayatı ve Eserleri, Türk Tarih Kurumu, Ankara 2018, s. 22.');

console.log('İSNAD TESTLERİ GEÇTİ');
