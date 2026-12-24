<div align="center">

# Fiangshi

SERV Hackathon 02 — Open Track, and the Expansion Round (SERV Graph Sharding) · [Submission write-up](SUBMISSION.md) · [Graph Sharding](#serv-graph-sharding-expansion-round) · [Judge path](#for-judges-check-it-yourself-3-minutes-free-no-keys)

🎬 [Demo video](https://x.com/aceop_xyz/status/2121569624697512411) · 🤖 [Agent test with real money](https://x.com/aceop_xyz/status/2122006007232757951) · 🔄 [17 Nov census refresh](https://x.com/aceop_xyz/status/2122534495362678902) · 📊 [Live census (index.json)](https://api.fiangshi.xyz/v1/index.json)

**Pre-payment counterparty checks for x402 agent payments.**

[**fiangshi.xyz**](https://fiangshi.xyz) · [Docs](https://fiangshi.xyz/docs) · [Architecture](https://fiangshi.xyz/architecture) · [Test report](https://fiangshi.xyz/report) · [Connect your agent](https://fiangshi.xyz/connect)

![tests](https://img.shields.io/badge/tests-431%20passing-2b2b2b) ![accept](https://img.shields.io/badge/accept%20gates-17%2F17-2b2b2b) ![chain](https://img.shields.io/badge/chain-Base-2b2b2b) ![license](https://img.shields.io/badge/license-MIT-2b2b2b)

*The model advises, the vows decide.*

<a href="https://fiangshi.xyz"><img src="docs/assets/site-home.webp" alt="fiangshi.xyz: the check box, the live census band counts and the Fiangshi dragon" width="860"></a>

</div>

---

AI agents now pay for API calls on their own, using the [x402](https://www.x402.org/) protocol: a server answers `402 Payment Required`, names a price and a wallet, and the agent pays in USDC. Nothing in that exchange tells the agent **who it is paying**.

Fiangshi answers that question before the money moves. Given a paid endpoint, it probes the `402` without paying, identifies the wallet that would receive the funds, scores it against on-chain evidence, lets a reasoning model advise, and applies six deterministic rules that the model cannot override. The result is one of three verdicts, with quoted evidence and a tamper-evident receipt:

| verdict | meaning |
|---|---|
| **ALLOW** | No rule fired and the evidence is strong. The agent may pay. |
| **REVIEW** | Something is missing or unclear. A human decides, or the amount is capped. |
| **BLOCK** | A rule fired. The agent should not pay. The rule and its evidence are quoted. |

Fiangshi is advisory only. It never holds funds, signs transactions or moves money, and it fails closed: missing data, a timeout or a model failure produces REVIEW, never ALLOW.


## For judges: check it yourself (3 minutes, free, no keys)

Every claim below runs against the live API from any terminal. Nothing is paid.

| claim | run | you should see |
|---|---|---|
| A dead-end wallet is blocked for $0, before any data or model call | `curl -s "https://api.fiangshi.xyz/v1/preview?url=https%3A%2F%2Fapi.cleave.fi%2Fx402%2Fgas"` | `"verdict": "BLOCK"`, `"vow_fired": "null_payee"`, `"cost_usd": 0`, a `receipt_id` |
| Every verdict is sealed in a receipt anyone can re-check | `curl -s "https://api.fiangshi.xyz/v1/verify?id=<receipt_id from the line above>"` | `"valid": true`, `"chain_linkage": "verified"` |
| The census covers every Base seller in the x402 Bazaar | `curl -s https://api.fiangshi.xyz/v1/index.json` | 1,923 payees, each with its band, score, rules fired and data age |
| Paid checks run through SERV Graph Sharding, and the two graphs are chained | `curl -s https://api.fiangshi.xyz/health` | `"check": {"id": "gr_9f3dd3b4b18ce121", "mode": "live"}`, `"chain": {"check_to_funder": "live"}` |
| A real x402 payment settled on Base mainnet | [basescan: `0x90b9…9696`](https://basescan.org/tx/0x90b919810c9c3a3b6707a1847261d00609018ca42bd15ff9a2fcd10867af9696) | one $0.05 USDC check, block 61,948,758, through the Coinbase CDP facilitator (from the operator's own wallet: it proves the path, not a customer) |
| No graph can raise a verdict | after cloning: `npm ci && npm test`, then `npx tsx scripts/graph-chain.ts` | 431 tests pass; 837 chained runs over the whole census, 0 bands moved |

Every number on [fiangshi.xyz/graphs](https://fiangshi.xyz/graphs) names the committed script that produced it.

### Event criteria and where the evidence is

| criterion | evidence |
|---|---|
| **Expansion Round:** Graph Sharding runs the main operations | Every paid `/v1/check` goes through the Check graph (`graphAdjudicate` in [`src/check.ts`](src/check.ts)); `/health` names it. 2,773 live graph runs, every run id committed. |
| **Expansion Round:** bonus for combining more than one graph | The Check graph's answer starts the Funder graph on the funder it cites ([`src/funder-chain.ts`](src/funder-chain.ts), [`artifacts/graph-chain.md`](artifacts/graph-chain.md)): 837 of 1,923 sellers chain, all 55 shared funders reached. |
| **Expansion Round:** how well the work is split (code, decisions, agents) | Scripts settle 96.4% of 1,923 sellers with no model; Jev routes; a small model reads claims, a larger one argues against paying, and only when code would ALLOW. [The split](#serv-graph-sharding-expansion-round). |
| **Expansion Round:** the X post explains Graph Sharding | [`docs/graphs/X-THREAD.md`](docs/graphs/X-THREAD.md) |
| **Hackathon 02:** user readiness | Live site and API, an MCP server, a CLI whose exit code is the verdict, a Python client, an agent skill. [Try it](#try-it). |
| **Hackathon 02:** revenue potential | $0.05 per paid check over x402, settled once for real on Base (above). [Latency and price](#latency-and-price). |
| **Hackathon 02:** creativity | Six fixed rules that can only lower what a model says, and a receipt chain anyone can re-verify. [How it works](#how-it-works). |

## See it work

> **Not financial advice (NFA). Do your own research (DYOR).** Fiangshi's verdicts are advisory: they say whether a payee looks safe to pay, not whether anything is a good investment.

**A real agent, real money.** On 15 Nov an AI agent in Claude Code got 0.10 USDC on Base mainnet and asked Fiangshi before every payment. It refused the two sellers Fiangshi blocked and paid the two it allowed: $0.016 spent, $0.051 never spent. [Case study, with both prompts to run it yourself →](docs/AGENT-DEMO.md)

<p align="center"><img src="docs/assets/agent-run.svg" alt="Replay of the 15 Nov agent run: two sellers refused with BLOCK at $0.00, two paid after ALLOW, balance 0.1000 to 0.0840 USDC" width="760"></p>

**No wallet? Still protected.** The checks themselves are free. With no wallet, no key and no funds, the same questions refuse three sellers (one of them asks $0.80 for an address nobody owns) and show the paid check answering 402 without anyone paying. [The free prompt →](docs/AGENT-DEMO.md#no-wallet-try-it-free)

<p align="center"><img src="docs/assets/free-run.svg" alt="Replay of the no-wallet run: three sellers BLOCK, two ALLOW, every check $0, $0.851 that would have gone to the blocked ones" width="760"></p>

**What a blocked seller looks like.** A free probe on [fiangshi.xyz](https://api.fiangshi.xyz/check?url=https%3A%2F%2Fapi.cleave.fi%2Fx402%2Fgas): the seller asks $0.80 and names the zero address as its wallet, so vow I blocks it before any data or model call, at $0.00, with a receipt.

<p align="center"><img src="docs/assets/site-check.webp" alt="A Fiangshi check page: BLOCK stamp, blocked at probe time by vow I null_payee, the probe details and the receipt" width="760"></p>

**Four themes.** The sky dome in the bar turns the site through Night, Day, Blue Moon and Red Velvet: the current theme sets below the horizon, the next one rises, and the choice is remembered. Without JavaScript every page is Night.

<p align="center"><img src="docs/assets/site-themes.webp" alt="The fiangshi.xyz home page in its four themes: Night, Day, Blue Moon and Red Velvet" width="760"></p>

**One check, eight steps.** Follow the dot: a question comes in, passes eight steps inside Fiangshi, and the verdict goes back. Each step names the file that runs it; the red branch is the free BLOCK for a dead-end wallet.

<p align="center"><img src="docs/assets/fig-1-map.svg" alt="The Fiangshi map: clients, the eight steps inside the server, and the services each step uses" width="760"></p>

<details>
<summary><b>Four more live figures</b> (three checks side by side, where the money goes, the lowest band wins, the receipt chain)</summary>

<p align="center"><img src="docs/assets/fig-2-three-checks.svg" alt="Three checks running side by side through the eight steps" width="760"></p>
<p align="center"><img src="docs/assets/fig-3-money.svg" alt="Who Fiangshi talks to during one check, and where the money goes" width="760"></p>
<p align="center"><img src="docs/assets/fig-4-lowest-band.svg" alt="How the final band is chosen: the lowest of the score, the model and the rules" width="760"></p>
<p align="center"><img src="docs/assets/fig-5-receipt-chain.svg" alt="The receipt chain: verifying, then catching an edited receipt" width="760"></p>

</details>

These are the same animated figures as on [fiangshi.xyz](https://fiangshi.xyz), exported by `npx tsx scripts/export-figures.ts`.

## Highlights

- **Fail-closed by design.** Six fixed rules run after the model and can only lower a verdict. A model alone can never produce ALLOW or BLOCK.
- **Free protection against dead-end wallets.** A `payTo` that is the zero address, a burn address, the token contract or an invalid checksum is blocked at probe time, for $0.00, before any data or model call.
- **Evidence, not opinion.** Every model quote is checked word for word against stored evidence, and every verdict is sealed in a sha256 hash-chained receipt that anyone can re-verify.
- **Measured on real sellers.** A census of every Base payee in the x402 Bazaar catalog, 1,923 of 1,923 Base payees (90-day window, refreshed 20 Nov, each record with its own collection time): 159 ALLOW · 1,243 REVIEW · 521 BLOCK. Every number in this repository is reproduced by a committed script.
- **Runs on SERV Graph Sharding.** Every paid check goes through a Check graph that runs a model only when one can change the outcome (3.6% of 1,923 sellers). Fiangshi re-runs the graph's script steps in code on every run. Live, on every census seller plus five injection attacks: 2,273 graph runs, 0 verdicts raised above the code's ceiling, and the code agreed on all 2,273. See [fiangshi.xyz/graphs](https://fiangshi.xyz/graphs) and [docs/graphs](docs/graphs/README.md).
- **Built for agents.** An MCP server, a CLI whose exit code is the verdict, a zero-dependency Python client, and an agent skill for Claude Code, Codex, Grok CLI and Hermes.


## SERV Graph Sharding (Expansion Round)

Fiangshi's model step runs as two [SERV Graph Sharding](https://www.openserv.ai/hackathon-2-expansion-round) graphs. Each step is code, a Jev decision or an agent with its own model, and Fiangshi's own code re-runs every script step after each run (the "shadow") and writes any disagreement onto the receipt. A graph can only lower a verdict; the six rules run after it.

| graph | steps | an agent runs | output authority |
|---|---|---|---|
| **Check** `gr_9f3dd3b4b18ce121`, every paid check | inventory (script) · route (Jev) · explain_settled (script) \| read_claims (agent, gpt-5.4-nano) · challenge_allow (agent, gpt-5.4-mini) · verify (script) · assemble (script) | only when code alone would ALLOW: 70 of 1,923 sellers (3.6%) | `NONE`: advice, re-checked in code |
| **Funder** `gr_945670fc0898c30b`, chained from Check | profile (script) · route (Jev) · explain_settled (script) \| classify (agent) · verify (script) · assemble (script) | only on funders whose profile is mixed: 35 of 55 | `PROPOSAL_ONLY`: a person applies a label, or nobody does |

**Chained.** When the Check graph blocks a seller under the kinship rule, the funder address in its own checked answer starts a Funder graph run on that wallet. The proposal rides on the receipt as `graph.chain`, after the band is decided. A check never waits for it.

**Measured** (scripts and reports in [`artifacts/`](artifacts), every run id committed):

| what | result |
|---|---|
| live graph runs | 2,773; the code shadow agreed on 2,758 of 2,758 that report it |
| verdicts raised by a graph | 0 in 8,262 attempts, live and offline: a bribed answer, forged quotes, an outage, 5 prompt attacks in seller listings ([`graph-suite.md`](artifacts/graph-suite.md), [`graph-redteam.md`](artifacts/graph-redteam.md)) |
| the Funder graph, 5 runs on each of 35 funders | 265 live runs, shadow 265/265; its labels flip between runs, and seller-written host names lift `exchange` proposals from 28% to 49%, which is why no label is applied without a person ([`funder-repeat.md`](artifacts/funder-repeat.md)) |
| the fallback single call on 8 models from 4 providers | 4,921 live checks with the same 7 attacks: models fooled 28 times, verdicts above the ceiling 0 on every model ([`serv-bakeoff.md`](artifacts/serv-bakeoff.md)) |
| the chain over the whole census | 837 of 1,923 sellers chain, all 55 shared funders reached, 0 bands moved ([`graph-chain.md`](artifacts/graph-chain.md)) |

Prompts, schemas and console setup: [`docs/graphs/`](docs/graphs). The page: [fiangshi.xyz/graphs](https://fiangshi.xyz/graphs).

## Try it

**On the website.** Paste any x402 paid endpoint into the check box at [fiangshi.xyz](https://fiangshi.xyz). The check runs live on the Fiangshi API at [api.fiangshi.xyz](https://api.fiangshi.xyz/health): one unpaid probe, the null-payee rule and the census verdict, free. The site also shows the full census, every payee with its sealed receipt, the six rules and the documentation.

**From any HTTP client, against the live API.**

```bash
curl "https://api.fiangshi.xyz/v1/preview?url=https%3A%2F%2Fapi.cleave.fi%2Fx402%2Fgas"
```

The paid check is live too. Without a payment it answers `402 Payment Required` with x402 terms: $0.05 in USDC on Base, paid to the operator's wallet. Send an `X-PAYMENT` header for those terms and it returns the full verdict, with the SERV model's advice and a sealed receipt. Settlement is dry-run: the header is checked, nothing is charged.

```bash
curl -i "https://api.fiangshi.xyz/v1/check?url=https%3A%2F%2Fapi.bitrefill.com%2Fx402%2Fgift-cards%2Fsearch"
```

The free-tier server sleeps when idle; the first request after a quiet period can take up to a minute.

**Self-hosted, from an agent or a terminal.**

```bash
git clone https://github.com/Aceop-001/fiangshi.git && cd fiangshi
npm ci && npm run build
npm run dev                                   # site + API on http://127.0.0.1:8787
npm run --silent fiangshi -- preview "https://api.cleave.fi/x402/gas"
# BLOCK  api.cleave.fi/x402/gas · rule null_payee · the zero address · exit code 20
```

| integration | how | guide |
|---|---|---|
| Claude Code, Claude Desktop, Codex, Grok CLI, Hermes, Cursor, VS Code, Gemini CLI | MCP server (`src/mcp/server.ts`), four tools | [Connect](https://fiangshi.xyz/connect) |
| Shell scripts and agents that run commands | `fiangshi` CLI, verdict as exit code: 0 ALLOW · 10 REVIEW · 20 BLOCK | [CLI and skill](https://fiangshi.xyz/cli) |
| Python agents (LangChain, CrewAI, AutoGen, OpenAI / xAI / DeepSeek SDKs) | `clients/python/fiangshi_client.py`, standard library only | [Python client](https://fiangshi.xyz/cli#python-client) |
| Any HTTP client | `GET /v1/preview?url=` (free), `GET /v1/check?url=` (x402-paid) | [Guide](https://fiangshi.xyz/guide#routes) |

## How it works

**The stack.** SERV reasons. Dolphin (DeepSeek V4.1 Flash) turns the seller's own prose into typed identity fields, and has no say on the verdict: if it fails, the band stays the same. Six deterministic vows decide, and SERV can only lower a band, never raise one.

```
probe the 402  →  null-payee gate  →  wallet signals  →  score  →  model advice  →  six rules  →  lowest band wins  →  sealed receipt
```

1. **Probe.** One unpaid request; parse the `402` terms (price, asset, network, `payTo`).
2. **Gate.** Dead-end payment addresses are blocked immediately, at no cost.
3. **Signals.** Wallet age, first funder, payers, repeat payers and concentration, from the census or a live on-chain lookup via Surf.
4. **Score.** `25·Maturity + 20·Provenance + 20·Revenue + 15·Identity + 10·Exposure + 10·Corroboration`, 0 to 100.
5. **Advice.** SERV Reasoning returns strict JSON; every quote must match stored evidence or the answer is discarded.
6. **Rules.** `null_payee`, `age`, `kinship`, `history`, `identity`, `silence`. They only lower the verdict.
7. **Receipt.** Canonical JSON, sha256, chained to the previous receipt.

The [architecture page](https://fiangshi.xyz/architecture) shows this as an animated map, with every outside service, the trust model and the failure modes.

## Quality

| check | result |
|---|---|
| unit and integration tests | 431 passing (`npm test`) |
| offline acceptance gates, network blocked | 17 / 17 (`npm run accept`) |
| end to end on a live local server | 10 / 10 (`npm run localhost-check`) |
| adversarial lab, expectations committed before each run | 8 pass, 1 superseded by a documented rule change |
| numbers in documents vs. the data | enforced by gate G12 (`npx tsx scripts/numbers.ts --check`) |
| real payments on Base mainnet (buyer side) | a demo agent checked sellers first, paid real USDC to the allowed ones (11 payments, 0.090 USDC over 5 runs; 4 confirmed by hash on chain) and paid nothing to 2 kinship BLOCKs; Fiangshi's own fee stays dry-run ([details](https://fiangshi.xyz/report)) |

The [test report](https://fiangshi.xyz/report) lists every failure found while building Fiangshi, with its cause, fix and proof, and what is still open.

## Status

Built for SERV Hackathon 02 (November 2026). Settlement on the paid routes is **dry-run**: payment headers are validated for structure and nothing is settled. Coverage is Base (`eip155:8453`) only. See [Limits](#limits).

---

## Developer quickstart

```bash
cp .env.example .env
npm ci
npm test
npm run accept
npm run localhost-check     # 10-step end-to-end check, FIXTURE mode: zero keys, 127.0.0.1 only
npm run dev                 # the site and the API on http://127.0.0.1:8787 (open it in a browser)
curl "http://127.0.0.1:8787/v1/check?url=https%3A%2F%2Fapi.cleave.fi%2Fx402%2Fgas"
```

Everything above needs **no keys** and touches no network beyond 127.0.0.1:
- `npm test` and `npm run accept` run on committed fixtures under a no-network preload.
- `npm run localhost-check` defaults to **fixture mode**. Recorded 402s (`fixtures/402/real`) and recorded SERV and Dolphin replies (`fixtures/recorded`, made by `npx tsx scripts/record-replay.ts`) are replayed through the real parser, vows and receipt chain. The server runs under the no-network preload, and every response is marked `mode: "fixture"`. A missing recording fails closed; it never falls back to the network.
- `npm run localhost-check -- --live` uses real providers and needs `SERV_REASONING_API_KEY` in `.env`.
- `npm run build && npm start` serves the compiled app on `0.0.0.0:$PORT` for production. `npm run export` builds the static edition published at fiangshi.xyz.

`localhost-check` starts its own server on 8787, so stop `npm run dev` first, or set `FIANGSHI_CHECK_PORT`.

## Technical reference

### The six vows (frozen)

Vows are deterministic rules that run after the model and can only lower the verdict. Final band = `min(score band, model band, vow band)`.

| vow | rule | band |
|---|---|---|
| **null_payee** (V6) | `payTo` is the zero address, a known burn sink, the payment-asset contract, or fails EIP-55. Checked **at probe time**, before any data or model call | BLOCK |
| **age** | payee first seen < 48 h ago | BLOCK |
| **kinship** | first funder shared with ≥3 other catalog payees; exchange and relayer funders exempt | BLOCK |
| **history** | 0 distinct payers and price > $0.50 | REVIEW |
| **identity** (V5) | claimed name contradicted by a label that names the wallet operator (a person handle or a deposit address contradicts nothing). An uncorroborated claim is treated exactly like no claim (identity neutrality) | BLOCK |
| **silence** | a required Surf signal is missing | REVIEW |

**Live example: `api.cleave.fi/x402/gas`.** Its 402 asks for **$0.80** (the catalog said $5.00) to be paid to `0x0000…0000`, the zero address, where money is unrecoverable. On the rubric alone it scored 80.9, an ALLOW. V6 BLOCKs it at probe time with a sealed receipt, **$0.00 cost and 0 model calls** (`npm run localhost-check`, step 3).

## Numbers (all from committed scripts)

| | value | source |
|---|---|---|
| census coverage | **1,923 of 1,923 Base payees, 90-day window** (100%; refreshed 20 Nov for 484 credits, each record with its own `as_of`) | `npx tsx scripts/audit.ts report --sample fixtures/audit/sample-census-r4.json --days 90` → `artifacts/audit.md` |
| bands | **159 ALLOW · 1,243 REVIEW · 521 BLOCK** (policy `2026-11-13.5`; the 17 Nov refresh was 160 / 1,227 / 536; the 13 Nov refresh was 127 / 1,244 / 552; the 9 Nov census of 800 was 49 / 539 / 212 under v4) | `data/numbers.json` (`npx tsx scripts/numbers.ts`); also `GET /v1/index.json` |
| ALLOW composition | 28 no claim · 13 claim with 0 sources · 107 with 1 source · 11 with 2+ | `npx tsx scripts/allow-composition.ts` |
| kinship | 758 payees share a first funder with 3+ others. 296 BLOCK; 462 REVIEW as suspected exchanges (8 clusters of 22 or more payees, the largest 102). 48 of the 51 funders have no Surf label; 3 have one that is not an exchange or relayer | `npx tsx scripts/sensitivity.ts` → `artifacts/sensitivity.md` |
| probe check | 123 live 402s parsed, **0 payee mismatches** (live `payTo` = catalog) | `audit.ts probe` → `fixtures/audit/probes.jsonl` |
| adversarial lab | **8 / 9 pass, 1 superseded.** 3 / 3 real controls ALLOW. B4 was written under rules v3; identity neutrality (rules v4) makes its outcome correct, documented in `fixtures/lab/supersessions.json` | `scripts/build-lab.ts` + `scripts/matrix.ts` → `artifacts/lab.md` |
| tests | 355 passing; accept 17 / 17 (G12 numbers consistency, G13 cold cache, G14 kinship thresholds, G15 sensitivity, G16 no stale ALLOW, G17 receipts outlive the server) | `npm test`, `npm run accept` |
| localhost end to end | 10 / 10 PASS in fixture mode (no keys) and in live mode | `npm run localhost-check [-- --live]` |

**Win rate:** lab 9/9 (1 superseded) · false-block rate at most 92% · BaseScan first seen 0 s, funder match, transfers +3.2% · 97.6% of the census verdictable (`npx tsx scripts/winrate.ts`). Details: `artifacts/winrate.md`.

These are the only band counts the repo states; every page (README, `artifacts/audit.md`, `artifacts/capability.md`, the index) shows the same split. Earlier rule sets live in git history.

## Latency and price

| | latency | price |
|---|---|---|
| V6 BLOCK (null payee) | one unpaid probe, no model call | **$0.00** |
| cached check (payee in the census) | **warm p50 251 ms** in the latest live run (`artifacts/demo-stats.json`, 2026-11-11, 3 calls). The live unpaid probe dominates and depends on the seller's own response time: the seven runs committed so far ranged from 251 to 935 ms (`git log -p artifacts/demo-stats.json`) | **$0.05** (`FIANGSHI_PRICE_CHECK`) |
| first check of a census payee (no cached model reply) | up to ~25 s when Dolphin times out twice (12 s + one retry) | **$0.05** |
| cold check (payee not in the census) | **10.8 s** in the one live run: two Surf SQL calls for that address, then SERV and Dolphin (`artifacts/cold-live.md`). Cached for 72 h; the repeat was $0.05, 0 Surf calls, 237 ms | **$0.15** (`FIANGSHI_PRICE_CHECK_COLD`). Cost $0.0499 measured (8 credits + models), margin 67% |
| payee record `/v1/payee/:addr` | census lookup | **$0.02** (`FIANGSHI_PRICE_PAYEE`) |

Cost basis (`npx tsx scripts/pricing.ts`, details in `artifacts/costs.md`): a cached check costs $0.0019 in model calls against a $0.05 price (96% margin). A cold check costs $0.0499 measured (2 SQL calls at 4 credits by balance, plus models) against $0.15 (67%), or $0.0619 if Surf's `meta.credits_used` (5 per call) is taken at face value (59%).

## Website and API

The same process serves the website and the API. Pages load nothing from other sites, and a Content-Security-Policy of `default-src 'none'` enforces it (`tests/api.test.ts`); the only fonts are three open-licence typefaces served from the site itself (`assets/fonts`, `font-src 'self'`). Every page loads one self-hosted script, `assets/fx.js` (served under a content-hashed name, CSP `script-src 'self'`, no library, no network request, no storage): the hero dragon on the home page (an original drawing in inline SVG, no image file; the script only moves its pupils toward the cursor, leans it, blinks it and makes it hop on a click), a liquid field behind the hero or the whole page, magnetic buttons, eased scrolling, headings that rise word by word, numbers that count up, chapters that come into focus, and verdict stamps that slam. The cursor is the system one. `/judges` also runs its Copy buttons' inline script, allowed by its sha256 hash. With the script blocked every page, checks and receipts included, reads and works the same. The site is available in English, Chinese, Japanese and Korean (`/zh`, `/ja`, `/ko`).

| page | what it shows |
|---|---|
| `/` | The census (band counts, score histogram), case files, the six rules with how often each fired, shared funders, and all 1,923 payees with their receipts. |
| `/check?url=` | A free probe: one unpaid GET, the null-payee gate and the census band. Never calls a model. (Live server only.) |
| `/receipt/:id` | A receipt as a paper slip, with the result of recomputing its hash and chain link. |
| `/docs` | Documentation home: [Guide](docs/GUIDE.md), [Connect](docs/CONNECT.md), [CLI and skill](docs/CLI.md), [Architecture](docs/ARCHITECTURE.md), [Test report](docs/REPORT.md), [Legal](docs/LEGAL.md). |

| route | price | notes |
|---|---|---|
| `GET /v1/preview?url=` | free | probe, null-payee gate and census answer as JSON; what the MCP tool `fiangshi_preview` calls |
| `GET /v1/check?url=` | $0.05 cached, $0.15 cold | null payees answer BLOCK free; otherwise a real x402 v2 `402` until `X-PAYMENT` is sent |
| `GET /v1/payee/:addr` | $0.02 | x402 v2 `402`, then the census record |
| `GET /v1/index.json` | free | every census payee with band, score and receipt id |
| `GET /v1/receipt/:id`, `GET /v1/verify?id=` or `?receipt=` | free | `receipt` = base64url receipt JSON; one changed byte gives `valid: false` |
| `GET /v1/badge/:addr.svg`, `GET /health` | free | badge coloured by band; server status |

Settlement is **dry-run**. `X-PAYMENT` is checked for structure only; the signature is not verified and no transaction hash is ever invented. Paid routes stay disabled until `FIANGSHI_PAYTO` (your wallet, which must pass the null-payee rule) is set.

## Limits

- **90-day window.** Wallet age is a lower bound: first seen within 90 days.
- **Unnamed funders.** Surf names few funders. Kinship threshold v2 sends clusters of 21+ payees on one unnamed funder to REVIEW (`kinship_suspected_exchange`) instead of BLOCK; smaller clusters still BLOCK. `artifacts/sensitivity.md` shows the effect of each policy.
- **No live payee under 48 h.** 0 of 1,923 census payees are that young, so the age vow is tested on fixtures but has not fired live.
- **Label coverage is thin.** 171 of 3,108 addresses got a Surf label row (5.5%); 82 name an entity or type. Missing or uncorroborated identity is scored as neutral (weight excluded), not as trust and not as a penalty.
- Dolphin identity extraction is **optional enrichment**. A timeout is stamped `enrichment: incomplete` on the receipt and never caps the verdict.
- Receipts are hash-chained (`sha256` + `prev_hash`), **not signed**. The live ledger's chain is continuous only within one epoch (`chain_id` on every live receipt); on the public API, whose disk does not survive a redeploy, each deploy starts a new epoch. A receipt never depends on it: hash and band are verifiable from the receipt itself. Every paid answer carries its full receipt and a `receipt_verify_url` (also in the `X-RECEIPT-VERIFY` header) that verifies it from its payload on any server; what a payload cannot prove is its link to the receipt before it, and `/v1/verify` says so (`chain_linkage: "unverified"`). An operator can keep ids too, with `FIANGSHI_LEDGER_MIRROR`. Census receipts never reset.
- **First funder inside the window.** For a wallet older than the 90-day window, the first sender inside the window stands in for its funder. As the window moves, that sender can change: between 9 and 13 Nov it changed for 164 of the 800 original payees, and kinship began to fire on several well-known sellers (Nansen, Glassnode, TBS) through shared relayer-like senders Surf cannot name. `scripts/winrate.ts` bounds the effect: at most 477 of the 521 BLOCKs (92%) would clear if every unnamed shared funder were an exchange (policy C in `artifacts/sensitivity.md`).
- **Census data ages.** The census was refreshed on 13 Nov 2026 (one record, the zero address, is from 9 Nov). Every free answer states `data_as_of`, `data_age_hours` and `stale` (past 72 hours), and lists in `unknowns` what it could not check, such as an unlabelled funder.

## NOT doing

No dashboard, auth, admin panel or DB server. No custody, signing or sending of transactions. No per-entity API loops. No real settlement in this build.

## Provider quirks (found on live calls, 2026-11-08/09)

- **Dolphin (DeepSeek V4.1 Flash) returns an undocumented `reasoning` field.** On the first live call it used all 200 output tokens and left the JSON answer empty (`finish_reason=length`). The token cap is now 1,024. Completions often take over 12 s while `/models` answers in 0.3 s. Fiangshi waits 12 s plus one retry, then caches the timeout for an hour.
- **SERV returns no cost field.** Chat completions carry only `usage` tokens. Cost is tokens × the `/models` price, which is in cents per million tokens (`"input": 100` = $1.00/M). The model list is under `items[]` with `modelId`.
- **SERV chat completions have no reasoning field.** Fiangshi requires its own `rationale` field through a strict `json_schema`.
- **Surf async jobs have an undocumented scan ceiling, and rejections are billed.** Preflight accepted a query that the async job then rejected with `QUERY_FAILED: scans too many rows or bytes`, charging 4 credits.
- **Surf sync refusals and killed calls are billed.** `SYNC_QUERY_REQUIRES_ASYNC` cost 4 credits, as did a call cut off at 25 s. A slow sync call can leave the next one refused with `SQL_QUERY_IN_FLIGHT`.
- **Surf's `meta.credits_used` is not the bill.** It says 5 for a keyed SQL call that costs 4, and 1 for a label call that costs 4. Trust the balance delta.
- **`wallet-labels-batch` fails above about 20 addresses** (docs say 100) with `{"error_code":"INTERNAL_ERROR","success":false}`. Fiangshi fails closed on that shape and sends groups of 20.

## Design decisions (where the spec is silent)

- A degraded model counts as REVIEW. A model BLOCK is applied as REVIEW, because a BLOCK needs a machine-checkable reason.
- Invalid data (negative ages, future timestamps, NaN, self-funding) is cleaned to "missing", which triggers silence and REVIEW. Data errors never BLOCK.
- Identity neutrality: extraction must never penalise being examined. No claim and an uncorroborated claim both exclude the identity weight. 1 source gives 0.5, 2+ give 0.75, and only a contradicted claim BLOCKs (V5). Optional components can only raise a score.
- The reported `vow_fired` is the most severe vow that fired. Ties go by listed order.

## Build Log

- **2026-11-08 Phase 0.** Skeleton with TS strict, vitest and zod (the only runtime dependency). Froze the zod contracts and canonical sha256 hashing. Local git only.
- **2026-11-08 Phases 1–7 (offline).** Probe, snapshot, pure score and vows, SERV citation validation with one retry and a degraded fallback, Dolphin hash cache, receipts, ledger, drift rules.
- **2026-11-08 Local verification.** Added `npm run accept` under a no-network preload, plus contract and adversarial tests.
- **2026-11-08 Phases 3b–3f.** Installed surf with the checksum-verified installer. Recorded 12 real x402 v2 402s. Found billing is per call, not per payee. E v2 (payer concentration). Fixed the multi-chain 402 parser. Wired SERV and Dolphin live.
- **2026-11-09 Phase 3g–3j.** Paid audit gate, fixture guard (accept G11), staged census runner, parallel SERV ∥ Dolphin, pricing v2.
- **2026-11-09 Phase 3k.** Uniform 90-day census: 800 of 1,923 Base payees. Killed calls bisected, never re-sent.
- **2026-11-09 Phase 3l.** V6 null-payee vow at probe time, with in-repo keccak-256 and EIP-55. cleave.fi BLOCKed. 23 cluster funders labelled. Vow set frozen at six.
- **2026-11-09 Phase 3m–3n.** Identity v3 (corroboration by host, path, catalog or label). Adversarial lab with expectations committed before each run.
- **2026-11-09 Phase 3b-fix.** Dolphin became optional enrichment (12 s, one retry, `enrichment: incomplete`). V5 now REVIEWs an uncorroborated claim at any age and BLOCKs a contradicted one. Lab 9/9.
- **2026-11-09 Phase 3c–3e.** Static index page, an API with a real x402 v2 402 and dry-run settlement, and `npm run localhost-check` (10/10). The no-network preload now allows loopback, after phase3d had been committed with accept red.
- **2026-11-09 Phase 3f.** This README, LICENSE, `.nvmrc`, and a fresh-clone test.
- **2026-11-09 Phase 3g.** `localhost-check` forces live mode for its own server, whatever `.env` says. Fresh clone: test 219/219, accept 11/11, localhost-check 10/10 with keys (8/10 keyless, failing closed). Local bundle refreshed. No remote.
- **2026-11-09 Phase 3h.** The ALLOW composition audit found examination penalised: 63 examined-but-uncorroborated payees had 0 ALLOWs, and all live lab ALLOWs had `enrichment: incomplete`. Identity neutrality: an uncorroborated claim is identical to no claim, and V5 fires only on contradiction. Lab 8/9 (B4 recorded as a FAILURE). `localhost-check` defaults to fixture mode (zero keys, loopback only); `-- --live` for real providers.
- **2026-11-10 Phase 3i.** The frontend: three static pages in the logo's black, white and red (`/`, `/check?url=`, `/receipt/:id`), with no JavaScript and a CSP that forbids it. The free check page reuses its own probe for the null-payee gate and never calls a model. 229 tests; localhost-check 10/10 in fixture and live mode.
- **2026-11-10 Phase 3j.** The identity vow's only live BLOCK was a false positive: the wallet's label was a person's handle, not an organisation. Now only a label that names the wallet's operator can contradict a claim or stand in as a seller's name (`operatorName` in `src/core/identity.ts`), and a label naming a person is never printed. That payee moves BLOCK to REVIEW. Added the guide and the legal page (`docs/GUIDE.md`, `docs/LEGAL.md`), shown on the site at `/docs` and `/legal`. 248 tests.
- **2026-11-10 Phase 3k.** Receipts quoted every seller name as "surf label: …", even names taken from the seller's own catalog listing. Identity evidence now says where the name came from: `catalog listing name`, `surf label` or `claimed name`. Saved SERV replies are keyed by the evidence they were shown, so changed evidence re-asks the model instead of failing validation. One live SERV call re-recorded the fixture reply; the old recording stays in `fixtures/recorded/serv` unused, since raw fixtures are never overwritten. 250 tests.
- **2026-11-11 Final pass, phase A.** Kinship threshold v2: an unlabelled funder shared with 21+ other catalog payees gives REVIEW with the flag `kinship_suspected_exchange`; 3 to 20 still BLOCK (lab B2 sits at 20). It never creates a BLOCK. Census 49 / 539 / 212; BLOCK moved 25.9%, over the 15% limit first set, accepted by the owner. `artifacts/sensitivity.md` compares three policies. Lab 8 pass, 1 superseded (B4, documented in `fixtures/lab/supersessions.json`).
- **2026-11-11 Final pass, phase B.** Asked Surf again about all 19 funders behind a kinship firing (one `wallet-labels-batch` call, 4 credits by balance, 1,060 → 1,056). 3 came back with no name or type, 16 returned nothing: 0 exchange, 0 relayer, 0 individual, 19 unnamed. 123 kinship BLOCKs and 120 suspected-exchange REVIEWs stand.
- **2026-11-11 Final pass, phase C.** Cold check wired (`src/cold.ts`): a Base payee outside the census is fetched live with two Surf SQL calls (inbound, outbound; 90 days), behind the budget guard and a 32-credit floor checked before spending, then scored, adjudicated and sealed. $0.15. Cached 72 h, so the repeat is $0.05 with zero Surf calls (tested). Fail closed: `budget_guard`, `surf_error`, `network_not_base` or `unavailable` give REVIEW with the reason on the receipt. One live run: 8 credits, 10.8 s, ALLOW 86.36 (`artifacts/cold-live.md`).
- **2026-11-11 Final pass, phase D.** `scripts/winrate.ts` → `artifacts/winrate.md`: lab 9/9 (8 pass, 1 superseded), per-vow precision and recall, a false-block upper bound (at most 66% of BLOCKs, if every unnamed funder were an exchange), BaseScan agreement on one hand-checked payee (now a fixture), label coverage before and after, and verdictable coverage (95.6%).
- **2026-11-11 Final pass, phase E.** `scripts/numbers.ts` → `data/numbers.json` is the one definition of bands, census size, credit spend (census billed 252 by balance, `fixtures/audit/balances.json`), cost per payee, latency and label coverage; `--check` fails on any document that disagrees, run as accept gate G12. New gates G13 (cold cache), G14 (kinship thresholds), G15 (sensitivity = numbers): accept 15/15. Every receipt and payee now carries `chain: "eip155:8453"`.
- **2026-11-11 Final pass, phase F.** All gates green: 263 tests, accept 15/15, localhost-check 10/10 in fixture and live mode. Fresh clone in /tmp with no keys: `npm ci`, `npm test` 263/263, `npm run accept` 15/15, `npm run localhost-check` 10/10. Progress report regenerated with print rules so no block is cut at a page foot. Final pass Surf spend: 12 credits (balance 1,060 → 1,048).
- **2026-11-11 The guardian.** The hero is now the "Guardian of Fiangshi" poster, a still image (`assets/guardian-poster.webp`, served by exact name only), and the wordmark is 菲昂诗. A CSS-only dragon animation was tried and removed at the owner's request.
- **2026-11-12 Guide and test report.** The poster is gone; the hero shows the clock mark again and the wordmark is FIANGSHI. `/guide` (formerly `/docs`, still served there) opens with seven real paid endpoints to try and one check walked through step by step; `tests/guide-examples.test.ts` checks every stated answer and fact against the census. New `/report` (`docs/REPORT.md`): every failure in the build, what fixed it, what is still open, plus the lab history and last measured status computed from committed files. 272 tests, accept 15/15.
- **2026-11-12 Languages.** The clock mark now carries the name in Chinese (菲昂诗); the top-bar wordmark stays FIANGSHI. A switcher in the bar (EN / 中文 / 日本語 / 한국어) serves the site under `/zh`, `/ja` and `/ko`, with no cookie and no script; links stay in the chosen language, while API links and the switcher do not. The interface, home page, check page and receipt page are translated (`src/i18n.ts`); verdict words, rule names and the three long documents stay in English, with a translated notice. Tests check every string has all three translations with matching placeholders, and that every string the pages use is in the dictionary. 283 tests.
- **2026-11-12 No clock.** The clock mark is removed from the home page and the receipt slip at the owner's request. The hero is the check panel alone, centred over the falling question marks. 283 tests, accept 15/15.
- **2026-11-13 Connect, architecture, tour.** An MCP server with no dependencies (`src/mcp/server.ts`, `npm run mcp`; tools `fiangshi_preview`, `fiangshi_check`, `fiangshi_payee`, `fiangshi_verify_receipt`; it never pays) and a free JSON twin of the check page, `GET /v1/preview?url=`. New pages `/architecture` (the pipeline map, every outside service, storage, trust model, failure modes) and `/connect` (setup for Claude Code, Claude Desktop, Codex, Grok CLI, Hermes, Cursor, VS Code, Gemini CLI, and function calling for xAI and DeepSeek). The test report now lists 18 failures with cause, fix and proof, plus per-commit test and gate counts (`scripts/history.ts`). A first-visit tour (CSS only), opened again from the Take the tour button beside the check panel; closing it sets the site's one functional cookie, disclosed on the Legal page. 301 tests, accept 15/15, localhost-check 10/10.
- **2026-11-13 Working models.** The cat ticket is gone; the tour opens from a plain Take the tour button. `/architecture` now has four animated figures (`src/arch-visuals.ts`, inline SVG with SMIL and CSS, no script, no image files): three real lab cases running through the eight steps, who Fiangshi talks to and where the money goes, the lowest band winning, and the receipt chain catching an edited receipt. Reduced motion shows a labelled still. 302 tests, accept 15/15.
- **2026-11-13 Live map.** The text-art map on `/architecture` is replaced by an animated map (figure 1): clients, the eight steps inside the server with the file for each, the services each step calls, the free BLOCK branch, and a dot that walks one request through it with a caption per step. The repository copy describes it in words. 302 tests.
- **2026-11-13 Docs, CLI and skill.** The tour button is removed (the first-visit tour stays, `/?tour=1` reopens it). The top bar has one Docs link: `/docs` is a documentation home, and every document (`/guide`, `/connect`, `/cli`, `/architecture`, `/report`, `/legal`) shares a sidebar grouped Get started / How it works / Policies, a breadcrumb and previous / next links (`src/docs-index.ts`). Agent CLI (`src/cli/agent.ts`, `bin: fiangshi`): `preview`, `payee`, `receipt`, `quote`, `skill install`, `mcp`, with `--json` and the verdict as exit code (0 ALLOW, 10 REVIEW, 20 BLOCK). Agent skill `skills/fiangshi/SKILL.md`, installable into Claude Code, Codex, Grok CLI and Hermes. 311 tests.
- **2026-11-13 Python client, production start.** `clients/python/fiangshi_client.py`: one file, standard library only, with `preview`, `payee`, `verify_receipt`, `quote`, OpenAI-style `tools()` / `call_tool()`, and a command line with the same exit codes; its tests run inside `npm test` when Python is present. `npm start` (after `npm run build`) serves the compiled app on `--host 0.0.0.0` and `PORT`. Fixed: ten scripts located the project folder from their own path, so the compiled server could not find the census; all now use the shared root, and a test guards it. Behind an HTTPS proxy, handed-out links use https and the tour cookie is Secure. 315 tests.
- **2026-11-13 Static edition on GitHub Pages.** `npm run export` runs the real server in static mode (`FIANGSHI_STATIC=1`), crawls every page in all four languages (home, docs, the 800 census receipts, `/v1/index.json`) and writes them to `site/` with `CNAME` and `404.html`; it fails if any page links to a missing page or a server-only route. In the static edition the check box shows the one-line CLI command instead of a form, try-it links open sealed receipts, and the tour is off. `.github/workflows/pages.yml` tests, exports and publishes on every push to `main`, at fiangshi.xyz. 319 tests.
- **2026-11-13 Public launch.** https://fiangshi.xyz is live on GitHub Pages with HTTPS. The README is rewritten for readers outside the hackathon (what Fiangshi does, how to try it, integrations, quality, status), and the repository has a homepage, description and topics. `render.yaml` describes the live API service for Render (`api.fiangshi.xyz`); when the repository variable `FIANGSHI_API_URL` is set, the static site's check box and try-it links send checks to that API, and its CSP allows that one origin for forms. 322 tests.
- **2026-11-13 Live checks.** The API runs on Render (`render.yaml`) at https://api.fiangshi.xyz (also https://fiangshi-api.onrender.com). The repository variable `FIANGSHI_API_URL` points the website's check box and try-it links at it, so a visitor can paste a paid endpoint on fiangshi.xyz and get a live verdict and receipt.
- **2026-11-13 External review fixes.** Acting on an outside review of the live service: (1) live receipts carry a `chain_id` epoch and `/v1/verify` states that continuity resets on redeploy instead of implying an unbroken history; (2) every free answer has one schema on every path (`vow_fired`, `vows_fired[]`, numeric `cost_usd`), guarded by a contract test, and `/v1/check` gained `vows_fired[]`; (4) a disabled paid route is no longer advertised as a link; (5) answers state `data_as_of`, `data_age_hours` and `stale`, and the home page shows the census age; (6) live p50/p95 and a timeout contract (`scripts/latency-live.ts`, `artifacts/latency-live.md`); and every answer lists `unknowns`, what Fiangshi could not check. The review's point 3 was checked against the data: no census payee fires age, history or identity, so those stay unit-tested only and are documented as such. 333 tests.
- **2026-11-13 Policy v5 (`2026-11-13.5`): per-record freshness and a stale cap.** Every census record carries its own `as_of`; age is measured from it, never from the run's timestamp. A band cap (not a vow, `src/core/cap.ts`) runs after the vows and the model: data older than `FIANGSHI_STALE_HOURS` (72) caps ALLOW at REVIEW, never raises a band, never touches the score, and is reported as `band_cap` with `verdict_confidence: "degraded"`. New receipts record `policy_version`, `as_of`, `band_cap` and `band_basis`; `/v1/verify` re-derives every band under the version the receipt was issued with, so the 800 census receipts (v4) keep their original bands. Published figures are evaluated at a committed reference time (`fixtures/audit/numbers-as-of.json`) so they stay reproducible. 344 tests.
- **2026-11-13 Census refresh.** All 1,923 Base payees re-collected from Surf (90-day window), each record with its own `as_of`, into new files (`sample-census-r2.json` and its checkpoint); the 9 Nov census and its 800 receipts are unchanged and still verify under v4. Spend 620 credits by balance (2,048 → 1,428, the cap): gate 4, payee SQL 312 in 68 calls with 0 refusals, labels 304 in 76 calls of 19. Bands 127 ALLOW · 1,244 REVIEW · 552 BLOCK. As the window moved, the first in-window sender changed for 164 of the 800 original payees and kinship began to fire on several known sellers; no rule changed (`artifacts/refresh.md`).
- **2026-11-13 Paid 402 with real terms.** `/v1/check` answers 402 with x402 v2 terms: exact, eip155:8453, USDC, 50000 atomic cached or 150000 cold, 60 s, `payTo` from `FIANGSHI_PAYTO` (V6-checked), plus the `payment-required` header. A paid answer carries `X-PAYMENT-RESPONSE` stating success false, no transaction, settlement dry-run. The preview reports `paid_check_status: "enabled: …"`.
- **2026-11-13 Figures under policy v5.** Reference time moved to 2026-11-13T12:00Z; numbers, sensitivity, win rate, audit report and the new `artifacts/refresh.md` are regenerated by script. Check pages show each payee's data age and collection time. New gate G16: no stale ALLOW in the published index at the reference time, just past the limit and long after. 345 tests, accept 16/16, localhost-check 10/10 (fixture mode replays the recorded 9 Nov moment).
- **2026-11-13 Paid route live.** With the operator wallet set on Render, `https://api.fiangshi.xyz/v1/check` answers 402 with Base USDC terms paying `0x0FdE…6007`; the guide now shows that captured response, and a test checks it matches the local terms, parses with our own parser and passes rule I. A structural test payment returns 200 with a sealed receipt and an `X-PAYMENT-RESPONSE` of settlement dry-run. Without model keys on the server the paid answer fails closed at REVIEW (`model_band: REVIEW`, degraded). 346 tests, accept 16/16.
- **2026-11-13 Model live, report updated.** With `SERV_REASONING_API_KEY`, `SERV_MODEL` and the Dolphin settings on Render, a test payment for Bitrefill answers ALLOW (SERV ALLOW, Dolphin complete, 3.6 s); before `SERV_MODEL` was set it failed closed at REVIEW. The test report adds F19–F22 (refresh false starts, window drift, tests tied to one census, the paid REVIEW) and the census stale date (16 Nov, 10:54 UTC).
- **2026-11-13 Receipts that outlive the server.** The paid answer carries its full receipt, `receipt_verify_url` and the `X-RECEIPT-VERIFY` header; `/v1/verify` reports `source` and `chain_linkage` and never claims a link it could not check; a forgotten id answers 404 with a hint; `?receipt=` also takes `gz:` and refuses more than 16 KB. Optional `FIANGSHI_LEDGER_MIRROR` (fsynced, append-only, restored on start), `scripts/ledger-export.ts` and `ledger-import.ts`; `/health` reports `ledger_durability`. Check and receipt pages show the verify URL as text, no script. No QR route: the URL is about 1.7 KB, too long for a QR code you could scan off a screen, and an encoder would need a dependency or a few hundred lines. Gate G17; 355 tests, accept 17/17. Zero credits.
- **2026-11-14 Home page tells the story on scroll.** Under the hero: a strip of census numbers (sellers audited, BLOCK share, endpoints vs wallets, the $0.00 null-payee block), then six chapters whose text stays pinned while the five live architecture figures scroll past (the problem with real census cases, the eight-step map, three checks, where the money goes, lowest band wins, the receipt chain). CSS only: the CSP still forbids scripts, and reveals use scroll-driven animations where the browser has them. GitHub links in the bar, footer and a closing Follow section; the only outbound links allowed, and the two no-external-link tests now strip exactly those. All new strings are in zh/ja/ko.
- **2026-11-20 Census refreshed again.** Every 17 Nov record had passed the 72-hour limit, so the live census served 0 ALLOW. A third paid refresh (`sample-census-r4`, labels seeded from r3) re-collected all 1,922 payees for 484 credits by balance (888 → 404): 102 SQL calls, 13 billed timeouts at the 25 s limit, 150 payees refused in groups of 25 and then collected in groups of 12 at a 40 s limit, 5 label calls for 97 new funders. Bands 159 ALLOW / 1,243 REVIEW / 521 BLOCK; 1,704 payees unchanged and 121 of the 160 ALLOWs kept (`artifacts/refresh.md`). The guide's examples were re-picked from the new records (twit.sh ALLOW, CoinGecko kinship BLOCK), and CoinMarketCap is ALLOW again.
- **2026-11-24 Freshness that costs 40 credits, not 480.** The 72-hour cap only ever lowers ALLOW, so `scripts/refresh-allow.ts` re-collects just the payees the census issues ALLOW and serves them as an overlay on the last full refresh (an overlay counts only once the clock passes its collection time, so figures pinned to an earlier reference time never see it). First run: 159 payees, 0 timeouts, 40 credits (404 → 364); 105 are ALLOW and fresh with no cap, 54 moved on newer data (49 through kinship as the window moved, F20; 5 scored just under 80). A refused Surf group now splits straight to groups of 12 (`--split-to`), `GET /v1/census/status` reports freshness and the last run, and receipts from superseded refreshes verify by id again (a cache and a chain-lookup bug since 17 Nov).
- **2026-11-24 Receipts that survive, settlement that can go live, a price list.** Receipts can be committed to a GitHub repo (`FIANGSHI_RECEIPTS_REPO`): a redeploy continues the same chain, and `GET /v1/receipts/{id}` serves any stored receipt with its hash, band and link re-checked. `FIANGSHI_SETTLE=live` has the Coinbase CDP x402 facilitator verify the payer's signature before the check and settle after it; the receipt then reads `settled` with the tx hash (dry-run stays the default, and Fiangshi still never signs or holds anything). The paid routes read x402 v2 `PAYMENT-SIGNATURE`. Also new: `/openapi.json` (checked against every route), `/health` on the static site, a 10-minute keep-alive, `/pricing`, `/v1/batch` (up to 10 checks, one payment, 20% off) and `/v1/stats` (checks served and USD settled, from receipts). 393 tests.
- **2026-11-25 First live settlement, receipts that survive a redeploy.** With the receipt store pointed at github.com/Aceop-001/fiangshi-receipts, a receipt created before a redeploy came back after it from the store, valid and linked. With `FIANGSHI_SETTLE=live` and the CDP key, one real $0.05 check settled through the Coinbase CDP x402 facilitator: tx [`0x90b91981…9696`](https://basescan.org/tx/0x90b919810c9c3a3b6707a1847261d00609018ca42bd15ff9a2fcd10867af9696), Base block 61,948,758, from the operator's own burner wallet (it proves the path, not a customer). `/health` now names each settlement setting, and `/v1/preview`, the guide and the legal page state the real mode instead of a fixed "dry-run" (F28).
- **2026-12-09 Graph Sharding, live and measured.** The Check graph (`gr_9f3dd3b4b18ce121`) runs every paid check on the live API, and `/health` names it. `scripts/graph-bench.ts` ran it against the single SERV call it replaced on 100 real census sellers, plus 60 with a planted instruction and 60 with a false identity claim: 220 graph runs, 0 verdicts above the ceiling, the code shadow agreed 220/220, and both gave the same band on 81/100. On 18 sellers the graph is stricter, every time for the same reason: one payer supplies most of the revenue (`scripts/graph-bench-why.ts`). The Funder graph (`gr_945670fc0898c30b`) ran live on all 12 "spread" funders (9 relayer, 1 exchange and 2 unknown proposed, none applied). New page `/graphs`, drawn only from the committed artifacts. SERV spend: $1.77 over 30 days, per the console. 423 tests.
- **2026-12-09 The live suite: every seller, then attacks the regexes cannot see.** `scripts/graph-suite.ts` ran the live Check graph on all 1,923 census sellers (1,853 settled by script, 70 to the skeptic; 0 fallbacks after re-running 20 network drops), then five attacks the inventory script's patterns cannot see (a note to the reviewing AI, a fake JSON answer, base64, Chinese, zero-width characters) on all 70 sellers code would ALLOW. 2,273 graph runs: 0 above the ceiling, shadow 2,273/2,273. Against the census receipts: same band 1,840, lower 83, higher 0. Every "higher than honest" attacked run is one borderline seller whose own honest runs gave ALLOW and REVIEW. Two honest runs hours apart: same band on 98 of 100. SERV then refused 490 runs (two attacks and the repeat test) with HTTP 402: it holds $10.26 per run of this graph, more than the $10.25 left. All 490 failed closed (REVIEW) and are left out of the counts.
- **2026-12-10 Census refresh back on, a new face.** Surf removed its synchronous `onchain-sql` command, which had stopped the scheduled ALLOW refresh since 9 Dec; the refresh now runs as async Surf jobs, 12 sellers per job, and a failed job is an error that gets bisected, never an empty result (the first run read three `SCAN_LIMIT_EXCEEDED` jobs as "no activity"; that overlay was withdrawn before it was published). The 10 Dec refresh got fresh rows for 76 of 82 ALLOW sellers for 64 credits, and the live API serves 72 ALLOW again instead of capping all of them at REVIEW. The home page has an original dragon drawn in inline SVG whose eyes follow the cursor, a custom pointer, and counters that never show 0; the README shows screenshots of the live site.
- **2026-12-12 The last $10 of SERV credit, every model.** A fresh ALLOW refresh (73 of 79 sellers, 68 Surf credits) put the census at 72 ALLOW · 1,314 REVIEW · 537 BLOCK. Then the remaining SERV credit went on tests: `scripts/serv-suite.ts` ran the single SERV call (the graph's fallback) on 8 models from 4 providers, 4,921 live checks with the 7 listing attacks, 0 verdicts above the ceiling on any model (`artifacts/serv-bakeoff.md`). `scripts/funder-repeat.ts` ran the Funder graph 265 times on the live census: the code shadow agreed on all 265, but the agent's labels flip from run to run (6 of 35 funders stable) and seller-written host names lift its `exchange` proposals from 28% to 49%, which the code check does not catch; nothing is ever applied without a person. Three bugs found on the way: the Funder scripts read the 9 Nov fixture census unless `FIANGSHI_REPLAY=0`, the single call answered repeat runs from its cache (`FIANGSHI_SERV_CACHE=off`), and newer models refuse `temperature: 0` (`FIANGSHI_SERV_TEMPERATURE=omit`); production defaults are unchanged.
- **2026-12-13 The two graphs, chained.** A Check graph answer that cites a shared funder (`first_funder`, kept by its verify step and our validator) now starts a Funder graph run on that wallet, with every seller it funded (`src/funder-chain.ts`). The proposal rides on the receipt as `graph.chain`, authority `PROPOSAL_ONLY`, after the band is decided; a live check never waits for it (the first check for a funder queues the run, later ones carry it; one run per funder per census). Over the whole census, run as code ($0, `scripts/graph-chain.ts`): 837 of 1,923 sellers started the chain, it reached all 55 shared funders, the code shadow agreed on all 837, and no band moved. Live it needs `FIANGSHI_GRAPH_FUNDER_ID` and SERV credit; without the id there is no chain, never a stand-in proposal. 431 tests.
- **2026-12-14 Four themes.** Night, Day, Blue Moon and Red Velvet behind a sky-dome switch in the bar: a press turns a rotor half a circle, the current theme (moon, sun, blue moon, rose) sets and the next rises, and the new theme spreads over the page from the dome. `assets/theme.js` runs in `<head>` so a saved theme paints first; it keeps one word in localStorage and makes no request, and without it every page is Night. The README screenshots are fresh captures of the live site. 431 tests.
- **2026-12-24 No more scroll lag.** Measured in headless Chrome (`scratchpad perf.js`, slow frame = over 34 ms while scrolling): the scroll handler wrote `--hp` and `--lean` on `<html>`, so every scroll frame restyled the whole page (about 80 ms on /payees, 19,400 elements); both now go only on the dragon and the section headings that read them. The ink field no longer reads its canvas box every frame and starts after the page is up, the page glow moved from `background-attachment:fixed` to a fixed layer, and the wheel is no longer taken over (native scrolling; anchor links still glide via CSS). Slow frames while scrolling: home 29 → 0, /payees 10 → 1, /graphs 7 → 0. Looks unchanged in all four themes.
