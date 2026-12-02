const ID = 'k3v9q2m7xa';
const API = 'https://api.example';
const TOKEN = 'ar_5f0c9e2a7b41d8e3c6a90f17b2d4e85c3a6f19d07e2b8c41';

export default {
  title: 'agentroom HTTP API reference: rooms, files, exec, x402',
  description: 'Every agentroom HTTP endpoint: create and extend rooms with x402, upload a tar to /app, run commands, restart, check status and delete. Requests and responses.',
  h1: 'agentroom HTTP API reference',
  lead: 'The agentroom API has two paid endpoints that create or extend a room over x402, and five that manage a room with its bearer token. This page lists every route with its request, the JSON it returns, the errors it can send and an illustrative curl call against <code>api.example</code>.',
  ogSubtitle: 'Two paid routes over x402, five with a bearer token. Every request, response and error.',
  schema: { type: ['TechArticle', 'APIReference'], about: 'service', proficiencyLevel: 'Expert' },
  related: ['docs/cli', 'how-it-works', 'for-agents'],
  body: (ui) => `
${ui.h2('The agentroom API at a glance')}
<p>Creating a room and extending it are the only calls that cost money, and both are paid inline with ${ui.link('x402', 'the x402 protocol')}: the server answers ${ui.st(402)}, your client signs a USDC payment and sends the same request again. Every other call takes the token returned when the room was created. There are no accounts and no API keys.</p>
<p>The production base URL is not public yet. Once it is, a plain <code>GET</code> on the API root or on <code>/llms.txt</code> returns the agent reference as <code>text/plain</code>, so an agent can learn the whole interface from the URL alone. The ${ui.link('for-agents', 'machine-readable docs for agents')} page covers that file. Examples here use <code>${API}</code> and the room id <code>${ID}</code>.</p>
${ui.table({
  caption: 'agentroom API endpoints',
  head: ['Endpoint', 'Auth', 'Success', 'Purpose'],
  cls: 'api',
  rows: [
    ['POST /v1/rooms?hours=N', 'x402', '201', 'Pay and create a room'],
    ['POST /v1/rooms/{id}/extend?hours=N', 'x402', '200', 'Pay to push the expiry back'],
    ['PUT /v1/rooms/{id}/files?path=/app', 'Bearer', '204', 'Upload a tar archive and extract it'],
    ['POST /v1/rooms/{id}/exec', 'Bearer', '200', 'Run a command in <code>/app</code>'],
    ['POST /v1/rooms/{id}/restart', 'Bearer', '204', 'Restart the container'],
    ['GET /v1/rooms/{id}', 'Bearer', '200', 'Read status and expiry'],
    ['DELETE /v1/rooms/{id}', 'Bearer', '204', 'Delete the room now'],
    ['GET /v1/pricing', 'none', '200', 'Price, network, pay-to address, limits'],
    ['GET / and GET /llms.txt', 'none', '200', 'Agent reference as plain text'],
  ],
})}

${ui.h2('Authentication')}
${ui.h3('Paid routes use x402')}
<p>The two paid routes need no credentials. The first call returns ${ui.st(402)} with a <code>PAYMENT-REQUIRED</code> header, base64 JSON describing an x402 v2 payment with scheme <code>exact</code> in USDC on Base or Base Sepolia. The client retries with a <code>PAYMENT-SIGNATURE</code> header. The facilitator verifies the signature before the room is created and settles only after creation succeeds. If settlement fails, the server removes the room and nothing is charged. A successful response carries a base64 <code>PAYMENT-RESPONSE</code> header with the settlement.</p>
${ui.h3('The same 402 also offers MPP')}
<p>Every 402 from a paid route carries a second challenge in <code>WWW-Authenticate: Payment</code>, for ${ui.ext('https://mpp.dev', 'MPP')} with method <code>tempo</code>, intent <code>charge</code> and push mode only. An MPP client broadcasts the stablecoin transfer on Tempo that the challenge asks for, then retries with <code>Authorization: Payment &lt;credential&gt;</code>. agentroomd checks the transfer receipt on chain and answers with a <code>Payment-Receipt</code> header. A client answers one challenge, not both. Because the transfer happens before the retry, a room that then fails to start is not refunded automatically, unlike the x402 path. The agentroom CLI pays over x402 only.</p>
<p>A rejected MPP credential comes back as ${ui.st(402)} with <code>Content-Type: application/problem+json</code> and the fields <code>type</code>, <code>title</code>, <code>status</code> and <code>detail</code>. The <code>title</code> is one of <code>malformed-credential</code>, <code>invalid-challenge</code>, <code>payment-expired</code>, <code>payment-insufficient</code>, <code>invalid-payload</code> or <code>verification-failed</code>.</p>
${ui.h3('Everything else uses the room token')}
<p>Send <code>Authorization: Bearer &lt;token&gt;</code>. The token looks like <code>ar_</code> followed by 48 hex characters. The server stores only its SHA-256 hash, so the token is shown once, in the create response, and cannot be recovered.</p>
${ui.table({
  caption: 'Errors on token routes',
  head: ['Status', 'Message', 'Cause'],
  rows: [
    [ui.st(404), '<code>no such room</code>', 'Unknown id, or the room expired, was deleted or was never paid. Checked before the token.'],
    [ui.st(401), '<code>send Authorization: Bearer &lt;room token&gt;</code>', 'Header missing or not a bearer token'],
    [ui.st(403), '<code>wrong room token</code>', 'Token does not match this room'],
  ],
})}
<p>Errors that agentroomd raises itself (${ui.st(400)}, ${ui.st(401)}, ${ui.st(403)}, ${ui.st(404)}, ${ui.st(500)}, ${ui.st(503)}) are JSON of the form <code>{"error": "..."}</code>, and an unexpected server failure is ${ui.st(500)} with <code>internal error</code>. The first ${ui.st(402)} has an empty body, with its data in headers. A rejected MPP credential gets a ${ui.st(402)} with an <code>application/problem+json</code> body. A malformed exec body gets a plain-text ${ui.st(400)}, ${ui.st(415)} or ${ui.st(422)} from the web framework.</p>

${ui.h2('Create a room')}
<p>${ui.ep('POST', '/v1/rooms?hours=N', { paid: true })}</p>
<p><code>hours</code> is required and must be an integer from 1 to 168 by default (the deployment's <code>max_hours</code>). Anything else returns ${ui.st(400)} <code>pass ?hours=N with N from 1 to 168</code> before any payment is asked for. The price is hours times the hourly rate, 0.01 USDC per hour, the planned default, so 24 hours is 0.24 USDC. There is no request body.</p>
${ui.code('http', `POST /v1/rooms?hours=24
-> 402 Payment Required
   PAYMENT-REQUIRED: <base64 x402 v2 challenge: scheme exact, 0.24 USDC on Base>

POST /v1/rooms?hours=24
   PAYMENT-SIGNATURE: <base64 signed payment>
-> 201 Created
   PAYMENT-RESPONSE: <base64 settlement>
   {
     "id": "${ID}",
     "url": "https://${ID}.rooms.example",
     "token": "${TOKEN}",
     "expires_at": 1796306400,
     "app_port": 8080
   }`, { title: 'http', note: 'illustrative' })}
${ui.illustrative()}
${ui.table({
  caption: 'Create response fields',
  head: ['Field', 'Type', 'Meaning'],
  cls: 'api',
  rows: [
    ['id', 'string', '10 characters of <code>[a-z0-9]</code>'],
    ['url', 'string', 'Public HTTPS URL that reaches port 8080 in the room'],
    ['token', 'string', 'Bearer token for every other call, shown once'],
    ['expires_at', 'integer', 'Unix time in seconds when the room is deleted'],
    ['app_port', 'integer', 'Port your app should listen on, 8080'],
  ],
})}
<p>If the deployment is at its room cap it returns ${ui.st(503)} <code>all rooms are taken, try again later</code>, and if the container fails to start, ${ui.st(503)} <code>could not start the room</code>. In both cases no payment settles.</p>

${ui.h2('Extend a room')}
<p>${ui.ep('POST', '/v1/rooms/{id}/extend?hours=N', { paid: true })}</p>
<p>Paid the same way as create, at the same hourly rate, and anyone may pay. No token is needed, so a user or a second agent can keep a room alive without control of it. The server checks the room before asking for payment: an unknown id returns ${ui.st(404)}, and an extension that would put the expiry more than 168 hours from now returns ${ui.st(400)} <code>a room can hold at most 168 hours ahead</code>. On success the response is ${ui.st(200)} with <code>{"id": string, "expires_at": integer}</code> and the <code>PAYMENT-RESPONSE</code> header.</p>

${ui.h2('Upload files')}
<p>${ui.ep('PUT', '/v1/rooms/{id}/files?path=/app', { token: true })}</p>
<p>The body is a tar archive, gzip allowed, extracted at <code>path</code>. <code>path</code> defaults to <code>/app</code>. Uploads stop at 200 MB. A bad archive or an oversized body returns ${ui.st(400)} with an <code>upload failed: ...</code> message, and success is ${ui.st(204)} with no body. Uploading does not restart anything, so call restart afterwards if <code>/app/start.sh</code> should pick up the new files.</p>
${ui.code('bash', `$ tar czf - . | curl -sS -X PUT '${API}/v1/rooms/${ID}/files?path=/app' \\
    -H "Authorization: Bearer $TOKEN" --data-binary @-`, { title: 'bash', note: 'illustrative' })}
${ui.illustrative()}

${ui.h2('Run a command')}
<p>${ui.ep('POST', '/v1/rooms/{id}/exec', { token: true })}</p>
<p>The body is JSON, sent with <code>Content-Type: application/json</code>: <code>cmd</code> is a string and <code>timeout_secs</code> is optional, 120 by default and clamped to 1 through 600. The command runs as <code>bash -lc</code> with <code>/app</code> as the working directory, so pipes, globs and <code>&amp;&amp;</code> work. The call blocks until the command exits or the timeout kills it. The sandbox page covers ${ui.link('agent-sandbox#wiring-exec-into-a-tool-calling-loop', 'wiring exec into a tool-calling loop')}.</p>
${ui.code('bash', `$ curl -sS -X POST '${API}/v1/rooms/${ID}/exec' \\
    -H "Authorization: Bearer $TOKEN" \\
    -H 'Content-Type: application/json' \\
    -d '{"cmd":"ls && python3 -V","timeout_secs":30}'`, { title: 'bash', note: 'illustrative' })}
${ui.code('json', `{
  "exit_code": 0,
  "stdout": "start.sh\\nPython 3.11.2\\n",
  "stderr": "",
  "timed_out": false,
  "truncated": false
}`, { title: 'response', note: 'illustrative' })}
${ui.illustrative()}
${ui.table({
  caption: 'Exec response fields',
  head: ['Field', 'Type', 'Meaning'],
  cls: 'api',
  rows: [
    ['exit_code', 'integer or null', 'Exit status of the command'],
    ['stdout', 'string', 'Standard output, first 1 MiB'],
    ['stderr', 'string', 'Standard error, first 1 MiB'],
    ['timed_out', 'boolean', 'True when the timeout ended the command (exit code 124)'],
    ['truncated', 'boolean', 'True when either stream went past 1 MiB'],
  ],
})}
<p>Exec is for setup and inspection. For a server or bot, put a <code>start.sh</code> in <code>/app</code>: the room runs it with <code>sh</code>, restarts it 2 seconds after it exits and writes its output to <code>/var/log/app.log</code>. The ${ui.link('docs', 'room documentation')} covers the image and that supervisor.</p>

${ui.h2('Restart, status and delete')}
${ui.h3('Restart')}
<p>${ui.ep('POST', '/v1/rooms/{id}/restart', { token: true })} restarts the container, which reruns <code>/app/start.sh</code>. Files on disk stay, and processes started through exec end. Returns ${ui.st(204)}.</p>
${ui.h3('Status')}
<p>${ui.ep('GET', '/v1/rooms/{id}', { token: true })} returns ${ui.st(200)} with the room's current state. <code>running</code> is false when the container is stopped.</p>
${ui.code('json', `{
  "id": "${ID}",
  "url": "https://${ID}.rooms.example",
  "created_at": 1796220000,
  "expires_at": 1796306400,
  "running": true
}`, { title: 'response', note: 'illustrative' })}
${ui.illustrative()}
${ui.h3('Delete')}
<p>${ui.ep('DELETE', '/v1/rooms/{id}', { token: true })} removes the container and everything in it right away and returns ${ui.st(204)}. A room that reaches <code>expires_at</code> is removed the same way by the reaper, as is a room that writes more than its disk limit.</p>

${ui.h2('Pricing and limits')}
<p>${ui.ep('GET', '/v1/pricing')} needs no auth and is the source of truth for what a room costs on a given deployment. Read it before paying if you want to cap spend. The values below are the code defaults. See ${ui.link('pricing', 'per-hour pricing')} for what they add up to.</p>
${ui.code('json', `{
  "network": "base",
  "asset": "USDC",
  "price_per_hour_usdc": 0.01,
  "max_hours": 168,
  "pay_to": "0x...",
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
}`, { title: 'GET /v1/pricing', note: 'illustrative' })}
${ui.illustrative()}
<p><code>network</code> is <code>base</code> on mainnet or <code>base-sepolia</code> on the testnet. <code>pay_to</code> is the address that receives payment, and <code>facilitator</code> is the x402 facilitator that verifies and settles it. <code>memory_mb</code>, <code>cpus</code>, <code>disk_mb</code> and <code>app_port</code> are the per-room limits by default. <code>mpp</code> describes the MPP option: the Tempo chain id, the token contract and the supported modes. ${ui.link('security', 'How rooms are isolated')} explains what else each room is kept away from.</p>

${ui.h2('Using an x402 client')}
<p>Any client that speaks x402 v2 with the <code>exact</code> scheme on EVM chains can create and extend rooms. The steps are the same in every language:</p>
<ol>
<li>Read <code>GET /v1/pricing</code> and compute the most you are willing to pay: <code>hours * price_per_hour_usdc</code>.</li>
<li>Send <code>POST /v1/rooms?hours=N</code> through the client with a wallet that holds USDC on the right network.</li>
<li>The client decodes the ${ui.st(402)} challenge, checks the amount against your cap, signs and retries.</li>
<li>Store <code>id</code> and <code>token</code> from the ${ui.st(201)} body. Nothing else can recover the token.</li>
</ol>
<p>The agentroom CLI does exactly this with the Rust crate x402-reqwest, and sets its spend cap from <code>/v1/pricing</code> so it never pays more than hours times price. If you would rather not write the client, the ${ui.link('docs/cli')} wraps every route on this page. For the wire format, read ${ui.link('x402', 'what x402 is')} and the explainer on ${ui.link('http-402', 'HTTP 402 Payment Required')}, and ${ui.link('how-it-works', 'how a room is created and paid for')} walks through one request end to end.</p>
`,
};
