import { highlight } from './highlight.mjs';
import { ANCHOR } from './layout.mjs';
import { PAGES, ALLOWED_HOSTS, ILLUSTRATIVE, STATUS_TEXT, GITHUB_URL, pagePath } from '../site.mjs';

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const stripTags = (s) => String(s).replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
export const kebab = (s) => stripTags(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const ICONS = {
  copy: '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><rect x="5" y="5" width="9" height="9" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M11 3.5V3a1.5 1.5 0 0 0-1.5-1.5h-6A1.5 1.5 0 0 0 2 3v6a1.5 1.5 0 0 0 1.5 1.5H4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
  note: '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 7v4.5M8 4.6v.1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  warn: '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.8 14.8 14H1.2z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 6.5v3.6M8 12v.1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
};

export const statusLine = (planned = false) =>
  `<p class="status"><span class="lamp-dot" aria-hidden="true"></span><span><b>Pre-launch.</b> <span class="st-long">${STATUS_TEXT}</span>${planned ? ' Commands and endpoints on this page show the planned interface.' : ''} Read the <a href="/llms.txt">agent reference</a> or follow <a href="${GITHUB_URL}">agentroomhq on GitHub</a> for the launch.</span></p>`;

export function createUI(page) {
  const ids = new Set();
  const uid = (base) => {
    let id = base;
    for (let n = 2; ids.has(id); n++) id = `${base}-${n}`;
    ids.add(id);
    return id;
  };
  const heading = (lvl) => (text, id, { cls, anchor = true } = {}) => {
    const slug = id || kebab(text);
    const hid = uid(/^\d/.test(slug) ? `s-${slug}` : slug);
    page.headings.push({ level: lvl, id: hid, text: stripTags(text) });
    return `<h${lvl} id="${hid}"${cls ? ` class="${cls}"` : ''}>${text.replace(/(^|[\s(])(\w+(?:-\w+)+)(?=[\s,.)]|$)/g, '$1<span class="nw">$2</span>')}${anchor ? ANCHOR(hid) : ''}</h${lvl}>`;
  };

  const ui = {
    esc,
    kebab,
    ILLUSTRATIVE,
    h2: heading(2),
    h3: heading(3),

    link(target, text) {
      const [slug, frag] = target.split('#');
      const p = PAGES.find((x) => x.slug === slug);
      if (!p) throw new Error(`${page.slug || 'home'}: link to unknown page "${slug}"`);
      page.links.add(slug);
      return `<a href="${pagePath(slug)}${frag ? '#' + frag : ''}">${text ?? p.anchor}</a>`;
    },

    ext(url, text) {
      const host = new URL(url).host;
      if (!ALLOWED_HOSTS.includes(host)) throw new Error(`${page.slug || 'home'}: external host ${host} is not in ALLOWED_HOSTS`);
      if (!url.startsWith('https://')) throw new Error(`external link must be https: ${url}`);
      return `<a href="${esc(url)}">${text}</a>`;
    },

    code(lang, src, opts = {}) {
      const label = opts.title || lang;
      const note = opts.note ? `<span class="code-note">${esc(opts.note)}</span>` : '';
      return `<figure class="code" data-lang="${esc(lang)}"><div class="code-bar"><span class="code-label">${esc(label)}</span>${note}<button class="copy" type="button" aria-label="Copy code">${ICONS.copy}<span>Copy</span></button></div><pre tabindex="0"><code class="language-${esc(lang)}">${highlight(lang, src.replace(/^\n|\n\s*$/g, ''))}</code></pre></figure>`;
    },

    table({ caption, head, rows, cls = '', label, rowHeaders = false, cols = [], stack = true }) {
      const ca = (i) => (cols[i] ? ` class="${cols[i]}"` : '');
      const dl = (i) => ` data-label="${esc(stripTags(head[i]))}"`;
      const th = head.map((h, i) => `<th scope="col"${ca(i)}>${h}</th>`).join('');
      const body = rows
        .map((r) => `<tr>${r.map((c, i) => (i === 0 && rowHeaders ? `<th scope="row"${ca(i)}>${c}</th>` : `<td${ca(i)}${dl(i)}>${c}</td>`)).join('')}</tr>`)
        .join('');
      return `<div class="table${stack ? ' stack' : ''}" role="region" aria-label="${esc(label || stripTags(caption))}" tabindex="0"><table${cls ? ` class="${cls}"` : ''}><caption>${caption}</caption><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table></div>`;
    },

    callout(kind, title, html) {
      const id = uid(`${kebab(title)}-note`);
      return `<aside class="callout" data-kind="${kind}" aria-labelledby="${id}"><span class="callout-icon">${ICONS[kind] || ICONS.note}</span><div><p class="callout-title" id="${id}">${esc(title)}</p>${/^\s*</.test(html) ? html : `<p>${html}</p>`}</div></aside>`;
    },

    status() {
      return statusLine();
    },

    illustrative() {
      return `<p class="illus">${ILLUSTRATIVE}</p>`;
    },

    faq(items) {
      return `<div class="faqs">${items
        .map(({ q, a }) => {
          const id = uid(`q-${kebab(q)}`);
          const answer = /^\s*</.test(a) ? a : `<p>${a}</p>`;
          page.faqs.push({ q: stripTags(q), a: stripTags(answer).replace(/\s+/g, ' ').trim(), id });
          return `<details class="faq" id="${id}"><summary>${q}</summary><div class="faq-a">${answer}</div></details>`;
        })
        .join('')}</div>`;
    },

    howto({ name, description, cost, steps }) {
      const list = steps.map((s, i) => {
        const id = uid(kebab(s.name));
        page.headings.push({ level: 3, id, text: stripTags(s.name) });
        return { ...s, id, n: i + 1 };
      });
      page.howto = { name, description, cost, steps: list.map((s) => ({ name: stripTags(s.name), text: stripTags(s.text).replace(/\s+/g, ' ').trim(), id: s.id })) };
      return `<ol class="howto">${list
        .map((s) => `<li><h3 id="${s.id}">${s.name}${ANCHOR(s.id)}</h3>${/^\s*</.test(s.text) ? s.text : `<p>${s.text}</p>`}</li>`)
        .join('')}</ol>`;
    },

    ep(method, path, { paid = false, token = false } = {}) {
      return `<span class="ep"><span class="m" data-m="${method}">${method}</span> <code>${esc(path)}</code>${paid ? ' <span class="tag paid">paid</span>' : ''}${token ? ' <span class="tag tok">token</span>' : ''}</span>`;
    },

    st(code) {
      return `<span class="st" data-s="${String(code)[0]}xx">${code}</span>`;
    },

    dl(rows, { title, foot } = {}) {
      return `<div class="plate">${title ? `<p class="plate-h">${esc(title)}</p>` : ''}<dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>${foot ? `<p class="plate-f">${foot}</p>` : ''}</div>`;
    },

    diagram({ id, title, desc, width, height, svg, cls = '', tall }) {
      const one = (w, h, body, c) => {
        const t = uid(`${id}-title`);
        const d = uid(`${id}-desc`);
        return `<svg${c ? ` class="${c}"` : ''} role="img" aria-labelledby="${t} ${d}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" style="--vbw:${w}" xmlns="http://www.w3.org/2000/svg"><title id="${t}">${esc(title)}</title><desc id="${d}">${esc(desc)}</desc>${body}</svg>`;
      };
      const svgs = tall ? one(width, height, svg, 'wide') + one(tall.width, tall.height, tall.svg, 'tall') : one(width, height, svg);
      return `<figure class="diagram ${cls}" data-md="skip"><div class="diagram-scroll" role="region" aria-label="${esc(title)}" tabindex="0">${svgs}</div></figure>`;
    },

    cards(items) {
      return `<ul class="cards">${items
        .map((c) => {
          page.links.add(c.slug);
          return `<li class="card"><a href="${pagePath(c.slug)}"><span class="card-t">${c.title}</span> <span class="card-d">${c.text}</span></a></li>`;
        })
        .join('')}</ul>`;
    },
  };
  return ui;
}
