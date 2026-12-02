import crypto from 'node:crypto';
export const BASE_URL = 'https://agentroomhq.github.io';
export const SITE_NAME = 'agentroom';
export const GITHUB_URL = 'https://github.com/agentroomhq';
export const INDEXNOW_KEY = '7156ebed6a755a1e55300f57bb3ec9a6';
export const LAUNCH_DATE = '2026-12-02';
export const THEME = { dark: '#08090B', light: '#FAF9F6' };

export const DEFINITION =
  'agentroom gives an AI agent a Debian container with a public HTTPS URL. The agent pays over x402 (USDC on Base) or MPP (a stablecoin on Tempo) and gets the room in one request, with no account, API key or dashboard.';

export const STATUS_TEXT =
  'agentroom is not live yet, so there is no install command and no public API URL.';

export const ILLUSTRATIVE = 'Illustrative. The service is not live yet.';

export const PRICE = { perHour: '0.01', units: 10000, maxHours: 168, currency: 'USDC' };

export const PAGES = [
  { slug: '', label: 'Home', group: 'Product', anchor: 'agentroom home', llms: 'Optional', blurb: 'The overview: a Debian container with a URL, bought over HTTP.' },
  { slug: 'how-it-works', label: 'How it works', group: 'Product', anchor: 'how a room is created and paid for', llms: 'Docs', feed: true, blurb: 'One request followed from the first 402 to a running container.' },
  { slug: 'pricing', label: 'Pricing', group: 'Product', anchor: 'per-hour pricing', llms: 'Docs', blurb: '0.01 USDC an hour at the planned default, prepaid up to a week.' },
  { slug: 'pay-with-usdc', label: 'Pay with USDC', group: 'Product', anchor: 'paying with USDC on Base', llms: 'Docs', feed: true, blurb: 'Fund a wallet on Base and let the CLI sign capped payments.' },
  { slug: 'security', label: 'Security', group: 'Product', anchor: 'how rooms are isolated', llms: 'Docs', feed: true, blurb: 'gVisor, a bridge with inter-room traffic off, and egress firewall rules.' },
  { slug: 'faq', label: 'FAQ', group: 'Product', anchor: 'FAQ', llms: 'Optional', blurb: 'Short answers on launch status, payment, limits and control.' },
  { slug: 'docs', label: 'Docs', side: 'Inside a room', group: 'Docs', anchor: 'inside a room', llms: 'Docs', feed: true, blurb: 'Ports, start.sh, logs and limits inside a room.' },
  { slug: 'docs/cli', label: 'CLI reference', group: 'Docs', anchor: 'CLI reference', llms: 'Docs', feed: true, blurb: 'Every agentroom command, its flags and what it prints.' },
  { slug: 'docs/api', label: 'HTTP API reference', group: 'Docs', anchor: 'HTTP API reference', llms: 'Docs', feed: true, blurb: 'Each endpoint with its request, response and errors.' },
  { slug: 'for-agents', label: 'For agents', group: 'Docs', anchor: 'llms.txt and Markdown docs', llms: 'Docs', feed: true, blurb: 'Where an agent should start reading: llms.txt and Markdown twins.' },
  { slug: 'x402', label: 'What is x402', group: 'Learn', anchor: 'what x402 is', llms: 'Explainers', feed: true, blurb: 'The HTTP payment protocol rooms are bought with.' },
  { slug: 'http-402', label: 'HTTP 402 Payment Required', group: 'Learn', anchor: 'HTTP 402 Payment Required', llms: 'Explainers', feed: true, blurb: 'A status code reserved for decades that x402 finally put to work.' },
  { slug: 'ai-agent-hosting', label: 'Hosting for AI agents', group: 'Use cases', anchor: 'hosting for AI agents', llms: 'Use cases', feed: true, blurb: 'An agent with a wallet buys a server and hands back a URL.' },
  { slug: 'agent-sandbox', label: 'Agent code sandbox', group: 'Use cases', anchor: 'code sandbox for agents', llms: 'Use cases', feed: true, blurb: 'Run generated code in a gVisor container, then delete it.' },
  { slug: 'preview-environments', label: 'Preview environments', group: 'Use cases', anchor: 'preview environments', llms: 'Use cases', feed: true, blurb: 'A branch on a public HTTPS URL that deletes itself on schedule.' },
  { slug: 'bot-hosting', label: 'Bots and long-running jobs', group: 'Use cases', anchor: 'bots and long-running jobs', llms: 'Use cases', feed: true, blurb: 'start.sh restarts on exit, so a bot stays up while it is paid for.' },
];

export const NAV = [
  { slug: 'how-it-works', label: 'How it works' },
  { slug: 'pricing', label: 'Pricing' },
  { slug: 'docs', label: 'Docs' },
  { slug: 'x402', label: 'x402' },
  { label: 'Use cases', children: ['ai-agent-hosting', 'agent-sandbox', 'preview-environments', 'bot-hosting'] },
  { slug: 'for-agents', label: 'For agents' },
];

export const FOOTER_GROUPS = ['Product', 'Docs', 'Learn', 'Use cases'];
export const LLMS_SECTIONS = ['Docs', 'Explainers', 'Use cases', 'Optional'];

export const SITE_HOST = new URL(BASE_URL).host;

export const ALLOWED_HOSTS = [
  SITE_HOST, 'github.com', 'mpp.dev', 'rooms.example', 'api.example',
  'x402.org', 'www.x402.org', 'rfc-editor.org', 'www.rfc-editor.org', 'developer.mozilla.org', 'datatracker.ietf.org',
  'llmstxt.org', 'gvisor.dev', 'faucet.circle.com', 'base.org', 'docs.base.org', 'www.circle.com',
  'schema.org', 'www.w3.org', 'www.sitemaps.org', 'eips.ethereum.org', 'chainagnostic.org', 'standards.chainagnostic.org', 'basescan.org', 'sepolia.basescan.org',
  'docs.docker.com', 'caddyserver.com', 'www.iana.org', 'httpwg.org', 'www.indexnow.org',
];

export const pageUrl = (slug) => `${BASE_URL}/${slug ? slug + '/' : ''}`;
export const pagePath = (slug) => `/${slug ? slug + '/' : ''}`;
export const ogName = (slug) => (slug ? slug.replace(/\//g, '-') : 'home');
export const ogKey = ({ title, sub, urlPath }) => crypto.createHash('sha256').update(`${title}\n${sub}\n${urlPath}`).digest('hex');
export const findPage = (slug) => PAGES.find((p) => p.slug === slug);
