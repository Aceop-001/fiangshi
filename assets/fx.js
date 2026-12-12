/*
 * Fiangshi motion layer: the site's one self-hosted script, loaded * on every page (CSP script-src 'self'). No library, no network request, no cookie, no storage. Every page reads and works the same without it.
 *
 *   dragon          the hero dragon (inline SVG) looks at the cursor, leans toward it, blinks, waves, and hops on a click
 *   liquid field    a WebGL ink field behind the hero (or behind the whole page) that swirls where the cursor moves
 *   counters        stat numbers count up when they come into view
 *   magnets         buttons and nav links pull toward the pointer (the cursor itself is the system one)
 *   smooth scroll   wheel input eased with inertia; anchor links glide
 *   kinetic type    headings rise word by word and lean with scroll speed
 *   chapters        the "how a check works" chapters come into focus as they cross the middle of the screen
 *   stamps          verdict stamps slam down and shake their card
 *
 * Reduced motion: one still frame, no smoothing, type, numbers and stamps shown at once.
 * Touch: no magnet, no smoothing, no word-by-word headings, a lighter ink field (30 fps, a third of the pixels); a tap
 * still makes the dragon hop. Wide figures and tables say "swipe" and fade at the edge until you reach the end.
 */
(function () {
  "use strict";
  var d = document, w = window, root = d.documentElement;
  var still = w.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = w.matchMedia("(hover: hover) and (pointer: fine)").matches;
  root.classList.add("fxon");
  if (still) root.classList.add("fx-still");

  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var mouse = { x: w.innerWidth / 2, y: w.innerHeight / 2, moved: 0 };
  w.addEventListener("pointermove", function (e) { mouse.moved += Math.abs(e.clientX - mouse.x) + Math.abs(e.clientY - mouse.y); mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });

  /* ---------- WebGL helpers ---------- */
  function program(g, vs, fs) {
    var sh = function (k, s) { var o = g.createShader(k); g.shaderSource(o, s); g.compileShader(o); return g.getShaderParameter(o, g.COMPILE_STATUS) ? o : null; };
    var a = sh(g.VERTEX_SHADER, vs), b = sh(g.FRAGMENT_SHADER, fs);
    if (!a || !b) return null;
    var p = g.createProgram(); g.attachShader(p, a); g.attachShader(p, b); g.linkProgram(p);
    return g.getProgramParameter(p, g.LINK_STATUS) ? p : null;
  }
  function fit(c, g, scale) {
    var r = c.getBoundingClientRect(), k = Math.min(w.devicePixelRatio || 1, 2) * scale;
    var W = Math.max(1, Math.round(r.width * k)), H = Math.max(1, Math.round(r.height * k));
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    g.viewport(0, 0, W, H);
  }
  /* run draw(t) every frame while el is on screen and the tab is visible; once if reduced motion */
  function loop(el, draw) {
    var on = false, vis = false, t0 = performance.now();
    var frame = function (t) { if (!on) return; draw((t - t0) / 1000); if (!still) w.requestAnimationFrame(frame); };
    var upd = function () { var want = vis && !d.hidden; if (want && !on) { on = true; w.requestAnimationFrame(frame); } else if (!want) on = false; };
    new IntersectionObserver(function (e) { vis = e[0].isIntersecting; upd(); }).observe(el);
    d.addEventListener("visibilitychange", upd);
  }

  /* ---------- liquid field behind the hero ---------- */
  var LIQ_FS = [
    "precision mediump float;uniform vec2 R;uniform float T;uniform vec3 P[8];",
    "float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
    "float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}",
    "float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}",
    "void main(){vec2 q=gl_FragCoord.xy/R.y;",
    "for(int i=0;i<8;i++){vec2 e=q-P[i].xy;float s=P[i].z*exp(-dot(e,e)*14.);q+=vec2(-e.y,e.x)*s*2.2+e*s*.4;}",
    "float t=T*.045;vec2 a=vec2(fb(q*1.5+t),fb(q*1.5-t+3.1));",
    "vec2 b=vec2(fb(q*1.5+a*1.9+vec2(1.7,9.2)+t*.7),fb(q*1.5+a*1.9+vec2(8.3,2.8)-t*.5));",
    "float f=fb(q*1.5+b*2.1);",
    "vec3 c=mix(vec3(.015,.022,.05),vec3(.09,.12,.24),f*f*1.4);",
    "c=mix(c,vec3(.78,.6,.3),smoothstep(.55,.95,f)*.75*length(b));",
    "c+=vec3(.35,.45,.8)*pow(smoothstep(.4,.95,b.x),3.)*.3;",
    "vec2 v=gl_FragCoord.xy/R;c*=.45+.55*(1.-smoothstep(.15,1.25,length((v-vec2(.72,.55))*vec2(1.3,1.))));",
    "c*=smoothstep(0.,.35,v.y);",
    "gl_FragColor=vec4(c,1.);}"
  ].join("\n");

  function liquid(host) {
    var c = d.createElement("canvas"); c.className = "fx-liquid"; c.setAttribute("aria-hidden", "true");
    var g = c.getContext("webgl", { antialias: false, alpha: false });
    if (!g) return;
    var p = program(g, "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}", LIQ_FS);
    if (!p) return;
    g.useProgram(p);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    var lp = g.getAttribLocation(p, "p"); g.enableVertexAttribArray(lp); g.vertexAttribPointer(lp, 2, g.FLOAT, false, 0, 0);
    var uR = g.getUniformLocation(p, "R"), uT = g.getUniformLocation(p, "T"), uP = g.getUniformLocation(p, "P");
    if (host === d.body) { c.classList.add("fx-liquid-page"); root.classList.add("fx-page-liquid"); }
    host.insertBefore(c, host.firstChild);
    host.classList.add("fx-liquid-on");
    var trail = new Float32Array(24), head = 0, last = 0, odd = false;
    loop(host, function (t) {
      if (!fine && (odd = !odd)) return; /* touch screens: 30 fps at a third of the resolution, the field moves slowly anyway */
      fit(c, g, fine ? 0.5 : 0.34);
      var r = c.getBoundingClientRect();
      if (mouse.moved > last + 6 && r.height) {
        var s = clamp((mouse.moved - last) / 260, 0.05, 0.4);
        trail[head * 3] = (mouse.x - r.left) / r.height; trail[head * 3 + 1] = (r.bottom - mouse.y) / r.height; trail[head * 3 + 2] = s;
        head = (head + 1) % 8;
      }
      last = mouse.moved;
      for (var i = 0; i < 8; i++) trail[i * 3 + 2] *= 0.965;
      g.uniform2f(uR, c.width, c.height); g.uniform1f(uT, still ? 20 : t + 20); g.uniform3fv(uP, trail);
      g.drawArrays(g.TRIANGLES, 0, 3);
    });
  }

  /* ---------- the dragon (an inline SVG drawing; this only moves its eyes and body) ---------- */
  /* Pupils look toward the cursor inside each eye, it leans toward the cursor, blinks now and then, and hops when clicked. */
  function dragon(host) {
    var el = host.querySelector(".drg"), svg = el && el.querySelector("svg");
    if (!svg) return;
    var eyes = ["l", "r"].map(function (k) {
      var pu = svg.querySelector(".drg-pu." + k), ew = svg.querySelector(".drg-ew." + k);
      var m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(pu.getAttribute("transform") || "") || [0, 0, 0];
      return { pu: pu, ew: ew, rest: [+m[1], +m[2]], cur: [+m[1], +m[2]], reach: k === "l" ? 13 : 15 };
    });
    var lean = 0, idle = -9, lastMoved = mouse.moved;
    el.addEventListener("click", function () { el.classList.remove("hop"); void el.offsetWidth; el.classList.add("hop"); });
    el.addEventListener("animationend", function (e) { if (e.animationName === "drg-hop") el.classList.remove("hop"); });
    var blink = function () {
      if (!d.hidden) { el.classList.add("blink"); setTimeout(function () { el.classList.remove("blink"); }, 130); }
      setTimeout(blink, 2600 + Math.random() * 3800);
    };
    if (!still) setTimeout(blink, 1800);
    loop(host, function (t) {
      var r = el.getBoundingClientRect();
      if (!r.width) return;
      if (mouse.moved !== lastMoved) { lastMoved = mouse.moved; idle = t; }
      var awake = t - idle < 4;
      eyes.forEach(function (e) {
        var b = e.ew.getBoundingClientRect(), dx = mouse.x - (b.left + b.width / 2), dy = mouse.y - (b.top + b.height / 2);
        var l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / 200);
        var tx = awake ? (dx / l) * e.reach * k : e.rest[0], ty = awake ? (dy / l) * e.reach * k : e.rest[1];
        e.cur[0] += (tx - e.cur[0]) * 0.2; e.cur[1] += (ty - e.cur[1]) * 0.2;
        var tr = "translate(" + e.cur[0].toFixed(1) + " " + e.cur[1].toFixed(1) + ")";
        if (tr !== e.shown) { e.shown = tr; e.pu.setAttribute("transform", tr); }
      });
      var want = awake ? clamp((mouse.x - (r.left + r.width / 2)) / w.innerWidth, -0.5, 0.5) * 14 : 0;
      lean += (want - lean) * 0.06;
      var rot = lean.toFixed(1) + "deg";
      if (rot !== host.dataset.rot) { host.dataset.rot = rot; host.style.rotate = rot; }
    });
  }

  /* ---------- magnetic buttons ---------- */
  function magnets() {
    d.querySelectorAll(".btn,.btn-ghost,.probe button,.nav a,.bar-r .soc,.lang-d summary,.cue").forEach(function (el) {
      el.classList.add("mag");
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        el.classList.add("on");
        el.style.translate = ((e.clientX - r.left - r.width / 2) * 0.3).toFixed(1) + "px " + ((e.clientY - r.top - r.height / 2) * 0.4).toFixed(1) + "px";
      });
      el.addEventListener("pointerleave", function () { el.classList.remove("on"); el.style.translate = ""; });
    });
  }

  /* ---------- smooth scroll ---------- */
  var scrollers = [];
  function smooth() {
    var target = w.scrollY, cur = w.scrollY, running = false, mine = false;
    var max = function () { return root.scrollHeight - w.innerHeight; };
    var step = function () {
      cur += (target - cur) * 0.1;
      if (Math.abs(target - cur) < 0.5) { cur = target; running = false; }
      mine = true; w.scrollTo({ top: cur, behavior: "instant" });
      if (running) w.requestAnimationFrame(step);
    };
    var go = function () { if (!running) { running = true; w.requestAnimationFrame(step); } };
    var scrollable = function (el) {
      for (; el && el !== d.body && el !== root; el = el.parentElement) {
        var s = w.getComputedStyle(el);
        if (/(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1) return true;
      }
      return false;
    };
    w.addEventListener("wheel", function (e) {
      if (e.ctrlKey || e.defaultPrevented || scrollable(e.target) || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      if (!running) cur = target = w.scrollY;
      target = clamp(target + e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? w.innerHeight : 1), 0, max());
      go();
    }, { passive: false });
    w.addEventListener("scroll", function () { if (mine) { mine = false; return; } if (!running) cur = target = w.scrollY; }, { passive: true });
    d.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
      var id = decodeURIComponent(a.getAttribute("href").slice(1)), el = id && d.getElementById(id);
      if (!el) return;
      e.preventDefault();
      cur = w.scrollY; target = clamp(el.getBoundingClientRect().top + w.scrollY - 72, 0, max());
      history.pushState(null, "", "#" + id);
      go();
    });
  }

  /* ---------- kinetic type ---------- */
  function split(el) {
    var k = 0;
    var walk = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var parts = n.nodeValue.split(/(\s+)/), frag = d.createDocumentFragment();
          parts.forEach(function (s) {
            if (!s) return;
            if (/^\s+$/.test(s)) { frag.appendChild(d.createTextNode(s)); return; }
            var o = d.createElement("span"), i = d.createElement("span");
            o.className = "kw"; i.className = "ki"; i.style.setProperty("--k", String(k++)); i.textContent = s;
            o.appendChild(i); frag.appendChild(o);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1 && !/^(SVG|svg|BR)$/.test(n.nodeName)) walk(n);
      });
    };
    walk(el);
    el.classList.add("kt");
  }
  function kinetic() {
    if (!fine) return; /* phones and tablets: headings are there from the first paint */
    var els = d.querySelectorAll(".hero-copy h1,.g-hero h1,main h1,.sec.judges h1,main h2,.sec h2,.ch-t h2");
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    els.forEach(function (el) { if (el.closest(".tour")) return; split(el); if (still) el.classList.add("in"); else io.observe(el); });
  }

  /* ---------- stamps ---------- */
  function stamps() {
    var slam = function (s) {
      s.classList.remove("slam"); void s.offsetWidth; s.classList.add("slam");
      var card = s.closest(".photo,.verdict,.rc-band,.ch-in,article,li") || s.parentElement;
      if (card) { card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake"); }
    };
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { slam(e.target); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -15% 0px" });
    d.querySelectorAll("main .stamp,.hero .stamp,#story .stamp").forEach(function (s) {
      s.classList.add("pre"); io.observe(s);
      s.addEventListener("click", function () { slam(s); });
    });
  }

  /* ---------- counters ---------- */
  function counters() {
    var NUM = /^(\$?)(\d[\d,]*(?:\.\d+)?)(%?)$/;
    var run = function (el, pre, end, dec, suf) {
      var t0 = performance.now(), dur = 1400;
      var fmt = function (v) { return pre + v.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf; };
      var f = function (t) {
        var k = Math.min(1, (t - t0) / dur), e = k === 1 ? 1 : 1 - Math.pow(2, -10 * k);
        el.textContent = fmt(end * e);
        if (k < 1) w.requestAnimationFrame(f);
      };
      w.requestAnimationFrame(f);
    };
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); var m = e.target._fx; run(e.target, m[0], m[1], m[2], m[3]); } });
    });
    d.querySelectorAll(".alpha b,.j-money b,.bandbar b,main b,.sec b").forEach(function (el) {
      if (el.children.length || el._fx) return;
      var txt = el.textContent.trim(), m = NUM.exec(txt);
      if (!m) return;
      var end = parseFloat(m[2].replace(/,/g, "")), dec = (m[2].split(".")[1] || "").length;
      if (!isFinite(end) || end === 0 || (end > 1900 && end < 2100 && !dec && m[2].indexOf(",") < 0)) return; /* leave zeros and years alone */
      el._fx = [m[1], end, dec, m[3]];
      el.style.fontVariantNumeric = "tabular-nums";
      if (!still) io.observe(el); /* the real number stays on screen until its count-up starts */
    });
  }

  /* ---------- scroll-linked: hero camera, chapters, lean ---------- */
  function scrolly() {
    var chs = Array.prototype.slice.call(d.querySelectorAll("#story .ch"));
    var lastY = w.scrollY, lean = 0, queued = false;
    var upd = function () {
      queued = false;
      var y = w.scrollY, h = w.innerHeight;
      root.style.setProperty("--hp", clamp(y / h, 0, 1).toFixed(3));
      chs.forEach(function (el) {
        var r = el.getBoundingClientRect();
        var p = clamp(1 - Math.abs(r.top + Math.min(r.height, h) / 2 - h / 2) / (h * 0.75), 0, 1);
        el.style.setProperty("--p", p.toFixed(3));
      });
    };
    /* the heading lean runs only while the page moves, and sleeps once it settles (no page-wide style write every frame) */
    var ticking = false, shown = "";
    var tick = function () {
      var y = w.scrollY, v = y - lastY; lastY = y;
      lean += (clamp(v * 0.06, -3, 3) - lean) * 0.12;
      if (Math.abs(lean) < 0.01 && v === 0) { lean = 0; ticking = false; }
      var s = lean.toFixed(2) + "deg";
      if (s !== shown) { shown = s; root.style.setProperty("--lean", s); }
      if (ticking) w.requestAnimationFrame(tick);
    };
    w.addEventListener("scroll", function () {
      if (!queued) { queued = true; w.requestAnimationFrame(upd); }
      if (fine && !still && !ticking) { ticking = true; w.requestAnimationFrame(tick); }
    }, { passive: true });
    w.addEventListener("resize", upd);
    upd();
  }

  /* ---------- swipe hints: a box wider than the screen says so, and fades at the edge until you reach the end ---------- */
  function swipes() {
    d.querySelectorAll(".fxwrap,.scroll").forEach(function (el) {
      var upd = function () {
        var can = el.scrollWidth > el.clientWidth + 4;
        el.classList.toggle("can-scroll", can);
        el.classList.toggle("at-end", !can || el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
      };
      el.addEventListener("scroll", upd, { passive: true });
      w.addEventListener("resize", upd);
      if (el.closest("details")) el.closest("details").addEventListener("toggle", upd);
      upd();
    });
  }

  var start = function () {
    liquid(d.querySelector(".hero,.g-hero") || d.body);
    var globe = d.querySelector(".globe");
    if (globe) dragon(globe);
    kinetic();
    counters();
    stamps();
    scrolly();
    swipes();
    if (fine && !still) { magnets(); smooth(); }
  };
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", start); else start();
})();
