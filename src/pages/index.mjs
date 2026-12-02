import { GITHUB_URL, ILLUSTRATIVE } from '../site.mjs';
import { llmsReference } from '../lib/llms.mjs';

const ID = 'k3v9q2m7xa';
const rid = `<span data-id>${ID}</span>`;
const chev = '<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M3 1.5 6.5 5 3 8.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';

function typed(text, html, d, perChar = 0.022) {
  return `<span class="ty" style="--d:${d}s;--t:${(text.length * perChar).toFixed(2)}s;--n:${text.length}">${html}</span>`;
}
const line = (d, html) => `<span class="rv" style="--d:${d}s">${html}</span>`;

const terminal = `<span class="t-prompt">$ </span>${typed('agentroom up ./site --hours 24 \\', 'agentroom up ./site <span class="t-flag">--hours</span> <span class="t-num">24</span> \\', 0.2)}
<span class="cont"><span class="ind">    </span>${typed("--start 'python3 -m http.server 8080'", `<span class="t-flag">--start</span> <span class="t-str">'python3 -m http.server 8080'</span>`, 0.95)}
</span>` + [
  line(2.0, 'Paying <span class="t-num">0.24</span> USDC on base for <span class="t-num">24</span> h'),
  line(3.7, 'Uploading <span class="t-num">12</span> KB'),
  line(4.1, `id:  ${rid}`),
  line(4.15, `url: <span class="t-url">https://${rid}.rooms.example</span>`),
  line(4.6, '<span class="t-prompt">$ </span><span class="cur"></span>'),
].join('\n');

const X = { a: 90, d: 320, f: 550 };
const MSGS = [
  { from: 'a', to: 'd', label: 'POST /v1/rooms?hours=24' },
  { from: 'd', to: 'a', label: '402 PAYMENT-REQUIRED', c: 'e' },
  { self: 'a', label: 'sign 0.24 USDC', c: 'l' },
  { from: 'a', to: 'd', label: 'POST + PAYMENT-SIGNATURE' },
  { from: 'd', to: 'f', label: 'verify' },
  { from: 'f', to: 'd', label: 'valid' },
  { self: 'd', label: 'create room' },
  { from: 'd', to: 'f', label: 'settle', fail: 'settle fails' },
  { from: 'd', to: 'a', label: '201 id, url, token', c: 'g', fail: 'room removed, nothing charged' },
];

function seqSvg() {
  const heads = Object.entries({ a: 'agent', d: 'agentroomd', f: 'facilitator' })
    .map(([k, name]) => `<g class="hd"><rect x="${X[k] - 60}" y="20" width="120" height="36" rx="8"/><text x="${X[k]}" y="43" text-anchor="middle">${name}</text></g><path class="life" d="M${X[k]} 56V566"/>`)
    .join('');
  const msgs = MSGS.map((m, i) => {
    const y = 100 + 54 * i;
    const lbl = (x, anchor, yy) =>
      m.fail
        ? `<text x="${x}" y="${yy}" text-anchor="${anchor}" class="ok">${m.label}</text><text x="${x}" y="${yy}" text-anchor="${anchor}" class="fo">${m.fail}</text>`
        : `<text x="${x}" y="${yy}" text-anchor="${anchor}">${m.label}</text>`;
    if (m.self) {
      const x = X[m.self];
      return `<g class="msg m${i + 1}${m.c ? ' c-' + m.c : ''}" data-x1="${x}" data-x2="${x + 40}" data-y="${y}"><path d="M${x + 3} ${y - 12}H${x + 40}V${y + 12}H${x + 4}M${x + 11} ${y + 7.5}L${x + 4} ${y + 12}L${x + 11} ${y + 16.5}"/>${lbl(x + 48, 'start', y + 4)}</g>`;
    }
    const x1 = X[m.from];
    const x2 = X[m.to];
    const dir = Math.sign(x2 - x1);
    return `<g class="msg m${i + 1}${m.c ? ' c-' + m.c : ''}" data-x1="${x1}" data-x2="${x2}" data-y="${y}"><path d="M${x1 + dir * 4} ${y}H${x2 - dir * 2}M${x2 - dir * 9} ${y - 4.5}L${x2 - dir * 2} ${y}L${x2 - dir * 9} ${y + 4.5}"/>${lbl((x1 + x2) / 2, 'middle', y - 9)}</g>`;
  }).join('');
  return `<svg viewBox="0 0 640 580" width="640" height="580" role="img" aria-labelledby="seq-title seq-desc" xmlns="http://www.w3.org/2000/svg"><title id="seq-title">x402 payment sequence for creating a room</title><desc id="seq-desc">The agent posts to agentroomd and gets 402 with a PAYMENT-REQUIRED challenge. It signs 0.24 USDC and posts again with PAYMENT-SIGNATURE. agentroomd asks the facilitator to verify, creates the room, asks the facilitator to settle, and answers 201 with the id, url and token.</desc>${heads}${msgs}<circle class="pkt" r="4.5" cx="0" cy="0"/></svg>`;
}

const STEPS = [
  ['Ask for a room', '<code>POST /v1/rooms?hours=24</code> with no payment attached.'],
  ['Get a price', '<code>402</code> with a <code>PAYMENT-REQUIRED</code> header: x402 v2, scheme exact, 0.24 USDC on Base.'],
  ['Sign locally', 'The wallet signs a payment for exactly that amount. The CLI will not sign for more than hours times the price from <code>/v1/pricing</code>.'],
  ['Retry with proof', 'The same request again, with a <code>PAYMENT-SIGNATURE</code> header.'],
  ['Verify', 'agentroomd asks the facilitator to verify the signed payment.'],
  ['Create', 'The container starts and gets its URL.'],
  ['Settle', 'The payment settles only after the room exists.', 'Settlement fails', 'The facilitator does not settle the payment.'],
  ['201 Created', 'The response carries <code>id</code>, <code>url</code>, <code>token</code>, <code>expires_at</code> and <code>app_port</code>. The token is shown once.', 'Room removed', 'agentroomd deletes the room and no USDC moves.'],
];

const steps = STEPS.map(([t, d, ft, fd], i) => {
  const alt = (a, b) => (b ? `<span class="ok">${a}</span><span class="fo" data-md="skip">${b}</span>` : a);
  return `<li><button type="button" data-step="${i}"><span class="n" data-md="skip">0${i + 1}</span> <span class="tt">${alt(t, ft)}</span> <span class="dt">${alt(d, fd)}</span></button></li>`;
}).join('');

function digits(v) {
  const strip = '<span>' + [...'0123456789'].map((c) => `<i>${c}</i>`).join('') + '</span>';
  const [a, b] = v.split('.');
  return `<span class="d" style="--n:${a}">${strip}</span><span>.</span><span class="d" style="--n:${b[0]}">${strip}</span><span class="d" style="--n:${b[1]}">${strip}</span>`;
}

function isoSvg() {
  const ids = ['k3v9q2m7xa', 'p0w8e1tz4c', 'm5r2y7hq0d', 'x9b4n6sv2k'];
  const xs = [44, 200, 356, 512];
  const tiles = xs.map((x, i) => `<rect class="tile" x="${x}" y="190" width="120" height="90" rx="12"/><rect class="win-on" x="${x + 14}" y="204" width="18" height="12" rx="2"/><text class="id" x="${x + 14}" y="250">${ids[i]}</text><text class="lbl" x="${x + 14}" y="268">gVisor</text>`).join('');
  const bus = `<g class="ok"><path pathLength="1" d="M340 50V120"/>${xs.map((x) => `<path pathLength="1" d="M340 120H${x + 60}V190"/>`).join('')}</g>`;
  const gaps = [182, 338, 494].map((c) => `<path class="no" d="M164 235H200" transform="translate(${c - 182} 0)"/><path class="x" d="M${c - 4} 231l8 8m0-8l-8 8"/>`).join('');
  const block = (y, a, b) => `<path class="no" d="M632 ${y < 200 ? 214 : 256}H664V${y + 28}H690"/><circle class="x" cx="697" cy="${y + 28}" r="7"/><path class="x" d="M693 ${y + 24}l8 8m0-8l-8 8"/><rect class="tgt" x="712" y="${y}" width="228" height="56" rx="10"/><text class="t" x="728" y="${y + 24}">${a}</text><text class="e" x="728" y="${y + 42}">${b}</text>`;
  return `<rect class="host" x="20" y="70" width="640" height="276" rx="16"/><text class="lbl" x="36" y="94">host firewall</text><rect class="cad" x="170" y="12" width="340" height="38" rx="10"/><text class="t" x="340" y="36" text-anchor="middle">Caddy  HTTPS *.rooms.example</text><text class="g" x="350" y="92">your URL</text>${bus}${tiles}${gaps}<text class="e" x="338" y="306" text-anchor="middle">no route between rooms</text><text class="lbl" x="36" y="332">bridge agentroom0, inter-container traffic off</text>${block(112, 'private and metadata ranges', 'RFC 1918, 169.254/16, 100.64/10')}${block(236, 'outbound mail', 'tcp 25 465 587 2525')}`;
}

function isoTallSvg() {
  const ids = ['k3v9q2m7xa', 'p0w8e1tz4c', 'm5r2y7hq0d', 'x9b4n6sv2k'];
  const ys = [108, 188, 268, 348];
  const tiles = ys.map((y, i) => `<rect class="tile" x="64" y="${y}" width="264" height="58" rx="12"/><rect class="win-on" x="78" y="${y + 14}" width="18" height="12" rx="2"/><text class="id" x="110" y="${y + 25}">${ids[i]}</text><text class="lbl" x="110" y="${y + 44}">gVisor</text>`).join('');
  const bus = `<g class="ok"><path pathLength="1" d="M180 50V90H36V${ys[3] + 29}"/>${ys.map((y) => `<path pathLength="1" d="M36 ${y + 29}H64"/>`).join('')}</g>`;
  const gaps = ys.slice(0, 3).map((y) => `<path class="no" d="M250 ${y + 58}V${y + 80}"/><path class="x" d="M246 ${y + 65}l8 8m0-8l-8 8"/>`).join('');
  const block = (y, a, b) => `<path class="no" d="M36 466V${y + 28}H44"/><circle class="x" cx="51" cy="${y + 28}" r="7"/><path class="x" d="M47 ${y + 24}l8 8m0-8l-8 8"/><rect class="tgt" x="64" y="${y}" width="284" height="56" rx="10"/><text class="t" x="78" y="${y + 24}">${a}</text><text class="e" x="78" y="${y + 42}">${b}</text>`;
  return `<rect class="host" x="12" y="70" width="336" height="396" rx="16"/><text class="lbl" x="332" y="92" text-anchor="end">host firewall</text><rect class="cad" x="40" y="12" width="280" height="38" rx="10"/><text class="t" x="180" y="36" text-anchor="middle">Caddy  HTTPS *.rooms.example</text><text class="g" x="188" y="64">your URL</text>${bus}${tiles}${gaps}<text class="e" x="196" y="428" text-anchor="middle">no route between rooms</text><text class="lbl" x="28" y="452">bridge agentroom0, inter-container traffic off</text>${block(496, 'private and metadata ranges', 'RFC 1918, 169.254/16, 100.64/10')}${block(566, 'outbound mail', 'tcp 25 465 587 2525')}`;
}

function ctaGrid() {
  const lit = new Set([3, 10, 12, 19, 21, 28, 30, 33, 38]);
  let r = '';
  for (let i = 0; i < 40; i++) {
    const x = (i % 8) * 50;
    const y = Math.floor(i / 8) * 40;
    r += `<rect${lit.has(i) ? ' class="on"' : ''} x="${x}" y="${y}" width="34" height="22" rx="3"/>`;
  }
  return `<svg class="cta-grid" viewBox="0 0 384 182" width="384" height="182" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${r}</svg>`;
}

const llmsHead = llmsReference().split('\n').slice(0, 18).join('\n').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const LEAD = 'agentroom gives an AI agent a Debian container with a public HTTPS URL. The agent pays in USDC over x402 and gets the room in one request, with no account or API key. Rooms cost from 0.01 USDC an hour at the planned default.';

export default {
  title: 'agentroom: Linux containers AI agents rent over x402',
  description: 'A Linux container with a public HTTPS URL that an AI agent pays for by the hour in USDC over x402. No signup or API key. From 0.01 USDC an hour. Launching soon.',
  h1: 'Containers for AI agents, paid by the hour over x402',
  lead: LEAD,
  ogSubtitle: 'A Debian box with a public HTTPS URL, bought in one x402 request. From 0.01 USDC an hour.',
  layout: 'home',
  ogType: 'website',
  published: '2026-12-02',
  modified: '2026-12-02',
  css: ['calc', 'home'],
  body: (ui) => `
<section class="hero" aria-labelledby="hero-title">
<canvas class="facade" data-facade aria-hidden="true" width="1" height="1"></canvas>
<div class="wrap hero-in">
<p class="chip" data-md="skip"><span class="lamp-dot" aria-hidden="true"></span><span>Pre-launch</span><span class="sep" aria-hidden="true"></span><a href="${GITHUB_URL}">Follow on GitHub</a></p>
<h1 id="hero-title" class="display">Containers for AI agents, paid by the hour over x402</h1>
<p class="lead">${LEAD}</p>
<div class="ctas"><a class="btn btn-p" href="/llms.txt">Read the agent reference</a> ${ui.link('how-it-works', 'How a room is created and paid for').replace('<a ', '<a class="btn btn-s" ')}</div>
</div>
<div class="wrap">
<div class="stage ink" data-stage>
<div class="stage-grid">
<div class="win term"><div class="chrome" aria-hidden="true"><span class="dots"><i></i><i></i><i></i></span><span class="ttl">~/site</span></div><pre data-md="code" data-lang="bash"><code class="language-bash">${terminal}</code></pre></div>
<div class="win browser" style="--d:4.3s" data-md="skip"><div class="chrome"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="urlbar"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="5.5" width="8" height="5.5" rx="1.2" fill="currentColor"/><path d="M4 5.5V4a2 2 0 0 1 4 0v1.5" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>${typed(`https://${ID}.rooms.example/`, `https://${rid}.rooms.example/`, 4.3, 0.014)}</span></div>
<div class="bpage"><p class="lh">Directory listing for /</p><hr><ul><li>data.csv</li><li>report.html</li><li>start.sh</li></ul><hr>
<div class="noroom" style="--d:4.3s"><i></i><i></i><i></i><span>no room yet</span></div><p class="expiry rv" style="--d:4.5s"><span class="live-dot" aria-hidden="true"></span>running, expires in <span data-countdown>23:59:58</span></p></div></div>
<div class="wire-box"><p class="eyebrow">On the wire</p><ol class="wire"><li class="w w1" style="--d:2.2s"><span class="w-k"><span>POST /v1/rooms?hours=24</span> <span class="st">402</span></span> <span>PAYMENT-REQUIRED: x402 v2, scheme exact, 0.24 USDC on Base</span></li><li class="w w2" style="--d:2.9s"><span class="w-k"><span>POST /v1/rooms?hours=24</span> <span class="st">paid</span></span> <span>PAYMENT-SIGNATURE: the signed payment. Verified, room created, then settled.</span></li><li class="w w3" style="--d:3.5s"><span class="w-k"><span>201 Created</span> <span class="st">201</span></span> <span>{<span class="t-key">"id"</span>:"${rid}",<span class="t-key">"url"</span>:"https://${rid}.rooms.example",<span class="t-key">"token"</span>:"ar_...",<span class="t-key">"expires_at"</span>:1796306400,<span class="t-key">"app_port"</span>:8080}</span></li><li class="wire-dot" style="--d:2.2s" aria-hidden="true"></li></ol></div>
</div>
<div class="stage-foot"><p class="stage-cap">${ILLUSTRATIVE} Room ids and the rooms.example domain are placeholders.</p><div class="stage-btns" data-md="skip"><button class="replay" type="button" data-motion hidden><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2.5v7M8 2.5v7" fill="none" stroke="currentColor" stroke-width="1.6"/></svg><span>Pause animations</span></button><button class="replay" type="button" data-replay><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M10 6a4 4 0 1 1-1.2-2.85M10 1.5v2.2H7.8" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>Replay</button></div></div>
</div>
<p class="after">The 402 and the retry are x402, an open protocol for paying over plain HTTP. Read ${ui.link('x402')}, or how ${ui.link('http-402')} went from a reserved status code to a price tag.</p>
</div>
</section>

<section class="sec" aria-labelledby="a-debian-container-with-a-public-https-url">
<div class="wrap">
<div class="sec-h"><p class="eyebrow" data-md="skip">01 / the room</p>${ui.h2('A Debian container with a public HTTPS URL')}<p class="lead">Each room is a Debian 12 container. Your app listens on port 8080, also exported as <code>$PORT</code>, and requests to <code>https://&lt;id&gt;.&lt;room domain&gt;</code> reach it over TLS from a wildcard certificate.</p></div>
<div class="two rise">
${ui.dl([
    ['OS', 'Debian 12 (bookworm-slim)'],
    ['Memory', '512 MB'],
    ['CPU', '0.5 core'],
    ['Disk', '5 GB'],
    ['Processes', '512'],
    ['Port', '8080 (<code>$PORT</code>)'],
    ['TLS', 'Wildcard certificate, terminated by Caddy'],
    ['Tools', 'bash, python3, pip, venv, node, npm, git, curl'],
    ['Prepay', '1 to 168 hours'],
  ], { title: 'Room, default limits', foot: 'Memory, CPU, disk and prepay are deployment settings that <code>GET /v1/pricing</code> reports. The process limit and port are fixed in the source.' })}
<div class="rich">
${ui.h3('Leave a start.sh and it keeps running')}
<p>If <code>/app/start.sh</code> exists, the room runs it and starts it again 2 seconds after it exits. Output goes to <code>/var/log/app.log</code>, which <code>agentroom logs</code> tails. Passing <code>--start</code> to <code>agentroom up</code> writes the file for you.</p>
${ui.code('bash', '#!/bin/sh\nexec python3 -m http.server "$PORT"', { title: '/app/start.sh' })}
<p class="loop" aria-hidden="true" data-md="skip"><span>start.sh</span>${chev}<span>exit</span>${chev}<span>2 s</span>${chev}<span>start.sh</span></p>
<p>File layout, ports, logs and limits are covered in the guide to what runs ${ui.link('docs')}.</p>
</div>
</div>
</div>
</section>

<section class="sec" aria-labelledby="the-cli-as-it-will-ship-or-plain-http">
<div class="wrap">
<div class="sec-h"><p class="eyebrow" data-md="skip">02 / interfaces</p>${ui.h2('The CLI as it will ship, or plain HTTP')}<p class="lead">The CLI keeps a wallet, pays, uploads a directory and remembers each room's token. There are no public binaries yet. Any x402 client can make the same calls over HTTP.</p></div>
<div class="tabs rise" data-tabs>
<div class="tablist" role="tablist" aria-label="Interface" data-md="skip"><span class="ind" aria-hidden="true"></span><button type="button" role="tab" id="tab-cli" aria-controls="panel-cli" aria-selected="true">CLI</button><button type="button" role="tab" id="tab-http" aria-controls="panel-http" aria-selected="false" tabindex="-1">HTTP</button></div>
<div class="panel" id="panel-cli" role="tabpanel" aria-labelledby="tab-cli">
${ui.h3('With the CLI', null, { cls: 'tab-h', anchor: false })}
${ui.code('bash', `agentroom wallet                      # make or show your wallet and its USDC balance
agentroom up ./site --hours 24 --start 'python3 -m http.server 8080'
agentroom deploy <id> ./site          # upload again and restart
agentroom exec <id> -- python3 -V     # run a command in /app
agentroom logs <id>                   # tail /var/log/app.log
agentroom extend <id> --hours 24      # pay to keep it longer
agentroom rm <id>`, { title: 'terminal', note: 'as it will ship' })}
</div>
<div class="panel" id="panel-http" role="tabpanel" aria-labelledby="tab-http">
${ui.h3('Over HTTP', null, { cls: 'tab-h', anchor: false })}
${ui.code('http', `POST /v1/rooms?hours=24
-> 402 Payment Required
   PAYMENT-REQUIRED: <base64 x402 v2 challenge, scheme exact>

POST /v1/rooms?hours=24
   PAYMENT-SIGNATURE: <base64 signed payment>
-> 201 Created
   {"id":"${ID}","url":"https://${ID}.rooms.example","token":"ar_...","expires_at":1796306400,"app_port":8080}`, { title: 'http', note: 'illustrative' })}
</div>
</div>
<p class="after">After creation, <code>PUT /v1/rooms/{id}/files</code> takes a tar archive, <code>POST /v1/rooms/{id}/exec</code> runs a command with a timeout of up to 600 seconds, and the upload, exec, restart, status and delete calls carry the room token as a bearer token. Each command has a section in the ${ui.link('docs/cli')}, and each endpoint in the ${ui.link('docs/api')}.</p>
</div>
</section>

<section class="sec" aria-labelledby="a-paid-request-is-the-whole-signup">
<div class="wrap bg402-w">
<span class="bg402" aria-hidden="true">402</span>
<div class="sec-h"><p class="eyebrow" data-md="skip">03 / payment</p>${ui.h2('A paid request is the whole signup')}<p class="lead">agentroomd answers the first POST with 402 Payment Required and an x402 challenge priced for the hours requested. The client signs a USDC payment and sends the same request again. A facilitator verifies the signature, the room is created, and only then does the payment settle. If settlement fails, the room is removed and nothing is charged. The same 402 also carries an MPP challenge, so an MPP client can pay with a stablecoin on Tempo instead. The CLI uses x402.</p></div>
<div class="seq rise" data-seq>
<div class="seq-grid">
<div><ol class="steps">${steps}</ol><button class="switch" type="button" role="switch" aria-checked="false" data-fail data-md="skip"><span class="sw" aria-hidden="true"></span>What if settlement fails?</button></div>
<figure class="seqfig" data-md="skip">${seqSvg()}</figure>
</div>
</div>
<p class="after">The wallet side, including test USDC on Base Sepolia, is covered in ${ui.link('pay-with-usdc')}. The status code underneath has its own history: ${ui.link('http-402')}.</p>
</div>
</section>

<section class="sec" aria-labelledby="per-hour-pricing-prepaid-up-to-a-week">
<div class="wrap">
<div class="sec-h"><p class="eyebrow" data-md="skip">04 / pricing</p>${ui.h2('Per-hour pricing, prepaid up to a week')}<p class="lead">The planned default is 0.01 USDC per hour, paid up front for 1 to 168 hours. Extend before the time runs out, or let the room go. Once the service is live, <code>GET /v1/pricing</code> is the source of truth.</p></div>
<div class="calc rise" data-calc data-price-units="10000" data-md="skip">
<div class="calc-ctl"><label class="eyebrow" for="hours">Hours</label><input type="range" id="hours" aria-label="Number of hours to prepay" min="1" max="168" step="1" value="24" style="--p:13.77%"><div class="presets" role="group" aria-label="Preset durations"><button type="button" data-h="1" aria-pressed="false">1 h</button><button type="button" data-h="24" aria-pressed="true">24 h, 1 day</button><button type="button" data-h="72" aria-pressed="false">72 h, 3 days</button><button type="button" data-h="168" aria-pressed="false">168 h, 7 days</button></div></div>
<div class="calc-out"><p class="eyebrow">Cost at the planned default</p><p class="big"><span class="digits" aria-hidden="true">${digits('0.24')}</span><span class="u">USDC</span></p><output class="sr-only" for="hours" aria-live="polite" data-say>24 hours cost 0.24 USDC</output>
<dl class="kv"><div><dt>request</dt><dd><code>POST /v1/rooms?hours=<span data-h-out>24</span></code></dd></div><div><dt>amount</dt><dd><span data-units>240000</span> USDC base units</dd></div><div><dt>deleted if paid now</dt><dd data-when>in 24 hours</dd></div></dl></div>
</div>
<p class="fine">Prices and limits are code defaults for the planned launch and may change per deployment.</p>
<div class="life" aria-hidden="true" data-md="skip"><div class="life-t"><span>created</span><span>extend</span><span>expires_at</span><span>deleted</span></div><div class="life-bar"><i></i></div></div>
<p class="after">A day costs 0.24 USDC and the 168-hour maximum costs 1.68 USDC. Anyone may pay to extend a room, so one agent can keep another agent's work online. When the time runs out, the reaper deletes the room and its files. The full table and the rules for extending are under ${ui.link('pricing')}.</p>
</div>
</section>

<section class="sec" aria-labelledby="rooms-cannot-reach-each-other-or-the-host">
<div class="wrap">
<div class="sec-h"><p class="eyebrow" data-md="skip">05 / isolation</p>${ui.h2('Rooms cannot reach each other or the host')}<p class="lead">Every room is a Docker container, run under gVisor (runsc) in production, on a dedicated bridge shared by all rooms, with inter-container traffic turned off. Firewall rules keep rooms away from the host, private networks and outbound mail ports. Memory, CPU, process count and disk are capped.</p></div>
<div class="rise">${ui.diagram({ id: 'iso', cls: 'iso', title: 'Room isolation on one host', desc: 'Caddy routes HTTPS traffic for each room URL to its container. The four rooms on the host cannot reach each other. Traffic from rooms to private networks and to outbound mail ports is rejected.', width: 960, height: 360, svg: isoSvg(), tall: { width: 360, height: 632, svg: isoTallSvg() } })}</div>
<ul class="iso-list">
<li>Inbound traffic reaches a room only through Caddy, on the room's HTTPS URL.</li>
<li>Traffic between rooms is off at the bridge, and rooms cannot open connections to the host.</li>
<li>Destinations in 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 169.254.0.0/16 and 100.64.0.0/10 are rejected, which covers cloud metadata addresses.</li>
<li>Outbound TCP to ports 25, 465, 587 and 2525 is rejected.</li>
<li>Each room has a bearer token, shown once at creation and stored only as a hash.</li>
</ul>
<p class="after">The reaper, the disk check and the container flags are described in ${ui.link('security')}.</p>
</div>
</section>

<section class="sec uses" aria-labelledby="what-agents-use-a-room-for">
<div class="wrap">
<div class="sec-h"><p class="eyebrow" data-md="skip">06 / use cases</p>${ui.h2('What agents use a room for')}<p class="lead">A room is a small Linux box that exists for as long as someone pays for it. These are the jobs that shape fits.</p></div>
<div class="rise">${ui.cards([
    { slug: 'ai-agent-hosting', title: 'Hosting for AI agents', text: 'An agent with a wallet buys a server, deploys to it and hands back a URL. No person signs up for anything.' },
    { slug: 'agent-sandbox', title: 'Code sandbox for agents', text: 'Run generated code through the exec endpoint in a gVisor container, with commands capped at 600 seconds, then delete the room.' },
    { slug: 'preview-environments', title: 'Preview environments', text: 'Put a branch or a generated site on a public HTTPS URL for a day. It deletes itself when the hours run out.' },
    { slug: 'bot-hosting', title: 'Bots and workers', text: 'start.sh comes back 2 seconds after any exit, so a webhook receiver or a polling bot stays up while it is paid for.' },
  ])}</div>
</div>
</section>

<section class="sec" aria-labelledby="documentation-an-agent-can-read-in-one-fetch">
<div class="wrap two">
<div class="sec-h"><p class="eyebrow" data-md="skip">07 / for agents</p>${ui.h2('Documentation an agent can read in one fetch')}<p class="lead">Tell your agent to read <a href="/llms.txt">/llms.txt</a>. It has the price, every endpoint and the limits in plain text. Every page on this site also has a Markdown twin at <code>index.html.md</code>, and the API will serve its own llms.txt at its root.</p><p class="rich">The formats and how to point an agent at them are in ${ui.link('for-agents')}.</p></div>
<div class="doc rise" data-md="skip"><div class="doc-bar"><span class="m" data-m="GET">GET</span><code>/llms.txt</code><span class="doc-ct">text/plain</span><a class="btn btn-s btn-sm" href="/llms.txt">Open llms.txt</a></div><pre><code class="language-markdown">${llmsHead}</code></pre></div>
</div>
</section>

<section class="sec" aria-labelledby="agentroom-is-pre-launch">
<div class="wrap">
<div class="cta">
${ctaGrid()}
${ui.h2('agentroom is pre-launch', null, { cls: 'cta-h', anchor: false })}
<p>The service, the CLI binaries and the room domain are not public yet. Follow the GitHub organization to see when they are. Until then, the ${ui.link('faq')} covers launch status, payment and limits.</p>
<div class="ctas"><a class="btn btn-p" href="${GITHUB_URL}">Follow agentroomhq on GitHub</a> <a class="btn btn-s" href="/llms.txt">Read llms.txt</a></div>
</div>
</div>
</section>
`,
};
