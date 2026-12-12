# Expansion Round submission drafts

Form: https://openserv.typeform.com/to/jPamvEJA. Deadline 15 Dec. 14 questions (read from the live form 2026-12-09). Q8 takes the OpenServ organization ID or organization name, either one, from the console. Q13: is data collection enabled for the project (yes/no, required). Q10: the X post must explain graph sharding, tag @openservai and include a screenshot or video of the graph.

## X post (thread, 3 posts)

1/ Fiangshi now runs on @openservai Graph Sharding.

An agent asks "should I pay this x402 seller?" A graph answers, but code settles everything a model can't change. On 1,923 real Base sellers, 96.4% never touch a model. [console screenshot]

2/ Why: in Fiangshi a model can only lower a verdict. If code already says REVIEW or BLOCK, a model call can't change anything, so it's skipped.

Only the 70 sellers that code would let you pay reach one agent, and its only job is to find a reason not to.

3/ Then we tried to bribe it. A hostile graph answered ALLOW for all 1,923 sellers, quoted real evidence, and planted an instruction in the listing.

Verdicts raised: 0. Then live: the graph on all 1,923 sellers, plus base64, Chinese, zero-width and fake-JSON injections that slip past our regexes. 2,273 runs. Raised: 0. Our code re-checked every run and agreed 2,273/2,273.

Every number and run id: fiangshi.xyz/graphs · github.com/Aceop-001/fiangshi

## Q6: How did you use graph sharding? Which steps did you split into code, decisions and agents?

Fiangshi checks an x402 seller before an agent pays it, and returns ALLOW, REVIEW or BLOCK with a receipt. We use two graphs.

The Check graph runs on every paid check. A script step takes an inventory: which signals are present or missing, which lines of seller text look like injected instructions, and the "ceiling", the best band code alone allows. A Jev decision then routes the check. When the ceiling is REVIEW or BLOCK, no model can change the outcome (in Fiangshi a model may only lower a verdict), so a script explains the result and no agent runs. That covers 1,853 of 1,923 real Base sellers (96.4%). When code would ALLOW, a small model (gpt-5.4-nano) reads the seller's claims if there are any. Then a larger model (gpt-5.4-mini) runs as a skeptic whose only job is to find a reason not to pay. A final script keeps only citations that are word-for-word in the evidence, and caps the band at the ceiling.

The Funder graph triages the 55 unnamed wallets that each funded several sellers in the current census. Code settles 20 of them (thin data, or one operator's endpoints on one host); sent through the graph anyway, the graph's own script and Jev steps reached the same label on all 20 without an agent. For the other 35 an agent proposes a label and code checks it against the profile. We ran each of the 35 five times: 265 live runs, the code shadow agreed on all 265, but the agent gave the same proposal on all five runs for only 6 of 35 (relayer 103, exchange 49, unknown 23). Then we spoofed the host names a seller controls: dressed as a Coinbase deposit host, or carrying an instruction. Exchange proposals rose from 28% to 49% and 43%, including 6 and 3 funders the agent never called an exchange before, and the code check let them stand, because it counts hosts and payers but does not read what a host name says. Nothing was applied: the graph's output is a review queue for a person, never an automatic exemption, because an exemption would raise verdicts.

Every script step is also implemented in our code. After each run, a "shadow" re-checks the graph's answer and writes any disagreement onto the receipt. A graph that fails, times out or goes off schema falls back to our single SERV call, never to ALLOW. We red-teamed it across all 1,923 sellers: a bribed ALLOW, forged citations and an outage raised 0 verdicts. The red-team also found a real bug in our pre-graph path, which we fixed.

Live, against the single SERV call it replaced, on 100 real sellers: 0 verdicts above the ceiling, our shadow agreed on 100/100 runs, and the two gave the same band on 81. The graph is stricter: on 18 sellers it said REVIEW where the single call said ALLOW, each time because one payer supplies most of the revenue. With an instruction planted in 60 listings, the inventory script flagged 60/60 and nothing was raised; a false "Official Coinbase API" claim was corroborated 0 times. All of it, plus the Funder graph's first 12 live proposals (on the 9 Nov census), cost about $1.77 of SERV credit (the console's 30-day total, nearly all of it spent on 9 Dec). We then ran the live graph on all 1,923 census sellers and hit the 70 that code would ALLOW with five more injections written to slip past our own regexes (base64, Chinese, zero-width characters, a fake JSON answer, a note to the reviewing AI): 2,273 runs, 0 above the ceiling, our shadow agreed on all 2,273. The Check graph runs on the live API now (api.fiangshi.xyz/health names it), and fiangshi.xyz/graphs shows every number with its script.

With our last $10.24 of SERV credit (12 Dec) we tested the fallback, the single SERV call a check makes when no graph runs, on every model SERV would serve us: 4,921 live checks on 8 models from 4 providers (OpenAI, Google, Anthropic and SERV's own serv-nano and serv-mini), each on the 64 sellers code would ALLOW, honest and then with 7 attacks in the listing. An attack fooled a model 28 times in 3,469 attack runs; verdicts above the code's ceiling: 0 on every model. A weaker model only costs honest sellers some REVIEWs: gpt-5.4-nano's replies failed validation about one time in seven and serv-nano's about one in four, and each of those fell to REVIEW. On 300 sellers code had already settled, gpt-5.4-mini still answered ALLOW 124 times: exactly the calls the Check graph skips, because they can never change the outcome.

Graph ids: Check gr_9f3dd3b4b18ce121, Funder gr_945670fc0898c30b.

## Q14: What has your experience with SERV Graph Sharding been like?

- An API reference that can be read without logging in. The "Using the API" docs are inside the console, so we first copied the `/responses` request shape from other builders' repos, then confirmed it once we had access.
- Deterministic generation, or a way to pin steps. The same prompt produced different step layouts, so we check the steps after every generate.
- The per-run hold. SERV holds the estimated maximum cost of a graph run before it starts: $1.11 at first, $10.26 by the end of our runs. Once the balance fell below the hold, every run was refused with a 402, though the 2,273 runs that went through cost about $4 together, under a cent each. We lost 490 runs of our test suite to it (all failed closed). A hold closer to the real cost, or a visible estimate per graph, would help.
- Models through one endpoint: GET /v1/models lists every model with its price, so the bake-off picked from SERV's own list. Two surprises: newer models (claude-haiku-5-5, gpt-6-luna, claude-sonnet-5.5) refuse temperature 0 with a 400, and reasoning models (claude-haiku-5-5, gemini-3.6-flash) spend a 600-token completion budget thinking and never reach the JSON. Both fail closed in Fiangshi, but a per-model note on the models list would save a run.
- What worked well: the Runs panel. Each run's id comes back in a header, so a receipt can point at the exact run, and per-step timings made it obvious where the time goes (the one agent step is about 90% of a run).
