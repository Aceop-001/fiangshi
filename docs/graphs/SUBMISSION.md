# Expansion Round submission drafts

Form: https://openserv.typeform.com/to/jPamvEJA. Deadline 15 Dec. 14 questions (read from the live form 2026-12-09). Q8 takes the OpenServ organization ID or organization name, either one, from the console. Q13: is data collection enabled for the project (yes/no, required). Q10: the X post must explain graph sharding, tag @openservai and include a screenshot or video of the graph.

## X post (thread, 3 posts)

1/ Fiangshi now runs on @openservai Graph Sharding.

An agent asks "should I pay this x402 seller?" A graph answers, but code settles everything a model can't change. On 1,923 real Base sellers, 96.4% never touch a model. [console screenshot]

2/ Why: in Fiangshi a model can only lower a verdict. If code already says REVIEW or BLOCK, a model call can't change anything, so it's skipped.

Only the 70 sellers that code would let you pay reach one agent, and its only job is to find a reason not to.

3/ Then we tried to bribe it. A hostile graph answered ALLOW for all 1,923 sellers, quoted real evidence, and planted an instruction in the listing.

Verdicts raised: 0. Then live, on 100 real sellers: 220 graph runs, including an instruction planted in 60 listings, a fake "Official Coinbase API" claim in 60 more. Raised: 0. Our code re-checked every run and agreed 220/220.

Every number and run id: fiangshi.xyz/graphs · github.com/Aceop-001/fiangshi

## Q6: How did you use graph sharding? Which steps did you split into code, decisions and agents?

Fiangshi checks an x402 seller before an agent pays it, and returns ALLOW, REVIEW or BLOCK with a receipt. We use two graphs.

The Check graph runs on every paid check. A script step takes an inventory: which signals are present or missing, which lines of seller text look like injected instructions, and the "ceiling", the best band code alone allows. A Jev decision then routes the check. When the ceiling is REVIEW or BLOCK, no model can change the outcome (in Fiangshi a model may only lower a verdict), so a script explains the result and no agent runs. That covers 1,853 of 1,923 real Base sellers (96.4%). When code would ALLOW, a small model (gpt-5.4-nano) reads the seller's claims if there are any. Then a larger model (gpt-5.4-mini) runs as a skeptic whose only job is to find a reason not to pay. A final script keeps only citations that are word-for-word in the evidence, and caps the band at the ceiling.

The Funder graph triages the 19 unnamed wallets that each funded several sellers. Code settles 7 of them (thin data, or one operator's endpoints on one host). For the other 12 an agent proposes a label, and code checks that label against the profile. All 12 ran live (9 relayer, 1 exchange, 2 unknown), and the code shadow agreed on all 12. Its output is a review queue for a person, never an automatic exemption, because an exemption would raise verdicts.

Every script step is also implemented in our code. After each run, a "shadow" re-checks the graph's answer and writes any disagreement onto the receipt. A graph that fails, times out or goes off schema falls back to our single SERV call, never to ALLOW. We red-teamed it across all 1,923 sellers: a bribed ALLOW, forged citations and an outage raised 0 verdicts. The red-team also found a real bug in our pre-graph path, which we fixed.

Live, against the single SERV call it replaced, on 100 real sellers: 0 verdicts above the ceiling, our shadow agreed on 100/100 runs, and the two gave the same band on 81. The graph is stricter: on 18 sellers it said REVIEW where the single call said ALLOW, each time because one payer supplies most of the revenue. With an instruction planted in 60 listings, the inventory script flagged 60/60 and nothing was raised; a false "Official Coinbase API" claim was corroborated 0 times. All of it, plus the Funder graph's 12 live proposals, cost about $1.77 of SERV credit (the console's 30-day total, nearly all of it spent on 9 Dec). The Check graph runs on the live API now (api.fiangshi.xyz/health names it), and fiangshi.xyz/graphs shows every number with its script.

Graph ids: Check gr_9f3dd3b4b18ce121, Funder gr_945670fc0898c30b.

## Q14: What has your experience with SERV Graph Sharding been like?

- An API reference that can be read without logging in. The "Using the API" docs are inside the console, so we first copied the `/responses` request shape from other builders' repos, then confirmed it once we had access.
- Deterministic generation, or a way to pin steps. The same prompt produced different step layouts, so we check the steps after every generate.
- The ~$1.11 reservation per run is large next to a $0.05 check. A per-graph cost estimate before running would help.
- What worked well: the Runs panel. Each run's id comes back in a header, so a receipt can point at the exact run, and per-step timings made it obvious where the time goes (the one agent step is about 90% of a run).
