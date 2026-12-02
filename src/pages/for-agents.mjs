import { BASE_URL as SITE } from '../site.mjs';

export default {
  title: 'agentroom for AI agents: llms.txt and Markdown docs',
  description: 'Where an AI agent should read about agentroom: /llms.txt, /llms-full.txt, a Markdown copy of every page, and the llms.txt each agentroom API serves at its root.',
  h1: 'For AI agents: llms.txt and machine-readable docs',
  lead: 'Point an agent at <a href="/llms.txt"><code>/llms.txt</code></a>. It holds the agent reference and lists every page on this site as Markdown, each with a one-line summary. <a href="/llms-full.txt"><code>/llms-full.txt</code></a> puts every page in one file. Once the service is live, the API root serves its own llms.txt with the live price, network and maximum hours.',
  ogSubtitle: 'Start at /llms.txt. Every page has a Markdown twin, and every crawler is allowed.',
  schema: { type: 'TechArticle', about: 'service', proficiencyLevel: 'Expert' },
  related: ['docs/api', 'ai-agent-hosting', 'x402'],
  body: (ui) => `
${ui.h2('What llms.txt is')}
<p>llms.txt is a proposal published at ${ui.ext('https://llmstxt.org/', 'llmstxt.org')} for a Markdown file at <code>/llms.txt</code> that gives an agent brief background, some guidance and links to more detailed Markdown files. It sits next to robots.txt and sitemap.xml but does a different job. robots.txt says what a crawler may fetch. llms.txt is read on demand, when an agent needs to understand a site while it helps someone.</p>
<p>The spec fixes the order of the parts:</p>
<ol>
<li>An H1 with the name of the project or site. This is the only required part.</li>
<li>A blockquote with a short summary that the rest of the file depends on.</li>
<li>Optional paragraphs, lists or code blocks with more detail. H1 and H2 are reserved, so subheadings start at H3.</li>
<li>Sections under H2 headings, each a list of links written as <code>[name](url)</code>, optionally followed by a colon and a note.</li>
</ol>
<p>The same page proposes a clean Markdown version of any page an agent might need, at the page's own URL with <code>.md</code> appended, and a <code>&lt;link rel="alternate" type="text/markdown"&gt;</code> in the HTML that points to it. It also suggests a <code>&lt;link rel="describedby"&gt;</code> that points from each page to the llms.txt covering it. This site does all three.</p>

${ui.h2('Machine-readable files on this site')}
${ui.table({
  caption: 'Machine-readable files an agent can fetch from this site',
  head: ['File', 'What it holds', 'Fetch it when'],
  cls: 'api',
  rows: [
    ['/llms.txt', 'The agent reference, then a link to the Markdown copy of every page with a one-line summary', 'Always, first'],
    ['/llms-full.txt', 'Every page as Markdown in site order, each section headed by its canonical URL', 'You want the whole site in one request'],
    ['/&lt;page&gt;/index.html.md', 'One page as Markdown, with code fenced and tables as GFM', 'You need one page and its exact wording'],
    ['/sitemap.xml', 'Every indexable HTML URL with its <code>lastmod</code> date', 'You are checking what changed since a date'],
    ['/feed.xml', 'An Atom feed of the docs, explainer and use case pages with their updated dates', 'You want to notice new or changed pages'],
    ['/robots.txt', 'Crawler rules. Everything is allowed', 'Your crawler checks before fetching'],
  ],
})}
<p>llms-full.txt is not part of the llmstxt.org spec. It is the same Markdown the twins contain, joined, for an agent that would rather make one fetch than twenty. A page URL ends in a slash, so its twin is that URL plus <code>index.html.md</code>. This page's twin is <a href="/for-agents/index.html.md"><code>/for-agents/index.html.md</code></a>.</p>
${ui.code('bash', `$ curl -s ${SITE}/llms.txt
$ curl -s ${SITE}/for-agents/index.html.md`, { title: 'bash' })}

${ui.h2('The llms.txt the agentroom API serves')}
<p>The agentroom server carries its own reference, a plain text file compiled into the binary. At startup it fills five placeholders from the deployment's configuration and serves the result as <code>text/plain</code> at both <code>GET /</code> and <code>GET /llms.txt</code>. An agent that knows only the API URL can read the price and every route in one request, and the numbers match the deployment it is talking to.</p>
${ui.table({
  caption: 'Placeholders the server fills in its llms.txt',
  head: ['Placeholder', 'Filled with', 'Planned default'],
  cls: 'api',
  rows: [
    ['{PRICE}', 'Price per hour', '0.01 USDC per hour, the planned default'],
    ['{NETWORK}', 'The chain the deployment accepts', 'Base, or Base Sepolia for testing'],
    ['{MAX_HOURS}', 'Longest prepay', '168 hours by default'],
    ['{DOMAIN}', 'The domain room URLs live under', 'Not public yet'],
    ['{API}', "The server's own public URL", 'Not public yet'],
  ],
})}
${ui.code('http', `GET /llms.txt
Host: api.example
-> 200 OK
   Content-Type: text/plain; charset=utf-8

# agentroom

A Linux container with a public HTTPS URL, paid by the hour from a wallet.`, { title: 'http', note: 'illustrative' })}
${ui.illustrative()}
<p>The reference at the top of this site's llms.txt follows the one the API serves, with the planned defaults written in and the API base marked as not public. The API's copy fills in the price, network, maximum hours and room domain of its deployment. The API's template does not include room limits, and this site's copy lists only the defaults, so read the values in force from <code>GET /v1/pricing</code>. When this site and a running API disagree, believe the API, and believe <code>GET /v1/pricing</code> over either file. The ${ui.link('docs/api', 'HTTP API reference')} lists what that endpoint returns, and ${ui.link('pricing', 'the pricing page')} explains how the hourly rate is set per deployment.</p>

${ui.h2('A prompt line for agent builders')}
<p>An agent with a funded wallet and an x402 client needs one instruction to host something:</p>
${ui.code('text', 'To host something, read https://api.example/llms.txt and follow it.\nSpend at most 0.50 USDC.\nSave the room token.', { title: 'system prompt', note: 'illustrative' })}
<p>Replace <code>api.example</code> with the real API URL once it is announced. Some notes on the two limits in that line:</p>
<ul>
<li>A budget in USDC is easier to audit than a budget in hours. At the planned default, 24 hours costs 0.24 USDC and 0.50 USDC buys 50 hours. The CLI computes its own spend cap from <code>/v1/pricing</code> and never pays more than hours times price, so the prompt cap is a second limit on top of that one.</li>
<li>The room token comes back once, in the create response, and the server stores only a hash of it. Tell the agent where to write it. Without the token an agent can still pay to extend the room, since anyone may, but it cannot upload files, run commands or delete the room.</li>
<li>Give the agent a wallet that holds only what you are willing to let it spend. ${ui.link('x402', 'How x402 payments work')} covers what the client signs.</li>
</ul>
<p>The guide to ${ui.link('ai-agent-hosting', 'hosting an AI agent can buy on its own')} walks through the same flow from the agent's side.</p>

${ui.h2('AI crawler policy')}
<p>Every crawler is allowed on every page. <a href="/robots.txt">robots.txt</a> opens with <code>User-agent: *</code> and <code>Allow: /</code>, then repeats an explicit allow group for 20 named agents. Among them are GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, Claude-User, PerplexityBot, Google-Extended, Applebot-Extended and CCBot. The named groups say nothing the wildcard does not, which is the point: a parser that only looks for its own user agent reaches the same answer. No page sits behind a login or a cookie banner.</p>
${ui.code('text', `User-agent: *
Allow: /

User-agent: GPTBot
Allow: /

User-agent: ClaudeBot
Allow: /

Sitemap: ${SITE}/sitemap.xml`, { title: 'robots.txt (excerpt)' })}

${ui.h2('How these pages are written for machines')}
${ui.h3('Stable URLs')}
<p>Every page is a lowercase path ending in a slash, with a canonical link, an entry in the sitemap and a Markdown twin one suffix away. Headings carry fixed ids, so a link such as <code>/docs/api/#authentication</code> keeps working when the text around it changes.</p>
${ui.h3('No JavaScript required')}
<p>All the text is in the HTML the server sends. Scripts add a theme switch and copy buttons, and nothing you need to read depends on them. Each page also ships one JSON-LD graph describing the page, its breadcrumb and the service, plus an FAQPage node built from the visible questions where a page has them.</p>
${ui.h3('Numbers in tables')}
<p>Prices, default limits, status codes and endpoints sit in real tables with header cells, which the Markdown twins turn into GFM tables. An agent can read a row without parsing a sentence.</p>
${ui.h3('One name for each thing')}
<p>A room, its id and its token are called that on every page. Ids follow the real format, 10 characters of <code>[a-z0-9]</code>. The price is always written as 0.01 USDC per hour, the planned default. Example hosts are <code>api.example</code> and <code>rooms.example</code>, names that ${ui.ext('https://www.rfc-editor.org/rfc/rfc2606.html', 'RFC 2606')} reserves for documentation, so an agent that copies an example by mistake gets a DNS failure instead of paying someone. The ${ui.link('security', 'isolation and limits page')} uses the same terms for what a room can reach.</p>

${ui.h2('Questions about agent docs', 'questions')}
${ui.faq([
  {
    q: 'Does agentroom block AI crawlers?',
    a: 'No. robots.txt allows every user agent on every path and names 20 AI and search crawlers individually with the same Allow rule, including GPTBot, ClaudeBot, PerplexityBot, Google-Extended and CCBot.',
  },
  {
    q: 'Which file should an agent read first?',
    a: 'Before launch, /llms.txt on this site. After launch, the llms.txt at the root of the agentroom API, because it fills in the price, network, maximum hours and room domain of the deployment the agent will pay. The room limits come from GET /v1/pricing.',
  },
  {
    q: 'Is the Markdown copy the same as the HTML page?',
    a: 'Yes. Each twin is generated from the same HTML at build time. Diagrams and interactive widgets are left out, and every diagram on the site is followed by a text version that the twin keeps.',
  },
])}
`,
};
