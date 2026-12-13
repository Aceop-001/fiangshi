/**
 * Graph chaining (Expansion Round, 2026-12-13): the Check graph's output starts a Funder graph run.
 *
 * Trigger, from the Check graph's own answer: it ran (no fallback) and one of the citations it kept is `first_funder`
 * ("first inbound transfer from 0x…"). Those citations passed the graph's verify step and our validator, so the quote is
 * word for word in the evidence. The cited funder, if it is one of the census's shared unnamed funders (the wallets the
 * kinship vow counts), goes into the Funder graph with every seller it funded.
 *
 * The result rides on the receipt as graph.chain, with authority PROPOSAL_ONLY. It is recorded AFTER the band is decided
 * and never feeds back into it: a funder label would exempt sellers from kinship and raise verdicts, so only a person
 * applies one (fixtures/funders.json), never this code.
 *
 * Latency: a live Funder run takes ~6 s, and a paid check must stay fast. So a check never waits on a live run: the first
 * check for a funder records the chain as "queued" and the run finishes in the background; every later check for any of
 * that funder's sellers carries the cached proposal. One run per funder per census. A failed run is retried after 10 min.
 * Live when FIANGSHI_GRAPH_FUNDER_ID is set. Local (the same steps in code, a stand-in agent, $0, at once) only when asked:
 * FIANGSHI_GRAPH_CHECK=local or FIANGSHI_GRAPH_FUNDER=local. Otherwise, or with FIANGSHI_GRAPH_CHAIN=off, no chain:
 * a production receipt never carries a stand-in's proposal.
 */
import type { Census } from "./census.js";
import { funderRoute, parseFunderOutput, profile, runLocalFunderGraph, shadowFunder, type FunderGraphInput } from "./core/graph-funder.js";
import { graphId, runGraph } from "./adapters/graph.js";
import { env } from "./config.js";

export type FunderChain = {
  graph: "funder";
  id: string;
  funder: string;
  status: "done" | "queued" | "failed";
  run_id: string | null;
  route: "thin" | "one_host" | "spread" | null;
  /** the label after the code check (verifyProposal), not the agent's raw word */
  proposal: string | null;
  agrees: boolean | null;
  authority: "PROPOSAL_ONLY";
  error?: string;
};

const ADDR = /0x[0-9a-fA-F]{40}/;
/** The funder the Check graph cited, from its kept first_funder citation. */
export function citedFunder(citations: { signal: string; quote: string }[]): string | null {
  const c = citations.find((x) => x.signal === "first_funder");
  const m = c ? ADDR.exec(c.quote) : null;
  return m ? m[0].toLowerCase() : null;
}

const hostOf = (u: string) => {
  try {
    return new URL(u).host.toLowerCase();
  } catch {
    return null;
  }
};
/** The Funder graph's input for one shared unnamed funder: every census seller it funded. Null for any other wallet. */
export function funderInput(c: Census, funder: string): FunderGraphInput | null {
  const row = c.funders.find((f) => f.funder === funder && f.status === "shared unnamed funder");
  if (!row) return null;
  return {
    funder,
    fanout: row.payees,
    payees: c.payees
      .filter((p) => p.first_funder === funder)
      .map((p) => {
        const s = c.signals.get(p.payee);
        return { payee: p.payee, host: hostOf(p.url), price_usd: p.price_usd, wallet_age_hours: s?.wallet_age_hours ?? null, distinct_payers: s?.distinct_payers ?? null, total_received_usd: s?.total_received_usd ?? null, band: p.band };
      }),
  };
}

/** "local" only when asked for; "live" when the Funder graph id is set; otherwise no chain (never a stand-in in production). */
export function chainMode(): "off" | "local" | "live" {
  if (env("FIANGSHI_GRAPH_CHAIN", "on") === "off") return "off";
  if (env("FIANGSHI_GRAPH_CHECK", "") === "local" || env("FIANGSHI_GRAPH_FUNDER", "") === "local") return "local";
  return graphId("FUNDER") ? "live" : "off";
}
const localMode = () => chainMode() === "local";
const base = (id: string, funder: string): Omit<FunderChain, "status"> => ({ graph: "funder", id, funder, run_id: null, route: null, proposal: null, agrees: null, authority: "PROPOSAL_ONLY" });

async function runChain(input: FunderGraphInput): Promise<FunderChain> {
  if (localMode()) {
    const r = await runLocalFunderGraph(input, async (_i, p) => ({ label: "unknown", citations: [{ signal: "hosts", quote: p.evidence.hosts! }], rationale: "local mode: no model ran; a person should read the profile" }));
    const sh = shadowFunder(input, r.out);
    return { ...base("local:funder", input.funder), status: "done", route: sh.route, proposal: sh.label, agrees: sh.agrees };
  }
  const id = graphId("FUNDER")!;
  const run = await runGraph(id, input, { label: `graph funder (chained) ${input.funder.slice(0, 10)}` });
  if (!run.ok) return { ...base(id, input.funder), status: "failed", run_id: run.run_id, route: funderRoute(profile(input)), error: `${run.status ?? ""} ${run.error}`.trim().slice(0, 160) };
  const p = parseFunderOutput(run.text);
  if (!p.ok) return { ...base(id, input.funder), status: "failed", run_id: run.run_id, route: funderRoute(profile(input)), error: p.error.slice(0, 160) };
  const sh = shadowFunder(input, p.out);
  return { ...base(id, input.funder), status: "done", run_id: run.run_id, route: sh.route, proposal: sh.label, agrees: sh.agrees };
}

const done = new Map<string, FunderChain>();
const failedAt = new Map<string, number>();
const inflight = new Map<string, Promise<FunderChain>>();
const RETRY_MS = 10 * 60_000;
/** tests: forget every cached chain */
export function resetFunderChain(): void {
  done.clear();
  failedAt.clear();
  inflight.clear();
}

/**
 * The chain for one checked seller, or null when there is none (chain off, the Check graph fell back or did not run, no
 * first_funder citation, or the funder is not a shared unnamed funder). Never throws; never changes a band.
 */
export async function chainFunder(c: Census, graph: { fallback?: string } | null | undefined, citations: { signal: string; quote: string }[]): Promise<FunderChain | null> {
  if (chainMode() === "off" || !graph || graph.fallback) return null;
  const funder = citedFunder(citations);
  const input = funder ? funderInput(c, funder) : null;
  if (!funder || !input) return null;
  const key = `${c.at}|${funder}`;
  const hit = done.get(key);
  if (hit) return hit;
  const local = localMode();
  const lastFail = failedAt.get(key);
  if (lastFail !== undefined && Date.now() - lastFail < RETRY_MS) return { ...base(local ? "local:funder" : graphId("FUNDER")!, funder), status: "failed", error: "last run failed; retried after 10 min" };
  let p = inflight.get(key);
  if (!p) {
    p = runChain(input)
      .catch((e: unknown): FunderChain => ({ ...base(graphId("FUNDER") ?? "local:funder", funder), status: "failed", error: String((e as Error)?.message ?? e).slice(0, 160) }))
      .then((r) => {
        if (r.status === "done") done.set(key, r);
        else failedAt.set(key, Date.now());
        inflight.delete(key);
        return r;
      });
    inflight.set(key, p);
  }
  // local runs are code, instant: wait. A live run is ~6 s: never hold the paid check for it.
  if (local) return p;
  return { ...base(graphId("FUNDER")!, funder), status: "queued" };
}
