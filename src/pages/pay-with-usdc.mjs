const ADDR = '0xA11CE0000000000000000000000000000000A11C';
const MAIN_USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const TEST_USDC = '0x036CbD53842c5426634e7929541eC2318f3dCF7e';

const SESSION = `$ export AGENTROOM_API=https://api.example
$ agentroom wallet
Created a wallet at /home/you/.agentroom/wallet.key
address: ${ADDR}
balance: 0 USDC on base
$ agentroom wallet
address: ${ADDR}
balance: 2 USDC on base
$ agentroom up ./site --hours 24 --start 'python3 -m http.server 8080'
Paying 0.24 USDC on base for 24 h
Uploading 12 KB
id:  k3v9q2m7xa
url: https://k3v9q2m7xa.rooms.example`;

const STEPS = [
  {
    name: 'Create a wallet',
    text: `<p>Run <code>agentroom wallet</code>. On first use it generates an Ethereum private key and writes it, hex encoded, to <code>~/.agentroom/wallet.key</code> with file mode 600. It prints the address, asks the deployment's <code>GET /v1/pricing</code> which network it runs on, and reads your USDC balance from a public Base RPC. Set <code>AGENTROOM_API</code> or pass <code>--api</code> first, because the network comes from the deployment.</p>`,
  },
  {
    name: 'Send USDC on Base to that address',
    text: `<p>Withdraw USDC from an exchange or send it from another wallet, and pick Base as the network. USDC sent to the same address on Ethereum or any other chain will not show up in <code>agentroom wallet</code> and cannot pay for a room. Run <code>agentroom wallet</code> again to see the balance arrive. The wallet needs no ETH, because the facilitator submits the transfer and pays the gas.</p>`,
  },
  {
    name: 'Run agentroom up with --hours',
    text: `<p>Run <code>agentroom up ./site --hours N</code>, with N from 1 to 168 by default, for example <code>--hours 24</code>. Before it signs anything, the CLI reads the hourly price from <code>/v1/pricing</code> and sets a ceiling of hours times price. At 0.01 USDC per hour, the planned default, 24 hours is 0.24 USDC and the full 168 hours is 1.68 USDC.</p>`,
  },
  {
    name: 'Read what the CLI printed',
    text: `<p>The CLI prints <code>Paying 0.24 USDC on base for 24 h</code> and then pays. If the server's 402 challenge asks for more than the ceiling, nothing is signed and the command fails with an error that no payment option matched (<code>No matching payment option found</code>). If the server rejects a signed payment, the command exits with <code>payment was refused:</code> plus the reason. On success it uploads the directory and prints the room id and URL. <code>agentroom extend &lt;id&gt; --hours N</code> buys more time through the same capped flow.</p>`,
  },
];

export default {
  title: 'Pay for hosting with USDC on Base, no account needed',
  description: 'Make a wallet, fund it with USDC on Base, and the agentroom CLI signs capped x402 payments at 0.01 USDC per hour by default. Works on testnet too.',
  h1: 'Paying for hosting with USDC on Base',
  lead: 'Paying for hosting with USDC takes a wallet that holds USDC on Base. The CLI, or any x402 client, signs a payment for exactly hours times the hourly price, and the server settles it only after your room exists. There is no account to create and no card on file.',
  ogSubtitle: 'Make a wallet, fund it on Base, and let the CLI sign capped x402 payments',
  schema: { type: 'TechArticle', about: 'service' },
  related: ['pricing', 'x402', 'docs/cli'],
  body: (ui) => `
<p>This page covers the wallet. How the 402 challenge and the payment headers work is in ${ui.link('x402', 'the x402 protocol')}, and the cost math for longer rooms is on ${ui.link('pricing', 'the pricing page')}.</p>

${ui.h2('Pay for hosting with USDC in four steps')}
${ui.howto({
  name: 'Pay for an agentroom container with USDC on Base',
  description: 'Create a wallet with the agentroom CLI, fund it with USDC on Base and pay for a room under a spend cap.',
  cost: { value: '0.24', description: '24 hours at the planned default price of 0.01 USDC per hour' },
  steps: STEPS,
})}
${ui.code('console', SESSION, { title: 'terminal', note: 'as it will ship' })}
${ui.illustrative()}

${ui.h2('Which token and network')}
<p>A deployment runs on exactly one network, set by its operator, and reports it as <code>network</code> in <code>GET /v1/pricing</code>. Real rooms run on Base, test deployments on Base Sepolia, and over x402 the accepted asset is Circle's native USDC on that network. The same 402 also offers MPP, a separate protocol in which the client pays with a stablecoin on Tempo. The agentroom CLI does not use it, so this page sticks to x402.</p>
${ui.table({
  caption: 'Accepted x402 payment assets',
  head: ['Network', 'Reported as', 'USDC contract'],
  rows: [
    ['Base, chain 8453', '<code>base</code>', ui.ext(`https://basescan.org/token/${MAIN_USDC}`, `<code>${MAIN_USDC}</code>`)],
    ['Base Sepolia, chain 84532', '<code>base-sepolia</code>', ui.ext(`https://sepolia.basescan.org/token/${TEST_USDC}`, `<code>${TEST_USDC}</code>`)],
  ],
})}
<p>Over x402, bridged USDbC, USDT, ETH and USDC on any other chain are not accepted. The 402 challenge names one asset contract, and the facilitator rejects a signature for anything else.</p>

${ui.h2('What your wallet signs')}
<p>The signature is an ${ui.ext('https://eips.ethereum.org/EIPS/eip-3009', 'EIP-3009')} <code>transferWithAuthorization</code>, signed as EIP-712 typed data. It authorizes one transfer with these fields and nothing more:</p>
${ui.dl([
  ['from', 'your wallet address'],
  ['to', 'the deployment\'s pay-to address, also in <code>/v1/pricing</code>'],
  ['value', '<code>240000</code> base units for 24 hours (USDC has 6 decimals)'],
  ['validAfter', 'start of a short validity window'],
  ['validBefore', 'end of that window'],
  ['nonce', 'random 32 bytes, usable once'],
], { title: 'Authorization, 24 h example', foot: 'Amount at 0.01 USDC per hour, the planned default.' })}
<p>Signing moves no money. agentroomd hands the signature to a facilitator, which checks it against your balance before any container exists. The facilitator submits it on chain only after the room is running, and if that settlement fails the room is removed and nothing is charged. The signature cannot be replayed for a second transfer or rewritten to a different amount or recipient. The full order of events is in ${ui.link('how-it-works', 'how a room is created and paid for')}.</p>

${ui.h2('Keeping the key safe')}
${ui.callout('warn', 'wallet.key is a hot key', 'The file holds the private key in plain hex. Anyone who can read it can spend every token in the wallet, and there is no recovery if you lose it.')}
<p>Keep a small balance and top it up. A week of one room at the planned default costs 1.68 USDC, so a wallet holding a few dollars covers a lot of rooms.</p>
<p>The CLI's ceiling applies to each payment. Across many payments the only limit is the balance, so the balance is the budget. When you hand payment to agents, give each one its own wallet funded with what it may spend. The CLI keeps its files under <code>$HOME/.agentroom</code>, so a separate <code>HOME</code> per agent gives each one its own key and its own <code>rooms.json</code>. ${ui.link('ai-agent-hosting', 'Hosting for AI agents')} covers the rest of that setup, including where the room token goes.</p>

${ui.h2('Testing on Base Sepolia')}
<p>Test deployments run on Base Sepolia, where <code>/v1/pricing</code> reports <code>base-sepolia</code> and <code>agentroom wallet</code> shows a balance like <code>5 USDC on base-sepolia</code>. Get test USDC from the ${ui.ext('https://faucet.circle.com', 'Circle faucet')}: choose Base Sepolia and paste the address the CLI printed. Every command behaves the same as on mainnet. The ${ui.link('docs/cli')} lists every flag.</p>

${ui.h2('Records and receipts')}
<p>Each payment is one USDC transfer on Base from your address to the deployment's pay-to address, so your wallet's history on a block explorer such as ${ui.ext('https://basescan.org', 'Basescan')} is the ledger. The successful response also carries a <code>PAYMENT-RESPONSE</code> header: base64 JSON with the settlement result, including the transaction hash, the payer and the network. The CLI does not print it, so look up your address on the explorer instead. No invoices are issued, and there is no account to send them to.</p>

${ui.h2('Questions about paying with USDC', 'questions')}
${ui.faq([
  { q: 'Can I pay with another token or chain?', a: 'Over x402, each deployment accepts native USDC on one network, Base for real rooms or Base Sepolia for testing. USDT, ETH, bridged USDbC and USDC on other chains are refused when the facilitator verifies the signature, before any room is created. The same 402 also carries an MPP challenge for a stablecoin on Tempo, which an MPP client can pay instead. The agentroom CLI pays only over x402.' },
  { q: 'How do I get test USDC?', a: 'Open faucet.circle.com, pick Base Sepolia and paste the address that agentroom wallet printed. The tokens arrive in the same wallet the CLI uses, and agentroom wallet shows the new balance against a test deployment.' },
  { q: 'Does the wallet need ETH for gas?', a: 'No. The wallet only signs an EIP-3009 authorization. The facilitator submits that authorization as a transaction and pays the gas, so a wallet holding nothing but USDC on Base can pay for rooms.' },
])}
`,
};
