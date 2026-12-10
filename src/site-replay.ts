/**
 * /graphs hero: a replay of the Check graph, one route at a time, CSS only (the site's CSP forbids scripts).
 * Three radio inputs pick the route; the stage lights each step in order, a comet runs along each edge it takes, the
 * run log prints line by line, and the verdict is sealed at the end. The keyframes are generated from one timeline
 * table per route, so the order on screen is the order of the graph. Every figure shown comes from a committed file:
 * the recorded console run (docs/graphs/runs) and the live suite (artifacts/graph-suite.json).
 * prefers-reduced-motion: no animation; the chosen route is shown lit, its whole log printed, the seal in place.
 */
import { esc } from "./site-theme.js";

type NodeId = "inv" | "route" | "exp" | "claims" | "chal" | "verify" | "fc";
type EdgeId = "e1" | "e2" | "e3" | "e4" | "e5" | "e6" | "e7" | "e8";
type RouteId = "settled" | "challenge" | "read";

const W = 760;
const H = 58;
const NODES: Record<NodeId, { x: number; y: number; w: number; kind: "script" | "decision" | "agent" | "code"; name: string; sub: string }> = {
  inv: { x: 215, y: 10, w: 330, kind: "script", name: "inventory", sub: "evidence, missing signals, planted lines" },
  route: { x: 215, y: 104, w: 330, kind: "decision", name: "route", sub: "settled, read_seller or challenge" },
  exp: { x: 14, y: 214, w: 226, kind: "script", name: "explain_settled", sub: "code already decided" },
  claims: { x: 267, y: 214, w: 226, kind: "agent", name: "read_claims", sub: "gpt-5.4-nano" },
  chal: { x: 520, y: 214, w: 226, kind: "agent", name: "challenge_allow", sub: "gpt-5.4-mini, the skeptic" },
  verify: { x: 215, y: 320, w: 330, kind: "script", name: "verify + assemble", sub: "quotes verbatim, band at most the ceiling" },
  fc: { x: 120, y: 420, w: 520, kind: "code", name: "shadow, validator, min(score, model, vows)", sub: "every script step re-run in Fiangshi's own code" },
};
const TAG = { script: "Script, $0", decision: "Decision on Jev", agent: "Agent", code: "Fiangshi code" } as const;
const curve = (x1: number, y1: number, x2: number, y2: number) => `M${x1} ${y1} C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}`;
const EDGES: Record<EdgeId, { d: string; label?: [string, number, number] }> = {
  e1: { d: curve(380, 10 + H, 380, 104) },
  e2: { d: curve(320, 104 + H, 127, 214), label: ["settled", 196, 190] },
  e3: { d: curve(380, 104 + H, 380, 214), label: ["read_seller", 388, 192] },
  e4: { d: curve(440, 104 + H, 633, 214), label: ["challenge", 548, 190] },
  e5: { d: `M493 ${214 + H / 2} L520 ${214 + H / 2}` },
  e6: { d: curve(127, 214 + H, 300, 320) },
  e7: { d: curve(633, 214 + H, 460, 320) },
  e8: { d: curve(380, 320 + H, 380, 420) },
};

/** One route: the steps in order with their weight on the timeline, and the edge that leads into each step. */
type Step = { node: NodeId; via: EdgeId | null; w: number };
const ROUTES: Record<RouteId, Step[]> = {
  settled: [
    { node: "inv", via: null, w: 7 },
    { node: "route", via: "e1", w: 9 },
    { node: "exp", via: "e2", w: 14 },
    { node: "verify", via: "e6", w: 9 },
    { node: "fc", via: "e8", w: 11 },
  ],
  challenge: [
    { node: "inv", via: null, w: 5 },
    { node: "route", via: "e1", w: 7 },
    { node: "chal", via: "e4", w: 36 },
    { node: "verify", via: "e7", w: 7 },
    { node: "fc", via: "e8", w: 9 },
  ],
  read: [
    { node: "inv", via: null, w: 5 },
    { node: "route", via: "e1", w: 7 },
    { node: "claims", via: "e3", w: 16 },
    { node: "chal", via: "e5", w: 26 },
    { node: "verify", via: "e7", w: 7 },
    { node: "fc", via: "e8", w: 9 },
  ],
};
const EDGE_W = 4; // timeline share of one hop along an edge
const SEAL_AT = 84; // % of the loop where the verdict is sealed; the rest holds the finished run
const LOOP_S = 9;

type Window = { s: number; e: number };
function timeline(r: RouteId): { nodes: Partial<Record<NodeId, Window>>; edges: Partial<Record<EdgeId, Window>> } {
  const steps = ROUTES[r];
  const total = steps.reduce((a, st) => a + st.w + (st.via ? EDGE_W : 0), 0);
  const k = SEAL_AT / total;
  let t = 0;
  const nodes: Partial<Record<NodeId, Window>> = {};
  const edges: Partial<Record<EdgeId, Window>> = {};
  for (const st of steps) {
    if (st.via) edges[st.via] = { s: +(t * k).toFixed(2), e: +((t += EDGE_W) * k).toFixed(2) };
    nodes[st.node] = { s: +(t * k).toFixed(2), e: +((t += st.w) * k).toFixed(2) };
  }
  return { nodes, edges };
}

export type ReplayFacts = {
  settled: { sellers: number; median_s: number | null } | null;
  challenge: { sellers: number; median_s: number | null } | null;
  read_runs: number | null;
  run: { id: string; step_ms: Record<string, number>; total_s: number; cost: number | null } | null;
  census: number | null;
};

const fmt = (n: number) => n.toLocaleString("en-US");

export function replay(f: ReplayFacts): { html: string; css: string } {
  const ms = (k: string) => (f.run?.step_ms[k] !== undefined ? `${fmt(f.run.step_ms[k]!)} ms` : "");
  const LOGS: Record<RouteId, { lines: [string, string][]; seal: { band: string; cls: string; note: string }; foot: string; tab: [string, string] }> = {
    settled: {
      tab: ["Settled by code", f.settled ? `${fmt(f.settled.sellers)} sellers` : "no model"],
      lines: [
        ["inventory", "ceiling is below ALLOW"],
        ["route", "settled: a model could only lower it"],
        ["explain_settled", "a script writes the verdict, $0"],
        ["verify + assemble", "quotes checked word for word"],
        ["shadow", "Fiangshi re-ran every step and agrees"],
      ],
      seal: { band: "REVIEW", cls: "REVIEW", note: "or BLOCK: whatever code decided" },
      foot: f.settled ? `${fmt(f.settled.sellers)} of ${fmt(f.census ?? 0)} sellers take this route${f.settled.median_s !== null ? `, median ${f.settled.median_s.toFixed(1)} s` : ""}. No model runs.` : "No model runs.",
    },
    challenge: {
      tab: ["Challenged by the skeptic", f.challenge ? `${fmt(f.challenge.sellers)} sellers` : "one agent"],
      lines: [
        ["inventory", `ceiling is ALLOW${ms("inventory") ? `, ${ms("inventory")}` : ""}`],
        ["route", `challenge${ms("route") ? `, ${ms("route")}` : ""}`],
        ["challenge_allow", `looks for a reason not to pay${ms("challenge_allow") ? `, ${ms("challenge_allow")}` : ""}`],
        ["verify + assemble", `2 quotes, both verbatim${ms("verify") ? `, ${ms("verify")}` : ""}`],
        ["shadow", "Fiangshi re-ran every step and agrees"],
      ],
      seal: { band: "ALLOW", cls: "ALLOW", note: "the skeptic found nothing" },
      foot: f.run ? `Replaying console run ${f.run.id.slice(0, 8)}: ${f.run.total_s} s${f.run.cost !== null ? `, $${f.run.cost}` : ""}.${f.challenge ? ` ${fmt(f.challenge.sellers)} sellers take this route${f.challenge.median_s !== null ? `, median ${f.challenge.median_s.toFixed(1)} s` : ""}.` : ""}` : "",
    },
    read: {
      tab: ["Seller text read first", f.read_runs !== null ? `${fmt(f.read_runs)} runs` : "two agents"],
      lines: [
        ["inventory", "ceiling is ALLOW, no identity claim yet"],
        ["route", "read_seller"],
        ["read_claims", "a claim counts only if code can confirm it"],
        ["challenge_allow", "the skeptic, with the claims in view"],
        ["verify + assemble", "quotes checked word for word"],
        ["shadow", "Fiangshi re-ran every step and agrees"],
      ],
      seal: { band: "ALLOW", cls: "ALLOW", note: "at most: a claim can never raise it" },
      foot: f.read_runs !== null ? `${fmt(f.read_runs)} live runs took this route, all from listings with planted text.` : "",
    },
  };

  const ids: RouteId[] = ["settled", "challenge", "read"];
  const radios = ids.map((r) => `<input class="rp-r" type="radio" name="rp" id="rp-${r}"${r === "challenge" ? " checked" : ""}>`).join("");
  const tabs = `<div class="rp-tabs">${ids.map((r) => `<label for="rp-${r}" class="rp-t rp-t-${r}"><b>${esc(LOGS[r].tab[0])}</b><span>${esc(LOGS[r].tab[1])}</span></label>`).join("")}<i class="rp-ind" aria-hidden="true"></i></div>`;

  const edges = (Object.keys(EDGES) as EdgeId[])
    .map((id) => {
      const e = EDGES[id];
      return `<path class="re re-${id}" d="${e.d}" pathLength="100"/><path class="rc rc-${id}" d="${e.d}" pathLength="100"/>${e.label ? `<text class="rl rl-${id}" x="${e.label[1]}" y="${e.label[2]}">${esc(e.label[0])}</text>` : ""}`;
    })
    .join("");
  const nodes = (Object.keys(NODES) as NodeId[])
    .map((id) => {
      const n = NODES[id];
      return `<g class="rn rn-${id} rk-${n.kind}"><rect x="${n.x}" y="${n.y}" width="${n.w}" height="${H}" rx="10"/><text class="rt" x="${n.x + 14}" y="${n.y + 18}">${esc(TAG[n.kind])}</text><text class="rname" x="${n.x + 14}" y="${n.y + 37}">${esc(n.name)}</text><text class="rsub" x="${n.x + 14}" y="${n.y + 51}">${esc(n.sub)}</text></g>`;
    })
    .join("");
  const svg = `<svg class="rp-svg" viewBox="0 0 ${W} ${420 + H + 6}" role="img" aria-label="The Check graph. Inventory and route run first; then explain_settled, read_claims or challenge_allow; then verify and assemble; then Fiangshi's own code checks the answer.">${edges}${nodes}</svg>`;

  const logs = ids
    .map((r) => {
      const L = LOGS[r];
      return `<div class="rp-log rp-log-${r}"><ol>${L.lines.map(([k, v], i) => `<li class="ll ll-${r}-${i}"><b>${esc(k)}</b><span>${esc(v)}</span></li>`).join("")}</ol><div class="seal ${L.seal.cls} seal-${r}"><b>${esc(L.seal.band)}</b><span>${esc(L.seal.note)}</span></div><p class="rp-foot">${esc(L.foot)}</p></div>`;
    })
    .join("");

  const html = `<div class="rp">${radios}${tabs}<div class="rp-stage"><div class="rp-fig">${svg}</div>${logs}</div></div>`;

  // ---- generated CSS: one keyframe set per route --------------------------------------------------------------
  let css = `
.rp{position:relative;margin:28px 0 8px}
.rp-r{position:absolute;opacity:0;width:1px;height:1px;pointer-events:none}
.rp-tabs{position:relative;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding:4px;border-radius:16px;background:rgba(233,238,246,.04);border:1px solid var(--line2);margin-bottom:14px}
.rp-t{position:relative;z-index:1;display:flex;flex-direction:column;gap:2px;padding:10px 14px;border-radius:12px;cursor:pointer;color:var(--mut);transition:color .3s var(--ease)}
.rp-t b{font:600 14px/1.3 var(--sans);color:inherit}
.rp-t span{font-size:12.5px}
.rp-t:hover{color:var(--fg)}
.rp-ind{position:absolute;z-index:0;top:4px;bottom:4px;left:4px;width:calc((100% - 16px)/3);border-radius:12px;background:linear-gradient(180deg,rgba(217,181,110,.18),rgba(217,181,110,.07));box-shadow:inset 0 0 0 1px rgba(217,181,110,.45),0 10px 30px -12px rgba(217,181,110,.45);transition:transform 250ms var(--ease-out)}
#rp-challenge:checked~.rp-tabs .rp-ind{transform:translateX(calc(100% + 4px))}
#rp-read:checked~.rp-tabs .rp-ind{transform:translateX(calc(200% + 8px))}
#rp-settled:checked~.rp-tabs .rp-t-settled,#rp-challenge:checked~.rp-tabs .rp-t-challenge,#rp-read:checked~.rp-tabs .rp-t-read{color:var(--fg)}
#rp-settled:focus-visible~.rp-tabs .rp-t-settled,#rp-challenge:focus-visible~.rp-tabs .rp-t-challenge,#rp-read:focus-visible~.rp-tabs .rp-t-read{outline:2px solid var(--brass);outline-offset:2px}
.rp-stage{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:18px;align-items:start;border:1px solid var(--line2);border-radius:20px;padding:20px;background:radial-gradient(120% 80% at 30% 0%,rgba(217,181,110,.07),transparent 60%),rgba(14,21,38,.6);box-shadow:inset 0 1px 0 rgba(233,238,246,.06),0 40px 120px -40px rgba(0,0,0,.9)}
.rp-svg{display:block;width:100%;height:auto}
.re{fill:none;stroke:var(--line2);stroke-width:1.4;transition:stroke .4s,opacity .4s}
.rc{fill:none;stroke:var(--brass);stroke-width:2.6;stroke-linecap:round;stroke-dasharray:0 100;opacity:0;filter:drop-shadow(0 0 5px rgba(217,181,110,.9))}
.rl{font:500 11px var(--sans);fill:var(--mut);transition:fill .4s}
.rn rect{fill:#0B1222;stroke:var(--line2);stroke-width:1.2;transition:stroke .4s,fill .4s}
.rk-decision rect{stroke-dasharray:5 4}
.rk-agent rect{fill:#121C33}
.rk-code rect{stroke:rgba(255,77,61,.55)}
.rt{font:600 10px var(--sans);letter-spacing:.02em;fill:var(--mut)}
.rk-agent .rt{fill:#C9D3E6}.rk-code .rt{fill:#FF8A7E}.rk-decision .rt{fill:var(--brass)}
.rname{font:500 16px var(--serif);fill:var(--fg)}
.rsub{font:11px var(--sans);fill:var(--mut)}
.rn{opacity:.28;transition:opacity .45s var(--ease)}
.re{opacity:.35}
.rp-log{display:none;min-width:0}
.rp-log ol{display:grid;gap:2px;counter-reset:l}
.ll{display:grid;grid-template-columns:128px minmax(0,1fr);gap:10px;padding:9px 12px;border-radius:10px;font-size:13px;line-height:1.45}
.ll b{font:500 12.5px/1.45 var(--mono);color:var(--fg)}
.ll span{color:var(--mut)}
.seal{display:flex;align-items:center;gap:14px;margin:16px 0 10px;padding:14px 16px;border-radius:14px;border:1px solid color-mix(in srgb,var(--c) 55%,transparent);background:color-mix(in srgb,var(--c) 10%,transparent)}
.seal b{font:600 26px/1 var(--serif);letter-spacing:.06em;color:var(--c)}
.seal span{color:var(--mut);font-size:12.5px}
.rp-foot{font-size:12.5px;color:var(--mut)}
@media(max-width:1000px){.rp-stage{grid-template-columns:minmax(0,1fr);padding:14px}}
@media(max-width:700px){.rp-t{padding:9px 10px}.rp-t span{display:none}.ll{grid-template-columns:110px minmax(0,1fr)}.rp-tabs{grid-template-columns:minmax(0,1fr)}.rp-ind{display:none}#rp-settled:checked~.rp-tabs .rp-t-settled,#rp-challenge:checked~.rp-tabs .rp-t-challenge,#rp-read:checked~.rp-tabs .rp-t-read{background:rgba(217,181,110,.14);box-shadow:inset 0 0 0 1px rgba(217,181,110,.45)}}
`;
  for (const r of ids) {
    const on = `#rp-${r}:checked~.rp-stage`;
    const tl = timeline(r);
    const steps = ROUTES[r];
    css += `${on} .rp-log-${r}{display:block}\n`;
    // static state (also the reduced-motion state): the route's steps and edges lit
    css += steps.map((st) => `${on} .rn-${st.node}`).join(",") + `{opacity:1}\n`;
    css += steps.map((st) => `${on} .rn-${st.node} rect`).join(",") + `{stroke:rgba(217,181,110,.7)}\n`;
    css += steps.filter((st) => st.via).map((st) => `${on} .re-${st.via}`).join(",") + `{opacity:1;stroke:rgba(217,181,110,.55)}\n`;
    const lab = r === "settled" ? "e2" : r === "challenge" ? "e4" : "e3";
    css += `${on} .rl-${lab}{fill:var(--brass)}\n`;
    css += `@media(prefers-reduced-motion:no-preference){\n`;
    for (const st of steps) {
      const w = tl.nodes[st.node]!;
      const name = `rn-${r}-${st.node}`;
      css += `@keyframes ${name}{0%,${w.s}%{fill:#0B1222;stroke:rgba(140,154,179,.35)}${Math.min(w.s + 1.5, w.e)}%,${w.e}%{fill:#2A2414;stroke:#F2D08C}${Math.min(w.e + 3, 99)}%,99%{fill:#0B1222;stroke:rgba(217,181,110,.7)}100%{fill:#0B1222;stroke:rgba(140,154,179,.35)}}\n`;
      css += `${on} .rn-${st.node} rect{animation:${name} ${LOOP_S}s linear infinite}\n`;
      if (st.via) {
        const e = tl.edges[st.via]!;
        const en = `rc-${r}-${st.via}`;
        css += `@keyframes ${en}{0%,${e.s}%{opacity:0;stroke-dasharray:0 100;stroke-dashoffset:0}${e.s + 0.01}%{opacity:1;stroke-dasharray:18 100;stroke-dashoffset:18}${e.e}%{opacity:1;stroke-dasharray:18 100;stroke-dashoffset:-100}${e.e + 0.01}%,100%{opacity:0}}\n`;
        css += `${on} .rc-${st.via}{animation:${en} ${LOOP_S}s linear infinite}\n`;
      }
    }
    // log lines appear as their step starts; the seal lands at SEAL_AT
    steps.forEach((st, i) => {
      const w = tl.nodes[st.node]!;
      const ln = `ll-${r}-${i}`;
      css += `@keyframes k${ln}{0%,${w.s}%{opacity:.18;background:transparent}${Math.min(w.s + 1.5, w.e)}%,${w.e}%{opacity:1;background:rgba(217,181,110,.10)}${Math.min(w.e + 2, 99)}%,99%{opacity:1;background:transparent}100%{opacity:.18}}\n`;
      css += `${on} .${ln}{animation:k${ln} ${LOOP_S}s linear infinite}\n`;
    });
    css += `@keyframes seal-${r}{0%,${SEAL_AT}%{opacity:0;transform:scale(1.35) rotate(-4deg)}${SEAL_AT + 2.5}%{opacity:1;transform:scale(.97) rotate(-1deg)}${SEAL_AT + 4}%,99%{opacity:1;transform:none}100%{opacity:0}}\n`;
    css += `${on} .seal-${r}{animation:seal-${r} ${LOOP_S}s cubic-bezier(.2,.8,.2,1) infinite}\n`;
    css += `}\n`;
  }
  return { html, css };
}
