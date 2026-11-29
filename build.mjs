import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const BETA = process.env.BETA === '1';
mkdirSync('dist', { recursive: true });
const r = await build({ entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', target: ['chrome100', 'edge100', 'safari15'], write: false, legalComments: 'none', define: { __BETA__: BETA ? 'true' : 'false' } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = readFileSync('src/stil.css', 'utf8');
const html = `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#1B2A4A">
<title>Tez Masası${BETA ? ' (Deneme)' : ''}</title>
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="ikon-192.png">
<link rel="apple-touch-icon" href="ikon-192.png">
<style>${css}</style>
</head>
<body>
<noscript>Bu uygulama için JavaScript gerekir.</noscript>
<script>${js}</script>
<script>try{if('serviceWorker' in navigator&&location.protocol==='https:'&&!location.hostname.endsWith('claude.ai')&&!location.hostname.includes('claudeusercontent'))navigator.serviceWorker.register('sw.js')}catch(e){}</script>
</body>
</html>`;
writeFileSync('dist/index.html', html);
import { cpSync } from 'node:fs';
const hedef = process.argv[2];
if (hedef) {
  mkdirSync(hedef, { recursive: true }); writeFileSync(hedef + '/index.html', html); cpSync('pwa', hedef, { recursive: true });
  if (BETA) { // deneme sürümü: ayrı önbellek adı ve uygulama adı (ana uygulamayla karışmasın)
    const sw = readFileSync(hedef + '/sw.js', 'utf8').replace(/'tez-masasi-v(\d+)'/, "'tez-masasi-beta-v$1'");
    writeFileSync(hedef + '/sw.js', sw);
    const mf = JSON.parse(readFileSync(hedef + '/manifest.webmanifest', 'utf8'));
    mf.name = 'Tez Masası (Deneme)'; mf.short_name = 'Tez Deneme';
    writeFileSync(hedef + '/manifest.webmanifest', JSON.stringify(mf, null, 2));
  }
  console.log('->', hedef);
}
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
