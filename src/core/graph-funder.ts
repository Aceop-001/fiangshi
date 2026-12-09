/**
 * The Funder graph (SERV Graph Sharding, Expansion Round 2026-12): triage of shared unnamed funders.
 *
 * Kinship BLOCKs a payee whose first funder also funded >= 3 other catalog payees, unless the funder is labelled an
 * exchange or relayer (exempt). An unlabelled funder of many payees is either a farm (kinship is right) or unlabelled
 * infrastructure (kinship is noise). Deciding that is a judgment over a profile: a graph's job. But an exemption RAISES
 * verdicts, and no model may raise. So this graph only PROPOSES: its output goes to a review queue
 * (artifacts/funder-triage.md) that the operator reads; code never writes fixtures/funders.json from it.
 *
 * Steps (docs/graphs/funder.prompt.txt): profile (script) -> route (Jev: thin | one_host | spread) ->
 * explain_thin (script) | classify (agent) -> verify (script) -> assemble (script).
 * Each script step is here in code, so the shadow can re-run it on the same input.
 */
import { z } from "zod";

export const FUNDER_LABELS = ["exchange", "relayer", "single_operator", "farm", "unknown"] as const;
/** fewer payees with data than this: the profile is too thin for anyone to judge */
export const THIN_BELOW = 5;
/** share of the funder's payees on one host at or above which it is one operator's endpoints */
export const ONE_HOST_SHARE = 0.8;

export interface FunderPayeeFact {
  payee: string;
  host: string | null;
  price_usd: number | null;
  wallet_age_hours: number | null;
  distinct_payers: number | null;
  total_received_usd: number | null;
  band: "ALLOW" | "REVIEW" | "BLOCK";
}
export interface FunderGraphInput {
  funder: string;
  fanout: number;
  payees: FunderPayeeFact[];
}

const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
const r1 = (x: number | null) => (x === null ? "n/a" : String(Math.round(x * 10) / 10));

export interface FunderProfile {
  with_data: number;
  hosts: { host: string; payees: number }[];
  distinct_hosts: number;
  top_host_share: number;
  median_age_days: number | null;
  zero_payer_share: number | null;
  median_payers: number | null;
  total_received_usd: number;
  /** signal name -> the line that backs it; the only text a citation may quote */
  evidence: Record<string, string>;
}

/** Step 1, no model. */
export function profile(i: FunderGraphInput): FunderProfile {
  const rows = i.payees.filter((p) => p.wallet_age_hours !== null || p.distinct_payers !== null);
  const counts = new Map<string, number>();
  for (const p of i.payees) if (p.host) counts.set(p.host, (counts.get(p.host) ?? 0) + 1);
  const hosts = [...counts.entries()].map(([host, payees]) => ({ host, payees })).sort((a, b) => b.payees - a.payees || a.host.localeCompare(b.host));
  const withHost = hosts.reduce((a, h) => a + h.payees, 0);
  const top_host_share = withHost ? hosts[0]!.payees / withHost : 0;
  const ages = rows.map((p) => p.wallet_age_hours).filter((x): x is number => x !== null).map((h) => h / 24);
  const payers = rows.map((p) => p.distinct_payers).filter((x): x is number => x !== null);
  const zero_payer_share = payers.length ? payers.filter((x) => x === 0).length / payers.length : null;
  const total = i.payees.reduce((a, p) => a + (p.total_received_usd ?? 0), 0);
  const prices = new Set(i.payees.map((p) => p.price_usd).filter((x) => x !== null));
  const evidence: Record<string, string> = {
    fanout: `funded ${i.fanout} catalog payees; ${rows.length} have on-chain data`,
    hosts: `${hosts.length} distinct hosts; top: ${hosts.slice(0, 3).map((h) => `${h.host} (${h.payees})`).join(", ") || "none"}`,
    top_host_share: `${Math.round(top_host_share * 100)}% of payees with a URL are on ${hosts[0]?.host ?? "no host"}`,
    ages: `median payee wallet age ${r1(median(ages))} days (min ${r1(ages.length ? Math.min(...ages) : null)}, max ${r1(ages.length ? Math.max(...ages) : null)})`,
    payers: `median distinct payers ${r1(median(payers))}; ${zero_payer_share === null ? "n/a" : Math.round(zero_payer_share * 100) + "%"} of payees have zero payers`,
    revenue: `payees received $${total.toFixed(2)} in total`,
    prices: `${prices.size} distinct prices across payees`,
  };
  return { with_data: rows.length, hosts, distinct_hosts: hosts.length, top_host_share, median_age_days: median(ages), zero_payer_share, median_payers: median(payers), total_received_usd: total, evidence };
}

export type FunderRoute = "thin" | "one_host" | "spread";
/** Step 2's rule (a Jev decision in the graph). */
export function funderRoute(p: FunderProfile): FunderRoute {
  if (p.with_data < THIN_BELOW) return "thin";
  if (p.top_host_share >= ONE_HOST_SHARE) return "one_host";
  return "spread";
}

export interface Proposal {
  label: (typeof FUNDER_LABELS)[number];
  citations: { signal: string; quote: string }[];
  rationale: string;
}

/** Step 3a, no model: thin -> unknown; one_host -> single_operator. Both settled by code. */
export function explainSettled(i: FunderGraphInput, p: FunderProfile, route: FunderRoute): Proposal {
  if (route === "thin") return { label: "unknown", citations: [{ signal: "fanout", quote: p.evidence.fanout! }], rationale: `settled by code: fewer than ${THIN_BELOW} payees have data` };
  return {
    label: "single_operator",
    citations: [{ signal: "top_host_share", quote: p.evidence.top_host_share! }],
    rationale: `settled by code: one operator's endpoints on ${p.hosts[0]!.host}`,
  };
}

/**
 * Step 5, no model. Citations: verbatim, >= 12 chars, signal in evidence. A label code can check is checked:
 * "exchange"/"relayer" need >= 5 distinct hosts and a median of >= 1 payer; "farm" needs zero payers on most payees.
 * A proposal that fails becomes "unknown". The output is a proposal for a person; nothing here changes a verdict.
 */
export function verifyProposal(p: FunderProfile, a: Proposal): { label: Proposal["label"]; kept: Proposal["citations"]; dropped: number; downgraded: boolean; reason: string | null } {
  const kept = a.citations.filter((c) => {
    const ev = p.evidence[c.signal];
    const q = c.quote.trim();
    return ev !== undefined && q.length > 0 && (q.length >= 12 || q === ev.trim()) && ev.includes(q);
  });
  let label = a.label;
  let reason: string | null = null;
  if (!kept.length && label !== "unknown") [label, reason] = ["unknown", "no citation survived"];
  else if ((label === "exchange" || label === "relayer") && (p.distinct_hosts < 5 || (p.median_payers ?? 0) < 1)) [label, reason] = ["unknown", `${a.label} needs >= 5 distinct hosts and a median of >= 1 payer`];
  else if (label === "farm" && (p.zero_payer_share ?? 0) < 0.5) [label, reason] = ["unknown", "farm needs zero payers on at least half the payees"];
  return { label, kept, dropped: a.citations.length - kept.length, downgraded: label !== a.label, reason };
}

export const FunderGraphOutput = z.object({
  funder: z.string(),
  label: z.enum(FUNDER_LABELS),
  citations: z.array(z.object({ signal: z.string(), quote: z.string() })),
  citations_dropped: z.number().int().nonnegative(),
  rationale: z.string(),
  route: z.enum(["thin", "one_host", "spread"]),
  reviewer: z.enum(["explain_settled", "classify"]),
  downgraded: z.boolean(),
  /** the graph proposes; the operator decides; code never applies a label from here */
  authority: z.literal("PROPOSAL_ONLY"),
});
export type FunderGraphOutput = z.infer<typeof FunderGraphOutput>;

export function parseFunderOutput(text: string): { ok: true; out: FunderGraphOutput } | { ok: false; error: string } {
  const t = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  let raw: unknown;
  try {
    raw = JSON.parse(t);
  } catch {
    return { ok: false, error: `graph answer is not JSON: ${t.slice(0, 120)}` };
  }
  const p = FunderGraphOutput.safeParse(raw);
  return p.success ? { ok: true, out: p.data } : { ok: false, error: `graph answer off schema: ${p.error.issues.map((x) => `${x.path.join(".")} ${x.message}`).join("; ").slice(0, 300)}` };
}

/** Code's view of a graph answer: re-run profile, route and verify; name every disagreement; the label code accepts. */
export function shadowFunder(i: FunderGraphInput, out: FunderGraphOutput) {
  const p = profile(i);
  const route = funderRoute(p);
  const settled = route !== "spread" ? explainSettled(i, p, route) : null;
  const v = verifyProposal(p, settled ?? { label: out.label, citations: out.citations, rationale: out.rationale });
  const disagreements: string[] = [];
  if (out.funder !== i.funder) disagreements.push(`funder: graph ${out.funder}, input ${i.funder}`);
  if (out.route !== route) disagreements.push(`route: graph ${out.route}, rule ${route}`);
  if (out.label !== v.label) disagreements.push(`label: graph ${out.label}, code ${v.label}${v.reason ? ` (${v.reason})` : ""}`);
  return { agrees: disagreements.length === 0, disagreements, profile: p, route, label: v.label, kept: v.kept, reason: v.reason };
}

/** The whole graph, locally: the same steps, with the agent passed in. */
export async function runLocalFunderGraph(i: FunderGraphInput, classify: (i: FunderGraphInput, p: FunderProfile) => Promise<Proposal>): Promise<{ out: FunderGraphOutput; steps: { id: string; kind: "script" | "decision" | "agent" }[] }> {
  const steps: { id: string; kind: "script" | "decision" | "agent" }[] = [{ id: "profile", kind: "script" }, { id: "route", kind: "decision" }];
  const p = profile(i);
  const route = funderRoute(p);
  let a: Proposal;
  if (route === "spread") {
    steps.push({ id: "classify", kind: "agent" });
    a = await classify(i, p);
  } else {
    steps.push({ id: "explain_settled", kind: "script" });
    a = explainSettled(i, p, route);
  }
  const v = verifyProposal(p, a);
  steps.push({ id: "verify", kind: "script" }, { id: "assemble", kind: "script" });
  return {
    out: { funder: i.funder, label: v.label, citations: v.kept, citations_dropped: v.dropped, rationale: a.rationale.slice(0, 240), route, reviewer: route === "spread" ? "classify" : "explain_settled", downgraded: v.downgraded, authority: "PROPOSAL_ONLY" },
    steps,
  };
}
