const box = (x, y, w, h, lines, stroke = 'var(--border-strong)', fill = 'var(--surface-2)') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" style="fill:${fill};stroke:${stroke}"/>` +
  lines.map((t, i) => `<text x="${x + w / 2}" y="${y + h / 2 + 5 + (i - (lines.length - 1) / 2) * 19}" text-anchor="middle" font-size="${i === 0 ? 14 : 12}"${i === 0 ? ' style="fill:var(--text)"' : ''}>${t}</text>`).join('');

const arrow = (d, label, lx, ly, color = 'var(--text-3)') =>
  `<path d="${d}" fill="none" style="stroke:${color}" stroke-width="1.5" marker-end="url(#sbx-ah)"/>` +
  `<text x="${lx}" y="${ly}" font-size="12" text-anchor="middle" style="fill:${color === 'var(--text-3)' ? 'var(--text-2)' : color}">${label}</text>`;

const loopSvg = () => `
<defs><marker id="sbx-ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" style="fill:context-stroke"/></marker></defs>
${box(10, 70, 140, 60, ['model', 'writes the command'], 'var(--violet)')}
${box(320, 70, 160, 60, ['your agent loop', 'holds the token'], 'var(--lamp)')}
<rect x="596" y="22" width="174" height="156" rx="12" fill="none" style="stroke:var(--border-strong)" stroke-dasharray="5 5"/>
<text x="610" y="44" font-size="12" style="fill:var(--lamp-ink)">room k3v9q2m7xa, gVisor</text>
${box(614, 70, 142, 60, ['bash -lc', 'in /app'], 'var(--live)')}
${arrow('M150 88H318', 'tool call: run(cmd)', 235, 78)}
${arrow('M318 114H152', 'exit, stdout, stderr', 235, 134)}
${arrow('M480 88H612', 'POST /exec', 547, 78)}
${arrow('M612 114H482', '200 JSON', 547, 134, 'var(--live)')}
`;

export default {
  title: 'AI agent code sandbox: run commands in a gVisor container',
  description: 'An AI agent sandbox for model-written code: a disposable Debian 12 container with python3, node and git, driven over HTTP exec with a timeout, under gVisor.',
  h1: 'A disposable code sandbox for AI agents',
  lead: 'Use a room as a sandbox for AI agent code: a throwaway Debian 12 container your agent drives over HTTP. It uploads files as a tar archive, posts shell commands and reads back the exit code and output as JSON. In production the room runs under gVisor, and it is deleted with its files when its paid hours end.',
  ogSubtitle: 'POST a command, get exit code, stdout and stderr back. Deleted when its hours end.',
  schema: { type: 'TechArticle', about: 'service', proficiencyLevel: 'Expert' },
  related: ['security', 'ai-agent-hosting', 'docs/api'],
  body: (ui) => `
<p>Model-written code has to run somewhere before you can tell whether it works. Your laptop is a poor choice, and a long-lived server collects state from every experiment. A room is a separate machine per task with a hard end date. It costs 0.01 USDC per hour, the planned default, so a two-hour debugging session is 0.02 USDC. The agent pays for it itself over x402, as described in ${ui.link('how-it-works')}.</p>

${ui.h2('How the AI agent sandbox runs a command')}
<p>${ui.ep('POST', '/v1/rooms/{id}/exec', { token: true })}</p>
<p>The request body has two fields: <code>cmd</code>, a string, and <code>timeout_secs</code>, optional. The server runs <code>timeout -k 5 &lt;secs&gt; bash -lc "&lt;cmd&gt;"</code> with <code>/app</code> as the working directory. The default timeout is 120 seconds. Values are clamped to the range 1 to 600, so asking for 900 gets you 600. At the limit the command receives SIGTERM, then SIGKILL 5 seconds later if it is still alive.</p>
${ui.code('http', `POST /v1/rooms/k3v9q2m7xa/exec
Authorization: Bearer <token>
Content-Type: application/json

{"cmd": "python3 -m pytest -x -q", "timeout_secs": 300}

-> 200 OK
{
  "exit_code": 1,
  "stdout": "F\\n=== FAILURES ===\\n...\\n1 failed, 41 passed in 3.12s\\n",
  "stderr": "",
  "timed_out": false,
  "truncated": false
}`, { title: 'http', note: 'illustrative' })}
${ui.illustrative()}
<p>A failing command still returns 200. The HTTP status tells you whether the room ran the command, and <code>exit_code</code> tells you how the command went. The response fields:</p>
${ui.table({
  caption: 'Fields in the exec response',
  head: ['Field', 'Type', 'Meaning'],
  cls: 'api',
  rows: [
    ['exit_code', 'integer or null', 'The exit status of the wrapped command. 124 in the usual timeout case'],
    ['stdout', 'string', 'Standard output, up to 1 MiB, decoded as UTF-8 with invalid bytes replaced'],
    ['stderr', 'string', 'Standard error, with its own 1 MiB cap'],
    ['timed_out', 'boolean', 'True when the timeout fired'],
    ['truncated', 'boolean', 'True when either stream went past 1 MiB and was cut'],
  ],
})}
<p>Each call starts a fresh login shell in <code>/app</code>. Files persist between calls, but a <code>cd</code> or an <code>export</code> does not, so chain dependent steps with <code>&amp;&amp;</code> or put them in a script. There is no stdin, so commands that prompt need a flag such as <code>-y</code>.</p>

${ui.h2('Wiring exec into a tool-calling loop')}
<p>Give the model one tool that takes a command and returns its result as text. Your code makes the HTTP call, so the bearer token lives in your process and never appears in the prompt or in the model's output. The full request and response shapes are in the ${ui.link('docs/api', 'HTTP API reference')}.</p>
${ui.diagram({
  id: 'sandbox-loop',
  title: 'An agent loop driving a room',
  desc: 'The model emits a tool call with a command. The agent loop, which holds the room token, posts it to the exec endpoint of room k3v9q2m7xa. The room runs it with bash -lc in /app under gVisor and returns 200 with JSON. The loop passes exit code, stdout and stderr back to the model as the tool result.',
  width: 780,
  height: 200,
  svg: loopSvg(),
})}
<ol>
<li>The model emits a tool call such as <code>run("pip install -r requirements.txt")</code>.</li>
<li>Your loop, which holds the room token, posts the command to the exec endpoint.</li>
<li>The room runs it with <code>bash -lc</code> in <code>/app</code> and returns JSON.</li>
<li>The loop turns exit code, stdout and stderr into the tool result for the next model turn.</li>
</ol>
<p>A minimal version in plain JavaScript, with no SDK:</p>
${ui.code('js', `const API = 'https://api.example';
const ROOM = 'k3v9q2m7xa';
const TOKEN = process.env.ROOM_TOKEN;

const runTool = {
  name: 'run',
  description: 'Run a bash command in /app of a disposable Debian 12 box.',
  input_schema: {
    type: 'object',
    properties: {
      cmd: { type: 'string' },
      timeout_secs: { type: 'integer', minimum: 1, maximum: 600 },
    },
    required: ['cmd'],
  },
};

async function run({ cmd, timeout_secs = 120 }) {
  const res = await fetch(\`\${API}/v1/rooms/\${ROOM}/exec\`, {
    method: 'POST',
    headers: { authorization: \`Bearer \${TOKEN}\`, 'content-type': 'application/json' },
    body: JSON.stringify({ cmd, timeout_secs }),
  });
  if (!res.ok) return \`room error: HTTP \${res.status}\`;
  const out = await res.json();
  const tail = (s) => s.slice(-8000);
  return [
    \`exit \${out.exit_code}\`,
    out.timed_out ? \`timed out after \${timeout_secs}s, run it from start.sh instead\` : '',
    out.truncated ? 'output was cut at 1 MiB per stream' : '',
    'stdout:', tail(out.stdout),
    'stderr:', tail(out.stderr),
  ].filter(Boolean).join('\\n');
}`, { title: 'agent-tool.js', note: 'illustrative' })}
<p>Two details in there matter in practice. A 1 MiB stream is far more than you want in a context window, so the tool keeps the last 8,000 characters, where test failures and stack traces usually end up. And <code>timed_out</code> and <code>truncated</code> are spelled out to the model, because a silent cutoff reads like a command that finished.</p>

${ui.h2('A typical session, start to finish')}
<p>Here is a test-fix loop as the CLI will run it. An agent using the HTTP API makes the same calls: one paid create, one tar upload, then exec.</p>
${ui.code('bash', `$ agentroom up ./repo --hours 2
$ agentroom exec k3v9q2m7xa -- pip install -r requirements.txt pytest
$ agentroom exec k3v9q2m7xa -- python3 -m pytest -x -q
# exit 1: test_limits fails on a zero quota
$ agentroom exec k3v9q2m7xa -- "sed -i 's/quota >= 0/quota > 0/' app/limits.py"
$ agentroom exec k3v9q2m7xa -- python3 -m pytest -x -q
$ agentroom exec k3v9q2m7xa -- cat app/limits.py
$ agentroom rm k3v9q2m7xa`, { title: 'bash', note: 'as it will ship' })}
<p><code>agentroom exec</code> prints stdout and stderr and exits with the command's own exit code, so it composes with shell scripts. For a patch bigger than one <code>sed</code>, upload a fresh tar with <code>agentroom deploy</code> or have the command write the file. There is no download endpoint. The agent gets results out by printing them, as with <code>cat</code> above, or by pushing them with git before the room ends. The upload leaves out <code>.git</code>, so the room has to <code>git clone</code> the repository, or run <code>git init</code> and add a remote, before it can push.</p>

${ui.h2('Installing tools at runtime')}
<p>The image ships bash, python3 with pip and venv, node with npm, git and curl. <code>PIP_BREAK_SYSTEM_PACKAGES=1</code> is set, so <code>pip install</code> works without a virtual environment, and commands run as root, so <code>apt-get install -y</code> works too. Outbound internet is open for package registries, <code>git clone</code> and API calls. Connections to private address ranges and to mail ports 25, 465, 587 and 2525 are rejected. Everything installed counts toward the 5 GB disk limit by default, and a room that writes past it is ended. The full runtime contract is in the ${ui.link('docs', 'room documentation')}.</p>

${ui.h2('Isolation in one paragraph')}
<p>In production each room is a Docker container run under ${ui.ext('https://gvisor.dev/', 'gVisor')}, which puts a user-space kernel between the code and the host kernel. Rooms share a dedicated bridge network with inter-container traffic turned off, so rooms cannot reach each other or the host. By default a room gets 512 MB of memory, half a CPU and a PID limit, with NET_RAW dropped and no-new-privileges set. That makes it a reasonable place to run untrusted code from an agent, though it is still code you are paying to run on the open internet. The details are in ${ui.link('security')}.</p>

${ui.h2('What the sandbox does not provide')}
<ul>
<li>GPUs. Rooms are CPU only, half a core by default.</li>
<li>Snapshots or images of a running room. To get back to a known state, start a new room and upload again.</li>
<li>Persistent volumes. When the paid hours run out, the reaper deletes the container and its files.</li>
<li>Interactive shells, SSH or a TTY. Every command goes through exec and returns when it ends.</li>
<li>Commands longer than 10 minutes through exec. Long jobs belong in <code>/app/start.sh</code>, with progress read from <code>/var/log/app.log</code>.</li>
</ul>
<p>Rooms can be prepaid for up to 168 hours by default and extended later. The cost math for longer runs is on ${ui.link('pricing')}.</p>

${ui.h2('Sandbox questions', 'questions')}
${ui.faq([
  {
    q: 'How long can a single command run?',
    a: '<p>Up to 600 seconds. The default is 120, and a <code>timeout_secs</code> outside 1 to 600 is clamped into that range. For anything longer, write the job into <code>/app/start.sh</code>, which the room runs for as long as it exists, and check on it with an exec of <code>tail /var/log/app.log</code>.</p>',
  },
  {
    q: 'What happens when output is larger than the cap?',
    a: '<p>Stdout and stderr each keep their first 1 MiB and the rest is dropped, with <code>truncated</code> set to true. The command itself keeps running to the end, so <code>exit_code</code> is still accurate. For big output, redirect to a file and read it in pieces with <code>head</code>, <code>tail</code> or <code>grep</code>. Output is decoded as UTF-8, so base64 any binary data first.</p>',
  },
])}
`,
};
