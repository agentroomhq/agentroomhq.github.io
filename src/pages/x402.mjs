const LANES = [
  ['c', 90, 'client'],
  ['s', 290, 'resource server'],
  ['f', 490, 'facilitator'],
  ['b', 680, 'Base'],
];
const LX = Object.fromEntries(LANES.map(([k, x]) => [k, x]));

const STEPS = [
  { from: 'c', to: 's', label: 'POST /v1/rooms?hours=24' },
  { from: 's', to: 'c', label: '402 + PAYMENT-REQUIRED', tone: '--e402' },
  { self: 'c', label: 'sign EIP-712', tone: '--lamp' },
  { from: 'c', to: 's', label: 'retry + PAYMENT-SIGNATURE' },
  { from: 's', to: 'f', label: 'POST /verify' },
  { from: 'f', to: 's', label: 'isValid: true' },
  { self: 's', label: 'do the work' },
  { from: 's', to: 'f', label: 'POST /settle' },
  { from: 'f', to: 'b', label: 'transferWithAuthorization' },
  { from: 'f', to: 's', label: 'transaction hash' },
  { from: 's', to: 'c', label: '201 + PAYMENT-RESPONSE', tone: '--live' },
];

function flowSvg() {
  const top = 20;
  const y0 = 96;
  const step = 38;
  const bottom = y0 + (STEPS.length - 1) * step + 26;
  const heads = LANES.map(
    ([, x, name]) =>
      `<rect x="${x - 72}" y="${top}" width="144" height="34" rx="8" style="fill:var(--bg-raised);stroke:var(--border-strong)"/><text x="${x}" y="${top + 22}" text-anchor="middle" style="fill:var(--text);font-size:13px">${name}</text><path d="M${x} ${top + 34}V${bottom}" style="stroke:var(--border);stroke-dasharray:3 4"/>`,
  ).join('');
  const rows = STEPS.map((m, i) => {
    const y = y0 + i * step;
    const color = `var(${m.tone || '--text-3'})`;
    const text = m.tone ? `var(${m.tone === '--lamp' ? '--lamp-ink' : m.tone})` : 'var(--text-2)';
    if (m.self) {
      const x = LX[m.self];
      return `<rect x="${x - 66}" y="${y - 13}" width="132" height="24" rx="12" style="fill:var(--bg-sunken);stroke:${color}"/><text x="${x}" y="${y + 3}" text-anchor="middle" style="fill:${text};font-size:12px">${m.label}</text>`;
    }
    const a = LX[m.from];
    const b = LX[m.to];
    const dir = b > a ? 1 : -1;
    const tip = b - dir * 4;
    const head = `M${tip} ${y}l${-dir * 8} -4.5v9z`;
    return `<path d="M${a + dir * 4} ${y}H${tip - dir * 6}" style="stroke:${color};stroke-width:1.5"/><path d="${head}" style="fill:${color}"/><text x="${(a + b) / 2}" y="${y - 7}" text-anchor="middle" style="fill:${text};font-size:12px">${m.label}</text>`;
  }).join('');
  return { svg: heads + rows, height: bottom + 16 };
}

const flow = flowSvg();

const CHALLENGE = `{
  "x402Version": 2,
  "error": "PAYMENT-SIGNATURE header is required",
  "resource": {
    "url": "https://api.example/v1/rooms?hours=24",
    "mimeType": "application/json"
  },
  "accepts": [
    {
      "scheme": "exact",
      "network": "eip155:8453",
      "amount": "240000",
      "asset": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
      "payTo": "0x...",
      "maxTimeoutSeconds": 300,
      "extra": {
        "assetTransferMethod": "eip3009",
        "name": "USD Coin",
        "version": "2"
      }
    }
  ]
}`;

const AUTH = `{
  "signature": "0x2d6a...571c",
  "authorization": {
    "from": "0x857b...6b66",
    "to": "0x...",
    "value": "240000",
    "validAfter": "1796200000",
    "validBefore": "1796200300",
    "nonce": "0xf374...3480"
  }
}`;

const EXCHANGE = `POST /v1/rooms?hours=24 HTTP/1.1
Host: api.example
-> 402 Payment Required
PAYMENT-REQUIRED: eyJ4NDAyVmVyc2lvbiI6Miwi...

POST /v1/rooms?hours=24 HTTP/1.1
Host: api.example
PAYMENT-SIGNATURE: eyJ4NDAyVmVyc2lvbiI6Miwi...
-> 201 Created
PAYMENT-RESPONSE: eyJzdWNjZXNzIjp0cnVlLCJ0...`;

export default {
  title: 'What is x402? HTTP payments for AI agents, explained',
  description:
    'An open protocol that puts a price in an HTTP 402 response so a client pays per request in USDC. The v2 flow, headers, exact scheme and facilitators.',
  h1: 'What is x402?',
  lead: 'x402 is an open payment protocol that puts a price inside an HTTP <code>402 Payment Required</code> response. The client signs a payment for that exact amount, retries the same request with the signature in a header, and a facilitator verifies and settles it on chain, usually in USDC. Nobody needs an account or an API key.',
  ogSubtitle: 'A price inside a 402 response, a signed retry, and settlement in USDC',
  schema: {
    type: 'TechArticle',
    about: { term: 'x402' },
    citation: [
      'https://github.com/x402-foundation/x402/blob/main/specs/x402-specification-v2.md',
      'https://github.com/x402-foundation/x402/blob/main/specs/transports-v2/http.md',
      'https://github.com/x402-foundation/x402/blob/main/specs/schemes/exact/scheme_exact_evm.md',
      'https://x402.org/x402-whitepaper.pdf',
      'https://eips.ethereum.org/EIPS/eip-3009',
      'https://www.rfc-editor.org/rfc/rfc9110.html#section-15.5.3',
    ],
  },
  related: ['http-402', 'pay-with-usdc', 'docs/api'],
  body: (ui) => `
<p>This page explains the protocol from its specification and uses agentroom as the worked example, because creating a room is one x402 payment: an agent asks for a container, gets a price, signs, and retries. Every protocol detail below comes from the ${ui.ext('https://github.com/x402-foundation/x402/blob/main/specs/x402-specification-v2.md', 'x402 v2 specification')} and its ${ui.ext('https://github.com/x402-foundation/x402/blob/main/specs/transports-v2/http.md', 'HTTP transport document')}.</p>

${ui.h2('Where x402 came from')}
<p>HTTP has had a status code for payment since the 1990s and never a way to use it. ${ui.ext('https://www.rfc-editor.org/rfc/rfc9110.html#section-15.5.3', 'RFC 9110')} still lists 402 as reserved for future use, which is the gap x402 fills. The history of the status code itself is on the page about ${ui.link('http-402')}.</p>
<p>Coinbase Developer Platform published the ${ui.ext('https://x402.org/x402-whitepaper.pdf', 'x402 whitepaper')} on May 6, 2025. The specification and the reference SDKs live in the ${ui.ext('https://github.com/x402-foundation/x402', 'x402-foundation/x402 repository')} under the Apache 2.0 license. On July 14, 2026 the Linux Foundation ${ui.ext('https://x402.org/linux-foundation-announces-operational-launch-of-x402-foundation-to-standardize-internet-native-payments-for-ai-agents-and-applications/', 'announced the operational launch of the x402 Foundation')}, with the protocol contributed by Coinbase.</p>
<p>Version 2 is the current protocol. It renamed the headers (v1 clients send <code>X-PAYMENT</code> and read <code>X-PAYMENT-RESPONSE</code>) and identifies networks with ${ui.ext('https://standards.chainagnostic.org/CAIPs/caip-2', 'CAIP-2')} ids such as <code>eip155:8453</code> for Base, where v1 used names like <code>base</code>.</p>

${ui.h2('How an x402 payment works')}
<p>The spec describes three parties. The resource server sells something. The client wants it, and is often an agent. The facilitator checks signed payments and broadcasts them to the chain, so the resource server never has to run a node or hold gas. The default flow has five steps:</p>
<ol>
<li>The client sends an ordinary request with no payment attached.</li>
<li>The server answers <code>402 Payment Required</code> and puts the price, the network, the token and the recipient in a <code>PAYMENT-REQUIRED</code> header.</li>
<li>The client picks one of the offered options, signs a payment authorization for it with its wallet key, and sends the same request again with a <code>PAYMENT-SIGNATURE</code> header.</li>
<li>The server asks the facilitator to verify the signature, then does the work the request asked for.</li>
<li>The server asks the facilitator to settle, which moves the funds on chain, and returns its normal response with a <code>PAYMENT-RESPONSE</code> header that carries the transaction hash.</li>
</ol>
${ui.code('http', EXCHANGE, { title: 'http', note: 'illustrative' })}
${ui.illustrative()}
${ui.diagram({
  id: 'x402-flow',
  title: 'x402 v2 payment sequence',
  desc: 'Four lanes: client, resource server, facilitator and the Base chain. The client requests, receives 402 with PAYMENT-REQUIRED, signs, and retries with PAYMENT-SIGNATURE. The server calls the facilitator to verify, does the work, calls settle, the facilitator submits transferWithAuthorization on Base, and the server returns 201 with PAYMENT-RESPONSE.',
  width: 770,
  height: flow.height,
  svg: flow.svg,
})}
<p>From the client's side, the same sequence is one request that fails with 402, one signature computed locally, and one retry that succeeds. Between the retry and the response, the server makes two calls to the facilitator, and the facilitator makes one transaction on Base.</p>

${ui.h2('The three x402 headers')}
<p>All protocol data rides in headers as base64-encoded JSON. The response body is left to the server, so an x402 client can pay for an endpoint without knowing anything about the API behind it.</p>
${ui.table({
  caption: 'x402 v2 HTTP headers',
  head: ['Header', 'Direction', 'Decodes to'],
  rows: [
    ['<code>PAYMENT-REQUIRED</code>', 'server to client, on the 402', '<code>PaymentRequired</code>: <code>x402Version</code>, <code>resource</code>, <code>accepts</code>, optional <code>error</code> and <code>extensions</code>'],
    ['<code>PAYMENT-SIGNATURE</code>', 'client to server, on the retry', '<code>PaymentPayload</code>: the chosen option in <code>accepted</code> plus the scheme-specific signed <code>payload</code>'],
    ['<code>PAYMENT-RESPONSE</code>', 'server to client, on the result', '<code>SettlementResponse</code>: <code>success</code>, <code>transaction</code>, <code>network</code>, <code>payer</code>'],
  ],
  cls: 'api',
})}
<p><code>resource</code> describes what is for sale with a URL and an optional description and MIME type. <code>accepts</code> is a list, so one server can offer several networks or tokens at once and let the client choose. None of the three headers is CORS-safelisted, so a server that wants browser clients has to name them in <code>Access-Control-Expose-Headers</code> and <code>Access-Control-Allow-Headers</code>, or the browser hides the price from the page.</p>

${ui.h2('PaymentRequirements fields')}
<p>Each entry in <code>accepts</code> is a <code>PaymentRequirements</code> object. These are the fields a client reads before it signs anything.</p>
${ui.table({
  caption: 'PaymentRequirements in x402 v2',
  head: ['Field', 'Meaning', 'Example on Base'],
  rows: [
    ['<code>scheme</code>', 'How the payment is formed and checked', '<code>exact</code>'],
    ['<code>network</code>', 'Chain in CAIP-2 form', '<code>eip155:8453</code>'],
    ['<code>amount</code>', 'Price in the token\'s smallest unit, as a string', '<code>240000</code> (0.24 USDC)'],
    ['<code>asset</code>', 'Token contract address', 'USDC, <code>0x8335...2913</code>'],
    ['<code>payTo</code>', 'Recipient address', 'the operator\'s wallet'],
    ['<code>maxTimeoutSeconds</code>', 'How long the payment may take to complete', '<code>300</code>'],
    ['<code>extra</code>', 'Scheme data, such as the token\'s EIP-712 domain name and version', '<code>name</code>, <code>version</code>'],
  ],
  cls: 'api',
})}

${ui.h2('The x402 exact scheme on EVM chains')}
<p><code>exact</code> means the client pays precisely <code>amount</code>, no more and no less. On EVM chains with USDC it uses ${ui.ext('https://eips.ethereum.org/EIPS/eip-3009', 'EIP-3009')} <code>transferWithAuthorization</code>, a function the USDC contract already has. The client signs ${ui.ext('https://eips.ethereum.org/EIPS/eip-712', 'EIP-712')} typed data over six fields, and the facilitator submits that signature in a transaction and pays the gas.</p>
${ui.code('json', AUTH, { title: 'payload inside PAYMENT-SIGNATURE', note: 'illustrative' })}
${ui.illustrative()}
<p><code>from</code> and <code>to</code> are the payer and the recipient. <code>value</code> must equal the required amount. <code>validAfter</code> and <code>validBefore</code> are Unix timestamps that bound when the authorization can be used, and <code>nonce</code> is 32 random bytes that the token contract will accept only once. Because the amount and the recipient are inside the signature, the facilitator can broadcast the payment but cannot redirect it or change its size. Tokens without EIP-3009 can use the spec's Permit2 method instead.</p>

${ui.h2('What an x402 facilitator does')}
<p>A facilitator is an HTTP service with three endpoints. A resource server can use a third-party facilitator or run the same endpoints itself.</p>
${ui.table({
  caption: 'x402 facilitator endpoints',
  head: ['Endpoint', 'What it does'],
  rows: [
    [ui.ep('POST', '/verify'), 'Checks the signature, balance, amount, validity window and network, and simulates the transfer. Read-only: it must not change any state.'],
    [ui.ep('POST', '/settle'), 'Commits the payment, which for <code>exact</code> on EVM means broadcasting <code>transferWithAuthorization</code>. Returns the transaction hash.'],
    [ui.ep('GET', '/supported'), 'Lists the scheme and network pairs the facilitator handles and its signer addresses.'],
  ],
  cls: 'api',
})}
<p>Settlement can come back as <code>settlement_pending</code> when the transaction was broadcast but its receipt could not be confirmed. That code is non-terminal and carries the transaction hash, so the server can check the chain before it decides anything.</p>

${ui.h2('Verify, do the work, then settle')}
<p>The order of verify, work and settle is a server's choice within limits the spec sets. The default <code>authorization</code> flow verifies before the work and settles after it succeeds, so a client is never charged for a request that failed. The <code>upfront</code> flow settles before the work, which gives the server finality first. Whichever flow is used, something must be checked before the resource runs.</p>
<p>agentroom uses the default. agentroomd verifies the signed payment, creates the container, and settles only once the room exists. If settlement fails, it removes the room and nothing is charged. The full sequence, including what the API returns, is on the page about ${ui.link('how-it-works')}.</p>

${ui.h2('A decoded agentroom challenge')}
<p>This is the JSON a client would find after base64-decoding the <code>PAYMENT-REQUIRED</code> header on <code>POST /v1/rooms?hours=24</code> against a deployment on Base mainnet.</p>
${ui.code('json', CHALLENGE, { title: 'decoded challenge', note: 'illustrative' })}
${ui.illustrative()}
<p>The amount is 24 hours at 0.01 USDC per hour, the planned default. USDC has 6 decimals, so 0.24 USDC is <code>240000</code> base units. The asset is ${ui.ext('https://basescan.org/token/0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', 'USDC on Base')}, and the <code>payTo</code> address is left as a placeholder because the operator wallet is not public yet. A test deployment on Base Sepolia would send <code>eip155:84532</code>, the testnet USDC contract <code>0x036CbD53842c5426634e7929541eC2318f3dCF7e</code> and <code>"name": "USDC"</code>. The endpoints that return this challenge are in the ${ui.link('docs/api', 'HTTP API reference')}.</p>

${ui.h2('Why x402 suits AI agents')}
<p>An agent that hits a paid endpoint learns the price from the response it already got. There is no signup step to automate and no key to keep secret. A wallet with USDC is enough to pay any x402 server, and the signed payload proves who paid without a login.</p>
<p>The spec leaves budget management to the client, and that is where a limit belongs, because the client holds the key. The agentroom CLI reads <code>GET /v1/pricing</code> first and configures its x402 client to refuse any challenge above hours times the hourly price, so a misbehaving server cannot ask it for more. Those two properties make ${ui.link('ai-agent-hosting')} possible without a human in the loop. Funding the wallet is covered in ${ui.link('pay-with-usdc')}.</p>

${ui.h2('x402 questions', 'questions')}
${ui.faq([
  {
    q: 'Does x402 need an account or API key?',
    a: 'No. The client proves payment with a signature from its wallet key, carried in the PAYMENT-SIGNATURE header. The server learns the payer address from the signed authorization and needs nothing else to accept the request.',
  },
  {
    q: 'What is an x402 facilitator?',
    a: 'A service with POST /verify, POST /settle and GET /supported endpoints. The resource server sends it the signed payment to check before doing the work and to settle on chain afterward. The facilitator pays the gas but cannot change the amount or the recipient.',
  },
  {
    q: 'Which networks does agentroom accept over x402?',
    a: 'USDC on Base mainnet (eip155:8453) or on Base Sepolia (eip155:84532) for testing, with the exact scheme. Each deployment runs on one of the two, and GET /v1/pricing reports which.',
  },
])}
`,
};
