import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ALLOWED_HOSTS, SITE_HOST } from './site.mjs';

const HTML_VALIDATE = 'html-validate@11.21.1';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const outArg = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : 'dist';
const OUT = path.resolve(ROOT, outArg);
const offline = argv.includes('--offline');
let failed = false;
const step = (name) => console.log(`\n== ${name}`);

step('build --strict');
const b = spawnSync(process.execPath, [path.join(ROOT, 'src/build.mjs'), '--strict', '--out', OUT], { stdio: 'inherit' });
if (b.status !== 0) process.exit(1);

const files = [];
const rec = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
  const p = path.join(d, e.name);
  if (e.isDirectory()) rec(p);
  else files.push(p);
});
rec(OUT);
const html = files.filter((f) => f.endsWith('.html'));

step(`${HTML_VALIDATE} on ${html.length} files`);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agentroom-check-'));
fs.writeFileSync(path.join(tmp, '.htmlvalidate.json'), JSON.stringify({
  extends: ['html-validate:recommended'],
  rules: {
    'no-inline-style': 'off',
    'long-title': 'off',
    'no-trailing-whitespace': 'off',
    'attribute-boolean-style': 'off',
    'prefer-native-element': 'off',
    'doctype-style': 'off',
  },
}));
const hv = spawnSync('npx', ['--yes', HTML_VALIDATE, '--config', path.join(tmp, '.htmlvalidate.json'), ...html], { cwd: tmp, stdio: 'inherit' });
if (hv.status !== 0) failed = true;
else console.log('no errors');

step('xmllint');
const xsdPath = path.join(tmp, 'sitemap.xsd');
let xsd = false;
if (!offline) {
  try {
    const r = await fetch('https://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd');
    if (r.ok) { fs.writeFileSync(xsdPath, await r.text()); xsd = true; }
  } catch { console.log('could not fetch the sitemap XSD, checking well-formedness only'); }
}
for (const f of ['sitemap.xml', 'feed.xml']) {
  const args = ['--noout', ...(f === 'sitemap.xml' && xsd ? ['--schema', xsdPath] : []), path.join(OUT, f)];
  try { execFileSync('xmllint', args, { stdio: 'pipe' }); console.log(`${f} ok${f === 'sitemap.xml' && xsd ? ' (valid against sitemaps.org schema)' : ''}`); }
  catch (e) { failed = true; console.error(`${f}: ${e.stderr || e.message}`); }
}

if (!offline) {
  step('external links (report only)');
  const urls = new Set();
  for (const f of html) for (const m of fs.readFileSync(f, 'utf8').matchAll(/<a [^>]*href="(https:\/\/[^"]+)"/g)) urls.add(m[1].replace(/&amp;/g, '&'));
  for (const u of [...urls].sort()) {
    const host = new URL(u).host;
    if (!ALLOWED_HOSTS.includes(host)) { console.log(`NOT ALLOWED ${u}`); continue; }
    if (host === SITE_HOST) continue;
    try {
      const r = await fetch(u, { method: 'GET', redirect: 'manual', headers: { 'user-agent': 'agentroom-site-check' }, signal: AbortSignal.timeout(15000) });
      if (r.status >= 300 && r.status < 400) console.log(`REDIRECT ${r.status} ${u} -> ${new URL(r.headers.get('location'), u).href}`);
      else console.log(`${r.status === 200 ? 'ok ' : 'WARN ' + r.status} ${u}`);
    } catch (e) { console.log(`WARN ${e.name} ${u}`); }
  }
}

fs.rmSync(tmp, { recursive: true, force: true });
if (failed) { console.error('\ncheck failed'); process.exit(1); }
console.log('\ncheck passed');
