const d = document, de = d.documentElement;
const $ = (s, r = d) => r.querySelector(s);
const $$ = (s, r = d) => [...r.querySelectorAll(s)];
const moving = () => de.classList.contains('motion');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch (_) { return null; } };
const rid = () => Array.from({ length: 10 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.random() * 36 | 0]).join('');
const idle = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 2000 }) : setTimeout(f, 200));
const seen = (el, f, threshold = 0.35) => { const io = new IntersectionObserver((es) => f(es[0].isIntersecting, io), { threshold }); io.observe(el); };

const mql = matchMedia('(prefers-color-scheme: light)');
const scheme = () => de.dataset.theme || (mql.matches ? 'light' : 'dark');
const tb = $('[data-theme-toggle]');
const metas = $$('meta[name=theme-color]').map((m) => [m, m.content]);
const syncTheme = () => {
  const s = scheme();
  de.dataset.scheme = s;
  const bg = de.dataset.theme && getComputedStyle(de).getPropertyValue('--bg').trim();
  metas.forEach(([m, c]) => { m.content = bg || c; });
  if (tb) tb.setAttribute('aria-label', `Switch to ${s == 'dark' ? 'light' : 'dark'} theme`);
  d.dispatchEvent(new Event('theme'));
};
syncTheme();
mql.addEventListener('change', syncTheme);
if (tb) tb.addEventListener('click', () => { const n = scheme() == 'dark' ? 'light' : 'dark'; de.dataset.theme = n; store('ar-theme', n); syncTheme(); });

const nav = $('#nav');
if (nav && nav.hidePopover) nav.addEventListener('click', (e) => { if (e.target.closest('a') && nav.matches(':popover-open')) nav.hidePopover(); });
const menu = $('.menu-btn');
if (nav) nav.addEventListener('toggle', (e) => {
  if (menu) menu.textContent = e.newState == 'open' ? 'Close' : 'Menu';
  if (e.newState == 'open') $$('details.dd', nav).forEach((x) => { x.open = true; });
});
d.addEventListener('click', (e) => $$('details.dd[open]').forEach((x) => { if (!x.contains(e.target)) x.open = false; }));
d.addEventListener('keydown', (e) => { if (e.key == 'Escape') $$('details.dd[open]').forEach((x) => { x.open = false; $('summary', x).focus(); }); });
$$('details.dd').forEach((x) => x.addEventListener('focusout', (e) => { if (!x.contains(e.relatedTarget)) x.open = false; }));

const scrollers = $$('.code pre,.table,.diagram-scroll');
if (scrollers.length && window.ResizeObserver) {
  const ro = new ResizeObserver((es) => es.forEach(({ target: t }) => { const o = t.scrollWidth > t.clientWidth + 1; o ? t.setAttribute('tabindex', '0') : t.removeAttribute('tabindex'); t.toggleAttribute('data-ovf', o); }));
  scrollers.forEach((x) => ro.observe(x));
}

const mb = $('[data-motion]');
if (mb && !still) {
  const icon = (on) => `<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">${on ? '<path d="M4 2.5v7M8 2.5v7" fill="none" stroke="currentColor" stroke-width="1.6"/>' : '<path d="M3.5 2.2v7.6L9.8 6z" fill="currentColor"/>'}</svg><span>${on ? 'Pause' : 'Play'} animations</span>`;
  const label = (on) => { mb.innerHTML = icon(on); };
  const set = (on) => { de.classList.toggle('motion', on); label(on); d.dispatchEvent(new Event('motion')); };
  mb.hidden = false;
  label(moving());
  mb.addEventListener('click', () => { const on = !moving(); store('ar-motion', on ? 'on' : 'off'); set(on); });
}

const cv = $('[data-facade]');
if (cv) addEventListener('load', () => idle(() => {
  const ctx = cv.getContext('2d');
  const base = d.createElement('canvas');
  let W, H, cols, rows, ww, wh, gx, gy, ox, cells, col, holes = [], vis = true, labelAt = 0, label = null;
  const hero = $$('.hero-in > *');
  const colors = () => { const cs = getComputedStyle(cv); const g = (n) => cs.getPropertyValue(n).trim(); col = { off: g('--grid-off'), lamp: g('--lamp'), e: g('--e402'), t: g('--text-3'), bg: g('--bg') }; };
  const LF = '10px ui-monospace,Menlo,monospace';
  const size = () => {
    const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sm = W < 760; ww = sm ? 12 : 18; wh = sm ? 8 : 12; gx = sm ? 8 : 10; gy = sm ? 8 : 12;
    cols = Math.ceil(W / (ww + gx)); rows = Math.ceil(H / (wh + gy)); ox = (W - cols * (ww + gx) + gx) / 2;
    const top = r.top;
    holes = hero.map((el) => { const b = el.getBoundingClientRect(); return [b.left - r.left - 24, b.top - top - 20, b.right - r.left + 24, b.bottom - top + 20]; });
    const now = performance.now();
    cells = Array.from({ length: cols * rows }, (_, i) => (!masked(i) && Math.random() < (still ? 0.12 : 0.08) ? { s: 2, t: 0, u: now + 2000 + Math.random() * 10000 } : { s: 0, t: 0, u: 0 }));
    base.width = cv.width; base.height = cv.height;
    const b = base.getContext('2d');
    b.setTransform(dpr, 0, 0, dpr, 0, 0);
    fillCells(b, cells.map((_, i) => i), col.off, 1, 0);
  };
  const xy = (i) => [ox + (i % cols) * (ww + gx), (i / cols | 0) * (wh + gy)];
  const masked = (i) => { const [x, y] = xy(i); return holes.some(([l, t, r, b]) => x + ww > l && x < r && y + wh > t && y < b); };
  const fillCells = (c, list, fill, alpha, pad) => {
    if (!list.length) return;
    c.fillStyle = fill; c.globalAlpha = alpha; c.beginPath();
    for (const i of list) { const [x, y] = xy(i); c.rect(x - pad, y - pad, ww + pad * 2, wh + pad * 2); }
    c.fill();
  };
  const draw = (now) => {
    ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H); ctx.drawImage(base, 0, 0, W, H);
    const groups = new Map();
    cells.forEach((c, i) => {
      if (!c.s) return;
      const e = now - c.t;
      const a = c.s == 1 ? (e < 60 || e > 120 ? 1 : 0) : c.s == 3 ? Math.max(0, 1 - e / 600) : 1;
      if (!a) return;
      const k = (c.s == 4 ? 'e' : 'l') + (Math.round(a * 10) / 10);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(i);
    });
    groups.forEach((list, k) => {
      const fill = k[0] == 'e' ? col.e : col.lamp, a = +k.slice(1);
      fillCells(ctx, list, fill, a * 0.16, 6);
      fillCells(ctx, list, fill, a, 0);
    });
    if (label) {
      const [x, y] = xy(label.i);
      ctx.globalAlpha = 1; ctx.font = LF;
      ctx.fillStyle = col.bg; ctx.fillRect(x + ww + 4, y - 2, label.w + 8, wh + 4);
      ctx.fillStyle = col.t; ctx.fillText(label.text, x + ww + 8, y + wh - 1);
    }
  };
  const tick = () => {
    if (!vis || d.hidden || !moving()) return;
    const now = performance.now();
    let lit = 0;
    cells.forEach((c) => {
      const e = now - c.t;
      if (c.s == 4 && e > 120) { c.s = 1; c.t = now; }
      else if (c.s == 1 && e > 140) { c.s = 2; c.t = now; c.u = now + 4000 + Math.random() * 8000; }
      else if (c.s == 2 && now > c.u) { c.s = 3; c.t = now; }
      else if (c.s == 3 && e > 600) c.s = 0;
      if (c.s) lit++;
    });
    for (let n = cells.length * 0.00075; n > 0 && lit < cells.length * 0.14; n--) {
      const idx = Math.random() * cells.length | 0, c = cells[idx];
      if (!c.s && !masked(idx) && Math.random() < n) { c.s = Math.random() < 0.125 ? 4 : 1; c.t = now; lit++; }
    }
    if (label && now > label.end) label = null;
    if (!label && now > labelAt && W >= 960) {
      const text = rid() + '.rooms.example';
      ctx.font = LF;
      const w = ctx.measureText(text).width, span = Math.ceil((w + ww + 12) / (ww + gx));
      const i = cells.findIndex((c, k) => c.s == 2 && (k % cols) < cols - span && (k / cols | 0) >= 3 && [...Array(span + 1)].every((_, j) => !masked(k + j) && (!j || !cells[k + j].s)));
      if (i >= 0) label = { i, text, w, end: now + 2500 };
      labelAt = now + 3000;
    }
    draw(now);
  };
  colors(); size(); draw(0);
  d.addEventListener('theme', () => { colors(); size(); draw(0); });
  if (still) return;
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(size, 150); });
  seen(cv, (v) => { vis = v; }, 0);
  setInterval(tick, 100);
}));

const st = $('[data-stage]');
if (st) {
  let iv, to, left;
  const cd = $('[data-countdown]', st);
  const fmt = (s) => [s / 3600 | 0, s / 60 % 60 | 0, s % 60].map((n) => String(n).padStart(2, '0')).join(':');
  const play = () => {
    clearInterval(iv); clearTimeout(to);
    st.classList.remove('play'); void st.offsetWidth; st.classList.add('play');
    left = 86398; cd.textContent = fmt(left);
    if (!still) to = setTimeout(() => { iv = setInterval(() => { if (moving()) cd.textContent = fmt(--left); }, 1000); }, 4500);
  };
  seen(st, (v, io) => { if (v) { io.disconnect(); play(); } }, 0.05);
  $('[data-replay]', st).addEventListener('click', () => { const id = rid(); $$('[data-id]', st).forEach((x) => { x.textContent = id; }); play(); });
}

const sq = $('[data-seq]');
if (sq) {
  const btns = $$('[data-step]', sq), msgs = $$('.msg', sq), pkt = $('.pkt', sq);
  const map = [[0], [1], [2], [3], [4, 5], [6], [7], [8]];
  let cur = 0, auto = !still, tm, inView = false;
  const move = (list) => {
    if (!pkt || !moving() || !list.length) return;
    const m = msgs[list[0]], ds = m.dataset;
    pkt.style.transition = 'none'; pkt.style.transform = `translate(${ds.x1}px,${ds.y}px)`;
    void pkt.getBoundingClientRect(); pkt.style.transition = '';
    pkt.style.transform = `translate(${ds.x2}px,${ds.y}px)`;
    if (list.length > 1) setTimeout(() => move(list.slice(1)), 500);
  };
  const show = (i) => {
    cur = i;
    btns.forEach((b, k) => (k == i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
    msgs.forEach((m, k) => { m.classList.toggle('on', map[i].includes(k)); m.classList.toggle('past', map.slice(0, i).flat().includes(k)); });
    move(map[i]);
  };
  const loop = () => { if (!auto || !inView || !moving()) return; show(cur); tm = setTimeout(() => { cur = (cur + 1) % 8; loop(); }, cur == 7 ? 3600 : 1600); };
  const stop = () => { auto = false; clearTimeout(tm); };
  sq.classList.add('auto');
  show(0);
  seen(sq, (v) => { inView = v; clearTimeout(tm); if (v) loop(); }, 0.4);
  d.addEventListener('motion', () => { clearTimeout(tm); loop(); });
  btns.forEach((b, i) => {
    b.addEventListener('click', () => { stop(); show(i); });
    b.addEventListener('keydown', (e) => {
      const k = { ArrowDown: i + 1, ArrowUp: i - 1 }[e.key];
      if (k != null && btns[k]) { e.preventDefault(); stop(); btns[k].focus(); show(k); }
    });
  });
  $('.steps', sq).addEventListener('focusin', stop);
  const sw = $('[data-fail]', sq);
  sw.addEventListener('click', () => { const v = sw.getAttribute('aria-checked') != 'true'; sw.setAttribute('aria-checked', v); sq.classList.toggle('fail', v); });
}

const cc = $('[data-calc]');
if (cc) {
  const r = $('input', cc), u = +cc.dataset.priceUnits, ds = $$('.d', cc), say = $('[data-say]', cc);
  const df = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const upd = (h, ann) => {
    const a = h * u, v = (a / 1e6).toFixed(2);
    r.value = h; r.style.setProperty('--p', ((h - 1) / 167) * 100 + '%');
    [v[0], v[2], v[3]].forEach((n, i) => ds[i].style.setProperty('--n', n));
    $('[data-h-out]', cc).textContent = h;
    $('[data-units]', cc).textContent = a;
    $('[data-when]', cc).textContent = df.format(Date.now() + h * 36e5);
    $$('[data-h]', cc).forEach((b) => b.setAttribute('aria-pressed', b.dataset.h == h));
    if (ann) say.textContent = `${h} hours cost ${v} USDC`;
  };
  r.addEventListener('input', () => upd(+r.value));
  r.addEventListener('change', () => upd(+r.value, 1));
  $$('[data-h]', cc).forEach((b) => b.addEventListener('click', () => upd(+b.dataset.h, 1)));
  upd(+r.value);
}

$$('[data-tabs]').forEach((t) => {
  const tabs = $$('[role=tab]', t), list = $('[role=tablist]', t);
  const sel = (i, f) => {
    tabs.forEach((b, k) => { const on = k == i; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; d.getElementById(b.getAttribute('aria-controls')).hidden = !on; });
    list.dataset.i = i;
    if (f) tabs[i].focus();
  };
  tabs.forEach((b, i) => {
    b.addEventListener('click', () => sel(i));
    b.addEventListener('keydown', (e) => {
      const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (k != null) { e.preventDefault(); sel((k + tabs.length) % tabs.length, 1); }
    });
  });
  sel(0);
});

const live = d.createElement('div');
live.className = 'sr-only'; live.setAttribute('aria-live', 'polite');
d.body.append(live);
d.addEventListener('click', async (e) => {
  const b = e.target.closest('.copy');
  if (!b) return;
  const c = $('code', b.closest('.code')).cloneNode(true), s = $('span', b);
  $$('.t-prompt', c).forEach((x) => x.remove());
  try {
    await navigator.clipboard.writeText(c.textContent.split('\n').filter((l) => !/^\s*#(?!!)/.test(l)).join('\n'));
    b.classList.add('ok'); s.textContent = 'Copied'; live.textContent = '';
    setTimeout(() => { live.textContent = 'Copied to clipboard'; }, 50);
  } catch (_) { s.textContent = 'Select and copy'; }
  setTimeout(() => { b.classList.remove('ok'); s.textContent = 'Copy'; live.textContent = ''; }, 1600);
});

const toc = $('[data-toc]');
if (toc) {
  const links = new Map($$('a', toc).map((a) => [a.hash.slice(1), a]));
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { links.forEach((a) => a.classList.remove('on')); links.get(e.target.id)?.classList.add('on'); }
  }), { rootMargin: '-80px 0px -70% 0px' });
  links.forEach((_, id) => { const h = d.getElementById(id); if (h) io.observe(h); });
}

const openHash = () => { const h = location.hash && d.getElementById(decodeURIComponent(location.hash.slice(1))); if (h && h.tagName == 'DETAILS') h.open = true; };
openHash();
addEventListener('hashchange', openHash);

if (matchMedia('(hover:hover) and (pointer:fine)').matches) d.addEventListener('pointermove', (e) => {
  const c = e.target.closest && e.target.closest('.card');
  if (!c) return;
  const r = c.getBoundingClientRect();
  c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px');
}, { passive: true });
