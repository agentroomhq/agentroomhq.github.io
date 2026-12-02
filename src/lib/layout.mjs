import { BASE_URL, SITE_NAME, GITHUB_URL, THEME, PAGES, NAV, FOOTER_GROUPS, pageUrl, pagePath, ogName, findPage } from '../site.mjs';
import { esc, statusLine } from './ui.mjs';

export const MARK = '<svg viewBox="0 0 32 32" width="24" height="24" aria-hidden="true"><rect x="1.5" y="1.5" width="29" height="29" rx="8" fill="#0E1013" stroke="#2C313A"/><path d="M11 30.5V18a5 5 0 0 1 10 0v12.5z" fill="#FFB547"/><circle cx="24" cy="8" r="2" fill="#3DDC97"/></svg>';
const GH = '<svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"/></svg>';
const MOON = '<svg class="i-moon" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 9.6A5.8 5.8 0 0 1 6.4 2.5a5.8 5.8 0 1 0 7.1 7.1z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
const SUN = '<svg class="i-sun" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 1v1.6M8 13.4V15M1 8h1.6M13.4 8H15M3 3l1.1 1.1M11.9 11.9 13 13M3 13l1.1-1.1M11.9 4.1 13 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';

export const CSP = (scriptHash) =>
  `default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' '${scriptHash}'; font-src 'self' data:; base-uri 'self'; form-action 'none'; object-src 'none'`;

export function head(page, a) {
  const url = pageUrl(page.slug);
  const og = `${BASE_URL}/og/${ogName(page.slug)}.png`;
  const article = page.ogType === 'article';
  const md = page.noindex ? '' : `<link rel="alternate" type="text/markdown" href="${pagePath(page.slug)}index.html.md" title="Markdown">\n<link rel="describedby" type="text/plain" href="/llms.txt">`;
  return `<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}">
${page.noindex ? '<meta name="robots" content="noindex, follow">' : `<link rel="canonical" href="${url}">\n<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">`}
<meta http-equiv="Content-Security-Policy" content="${CSP(a.headHash)}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="color-scheme" content="dark light">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="${THEME.light}">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="${THEME.dark}">
<script>${a.headJs}</script>
<style>${a.css}</style>
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
${md}
<link rel="alternate" type="application/atom+xml" href="/feed.xml" title="agentroom">
<link rel="author" href="/humans.txt" type="text/plain">
<meta property="og:type" content="${page.ogType}">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:locale" content="en_US">
<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${og}">
<meta property="og:image:secure_url" content="${og}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(page.ogAlt)}">
${article ? `<meta property="article:published_time" content="${page.published}">\n<meta property="article:modified_time" content="${page.modified}">` : ''}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(page.title)}">
<meta name="twitter:description" content="${esc(page.description)}">
<meta name="twitter:image" content="${og}">
<meta name="twitter:image:alt" content="${esc(page.ogAlt)}">
${page.graph ? `<script type="application/ld+json">${JSON.stringify(page.graph)}</script>` : ''}
<script type="module" src="${a.js}"></script>
</head>`;
}

const navLink = (slug, label, cur, section = false) => `<a href="${pagePath(slug)}"${slug === cur ? ' aria-current="page"' : section && cur.startsWith(slug + '/') ? ' aria-current="true"' : ''}>${label}</a>`;

export function header(cur) {
  const items = NAV.map((n) => {
    if (n.children) {
      return `<li><details class="dd"><summary>${n.label}</summary><ul>${n.children.map((s) => `<li>${navLink(s, findPage(s).label, cur)}</li>`).join('')}</ul></details></li>`;
    }
    return `<li>${navLink(n.slug, n.label, cur, true)}</li>`;
  }).join('');
  return `<a class="skip" href="#main">Skip to content</a>
<header class="hdr"><div class="wrap hdr-in">
<a class="brand" href="/"${cur === '' ? ' aria-current="page"' : ''}>${MARK}<span><span class="wm-a">agent</span>room</span></a>
<span class="pill"><span class="lamp-dot" aria-hidden="true"></span>pre-launch</span>
<nav class="nav" id="nav" aria-label="Primary" popover><ul>${items}</ul></nav>
<div class="hdr-r">
<a class="icon-btn" href="${GITHUB_URL}" aria-label="agentroom on GitHub">${GH}</a>
<button class="icon-btn theme" type="button" aria-label="Switch color theme" data-theme-toggle>${MOON}${SUN}</button>
<a class="btn btn-p btn-sm" href="/llms.txt">llms.txt</a>
<button class="menu-btn" type="button" popovertarget="nav">Menu</button>
</div>
</div></header>`;
}

export function footer() {
  const cols = FOOTER_GROUPS.map((g) => `<div><p class="eyebrow">${g}</p><ul>${PAGES.filter((p) => p.group === g && p.slug).map((p) => `<li><a href="${pagePath(p.slug)}">${p.side || p.label}</a></li>`).join('')}</ul></div>`).join('');
  const files = [['/llms.txt', 'llms.txt'], ['/llms-full.txt', 'llms-full.txt'], ['/sitemap.xml', 'sitemap.xml'], ['/feed.xml', 'feed.xml'], [GITHUB_URL, 'GitHub']];
  return `<footer class="ftr"><div class="wrap">
<div class="ftr-grid">
<div class="ftr-brand"><a class="brand" href="/">${MARK}<span><span class="wm-a">agent</span>room</span></a><p>Hourly Linux containers for AI agents, paid over x402. Pre-launch.</p></div>
${cols}
<div><p class="eyebrow">Files</p><ul>${files.map(([h, t]) => `<li><a href="${h}">${t}</a></li>`).join('')}</ul></div>
</div>
<div class="ftr-bottom"><p>Prices and limits shown are planned defaults and may change.</p><p>&copy; 2026 agentroom</p></div>
</div><div class="ftr-word" aria-hidden="true">agentroom</div></footer>`;
}

export const ANCHOR = (id) => `<a class="anchor" href="#${id}" aria-hidden="true" tabindex="-1">#</a>`;

export function crumbsFor(slug) {
  const out = [{ name: 'Home', url: pageUrl(''), path: '/' }];
  const parts = slug.split('/');
  for (let i = 0; i < parts.length; i++) {
    const s = parts.slice(0, i + 1).join('/');
    const p = findPage(s);
    out.push({ name: p ? p.label : s, url: pageUrl(s), path: pagePath(s) });
  }
  return out;
}

export function crumbsNav(crumbs) {
  return `<nav class="crumbs" aria-label="Breadcrumb"><ol>${crumbs.map((c, i) => (i === crumbs.length - 1 ? `<li><span aria-current="page">${esc(c.name)}</span></li>` : `<li><a href="${c.path}">${esc(c.name)}</a></li>`)).join('')}</ol></nav>`;
}

const DOC_GROUPS = [
  ['Docs', ['docs', 'docs/cli', 'docs/api', 'for-agents']],
  ['Concepts', ['how-it-works', 'pricing', 'pay-with-usdc', 'security']],
  ['Learn', ['x402', 'http-402']],
];

function sidenav(cur, label) {
  return `<nav class="sidenav" aria-label="${label}">${DOC_GROUPS.map(([g, slugs]) => `<p class="eyebrow">${g}</p><ul>${slugs.map((s) => `<li>${navLink(s, findPage(s).side || findPage(s).label, cur)}</li>`).join('')}</ul>`).join('')}</nav>`;
}

function tocList(page) {
  const hs = page.headings.filter((h) => h.level === 2 || h.level === 3);
  if (hs.length < 2) return '';
  let html = '<ol>';
  let open3 = false;
  let openLi = false;
  for (const h of hs) {
    if (h.level === 2) {
      if (open3) { html += '</ol>'; open3 = false; }
      if (openLi) html += '</li>';
      html += `<li><a href="#${h.id}">${esc(h.text)}</a>`;
      openLi = true;
    } else {
      if (!openLi) { html += '<li>'; openLi = true; }
      if (!open3) { html += '<ol>'; open3 = true; }
      html += `<li><a href="#${h.id}">${esc(h.text)}</a></li>`;
    }
  }
  return html + (open3 ? '</ol>' : '') + (openLi ? '</li>' : '') + '</ol>';
}

export function related(page, pagesBySlug) {
  if (!page.related?.length) return '';
  const items = page.related.map((r) => {
    const slug = typeof r === 'string' ? r : r.slug;
    const inv = findPage(slug);
    if (!inv) throw new Error(`${page.slug}: related page ${slug} is not in the inventory`);
    page.links.add(slug);
    const title = (typeof r === 'object' && r.text) || (/^(llms\.txt|x402|agentroom)\b/.test(inv.anchor) ? inv.anchor : inv.anchor[0].toUpperCase() + inv.anchor.slice(1));
    return `<li class="card"><a href="${pagePath(slug)}"><span class="card-t">${esc(title)}</span> <span class="card-d">${esc(inv.blurb)}</span></a></li>`;
  });
  return `<section class="related" aria-labelledby="related"><h2 id="related">Related${ANCHOR('related')}</h2><ul class="cards">${items.join('')}</ul></section>`;
}

const KICKER = { Product: 'Product', Docs: 'Docs', Learn: 'Explainer', 'Use cases': 'Use case' };

export function article(page, body, pagesBySlug) {
  const crumbs = crumbsFor(page.slug);
  const isDocs = findPage(page.slug)?.group === 'Docs' || ['how-it-works', 'pricing', 'pay-with-usdc', 'security', 'x402', 'http-402'].includes(page.slug);
  const mins = Math.max(1, Math.round(page.wordCount / 230));
  const list = tocList(page);
  const toc = list ? `<nav class="toc" aria-label="Page contents"><p class="eyebrow">On this page</p>${list}</nav>` : '';
  const summary = isDocs && list ? 'Contents and docs menu' : isDocs ? 'Docs menu' : 'On this page';
  const mobile = isDocs || list ? `<details class="drawer"><summary>${summary}</summary>${toc}${isDocs ? sidenav(page.slug, 'Docs menu') : ''}</details>` : '';
  return `<div class="wrap page${!isDocs && list ? ' narrow' : ''}">
${crumbsNav(crumbs)}
<div class="layout ${isDocs ? 'docs' : list ? 'has-toc' : ''}">
${isDocs ? `<div class="side-d">${sidenav(page.slug, 'Docs')}</div>` : ''}
<article class="article">
<header class="page-h">
<p class="eyebrow kicker">${KICKER[findPage(page.slug).group]}</p>
<h1>${esc(page.h1).replace(/\b(\w+-\w+)\b/g, '<span class="nw">$1</span>')}</h1>
<p class="lead">${page.lead}</p>
<p class="meta"><span>Updated <time datetime="${page.modified}">${page.modified}</time></span><span>${mins} min read</span></p>
${statusLine(true)}
</header>
${mobile ? `<div class="drawers">${mobile}</div>` : ''}
<div class="prose">
${body}
</div>
${related(page, pagesBySlug)}
</article>
${list ? `<div class="side-d"><nav class="toc" aria-label="On this page" data-toc><p class="eyebrow">On this page</p>${list}</nav></div>` : ''}
</div>
</div>`;
}

export function document(page, a, main, cur = page.slug) {
  return `<!doctype html>
<html lang="en">
${head(page, a)}
<body>
${header(cur)}
<main id="main">
${main}
</main>
${footer()}
</body>
</html>
`;
}
