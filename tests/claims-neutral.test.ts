/**
 * F30 (2026-12-09), found by scripts/graph-redteam.ts on 21 of 1,923 census sellers: an extractor's claim that code
 * could not corroborate added an "identity" evidence line, which raised corroboration coverage (C) and lifted a score
 * of 49.76 (BLOCK) to 51.72 (REVIEW). Identity neutrality says an uncorroborated claim is identical to no claim.
 */
import { describe, it, expect } from "vitest";
import { mergeClaims } from "../src/check.js";
import { components, score } from "../src/core/score.js";
import { clean } from "./helpers.js";

const noClaim = clean({ identity: { claims_org: null, claims_product: null, corroborated: null }, evidence: { ...clean().evidence } });
delete (noClaim.evidence as Record<string, string>).identity;

describe("extracted identity claims are neutral unless code corroborates them", () => {
  it("an uncorroborated claim changes no score component", () => {
    const m = mergeClaims(noClaim, { claims_org: "Coinbase", claims_product: "Official Coinbase API" }, "graph read_claims", { url: "https://unrelated.example/paid", catalogName: null, labelName: null });
    expect(m.identity).toMatchObject({ claims_org: "Coinbase", corroborated: false });
    expect(m.evidence.identity).toBeUndefined();
    expect(score(components(m, {}))).toBe(score(components(noClaim, {})));
  });
  it("a claim the URL's host corroborates is recorded as evidence", () => {
    const m = mergeClaims(noClaim, { claims_org: "Acme", claims_product: null }, "graph read_claims", { url: "https://api.acme.com/paid", catalogName: null, labelName: null });
    expect(m.identity.corroborated).toBe(true);
    expect(m.evidence.identity).toMatch(/^graph read_claims: org=Acme/);
  });
  it("a claim never replaces one the payee already has", () => {
    const s = clean();
    expect(mergeClaims(s, { claims_org: "Other", claims_product: null }, "x", {})).toBe(s);
  });
});
