import { parse, text, hasClass } from './dom.mjs';

const SKIP = new Set(['script', 'style', 'svg', 'canvas', 'template', 'input', 'label', 'noscript']);
const BLOCK = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'pre', 'figure', 'table', 'blockquote', 'aside', 'details', 'div', 'section', 'article', 'header', 'footer', 'nav', 'main', 'dl', 'hr', 'figcaption', 'li', 'summary', 'form', 'fieldset', 'output']);

const skip = (n) => SKIP.has(n.tag) || n.attrs?.['data-md'] === 'skip' || n.attrs?.['aria-hidden'] === 'true' || hasClass(n, 'anchor') || hasClass(n, 'sr-only');
const isBlock = (n) => n.tag && BLOCK.has(n.tag);
const fence = (lang, body) => {
  const t = body.replace(/^\n+|\s+$/g, '');
  const ticks = t.includes('```') ? '````' : '```';
  return `${ticks}${lang || ''}\n${t}\n${ticks}`;
};

export function toMarkdown(html, { base, pageUrl }) {
  const abs = (href) => (href.startsWith('/') ? base + href : href.startsWith('#') ? pageUrl + href : href);

  const inline = (nodes) =>
    nodes
      .map((n) => {
        if (n.text !== undefined) return n.text.replace(/\s+/g, ' ');
        if (skip(n)) return '';
        const inner = () => inline(n.children);
        switch (n.tag) {
          case 'a': {
            const t = inner().trim();
            return n.attrs.href ? `[${t}](${abs(n.attrs.href)})` : t;
          }
          case 'code': case 'kbd': case 'samp': return '`' + text(n) + '`';
          case 'strong': case 'b': return `**${inner().trim()}**`;
          case 'em': case 'i': return `*${inner().trim()}*`;
          case 'br': return '\n';
          case 'img': return n.attrs.alt ? `![${n.attrs.alt}](${abs(n.attrs.src)})` : '';
          default: return isBlock(n) ? ' ' + blocks(n.children) + ' ' : inner();
        }
      })
      .join('');

  const list = (n, ordered) => {
    let i = 0;
    return n.children
      .filter((c) => c.tag === 'li' && !skip(c))
      .map((li) => {
        const marker = ordered ? `${++i}. ` : '- ';
        if (hasClass(li, 'card')) {
          const a = li.children.find((c) => c.tag === 'a');
          const part = (cls) => inline(a.children.filter((c) => hasClass(c, cls))).trim();
          return `${marker}[${part('card-t')}](${abs(a.attrs.href)}): ${part('card-d')}`;
        }
        const body = li.children.some(isBlock) ? blocks(li.children) : inline(li.children).trim();
        return marker + body.split('\n').map((l, k) => (k && l ? ' '.repeat(marker.length) + l : l)).join('\n');
      })
      .join('\n');
  };

  const cell = (c) => inline(c.children).trim().replace(/\|/g, '\\|');

  function block(n) {
    if (skip(n)) return '';
    const mode = n.attrs['data-md'];
    if (mode === 'code') return fence(n.attrs['data-lang'], text(n));
    switch (n.tag) {
      case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6':
        return '#'.repeat(+n.tag[1]) + ' ' + inline(n.children).trim();
      case 'p':
        return hasClass(n, 'status') ? '> ' + inline(n.children).trim() : inline(n.children).trim();
      case 'ul': return list(n, false);
      case 'ol': return list(n, true);
      case 'pre': return fence('', text(n));
      case 'hr': return '---';
      case 'figure':
        if (hasClass(n, 'code')) {
          const pre = n.children.find((c) => c.tag === 'pre');
          return fence(n.attrs['data-lang'], text(pre));
        }
        return blocks(n.children);
      case 'table': {
        const rows = [];
        let caption = '';
        for (const c of n.children) {
          if (c.tag === 'caption') caption = inline(c.children).trim();
          if (['thead', 'tbody', 'tfoot'].includes(c.tag)) for (const r of c.children) if (r.tag === 'tr') rows.push(r);
          if (c.tag === 'tr') rows.push(c);
        }
        const cells = rows.map((r) => r.children.filter((c) => c.tag === 'td' || c.tag === 'th').map(cell));
        if (!cells.length) return '';
        const out = [`| ${cells[0].join(' | ')} |`, `|${cells[0].map(() => ' --- ').join('|')}|`, ...cells.slice(1).map((r) => `| ${r.join(' | ')} |`)];
        return (caption ? caption + '\n\n' : '') + out.join('\n');
      }
      case 'blockquote':
        return blocks(n.children).split('\n').map((l) => (l ? '> ' + l : '>')).join('\n');
      case 'aside':
        if (hasClass(n, 'callout')) {
          const body = n.children.find((c) => c.tag === 'div');
          const title = body?.children.find((c) => hasClass(c, 'callout-title'));
          const rest = body ? blocks(body.children.filter((c) => c !== title)) : '';
          return (title ? `${text(title).trim()}: ` + rest : rest).split('\n').map((l) => (l ? '> ' + l : '>')).join('\n');
        }
        return blocks(n.children);
      case 'details': {
        const sum = n.children.find((c) => c.tag === 'summary');
        const rest = n.children.filter((c) => c !== sum);
        return `### ${sum ? inline(sum.children).trim() : ''}\n\n${blocks(rest)}`;
      }
      case 'dl':
        return [...dlRows(n)].map(([k, v]) => `- ${k}: ${v}`).join('\n');
      default:
        return blocks(n.children);
    }
  }

  function* dlRows(n) {
    let key = null;
    for (const c of n.children) {
      if (c.tag === 'div') yield* dlRows(c);
      if (c.tag === 'dt') key = inline(c.children).trim();
      if (c.tag === 'dd') yield [key, inline(c.children).trim()];
    }
  }

  function blocks(nodes) {
    const out = [];
    let run = [];
    const flush = () => {
      const t = inline(run).trim();
      if (t) out.push(t);
      run = [];
    };
    for (const n of nodes) {
      if (n.text === undefined && isBlock(n)) {
        flush();
        const b = block(n).trim();
        if (b) out.push(b);
      } else run.push(n);
    }
    flush();
    return out.join('\n\n');
  }

  return blocks(parse(html).children).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
