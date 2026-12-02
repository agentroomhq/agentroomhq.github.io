import { parse, text, walk, hasClass } from './dom.mjs';
import { ALLOWED_HOSTS, BASE_URL, SITE_HOST } from '../site.mjs';

export const BANNED_WORDS = ['leverage', 'leveraging', 'robust', 'seamless', 'seamlessly', 'unlock', 'unlocks', 'delve', 'delving', 'landscape', 'ecosystem', 'game-changer', 'game changer', 'harness', 'harnessing', 'streamline', 'streamlined', 'quietly', 'notably', 'importantly', 'serves as', 'tapestry', 'paradigm', 'synergy', 'utilize', "it's worth noting", "here's the thing", "let's dive", 'deep dive'];
const BANNED_CHARS = /[\u2013\u2014\u2018\u2019\u201C\u201D\u2190-\u21FF\u27F0-\u27FF\u2900-\u297F\u2B00-\u2B11\u279C-\u27BF]/;
const WORD_RE = new RegExp(`\\b(${BANNED_WORDS.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')).join('|')})\\b`, 'i');
const FORBIDDEN_CLAIMS = [
  [/\b(curl|wget)\b[^\n|]*\|\s*(ba|z)?sh\b/i, 'pipe-to-shell install command'],
  [/\b(brew|cargo|npm|pnpm|yarn|pip|pipx|go)\s+(install|add|i)\s+(-g\s+)?agentroom\b/i, 'install command'],
  [/\buptime\b/i, 'uptime claim'],
  [/\bcustomers?\b/i, 'customer claim'],
  [/\b(ratings?|testimonials?|trusted by)\b/i, 'rating or testimonial'],
];
const HOST_RE = /\b(?:[a-z0-9-]+\.)*[a-z0-9-]*agentroom[a-z0-9-]*(?:\.[a-z0-9-]+)+\b/gi;

export const words = (s) => (s.match(/[A-Za-z0-9][\w'./$-]*/g) || []).length;

export function copyLint(label, str, { prose = true } = {}) {
  const errs = [];
  const m = str.match(BANNED_CHARS);
  if (m) errs.push(`${label}: banned character U+${m[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0')} near "${ctx(str, m.index)}"`);
  const w = str.match(WORD_RE);
  if (w) errs.push(`${label}: banned phrase "${w[0]}" near "${ctx(str, w.index)}"`);
  if (prose) {
    const b = str.search(/!(?![=[(])/);
    if (b >= 0) errs.push(`${label}: exclamation mark near "${ctx(str, b)}"`);
  }
  return errs;
}

export function claimLint(label, str) {
  const errs = [];
  for (const [re, what] of FORBIDDEN_CLAIMS) {
    const m = str.match(re);
    if (m) errs.push(`${label}: ${what}: "${ctx(str, m.index)}"`);
  }
  for (const m of str.matchAll(HOST_RE)) {
    const h = m[0].toLowerCase();
    if (h === SITE_HOST || h.endsWith('.rooms.example') || h === 'agentroom0') continue;
    if (/^agentroom(d|hq)?$/.test(h)) continue;
    if (/\.(mjs|md|txt|xml|json|png|svg|ico|woff2|html|js|css|key|rs|toml|env|service|conf|sh|db|example)$/.test(h)) continue;
    errs.push(`${label}: non-example agentroom host "${h}"`);
  }
  return errs;
}

const ctx = (s, i) => s.slice(Math.max(0, i - 30), i + 30).replace(/\s+/g, ' ');

export function markdownProse(md) {
  return md.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '').replace(/^ {4}.*$/gm, '').replace(/\]\([^)]*\)/g, ']');
}

export function proseText(node) {
  let out = '';
  for (const n of walk(node)) {
    if (n.text !== undefined) continue;
    if (['script', 'style', 'pre', 'code', 'kbd', 'svg'].includes(n.tag)) {
      n.skip = true;
    }
  }
  const rec = (n) => {
    if (n.text !== undefined) { out += n.text + ' '; return; }
    if (n.skip) return;
    for (const c of n.children) rec(c);
  };
  rec(node);
  return out;
}

export function attrText(node) {
  const out = [];
  for (const n of walk(node)) {
    if (!n.attrs) continue;
    for (const a of ['alt', 'title', 'aria-label']) if (n.attrs[a]) out.push(n.attrs[a]);
    if (n.tag === 'meta' && /^(description|og:|twitter:)/.test(n.attrs.name || n.attrs.property || '')) out.push(n.attrs.content || '');
    if (n.tag === 'title') out.push(text(n));
  }
  return out.join(' \n ');
}

export function findAll(root, pred) {
  const out = [];
  for (const n of walk(root)) if (n.tag && pred(n)) out.push(n);
  return out;
}

export function pageLint({ file, html, isHome, is404, fileExists, inventoryPath, strict }) {
  const errs = [];
  const warns = [];
  const root = parse(html);
  const one = (tag) => findAll(root, (n) => n.tag === tag);
  const meta = (key) => findAll(root, (n) => n.tag === 'meta' && (n.attrs.name === key || n.attrs.property === key))[0]?.attrs.content;
  const title = text(one('title')[0] || { text: '' });
  const desc = meta('description') || '';

  if (!/^<!doctype html>\s*<html lang="en">/i.test(html)) errs.push(`${file}: must start with <!doctype html> and <html lang="en">`);
  if (!/<head>\s*<meta charset="utf-8">\s*<meta name="viewport" content="width=device-width, initial-scale=1">/.test(html)) errs.push(`${file}: charset and viewport must open <head>`);
  if (title.length > 60) errs.push(`${file}: title is ${title.length} characters (max 60)`);
  if (/[^\x20-\x7e]/.test(title)) errs.push(`${file}: title must be plain ASCII`);
  if (!is404 && (desc.length < 140 || desc.length > 160)) errs.push(`${file}: description is ${desc.length} characters (need 140 to 160)`);

  const main = one('main')[0];
  if (!main || main.attrs.id !== 'main') errs.push(`${file}: missing <main id="main">`);
  const h1s = one('h1');
  if (h1s.length !== 1) errs.push(`${file}: ${h1s.length} h1 elements (need exactly 1)`);

  let last = 1;
  for (const h of findAll(main || root, (n) => /^h[1-6]$/.test(n.tag))) {
    const lvl = +h.tag[1];
    if (lvl > last + 1) errs.push(`${file}: heading level skips from h${last} to h${lvl} at "${text(h).trim()}"`);
    last = lvl;
    if (lvl === 2 || lvl === 3) {
      const id = h.attrs.id;
      if (!id || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) errs.push(`${file}: h${lvl} "${text(h).trim()}" needs a kebab-case id`);
      const a = h.children.find((c) => c.tag === 'a' && hasClass(c, 'anchor'));
      const plain = hasClass(h, 'tab-h') || hasClass(h, 'cta-h');
      if (a ? a.attrs.href !== `#${id}` || a.attrs['aria-hidden'] !== 'true' || a.attrs.tabindex !== '-1' || a.attrs['aria-label'] : !plain) errs.push(`${file}: h${lvl} "${text(h).trim()}" needs a # anchor link with aria-hidden="true" and tabindex="-1", so the heading name stays its text`);
    }
  }

  if (!is404 && h1s[0]) {
    let seenH1 = false;
    let first = null;
    for (const n of walk(main)) {
      if (n === h1s[0]) seenH1 = true;
      else if (seenH1 && n.tag === 'p') { first = n; break; }
    }
    const wc = first ? words(text(first)) : 0;
    if (wc < 40 || wc > 60) errs.push(`${file}: first paragraph after h1 has ${wc} words (need 40 to 60)`);
  }

  if (!isHome && !is404 && main) {
    const rel = findAll(main, (n) => hasClass(n, 'related'));
    rel.forEach((r) => { r.skipWords = true; });
    let mainText = '';
    const rec = (n) => {
      if (n.text !== undefined) { mainText += n.text + ' '; return; }
      if (n.skipWords || ['script', 'style', 'nav'].includes(n.tag)) return;
      n.children.forEach(rec);
    };
    rec(main);
    const wc = words(mainText);
    if (wc < 600) errs.push(`${file}: ${wc} words of main content (need 600 or more)`);
  }

  for (const a of findAll(root, (n) => n.tag === 'a')) {
    const href = a.attrs.href || '';
    const t = text(a).trim().toLowerCase();
    if (a.attrs.target) errs.push(`${file}: link to ${href} has a target attribute`);
    if (/^(click here|here|learn more|read more|more|this page|link)$/.test(t)) errs.push(`${file}: vague link text "${t}" for ${href}`);
    if (/^https?:\/\//.test(t)) errs.push(`${file}: bare URL as link text: ${t}`);
    if (href.startsWith('http://')) errs.push(`${file}: insecure link ${href}`);
    if (/^https:\/\//.test(href)) {
      const host = new URL(href).host;
      if (!ALLOWED_HOSTS.includes(host)) errs.push(`${file}: external host ${host} is not allowed`);
    }
    if (href.startsWith('/')) {
      const p = href.split('#')[0];
      if (/index\.html$/.test(p)) errs.push(`${file}: link points at index.html: ${href}`);
      if (!p.endsWith('/') && !/\.[a-z0-9]+$/i.test(p)) errs.push(`${file}: page link without trailing slash: ${href}`);
      if (!fileExists(p)) {
        if (inventoryPath(p) && !strict) warns.push(`${file}: links to ${p}, which is not written yet`);
        else errs.push(`${file}: broken internal link ${href}`);
      }
    }
  }

  for (const n of findAll(root, (x) => ['script', 'link', 'img', 'iframe', 'source', 'video', 'audio', 'embed'].includes(x.tag))) {
    const u = n.attrs.src || (n.tag === 'link' ? n.attrs.href : '') || '';
    if (/^https?:\/\//.test(u) && !u.startsWith(BASE_URL + '/')) errs.push(`${file}: third-party resource ${u}`);
    if (u.startsWith('http://')) errs.push(`${file}: insecure resource ${u}`);
  }
  for (const img of one('img')) {
    if (!('alt' in img.attrs) || !img.attrs.width || !img.attrs.height || img.attrs.decoding !== 'async') errs.push(`${file}: img ${img.attrs.src} needs alt, width, height and decoding="async"`);
  }
  for (const svg of findAll(main || root, (n) => n.tag === 'svg' && n.attrs.role === 'img')) {
    if (!svg.attrs.width || !svg.attrs.height) errs.push(`${file}: svg diagram needs width and height`);
    if (!svg.children.some((c) => c.tag === 'title') || !svg.children.some((c) => c.tag === 'desc')) errs.push(`${file}: svg diagram needs <title> and <desc>`);
  }

  for (const blk of findAll(main || root, (n) => n.tag === 'p' || n.tag === 'li')) {
    let start = true;
    for (const c of blk.children) {
      if (c.text !== undefined) {
        if (c.text.trim()) start = /[.?!]\s+$/.test(c.text);
        continue;
      }
      if (c.tag === 'a' && !hasClass(c, 'anchor') && start) {
        const t = text(c).trim();
        if (/^[a-z]/.test(t) && !/^(agentroom|x402)|^[a-z]+([A-Z]|\.[a-z])/.test(t) && t !== text(blk).trim()) errs.push(`${file}: sentence starts with a lowercase link "${t}"`);
      }
      start = false;
    }
  }

  const body = one('body')[0];
  errs.push(...copyLint(file, proseText(body)));
  errs.push(...copyLint(`${file} (attributes)`, attrText(root), { prose: true }));
  errs.push(...claimLint(file, text(body)));
  return { errs, warns, title, desc };
}
