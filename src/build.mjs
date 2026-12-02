import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BASE_URL, PAGES, DEFINITION, INDEXNOW_KEY, LAUNCH_DATE, THEME, pageUrl, pagePath, ogName, ogKey, findPage } from './site.mjs';
import { createUI, stripTags, statusLine } from './lib/ui.mjs';
import { document, article, crumbsFor, related } from './lib/layout.mjs';
import { buildGraph, validateGraph } from './lib/schema.mjs';
import { toMarkdown } from './lib/md.mjs';
import { llmsTxt, llmsFullTxt } from './lib/llms.mjs';
import { minifyCss, minifyJs, minifyHtml } from './lib/minify.mjs';
import { pageLint, copyLint, claimLint, markdownProse, words } from './lib/lint.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
const OUT = path.resolve(ROOT, opt('--out') || 'dist');
const STRICT = argv.includes('--strict');
if (OUT === ROOT || ROOT.startsWith(OUT + path.sep) || OUT === path.parse(OUT).root || OUT.startsWith(path.join(ROOT, 'src')) || OUT.startsWith(path.join(ROOT, 'public'))) {
  throw new Error(`refusing to build into ${OUT}`);
}

const errors = [];
const warnings = [];
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const hash = (buf, n = 10) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, n);
const write = (rel, data) => {
  const f = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, data);
};

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

function copyDir(src, dst, skip) {
  if (!fs.existsSync(src)) return;
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (e.name.startsWith('.') && e.name !== '.well-known') continue;
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (skip(s)) continue;
    if (e.isDirectory()) { fs.mkdirSync(d, { recursive: true }); copyDir(s, d, skip); }
    else fs.copyFileSync(s, d);
  }
}
const FONT_SRC = path.join(ROOT, 'public/assets/fonts/geist.woff2');
const OG_MANIFEST = path.join(ROOT, 'public/og/manifest.json');
copyDir(path.join(ROOT, 'public'), OUT, (s) => s === FONT_SRC || s === OG_MANIFEST);
const ogManifest = fs.existsSync(OG_MANIFEST) ? JSON.parse(fs.readFileSync(OG_MANIFEST, 'utf8')) : {};

const fontBuf = fs.readFileSync(FONT_SRC);
const jsSrc = minifyJs(read('src/assets/site.js'));
const jsPath = `/assets/site.${hash(jsSrc)}.js`;
write(jsPath, jsSrc);
const headJs = minifyJs(read('src/assets/head.js'));
const headHash = `sha256-${crypto.createHash('sha256').update(headJs).digest('base64')}`;
const fontData = `data:font/woff2;base64,${fontBuf.toString('base64')}`;
const cssFor = (names) => minifyCss(['base', ...names].map((n) => read(`src/assets/${n}.css`)).join('\n'))
  .replace('__FONT_GEIST__', fontData);

async function loadPages() {
  const dir = path.join(ROOT, 'src/pages');
  const files = [];
  const rec = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const p = path.join(d, e.name);
    if (e.isDirectory()) rec(p);
    else if (e.name.endsWith('.mjs')) files.push(p);
  });
  rec(dir);
  const pages = [];
  for (const f of files) {
    const rel = path.relative(dir, f).replace(/\\/g, '/').replace(/\.mjs$/, '');
    const slug = rel === 'index' ? '' : rel.replace(/\/index$/, '');
    if (!findPage(slug)) { errors.push(`src/pages/${rel}.mjs: slug "${slug}" is not in PAGES in src/site.mjs`); continue; }
    const mod = (await import(pathToFileURL(f).href)).default;
    for (const k of ['title', 'description', 'h1', 'lead', 'body']) if (!mod[k]) errors.push(`src/pages/${rel}.mjs: missing "${k}"`);
    if (slug && (!Array.isArray(mod.related) || mod.related.length !== 3)) errors.push(`src/pages/${rel}.mjs: "related" must list exactly 3 pages`);
    pages.push({
      ogType: slug ? 'article' : 'website',
      published: LAUNCH_DATE,
      modified: LAUNCH_DATE,
      layout: slug ? 'article' : 'home',
      css: [],
      ...mod,
      slug,
      file: `src/pages/${rel}.mjs`,
      headings: [],
      links: new Set(),
      faqs: [],
      howto: null,
    });
  }
  return pages.sort((a, b) => PAGES.findIndex((p) => p.slug === a.slug) - PAGES.findIndex((p) => p.slug === b.slug));
}

const pages = await loadPages();
const bySlug = new Map(pages.map((p) => [p.slug, p]));
const assets = (p) => ({ js: jsPath, headJs, headHash, css: cssFor(p.css || []) });
const mdBySlug = new Map();
const seenTitles = new Map();
const seenDescs = new Map();
const seenQuestions = new Map();

for (const p of pages) {
  const ui = createUI(p);
  p.ogAlt = p.ogAlt || `agentroom card: ${p.h1}`;
  try { p.bodyHtml = p.body(ui); } catch (e) { errors.push(`${p.file}: ${e.message}`); p.bodyHtml = ''; }
  p.wordCount = words(stripTags(p.bodyHtml + ' ' + p.lead));
}

for (const p of pages) {
  const crumbs = crumbsFor(p.slug);
  let main;
  try {
    main = p.layout === 'home' ? p.bodyHtml : article(p, p.bodyHtml, bySlug);
  } catch (e) { errors.push(`${p.file}: ${e.message}`); continue; }
  p.graph = buildGraph(p, crumbs);
  for (const e of validateGraph(JSON.parse(JSON.stringify(p.graph)))) errors.push(`${p.file}: JSON-LD ${e}`);
  for (const f of p.faqs) {
    if (seenQuestions.has(f.q)) errors.push(`${p.file}: FAQ question "${f.q}" is already used on /${seenQuestions.get(f.q)}`);
    seenQuestions.set(f.q, p.slug);
  }
  for (const [map, val, what] of [[seenTitles, p.title, 'title'], [seenDescs, p.description, 'description']]) {
    if (map.has(val)) errors.push(`${p.file}: duplicate ${what}, also on /${map.get(val)}`);
    map.set(val, p.slug);
  }
  const others = [...p.links].filter((s) => s !== p.slug);
  if (others.length < 3) errors.push(`${p.file}: body links to ${others.length} other pages (need 3 or more)`);

  const html = minifyHtml(document(p, assets(p), main));
  write(`${pagePath(p.slug)}index.html`, html);

  const canon = `<p>Updated ${p.modified}. Canonical URL: ${pageUrl(p.slug)}</p>`;
  const mdSource = p.layout === 'home'
    ? p.bodyHtml.replace('</h1>', '</h1>' + canon)
    : `<h1>${p.h1}</h1><p>${p.lead}</p>${canon}${statusLine()}${p.bodyHtml}${related(p, bySlug)}`;
  const md = toMarkdown(mdSource, { base: BASE_URL, pageUrl: pageUrl(p.slug) });
  mdBySlug.set(p.slug, md);
  write(`${pagePath(p.slug)}index.html.md`, md);
}

{
  const p = { slug: '', title: 'Page not found | agentroom', description: 'This page does not exist on the agentroom site.', h1: 'Page not found', ogType: 'website', noindex: true, ogAlt: bySlug.get('').ogAlt, css: [], graph: null };
  const card = (href, t, d) => `<li class="card"><a href="${href}"><span class="card-t">${t}</span> <span class="card-d">${d}</span></a></li>`;
  const main = `<div class="wrap page"><header class="page-h"><p class="eyebrow">404</p><h1>Page not found</h1><p class="lead">Nothing lives at this address. Check the URL, or start from one of these pages.</p>${statusLine()}</header><ul class="cards">${card('/', 'agentroom home', 'What a room is, what it costs and how an agent pays for it.')}${card('/docs/', 'Docs', 'Ports, start.sh, logs and limits inside a room.')}${card('/x402/', 'What x402 is', 'The HTTP payment protocol rooms are bought with.')}${card('/llms.txt', 'llms.txt', 'The agent reference in plain text.')}</ul></div>`;
  write('404.html', minifyHtml(document(p, assets(p), main, '404')).replace(`content="${BASE_URL}/"`, `content="${BASE_URL}/404.html"`));
}

const indexable = pages.filter((p) => !p.noindex);
const lastmod = indexable.map((p) => p.modified).sort().at(-1);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexable.map((p) => `  <url>\n    <loc>${pageUrl(p.slug)}</loc>\n    <lastmod>${p.modified}</lastmod>\n  </url>`).join('\n')}\n</urlset>\n`);

const BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'anthropic-ai', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Googlebot', 'Bingbot', 'Applebot', 'Applebot-Extended', 'Amazonbot', 'CCBot', 'meta-externalagent', 'DuckAssistBot', 'cohere-ai', 'MistralAI-User'];
write('robots.txt', ['User-agent: *', 'Allow: /', '', ...BOTS.flatMap((b) => [`User-agent: ${b}`, 'Allow: /', '']), `Sitemap: ${BASE_URL}/sitemap.xml`, ''].join('\n'));

const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const feedPages = indexable.filter((p) => findPage(p.slug)?.feed);
write('feed.xml', `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>${BASE_URL}/</id>
  <title>agentroom</title>
  <subtitle>${xml(DEFINITION)}</subtitle>
  <updated>${lastmod}T00:00:00Z</updated>
  <author><name>agentroom</name></author>
  <link rel="self" type="application/atom+xml" href="${BASE_URL}/feed.xml"/>
  <link rel="alternate" type="text/html" href="${BASE_URL}/"/>
${feedPages.map((p) => `  <entry>
    <id>${pageUrl(p.slug)}</id>
    <title>${xml(p.h1)}</title>
    <link rel="alternate" type="text/html" href="${pageUrl(p.slug)}"/>
    <published>${p.published}T00:00:00Z</published>
    <updated>${p.modified}T00:00:00Z</updated>
    <summary>${xml(p.description)}</summary>
  </entry>`).join('\n')}
</feed>
`);

const llms = llmsTxt(indexable);
write('llms.txt', llms);
const llmsFull = llmsFullTxt(indexable, mdBySlug);
write('llms-full.txt', llmsFull);

write('humans.txt', `/* TEAM */
Project: agentroom
GitHub: https://github.com/agentroomhq

/* SITE */
Last update: ${lastmod.replace(/-/g, '/')}
Language: English
Standards: HTML, CSS, JavaScript modules
Components: none. No frameworks, no trackers, no cookies, no third-party requests.
Software: a zero-dependency Node.js build script, headless Chrome for the preview images
`);

write('site.webmanifest', JSON.stringify({
  name: 'agentroom',
  short_name: 'agentroom',
  description: DEFINITION,
  start_url: '/',
  scope: '/',
  display: 'browser',
  background_color: THEME.dark,
  theme_color: THEME.dark,
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}, null, 2) + '\n');
write(`${INDEXNOW_KEY}.txt`, INDEXNOW_KEY);
write('.nojekyll', '');

const exists = (p) => {
  const f = path.join(OUT, decodeURIComponent(p));
  if (p.endsWith('/')) return fs.existsSync(path.join(f, 'index.html'));
  return fs.existsSync(f) && fs.statSync(f).isFile();
};
const inventoryPath = (p) => PAGES.some((x) => pagePath(x.slug) === p);

for (const p of [...pages, { slug: '404', file: '404.html' }]) {
  const rel = p.slug === '404' ? '404.html' : `${pagePath(p.slug)}index.html`;
  const html = fs.readFileSync(path.join(OUT, rel), 'utf8');
  const r = pageLint({ file: rel, html, isHome: p.slug === '', is404: p.slug === '404', fileExists: exists, inventoryPath, strict: STRICT });
  errors.push(...r.errs);
  warnings.push(...r.warns);
  if (p.slug !== '404') {
    const og = path.join(OUT, 'og', `${ogName(p.slug)}.png`);
    if (!fs.existsSync(og)) (STRICT ? errors : warnings).push(`${rel}: missing OG image og/${ogName(p.slug)}.png (run node scripts/og.mjs --page ${p.slug || 'home'})`);
    else {
      const b = fs.readFileSync(og);
      const w = b.readUInt32BE(16);
      const h = b.readUInt32BE(20);
      if (w !== 1200 || h !== 630) errors.push(`og/${ogName(p.slug)}.png is ${w}x${h}, need 1200x630`);
      if (b.length > 100 * 1024) errors.push(`og/${ogName(p.slug)}.png is ${Math.round(b.length / 1024)} KB, need under 100 KB`);
      if (ogManifest[ogName(p.slug)] !== ogKey({ title: p.h1, sub: p.ogSubtitle || p.description, urlPath: pagePath(p.slug) })) (STRICT ? errors : warnings).push(`og/${ogName(p.slug)}.png does not match the page's h1 or subtitle (run node scripts/og.mjs --page ${p.slug || 'home'})`);
    }
  }
}
for (const [slug, md] of mdBySlug) {
  const label = `${pagePath(slug)}index.html.md`;
  errors.push(...copyLint(label, md, { prose: false }), ...copyLint(label, markdownProse(md)), ...claimLint(label, md));
  const glyph = md.match(/[^\x00-\x7e\u00a0\u00a9]/);
  if (glyph) warnings.push(`${label}: "${glyph[0]}" is outside the font subset and renders in the fallback font`);
}
errors.push(...copyLint('llms.txt', llms, { prose: false }), ...copyLint('llms.txt', markdownProse(llms)), ...claimLint('llms.txt', llms));
errors.push(...claimLint('llms-full.txt', llmsFull));
for (const p of pages) errors.push(...copyLint(`${p.file} (title/description)`, `${p.title} ${p.description} ${p.ogAlt}`));
for (const icon of ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png']) {
  if (!fs.existsSync(path.join(OUT, icon))) errors.push(`missing ${icon} (run node scripts/icons.mjs)`);
}

const pending = PAGES.filter((p) => !bySlug.has(p.slug)).map((p) => pagePath(p.slug));
const home = fs.statSync(path.join(OUT, 'index.html')).size;
console.log(`built ${pages.length} pages into ${path.relative(ROOT, OUT) || OUT} (home ${Math.round(home / 1024)} KB raw, js ${Math.round(jsSrc.length / 102.4) / 10} KB)`);
if (pending.length) console.log(`pages not written yet: ${pending.join(' ')}`);
const uniqWarn = [...new Set(warnings)];
if (uniqWarn.length) console.log(`${uniqWarn.length} warning(s)${STRICT ? '' : ' (they become errors with --strict)'}:\n  ${uniqWarn.slice(0, 40).join('\n  ')}${uniqWarn.length > 40 ? `\n  ... ${uniqWarn.length - 40} more` : ''}`);
if (errors.length) {
  console.error(`\n${errors.length} error(s):\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
