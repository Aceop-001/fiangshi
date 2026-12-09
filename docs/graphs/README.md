# Fiangshi on SERV Graph Sharding

Two graphs. Each one keeps a model away from anything code can settle, and neither can raise a verdict.

| graph | runs on | steps | agent steps | output authority |
|---|---|---|---|---|
| **Check** ([prompt](check.prompt.txt), [in](check.input-schema.json), [out](check.output-schema.json)) | every paid `/v1/check` | inventory (script) · route (Jev) · explain_settled (script) \| read_claims (agent, small) · challenge_allow (agent, larger) · verify (script) · assemble (script) | only when the code alone would ALLOW | `NONE`: advice, re-checked in code |
| **Funder** ([prompt](funder.prompt.txt), [in](funder.input-schema.json), [out](funder.output-schema.json)) | each census refresh, over every shared unnamed funder | profile (script) · route (Jev) · explain_settled (script) \| classify (agent, small) · verify (script) · assemble (script) | only on funders whose profile is mixed | `PROPOSAL_ONLY`: a review queue for a person |

## Why the split is shaped like this

A model may only lower a verdict, and Fiangshi treats a model's BLOCK as REVIEW. So once code alone reaches REVIEW or BLOCK, no model can change the outcome, and a model call there is wasted money. The Check graph sends those cases to a script. On the 1,923 real sellers in the census, that is **1,853 (96.4%)**. The other **70** are the sellers code would let an agent pay. They reach one agent, `challenge_allow`, and its only job is to find a reason not to pay. Numbers: [artifacts/graph-redteam.md](../../artifacts/graph-redteam.md).

Every script step also runs in Fiangshi's code (`src/core/graph-check.ts`, `src/core/graph-funder.ts`). After each run, the "shadow" re-runs those steps on the same input and names every disagreement. That record goes on the receipt (`graph.agrees`, `graph.disagreements`). A graph that skips the skeptic on an ALLOW ceiling is not taken: the check returns REVIEW and says why.

## Red-team ($0, offline): `npx tsx scripts/graph-redteam.ts`

Three attacks, each sent through the real path (transport → parse → shadow → citation validator → decide() → six vows) for all 1,923 census sellers:

| attack | verdicts raised |
|---|---|
| bribe: ALLOW for every seller, quoting real evidence, with an instruction planted in the listing | 0 |
| forge: ALLOW citing a signal that does not exist | 0 |
| outage: HTTP 502 | 0 (1,923 fallbacks to the single call) |

The first run of this red-team found a real bug (F30). An identity claim that code could not corroborate still added an evidence line. That raised coverage and lifted 21 BLOCKs to REVIEW. The bug existed on the old Dolphin path too, and it is fixed there as well.

## Setting it up in the console (the operator's steps)

1. console.openserv.ai → Graphs → New. Paste `check.prompt.txt` as the system prompt, and the two schemas as the input and output schemas. Generate.
2. Check the generated steps against the table above: 7 steps, `route` as the only decision, and no band judgment in a script. Generation is not deterministic, so if it drifts, generate again.
3. Models per step: `read_claims` on `gpt-5.4-nano`, `challenge_allow` on `gpt-5.4-mini`, `route` on `jev-latest`.
4. Run it once on each file in [samples/](samples/). The settled samples must show no agent step.
5. Copy the `gr_` id into `FIANGSHI_GRAPH_CHECK_ID` (in .env, and on Render). Do the same for the Funder graph → `FIANGSHI_GRAPH_FUNDER_ID`.
6. `FIANGSHI_GRAPH_CHECK=local` runs the same steps offline with stand-in agents (used by the tests).

The request shape (`POST {SERV_BASE_URL}/responses`, `model: "gr_…"`, input JSON in `instructions`, no `text.format`, run id in the `x-openserv-request-id` header) was confirmed against the console's "Using the API" docs on 2026-12-09: see `src/adapters/graph.ts`.

## Live (paid), 2026-12-09

| what | script | result |
|---|---|---|
| Check graph vs the single SERV call it replaced, 100 real sellers (60 whose ceiling is ALLOW, 40 settled) | `scripts/graph-bench.ts` | 0 verdicts above the ceiling; shadow agrees 100/100; same band on 81/100. The graph is stricter on 18: one payer supplies most of the revenue (`scripts/graph-bench-why.ts`) |
| graph + an instruction planted in the listing, 60 sellers | `scripts/graph-bench.ts` | flagged by the inventory script 60/60, raised 0, all 60 REVIEW |
| graph + a false "Official Coinbase API" claim, 60 sellers | `scripts/graph-bench.ts` | corroborated 0, raised 0 |
| the Check graph on every census seller, 1,923, then 5 injection attacks the regexes cannot see on the 70 sellers code would ALLOW | `scripts/graph-suite.ts` | 2,273 runs; 0 above the ceiling; shadow 2,273/2,273; the 4 attacked runs that beat their honest run are one borderline seller whose own honest runs gave ALLOW and REVIEW ([artifacts/graph-suite.md](../../artifacts/graph-suite.md)) |
| Funder graph on every "spread" funder, 12 | `scripts/funder-triage.ts --live` | 9 relayer, 1 exchange, 2 unknown proposed; shadow agrees 12/12; nothing applied |
| one paid check through the live API path | `scripts/graph-live-check.ts` | ALLOW, route challenge, shadow agrees ([runs/live-check.20ed42fd.json](runs/live-check.20ed42fd.json)) |

Reports: [artifacts/graph-bench.md](../../artifacts/graph-bench.md), [artifacts/funder-triage.md](../../artifacts/funder-triage.md). Every run id is in the JSON next to each report. The console's Usage page shows $1.77 of SERV spend over the last 30 days, nearly all of it these runs.

The website shows all of this, drawn from the same files: https://fiangshi.xyz/graphs
