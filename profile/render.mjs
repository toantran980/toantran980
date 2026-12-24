import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import * as icons from 'simple-icons';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);
const dir = new URL('./', import.meta.url);
const cfg = JSON.parse(await readFile(new URL('config.json', dir)));
const font = {};
for (const w of [400, 700]) font[w] = await readFile(require.resolve(`@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff2`));

// ---------- data ----------
function sample() {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const end = new Date(); end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end); start.setUTCDate(end.getUTCDate() - 364 - end.getUTCDay());
  const weeks = [];
  let total = 0;
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    if (d.getUTCDay() === 0) weeks.push([]);
    const count = rand() < 0.4 ? 0 : Math.ceil(rand() * 9);
    total += count;
    weeks.at(-1).push({ date: d.toISOString().slice(0, 10), count, weekday: d.getUTCDay(), level: Math.min(4, Math.ceil(count / 2.5)) });
  }
  return { sample: true, commits: 320, prs: 24, issues: 9, stars: 5, repos: 18, followers: 3, total, weeks,
    languages: { Python: 52, TypeScript: 24, Java: 12, JavaScript: 7, 'C++': 3, HTML: 2 } };
}
let data;
try { data = JSON.parse(await readFile(new URL('data/github.json', dir))); }
catch (e) { if (e.code !== 'ENOENT') throw e; data = sample(); }

// ---------- helpers ----------
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fit = (s, n) => (s.length > n ? s.slice(0, n - 3).trimEnd() + '...' : s);
const num = n => n.toLocaleString('en-US');
const day = s => new Date(s + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const f = n => Math.round(n * 100) / 100;

function context(t) {
  const used = { 400: new Set(), 700: new Set() };
  const delay = d => (d == null ? '' : ` style="animation-delay:${f(d)}s"`);
  return {
    t, used,
    text(x, y, s, { size = 20, weight = 400, fill = t.text, anchor = 'start', cls, d } = {}) {
      for (const ch of String(s)) used[weight].add(ch);
      return `<text x="${f(x)}" y="${f(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${cls ? ` class="${cls}"` : ''}${delay(d)}>${esc(s)}</text>`;
    },
    sq(x, y, s, fill, { d, cls = d == null ? '' : 'pop', r = s * 0.2 } = {}) {
      return `<rect x="${f(x)}" y="${f(y)}" width="${f(s)}" height="${f(s)}" rx="${f(r)}" fill="${fill}"${cls ? ` class="${cls}"` : ''}${delay(d)}/>`;
    },
    delay,
  };
}

// Every loop: build, hold, clear. The un-animated state is always the finished card.
const CSS = `text{font-family:J,monospace;white-space:pre}
.pop,.flip,.drop,.fade,.lit{transform-box:fill-box;transform-origin:center;animation:12s ease-out infinite both}
.pop{animation-name:pop}.flip{animation-name:flip}.drop{animation-name:drop}.fade{animation-name:fade}.lit{animation-name:lit}
@keyframes pop{0%{opacity:0;transform:scale(0)}4%{opacity:1;transform:scale(1.15)}6%,86%{opacity:1;transform:scale(1)}90%,100%{opacity:0;transform:scale(0)}}
@keyframes flip{0%{opacity:0;transform:scaleX(0)}6%,86%{opacity:1;transform:scaleX(1)}90%,100%{opacity:0;transform:scaleX(0)}}
@keyframes drop{0%{opacity:0;transform:translateY(-70px)}5%{opacity:1;transform:translateY(4px)}7%,86%{opacity:1;transform:translateY(0)}90%,100%{opacity:0;transform:translateY(0)}}
@keyframes fade{0%{opacity:0}5%,86%{opacity:1}90%,100%{opacity:0}}
@keyframes lit{0%{opacity:0;transform:scale(.3)}3%{opacity:1;transform:scale(1.3)}6%,84%{opacity:1;transform:scale(1)}88%,100%{opacity:0;transform:scale(.3)}}`;
const STILL = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}';

async function svg(w, h, label, t, draw, { isSample = false } = {}) {
  const c = context(t);
  let body = draw(c);
  if (isSample) body += c.text(w - 20, h - 12, 'Sample data', { size: 13, fill: t.muted, anchor: 'end' });
  let faces = '';
  for (const weight of [400, 700]) {
    if (!c.used[weight].size) continue;
    const sub = await subsetFont(font[weight], [...c.used[weight]].join(''), { targetFormat: 'woff2' });
    faces += `@font-face{font-family:J;font-weight:${weight};src:url(data:font/woff2;base64,${sub.toString('base64')}) format('woff2')}`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}"><style>${faces}${CSS}${STILL}</style><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="16" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>${body}</svg>`;
}

// ---------- icons ----------
const LINE = {
  globe: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  mail: 'M3 6h18v12H3zM3 7l9 7l9-7',
  linkedin: 'M4 4h16v16H4zM8 11v5M8 8v.5M12 16v-5M12 13c0-3 4-3 4 0v3',
  code: 'M8 7l-5 5l5 5M16 7l5 5l-5 5M14 4l-4 16',
};
function icon(slug, x, y, size, color) {
  const si = icons['si' + slug.charAt(0).toUpperCase() + slug.slice(1)];
  const s = f(size / 24);
  return si
    ? `<path transform="translate(${f(x)} ${f(y)}) scale(${s})" d="${si.path}" fill="${color}"/>`
    : `<path transform="translate(${f(x)} ${f(y)}) scale(${s})" d="${LINE[slug] ?? LINE.code}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
}

// ---------- 5x7 pixel font: each digit pair is one row, as bits ----------
const GLYPHS = {
  A: '0e11111f111111', B: '1e11111e11111e', C: '0e11101010110e', D: '1e11111111111e', E: '1f10101e10101f', F: '1f10101e101010',
  G: '0e11101713110f', H: '1111111f111111', I: '0e04040404040e', J: '0702020202120c', K: '11121418141211', L: '1010101010101f',
  M: '111b1515111111', N: '11111915131111', O: '0e11111111110e', P: '1e11111e101010', Q: '0e11111115120d', R: '1e11111e141211',
  S: '0f10100e01011e', T: '1f040404040404', U: '1111111111110e', V: '11111111110a04', W: '1111111515150a', X: '11110a040a1111',
  Y: '11110a04040404', Z: '1f01020408101f', ' ': '00000000000000', '-': '0000001f000000', '.': '00000000000c0c',
  0: '0e11131519110e', 1: '040c040404040e', 2: '0e11010204081f', 3: '1f02040201110e', 4: '02060a121f0202',
  5: '1f101e0101110e', 6: '0608101e11110e', 7: '1f010204080808', 8: '0e11110e11110e', 9: '0e11110f01020c',
};

// ---------- cards ----------
function header(c) {
  const { t } = c;
  const name = [...cfg.name.toUpperCase().slice(0, 9)].filter(ch => GLYPHS[ch]);
  const textCols = name.length * 6 - 1;
  const cols = Math.max(43, textCols + 4);
  const pitch = 1216 / cols, size = pitch * 0.82, x0 = 32, y0 = 24, rows = Math.round(312 / pitch), top = Math.floor((rows - 7) / 2);
  const lit = new Set();
  const left = Math.floor((cols - textCols) / 2);
  name.forEach((ch, i) => {
    for (let r = 0; r < 7; r++) {
      const bits = parseInt(GLYPHS[ch].slice(r * 2, r * 2 + 2), 16);
      for (let b = 0; b < 5; b++) if (bits & (16 >> b)) lit.add(`${left + i * 6 + b},${r + top}`);
    }
  });
  let base = '', on = '', clip = '', seed = 11;
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
    seed = (seed * 16807) % 2147483647;
    const px = x0 + x * pitch, py = y0 + y * pitch;
    const v = seed % 20;
    base += c.sq(px, py, size, t.squares[v < 16 ? 0 : 1], { d: (x + y) * 0.02 });
    if (lit.has(`${x},${y}`)) {
      on += c.sq(px, py, size, t.squares[4], { cls: 'lit', d: 1.6 + (x - left) * 0.07 });
      clip += c.sq(px, py, size, '#000');
    }
  }
  const sweep = `<clipPath id="n">${clip}</clipPath><linearGradient id="g"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<g clip-path="url(#n)"><rect class="sweep" x="-220" y="0" width="220" height="360" fill="url(#g)"/></g><style>.sweep{animation:sweep 12s linear infinite}@keyframes sweep{0%,38%{transform:translateX(0)}60%,100%{transform:translateX(1500px)}}</style>`;
  const below = y0 + rows * pitch;
  return base + on + sweep +
    c.text(640, below + 34, cfg.role, { size: 26, weight: 700, anchor: 'middle' }) +
    c.text(640, below + 64, cfg.location, { size: 19, fill: t.muted, anchor: 'middle' });
}

function about(c) {
  const { t } = c;
  const n = cfg.about.length;
  let out = c.text(32, 46, '$ git log --graph', { size: 20, fill: t.muted });
  out += `<path d="M46 86V${86 + (n - 1) * 52}" stroke="${t.squares[2]}" stroke-width="4" pathLength="1" class="line"/><style>.line{stroke-dasharray:1;animation:line 12s ease-out infinite}@keyframes line{0%{stroke-dashoffset:1}20%,86%{stroke-dashoffset:0}92%,100%{stroke-dashoffset:1}}</style>`;
  cfg.about.forEach((a, i) => {
    const y = 86 + i * 52, d = 0.2 + i * 0.55;
    const hash = createHash('sha1').update(a.message).digest('hex').slice(0, 7);
    const head = i === 0 ? '(HEAD -> main) ' : '';
    out += c.sq(37, y - 9, 18, t.squares[i === 0 ? 4 : 3], { d });
    out += c.text(76, y + 7, hash, { fill: t.squares[3], cls: 'fade', d });
    if (head) out += c.text(174, y + 7, head, { weight: 700, fill: t.squares[3], cls: 'fade', d });
    out += c.text(174 + head.length * 12, y + 7, fit(a.message, head ? 62 : 76), { cls: 'fade', d });
    out += c.text(1248, y + 7, a.date, { size: 17, fill: t.muted, anchor: 'end', cls: 'fade', d });
  });
  return out;
}

function stack(c) {
  const { t } = c;
  return cfg.stack.slice(0, 16).map((s, i) => {
    const x = 24 + (i % 8) * 155.4, y = 24 + Math.floor(i / 8) * 156;
    return `<g class="flip"${c.delay(i * 0.14)}>${c.sq(x, y, 144, t.squares[0], { r: 14 })}${icon(s.icon, x + 46, y + 28, 52, t.text)}${c.text(x + 72, y + 118, fit(s.name, 14), { size: 16, anchor: 'middle' })}</g>`;
  }).join('');
}

function stats(c) {
  const { t } = c;
  const items = [['Commits', data.commits], ['PRs', data.prs], ['Issues', data.issues], ['Stars', data.stars], ['Repos', data.repos]];
  const max = Math.log10(Math.max(1, ...items.map(i => i[1])) + 1);
  let out = c.text(28, 42, 'GitHub stats', { weight: 700 }) +
    c.text(602, 42, `${num(data.followers)} followers`, { size: 15, fill: t.muted, anchor: 'end' });
  items.forEach(([label, v], i) => {
    const x = 50 + i * 113;
    const blocks = v ? Math.max(1, Math.round(Math.log10(v + 1) / max * 9)) : 0;
    for (let b = 0; b < blocks; b++)
      out += c.sq(x + 20, 282 - b * 23, 38, t.squares[b > 6 ? 4 : b > 2 ? 3 : 2], { cls: 'drop', r: 6, d: i * 0.25 + b * 0.12 }).replace('height="38"', 'height="20"');
    out += c.text(x + 39, 294 - blocks * 23, num(v), { weight: 700, size: 19, anchor: 'middle', cls: 'fade', d: 1.2 + i * 0.25 });
    out += c.text(x + 39, 324, label, { size: 15, fill: t.muted, anchor: 'middle' });
  });
  out += c.text(28, 62, 'Commits: past year. Log scale.', { size: 12, fill: t.muted });
  return out;
}

function languages(c) {
  const { t } = c;
  let list = Object.entries(data.languages).sort((a, b) => b[1] - a[1]);
  if (list.length > 6) list = [...list.slice(0, 5), ['Other', list.slice(5).reduce((s, l) => s + l[1], 0)]];
  const sum = list.reduce((s, l) => s + l[1], 0);
  let out = c.text(28, 42, 'Languages', { weight: 700 });
  if (!sum) return out + c.text(28, 90, 'No public code yet.', { fill: t.muted });
  const parts = list.map(([name, v]) => ({ name, exact: v / sum * 100 }));
  parts.forEach(p => (p.n = Math.floor(p.exact)));
  let rest = 100 - parts.reduce((s, p) => s + p.n, 0);
  [...parts].sort((a, b) => (b.exact % 1) - (a.exact % 1)).forEach(p => { if (rest-- > 0) p.n++; });
  const colors = [t.squares[4], t.squares[3], t.squares[2], t.squares[1], t.muted, t.border];
  const cells = parts.flatMap((p, i) => Array(p.n).fill(colors[i]));
  cells.forEach((col, i) => (out += c.sq(28 + (i % 10) * 27, 64 + Math.floor(i / 10) * 27, 23, col, { d: i * 0.03 })));
  parts.forEach((p, i) => {
    const y = 90 + i * 40;
    out += c.sq(328, y - 14, 16, colors[i], { d: 0.5 + i * 0.3 }) + c.text(354, y, fit(p.name, 14), { size: 17 }) +
      c.text(602, y, `${p.exact < 1 ? '<1' : Math.round(p.exact)}%`, { size: 17, fill: t.muted, anchor: 'end' });
  });
  return out;
}

function streaks() {
  const days = data.weeks.flat();
  let best = [], run = [];
  for (const d of days) { run = d.count ? [...run, d] : []; if (run.length > best.length) best = run; }
  const current = [];
  let i = days.length - 1;
  if (i >= 0 && !days[i].count) i--; // today is not over yet
  while (i >= 0 && days[i].count) current.unshift(days[i--]);
  return { best, current };
}

function streak(c) {
  const { t } = c;
  const { best, current } = streaks();
  const order = new Map(best.map((d, i) => [d.date, i]));
  const step = Math.min(0.2, 4 / Math.max(1, best.length));
  let out = c.text(28, 40, 'Contributions, past year', { weight: 700 });
  let month = '', lastLabel = -3;
  data.weeks.slice(-53).forEach((week, w) => {
    const x = 28 + w * 17;
    const m = new Date(week[0].date + 'T00:00:00Z').toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
    if (m !== month && w - lastLabel > 2 && w < 51) { out += c.text(x, 72, m, { size: 12, fill: t.muted }); lastLabel = w; }
    month = m;
    for (const d of week) {
      const y = 82 + d.weekday * 17;
      out += c.sq(x, y, 14, t.squares[d.level], { d: (w + d.weekday) * 0.025 });
      if (order.has(d.date)) out += `<rect x="${x}" y="${y}" width="14" height="14" rx="3" fill="none" stroke="${t.text}" stroke-width="2" class="lit"${c.delay(2.6 + order.get(d.date) * step)}/>`;
    }
  });
  const range = r => (r.length ? `${day(r[0].date)} to ${day(r.at(-1).date)}` : 'none right now');
  const all = data.weeks.flat();
  [['Total contributions', num(data.total), range([all[0], all.at(-1)])],
    ['Current streak', `${current.length} days`, range(current)],
    ['Longest streak', `${best.length} days`, range(best)]].forEach(([label, value, dates], i) => {
    const y = 42 + i * 70;
    out += c.text(956, y, label, { size: 14, fill: t.muted }) + c.text(956, y + 28, value, { size: 26, weight: 700, cls: 'fade', d: 0.8 + i * 0.4 }) +
      c.text(956, y + 46, dates, { size: 12, fill: t.muted });
  });
  return out + c.text(28, 226, 'Outlined squares: longest streak', { size: 13, fill: t.muted });
}

const dots = c => Array.from({ length: 5 }, (_, i) => c.sq(1100 + i * 28, 30, 20, c.t.squares[i], { d: i * 0.2 })).join('');
const projectsHeading = c => c.text(32, 50, 'Projects', { size: 28, weight: 700 }) + dots(c);

const LANG = { Python: '#3572A5', TypeScript: '#3178C6', JavaScript: '#F1E05A', Java: '#B07219', 'C++': '#F34B7D', C: '#777777', HTML: '#E34C26' };
const project = p => c => {
  const { t } = c;
  const lines = [''];
  for (const word of p.description.split(' ')) {
    if ((lines.at(-1) + ' ' + word).trim().length > 52) lines.push(word);
    else lines[lines.length - 1] = (lines.at(-1) + ' ' + word).trim();
  }
  let out = c.text(28, 48, fit(p.name, 36), { size: 24, weight: 700 });
  lines.slice(0, 3).forEach((l, i) => (out += c.text(28, 86 + i * 25, l, { size: 17, fill: t.muted, cls: 'fade', d: 0.4 + i * 0.25 })));
  out += c.sq(28, 172, 16, LANG[p.language] ?? t.squares[3], { d: 1.2 }) + c.text(52, 186, p.language, { size: 15 });
  let x = 602;
  [...p.tags].reverse().forEach((tag, i) => {
    const w = tag.length * 8.4 + 20;
    x -= w;
    out += `<g class="pop"${c.delay(1.4 + i * 0.2)}><rect x="${f(x)}" y="166" width="${f(w)}" height="28" rx="6" fill="${t.squares[0]}"/>${c.text(x + w / 2, 185, tag, { size: 14, anchor: 'middle' })}</g>`;
    x -= 8;
  });
  return out;
};

const link = l => c => {
  const { t } = c;
  const w = l.label.length * 13.2 + 46, x = (300 - w) / 2;
  let out = `<g class="pop"${c.delay(0.2)}>${icon(l.icon, x, 24, 30, t.squares[3])}</g>` + c.text(x + 46, 47, l.label, { size: 22, weight: 700 });
  for (let i = 0; i < 16; i++) out += c.sq(30 + i * 15.5, 66, 8, t.squares[1 + (i % 4)], { d: 0.4 + i * 0.08 });
  return out;
};

function footer(c) {
  const { t } = c;
  let out = c.text(32, 46, '$ git push origin main', { cls: 'fade', d: 0 });
  for (let i = 0; i < 48; i++) out += c.sq(32 + i * 25.4, 64, 20, t.squares[1 + Math.floor(i / 12)], { d: 0.6 + i * 0.07 });
  return out + c.text(32, 116, 'Everything up-to-date', { fill: t.muted, cls: 'fade', d: 4.2 });
}

// ---------- write ----------
const s = { isSample: !!data.sample };
const links = cfg.links.filter(l => l.url);
const href = u => (u.includes('@') && !u.includes(':') ? `mailto:${u}` : u);
const cards = [
  ['header', 1280, 420, `${cfg.name}, ${cfg.role}, ${cfg.location}`, header],
  ['about', 1280, 270, `About me: ${cfg.about.map(a => a.message).join('; ')}`, about],
  ['stack', 1280, 348, `Stack: ${cfg.stack.map(x => x.name).join(', ')}`, stack],
  ['stats', 630, 360, `${s.isSample ? 'Sample data. ' : ''}GitHub stats: ${data.commits} commits in the past year, ${data.prs} pull requests, ${data.issues} issues, ${data.stars} stars, ${data.repos} repos, ${data.followers} followers`, stats, s],
  ['languages', 630, 360, `${s.isSample ? 'Sample data. ' : ''}Languages by code size`, languages, s],
  ['streak', 1280, 260, `${s.isSample ? 'Sample data. ' : ''}${data.total} contributions in the past year, current streak ${streaks().current.length} days, longest ${streaks().best.length} days`, streak, s],
  ['projects', 1280, 80, 'Projects', projectsHeading],
  ...cfg.projects.map((p, i) => [`project-${i + 1}`, 630, 214, `${p.name}: ${p.description} ${p.language}. ${p.tags.join(', ')}`, project(p)]),
  ...links.map((l, i) => [`link-${i + 1}`, 300, 92, l.label, link(l)]),
  ['footer', 1280, 136, 'git push origin main. Everything up-to-date', footer],
];

const out = new URL('cards/', dir);
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const [name, w, h, label, draw, opts] of cards)
  for (const mode of ['light', 'dark'])
    await writeFile(new URL(`${name}-${mode}.svg`, out), await svg(w, h, label, cfg.theme[mode], draw, opts));

const alt = Object.fromEntries(cards.map(x => [x[0], x[3]]));
const pic = (name, width) => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img src="profile/cards/${name}-light.svg" width="${width}" alt="${esc(alt[name])}"></picture>`;
const a = (url, inner) => `<a href="${esc(url)}">${inner}</a>`;
const row = items => `<p align="center">\n${items.join('\n')}\n</p>`;
const projects = cfg.projects.map((p, i) => a(p.url, pic(`project-${i + 1}`, '49%')));
const pairs = [];
for (let i = 0; i < projects.length; i += 2) pairs.push(row(projects.slice(i, i + 2)));
await writeFile(new URL('../README.md', dir), [
  row([pic('header', '100%')]), row([pic('about', '100%')]), row([pic('stack', '100%')]),
  row([pic('stats', '49%'), pic('languages', '49%')]), row([pic('streak', '100%')]), row([pic('projects', '100%')]),
  ...pairs, row(links.map((l, i) => a(href(l.url), pic(`link-${i + 1}`, links.length > 4 ? '19%' : '23%')))), row([pic('footer', '100%')]),
].join('\n\n') + '\n');
console.log(`Rendered ${cards.length * 2} cards${s.isSample ? ' (sample data)' : ''}.`);
