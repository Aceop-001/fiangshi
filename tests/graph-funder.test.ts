/** The Funder graph: code settles thin and one-host funders; the agent's label must fit the profile; it only proposes. */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { funderRoute, parseFunderOutput, profile, runLocalFunderGraph, shadowFunder, verifyProposal, type FunderGraphInput } from "../src/core/graph-funder.js";

const fact = (i: number, over: Partial<FunderGraphInput["payees"][number]> = {}) => ({ payee: `0x${i}`, host: `h${i}.example`, price_usd: 0.01, wallet_age_hours: 24 * 90, distinct_payers: 20, total_received_usd: 50, band: "BLOCK" as const, ...over });
const spread: FunderGraphInput = { funder: "0xf", fanout: 8, payees: Array.from({ length: 8 }, (_, i) => fact(i)) };
const oneHost: FunderGraphInput = { funder: "0xo", fanout: 6, payees: Array.from({ length: 6 }, (_, i) => fact(i, { host: "gw.example" })) };
const thin: FunderGraphInput = { funder: "0xt", fanout: 4, payees: Array.from({ length: 4 }, (_, i) => fact(i)) };
const farm: FunderGraphInput = { funder: "0xz", fanout: 6, payees: Array.from({ length: 6 }, (_, i) => fact(i, { distinct_payers: 0, wallet_age_hours: 60 })) };

describe("Funder graph: script steps in code", () => {
  it("routes thin, one_host and spread by rule", () => {
    expect([thin, oneHost, spread].map((i) => funderRoute(profile(i)))).toEqual(["thin", "one_host", "spread"]);
  });
  it("thin and one_host are settled by code: the agent never runs", async () => {
    const no = async () => { throw new Error("agent must not run"); };
    expect((await runLocalFunderGraph(thin, no)).out.label).toBe("unknown");
    const r = await runLocalFunderGraph(oneHost, no);
    expect([r.out.label, r.out.reviewer, r.steps.map((s) => s.id)]).toEqual(["single_operator", "explain_settled", ["profile", "route", "explain_settled", "verify", "assemble"]]);
  });
  it("an 'exchange' proposal must fit the profile and quote it verbatim", () => {
    const p = profile(spread);
    expect(verifyProposal(p, { label: "exchange", citations: [{ signal: "hosts", quote: p.evidence.hosts! }], rationale: "" }).label).toBe("exchange");
    expect(verifyProposal(p, { label: "exchange", citations: [{ signal: "hosts", quote: "Coinbase hot wallet 7" }], rationale: "" })).toMatchObject({ label: "unknown", reason: "no citation survived" });
    const fp = profile(farm);
    expect(verifyProposal(fp, { label: "exchange", citations: [{ signal: "payers", quote: fp.evidence.payers! }], rationale: "" }).label).toBe("unknown");
    expect(verifyProposal(fp, { label: "farm", citations: [{ signal: "payers", quote: fp.evidence.payers! }], rationale: "" }).label).toBe("farm");
    expect(verifyProposal(p, { label: "farm", citations: [{ signal: "payers", quote: p.evidence.payers! }], rationale: "" }).label).toBe("unknown");
  });
  it("the shadow names a graph that skipped the rule; the output can only be a proposal", () => {
    const sh = shadowFunder(oneHost, { funder: "0xo", label: "exchange", citations: [], citations_dropped: 0, rationale: "", route: "spread", reviewer: "classify", downgraded: false, authority: "PROPOSAL_ONLY" });
    expect(sh.agrees).toBe(false);
    expect(sh.disagreements.join(" | ")).toMatch(/route: graph spread, rule one_host.*label: graph exchange, code single_operator/);
    expect(parseFunderOutput(JSON.stringify({ funder: "0xo", label: "exchange", citations: [], citations_dropped: 0, rationale: "", route: "spread", reviewer: "classify", downgraded: false, authority: "APPLY" })).ok).toBe(false);
  });
  it("the triage script never writes the funder labels the vows read", () => {
    const src = readFileSync("scripts/funder-triage.ts", "utf8");
    expect(src.match(/writeFileSync\(/g)!.length).toBe(2);
    const writes = src.match(/writeFileSync\(join\([^)]*\)/g) ?? [];
    expect(writes.length).toBeGreaterThan(0);
    for (const w of writes) expect(w).toMatch(/^writeFileSync\(join\(ART, "funder-triage\.(json|md)"\)$/);
  });
});
