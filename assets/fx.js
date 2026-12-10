/*
 * Fiangshi motion layer: the site's one self-hosted script, loaded on the home page, /graphs and /judges only
 * (CSP script-src 'self'). No library, no network request, no cookie, no storage. Every page works without it:
 * checks, receipts and every other page run no script at all.
 *
 *   census planet   the audited payees as points on a WebGL sphere, coloured by band; drag to spin, click to pulse
 *   liquid field    a WebGL ink field behind the hero that swirls where the cursor moves
 *   cursor          a following ring that grows over anything clickable; buttons pull toward the pointer
 *   smooth scroll   wheel input eased with inertia; anchor links glide
 *   kinetic type    headings rise word by word and lean with scroll speed
 *   chapters        the "how a check works" chapters come into focus as they cross the middle of the screen
 *   stamps          verdict stamps slam down and shake their card
 *
 * Reduced motion: one still frame, no cursor, no smoothing, type and stamps shown at once.
 * Touch: no cursor, no magnet, no smoothing; the planet still spins with a drag.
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
    host.insertBefore(c, host.firstChild);
    host.classList.add("fx-liquid-on");
    var trail = new Float32Array(24), head = 0, last = 0;
    loop(host, function (t) {
      fit(c, g, 0.5);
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

  /* ---------- census planet ---------- */
  var PLANET_VS = [
    "attribute vec3 p;attribute float b;uniform mat3 M;uniform float S,T;uniform vec4 W;",
    "varying vec3 c;varying float a;",
    "void main(){vec3 q=p;float wave=0.;",
    "if(W.w>=0.){float dd=distance(normalize(p),W.xyz);wave=exp(-pow((dd-W.w*1.7)*5.,2.))*exp(-W.w*1.1);}",
    "q*=1.+wave*.22+(b>2.5?0.:.012*sin(T*1.7+p.y*11.+p.x*7.));",
    "q=M*q;float z=3.4+q.z;",
    "gl_Position=vec4(q.xy*2.3,0.,z);",
    "gl_PointSize=S*(1.+wave*2.2)*(b>2.5?.55:b>1.5?1.35:1.)/z;",
    "c=b<.5?vec3(.435,.89,.706):b<1.5?vec3(.557,.639,.784):b<2.5?vec3(1.,.302,.239):vec3(.851,.71,.431);",
    "c=mix(c,vec3(1.,.93,.8),wave*.8);",
    "a=mix(1.,.16,smoothstep(-.35,.7,q.z))*(b>2.5?.7:1.);}"
  ].join("\n");
  var PLANET_FS = [
    "precision mediump float;varying vec3 c;varying float a;",
    "void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;",
    "float g=1.-smoothstep(0.,.5,r);float k=1.-smoothstep(0.,.16,r);vec3 col=c*(g*g*.7+k*1.4)*a;",
    "gl_FragColor=vec4(col,max(col.r,max(col.g,col.b)));}"
  ].join("\n");

  function bandCounts() {
    var out = [0, 0, 0], names = ["ALLOW", "REVIEW", "BLOCK"];
    d.querySelectorAll(".bandbar li").forEach(function (li) {
      var i = names.indexOf(li.className.trim()), b = li.querySelector("b");
      if (i >= 0 && b) out[i] = parseInt(b.textContent.replace(/[^0-9]/g, ""), 10) || 0;
    });
    return out;
  }

  function planet(host) {
    var counts = bandCounts(), N = counts[0] + counts[1] + counts[2];
    if (!N) return;
    var c = d.createElement("canvas"); c.className = "fx-planet"; c.setAttribute("aria-hidden", "true");
    var g = c.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true });
    if (!g) return;
    var p = program(g, PLANET_VS, PLANET_FS);
    if (!p) return;
    /* bands shuffled over a Fibonacci sphere with a fixed seed, so every visit draws the same planet */
    var bands = [], i, seed = 402;
    for (i = 0; i < 3; i++) for (var j = 0; j < counts[i]; j++) bands.push(i);
    var rnd = function () { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    for (i = bands.length - 1; i > 0; i--) { var k = Math.floor(rnd() * (i + 1)), tmp = bands[i]; bands[i] = bands[k]; bands[k] = tmp; }
    var RING = 260, total = N + RING, data = new Float32Array(total * 4);
    for (i = 0; i < N; i++) {
      var y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), th = i * 2.399963, s = 1 + (rnd() - 0.5) * 0.03;
      data.set([Math.cos(th) * r * s, y * s, Math.sin(th) * r * s, bands[i]], i * 4);
    }
    for (i = 0; i < RING; i++) {
      var an = (i / RING) * Math.PI * 2, rr = 1.28 + (rnd() - 0.5) * 0.04;
      data.set([Math.cos(an) * rr, (rnd() - 0.5) * 0.02, Math.sin(an) * rr, 3], (N + i) * 4);
    }
    g.useProgram(p);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW);
    var lp = g.getAttribLocation(p, "p"), lb = g.getAttribLocation(p, "b");
    g.enableVertexAttribArray(lp); g.vertexAttribPointer(lp, 3, g.FLOAT, false, 16, 0);
    g.enableVertexAttribArray(lb); g.vertexAttribPointer(lb, 1, g.FLOAT, false, 16, 12);
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE);
    var uM = g.getUniformLocation(p, "M"), uS = g.getUniformLocation(p, "S"), uT = g.getUniformLocation(p, "T"), uW = g.getUniformLocation(p, "W");
    host.appendChild(c);
    host.classList.add("fx-planet-on");

    var yaw = 0.6, pitch = 0.32, vyaw = 0, drag = null, pulse = [0, 0, -1, -1], lastT = 0, M = new Float32Array(9);
    var mat = function () {
      var cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
      /* M = Rx(pitch) * Ry(yaw), column-major */
      M[0] = cy; M[1] = sx * sy; M[2] = -cx * sy;
      M[3] = 0; M[4] = cx; M[5] = sx;
      M[6] = sy; M[7] = -sx * cy; M[8] = cx * cy;
    };
    c.addEventListener("pointerdown", function (e) { drag = { x: e.clientX, y: e.clientY, moved: 0 }; c.setPointerCapture(e.pointerId); vyaw = 0; });
    c.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
      yaw += dx * 0.008; vyaw = dx * 0.008; pitch = clamp(pitch + dy * 0.005, -0.9, 0.9);
      if (still) draw(lastT);
    });
    c.addEventListener("pointerup", function (e) {
      if (drag && drag.moved < 5) {
        /* a click: send a pulse out from the point under the cursor (front of the sphere), in object space */
        var rc = c.getBoundingClientRect(), vx = ((e.clientX - rc.left) / rc.width - 0.5) * 2 * 1.25, vy = -((e.clientY - rc.top) / rc.height - 0.5) * 2 * 1.25;
        var l = vx * vx + vy * vy; if (l > 1) { vx /= Math.sqrt(l); vy /= Math.sqrt(l); l = 1; }
        var vz = -Math.sqrt(1 - l); mat();
        pulse = [M[0] * vx + M[1] * vy + M[2] * vz, M[3] * vx + M[4] * vy + M[5] * vz, M[6] * vx + M[7] * vy + M[8] * vz, 0];
        host.classList.remove("ping"); void host.offsetWidth; host.classList.add("ping");
      }
      drag = null;
    });
    var draw = function (t) {
      var dt = Math.min(0.05, t - lastT || 0.016); lastT = t;
      fit(c, g, 1);
      if (!drag && !still) {
        yaw += vyaw + dt * 0.12; vyaw *= 0.94;
        var r = host.getBoundingClientRect(), ty = 0.32 + clamp((mouse.y - (r.top + r.height / 2)) / w.innerHeight, -0.5, 0.5) * 0.5;
        pitch += (ty - pitch) * 0.04;
      }
      if (pulse[3] >= 0) { pulse[3] += dt; if (pulse[3] > 2.2) pulse[3] = -1; }
      mat();
      g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
      g.uniformMatrix3fv(uM, false, M); g.uniform1f(uS, c.width * 0.085); g.uniform1f(uT, t); g.uniform4fv(uW, pulse);
      g.drawArrays(g.POINTS, 0, total);
    };
    loop(host, draw);
  }

  /* ---------- cursor and magnets ---------- */
  function cursor() {
    var dot = d.createElement("div"), ring = d.createElement("div");
    dot.className = "fx-dot"; ring.className = "fx-ring";
    dot.setAttribute("aria-hidden", "true"); ring.setAttribute("aria-hidden", "true");
    d.body.appendChild(ring); d.body.appendChild(dot);
    root.classList.add("fx-cursor");
    var rx = mouse.x, ry = mouse.y, seen = false;
    w.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse" && !seen) { seen = true; root.classList.add("fx-cursor-on"); } }, { passive: true });
    d.addEventListener("pointerover", function (e) {
      var t = e.target, el = t.closest ? t : t.parentElement;
      var txt = el && el.closest("input,textarea,select,pre,code");
      var hot = el && el.closest("a,button,summary,label,[role=button]");
      var cv = el && el.closest(".fx-planet");
      ring.classList.toggle("txt", !!txt); dot.classList.toggle("txt", !!txt);
      ring.classList.toggle("hot", !!hot && !txt);
      ring.classList.toggle("drag", !!cv);
    });
    d.addEventListener("pointerdown", function () { ring.classList.add("down"); });
    d.addEventListener("pointerup", function () { ring.classList.remove("down"); });
    d.addEventListener("pointerleave", function () { root.classList.remove("fx-cursor-on"); seen = false; });
    (function frame() {
      rx += (mouse.x - rx) * 0.2; ry += (mouse.y - ry) * 0.2;
      dot.style.transform = "translate3d(" + mouse.x + "px," + mouse.y + "px,0)";
      ring.style.transform = "translate3d(" + rx.toFixed(1) + "px," + ry.toFixed(1) + "px,0)";
      w.requestAnimationFrame(frame);
    })();
  }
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
    var els = d.querySelectorAll(".hero-copy h1,.g-hero h1,main h2,.sec h2,.ch-t h2");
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
    var tick = function () {
      var y = w.scrollY, v = y - lastY; lastY = y;
      lean += (clamp(v * 0.06, -3, 3) - lean) * 0.12;
      root.style.setProperty("--lean", lean.toFixed(2) + "deg");
      w.requestAnimationFrame(tick);
    };
    w.addEventListener("scroll", function () { if (!queued) { queued = true; w.requestAnimationFrame(upd); } }, { passive: true });
    w.addEventListener("resize", upd);
    upd();
    if (!still) tick();
  }

  var start = function () {
    var hero = d.querySelector(".hero,.g-hero");
    if (hero) liquid(hero);
    var globe = d.querySelector(".globe");
    if (globe) planet(globe);
    kinetic();
    stamps();
    scrolly();
    if (fine && !still) { cursor(); magnets(); smooth(); }
  };
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", start); else start();
})();
