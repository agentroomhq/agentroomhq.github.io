import { DEFINITION, GITHUB_URL, BASE_URL, PAGES, LLMS_SECTIONS, PRICE } from '../site.mjs';

export const STATUS_PARAGRAPH = `Status: pre-launch. The service is not live yet. There is no public API URL and no install command, and the CLI has no public binaries. Prices and limits below are the planned defaults in the code and may change per deployment. Launch news: ${GITHUB_URL}`;

export function llmsReference() {
  return `# agentroom

> ${DEFINITION}

${STATUS_PARAGRAPH}

What you get: a Debian 12 container with bash, python3 (pip, venv), node, npm, git and curl, a URL https://<id>.<room domain>, and a bearer token that controls the room. The token is shown once.

- Price: ${PRICE.perHour} USDC per hour (planned default). Pay with x402 (USDC on Base) or MPP (a stablecoin on Tempo). Prepay 1 to ${PRICE.maxHours} hours.
- Your app listens on port 8080 (also in $PORT). Requests to the room URL reach it over HTTPS.
- Default limits: 512 MB memory, 0.5 CPU, 5 GB disk, 512 processes. A room that writes more than its disk limit is ended.
- If /app/start.sh exists, the room runs it and restarts it 2 seconds after it exits. Output goes to /var/log/app.log.
- When the paid time runs out, the room and everything in it are deleted. Extend before then. Anyone may pay to extend a room.

The CLI, as it will ship (no public binaries yet):

    agentroom wallet                      # make or show your wallet; fund it with USDC on Base
    agentroom up ./site --hours 24        # pay, upload ./site to /app, print the URL
    agentroom deploy <id> ./site          # upload again and restart
    agentroom exec <id> -- python3 -V     # run a command
    agentroom logs <id>                   # tail /var/log/app.log
    agentroom extend <id> --hours 24      # pay to keep it longer
    agentroom rm <id>

Raw HTTP. API base: not public yet. It will be announced at ${GITHUB_URL}. Paths are relative to it.

    POST /v1/rooms?hours=N
      Paid. The first call answers 402 with two challenges; answer either one.
      - x402 v2, scheme exact: the PAYMENT-REQUIRED header. Retry with PAYMENT-SIGNATURE.
        Any x402 client does this, and so does the agentroom CLI.
      - MPP, method tempo, intent charge, push mode: the WWW-Authenticate: Payment header.
        Broadcast the transfer it asks for, then retry with Authorization: Payment <credential>.
        The transfer happens before the retry, so a failed creation is not refunded automatically.
      201 -> {"id", "url", "token", "expires_at", "app_port"}
      Keep the token. It is shown once.

    POST /v1/rooms/{id}/extend?hours=N
      Paid the same way. Anyone may pay to extend a room.

    Every call below needs Authorization: Bearer <token>.

    PUT    /v1/rooms/{id}/files?path=/app    body: a tar archive (gzip allowed), extracted at path
    POST   /v1/rooms/{id}/exec               body: {"cmd": "...", "timeout_secs": 120}  -> {"exit_code", "stdout", "stderr", "timed_out", "truncated"}
    POST   /v1/rooms/{id}/restart            restarts the container, which reruns /app/start.sh
    GET    /v1/rooms/{id}                    -> {"id", "url", "created_at", "expires_at", "running"}
    DELETE /v1/rooms/{id}

    GET /v1/pricing                          network, asset, price_per_hour_usdc, max_hours, pay_to, facilitator, memory_mb, cpus, disk_mb, app_port, mpp

Rooms cannot reach each other, the host or private networks. Outbound mail ports are blocked. Abuse ends the room without a refund.
`;
}

const mdUrl = (slug) => `${BASE_URL}/${slug ? slug + '/' : ''}index.html.md`;

export function llmsTxt(pages) {
  const bySlug = new Map(pages.map((p) => [p.slug, p]));
  let out = llmsReference();
  for (const section of LLMS_SECTIONS) {
    const items = PAGES.filter((p) => p.llms === section && bySlug.has(p.slug));
    if (!items.length) continue;
    out += `\n## ${section}\n\n`;
    for (const p of items) {
      const page = bySlug.get(p.slug);
      out += `- [${page.h1}](${mdUrl(p.slug)}): ${p.blurb}\n`;
    }
  }
  return out;
}

export function llmsFullTxt(pages, mdBySlug) {
  const bySlug = new Map(pages.map((p) => [p.slug, p]));
  let out = `# agentroom: full documentation\n\n> ${DEFINITION}\n\n${STATUS_PARAGRAPH}\n\nEvery page of ${BASE_URL} as Markdown, in site order. Each section starts with its canonical URL.\n`;
  for (const p of PAGES) {
    if (!bySlug.has(p.slug)) continue;
    out += `\n---\n\nSource: ${BASE_URL}/${p.slug ? p.slug + '/' : ''}\n\n${mdBySlug.get(p.slug).trim()}\n`;
  }
  return out;
}
