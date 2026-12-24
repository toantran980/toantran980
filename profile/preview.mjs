// Builds a self-contained profile/preview.html (light and dark) and serves it.
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
async function column(mode) {
  let html = readme.replace(/<source[^>]*>/g, '').replace(/-light\.svg/g, `-${mode}.svg`);
  for (const [, path] of html.matchAll(/src="(profile\/cards\/[^"]+)"/g)) {
    const svg = await readFile(new URL('../' + path, import.meta.url));
    html = html.replace(`src="${path}"`, `src="data:image/svg+xml;base64,${svg.toString('base64')}"`);
  }
  return `<section class="${mode}"><div>${html}</div></section>`;
}
const page = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>README preview</title>
<style>body{margin:0}section{padding:24px 12px}section>div{max-width:846px;margin:auto}p{margin:0 0 12px}img{max-width:100%;vertical-align:top}.light{background:#fff}.dark{background:#0d1117}</style>
${await column('light')}${await column('dark')}`;
await writeFile(new URL('preview.html', import.meta.url), page);
if (!process.argv.includes('--build')) createServer((q, r) => r.writeHead(200, { 'content-type': 'text/html' }).end(page))
  .listen(4173, '127.0.0.1', () => console.log('Preview: http://localhost:4173'));
