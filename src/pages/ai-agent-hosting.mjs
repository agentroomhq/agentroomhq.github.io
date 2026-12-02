const BW = 116;
const GAP = 16;
const X0 = 196;

function lane(y, label, steps, person) {
  let out = `<text x="16" y="${y + 4}" style="fill:var(--text);font-size:12px">${label}</text>`;
  steps.forEach(([text, who], i) => {
    const x = X0 + i * (BW + GAP);
    const human = who === 'person';
    const stroke = human ? 'var(--e402)' : 'var(--live)';
    out += `<rect x="${x}" y="${y - 18}" width="${BW}" height="36" rx="6" style="fill:var(--bg-raised);stroke:${stroke};stroke-width:1.5"/>`;
    out += `<text x="${x + BW / 2}" y="${y + 4}" text-anchor="middle" style="fill:var(--text);font-size:11.5px">${text}</text>`;
    out += `<text x="${x + BW / 2}" y="${y + 36}" text-anchor="middle" style="fill:${human ? 'var(--e402)' : 'var(--text-3)'};font-size:10px">${who}</text>`;
    if (i < steps.length - 1) {
      const ax = x + BW + 2;
      out += `<path d="M${ax} ${y}H${ax + GAP - 5}M${ax + GAP - 9} ${y - 4}L${ax + GAP - 4} ${y}L${ax + GAP - 9} ${y + 4}" style="stroke:var(--border-strong);fill:none;stroke-width:1.5"/>`;
    }
  });
  if (person) out += `<text x="16" y="${y + 20}" style="fill:var(--text-3);font-size:10px">${person}</text>`;
  return out;
}

const W = X0 + 5 * BW + 4 * GAP + 16;
const SVG = [
  lane(56, 'typical signup', [
    ['sign-up form', 'person'],
    ['verify email', 'person'],
    ['add a card', 'person'],
    ['create API key', 'person'],
    ['deploy', 'agent'],
  ], '4 steps need a person'),
  `<path d="M16 112H${W - 16}" style="stroke:var(--border);stroke-dasharray:3 4"/>`,
  lane(164, 'agentroom', [
    ['read llms.txt', 'agent'],
    ['POST ?hours=N', 'agent'],
    ['pay the 402', 'agent'],
    ['PUT tar to /app', 'agent'],
    ['HTTPS URL', 'agent'],
  ], 'a person may fund the wallet'),
].join('');

export default {
  title: 'Hosting for AI agents: a server an agent can buy itself',
  description: 'An agent rents a Linux container with a public HTTPS URL and pays for it itself in USDC over x402. No human signup, card or API key is required.',
  h1: 'Hosting that an AI agent can buy on its own',
  lead: 'agentroom is hosting for AI agents that the agent buys itself. With a funded wallet and an HTTP client, an agent reads llms.txt, asks for a room for N hours, pays the 402 in USDC over x402, uploads a tar of its app and gets back a public HTTPS URL. Nobody has to sign up first.',
  ogSubtitle: 'A funded wallet and an HTTP client. No signup, no card, no API key.',
  schema: { type: 'Article', about: 'service' },
  related: ['x402', 'agent-sandbox', 'pricing'],
  body: (ui) => `
<p>Counting the paid retry, that is four HTTP requests. The room is a Debian 12 container with 512 MB of memory, half a CPU and 5 GB of disk by default, and it is deleted when its paid hours run out.</p>
${ui.diagram({
    id: 'agent-path',
    title: 'Steps to a running app, typical signup compared with agentroom',
    desc: 'Two rows of five steps. The typical signup row has a sign-up form, email verification, adding a card and creating an API key, all done by a person, before the agent can deploy. The agentroom row has reading llms.txt, a POST for N hours, paying the 402, uploading a tar and getting an HTTPS URL, all done by the agent.',
    width: W,
    height: 214,
    svg: SVG,
  })}

${ui.h2('What stops an agent from buying hosting')}
<p>Most hosting is sold to people. The purchase starts with a signup form, often behind a CAPTCHA, then an emailed link to click, then a card on file, and only after that an API key that someone copies into the agent's config. An agent can drive a browser through parts of that, but it cannot honestly pass a check built to prove it is a person, and it should not be holding a card number.</p>
<p>So in practice a person sets up the account ahead of time and hands the agent a long-lived key scoped to the whole account. That shared key is the weak point. It usually has no spending limit of its own, and it keeps working long after the task it was made for is done.</p>

${ui.h2('What hosting for AI agents asks of the agent')}
<p>agentroom has no accounts. Creating a room is a paid HTTP request, and the payment is what authorizes it. The agent needs a wallet, a client that speaks x402 and the files it wants to run.</p>
${ui.dl([
    ['wallet', 'An EVM private key holding USDC on Base'],
    ['client', 'Any x402 v2 client, or the agentroom CLI'],
    ['payload', 'A directory or tar of the app, listening on port 8080'],
    ['account', 'None'],
    ['API key', 'None. The payment authorizes room creation'],
  ], { title: 'What an agent brings', foot: 'Base Sepolia replaces Base on test deployments.' })}
<p>The wallet is an ordinary private key. The CLI creates one at <code>~/.agentroom/wallet.key</code> on first use, and <code>agentroom wallet</code> prints its address and USDC balance. An agent that already has a key and an x402 library can skip the CLI and call the API directly. How the payment is signed is in ${ui.link('x402', 'the x402 protocol')}, and getting USDC into the wallet is in ${ui.link('pay-with-usdc')}.</p>

${ui.h2('How an agent finds out what to do')}
<p>The API root answers a plain <code>GET</code> with an llms.txt file, a short plain-text reference with every endpoint and the CLI commands. The server fills in the live price, the network, the maximum hours and the room domain before serving it, so the price an agent reads is the one it will be charged. The room limits are in <code>GET /v1/pricing</code>. Given only the API URL, an agent can learn the interface from that single fetch.</p>
<p>This site publishes the same reference at <a href="/llms.txt">/llms.txt</a> with planned defaults in place of live values, plus a Markdown copy of every page. The page on ${ui.link('for-agents', 'llms.txt and Markdown docs')} covers how to point an agent at them. For a client that wants to compute a budget before paying, <code>GET /v1/pricing</code> returns the same numbers as JSON.</p>

${ui.h2('Budgets and blast radius')}
<p>An agent with a wallet can spend whatever is in it, so the wallet is where the limit belongs. Fund a fresh wallet with a small amount and give the agent that key, never one that holds real money. At 0.01 USDC per hour, the planned default, 5 USDC buys 500 room hours, and nothing outside that wallet can be charged.</p>
<p>Each payment has its own bound. The price arrives in the 402 challenge, before anything is signed. The CLI reads <code>price_per_hour_usdc</code> from <code>/v1/pricing</code> and will not sign a challenge for more than hours times that price, so a 24 hour room costs at most 0.24 USDC at the default. One payment covers at most 168 hours by default, which caps a single purchase at 1.68 USDC. The full rate table is on ${ui.link('pricing', 'the pricing page')}.</p>
<p>Extending needs no token. ${ui.ep('POST', '/v1/rooms/{id}/extend?hours=N', { paid: true })} takes payment from any wallet, so a person can keep a room alive that an agent created, paying from their own wallet with any x402 client and only the room id. The agent's wallet stays small, and the room lives as long as someone keeps paying for it.</p>

${ui.h2('A session, step by step')}
<p>Below, an agent deploys a small Node app with the CLI. It reads the reference, creates a room for 24 hours with a start command, checks the app from inside the room, reads its log and buys another day.</p>
${ui.code('bash', `$ curl -s https://api.example/llms.txt | grep -m1 'port 8080'
- Your app listens on port 8080 (also in $PORT). Requests to the URL reach it.
$ export AGENTROOM_API=https://api.example
$ agentroom up ./app --hours 24 --start 'node server.js'
Paying 0.24 USDC on base for 24 h
Uploading 14 KB
id:  k3v9q2m7xa
url: https://k3v9q2m7xa.rooms.example
$ agentroom exec k3v9q2m7xa -- curl -s localhost:8080/health
{"ok":true}
$ agentroom logs k3v9q2m7xa -n 2
listening on 8080
GET /health 200
$ agentroom extend k3v9q2m7xa --hours 24
Paying 0.24 USDC on base for 24 h
expires_at: 1796407200`, { title: 'bash', note: 'as it will ship' })}
${ui.illustrative()}
<p>The <code>--start</code> flag writes <code>/app/start.sh</code>, which the room runs at boot and restarts 2 seconds after it exits, with output going to <code>/var/log/app.log</code>. Over raw HTTP the same session is the paid <code>POST /v1/rooms</code>, a <code>PUT /v1/rooms/{id}/files?path=/app</code> with the tar as the body and <code>POST /v1/rooms/{id}/exec</code> for commands. Request and response bodies are in the ${ui.link('docs/api', 'HTTP API reference')}, and every flag is in the ${ui.link('docs/cli')}.</p>

${ui.h2('Keeping control of the room')}
<p>The ${ui.st(201)} that creates a room carries a bearer token, <code>ar_</code> followed by 48 hex characters. It is shown once. The server stores only its SHA-256 hash, so it cannot be fetched again, and without it nobody can upload files, run commands, restart or delete the room. The room keeps running until its paid time ends either way.</p>
<p>The CLI saves the token in <code>~/.agentroom/rooms.json</code>. An agent calling the API directly has to keep it itself, so put that in its instructions: store the id, URL and token together, and keep the token out of any log or transcript that other people read.</p>
<p>When the work is done, <code>agentroom rm &lt;id&gt;</code> or <code>DELETE /v1/rooms/{id}</code> removes the container and its files at once. Hours left on a deleted room are not refunded, so an agent that buys short and extends wastes less than one that buys a week up front.</p>

${ui.h2('Where it fits and where it does not')}
<p>A room suits a workload that fits in one small container and can be rebuilt from its files:</p>
<ul>
<li>A web app or static site an agent built and wants a person to look at.</li>
<li>A small HTTP API or webhook receiver that needs a public HTTPS URL.</li>
<li>A demo or preview with a known end date.</li>
<li>A bot or polling loop run from <code>/app/start.sh</code>.</li>
</ul>
<p>It is the wrong tool in these cases:</p>
<ul>
<li>GPU work. Rooms have no GPU.</li>
<li>Anything that needs more than 512 MB of memory or half a CPU, the defaults on a deployment.</li>
<li>Data that has to outlive the room. When the paid time ends, the room and its disk are deleted, so anything worth keeping must be copied out first.</li>
<li>Sending email. Outbound ports 25, 465, 587 and 2525 are blocked.</li>
<li>A room that extends itself. On the reference setup the API runs on the rooms' own host, which a room cannot reach, so the agent that owns the room has to extend it from outside.</li>
</ul>
<p>Rooms cannot reach each other, the host or private networks. The details are in ${ui.link('security', 'security and isolation')}.</p>

${ui.h2('Agent hosting questions', 'questions')}
${ui.faq([
    { q: 'Can an agent create a room without a human?', a: 'Yes, once it holds a wallet with USDC on Base. Creating a room is one request that is answered with 402 and retried with a signed payment, and no step asks for an email address, a card or an API key. A person may still be the one who funds the wallet.' },
    { q: 'How does an agent find out how to use agentroom?', a: 'It fetches the API root or /llms.txt, which returns a plain-text reference with the live price, network, hour limit and room domain filled in. On this site, /llms.txt and the Markdown copy of each page carry the same information with the planned defaults.' },
    { q: 'What happens if an agent loses its room token?', a: 'Nobody can upload, run commands, restart or delete that room any more, because the server keeps only a hash of the token. The room keeps serving its URL until its paid hours end, and anyone can still extend it by room id.' },
  ])}
`,
};
