/** check(url): probe -> snapshot lookup -> score -> model advice -> vows -> receipt -> ledger. */
import { probe, type ProbeResult } from "./adapters/probe.js";
import { adjudicate } from "./adapters/serv.js";
import { extractIdentity, liveTransport, type ExtractResult } from "./adapters/dolphin.js";
import { join } from "node:path";
import { replayDir, replayMode, staleHours } from "./config.js";

/** Fixture mode: a listing with no recorded Dolphin reply is a provider failure (enrichment incomplete), never a network call. */
const replayTransport = async (): Promise<unknown> => {
  throw new Error("replay: no recorded Dolphin response for this listing");
};
import { currentSettlement } from "./adapters/x402.js";
import { hashOf } from "./core/canonical.js";
import { decide, type Decision } from "./core/decide.js";
import { sanitize, components, score } from "./core/score.js";
import { evaluateVows } from "./core/vows.js";
import type { ReceiptBody } from "./core/receipt.js";
import { PayeeSignals, minBand, type Receipt, type Snapshot, type Terms } from "./core/types.js";
import { appendReceipt, ledgerPath } from "./ledger/store.js";
import { sealReceipt } from "./core/receipt.js";
import { v5Fields } from "./core/cap.js";
import { getSnapshot } from "./snapshot.js";
import { v6 } from "./core/v6.js";
import { contradicts, corroborate, operatorName } from "./core/identity.js";
import { bandForScore } from "./core/types.js";
import { validateModelOutput, type ModelAdvice } from "./core/decide.js";
import { buildCheckInput, mirrorScore, parseCheckOutput, runLocalCheckGraph, shadowCheck, type CheckGraphInput, type CheckGraphOutput, type Inventory, type Route } from "./core/graph-check.js";
import { graphId, runGraph } from "./adapters/graph.js";
import { env } from "./config.js";
import type { FunderChain } from "./funder-chain.js";

export function emptySignals(payee: string): PayeeSignals {
  return {
    payee,
    wallet_age_hours: null,
    tx_count: null,
    first_funder: null,
    funder_fanout: null,
    distinct_payers: null,
    repeat_payers: null,
    total_received_usd: null,
    appears_in_other_listings: null,
    token_asset_share: null,
    top_payer_share: null,
    dormancy_days: null,
    identity: { claims_org: null, claims_product: null, corroborated: null },
    evidence: {},
  };
}

/** Any row that fails the contract becomes all-missing signals: REVIEW, never a crash, never ALLOW. */
export function coerceSignals(raw: unknown, payee: string): PayeeSignals {
  const p = PayeeSignals.safeParse(raw);
  return p.success ? sanitize(p.data) : emptySignals(payee.toLowerCase());
}

export interface CheckResult {
  url: string;
  terms: Terms | null;
  probe_error: string | null;
  signals: PayeeSignals;
  decision: Decision;
  receipt: Receipt;
  snapshot_id: string;
  ms: number;
}

export interface CheckOpts {
  snapshot?: Snapshot;
  ledger?: string | false; // false = don't persist
  now?: Date;
  /** A probe the caller already made for this URL: reused instead of probing again, so gate and receipt see the same 402. */
  probe?: ProbeResult;
}

/** Evaluate a payee from signals directly (used by check, lab, and tests). */
export async function evaluate(terms: Terms | null, signals: PayeeSignals, labels: Snapshot["payload"]["funder_labels"]): Promise<Decision> {
  const price = terms?.price ?? null;
  const sc = score(components(signals, labels));
  const silence = evaluateVows({ signals, price, funder_labels: labels }).find((r) => r.vow === "silence")!.fired;
  const advice = await adjudicate({ terms, signals, score: sc, silence });
  return decide(signals, price, labels, advice);
}

export type Enrichment = { status: "complete" | "incomplete" | "skipped"; reason: string | null };

export interface FullEvaluation {
  decision: Decision;
  signals: PayeeSignals; // after merging Dolphin identity claims
  extraction: ExtractResult | null; // null = no seller text to extract from
  enrichment: Enrichment;
  ms: { serv: number; dolphin: number | null; total: number };
  /** set when the Check graph (SERV Graph Sharding) was asked; absent when no graph is configured */
  graph?: GraphMeta;
}

/**
 * The Check graph's run, as the receipt records it. `fallback` set = the graph failed and the single SERV call +
 * Dolphin answered instead (or, if they fail too, the verdict is degraded to REVIEW as always).
 */
export type GraphMeta = {
  id: string;
  run_id: string | null;
  route: Route | null;
  reviewer: string | null;
  steps: number | null;
  downgraded: boolean | null;
  agrees: boolean | null;
  disagreements?: string[];
  ms: number;
  fallback?: string;
  /** graph 2 of the chain: the Funder graph on the funder this run cited (src/funder-chain.ts). Never changes the band. */
  chain?: FunderChain;
};

/** Offline / test stand-ins for the graph's two agent steps: read nothing, mirror the ceiling. */
const mirrorAgents = {
  readClaims: async () => ({ claims_org: null, claims_product: null }),
  weigh: async (i: CheckGraphInput, inv: Inventory) => mirrorScore(i, inv),
};

/** Ask the Check graph. Never throws; a failed or off-schema run comes back as { ok: false } with the reason. */
export async function graphAdjudicate(input: CheckGraphInput, signals: PayeeSignals): Promise<{ ok: true; advice: ModelAdvice; claims: CheckGraphOutput["claims"]; meta: GraphMeta } | { ok: false; meta: GraphMeta }> {
  const mode = env("FIANGSHI_GRAPH_CHECK", "") ?? "";
  const id = graphId("CHECK");
  const t0 = performance.now();
  let out: CheckGraphOutput;
  let run_id: string | null = null;
  let steps: number | null = null;
  let gid: string;
  if (mode === "local" || (!id && mode === "")) {
    // local: the same seven steps run here, agents mirrored (offline demo and tests)
    gid = "local:check";
    const r = await runLocalCheckGraph(input, mirrorAgents);
    out = r.out;
    steps = r.steps.length;
  } else {
    gid = id!;
    const run = await runGraph(gid, input, { label: `graph check ${input.terms.payee.slice(0, 10)}` });
    run_id = run.run_id;
    if (!run.ok) return { ok: false, meta: { id: gid, run_id, route: null, reviewer: null, steps: null, downgraded: null, agrees: null, ms: run.ms, fallback: run.error } };
    const p = parseCheckOutput(run.text);
    if (!p.ok) return { ok: false, meta: { id: gid, run_id, route: null, reviewer: null, steps: null, downgraded: null, agrees: null, ms: run.ms, fallback: p.error } };
    out = p.out;
  }
  const sh = shadowCheck(input, out);
  // fail closed: when the graph skipped the skeptic on an ALLOW ceiling, its answer is not taken (degraded -> REVIEW)
  const validation = sh.skipped_challenge
    ? { ok: false as const, errors: ["graph: route skipped challenge_allow on an ALLOW ceiling"], checks: [], band: out.band }
    : validateModelOutput(JSON.stringify({ band: out.band, citations: out.citations, rationale: out.rationale }), signals);
  const meta: GraphMeta = {
    id: gid,
    run_id,
    route: out.route,
    reviewer: out.reviewer,
    steps: steps ?? (out.route === "read_seller" ? 6 : 5),
    downgraded: out.downgraded,
    agrees: sh.agrees,
    ...(sh.disagreements.length ? { disagreements: sh.disagreements } : {}),
    ms: Math.round(performance.now() - t0),
  };
  return { ok: true, advice: { model: `graph:${gid}`, validation, attempts: 1 }, claims: out.claims, meta };
}

/** true when the Check graph should be asked: a gr_ id is set, or FIANGSHI_GRAPH_CHECK=local */
export const checkGraphOn = () => graphId("CHECK") !== null || env("FIANGSHI_GRAPH_CHECK", "") === "local";

/**
 * Full adjudication: SERV (verdict advice) and Dolphin (identity extraction) run IN PARALLEL, each under its own
 * timeout (FIANGSHI_SERV_TIMEOUT_MS / FIANGSHI_DOLPHIN_TIMEOUT_MS). Neither can raise the band. Fail closed:
 *  - SERV fails   -> degraded REVIEW (as before); Dolphin's claims are still merged and kept as evidence.
 *  - Dolphin fails -> OPTIONAL enrichment incomplete: no band cap, no silence, identity weight renormalised away;
 *    the receipt carries enrichment:"incomplete" and the reason. SERV's citations are kept.
 * Dolphin claims only fill identity fields that are empty; they are never treated as corroborated.
 */
export async function evaluateFull(
  terms: Terms | null,
  signals: PayeeSignals,
  labels: Snapshot["payload"]["funder_labels"],
  sellerText: string | null,
  /** identity v3 corroboration context for Dolphin claims (the URL is NEVER sent to Dolphin, only used here). */
  idCtx: { url?: string | null; catalogName?: string | null; labelName?: string | null; labelType?: string | null } = {},
): Promise<FullEvaluation> {
  const t0 = performance.now();
  const price = terms?.price ?? null;
  const sc = score(components(signals, labels));
  const vowRows = evaluateVows({ signals, price, funder_labels: labels });
  const silence = vowRows.find((r) => r.vow === "silence")!.fired;

  // Expansion Round: the Check graph replaces the SERV call AND the Dolphin extraction in one run. Its band still
  // goes through decide(): validated citations, min(score, model, vows). A failed graph falls back to the path below.
  let graphMeta: GraphMeta | undefined;
  if (checkGraphOn()) {
    const input = buildCheckInput(terms, signals, sc, silence ? "REVIEW" : bandForScore(sc), silence, vowRows, sellerText, idCtx.url ?? terms?.url ?? "");
    const g = await graphAdjudicate(input, signals);
    graphMeta = g.meta;
    if (g.ok) {
      // a claim counts only if the graph's read_claims step ran and the claim is printed in the seller's own text
      const inText = (v: string | null) => (v && g.meta.route === "read_seller" && (sellerText ?? "").toLowerCase().includes(v.toLowerCase()) ? v : null);
      const merged = mergeClaims(signals, { claims_org: inText(g.claims.claims_org), claims_product: inText(g.claims.claims_product) }, "graph read_claims", idCtx);
      const enrichment: Enrichment = !sellerText
        ? { status: "skipped", reason: "no seller listing text to extract identity from" }
        : g.meta.route === "read_seller"
          ? { status: "complete", reason: null }
          : { status: "skipped", reason: `graph route ${g.meta.route}: identity claims already present or not needed` };
      const total = Math.round(performance.now() - t0);
      return { decision: decide(merged, price, labels, g.advice), signals: merged, extraction: null, enrichment, ms: { serv: total, dolphin: null, total }, graph: g.meta };
    }
    process.stderr.write(`WARN check graph failed (${g.meta.fallback}); falling back to the single SERV call\n`);
  }
  let servMs = 0;
  let dolphinMs: number | null = null;
  const [advice, extraction] = await Promise.all([
    adjudicate({ terms, signals, score: sc, silence }).finally(() => (servMs = performance.now() - t0)),
    sellerText
      ? (replayMode()
          ? extractIdentity(sellerText, replayTransport, join(replayDir(), "dolphin"))
          : extractIdentity(sellerText, liveTransport)
        ).finally(() => (dolphinMs = performance.now() - t0)) : Promise.resolve(null),
  ]);
  const merged = extraction?.claims ? mergeClaims(signals, extraction.claims, "dolphin extract", idCtx) : signals;
  const d = decide(merged, price, labels, advice);
  // Dolphin is OPTIONAL enrichment: a failure never caps the band and never fires silence; it is stamped on the receipt.
  const enrichment: Enrichment = !extraction
    ? { status: "skipped", reason: "no seller listing text to extract identity from" }
    : extraction.claims
      ? { status: "complete", reason: null }
      : { status: "incomplete", reason: extraction.error ?? "identity extraction failed" };
  return { decision: d, signals: merged, extraction, enrichment, ms: { serv: Math.round(servMs), dolphin: dolphinMs === null ? null : Math.round(dolphinMs), total: Math.round(performance.now() - t0) }, ...(graphMeta ? { graph: graphMeta } : {}) };
}

/**
 * Merge extracted identity claims (Dolphin, or the Check graph's read_claims step) into empty identity fields.
 * 2026-12-09 (F30): the "identity" evidence line is added only when code corroborated the claim. Before, an
 * uncorroborated claim added that line, which raised corroboration coverage (C) and could lift a BLOCK to REVIEW:
 * the graph red-team found it on 21 of 1,923 census sellers. An uncorroborated claim is now identical to no claim.
 */
export function mergeClaims(
  signals: PayeeSignals,
  c: { claims_org: string | null; claims_product: string | null },
  from: string,
  idCtx: { url?: string | null; catalogName?: string | null; labelName?: string | null; labelType?: string | null },
): PayeeSignals {
  if (!(c.claims_org || c.claims_product) || signals.identity.claims_org || signals.identity.claims_product) return signals;
  const sources = corroborate({ claims: [c.claims_org, c.claims_product], claimFrom: "dolphin", url: idCtx.url, catalogName: idCtx.catalogName, labelName: idCtx.labelName });
  const identity = { claims_org: c.claims_org, claims_product: c.claims_product, corroborated: sources.length > 0, sources, contradicted: contradicts([c.claims_org, c.claims_product], operatorName({ entity_name: idCtx.labelName, entity_type: idCtx.labelType })) };
  const evidence = sources.length > 0 && !signals.evidence.identity ? { ...signals.evidence, identity: `${from}: org=${c.claims_org ?? "null"}, product=${c.claims_product ?? "null"}` } : signals.evidence;
  return { ...signals, identity, evidence };
}

/** A V6 BLOCK decided at probe time: no score, no model, no data call. */
function v6Decision(reason: string): Decision {
  return {
    verdict: { band: "BLOCK", score: 0, vow_fired: "null_payee", citations: [{ signal: "payee", quote: reason }], degraded: false, model: "none (V6 probe-time gate)" },
    components: { M: null, P: null, R: null, I: null, E: null, C: null },
    score: 0,
    scoreBand: "BLOCK",
    modelBand: "BLOCK",
    modelRawBand: null,
    validation: null,
    attempts: 0,
    vows: [{ vow: "null_payee", fired: true, band: "BLOCK", reason, signal: "payee" }],
  };
}

export async function check(url: string, opts: CheckOpts = {}): Promise<CheckResult> {
  const t0 = performance.now();
  const pr = opts.probe ?? (await probe(url));
  const terms = pr.ok ? pr.terms : null;
  const payee = terms?.payee ?? "unknown";

  // V6 at PROBE TIME: a null/sink payTo is BLOCKed with a sealed receipt before any snapshot, Surf or model call ($0.00).
  if (pr.ok) {
    const g = v6({ payTo: pr.payTo_raw, asset: pr.terms.asset });
    if (g.band === "BLOCK") {
      const decision = v6Decision(`${g.rule}: ${g.reason}`);
      const body: ReceiptBody = {
        payee,
        url,
        terms_hash: pr.terms.terms_hash,
        price: pr.terms.price,
        band: "BLOCK",
        score: 0,
        vow_fired: "null_payee",
        evidence: decision.verdict.citations,
        model: { verdict: null, extractor: "none", degraded: false },
        snapshot_id: hashOf({ gate: "v6", rule: g.rule }),
        checked_at: (opts.now ?? new Date()).toISOString(),
        settlement: currentSettlement(),
        ...v5Fields(decision, null, (opts.now ?? new Date()).getTime(), staleHours()).fields,
      };
      const receipt = opts.ledger === false ? sealReceipt(body, "genesis") : appendReceipt(body, opts.ledger ?? ledgerPath());
      return { url, terms, probe_error: null, signals: emptySignals(payee), decision, receipt, snapshot_id: body.snapshot_id, ms: performance.now() - t0 };
    }
  }

  const snap = opts.snapshot ?? (await getSnapshot());
  const row = snap.payload.payees.find((p) => p.payee === payee);
  const signals = row ? coerceSignals(row, payee) : emptySignals(payee);
  const decision = await evaluate(terms, signals, snap.payload.funder_labels);
  const v = decision.verdict;
  const body: ReceiptBody = {
    payee,
    url,
    terms_hash: terms?.terms_hash ?? hashOf({ url, probe_error: pr.ok ? null : pr.error }),
    price: terms?.price ?? null,
    band: v.band,
    score: v.score,
    vow_fired: v.vow_fired ?? null,
    evidence: v.citations,
    model: { verdict: decision.modelRawBand, extractor: "fixture-identity", degraded: v.degraded },
    snapshot_id: snap.snapshot_id,
    checked_at: (opts.now ?? new Date()).toISOString(),
    settlement: currentSettlement(),
    ...v5Fields(decision, null, (opts.now ?? new Date()).getTime(), staleHours()).fields,
  };
  const receipt = opts.ledger === false ? sealReceipt(body, "genesis") : appendReceipt(body, opts.ledger ?? ledgerPath());
  return {
    url,
    terms,
    probe_error: pr.ok ? null : pr.error,
    signals,
    decision,
    receipt,
    snapshot_id: snap.snapshot_id,
    ms: performance.now() - t0,
  };
}
