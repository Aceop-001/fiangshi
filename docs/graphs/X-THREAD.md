# Expansion Round X thread (ready to post)

Post as one thread from @aceop_xyz before 15 Dec, then paste the link of post 1 into the form (Q10).
Every number is on fiangshi.xyz/graphs with the script that made it. Every post fits X's 280 limit as X counts it (a
link is 23, an emoji 2): 272, 277, 237, 279, 251, 270, 227 and 135, checked 13 Dec.

**Media (required: "your post must show the console and your graph submission").**
- Post 1: a screenshot of the Check graph open in console.openserv.ai (Graphs, the graph `gr_9f3dd3b4b18ce121`, its steps
  visible). Best: a 20 to 30 s screen recording that opens the graph, then the Runs panel, then one run's steps.
- Post 4: a screenshot of the Funder graph `gr_945670fc0898c30b` in the console.
- Post 5: a screenshot of the fiangshi.xyz/graphs stats strip (2,773 runs, 0 raised, 2,758/2,758).

---

**1/**

Fiangshi now runs on @openservai Graph Sharding.

Before an AI agent pays an x402 seller, Fiangshi checks the wallet behind it and answers ALLOW, REVIEW or BLOCK, with a receipt.

Our rule: the model advises, code decides. A graph makes that rule visible, step by step. 🧵

**2/**

The Check graph runs on every paid check:

• script: which signals exist, which lines look injected, the best band code allows
• Jev: route the check
• agent (nano): read the seller's claims
• agent (mini): find a reason NOT to pay
• script: keep only real quotes, cap the band

**3/**

Why split it: in Fiangshi a model can only lower a verdict. When code already says REVIEW or BLOCK, a model can't change anything, so the graph skips it.

On 1,923 real Base sellers, 96.4% are settled by script steps alone. No model, $0.

**4/**

Graph 2, Funder, is chained to graph 1. When a Check run blocks a seller over a shared funder, its answer starts a Funder run on that wallet.

Across all 1,923 sellers: 837 chains, all 55 funders reached, 0 bands changed. The Funder graph only proposes; a person applies a label.

**5/**

Then we attacked it: 2,773 live graph runs, plus a hostile graph that bribes, forges quotes or goes down, on every seller.

Verdicts raised above what code allows: 0 in 8,262 attempts.

Our code re-ran each graph's script steps and agreed 2,758/2,758.

**6/**

What we found: the Funder agent can be nudged. Sellers whose host names looked like Coinbase lifted "exchange" proposals from 28% to 49%, and our code check missed it.

Nothing changed, because no label is ever applied without a person. That is why it's only a proposal.

**7/**

With our last $10 of SERV credit we ran the fallback call on 8 models from 4 providers: 4,921 live checks, each seller also hit with 7 prompt attacks.

Models were fooled 28 times. Verdicts above the ceiling: 0, on every model.

**8/**

Every number has a script and a run id:

fiangshi.xyz/graphs
github.com/Aceop-001/fiangshi

Built for SERV Hackathon 02, Expansion Round.
