const ID = 'k3v9q2m7xa';
const ship = { title: 'synopsis', note: 'as it will ship' };

const flags = (ui, caption, rows) =>
  ui.table({ caption, head: ['Argument', 'Default', 'Meaning'], rows, cls: 'api' });

export default {
  title: 'agentroom CLI reference: up, deploy, exec, logs, extend',
  description:
    'Reference for the agentroom CLI: wallet, up, deploy, exec, logs, status, extend, restart, rm and ls, with flags, defaults, files it writes and AGENTROOM_API.',
  h1: 'agentroom CLI reference',
  lead: 'The agentroom CLI is a Rust client that pays for rooms over x402 from a wallet on your machine, then drives the room API for you. There are no public binaries yet, and install instructions arrive at launch. This page lists every command, flag and default exactly as the source defines them today.',
  ogSubtitle: 'Ten commands, one wallet, a spend cap on every payment',
  schema: { type: 'TechArticle', about: 'service', proficiencyLevel: 'Expert' },
  related: ['docs/api', 'docs', 'pay-with-usdc'],
  body: (ui) => `
<p>Every command maps onto one or two calls in the ${ui.link('docs/api', 'HTTP API reference')}, so anything the CLI does, an agent can also do with plain HTTP. For what the room itself provides (the image, port 8080, <code>/app/start.sh</code> and the log file), see ${ui.link('docs', 'what runs inside a room')}.</p>

${ui.h2('Commands at a glance')}
${ui.table({
  caption: 'agentroom commands',
  head: ['Command', 'Pays', 'What it does'],
  cls: 'api',
  rows: [
    ['wallet', 'no', 'Creates the wallet on first use, prints its address and USDC balance'],
    ['up [DIR]', 'yes', 'Buys a room, uploads DIR to <code>/app</code>, prints the id and URL'],
    ['deploy &lt;id&gt; [DIR]', 'no', 'Uploads DIR again and restarts the room'],
    ['exec &lt;id&gt; -- CMD', 'no', 'Runs a command in the room and prints its output'],
    ['logs &lt;id&gt;', 'no', 'Prints the end of <code>/var/log/app.log</code>'],
    ['status &lt;id&gt;', 'no', 'Prints the room record as JSON'],
    ['extend &lt;id&gt;', 'yes', 'Buys more hours for a saved room'],
    ['restart &lt;id&gt;', 'no', 'Restarts the container'],
    ['rm &lt;id&gt;', 'no', 'Deletes the room and forgets it locally'],
    ['ls', 'no', 'Lists saved rooms with URL and expiry'],
  ],
})}

${ui.h2('Global options of the agentroom CLI', 'global-options')}
<p>The API base comes from <code>--api &lt;URL&gt;</code> or the <code>AGENTROOM_API</code> environment variable, and the flag wins when both are set. There is no built-in default. Without either, <code>wallet</code> and <code>up</code> stop with <code>set AGENTROOM_API or pass --api</code>. The other commands ignore it, because each saved room remembers the API it was bought from.</p>
${ui.h3('Files it writes')}
${ui.table({
  caption: 'Files under ~/.agentroom',
  head: ['Path', 'Contents'],
  cls: 'api',
  rows: [
    ['~/.agentroom/wallet.key', 'A hex-encoded private key, created with mode 0600 the first time a command needs it. Whoever holds this file can spend its USDC. Back it up and keep it out of repositories and room uploads.'],
    ['~/.agentroom/rooms.json', 'A JSON map from room id to its API base, URL, bearer token and <code>expires_at</code> (Unix seconds). The server shows a token once, so this file is your only copy.'],
  ],
})}

${ui.h2('agentroom wallet', 'wallet')}
${ui.code('bash', 'agentroom wallet', ship)}
<p>Prints <code>address: 0x...</code>, then asks the API's <code>/v1/pricing</code> which network it uses and reads the USDC balance from a public Base RPC: <code>balance: 5 USDC on base-sepolia</code>. Fund the address before the first <code>up</code>. ${ui.link('pay-with-usdc', 'Paying with USDC on Base')} covers getting test and mainnet USDC.</p>

${ui.h2('agentroom up', 'up')}
${ui.code('bash', 'agentroom up [DIR] --hours <N> [--start <CMD>]', ship)}
${flags(ui, 'agentroom up arguments', [
  ['DIR', '<code>.</code>', 'Directory to upload to <code>/app</code>'],
  ['--hours N', 'required', 'Hours to prepay, 1 to 168 by default'],
  ['--start CMD', 'none', 'Command written to <code>/app/start.sh</code> as <code>exec CMD</code>, after <code>cd /app</code>'],
])}
<p>The sequence is fixed. It reads <code>/v1/pricing</code>, prints <code>Paying 0.24 USDC on base for 24 h</code>, pays with a cap of hours times price, and saves the new room to <code>rooms.json</code>, so a failed upload still leaves you the token. It then packs DIR into a gzipped tar, prints <code>Uploading 12 KB</code> and extracts it at <code>/app</code>. Last come <code>id:</code> and <code>url:</code>. The room's supervisor starts <code>start.sh</code> within about 2 seconds of it appearing.</p>
<p>The upload walks DIR with gitignore semantics: hidden files are included, <code>.git</code> is skipped, <code>.ignore</code> files apply, and <code>.gitignore</code> rules apply inside a git repository. With <code>--start</code>, any <code>start.sh</code> already in DIR is replaced by the generated one.</p>

${ui.h2('agentroom deploy', 'deploy')}
${ui.code('bash', 'agentroom deploy <id> [DIR] [--start <CMD>]', ship)}
<p>Uploads DIR (default <code>.</code>) the same way as <code>up</code>, restarts the container and prints the URL. The tar is extracted over <code>/app</code>, so files you deleted locally stay in the room until you remove them with <code>exec</code>. No payment is involved.</p>

${ui.h2('agentroom exec', 'exec')}
${ui.code('bash', "agentroom exec <id> [--timeout <SECS>] -- <CMD>...\nagentroom exec " + ID + " -- 'python3 -V && node -v'", ship)}
<p>The words after <code>--</code> are joined with spaces and run as <code>bash -lc</code> in <code>/app</code>. Quote the whole command when it contains pipes or <code>&amp;&amp;</code>, or your local shell will consume them. <code>--timeout</code> defaults to 120 seconds, and the server clamps it to 1 through 600. The command's stdout goes to your stdout, its stderr to your stderr, and the CLI exits with the command's exit code. It adds <code>[agentroom] timed out</code> or <code>[agentroom] output truncated at 1 MB</code> when either happens.</p>

${ui.h2('agentroom logs', 'logs')}
${ui.code('bash', 'agentroom logs <id> [-n <LINES>]', ship)}
<p>Runs <code>tail -n LINES /var/log/app.log</code> through <code>exec</code> with a 30 second timeout. <code>-n</code> defaults to 100. The log holds the output of <code>start.sh</code> plus a line each time it exits and is restarted.</p>

${ui.h2('agentroom status, restart and rm', 'status-restart-rm')}
${ui.code('bash', 'agentroom status <id>\nagentroom restart <id>\nagentroom rm <id>', ship)}
<p><code>status</code> prints the room as pretty JSON with <code>id</code>, <code>url</code>, <code>created_at</code>, <code>expires_at</code> and <code>running</code>. <code>restart</code> restarts the container, files intact, and prints nothing. <code>rm</code> deletes the room on the server, drops it from <code>rooms.json</code> and prints nothing. Unused paid time is gone at that point.</p>

${ui.h2('agentroom extend', 'extend')}
${ui.code('bash', 'agentroom extend <id> --hours <N>', ship)}
<p>Pays for N more hours with the same capped flow as <code>up</code>, updates <code>expires_at</code> in <code>rooms.json</code> and prints the new value. The server refuses an extension that would put expiry more than 168 hours ahead by default. The CLI only extends rooms it has saved, because it needs their API base. The extend endpoint itself takes no token, so anyone can pay to extend any room over raw HTTP.</p>

${ui.h2('agentroom ls', 'ls')}
${ui.code('bash', 'agentroom ls', ship)}
<p>Reads <code>rooms.json</code> and prints one line per room: id, URL and <code>expires</code> as Unix seconds. It makes no network calls, so a room the reaper already removed still shows until you <code>rm</code> it.</p>

${ui.h2('The spend cap')}
<p>Before each payment the CLI computes a ceiling in USDC base units: <code>round(price_per_hour_usdc * hours * 1000000)</code>. At 0.01 USDC per hour, the planned default, 24 hours gives 240000 units, which is 0.24 USDC. That ceiling is registered with the x402 client as a maximum amount, and the client will only sign a payment requirement at or under it. If the 402 challenge asks for more, nothing is signed and the command fails with an error that no payment option matched (<code>No matching payment option found</code>). <code>payment was refused:</code> plus the server's reason appears only when the server rejects a signed payment, for example when verification or settlement fails.</p>
<p>The cap comes from the same deployment's <code>/v1/pricing</code>, so it catches a price change between the two calls or a challenge that disagrees with the published price. It cannot protect you from a deployment you should not be paying at all, so point <code>AGENTROOM_API</code> only at one you trust. On the server side, payment settles only after the room exists, and a failed settlement removes the room. ${ui.link('how-it-works', 'How a room is created and paid for')} walks through that handshake.</p>

${ui.h2('Example session')}
${ui.code('console', `$ export AGENTROOM_API=https://api.example
$ agentroom wallet
address: 0xA11CE0000000000000000000000000000000A11C
balance: 5 USDC on base-sepolia
$ agentroom up ./site --hours 24 --start 'python3 -m http.server 8080'
Paying 0.24 USDC on base-sepolia for 24 h
Uploading 12 KB
id:  ${ID}
url: https://${ID}.rooms.example
$ agentroom logs ${ID} -n 2
10.0.0.1 - - [02/Dec/2026 18:04:11] "GET / HTTP/1.1" 200 -
10.0.0.1 - - [02/Dec/2026 18:04:12] "GET /style.css HTTP/1.1" 200 -
$ agentroom extend ${ID} --hours 24
Paying 0.24 USDC on base-sepolia for 24 h
expires_at: 1796407440
$ agentroom ls
${ID}  https://${ID}.rooms.example  expires 1796407440
$ agentroom rm ${ID}`, { title: 'terminal', note: 'illustrative' })}
${ui.illustrative()}
`,
};
