# Long Tail — Solana Token Due-Diligence Agent

A research agent for the Superteam Earn **Long Tail: AI Agents with CoinGecko Data** track. Paste one Solana token mint address for a structured due-diligence brief, or compare 2–4 mints side by side under the same rules. It builds the brief from live CoinGecko onchain data: price, FDV/market cap, top DEX pools and reserves, holder concentration, mint/freeze authority, honeypot flag, GT Score, developer holding, and 30 days of daily OHLCV. It also cross-checks the mint directly against read-only Solana mainnet-beta JSON-RPC: on-chain supply, decimals, and mint/freeze authority, with an implied FDV (CoinGecko price × on-chain supply) shown next to CoinGecko's FDV. Every metric names its source, and the full endpoint trail is shown at the bottom of the report.

It does **not** trade, connect a wallet, sign anything, move funds, or invent numbers. If the API key is missing or a field is not returned, the UI says so instead of showing sample data. If the Solana RPC check fails, the report says so and the CoinGecko report is unaffected.

## Live demo

<https://long-tail-agent-production.up.railway.app/> — try mint `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` (USDC). Health check: `/api/health`.

## Setup

Requirements: Node.js 20+ (no npm dependencies).

```bash
cp .env.example .env
# Edit .env and set COINGECKO_API_KEY to your CoinGecko Analyst key.
npm start
```

Open <http://localhost:4173>. The key is read only by the local Node server from `COINGECKO_API_KEY`; the browser never receives it. `.env` is git-ignored and only `.env.example` belongs in a repository. No Solana configuration is required: the read-only RPC check uses the public mainnet-beta endpoint by default, and `SOLANA_RPC_URL` can optionally point it at another RPC provider.

Run the offline unit tests (mock payloads, no network, no key):

```bash
npm test
```

## How CoinGecko API is used

All requests are server-side `GET` calls to the paid-plan base URL `https://pro-api.coingecko.com/api/v3` with the `x-cg-pro-api-key` header:

| Endpoint | What it drives |
| --- | --- |
| `/onchain/networks/solana/tokens/{address}?include=top_pools&include_composition=true` | Token price, FDV, market cap, supply, 24h volume/change, and the top Solana DEX pools with reserves |
| `/onchain/networks/solana/tokens/{address}/info` | Metadata, GT Score/details, holder count and distribution, mint/freeze authority, honeypot flag, developer holding |
| `/onchain/networks/solana/tokens/{address}/top_holders?holders=10` | Top holder wallets, labels, supply share and value (Analyst plan and above) |
| `/onchain/networks/solana/tokens/{address}/ohlcv/day?aggregate=1&limit=30` | 30 daily OHLCV candles from the token's most liquid pool |

Partial failures are tolerated: if one endpoint errors, the report still renders from the others and the source trail marks that endpoint as an error. If neither token data nor token info returns, the request fails openly.

The review score is a transparent rule engine over those returned fields. It breaks deductions into liquidity, holder concentration, authority & sellability, market quality, and data completeness. Every flag shows evidence, why it matters, its deduction, its CoinGecko source, and the next human check. Positive checks are listed separately, and missing fields stay “not returned” instead of becoming zero.

Holder concentration needs care on Solana: raw top-10 share can be dominated by LP or pool wallets. The report keeps raw share visible, shows the share explained by CoinGecko holder labels, and scores concentration on the effective unlabeled share. The score is a due-diligence prompt, not a safety rating or investment advice.

## How Solana is used

Solana onchain data is the product's subject. The input is a Solana mint address; every CoinGecko call is scoped to network `solana`, so pools, reserves, holders, authority flags and OHLCV all come from Solana DEX activity (for example Raydium, Orca, Meteora or PumpSwap pools as returned by the API). No wallet connection or transaction signing is required for this research workflow.

On top of that, each report (single and comparison) runs a **read-only Solana JSON-RPC check** against mainnet-beta (`https://api.mainnet-beta.solana.com` by default; override with `SOLANA_RPC_URL`). Only two read methods are called, server-side, in parallel with the CoinGecko requests:

| RPC method | What it drives |
| --- | --- |
| `getTokenSupply` | On-chain total supply (raw integer kept as a string, plus ui amount) and decimals |
| `getAccountInfo` (`jsonParsed`) | Mint account: decimals, supply, `mintAuthority`, `freezeAuthority`, token program, slot |

The report's "On-chain check" panel cross-displays these against CoinGecko: implied FDV (CoinGecko price × on-chain ui supply) versus CoinGecko FDV, on-chain supply versus CoinGecko normalized total supply (percentage difference), and whether decimals and mint/freeze authority status agree between the two sources. A `null` authority on-chain means disabled. Scoring impact is deliberately narrow: an authority enabled on-chain but not flagged by CoinGecko adds a high flag, a decimals mismatch adds a medium flag, and a supply difference above 5% adds a low flag; authorities disabled on-chain are listed as a positive check. A zero on-chain supply (as with the wrapped-SOL mint) makes implied FDV not applicable rather than $0. If the RPC endpoint errors, times out or rate-limits, the check degrades gracefully: the panel and source trail show the error, no deduction is added, and the CoinGecko report and score are unchanged. The public endpoint is rate-limited, so heavy comparison use may hit that degradation path unless `SOLANA_RPC_URL` points at a dedicated provider. No wallet is connected, nothing is signed, and no transaction is ever sent.

## Compare, history and export

- `POST /api/compare` accepts 2–4 unique Solana mint addresses and applies the same four CoinGecko endpoints, the read-only Solana RPC check and review rules to each. Partial failures are returned openly; comparison rows and CSV export include on-chain supply, decimals, authorities and implied FDV.
- The browser stores report snapshots locally only. Re-running a mint shows review-score, reserve, concentration and risk-flag changes; this is not background monitoring or server-side tracking.
- Single reports export as Markdown, JSON or print/PDF. Comparisons export as CSV or JSON.
- Online-demo preparation is documented in `docs/DEPLOYMENT.md`; no deployment has been made from this repository state.

## Screenshots

Captured from a real Wrapped SOL CoinGecko response (all four endpoints returned 200). No API key appears in the screenshots.

![Desktop report](docs/screenshots/01-desktop-report.png)

![Mobile report](docs/screenshots/02-mobile-report.png)

![Landing page](docs/screenshots/03-landing.png)

![Token comparison](docs/screenshots/04-comparison.png)

See `docs/SCREENSHOTS.md` for capture notes, `docs/SUBMISSION_DRAFT.md` for submission copy, and `docs/DEMO_VIDEO.md` plus `docs/demo-preview.mp4` for demo material.

## Attribution

Data by [CoinGecko](https://www.coingecko.com). The UI footer and source trail attribute CoinGecko wherever its data is shown, following the CoinGecko attribution guide.

## Submission checklist

- [x] Verify a live Wrapped SOL report through the secure CoinGecko connector (4/4 endpoints returned 200).
- [x] Capture desktop/mobile screenshots from real returned data and embed them above.
- [ ] Record a demo video of up to 3 minutes.
- [ ] Publish a public GitHub repository (owner confirmation required).
- [ ] Submit the live demo/repo link on Superteam Earn before **2026-12-16 07:59 Asia/Shanghai**.
