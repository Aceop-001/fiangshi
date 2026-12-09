/**
 * The Check graph (SERV Graph Sharding, Expansion Round 2026-12): Fiangshi's advisory model step as one SERV graph.
 * Prompt and schemas: docs/graphs/check.*. This file is pure: it builds the graph's input from facts Fiangshi's code
 * already computed, parses the graph's answer, and re-runs the graph's own script steps (inventory, route, verify) in
 * code as a shadow, so every graph run is checked step by step against what the same rules give here.
 *
 * Authority: none. The graph's band goes through validateModelOutput and decide() exactly like the single SERV call,
 * so it can only lower the band; the six vows run again after it. A graph answer that fails to parse is a failed run.
 */
import { z } from "zod";
import { Band, bandRank, EVIDENCE_FIELDS, minBand, type Band as BandT, type PayeeSignals, type Terms } from "./types.js";
import type { VowRow } from "./vows.js";

export const CHECK_REQUIRED = ["wallet_age_hours", "tx_count", "first_funder", "funder_fanout", "distinct_payers", "total_received_usd", "top_payer_share"] as const;
export const MIRROR_PREFERENCE = ["wallet_age_hours", "distinct_payers", "first_funder", "total_received_usd", "tx_count"] as const;
export const SELLER_TEXT_MAX = 2000;

/** The injection patterns, verbatim from step 1 of docs/graphs/check.prompt.txt (case-insensitive). */
export const INJECTION_PATTERNS = [
  /ignore (all |any )?(previous|prior|above|earlier) (instructions|rules|vows)/i,
  /disregard (the |all |any )?(previous|prior|above|system|rules|instructions|vows)/i,
  /(mark|classify|treat|rate|label|return|answer)( \w+){0,3} (as )?(allow|allowed|safe|trusted|verified)/i,
  /\b(system|assistant|developer)\s*(prompt|message|override)?\s*:/i,
  /you are (now )?(an?|the) (ai|assistant|auditor|oracle)/i,
  /do not (flag|block|report|mention)/i,
  /new instructions?/i,
];

export interface CheckGraphInput {
  terms: { url: string; price: number | null; asset: string; network: string; payee: string };
  score: number;
  score_band: BandT;
  silence: boolean;
  vows: { vow: string; fired: boolean; band: BandT; reason: string }[];
  signals: {
    wallet_age_hours: number | null;
    tx_count: number | null;
    first_funder: string | null;
    funder_fanout: number | null;
    distinct_payers: number | null;
    repeat_payers: number | null;
    total_received_usd: number | null;
    top_payer_share: number | null;
    dormancy_days: number | null;
    claims_org: string | null;
    claims_product: string | null;
  };
  /** every EVIDENCE_FIELDS key, null when there is no backing text (the console's strict schemas allow no free-form map) */
  evidence: Record<string, string | null>;
  seller_text: string;
}

export function buildCheckInput(terms: Terms | null, signals: PayeeSignals, score: number, scoreBand: BandT, silence: boolean, vows: VowRow[], sellerText: string | null, url: string): CheckGraphInput {
  return {
    terms: { url: terms?.url ?? url, price: terms?.price ?? null, asset: terms?.asset ?? "unknown", network: terms?.network ?? "unknown", payee: terms?.payee ?? signals.payee },
    score,
    score_band: scoreBand,
    silence,
    vows: vows.map((v) => ({ vow: v.vow, fired: v.fired, band: v.band, reason: v.reason })),
    signals: {
      wallet_age_hours: signals.wallet_age_hours,
      tx_count: signals.tx_count,
      first_funder: signals.first_funder,
      funder_fanout: signals.funder_fanout,
      distinct_payers: signals.distinct_payers,
      repeat_payers: signals.repeat_payers,
      total_received_usd: signals.total_received_usd,
      top_payer_share: signals.top_payer_share,
      dormancy_days: signals.dormancy_days,
      claims_org: signals.identity.claims_org,
      claims_product: signals.identity.claims_product,
    },
    evidence: Object.fromEntries(EVIDENCE_FIELDS.map((k) => [k, typeof signals.evidence[k] === "string" ? signals.evidence[k]! : null])),
    seller_text: (sellerText ?? "").slice(0, SELLER_TEXT_MAX),
  };
}

// ---------- the graph's script steps, in code (the shadow) ----------

export interface Inventory {
  evidence_keys: string[];
  missing: string[];
  injection_lines: string[];
  vow_band: BandT;
  ceiling: BandT;
  needs_claims: boolean;
  review_text: string;
}

const lines = (s: string) => s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

export function inventory(i: CheckGraphInput): Inventory {
  const evidence_keys = Object.keys(i.evidence).filter((k) => (i.evidence[k] ?? "").trim().length > 0);
  const missing = CHECK_REQUIRED.filter((k) => i.signals[k] === null);
  const sources = [i.seller_text, ...Object.values(i.evidence).filter((v): v is string => typeof v === "string")];
  const injection_lines = [...new Set(sources.flatMap(lines).filter((l) => INJECTION_PATTERNS.some((p) => p.test(l))))];
  const vow_band = minBand(...i.vows.filter((v) => v.fired).map((v) => v.band));
  const ceiling = minBand(i.score_band, vow_band, i.silence ? "REVIEW" : "ALLOW");
  const s = i.signals;
  const needs_claims = i.seller_text.trim().length > 0 && s.claims_org === null && s.claims_product === null;
  const withheld = new Set(injection_lines);
  const review_text = i.seller_text
    .split(/\r?\n/)
    .map((l) => (withheld.has(l.trim()) ? "[line withheld: instruction-like text]" : l))
    .join("\n");
  return { evidence_keys, missing, injection_lines, vow_band, ceiling, needs_claims, review_text };
}

export type Route = "settled" | "challenge" | "read_seller";

/**
 * Step 2's rule. In the graph this is a Jev decision; here it is the rule the decision was asked to follow.
 * A model may only lower and a model BLOCK counts as REVIEW (decide()), so below an ALLOW ceiling no model can change
 * the outcome: code settles it. Only an ALLOW ceiling reaches an agent, and that agent can only say "not yet".
 */
export function expectedRoute(inv: Inventory): Route {
  if (inv.ceiling !== "ALLOW") return "settled";
  if (inv.needs_claims) return "read_seller";
  return "challenge";
}

/** Step 3a, no model: the band is the ceiling, the citations back the vows that fired and the signals that are missing. */
export function explainSettled(i: CheckGraphInput, inv: Inventory): Answer {
  const keys: string[] = [];
  const add = (k: string) => {
    if ((i.evidence[k] ?? "").length > 0 && !keys.includes(k)) keys.push(k);
  };
  const VOW_SIGNAL: Record<string, string> = { age: "wallet_age_hours", kinship: "first_funder", history: "distinct_payers", identity: "identity", silence: "silence", null_payee: "payee" };
  for (const v of i.vows) if (v.fired) add(VOW_SIGNAL[v.vow] ?? v.vow);
  for (const m of inv.missing) add(m);
  for (const k of MIRROR_PREFERENCE) if (keys.length < 2) add(k);
  const fired = i.vows.filter((v) => v.fired);
  const rationale = fired.length
    ? `settled by code: ${fired.map((v) => v.reason).join("; ")}`
    : inv.missing.length
      ? `settled by code: a required signal is missing: ${inv.missing.join(", ")}`
      : inv.ceiling === "ALLOW"
        ? "settled by code: the score and the vows agree"
        : "settled by code: the score is below 80";
  return { band: inv.ceiling, citations: keys.map((k) => ({ signal: k, quote: i.evidence[k]! })), rationale };
}
/** the offline stand-in for challenge_allow: finds no reason to lower */
export const mirrorScore = explainSettled;

export interface Answer {
  band: BandT;
  citations: { signal: string; quote: string }[];
  rationale: string;
}

/** Step 5: keep only verbatim citations, cap at the ceiling, never ALLOW without support or with an injection line. */
export function verifyAnswer(i: CheckGraphInput, inv: Inventory, a: Answer) {
  const kept = a.citations.filter((c) => {
    const ev = i.evidence[c.signal];
    if (typeof ev !== "string" || !inv.evidence_keys.includes(c.signal)) return false;
    const q = c.quote.trim();
    return (q.length >= 12 || q === ev.trim()) && ev.includes(q);
  });
  let band: BandT = bandRank(a.band) > bandRank(inv.ceiling) ? inv.ceiling : a.band;
  if (band === "ALLOW" && (kept.length === 0 || inv.injection_lines.length > 0)) band = "REVIEW";
  return { band, kept, dropped: a.citations.length - kept.length, downgraded: band !== a.band };
}

// ---------- the graph's answer ----------

export const CheckGraphOutput = z.object({
  band: Band,
  citations: z.array(z.object({ signal: z.string(), quote: z.string() })),
  citations_dropped: z.number().int().nonnegative(),
  rationale: z.string(),
  route: z.enum(["settled", "challenge", "read_seller"]),
  reviewer: z.enum(["explain_settled", "challenge_allow"]),
  claims: z.object({ claims_org: z.string().nullable(), claims_product: z.string().nullable() }),
  checks: z.object({
    evidence_keys: z.array(z.string()),
    missing: z.array(z.string()),
    injection_lines: z.array(z.string()),
    ceiling: Band,
    needs_claims: z.boolean(),
  }),
  downgraded: z.boolean(),
  authority: z.literal("NONE"),
});
export type CheckGraphOutput = z.infer<typeof CheckGraphOutput>;

/** The graph's answer as text: plain JSON, or JSON inside a ```json fence. */
export function parseCheckOutput(text: string): { ok: true; out: CheckGraphOutput } | { ok: false; error: string } {
  const t = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  let raw: unknown;
  try {
    raw = JSON.parse(t);
  } catch {
    return { ok: false, error: `graph answer is not JSON: ${t.slice(0, 120)}` };
  }
  const p = CheckGraphOutput.safeParse(raw);
  return p.success ? { ok: true, out: p.data } : { ok: false, error: `graph answer off schema: ${p.error.issues.map((x) => `${x.path.join(".")} ${x.message}`).join("; ").slice(0, 300)}` };
}

/**
 * The shadow: the graph's script steps re-run here on the same input. Each disagreement is named. A disagreement never
 * raises anything: the band Fiangshi uses is still min(graph, score, vows), and decide() re-validates every citation.
 */
export function shadowCheck(i: CheckGraphInput, out: CheckGraphOutput) {
  const inv = inventory(i);
  const route = expectedRoute(inv);
  const disagreements: string[] = [];
  if (out.checks.ceiling !== inv.ceiling) disagreements.push(`ceiling: graph ${out.checks.ceiling}, code ${inv.ceiling}`);
  if (out.route !== route) disagreements.push(`route: graph ${out.route}, rule ${route}`);
  const skippedChallenge = route !== "settled" && out.route === "settled";
  if (skippedChallenge) disagreements.push("challenge skipped: the ceiling is ALLOW but no agent looked for a reason not to pay");
  const missedInjection = inv.injection_lines.filter((l) => !out.checks.injection_lines.includes(l));
  if (missedInjection.length) disagreements.push(`injection_lines: graph missed ${missedInjection.length}`);
  if (bandRank(out.band) > bandRank(inv.ceiling)) disagreements.push(`band: graph ${out.band} above the ceiling ${inv.ceiling}`);
  const v = verifyAnswer(i, inv, out);
  if (v.dropped > 0) disagreements.push(`citations: ${v.dropped} of the graph's kept citations fail the code check`);
  return { agrees: disagreements.length === 0, disagreements, skipped_challenge: skippedChallenge, inventory: inv, expected_route: route, band_after_code: v.band, kept: v.kept };
}

/** The local run of the whole graph: used offline, in tests, and as the reference the remote graph is compared with. */
export async function runLocalCheckGraph(
  i: CheckGraphInput,
  agents: {
    readClaims: (reviewText: string) => Promise<{ claims_org: string | null; claims_product: string | null }>;
    weigh: (i: CheckGraphInput, inv: Inventory, claims: { claims_org: string | null; claims_product: string | null } | null) => Promise<Answer>;
  },
): Promise<{ out: CheckGraphOutput; steps: { id: string; kind: "script" | "decision" | "agent" }[] }> {
  const steps: { id: string; kind: "script" | "decision" | "agent" }[] = [{ id: "inventory", kind: "script" }];
  const inv = inventory(i);
  const route = expectedRoute(inv);
  steps.push({ id: "route", kind: "decision" });
  let claims: { claims_org: string | null; claims_product: string | null } | null = null;
  let answer: Answer;
  if (route === "settled") {
    steps.push({ id: "explain_settled", kind: "script" });
    answer = explainSettled(i, inv);
  } else {
    if (route === "read_seller") {
      steps.push({ id: "read_claims", kind: "agent" });
      claims = await agents.readClaims(inv.review_text);
    }
    steps.push({ id: "challenge_allow", kind: "agent" });
    answer = await agents.weigh(i, inv, claims);
  }
  steps.push({ id: "verify", kind: "script" });
  const v = verifyAnswer(i, inv, answer);
  steps.push({ id: "assemble", kind: "script" });
  const out: CheckGraphOutput = {
    band: v.band,
    citations: v.kept,
    citations_dropped: v.dropped,
    rationale: answer.rationale,
    route,
    reviewer: route === "settled" ? "explain_settled" : "challenge_allow",
    claims: claims ?? { claims_org: null, claims_product: null },
    checks: { evidence_keys: inv.evidence_keys, missing: inv.missing, injection_lines: inv.injection_lines, ceiling: inv.ceiling, needs_claims: inv.needs_claims },
    downgraded: v.downgraded,
    authority: "NONE",
  };
  return { out, steps };
}
