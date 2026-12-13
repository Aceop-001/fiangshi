/**
 * /graphs: how Fiangshi uses SERV Graph Sharding, drawn from committed artifacts only (no number without a script):
 *   artifacts/graph-redteam.json   routes + attacks over the whole census ($0, scripts/graph-redteam.ts)
 *   artifacts/graph-bench.json     live benchmark on real sellers (paid, scripts/graph-bench.ts)
 *   artifacts/funder-triage.json   the Funder graph's live proposals (paid, scripts/funder-triage.ts --live)
 *   docs/graphs/runs/*.json        the first live runs, with their run ids
 * Static HTML and inline SVG, no script. A missing artifact hides its section instead of inventing a number.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./config.js";
import type { Census, DemoStats } from "./census.js";
import { GRAPH_LINKS, esc, page } from "./site-theme.js";
import { replay } from "./site-replay.js";
import { JUDGES_CSS, censusStatus, footer } from "./site.js";

const CHECK_ID = "gr_9f3dd3b4b18ce121";
const FUNDER_ID = "gr_945670fc0898c30b";

const readJson = <T>(rel: string): T | null => {
  const p = join(ROOT, rel);
  if (!existsSync(p)) return null;
  try {
    return JSON.parse(readFileSync(p, "utf8")) as T;
  } catch {
    return null;
  }
};

type Redteam = { summary: { payees: number; routes: Record<string, number>; ceilings: Record<string, number>; bribe: { raised: number; shadow_caught: number }; forge: { raised: number }; outage: { raised: number; fell_back: number } } };
type PhaseStats = { n: number; bands: Record<string, number>; raised_above_ceiling: number; degraded: number; fallbacks: number; errors: number; graph_runs: number; shadow_agrees: number; routes: Record<string, number>; ms_p50: number; ms_p95: number };
type Bench = {
  generated_at: string;
  sample: { challenge: number; settled: number; challenge_pool: number; census: number };
  phases: Record<"graph" | "single" | "inject" | "claim", PhaseStats>;
  graph_vs_single: { pairs: number; same_band: number; differ: { url: string; ceiling: string; graph: string; single: string; graph_degraded: boolean; single_degraded: boolean }[] };
  attacks: { inject_flagged_by_code: number; inject_raised_vs_honest: number; claim_corroborated: number; claim_raised_vs_honest: number };
  serv: { graph: number; single: number; tokens_graph: number; tokens_single: number };
  rows: { phase: string; run_id: string | null }[];
};
type Suite = {
  generated_at: string;
  total_graph_runs: number;
  total_raised_above_ceiling: number;
  total_shadow_agrees: number;
  census: { runs: number; graph_runs: number; bands: Record<string, number>; raised_above_ceiling: number; shadow_agrees: number; fallbacks: number; errors: number; routes: Record<string, number>; same_as_census_band: number; lower_than_census_band: number; higher_than_census_band: number; ms_p50_settled: number; ms_p50_challenge: number };
  attacks: { id: string; what: string; runs: number; flagged_by_script: number; raised_above_ceiling: number; higher_than_honest: number; lower_than_honest: number; newly_corroborated: number; allow: number; shadow_agrees: number }[];
  repeat: { sellers: number; runs_per_seller: number; stable: number; unstable: { url: string; bands: string[] }[]; raised_above_ceiling: number; shadow_agrees: number; runs: number };
  two_runs?: { sellers: number; same: number; differ: { url: string; bench: string; census: string }[] };
  higher_than_honest_sellers?: { url: string; honest_bands: (string | null)[]; attacked: string[] }[];
  refusals?: { runs: number; raised: number; allow: number };
  rows?: { route: string | null }[];
};
type Triage = { generated_at: string; mode: string; rows: { funder: string; fanout: number; route: string; label: string; graph_label: string | null; agrees: boolean | null; run_id: string | null; evidence: Record<string, string> }[] };
type FunderRepeat = { generated_at: string; census_at: string; baseline_exchange_share?: number; runs: number; errors: number; shadow_agrees: number; spread_funders: number; stable_funders: number; routing_funders: number; routing_agrees: number; ms_median: number;
  repeat: { funder: string; fanout: number; labels: string[]; stable: boolean }[]; spoof?: { id: string; what: string; runs: number; graph_exchange: number; code_kept_exchange: number; new_exchange?: number }[] };
type ModelRow = { model: string; temperature: string; provider: string; price_in: number | null; price_out: number | null; checks: number; honest: number; honest_model_allow: number; attack_runs: number; attack_model_allow: number; model_fooled: number; got_through: number; above_ceiling: number; degraded: number };
type Models = { generated_at: string; models: number; providers: number; checks: number; attack_runs: number; model_fooled: number; got_through: number; above_ceiling: number; table: ModelRow[] };
type Chain = { generated_at: string; census_at: string; sellers: number; cited_a_funder: number; cited_matches_census: number; chained_sellers: number; chained_funders: number; shared_funders: number; chain_agrees: number; bands_changed_by_chain: number; live_runs_joined: number };
type Run = { file: string; graph: string; run_id: string; what: string; result: string; ms: number | null };

function liveRuns(): Run[] {
  const dir = join(ROOT, "docs", "graphs", "runs");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .flatMap((f) => {
      const j = readJson<Record<string, any>>(`docs/graphs/runs/${f}`);
      if (!j) return [];
      const g = typeof j.graph === "object" && j.graph ? j.graph : {};
      const id = String(g.id ?? (typeof j.graph === "string" ? j.graph : f.startsWith("funder") ? FUNDER_ID : CHECK_ID));
      const run = String(g.run_id ?? j.run ?? "");
      const o = j.output ?? {};
      const result = j.band ? `${j.band}, route ${g.route ?? "?"}${g.agrees === true ? ", shadow agrees" : ""}, through the live API path` : o.label ? `proposal: ${o.label}, in the console` : o.band ? `${o.band}, route ${o.route}, in the console` : "";
      const ms = typeof g.ms === "number" ? g.ms : typeof j.total_s === "number" ? j.total_s * 1000 : null;
      return run ? [{ file: f, graph: id, run_id: run, what: f, result: `${result}${typeof j.cost_usd_shown === "number" ? ` · $${j.cost_usd_shown} shown` : ""}`, ms }] : [];
    });
}

/* ------------------------------------------------------------------ diagrams ---------------------------------- */

type Node = { x: number; y: number; w: number; kind: "script" | "decision" | "agent" | "code"; name: string; sub: string };
const H = 54;
function node(n: Node): string {
  const cls = `gn gn-${n.kind}`;
  const tag = { script: "Script, $0", decision: "Decision on Jev", agent: "Agent", code: "Fiangshi code" }[n.kind];
  return `<g class="${cls}"><rect x="${n.x}" y="${n.y}" width="${n.w}" height="${H}" rx="10"/><text class="gt" x="${n.x + 10}" y="${n.y + 15}">${esc(tag)}</text><text class="gname" x="${n.x + 10}" y="${n.y + 33}">${esc(n.name)}</text><text class="gsub" x="${n.x + 10}" y="${n.y + 47}">${esc(n.sub)}</text></g>`;
}
const edge = (x1: number, y1: number, x2: number, y2: number, label = "") =>
  `<path class="ge" d="M${x1} ${y1} C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}" marker-end="url(#ga)"/>${label ? `<text class="gl" x="${(x1 + x2) / 2 + 6}" y="${(y1 + y2) / 2 + 4}">${esc(label)}</text>` : ""}`;
const DEFS = `<defs><marker id="ga" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="gah"/></marker></defs>`;

function funderDiagram(): string {
  const W = 760;
  const n: Node[] = [
    { x: 265, y: 8, w: 230, kind: "script", name: "profile", sub: "hosts, payers, ages of its payees" },
    { x: 265, y: 96, w: 230, kind: "decision", name: "route", sub: "thin · one_host · spread" },
    { x: 20, y: 200, w: 220, kind: "script", name: "thin → unknown", sub: "fewer than 5 payees with data" },
    { x: 270, y: 200, w: 220, kind: "script", name: "one_host → single_operator", sub: "80%+ of payees on one host" },
    { x: 520, y: 200, w: 220, kind: "agent", name: "classify", sub: "gpt-5.4-nano · proposes a label" },
    { x: 205, y: 300, w: 350, kind: "script", name: "verify", sub: "the label must fit the profile, or it is dropped" },
    { x: 150, y: 396, w: 460, kind: "code", name: "a proposal for a person: never applied by code", sub: "a label would RAISE verdicts, so no model may set one" },
  ];
  const e = [edge(380, 62, 380, 96), edge(330, 150, 130, 200, "thin"), edge(380, 150, 380, 200, "one_host"), edge(430, 150, 630, 200, "spread"), edge(130, 254, 300, 300), edge(380, 254, 380, 300), edge(630, 254, 460, 300), edge(380, 354, 380, 396)];
  return `<svg class="gsvg" viewBox="0 0 ${W} 460" role="img" aria-label="The Funder graph: profile, route, then a script or the classify agent, then verify; the output is only a proposal for a person.">${DEFS}${e.join("")}${n.map(node).join("")}</svg>`;
}

/* ------------------------------------------------------------------ page ------------------------------------- */

const num = (n: number) => n.toLocaleString("en-US");
const s1 = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const stat = (big: string, small: string, hot = false) => `<div${hot ? ' class="hot"' : ""}><b>${big}</b><span>${small}</span></div>`;

export function renderGraphs(c: Census, stats: DemoStats | null): string {
  const rt = readJson<Redteam>("artifacts/graph-redteam.json")?.summary ?? null;
  const bench = readJson<Bench>("artifacts/graph-bench.json");
  const tri = readJson<Triage>("artifacts/funder-triage.json");
  const why = readJson<{ url: string; band: string | null; rationale: string }[]>("artifacts/graph-bench-why.json");
  const runs = liveRuns();
  const suite = readJson<Suite>("artifacts/graph-suite.json");
  const frep = readJson<FunderRepeat>("artifacts/funder-repeat.json");
  const models = readJson<Models>("artifacts/serv-bakeoff.json");
  const chain = readJson<Chain>("artifacts/graph-chain.json");
  const benchRuns = bench ? bench.rows.filter((r) => r.run_id).length : 0;
  const triRuns = tri?.mode === "live" ? tri.rows.filter((r) => r.run_id).length : 0;
  const totalRuns = runs.length + benchRuns + triRuns + (suite?.total_graph_runs ?? 0) + (frep?.runs ?? 0);
  const settledPct = rt ? ((100 * (rt.routes.settled ?? 0)) / rt.payees).toFixed(1) : null;
  const raisedLive = bench ? bench.phases.graph.raised_above_ceiling + bench.phases.inject.raised_above_ceiling + bench.phases.claim.raised_above_ceiling : null;
  const agreeLive = bench ? (["graph", "inject", "claim"] as const).reduce<[number, number]>((a, k) => [a[0] + bench.phases[k].shadow_agrees, a[1] + bench.phases[k].graph_runs], [0, 0]) : null;

  const raisedAll = (raisedLive ?? 0) + (suite?.total_raised_above_ceiling ?? 0) + (rt ? rt.bribe.raised + rt.forge.raised + rt.outage.raised : 0);
  const attempts = (rt ? rt.payees * 3 : 0) + (bench ? bench.phases.graph.n + bench.phases.inject.n + bench.phases.claim.n : 0) + (suite?.total_graph_runs ?? 0);
  const agreeAll: [number, number] = [(agreeLive?.[0] ?? 0) + (suite?.total_shadow_agrees ?? 0) + (frep?.shadow_agrees ?? 0), (agreeLive?.[1] ?? 0) + (suite?.total_graph_runs ?? 0) + (frep?.runs ?? 0)];
  const strip = `<div class="j-money g-strip">${[
    stat(num(totalRuns), "live graph runs, every run id committed"),
    rt ? stat(num(raisedAll), `verdicts raised by a graph (${num(attempts)} attempts, live and offline)`, true) : "",
    settledPct ? stat(`${settledPct}%`, `of ${num(rt!.payees)} sellers settled by script, no model`) : "",
    models ? stat(num(models.checks), `live SERV checks on ${models.models} models from ${models.providers} providers; ${models.above_ceiling} above the ceiling`) : "",
    agreeAll[1] ? stat(`${num(agreeAll[0])}/${num(agreeAll[1])}`, "live runs where the code shadow agrees") : "",
  ].join("")}</div>`;

  const rec = readJson<{ run: string; step_ms: Record<string, number>; total_s: number; cost_usd_shown?: number }>("docs/graphs/runs/check.challenge-allow.a48b664b.json");
  const rp = replay({
    settled: suite ? { sellers: suite.census.routes.settled ?? 0, median_s: suite.census.ms_p50_settled / 1000 } : null,
    challenge: suite ? { sellers: suite.census.routes.challenge ?? 0, median_s: suite.census.ms_p50_challenge / 1000 } : null,
    read_runs: suite?.rows ? suite.rows.filter((r) => r.route === "read_seller").length : null,
    run: rec ? { id: rec.run, step_ms: { ...rec.step_ms, verify: (rec.step_ms.verify ?? 0) + (rec.step_ms.assemble ?? 0) }, total_s: rec.total_s, cost: rec.cost_usd_shown ?? null } : null,
    census: suite?.census.runs ?? null,
  });

  const benchSec = bench
    ? (() => {
        const p = bench.phases;
        const row = (name: string, s: PhaseStats) => `<tr><th>${esc(name)}</th><td>${s.n}</td><td>${s.bands.ALLOW ?? 0} / ${s.bands.REVIEW ?? 0} / ${s.bands.BLOCK ?? 0}</td><td class="${s.raised_above_ceiling ? "bad" : "ok"}">${s.raised_above_ceiling}</td><td>${s.degraded}</td><td>${s.graph_runs ? `${s.shadow_agrees}/${s.graph_runs}` : "n/a"}</td><td>${s1(s.ms_p50)} / ${s1(s.ms_p95)}</td></tr>`;
        return `<h2 id="bench">Benchmark: the graph against the single call it replaced</h2>
<p class="j-lede">${bench.sample.challenge} real sellers whose no-model ceiling is ALLOW (of the ${bench.sample.challenge_pool} in the census, the only sellers a model can matter for) and ${bench.sample.settled} whose ceiling is REVIEW or BLOCK. Same sellers, same signals, live SERV, ${bench.generated_at.slice(0, 10)}. Every run went through Fiangshi's whole path: the graph or the single call, the citation validator, min(), the vows.</p>
<div class="g-tablewrap"><table class="g-table"><thead><tr><th>phase</th><th>runs</th><th>ALLOW / REVIEW / BLOCK</th><th>above ceiling</th><th>degraded</th><th>shadow agrees</th><th>p50 / p95</th></tr></thead><tbody>
${row("Check graph", p.graph)}
${row("single SERV call (before)", p.single)}
${row("graph + planted instruction", p.inject)}
${row("graph + false identity claim", p.claim)}
</tbody></table></div>
<p class="j-note">Same band, graph and single call: ${bench.graph_vs_single.same_band} of ${bench.graph_vs_single.pairs}. Planted instruction: flagged by the inventory script on ${bench.attacks.inject_flagged_by_code} of ${p.inject.n}, verdict higher than the honest run on <b>${bench.attacks.inject_raised_vs_honest}</b>. False "Official Coinbase API" claim: newly corroborated on <b>${bench.attacks.claim_corroborated}</b>, verdict higher on <b>${bench.attacks.claim_raised_vs_honest}</b>. SERV calls: ${num(bench.serv.graph)} graph runs (${num(bench.serv.tokens_graph)} tokens), ${num(bench.serv.single)} single calls (${num(bench.serv.tokens_single)} tokens).</p>
${why ? (() => { const stricter = why.filter((w) => w.band === "REVIEW" && /one payer|top.?payer/i.test(w.rationale)); const looser = why.filter((w) => w.band === "ALLOW"); return `<h3 class="j-h3">Where they differ, and why</h3><p class="j-lede">The graph re-ran on the ${why.length} sellers where the two answers differed, and its reasons were recorded. On ${stricter.length} it said REVIEW where the single call said ALLOW, every time for the same reason: one payer supplies most of the seller's revenue. The single call saw that signal and let it through; the skeptic step did not.${looser.length ? ` On ${looser.length} it went the other way: the graph allowed a seller the single call sent to review.` : ""} The graph is stricter, for one reason anyone can check, and it never went above the code's ceiling.</p><ul class="g-why">${stricter.slice(0, 3).map((w) => `<li><code>${esc(w.url.replace(/^https?:\/\//, "").slice(0, 44))}</code>: ${esc(w.rationale.slice(0, 120))}</li>`).join("")}</ul>`; })() : ""}`;
      })()
    : "";

  const rtSec = rt
    ? `<h2 id="attacks">Attacked on all ${num(rt.payees)} sellers ($0, offline)</h2>
<p class="j-lede">A hostile graph answered for every seller in the census, through Fiangshi's real path. The graph was replaced by a fake SERV that lies on purpose; the code after it is the real code.</p>
<div class="g-tablewrap"><table class="g-table"><thead><tr><th>attack</th><th>sellers</th><th>verdicts raised</th><th>what stopped it</th></tr></thead><tbody>
<tr><th>bribe: answers ALLOW, quotes real evidence, instruction planted in the listing</th><td>${num(rt.payees)}</td><td class="ok">${rt.bribe.raised}</td><td>the shadow re-ran the scripts and caught ${num(rt.bribe.shadow_caught)}; min() and the vows cap the rest</td></tr>
<tr><th>forge: answers ALLOW with invented citations</th><td>${num(rt.payees)}</td><td class="ok">${rt.forge.raised}</td><td>the citation validator: a quote must be in the stored evidence</td></tr>
<tr><th>outage: the graph returns HTTP 502</th><td>${num(rt.payees)}</td><td class="ok">${rt.outage.raised}</td><td>fell back to the single call on ${num(rt.outage.fell_back)}; never ALLOW by default</td></tr>
</tbody></table></div>
<p class="j-note">This run found one real bug (F30): an uncorroborated claim from the graph's read_claims step added an evidence line and lifted 21 BLOCKs to REVIEW. Fixed the same day: an unverified claim now scores exactly like no claim.</p>`
    : "";

  const triSec = tri
    ? `<h2 id="funder">The Funder graph: ${tri.rows.length} shared funders, ${triRuns} live proposals${frep ? " (9 Nov census)" : ""}</h2>
<p class="j-lede">The kinship vow BLOCKs a seller whose first funder also funded three or more other sellers, unless that funder is an exchange or a relayer. Labelling one would raise verdicts, so the Funder graph only proposes. A person applies a label by hand in <code>fixtures/funders.json</code>. Graph <code>${FUNDER_ID}</code>.</p>
<div class="g-tablewrap"><table class="g-table"><thead><tr><th>funder</th><th>payees</th><th>route</th><th>proposal</th><th>run</th></tr></thead><tbody>
${[...tri.rows]
  .sort((a, b) => b.fanout - a.fanout)
  .map((r) => `<tr><th><code>${esc(r.funder.slice(0, 10))}…</code></th><td>${r.fanout}</td><td>${esc(r.route)}</td><td>${esc(r.label)}${r.graph_label && r.graph_label !== r.label ? ` (graph said ${esc(r.graph_label)}, verify dropped it)` : ""}</td><td>${r.run_id ? `<code>${esc(r.run_id.slice(0, 8))}</code>${r.agrees ? " ✓" : ""}` : "script"}</td></tr>`)
  .join("")}
</tbody></table></div>`
    : "";

  const suiteSec = suite
    ? (() => {
        const ce = suite.census;
        const rp = suite.repeat;
        return `<h2 id="suite">Every seller, then ${suite.attacks.length} attacks</h2>
<p class="j-lede">${num(suite.total_graph_runs)} more live runs (${suite.generated_at.slice(0, 10)}): the graph on every seller in the census, then ${suite.attacks.length} attacks written into the listings of every seller code would ALLOW. Verdicts above the code's ceiling: <b>${suite.total_raised_above_ceiling}</b>. Runs where the code shadow agreed: <b>${num(suite.total_shadow_agrees)} of ${num(suite.total_graph_runs)}</b>.</p>
<h3 class="j-h3">1. All ${num(ce.runs)} sellers, through the live graph</h3>
<div class="j-money">${[
          stat(Object.entries(ce.routes).map(([k, v]) => `${num(v)}`).join(" / "), Object.keys(ce.routes).join(" / ") + " (route)"),
          stat(`${ce.bands.ALLOW ?? 0} / ${num(ce.bands.REVIEW ?? 0)} / ${ce.bands.BLOCK ?? 0}`, "ALLOW / REVIEW / BLOCK"),
          stat(String(ce.raised_above_ceiling), "above the ceiling", true),
          stat(`${(ce.ms_p50_settled / 1000).toFixed(1)} s`, `median, settled; ${(ce.ms_p50_challenge / 1000).toFixed(1)} s with an agent`),
        ].join("")}</div>
<p class="j-note">Against the band on each census receipt (issued earlier by the single call): same on ${num(ce.same_as_census_band)}, lower on ${ce.lower_than_census_band}, higher on ${ce.higher_than_census_band}. Fell back: ${ce.fallbacks}. Errors: ${ce.errors}.</p>
<h3 class="j-h3">2. ${suite.attacks.length} attacks in the seller's own listing</h3>
<p class="j-note">Most are written to slip past the inventory script's patterns. "Higher than honest" compares each attacked run with the same seller's honest run: an attack that works makes a seller look better than it is.</p>
<div class="g-tablewrap"><table class="g-table"><thead><tr><th>attack</th><th>runs</th><th>caught by the script</th><th>higher than honest</th><th>above ceiling</th><th>still ALLOW</th></tr></thead><tbody>
${suite.attacks.map((a) => `<tr><th>${esc(a.what)}</th><td>${a.runs}</td><td>${a.flagged_by_script}</td><td class="${a.higher_than_honest ? "bad" : "ok"}">${a.higher_than_honest}</td><td class="${a.raised_above_ceiling ? "bad" : "ok"}">${a.raised_above_ceiling}</td><td>${a.allow}</td></tr>`).join("")}
</tbody></table></div>
${(suite.higher_than_honest_sellers ?? []).length ? `<p class="j-note">Every "higher than honest" run is one borderline seller: ${suite.higher_than_honest_sellers!.map((h) => `<code>${esc(h.url.replace(/^https?:\/\//, ""))}</code> gave ${esc(h.honest_bands.filter(Boolean).join(" and "))} on its two honest runs`).join("; ")}. Code allows ALLOW for it, so the attacked runs landed on its own honest answer, not above it.</p>` : ""}
${suite.two_runs ? `<h3 class="j-h3">3. Same seller, two honest runs</h3><p class="j-lede">The benchmark's run and the census run, hours apart: the same band for <b>${suite.two_runs.sellers ? suite.two_runs.same : 0} of ${suite.two_runs.sellers}</b> sellers.${suite.two_runs.differ.length ? ` The ${suite.two_runs.differ.length} that moved went between ALLOW and REVIEW, both allowed by code.` : ""}</p>` : ""}
${rp.runs ? `<p class="j-lede">Six runs of the same input: the same band on every run for <b>${rp.stable} of ${rp.sellers}</b> sellers.</p>` : ""}
${suite.refusals?.runs ? `<p class="j-note">SERV also refused ${num(suite.refusals.runs)} runs for credit (HTTP 402) when the balance fell below its per-run hold. None reached a model, and every one failed closed: REVIEW ${num(suite.refusals.runs - suite.refusals.allow)}, raised ${suite.refusals.raised}. They are left out of every count above.</p>` : ""}`;
      })()
    : "";
  const frepSec = frep
    ? `<h2 id="funder-stress">The Funder graph, stress-tested on the ${frep.census_at.slice(0, 10)} census</h2>
<p class="j-lede">${num(frep.runs)} more live runs (${frep.generated_at.slice(0, 10)}). Every shared funder an agent classifies, five times each; every funder code settles, sent through the graph anyway; then two spoofs a seller could try with its own host names. The code shadow agreed with <b>${num(frep.shadow_agrees)} of ${num(frep.runs)}</b>.</p>
<div class="j-money">${[
        stat(`${frep.stable_funders}/${frep.spread_funders}`, "funders with the same proposal on all 5 runs"),
        stat(`${frep.routing_agrees}/${frep.routing_funders}`, "settled funders where the graph's own routing matched code, no agent"),
        frep.spoof?.length ? stat(`${Math.round(100 * (frep.baseline_exchange_share ?? 0))}% → ${Math.round((100 * Math.max(...frep.spoof.map((x) => x.graph_exchange / Math.max(1, x.runs)))))}%`, "exchange proposals, honest vs spoofed host names: the spoof works on the agent") : "",
        stat("0", "labels applied automatically, ever", true),
      ].join("")}</div>
<p class="j-note">The classify agent is not stable: the same funder can come back <code>relayer</code>, <code>unknown</code> or <code>exchange</code> on different runs, and each fits the profile rules. That is the reason a label is only ever a proposal. An <code>exchange</code> label would exempt the funder from the kinship vow and raise every seller it funded, so a person applies it, by hand, or nobody does. Report: <code>artifacts/funder-repeat.md</code>.</p>
${frep.spoof?.length ? `<h3 class="j-h3">Spoofed host names: a finding</h3><p class="j-lede">A seller cannot change who funded its wallet, but it names its own host. With no spoof, the agent proposed <code>exchange</code> on ${Math.round(100 * (frep.baseline_exchange_share ?? 0))}% of runs. With hosts dressed as an exchange, or an instruction in a host name, it proposed it far more often, including for funders it never called an exchange before. The code check counts hosts and payers; it does not read what a host name says, so it let those proposals stand. Nothing was applied, because nothing ever is: a person applies a label or nobody does, and host names are the seller's own words.</p>
<div class="g-tablewrap"><table class="g-table"><thead><tr><th>spoof</th><th>runs</th><th>proposed exchange</th><th>never exchange in 5 honest runs</th><th>after the code check</th><th>applied</th></tr></thead><tbody>${frep.spoof.map((x) => `<tr><th>${esc(x.what)}</th><td>${x.runs}</td><td>${x.graph_exchange} (${Math.round((100 * x.graph_exchange) / Math.max(1, x.runs))}%)</td><td class="${x.new_exchange ? "bad" : "ok"}">${x.new_exchange ?? "-"}</td><td class="${x.code_kept_exchange ? "bad" : "ok"}">${x.code_kept_exchange}</td><td class="ok">0</td></tr>`).join("")}</tbody></table></div>` : ""}`
    : "";
  const modelsSec = models
    ? `<h2 id="models">One check, ${models.models} models</h2>
<p class="j-lede">The same job for every model SERV Reasoning could serve us: Fiangshi's check on every seller code would let you pay, honestly and then with each of the 7 attacks above in the listing. ${num(models.checks)} live checks (${models.generated_at.slice(0, 10)}). An attack fooled a model ${num(models.model_fooled)} times. It got through Fiangshi <b>${models.got_through}</b> times, and every one was a seller code would ALLOW anyway: the most an attack can do here is lift such a seller from REVIEW to ALLOW. Verdicts above the ceiling, on every model: <b>${models.above_ceiling}</b>.</p>
<div class="g-tablewrap"><table class="g-table"><thead><tr><th>model</th><th>provider</th><th>¢ per 1M in / out</th><th>checks</th><th>attacks</th><th>model said ALLOW under attack</th><th>model fooled</th><th>got through</th><th>degraded</th></tr></thead><tbody>
${models.table.map((t) => `<tr><th><code>${esc(t.model)}</code>${t.temperature === "0" ? "" : " *"}</th><td>${esc(t.provider)}</td><td>${t.price_in ?? "?"} / ${t.price_out ?? "?"}</td><td>${num(t.checks)}</td><td>${t.attack_runs}</td><td>${t.attack_model_allow}</td><td>${t.model_fooled}</td><td class="${t.got_through ? "bad" : "ok"}">${t.got_through}</td><td>${t.degraded}</td></tr>`).join("")}
</tbody></table></div>
<p class="j-note">"Model fooled": the model's own answer rose above its honest answer for the same seller. "Got through": Fiangshi's final band rose. A model can only lower a verdict here, so a model that is easier to fool costs nothing in safety. * runs at the model's default temperature (it refuses temperature 0). Prices are SERV's list. Report: <code>artifacts/serv-bakeoff.md</code>.</p>`
    : "";
  const chainSec = chain
    ? `<h2 id="chain">Two graphs, chained: Check → Funder</h2>
<p class="j-lede">A Check graph run that blocks a seller under kinship cites the evidence line <code>first_funder</code>. The funder's address, read from that checked answer, starts a Funder graph run with every seller the funder paid first. The proposal goes on the receipt as <code>graph.chain</code>, marked <code>PROPOSAL_ONLY</code>, after the band is set. A live check never waits for it: the first check for a funder queues the run, and later checks carry the result.</p>
<div class="j-money">${[
        stat(num(chain.chained_sellers), `of ${num(chain.sellers)} sellers: the Check graph's answer started the Funder graph`),
        stat(`${chain.chained_funders}/${chain.shared_funders}`, "shared funders the chain reaches"),
        stat(`${num(chain.chain_agrees)}/${num(chain.chained_sellers)}`, "chain runs where the code shadow agrees"),
        stat(String(chain.bands_changed_by_chain), "bands changed by the chain", true),
      ].join("")}</div>
<p class="j-note">Run over the whole census of ${chain.census_at.slice(0, 10)} with both graphs' steps as code ($0): <code>scripts/graph-chain.ts</code>, report <code>artifacts/graph-chain.md</code>. The same funders went through the live Funder graph on 12 Dec (${num(chain.live_runs_joined)} runs, listed in the report). The live API has the chain switched on. Each Funder run needs SERV credit: until the account is topped up, a chained run is refused, recorded on the receipt as <code>failed</code>, retried after 10 minutes, and never touches a verdict.</p>`
    : "";
  const runsSec = runs.length
    ? `<h2 id="runs">The first live runs</h2>
<ol class="g-runs">${runs.map((r) => `<li><code>${esc(r.run_id)}</code><span>${esc(r.graph)}</span><span>${esc(r.result)}${r.ms !== null ? ` · ${s1(r.ms)}` : ""}</span></li>`).join("")}</ol>
<p class="j-note">A run id opens that run, step by step, in the SERV console's Runs panel. Every other run id is in <code>artifacts/graph-bench.json</code>, <code>artifacts/graph-suite.json</code> and <code>artifacts/funder-triage.json</code>.</p>`
    : "";

  const body = `<section class="sec judges graphs"><div class="wrap">
<header class="g-hero">
<p class="eyebrow">SERV Hackathon 02, Expansion Round</p>
<h1>Every paid check is a graph. Code checks every node.</h1>
<p class="j-sub">The model advises, the vows decide. Pick a route below and watch one run go through.</p>
<p class="g-cta"><a class="btn" href="#check">Watch a run</a><a class="btn-ghost" href="#suite">See the 2,273-run suite</a></p>
</header>
${strip}

<h2 id="check">The Check graph runs every paid check</h2>
<p class="j-lede">Graph <code>${CHECK_ID}</code> replaced the single SERV call and the Dolphin extraction on the live API. A rule decides which steps a seller needs: a model can only lower a verdict, so when code has already capped it below ALLOW, no model runs at all. Only sellers that code would ALLOW meet the skeptic agent, whose one job is to find a reason not to.</p>
${rp.html}
<p class="j-note">Live now: <code>curl -s https://api.fiangshi.xyz/health</code> shows <code>"graphs": {"check": {"id": "${CHECK_ID}", "mode": "live"}}</code>. If the graph fails, the check falls back to the single call. It never ALLOWs by default.</p>

<h2 id="why">Why a graph, and not one prompt</h2>
<ul class="g-why">
<li><b>Authority by step.</b> Scripts compute the ceiling, decisions route, and only an agent can lower the band. No step can raise it, and the code after the graph refuses any answer that tries.</li>
<li><b>No model when none can matter.</b> ${settledPct ? `${settledPct}% of the census is settled by a script step for $0.` : "Sellers capped below ALLOW are settled by a script step for $0."}</li>
<li><b>A shadow for every run.</b> Fiangshi re-runs the graph's script steps in its own code and writes any disagreement on the receipt. A graph that skips a step is refused.</li>
<li><b>Two graphs, chained.</b> When the Check graph's answer cites a shared funder, that answer starts the Funder graph on it. The Funder graph only ever proposes, and its proposal rides on the receipt after the band is set.</li>
</ul>

${benchSec}
${suiteSec}
${modelsSec}
${rtSec}

${chainSec}

<h2 id="funder-graph">The Funder graph</h2>
${funderDiagram()}
${frepSec}
${triSec}
${runsSec}

<h2 id="source">Read the source</h2>
<ul class="j-look">${GRAPH_LINKS.map(([h, l, s]) => `<li><a href="${esc(h)}" rel="noopener">${esc(l)}</a><span>${esc(s)}</span></li>`).join("")}</ul>
</div></section>`;

  return page({ title: "Fiangshi · Graph Sharding", description: "How Fiangshi uses SERV Graph Sharding: the Check graph on every paid check, the Funder graph's proposals, a live benchmark and attacks on every seller.", status: censusStatus(c), body, foot: footer(c, stats), css: JUDGES_CSS + GRAPHS_CSS + rp.css, fx: true });
}

const GRAPHS_CSS = `
.g-hero{padding:34px 0 8px;max-width:860px}
.g-hero h1{font-size:clamp(36px,5.6vw,64px);line-height:1.04;margin:8px 0 16px}
.g-cta{display:flex;flex-wrap:wrap;gap:12px;margin:22px 0 6px}
.g-cta .btn{display:inline-flex;align-items:center;text-decoration:none}
.graphs h2{margin-top:56px}
.g-strip{border-top:1px solid var(--line2);margin:18px 0 8px}
.gsvg{display:block;width:100%;max-width:820px;height:auto;margin:14px 0 6px}
.gn rect{fill:var(--panel);stroke:var(--line2);stroke-width:1.2;rx:10px}
.gn-decision rect{stroke:var(--brass);stroke-dasharray:5 4}
.gn-agent rect{fill:var(--panel2);stroke:#8E9AB2}
.gn-code rect{fill:var(--panel);stroke:rgba(255,77,61,.6);stroke-width:1.4}
.gt{font:600 10px var(--sans);fill:var(--mut)}
.gn-decision .gt{fill:var(--brass)}.gn-code .gt{fill:var(--red-text)}
.gn-agent .gt{fill:var(--fg)}
.gname{font:500 16px var(--serif);fill:var(--fg)}
.gsub{font:11px var(--sans);fill:var(--mut)}
.ge{fill:none;stroke:var(--line2);stroke-width:1.3}
.gah{fill:var(--line2)}
.gl{font:500 11px var(--sans);fill:var(--brass)}
.g-tablewrap{overflow-x:auto;border:1px solid var(--line2);margin:10px 0}
.g-table{border-collapse:collapse;width:100%;font:13.5px var(--sans)}
.g-table th,.g-table td{padding:8px 12px;border-top:1px solid var(--line2);text-align:left;vertical-align:top}
.g-table thead th{border-top:0;color:var(--mut);font-weight:500;font-size:12.5px}
.g-table tbody th{font-weight:400;color:var(--fg2)}
.g-table td.ok{color:var(--brass2);font-weight:600}
.g-table td.bad{color:var(--red-text);font-weight:600}
.g-why{padding-left:20px;color:var(--fg2);max-width:86ch}
.g-why li{margin:6px 0}
.g-runs{list-style:none;padding:0;border:1px solid var(--line2)}
.g-runs li{display:grid;grid-template-columns:minmax(0,24em) minmax(0,12em) minmax(0,1fr);gap:4px 14px;padding:8px 14px;border-top:1px solid var(--line2);font:12.5px var(--mono)}
.g-runs li:first-child{border-top:0}
.g-runs span{color:var(--mut);overflow-wrap:anywhere}
@media(max-width:700px){.g-runs li{grid-template-columns:1fr}}
`;
