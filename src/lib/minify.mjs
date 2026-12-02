export function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};,])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
}

export function minifyJs(js) {
  const out = [];
  for (const raw of js.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    let s = '';
    let q = null;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) {
        s += c;
        if (c === '\\') s += line[++i];
        else if (c === q) q = null;
        continue;
      }
      if (c === '"' || c === "'" || c === '`') { q = c; s += c; continue; }
      if (c === ' ' || c === '\t') {
        const prev = s[s.length - 1];
        let j = i;
        while (line[j + 1] === ' ' || line[j + 1] === '\t') j++;
        const next = line[j + 1];
        if (/[\w$]/.test(prev || '') && /[\w$]/.test(next || '')) s += ' ';
        i = j;
        continue;
      }
      s += c;
    }
    out.push(s);
  }
  return out.join('\n');
}

export function minifyHtml(html) {
  const keep = [];
  const protectedHtml = html.replace(/<(pre|script|style|textarea)\b[\s\S]*?<\/\1>/gi, (m) => {
    keep.push(m);
    return `\u0000${keep.length - 1}\u0000`;
  });
  return protectedHtml
    .replace(/(>|\u0000)\s*\n\s*(<|\u0000)/g, '$1$2')
    .replace(/\s*\n\s*/g, ' ')
    .replace(/\u0000(\d+)\u0000/g, (_, i) => keep[+i])
    .trim() + '\n';
}
