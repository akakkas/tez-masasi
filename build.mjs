import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

mkdirSync('dist', { recursive: true });
const r = await build({ entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', target: ['chrome100', 'edge100', 'safari15'], write: false, legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = readFileSync('src/stil.css', 'utf8');
const html = `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#1B2A4A">
<title>Tez Masası</title>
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
if (hedef) { mkdirSync(hedef, { recursive: true }); writeFileSync(hedef + '/index.html', html); cpSync('pwa', hedef, { recursive: true }); console.log('->', hedef); }
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
