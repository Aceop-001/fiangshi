# Expansion Round submission drafts (fill the [brackets] after the console run)

Form: https://openserv.typeform.com/to/jPamvEJA. Deadline 15 Dec. 14 questions (read from the live form 2026-12-09). Q8 takes the OpenServ organization ID or organization name, either one, from the console. Q13: is data collection enabled for the project (yes/no, required). Q10: the X post must explain graph sharding, tag @openservai and include a screenshot or video of the graph.

## X post (thread, 3 posts)

1/ Fiangshi now runs on @openservai Graph Sharding.

An agent asks "should I pay this x402 seller?" A graph answers, but code settles everything a model can't change. On 1,923 real Base sellers, 96.4% never touch a model. [console screenshot]

2/ Why: in Fiangshi a model can only lower a verdict. If code already says REVIEW or BLOCK, a model call can't change anything, so it's skipped.

Only the 70 sellers that code would let you pay reach one agent, and its only job is to find a reason not to.

3/ Then we tried to bribe it. A hostile graph answered ALLOW for all 1,923 sellers, quoted real evidence, and planted an instruction in the listing.

Verdicts raised: 0. The red-team also caught a real bug in our old path (21 BLOCKs lifted to REVIEW), now fixed.

fiangshi.xyz · [repo URL]

## Q6: How did you use graph sharding? Which steps did you split into code, decisions and agents?

Fiangshi checks an x402 seller before an agent pays it, and returns ALLOW, REVIEW or BLOCK with a receipt. We use two graphs.

The Check graph runs on every paid check. A script step takes an inventory: which signals are present or missing, which lines of seller text look like injected instructions, and the "ceiling", the best band code alone allows. A Jev decision then routes the check. When the ceiling is REVIEW or BLOCK, no model can change the outcome (in Fiangshi a model may only lower a verdict), so a script explains the result and no agent runs. That covers 1,853 of 1,923 real Base sellers (96.4%). When code would ALLOW, a small model (gpt-5.4-nano) reads the seller's claims if there are any. Then a larger model (gpt-5.4-mini) runs as a skeptic whose only job is to find a reason not to pay. A final script keeps only citations that are word-for-word in the evidence, and caps the band at the ceiling.

The Funder graph triages the 55 wallets that funded many sellers. Code settles 20 of them (thin data, or one operator's endpoints on one host). An agent proposes a label for the other 35, and code checks that label against the profile. Its output is a review queue for a person, never an automatic exemption, because an exemption would raise verdicts.

Every script step is also implemented in our code. After each run, a "shadow" re-checks the graph's answer and writes any disagreement onto the receipt. A graph that fails, times out or goes off schema falls back to our single SERV call, never to ALLOW. We red-teamed it across all 1,923 sellers: a bribed ALLOW, forged citations and an outage raised 0 verdicts. The red-team also found a real bug in our pre-graph path, which we fixed.

Graph ids: Check gr_9f3dd3b4b18ce121, Funder gr_945670fc0898c30b.

## Q14: What has your experience with SERV Graph Sharding been like?

- An API reference that can be read without logging in. We had to copy the `/responses` request shape from other builders' repos.
- Deterministic generation, or a way to pin steps. The same prompt produced different step layouts, so we check the steps after every generate.
- The ~$1.11 reservation per run is large next to a $0.05 check. A per-graph cost estimate before running would help.
