/**
 * Shared look of the HTML pages: tokens, the Fiangshi mark, the "?" rain and the page shell.
 * Static by construction: no script, no framework, no external request (self-hosted OFL fonts under /fonts, inline SVG, inline CSS).
 * The Content-Security-Policy below forbids scripts outright, so "no JS" is enforced by the browser, not by convention.
 * Two exceptions, each allowed by its own sha256 hash only: /judges runs COPY_SCRIPT (its two Copy prompt buttons),
 * and every page loads the self-hosted motion layer /fx.<hash>.js under script-src 'self'.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { liveApi, providerMode, ROOT, staticSite } from "./config.js";
import { DOC_PAGES } from "./docs-index.js";
import { LANGS, lang, t as T } from "./i18n.js";

/** The page path without its language prefix, set by the server per request (for the language switcher). */
let pagePath = "/";
export const setPagePath = (p: string) => void (pagePath = p);

export const CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; font-src 'self'; form-action 'self'; base-uri 'none'";

/**
 * The site's one script, on /judges only: the Copy buttons beside the two agent prompts. It is allowed by its sha256
 * hash, nothing else: every other page keeps a CSP with no script-src at all. The buttons start hidden and the script
 * shows them, so a browser that blocks it simply shows the prompts in their boxes.
 */
export const COPY_SCRIPT = `document.querySelectorAll("[data-copy]").forEach(function(b){b.hidden=false;b.addEventListener("click",function(){var t=document.getElementById(b.getAttribute("data-copy"));var done=function(){b.textContent="Copied ✓";setTimeout(function(){b.textContent="Copy prompt"},1800)};if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t.value).then(done,function(){t.select();document.execCommand("copy");done()})}else{t.select();document.execCommand("copy");done()}})})`;
export const COPY_SCRIPT_CSP = `${CSP}; script-src 'sha256-${createHash("sha256").update(COPY_SCRIPT, "utf8").digest("base64")}'`;

/**
 * The motion layer (assets/fx.js, served under a content-hashed name) runs on every page, allowed by
 * script-src 'self'. It loads nothing else and every page reads and works the same without it.
 */
/** the file name carries the first 10 hex of the file's sha256, so a changed script is a new URL and the old one can be cached forever */
export const FX_PATH = `/fx.${createHash("sha256").update(readFileSync(join(ROOT, "assets", "fx.js"))).digest("hex").slice(0, 10)}.js`;
/** The hero dragon: an original drawing in inline SVG (no image file). Pupils, lids and the arm are separate so the
 * motion layer can make it look at the cursor, blink and wave; without the script it is a still drawing. */
export const DRAGON_SVG = `<svg class="drg-svg" viewBox="0 0 400 470" width="400" height="470" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs>
<filter id="drg-ink" x="-12%" y="-12%" width="124%" height="124%">
<feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="7" result="n"/>
<feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G" result="w"/>
<feMorphology in="w" operator="dilate" radius="7" result="d"/>
<feFlood flood-color="#F1EEE6"/>
<feComposite in2="d" operator="in" result="o"/>
<feMerge><feMergeNode in="o"/><feMergeNode in="w"/></feMerge>
</filter>
</defs>
<g filter="url(#drg-ink)" stroke-linecap="round" stroke-linejoin="round">
<g class="drg-tail">
<path d="M186 388C232 400 268 386 296 352L306 360C282 412 236 440 182 438Z" fill="#E8432F" stroke="#1C1414" stroke-width="6"/>
<path d="M300 356c6-18 22-26 34-24-10 6-12 14-8 22 8-10 20-12 30-6-14 4-20 12-20 22 8-4 16-2 20 4-18 2-36 0-56-18z" fill="#F2C15B" stroke="#1C1414" stroke-width="5"/>
</g>
<path d="M232 196C304 226 312 304 218 322C140 338 118 398 188 412" fill="none" stroke="#1C1414" stroke-width="72"/>
<path d="M232 196C304 226 312 304 218 322C140 338 118 398 188 412" fill="none" stroke="#E8432F" stroke-width="60"/>
<path d="M232 196C304 226 312 304 218 322C140 338 118 398 188 412" fill="none" stroke="#FFD9A8" stroke-width="30" stroke-dasharray="7 15" opacity=".75"/>
<g fill="#F2C15B" stroke="#1C1414" stroke-width="5">
<path d="M318 236l26-6-14 22z"/><path d="M332 272l26 4-20 16z"/><path d="M322 310l22 14-24 6z"/><path d="M128 352l-24-10 6 24z"/><path d="M118 390l-24 4 16 18z"/>
</g>
<g class="drg-arm-r"><path d="M296 276C318 268 336 256 346 238" fill="none" stroke="#1C1414" stroke-width="20"/><path d="M296 276C318 268 336 256 346 238" fill="none" stroke="#E8432F" stroke-width="9"/>
<circle cx="350" cy="230" r="14" fill="#E8432F" stroke="#1C1414" stroke-width="6"/><path d="M342 218l-3-9M352 216l1-10M362 222l6-7" stroke="#1C1414" stroke-width="5"/></g>
<g><path d="M196 316C176 314 160 318 146 310" fill="none" stroke="#1C1414" stroke-width="20"/><path d="M196 316C176 314 160 318 146 310" fill="none" stroke="#E8432F" stroke-width="9"/>
<circle cx="138" cy="306" r="13" fill="#E8432F" stroke="#1C1414" stroke-width="6"/><path d="M128 298l-8-5M126 308l-10 1M130 318l-7 6" stroke="#1C1414" stroke-width="5"/></g>
<g><path d="M166 402C150 412 140 424 132 434" fill="none" stroke="#1C1414" stroke-width="20"/><path d="M166 402C150 412 140 424 132 434" fill="none" stroke="#E8432F" stroke-width="9"/>
<circle cx="128" cy="440" r="13" fill="#E8432F" stroke="#1C1414" stroke-width="6"/><path d="M118 446l-6 6M127 452v9M137 449l6 6" stroke="#1C1414" stroke-width="5"/></g>
<g><path d="M232 420C238 430 240 440 238 448" fill="none" stroke="#1C1414" stroke-width="20"/><path d="M232 420C238 430 240 440 238 448" fill="none" stroke="#E8432F" stroke-width="9"/>
<circle cx="238" cy="452" r="12" fill="#E8432F" stroke="#1C1414" stroke-width="6"/><path d="M228 460l-5 6M238 463v8M248 460l5 6" stroke="#1C1414" stroke-width="5"/></g>
<g fill="#F2C15B" stroke="#1C1414" stroke-width="5">
<path d="M268 108c22-10 40-4 48 10-12-2-18 2-20 8 14-2 26 6 28 18-12-6-22-4-26 4 12 2 20 12 18 24-10-8-22-10-34-6z"/>
<path d="M262 186c20 4 30 16 30 30-8-8-16-8-22-4 8 6 10 16 4 24-4-10-14-16-26-16z"/>
</g>
<g class="drg-horns" fill="none">
<path d="M176 104C168 82 150 66 138 44M156 76C148 74 140 68 134 60" stroke="#1C1414" stroke-width="20"/>
<path d="M176 104C168 82 150 66 138 44M156 76C148 74 140 68 134 60" stroke="#FBEFD2" stroke-width="9"/>
<path d="M232 100C244 76 262 62 270 38M252 72C262 70 270 64 276 56" stroke="#1C1414" stroke-width="20"/>
<path d="M232 100C244 76 262 62 270 38M252 72C262 70 270 64 276 56" stroke="#FBEFD2" stroke-width="9"/>
</g>
<path d="M204 94C258 90 286 128 280 170C276 206 246 226 214 228L172 232C128 236 96 214 96 184C96 150 116 130 136 116C156 102 178 96 204 94Z" fill="#E8432F" stroke="#1C1414" stroke-width="6"/>
<path d="M144 176C176 172 200 186 200 206C200 228 176 238 146 238C114 238 92 226 92 206C92 188 114 178 144 176Z" fill="#FF9F86" stroke="#1C1414" stroke-width="6"/>
<path d="M120 196c3 4 3 9 0 12M158 194c-3 4-3 9 0 12" stroke="#1C1414" stroke-width="6" fill="none"/>
<path d="M112 222C132 232 156 232 176 220" stroke="#1C1414" stroke-width="5" fill="none"/>
<path d="M160 226l6 10 5-12z" fill="#FFFFFF" stroke="#1C1414" stroke-width="3.5"/>
<ellipse cx="230" cy="198" rx="14" ry="8" fill="#FF7A66" opacity=".9"/>
<path d="M96 206C70 200 56 212 44 224C34 234 22 232 20 222C18 212 28 208 34 214" fill="none" stroke="#1C1414" stroke-width="5"/>
<path d="M196 214C222 222 232 240 246 252C258 262 270 258 270 248C270 238 260 236 256 242" fill="none" stroke="#1C1414" stroke-width="5"/>
<g class="drg-eyes">
<ellipse class="drg-ew l" cx="168" cy="148" rx="30" ry="32" fill="#FFFFFF" stroke="#1C1414" stroke-width="7"/>
<ellipse class="drg-ew r" cx="234" cy="144" rx="34" ry="35" fill="#FFFFFF" stroke="#1C1414" stroke-width="7"/>
</g>
</g>
<g class="drg-pu l" transform="translate(-6 6)"><circle cx="168" cy="148" r="13" fill="#1C1414"/><circle cx="172" cy="143" r="4" fill="#FFFFFF"/></g>
<g class="drg-pu r" transform="translate(6 8)"><circle cx="234" cy="144" r="14" fill="#1C1414"/><circle cx="238" cy="139" r="4.5" fill="#FFFFFF"/></g>
<ellipse class="drg-lid l" cx="168" cy="148" rx="31" ry="33" fill="#E8432F" stroke="#1C1414" stroke-width="7"/>
<ellipse class="drg-lid r" cx="234" cy="144" rx="35" ry="36" fill="#E8432F" stroke="#1C1414" stroke-width="7"/>
</svg>`;
export const FX_TAG = `<script src="${FX_PATH}" defer></script>`;
/** The colour themes (assets/theme.js): loaded in <head> without defer so a saved theme is set before the first paint.
 * It stores one word in localStorage and nothing else. Without it every page is Night, the original look. */
export const THEME_PATH = `/theme.${createHash("sha256").update(readFileSync(join(ROOT, "assets", "theme.js"))).digest("hex").slice(0, 10)}.js`;
export const THEME_TAG = `<script src="${THEME_PATH}"></script>`;
const THEMES: [id: string, label: string, icon: string][] = [
  ["night", "Night", '<path d="M15.6 13.4A6.4 6.4 0 0 1 8.6 4.4a6.6 6.6 0 1 0 7 9Z" fill="currentColor"/>'],
  ["day", "Day", '<circle cx="12" cy="12" r="4.2" fill="currentColor"/><path d="M12 2.6v2.6M12 18.8v2.6M2.6 12h2.6M18.8 12h2.6M5.4 5.4l1.8 1.8M16.8 16.8l1.8 1.8M5.4 18.6l1.8-1.8M16.8 7.2l1.8-1.8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'],
  ["moon", "Blue Moon", '<circle cx="12" cy="12" r="8" fill="currentColor"/><circle cx="9.2" cy="9.4" r="1.9" fill="#173E9C" opacity=".35"/><circle cx="14.6" cy="14" r="2.4" fill="#173E9C" opacity=".3"/><circle cx="9.8" cy="15.4" r="1.1" fill="#173E9C" opacity=".35"/>'],
  ["velvet", "Red Velvet", '<path d="M12 2.8c3.9 0 6.4 2.6 6.4 6 0 4-2.9 6.8-6.4 6.8S5.6 12.8 5.6 8.8c0-3.4 2.5-6 6.4-6Z" fill="currentColor"/><path d="M12 6.2c1.9 0 3.2 1.2 3.2 2.8s-1.4 3-3.2 3-3.1-1.3-3.1-2.8c0-1.1.9-1.9 2-1.9 1 0 1.6.6 1.6 1.4M6.4 7.2c1.6.5 2.7 1.9 2.9 3.7M17.6 7.2c-1.6.5-2.7 1.9-2.9 3.7" stroke="#5A0718" stroke-width="1.3" fill="none" stroke-linecap="round"/><path d="M12 15.4v6" stroke="#3E9E68" stroke-width="1.8" stroke-linecap="round"/><path d="M12 19.2c-1.7-1.9-3.6-2-4.8-1.1 1.1 2 3.1 2.2 4.8 1.1Z" fill="#3E9E68"/>'],
];
/** The theme switch, a little sky over a horizon: two bodies on a rotor; a press turns the rotor half a circle so the
 * current theme sets and the next one rises (Night, Day, Blue Moon, Red Velvet, round again). Hidden until theme.js
 * shows it, so without the script there is no dead control. */
export const themeSwitch = (t: (s: string) => string) => {
  const icons = THEMES.map(([id, , icon]) => `<svg class="sky-i i-${id}" viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>`).join("");
  return `<button type="button" class="sky" hidden data-theme-labels="${THEMES.map(([, l]) => t(l)).join("|")}" data-theme-say="${t("Theme")}" aria-label="${t("Theme")}"><span class="sky-air" aria-hidden="true"></span><span class="sky-rotor" aria-hidden="true"><span class="sky-body sky-a" data-t="night">${icons}</span><span class="sky-body sky-b" data-t="day">${icons}</span></span><span class="sky-line" aria-hidden="true"></span></button>`;
};
export const FX_CSP = `${CSP}; script-src 'self'`;
export const FX_COPY_CSP = `${CSP}; script-src 'self' 'sha256-${createHash("sha256").update(COPY_SCRIPT, "utf8").digest("base64")}'`;

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const short = (a: string, head = 10, tail = 4) => (a.length > head + tail + 1 ? `${a.slice(0, head)}…${a.slice(-tail)}` : a);
/** A price as people read it: "$0" for a free one (not "$0.000"), cents from a cent up, and below a cent enough decimals
 * to show its first two significant digits ($0.002, $0.00035) with trailing zeros dropped. */
export const usd = (x: number | null | undefined) => {
  if (x === null || x === undefined || !Number.isFinite(x)) return "unknown";
  if (x === 0) return "$0";
  if (x >= 0.01) return `$${x.toFixed(2)}`;
  const d = Math.min(8, Math.max(3, 1 - Math.floor(Math.log10(x))));
  return `$${x.toFixed(d).replace(/0+$/, "")}`;
};
export const bareUrl = (u: string) => u.replace(/^https?:\/\//i, "");

const RED = "#e5191c";
const NUMERALS = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];

/**
 * The Fiangshi mark, redrawn from the logo as SVG: red roman numerals set radially on a black dial, and the name
 * in Chinese (菲昂诗) at the centre. `bezel` adds the minute ticks and the stepping seconds marker used in the hero (decoration only).
 */
export function logoSvg(o: { bezel?: boolean; label?: string } = {}): string {
  const numerals = NUMERALS.map((n, i) => `<text${o.bezel ? ` class="nu" style="--i:${i}"` : ""} transform="rotate(${i * 30} 200 200) translate(200 42) scale(.84 1)">${n}</text>`).join("");
  const ticks = o.bezel
    ? `<g class="ticks" stroke="#D9B56E">${Array.from({ length: 60 }, (_, k) => `<line x1="200" y1="${k % 5 ? 5 : 2}" x2="200" y2="9" stroke-opacity="${k % 5 ? 0.35 : 0.8}" transform="rotate(${k * 6} 200 200)"/>`).join("")}</g><rect class="sec" x="198.5" y="0" width="3" height="11" fill="${RED}"/>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" role="img" aria-label="${esc(o.label ?? "Fiangshi")}"><circle cx="200" cy="200" r="${o.bezel ? 188 : 200}" fill="#000"/>${ticks}<g fill="${RED}" font-family="'Times New Roman',Times,serif" font-size="39" text-anchor="middle">${numerals}</g><g fill="#fff" font-family="'Songti SC','Noto Serif CJK SC','Source Han Serif SC','Noto Serif SC',SimSun,serif" font-size="62" text-anchor="middle" lang="zh-Hans"><text x="200" y="190" letter-spacing="10">菲昂</text><text x="200" y="262">诗</text></g></svg>`;
}

/** The site's mark: a black dial, twelve red ticks and 菲, the first character of the Chinese name. The favicon, and the icon beside the name in the bar. */
const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="#000"/><g stroke="${RED}" stroke-width="3">${Array.from({ length: 12 }, (_, k) => `<line x1="32" y1="5" x2="32" y2="13" transform="rotate(${k * 30} 32 32)"/>`).join("")}</g><text x="32" y="42.5" font-family="'Songti SC','Noto Serif CJK SC','Source Han Serif SC','Noto Serif SC',SimSun,serif" font-size="28" fill="#fff" text-anchor="middle" lang="zh-Hans">菲</text></svg>`;
const FAVICON = `data:image/svg+xml,${encodeURIComponent(ICON_SVG)}`;

/** One seamless tile of falling red "?" streams (deterministic, so the page is byte-stable for a given census). */
function rainTile(seed: number, w: number, h: number, colW: number, minSize: number, maxSize: number): string {
  let s = seed >>> 0;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  let out = "";
  for (let x = colW / 2; x < w; x += colW) {
    const streams = rnd() < 0.5 ? 1 : 2;
    for (let k = 0; k < streams; k++) {
      const len = 4 + Math.floor(rnd() * 9);
      const size = Math.round(minSize + rnd() * rnd() * (maxSize - minSize));
      const head = Math.floor(rnd() * h);
      for (let j = 0; j < len; j++) {
        const y = head - j * (size + 3);
        const op = Math.max(0.08, (1 - j / len) ** 1.7 * (0.45 + rnd() * 0.55)).toFixed(2);
        // draw the glyph where it lands and again one tile away, so streams wrap across the tile edge
        for (const yy of [y, y + h, y - h]) if (yy > -maxSize && yy < h + maxSize) out += `<text x='${x}' y='${yy}' font-size='${size}' fill-opacity='${op}'>?</text>`;
      }
    }
  }
  // single-quoted attributes + the three characters a CSS url("…") data URI cannot carry raw
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'><g fill='#D9B56E' font-family='Georgia,Times,serif' font-weight='700' text-anchor='middle'>${out}</g></svg>`;
  return `url("data:image/svg+xml,${svg.replace(/#/g, "%23").replace(/</g, "%3C").replace(/>/g, "%3E")}")`;
}

/** Hero-only styles (the rain tiles are ~25 kB, so pages without a hero do not carry them). */
export const HERO_CSS = `
.rain{position:absolute;inset:0;overflow:hidden;pointer-events:none;-webkit-mask-image:linear-gradient(transparent,#000 14%,#000 62%,transparent);mask-image:linear-gradient(transparent,#000 14%,#000 62%,transparent)}
.rain::before,.rain::after{content:"";position:absolute;left:0;right:0;top:-480px;bottom:0}
.rain::before{background:${rainTile(7, 340, 480, 20, 9, 15)} 0 0/340px 480px;opacity:.12;animation:fall 46s linear infinite}
.rain::after{background:${rainTile(1923, 390, 480, 26, 13, 30)} 0 0/390px 480px;opacity:.22;animation:fall 27s linear infinite}
@keyframes fall{to{transform:translateY(480px)}}
/* first-visit tour: radio steps, no script */
.tour{position:fixed;inset:0;z-index:50;background:rgba(0,0,0,.84);display:grid;place-items:center;padding:16px;overflow-y:auto}
.tour-r{position:absolute;opacity:0;width:1px;height:1px;margin:0;pointer-events:none}
.tour-card{position:relative;width:min(560px,100%);border:1px solid var(--hud);background:var(--bg);padding:26px 24px 20px}
.tour-card::before{content:"";position:absolute;inset:-4px;pointer-events:none;background:linear-gradient(var(--red),var(--red)) 0 0/7px 7px no-repeat,linear-gradient(var(--red),var(--red)) 100% 0/7px 7px no-repeat,linear-gradient(var(--red),var(--red)) 0 100%/7px 7px no-repeat,linear-gradient(var(--red),var(--red)) 100% 100%/7px 7px no-repeat}
.tour-r:focus-visible~.tour-card{outline:2px solid var(--fg);outline-offset:6px}
.tour-s{display:none}
#ts1:checked~.tour-card .s1,#ts2:checked~.tour-card .s2,#ts3:checked~.tour-card .s3,#ts4:checked~.tour-card .s4,#ts5:checked~.tour-card .s5{display:block}
.tour-s h2{font-size:clamp(24px,4.4vw,34px);line-height:1.1;margin:10px 0 12px;padding-right:24px}
.tour-s>p:not(.eyebrow){color:var(--fg2);max-width:52ch}
.tour-bands{display:grid;gap:10px;margin-top:16px}
.tour-bands li{display:grid;grid-template-columns:96px minmax(0,1fr);gap:12px;align-items:baseline;color:var(--fg2)}
.tour-nav{display:flex;align-items:center;flex-wrap:wrap;gap:12px 16px;margin-top:24px}
.tour-dots{display:flex;gap:6px;margin:0 auto}
.tour-dots label{width:9px;height:9px;border:1px solid var(--mut);cursor:pointer}
#ts1:checked~.tour-card .d1,#ts2:checked~.tour-card .d2,#ts3:checked~.tour-card .d3,#ts4:checked~.tour-card .d4,#ts5:checked~.tour-card .d5{background:var(--red);border-color:var(--red)}
.tour-f{background:var(--fg);color:var(--bg);border:0;padding:9px 16px;font:600 12px var(--mono);letter-spacing:.18em;text-transform:uppercase;cursor:pointer;text-decoration:none}
.tour-f:hover{color:var(--bg);background:#fff}
.tour-b{color:var(--mut);font-size:12px;letter-spacing:.14em;text-transform:uppercase;cursor:pointer}
.tour-x{position:absolute;top:6px;right:12px;font:24px/1 var(--serif);text-decoration:none;color:var(--mut);padding:4px}
@media(max-width:600px){.tour-card{padding:22px 16px 16px}.tour-bands li{grid-template-columns:minmax(0,1fr);gap:4px}.tour-nav .tour-f{flex:1 1 100%;text-align:center}.tour-dots{order:-1;flex:1 1 100%;justify-content:center}}
`;

const CSS = `
@font-face{font-family:"Geist";src:url(/fonts/Geist-Variable.woff2) format("woff2");font-weight:100 900;font-display:swap}
@font-face{font-family:"Geist Mono";src:url(/fonts/GeistMono-Variable.woff2) format("woff2");font-weight:100 900;font-display:swap}
@font-face{font-family:"Instrument Serif";src:url(/fonts/InstrumentSerif-Regular.ttf) format("truetype");font-weight:400;font-display:swap}
@font-face{font-family:"Instrument Serif";src:url(/fonts/InstrumentSerif-Italic.ttf) format("truetype");font-weight:400;font-style:italic;font-display:swap}
:root{color-scheme:dark;--bg:#05080F;--panel:#0A0F1B;--panel2:#0F1626;--fg:#F1EEE6;--fg2:#B9C0CE;--mut:#7F8BA3;--dim:#6B778F;--line:#141B2B;--line2:#1E2840;--hud:rgba(217,181,110,.45);--brass:#D9B56E;--brass2:#F2D08C;--ease:cubic-bezier(.23,1,.32,1);--ease-out:cubic-bezier(.23,1,.32,1);--ease-in-out:cubic-bezier(.77,0,.175,1);
--red:#FF4D3D;--red-text:#FF6B5E;--allow:#6FE3B4;--review:#8EA3C8;--block:#FF4D3D;
--paper:#f1ede4;--ink:#111;--ink2:#5a564e;--paper-red:#b3120f;
--serif:"Instrument Serif","Palatino Linotype",Palatino,Georgia,serif;--sans:"Geist","Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,"SF Pro Text","Helvetica Neue",Arial,sans-serif;
--mono:"Geist Mono",ui-monospace,"Cascadia Mono","SF Mono",Menlo,Consolas,"Liberation Mono",monospace}
*{box-sizing:border-box}
html{background:var(--bg);scroll-behavior:smooth;scroll-padding-top:72px;scrollbar-color:#24314F #070C18;overflow-x:clip}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.6 var(--sans);-webkit-text-size-adjust:100%;overflow-x:clip}
h1,h2,h3,p,ol,ul,dl,dd,figure{margin:0}
ol,ul{padding:0;list-style:none}
h1,h2{font-family:var(--serif);font-weight:400;letter-spacing:.01em;text-wrap:balance}
a{color:inherit;text-decoration-thickness:1px;text-underline-offset:3px}
a:hover{color:var(--red-text)}
:focus-visible{outline:2px solid var(--fg);outline-offset:2px}
code{font-family:var(--mono)}
.wrap{max-width:1120px;margin:0 auto;padding:0 16px}
.mut{color:var(--mut)}
.scroll{overflow-x:auto}

/* status: fill + shape + label, never colour alone (circle / triangle / square) */
.ALLOW{--c:var(--allow)}.REVIEW{--c:var(--review)}.BLOCK{--c:var(--block)}.NONE{--c:var(--dim)}
.st{display:inline-block;flex:none;width:10px;height:10px;margin-right:8px;background:var(--c)}
.st.ALLOW{border-radius:50%}.st.REVIEW{clip-path:polygon(50% 0,100% 100%,0 100%)}
.chip{display:inline-flex;align-items:center;border:1px solid var(--line2);padding:2px 8px 2px 7px;font:600 11px/1.5 var(--mono);letter-spacing:.14em;text-transform:uppercase;white-space:nowrap;vertical-align:middle}
.chip .st{width:8px;height:8px;margin-right:6px}

/* top bar */
.bar{border-bottom:1px solid var(--line2);font-size:11.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--mut)}
.bar-in{display:flex;flex-wrap:wrap;align-items:center;gap:8px 22px;padding-top:11px;padding-bottom:11px}
.mark{display:inline-flex;margin-right:-12px;line-height:0}
.mark svg{width:26px;height:26px;border-radius:50%;box-shadow:0 0 0 1px var(--line2)}
.brand{font:400 17px/1 var(--serif);letter-spacing:.34em;color:var(--fg);text-decoration:none;margin-right:auto}
.bar nav{display:flex;flex-wrap:wrap;gap:4px 16px}
.bar nav a{text-decoration:none}
.state{display:flex;align-items:baseline;gap:8px;min-width:0}
.pulse{flex:none;width:7px;height:7px;border-radius:50%;background:var(--red);animation:pulse 1.8s ease-in-out infinite}
.pulse.off{background:none;border:1px solid var(--mut);animation:none}
@keyframes pulse{50%{opacity:.2}}
.modebar{background:var(--fg);color:var(--bg);font-size:12.5px}
.modebar p{padding:8px 0}

/* HUD panel: hairline frame with corner marks */
.hud{position:relative;border:1px solid var(--hud);background:var(--bg)}
.hud::before{content:"";position:absolute;inset:-4px;pointer-events:none;background:
linear-gradient(var(--fg),var(--fg)) 0 0/7px 7px no-repeat,linear-gradient(var(--fg),var(--fg)) 100% 0/7px 7px no-repeat,
linear-gradient(var(--fg),var(--fg)) 0 100%/7px 7px no-repeat,linear-gradient(var(--fg),var(--fg)) 100% 100%/7px 7px no-repeat}
.hud-h{display:flex;justify-content:space-between;gap:12px;padding:8px 14px;border-bottom:1px solid var(--hud);font-size:11.5px;letter-spacing:.18em;text-transform:uppercase}
.hud-h span:last-child{color:var(--mut);text-align:right}
.hud-b{padding:20px 18px}

/* hero */
.hero{position:relative;border-bottom:1px solid var(--line2)}
.hero-in{position:relative;display:grid;grid-template-columns:minmax(0,760px);justify-content:center;padding-top:72px;padding-bottom:80px}
@keyframes sweep{to{transform:rotate(360deg)}}
.kicker{font-size:11.5px;letter-spacing:.2em;text-transform:uppercase;color:var(--red-text)}
h1{font-size:clamp(34px,5.2vw,58px);line-height:1.04;margin:10px 0 16px}
.hero .lede{max-width:60ch;color:var(--fg2)}
.probe{margin-top:22px}
.probe label{display:block;font-size:11.5px;letter-spacing:.16em;text-transform:uppercase;color:var(--mut);margin-bottom:8px}
.probe-row{display:flex;border:1px solid var(--hud)}
.probe-row:focus-within{outline:2px solid var(--fg);outline-offset:2px}
.probe-row>span{padding:11px 0 11px 12px;color:var(--red-text)}
.age{display:flex;align-items:baseline;gap:2px;font-size:12.5px;color:var(--mut);margin:-6px 0 18px}
.age.stale{color:var(--fg)}
.agebadge{display:inline-flex;align-items:baseline;gap:4px;font-size:12.5px;color:var(--mut);margin-top:8px}
.agebadge.stale{color:var(--fg);font-weight:600}
.keep{margin-top:22px}.keep .kvs{margin-bottom:8px}
.vurl{display:block;width:100%;box-sizing:border-box;font:12px/1.45 var(--mono,monospace);color:inherit;background:transparent;border:1px solid var(--line,#444);padding:8px;resize:vertical;word-break:break-all}
.unknowns{margin-top:28px}
.caps{margin-top:26px;border:1px solid var(--line2);padding:16px 18px;max-width:84ch}
.caps h3{font:600 12.5px/1.4 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--red-text);margin:0 0 8px}
.caps p{color:var(--fg2)}
.probe-l{font-size:11.5px;letter-spacing:.16em;text-transform:uppercase;color:var(--mut);margin-bottom:8px}
.probe-static .probe-row code{padding:11px 12px;overflow-x:auto;white-space:nowrap;color:var(--fg)}
.probe-static .mut{margin-top:10px;font-size:12.5px}
.probe input{flex:1;min-width:0;background:none;border:0;color:var(--fg);font:14px var(--mono);padding:11px 12px;outline:none}
.probe input::placeholder{color:#767676}
.probe button{background:var(--fg);color:var(--bg);border:0;font:600 12px var(--mono);letter-spacing:.18em;text-transform:uppercase;padding:0 20px;cursor:pointer}
.probe button:hover{background:var(--red);color:#fff}
.try{margin-top:12px;font-size:12.5px;color:var(--mut)}



/* sections */
.sec{padding:64px 0 0}
.eyebrow{display:flex;align-items:center;gap:14px;font:600 11.5px/1 var(--mono);letter-spacing:.2em;text-transform:uppercase;color:var(--red-text);margin-bottom:16px}
.eyebrow::after{content:"";flex:1;height:1px;background:var(--line2)}
h2{font-size:clamp(26px,3.6vw,38px);line-height:1.14;margin-bottom:12px}
.sec>.wrap>.lede{color:var(--mut);max-width:76ch;margin-bottom:26px}

/* census: stat tiles + thin segmented bar */
.tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border:1px solid var(--line2)}
.tile{padding:16px 16px 18px;border-left:1px solid var(--line2);border-top:3px solid var(--c);min-width:0}
.tile:first-child{border-left:0}
.tile-l{display:flex;align-items:center;font:600 11.5px/1 var(--mono);letter-spacing:.18em}
.tile-v{font:600 clamp(38px,7vw,64px)/1 var(--mono);letter-spacing:-.02em;margin:12px 0 8px}
.tile-s{color:var(--mut);font-size:12.5px}
.seg{display:flex;gap:2px;height:8px;margin-top:14px}
.seg i{background:var(--c);min-width:2px}
.seg i:first-child{border-radius:4px 0 0 4px}.seg i:last-child{border-radius:0 4px 4px 0}

/* chart: stacked score histogram */
.chart{margin-top:34px}
.chart-sub{color:var(--mut);max-width:78ch}
.legend{display:flex;flex-wrap:wrap;gap:6px 20px;margin:14px 0 8px;font-size:12px;letter-spacing:.1em}
.legend span{display:inline-flex;align-items:center}
.plot-grid{display:grid;grid-template-columns:auto 1fr;column-gap:10px}
.zones{grid-column:2;display:flex;font-size:11px;line-height:1.35;color:var(--mut);margin-bottom:6px}
.zones span{padding-left:6px;border-left:1px dashed rgba(242,242,242,.55);min-width:0}
.zones b{display:block;color:var(--fg);font-weight:600}
.yax{position:relative;width:22px;height:190px;font-size:11px;color:var(--dim);font-variant-numeric:tabular-nums}
.yax span{position:absolute;right:0;transform:translateY(50%)}
.plot{position:relative;height:190px;border-bottom:1px solid var(--line2)}
.gl{position:absolute;left:0;right:0;height:1px;background:var(--line)}
.thr{position:absolute;top:0;bottom:0;border-left:1px dashed rgba(242,242,242,.55);pointer-events:none}
.bins{position:absolute;inset:0;display:flex}
.bin{position:relative;flex:1;min-width:0;display:flex;flex-direction:column;padding:0 1px}
.bin:hover{background:rgba(255,255,255,.07)}
.bin:hover .col{filter:brightness(1.18)}
.bin .sp{min-height:0}
.col{display:flex;flex-direction:column;gap:2px;min-height:0;flex-basis:0;width:100%;max-width:24px;margin:0 auto;transform-origin:50% 100%;animation:grow .7s cubic-bezier(.2,.7,.2,1) both;animation-delay:calc(var(--i)*9ms)}
@keyframes grow{from{transform:scaleY(0)}}
.col i{background:var(--c);min-height:2px;flex-basis:0}
.col i:first-child{border-radius:4px 4px 0 0}
.tip{display:none;position:absolute;z-index:5;bottom:100%;left:50%;transform:translateX(-50%);margin-bottom:8px;white-space:nowrap;background:var(--panel);border:1px solid var(--hud);padding:8px 10px;font-size:12px;line-height:1.55;pointer-events:none}
.bin.l .tip{left:0;transform:none}.bin.r .tip{left:auto;right:0;transform:none}
.bin:hover .tip{display:block}
.tip b{font-weight:600}.tip .st{width:8px;height:8px;margin-right:6px}
.xax{grid-column:2;position:relative;height:22px;font-size:11px;color:var(--dim);font-variant-numeric:tabular-nums}
.xax span{position:absolute;top:5px;transform:translateX(-50%)}
.xax span.on{color:var(--fg)}.xax span:first-child{transform:none}.xax span:last-child{transform:translateX(-100%)}
.xax-t{grid-column:2;text-align:center;font-size:11px;color:var(--dim);letter-spacing:.14em;text-transform:uppercase}
.insight{margin-top:16px;padding-left:12px;border-left:2px solid var(--brass);max-width:78ch}
details.twin{margin-top:16px;font-size:12.5px}
details.twin summary{cursor:pointer;color:var(--mut);letter-spacing:.1em}

/* tables */
.tbl{width:100%;border-collapse:collapse;font-size:12.5px}
.tbl th{font-weight:600;text-align:left;color:var(--mut);text-transform:uppercase;letter-spacing:.12em;font-size:11px;border-bottom:1px solid var(--line2);padding:8px 10px;white-space:nowrap}
.tbl td{padding:7px 10px;border-bottom:1px solid var(--line);vertical-align:top}
.tbl .n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.tbl td small{display:block;font-size:inherit;color:var(--mut);overflow-wrap:anywhere}
.tbl td b{font-weight:600}
.tbl code{white-space:nowrap}
details.led .tbl{min-width:680px}
#funders .tbl{min-width:520px}
#api .tbl{min-width:560px}

/* case files: polaroids pinned to a red string */
.string-scroll{overflow-x:auto;overflow-y:hidden;margin:0 -16px;padding:6px 16px 26px}
.string{position:relative;min-width:960px}
.cord{position:absolute;left:0;top:0;width:100%;height:60px}
.cord path{fill:none;stroke:var(--red);stroke-width:2}
.pins{display:grid;grid-template-columns:repeat(5,1fr)}
.pins li{padding:0 11px;margin-top:calc(var(--y) - 7px);min-width:0}
.polaroid{display:block;position:relative;background:var(--paper);color:var(--ink);padding:10px 10px 12px;text-decoration:none;box-shadow:0 14px 34px rgba(0,0,0,.7);transform-origin:50% 0;transform:rotate(var(--r));animation:sway 7s ease-in-out infinite alternate;animation-delay:var(--d)}
@keyframes sway{to{transform:rotate(calc(var(--r)*-.45))}}
a.polaroid:hover,a.polaroid:focus-visible{animation:none;transform:rotate(0) translateY(3px);color:var(--ink)}
.peg{position:absolute;top:-10px;left:50%;width:13px;height:26px;margin-left:-6.5px;background:#c9c2b2;border:1px solid #6e685c;border-radius:2px;box-shadow:inset 0 -9px 0 #b3ab99}
.photo{display:flex;flex-direction:column;justify-content:space-between;align-items:flex-start;aspect-ratio:5/6;background:#0a0a0a;color:var(--fg);padding:10px;overflow:hidden}
.ph-tag{font-size:10px;line-height:1.4;letter-spacing:.14em;text-transform:uppercase;color:var(--mut)}
.stamp{align-self:center;font:400 21px/1 var(--serif);letter-spacing:.16em;padding:7px 7px 5px 11px;border:2px solid var(--c);color:var(--c);transform:rotate(-8deg)}
.ph-fig{font:600 22px/1.1 var(--mono);letter-spacing:-.01em}
.ph-fig small{display:block;font:400 10.5px/1.5 var(--mono);letter-spacing:.06em;color:var(--mut)}
.photo.blank{align-items:center;justify-content:center}
.photo.blank b{font:700 96px/1 Georgia,serif;color:var(--red);opacity:.5}
.cap{display:block;padding:11px 2px 0;min-height:76px}
.cap b{display:block;font:italic 400 16.5px/1.22 var(--serif);overflow-wrap:anywhere}
.cap small{display:block;margin-top:5px;font-size:10.5px;line-height:1.45;color:var(--ink2);overflow-wrap:anywhere}
.notes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px 40px;margin-top:8px}
.notes li{display:grid;grid-template-columns:34px 1fr;min-width:0}
.notes .k{font:400 26px/1 var(--serif);color:var(--brass)}
.notes h3{font:600 13px/1.5 var(--mono);margin-bottom:4px;overflow-wrap:anywhere}
.notes p{color:var(--mut)}

/* how a verdict is made: pipeline + vows */
.pipe{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));border:1px solid var(--line2);margin-bottom:34px}
.pipe li{padding:14px 12px 16px;border-left:1px solid var(--line2);min-width:0}
.pipe li:first-child{border-left:0}
.pipe i{display:block;font:normal 11px/1 var(--mono);color:var(--brass);letter-spacing:.14em;margin-bottom:10px}
.pipe b{display:block;font-weight:600;letter-spacing:.14em;text-transform:uppercase;font-size:12px;margin-bottom:6px}
.pipe span{display:block;color:var(--mut);font-size:12.5px;line-height:1.5}
.vows{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 40px}
.vows li{display:grid;grid-template-columns:62px 1fr;padding:18px 0;border-top:1px solid var(--line);min-width:0}
.vows .num{font:400 38px/1 var(--serif);color:var(--brass)}
.vows h3{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;font:600 14px/1.4 var(--mono);margin-bottom:6px}
.vows p{color:var(--mut)}
.vows .fired{margin-top:6px;font-size:12.5px;color:var(--fg)}

/* ledger */
details.led{border:1px solid var(--line2);margin-top:10px}
details.led>summary{display:flex;align-items:center;cursor:pointer;padding:13px 14px;list-style:none;font:600 12px/1 var(--mono);letter-spacing:.16em}
details.led>summary::-webkit-details-marker{display:none}
details.led>summary::after{content:"+";margin-left:auto;color:var(--mut);font-size:16px}
details.led[open]>summary::after{content:"\\2013"}
details.led>summary span{margin-left:12px;color:var(--mut);font-weight:400;letter-spacing:.06em}
details.led>.scroll{border-top:1px solid var(--line2);max-height:560px;overflow:auto}

/* check page */
.case{padding-top:44px}
.case h1{font-size:clamp(26px,4.2vw,44px);overflow-wrap:anywhere;margin:0 0 26px}
.verdict{display:grid;grid-template-columns:auto 1fr;gap:26px;align-items:center;border:1px solid var(--line2);border-left:4px solid var(--c);padding:22px 22px 22px 26px;margin-bottom:26px}
.verdict .stamp{font-size:34px;padding:11px 12px 8px 18px;transform:rotate(-6deg)}
.verdict h2{font:600 17px/1.45 var(--sans);letter-spacing:0;margin-bottom:6px}
.verdict>div{min-width:0}
.verdict p{color:var(--mut);max-width:70ch;overflow-wrap:anywhere}
.kvs{display:grid;gap:2px}
.kv{display:flex;align-items:baseline;gap:8px;padding:5px 0}
.kv dt{flex:none;color:var(--mut);text-transform:uppercase;letter-spacing:.12em;font-size:11.5px}
.kv i{flex:1;min-width:14px;border-bottom:1px dotted var(--line2);transform:translateY(-4px)}
.kv dd{text-align:right;overflow-wrap:anywhere;min-width:0}
.cols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:26px;margin-top:26px}
.cols>*{min-width:0}
.quotes li{padding:9px 0;border-top:1px solid var(--line);overflow-wrap:anywhere}
.quotes li:first-child{border-top:0;padding-top:0}
.quotes b{display:block;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--mut);font-weight:600}
.cmd{display:block;white-space:pre-wrap;overflow-wrap:anywhere;padding:10px 12px;border:1px solid var(--line2);margin:8px 0 4px;font-size:12.5px}
.cmd::before{content:">> ";color:var(--brass)}
.next li{padding:12px 0;border-top:1px solid var(--line)}
.next li:first-child{border-top:0;padding-top:0}
.again{margin-top:40px;max-width:720px}

/* receipt: a paper slip */
.rc-wrap{display:grid;grid-template-columns:minmax(0,440px) minmax(0,1fr);gap:44px;align-items:start;padding-top:44px}
.rc{position:relative;background:var(--paper);color:var(--ink);padding:24px 22px 26px;font-size:12.5px;line-height:1.55;margin-bottom:14px}
.rc::after{content:"";position:absolute;left:0;right:0;top:100%;height:7px;background:linear-gradient(135deg,var(--paper) 25%,transparent 25%) -7px 0/14px 14px,linear-gradient(225deg,var(--paper) 25%,transparent 25%) -7px 0/14px 14px}
.rc-head{text-align:center;padding-bottom:14px}
.rc-head b{display:block;font:400 22px/1 var(--serif);letter-spacing:.34em;margin-left:.34em}
.rc-head span{display:block;margin-top:6px;font-size:10.5px;letter-spacing:.16em;text-transform:uppercase;color:var(--ink2)}
.rc hr{border:0;border-top:1px dashed #8d877a;margin:12px 0}
.rc .kv{padding:2px 0}
.rc .kv dt{color:var(--ink2);font-size:11px}
.rc .kv i{border-color:#b6b0a2}
.rc-band{display:flex;justify-content:space-between;align-items:center;gap:12px}
.rc-band .stamp{align-self:auto;font-size:26px;transform:rotate(-4deg);color:var(--k);border-color:var(--k)}
.rc-band.ALLOW{--k:var(--ink)}.rc-band.REVIEW{--k:var(--ink2)}.rc-band.BLOCK{--k:var(--paper-red)}
.rc-band div{text-align:right}
.rc-band b{display:block;font:600 24px/1.1 var(--mono)}
.rc-band small{font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--ink2)}
.rc h3{font:600 11px/1 var(--mono);letter-spacing:.16em;text-transform:uppercase;color:var(--ink2);margin-bottom:8px}
.rc .ev li{padding:3px 0;overflow-wrap:anywhere}
.rc .ev b{font-weight:600}
.rc .hash{overflow-wrap:anywhere;font-size:11.5px}
.rc .bars{display:block;width:100%;height:44px;margin-top:14px}
.rc .fine{text-align:center;margin-top:10px;font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--ink2)}
.proof .big{display:flex;align-items:flex-start;font:600 16px/1.4 var(--sans);margin-bottom:8px}
.proof .big .st{margin-top:5px}

/* documents: the guide and the legal page, rendered from Markdown */
.doc-wrap{display:grid;grid-template-columns:210px minmax(0,1fr);gap:56px;align-items:start;padding-top:44px}
.toc{position:sticky;top:20px;font-size:12.5px}
.toc ol{display:grid;gap:9px}
.toc a{color:var(--mut);text-decoration:none}
.toc a:hover{color:var(--fg)}
.doc{max-width:84ch;min-width:0}
.doc h1{font-size:clamp(34px,5vw,54px);margin:0 0 18px}
.doc h1+p{font-size:15.5px;color:var(--fg)}
.doc h2{font-size:clamp(24px,3vw,32px);margin:52px 0 16px;padding-top:20px;border-top:1px solid var(--line2)}
.doc h3{font:600 12.5px/1.4 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--red-text);margin:30px 0 10px}
.doc h4{font:600 14px/1.4 var(--mono);margin:22px 0 8px}
.doc p{margin:0 0 14px;color:var(--fg2)}
.doc ul,.doc ol{margin:0 0 16px;padding-left:22px}
.doc ul{list-style:square}.doc ol{list-style:decimal}
.doc li{margin:0 0 7px;padding-left:4px;color:var(--fg2)}
.doc li::marker{color:var(--brass)}
.doc strong{color:var(--fg);font-weight:600}
.doc code{background:var(--panel);border:1px solid var(--line);padding:1px 5px;font-size:.92em;overflow-wrap:anywhere}
.doc pre{margin:0 0 18px;padding:14px 16px;border:1px solid var(--line2);overflow-x:auto;font-size:12.5px;line-height:1.55}
.doc pre code{background:none;border:0;padding:0;font-size:inherit;overflow-wrap:normal}
.doc blockquote{margin:0 0 18px;padding:2px 0 2px 14px;border-left:2px solid var(--brass)}
.doc blockquote p{margin:0;color:var(--fg)}
.doc .scroll{margin:0 0 18px}
.doc pre,.scroll,.string-scroll{scrollbar-width:thin}
.doc .tbl td{color:var(--fg2)}
.contact{margin-top:44px;border:1px solid var(--hud);padding:16px 18px}
.contact h2{border:0;margin:0 0 8px;padding:0;font-size:22px}
.contact p{margin:0}

/* footer */
footer{margin-top:72px;border-top:1px solid var(--line2);color:var(--mut);font-size:12.5px}
.foot{display:flex;flex-wrap:wrap;gap:8px 30px;padding-top:18px;padding-bottom:32px}
.foot p{max-width:86ch}
.foot-links{flex-basis:100%;display:flex;flex-wrap:wrap;gap:6px 20px;letter-spacing:.12em;text-transform:uppercase;font-size:11.5px}
.foot-links a{text-decoration:none;color:var(--fg)}
.langs{display:flex;gap:2px;border:1px solid var(--line2);font-size:11.5px;letter-spacing:.06em;text-transform:none}
.langs a,.langs b{padding:3px 8px;text-decoration:none;color:var(--mut);font-weight:400}
.langs b{background:var(--fg);color:var(--bg)}
.langs a:hover{color:var(--fg)}
.doc-note{border:1px solid var(--line2);padding:10px 14px;color:var(--mut)!important;font-size:12.5px}


/* ---- polish layer (Dec 2026): enamel, gilt, glass. Later rules win over the base above. ---- */
body{background:transparent}
html::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(1200px 700px at 78% -10%,rgba(217,181,110,.09),transparent 60%),radial-gradient(900px 600px at -10% 30%,rgba(60,90,160,.10),transparent 60%),var(--bg)}
::selection{background:rgba(217,181,110,.35);color:var(--fg)}
h1,h2{letter-spacing:-.005em}
h1{font-weight:400}
a{text-decoration-color:rgba(217,181,110,.5);transition:color .25s var(--ease),text-decoration-color .25s var(--ease)}
a:hover{color:var(--brass2);text-decoration-color:var(--brass2)}
:focus-visible{outline:2px solid var(--brass);outline-offset:3px;border-radius:6px}
/* bar: sticky glass */
.bar{position:sticky;top:0;z-index:40;background:rgba(7,12,24,.72);-webkit-backdrop-filter:saturate(160%) blur(14px);backdrop-filter:saturate(160%) blur(14px);border-bottom:1px solid rgba(217,181,110,.16);font:500 13px/1.4 var(--sans);letter-spacing:0;text-transform:none}
.brand{font:500 18px/1 var(--serif);letter-spacing:.28em}
.bar nav a{position:relative;padding:4px 2px;color:var(--mut);transition:color .25s var(--ease)}
.bar nav a::after{content:"";position:absolute;left:0;right:0;bottom:-2px;height:1px;background:var(--brass);transform:scaleX(0);transform-origin:left;transition:transform .35s var(--ease)}
.bar nav a:hover{color:var(--fg)}.bar nav a:hover::after,.bar nav a[aria-current]::after{transform:scaleX(1)}
.bar nav a[aria-current]{color:var(--fg)}
.state{font-size:12px;color:var(--dim)}
.pulse{background:var(--brass);box-shadow:0 0 0 0 rgba(217,181,110,.6);animation:ring 2.4s var(--ease) infinite}
@keyframes ring{70%{box-shadow:0 0 0 7px rgba(217,181,110,0)}100%{box-shadow:0 0 0 0 rgba(217,181,110,0)}}
.modebar{background:linear-gradient(90deg,rgba(217,181,110,.16),rgba(217,181,110,.06));color:var(--fg);border-bottom:1px solid rgba(217,181,110,.25)}
/* panels: glass with a gilt hairline, no corner ticks */
.hud{border:1px solid transparent;border-radius:22px;background:linear-gradient(var(--panel),var(--panel)) padding-box,linear-gradient(140deg,rgba(242,208,140,.65),rgba(217,181,110,.08) 38%,rgba(36,49,79,.9) 70%,rgba(242,208,140,.35)) border-box;box-shadow:0 40px 120px -40px rgba(0,0,0,.85),inset 0 1px 0 rgba(255,255,255,.04)}
.hud::before{display:none}
.hud-h{border-bottom:1px solid var(--line2);font:500 12.5px/1.4 var(--sans);letter-spacing:0;text-transform:none;color:var(--mut);padding:12px 20px}
.hud-b{padding:26px 24px}
.kicker,.eyebrow,.probe label,.probe-l,.caps h3,.doc h3,.tile-l,.pipe b,.ph-tag,.rc-head span,.xax-t,.tbl th,.g-table thead th,.kv dt,.quotes b,.foot-links,.tour-b,details.led>summary,details.twin summary,.legend{font-family:var(--sans);text-transform:none;letter-spacing:.01em}
.kicker,.eyebrow{font-weight:500;font-size:13.5px;color:var(--brass)}
.eyebrow::after{background:linear-gradient(90deg,rgba(217,181,110,.4),transparent)}
.probe label,.probe-l{font-size:13px;color:var(--mut)}
/* buttons: gilt pill, sheen on hover, press */
.probe button,.tour-f,.j-copybtn,.btn{position:relative;overflow:hidden;isolation:isolate;border:0;border-radius:999px;padding:0 24px;min-height:44px;background:linear-gradient(180deg,#F2D08C,#C99A4A);color:#1A1406;font:600 14px/1 var(--sans);letter-spacing:.01em;text-transform:none;cursor:pointer;box-shadow:0 1px 0 rgba(255,255,255,.45) inset,0 -1px 0 rgba(0,0,0,.2) inset,0 10px 28px -10px rgba(217,181,110,.7);transition:transform 140ms var(--ease-out),box-shadow 200ms ease,background 200ms ease,filter 140ms ease}
.probe button::after,.tour-f::after,.j-copybtn::after,.btn::after{content:"";position:absolute;z-index:-1;top:0;bottom:0;left:-60%;width:45%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.65),transparent);transform:skewX(-20deg);transition:left .6s var(--ease-out)}
.probe button:hover,.tour-f:hover,.j-copybtn:hover,.btn:hover{color:#1A1406;background:linear-gradient(180deg,#F7DDA4,#D2A657)}
@media(hover:hover) and (pointer:fine){.probe button:hover,.tour-f:hover,.j-copybtn:hover,.btn:hover{transform:translateY(-1px);box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 16px 36px -10px rgba(217,181,110,.85)}.probe button:hover::after,.tour-f:hover::after,.j-copybtn:hover::after,.btn:hover::after{left:120%}}
.probe button:active,.tour-f:active,.j-copybtn:active,.btn:active{transform:scale(.97);filter:brightness(.95)}
.tour-f,.j-copybtn{display:inline-flex;align-items:center;justify-content:center;padding:0 20px;min-height:40px}
.btn-ghost{display:inline-flex;align-items:center;min-height:40px;padding:0 18px;border-radius:999px;border:1px solid rgba(217,181,110,.4);color:var(--fg);text-decoration:none;transition:background .3s var(--ease),border-color .3s var(--ease)}
.btn-ghost:hover{background:rgba(217,181,110,.1);border-color:var(--brass);color:var(--fg)}
/* probe field: a pill with a glow on focus */
.probe-row{border:1px solid var(--line2);border-radius:999px;padding:5px;background:rgba(7,12,24,.7);transition:border-color .3s var(--ease),box-shadow .4s var(--ease)}
.probe-row:focus-within{outline:0;border-color:rgba(217,181,110,.7);box-shadow:0 0 0 4px rgba(217,181,110,.14),0 20px 60px -20px rgba(217,181,110,.4)}
.probe-row>span{color:var(--brass);padding-left:14px}
.probe input{font:15px var(--sans)}
.probe-static .probe-row code{border-radius:999px}
/* tiles, tables, details */
.tiles,.pipe,.caps,details.led,.contact,.toc,.doc pre,.cmd,.g-tablewrap,.g-runs,.j-run,.j-money,.verdict,.at,.danger li,.j-try li,.j-copy{border-radius:16px}
.tiles,.pipe,.g-tablewrap,.g-runs,.j-run,.j-money{overflow:hidden;background:rgba(14,21,38,.55)}
.tile-v{font-family:var(--serif);font-weight:400;letter-spacing:-.01em}
.tile{transition:background .35s var(--ease)}.tile:hover{background:rgba(217,181,110,.05)}
.tbl tbody tr,.g-table tbody tr{transition:background .2s}
.tbl tbody tr:hover,.g-table tbody tr:hover{background:rgba(217,181,110,.05)}
details.led>summary{transition:background .25s var(--ease)}
details.led>summary:hover{background:rgba(217,181,110,.05)}
details.led>summary::after{transition:transform .35s var(--ease)}
details.led[open]>summary::after{transform:rotate(180deg)}
.chip{border-radius:6px;font-family:var(--sans);letter-spacing:.06em}
.langs{border-radius:999px;overflow:hidden}
.langs b{background:var(--brass);color:#1A1406}
.verdict{background:rgba(14,21,38,.55)}
.stamp{border-radius:6px}
.tip{border-radius:10px;box-shadow:0 20px 50px -10px rgba(0,0,0,.8)}
footer{border-top-color:rgba(217,181,110,.16)}
@media(max-width:700px){.bar{position:relative;z-index:40}}
/* ---- one orchestrated entrance (first view only), the dial, the stamp, the receipt ---- */
.hero-in{grid-template-columns:minmax(0,700px) minmax(0,340px);gap:56px;align-items:center}
.dial{position:relative;aspect-ratio:1;max-width:340px;width:100%;justify-self:center}
.dial svg{display:block;width:100%;height:auto;border-radius:50%;box-shadow:0 0 0 1px rgba(217,181,110,.35),0 0 0 10px rgba(14,21,38,.9),0 0 0 11px rgba(217,181,110,.18),0 50px 120px -30px rgba(0,0,0,.9),0 0 90px -20px rgba(217,181,110,.35)}
.dial::after{content:"";position:absolute;inset:-6%;border-radius:50%;pointer-events:none;background:conic-gradient(from 0deg,transparent 0 80%,rgba(242,208,140,.22) 92%,transparent 100%);-webkit-mask:radial-gradient(closest-side,transparent 88%,#000 89%,#000 100%);mask:radial-gradient(closest-side,transparent 88%,#000 89%,#000 100%)}
.dial .sec{transform-origin:200px 200px;transform-box:view-box}
.dial-cap{margin-top:14px;text-align:center;font-size:13px;color:var(--dim)}
@media(prefers-reduced-motion:no-preference){
.hero-copy>*{animation:rise 620ms var(--ease-out) both}
.hero-copy>:nth-child(2){animation-delay:90ms}.hero-copy>:nth-child(3){animation-delay:180ms}.hero-copy>:nth-child(4){animation-delay:260ms}.hero-copy>:nth-child(5){animation-delay:330ms}.hero-copy>:nth-child(6){animation-delay:400ms}.hero-copy>:nth-child(7){animation-delay:460ms}
.dial{animation:dial-in 900ms var(--ease-out) 200ms both}
.dial .nu{animation:fade 420ms var(--ease-out) both;animation-delay:calc(500ms + var(--i) * 50ms)}
.dial .ticks{animation:fade 700ms var(--ease-out) 350ms both}
.dial .sec{animation:tick 60s steps(60,end) infinite}
.dial::after{animation:sweep 6s linear infinite}
.verdict .stamp,.rc-band .stamp{animation:stamp 300ms var(--ease-out) 250ms both}
.verdict{animation:rise 480ms var(--ease-out) both}
.rc{animation:print 900ms var(--ease-out) 150ms both}
}
@media(prefers-reduced-motion:reduce){.hero-copy>*,.dial,.verdict .stamp,.rc{animation:fade 400ms ease both}}
@keyframes rise{from{opacity:0;transform:translateY(10px)}}
@keyframes fade{from{opacity:0}}
@keyframes dial-in{from{opacity:0;scale:.95}}
@keyframes tick{to{transform:rotate(360deg)}}
@keyframes stamp{0%{opacity:0;scale:1.25}70%{opacity:1;scale:.97}100%{opacity:1;scale:1}}
@keyframes print{from{clip-path:inset(0 0 100% 0);translate:0 -14px}to{clip-path:inset(0 0 -12px 0);translate:0 0}}
/* ---- motion everywhere: scroll-linked reveals, a progress line, a headline shine, hover lifts ---- */
@media(prefers-reduced-motion:no-preference){
@supports (animation-timeline: view()){
.sec h2,.sec .lede,.sec .eyebrow,.tiles,.chart,.pipe,.g-tablewrap,.sec .tbl,details.led,.fxfig,.j-money,.j-lede,.j-note,.j-h3,.g-why li,.vows li,.notes li,.danger li,.follow li,.doc h2,.doc h3,.doc p,.doc pre,.doc ul,.doc .scroll,.rp-tabs,.rp-stage,.gsvg,.g-runs li,.j-look li,.j-run li,.j-try li,.caps,.contact,.insight,.cols>*,.quotes li,.next li{animation:reveal linear both;animation-timeline:view();animation-range:entry 0% cover 22%}
.vows li:nth-child(even),.notes li:nth-child(even),.danger li:nth-child(even),.follow li:nth-child(even),.g-why li:nth-child(even),.j-look li:nth-child(even),.g-runs li:nth-child(even),.j-try li:nth-child(even){animation-range:entry 8% cover 30%}
.pipe li{animation:reveal linear both;animation-timeline:view();animation-range:entry 0% cover 20%}
.pipe li:nth-child(2){animation-range:entry 4% cover 24%}.pipe li:nth-child(3){animation-range:entry 8% cover 28%}.pipe li:nth-child(4){animation-range:entry 12% cover 32%}.pipe li:nth-child(5){animation-range:entry 16% cover 36%}.pipe li:nth-child(6){animation-range:entry 20% cover 40%}
.tile{animation:reveal linear both;animation-timeline:view();animation-range:entry 0% cover 24%}
.tile:nth-child(2){animation-range:entry 6% cover 30%}.tile:nth-child(3){animation-range:entry 12% cover 36%}
.eyebrow::after{transform-origin:left;animation:draw linear both;animation-timeline:view();animation-range:entry 10% cover 40%}
@media(pointer:fine){.tbl tbody tr,.g-table tbody tr{animation:row linear both;animation-timeline:view();animation-range:entry 0% entry 100%}}
details.led,.led .tbl,.led .tbl tbody tr{animation:none;opacity:1} /* the payee ledger is one long list: no per-row scroll timeline (1,923 rows on /payees) */ /* ~2,000 rows: one scroll timeline each is fine on a desktop, wasted work on a phone */
body::before{content:"";position:fixed;z-index:60;top:0;left:0;right:0;height:2px;pointer-events:none;background:linear-gradient(90deg,rgba(217,181,110,.2),var(--brass) 70%,var(--brass2));box-shadow:0 0 10px rgba(242,208,140,.6);transform-origin:left;animation:prog linear both;animation-timeline:scroll(root)}
}
h1{background:linear-gradient(100deg,var(--fg) 42%,#FFF3D1 50%,var(--fg) 58%) 0 0/260% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:shine 2s var(--ease-out) 600ms both}
.hero-copy>h1:nth-child(2){animation:rise 620ms var(--ease-out) 90ms both,shine 2.2s var(--ease-out) 800ms both}
@media(hover:hover) and (pointer:fine){
.danger li,.follow a,.j-look li,.j-try li,.g-runs li,.tile,.fxfig,.rp-stage,.verdict{transition:translate 200ms var(--ease-out),border-color 200ms ease,box-shadow 300ms ease,background 200ms ease}
.danger li:hover,.follow a:hover,.j-look li:hover,.j-try li:hover,.g-runs li:hover{translate:0 -3px;box-shadow:0 18px 40px -18px rgba(0,0,0,.9),0 0 0 1px rgba(217,181,110,.35)}
.fxfig:hover,.rp-stage:hover{box-shadow:0 50px 130px -40px rgba(0,0,0,.9),0 0 0 1px rgba(217,181,110,.3)}
.mark svg{transition:rotate 700ms var(--ease-out)}.mark:hover svg{rotate:30deg}
.brand{transition:letter-spacing 400ms var(--ease-out)}.brand:hover{letter-spacing:.34em}
.chip{transition:background 200ms ease}.chip:hover{background:rgba(217,181,110,.08)}
}
}
@keyframes reveal{from{opacity:0;translate:0 28px}to{opacity:1;translate:0 0}}
@keyframes draw{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes row{from{opacity:0;translate:-10px 0}to{opacity:1;translate:0 0}}
@keyframes prog{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes shine{from{background-position:100% 0}to{background-position:0 0}}
@media(forced-colors:active){h1{background:none;color:CanvasText}}
/* ==== Night console (2026-12-10): Instrument Serif display, Geist text, Geist Mono data ==== */
html{font-synthesis-weight:none;text-rendering:optimizeLegibility;-webkit-font-smoothing:antialiased}
body{font:15.5px/1.6 var(--sans);letter-spacing:-.005em;background:transparent}
html::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(1100px 620px at 72% -8%,rgba(217,181,110,.10),transparent 62%),radial-gradient(900px 700px at -12% 18%,rgba(70,100,170,.10),transparent 60%),var(--bg)}
h1,h2{font-family:var(--serif);font-weight:400;letter-spacing:-.015em}
h2{font-size:clamp(34px,4.6vw,58px);line-height:1.02;margin-bottom:16px}
.eyebrow{font:500 12.5px/1 var(--mono);letter-spacing:.02em;color:var(--brass)}
.wrap{max-width:1200px;padding:0 24px}
/* bar: one row, centred pill nav */
.bar{background:rgba(5,8,15,.66);border-bottom:1px solid rgba(255,255,255,.06)}
.bar-in{flex-wrap:nowrap;gap:18px;padding-top:12px;padding-bottom:12px}
.mark{margin-right:-6px}.mark svg{width:28px;height:28px}
.brand{font:400 22px/1 var(--serif);letter-spacing:.16em;margin-right:0}
.nav{display:flex;gap:2px;margin:0 auto;padding:4px;border:1px solid rgba(255,255,255,.07);border-radius:999px;background:rgba(255,255,255,.025)}
.bar .nav a{padding:7px 14px;border-radius:999px;font:500 13.5px/1 var(--sans);color:var(--mut);transition:color 200ms ease,background 200ms ease}
.bar .nav a::after{display:none}
.bar .nav a:hover{color:var(--fg);background:rgba(255,255,255,.05)}
.bar .nav a[aria-current]{color:#1A1406;background:linear-gradient(180deg,#F2D08C,#C99A4A)}
.bar-r{display:flex;align-items:center;gap:14px;font-size:13.5px}
.soc{color:var(--mut);text-decoration:none}.soc:hover{color:var(--fg)}
.lang-d{position:relative}
.lang-d summary{list-style:none;cursor:pointer;padding:6px 12px;border:1px solid rgba(255,255,255,.1);border-radius:999px;color:var(--fg2);font:500 12.5px/1 var(--sans)}
.lang-d summary::-webkit-details-marker{display:none}
.lang-d summary::after{content:"";display:inline-block;width:6px;height:6px;margin-left:8px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:translateY(-3px) rotate(45deg);transition:transform 200ms var(--ease-out)}
.lang-d[open] summary::after{transform:translateY(0) rotate(225deg)}
.lang-d .langs{position:absolute;right:0;top:calc(100% + 8px);z-index:70;display:grid;gap:2px;min-width:120px;padding:6px;border:1px solid var(--line2);border-radius:14px;background:rgba(10,15,27,.96);box-shadow:0 24px 60px -20px rgba(0,0,0,.9)}
.lang-d .langs a,.lang-d .langs b{padding:8px 12px;border-radius:9px;font-size:13.5px}
.lang-d .langs b{background:rgba(217,181,110,.14);color:var(--brass2)}
.lang-d .langs a:hover{background:rgba(255,255,255,.05)}
@media(prefers-reduced-motion:no-preference){.lang-d[open] .langs{animation:pop 180ms var(--ease-out)}}
@keyframes pop{from{opacity:0;translate:0 -4px;scale:.98}}
.modebar{background:none;border-bottom:1px solid rgba(255,255,255,.05);color:var(--dim);font-size:12.5px}
.modebar p{display:flex;flex-wrap:wrap;gap:4px 18px;padding:8px 24px}
.modebar .state{font:12px var(--mono);color:var(--mut)}
.modebar strong{color:var(--fg2);font-weight:500}
/* hero: full-bleed, no card */
.hero{border-bottom:1px solid rgba(255,255,255,.06)}
.hero-in{grid-template-columns:minmax(0,1.3fr) minmax(0,.7fr);gap:64px;padding-top:88px;padding-bottom:80px;justify-content:stretch}
.hero-copy{min-width:0}
.hero .kicker{display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border:1px solid rgba(217,181,110,.35);border-radius:999px;background:rgba(217,181,110,.06);font:500 13px/1 var(--sans);color:var(--brass2)}
.hero .kicker::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--brass);box-shadow:0 0 10px var(--brass)}
.hero h1{font-size:clamp(56px,8.4vw,118px);line-height:.92;letter-spacing:-.025em;margin:26px 0 22px}
.hero .lede{font-size:18.5px;line-height:1.55;color:var(--fg2);max-width:54ch}
.hero .probe{margin-top:34px;max-width:640px}
.hero .probe label{font:500 13px var(--sans);color:var(--mut)}
.hero .probe-row{padding:7px;background:rgba(10,15,27,.85);box-shadow:0 30px 80px -30px rgba(0,0,0,.9)}
.hero .probe input{font-size:17px;padding:14px 12px}
.hero .probe button{min-height:52px;padding:0 30px;font-size:15px}
.hero .try{font-size:13.5px;max-width:640px}
.bandbar{margin-top:40px;max-width:640px}
.bb-seg{display:flex;gap:3px;height:6px}
.bb-seg i{background:var(--c);border-radius:6px;min-width:4px;transform-origin:left}
.bandbar ul{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin-top:14px}
.bandbar li{display:grid;grid-template-columns:auto 1fr;align-items:center;column-gap:0;row-gap:2px}
.bandbar li .st{grid-row:span 2;width:9px;height:9px}
.bandbar li b{font:400 34px/1 var(--serif);letter-spacing:-.01em}
.bandbar li span{grid-column:2;font:12px var(--mono);color:var(--mut)}
.hero .cue{margin-top:34px;font:500 14px var(--sans)}
.dial{max-width:420px}
/* sections */
.sec{padding-top:112px}
.sec>.wrap>.lede{font-size:17px;color:var(--fg2)}
.ch-no{font-family:var(--serif)!important;font-size:96px!important;line-height:.9!important}
.tile-v{font:400 clamp(52px,8vw,88px)/1 var(--serif)}
.tiles,.pipe,.g-tablewrap,.g-runs,.j-run,.j-money,.verdict,details.led,.fxfig,.caps,.contact,.toc,.at,.danger li,.j-try li{border-radius:20px;border-color:rgba(255,255,255,.08)}
.hud{border-radius:24px}
.tbl,.g-table{font-family:var(--sans)}
.tbl td,.g-table td{font-variant-numeric:tabular-nums}
.chip{font:600 11px/1.5 var(--mono);letter-spacing:.06em}
.alpha-sec{background:none!important}
.alpha b{font-family:var(--serif)!important;font-weight:400!important}
footer{margin-top:120px}
.foot-links{font:500 13px var(--sans);letter-spacing:0;text-transform:none}
@media(prefers-reduced-motion:no-preference){.bb-seg i{animation:grow-x 900ms var(--ease-out) 500ms both}.bandbar li{animation:rise 500ms var(--ease-out) both}.bandbar li:nth-child(2){animation-delay:80ms}.bandbar li:nth-child(3){animation-delay:160ms}.hero .kicker{animation:rise 500ms var(--ease-out) 60ms both}}
@keyframes grow-x{from{transform:scaleX(0)}}
.sec.judges h2{font-size:clamp(32px,3.8vw,48px);line-height:1.05;margin-top:80px}
.judges .j-money b{font:400 clamp(30px,3.4vw,42px)/1.05 var(--serif);letter-spacing:-.01em}
.sec.graphs .g-hero h1{font-size:clamp(48px,6.6vw,92px);line-height:.95}
.menu-d{display:none;position:relative}
.menu-d summary{list-style:none;cursor:pointer;display:grid;place-content:center;gap:5px;width:40px;height:36px;border:1px solid rgba(255,255,255,.1);border-radius:999px}
.menu-d summary::-webkit-details-marker{display:none}
.menu-d summary i{display:block;width:16px;height:1.5px;background:var(--fg);transition:transform 200ms var(--ease-out)}
.menu-d[open] summary i:first-child{transform:translateY(3.25px) rotate(45deg)}.menu-d[open] summary i:last-child{transform:translateY(-3.25px) rotate(-45deg)}
.mnav{position:absolute;right:0;top:calc(100% + 10px);z-index:70;display:grid;min-width:220px;padding:8px;border:1px solid var(--line2);border-radius:16px;background:rgba(10,15,27,.97);box-shadow:0 30px 70px -20px rgba(0,0,0,.95)}
.mnav a{padding:11px 14px;border-radius:10px;text-decoration:none;color:var(--fg)}
.mnav a:hover{background:rgba(255,255,255,.05)}
.mnav .soc{display:block!important;color:var(--mut)}
@media(prefers-reduced-motion:no-preference){.menu-d[open] .mnav{animation:pop 200ms var(--ease-out)}}
@media(max-width:1000px){.menu-d{display:block}}
@media(max-width:1000px){.bar .nav{display:none}.bar-in{justify-content:space-between}.brand{margin-right:auto}}
@media(max-width:860px){.hero-in{padding-top:40px;padding-bottom:56px;gap:24px}.hero h1{font-size:clamp(48px,13vw,72px)}.sec{padding-top:72px}.soc{display:none}}
@media(max-width:860px){.hero-in{grid-template-columns:minmax(0,1fr)}.dial{max-width:150px;order:-1;justify-self:start}}
/* ==== Motion layer (fx.js). Every rule is under .fxon (the html class the script sets; .fx is taken by the architecture figures): without it the page is static. ==== */
.globe{position:relative;width:100%;max-width:440px;justify-self:center}
/* the dragon: pupils sit where the drawing has them; with the script they look at the cursor */
.drg{position:relative;display:block;width:100%;transform-origin:50% 60%;animation:drg-float 5.5s ease-in-out infinite;cursor:var(--cur-hot)}
.drg svg{display:block;width:100%;height:auto;overflow:visible;filter:drop-shadow(0 18px 40px rgba(255,77,61,.28)) drop-shadow(0 4px 10px rgba(0,0,0,.5))}
.drg .drg-lid{transform:scaleY(0);transform-box:fill-box;transform-origin:50% 0;transition:transform .08s}
.drg.blink .drg-lid{transform:scaleY(1)}
.drg .drg-arm-r{transform-box:fill-box;transform-origin:0% 100%;animation:drg-wave 2.6s ease-in-out infinite}
@keyframes drg-wave{0%,60%,100%{rotate:0deg}70%{rotate:-14deg}80%{rotate:6deg}90%{rotate:-10deg}}
.drg.hop{animation:drg-hop .9s cubic-bezier(.3,1.6,.5,1) both}
@keyframes drg-float{0%,100%{translate:0 0;rotate:-2.5deg}50%{translate:0 -14px;rotate:2.5deg}}
@keyframes drg-hop{0%{scale:1 1}18%{scale:1.12 .86;translate:0 10px}45%{scale:.92 1.1;translate:0 -46px;rotate:-12deg}70%{scale:1.04 .96;translate:0 0;rotate:8deg}100%{scale:1;rotate:0deg}}
.globe::before{content:"";position:absolute;inset:10%;border-radius:50%;background:radial-gradient(circle,rgba(255,77,61,.22),rgba(217,181,110,.07) 50%,transparent 70%);filter:blur(36px);pointer-events:none}
.fxon .globe{translate:0 calc(var(--hp,0) * 16vh);scale:calc(1 + var(--hp,0) * .3);opacity:calc(1 - var(--hp,0) * .55)}
.fx-liquid{position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;opacity:0;animation:fade 1.4s var(--ease-out) 150ms forwards}
.fxon .fx-liquid-on>.rain{display:none}
.fxon .hero.fx-liquid-on,.fxon .g-hero.fx-liquid-on{isolation:isolate;overflow-x:clip}
.hero{overflow-x:clip}
.fxon .hero.fx-liquid-on>*:not(.fx-liquid),.fxon .g-hero.fx-liquid-on>*:not(.fx-liquid){position:relative;z-index:1}
.fx-liquid.fx-liquid-page{position:fixed;inset:0;width:100vw;height:100vh;z-index:-1;animation:fx-dim 1.6s var(--ease-out) 100ms forwards}
@keyframes fx-dim{to{opacity:.7}}
.fx-page-liquid body{background:transparent}
/* magnets */
.fxon .mag{transition:translate 420ms var(--ease-out),transform 140ms var(--ease-out),background 200ms ease,color 200ms ease,box-shadow 200ms ease,border-color 200ms ease}
.fxon .mag.on{transition-duration:90ms,140ms,200ms,200ms,200ms,200ms}
/* kinetic type */
.fxon .kt{animation:none!important;opacity:1!important;translate:none!important}
.fxon .hero-copy>h1.kt{background:none;-webkit-text-fill-color:currentColor;color:var(--fg)}
.fxon .kt .kw{display:inline-block;overflow:hidden;vertical-align:top;padding:0 .04em .1em;margin:0 -.04em -.1em}
.fxon .kt .ki{display:inline-block;transform:translateY(108%) rotate(5deg);transform-origin:0 100%;transition:transform 1000ms var(--ease-out);transition-delay:calc(var(--k) * 55ms)}
.fxon .kt.in .ki{transform:none}
.fxon main h2.kt,.fxon .sec h2.kt{transform:skewY(var(--lean,0deg));transition:transform 120ms linear}
/* chapters come into focus */
.fxon #story .ch-in{opacity:calc(.3 + var(--p,1) * .7);translate:0 calc((1 - var(--p,1)) * 50px);scale:calc(.95 + var(--p,1) * .05);transition:opacity 120ms linear}
.fxon #story .ch-no{translate:0 calc((1 - var(--p,1)) * -80px)}
/* stamps slam */
.fxon .stamp.pre{opacity:0}
.fxon .stamp.slam{opacity:1;animation:fx-slam 560ms cubic-bezier(.2,1.5,.4,1) both;cursor:pointer}
.fxon .shake{animation:fx-shake 420ms 240ms both}
@keyframes fx-slam{0%{scale:2.8;rotate:-16deg;opacity:0;filter:blur(6px)}55%{scale:.9;rotate:2deg;opacity:1;filter:none}100%{scale:1;rotate:0deg;opacity:1}}
@keyframes fx-shake{0%,100%{translate:0 0}20%{translate:-5px 2px}40%{translate:4px -3px}60%{translate:-3px 1px}80%{translate:2px 0}}
@media(max-width:860px){.globe{max-width:176px;order:-1;justify-self:center;margin:0}}
@media(max-width:600px){.hero-in{padding-top:20px;gap:16px}.globe{max-width:160px}}
/* phones and tablets: 44 px tap targets, no tap flash, a bottom-sheet tour, swipe hints on wide boxes, a calmer dragon */
.drg{will-change:transform}
@media(pointer:coarse){html{-webkit-tap-highlight-color:transparent}a,button,summary,label,input,select{touch-action:manipulation}.lang-d summary{min-height:44px;display:inline-flex;align-items:center;padding:0 16px}.lang-d .langs a{min-height:44px;display:flex;align-items:center}.menu-d summary{width:44px;height:44px}.mnav a{padding:14px 16px}.tour-x{min-width:44px;min-height:44px;display:grid;place-items:center;top:0;right:2px}.tour-b{display:inline-block;padding:12px 2px}.drg .drg-arm-r{animation:none}a.btn:active,.btn-ghost:active,.mnav a:active,.lang-d .langs a:active{opacity:.75}}
.fxon .can-scroll{overscroll-behavior-x:contain}
.fxon .can-scroll:not(.at-end){-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 48px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 48px),transparent)}
.fxon .can-scroll::before{content:"Swipe to see all of it →";display:block;position:sticky;left:0;width:max-content;margin:0 0 10px;padding:4px 10px;border:1px solid rgba(217,181,110,.35);border-radius:999px;font:500 11.5px/1.4 var(--sans);color:var(--brass);pointer-events:none}
.fxon:lang(zh) .can-scroll::before{content:"左右滑动查看全部 →"}.fxon:lang(ja) .can-scroll::before{content:"横にスワイプして全体を表示 →"}.fxon:lang(ko) .can-scroll::before{content:"옆으로 밀어서 전체 보기 →"}
.fxon .can-scroll::before{transition:opacity .3s}.fxon .can-scroll.at-end::before{opacity:0}
@media(max-width:600px){.tour{place-items:end center;padding:0}.tour-card{width:100%;border-radius:22px 22px 0 0;border-bottom:0;max-height:88vh;overflow-y:auto;padding-bottom:calc(18px + env(safe-area-inset-bottom));animation:sheet-up .38s cubic-bezier(.2,.9,.25,1) both}.tour-card::before{display:none}}
@keyframes sheet-up{from{transform:translateY(100%)}}
@media(prefers-reduced-motion:reduce){.tour-card{animation:none}}
/* the pointer: an ivory arrow with a gilt edge and a spark; over anything clickable it turns gold and grows a small red heart. Plain CSS cursors (img-src data:), drawn by the system, so nothing follows the mouse and it works without the script. */
:root{--cur:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cpath d='M5 3.5V22.6l5.3-4.9 3.4 7.7 3.5-1.5-3.4-7.5 7-.2z' fill='%23F1EEE6' stroke='%2305080F' stroke-width='3.2' stroke-linejoin='round' paint-order='stroke'/%3E%3Cpath d='M5 3.5V22.6l5.3-4.9 3.4 7.7 3.5-1.5-3.4-7.5 7-.2z' fill='%23F1EEE6' stroke='%23D9B56E' stroke-width='1.3' stroke-linejoin='round'/%3E%3Cpath d='M25 3.5c.4 2.2 1.1 2.9 3.3 3.3-2.2.4-2.9 1.1-3.3 3.3-.4-2.2-1.1-2.9-3.3-3.3 2.2-.4 2.9-1.1 3.3-3.3z' fill='%23F2D08C' stroke='%2305080F' stroke-width='.9'/%3E%3C/svg%3E") 5 3,auto;--cur-hot:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cpath d='M5 3.5V22.6l5.3-4.9 3.4 7.7 3.5-1.5-3.4-7.5 7-.2z' fill='%23F2D08C' stroke='%2305080F' stroke-width='3.2' stroke-linejoin='round' paint-order='stroke'/%3E%3Cpath d='M5 3.5V22.6l5.3-4.9 3.4 7.7 3.5-1.5-3.4-7.5 7-.2z' fill='%23F2D08C' stroke='%23FFF6E0' stroke-width='1.3' stroke-linejoin='round'/%3E%3Cpath d='M25.2 11.2c-2.6-1.7-4.2-3.1-4.2-4.9 0-1.2.9-2 2-2 .9 0 1.6.5 2.2 1.3.6-.8 1.3-1.3 2.2-1.3 1.1 0 2 .8 2 2 0 1.8-1.6 3.2-4.2 4.9z' fill='%23FF4D3D' stroke='%2305080F' stroke-width='.9'/%3E%3C/svg%3E") 5 3,pointer}
html{cursor:var(--cur)}
a,a *,button,button *,summary,summary *,label,select,[role=button],.mag,.stamp.slam,input[type=submit],input[type=radio]+label{cursor:var(--cur-hot)!important}
input:not([type=submit]):not([type=radio]):not([type=checkbox]),textarea,pre,code{cursor:text!important}
@media(hover:none){html{cursor:auto}}
@media(prefers-reduced-motion:reduce){.fxon .kt .ki{transition:none;transform:none}.fxon .stamp.slam,.fxon .shake{animation:none}.fxon .globe{translate:none;scale:none;opacity:1}.drg,.drg.hop,.drg .drg-arm-r{animation:none}.fxon #story .ch-in,.fxon #story .ch-no{opacity:1;translate:none;scale:none}}

@media(max-width:860px){
.doc-wrap{grid-template-columns:minmax(0,1fr);gap:22px;padding-top:30px}
.toc{position:static;border:1px solid var(--line2);padding:14px 16px}
.hero-in{grid-template-columns:minmax(0,1fr);padding-top:34px;padding-bottom:46px}
.notes,.vows,.cols{grid-template-columns:minmax(0,1fr)}
.pipe{grid-template-columns:repeat(2,minmax(0,1fr))}
.pipe li{border-top:1px solid var(--line2)}
.pipe li:nth-child(odd){border-left:0}.pipe li:nth-child(-n+2){border-top:0}
.rc-wrap{grid-template-columns:minmax(0,1fr)}
.verdict{grid-template-columns:minmax(0,1fr);gap:18px}
.verdict .stamp{justify-self:start}
.sec{padding-top:48px}
}
@media(max-width:600px){
.probe input{font-size:16px}
.probe button{padding:0 14px}
.tile{padding:12px 10px 14px}
.tile-s{font-size:11.5px}
.hud-b{padding:16px 12px}
.yax,.plot{height:150px}
}
@media(prefers-reduced-motion:reduce){
html{scroll-behavior:auto}
*,*::before,*::after{transition-duration:.01ms!important}
.rain::before,.rain::after,.pulse,.polaroid,.col{animation:none}
a.polaroid:hover,a.polaroid:focus-visible{transform:rotate(var(--r))}
}
`;

/** The document pages every page links to, in the bar and in the footer. */
/** Where the project lives. `x` stays null until the owner gives the account: no link is shown for it until then. */
export const SOCIAL: { github: string; x: string | null } = { github: "https://github.com/Aceop-001/fiangshi", x: "https://x.com/aceop_xyz" };
/** Pages link out only to these addresses, as plain links (never an asset, a form target or a script). Tests strip them before checking. */
/** /graphs: where the graph prompts, schemas and the scripts behind every number live (plain links to the repo). */
export const GRAPH_LINKS: [href: string, label: string, sub: string][] = [
  [`${SOCIAL.github}/blob/main/docs/graphs/README.md`, "The two graphs", "prompts, input and output schemas, sample inputs"],
  [`${SOCIAL.github}/blob/main/artifacts/graph-bench.md`, "Benchmark", "scripts/graph-bench.ts: live, graph vs single call, attacks"],
  [`${SOCIAL.github}/blob/main/artifacts/graph-suite.md`, "Live suite", "scripts/graph-suite.ts: every seller, 7 attacks, repeat runs"],
  [`${SOCIAL.github}/blob/main/artifacts/graph-redteam.md`, "Red team", "scripts/graph-redteam.ts: every census seller, $0"],
  [`${SOCIAL.github}/blob/main/artifacts/funder-triage.md`, "Funder triage", "scripts/funder-triage.ts --live: the review queue"],
  [`${SOCIAL.github}/blob/main/src/core/graph-check.ts`, "The shadow", "src/core/graph-check.ts: the graph's scripts, in code"],
];
export const OUTBOUND_LINKS: string[] = [SOCIAL.github, `${SOCIAL.github}/blob/main/SUBMISSION.md`, ...(SOCIAL.x ? [SOCIAL.x] : []), ...GRAPH_LINKS.map((l) => l[0])];
/** the bar shows the two social links as their marks; the label stays as the accessible name and the tooltip */
const SOCIAL_ICON: Record<string, string> = {
  GitHub: '<svg viewBox="0 0 16 16" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>',
  X: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.65l-5.21-6.82-5.97 6.82H1.68l7.73-8.84L1.25 2.25h6.83l4.71 6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12Z"/></svg>',
};
const SOCIAL_LINKS: [href: string, label: string][] = [[SOCIAL.github, "GitHub"], ...(SOCIAL.x ? ([[SOCIAL.x, "X"]] as [string, string][]) : [])];
export const SITE_LINKS: [href: string, label: string][] = [["/graphs", "Graphs"], ["/docs", "Docs"], ["/judges", "For judges"]];
/** footer: every documentation page */
export const FOOT_LINKS: [href: string, label: string][] = DOC_PAGES.map((d) => [d.path, d.label]);

const MODE_NOTE: Record<string, string> = {
  fixture: "<strong>Fixture mode.</strong> Provider replies are recorded responses replayed through the real parser, vows and receipt chain.",
  mock: "<strong>Mock mode.</strong> Probes are live; model advice is mocked because no model keys are set.",
  static: "<strong>Static edition.</strong> These pages are pre-built from the committed census. Live checks run on the Fiangshi API: see <a href=\"/cli\">CLI and skill</a> or <a href=\"/connect\">Connect</a>.",
};

const THEME_CSS = `
/* ==== Colour themes (assets/theme.js sets html[data-theme]). Night is the original look and changes nothing; the other
   three repaint the tokens, then the rules below repaint the few colours the sheet writes out by hand. ==== */
html[data-theme=day]{color-scheme:light;--bg:#F6F1E7;--panel:#FFFCF5;--panel2:#F0E9DB;--fg:#1A150E;--fg2:#4B4438;--mut:#665E50;--dim:#7E7465;--line:#E6DDCB;--line2:#D6CAB2;--hud:rgba(150,105,30,.45);--brass:#9A6A1C;--brass2:#7E5512;--red:#C8281A;--red-text:#B4220F;--allow:#0B7F57;--review:#45638F;--block:#C8281A;
--c-line:rgba(26,21,14,.13);--c-fill:rgba(26,21,14,.03);--c-hover:rgba(26,21,14,.06);--bar-bg:rgba(246,241,231,.8);--glass:rgba(255,252,245,.78);--pop:rgba(255,252,245,.98);--field:rgba(255,255,255,.9);--tint:154,106,28;--glow1:rgba(232,160,60,.20);--glow2:rgba(200,40,26,.06);--btn:linear-gradient(180deg,#F2D08C,#C99A4A);--btn-fg:#1A1406;--shadow:rgba(80,55,15,.22);--shine:#C9932F}
html[data-theme=moon]{color-scheme:dark;--bg:#040A1C;--panel:#0A1430;--panel2:#0F1C42;--fg:#EAF1FF;--fg2:#B7C6EA;--mut:#8497C6;--dim:#7083B4;--line:#122047;--line2:#1C2F66;--hud:rgba(140,180,255,.45);--brass:#8DB8FF;--brass2:#C9DEFF;--red:#FF5A6E;--red-text:#FF8090;--allow:#7AF0D0;--review:#A9BEF0;--block:#FF5A6E;
--c-line:rgba(170,200,255,.13);--c-fill:rgba(170,200,255,.04);--c-hover:rgba(170,200,255,.08);--bar-bg:rgba(4,10,28,.72);--glass:rgba(12,24,60,.55);--pop:rgba(8,16,40,.97);--field:rgba(6,14,36,.82);--tint:141,184,255;--glow1:rgba(110,160,255,.24);--glow2:rgba(60,90,220,.16);--btn:linear-gradient(180deg,#E6EFFF,#8FB2F2);--btn-fg:#071436;--shadow:rgba(0,4,20,.85);--shine:#FFFFFF}
html[data-theme=velvet]{color-scheme:dark;--bg:#13040B;--panel:#1D0611;--panel2:#2A0A18;--fg:#FCEDEF;--fg2:#E6BEC7;--mut:#BC8B97;--dim:#9C6F7B;--line:#2E0C19;--line2:#481527;--hud:rgba(255,150,170,.4);--brass:#EBAA86;--brass2:#F8CBA8;--red:#FF3D5E;--red-text:#FF6E87;--allow:#7BE8B8;--review:#D9AFC3;--block:#FF3D5E;
--c-line:rgba(255,190,200,.13);--c-fill:rgba(255,190,200,.035);--c-hover:rgba(255,190,200,.07);--bar-bg:rgba(17,3,9,.72);--glass:rgba(42,8,22,.55);--pop:rgba(29,6,17,.97);--field:rgba(23,4,12,.84);--tint:235,170,134;--glow1:rgba(225,24,72,.40);--glow2:rgba(150,10,52,.26);--btn:linear-gradient(180deg,#F9D4B6,#D9876A);--btn-fg:#2A0610;--shadow:rgba(10,0,4,.85);--shine:#FFD9C2}
html[data-theme]:not([data-theme=night]){scrollbar-color:var(--line2) var(--bg)}
html[data-theme]:not([data-theme=night]) body{background:transparent}
html[data-theme]:not([data-theme=night]) .fx-liquid-page{display:none} /* the themed glow always covered the page-wide ink: keep that look */
html[data-theme]:not([data-theme=night])::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(1100px 620px at 72% -8%,var(--glow1),transparent 62%),radial-gradient(900px 700px at -12% 18%,var(--glow2),transparent 60%),var(--bg)}
html[data-theme]:not([data-theme=night]) ::selection{background:rgba(var(--tint),.32);color:var(--fg)}
html[data-theme]:not([data-theme=night]) a{text-decoration-color:rgba(var(--tint),.5)}
html[data-theme]:not([data-theme=night]) .bar{background:var(--bar-bg);border-bottom-color:var(--c-line)}
html[data-theme]:not([data-theme=night]) .nav{border-color:var(--c-line);background:var(--c-fill)}
html[data-theme]:not([data-theme=night]) .bar .nav a:hover,html[data-theme]:not([data-theme=night]) .lang-d .langs a:hover,html[data-theme]:not([data-theme=night]) .mnav a:hover,html[data-theme]:not([data-theme=night]) .bin:hover{background:var(--c-hover)}
html[data-theme]:not([data-theme=night]) .bar .nav a[aria-current],html[data-theme]:not([data-theme=night]) .probe button,html[data-theme]:not([data-theme=night]) .tour-f,html[data-theme]:not([data-theme=night]) .j-copybtn,html[data-theme]:not([data-theme=night]) .btn,html[data-theme]:not([data-theme=night]) .probe button:hover,html[data-theme]:not([data-theme=night]) .tour-f:hover,html[data-theme]:not([data-theme=night]) .j-copybtn:hover,html[data-theme]:not([data-theme=night]) .btn:hover{background:var(--btn);color:var(--btn-fg)}
html[data-theme]:not([data-theme=night]) .lang-d .langs b{background:rgba(var(--tint),.16);color:var(--brass2)}
html[data-theme]:not([data-theme=night]) .langs b{background:var(--brass);color:var(--btn-fg)}
html[data-theme]:not([data-theme=night]) .lang-d summary,html[data-theme]:not([data-theme=night]) .menu-d summary{border-color:var(--c-line)}
html[data-theme]:not([data-theme=night]) .lang-d .langs,html[data-theme]:not([data-theme=night]) .mnav{background:var(--pop)}
html[data-theme]:not([data-theme=night]) .modebar,html[data-theme]:not([data-theme=night]) .hero{border-bottom-color:var(--c-line)}
html[data-theme]:not([data-theme=night]) footer{border-top-color:var(--c-line)}
html[data-theme]:not([data-theme=night]) .hero .kicker{border-color:rgba(var(--tint),.38);background:rgba(var(--tint),.08)}
html[data-theme]:not([data-theme=night]) .probe-row,html[data-theme]:not([data-theme=night]) .hero .probe-row{background:var(--field)}
html[data-theme]:not([data-theme=night]) .hero .probe-row{box-shadow:0 30px 80px -30px var(--shadow)}
html[data-theme]:not([data-theme=night]) .probe-row:focus-within{border-color:rgba(var(--tint),.7);box-shadow:0 0 0 4px rgba(var(--tint),.16),0 20px 60px -20px rgba(var(--tint),.4)}
html[data-theme]:not([data-theme=night]) .tiles,html[data-theme]:not([data-theme=night]) .pipe,html[data-theme]:not([data-theme=night]) .g-tablewrap,html[data-theme]:not([data-theme=night]) .g-runs,html[data-theme]:not([data-theme=night]) .j-run,html[data-theme]:not([data-theme=night]) .j-money,html[data-theme]:not([data-theme=night]) .verdict{background:var(--glass)}
html[data-theme]:not([data-theme=night]) .tiles,html[data-theme]:not([data-theme=night]) .pipe,html[data-theme]:not([data-theme=night]) .g-tablewrap,html[data-theme]:not([data-theme=night]) .g-runs,html[data-theme]:not([data-theme=night]) .j-run,html[data-theme]:not([data-theme=night]) .j-money,html[data-theme]:not([data-theme=night]) .verdict,html[data-theme]:not([data-theme=night]) details.led,html[data-theme]:not([data-theme=night]) .fxfig,html[data-theme]:not([data-theme=night]) .caps,html[data-theme]:not([data-theme=night]) .contact,html[data-theme]:not([data-theme=night]) .toc,html[data-theme]:not([data-theme=night]) .at,html[data-theme]:not([data-theme=night]) .danger li,html[data-theme]:not([data-theme=night]) .j-try li{border-color:var(--c-line)}
html[data-theme]:not([data-theme=night]) .tile:hover,html[data-theme]:not([data-theme=night]) .tbl tbody tr:hover,html[data-theme]:not([data-theme=night]) .g-table tbody tr:hover,html[data-theme]:not([data-theme=night]) details.led>summary:hover,html[data-theme]:not([data-theme=night]) .chip:hover,html[data-theme]:not([data-theme=night]) .btn-ghost:hover{background:rgba(var(--tint),.07)}
html[data-theme]:not([data-theme=night]) .btn-ghost{border-color:rgba(var(--tint),.42)}
html[data-theme]:not([data-theme=night]) .hud{background:linear-gradient(var(--panel),var(--panel)) padding-box,linear-gradient(140deg,rgba(var(--tint),.65),rgba(var(--tint),.08) 38%,var(--line2) 70%,rgba(var(--tint),.35)) border-box;box-shadow:0 40px 120px -40px var(--shadow)}
html[data-theme]:not([data-theme=night]) .eyebrow::after{background:linear-gradient(90deg,rgba(var(--tint),.45),transparent)}
html[data-theme]:not([data-theme=night]) .dial svg{box-shadow:0 0 0 1px rgba(var(--tint),.35),0 0 0 10px var(--panel),0 0 0 11px rgba(var(--tint),.18),0 50px 120px -30px var(--shadow),0 0 90px -20px rgba(var(--tint),.35)}
html[data-theme]:not([data-theme=night]) .dial::after{background:conic-gradient(from 0deg,transparent 0 80%,rgba(var(--tint),.22) 92%,transparent 100%)}
html[data-theme]:not([data-theme=night]) body::before{background:linear-gradient(90deg,rgba(var(--tint),.2),var(--brass) 70%,var(--brass2));box-shadow:0 0 10px rgba(var(--tint),.6)}
html[data-theme]:not([data-theme=night]) h1{background-image:linear-gradient(100deg,var(--fg) 42%,var(--shine) 50%,var(--fg) 58%)}
html[data-theme]:not([data-theme=night]) .zones span,html[data-theme]:not([data-theme=night]) .thr{border-left-color:var(--mut)}
html[data-theme]:not([data-theme=night]) .fxon .can-scroll::before{border-color:rgba(var(--tint),.35)}
html[data-theme]:not([data-theme=night]) .tip{box-shadow:0 20px 50px -10px var(--shadow)}
/* the architecture figures are dark diagrams: in Day they stay a dark screen with their own light text */
html[data-theme=day] .fxfig,html[data-theme=day] .rp-stage{--fg:#F1EEE6;--fg2:#B9C0CE;--mut:#8A96AD;--dim:#6B778F;--line2:#1E2840;--brass:#D9B56E;--brass2:#F2D08C;color:#F1EEE6;border-color:#1E2840;background:radial-gradient(120% 80% at 20% 0%,rgba(217,181,110,.10),transparent 60%),#0B1222;box-shadow:0 40px 90px -40px rgba(60,40,10,.45)}
html[data-theme=moon] .fxfig,html[data-theme=velvet] .fxfig,html[data-theme=moon] .rp-stage,html[data-theme=velvet] .rp-stage{background:radial-gradient(120% 80% at 20% 0%,rgba(var(--tint),.08),transparent 60%),var(--glass)}
/* the switch: a sky dome; the rotor turns, the bodies stay upright */
.sky{appearance:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;position:relative;display:inline-block;flex:none;width:54px;height:27px;padding:0;margin:0 2px 0 0;border:1px solid rgba(255,255,255,.14);border-bottom:0;border-radius:27px 27px 0 0;overflow:hidden;isolation:isolate;background:var(--sky,linear-gradient(180deg,#101C3C,#1B2748));box-shadow:inset 0 1px 0 rgba(255,255,255,.12);transition:background 1s cubic-bezier(.4,0,.2,1),border-color .35s,box-shadow .35s,transform .15s;vertical-align:middle}
.sky[hidden]{display:none}
.sky-air{position:absolute;inset:0;pointer-events:none;background:radial-gradient(1px 1px at 10px 9px,#fff,transparent),radial-gradient(1px 1px at 42px 7px,#fff,transparent),radial-gradient(1px 1px at 34px 17px,rgba(255,255,255,.8),transparent),radial-gradient(1px 1px at 18px 19px,rgba(255,255,255,.7),transparent);opacity:var(--stars,.8);transition:opacity 1s}
.sky-line{position:absolute;left:0;right:0;bottom:0;height:1px;background:linear-gradient(90deg,transparent,var(--brass2),transparent);opacity:.8;transition:opacity .3s,box-shadow .3s}
.sky-rotor{position:absolute;left:0;top:0;width:54px;height:54px;will-change:transform;backface-visibility:hidden;transform:rotate(var(--rot,0deg));transition:transform 1s cubic-bezier(.5,.15,.5,.85)}
.sky-body{position:absolute;left:18px;width:18px;height:18px;border-radius:50%;display:grid;place-items:center;will-change:transform;backface-visibility:hidden;transform:rotate(calc(-1 * var(--rot,0deg)));transition:transform 1s cubic-bezier(.5,.15,.5,.85),background-color 1s,box-shadow .25s}
.sky-a{top:4px}.sky-b{top:32px}
.sky-i{display:none;width:12px;height:12px}
.sky-body[data-t=night]{background:#F2D08C;color:#0A0F1B;box-shadow:0 0 8px rgba(242,208,140,.55)}.sky-body[data-t=night] .i-night{display:block}
.sky-body[data-t=day]{background:#FFC94D;color:#B4500C;box-shadow:0 0 10px rgba(255,190,60,.75)}.sky-body[data-t=day] .i-day{display:block;width:14px;height:14px}
.sky-body[data-t=moon]{background:#1B3C94;color:#DCEAFF;box-shadow:0 0 10px rgba(120,170,255,.8)}.sky-body[data-t=moon] .i-moon{display:block;width:15px;height:15px}
.sky-body[data-t=velvet]{background:#5A0718;color:#FF5C7E;box-shadow:0 0 10px rgba(255,70,110,.7)}.sky-body[data-t=velvet] .i-velvet{display:block;width:15px;height:15px}
@media(hover:hover) and (pointer:fine){.sky:hover{border-color:var(--brass2);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),inset 0 0 12px -4px var(--brass2),0 0 14px -2px var(--brass2),0 0 30px -8px var(--brass)}.sky:hover .sky-body{box-shadow:0 0 16px var(--brass2)}.sky:hover .sky-line{opacity:1;box-shadow:0 0 8px var(--brass2)}}
.sky:active{transform:scale(.96)}
.sky:focus-visible{outline:2px solid var(--fg);outline-offset:2px}
html[data-theme=day] .sky{--sky:linear-gradient(180deg,#8FCBFF,#FFE2AE);--stars:0;border-color:rgba(26,21,14,.16)}
html[data-theme=moon] .sky{--sky:linear-gradient(180deg,#071645,#2448A8);--stars:.9}
html[data-theme=velvet] .sky{--sky:linear-gradient(180deg,#24030C,#7A0F2E);--stars:.6}
@media(prefers-reduced-motion:reduce){.sky-rotor,.sky-body{transition:none}}
@media(max-width:600px){.sky{zoom:.86;margin:0}.bar-r{gap:10px}}
/* the social marks in the bar: round, quiet, a gilt glow on hover */
.bar-r>.soc{display:inline-grid;place-items:center;width:32px;height:32px;border-radius:999px;border:1px solid var(--c-line,rgba(255,255,255,.1));color:var(--fg2);transition:color .25s var(--ease),border-color .25s var(--ease),box-shadow .3s var(--ease),transform .25s var(--ease)}
.bar-r>.soc svg{display:block}.mnav .soc{display:flex!important;align-items:center;gap:10px}.mnav .soc svg{flex:none;opacity:.85}
@media(max-width:860px){.bar-r>.soc{display:none}}
@media(hover:hover) and (pointer:fine){.bar-r>.soc:hover{color:var(--brass2);border-color:var(--brass2);box-shadow:0 0 14px -3px var(--brass2);transform:translateY(-1px)}}
/* switching: a circle of the new theme spreads from the button (View Transitions), or a short cross-fade */
::view-transition-old(root),::view-transition-new(root){animation:none;mix-blend-mode:normal}
::view-transition-new(root){z-index:2}
html.thm-fade,html.thm-fade :not(.sky):not(.sky *),html.thm-fade :not(.sky *)::before,html.thm-fade :not(.sky *)::after{transition:background-color .45s var(--ease),color .45s var(--ease),border-color .45s var(--ease),fill .45s var(--ease)!important}
@media(prefers-reduced-motion:reduce){html.thm-fade,html.thm-fade *{transition:none!important}}
`;

export interface Shell {
  title: string;
  description: string;
  /** e.g. "census 2026-11-09 02:57 UTC · 90-day window" */
  status: string;
  body: string;
  /** links shown in the bar; the index passes its section anchors, other pages get the default */
  nav?: [href: string, label: string][];
  foot: string;
  /** page-specific styles appended to the shared sheet */
  css?: string;
  /** /judges only: include the one hash-allowed script (the Copy buttons) */
  copyScript?: boolean;
  /** load the self-hosted motion layer (default: yes, on every page) */
  fx?: boolean;
}

export function page(s: Shell): string {
  const mode = staticSite() ? "static" : providerMode();
  const links = s.nav ?? ([["/#story", "How it works"], ["/#census", "Census"], ...SITE_LINKS] as [string, string][]);
  const here = (h: string) => (h === pagePath || (h !== "/" && pagePath.startsWith(h + "/")) ? ' aria-current="page"' : "");
  const nav = `<nav class="nav" aria-label="Site">${links.map(([h, l]) => `<a href="${esc(h)}"${here(h)}>${esc(T(l))}</a>`).join("")}</nav>`;
  const cur = LANGS.find((l) => l.code === lang())!;
  // a no-script dropdown: <details> opens the list of languages
  const switcher = `<details class="lang-d"><summary aria-label="${T("Language")}">${cur.label}</summary><nav class="langs" aria-label="${T("Language")}">${LANGS.map((l) => (l.code === lang() ? `<b aria-current="true">${l.label}</b>` : `<a href="${esc(l.code === "en" ? pagePath : `/${l.code}${pagePath === "/" ? "" : pagePath}`)}" hreflang="${l.html}" lang="${l.html}" data-nolang>${l.label}</a>`)).join("")}</nav></details>`;
  const social = SOCIAL_LINKS.map(([h, l]) => `<a href="${esc(h)}" class="soc" rel="noopener" aria-label="${esc(T(l))}" title="${esc(T(l))}">${SOCIAL_ICON[l] ?? esc(T(l))}</a>`).join("");
  return `<!doctype html>
<html lang="${LANGS.find((l) => l.code === lang())!.html}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${(() => { const base = s.copyScript ? FX_COPY_CSP : FX_CSP; return liveApi() ? base.replace("form-action 'self'", `form-action 'self' ${liveApi()}`) : base; })()}">
<meta name="description" content="${esc(s.description)}">
<meta name="theme-color" content="#070C18">
<title>${esc(s.title)}</title>
${THEME_TAG}
<link rel="icon" href="${FAVICON}">
<style>${CSS}${s.css ?? ""}${THEME_CSS}</style></head><body>
<header class="bar"><div class="wrap bar-in"><a class="mark" href="/" aria-hidden="true" tabindex="-1">${ICON_SVG.replace("<svg ", '<svg width="28" height="28" ')}</a><a class="brand" href="/">FIANGSHI</a>${nav}<div class="bar-r">${social}${themeSwitch(T)}${switcher}<details class="menu-d"><summary aria-label="${T("Menu")}"><i></i><i></i></summary><div class="mnav">${links.map(([h, l]) => `<a href="${esc(h)}">${esc(T(l))}</a>`).join("")}${SOCIAL_LINKS.map(([h, l]) => `<a href="${esc(h)}" class="soc" rel="noopener">${SOCIAL_ICON[l] ?? ""}<span>${esc(T(l))}</span></a>`).join("")}</div></details></div></div></header>
<div class="modebar"><p class="wrap"><span class="state"><i class="pulse${mode === "live" ? "" : " off"}"></i>${esc(s.status)} · ${mode === "static" ? esc(T("static edition")) : `${esc(T("providers {mode}", { mode }))} · ${esc(T("settlement dry-run"))}`}</span>${MODE_NOTE[mode] ? `<span class="mnote">${T(MODE_NOTE[mode]!)}</span>` : ""}</p></div>
${s.body}
<footer><div class="wrap foot"><p class="foot-links"><a href="/docs">${esc(T("Docs"))}</a>${FOOT_LINKS.map(([h, l]) => `<a href="${h}">${esc(T(l))}</a>`).join("")}<a href="/v1/index.json">index.json</a>${SOCIAL_LINKS.map(([h, l]) => `<a href="${esc(h)}" rel="noopener">${esc(T(l))}</a>`).join("")}<span>${T("MIT licence")}</span></p>${s.foot}</div></footer>
${s.copyScript ? `<script>${COPY_SCRIPT}</script>` : ""}${s.fx === false ? "" : FX_TAG}
</body></html>
`;
}

/** The free probe form (plain GET, no script). */
export function probeForm(value = "", id = "u"): string {
  // the static edition has no server to probe with: say so, and show the one-line way to run a check
  // static edition with a live API: the same form, sent to the API, which renders the answer page
  if (liveApi())
    return `<form class="probe" action="${esc(liveApi())}/check" method="get"><label for="${id}">${T("Paid endpoint URL")}</label><div class="probe-row"><span aria-hidden="true">&gt;&gt;</span><input id="${id}" name="url" type="url" required maxlength="2000" placeholder="https://api.example.com/paid" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(value)}"><button type="submit">${T("Probe")}</button></div></form>`;
  if (staticSite())
    return `<div class="probe probe-static"><p class="probe-l">${T("Paid endpoint URL")}</p><div class="probe-row"><span aria-hidden="true">&gt;&gt;</span><code>fiangshi preview "https://api.example.com/paid"</code></div><p class="mut">${T("Live checks need the Fiangshi API, which this static page cannot run. Start it in one command, or connect your agent: {cli} · {connect}.", { cli: '<a href="/cli">CLI</a>', connect: '<a href="/connect">Connect</a>' })}</p></div>`;
  return `<form class="probe" action="/check" method="get"><label for="${id}">${T("Paid endpoint URL")}</label><div class="probe-row"><span aria-hidden="true">&gt;&gt;</span><input id="${id}" name="url" type="url" required maxlength="2000" placeholder="https://api.example.com/paid" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(value)}"><button type="submit">${T("Probe")}</button></div></form>`;
}
