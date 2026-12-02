const STRIP = '<span>' + [...'0123456789'].map((c) => `<i>${c}</i>`).join('') + '</span>';
const digit = (n) => `<span class="d" style="--n:${n}">${STRIP}</span>`;

const calc = `<div class="calc-box" data-md="skip"><div class="calc" data-calc data-price-units="10000">
<div class="calc-ctl"><label class="eyebrow" for="calc-hours">Hours to prepay</label><input type="range" id="calc-hours" aria-label="Number of hours to prepay" min="1" max="168" step="1" value="24" style="--p:13.77%"><div class="presets" role="group" aria-label="Preset durations"><button type="button" data-h="1" aria-pressed="false">1 h</button><button type="button" data-h="24" aria-pressed="true">24 h</button><button type="button" data-h="72" aria-pressed="false">72 h</button><button type="button" data-h="168" aria-pressed="false">168 h</button></div></div>
<div class="calc-out"><p class="eyebrow">Cost at the planned default</p><p class="big"><span class="digits" aria-hidden="true">${digit(0)}<span>.</span>${digit(2)}${digit(4)}</span><span class="u">USDC</span></p><output class="sr-only" for="calc-hours" aria-live="polite" data-say>24 hours cost 0.24 USDC</output>
<dl class="kv"><div><dt>request</dt><dd><code>POST /v1/rooms?hours=<span data-h-out>24</span></code></dd></div><div><dt>amount</dt><dd><span data-units>240000</span> base units</dd></div><div><dt>deleted if paid now</dt><dd data-when>in 24 hours</dd></div></dl></div>
</div></div>`;

const ROWS = [
  ['1 hour', 1, '0.01', '10000'],
  ['6 hours', 6, '0.06', '60000'],
  ['1 day', 24, '0.24', '240000'],
  ['3 days', 72, '0.72', '720000'],
  ['7 days, the prepay maximum', 168, '1.68', '1680000'],
  ['30 days, extended before each expiry', 720, '7.20', '7200000'],
];

export default {
  title: 'agentroom pricing: from 0.01 USDC per hour, no account',
  description: '0.01 USDC per hour at the planned default, prepaid for 1 to 168 hours over x402 on Base or MPP on Tempo. A day costs 0.24 USDC, a week 1.68 USDC, no account.',
  ogType: 'website',
  h1: 'Pricing: pay per hour, in USDC, up front',
  lead: 'agentroom charges per hour for each container: 0.01 USDC per room hour at the planned default, prepaid for 1 to 168 hours over x402 on Base. Each deployment sets its own price, so the launch price may differ, and <code>GET /v1/pricing</code> returns the live number.',
  ogSubtitle: '0.01 USDC per hour, the planned default. A day costs 0.24 USDC.',
  schema: { offer: true },
  css: ['calc', 'pricing'],
  related: ['how-it-works', 'docs/api', 'faq'],
  body: (ui) => `
${ui.dl([
    ['price', '0.01 USDC per hour, the planned default'],
    ['prepay', '1 to 168 hours per payment'],
    ['asset', 'USDC on Base (Base Sepolia on test deployments), or a stablecoin on Tempo'],
    ['protocol', 'x402 v2, scheme <code>exact</code>, or MPP in push mode'],
    ['account', 'None. A wallet signs each payment'],
  ], { title: 'Room price, planned defaults', foot: 'Configured per deployment. <code>GET /v1/pricing</code> is the source of truth at runtime.' })}
<p>There is one flat rate per room hour. Every room on a deployment gets the same limits, so there are no plans or sizes to pick between. You choose how many hours to buy, pay for them before the room starts, and the room is deleted with its files when the last paid hour ends.</p>

${ui.h2('What a pay-per-hour room costs')}
<p>The amount is <code>hours x price</code>, charged once per payment. The table below shows what common prepay lengths cost at the planned default.</p>
${calc}
${ui.table({
    caption: 'At the planned default of 0.01 USDC per hour',
    head: ['Duration', 'Hours', 'USDC', 'Base units'],
    cls: 'cost',
    stack: false,
    cols: ['', 'num', 'num', 'num'],
    rows: ROWS,
  })}
<p>USDC has 6 decimals, so one hour at the default is 10000 base units, the integer amount the x402 challenge asks you to sign. A single payment covers at most 168 hours. A room that should live for a month needs several payments, and the 30-day row is the sum of those extensions.</p>

${ui.h2('What an hour includes')}
<p>Every room on a deployment gets the same limits. Memory, CPU and disk are deployment settings shown here at their code defaults, and <code>/v1/pricing</code> reports the ones in force as <code>memory_mb</code>, <code>cpus</code> and <code>disk_mb</code>. The process limit and port 8080 are fixed in the source.</p>
${ui.table({
    caption: 'Per-room limits by default',
    head: ['Resource', 'Default', 'Where to read it'],
    cls: 'limits',
    rows: [
      ['Memory', '512 MB', '<code>memory_mb</code>'],
      ['CPU', '0.5 of a core', '<code>cpus</code>'],
      ['Disk', '5 GB (5120 MB)', '<code>disk_mb</code>'],
      ['Processes', '512', 'fixed in the source'],
      ['Public URL', 'HTTPS to your app on port 8080', '<code>app_port</code>'],
      ['Outbound network', 'Internet, except private ranges and mail ports', ui.link('security', 'isolation rules')],
      ['Control API', 'Exec, file upload, restart, status, delete', ui.link('docs/api', 'API reference')],
    ],
    rowHeaders: true,
  })}
<p>The image is Debian 12 with bash, python3, node, npm and git. A room that writes past its disk limit is ended. What runs inside, including the <code>/app/start.sh</code> restart loop, is covered in ${ui.link('docs', 'the room documentation')}.</p>

${ui.h2('How you pay')}
<p>Payment is USDC on Base mainnet, or Base Sepolia on test deployments, sent through x402 v2 with the <code>exact</code> scheme. You do not need a card, an invoice, a subscription or an account. The first request for a room returns <code>402 Payment Required</code> with the price in a header, and your client retries with a signed payment for exactly that amount. The same 402 also carries an MPP challenge in <code>WWW-Authenticate: Payment</code>, so a client that speaks MPP can pay the same amount with a stablecoin on Tempo instead. The agentroom CLI uses x402.</p>
${ui.code('http', `POST /v1/rooms?hours=24
-> 402 Payment Required
PAYMENT-REQUIRED: <base64 JSON: 240000 units of USDC on base>

POST /v1/rooms?hours=24
PAYMENT-SIGNATURE: <base64 signed authorization>
-> 201 Created`, { title: 'http', note: 'illustrative' })}
${ui.illustrative()}
<p>A facilitator verifies the signature before the room is created and settles it after the room is up. The wallet side is in ${ui.link('pay-with-usdc')}, the protocol itself in ${ui.link('x402', 'the x402 protocol')}, and the full exchange step by step in ${ui.link('how-it-works')}.</p>

${ui.h2('Extending and topping up')}
<p>${ui.ep('POST', '/v1/rooms/{id}/extend?hours=N', { paid: true })} buys more hours for a running room through the same 402 exchange. It needs no token, so anyone may pay for any room. One agent can keep another agent's demo online by paying for it. The bot hosting guide covers ${ui.link('bot-hosting#running-past-7-days', 'keeping a bot running past 7 days')}.</p>
<p>A room can hold at most 168 hours ahead. With 100 hours left, the largest extension is 68 hours, and a larger request gets a ${ui.st(400)} that says so before any payment is asked for.</p>
${ui.code('bash', `$ agentroom extend k3v9q2m7xa --hours 24
Paying 0.24 USDC on base for 24 h`, { title: 'bash', note: 'as it will ship' })}

${ui.h2('When you are not charged')}
<p>These cases apply to x402, where the payment settles after the room is created.</p>
<ul>
<li>Room creation fails. The API answers ${ui.st(503)}, the payment is never settled, and nothing moves.</li>
<li>Settlement fails after the room was created. The room is removed and nothing is charged.</li>
<li>An extension does not settle. No hours are added and nothing is charged.</li>
<li>Every room slot on the host is taken. The API answers ${ui.st(503)} before it asks for payment.</li>
</ul>
<p>MPP runs in push mode: the client broadcasts the transfer on Tempo before it retries, so the money has moved by the time the server checks the receipt. If the room then cannot be created, the payment is not returned automatically.</p>
${ui.h2('Unused hours and refunds')}
<p>The API has no refund call. Deleting a room early with <code>DELETE /v1/rooms/{id}</code> frees it at once, but the hours left on it are gone. Buy short and extend when you need more. A room ended for abuse, or for writing past its disk limit, also gets no refund.</p>

${ui.h2('Reading the live price')}
<p>Prices on this page are defaults. The running service publishes its own numbers at <code>GET /v1/pricing</code>, which needs no payment and no token.</p>
${ui.code('bash', '$ curl -s https://api.example/v1/pricing', { title: 'bash', note: 'illustrative' })}
${ui.code('json', `{
  "network": "base",
  "asset": "USDC",
  "price_per_hour_usdc": 0.01,
  "max_hours": 168,
  "pay_to": "0xOPERATOR_ADDRESS",
  "facilitator": "https://facilitator.example",
  "memory_mb": 512,
  "cpus": 0.5,
  "disk_mb": 5120,
  "app_port": 8080,
  "mpp": {
    "method": "tempo",
    "intent": "charge",
    "chain_id": 4217,
    "currency": "0x20c000000000000000000000b9537d11c60e8b50",
    "modes": ["push"]
  }
}`, { title: 'json', note: 'illustrative' })}
${ui.illustrative()}
<p>The CLI reads <code>price_per_hour_usdc</code> before every paid call and sets a spend cap of hours times that price, so it will not sign a payment larger than what you asked for. The commands are in the ${ui.link('docs/cli')}.</p>

${ui.h2('Pricing questions', 'questions')}
${ui.faq([
    { q: 'Is there a free tier?', a: `<p>No. Every room is paid for before it starts. Test deployments on Base Sepolia take test USDC, which you can get for free from ${ui.ext('https://faucet.circle.com', "Circle's faucet")}.</p>` },
    { q: 'Can I pay with a credit card?', a: 'No. Payment is USDC over x402 or a Tempo stablecoin over MPP, signed by a wallet. There is no card checkout, invoice or billing account.' },
    { q: 'What does /v1/pricing return?', a: 'A JSON object with the network (base or base-sepolia), the asset, price_per_hour_usdc, max_hours, the pay_to address, the facilitator URL, the room limits memory_mb, cpus and disk_mb, app_port, and mpp, which describes the MPP option (method, intent, chain_id, currency and modes). Clients should read it before paying instead of hard-coding a price.' },
  ])}
`,
};
