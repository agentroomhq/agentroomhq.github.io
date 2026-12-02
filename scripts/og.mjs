import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { screenshot, magick, tmpDir } from './chrome.mjs';
import { BASE_URL, PAGES, ogName, ogKey } from '../src/site.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public/og');
const FONT = pathToFileURL(path.join(ROOT, 'public/assets/fonts/geist.woff2')).href;
const HOST = new URL(BASE_URL).host;
const MARK = '<svg viewBox="0 0 32 32" width="44" height="44"><rect x="1.5" y="1.5" width="29" height="29" rx="8" fill="#0E1013" stroke="#2C313A"/><path d="M11 30.5V18a5 5 0 0 1 10 0v12.5z" fill="#FFB547"/><circle cx="24" cy="8" r="2" fill="#3DDC97"/></svg>';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function facade() {
  const lit = new Set([2, 9, 14, 23, 27, 40, 48, 56, 63, 66]);
  let out = '';
  for (let r = 0; r < 7; r++) for (let c = 0; c < 10; c++) {
    const i = r * 10 + c;
    const x = c * 50;
    const y = r * 40;
    const fill = i === 44 ? '#FF6B5B' : lit.has(i) || i === 33 ? '#FFB547' : '#15181D';
    if (fill !== '#15181D') out += `<rect x="${x - 7}" y="${y - 7}" width="48" height="36" rx="9" fill="${fill}" opacity=".16"/>`;
    out += `<rect x="${x}" y="${y}" width="34" height="22" rx="3" fill="${fill}"/>`;
    if (i === 66) out += `<circle cx="${x + 28}" cy="${y + 6}" r="3" fill="#3DDC97"/>`;
  }
  return `<svg class="fac" viewBox="-10 -10 500 290" width="500" height="290">${out}</svg><span class="lbl">k3v9q2m7xa.rooms.example</span>`;
}

const html = ({ title, sub, urlPath }) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Geist;src:url(${FONT}) format("woff2");font-weight:100 900}
*{box-sizing:border-box;margin:0}
html,body{width:1200px;height:630px;overflow:hidden}
body{position:relative;background:#08090B;color:#EDEEF0;font-family:Geist,sans-serif}
.grid{position:absolute;inset:0;background-image:linear-gradient(rgb(255 255 255/.045) 1px,transparent 1px),linear-gradient(90deg,rgb(255 255 255/.045) 1px,transparent 1px);background-size:32px 32px;-webkit-mask-image:linear-gradient(90deg,transparent 5%,#000 70%)}
.frame{position:absolute;inset:24px;border:1px solid #1F232A}
.plus{position:absolute;width:13px;height:13px;background:linear-gradient(#2C313A,#2C313A) center/1px 13px no-repeat,linear-gradient(#2C313A,#2C313A) center/13px 1px no-repeat}
.brand{position:absolute;left:64px;top:60px;display:flex;align-items:center;gap:14px;font-weight:600;font-size:30px;letter-spacing:-.02em}
.brand span{color:#A3A9B4}
.copy{position:absolute;left:64px;top:150px;width:550px;height:340px;display:flex;flex-direction:column;justify-content:center;gap:22px}
h1{text-wrap:balance;font-weight:600;font-size:${title.length > 40 ? 52 : title.length > 24 ? 60 : 66}px;line-height:1.04;letter-spacing:-.035em;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
p{font-size:23px;line-height:1.35;color:#A3A9B4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.fac{position:absolute;right:56px;top:150px}
.lbl{position:absolute;left:842px;top:276px;padding:2px 8px;background:#08090B;font:18px Menlo,monospace;color:#7E8590}
.foot{position:absolute;left:64px;right:64px;bottom:58px;display:flex;align-items:center;justify-content:space-between;font:20px Menlo,monospace;color:#7E8590}
.l{display:flex;align-items:center;gap:16px}
.pill{border:1px solid currentColor;border-radius:999px;padding:5px 14px;font-size:18px}
.pre{color:#FFB547}
.r{display:flex;align-items:center}
.r i{width:26px;height:1px;background:#2C313A}
.e{color:#FF6B5B}.g{color:#3DDC97}
</style></head><body><div class="grid"></div><div class="frame"></div>
<div class="plus" style="left:18px;top:18px"></div><div class="plus" style="right:18px;top:18px"></div><div class="plus" style="left:18px;bottom:18px"></div><div class="plus" style="right:18px;bottom:18px"></div>
<div class="brand">${MARK}<div><span>agent</span>room</div></div>
${facade()}
<div class="copy"><h1>${esc(title)}</h1><p>${esc(sub)}</p></div>
<div class="foot"><div class="l"><span class="pill pre">pre-launch</span><span>${esc(HOST + urlPath)}</span></div><div class="r"><span class="pill e">402</span><i></i><span class="pill pre">paid</span><i></i><span class="pill g">201</span></div></div>
</body></html>`;

const want = process.argv.includes('--page') ? process.argv[process.argv.indexOf('--page') + 1] : null;
const slug = want === 'home' ? '' : want;
fs.mkdirSync(OUT, { recursive: true });
const tmp = tmpDir('agentroom-og-');
const MANIFEST = path.join(OUT, 'manifest.json');
const manifest = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : {};
let n = 0;
for (const inv of PAGES) {
  if (want !== null && inv.slug !== slug) continue;
  const file = path.join(ROOT, 'src/pages', inv.slug ? (fs.existsSync(path.join(ROOT, 'src/pages', inv.slug, 'index.mjs')) ? `${inv.slug}/index.mjs` : `${inv.slug}.mjs`) : 'index.mjs');
  if (!fs.existsSync(file)) continue;
  const page = (await import(pathToFileURL(file).href)).default;
  const raw = path.join(tmp, 'raw.png');
  const card = { title: page.h1, sub: page.ogSubtitle || page.description, urlPath: `/${inv.slug ? inv.slug + '/' : ''}` };
  screenshot(html(card), raw, 1200, 630);
  manifest[ogName(inv.slug)] = ogKey(card);
  const dst = path.join(OUT, `${ogName(inv.slug)}.png`);
  magick(raw, '-strip', '-define', 'png:compression-level=9', '-define', 'png:compression-filter=5', dst);
  if (fs.statSync(dst).size > 100 * 1024) magick(raw, '-strip', '-colors', '256', '-define', 'png:compression-level=9', `PNG8:${dst}`);
  const size = magick('identify', '-format', '%wx%h', dst);
  console.log(`og/${ogName(inv.slug)}.png ${size} ${Math.round(fs.statSync(dst).size / 1024)} KB`);
  n++;
}
fs.rmSync(tmp, { recursive: true, force: true });
if (n) fs.writeFileSync(MANIFEST, JSON.stringify(Object.fromEntries(Object.entries(manifest).sort()), null, 2) + '\n');
if (!n) { console.error(want === null ? 'no pages found' : `no page source for "${want}"`); process.exit(1); }
