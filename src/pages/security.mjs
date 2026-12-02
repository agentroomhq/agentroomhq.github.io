const OK = 'var(--live)';
const NO = 'var(--e402)';

const DEST = [
  ['public internet', 'accept', OK],
  ['this host', 'drop, except replies', NO],
  ['10/8  172.16/12  192.168/16', 'reject, private networks', NO],
  ['169.254/16', 'reject, cloud metadata', NO],
  ['100.64/10', 'reject, carrier-grade NAT', NO],
  ['TCP 25  465  587  2525', 'reject, outbound mail', NO],
];

function netSvg() {
  const box = (x, y, w, h, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" style="fill:var(--bg-sunken);stroke:var(--border-strong)${extra}"/>`;
  const strong = (x, y, t) => `<text x="${x}" y="${y}" style="fill:var(--text);font-weight:500">${t}</text>`;
  const small = (x, y, t, c = 'var(--text-3)', anchor = 'start') => `<text x="${x}" y="${y}" text-anchor="${anchor}" style="fill:${c};font-size:12px">${t}</text>`;
  const cross = (x, y) => `<path d="M${x - 5} ${y - 5}L${x + 5} ${y + 5}M${x + 5} ${y - 5}L${x - 5} ${y + 5}" style="stroke:${NO};stroke-width:2"/>`;

  const left = `${box(10, 40, 130, 52)}${strong(22, 62, 'HTTPS client')}${small(22, 80, 'any visitor')}
<path d="M75 92V164M70 157L75 164L80 157" style="stroke:${OK};fill:none;stroke-width:1.5"/>
${box(10, 170, 130, 64)}${strong(22, 196, 'Caddy :443')}${small(22, 216, 'wildcard TLS')}
<path d="M140 202H206M199 197.5L206 202L199 206.5" style="stroke:${OK};fill:none;stroke-width:1.5"/>${small(175, 224, ':8080', OK, 'middle')}`;

  const rooms = `<rect x="210" y="150" width="180" height="110" rx="10" style="fill:var(--bg-sunken);stroke:var(--lamp);stroke-width:1.5"/>
${strong(224, 176, 'room k3v9q2m7xa')}${small(224, 198, 'gVisor (runsc)', 'var(--lamp-ink)')}${small(224, 218, '512 MB, 0.5 CPU')}${small(224, 238, '512 PIDs, no NET_RAW')}
<path d="M300 262V318" style="stroke:${NO};stroke-width:1.5;stroke-dasharray:4 3"/>${cross(300, 290)}${small(288, 294, 'no room-to-room traffic', NO, 'end')}
${box(210, 320, 180, 60, ';stroke-dasharray:4 3')}${strong(224, 346, 'room 7hq2c8w1mz')}${small(224, 366, 'same bridge')}
${small(210, 404, 'bridge agentroom0, inter-container traffic off')}`;

  const right = DEST.map(([name, verdict, c], i) => {
    const y = 50 + i * 62;
    const path = `<path d="M390 205C440 205 420 ${y} 454 ${y}" style="stroke:${c};fill:none;stroke-width:1.5${c === NO ? ';stroke-dasharray:4 3' : ''}"/>`;
    const end = c === NO ? cross(446, y) : `<path d="M447 ${y - 4.5}L454 ${y}L447 ${y + 4.5}" style="stroke:${OK};fill:none;stroke-width:1.5"/>`;
    return `${path}${end}${box(460, y - 24, 250, 48)}${strong(472, y - 3, name)}${small(472, y + 15, verdict, c)}`;
  }).join('');

  return `<g style="font-size:13px">${left}${rooms}${right}</g>`;
}

export default {
  title: 'agentroom security: gVisor isolation and network limits',
  description: 'How agentroom isolates rooms: gVisor containers on a private bridge, no traffic between rooms, no host or private network access, blocked mail ports, hard caps.',
  h1: 'Security and isolation in agentroom',
  lead: 'Every room is a Docker container that production hosts run under gVisor (<code>runsc</code>), a user-space kernel that intercepts the room\'s system calls. Rooms share a private bridge with traffic between them turned off, firewall rules block the host, private networks and mail ports, and each room has memory, CPU, process and disk caps.',
  ogSubtitle: 'gVisor containers, a private bridge, and firewall rules for the host, private networks and mail.',
  schema: { type: 'TechArticle', about: 'service', proficiencyLevel: 'Expert' },
  related: ['agent-sandbox', 'docs', 'how-it-works'],
  body: (ui) => `
<p>This page describes what the agentroomd source code and its deploy scripts configure. It lists no certifications or audits, because there are none yet, and the service is not live. Values marked as defaults are deployment settings that an operator can change.</p>

${ui.h2('Threat model')}
<p>A room runs whatever its payer uploads. That payer is a stranger with a wallet, and often an AI agent running code it wrote a minute ago. There is no account, so there is no identity check to lean on either. The design assumes the code in any room may be hostile and sets out to protect three parties: the host that runs the rooms, the other rooms on that host, and everyone on the internet that a room could send traffic to. That is the case the ${ui.link('agent-sandbox', 'code sandbox for agents')} is built around.</p>
<p>The code inside a room is out of scope. The room owns its own files and processes, and if the app has a bug, that bug is the payer's to fix.</p>

${ui.h2('gVisor container isolation at runtime')}
<p>Production deployments set <code>AGENTROOM_RUNTIME=runsc</code>, so Docker starts each room under ${ui.ext('https://gvisor.dev', 'gVisor')}. gVisor puts its own kernel, written in Go and running in user space, between the container and the host. System calls from the room go to that kernel first, which keeps most of the host kernel's surface out of reach of code in a room. The container settings on top of that are fixed in the source:</p>
${ui.table({
    caption: 'Container settings for every room',
    head: ['Setting', 'Value', 'What it stops'],
    cls: 'api',
    rows: [
      ['runtime', '<code>runsc</code> in production', 'Direct system calls into the host kernel'],
      ['security_opt', '<code>no-new-privileges</code>', 'setuid binaries gaining privileges'],
      ['cap_drop', '<code>NET_RAW</code>', 'Raw sockets and forged packets'],
      ['pids_limit', '<span class="num">512</span>', 'Fork bombs'],
      ['memory', '512 MB by default', 'One room starving the host of RAM'],
      ['nano_cpus', '0.5 CPU by default', 'One room taking every core'],
      ['init', 'on', 'Zombie processes piling up'],
    ],
  })}
<p>Disk works differently. The container has no storage quota, so agentroomd measures it. On every tenth pass of the reaper, about every 5 minutes, it reads how many bytes each room has written. A room past its limit, 5 GB (5120 MB) by default, is ended. Commands sent through the exec endpoint also have bounds: each one is killed after its timeout, at most 600 seconds, and output past 1 MiB per stream is cut off.</p>

${ui.h2('Network rules')}
<p>Rooms sit on one Docker network whose bridge interface is named <code>agentroom0</code>, created with inter-container communication disabled. A firewall script installed at setup adds two iptables chains for that interface. A room can open connections to the public internet. Everything else in the diagram is refused.</p>
${ui.diagram({
    id: 'net',
    title: 'Network paths into and out of a room',
    desc: 'HTTPS clients reach a room only through Caddy on port 443, which forwards to port 8080 in the room. From the room, traffic to the public internet is accepted. Traffic to the host is dropped except replies, traffic to private ranges, link-local cloud metadata, carrier-grade NAT and mail ports is rejected, and rooms on the same bridge cannot reach each other.',
    width: 720,
    height: 420,
    svg: netSvg(),
  })}
<ul>
<li>Inbound to the host from <code>agentroom0</code> is dropped, except packets in an established connection. A room cannot open a connection to agentroomd, Docker or SSH on the host.</li>
<li>Forwarded traffic to 10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16 is rejected, so a room cannot probe the private network the host lives on.</li>
<li>Forwarded traffic to 169.254.0.0/16 is rejected. That range holds the cloud metadata endpoint, which on many providers hands out instance credentials.</li>
<li>Forwarded traffic to 100.64.0.0/10, the carrier-grade NAT range, is rejected.</li>
<li>TCP to ports 25, 465, 587 and 2525 is rejected, so a room cannot send mail directly.</li>
<li>Rooms on the bridge cannot reach each other, because inter-container traffic is off.</li>
</ul>
<p>The reference setup points the API host and the room domain at the same server that runs the rooms. Because that host is blocked, a room cannot call the agentroom API or any room URL, its own included. Extend a room from outside it.</p>
${ui.code('bash', `iptables -A AGENTROOM-IN -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -A AGENTROOM-IN -j DROP
iptables -A AGENTROOM-FWD -p tcp -m multiport --dports 25,465,587,2525 -j REJECT
iptables -A AGENTROOM-FWD -d 10.0.0.0/8,172.16.0.0/12,192.168.0.0/16,169.254.0.0/16,100.64.0.0/10 -j REJECT`, { title: 'firewall rules', note: 'excerpt' })}

${ui.h2('Ingress through Caddy')}
<p>The only way into a room from outside is HTTPS on its own subdomain, served by Caddy with a wildcard certificate. For each request Caddy asks agentroomd where the host name routes. agentroomd answers with the room's address on port 8080 only when the name belongs to a live room that has been paid for, and with a ${ui.st(404)} for any other name. A paid room whose container is not running gets a ${ui.st(502)}. Caddy strips any routing header a client sends before it asks, so a request cannot pick its own upstream, and the routing endpoint returns ${ui.st(404)} on the public API host. agentroomd itself listens on 127.0.0.1. No other port in a room is published.</p>

${ui.h2('Control and payment')}
<p>Creating a room returns a bearer token once, in the ${ui.st(201)} response. It is <code>ar_</code> followed by 48 hex characters from 24 random bytes. The server keeps only its SHA-256 hash, so a copy of the database does not give anyone control of a room. Every control call (exec, file upload, restart, delete, status) needs it.</p>
${ui.table({
    caption: 'Bearer token checks on control endpoints',
    head: ['Request', 'Response'],
    rows: [
      ['No <code>Authorization: Bearer</code> header', ui.st(401)],
      ['Token whose hash does not match the room', ui.st(403)],
      ['Token whose hash matches', 'The call runs'],
    ],
  })}
<p>Payment follows the same caution. The facilitator verifies a signed x402 payment before the room exists, and the payment is settled only after the room starts. If settlement fails, the room is removed and nothing is charged. Anyone may pay to extend a room, and paying grants no token, so a stranger can keep your room alive but cannot touch it. On the client side, the CLI reads the price from <code>/v1/pricing</code> and refuses to sign more than hours times that price. The full sequence is in ${ui.link('how-it-works')}, and the endpoints are in the ${ui.link('docs/api', 'HTTP API reference')}.</p>

${ui.h2('Data lifecycle')}
<p>A reaper runs every 30 seconds. It removes rooms whose paid time has run out, rooms that were never paid for within 5 minutes of creation, rooms over their disk limit, and any container with a room label but no live record. Removal is a forced delete of the container and its writable layer. The service has no backup or snapshot feature, so a deleted room is gone, including its files and its <code>/var/log/app.log</code>. Keep anything you need somewhere else. What lives where inside a room is in ${ui.link('docs', 'the room documentation')}.</p>

${ui.h2('Abuse')}
<p>The agent reference states the policy in one line: abuse ends the room without a refund. The firewall rules above make the common forms, such as spam and scanning internal networks, fail at the packet level before any policy is needed.</p>

${ui.h2('Reporting a vulnerability')}
<p>A security contact will be published at launch. Until then, follow ${ui.ext('https://github.com/agentroomhq', 'agentroomhq on GitHub')}, where the launch and the contact will be announced.</p>

${ui.h2('Security questions', 'questions')}
${ui.faq([
    { q: 'Can one room reach another room?', a: 'No. All rooms share the agentroom0 bridge, which is created with inter-container communication turned off, so a packet from one room to another room\'s address is not delivered. There is no direct network path between rooms.' },
    { q: 'Can a room reach the cloud metadata endpoint?', a: 'No. The host firewall rejects forwarded traffic from rooms to 169.254.0.0/16, the link-local range where cloud providers serve instance metadata and credentials. Private ranges 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16 and 100.64.0.0/10 are rejected by the same rule.' },
  ])}
`,
};
