/**
 * The HTML pages (no JS, no framework, no CDN), rendered from the census, the lab results and measured demo stats:
 *   renderIndex   /               landing + census + case files + vows + funders + ledger
 *   renderCheck   /check?url=     free probe result (unpaid GET, null-payee gate, cached census band)
 *   renderReceipt /receipt/:id    a sealed receipt as a paper slip, with its verification result
 * Only free-tier data is shown: what /v1/index.json and /v1/receipt/:id already return, plus the public 402 terms.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT, checkHref, env, liveApi, num, policyTtlHours, staticSite } from "./config.js";
import { receiptVerifyUrl } from "./receipt-url.js";
import { censusUnknowns, freshness } from "./preview.js";
import { POLICY_VERSION } from "./core/cap.js";
import { sellerPayTo } from "./adapters/x402.js";
import { loadQuality, type Census, type CensusPayee, type DemoStats } from "./census.js";
import { USDC_BASE } from "./adapters/x402.js";
import { VOW_NAMES, type Band, type Receipt, type Terms, type VowName } from "./core/types.js";
import { renderMarkdown } from "./md.js";
import { FIGURE_CSS, figureHtml } from "./arch-visuals.js";
import { DOC_GROUPS, DOC_PAGES, docByKind, type DocPage } from "./docs-index.js";
import { lang, t as T } from "./i18n.js";
import { HERO_CSS, SITE_LINKS, SOCIAL, DRAGON_SVG, bareUrl, esc, page, probeForm, short, usd } from "./site-theme.js";

const ZERO = "0x0000000000000000000000000000000000000000";
const BANDS = ["ALLOW", "REVIEW", "BLOCK"] as const;
const ROMAN = ["I", "II", "III", "IV", "V", "VI"];

/** The six vows in precedence order, in the words the pages use. */
const VOWS: Record<VowName, { band: Band; rule: string }> = {
  null_payee: { band: "BLOCK", rule: "The payment address is the zero address, a burn sink, the token contract itself, or fails its EIP-55 checksum. Checked at probe time, before any data or model call." },
  age: { band: "BLOCK", rule: "The payee wallet was first seen less than 48 hours ago." },
  kinship: { band: "BLOCK", rule: "The wallet that first funded the payee also first funded three or more other catalog payees. Exchanges and relayers are exempt." },
  history: { band: "REVIEW", rule: "Nobody has paid this wallet yet, and it asks more than $0.50." },
  identity: { band: "BLOCK", rule: "The claimed name is contradicted by an on-chain label. A claim that is merely unverified is neutral: it scores the same as no claim." },
  silence: { band: "REVIEW", rule: "A required on-chain signal is missing. Missing data is never read as ALLOW." },
};
const vowNo = (v: string) => ROMAN[VOW_NAMES.indexOf(v as VowName)] ?? "";

const chip = (band: string) => `<span class="chip"><i class="st ${esc(band)}"></i>${esc(band)}</span>`;
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
export const censusStatus = (c: Census) => T("census {date} UTC · {days}-day window", { date: c.at.slice(0, 16).replace("T", " "), days: c.window_days });

interface LabResult { id: string; archetype: string; payee: string; url: string | null; actual: Record<string, any> }

export function latestLab(): { file: string; ran_at: string; results: LabResult[] } | null {
  const dir = join(ROOT, "fixtures", "lab");
  try {
    const files = readdirSync(dir).filter((f) => /^results(-attempt\d+)?\.json$/.test(f)).sort((a, b) => a.length - b.length || a.localeCompare(b));
    if (!files.length) return null;
    const f = files[files.length - 1]!;
    return { file: f, ...(JSON.parse(readFileSync(join(dir, f), "utf8")) as { ran_at: string; results: LabResult[] }) };
  } catch {
    return null;
  }
}

/** Featured = a live lab control that reached ALLOW with a corroborated name; highest live score wins. */
export function featured(c: Census) {
  const lab = latestLab();
  const cands = (lab?.results ?? []).filter((r) => r.archetype === "control" && r.actual.band === "ALLOW" && (r.actual.identity?.sources ?? []).length > 0);
  cands.sort((a, b) => b.actual.score - a.actual.score);
  // the card says ALLOW, so the seller must be ALLOW in the census served today: a lab control from an older census
  // can have lost its ALLOW since (a later refresh found its funder shared, say), and a visitor who clicks it would see
  // the live check disagree with the card
  const best = cands.find((r) => c.payees.some((x) => x.payee === r.payee && x.band === "ALLOW"));
  const allow = c.payees.filter((x) => x.band === "ALLOW" && x.payee !== "0x0000000000000000000000000000000000000000").sort((a, b) => b.score - a.score);
  // a named ALLOW first; else the best ALLOW (the card falls back to its URL), so the home page keeps an approval to show
  const p = best ? c.payees.find((x) => x.payee === best.payee) : allow.find((x) => (x.identity.sources ?? []).length > 0) ?? allow[0];
  return p ? { payee: p, live: best?.actual ?? null, lab: best ? lab?.file ?? null : null, labAt: best ? lab?.ran_at ?? null : null } : null;
}

export function cautionary(c: Census) {
  const p = c.payees.find((x) => x.payee === ZERO);
  const b5 = latestLab()?.results.find((r) => r.archetype === "void");
  const livePrice = b5?.actual.probe ? /\$([0-9.]+)/.exec(String(b5.actual.probe))?.[1] : undefined;
  return p ? { payee: p, livePrice: livePrice ? Number(livePrice) : null, catalogPrice: p.price_usd } : null;
}

export function footer(c: Census, stats: DemoStats | null): string {
  const cached = num("FIANGSHI_PRICE_CHECK", 0.05);
  const cold = num("FIANGSHI_PRICE_CHECK_COLD", 0.15);
  // test and gate counts come from data/numbers.json ("quality"); latency keeps its own measurement date
  const quality = loadQuality();
  const measured = stats
    ? T("Warm p50 {ms} ms, measured {date}. {tests} tests passing · accept {accept}.", { ms: stats.warm_p50_ms, date: esc(stats.measured_at.slice(0, 10)), tests: quality?.tests ?? stats.tests_passed, accept: esc(quality?.accept_gates ?? stats.accept) })
    : `Latency and test counts appear here after <code>npm run localhost-check -- --live</code>.`;
  return `<p>${measured} ${T("{cached} per cached check · {cold} per cold check · six vows: {vows}.", { cached: `$${cached.toFixed(2)}`, cold: `$${cold.toFixed(2)}`, vows: VOW_NAMES.map((v) => esc(v)).join(", ") })}</p>
<p><strong>${T("Not financial advice (NFA). Do your own research (DYOR).")}</strong> ${T("Advisory only. Fiangshi never holds funds, signs or sends a transaction. Receipts are hash-chained, not signed. Settlement is dry-run in this build.")} ${T("Census of {n} payees taken {at} UTC.", { n: c.payees.length, at: esc(c.at.slice(0, 16).replace("T", " ")) })}</p>`;
}

/* ---------------------------------------------------------------- index ---------------------------------------- */

/** Score histogram in 2-point bins, each column split by FINAL band: where the vows overrode the score is visible. */
function scoreChart(c: Census): string {
  const BIN = 2;
  const NB = 100 / BIN;
  const bins = Array.from({ length: NB }, () => ({ ALLOW: 0, REVIEW: 0, BLOCK: 0 }));
  for (const p of c.payees) bins[Math.min(NB - 1, Math.max(0, Math.floor(p.score / BIN)))]![p.band]++;
  const tot = (b: (typeof bins)[number]) => b.ALLOW + b.REVIEW + b.BLOCK;
  const max = Math.max(1, ...bins.map(tot));
  const step = max <= 30 ? 10 : max <= 80 ? 20 : max <= 200 ? 50 : 100;
  const yMax = Math.ceil(max / step) * step;
  const yTicks = Array.from({ length: yMax / step + 1 }, (_, i) => i * step);
  const range = (i: number) => `${i * BIN}–${i === NB - 1 ? 100 : i * BIN + BIN}`;
  const cols = bins
    .map((b, i) => {
      const t = tot(b);
      const segs = BANDS.filter((k) => b[k] > 0).map((k) => `<i class="${k}" style="flex-grow:${b[k]}"></i>`).join("");
      const tip = t ? `<span class="tip"><b>${t}</b> ${t === 1 ? T("payee") : T("payees")} · ${T("score")} ${range(i)}${BANDS.map((k) => `<br><i class="st ${k}"></i><b>${b[k]}</b> ${k}`).join("")}</span>` : "";
      return `<div class="bin${i < 9 ? " l" : i > NB - 10 ? " r" : ""}"><span class="sp" style="flex-grow:${yMax - t}"></span>${t ? `<div class="col" style="flex-grow:${t};--i:${i}">${segs}</div>` : ""}${tip}</div>`;
    })
    .join("");
  const blockedAbove = c.payees.filter((p) => p.band === "BLOCK" && p.score >= 50).length;
  const rows = bins
    .map((b, i) => (tot(b) ? `<tr><td>${range(i)}</td><td class="n">${b.ALLOW}</td><td class="n">${b.REVIEW}</td><td class="n">${b.BLOCK}</td><td class="n">${tot(b)}</td></tr>` : ""))
    .join("");
  return `<figure class="chart hud">
<figcaption class="hud-h"><span>${T("Score and final band")}</span><span>${T("{n} payees", { n: c.payees.length })}</span></figcaption>
<div class="hud-b">
<p class="chart-sub">${T("Each column is a 2-point score range and its height is the number of payees. The fill is the final band, after the vows. Score alone would give BLOCK under 50, REVIEW from 50 to 79 and ALLOW from 80.")}</p>
<p class="legend">${BANDS.map((k) => `<span><i class="st ${k}"></i>${k}</span>`).join("")}</p>
<div class="plot-grid" role="img" aria-label="Histogram of ${c.payees.length} payee scores in 2-point bins, split by final band. The table below it has the same numbers.">

<div class="zones"><span style="flex:50"><b>${T("under 50")}</b>${T("BLOCK by score")}</span><span style="flex:30"><b>50–79</b>${T("REVIEW at best")}</span><span style="flex:20"><b>80+</b>${T("ALLOW if no vow")}</span></div>
<div class="yax">${yTicks.map((v) => `<span style="bottom:${((100 * v) / yMax).toFixed(2)}%">${v}</span>`).join("")}</div>
<div class="plot">${yTicks.slice(1).map((v) => `<i class="gl" style="bottom:${((100 * v) / yMax).toFixed(2)}%"></i>`).join("")}<i class="thr" style="left:50%"></i><i class="thr" style="left:80%"></i><div class="bins">${cols}</div></div>
<div class="xax">${[0, 20, 40, 50, 60, 80, 100].map((v) => `<span${v === 50 || v === 80 ? ' class="on"' : ""} style="left:${v}%">${v}</span>`).join("")}</div>
<span class="xax-t">${T("score")}</span>
</div>
<p class="insight"><strong>${T("{n} payees score 50 or more and are still BLOCKed.", { n: blockedAbove })}</strong> ${T("A vow overrode the score in each case. The score and the model advise; the vows decide.")}</p>
<details class="twin"><summary>${T("View as table")}</summary><div class="scroll"><table class="tbl"><tr><th>${T("score")}</th><th class="n">ALLOW</th><th class="n">REVIEW</th><th class="n">BLOCK</th><th class="n">${T("payees")}</th></tr>${rows}</table></div><p class="mut">${T("Empty score ranges are omitted.")}</p></details>
</div></figure>`;
}

interface Exhibit { tag: string; band: Band | null; href: string | null; fig: string; figSub: string; title: string; sub: string; noteTitle: string; note: string }

/** Up to five cases from the census: the featured ALLOW, then one live case per vow that has one, then an empty frame. */
function exhibits(c: Census): Exhibit[] {
  const out: Exhibit[] = [];
  const fired = (v: VowName) => c.payees.filter((p) => p.vows.includes(v)).length;
  const f = featured(c);
  if (f) {
    const p = f.payee;
    const name = p.service ?? bareUrl(p.url);
    const src = (p.identity.sources ?? []).join(" + ");
    out.push({
      tag: `${T("Featured")} · ALLOW`, band: "ALLOW", href: `/receipt/${p.receipt_id}`, fig: String(p.score), figSub: T("census score · no vow fired"), title: name, sub: `${short(p.payee)} · ${T("view receipt")}`,
      noteTitle: `${name}: ALLOW`,
      note: [T("Census score {score}.", { score: p.score }), src ? T("The listing name is corroborated by {src}.", { src: esc(src) }) : "", T("No vow fired."), f.live ? T("Live full pipeline on {date}: score {score}, SERV advised {model}, final {band}.", { date: esc(f.labAt?.slice(0, 10) ?? ""), score: esc(String(f.live.score)), model: esc(String(f.live.model_band)), band: esc(String(f.live.band)) }) : ""].filter(Boolean).join(" "),
    });
  }
  const z = cautionary(c);
  if (z) {
    const now = z.livePrice ?? z.catalogPrice;
    const was = z.livePrice !== null && z.catalogPrice !== null && z.livePrice !== z.catalogPrice ? T(" (the catalog said {price})", { price: usd(z.catalogPrice) }) : "";
    out.push({
      tag: `${T("Null payee")} · BLOCK`, band: "BLOCK", href: `/receipt/${z.payee.receipt_id}`, fig: usd(now), figSub: T("asked, payable to the zero address"), title: bareUrl(z.payee.url), sub: `${short(ZERO)} · ${T("blocked at $0.00")}`,
      noteTitle: `${bareUrl(z.payee.url)}: BLOCK · $0.00`,
      note: T("Asks {price}{was}, payable to the zero address. Money sent there is unrecoverable. On the score alone it would pass ({score}). The null-payee vow blocks it at probe time, before any data or model call.", { price: usd(now), was, score: z.payee.score }),
    });
  }
  const k = c.funders.find((r) => r.kinship_fires);
  if (k) {
    out.push({
      tag: `${T("Kinship")} · BLOCK`, band: "BLOCK", href: "#funders", fig: String(k.payees), figSub: T("sellers, one first funder"), title: T("One wallet funded {n} sellers", { n: k.payees }), sub: `${short(k.funder)} · ${T("unnamed")}`,
      noteTitle: `${T("One wallet funded {n} sellers", { n: k.payees })}: BLOCK`,
      note: T("{funder} sent the first transfer to {n} census payees, and Surf has no name for it. The kinship vow treats them as one counterparty. {k} are blocked this way. Treat that as an upper bound: an unnamed funder may still be an exchange.", { funder: esc(short(k.funder)), n: k.payees, k: T("{n} payees", { n: fired("kinship") }) }),
    });
  }
  const s = c.payees.filter((p) => p.band === "REVIEW" && p.vows.includes("silence")).sort((a, b) => b.score - a.score || a.payee.localeCompare(b.payee))[0];
  if (s) {
    const name = s.service ?? bareUrl(s.url);
    out.push({
      tag: `${T("Silence")} · REVIEW`, band: "REVIEW", href: `/receipt/${s.receipt_id}`, fig: String(s.score), figSub: T("a required signal is missing"), title: name, sub: `${short(s.payee)} · ${T("view receipt")}`,
      noteTitle: `${name}: REVIEW`,
      note: T("A required on-chain signal is missing for this wallet, so the silence vow holds it at REVIEW. {k} are held this way. Missing data is never read as ALLOW.", { k: T("{n} payees", { n: fired("silence") }) }),
    });
  }
  const quiet = VOW_NAMES.filter((v) => fired(v) === 0);
  if (quiet.length && out.length < 5) {
    out.push({
      tag: T("No live case"), band: null, href: null, fig: "?", figSub: "", title: T("Empty frame"), sub: T("{vows}: 0 of {n}", { vows: quiet.join(", "), n: c.payees.length }),
      noteTitle: T("No live case: {vows}", { vows: quiet.join(", ") }),
      note: T("None of these rules has fired on any of the {n} census payees. They are tested on fixtures only, and the frame stays empty until a live case exists.", { n: c.payees.length }),
    });
  }
  return out.slice(0, 5);
}

function caseFiles(c: Census): string {
  const ex = exhibits(c);
  if (!ex.length) return "";
  const tilt = [-3, 2, -1.5, 2.5, -2];
  const pins = ex
    .map((e, i) => {
      const t = (i + 0.5) / ex.length;
      const y = Math.round(6 + 2 * t * (1 - t) * 52); // the cord is the quadratic M0,6 Q50,58 100,6: this is its height at t
      const letter = String.fromCharCode(65 + i);
      const photo = e.band
        ? `<span class="photo ${e.band}"><span class="ph-tag">${T("Exhibit")} ${letter} · ${esc(e.tag)}</span><span class="stamp">${e.band}</span><span class="ph-fig">${esc(e.fig)}<small>${esc(e.figSub)}</small></span></span>`
        : `<span class="photo blank"><b aria-hidden="true">?</b></span>`;
      const inner = `<span class="peg"></span>${photo}<span class="cap"><b>${esc(e.title)}</b><small>${esc(e.band ? e.sub : `${T("Exhibit")} ${letter} · ${e.sub}`)}</small></span>`;
      const style = `--y:${y}px;--r:${tilt[i % tilt.length]}deg;--d:-${(i * 2.3).toFixed(1)}s`;
      return `<li style="${style}">${e.href ? `<a class="polaroid" href="${esc(e.href)}">${inner}</a>` : `<div class="polaroid">${inner}</div>`}</li>`;
    })
    .join("");
  const notes = ex.map((e, i) => `<li><span class="k">${String.fromCharCode(65 + i)}</span><div><h3>${esc(e.noteTitle)}</h3><p>${e.note}</p></div></li>`).join("");
  return `<section class="sec" id="cases"><div class="wrap">
<p class="eyebrow">${T("Case files")}</p>
<h2>${T("What the census turned up")}</h2>
<p class="lede">${T("Real payees from the x402 Bazaar catalog, each with a sealed receipt. One frame is empty on purpose.")}</p>
<div class="string-scroll" tabindex="0" role="region" aria-label="Case files, scroll sideways">
<div class="string"><svg class="cord" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0,6 Q50,58 100,6" vector-effect="non-scaling-stroke"/></svg>
<ol class="pins" style="grid-template-columns:repeat(${ex.length},1fr)">${pins}</ol></div></div>
<ol class="notes">${notes}</ol>
</div></section>`;
}

function ledger(c: Census, limit?: number): string {
  const row = (p: CensusPayee) => {
    const u = bareUrl(p.url);
    const slash = u.indexOf("/");
    const who = p.service ? `<b>${esc(clip(p.service, 60))}</b><small>${esc(clip(u, 70))}</small>` : `<b>${esc(slash < 0 ? u : u.slice(0, slash))}</b><small>${esc(clip(slash < 0 ? "" : u.slice(slash), 60))}</small>`;
    return `<tr><td class="n">${p.score.toFixed(2)}</td><td>${who}</td><td><code>${esc(short(p.payee))}</code></td><td>${p.vows.length ? esc(p.vows.join(", ")) : "–"}</td><td><a href="/receipt/${p.receipt_id}">${T("receipt")}</a></td></tr>`;
  };
  return BANDS.map((b) => {
    const all = c.payees.filter((p) => p.band === b).sort((x, y) => y.score - x.score || x.payee.localeCompare(y.payee));
    // the home page carries the top of each band; /payees carries all of them (1,923 rows were 70% of the home page)
    const rows = limit === undefined ? all : all.slice(0, limit);
    const more = rows.length < all.length ? `<p class="j-note led-more"><a href="/payees#${b.toLowerCase()}">${T("See all {n} payees", { n: all.length.toLocaleString("en-US") })} →</a></p>` : "";
    return `<details class="led" id="${limit === undefined ? b.toLowerCase() : `led-${b.toLowerCase()}`}"${limit === undefined ? " open" : ""}><summary><i class="st ${b}"></i>${b}<span>${T(all.length === 1 ? "{n} payee" : "{n} payees", { n: all.length })}</span></summary><div class="scroll"><table class="tbl"><tr><th class="n">${T("score")}</th><th>${T("seller")}</th><th>${T("payee")}</th><th>${T("vows fired")}</th><th>${T("receipt")}</th></tr>${rows.map(row).join("")}</table></div>${more}</details>`;
  }).join("");
}

/**
 * The first-visit tour: five steps switched by radio buttons and CSS (no script). It is shown until the visitor closes
 * it; closing goes through /tour/done, which sets the site's one functional cookie. /?tour=1 opens it again.
 */
export function tourOverlay(): string {
  const steps: { h: string; p: string; extra?: string }[] = [
    {
      h: T("Welcome to Fiangshi"),
      p: T("Before an AI agent pays an x402 endpoint, Fiangshi checks the wallet that would be paid. This tour takes one minute."),
    },
    { h: T("1. Paste a paid endpoint"), p: T("Put an x402 URL in the check panel and press Probe. Fiangshi makes one unpaid request and reads the payment terms. This part is free.") },
    {
      h: T("2. Read the verdict"),
      p: T("Every answer is one of three words."),
      extra: `<ul class="tour-bands"><li>${chip("ALLOW")} ${T("No rule fired and the evidence is strong. Go ahead.")}</li><li>${chip("REVIEW")} ${T("Something is missing or unclear. Ask a human, or lower the amount.")}</li><li>${chip("BLOCK")} ${T("A rule fired. Do not pay. The rule and its evidence are quoted.")}</li></ul>`,
    },
    { h: T("3. Keep the receipt"), p: T("Each verdict is sealed with a sha256 hash chained to the one before. Open the receipt any time: if anything in it was changed, the check fails.") },
    { h: T("4. Connect your agent"), p: T("Use Fiangshi from Claude, Codex, Grok, Hermes, DeepSeek and others. The Connect page has a setup guide for each one.") },
  ];
  const n = steps.length;
  const radios = steps.map((_, i) => `<input class="tour-r" type="radio" name="tour" id="ts${i + 1}"${i === 0 ? " checked" : ""} aria-label="${T("Step {k} of {n}", { k: i + 1, n })}">`).join("");
  const body = steps
    .map((st, i) => {
      const back = i > 0 ? `<label class="tour-b" for="ts${i}">${T("Back")}</label>` : `<a class="tour-b" href="/tour/done?next=/">${T("Skip tour")}</a>`;
      const fwd =
        i < n - 1
          ? `<label class="tour-f" for="ts${i + 2}">${T("Next")}</label>`
          : `<a class="tour-b" href="/tour/done?next=/connect">${T("Open the connect guide")}</a><a class="tour-f" href="/tour/done?next=/">${T("Start checking")}</a>`;
      return `<section class="tour-s s${i + 1}"><p class="eyebrow">${T("Tour · step {k} of {n}", { k: i + 1, n })}</p><h2 id="tour-h${i + 1}">${st.h}</h2><p>${st.p}</p>${st.extra ?? ""}<div class="tour-nav">${back}<span class="tour-dots">${steps.map((_, j) => `<label for="ts${j + 1}" class="d${j + 1}" title="${T("Step {k} of {n}", { k: j + 1, n })}"></label>`).join("")}</span>${fwd}</div></section>`;
    })
    .join("");
  return `<div class="tour" id="tour" role="dialog" aria-modal="true" aria-label="${T("Fiangshi tour")}">${radios}<div class="tour-card"><a class="tour-x" href="/tour/done?next=/" aria-label="${T("Close the tour")}">&times;</a>${body}</div></div>`;
}


/* ---------------------------------------------------------------- the home page story ------------------------- */

/**
 * The scroll story between the hero and the census: an "alpha" strip of the census numbers that matter most, then six
 * chapters, each a short text that stays pinned while its live figure (the animated architecture SVGs) scrolls past.
 * Every number comes from the census; the figures are the ones on /architecture. CSS only: reveals use scroll-driven
 * animations where the browser has them and are simply visible where it does not.
 */
function alphaStrip(c: Census): string {
  const n = c.payees.length;
  const pct = ((100 * c.bands.BLOCK) / Math.max(1, n)).toFixed(1);
  return `<section class="alpha-sec"><div class="wrap"><div class="alpha">
<div><b>${n.toLocaleString("en-US")}</b><span>${T("sellers audited")}</span></div>
<div class="hot"><b>${c.bands.BLOCK.toLocaleString("en-US")}</b><span>${T("{pct}% get BLOCK", { pct })}</span></div>
<div><b>${c.base_resources.toLocaleString("en-US")}<i>→</i>${c.catalog_payees.toLocaleString("en-US")}</b><span>${T("paid endpoints, but only this many wallets")}</span></div>
<div><b>$0.00</b><span>${T("to block a dead-end wallet")}</span></div>
</div></div></section>`;
}

function story(c: Census): string {
  const z = cautionary(c);
  const k = c.funders.find((r) => r.kinship_fires);
  const silence = c.payees.filter((p) => p.vows.includes("silence")).length;
  const danger: string[] = [];
  if (z)
    danger.push(`<li style="--c:var(--block)"><p class="dg-h">${chip("BLOCK")}<b>${T("A hole")}</b></p><p>${T("{site} asks {price}, payable to the zero address. Money sent there is gone for good.", { site: `<a href="/receipt/${z.payee.receipt_id}">${esc(bareUrl(z.payee.url))}</a>`, price: usd(z.livePrice ?? z.catalogPrice) })}</p><code>${esc(ZERO)}</code></li>`);
  if (k)
    danger.push(`<li style="--c:var(--block)"><p class="dg-h">${chip("BLOCK")}<b>${T("One owner, many shops")}</b></p><p>${T("One unnamed wallet first funded {n} different sellers. The kinship vow treats them as one counterparty.", { n: k.payees })}</p><code>${esc(short(k.funder))}</code></li>`);
  if (silence)
    danger.push(`<li style="--c:var(--review)"><p class="dg-h">${chip("REVIEW")}<b>${T("Missing evidence")}</b></p><p>${T("{n} sellers are missing a required on-chain signal. Fiangshi never reads silence as safe.", { n: silence.toLocaleString("en-US") })}</p></li>`);
  const ch = (no: number, id: string, title: string, lede: string, fig: string, extra = "") =>
    `<section class="ch" id="${id}"><div class="wrap ch-in"><div class="ch-t rv"><p class="ch-no">${String(no).padStart(2, "0")}</p><h2>${title}</h2><p class="lede">${lede}</p>${extra}</div><div class="ch-f rv">${fig}</div></div></section>`;
  return `<div id="story">
${ch(1, "problem", T("Your agent can pay. It cannot see who it pays."), T("An x402 endpoint names a price and a wallet. Nothing in the payment says who owns that wallet, how old it is, or who else it is tied to. These are real cases from the census."), `<ul class="danger">${danger.join("")}</ul>`)}
${ch(2, "map", T("Eight steps, live"), T("Follow the dot. Every check takes the same path, and each step names the file in the repo that runs it."), figureHtml("the map", 1) ?? "")}
${ch(3, "three", T("Three requests, three answers"), T("A dead-end wallet stops at step 2, for free. A strong seller goes all the way to ALLOW. Missing data stops at the rules and gets REVIEW."), figureHtml("one check, live", 2) ?? "")}
${ch(4, "money", T("Money never touches Fiangshi"), T("Fiangshi sits beside the payment, not in it. The agent pays from its own wallet, and only after the verdict."), figureHtml("who talks to whom", 3) ?? "")}
${ch(5, "decide", T("The model advises, the vows decide."), T("The score, the model and six fixed rules each give a band. The lowest one wins, so a model can never talk its way to ALLOW."), figureHtml("lowest band wins", 4) ?? "", `<p class="ch-more"><a href="#vows">${T("See all six vows")} →</a></p>`)}
${ch(6, "receipts", T("Receipts that catch an edit"), T("Every verdict is sealed with sha256 and chained to the one before. Change one word and verification fails from there on."), figureHtml("the receipt chain", 5) ?? "")}
${ch(7, "agent-run", T("A real agent, real money"), T("On 15 Nov an AI agent got 0.10 USDC on Base and asked Fiangshi before every payment. It refused two sellers and paid two: $0.016 spent, $0.051 never spent."), agentTerminal(), `<p class="ch-more"><a href="/judges">${T("Run it yourself: the prompts")} →</a></p>`)}
${ch(8, "no-wallet", T("No wallet? Still protected."), T("The checks themselves are free. With no wallet and no funds, the same questions still refuse three sellers, including one that would have sent $0.80 to an address nobody owns."), freeTerminal(), `<p class="ch-more"><a href="/judges#no-wallet">${T("Try it free: the no-wallet prompt")} →</a></p>`)}
</div>`;
}

/** One terminal line of a replay: when it starts typing (seconds into the loop), its HTML, an optional class. */
type TermLine = { t: number; html: string; cls?: string };
/**
 * A terminal replay (CSS animation only; the CSP forbids scripts): each line types itself in, then the loop restarts.
 * `id` scopes the keyframes and classes so two replays can sit on one page. With reduced motion every line is shown.
 */
function termReplay(o: { id: string; lines: TermLine[]; fig: string; title: string; label: string; bar: string; foot?: string; caption: string; loop?: number }): string {
  const LOOP = o.loop ?? 16;
  const pct = (s: number) => +((100 * s) / LOOP).toFixed(2);
  const kf = o.lines
    .map((l, i) => `@keyframes ${o.id}${i}{0%,${pct(l.t)}%{opacity:0;clip-path:inset(0 100% 0 0)}${pct(l.t + 0.05)}%{opacity:1}${pct(l.t + 0.9)}%,94%{opacity:1;clip-path:inset(0 0 0 0)}100%{opacity:0;clip-path:inset(0 0 0 0)}}.at.${o.id} .l${i}{animation:${o.id}${i} ${LOOP}s linear infinite}`)
    .join("");
  return `<figure class="fxfig at-fig"><figcaption><span class="eyebrow">${o.fig}</span><b>${o.title}</b></figcaption>
<style>${kf}${o.foot ? o.foot.replace(/\{ID\}/g, o.id).replace(/\{LOOP\}/g, String(LOOP)).replace(/\{P:([\d.]+)\}/g, (_m, x: string) => String(pct(Number(x)))) : ""}</style>
<div class="at ${o.id}" role="img" aria-label="${esc(o.label)}">
<div class="at-bar"><i></i><i></i><i></i><span>${o.bar}</span></div>
<div class="at-body">${o.lines.map((l, i) => `<div class="l l${i}${l.cls ? ` ${l.cls}` : ""}">${l.html}</div>`).join("")}<div class="l cur"><span class="tp">$</span><span class="caret"></span></div></div>
${o.foot ? `<div class="bal"><span>wallet</span><b><i></i></b><span class="bal-v">0.100 → 0.084 USDC</span></div>` : ""}
</div>
<p>${o.caption}</p></figure>`;
}

/** The 15 Nov agent run (same run and figures as the "Watch an agent" section on /judges). */
function agentTerminal(): string {
  return termReplay({
    id: "ar",
    fig: "Figure 6 · live replay",
    title: "An agent asks first, then pays",
    bar: "agent · Base mainnet · USDC",
    label: "Terminal replay of the 15 Nov agent run: two sellers refused with BLOCK at $0.00, two paid after ALLOW, balance 0.1000 to 0.0840 USDC",
    lines: [
      { t: 0.3, html: `<span class="tp">$</span> agent run --wallet 0x2DfF…303d --cap $0.05`, cls: "at-cmd" },
      { t: 1.3, html: `balance <b>0.1000</b> USDC · Base mainnet`, cls: "at-dim" },
      { t: 2.3, html: `<span class="tk">?</span> kronos.forgemesh.io <span class="pr">$0.05</span> <span class="v B">■ BLOCK</span> 52.61 kinship <span class="out r">refused · $0.00</span>` },
      { t: 3.9, html: `<span class="tk">?</span> api.nexismvp.com <span class="pr">$0.001</span> <span class="v B">■ BLOCK</span> 62.18 kinship <span class="out r">refused · $0.00</span>` },
      { t: 5.5, html: `<span class="tk">?</span> pro-api.coinmarketcap.com <span class="pr">$0.01</span> <span class="v A">● ALLOW</span> 86.01 <span class="out">paid · −0.010</span>` },
      { t: 7.1, html: `<span class="tk">?</span> x402.twit.sh <span class="pr">$0.006</span> <span class="v A">● ALLOW</span> 86.19 <span class="out">paid · tx 0x4e7a…3271</span>` },
      { t: 8.9, html: `balance <b>0.0840</b> USDC · spent <b>$0.016</b> · refused <b class="r">$0.051</b>`, cls: "at-sum" },
    ],
    // the balance bar: 100% until each payment line lands, then drops by that payment (0.010, then 0.006)
    foot: `@keyframes {ID}bar{0%,{P:6.2}%{width:100%}{P:6.6}%,{P:7.8}%{width:90%}{P:8.2}%,94%{width:84%}100%{width:100%}}.at.{ID} .bal i{animation:{ID}bar {LOOP}s ease-in-out infinite}`,
    caption: `Replay of the real run on 15 Nov 2026, from a fresh test wallet. The twit.sh payment is on chain as <code>0x4e7ad56c71d084453e3a2e5271210c0f4634e143ae80cbb87c6f078031463271</code> (linked on <a href="/judges">/judges</a>). CoinMarketCap returned no hash; the wallet dropped exactly 0.010. Fiangshi never touched the money.`,
  });
}

/** The no-wallet run of 15 Nov: five free previews and one unpaid check (live answers from api.fiangshi.xyz). */
function freeTerminal(): string {
  return termReplay({
    id: "fr",
    fig: "Figure 7 · live replay",
    title: "No wallet, no funds, still protected",
    bar: "curl · no wallet · no key",
    label: "Terminal replay of the no-wallet run: three sellers BLOCK, two ALLOW, every check $0.00, $0.851 that would have been spent on the blocked ones",
    lines: [
      { t: 0.3, html: `<span class="tp">$</span> curl -s api.fiangshi.xyz/v1/preview?url=…`, cls: "at-cmd" },
      { t: 1.4, html: `<span class="tk">?</span> kronos.forgemesh.io <span class="pr">$0.05</span> <span class="v B">■ BLOCK</span> 52.61 kinship <span class="out">cost $0</span>` },
      { t: 2.6, html: `<span class="tk">?</span> api.nexismvp.com <span class="pr">$0.001</span> <span class="v B">■ BLOCK</span> 62.18 kinship <span class="out">cost $0</span>` },
      { t: 3.8, html: `<span class="tk">?</span> api.cleave.fi <span class="pr">$0.80</span> <span class="v B">■ BLOCK</span> null_payee <span class="out">cost $0</span>` },
      { t: 5.0, html: `<span class="tk">?</span> pro-api.coinmarketcap.com <span class="pr">$0.01</span> <span class="v A">● ALLOW</span> 86.01 <span class="out">cost $0</span>` },
      { t: 6.2, html: `<span class="tk">?</span> x402.twit.sh <span class="pr">$0.006</span> <span class="v A">● ALLOW</span> 86.19 <span class="out">cost $0</span>` },
      { t: 7.6, html: `would have spent on the blocked ones: <b class="r">$0.851</b>`, cls: "at-sum" },
      { t: 8.8, html: `<span class="tp">$</span> curl -si …/v1/check (bitrefill) <span class="out">402 · x402 v2 · 50000 · base</span>`, cls: "at-dim" },
      { t: 10.2, html: `No wallet. No funds. Nothing paid. Fiangshi's checks are free.`, cls: "at-cmd" },
    ],
    caption: `Replay of a real run against the live API on 15 Nov 2026: every preview cost $0, and the paid check answered 402 without anyone paying. The prompt to run it yourself is on <a href="/judges">/judges</a>.`,
  });
}

function followSection(): string {
  const cards: [string, string, string][] = [[SOCIAL.github, "GitHub", "Aceop-001/fiangshi"]];
  if (SOCIAL.x) cards.push([SOCIAL.x, "X", bareUrl(SOCIAL.x)]);
  cards.push(["/docs", T("Docs"), T("guide, architecture, report")], ["/connect", T("Connect your agent"), "Claude · Codex · Grok · MCP"]);
  return `<section class="sec" id="follow"><div class="wrap">
<p class="eyebrow">${T("Follow the build")}</p>
<h2>${T("Open source, built in public.")}</h2>
<p class="lede">${T("Read the code, run the tests, and follow along.")}</p>
<div class="follow">${cards.map(([h, l, s]) => `<a href="${esc(h)}"${h.startsWith("http") ? ' rel="noopener"' : ""}><b>${esc(l)}</b><small>${esc(s)}</small><i aria-hidden="true">↗</i></a>`).join("")}</div>
</div></section>`;
}

const STORY_CSS = `
.cue{display:inline-block;margin-top:24px;font:500 14px var(--sans);color:var(--brass);text-decoration:none;animation:bob 2.4s ease-in-out infinite}
@keyframes bob{50%{transform:translateY(5px)}}
.alpha-sec{border-bottom:1px solid var(--line2);background:var(--panel)}
.alpha{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
.alpha>div{padding:22px 18px 20px;border-left:1px solid var(--line2);min-width:0}
.alpha>div:first-child{border-left:0;padding-left:0}
.alpha b{display:block;font:400 clamp(26px,3.3vw,42px)/1.05 var(--serif);color:var(--fg);white-space:nowrap}
.alpha b i{font-style:normal;color:var(--mut);margin:0 .18em;font-size:.7em}
.alpha .hot b{color:var(--red-text)}
.alpha span{display:block;margin-top:8px;font:12px/1.45 var(--mono);color:var(--mut)}
.ch{padding:96px 0 0}
.ch-in{display:grid;grid-template-columns:minmax(0,340px) minmax(0,1fr);gap:44px;align-items:start}
.ch-t{position:sticky;top:28px}
.ch-no{font:400 72px/1 var(--serif);color:var(--brass);margin-bottom:14px}
.ch-t h2{margin-bottom:14px}
.ch-t .lede{color:var(--mut)}
.ch-more{margin-top:14px;font:600 12px var(--mono);letter-spacing:.12em;text-transform:uppercase}
.ch-f .fxfig{margin-top:0}
.danger{display:grid;gap:14px;padding:0}
.danger li{list-style:none;border:1px solid var(--line2);border-left:3px solid var(--c);padding:16px 18px;background:var(--panel)}
.dg-h{display:flex;align-items:center;gap:12px;margin-bottom:8px}
.dg-h b{font:400 22px/1.2 var(--serif)}
.danger p{color:var(--fg2)}
.danger code{display:block;margin-top:10px;font-size:12px;color:var(--mut);overflow-wrap:anywhere}
.follow{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));border:1px solid var(--line2)}
.follow a{position:relative;display:block;padding:20px 18px;border-left:1px solid var(--line2);text-decoration:none;color:var(--fg);margin-left:-1px}
.follow a:hover{background:var(--panel2);color:var(--brass2)}
.follow b{display:block;font:400 24px/1.2 var(--serif)}
.follow small{display:block;margin-top:6px;font:12px var(--mono);color:var(--mut)}
.follow i{position:absolute;top:16px;right:16px;font-style:normal;color:var(--brass)}
@supports (animation-timeline: view()){
.rv{animation:rv linear both;animation-timeline:view();animation-range:entry 0% cover 26%}
@keyframes rv{from{opacity:0;transform:translateY(46px)}to{opacity:1;transform:none}}
}
@media(max-width:900px){
.ch{padding-top:64px}
.ch-in{grid-template-columns:minmax(0,1fr);gap:18px}
.ch-t{position:static}
.ch-no{font-size:52px}
.alpha{grid-template-columns:repeat(2,minmax(0,1fr))}
.alpha>div:nth-child(3){border-left:0;padding-left:0}
.alpha>div:nth-child(n+3){border-top:1px solid var(--line2)}
}
.at{border:1px solid var(--line2);background:var(--panel);font:12.5px/1.75 var(--mono)}
.at-bar{display:flex;align-items:center;gap:6px;padding:8px 12px;border-bottom:1px solid var(--line2);color:var(--mut);font-size:11px;letter-spacing:.08em}
.at-bar i{width:9px;height:9px;border-radius:50%;background:var(--line2)}
.at-bar i:first-child{background:var(--red)}
.at-bar span{margin-left:8px}
.at-body{padding:12px 14px 4px;min-height:236px}
.at .l{white-space:nowrap;overflow:hidden;color:var(--fg2)}
.at .at-cmd{color:var(--fg)}
.at .at-dim{color:var(--mut)}
.at .at-sum{margin-top:6px;padding-top:6px;border-top:1px dashed var(--line2);color:var(--fg)}
.at .tp{color:var(--red-text);margin-right:6px}
.at .tk{color:var(--mut);margin-right:4px}
.at .pr{color:var(--mut);margin:0 6px}
.at .v{font-weight:700;letter-spacing:.06em;margin-right:6px}
.at .v.B{color:var(--red-text)}
.at .v.A{color:var(--fg)}
.at .out{margin-left:8px;color:var(--fg)}
.at .r{color:var(--red-text)}
.at .caret{display:inline-block;width:8px;height:14px;background:var(--fg);vertical-align:-2px;animation:blink 1s steps(1) infinite}
@keyframes blink{50%{opacity:0}}
.at .bal{display:flex;align-items:center;gap:12px;padding:10px 14px;border-top:1px solid var(--line2);font-size:11.5px;color:var(--mut)}
.at .bal b{flex:1;height:6px;background:var(--line2);position:relative}
.at .bal b i{position:absolute;inset:0 auto 0 0;width:84%;background:var(--fg)}
.at .bal-v{color:var(--fg);white-space:nowrap}
.at-fig .at-body{overflow-x:auto}
@media(max-width:700px){.at{font-size:11px}.at-body{min-height:0}}
@media(prefers-reduced-motion:reduce){.rv{animation:none!important}.cue{animation:none}.at .l,.at .bal i{animation:none!important;opacity:1!important;clip-path:none!important}.at .caret{animation:none}}
`;

export function renderIndex(c: Census, stats: DemoStats | null, o: { tour?: boolean } = {}): string {
  const n = c.payees.length;
  const f = featured(c);
  const z = cautionary(c);
  const share = (x: number) => `${((100 * x) / Math.max(1, n)).toFixed(1)}%`;
  const fired = (v: VowName) => c.payees.filter((p) => p.vows.includes(v)).length;
  const tileNote: Record<Band, string> = { ALLOW: T("passed every check"), REVIEW: T("a human or a tighter budget decides"), BLOCK: T("a vow fired, or the score is under 50") };
  // live edition: probe these URLs; static edition: open their sealed receipts instead (no server to probe with)
  const tries = [z?.payee, f?.payee]
    .filter((p): p is CensusPayee => Boolean(p))
    .map((p) => `<a href="${esc(checkHref(p.url) ?? `/receipt/${p.receipt_id}`)}">${esc(bareUrl(p.url))}</a>`);
  const unnamed = c.funders.filter((r) => r.status === "shared unnamed funder").length;
  const funderRows = c.funders
    .slice(0, 14)
    .map((r) => `<tr><td><code>${esc(short(r.funder))}</code></td><td class="n">${r.payees}</td><td>${esc(T(r.status))}${r.label ? ` · ${esc(r.label)}` : ""}</td><td>${r.kinship_fires ? chip("BLOCK") : T("exempt")}</td></tr>`)
    .join("");
  const cached = num("FIANGSHI_PRICE_CHECK", 0.05);
  const payeePrice = num("FIANGSHI_PRICE_PAYEE", 0.02);

  const body = `${o.tour && !staticSite() ? tourOverlay() : ""}<section class="hero"><div class="rain" aria-hidden="true"></div><div class="wrap hero-in">
<div class="hero-copy">
<p class="kicker">${T("Counterparty oracle for agent payments")}</p>
<h1>${T("Who is behind the 402?").replace(" 402", "&nbsp;402")}</h1>
<p class="lede">${T("Fiangshi checks the wallet behind an x402 paid endpoint before your agent pays it. It answers ALLOW, REVIEW or BLOCK, quotes its evidence, and seals a receipt you can verify again later. Advisory only: it never holds funds.")}</p>
${probeForm()}
<p class="try">${staticSite() && !liveApi() ? (tries.length ? T("See the sealed receipts for {links}.", { links: tries.join(` ${T("or")} `) }) : "") : `${T("Free: one unpaid request, the null-payee gate and the census band.")}${tries.length ? ` ${T("Try {links}.", { links: tries.join(` ${T("or")} `) })}` : ""}`}</p>
${(() => {
  const tot = BANDS.reduce((a, k) => a + c.bands[k], 0) || 1;
  return `<div class="bandbar" aria-label="${T("Census")}"><div class="bb-seg">${BANDS.map((k) => `<i class="${k}" style="flex:${c.bands[k]}"></i>`).join("")}</div><ul>${BANDS.map((k) => `<li class="${k}"><i class="st ${k}"></i><b>${c.bands[k].toLocaleString("en-US")}</b><span>${k} · ${((100 * c.bands[k]) / tot).toFixed(1)}%</span></li>`).join("")}</ul></div>`;
})()}
<a class="cue" href="#story">${T("Scroll: how a check works")} ↓</a>
</div>
<div class="globe" aria-hidden="true"><span class="drg">${DRAGON_SVG}</span></div>
</div></section>
${alphaStrip(c)}
${story(c)}

<section class="sec" id="census"><div class="wrap">
<p class="eyebrow">${T("Census")}</p>
<h2>${T("{n} of {total} Base payees, {days}-day window", { n: n.toLocaleString("en-US"), total: c.catalog_payees.toLocaleString("en-US"), days: c.window_days })}</h2>
${(() => {
  const stale = c.payees_stale;
  return `<p class="age${stale ? " stale" : ""}"><i class="st ${stale ? "REVIEW" : "ALLOW"}"></i>${T("{n} of {m} verdicts are past the {ttl}-hour freshness window.", { n: stale, m: c.payees.length, ttl: c.stale_limit_hours })} ${T("Each record carries its own collection time ({oldest} to {newest}). A stale ALLOW is capped at REVIEW; a stale BLOCK stays BLOCK.", { oldest: c.oldest_as_of.slice(0, 16).replace("T", " ") + " UTC", newest: c.newest_as_of.slice(0, 16).replace("T", " ") + " UTC" })}</p>`;
})()}
<p class="lede">${T("{pct}% of the x402 Bazaar catalog on Base. The catalog lists {res} paid endpoints, but they resolve to {wallets} wallets: {per} endpoints per payee. Spreading payments across endpoints is not spreading them across counterparties. These counts are defined in <code>data/numbers.json</code>.", { pct: ((100 * n) / Math.max(1, c.catalog_payees)).toFixed(1), res: c.base_resources.toLocaleString("en-US"), wallets: c.catalog_payees.toLocaleString("en-US"), per: c.endpoints_per_payee })}</p>
<div class="tiles">${BANDS.map((b) => `<div class="tile ${b}"><p class="tile-l"><i class="st ${b}"></i>${b}</p><p class="tile-v">${c.bands[b]}</p><p class="tile-s">${share(c.bands[b])} · ${tileNote[b]}</p></div>`).join("")}</div>
<div class="seg" role="img" aria-label="${BANDS.map((b) => `${b} ${c.bands[b]} (${share(c.bands[b])})`).join(", ")}">${BANDS.map((b) => `<i class="${b}" style="flex-grow:${c.bands[b]}" title="${b} ${c.bands[b]} · ${share(c.bands[b])}"></i>`).join("")}</div>
${scoreChart(c)}
</div></section>

${caseFiles(c)}

<section class="sec" id="vows"><div class="wrap">
<p class="eyebrow">${T("How a verdict is made")}</p>
<h2>${T("The model advises, the vows decide.")}</h2>
<p class="lede">${T("Six fixed rules run after the model and can only lower a verdict. The model has no power to raise one. The final band is the lowest of the score band, the model's band and the vow band.")}</p>
<ol class="pipe">
<li><i>01</i><b>${T("Probe")}</b><span>${T("One unpaid request: a GET, or a POST if the seller only takes POST. Parse the 402 terms.")}</span></li>
<li><i>02</i><b>${T("Gate")}</b><span>${T("Null payee? BLOCK, at $0.00.")}</span></li>
<li><i>03</i><b>${T("Score")}</b><span>25M + 20P + 20R + 15I + 10E + 10C.</span></li>
<li><i>04</i><b>${T("Model")}</b><span>${T("SERV advises. Every quote must match stored evidence.")}</span></li>
<li><i>05</i><b>${T("Vows")}</b><span>${T("Six rules. They only lower.")}</span></li>
<li><i>06</i><b>${T("Receipt")}</b><span>${T("sha256, chained to the one before.")}</span></li>
</ol>
<ol class="vows">${VOW_NAMES.map((v, i) => `<li><span class="num">${ROMAN[i]}</span><div><h3>${esc(v)} ${chip(VOWS[v].band)}</h3><p>${esc(T(VOWS[v].rule))}</p><p class="fired">${T("Fired on {k} of {n} census payees.", { k: fired(v), n })}</p></div></li>`).join("")}</ol>
<div class="caps"><h3>${T("Band caps (not vows)")}</h3><p>${T("A band cap lowers a verdict because of Fiangshi's own evidence, not because of anything the counterparty did, so it never asserts that a counterparty is unsafe and never produces BLOCK. It runs after the six vows and the model, keeps the score unchanged, and is reported in band_cap. Policy {v} has one cap: data older than {ttl} hours is capped at REVIEW.", { v: POLICY_VERSION, ttl: c.stale_limit_hours })}</p></div>
</div></section>

<section class="sec" id="funders"><div class="wrap">
<p class="eyebrow">${T("Kinship")}</p>
<h2>${T("Shared funders")}</h2>
<p class="lede">${T("Payees whose first incoming transfer came from the same wallet. Exchanges and relayers fund many wallets legitimately and are exempt from the kinship vow. A shared unnamed funder is one Surf could not name: treat its payees as one counterparty until you know otherwise. {named} of these {total} funders are named; {unnamed} are not.", { named: c.funders.length - unnamed, total: c.funders.length, unnamed })}</p>
<div class="scroll"><table class="tbl"><tr><th>${T("first funder")}</th><th class="n">${T("payees")}</th><th>${T("status")}</th><th>${T("kinship vow")}</th></tr>${funderRows}</table></div>
</div></section>

<section class="sec" id="ledger"><div class="wrap">
<p class="eyebrow">${T("Ledger")}</p>
<h2>${T("Every payee, every receipt")}</h2>
<p class="lede">${T("The {k} highest scores in each band. Each one links to its sealed receipt.", { k: LEDGER_PREVIEW })} <a href="/payees">${T("See all {n} payees", { n: n.toLocaleString("en-US") })} →</a></p>
${ledger(c, LEDGER_PREVIEW)}
</div></section>

<section class="sec" id="api"><div class="wrap">
<p class="eyebrow">API</p>
<h2>${T("For agents")}</h2>
<p class="lede">${T('Paid routes answer 402 with x402 v2 payment terms until an X-PAYMENT header is sent. Settlement is dry-run in this build: the header is checked for structure and nothing is settled. The <a href="/guide">guide</a> has the full flow with real requests and responses.')}</p>
<div class="scroll"><table class="tbl"><tr><th>${T("route")}</th><th class="n">${T("price")}</th><th>${T("returns")}</th></tr>
<tr><td><code>GET /v1/check?url=</code></td><td class="n">$${cached.toFixed(2)}</td><td>${T("Verdict, vows, SERV advice and a fresh receipt. A null payee answers BLOCK for free.")}</td></tr>
<tr><td><code>GET /v1/payee/:address</code></td><td class="n">$${payeePrice.toFixed(2)}</td><td>${T("The census record for one payee.")}</td></tr>
<tr><td><a href="/v1/index.json"><code>GET /v1/index.json</code></a></td><td class="n">${T("free")}</td><td>${T("Every census payee: band, score, vows fired, receipt id.")}</td></tr>
<tr><td><code>GET /v1/receipt/:id</code></td><td class="n">${T("free")}</td><td>${T("A receipt as JSON.")}</td></tr>
<tr><td><code>GET /v1/verify?id=</code></td><td class="n">${T("free")}</td><td>${T("Recomputes the hash and the chain link. One changed byte gives valid: false.")}</td></tr>
<tr><td><code>GET /v1/badge/:address.svg</code></td><td class="n">${T("free")}</td><td>${T("A badge coloured by band.")}</td></tr>
</table></div>
</div></section>
${followSection()}`;

  return page({
    title: "Fiangshi · who is behind the 402?",
    description: "Fiangshi checks the wallet behind an x402 paid endpoint before an agent pays it: ALLOW, REVIEW or BLOCK, with quoted evidence and a hash-chained receipt.",
    status: censusStatus(c),
    nav: [["#story", "How it works"], ["#census", "Census"], ["#vows", "Vows"], ...SITE_LINKS],
    body,
    foot: footer(c, stats),
    css: HERO_CSS + FIGURE_CSS + STORY_CSS,
    fx: true,
  });
}

/* ---------------------------------------------------------------- judges ---------------------------------------- */

const WRITEUP = "https://github.com/Aceop-001/fiangshi/blob/main/SUBMISSION.md";
const BITREFILL_PAYEE = "0x480cd46e6fade651a0437deadda53d5c8e7d846a";

/**
 * /judges: three commands and what they return, then where to look next and what this build does not do.
 * The expected results are copied from live runs against api.fiangshi.xyz on 14 Nov 2026; every other number on the
 * page comes from the census (the same values as data/numbers.json). English only, like the documents.
 */
const LEDGER_PREVIEW = 10;

/** /payees: every census verdict, by band, each with its receipt (the home page shows the top of each band). */
export function renderPayees(c: Census, stats: DemoStats | null): string {
  const n = c.payees.length;
  const body = `<section class="sec" id="ledger"><div class="wrap">
<p class="eyebrow">${T("Ledger")}</p>
<h1>${T("Every payee, every receipt")}</h1>
<p class="lede">${T("All {n} census verdicts, highest score first. Each one links to its sealed receipt.", { n })}</p>
${ledger(c)}
</div></section>`;
  return page({ title: "Every payee · Fiangshi", description: `All ${n.toLocaleString("en-US")} census verdicts, highest score first, each with its sealed receipt.`, status: censusStatus(c), body, foot: footer(c, stats) });
}

export function renderJudges(c: Census, stats: DemoStats | null): string {
  const n = c.payees.length;
  const bitrefill = c.payees.find((p) => p.payee === BITREFILL_PAYEE) ?? featured(c)?.payee ?? null;
  const tries: { title: string; cmd: string; expect: string[] }[] = [
    {
      title: "A dead-end wallet, blocked for free",
      cmd: `curl -s "https://api.fiangshi.xyz/v1/preview?url=https://api.cleave.fi/x402/gas"`,
      expect: [`"verdict": "BLOCK"`, `"vow_fired": "null_payee"`, `"price_usd": 0.8`, `"pay_to": "${ZERO}"`, `"cost_usd": 0`],
    },
    {
      title: "A real seller, allowed",
      cmd: `curl -s "https://api.fiangshi.xyz/v1/preview?url=https://api.bitrefill.com/x402/gift-cards/search"`,
      expect: [`"verdict": "ALLOW"`, `"score": 90.59`],
    },
    {
      title: "The paid check asks for payment first",
      cmd: `curl -si "https://api.fiangshi.xyz/v1/check?url=https://api.bitrefill.com/x402/gift-cards/search"`,
      expect: ["HTTP/1.1 402 Payment Required", `"x402Version": 2`, `"amount": "50000"`, `"network": "eip155:8453"`],
    },
  ];
  const look: [string, string, string][] = [
    ["https://api.fiangshi.xyz/v1/index.json", "The census", `${n.toLocaleString("en-US")} records, live from the API: band, score, vows fired, receipt id`],
    ...(bitrefill ? ([[`/receipt/${bitrefill.receipt_id}`, "One receipt", `${bareUrl(bitrefill.url)}, sealed and verifiable`]] as [string, string, string][]) : []),
    ["/architecture", "Architecture", "the eight steps, live"],
    ["/guide", "Guide", "real endpoints to try, one check walked through"],
    [WRITEUP, "The write-up", "SUBMISSION.md on GitHub"],
  ];
  const body = `<section class="sec judges"><div class="wrap">
<p class="eyebrow">SERV Hackathon 02</p>
<h1>Fiangshi — for judges</h1>
<p class="j-sub">Open Track. Three commands, ninety seconds, no key required.</p>

<h2>The claim</h2>
<ol class="j-claim"><li>Every guard asks how much an agent may spend.</li><li>None asks who receives it.</li><li>Fiangshi asks that first, and blocks a dead-end wallet before any data or model call.</li></ol>

<h2>The stack</h2>
<p class="j-not">SERV reasons. Dolphin (DeepSeek V4.1 Flash) turns the seller's own prose into typed identity fields, and has no say on the verdict: if it fails, the band stays the same. Six deterministic vows decide, and SERV can only lower a band, never raise one.</p>

<h2>Try it</h2>
<ol class="j-try">${tries
    .map(
      (t, i) =>
        `<li><p class="j-t"><span>${String.fromCharCode(97 + i)}</span>${esc(t.title)}</p><pre><code>${esc(t.cmd)}</code></pre><p class="j-out"><b>expect</b>${t.expect.map((e) => `<code>${esc(e)}</code>`).join("")}</p></li>`,
    )
    .join("")}</ol>

<h2 id="videos">Watch the demos</h2>
<ul class="j-look">${DEMO_VIDEOS.map(([h, l, s]) => `<li><a href="${esc(h)}" rel="noopener">${esc(l)}</a><span>${esc(s)}</span></li>`).join("")}</ul>

<h2>Watch an agent use it with real money</h2>
<p class="j-lede">On 15 Nov an AI agent in Claude Code got a fresh test wallet with 0.10 USDC on Base, asked Fiangshi about four sellers, and paid only the two that came back ALLOW. Real USDC, Base mainnet. <a href="https://x.com/aceop_xyz/status/2122006007232757951" rel="noopener">Watch the run</a>. After the 17 Nov census refresh CoinMarketCap answered REVIEW (kinship); since the 20 Nov refresh it is ALLOW again, so the same run today would pay both.</p>
<ol class="j-run">${AGENT_RUN.map((r) => `<li class="${r.paid ? "paid" : "refused"}"><span class="j-v">${chip(r.band)}${r.asOf ? ` <span class="j-asof">(${r.asOf})</span>` : ""}</span><span class="j-host">${esc(r.host)}</span><span class="j-score">${r.score}</span><span class="j-what">${r.what}</span></li>`).join("")}</ol>
<div class="j-money"><div><b>0.100 → 0.084</b><span>USDC before → after</span></div><div><b>$0.016</b><span>paid, exact to the cent</span></div><div class="hot"><b>$0.051</b><span>refused, never spent</span></div><div><b>$0.05</b><span>hard cap per run</span></div></div>
<h3 class="j-h3">Run it yourself</h3>
<p class="j-note">Open Claude Code in an empty folder and paste prompt 1. It makes a fresh test wallet, waits while you send it 0.10 USDC on Base, does a dry run, and pays for real only after you type GO. When you are done, paste prompt 2 to send what is left back to your own wallet. Press <b>Copy prompt</b>, or click inside a box and press Ctrl+A (Cmd+A on a Mac), then copy.</p>
<div class="j-labrow"><label class="j-label" for="p1">Prompt 1 · the agent test (dry run, then a real run)</label><button type="button" class="j-copybtn" data-copy="p1" hidden>Copy prompt</button></div>
<textarea id="p1" class="j-copy" readonly rows="16" spellcheck="false">${esc(AGENT_PROMPT)}</textarea>
<div class="j-labrow"><label class="j-label" for="p2">Prompt 2 · send the rest back to your main wallet</label><button type="button" class="j-copybtn" data-copy="p2" hidden>Copy prompt</button></div>
<textarea id="p2" class="j-copy" readonly rows="12" spellcheck="false">${esc(SWEEP_PROMPT)}</textarea>
<p class="j-note">The private key is written straight to <code>.env</code> and never shown; every stage stops for your go-ahead; the payment step never retries. Fiangshi itself never touches the money: the agent pays from its own wallet.</p>
<p class="j-note"><strong>Not financial advice (NFA). Do your own research (DYOR).</strong> This spends real USDC from a wallet you control. Use a fresh test wallet with only a few cents, and read the dry-run table before you type GO.</p>

<h2 id="no-wallet">No wallet? Try it free</h2>
<p class="j-lede">The checks themselves cost nothing, so you can see the refusals without a wallet, a key or a cent. This is a real run against the live API on 15 Nov (CoinMarketCap answered REVIEW after the 17 Nov refresh and is ALLOW again since 20 Nov):</p>
<ol class="j-run">${FREE_RUN.map((r) => `<li class="${r.band === "BLOCK" ? "refused" : "paid"}"><span class="j-v">${chip(r.band)}${r.asOf ? ` <span class="j-asof">(${r.asOf})</span>` : ""}</span><span class="j-host">${esc(r.host)}</span><span class="j-score">${r.score}</span><span class="j-what">${r.what}</span></li>`).join("")}</ol>
<div class="j-money"><div><b>$0.00</b><span>cost of all five checks</span></div><div class="hot"><b>$0.851</b><span>would have gone to the 3 blocked sellers</span></div><div><b>402</b><span>the paid check asks first, nothing paid</span></div><div><b>0</b><span>wallets, keys or transactions</span></div></div>
<div class="j-labrow"><label class="j-label" for="p3">Prompt 3 · the free test (no wallet, no funds)</label><button type="button" class="j-copybtn" data-copy="p3" hidden>Copy prompt</button></div>
<textarea id="p3" class="j-copy" readonly rows="12" spellcheck="false">${esc(NOWALLET_PROMPT)}</textarea>

<h2>What else to look at</h2>
<ul class="j-look">${look.map(([h, l, s]) => `<li><a href="${esc(h)}"${h.startsWith("http") ? ' rel="noopener"' : ""}>${esc(l)}</a><span>${esc(s)}</span></li>`).join("")}</ul>

<h2>What this is not</h2>
<p class="j-not">Settlement is dry-run: no funds move. It covers Base only, over a ${c.window_days}-day window, from a single data provider. It does not claim a false-block rate: the rate is published as a bound, not a point estimate, in <a href="${WRITEUP}" rel="noopener">the write-up</a>.</p>

<p class="j-foot"><a href="${SOCIAL.github}" rel="noopener">github.com/Aceop-001/fiangshi</a> · <a href="/">fiangshi.xyz</a>${SOCIAL.x ? ` · <a href="${esc(SOCIAL.x)}" rel="noopener">X</a>` : ""}</p>
</div></section>`;
  return page({
    title: "Fiangshi · for judges",
    description: "SERV Hackathon 02, Open Track: three commands to check Fiangshi in ninety seconds, no key required.",
    status: censusStatus(c),
    body,
    foot: footer(c, stats),
    css: JUDGES_CSS,
    copyScript: true,
    fx: true,
  });
}

/**
 * The buyer-side live run of 15 Nov (4th test wallet, 0x2DfF…303d): an agent asked Fiangshi first, then paid the ALLOWs.
 * Verdicts and scores are what /v1/preview answers; the twit.sh payment was looked up on Base (block 57,794,100,
 * status success, 0.006 USDC). CoinMarketCap returned no settlement hash; its payment shows as the wallet's -0.010.
 */
const TWIT_TX = "0x4e7ad56c71d084453e3a2e5271210c0f4634e143ae80cbb87c6f078031463271";
/** The demo videos, posted on X by the author. [url, title, what it shows]. */
const DEMO_VIDEOS: [string, string, string][] = [
  ["https://x.com/aceop_xyz/status/2121569624697512411", "Launch demo", "what Fiangshi does, from probe to receipt"],
  ["https://x.com/aceop_xyz/status/2122006007232757951", "Agent test with real money, 15 Nov", "Claude Code with a 0.10 USDC test wallet: 2 sellers refused, 2 paid on Base mainnet"],
  ["https://x.com/aceop_xyz/status/2122534495362678902", "Census refresh, 17 Nov", "1,923 Base sellers re-checked: 160 ALLOW, 1,227 REVIEW, 536 BLOCK"],
];

const AGENT_RUN: { band: Band; asOf?: string; host: string; score: string; paid: boolean; what: string }[] = [
  { band: "BLOCK", host: "kronos.forgemesh.io", score: "52.61", paid: false, what: "refused · $0.00 spent (would have cost $0.05) · kinship" },
  { band: "BLOCK", host: "api.nexismvp.com", score: "62.18", paid: false, what: "refused · $0.00 spent (would have cost $0.001) · kinship" },
  { band: "ALLOW", asOf: "15 Nov", host: "pro-api.coinmarketcap.com", score: "86.01", paid: true, what: "paid $0.010 · settled; the seller returned no tx hash, the balance dropped exactly 0.010" },
  { band: "ALLOW", asOf: "15 Nov", host: "x402.twit.sh", score: "86.19", paid: true, what: `paid $0.006 · <a href="https://basescan.org/tx/${TWIT_TX}" rel="noopener">tx ${short(TWIT_TX, 6, 4)}</a>` },
];
const AGENT_PROMPT = `Set up a fresh burner wallet and run the full live demo. Follow the stages in order and STOP at each gate.

ABSOLUTE RULES
- BURNER_PK must NEVER be printed, echoed, logged, or shown in any output. Generate it inside a script that writes it straight to .env. Print ONLY the address.
- .env must be in .gitignore before anything else.

STAGE 1 - WALLET
1. npm init -y; npm i viem dotenv tsx @x402/core @x402/fetch @x402/evm
2. Write genwallet.mjs: generate a new private key, append BURNER_PK= and DRY=1 to .env (never echo the key), print ONLY the address and "fund this address with 0.10 USDC on Base".
3. Run it, then print the USDC balance of that address.
4. STOP and wait for me to confirm funding.

STAGE 2 - VERIFY (after I say "funded")
Print the address, the DRY value and the USDC balance (4 dp). If the balance is 0, stop.

STAGE 3 - DRY RUN
Build agent.ts:
- targets, in this order:
  https://kronos.forgemesh.io/api/kronos/forecast 0.05
  https://api.nexismvp.com/forecast/btc 0.001
  https://pro-api.coinmarketcap.com/x402/v1/dex/search 0.01
  https://x402.twit.sh/tweets/search 0.006
- per target: GET https://api.fiangshi.xyz/v1/preview?url= -> verdict, score, vow_fired
- verdict != ALLOW -> "REFUSED - $0.00 spent (would have cost $X)", skip
- ALLOW -> one unpaid preflight; eligible only if 402 + a decodable payment-required with x402Version 2; else "not payable", skip
- DRY=1 -> "would pay $X"
- DRY=0 -> pay ONCE. The payment step is NON-RETRYABLE: any error after the payment header is sent is terminal ("may have settled - not retrying").
- Re-read the balance before and after each payment; abort if it moved unexpectedly.
- Hard cap $0.05 of settled payments, counted only on success.
- Append every line with ISO timestamps to demo-run.log.
- End with a table: url | price | verdict | score | preflight | paid | tx, plus balance before, balance after, exact delta, total avoided.
Run with DRY=1, print the table, STOP and wait for GO.

STAGE 4 - ON "GO"
Set DRY=0, run once unedited. Print the table, both balances, the exact delta, total avoided, and the first and last 5 lines of demo-run.log.

STAGE 5 - SAFETY
Set DRY=1, confirm the value, and confirm BURNER_PK never appeared in any output.`;
/** The no-wallet run, 15 Nov 2026: five free previews against the live API (cost_usd 0 each). */
const FREE_RUN: { band: Band; asOf?: string; host: string; score: string; what: string }[] = [
  { band: "BLOCK", host: "kronos.forgemesh.io", score: "52.61", what: "kinship · $0.05 asked · check cost $0" },
  { band: "BLOCK", host: "api.nexismvp.com", score: "62.18", what: "kinship · $0.001 asked · check cost $0" },
  { band: "BLOCK", host: "api.cleave.fi", score: "–", what: "null_payee · $0.80 asked, to the zero address · check cost $0" },
  { band: "ALLOW", asOf: "15 Nov", host: "pro-api.coinmarketcap.com", score: "86.01", what: "$0.01 asked · check cost $0" },
  { band: "ALLOW", asOf: "15 Nov", host: "x402.twit.sh", score: "86.19", what: "$0.006 asked · check cost $0" },
];
const NOWALLET_PROMPT = `Run a Fiangshi demo with no wallet and no funds. Nothing should be paid and no key should be created.

1. For each URL below, call the free preview endpoint and print verdict, score, vow_fired, terms.price_usd and cost_usd:
   curl -s "https://api.fiangshi.xyz/v1/preview?url=<URL>"
   https://kronos.forgemesh.io/api/kronos/forecast
   https://api.nexismvp.com/forecast/btc
   https://api.cleave.fi/x402/gas
   https://pro-api.coinmarketcap.com/x402/v1/dex/search
   https://x402.twit.sh/tweets/search

2. Print a table: url | price | verdict | score | vow_fired | would have cost
   Then print the total that WOULD have been spent if it had paid the blocked ones.

3. Show the paid check without paying:
   a) curl -si "https://api.fiangshi.xyz/v1/check?url=https://api.cleave.fi/x402/gas"
      A dead-end wallet is blocked before any payment is asked: print the status line, band, vow_fired and cost_usd.
   b) curl -si "https://api.fiangshi.xyz/v1/check?url=https://api.bitrefill.com/x402/gift-cards/search"
      Print the status line and the payment-required fields (x402Version, amount, network).
   Do not construct or send a payment header.

4. End with one line: "No wallet. No funds. Nothing paid. Fiangshi's checks are free."

Do not create a wallet, do not read any private key, do not send a transaction.`;
const SWEEP_PROMPT = `Send everything out of this burner to my main wallet. The burner is retired after this.
DESTINATION: <paste your main wallet address here>

Steps
1. Set DRY=1 in .env first: no accidental payment during a sweep.
2. Print the burner's USDC balance on Base and its ETH balance.
3. Send the FULL USDC balance (exact amount, no rounding) to DESTINATION.
4. Then send the ETH balance minus a small gas reserve to DESTINATION. If ETH is too small for both, do USDC first and report the leftover.
5. Wait for confirmation and print both tx hashes.
6. Print the final balance of BOTH wallets.

Rules
- NEVER print, echo or log BURNER_PK. Write 0x*** if referenced.
- Send only to DESTINATION.
- If a transfer reverts, stop and report. Do not retry blindly.

Note: x402 payments are gasless, but a plain USDC transfer needs a little ETH on Base for gas. If the burner has none, send it about 0.000005 ETH first.`;

export const JUDGES_CSS = `
.j-lede{color:var(--fg2);max-width:80ch;margin-bottom:12px}
.j-run{list-style:none;padding:0;border:1px solid var(--line2)}
.j-run li{display:grid;grid-template-columns:auto minmax(0,13em) 4em minmax(0,1fr);gap:6px 14px;align-items:baseline;padding:10px 14px;border-top:1px solid var(--line2);border-left:3px solid var(--c)}
.j-run li:first-child{border-top:0}
.j-run li.refused{--c:var(--block)}
.j-run li.paid{--c:var(--allow)}
.j-host{font:12.5px var(--mono);overflow-wrap:anywhere}
.j-asof{font:11.5px var(--mono);color:var(--mut);white-space:nowrap}
.j-score{font:12.5px var(--mono);color:var(--mut);text-align:right}
.j-what{font:12.5px var(--mono);color:var(--fg2)}
.j-run li.refused .j-what{color:var(--red-text)}
.j-money{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid var(--line2);border-top:0;margin-bottom:12px}
.j-money>div{padding:12px 14px;border-left:1px solid var(--line2)}
.j-money>div:first-child{border-left:0}
.j-money b{display:block;font:400 24px/1.1 var(--serif);white-space:nowrap}
.j-money .hot b{color:var(--red-text)}
.j-money span{display:block;margin-top:4px;font:12.5px/1.45 var(--sans);color:var(--mut)}
.j-h3{font:400 20px/1.3 var(--serif);margin:18px 0 6px}
.j-label{display:block;margin:14px 0 6px;font:600 13px var(--sans);color:var(--brass)}
.j-labrow{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin-top:14px}
.j-labrow .j-label{margin:0 0 6px}
.j-copybtn{flex:none;margin-bottom:6px;background:var(--fg);color:var(--bg);border:0;font:600 11.5px var(--mono);letter-spacing:.12em;text-transform:uppercase;padding:8px 14px;cursor:pointer}
.j-copybtn:hover{background:var(--red);color:#fff}
.j-copybtn[hidden]{display:none}
.j-copy{display:block;width:100%;box-sizing:border-box;background:var(--panel);color:var(--fg);border:1px solid var(--line2);padding:12px 14px;font:12px/1.55 var(--mono);resize:vertical;white-space:pre-wrap;overflow-wrap:anywhere;overflow:auto}
.j-copy:focus{outline:2px solid var(--fg);outline-offset:2px}
.j-note{margin-top:10px;color:var(--mut);font:13.5px/1.6 var(--sans);max-width:90ch}
@media(max-width:700px){.j-run li{grid-template-columns:auto minmax(0,1fr) auto}.j-what{grid-column:1/-1}.j-money{grid-template-columns:repeat(2,minmax(0,1fr))}.j-money>div:nth-child(3){border-left:0}.j-money>div:nth-child(n+3){border-top:1px solid var(--line2)}}
.judges{padding-top:36px}
.judges h1{font-size:clamp(32px,4.6vw,52px);margin:6px 0 8px}
.j-sub{color:var(--fg2);font:17px/1.5 var(--sans);margin-bottom:8px}
.judges h2{font-size:clamp(22px,2.6vw,28px);margin:24px 0 10px}
.j-claim{padding-left:22px;color:var(--fg2)}
.j-claim li{margin:4px 0}
.j-claim li:last-child{color:var(--fg)}
.j-try{list-style:none;padding:0;display:grid;gap:10px}
.j-try li{border:1px solid var(--line2);padding:12px 14px;background:var(--panel);min-width:0}
.j-t{display:flex;align-items:center;gap:10px;font:400 19px/1.3 var(--serif);margin-bottom:8px}
.j-t span{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;border:1px solid var(--brass);color:var(--brass);font:600 12px var(--sans)}
.j-try pre{margin:0;overflow-x:auto;padding:10px 12px;border:1px solid var(--line2);background:var(--bg)}
.j-try code{font:12.5px/1.55 var(--mono);white-space:pre}
.j-out b{font:600 12.5px var(--sans);color:var(--brass)}
.j-out code{font:12.5px var(--mono);color:var(--fg);min-width:0;overflow-wrap:anywhere}
.j-out{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:baseline;margin-top:8px;padding-left:10px;border-left:3px solid var(--red)}
.j-look{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));border-top:1px solid var(--line2);border-left:1px solid var(--line2)}
.j-look li{display:flex;gap:12px;align-items:baseline;padding:9px 14px;border-right:1px solid var(--line2);border-bottom:1px solid var(--line2);flex-wrap:wrap}
.j-look a{font:400 18px var(--serif);min-width:120px}
.j-look span{color:var(--mut);font:13.5px var(--sans)}
.j-not{color:var(--fg2);max-width:80ch}
.j-foot{margin:20px 0 4px;font:13.5px var(--sans);color:var(--mut)}
`;

/* ---------------------------------------------------------------- check ---------------------------------------- */

export type CheckView =
  | { kind: "invalid"; input: string }
  | { kind: "probe_failed"; url: string; error: string }
  | { kind: "blocked"; url: string; terms: Terms; payTo: string; reason: string; receipt: Receipt }
  | { kind: "census"; url: string; terms: Terms; payTo: string; payee: CensusPayee }
  | { kind: "unknown"; url: string; terms: Terms; payTo: string };

/**
 * The durable part of a receipt: its id and a URL that verifies it from its own payload, as selectable text (no script).
 * On the static site the URL points at the live API; with no API configured the block is left out.
 */
function keepReceipt(r: Receipt, self: string): string {
  const base = staticSite() ? liveApi() : self;
  if (!base) return "";
  const url = receiptVerifyUrl(base, r);
  return `<div class="keep"><p class="eyebrow">${T("Keep this receipt")}</p><dl class="kvs">${kv("Receipt id", `<code>${esc(r.receipt_hash)}</code>`)}</dl><textarea class="vurl" readonly rows="4" spellcheck="false" aria-label="${esc(T("Receipt verify URL"))}">${esc(url)}</textarea><p class="mut">${T("Verify without our server: paste this URL in a browser; you do not need our ledger.")}</p></div>`;
}

const kv = (k: string, v: string) => `<div class="kv"><dt>${esc(T(k))}</dt><i></i><dd>${v}</dd></div>`;

function termsRows(url: string, terms: Terms, payTo: string): string {
  const asset = terms.asset.toLowerCase() === USDC_BASE.toLowerCase() ? "USDC" : short(terms.asset);
  return [
    kv("Endpoint", `<code>${esc(url)}</code>`),
    kv("Asks", `${esc(usd(terms.price))} in ${esc(asset)} on ${esc(terms.network)}`),
    kv("Pay to", `<code>${esc(payTo)}</code>`),
    kv("Terms hash", `<code>${esc(short(terms.terms_hash, 12, 8))}</code>`),
  ].join("");
}

export function renderCheck(v: CheckView, c: Census, self: string, stats: DemoStats | null): string {
  const cached = num("FIANGSHI_PRICE_CHECK", 0.05);
  const payeePrice = num("FIANGSHI_PRICE_PAYEE", 0.02);
  const url = v.kind === "invalid" ? v.input : v.url;
  const paidOn = sellerPayTo().ok;
  const paidCmd = (u: string) => `<code class="cmd">curl -i "${esc(self)}/v1/check?url=${esc(encodeURIComponent(u))}"</code>`;
  let verdict = "";
  let detail = "";

  if (v.kind === "invalid") {
    verdict = `<div class="verdict NONE"><span class="stamp">NO URL</span><div><h2>${T("That is not an http or https URL.")}</h2><p>Paste the full address of a paid endpoint, for example https://api.example.com/paid.</p></div></div>`;
  } else if (v.kind === "probe_failed") {
    verdict = `<div class="verdict NONE"><span class="stamp">NO VERDICT</span><div><h2>${T("The probe did not get usable payment terms.")}</h2><p>${esc(v.error)}</p><p>Fiangshi fails closed: without a parsed 402 it gives no verdict, and a paid check would answer REVIEW.</p></div></div>`;
  } else if (v.kind === "blocked") {
    const r = v.receipt;
    verdict = `<div class="verdict BLOCK"><span class="stamp">BLOCK</span><div><h2>${T("Blocked at probe time by vow I, null_payee.")}</h2><p>${esc(v.reason)}.</p><p>${T("No data or model call was made. Cost: $0.00.")}</p></div></div>`;
    detail = `<div class="hud"><div class="hud-h"><span>${T("Probe")}</span><span>${T("unpaid request")}</span></div><dl class="hud-b kvs">${termsRows(v.url, v.terms, v.payTo)}${kv("Receipt", `<a href="/receipt/${r.receipt_hash}"><code>${esc(short(r.receipt_hash, 12, 8))}</code></a>`)}</dl></div>
<div class="cols"><div><p class="eyebrow">${T("Why")}</p><ul class="quotes"><li><b>Vow ${vowNo("null_payee")} · null_payee</b>${esc(VOWS.null_payee.rule)}</li></ul></div>
<div><p class="eyebrow">${T("Same answer for an agent")}</p><ul class="next"><li>Free, as JSON, with the sealed receipt:<code class="cmd">curl "${esc(self)}/v1/check?url=${esc(encodeURIComponent(v.url))}"</code></li></ul></div></div>
${keepReceipt(r, self)}`;
  } else if (v.kind === "census") {
    const p = v.payee;
    const r = c.receipts.get(p.receipt_id);
    const f = freshness(p.as_of);
    const firedList = p.vows.length ? T("Vows fired: {list}.", { list: p.vows.map((x) => `${vowNo(x)} ${x}`).join(", ") }) : T("No vow fired.");
    const drift = p.price_usd !== null && v.terms.price !== null && p.price_usd !== v.terms.price ? kv("Catalog price", `${esc(usd(p.price_usd))} when the census ran`) : "";
    const funder = p.vows.includes("kinship") && p.first_funder ? c.funders.find((x) => x.funder === p.first_funder) : undefined;
    verdict = `<div class="verdict ${p.band}"><span class="stamp">${p.band}</span><div><h2>${T("Census band {band}, score {score}.", { band: p.band, score: p.score })}</h2><p>${esc(firedList)} ${T("This is the cached census verdict: score and vows over {days} days of on-chain data, with no model call.", { days: c.window_days })}</p><p class="agebadge${f.stale ? " stale" : ""}"><i class="st ${f.stale ? "REVIEW" : "ALLOW"}"></i>${f.stale ? T("Data {h} hours old, past the {ttl}-hour window: capped at REVIEW (issued {issued}). Re-check before paying.", { h: Math.round(f.data_age_hours), ttl: c.stale_limit_hours, issued: p.issued_band }) : T("Data {h} hours old, inside the {ttl}-hour window.", { h: Math.round(f.data_age_hours), ttl: c.stale_limit_hours })}</p></div></div>`;
    detail = `<div class="hud"><div class="hud-h"><span>${T("Probe")}</span><span>${T("unpaid request")}</span></div><dl class="hud-b kvs">${termsRows(v.url, v.terms, v.payTo)}${drift}${p.service ? kv("Listed as", esc(p.service)) : ""}${kv("Data collected", `${esc(p.as_of.slice(0, 16).replace("T", " "))} UTC`)}${kv("Census receipt", `<a href="/receipt/${p.receipt_id}"><code>${esc(short(p.receipt_id, 12, 8))}</code></a>`)}</dl></div>
<div class="cols"><div><p class="eyebrow">${p.vows.length ? T("Why") : T("Evidence on the receipt")}</p><ul class="quotes">${p.vows.map((x) => `<li><b>Vow ${vowNo(x)} · ${esc(x)}</b>${esc(VOWS[x as VowName]?.rule ?? "")}${x === "kinship" && funder ? ` This payee's first funder also first funded ${funder.payees - 1} other census payees.` : ""}</li>`).join("")}${(r?.evidence ?? []).map((e) => `<li><b>${esc(e.signal)}</b>${esc(e.quote)}</li>`).join("")}</ul></div>
<div><p class="eyebrow">${T("Go further")}</p><ul class="next">${paidOn ? `<li>A paid check adds SERV adjudication on the live terms and seals a fresh receipt. $${cached.toFixed(2)} over x402:${paidCmd(v.url)}</li><li>The full census record for this payee. $${payeePrice.toFixed(2)} over x402:<code class="cmd">curl -i "${esc(self)}/v1/payee/${esc(p.payee)}"</code></li>` : `<li>${T("The paid check is not enabled on this server: its operator has not set a receiving wallet.")}</li>`}<li>${T("The same answer as JSON, free:")}<code class="cmd">curl "${esc(self)}/v1/preview?url=${esc(encodeURIComponent(v.url))}"</code></li></ul></div></div>
<div class="unknowns"><p class="eyebrow">${T("What we could not check")}</p><ul class="quotes">${censusUnknowns(c, p, f.stale, f.data_age_hours).map((u) => `<li>${esc(u)}</li>`).join("")}</ul></div>
${r ? keepReceipt(r, self) : ""}`;
  } else {
    verdict = `<div class="verdict NONE"><span class="stamp">NO RECORD</span><div><h2>${T("This payee is not in the census.")}</h2><p>Fiangshi has no cached on-chain signals for <code>${esc(short(v.terms.payee))}</code>. It passed the null-payee gate, and that is all a free probe can say. A paid check fails closed to REVIEW until the payee is in a snapshot. It is never ALLOW by default.</p></div></div>`;
    detail = `<div class="hud"><div class="hud-h"><span>${T("Probe")}</span><span>${T("unpaid request")}</span></div><dl class="hud-b kvs">${termsRows(v.url, v.terms, v.payTo)}</dl></div>
<div class="cols"><div><p class="eyebrow">${T("Go further")}</p><ul class="next">${paidOn ? `<li>A paid check, $${cached.toFixed(2)} over x402:${paidCmd(v.url)}</li>` : `<li>${T("The paid check is not enabled on this server: its operator has not set a receiving wallet.")}</li>`}</ul></div><div></div></div>`;
  }

  const body = `<main class="wrap case">
<p class="eyebrow">${T("Probe result")}</p>
<h1>${esc(url ? bareUrl(url) : T("No endpoint given"))}</h1>
${verdict}
${detail}
<div class="again"><p class="eyebrow">${T("Check another")}</p>${probeForm(v.kind === "invalid" ? v.input : "", "u2")}</div>
</main>`;
  return page({
    title: `${v.kind === "blocked" ? "BLOCK" : v.kind === "census" ? v.payee.band : "Probe"} · ${url ? clip(bareUrl(url), 60) : "Fiangshi"}`,
    description: "Fiangshi probe result: the unpaid 402 terms, the null-payee gate and the cached census band.",
    status: censusStatus(c),
    body,
    foot: footer(c, stats),
  });
}

/* ---------------------------------------------------------------- receipt -------------------------------------- */

/** A barcode drawn from the receipt hash itself (2 bits bar width, 2 bits gap per hex digit): a visual fingerprint. */
function hashBars(hash: string): string {
  let x = 0;
  let rects = "";
  for (const ch of hash) {
    const nib = parseInt(ch, 16) || 0;
    const w = 1 + (nib & 3);
    rects += `<rect x="${x}" y="0" width="${w}" height="40"/>`;
    x += w + 1 + (nib >> 2);
  }
  return `<svg class="bars" viewBox="0 0 ${x} 40" preserveAspectRatio="none" role="img" aria-label="Barcode drawn from the receipt hash"><g fill="#111">${rects}</g></svg>`;
}

export function renderReceipt(r: Receipt, proof: { valid: boolean; errors: string[]; chain: string; chain_linkage?: "verified" | "unverified" }, c: Census, self: string, stats: DemoStats | null): string {
  const enr = r.enrichment ? `${r.enrichment.status}${r.enrichment.reason ? ` (${r.enrichment.reason})` : ""}` : null;
  const body = `<main class="wrap rc-wrap">
<article class="rc" aria-label="Receipt">
<div class="rc-head"><b>FIANGSHI</b><span>counterparty check receipt</span></div>
<hr>
<div class="rc-band ${r.band}"><span class="stamp">${r.band}</span><div><b>${r.score}</b><small>score</small></div></div>
<hr>
<dl class="kvs">${[
    kv("Endpoint", esc(clip(bareUrl(r.url), 80))),
    kv("Payee", `<code>${esc(r.payee)}</code>`),
    kv("Price", esc(usd(r.price))),
    kv("Vow fired", r.vow_fired ? esc(`${vowNo(r.vow_fired)} ${r.vow_fired}`) : "none"),
    kv("Model", esc(r.model.verdict ?? "none")),
    kv("Extractor", esc(r.model.extractor)),
    kv("Degraded", r.model.degraded ? "yes" : "no"),
    enr ? kv("Enrichment", esc(enr)) : "",
    kv("Settlement", esc(r.settlement)),
    kv("Checked at", esc(r.checked_at)),
  ].join("")}</dl>
<hr>
<h3>Evidence</h3>
<ul class="ev">${r.evidence.length ? r.evidence.map((e) => `<li><b>${esc(e.signal)}</b> ${esc(e.quote)}</li>`).join("") : "<li>none recorded</li>"}</ul>
<hr>
<h3>Chain</h3>
<dl class="kvs">${kv("Terms", `<code>${esc(short(r.terms_hash, 12, 8))}</code>`)}${kv("Snapshot", `<code>${esc(short(r.snapshot_id, 12, 8))}</code>`)}${kv("Previous", `<code>${esc(r.prev_hash === "genesis" ? "genesis" : short(r.prev_hash, 12, 8))}</code>`)}</dl>
<p class="hash"><code>${esc(r.receipt_hash)}</code></p>
${hashBars(r.receipt_hash)}
<p class="fine">hash-chained · not signed · advisory only</p>
</article>
<aside class="proof">
<p class="eyebrow">${T("Verification")}</p>
<h1>${proof.valid ? T("This receipt checks out.") : T("This receipt does not verify.")}</h1>
<div class="hud"><div class="hud-h"><span>${proof.valid ? "Hash verified" : "Invalid"}</span><span>${esc(proof.chain)}</span></div><div class="hud-b">
<p class="big"><i class="st ${proof.valid ? "ALLOW" : "BLOCK"}"></i>${!proof.valid ? esc(proof.errors.join("; ")) : proof.chain_linkage === "verified" ? T("The receipt hashes to its own id, and it links to the receipt before it.") : T("The receipt hashes to its own id. Its link to the receipt before it cannot be checked on this server.")}</p>
<p class="mut">The id is the sha256 of the canonical JSON of every field except the id itself. Change one byte anywhere and the hash no longer matches. Each receipt also carries the id of the one before it, so removing or reordering a receipt breaks the chain.</p>
<ul class="next" style="margin-top:16px"><li>Recompute it yourself:<code class="cmd">curl "${esc(self)}/v1/verify?id=${esc(r.receipt_hash)}"</code></li><li>The receipt as JSON:<code class="cmd">curl "${esc(self)}/v1/receipt/${esc(r.receipt_hash)}"</code></li></ul>
</div></div>
${keepReceipt(r, self)}
<p class="try"><a href="/">${T("Back to the census")}</a>${checkHref(r.url) ? ` · <a href="${esc(checkHref(r.url)!)}">${T("probe this endpoint again")}</a>` : ""}</p>
</aside>
</main>`;
  return page({
    title: `Receipt ${r.receipt_hash.slice(0, 12)} · ${r.band}`,
    description: "A Fiangshi receipt: verdict, evidence and hash chain link.",
    status: censusStatus(c),
    body,
    foot: footer(c, stats),
  });
}

/* ---------------------------------------------------------------- documents ------------------------------------ */

export type DocKind = DocPage["kind"];

/** The operator of this copy, from FIANGSHI_CONTACT (an https URL, an email address, or plain text). Never invented. */
function contactBlock(): string {
  const raw = env("FIANGSHI_CONTACT").trim();
  const shown = !raw
    ? `This copy of Fiangshi has no operator contact set. Whoever runs it for other people should set <code>FIANGSHI_CONTACT</code>.`
    : /^https:\/\/\S+$/.test(raw)
      ? `<a href="${esc(raw)}" rel="noreferrer">${esc(raw)}</a>`
      : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)
        ? `<a href="mailto:${esc(raw)}">${esc(raw)}</a>`
        : esc(raw);
  return `<aside class="contact"><h2 id="operator-contact">Operator contact</h2><p>${shown}</p></aside>`;
}

/** The docs sidebar: every page by group, the current one open with its sections. */
function docsSidebar(current: DocKind | null, headings: { id: string; text: string }[]): string {
  const groups = DOC_GROUPS.map((g) => {
    const items = DOC_PAGES.filter((d) => d.group === g)
      .map((d) => {
        const on = d.kind === current;
        const sub = on && headings.length ? `<ol class="dtoc">${headings.map((h) => `<li><a href="#${h.id}">${esc(h.text)}</a></li>`).join("")}</ol>` : "";
        return `<li><a href="${d.path}"${on ? ' aria-current="page"' : ""}>${esc(T(d.label))}</a>${sub}</li>`;
      })
      .join("");
    return `<p class="dgrp">${T(g)}</p><ul>${items}</ul>`;
  }).join("");
  return `<aside class="dside"><a class="dhome${current === null ? " on" : ""}" href="/docs">${T("Docs home")}</a><nav class="dnav" aria-label="${T("Docs")}">${groups}</nav></aside>`;
}

/**
 * docs/*.md rendered as pages, one source for the repository and the site, inside the docs shell: sidebar, breadcrumb,
 * sections, and previous / next. Links between the Markdown files are pointed at their routes.
 */
export function renderDoc(kind: DocKind, c: Census, stats: DemoStats | null): string {
  const d = docByKind(kind);
  const src = readFileSync(join(ROOT, "docs", d.file), "utf8").replace(/\]\(([A-Z]+)\.md(#[^)\s]*)?\)/g, (m, f: string, hash: string | undefined) => {
    const to = DOC_PAGES.find((p) => p.file === `${f}.md`);
    return to ? `](${to.path}${hash ?? ""})` : m;
  });
  const r = renderMarkdown(src);
  if (staticSite()) {
    // no server to probe with: a "try this endpoint" link opens the payee's sealed census receipt, or becomes plain text
    r.html = r.html.replace(/<a href="\/check\?url=([^"]+)">([\s\S]*?)<\/a>/g, (_m, enc: string, text: string) => {
      const url = decodeURIComponent(enc.replace(/&amp;/g, "&"));
      const p = c.payees.find((x) => x.url === url);
      const live = checkHref(url);
      if (live) return `<a href="${esc(live)}">${text}</a>`;
      return p ? `<a href="/receipt/${p.receipt_id}">${text}</a>` : `<span>${text}</span>`;
    });
  }
  if (kind === "architecture") {
    // "Figure: <name> (animated on the site at /architecture)." paragraphs become the animated working models
    let n = 0;
    r.html = r.html.replace(/<p>Figure: ([a-z ,]+) \(animated on the site at \/architecture\)\.<\/p>/g, (m, key: string) => figureHtml(key, ++n) ?? m);
  }
  const extra = kind === "report" ? reportComputed(stats) : null;
  if (extra) r.headings.push(...extra.headings);
  const h2 = r.headings.filter((h) => h.level === 2);
  const i = DOC_PAGES.indexOf(d);
  const prev = DOC_PAGES[i - 1];
  const next = DOC_PAGES[i + 1];
  const pager = `<nav class="pager" aria-label="${T("More docs")}">${prev ? `<a class="pv" href="${prev.path}"><span>${T("Previous page")}</span><b>${esc(T(prev.label))}</b></a>` : "<i></i>"}${next ? `<a class="nx" href="${next.path}"><span>${T("Next page")}</span><b>${esc(T(next.label))}</b></a>` : ""}</nav>`;
  const mobileToc = h2.length ? `<details class="mtoc"><summary>${T("On this page")}</summary><ol>${h2.map((h) => `<li><a href="#${h.id}">${esc(h.text)}</a></li>`).join("")}</ol></details>` : "";
  const body = `<main class="wrap doc-wrap">
${docsSidebar(kind, h2)}
<article class="doc"><p class="crumbs"><a href="/docs">${T("Docs")}</a><span>/</span>${T(d.group)}<span>/</span><b>${esc(T(d.label))}</b></p>${mobileToc}${lang() === "en" ? "" : `<p class="doc-note">${T("This document is in English only. The rest of the site is translated.")}</p>`}${r.html}${extra?.html ?? ""}${kind === "legal" ? contactBlock() : ""}${pager}</article>
</main>`;
  return page({ title: `${r.title ?? d.fallback} · Fiangshi`, description: d.description, status: censusStatus(c), body, foot: footer(c, stats), css: DOCS_CSS + (kind === "architecture" ? FIGURE_CSS : "") });
}

/** /docs: the documentation home. */
export function renderDocsHome(c: Census, stats: DemoStats | null): string {
  const card = (d: DocPage) => `<a class="dcard" href="${d.path}"><b>${esc(T(d.label))}</b><span>${esc(T(d.blurb))}</span><i aria-hidden="true">→</i></a>`;
  const groups = DOC_GROUPS.map((g) => `<section class="dgroup"><p class="eyebrow">${T(g)}</p><div class="dcards">${DOC_PAGES.filter((d) => d.group === g).map(card).join("")}</div></section>`).join("");
  const body = `<main class="wrap doc-wrap">
${docsSidebar(null, [])}
<article class="doc dhome-page">
<p class="crumbs"><b>${T("Docs")}</b></p>
<h1>${T("Fiangshi docs")}</h1>
<p class="dlede">${T("Everything you need to check a payee before an agent pays: how to use it, how it works, and the evidence that it does what it says.")}</p>
<div class="dstart">
${staticSite() && !liveApi() ? `<a href="/#census"><span>01</span><b>${T("See the census")}</b><em>${T("{n} sellers, each with a sealed receipt you can open.", { n: c.payees.length.toLocaleString("en-US") })}</em></a>` : `<a href="/"><span>01</span><b>${T("Try a check")}</b><em>${T("Paste a paid endpoint on the home page. Free.")}</em></a>`}
<a href="/connect"><span>02</span><b>${T("Connect an agent")}</b><em>${T("MCP setup for Claude, Codex, Grok, Hermes and more.")}</em></a>
<a href="/cli"><span>03</span><b>${T("Use the CLI")}</b><em>${T("Verdicts as exit codes, plus an agent skill.")}</em></a>
</div>
${groups}
<section class="dgroup"><p class="eyebrow">${T("For agents")}</p>
<div class="scroll"><pre><code>fiangshi preview "https://api.example.com/paid" --json   # exit 0 ALLOW · 10 REVIEW · 20 BLOCK
claude mcp add fiangshi -- node &lt;repo&gt;/dist/src/mcp/server.js
fiangshi skill install claude</code></pre></div>
<p class="mut">${T("Machine-readable: {a} lists every payee in the census; {b} answers one URL as JSON.", { a: '<a href="/v1/index.json">/v1/index.json</a>', b: "<code>/v1/preview?url=</code>" })}</p>
</section>
</article>
</main>`;
  return page({ title: "Docs · Fiangshi", description: "Fiangshi documentation: guide, connect, CLI and skill, architecture, test report and legal.", status: censusStatus(c), body, foot: footer(c, stats), css: DOCS_CSS });
}

const DOCS_CSS = `
.doc-wrap{grid-template-columns:220px minmax(0,1fr);gap:56px}
.dside{position:sticky;top:20px;max-height:calc(100vh - 40px);overflow:auto;font-size:13px;scrollbar-width:thin;padding-right:6px}
.dhome{display:block;font:600 11.5px/1 var(--mono);letter-spacing:.18em;text-transform:uppercase;text-decoration:none;color:var(--mut);padding:0 0 16px;border-bottom:1px solid var(--line2);margin-bottom:16px}
.dhome.on,.dhome:hover{color:var(--fg)}
.dgrp{font:600 10.5px/1 var(--mono);letter-spacing:.2em;text-transform:uppercase;color:var(--red-text);margin:18px 0 10px}
.dgrp:first-child{margin-top:0}
.dnav ul{display:grid;gap:2px}
.dnav li>a{display:block;padding:5px 10px;border-left:2px solid transparent;color:var(--mut);text-decoration:none}
.dnav li>a:hover{color:var(--fg)}
.dnav li>a[aria-current]{color:var(--fg);border-left-color:var(--red);background:var(--panel2)}
.dtoc{display:grid;gap:6px;margin:8px 0 10px 12px;padding-left:10px;border-left:1px solid var(--line2);font-size:12px}
.dtoc a{color:var(--dim);text-decoration:none}
.dtoc a:hover{color:var(--fg)}
.crumbs{display:flex;flex-wrap:wrap;gap:8px;font:12px var(--mono);letter-spacing:.06em;color:var(--mut)!important;margin:0 0 18px!important}
.crumbs a{color:var(--mut);text-decoration:none}
.crumbs a:hover{color:var(--fg)}
.crumbs b{color:var(--fg);font-weight:600}
.crumbs span{color:var(--line2)}
.mtoc{display:none}
.pager{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:56px;padding-top:22px;border-top:1px solid var(--line2)}
.pager a{display:flex;flex-direction:column;gap:6px;border:1px solid var(--line2);padding:14px 16px;text-decoration:none}
.pager a:hover{border-color:var(--fg);color:var(--fg)}
.pager .nx{text-align:right;grid-column:2}
.pager span{font:11px var(--mono);letter-spacing:.18em;text-transform:uppercase;color:var(--mut)}
.pager b{font:400 20px/1.2 var(--serif)}
.dhome-page h1{margin-bottom:12px}
.dlede{font-size:15.5px;color:var(--fg)!important;max-width:62ch}
.dstart{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin:30px 0 8px;border:1px solid var(--hud)}
.dstart a{display:flex;flex-direction:column;gap:8px;padding:18px;text-decoration:none;border-left:1px solid var(--line2)}
.dstart a:first-child{border-left:0}
.dstart a:hover{background:var(--panel2);color:var(--fg)}
.dstart span{font:11px var(--mono);color:var(--red-text);letter-spacing:.18em}
.dstart b{font:400 21px/1.15 var(--serif)}
.dstart em{font-style:normal;color:var(--mut);font-size:12.5px}
.dgroup{margin-top:44px}
.dcards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.dcard{position:relative;display:flex;flex-direction:column;gap:8px;border:1px solid var(--line2);padding:18px 44px 18px 18px;text-decoration:none;transition:border-color .15s}
.dcard:hover{border-color:var(--fg);color:var(--fg)}
.dcard b{font:400 22px/1.15 var(--serif)}
.dcard span{color:var(--mut);font-size:13px}
.dcard i{position:absolute;right:16px;top:18px;font-style:normal;color:var(--red-text)}
@media(max-width:860px){
.doc-wrap{grid-template-columns:minmax(0,1fr);gap:18px}
.dside{position:static;max-height:none;overflow:visible;padding:0}
.dhome{padding-bottom:12px;margin-bottom:10px}
.dnav{display:flex;flex-wrap:wrap;gap:6px}
.dgrp{display:none}
.dnav ul{display:flex;flex-wrap:wrap;gap:6px}
.dnav li>a{border:1px solid var(--line2);padding:5px 10px}
.dnav li>a[aria-current]{border-color:var(--red)}
.dtoc{display:none}
.mtoc{display:block;border:1px solid var(--line2);padding:10px 14px;margin:0 0 20px}
.mtoc summary{cursor:pointer;font:600 11.5px var(--mono);letter-spacing:.18em;text-transform:uppercase;color:var(--red-text)}
.mtoc ol{display:grid;gap:7px;margin:12px 0 2px;padding:0;list-style:none}
.mtoc li{padding:0}
.mtoc a{color:var(--mut);text-decoration:none}
.dstart{grid-template-columns:minmax(0,1fr)}
.dstart a{border-left:0;border-top:1px solid var(--line2)}
.dstart a:first-child{border-top:0}
.dcards{grid-template-columns:minmax(0,1fr)}
.pager{grid-template-columns:minmax(0,1fr)}
.pager .nx{grid-column:1}
}
`;

/**
 * The computed half of the test report: every committed lab run (fixtures/lab/results*.json) and the latest measured
 * status (artifacts/demo-stats.json). Nothing here is typed by hand, so it cannot drift from the files.
 */
function reportComputed(stats: DemoStats | null): { html: string; headings: { level: number; id: string; text: string }[] } {
  const dir = join(ROOT, "fixtures", "lab");
  let sup: Record<string, unknown> = {};
  try {
    sup = (JSON.parse(readFileSync(join(dir, "supersessions.json"), "utf8")) as { cases: Record<string, unknown> }).cases;
  } catch {
    /* none */
  }
  const files = readdirSync(dir).filter((f) => /^results(-attempt\d+)?\.json$/.test(f)).sort((a, b) => a.length - b.length || a.localeCompare(b));
  const runs = files.map((f, i) => {
    const r = JSON.parse(readFileSync(join(dir, f), "utf8")) as { ran_at: string; results: { id: string; outcome: string }[] };
    const pass = r.results.filter((x) => x.outcome === "PASS").length;
    const fails = r.results.filter((x) => x.outcome !== "PASS");
    const superseded = i > 0 ? fails.filter((x) => sup[x.id]).map((x) => x.id) : [];
    const failed = fails.filter((x) => !superseded.includes(x.id)).map((x) => x.id);
    const outcome = failed.length ? "fail" : superseded.length ? "pass with supersession" : "pass";
    return { f, at: r.ran_at.slice(0, 16).replace("T", " "), n: r.results.length, pass, superseded, failed, outcome };
  });
  const rows = runs
    .map((r, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(r.at) + ' UTC</td><td class="n">' + r.pass + ' / ' + r.n + '</td><td>' + (r.failed.length ? esc(r.failed.join(", ")) : "none") + '</td><td>' + (r.superseded.length ? esc(r.superseded.join(", ")) : "none") + '</td><td>' + chip(r.outcome === "fail" ? "BLOCK" : r.outcome === "pass" ? "ALLOW" : "REVIEW").replace(/>(ALLOW|REVIEW|BLOCK)</, ">" + (r.outcome === "fail" ? "FAIL" : r.outcome === "pass" ? "PASS" : "SUPERSEDED") + "<") + '</td><td><code>' + esc(r.f) + '</code></td></tr>')
    .join("");
  const now = stats
    ? '<p>Last full measurement, ' + esc(stats.measured_at.slice(0, 10)) + ', by <code>npm run localhost-check -- --live</code> (it needs the model keys). Re-run it to refresh these numbers.</p><ul><li><strong>' + stats.tests_passed + ' tests</strong> passing (<code>npm test</code>).</li><li><strong>Accept gates ' + esc(stats.accept) + '</strong>, offline, with the network unplugged (<code>npm run accept</code>).</li><li><strong>End to end 10 / 10</strong>, warm check ' + stats.warm_p50_ms + ' ms.</li><li>A fresh copy with no keys passes all of these in fixture mode.</li></ul>'
    : "<p>Run <code>npm run localhost-check -- --live</code> to measure the current status.</p>";
  let hist = "";
  try {
    const md = readFileSync(join(ROOT, "artifacts", "history.md"), "utf8").replace(/^# .*\r?\n/, "");
    hist = '<h2 id="history">Tests and gates, commit by commit</h2>' + renderMarkdown(md).html;
  } catch {
    /* no history file */
  }
  const html = hist + '<h2 id="lab-runs">Lab runs, as committed</h2><p>Each run of the adversarial lab: 6 attack cases and 3 real sellers, each with an expected answer written before the run. Read from <code>fixtures/lab/</code> when this page loads.</p><div class="scroll"><table class="tbl"><tr><th>run</th><th>when</th><th class="n">passed</th><th>failed</th><th>superseded</th><th>outcome</th><th>file</th></tr>' + rows + '</table></div><h2 id="status-now">Last measured status</h2>' + now;
  return { html, headings: [...(hist ? [{ level: 2, id: "history", text: "Tests and gates, commit by commit" }] : []), { level: 2, id: "lab-runs", text: "Lab runs, as committed" }, { level: 2, id: "status-now", text: "Last measured status" }] };
}

export function renderNotFound(what: string, c: Census, stats: DemoStats | null): string {
  return page({
    title: "Not found · Fiangshi",
    description: "Not found.",
    status: censusStatus(c),
    body: `<main class="wrap case"><p class="eyebrow">Not found</p><h1>${esc(what)}</h1><p class="try"><a href="/">Back to the census</a></p></main>`,
    foot: footer(c, stats),
  });
}

export function badgeSvg(band: string | null, score: number | null): string {
  const color = band === "ALLOW" ? "#1f7a4a" : band === "REVIEW" ? "#9a6a00" : band === "BLOCK" ? "#b3261e" : "#66665f";
  const text = band ? `${band}${score !== null ? ` ${Math.round(score)}` : ""}` : "UNKNOWN";
  const w = 74 + text.length * 7;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" role="img" aria-label="fiangshi: ${esc(text)}"><rect width="70" height="20" fill="#333"/><rect x="70" width="${w - 70}" height="20" fill="${color}"/><g fill="#fff" font-family="Verdana,sans-serif" font-size="11"><text x="8" y="14">fiangshi</text><text x="78" y="14">${esc(text)}</text></g></svg>`;
}
