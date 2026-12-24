import { readdir, readFile } from 'node:fs/promises';
import { XMLValidator } from 'fast-xml-parser';
const dir = new URL('cards/', import.meta.url);
const files = (await readdir(dir)).filter(f => f.endsWith('.svg'));
let bad = 0;
for (const f of files) {
  const s = await readFile(new URL(f, dir), 'utf8');
  const r = XMLValidator.validate(s);
  if (r !== true || /<script|href="http|NaN|undefined/.test(s.replace(/base64,[^)]+/g, ''))) { bad++; console.error(f, r.err ?? 'forbidden content'); }
}
console.log(`${files.length - bad}/${files.length} SVGs valid.`);
process.exit(bad ? 1 : 0);
