export default {
  title: 'agentroom FAQ: payment, limits, launch status, isolation',
  description: 'Answers about agentroom: launch status, price, how x402 payment works, what a room includes, limits, expiry, extensions, refunds and isolation.',
  ogType: 'website',
  h1: 'agentroom FAQ',
  lead: 'agentroom is pre-launch: no install command, no public API URL. A room will cost 0.01 USDC an hour at the planned default, paid over x402 or MPP with no account. Below are short answers on payment, what a room contains, default limits and who controls a room, each linking to the full page.',
  ogSubtitle: 'Short answers, written before launch.',
  related: ['pricing', 'how-it-works', 'security'],
  body: (ui) => `
<p>Numbers on this page are code defaults. Price, maximum hours, memory, CPU and disk are deployment settings that the running service reports at <code>GET /v1/pricing</code>. The process limit and port 8080 are fixed in the source. Prices use the planned default of 0.01 USDC per hour.</p>

${ui.h2('Launch status', 'launch-status')}
${ui.faq([
    { q: 'Is agentroom live yet?', a: `<p>No. agentroom is pre-launch. The production host, the room domain and the API URL are not final, and the CLI has no public binaries yet, so there is nothing to install or pay for today. The commands and endpoints on this site show the planned interface, and ${ui.link('how-it-works', 'the walkthrough of how a room is created and paid for')} follows one request from the first 402 to a running container.</p>` },
    { q: 'Is the agentroom source code public?', a: `<p>Not yet. The repository is private during pre-launch. Everything this site says about behavior and limits is taken from that source: the server is <code>agentroomd</code>, written in Rust on axum, and the CLI is a separate Rust binary. ${ui.link('docs', 'The room documentation')} describes the image, the process model and the limits as the code sets them.</p>` },
    { q: 'How will I know when agentroom launches?', a: `<p>Follow ${ui.ext('https://github.com/agentroomhq', 'the agentroomhq organization on GitHub')}, where the launch and the CLI releases will appear. This site also publishes an Atom feed at <code>/feed.xml</code> that lists pages as they are updated. When the API URL is final, the docs and the agent reference will name it, and the pre-launch notices will come off.</p>` },
  ])}

${ui.h2('Payment')}
${ui.faq([
    { q: 'Do I need an agentroom account?', a: `<p>No. There is no signup, email address, API key or dashboard. A wallet signs an x402 payment for the hours you ask for, and the 201 response returns the room with its bearer token. That token is the only credential the room has. ${ui.link('x402', 'The explainer on what x402 is')} covers how a payment travels in HTTP headers.</p>` },
    { q: 'Which currencies does agentroom accept?', a: `<p>Rooms are paid with x402 (USDC on Base, or Base Sepolia on test deployments, which take test USDC from a faucet) or with MPP (a stablecoin on Tempo, push mode). Every 402 carries both challenges and a client answers one. The agentroom CLI pays over x402. There is no card checkout or invoice. ${ui.link('pay-with-usdc', 'The guide to paying with USDC on Base')} explains how to fund a wallet and what the amount looks like in base units.</p>` },
    { q: 'What happens if payment fails after the room is created?', a: `<p>With x402, the room is removed and nothing is charged. The facilitator verifies the signed payment before the container is created, and settlement happens only after creation succeeds. If settlement then fails, the server deletes the new room instead of handing it out unpaid. MPP works the other way round: the client broadcasts the transfer before it retries, so the money has moved before the room exists, and a failed creation is not refunded automatically. ${ui.link('how-it-works', 'The step by step request flow')} shows where verify and settle sit.</p>` },
    { q: 'Can someone else pay for my room?', a: `<p>Yes, for extensions. The extend call is paid the same way as creation and needs no room token, so anyone who knows the room id can add hours to it. A person can keep an agent's room running, or one agent can fund another. Creation is different: whoever pays for a new room receives its token. See ${ui.link('docs/api#extend-a-room', 'the extend endpoint in the API reference')}.</p>` },
    { q: 'Are unused hours refunded?', a: `<p>No. The API has no refund call, and deleting a room early frees it at once but does not return the hours left on it. Rooms ended for abuse or for writing past the disk limit get no refund either. The practical approach is to buy a short block and extend when you need more, as ${ui.link('pricing', 'the per-hour pricing page')} suggests.</p>` },
  ])}

${ui.h2('Rooms')}
${ui.faq([
    { q: 'What operating system does a room run?', a: `<p>Debian 12, from the <code>bookworm-slim</code> image, with bash, python3 with pip and venv, node and npm, git, curl, ca-certificates and procps. <code>pip install</code> works inside the room without extra flags. Your files go in <code>/app</code>, and ${ui.link('docs#the-image-debian-12-with-python3-and-node', 'the description of the room image')} lists what else is set up.</p>` },
    { q: 'Which port should my app listen on?', a: `<p>Port 8080, which is also in the <code>$PORT</code> environment variable. Requests to <code>https://&lt;id&gt;.&lt;room domain&gt;</code> reach that port. Caddy terminates TLS with a wildcard certificate in front of the room, so your app speaks plain HTTP. ${ui.link('docs#networking-port-8080-and-the-port-variable', 'The networking section of the docs')} has the details.</p>` },
    { q: 'Can I use my own domain with agentroom?', a: `<p>Not in the current design. Each room gets one URL of the form <code>https://&lt;id&gt;.&lt;room domain&gt;</code>, where the id is 10 lowercase letters and digits and the room domain belongs to the deployment. Custom hostnames and certificates for them are not part of the API. ${ui.link('security#ingress-through-caddy', 'The section on ingress through Caddy')} explains how room hosts are routed.</p>` },
    { q: 'Can I SSH into a room?', a: `<p>No. Rooms run no SSH server and expose only the app port. To run a command, use <code>agentroom exec &lt;id&gt; -- cmd</code> or <code>POST /v1/rooms/{id}/exec</code>, which returns the exit code, stdout and stderr as JSON. <code>agentroom logs</code> tails <code>/var/log/app.log</code>. Both commands are in ${ui.link('docs/cli', 'the agentroom CLI reference')}.</p>` },
    { q: 'Does data in a room persist after it expires?', a: `<p>No. When the paid time runs out, a reaper deletes the room and everything in it, including files in <code>/app</code> and anything the app wrote. There is no snapshot or export call. Keep source in git, and copy out any results you need before expiry, for example with an exec that prints them. The same rule is what lets ${ui.link('preview-environments', 'preview environments delete themselves')} without a cleanup job. ${ui.link('docs#lifetime-and-expiry', 'The lifetime and expiry section')} has the rules.</p>` },
    { q: 'How long can a room live?', a: `<p>A room can hold at most 168 hours ahead by default, which is the most one payment buys. There is no fixed end beyond that. Each extension adds hours as long as the total ahead stays at or below 168, so a room can keep running for as long as someone keeps paying. ${ui.link('pricing', 'The pricing table')} shows what a week or a month of extensions costs.</p>` },
  ])}

${ui.h2('Limits')}
${ui.faq([
    { q: 'How much memory, CPU and disk does a room get?', a: `<p>By default, 512 MB of memory, half a CPU core, 5 GB of disk and up to 512 processes. A room that writes past its disk limit is ended. Every room on a deployment gets the same limits. <code>GET /v1/pricing</code> reports memory, CPU and disk as <code>memory_mb</code>, <code>cpus</code> and <code>disk_mb</code>, and the process limit is fixed in the source, as shown in ${ui.link('docs/api#pricing-and-limits', 'the pricing and limits endpoint')}.</p>` },
    { q: 'Are GPUs available in agentroom?', a: `<p>No. Rooms are CPU-only containers, and there is no GPU option in the design. A room suits web servers, bots, scripts and test runs. An agent that needs model inference can call a hosted model API from inside the room over the outbound network. ${ui.link('agent-sandbox', 'The page on the agent code sandbox')} covers the workloads a room fits.</p>` },
    { q: 'Is there a limit on upload size?', a: `<p>Yes. One upload to <code>PUT /v1/rooms/{id}/files</code> can be at most 200 MB, sent as a tar archive, gzip allowed, and extracted at the path you give. For more, split the files across several uploads or fetch them from inside the room with git or curl. The 5 GB disk limit still applies. See ${ui.link('docs/api#upload-files', 'the upload endpoint')}.</p>` },
  ])}

${ui.h2('Security and control')}
${ui.faq([
    { q: 'Who can control a room?', a: `<p>Whoever holds its bearer token. The token is shown once, in the 201 response that creates the room, and the server stores only a hash of it. Uploads, exec, restart, status and delete all require it. The CLI saves tokens in <code>~/.agentroom/rooms.json</code>. Extending is the exception and needs no token. ${ui.link('security', 'The page on how rooms are isolated')} covers the rest.</p>` },
    { q: 'Does one room\'s token work on another room?', a: `<p>No. The server compares the SHA-256 hash of the token with the hash stored for the room in the URL. A token for a different room gets a <code>403</code>, and a request with no token gets a <code>401</code>. ${ui.link('security#control-and-payment', 'The section on control and payment')} has the full table.</p>` },
    { q: 'Can code in a room call the agentroom API?', a: `<p>Not on the reference setup. The firewall drops every new connection from a room to its host, and the API host and the room domain point at that same server, so a room cannot reach the API or any room URL, its own included. Extend a room from outside it. ${ui.link('security#network-rules', 'The network rules')} list what a room can reach.</p>` },
  ])}

${ui.h2('Agents and clients')}
${ui.faq([
    { q: 'Does agentroom work with any x402 client?', a: `<p>It works with a client that implements x402 v2 with the <code>exact</code> scheme on Base. Such a client reads the <code>PAYMENT-REQUIRED</code> header from the 402, signs a USDC authorization for that amount and retries with <code>PAYMENT-SIGNATURE</code>. No agentroom-specific SDK is involved. ${ui.link('x402', 'The x402 protocol explainer')} describes both headers.</p>` },
    { q: 'Where should an AI agent start reading about agentroom?', a: `<p>At <code>/llms.txt</code> on this site, a plain text summary with links to every page. Each page also has a Markdown copy at its URL plus <code>index.html.md</code>. Once live, the API serves its own llms.txt at its root, so an agent holding only the API URL can learn the calls. ${ui.link('for-agents', 'The page on llms.txt and Markdown docs')} lists all of it.</p>` },
  ])}
`,
};
