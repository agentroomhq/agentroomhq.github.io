const LANES = {
  a: ['agent', 90],
  d: ['agentroomd', 230],
  f: ['facilitator', 370],
  c: ['Docker + gVisor', 510],
  y: ['Caddy', 650],
};
const W = 750;
const COLORS = { e: 'var(--e402)', g: 'var(--live)', l: 'var(--lamp)', i: 'var(--info)' };

const PHASES = [
  ['quote', [
    { from: 'a', to: 'd', label: 'POST /v1/rooms?hours=24' },
    { from: 'd', to: 'a', label: '402 PAYMENT-REQUIRED', c: 'e' },
  ]],
  ['pay', [
    { self: 'a', label: 'sign 0.24 USDC', c: 'l' },
    { from: 'a', to: 'd', label: 'retry, signed' },
    { from: 'd', to: 'f', label: 'verify' },
    { from: 'f', to: 'd', label: 'valid' },
  ]],
  ['build', [
    { from: 'd', to: 'c', label: 'create container' },
    { from: 'c', to: 'd', label: 'started' },
  ]],
  ['settle', [
    { from: 'd', to: 'f', label: 'settle', c: 'i' },
    { from: 'f', to: 'd', label: 'settled', c: 'i' },
    { from: 'd', to: 'a', label: '201 id, url, token', c: 'g' },
  ]],
  ['use', [
    { from: 'a', to: 'd', label: 'PUT /files (tar)' },
    { from: 'd', to: 'c', label: 'extract into /app' },
    { edge: 'y', label: 'HTTPS GET' },
    { from: 'y', to: 'd', label: 'forward_auth lookup' },
    { from: 'd', to: 'y', label: 'upstream ip:8080' },
    { from: 'y', to: 'c', label: 'proxy to :8080', c: 'g' },
  ]],
];

const halo = 'paint-order:stroke;stroke:var(--bg-raised);stroke-width:5px;stroke-linejoin:round';

function sequence() {
  let y = 92;
  let n = 0;
  let bands = '';
  let msgs = '';
  PHASES.forEach(([name, list], pi) => {
    const top = y - 30;
    list.forEach((m) => {
      n += 1;
      const col = COLORS[m.c] || 'var(--text-2)';
      const tcol = m.c ? col : 'var(--text-2)';
      const line = `style="stroke:${col};fill:none;stroke-width:1.5"`;
      const num = `<text x="14" y="${y + 4}" style="fill:var(--text-3);font-size:10px">${String(n).padStart(2, '0')}</text>`;
      if (m.self) {
        const x = LANES[m.self][1];
        msgs += `${num}<path d="M${x + 3} ${y - 10}H${x + 34}V${y + 10}H${x + 4}M${x + 11} ${y + 5.5}L${x + 4} ${y + 10}L${x + 11} ${y + 14.5}" ${line}/><text x="${x + 42}" y="${y + 4}" style="fill:${tcol};${halo}">${m.label}</text>`;
      } else if (m.edge) {
        const x = LANES[m.edge][1];
        msgs += `${num}<path d="M${W - 6} ${y}H${x + 2}M${x + 9} ${y - 4.5}L${x + 2} ${y}L${x + 9} ${y + 4.5}" ${line} stroke-dasharray="4 3"/><text x="${(x + W) / 2}" y="${y - 7}" text-anchor="middle" style="fill:${tcol};${halo}">${m.label}</text>`;
      } else {
        const x1 = LANES[m.from][1];
        const x2 = LANES[m.to][1];
        const dir = Math.sign(x2 - x1);
        msgs += `${num}<path d="M${x1 + dir * 3} ${y}H${x2 - dir * 2}M${x2 - dir * 9} ${y - 4.5}L${x2 - dir * 2} ${y}L${x2 - dir * 9} ${y + 4.5}" ${line}/><text x="${(x1 + x2) / 2}" y="${y - 7}" text-anchor="middle" style="fill:${tcol};${halo}">${m.label}</text>`;
      }
      y += 38;
    });
    const bottom = y - 22;
    bands += `<rect x="4" y="${top}" width="${W - 8}" height="${bottom - top}" rx="6" style="fill:var(--surface-2);fill-opacity:${pi % 2 ? 0 : 0.55}"/><text x="${W - 12}" y="${top + 14}" text-anchor="end" style="fill:var(--text-3);font-size:10px;letter-spacing:.08em">${name.toUpperCase()}</text>`;
    y += 14;
  });
  const H = y - 4;
  const heads = Object.values(LANES)
    .map(([label, x]) => `<rect x="${x - (label.length > 12 ? 66 : 60)}" y="12" width="${label.length > 12 ? 132 : 120}" height="32" rx="7" style="fill:var(--bg-sunken);stroke:var(--border-strong)"/><text x="${x}" y="33" text-anchor="middle" style="fill:var(--text);font-weight:500${label.length > 12 ? ';font-size:12px' : ''}">${label}</text><path d="M${x} 44V${H - 8}" style="stroke:var(--border-strong);stroke-dasharray:2 4"/>`)
    .join('');
  return { svg: `<g style="font-size:13px">${bands}${heads}${msgs}</g>`, height: H };
}

const seq = sequence();

const STEPS = [
  {
    name: 'Ask for a room',
    text: `<p>The client sends <code>POST /v1/rooms?hours=N</code> with no payment attached. N runs from 1 to 168 by default, set by <code>AGENTROOM_MAX_HOURS</code>. Anything outside that range gets a <code>400</code> that says <code>pass ?hours=N with N from 1 to 168</code>. A deployment also caps how many rooms can be live at once (50 by default). At the cap the answer is <code>503</code> and nothing is quoted.</p>`,
  },
  {
    name: 'Read the 402 challenge',
    text: `<p>agentroomd answers ${'<code>402 Payment Required</code>'} with a <code>PAYMENT-REQUIRED</code> header. It holds base64 JSON in the x402 v2 shape: <code>x402Version</code>, the <code>resource</code> URL and an <code>accepts</code> list with one entry. That entry names scheme <code>exact</code>, the network, the USDC contract as <code>asset</code>, the <code>payTo</code> address and the <code>amount</code>. The amount is hours times the hourly price in USDC base units, which have 6 decimals, so 24 hours at 0.01 USDC per hour is <code>240000</code>.</p>`,
  },
  {
    name: 'Sign the payment and retry',
    text: `<p>The client signs an EIP-3009 <code>transferWithAuthorization</code> as EIP-712 typed data and sends the same request again with a <code>PAYMENT-SIGNATURE</code> header. No transaction is broadcast at this point. Any x402 client can do this step. The agentroom CLI uses <code>x402-reqwest</code> and first reads <code>GET /v1/pricing</code>, then caps what it will sign at hours times that price, so a server that asks for more gets refused.</p>`,
  },
  {
    name: 'The facilitator verifies',
    text: `<p>agentroomd forwards the signed payload to an x402 facilitator, which checks the signature, the amount, the recipient and the payer's USDC balance. The facilitator URL is a per-deployment setting (<code>AGENTROOM_FACILITATOR</code>). If verification fails the client gets another <code>402</code> with the reason, and no container exists yet.</p>`,
  },
  {
    name: 'agentroomd builds the room',
    text: `<p>With a valid payment in hand, agentroomd picks a random 10 character id from <code>[a-z0-9]</code>, mints a bearer token and stores only its SHA-256 hash. It then starts a Docker container from a Debian 12 image under the gVisor runtime in production, on the shared agentroom0 bridge, where traffic between rooms is turned off. The container gets 512 MB of memory, half a CPU and a 5 GB disk budget by default, plus a limit of 512 processes that is fixed in the source.</p>`,
  },
  {
    name: 'Payment settles',
    text: `<p>Only after the container starts does agentroomd ask the facilitator to settle, which moves the USDC on chain. If settlement fails, the room is removed and the payer is not charged. A room row that never gets marked paid is reaped after a 5 minute grace window, so an unpaid container cannot outlive a failed request.</p>`,
  },
  {
    name: 'Read the 201 response',
    text: `<p>The client gets <code>201 Created</code> with a JSON body of <code>id</code>, <code>url</code>, <code>token</code>, <code>expires_at</code> (Unix seconds) and <code>app_port</code> (8080), plus a <code>PAYMENT-RESPONSE</code> header with the settlement result. The token is shown once and cannot be recovered, so store it. The CLI writes it to <code>~/.agentroom/rooms.json</code>.</p>`,
  },
  {
    name: 'Upload code and serve it',
    text: `<p>With <code>Authorization: Bearer &lt;token&gt;</code>, the client PUTs a tar archive (gzip allowed, up to 200 MB) to <code>/v1/rooms/{id}/files?path=/app</code>. A small loop in the room runs <code>/app/start.sh</code> when it exists and restarts it 2 seconds after it exits, with output in <code>/var/log/app.log</code>. Requests to <code>https://&lt;id&gt;.&lt;room domain&gt;</code> reach Caddy, which holds a wildcard certificate, asks agentroomd where that host lives through a <code>forward_auth</code> lookup, and proxies to port 8080 in the container.</p>`,
  },
  {
    name: 'Extend the room or let it expire',
    text: `<p><code>POST /v1/rooms/{id}/extend?hours=N</code> is paid the same way and needs no token, so anyone can pay to keep a room alive. A room never holds more than 168 hours ahead. A reaper runs every 30 seconds and deletes rooms whose time has run out, along with everything in them. About every 5 minutes it also measures how much each room has written and ends any room over its disk cap.</p>`,
  },
];

const TAGS = PHASES.flatMap(([name, list]) => list.map((m, j) => ({
  phase: j ? '' : name,
  k: m.self ? LANES[m.self][0] : m.edge ? `visitor <i></i> ${LANES[m.edge][0]}` : `${LANES[m.from][0]} <i></i> ${LANES[m.to][0]}`,
})));

const FLOW = [
  'The agent posts to <code>/v1/rooms?hours=24</code>.',
  'agentroomd answers <code>402</code> with a <code>PAYMENT-REQUIRED</code> header.',
  'The agent signs an authorization for 0.24 USDC.',
  'The agent retries with a <code>PAYMENT-SIGNATURE</code> header.',
  'agentroomd sends the payload to the facilitator to verify.',
  'The facilitator reports the payment as valid.',
  'agentroomd asks Docker to create the container under gVisor.',
  'Docker reports the container started.',
  'agentroomd asks the facilitator to settle.',
  'The facilitator confirms settlement.',
  'agentroomd returns <code>201</code> with id, url and token.',
  'The agent uploads a tar of its code.',
  'agentroomd extracts it into <code>/app</code> in the container.',
  'A visitor sends an HTTPS request to the room host, which Caddy receives.',
  'Caddy asks agentroomd which container owns that host.',
  'agentroomd returns the container address and port 8080.',
  'Caddy proxies the request to the app on port 8080.',
];

const REQ1 = `POST /v1/rooms?hours=24 HTTP/1.1
Host: api.example

-> 402 Payment Required
PAYMENT-REQUIRED: eyJ4NDAyVmVyc2lvbiI6MiwiZXJyb3IiOiJQQVlNRU5U...`;

const REQ2 = `POST /v1/rooms?hours=24 HTTP/1.1
Host: api.example
PAYMENT-SIGNATURE: eyJ4NDAyVmVyc2lvbiI6MiwicGF5bG9hZCI6...

-> 201 Created
PAYMENT-RESPONSE: eyJzdWNjZXNzIjp0cnVlLCJ0...
Content-Type: application/json

{
  "id": "k3v9q2m7xa",
  "url": "https://k3v9q2m7xa.rooms.example",
  "token": "ar_5b1e...",
  "expires_at": 1796320800,
  "app_port": 8080
}`;

export default {
  title: 'How agentroom works: from HTTP 402 to a running container',
  description: 'Step by step: an agent asks for a room, gets an HTTP 402 challenge, signs a USDC payment and receives a container with an HTTPS URL. What happens at each stage.',
  h1: 'How agentroom works, from a 402 to a running container',
  schema: { type: 'TechArticle', about: 'service' },
  lead: 'An agent asks for a room for N hours, the server answers HTTP 402 with a price, and the client signs a USDC authorization and retries. A facilitator verifies it, the server builds the container, then settles. The response carries the room URL and a token shown once.',
  ogSubtitle: 'One request, one 402, one signature: the payment and container lifecycle in order',
  related: ['docs/api', 'pricing', 'security'],
  body: (ui) => `
<p>With x402, payment is checked before anything is built and collected only after the build succeeds, so a paid request with no room and a room nobody paid for both end with nothing charged and nothing running. An MPP payment moves before the room exists and does not get that guarantee. The protocol underneath is ${ui.link('x402', 'x402')}, which gives the ${ui.link('http-402', 'HTTP 402 Payment Required')} status a concrete header format.</p>

${ui.h2('The whole exchange in one picture')}
<p>Five parties take part: the agent (or the CLI acting for it), agentroomd, an x402 facilitator, the container runtime and Caddy at the edge.</p>
${ui.diagram({ id: 'flow', cls: 'wide seqd', title: 'Sequence of a room being paid for, created and served', desc: 'Seventeen messages between agent, agentroomd, facilitator, Docker with gVisor and Caddy, grouped into quote, pay, build, settle and use phases.', width: W, height: seq.height, svg: seq.svg })}
<ol class="flow-list">${FLOW.map((s, i) => `<li${TAGS[i].phase ? ` data-phase="${TAGS[i].phase}"` : ''}><span class="fl-k" aria-hidden="true">${TAGS[i].k}</span>${s}</li>`).join('')}</ol>

${ui.h2('From request to running app, step by step')}
<p>The same flow as numbered steps. A client that follows them in order ends with a running app at a public URL.</p>
${ui.howto({
  name: 'How agentroom creates and bills a room',
  description: 'From the first unpaid request to a running app at an HTTPS URL, using x402 and USDC on Base.',
  cost: { value: '0.24', description: '24 hours at the planned default price of 0.01 USDC per hour' },
  steps: STEPS,
})}

${ui.h2('Numbers that shape the flow')}
${ui.dl([
  ['hours', '1 to 168 per request, and at most 168 ahead'],
  ['price', '0.01 USDC per hour, the planned default'],
  ['amount', 'hours x 10,000 USDC base units'],
  ['live rooms', '50 per deployment by default'],
  ['unpaid', 'removed after a 5 minute grace window'],
  ['reaper', 'every 30 s, disk check about every 5 min'],
  ['start.sh', 'restarted 2 s after it exits'],
  ['app port', '8080, also in <code>$PORT</code>'],
], { title: 'Flow constants, defaults', foot: 'Price and max hours are deployment settings that <code>GET /v1/pricing</code> reports. The live-room cap is a deployment setting it does not report. The timings and port 8080 are fixed in the agentroomd source code.' })}

${ui.h2('The raw exchange')}
<p>Two requests create a room. Headers are shortened here. The full list of endpoints is in the ${ui.link('docs/api', 'HTTP API reference')}.</p>
${ui.code('http', REQ1, { title: 'first request', note: 'illustrative' })}
<p>Decoded, it is the challenge shown on the ${ui.link('x402#a-decoded-agentroom-challenge', 'x402 page')}: x402 v2, scheme <code>exact</code>, <code>240000</code> base units of USDC on Base.</p>
${ui.code('http', REQ2, { title: 'paid retry', note: 'illustrative' })}
${ui.illustrative()}
<p>The same 402 also carries an MPP challenge in <code>WWW-Authenticate: Payment</code>, which lets a client pay with a stablecoin on Tempo instead. That path pushes the transfer before the retry, so it has no settle step after creation. This page follows x402, which is what the agentroom CLI uses.</p>

${ui.h2('What happens when something fails')}
<p>Every failure below leaves an x402 payer whole. The only case where USDC moves is a room that was created and is running.</p>
${ui.table({
  caption: 'Failure cases while creating a room',
  head: ['Failure', 'Response', 'Charged', 'What is left'],
  rows: [
    ['<code>hours</code> missing or out of range', ui.st(400), 'No', 'Nothing'],
    ['Live room cap reached', ui.st(503), 'No', 'Nothing'],
    ['Signature, amount or balance invalid', ui.st(402), 'No', 'Nothing'],
    ['Container fails to start', ui.st(503), 'No', 'Room removed'],
    ['Settlement fails after creation', ui.st(402), 'No', 'Room removed'],
    ['Room never marked paid', 'none', 'No', 'Reaped after 5 minutes'],
  ],
})}
<p>Once a room is running, the main failure a visitor sees is an app that is not listening yet. Caddy then answers <code>502</code> with the text "Nothing in this room is answering on port 8080 yet." Which isolation controls sit around a running room is covered under ${ui.link('security', 'how rooms are isolated')}, and the hourly math is on ${ui.link('pricing', 'the pricing page')}.</p>

${ui.h2('Questions about the flow', 'questions')}
${ui.faq([
  { q: 'Am I charged if room creation fails?', a: 'Not over x402. agentroomd settles the payment only after the container has started. If the container fails to start, settlement never happens. If settlement itself fails, agentroomd removes the room, so you never pay for a room you did not get. An MPP payment is a transfer the client sends before it retries, so a failed creation is not refunded automatically.' },
  { q: 'Why does agentroom verify before it creates and settle after?', a: 'Verifying first means agentroomd never spends resources on a signature that cannot pay. Settling last means a failed build never costs the payer. Together with the 5 minute reaper for rooms that were never marked paid, no unpaid container lives past the grace window.' },
])}
`,
};
