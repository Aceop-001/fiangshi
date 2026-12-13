/**
 * SERV Graph Sharding transport (Expansion Round, 2026-12). A graph is called like a model on the Responses endpoint:
 * POST {SERV_BASE_URL}/responses with the graph's `gr_` id as `model` and the run input (JSON text) in `instructions`.
 * The run id is the `x-openserv-request-id` response header (it opens the run in the console's Runs panel).
 *
 * Confirmed 2026-12-09 against console.openserv.ai/graphs/docs ("Using the API"): Responses API at /v1/responses, the
 * gr_ id as the model, the run input in `instructions` (user messages are ignored), no streaming, no text.format needed
 * (the graph's Custom output schema applies; a different one returns 400 output_schema_mismatch), run id in the
 * x-openserv-request-id header. Errors: 400, 402 balance too low, 404 graph not found, 409 needs regenerating, 502 run failed.
 * First live runs: docs/graphs/runs/.
 *
 * Fails closed by returning { ok: false }: HTTP error, timeout, no body, no text, a tool-call pause. Never throws.
 */
import { guarded } from "../../scripts/budget.js";
import { env, num } from "../config.js";

export const GRAPH_RUN_ID_HEADER = "x-openserv-request-id";

export type GraphRun =
  | { ok: true; graph_id: string; run_id: string | null; response_id: string | null; text: string; ms: number; usage: Record<string, unknown> | null }
  | { ok: false; graph_id: string; run_id: string | null; error: string; status: number | null; ms: number };

export const isGraphId = (v: string | null | undefined): v is string => typeof v === "string" && /^gr_[A-Za-z0-9_-]+$/.test(v.trim());

/** FIANGSHI_GRAPH_CHECK_ID etc. A malformed id is treated as unset (graph path off). */
export function graphId(name: "CHECK" | "FUNDER" | "DISPUTE"): string | null {
  const v = env(`FIANGSHI_GRAPH_${name}_ID`)?.trim();
  return isGraphId(v) ? v : null;
}

/** Text of a Responses API body: output_text, else the text parts of output[].content[]. */
export function responseText(body: unknown): string {
  const b = body as { output_text?: unknown; output?: { type?: string; content?: { text?: unknown }[] }[] } | null;
  if (typeof b?.output_text === "string") return b.output_text;
  const parts: string[] = [];
  for (const item of b?.output ?? []) for (const c of item?.content ?? []) if (typeof c?.text === "string") parts.push(c.text);
  return parts.join("");
}

type Fetch = typeof fetch;
let defaultFetch: Fetch | null = null;
/** tests: route every graph call through a fake SERV (null restores the real fetch) */
export function setGraphFetch(f: Fetch | null): void {
  defaultFetch = f;
}

export async function runGraph(id: string, input: unknown, opts: { fetchImpl?: Fetch; timeoutMs?: number; label?: string } = {}): Promise<GraphRun> {
  const key = env("SERV_REASONING_API_KEY");
  const base = env("SERV_BASE_URL", "https://inference-api.openserv.ai/v1")!.replace(/\/+$/, "");
  const t0 = Date.now();
  if (!key) return { ok: false, graph_id: id, run_id: null, error: "SERV_REASONING_API_KEY not set", status: null, ms: 0 };
  const timeoutMs = opts.timeoutMs ?? num("FIANGSHI_GRAPH_TIMEOUT_MS", 45_000);
  const doFetch = opts.fetchImpl ?? defaultFetch ?? fetch;
  try {
    return await guarded("serv", opts.label ?? `graph ${id}`, async () => {
      const res = await doFetch(`${base}/responses`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: id, instructions: JSON.stringify(input), input: "Run the graph on the input in the instructions.", max_output_tokens: num("FIANGSHI_GRAPH_MAX_OUTPUT_TOKENS", 1500) }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const run_id = res.headers.get(GRAPH_RUN_ID_HEADER);
      const raw = await res.text();
      let body: unknown = null;
      try {
        body = JSON.parse(raw);
      } catch {
        /* non-JSON error page */
      }
      const ms = Date.now() - t0;
      if (!res.ok) {
        const msg = (body as { error?: { message?: string } } | null)?.error?.message ?? raw.replace(/\s+/g, " ").slice(0, 160);
        return { value: { ok: false, graph_id: id, run_id, error: `HTTP ${res.status}: ${msg}`, status: res.status, ms } as GraphRun, units: null };
      }
      const output = (body as { output?: { type?: string }[] } | null)?.output ?? [];
      if (output.some((o) => o?.type === "function_call")) return { value: { ok: false, graph_id: id, run_id, error: "graph paused for a tool call (this graph has no tools)", status: res.status, ms } as GraphRun, units: null };
      const text = responseText(body);
      if (!text.trim()) return { value: { ok: false, graph_id: id, run_id, error: "graph returned no text", status: res.status, ms } as GraphRun, units: null };
      const b = body as { id?: unknown; usage?: unknown };
      const usage = b.usage && typeof b.usage === "object" ? (b.usage as Record<string, unknown>) : null;
      return { value: { ok: true, graph_id: id, run_id, response_id: typeof b.id === "string" ? b.id : null, text, ms, usage } as GraphRun, units: typeof usage?.total_tokens === "number" ? (usage.total_tokens as number) : null };
    });
  } catch (e) {
    const err = e as Error;
    const timedOut = err.name === "TimeoutError" || err.name === "AbortError";
    return { ok: false, graph_id: id, run_id: null, error: timedOut ? `graph timeout after ${timeoutMs}ms` : err.message, status: null, ms: Date.now() - t0 };
  }
}

/**
 * What /health says about the graphs: ids and whether the paid check path uses one. Never a key value; the API key is
 * reported only as set or not, so a graph id without a key (the check then falls back) is visible, not silent.
 */
export function graphStatus() {
  const check = graphId("CHECK");
  const local = env("FIANGSHI_GRAPH_CHECK") === "local";
  const key = env("SERV_REASONING_API_KEY") !== "";
  return {
    check: { id: check, mode: check ? (key ? "live" : "configured, no SERV key: falls back to the single call") : local ? "local" : "off" },
    funder: { id: graphId("FUNDER"), mode: "proposals only, run by scripts/funder-triage.ts --live" },
    // the chain: a Check graph answer citing a shared funder starts the Funder graph on it (src/funder-chain.ts)
    chain: { check_to_funder: env("FIANGSHI_GRAPH_CHAIN", "on") === "off" ? "off" : graphId("FUNDER") ? (graphId("CHECK") ? "live" : "off: no Check graph") : "off: no Funder graph id" },
    authority: "advisory: a graph can only lower a verdict; the vows run after it",
  };
}

