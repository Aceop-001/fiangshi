/**
 * One live check through Fiangshi's real path with the console Check graph (paid: one graph run, about $0.01).
 *
 *   FIANGSHI_OFFLINE=0 npx tsx scripts/graph-live-check.ts [payee]
 *
 * Needs SERV_REASONING_API_KEY and FIANGSHI_GRAPH_CHECK_ID in .env. Uses a census payee's real signals (default: the
 * x402.twit.sh seller from docs/graphs/samples/check.challenge-allow.json) and prints the verdict and the graph meta
 * that goes on the receipt (graph id, run id, route, shadow agreement). Budget-guarded via runGraph.
 */
import { loadCensus } from "../src/census.js";
import { evaluateFull } from "../src/check.js";
import { graphId } from "../src/adapters/graph.js";
import { hashOf } from "../src/core/canonical.js";
import { loadDotEnv } from "../src/config.js";

loadDotEnv();

const id = graphId("CHECK");
if (!id) throw new Error("set FIANGSHI_GRAPH_CHECK_ID (a gr_ id) in .env");
if (!process.env.SERV_REASONING_API_KEY) throw new Error("set SERV_REASONING_API_KEY in .env");
if (process.env.FIANGSHI_OFFLINE === "1") throw new Error("run with FIANGSHI_OFFLINE=0: this makes one paid graph call");
delete process.env.MOCK_MODELS;
const payee = (process.argv[2] ?? "0x9dba414637c611a16bea6f0796bfcbcbdc410df8").toLowerCase();
const c = loadCensus();
const p = c.payees.find((x) => x.payee === payee);
const s = c.signals.get(payee);
if (!p || !s) throw new Error(`${payee} is not in the census`);
const terms = { url: p.url, price: p.price_usd, asset: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913", network: "eip155:8453", payee, terms_hash: hashOf({ url: p.url, payee }) };
const full = await evaluateFull(terms, s, c.funderLabels, p.service, { url: p.url, catalogName: p.service, labelName: null });
console.log(JSON.stringify({ payee, url: p.url, band: full.decision.verdict.band, model: full.decision.verdict.model, degraded: full.decision.verdict.degraded, citations: full.decision.verdict.citations, graph: full.graph }, null, 1));
