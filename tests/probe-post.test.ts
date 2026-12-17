import { afterEach, describe, expect, it, vi } from "vitest";
import { probe } from "../src/adapters/probe.js";

const terms = { x402Version: 2, accepts: [{ scheme: "exact", network: "eip155:8453", amount: "10000", asset: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913", payTo: "0x1111111111111111111111111111111111111111", resource: "https://seller.example/api" }] };
const saved = { off: process.env.FIANGSHI_OFFLINE, src: process.env.SNAPSHOT_SOURCE };
afterEach(() => {
  vi.unstubAllGlobals();
  for (const [k, v] of [["FIANGSHI_OFFLINE", saved.off], ["SNAPSHOT_SOURCE", saved.src]] as const) v === undefined ? delete process.env[k] : (process.env[k] = v);
});
const live = () => { process.env.FIANGSHI_OFFLINE = "0"; process.env.SNAPSHOT_SOURCE = "live"; };

describe("the unpaid probe", () => {
  it("asks a POST-only seller again with an unpaid POST when GET gets 405", async () => {
    live();
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => {
      calls.push(String(init.method));
      expect(new Headers(init.headers).has("x-payment")).toBe(false); // never pays
      return init.method === "POST" ? new Response(JSON.stringify(terms), { status: 402, headers: { "content-type": "application/json" } }) : new Response("", { status: 405 });
    }));
    const r = await probe("https://seller.example/api");
    expect(calls).toEqual(["GET", "POST"]);
    expect(r.ok).toBe(true);
  });
  it("does not retry other failures: a 404 stays a failed probe", async () => {
    live();
    const f = vi.fn(async () => new Response("", { status: 404 }));
    vi.stubGlobal("fetch", f);
    const r = await probe("https://seller.example/missing");
    expect(f).toHaveBeenCalledTimes(1);
    expect(r.ok).toBe(false);
  });
});
