const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const span = (c, s) => `<span class="t-${c}">${esc(s)}</span>`;

function scan(line, re, classify) {
  let out = '';
  let i = 0;
  let m;
  re.lastIndex = 0;
  while ((m = re.exec(line))) {
    const c = classify(m[0], m.index, line);
    if (!c) continue;
    out += esc(line.slice(i, m.index)) + span(c, m[0]);
    i = m.index + m[0].length;
  }
  return out + esc(line.slice(i));
}

const BASH = /#.*$|'[^']*'|"(?:[^"\\]|\\.)*"|(?<![\w-])--?[A-Za-z][\w-]*|\$\{?[A-Za-z_]+\}?|<[a-z][\w-]*>|(?<![\w./:-])\d+(?:\.\d+)?(?![\w.])/g;
const JSON_RE = /"(?:[^"\\]|\\.)*"|-?(?<![\w.])\d+(?:\.\d+)?(?![\w.])|\b(?:true|false|null)\b/g;

function bashLine(line) {
  let prompt = '';
  if (line.startsWith('$ ')) {
    prompt = '<span class="t-prompt" aria-hidden="true">$ </span>';
    line = line.slice(2);
  }
  return prompt + scan(line, BASH, (t, i, l) => {
    if (t[0] === '#') return i === 0 || /\s/.test(l[i - 1]) ? 'com' : null;
    if (t[0] === "'" || t[0] === '"') return 'str';
    if (t[0] === '-') return 'flag';
    if (t[0] === '$' || t[0] === '<') return 'key';
    return 'num';
  }).replace(/^(.*\S)(\s+)<span class="t-com">([^<]*)<\/span>$/, '$1<span class="t-com t-tc">$2$3</span>');
}

function jsonLine(line) {
  return scan(line, JSON_RE, (t, i, l) => {
    if (t[0] === '"') return /^\s*:/.test(l.slice(i + t.length)) ? 'key' : 'str';
    return 'num';
  });
}

function httpLine(line) {
  let m;
  if (/^\s*#/.test(line)) return span('com', line);
  if ((m = line.match(/^(\s*)(GET|POST|PUT|DELETE|PATCH|HEAD)(\s+)(\S+)(.*)$/)))
    return esc(m[1]) + span('method', m[2]) + m[3] + span('cmd', m[4]) + esc(m[5]);
  if ((m = line.match(/^(\s*->\s*)(\d{3})(.*)$/)))
    return span('com', m[1]) + span(m[2][0] === '2' ? 'ok' : 'err', m[2]) + esc(m[3]);
  if ((m = line.match(/^(\s*)([A-Za-z][\w-]*)(:\s)(.*)$/)) && !line.trim().startsWith('{'))
    return esc(m[1]) + span('key', m[2]) + esc(m[3]) + jsonLine(m[4]);
  return jsonLine(line);
}

export function highlight(lang, code) {
  const fn = { bash: bashLine, sh: bashLine, shell: bashLine, http: httpLine, json: jsonLine }[lang];
  if (!fn) return esc(code);
  return code.split('\n').map(fn).join('\n');
}
