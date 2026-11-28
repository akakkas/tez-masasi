// Fotoğraftan metin (Tesseract, tamamen cihazda çalışır; dosyalar ilk kullanımda iner, sonra çevrimdışı)
let isciP = null;

function betikYukle(src) {
  return new Promise((res, rej) => {
    if (window.Tesseract) return res();
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => res();
    s.onerror = () => rej(new Error('OCR dosyası yüklenemedi'));
    document.head.appendChild(s);
  });
}

export function ocrHazirla(ilerleme) {
  if (!isciP) {
    const kok = new URL('ocr/', location.href).href;
    isciP = betikYukle(kok + 'tesseract.min.js').then(() => window.Tesseract.createWorker('tur', 1, {
      workerPath: kok + 'worker.min.js',
      corePath: kok,
      langPath: kok,
      gzip: true,
      logger: (m) => ilerleme && ilerleme(m),
    })).catch((e) => { isciP = null; throw e; });
  }
  return isciP;
}

// Satır sonu tirelerini birleştir, satırları paragrafa çevir
export function ocrTemizle(t) {
  return (t || '')
    .replace(/\r/g, '')
    .replace(/(\p{L})[-­]\n\s*(\p{Ll})/gu, '$1$2')
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').replace(/\s{2,}/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n');
}

export async function ocrOku(gorsel, ilerleme) {
  const isci = await ocrHazirla(ilerleme);
  const r = await isci.recognize(gorsel);
  return { metin: ocrTemizle(r.data.text), guven: Math.round(r.data.confidence || 0) };
}
