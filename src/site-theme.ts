/**
 * Shared look of the HTML pages: tokens, the Fiangshi mark, the "?" rain and the page shell.
 * Static by construction: no script, no framework, no external request (self-hosted OFL fonts under /fonts, inline SVG, inline CSS).
 * The Content-Security-Policy below forbids scripts outright, so "no JS" is enforced by the browser, not by convention.
 * Two exceptions, each allowed by its own sha256 hash only: /judges runs COPY_SCRIPT (its two Copy prompt buttons),
 * and the home page runs HERO_SCRIPT (the WebGL dial). Every other page has no script-src at all.
 */
import { createHash } from "node:crypto";
import { liveApi, providerMode, staticSite } from "./config.js";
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
 * The site's second script, on the home page only, allowed by its sha256 hash like COPY_SCRIPT. It draws the dial's
 * bezel as two raymarched gold rings in WebGL (no library), tilts the rings and the SVG face toward the cursor, and
 * pulls the Check button a few pixels toward the pointer. Without WebGL, or with the script blocked, the page is the
 * same static page: the SVG dial and its CSS sweep stay. Reduced motion draws one still frame and nothing follows the
 * cursor. The canvas stops drawing while it is off screen or the tab is hidden.
 */
const HERO_FRAG = [
  "precision highp float;uniform vec2 R;uniform float T;uniform vec2 M;",
  "mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}",
  "float tor(vec3 p,vec2 q){return length(vec2(length(p.xz)-q.x,p.y))-q.y;}",
  "float map(vec3 p){p.yz=rot(1.5708+M.y)*p.yz;p.xy=rot(M.x)*p.xy;float a=tor(p,vec2(1.0,.07));float b=tor(p,vec2(1.16,.018));float c=tor(p,vec2(.9,.008));return min(a,min(b,c));}",
  "vec3 nor(vec3 p){vec2 e=vec2(.0015,0.);return normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));}",
  "vec3 env(vec3 d){d.xz=rot(T*.25)*d.xz;vec3 c=mix(vec3(.03,.025,.02),vec3(.32,.26,.17),smoothstep(-.4,1.,d.y));",
  "c+=vec3(1.,.86,.62)*pow(max(0.,dot(d,normalize(vec3(.5,.7,-.5)))),28.)*9.;",
  "c+=vec3(.5,.62,1.)*pow(max(0.,dot(d,normalize(vec3(-.8,.1,-.4)))),14.)*1.2;",
  "c+=vec3(1.,.9,.75)*smoothstep(.985,1.,max(0.,dot(d,normalize(vec3(.1,-.6,-.8)))))*3.;return c;}",
  "void main(){vec2 uv=(gl_FragCoord.xy-.5*R)/R.y;vec3 ro=vec3(0.,0.,-3.2),rd=normalize(vec3(uv,1.12));",
  "float t=0.,d=1.,g=1e9;for(int i=0;i<90;i++){vec3 p=ro+rd*t;d=map(p);g=min(g,d);if(d<.0008||t>6.)break;t+=d;}",
  "vec3 col=vec3(0.);float a=0.;",
  "if(d<.0008){vec3 p=ro+rd*t,n=nor(p),r=reflect(rd,n);float f=pow(1.-max(dot(n,-rd),0.),5.);",
  "vec3 F0=vec3(1.,.71,.29);col=env(r)*mix(F0,vec3(1.,.9,.7),f*.6)+F0*.06*max(n.y+.3,0.);col=1.-exp(-col*1.4);a=1.;}",
  "else{float h=exp(-g*22.)*.35;col=vec3(1.,.8,.5)*h;a=h;}",
  "gl_FragColor=vec4(pow(col,vec3(.4545))*a,a);}",
].join("");
export const HERO_SCRIPT = `(function(){var D=document.querySelector(".dial");if(!D)return;var still=matchMedia("(prefers-reduced-motion: reduce)").matches,fine=matchMedia("(hover: hover) and (pointer: fine)").matches;
var cv=document.createElement("canvas");cv.setAttribute("aria-hidden","true");var gl=cv.getContext("webgl",{alpha:true,premultipliedAlpha:true,antialias:true});
var tx=0,ty=0,cx=0,cy=0,on=true,t0=performance.now();
if(gl){var sh=function(k,src){var o=gl.createShader(k);gl.shaderSource(o,src);gl.compileShader(o);return gl.getShaderParameter(o,gl.COMPILE_STATUS)?o:null};
var vs=sh(gl.VERTEX_SHADER,"attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"),fs=sh(gl.FRAGMENT_SHADER,${JSON.stringify(HERO_FRAG)});
if(vs&&fs){var pr=gl.createProgram();gl.attachShader(pr,vs);gl.attachShader(pr,fs);gl.linkProgram(pr);
if(gl.getProgramParameter(pr,gl.LINK_STATUS)){gl.useProgram(pr);var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
var lp=gl.getAttribLocation(pr,"p");gl.enableVertexAttribArray(lp);gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
var uR=gl.getUniformLocation(pr,"R"),uT=gl.getUniformLocation(pr,"T"),uM=gl.getUniformLocation(pr,"M");
D.appendChild(cv);D.classList.add("webgl");
var size=function(){var r=cv.getBoundingClientRect(),k=Math.min(devicePixelRatio||1,2);cv.width=Math.round(r.width*k);cv.height=Math.round(r.height*k);gl.viewport(0,0,cv.width,cv.height)};size();addEventListener("resize",size);
var draw=function(now){var s=(now-t0)/1000;cx+=(tx-cx)*.06;cy+=(ty-cy)*.06;var ix=still?0:Math.sin(s*.31)*.06,iy=still?0:Math.cos(s*.23)*.05;
gl.uniform2f(uR,cv.width,cv.height);gl.uniform1f(uT,still?1.2:s);gl.uniform2f(uM,cx+ix,cy+iy);gl.drawArrays(gl.TRIANGLES,0,3);
D.style.setProperty("--ry",((cx+ix)*-57.3).toFixed(2)+"deg");D.style.setProperty("--rx",((cy+iy)*57.3).toFixed(2)+"deg");
if(on&&!still)requestAnimationFrame(draw)};
if("IntersectionObserver" in window)new IntersectionObserver(function(e){var v=e[0].isIntersecting;if(v&&!on){on=true;requestAnimationFrame(draw)}on=v}).observe(D);
document.addEventListener("visibilitychange",function(){if(document.hidden)on=false;else if(!on){on=true;requestAnimationFrame(draw)}});
requestAnimationFrame(draw)}}}
if(!still&&fine){addEventListener("pointermove",function(e){var r=D.getBoundingClientRect(),x=(e.clientX-(r.left+r.width/2))/innerWidth,y=(e.clientY-(r.top+r.height/2))/innerHeight;tx=Math.max(-.35,Math.min(.35,x*.7));ty=Math.max(-.3,Math.min(.3,y*.6));if(!gl){D.style.setProperty("--ry",(tx*-57.3).toFixed(2)+"deg");D.style.setProperty("--rx",(ty*57.3).toFixed(2)+"deg")}},{passive:true});
var B=document.querySelector(".hero .probe button");if(B){B.addEventListener("pointermove",function(e){var r=B.getBoundingClientRect();B.style.translate=((e.clientX-r.left-r.width/2)*.18).toFixed(1)+"px "+((e.clientY-r.top-r.height/2)*.28).toFixed(1)+"px"});B.addEventListener("pointerleave",function(){B.style.translate=""})}}})();`;
export const HERO_SCRIPT_CSP = `${CSP}; script-src 'sha256-${createHash("sha256").update(HERO_SCRIPT, "utf8").digest("base64")}'`;

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const short = (a: string, head = 10, tail = 4) => (a.length > head + tail + 1 ? `${a.slice(0, head)}…${a.slice(-tail)}` : a);
export const usd = (x: number | null | undefined) => (x === null || x === undefined ? "unknown" : `$${x < 0.01 ? x.toFixed(3) : x.toFixed(2)}`);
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
html{background:var(--bg);scroll-behavior:smooth;scrollbar-color:#24314F #070C18;overflow-x:clip}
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
body{background:radial-gradient(1200px 700px at 78% -10%,rgba(217,181,110,.09),transparent 60%),radial-gradient(900px 600px at -10% 30%,rgba(60,90,160,.10),transparent 60%),var(--bg);background-attachment:fixed}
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
@media(max-width:700px){.bar{position:static}}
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
.tbl tbody tr,.g-table tbody tr{animation:row linear both;animation-timeline:view();animation-range:entry 0% entry 100%}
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
/* WebGL dial: the canvas draws the gold rings; the SVG face tilts with them */
.dial{perspective:900px}
.dial svg{transform:rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transform-style:preserve-3d}
.dial canvas{position:absolute;inset:-26%;width:152%;height:152%;pointer-events:none;z-index:1}
.dial.webgl::after{display:none}
.dial.webgl svg{box-shadow:0 50px 120px -30px rgba(0,0,0,.95),0 0 120px -30px rgba(217,181,110,.35)}
.hero .probe button{transition:transform 140ms var(--ease-out),translate 260ms var(--ease-out),box-shadow 200ms ease,background 200ms ease}
/* ==== Night console (2026-12-10): Instrument Serif display, Geist text, Geist Mono data ==== */
html{font-synthesis-weight:none;text-rendering:optimizeLegibility;-webkit-font-smoothing:antialiased}
body{font:15.5px/1.6 var(--sans);letter-spacing:-.005em;background:radial-gradient(1100px 620px at 72% -8%,rgba(217,181,110,.10),transparent 62%),radial-gradient(900px 700px at -12% 18%,rgba(70,100,170,.10),transparent 60%),var(--bg);background-attachment:fixed}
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
const SOCIAL_LINKS: [href: string, label: string][] = [[SOCIAL.github, "GitHub"], ...(SOCIAL.x ? ([[SOCIAL.x, "X"]] as [string, string][]) : [])];
export const SITE_LINKS: [href: string, label: string][] = [["/graphs", "Graphs"], ["/docs", "Docs"], ["/judges", "For judges"]];
/** footer: every documentation page */
export const FOOT_LINKS: [href: string, label: string][] = DOC_PAGES.map((d) => [d.path, d.label]);

const MODE_NOTE: Record<string, string> = {
  fixture: "<strong>Fixture mode.</strong> Provider replies are recorded responses replayed through the real parser, vows and receipt chain.",
  mock: "<strong>Mock mode.</strong> Probes are live; model advice is mocked because no model keys are set.",
  static: "<strong>Static edition.</strong> These pages are pre-built from the committed census. Live checks run on the Fiangshi API: see <a href=\"/cli\">CLI and skill</a> or <a href=\"/connect\">Connect</a>.",
};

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
  /** home page only: the hash-allowed WebGL dial script */
  heroScript?: boolean;
}

export function page(s: Shell): string {
  const mode = staticSite() ? "static" : providerMode();
  const links = s.nav ?? ([["/#story", "How it works"], ["/#census", "Census"], ...SITE_LINKS] as [string, string][]);
  const here = (h: string) => (h === pagePath || (h !== "/" && pagePath.startsWith(h + "/")) ? ' aria-current="page"' : "");
  const nav = `<nav class="nav" aria-label="Site">${links.map(([h, l]) => `<a href="${esc(h)}"${here(h)}>${esc(T(l))}</a>`).join("")}</nav>`;
  const cur = LANGS.find((l) => l.code === lang())!;
  // a no-script dropdown: <details> opens the list of languages
  const switcher = `<details class="lang-d"><summary aria-label="${T("Language")}">${cur.label}</summary><nav class="langs" aria-label="${T("Language")}">${LANGS.map((l) => (l.code === lang() ? `<b aria-current="true">${l.label}</b>` : `<a href="${esc(l.code === "en" ? pagePath : `/${l.code}${pagePath === "/" ? "" : pagePath}`)}" hreflang="${l.html}" lang="${l.html}" data-nolang>${l.label}</a>`)).join("")}</nav></details>`;
  const social = SOCIAL_LINKS.map(([h, l]) => `<a href="${esc(h)}" class="soc" rel="noopener">${esc(T(l))}</a>`).join("");
  return `<!doctype html>
<html lang="${LANGS.find((l) => l.code === lang())!.html}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${(() => { const base = s.copyScript ? COPY_SCRIPT_CSP : s.heroScript ? HERO_SCRIPT_CSP : CSP; return liveApi() ? base.replace("form-action 'self'", `form-action 'self' ${liveApi()}`) : base; })()}">
<meta name="description" content="${esc(s.description)}">
<meta name="theme-color" content="#070C18">
<title>${esc(s.title)}</title>
<link rel="icon" href="${FAVICON}">
<style>${CSS}${s.css ?? ""}</style></head><body>
<header class="bar"><div class="wrap bar-in"><a class="mark" href="/" aria-hidden="true" tabindex="-1">${ICON_SVG.replace("<svg ", '<svg width="28" height="28" ')}</a><a class="brand" href="/">FIANGSHI</a>${nav}<div class="bar-r">${social}${switcher}<details class="menu-d"><summary aria-label="${T("Menu")}"><i></i><i></i></summary><div class="mnav">${links.map(([h, l]) => `<a href="${esc(h)}">${esc(T(l))}</a>`).join("")}${social}</div></details></div></div></header>
<div class="modebar"><p class="wrap"><span class="state"><i class="pulse${mode === "live" ? "" : " off"}"></i>${esc(s.status)} · ${mode === "static" ? esc(T("static edition")) : `${esc(T("providers {mode}", { mode }))} · ${esc(T("settlement dry-run"))}`}</span>${MODE_NOTE[mode] ? `<span class="mnote">${T(MODE_NOTE[mode]!)}</span>` : ""}</p></div>
${s.body}
<footer><div class="wrap foot"><p class="foot-links"><a href="/docs">${esc(T("Docs"))}</a>${FOOT_LINKS.map(([h, l]) => `<a href="${h}">${esc(T(l))}</a>`).join("")}<a href="/v1/index.json">index.json</a>${SOCIAL_LINKS.map(([h, l]) => `<a href="${esc(h)}" rel="noopener">${esc(T(l))}</a>`).join("")}<span>${T("MIT licence")}</span></p>${s.foot}</div></footer>
${s.copyScript ? `<script>${COPY_SCRIPT}</script>` : ""}${s.heroScript ? `<script>${HERO_SCRIPT}</script>` : ""}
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
