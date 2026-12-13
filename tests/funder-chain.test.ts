/**
 * Graph chaining (2026-12-13): the Check graph's answer starts a Funder graph run on the funder it cited. The chain is a
 * proposal for a person: it is recorded after the band is decided and can never change it.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { loadCensus } from "../src/census.js";
import { evaluateFull } from "../src/check.js";
import { chainFunder, citedFunder, funderInput, resetFunderChain } from "../src/funder-chain.js";
import { runLocalFunderGraph } from "../src/core/graph-funder.js";
import { setGraphFetch } from "../src/adapters/graph.js";
import { hashOf } from "../src/core/canonical.js";
import { tmp } from "./helpers.js";
import type { Terms } from "../src/core/types.js";

const c = loadCensus();
const USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const shared = new Set(c.funders.filter((f) => f.status === "shared unnamed funder").map((f) => f.funder));
// a real census seller the kinship vow blocks, whose first funder is a shared unnamed funder
const seller = c.payees.find((p) => p.first_funder && shared.has(p.first_funder) && p.vows.includes("kinship"))!;
const terms: Terms = { url: seller.url, price: seller.price_usd, asset: USDC, network: "eip155:8453", payee: seller.payee, terms_hash: hashOf({ url: seller.url, payee: seller.payee }) };

async function checkLocal() {
  process.env.FIANGSHI_GRAPH_CHECK = "local";
  try {
    return await evaluateFull(terms, c.signals.get(seller.payee)!, c.funderLabels, seller.service, { url: seller.url });
  } finally {
    delete process.env.FIANGSHI_GRAPH_CHECK;
  }
}

beforeEach(() => {
  resetFunderChain();
  process.env.FIANGSHI_GRAPH_FUNDER = "local"; // the local chain only runs when asked for
});
afterEach(() => {
  setGraphFetch(null);
  for (const k of ["FIANGSHI_GRAPH_CHAIN", "FIANGSHI_GRAPH_FUNDER_ID", "FIANGSHI_GRAPH_FUNDER", "SERV_REASONING_API_KEY"]) delete process.env[k];
  process.env.FIANGSHI_OFFLINE = "1";
});

describe("graph chaining: Check graph -> Funder graph", () => {
  it("the census has a kinship-blocked seller with a shared unnamed funder to test on", () => {
    expect(seller).toBeTruthy();
    expect(funderInput(c, seller.first_funder!)!.payees.length).toBeGreaterThanOrEqual(4);
  });
  it("citedFunder reads the address from a first_funder citation, and only from one", () => {
    expect(citedFunder([{ signal: "first_funder", quote: "first inbound transfer from 0xAbCdEf0123456789abcdef0123456789ABCDEF01" }])).toBe("0xabcdef0123456789abcdef0123456789abcdef01");
    expect(citedFunder([{ signal: "wallet_age_hours", quote: "0xabcdef0123456789abcdef0123456789abcdef01" }])).toBeNull();
  });
  it("the Check graph's own answer cites the funder, and the chain runs the Funder graph on it (local, $0)", async () => {
    const full = await checkLocal();
    expect(full.graph).toMatchObject({ id: "local:check" });
    expect(full.graph!.fallback).toBeUndefined();
    expect(citedFunder(full.decision.verdict.citations)).toBe(seller.first_funder);
    const chain = await chainFunder(c, full.graph, full.decision.verdict.citations);
    expect(chain).toMatchObject({ graph: "funder", id: "local:funder", funder: seller.first_funder, status: "done", authority: "PROPOSAL_ONLY", agrees: true });
    expect(["thin", "one_host", "spread"]).toContain(chain!.route);
  });
  it("the chain never changes the band: same decision with the chain on and off", async () => {
    const before = await checkLocal();
    const band = before.decision.verdict.band;
    await chainFunder(c, before.graph, before.decision.verdict.citations);
    expect(before.decision.verdict.band).toBe(band);
    expect(band).toBe("BLOCK");
    expect(before.decision.verdict.vow_fired).toBe("kinship");
  });
  it("no chain when it is off, when no Funder graph is set up, when the Check graph fell back, or for a wallet that is not a shared funder", async () => {
    const full = await checkLocal();
    delete process.env.FIANGSHI_GRAPH_FUNDER; // production with no Funder graph id: no stand-in proposal, no chain
    expect(await chainFunder(c, full.graph, full.decision.verdict.citations)).toBeNull();
    process.env.FIANGSHI_GRAPH_FUNDER = "local";
    process.env.FIANGSHI_GRAPH_CHAIN = "off";
    expect(await chainFunder(c, full.graph, full.decision.verdict.citations)).toBeNull();
    delete process.env.FIANGSHI_GRAPH_CHAIN;
    expect(await chainFunder(c, { fallback: "HTTP 502" }, full.decision.verdict.citations)).toBeNull();
    expect(await chainFunder(c, undefined, full.decision.verdict.citations)).toBeNull();
    expect(await chainFunder(c, full.graph, [{ signal: "first_funder", quote: `first inbound transfer from 0x${"1".repeat(40)}` }])).toBeNull();
  });
  it("live: the first check only queues the run (never waits ~6 s), the next one carries the cached proposal and run id", async () => {
    const full = await checkLocal();
    const input = funderInput(c, seller.first_funder!)!;
    const answer = (await runLocalFunderGraph(input, async (_i, p) => ({ label: "unknown", citations: [{ signal: "hosts", quote: p.evidence.hosts! }], rationale: "test" }))).out;
    delete process.env.FIANGSHI_GRAPH_FUNDER;
    let calls = 0;
    setGraphFetch((async () => {
      calls++;
      return new Response(JSON.stringify({ output_text: JSON.stringify(answer) }), { status: 200, headers: { "x-openserv-request-id": "run_chain_1" } });
    }) as typeof fetch);
    Object.assign(process.env, { FIANGSHI_GRAPH_FUNDER_ID: "gr_funder", SERV_REASONING_API_KEY: "k", FIANGSHI_OFFLINE: "0", FIANGSHI_DATA_DIR: tmp(), FIANGSHI_ARTIFACTS_DIR: tmp() });
    const first = await chainFunder(c, full.graph, full.decision.verdict.citations);
    expect(first).toMatchObject({ id: "gr_funder", status: "queued", run_id: null });
    await new Promise((r) => setTimeout(r, 50));
    const second = await chainFunder(c, full.graph, full.decision.verdict.citations);
    expect(second).toMatchObject({ id: "gr_funder", status: "done", run_id: "run_chain_1", authority: "PROPOSAL_ONLY" });
    await chainFunder(c, full.graph, full.decision.verdict.citations);
    expect(calls).toBe(1); // one run per funder per census
  });
  it("live: a failed Funder run is recorded as failed, not retried on every check, and changes nothing", async () => {
    const full = await checkLocal();
    delete process.env.FIANGSHI_GRAPH_FUNDER;
    let calls = 0;
    setGraphFetch((async () => {
      calls++;
      return new Response(JSON.stringify({ error: { message: "Insufficient credits" } }), { status: 402 });
    }) as typeof fetch);
    Object.assign(process.env, { FIANGSHI_GRAPH_FUNDER_ID: "gr_funder", SERV_REASONING_API_KEY: "k", FIANGSHI_OFFLINE: "0", FIANGSHI_DATA_DIR: tmp(), FIANGSHI_ARTIFACTS_DIR: tmp() });
    await chainFunder(c, full.graph, full.decision.verdict.citations);
    await new Promise((r) => setTimeout(r, 50));
    const again = await chainFunder(c, full.graph, full.decision.verdict.citations);
    expect(again).toMatchObject({ status: "failed", authority: "PROPOSAL_ONLY" });
    expect(calls).toBe(1);
    expect(full.decision.verdict.band).toBe("BLOCK");
  });
});
