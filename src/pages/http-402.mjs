const WIRE = `POST /v1/rooms?hours=1 HTTP/1.1
Host: api.example
Content-Length: 0
-> 402 Payment Required
Payment-Required: eyJ4NDAyVmVyc2lvbiI6MiwiZXJyb3IiOiJQQVlNRU5U...
WWW-Authenticate: Payment id="X6v1eo7f...", realm="api.example", method="tempo", intent="charge", expires="2026-12-02T18:05:00Z", request="eyJhbW91bnQiOiIxMDAwMCIs..."`;

const DECODED = `{
  "x402Version": 2,
  "error": "PAYMENT-SIGNATURE header is required",
  "resource": {
    "url": "https://api.example/v1/rooms?hours=1",
    "mimeType": "application/json"
  },
  "accepts": [
    {
      "scheme": "exact",
      "network": "eip155:84532",
      "amount": "10000",
      "asset": "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
      "payTo": "0x...",
      "maxTimeoutSeconds": 300,
      "extra": {
        "assetTransferMethod": "eip3009",
        "name": "USDC",
        "version": "2"
      }
    }
  ]
}`;

const DECODE = `$ printf '%s' "$PAYMENT_REQUIRED" | base64 -d | python3 -m json.tool`;

export default {
  title: 'HTTP 402 Payment Required: meaning, history, handling',
  description:
    'HTTP 402 Payment Required was reserved in HTTP/1.1 and left undefined for decades. What RFC 9110 says, how x402 uses it, and how a client should handle a 402.',
  h1: 'HTTP 402 Payment Required',
  lead: 'HTTP 402 Payment Required is the status code a server sends when it wants payment before it will answer. RFC 9110 reserves it for future use and defines no semantics, so services use it in different ways. x402 gives it a concrete flow, with the price in a response header and the payment in a signed retry.',
  ogSubtitle: 'Reserved since 1997, defined by nobody, now carrying prices for x402',
  schema: {
    type: 'TechArticle',
    about: { term: 'HTTP 402 Payment Required' },
    citation: [
      'https://www.rfc-editor.org/rfc/rfc9110.html#section-15.5.3',
      'https://www.rfc-editor.org/rfc/rfc6585.html#section-4',
      'https://datatracker.ietf.org/doc/draft-nottingham-httpbis-402/',
      'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/402',
      'https://github.com/x402-foundation/x402/blob/main/specs/transports-v2/http.md',
    ],
  },
  related: ['x402', 'docs/api', 'for-agents'],
  body: (ui) => `
<p>If you got a 402 from an API and want to know what to do with it, skip to ${ui.link('http-402#how-a-client-should-handle-a-402', 'handling a 402 response')}. If you are designing an API that charges per request, the sections on the standards and on sending a 402 are the ones you need. The payment protocol itself has its own page, ${ui.link('x402')}.</p>

${ui.h2('What the standards say about 402')}
<p>${ui.ext('https://www.rfc-editor.org/rfc/rfc9110.html#section-15.5.3', 'RFC 9110, section 15.5.3')}, the current definition of HTTP semantics, gives the status code one sentence:</p>
<blockquote><p>The 402 (Payment Required) status code is reserved for future use.</p></blockquote>
<p>That sentence has barely changed since HTTP/1.1 was first written down. Every revision kept the code registered and declined to say what a 402 response contains, which header carries a price, or how a client should pay.</p>
${ui.table({
  caption: 'What each HTTP specification says about 402',
  head: ['Year', 'Document', 'Text on 402'],
  rows: [
    ['1997', ui.ext('https://www.rfc-editor.org/rfc/rfc2068.html#section-10.4.3', 'RFC 2068'), 'HTTP/1.1. "This code is reserved for future use."'],
    ['1999', ui.ext('https://www.rfc-editor.org/rfc/rfc2616.html#section-10.4.3', 'RFC 2616'), 'HTTP/1.1 revised. Same sentence.'],
    ['2014', ui.ext('https://www.rfc-editor.org/rfc/rfc7231.html#section-6.5.2', 'RFC 7231'), 'HTTP/1.1 semantics split out. Still reserved.'],
    ['2022', ui.ext('https://www.rfc-editor.org/rfc/rfc9110.html#section-15.5.3', 'RFC 9110'), 'HTTP semantics for every version. Still reserved.'],
  ],
})}
<p>${ui.ext('https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/402', 'MDN')} calls 402 a nonstandard status code and says no standard use convention exists, with different systems using it in different contexts. Its own example is a payments API returning 402 for an expired card, which has nothing to do with asking the client to pay for the resource it requested. That spread is the practical problem: a 402 alone tells a client almost nothing.</p>

${ui.h2('A new IETF draft for 402')}
<p>On 30 August 2026, Mark Nottingham published ${ui.ext('https://datatracker.ietf.org/doc/draft-nottingham-httpbis-402/', 'draft-nottingham-httpbis-402-00')}, "The 402 (Payment Required) HTTP Status Code". It is an individual Internet-Draft with an intended status of Standards Track, it expires on 3 March 2027, and the IETF has not adopted or endorsed it. It is a proposal and does not change what RFC 9110 says today. The draft proposes that:</p>
<ul>
<li>402 means the resource requires payment before the request is fulfilled and no acceptable payment has been made, without fixing the payment method or what the payment covers.</li>
<li>A server should tell the client how to pay, in header fields, in the response content or both, so the client can pay and retry.</li>
<li>Any server may send a 402, including an intermediary that charges for forwarding the request.</li>
<li>A 402 response is not heuristically cacheable, and a server whose 402 carries client-specific payment details must stop shared caches from handing it to other clients.</li>
<li>Clients should not act on payment information received over an unauthenticated connection, and clients that pay without a human need limits on how much, how often and to whom.</li>
</ul>

${ui.h2('402 compared with 401, 403 and 429')}
<p>The four codes are easy to confuse because each one means "this request did not go through, and something about you is the reason". The definitions below come from RFC 9110 and, for 429, ${ui.ext('https://www.rfc-editor.org/rfc/rfc6585.html#section-4', 'RFC 6585')}.</p>
${ui.table({
  caption: '402 vs 401 vs 403 vs 429',
  head: ['Status', 'Defined meaning', 'What the client can do'],
  rows: [
    [ui.st(401) + ' Unauthorized', 'The request lacks valid authentication credentials for the target resource. The server must send <code>WWW-Authenticate</code>.', 'Authenticate using a scheme from <code>WWW-Authenticate</code> and retry.'],
    [ui.st(402) + ' Payment Required', 'Reserved for future use. No defined semantics or headers.', 'Look for a payment protocol in the headers, such as <code>PAYMENT-REQUIRED</code> for x402, and pay if it fits a budget.'],
    [ui.st(403) + ' Forbidden', 'The server understood the request and refuses to fulfill it. Credentials, if sent, were not enough.', 'Retrying with the same credentials will not help.'],
    [ui.st(429) + ' Too Many Requests', 'The client sent too many requests in a given amount of time. The response must not be stored by a cache.', 'Wait, using <code>Retry-After</code> if present, then retry.'],
  ],
})}
<p>In short, only 402 is about money, and it is the only one of the four whose response format the HTTP spec leaves entirely to the protocol the server picked.</p>

${ui.h2('How a client should handle a 402')}
<p>A 402 is a question for the client, and the answer depends on what came with it. With x402, the steps are the same for any server:</p>
<ol>
<li>Read the headers and the body before deciding anything. A 402 with no recognizable payment data may be a declined card or an exhausted plan, and should be reported rather than retried.</li>
<li>If a <code>PAYMENT-REQUIRED</code> header is present, base64-decode it to JSON and check <code>x402Version</code>. Header names are case-insensitive, so match <code>Payment-Required</code> too.</li>
<li>Pick an entry in <code>accepts</code> whose <code>scheme</code>, <code>network</code> and <code>asset</code> your wallet can pay.</li>
<li>Convert <code>amount</code> from base units (USDC has 6 decimals) and compare it with a budget you set before the request. Refuse anything above it.</li>
<li>Sign the payment authorization with the wallet key.</li>
<li>Retry the same request with the same method, URL and body, plus a <code>PAYMENT-SIGNATURE</code> header.</li>
<li>On a 2xx, decode <code>PAYMENT-RESPONSE</code> and record the transaction hash. A second 402 means the payment was rejected, so read its <code>error</code> field and stop instead of looping.</li>
</ol>
<p>Never let a client pay a 402 automatically without a cap. The agentroom CLI reads <code>GET /v1/pricing</code> first and refuses any challenge above hours times the hourly price, which covers the first of the limits the IETF draft asks for (how much per payment). How often and to whom are left to the wallet's balance and to which <code>AGENTROOM_API</code> you point it at. Only act on a challenge received over HTTPS.</p>
${ui.code('bash', DECODE, { title: 'decode a challenge by hand' })}

${ui.h2('How a server should send a 402')}
<p>A useful 402 answers three questions in a form a program can parse: what to pay with, where to send it and how much. x402 puts all three in one base64 JSON header, so the response body stays free for whatever the API normally returns. A server should then do the paid work only after the payment checks out.</p>
<p>agentroom works this way. agentroomd prices <code>POST /v1/rooms?hours=N</code> at N times the hourly price, 0.01 USDC per hour, the planned default. Without a payment header it returns 402 with the challenge. With one, it asks the facilitator to verify the signature, creates the container, and settles only once the room exists. If settlement fails, the room is removed and nothing is charged. The full sequence is on the page about ${ui.link('how-it-works')}.</p>
<p>Two habits make a 402 easier to act on. Mark responses that carry per-client details with <code>Cache-Control: no-store</code> or <code>private</code>, and return a fresh 402 with an <code>error</code> field when a signature fails, so the client can tell a bad payment from a missing one.</p>

${ui.h2('An agentroom 402 on the wire')}
<p>This is a request for a one-hour room against a test deployment on Base Sepolia. Headers are trimmed to the ones that matter here, and the base64 value is shortened.</p>
${ui.code('http', WIRE, { title: 'http', note: 'illustrative' })}
${ui.illustrative()}
<p>The second header is the MPP challenge that agentroomd adds to every 402. It asks for the same amount as a stablecoin transfer on Tempo, which an MPP client pushes on chain and then proves with <code>Authorization: Payment</code>. A client answers one of the two challenges. The rest of this page follows the x402 one.</p>
<p>The body of this 402 is empty. Everything an x402 client needs is in <code>Payment-Required</code>, which decodes to the JSON below. The <code>amount</code> of <code>10000</code> is 0.01 USDC, and the asset is the USDC contract on Base Sepolia. The <code>payTo</code> address is a placeholder until the operator wallet is public. Each endpoint that can return this is listed in the ${ui.link('docs/api', 'HTTP API reference')}, and agents can read the same material as Markdown from ${ui.link('for-agents', 'llms.txt and the Markdown docs')}.</p>
${ui.code('json', DECODED, { title: 'Payment-Required, decoded', note: 'illustrative' })}
${ui.illustrative()}

${ui.h2('Questions about HTTP 402', 'questions')}
${ui.faq([
  {
    q: 'Is HTTP 402 an error?',
    a: 'It sits in the 4xx client error class, so generic HTTP libraries treat it as a failure. In x402 it is the first half of a normal exchange: the client reads the price, pays and retries, and the second response is the success.',
  },
  {
    q: 'Can a 402 response be cached?',
    a: 'Not by default. RFC 9110 lists the status codes a cache may store without explicit freshness information, and 402 is not on it. A server can still make one cacheable with Cache-Control, so a server whose 402 carries per-client payment details should send no-store or private.',
  },
  {
    q: 'What does a browser do with a 402?',
    a: 'It renders the response body like any other 4xx page. No browser has built-in payment for 402, so paying requires a script on the page or a separate client that understands the protocol the server uses.',
  },
])}
`,
};
