const box = (x, y, w, h, lines, style = 'fill:var(--surface-2);stroke:var(--border-strong)') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" style="${style}"/>` +
  lines.map((t, i) => `<text x="${x + w / 2}" y="${y + h / 2 + 5 + (i - (lines.length - 1) / 2) * 19}" text-anchor="middle" font-size="${i === 0 ? 14 : 12}"${i === 0 ? ' style="fill:var(--text)"' : ''}>${t}</text>`).join('');

const arrow = (d, label, lx, ly, anchor = 'middle', color = 'var(--text-3)') =>
  `<path d="${d}" fill="none" style="stroke:${color}" stroke-width="1.5" marker-end="url(#docs-ah)"/>` +
  `<text x="${lx}" y="${ly}" font-size="12" text-anchor="${anchor}"${color === 'var(--text-3)' ? '' : ` style="fill:${color}"`}>${label}</text>`;

const anatomySvg = () => `
<defs><marker id="docs-ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" style="fill:context-stroke"/></marker></defs>
${box(10, 128, 160, 52, ['client', 'browser or agent'], 'fill:var(--bg-sunken);stroke:var(--border)')}
${box(214, 128, 130, 52, ['Caddy', 'TLS ends here'])}
<rect x="366" y="14" width="404" height="258" rx="12" fill="none" style="stroke:var(--border-strong)" stroke-dasharray="5 5"/>
<text x="382" y="36" font-size="12" style="fill:var(--lamp-ink)">room k3v9q2m7xa, Debian 12</text>
${box(384, 128, 150, 52, ['your app', ':8080 ($PORT)'], 'fill:var(--surface-2);stroke:var(--live)')}
${box(588, 46, 170, 44, ['agentroom-run loop'])}
${box(588, 132, 170, 44, ['sh /app/start.sh'], 'fill:var(--surface-2);stroke:var(--lamp)')}
${box(588, 222, 170, 40, ['/var/log/app.log'], 'fill:var(--bg-sunken);stroke:var(--border)')}
${arrow('M170 154H212', 'HTTPS', 191, 144)}
${arrow('M344 154H382', 'HTTP', 363, 144)}
${arrow('M588 154H536', 'exec', 561, 144)}
${arrow('M630 90V130', 'runs', 622, 115, 'end')}
${arrow('M716 132V92', 'exit N', 724, 115, 'start', 'var(--e402)')}
${arrow('M673 176V220', 'stdout, stderr', 665, 202, 'end')}
`;

export default {
  title: 'agentroom docs: inside a room, ports, start.sh and limits',
  description: 'Debian 12 with python3, node and git, your app on port 8080, a start.sh the room restarts, logs in /var/log/app.log, and the default limits of a room.',
  h1: 'agentroom documentation: what runs inside a room',
  lead: 'A room is a Debian 12 container with python3, node, git and curl. Put your files in <code>/app</code>, listen on port 8080 and optionally add a <code>start.sh</code> that the room keeps running. This page is taken from the source and describes behavior as it will ship.',
  ogSubtitle: 'Debian 12, port 8080, start.sh restarts and the default limits of a room',
  schema: { type: 'TechArticle', about: 'service', proficiencyLevel: 'Expert' },
  related: ['security', 'bot-hosting', 'preview-environments'],
  body: (ui) => `
<p>A room is one container with one public URL. You get a shell-friendly Debian userland, a working directory at <code>/app</code>, a single HTTP port and a fixed amount of paid time. This page is the reference for what your code can count on inside it. How the room gets paid for and created is covered in ${ui.link('how-it-works')}.</p>

${ui.h2('Where the rest of the agentroom documentation lives')}
<p>The docs are split by interface. Agents that would rather read one plain-text file can fetch <a href="/llms.txt">/llms.txt</a>, which has the price, every endpoint and the limits.</p>
${ui.cards([
  { slug: 'docs/cli', title: 'CLI reference', text: 'Every agentroom subcommand, its flags and where it keeps the wallet key and room tokens.' },
  { slug: 'docs/api', title: 'HTTP API reference', text: 'The eight endpoints, the 402 handshake, request bodies and response fields.' },
  { slug: 'for-agents', title: 'llms.txt and Markdown docs', text: 'How to point an agent at this site, with a Markdown twin of every page.' },
])}

${ui.h2('The image: Debian 12 with python3 and node')}
<p>Every room starts from the same image, built on <code>debian:bookworm-slim</code>. The packages come from Debian's own repositories, so versions are whatever bookworm ships.</p>
${ui.table({
  caption: 'Packages in the room image',
  head: ['Package', 'What you get'],
  cls: 'api',
  rows: [
    ['bash', 'The shell that exec commands run in, as a login shell'],
    ['python3, python3-pip, python3-venv', 'Python 3 with pip and virtual environments'],
    ['nodejs, npm', 'Node.js and npm for JavaScript apps'],
    ['git, curl, ca-certificates', 'Cloning repos and fetching over HTTPS'],
    ['procps', '<code>ps</code>, <code>top</code>, <code>pkill</code> and <code>free</code> for looking at processes'],
  ],
})}
<p>The image sets <code>PIP_BREAK_SYSTEM_PACKAGES=1</code>, so <code>pip install requests</code> works system-wide without a virtual environment. The working directory is <code>/app</code>. Three environment variables are set in every room:</p>
<ul>
<li><code>PORT=8080</code>, the port the public URL forwards to.</li>
<li><code>AGENTROOM_ID</code>, the 10-character room id, for example <code>k3v9q2m7xa</code>.</li>
<li><code>AGENTROOM_URL</code>, the room's own public URL.</li>
</ul>
<p>Commands run as root, so <code>apt-get update</code> followed by <code>apt-get install</code> adds more packages. Anything you add lives in the room's filesystem and counts toward its disk limit.</p>

${ui.h2('Networking: port 8080 and the PORT variable')}
<p>Bind your server to <code>0.0.0.0:8080</code>, or read <code>$PORT</code>. A server bound to <code>127.0.0.1</code> works inside the room but the proxy cannot reach it. Requests to <code>https://&lt;id&gt;.&lt;room domain&gt;</code> arrive at that port as plain HTTP. TLS ends at ${ui.ext('https://caddyserver.com/docs/', 'Caddy')}, which holds a wildcard certificate for the room domain. Port 8080 is the only one exposed, and while nothing is listening the URL answers 502 with the text "Nothing in this room is answering on port 8080 yet."</p>
${ui.diagram({
  id: 'room-anatomy',
  title: 'Inside a room',
  desc: 'A client calls the room URL over HTTPS. Caddy ends TLS and forwards plain HTTP to the app on port 8080. Inside the room, the agentroom-run loop checks every 2 seconds for /app/start.sh and runs it, start.sh execs the app, and its stdout and stderr go to /var/log/app.log. When start.sh exits, the loop runs it again.',
  width: 780,
  height: 286,
  svg: anatomySvg(),
})}
<ol>
<li>A client requests <code>https://k3v9q2m7xa.rooms.example</code>.</li>
<li>Caddy ends TLS and forwards plain HTTP to port 8080 in the room.</li>
<li>The supervisor loop runs <code>/app/start.sh</code>, which starts your app, and appends its output to <code>/var/log/app.log</code>.</li>
<li>When <code>start.sh</code> exits with code N, the loop logs it and runs the script again.</li>
</ol>
<p>Outbound internet works, so <code>pip</code>, <code>npm</code>, <code>git clone</code> and API calls behave normally. Connections to private ranges are rejected: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 169.254.0.0/16 and 100.64.0.0/10. Outbound TCP to ports 25, 465, 587 and 2525 is rejected too, so a room cannot send mail directly. Rooms cannot reach each other or the host. The reference setup points the API host and the room domain at that same host, so a room cannot call the agentroom API or any room URL, its own included. Extend a room from outside it. The full model is in ${ui.link('security', 'security and isolation')}.</p>

${ui.h2('Process model: start.sh restarts on exit')}
<p>The image's entry point is a small shell loop. Every 2 seconds it checks for <code>/app/start.sh</code>. If the file exists, the loop runs <code>sh /app/start.sh</code> and appends its stdout and stderr to <code>/var/log/app.log</code>. When the script exits for any reason, the loop writes a line like this one and runs it again 2 seconds later:</p>
${ui.code('text', '[agentroom] start.sh exited with 1, restarting in 2s', { title: '/var/log/app.log' })}
<p>Without a <code>start.sh</code> the room idles, and you can still run commands in it. The CLI's <code>--start</code> flag writes the file for you. It generates <code>cd /app</code> followed by <code>exec</code> and your command, and replaces any <code>start.sh</code> in the uploaded directory:</p>
${ui.code('bash', "$ agentroom up ./site --hours 24 --start 'python3 -m http.server 8080'", { title: 'bash', note: 'as it will ship' })}
<p>The restart endpoint restarts the whole container. Every process stops, the loop starts fresh and runs <code>start.sh</code> again. Files on disk stay. Logs append across restarts, and <code>agentroom logs &lt;id&gt;</code> prints the last 100 lines by default.</p>

${ui.h2('Files: uploading to /app')}
<p>${ui.ep('PUT', '/v1/rooms/{id}/files?path=/app', { token: true })}</p>
<p>Files go in as a tar archive, gzip allowed. The archive is extracted at <code>path</code>, which defaults to <code>/app</code>. The request body is capped at 200 MB. Extraction writes over existing files and leaves alone anything the new archive does not contain, so delete stale files with exec when that matters.</p>
<p><code>agentroom deploy &lt;id&gt; ./site</code> uploads the directory again and then restarts the room, so the new code runs. Upload a branch to a fresh room the same way to get one of the ${ui.link('preview-environments', 'ephemeral preview environments')} that delete themselves at expiry. There is no download endpoint. Before a room expires, copy out anything you want to keep, for example by printing it through exec or by pushing it with git. The upload leaves out <code>.git</code>, so to push, clone the repository inside the room, or run <code>git init</code> and add a remote, first.</p>

${ui.h2('Running commands with exec')}
<p>${ui.ep('POST', '/v1/rooms/{id}/exec', { token: true })}</p>
<p>This is the call that makes a room ${ui.link('agent-sandbox', 'a code sandbox for AI agents')}. The exec endpoint runs your string with <code>bash -lc</code> in <code>/app</code>, wrapped in <code>timeout</code>. The default timeout is 120 seconds, and the server clamps any value into 1 to 600. Stdout and stderr are each capped at 1 MiB. Past that, output is cut and <code>truncated</code> is true.</p>
${ui.code('http', `POST /v1/rooms/k3v9q2m7xa/exec
Authorization: Bearer <token>
Content-Type: application/json

{"cmd": "python3 -V && df -h /app | tail -1", "timeout_secs": 30}

-> 200 OK
{
  "exit_code": 0,
  "stdout": "Python 3.11.2\\n...",
  "stderr": "",
  "timed_out": false,
  "truncated": false
}`, { title: 'http', note: 'illustrative' })}
${ui.illustrative()}
<p>A command that runs out of time comes back with <code>timed_out</code> set to true. For anything longer than 10 minutes, start it from <code>start.sh</code> and read the log.</p>

${ui.h2('Container resource limits')}
<p>Memory, CPU, disk and prepaid time are deployment settings, shown here at their defaults, and ${ui.ep('GET', '/v1/pricing')} reports the values in force. The process limit, no-new-privileges and the NET_RAW drop are fixed in the source.</p>
${ui.table({
  caption: 'Default limits per room',
  head: ['Limit', 'Default', 'What happens at the limit'],
  rowHeaders: true,
  rows: [
    ['Memory', '<span class="num">512 MB</span>', 'The kernel OOM killer ends a process. If it was your app, the loop restarts it'],
    ['CPU', '<span class="num">0.5</span>', 'The room is throttled to half a core'],
    ['Disk', '<span class="num">5120 MB</span>', 'Writing past it ends the room'],
    ['Processes', '<span class="num">512</span>', 'New forks fail'],
    ['Privileges', 'no-new-privileges', 'setuid binaries cannot gain privileges'],
    ['Capabilities', 'NET_RAW dropped', 'Raw sockets are unavailable'],
    ['Prepaid time', '<span class="num">168 h</span>', 'Total remaining time cannot exceed it'],
  ],
})}
<p>The disk cap is a hard stop. The reaper checks how much each room has written and ends a room that is over the limit, with its files. Keep logs and build caches in check on long runs.</p>

${ui.h2('Lifetime and expiry')}
<p>${ui.ep('POST', '/v1/rooms/{id}/extend?hours=N', { paid: true })}</p>
<p>Creating a room returns <code>expires_at</code>, a Unix timestamp in seconds. The extend endpoint adds paid hours, and anyone may pay for it, as long as the remaining time stays within the 168-hour default. At expiry the reaper removes the container and everything in it. Nothing is archived. At 0.01 USDC per hour, the planned default, a day costs 0.24 USDC. Details are in ${ui.link('pricing')}.</p>

${ui.h2('Three example start.sh files')}
${ui.h3('A static site')}
${ui.code('sh', `#!/bin/sh
cd /app
exec python3 -m http.server 8080`, { title: 'start.sh' })}
${ui.h3('A Node server')}
${ui.code('sh', `#!/bin/sh
cd /app
npm ci
exec node server.js`, { title: 'start.sh' })}
<p>In <code>server.js</code>, listen on the port from the environment:</p>
${ui.code('js', `require('http')
  .createServer((req, res) => res.end('ok\\n'))
  .listen(process.env.PORT, '0.0.0.0');`, { title: 'server.js' })}
<p><code>npm ci</code> runs on every restart. A crash loop therefore reinstalls each time, which is slow but leaves the state consistent.</p>
${ui.h3('A Python worker')}
${ui.code('sh', `#!/bin/sh
cd /app
python3 poll.py
sleep 600`, { title: 'start.sh' })}
<p>This runs <code>poll.py</code> once, sleeps 10 minutes and exits. The loop starts it again 2 seconds later, which gives you a cron-style job without cron. More patterns for long-running work are in ${ui.link('bot-hosting')}.</p>
`,
};
