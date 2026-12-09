/**
 * Why the graph and the single call disagreed: re-runs the Check graph (paid, one run per seller) on every seller in
 * artifacts/graph-bench.json graph_vs_single.differ and records its rationale and citations.
 *
 *   FIANGSHI_OFFLINE=0 npx tsx scripts/graph-bench-why.ts   -> artifacts/graph-bench-why.json
 */
import { loadDotEnv } from "../src/config.js";
loadDotEnv();
process.env.FIANGSHI_REPLAY = "0"; // the current census, never the 9 Nov fixture moment
const { loadCensus } = await import("../src/census.js");
const { graphId, runGraph } = await import("../src/adapters/graph.js");
const { buildCheckInput, parseCheckOutput } = await import("../src/core/graph-check.js");
const { components, score } = await import("../src/core/score.js");
const { evaluateVows } = await import("../src/core/vows.js");
const { bandForScore } = await import("../src/core/types.js");
const bench = JSON.parse((await import("node:fs")).readFileSync("artifacts/graph-bench.json","utf8"));
const urls = new Set(bench.graph_vs_single.differ.map((d: any) => d.url));
const c = loadCensus();
const out: any[] = [];
for (const p of c.payees.filter((p) => urls.has(p.url))) {
  const s = c.signals.get(p.payee)!;
  const terms = { url: p.url, price: p.price_usd, asset: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913", network: "eip155:8453", payee: p.payee, terms_hash: "x" };
  const sc = score(components(s, c.funderLabels)); const vows = evaluateVows({ signals: s, price: p.price_usd, funder_labels: c.funderLabels });
  const sil = vows.find((r: any) => r.vow === "silence")!.fired;
  const r = await runGraph(graphId("CHECK")!, buildCheckInput(terms as any, s, sc, sil ? "REVIEW" : bandForScore(sc), sil, vows, p.service, p.url), { label: "graph why" });
  const o = r.ok ? parseCheckOutput(r.text) : null;
  const row = { url: p.url, score: sc, run: r.ok ? r.run_id : null, band: o && o.ok ? o.out.band : null, rationale: o && o.ok ? o.out.rationale : (r as any).error, cites: o && o.ok ? o.out.citations.map((x: any) => x.signal + ": " + x.quote) : [] };
  out.push(row); console.log(JSON.stringify(row));
}
(await import("node:fs")).writeFileSync("artifacts/graph-bench-why.json", JSON.stringify(out, null, 1));
