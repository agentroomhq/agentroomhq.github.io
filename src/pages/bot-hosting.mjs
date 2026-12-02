const W = 770;
const H = 196;
const halo = 'paint-order:stroke;stroke:var(--bg-raised);stroke-width:5px;stroke-linejoin:round';

function runBar(x1, x2, label, open) {
  const end = open
    ? `<path d="M${x2 - 14} 62H${x2}M${x2 - 14} 86H${x2}" style="stroke:var(--live);stroke-dasharray:3 3"/>`
    : '';
  const w = open ? x2 - x1 - 14 : x2 - x1;
  return `<rect x="${x1}" y="62" width="${w}" height="24" rx="4" style="fill:var(--live);fill-opacity:.16;stroke:var(--live)"/>${end}<text x="${x1 + 10}" y="78" style="fill:var(--text)">${label}</text>`;
}

const timeline = `<g style="font-size:12px">
<text x="10" y="78" style="fill:var(--text-3);font-size:11px">start.sh</text>
<text x="10" y="134" style="fill:var(--text-3);font-size:11px">app.log</text>
<path d="M90 130H${W - 10}" style="stroke:var(--border-strong)"/>
${runBar(90, 320, 'run 1: bot.py')}
<path d="M320 54V130" style="stroke:var(--e402);stroke-width:1.5"/>
<text x="320" y="44" text-anchor="middle" style="fill:var(--e402);${halo}">exit 1</text>
<path d="M324 74H346" style="stroke:var(--text-3);stroke-dasharray:2 3"/>
<text x="335" y="102" text-anchor="middle" style="fill:var(--text-3);font-size:11px">2 s</text>
${runBar(350, 500, 'run 2')}
<path d="M540 30V130" style="stroke:var(--info);stroke-width:1.5;stroke-dasharray:5 3"/>
<text x="540" y="22" text-anchor="middle" style="fill:var(--info);${halo}">POST /restart</text>
<text x="546" y="102" style="fill:var(--text-3);font-size:11px">container restarts</text>
${runBar(580, W - 10, 'run 3: running', true)}
<circle cx="90" cy="130" r="3.5" style="fill:var(--text-2)"/>
<text x="96" y="154" style="fill:var(--text-2)">stdout and stderr appended</text>
<circle cx="320" cy="130" r="3.5" style="fill:var(--e402)"/>
<text x="314" y="176" style="fill:var(--lamp-ink);${halo}">[agentroom] start.sh exited with 1, restarting in 2s</text>
<path d="M320 134V164" style="stroke:var(--e402);stroke-dasharray:2 2"/>
</g>`;

export default {
  title: 'Bot hosting by the hour for scripts and workers',
  description: 'Run a chat bot, webhook receiver or polling loop in a container that restarts it 2 s after any exit, at 0.01 USDC per hour, the planned default.',
  schema: { type: 'Article', about: 'service' },
  h1: 'Host bots, workers and long-running jobs by the hour',
  lead: 'Bot hosting on agentroom means a Debian room with a supervisor loop. Write the command into <code>/app/start.sh</code>, or pass <code>--start</code>, and the room runs it, restarts it 2 seconds after any exit, appends its output to <code>/var/log/app.log</code> and keeps going for as long as the room is paid.',
  ogSubtitle: 'Put the command in start.sh. The room reruns it 2 s after any exit.',
  related: ['docs', 'pricing', 'preview-environments'],
  body: (ui) => `
<p>A week of runtime costs 1.68 USDC at 0.01 USDC per hour, the planned default. One command pays for the room, uploads the bot's directory to <code>/app</code> and writes the start script:</p>
${ui.code('bash', "$ agentroom up ./bot --hours 168 --start 'python3 -u bot.py'", { title: 'bash', note: 'as it will ship' })}
<p>Every flag is in the ${ui.link('docs/cli')}. The rest of this page covers what the loop does with your process and the patterns that fit it.</p>

${ui.h2('How bot hosting works inside a room')}
<p>The image's entry point is a ten-line shell script. It is the whole supervisor:</p>
${ui.code('sh', `#!/bin/sh
mkdir -p /app
cd /app
while true; do
  if [ -f /app/start.sh ]; then
    sh /app/start.sh >>/var/log/app.log 2>&1
    echo "[agentroom] start.sh exited with $?, restarting in 2s" >>/var/log/app.log
  fi
  sleep 2
done`, { title: '/usr/local/bin/agentroom-run' })}
<p>There is no backoff and no retry limit. A script that crashes on startup runs again every 2 seconds, with one log line per attempt, until you fix it or the room expires. <code>--start</code> writes a script that ends in <code>exec</code> followed by your command, so your process replaces the shell and its exit code is the one logged.</p>
<p>Keep the process in the foreground. If <code>start.sh</code> launches the bot with <code>&amp;</code> or <code>nohup</code> and returns, the loop sees an exit and starts a second copy 2 seconds later, then a third.</p>
<p>The restart endpoint, <code>agentroom restart &lt;id&gt;</code>, restarts the whole container. Every process stops, including anything you started through exec. Files in <code>/app</code> stay, and the loop runs <code>start.sh</code> again from the top.</p>
${ui.diagram({
    id: 'restart-timeline',
    title: 'A bot process across a crash and a manual restart',
    desc: 'Run 1 of bot.py exits with code 1. The loop appends a restart line to app.log and starts run 2 after 2 seconds. A POST to the restart endpoint stops the container, which comes back and starts run 3, still running.',
    width: W,
    height: H,
    svg: timeline,
  })}
<ol>
<li>Run 1 writes its stdout and stderr to <code>/var/log/app.log</code>, then exits with code 1.</li>
<li>The loop appends <code>[agentroom] start.sh exited with 1, restarting in 2s</code> and starts run 2 two seconds later.</li>
<li>A call to the restart endpoint stops the container. When it comes back, the loop starts run 3 right away.</li>
</ol>

${ui.h2('A chat bot that connects out')}
<p>Outbound internet is open, so a bot that opens its own connection to a chat platform works the way it would on any server. That covers bots in the Telegram, Discord or Slack style that use long polling or a WebSocket gateway. agentroom has no integration with any chat platform. Your bot library talks to the platform's API over HTTPS and needs no inbound port.</p>
${ui.code('sh', `#!/bin/sh
cd /app
set -a; . /app/.env; set +a
pip install -q -r requirements.txt
exec python3 -u bot.py`, { title: 'start.sh' })}
<p>The <code>-u</code> flag turns off Python's output buffering. Without it, prints sit in a buffer and reach the log late, or never if the process is killed.</p>

${ui.h2('A webhook receiver on port 8080')}
<p>Platforms that push events need a public HTTPS endpoint. A room has one: requests to <code>https://&lt;id&gt;.&lt;room domain&gt;</code> reach port 8080, so bind to <code>0.0.0.0</code> on <code>$PORT</code> and register <code>$AGENTROOM_URL/hook</code> with the sender. Both variables are set in every room.</p>
${ui.code('bash', `$ agentroom exec k3v9q2m7xa -- 'echo $AGENTROOM_URL'
https://k3v9q2m7xa.rooms.example`, { title: 'bash', note: 'illustrative' })}
${ui.illustrative()}
<p>During the 2 seconds between a crash and the next run, the URL answers 502. Senders that retry failed deliveries will cover that gap. Check how yours behaves.</p>

${ui.h2('A cron job in a container, without cron')}
<p>The image has no cron daemon, and a polling job does not need one. A shell loop with <code>sleep</code> keeps <code>start.sh</code> alive and runs the job on an interval:</p>
${ui.code('sh', `#!/bin/sh
cd /app
while true; do
  date -u +%FT%TZ
  python3 -u check_feeds.py
  sleep 900
done`, { title: 'start.sh' })}
<p>If <code>check_feeds.py</code> fails, the loop inside the script keeps going. If the whole script dies, the supervisor restarts it. The timestamp line makes the log easy to scan.</p>

${ui.h2('A scraper that writes to /app/data')}
${ui.code('sh', `#!/bin/sh
cd /app
mkdir -p data
exec python3 -u scrape.py --out data/`, { title: 'start.sh' })}
<p>Results on disk count toward the 5 GB default limit and are deleted with the room. There is no download endpoint, so push output somewhere you control as the scraper runs, with git or an upload to your own storage API, instead of collecting it at the end. The upload leaves out <code>.git</code>, so to push with git, clone the repository inside the room, or run <code>git init</code> and add a remote, first.</p>

${ui.h2('Secrets and environment files')}
<p>agentroom provides no secret manager. Put an env file in the uploaded directory and source it from <code>start.sh</code>, as the chat bot example does. The CLI walks the directory with gitignore rules applied, so inside a git repository a <code>.env</code> listed in <code>.gitignore</code> is left out of the upload. In that case write the file with exec after the room starts.</p>
<p>Rooms are isolated from each other and from the host, as ${ui.link('security', 'the isolation model')} explains. The room token is a different matter: exec runs commands as root, so anyone holding the token can read every file in the room, secrets included. Store the token like the secrets it protects, and give the bot credentials scoped to what it needs.</p>

${ui.h2('Logs')}
${ui.code('bash', '$ agentroom logs k3v9q2m7xa -n 200', { title: 'bash', note: 'as it will ship' })}
<p>This runs <code>tail</code> on <code>/var/log/app.log</code> and prints 100 lines when <code>-n</code> is left out. The file only grows. It shares the 5 GB disk cap with everything else, and a room that writes past the cap is ended. On a chatty bot that runs for weeks, truncate it now and then. The loop opens the file in append mode, so truncating in place is safe:</p>
${ui.code('bash', "$ agentroom exec k3v9q2m7xa -- ': > /var/log/app.log'", { title: 'bash', note: 'as it will ship' })}

${ui.h2('Running past 7 days')}
<p>One payment buys at most 168 hours, and a room never holds more than 168 hours ahead. To keep a bot up for a month, extend before each expiry. <code>agentroom extend k3v9q2m7xa --hours 23</code> once a day keeps about a week in hand. Use 23 rather than 24: an extension that would put the expiry more than 168 hours from now gets a 400, and a daily job can fire a little early. The extend call needs no token, so any wallet may pay to keep the room alive, such as a second agent or a teammate. If time runs out, the reaper deletes the room and its files within about 30 seconds, and nothing is archived.</p>
${ui.dl([
    ['1 day', '0.24 USDC'],
    ['1 week', '1.68 USDC, one full prepay'],
    ['30 days', '7.20 USDC, across several payments'],
  ], { title: 'Bot runtime at the planned default', foot: '0.01 USDC per hour, the planned default. See ' + ui.link('pricing', 'per-hour pricing') + ' for the live number.' })}

${ui.h2('Limits that matter for bots')}
${ui.table({
    caption: 'Default room limits and what they mean for a long-running process',
    head: ['Limit', 'Default', 'Effect on a bot'],
    cls: 'api',
    rowHeaders: true,
    rows: [
      ['Mail ports', '25, 465, 587, 2525 blocked', 'Send email through an HTTP email API on 443'],
      ['Private networks', 'Unreachable', 'No reaching a database on your LAN or a cloud VPC'],
      ['Memory', '512 MB', 'An out-of-memory kill counts as an exit, and the loop restarts the bot'],
      ['CPU', '0.5 of a core', 'Fine for I/O-bound bots, slow for heavy parsing'],
      ['Processes', '512', 'Forks past the limit fail'],
      ['Disk', '5 GB', 'Writing past it ends the room'],
      ['Inbound', 'HTTPS to port 8080', 'One public port, HTTP only'],
    ],
  })}
<p>Memory, CPU and disk are deployment settings that <code>GET /v1/pricing</code> reports. The process limit, the port and the network rules are fixed in the source. Exec calls time out after at most 10 minutes, so anything longer belongs in <code>start.sh</code>.</p>

${ui.h2('Bot hosting questions', 'questions')}
${ui.faq([
    { q: 'Can a room send email?', a: 'Not over SMTP. Outbound TCP to ports 25, 465, 587 and 2525 is rejected at the host firewall. Call an email provider that offers an HTTP API over port 443 instead.' },
    { q: 'What happens if my script crashes?', a: 'The supervisor loop appends a line with the exit code to /var/log/app.log and runs start.sh again 2 seconds later. It does this on every exit, with no backoff, for as long as the room is paid. Files in /app are kept across restarts.' },
  ])}
`,
};
