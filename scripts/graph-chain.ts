/**
 * The chained graphs over the whole census, $0, offline: every seller through the Check graph (its steps in code, local
 * mode), and every Check answer that cites a shared funder through the chain into the Funder graph (local mode).
 *
 *   npx tsx scripts/graph-chain.ts
 *
 * Then each chained funder is joined to its live Funder graph runs of 12 Dec (artifacts/funder-repeat.json: same census,
 * same input), so the report shows what the live graph proposed for exactly the funders the chain reaches.
 * Writes artifacts/graph-chain.md + .json. A live chain run needs FIANGSHI_GRAPH_FUNDER_ID and SERV credit.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadCensus } from "../src/census.js";
import { evaluateFull } from "../src/check.js";
import { chainFunder, citedFunder } from "../src/funder-chain.js";
import { hashOf } from "../src/core/canonical.js";
import type { Terms } from "../src/core/types.js";
import { artifactsDir, loadDotEnv } from "../src/config.js";

loadDotEnv();
process.env.FIANGSHI_REPLAY = "0"; // the served census
process.env.FIANGSHI_OFFLINE = "1"; // no network: both graphs run as code
process.env.FIANGSHI_GRAPH_CHECK = "local";
process.env.FIANGSHI_GRAPH_FUNDER = "local";
delete process.env.FIANGSHI_GRAPH_CHECK_ID;
delete process.env.FIANGSHI_GRAPH_FUNDER_ID;
delete process.env.FIANGSHI_GRAPH_CHAIN;

const USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const c = loadCensus();
type Row = { payee: string; url: string; band: string; vow: string | null; check_route: string | null; cited_funder: string | null; census_funder: string | null; chain: { status: string; route: string | null; proposal: string | null; agrees: boolean | null } | null };
const rows: Row[] = [];
for (const p of c.payees) {
  const s = c.signals.get(p.payee);
  if (!s) continue;
  const terms: Terms = { url: p.url, price: p.price_usd, asset: USDC, network: "eip155:8453", payee: p.payee, terms_hash: hashOf({ url: p.url, payee: p.payee }) };
  const full = await evaluateFull(terms, s, c.funderLabels, p.service, { url: p.url, catalogName: p.service, labelName: null });
  const band = full.decision.verdict.band;
  const chain = await chainFunder(c, full.graph, full.decision.verdict.citations);
  if (full.decision.verdict.band !== band) throw new Error(`the chain changed a band: ${p.url}`);
  rows.push({ payee: p.payee, url: p.url, band, vow: full.decision.verdict.vow_fired ?? null, check_route: full.graph?.route ?? null, cited_funder: citedFunder(full.decision.verdict.citations), census_funder: p.first_funder ?? null, chain: chain && { status: chain.status, route: chain.route, proposal: chain.proposal, agrees: chain.agrees } });
}

const shared = new Set(c.funders.filter((f) => f.status === "shared unnamed funder").map((f) => f.funder));
const chained = rows.filter((r) => r.chain);
const funders = new Map<string, Row[]>();
for (const r of chained) funders.set(r.cited_funder!, [...(funders.get(r.cited_funder!) ?? []), r]);
const kinshipShared = rows.filter((r) => r.vow === "kinship" && r.census_funder && shared.has(r.census_funder));
// the live Funder graph's runs on the same census (12 Dec), by funder
const fr = existsSync(join(artifactsDir(), "funder-repeat.json")) ? (JSON.parse(readFileSync(join(artifactsDir(), "funder-repeat.json"), "utf8")) as { census_at: string; rows: { test: string; funder: string; graph_label: string | null; code_label: string; run_id: string | null; error: string | null }[] }) : null;
const live = new Map<string, { labels: string[]; run_ids: string[] }>();
if (fr && fr.census_at === c.at) for (const r of fr.rows.filter((x) => (x.test === "repeat" || x.test === "routing") && !x.error)) {
  const e = live.get(r.funder) ?? { labels: [], run_ids: [] };
  e.labels.push(r.code_label);
  if (r.run_id) e.run_ids.push(r.run_id);
  live.set(r.funder, e);
}
const table = [...funders.entries()]
  .map(([f, rs]) => ({ funder: f, sellers_chained: rs.length, route: rs[0]!.chain!.route, local_proposal: rs[0]!.chain!.proposal, live: live.get(f) ?? null }))
  .sort((a, b) => b.sellers_chained - a.sellers_chained);
const summary = {
  generated_at: new Date().toISOString(),
  census_at: c.at,
  sellers: rows.length,
  check_answers: rows.filter((r) => r.check_route).length,
  cited_a_funder: rows.filter((r) => r.cited_funder).length,
  cited_matches_census: rows.filter((r) => r.cited_funder && r.cited_funder === r.census_funder).length,
  chained_sellers: chained.length,
  chained_funders: funders.size,
  shared_funders: shared.size,
  kinship_blocks_with_shared_funder: kinshipShared.length,
  kinship_blocks_chained: kinshipShared.filter((r) => r.chain).length,
  chain_agrees: chained.filter((r) => r.chain!.agrees === true).length,
  bands_changed_by_chain: 0,
  live_runs_joined: table.reduce((a, t) => a + (t.live?.run_ids.length ?? 0), 0),
};
const ART = artifactsDir();
writeFileSync(join(ART, "graph-chain.json"), JSON.stringify({ ...summary, funders: table }, null, 1) + "\n");
const n = (x: number) => x.toLocaleString("en-US");
const md = `# Two graphs, chained: Check -> Funder

Generated by \`npx tsx scripts/graph-chain.ts\` (${summary.generated_at.slice(0, 10)}), census of ${c.at.slice(0, 10)}, $0 (both graphs' steps run as code here; live, the same chain calls the console graphs).

**The chain.** The Check graph answers for a seller. When the citations it kept include \`first_funder\`, and that funder is one of the census's ${summary.shared_funders} shared unnamed funders, the funder's address, read from the Check graph's own checked answer, starts a Funder graph run with every seller it funded. The proposal goes on the receipt as \`graph.chain\`, authority \`PROPOSAL_ONLY\`, after the band is decided.

| | |
|---|---|
| sellers through the Check graph | ${n(summary.sellers)} |
| Check answers that cite a funder | ${n(summary.cited_a_funder)} (the cited address matches the census in ${n(summary.cited_matches_census)}) |
| sellers whose Check answer started the chain | **${n(summary.chained_sellers)}** |
| distinct funders the chain reached | **${summary.chained_funders} of ${summary.shared_funders}** |
| kinship BLOCKs on a shared funder that chained | ${n(summary.kinship_blocks_chained)} of ${n(summary.kinship_blocks_with_shared_funder)} |
| chain runs where the code shadow agrees | ${n(summary.chain_agrees)} of ${n(summary.chained_sellers)} |
| bands changed by the chain | **0** (checked on every seller: the script stops if one moves) |

A live check never waits on the Funder run (~6 s): the first check for a funder records the chain as \`queued\`, the run finishes in the background, and every later check for that funder's sellers carries the proposal. One run per funder per census.

## The funders the chain reaches, with their live Funder graph runs (12 Dec)

The local column is the stand-in agent (it always says \`unknown\` for an agent route). The live column is what the console graph proposed, after the code check, on the same input: ${n(summary.live_runs_joined)} live runs, ids in \`artifacts/funder-repeat.json\`.

| funder | sellers chained | route | live proposals |
|---|---|---|---|
${table.map((t) => `| \`${t.funder}\` | ${t.sellers_chained} | ${t.route} | ${t.live ? t.live.labels.join(" → ") : "-"} |`).join("\n")}
`;
writeFileSync(join(ART, "graph-chain.md"), md);
console.log(JSON.stringify(summary));
