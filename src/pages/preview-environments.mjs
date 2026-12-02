const SESSION = `$ agentroom up ./app --hours 6
Paying 0.06 USDC on base for 6 h
Uploading 412 KB
id:  k3v9q2m7xa
url: https://k3v9q2m7xa.rooms.example
$ agentroom deploy k3v9q2m7xa ./app
$ agentroom extend k3v9q2m7xa --hours 4
Paying 0.04 USDC on base for 4 h
$ agentroom rm k3v9q2m7xa`;

const START = `#!/bin/sh
npm ci --omit=dev
exec npm start`;

const CI = `POST /v1/rooms?hours=6 HTTP/1.1
Host: api.example
PAYMENT-SIGNATURE: eyJ4NDAyVmVyc2lvbiI6Miwi...

-> 201 Created
{
  "id": "k3v9q2m7xa",
  "url": "https://k3v9q2m7xa.rooms.example",
  "token": "<shown once>",
  "expires_at": 1796256000,
  "app_port": 8080
}

PUT /v1/rooms/k3v9q2m7xa/files?path=/app HTTP/1.1
Host: api.example
Authorization: Bearer <token>
Content-Type: application/x-tar

-> 204 No Content`;

const STEPS = [
  {
    name: 'Start the room',
    text: `<p>Run <code>agentroom up ./app --hours 6</code>. The CLI answers the 402 challenge for 6 hours, tars the directory into <code>/app</code> and prints the room id and URL. If <code>./app</code> has a <code>start.sh</code>, the room runs it. For a single command, pass <code>--start 'node server.js'</code> instead and the CLI writes that file for you.</p>`,
  },
  {
    name: 'Send the URL to the reviewer',
    text: `<p>The URL has the form <code>https://k3v9q2m7xa.rooms.example</code> and works for anyone who has it, with no login. Until your app listens, visitors get a <code>502</code> that reads "Nothing in this room is answering on port 8080 yet." <code>agentroom logs &lt;id&gt;</code> shows the last 100 lines of <code>/var/log/app.log</code> if it stays that way.</p>`,
  },
  {
    name: 'Push changes to the same URL',
    text: `<p>After a fix, <code>agentroom deploy &lt;id&gt; ./app</code> uploads the directory again and restarts the room, which reruns <code>start.sh</code>. The URL does not change, so the link in the review thread stays valid. The upload extracts over <code>/app</code>, so a file you deleted locally is still in the room until you remove it with <code>agentroom exec</code>.</p>`,
  },
  {
    name: 'Extend if the review runs long',
    text: `<p><code>agentroom extend &lt;id&gt; --hours 4</code> pays for more time through the same 402 exchange. Extending needs no token, so the reviewer can pay to keep the preview up. A room holds at most 168 hours ahead by default.</p>`,
  },
  {
    name: 'Delete it or let it expire',
    text: `<p><code>agentroom rm &lt;id&gt;</code> deletes the room now. If you do nothing, it is deleted when its hours run out, along with every file in it. Either way there is nothing left to tear down.</p>`,
  },
];

export default {
  title: 'Ephemeral preview environments with a public HTTPS URL',
  description: 'Ephemeral preview environment for a branch or an app an agent built: a Linux container with an HTTPS URL, prepaid by the hour and deleted when time runs out.',
  h1: 'Ephemeral preview environments that delete themselves',
  schema: { type: 'Article', about: 'service' },
  lead: 'Each ephemeral preview environment is a room: a Linux container with its own <code>https://&lt;id&gt;.&lt;room domain&gt;</code> URL, paid up front for as many hours as the review needs. Upload the app directory and send the link. When the hours run out, the room and its files are deleted, so cleanup is already done.',
  ogSubtitle: 'Upload a directory, share an HTTPS link, and let the room delete itself when the hours run out',
  related: ['docs/cli', 'bot-hosting', 'security'],
  body: (ui) => `
<p>A preview needs to exist for an afternoon or a week, then disappear. agentroom sets the lifetime when you pay, so a forgotten preview stops existing on schedule instead of running until someone notices it on an invoice. Paying needs a funded wallet and nothing else, with no signup and no API key. At 0.01 USDC per hour, the planned default, a 6 hour review costs 0.06 USDC. The rest of the math is on ${ui.link('pricing', 'the pricing page')}.</p>

${ui.h2('Start a preview environment from a directory')}
${ui.code('bash', SESSION, { title: 'shell', note: 'as it will ship' })}
${ui.howto({
  name: 'Put an app online for a review with agentroom',
  description: 'Upload a directory to a paid room, share its HTTPS URL, update it and let it expire.',
  cost: { value: '0.06', description: '6 hours at the planned default price of 0.01 USDC per hour' },
  steps: STEPS,
})}

${ui.h2('Making an app work in a room')}
<p>The room proxies its URL to port 8080 on the container's own address. Bind to <code>0.0.0.0</code> and read the port from <code>$PORT</code>. A server bound to <code>127.0.0.1</code> starts fine and never receives a request. For a static build, <code>python3 -m http.server "$PORT" --bind 0.0.0.0</code> from the output directory is enough.</p>
${ui.table({
  caption: 'Environment variables set in every room',
  head: ['Variable', 'Value', 'Use it for'],
  rows: [
    ['<code>PORT</code>', '<code>8080</code>', 'The port your server listens on'],
    ['<code>AGENTROOM_ID</code>', 'The 10 character room id', 'Logging and labels'],
    ['<code>AGENTROOM_URL</code>', 'The room\'s HTTPS URL', 'Absolute links, OAuth callbacks, webhook targets'],
  ],
  cls: 'api',
})}
<p>The image is Debian 12 with node and npm, python3 with pip and venv, git, curl and bash. Install dependencies inside the room from <code>start.sh</code>. The room runs that script on start and again 2 seconds after it exits, with its output in <code>/var/log/app.log</code>.</p>
${ui.code('sh', START, { title: 'app/start.sh' })}
<p>Write your own <code>start.sh</code> when setup takes more than one command. The <code>--start</code> flag writes <code>exec &lt;command&gt;</code> into the script, so <code>--start 'npm ci &amp;&amp; npm start'</code> would replace the shell with <code>npm ci</code> and never reach <code>npm start</code>.</p>
<p>Uploads are capped at 200 MB. The CLI skips <code>.git</code> and, inside a git repository, follows <code>.gitignore</code>, so an ignored <code>node_modules</code> stays on your machine and gets installed in the room instead. Each room has 512 MB of memory, half a CPU and 5 GB of disk by default. ${ui.link('docs', 'What is inside a room')} lists the full image and limits.</p>

${ui.h2('Preview environments from CI or an agent')}
<p>A CI job or an agent with a funded wallet can make the same calls the CLI makes. Create the room with ${ui.ep('POST', '/v1/rooms?hours=N', { paid: true })} and answer the 402 with any x402 client. Read <code>url</code> and <code>token</code> from the <code>201</code>, then send a tar of the build to ${ui.ep('PUT', '/v1/rooms/{id}/files?path=/app', { token: true })}. The job can then post the URL as a comment on the pull request.</p>
${ui.code('http', CI, { title: 'http', note: 'illustrative' })}
${ui.illustrative()}
<p>This is a pattern you would build on the ${ui.link('docs/api', 'HTTP API reference')}. agentroom ships no CI plugin or pull request integration. Store the token as a job secret, because it is shown once and controls the room. Cap what the client will sign at hours times the price from <code>GET /v1/pricing</code>, the way the CLI does, and try the flow on Base Sepolia with test USDC before you fund a mainnet wallet.</p>

${ui.h2('What a preview room does not do')}
<ul>
<li>The URL is always <code>https://&lt;id&gt;.&lt;room domain&gt;</code>. The current design has no custom domains.</li>
<li>Nothing sits in front of the URL to check who is visiting. The id is 10 random characters, which makes the link hard to guess, but anyone who has it can open the preview.</li>
<li>Nothing survives expiry. There is no snapshot or backup, so keep the source in git and treat the room as a copy.</li>
<li>A room cannot reach private networks, the host or other rooms, so a preview cannot talk to a database inside your office or VPC. The details are under ${ui.link('security', 'how rooms are isolated')}.</li>
</ul>

${ui.h2('Preview environment questions', 'questions')}
${ui.faq([
  {
    q: 'Can I password protect a preview URL?',
    a: '<p>Not at the room level. agentroom routes every request for the room host to port 8080 without checking credentials. Add the check in your app, for example HTTP basic auth middleware with the password in a file you upload, or put a small authenticating proxy on port 8080 in <code>start.sh</code> and run your app behind it on another port.</p>',
  },
  {
    q: 'What happens to the preview when time runs out?',
    a: '<p>A reaper checks every 30 seconds and deletes rooms whose time has passed, including the container and every file in it. The URL stops answering and the room cannot be brought back. To keep it, run <code>agentroom extend</code> before <code>expires_at</code>. Anyone can pay for that extension.</p>',
  },
])}
`,
};
