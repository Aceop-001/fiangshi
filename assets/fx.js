/*
 * Fiangshi motion layer: the site's one self-hosted script, loaded * on every page (CSP script-src 'self'). No library, no network request, no cookie, no storage. Every page reads and works the same without it.
 *
 *   census dragon   the audited payees as the scales of a WebGL dragon, coloured by band; it follows the cursor, a click makes it roar
 *   liquid field    a WebGL ink field behind the hero (or behind the whole page) that swirls where the cursor moves
 *   counters        stat numbers count up when they come into view
 *   magnets         buttons and nav links pull toward the pointer (the cursor itself is the system one)
 *   smooth scroll   wheel input eased with inertia; anchor links glide
 *   kinetic type    headings rise word by word and lean with scroll speed
 *   chapters        the "how a check works" chapters come into focus as they cross the middle of the screen
 *   stamps          verdict stamps slam down and shake their card
 *
 * Reduced motion: one still frame, no smoothing, type, numbers and stamps shown at once.
 * Touch: no magnet, no smoothing; a tap still makes the dragon roar.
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

  /* ---------- glowing point shader (dragon) ---------- */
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

  /* ---------- census dragon ---------- */
  /* An original long-bodied guardian drawn as points. Its 1,923 scales are the audited payees, coloured by band
     (green ALLOW, slate REVIEW, red BLOCK); gold ridge, horns and mane, ivory whiskers. It swims in a slow figure
     eight, circles the cursor when one is over it, and a click makes it roar: the jaw opens, embers fly and a
     wave of light runs down the body. Points are placed on the CPU every frame (about 3,300), drawn additively. */
  var DRAGON_VS = [
    "attribute vec3 p;attribute vec2 k;uniform float S,A;",
    "varying vec3 c;varying float a;",
    "void main(){float z=3.4+p.z;",
    "gl_Position=vec4(p.x*3.5*A,p.y*3.5,0.,z);",
    "float b=k.x;",
    "c=b<.5?vec3(.435,.89,.706):b<1.5?vec3(.557,.639,.784):b<2.5?vec3(1.,.302,.239):b<3.5?vec3(.95,.74,.38):b<4.5?vec3(.96,.94,.88):b<5.5?vec3(1.,.62,.22):vec3(1.,.45,.12);",
    "float sz=b<2.5?.62:b<3.5?.95:b<4.5?.5:b<5.5?3.2:1.6;",
    "gl_PointSize=S*sz*k.y/z;",
    "c*=k.y;",
    "a=mix(1.,.28,smoothstep(-.6,.8,p.z));}"
  ].join("\n");

  function dragon(host) {
    var counts = bandCounts(), N = counts[0] + counts[1] + counts[2];
    if (!N) return;
    var c = d.createElement("canvas"); c.className = "fx-dragon"; c.setAttribute("aria-hidden", "true");
    var g = c.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true });
    if (!g) return;
    var p = program(g, DRAGON_VS, PLANET_FS);
    if (!p) return;
    var seed = 402, i, j;
    var rnd = function () { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    /* body scales: one per payee, shuffled bands, spread along the body (denser where it is thick) and around it */
    var bands = [];
    for (i = 0; i < 3; i++) for (j = 0; j < counts[i]; j++) bands.push(i);
    for (i = bands.length - 1; i > 0; i--) { var q = Math.floor(rnd() * (i + 1)), tmp = bands[i]; bands[i] = bands[q]; bands[q] = tmp; }
    var scaleS = new Float32Array(N), scaleA = new Float32Array(N);
    for (i = 0; i < N; i++) { scaleS[i] = 0.05 + 0.95 * Math.pow((i + rnd()) / N, 1.25); scaleA[i] = i * 2.399963; }
    var RIDGE = 80, RIDGE_PTS = 5, HEAD = 260, JAW = 90, HORN = 34, WHISK = 46, MANE = 170, LEG = 30, TAIL = 90, FIRE = 90;
    var total = N + RIDGE * RIDGE_PTS + HEAD + JAW + HORN * 2 + WHISK * 2 + 2 + MANE + LEG * 4 + TAIL + FIRE;
    var pos = new Float32Array(total * 3), kind = new Float32Array(total * 2);
    /* fixed random offsets for the head, mane and tail, so the shape does not boil */
    var R = new Float32Array(total * 3);
    for (i = 0; i < R.length; i++) R[i] = rnd();
    var fire = [];
    for (i = 0; i < FIRE; i++) fire.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0 });

    g.useProgram(p);
    var bp = g.createBuffer(), bk = g.createBuffer();
    var lp = g.getAttribLocation(p, "p"), lk = g.getAttribLocation(p, "k");
    g.bindBuffer(g.ARRAY_BUFFER, bp); g.bufferData(g.ARRAY_BUFFER, pos.byteLength, g.DYNAMIC_DRAW);
    g.enableVertexAttribArray(lp); g.vertexAttribPointer(lp, 3, g.FLOAT, false, 0, 0);
    g.bindBuffer(g.ARRAY_BUFFER, bk); g.bufferData(g.ARRAY_BUFFER, kind.byteLength, g.DYNAMIC_DRAW);
    g.enableVertexAttribArray(lk); g.vertexAttribPointer(lk, 2, g.FLOAT, false, 0, 0);
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE);
    var uS = g.getUniformLocation(p, "S"), uA = g.getUniformLocation(p, "A");
    host.appendChild(c);
    host.classList.add("fx-dragon-on");

    /* the head leaves a trail; the body is that trail resampled by arc length, so it follows the head exactly */
    var LEN = 2.2, STEP = 0.01, MAXH = Math.ceil(LEN / STEP) + 8;
    var hist = [], head = [0.6, 0.1, 0], clock = 0, roar = -1, lastT = 0, hover = 0;
    var target = function (tt) {
      var lx = 0.62 * Math.sin(tt * 0.37), ly = 0.32 * Math.sin(tt * 0.74 + 0.6), lz = 0.5 * Math.cos(tt * 0.37);
      if (hover > 0.01) {
        var rc = c.getBoundingClientRect(), A = rc.width ? rc.height / rc.width : 1;
        var mx = clamp(((mouse.x - rc.left) / rc.width - 0.5) * 2 * 0.97 / A, -0.95, 0.95), my = clamp(-((mouse.y - rc.top) / rc.height - 0.5) * 2 * 0.97, -0.6, 0.6);
        var ox = mx + 0.32 * Math.cos(tt * 1.3), oy = my + 0.22 * Math.sin(tt * 1.3), oz = 0.3 * Math.sin(tt * 1.3);
        lx += (ox - lx) * hover; ly += (oy - ly) * hover; lz += (oz - lz) * hover;
      }
      return [lx, ly, lz];
    };
    var advance = function (dt) {
      clock += dt;
      var tg = target(clock), f = Math.min(1, dt * 1.7);
      head[0] += (tg[0] - head[0]) * f; head[1] += (tg[1] - head[1]) * f; head[2] += (tg[2] - head[2]) * f;
      var l = hist[0];
      if (!l || Math.hypot(head[0] - l[0], head[1] - l[1], head[2] - l[2]) >= STEP) {
        hist.unshift([head[0], head[1], head[2]]);
        if (hist.length > MAXH) hist.length = MAXH;
      }
    };
    for (i = 0; i < 900; i++) advance(1 / 60);
    /* spine sample at arc length s (0 = head, 1 = tail tip) */
    var sp = [0, 0, 0];
    var spine = function (s) {
      var x = s * LEN / STEP, n = Math.floor(x), fr = x - n, a = hist[Math.min(n, hist.length - 1)], b = hist[Math.min(n + 1, hist.length - 1)];
      sp[0] = a[0] + (b[0] - a[0]) * fr; sp[1] = a[1] + (b[1] - a[1]) * fr; sp[2] = a[2] + (b[2] - a[2]) * fr;
      return sp;
    };
    /* frame at s: T along the body (head to tail), U local up, V side */
    var fr = { o: [0, 0, 0], T: [0, 0, 0], U: [0, 0, 0], V: [0, 0, 0] };
    var frame = function (s) {
      var a = spine(Math.max(0, s - 0.01)).slice(), b = spine(Math.min(1, s + 0.01)).slice(), o = spine(s);
      fr.o[0] = o[0]; fr.o[1] = o[1]; fr.o[2] = o[2];
      var tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2], tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;
      var ux = -ty * tx, uy = 1 - ty * ty, uz = -ty * tz, ul = Math.hypot(ux, uy, uz) || 1;
      ux /= ul; uy /= ul; uz /= ul;
      fr.T[0] = tx; fr.T[1] = ty; fr.T[2] = tz; fr.U[0] = ux; fr.U[1] = uy; fr.U[2] = uz;
      fr.V[0] = ty * uz - tz * uy; fr.V[1] = tz * ux - tx * uz; fr.V[2] = tx * uy - ty * ux;
      return fr;
    };
    var radius = function (s) { return 0.1 * Math.min(1, s / 0.07 + 0.55) * Math.pow(1 - s, 0.85) + 0.006; };
    var n = 0;
    var put = function (x, y, z, kd, br) { pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z; kind[n * 2] = kd; kind[n * 2 + 1] = br; n++; };
    /* point in a frame: along T (a), U (u), V (v) */
    var at = function (F, a, u, v, kd, br) {
      put(F.o[0] + F.T[0] * a + F.U[0] * u + F.V[0] * v, F.o[1] + F.T[1] * a + F.U[1] * u + F.V[1] * v, F.o[2] + F.T[2] * a + F.U[2] * u + F.V[2] * v, kd, br);
    };

    var draw = function (t) {
      var dt = Math.min(0.05, t - lastT || 0.016); lastT = t;
      var rc = c.getBoundingClientRect(), inside = mouse.x > rc.left && mouse.x < rc.right && mouse.y > rc.top && mouse.y < rc.bottom;
      hover += ((inside && fine ? 0.6 : 0) - hover) * Math.min(1, dt * 1.5);
      if (!still) advance(dt);
      if (roar >= 0) { roar += dt; if (roar > 2.4) roar = -1; }
      var jaw = roar >= 0 ? Math.sin(Math.min(1, roar / 0.25) * Math.PI / 2) * (roar < 1.4 ? 1 : Math.max(0, 1 - (roar - 1.4) / 0.4)) : 0;
      var wave = roar >= 0 ? roar * 0.75 : -9;
      n = 0;
      /* body */
      for (i = 0; i < N; i++) {
        var s = scaleS[i], F = frame(s), r = radius(s), an = scaleA[i] + s * 3;
        var lift = 1 + 0.08 * Math.sin(s * 60 - clock * 5 + an);
        var gl = 0.75 + 0.35 * Math.max(0, Math.sin(an)) + 1.6 * Math.exp(-Math.pow((s - wave) * 9, 2));
        at(F, 0, Math.sin(an) * r * lift, Math.cos(an) * r * lift, bands[i], gl);
      }
      /* dorsal ridge: gold spikes along the back */
      for (i = 0; i < RIDGE; i++) {
        var s2 = 0.07 + (i / RIDGE) * 0.86, F2 = frame(s2), r2 = radius(s2), h = r2 * (1.1 + 0.25 * Math.sin(i * 1.7)), sw = 0.02 * Math.sin(clock * 3 + i * 0.5);
        for (j = 0; j < RIDGE_PTS; j++) at(F2, (j / RIDGE_PTS) * 0.018, r2 + (j / (RIDGE_PTS - 1)) * h, sw * j / RIDGE_PTS, 3, 1 - j * 0.12 + 1.2 * Math.exp(-Math.pow((s2 - wave) * 9, 2)));
      }
      /* head frame: forward = -T at the neck */
      var H = frame(0), fx = -H.T[0], fy = -H.T[1], fz = -H.T[2], o = H.o;
      var hp = function (a, u, v, kd, br) { a *= 1.3; u *= 1.3; v *= 1.3; put(o[0] + fx * a + H.U[0] * u + H.V[0] * v, o[1] + fy * a + H.U[1] * u + H.V[1] * v, o[2] + fz * a + H.U[2] * u + H.V[2] * v, kd, br); };
      var base = N + RIDGE * RIDGE_PTS;
      /* skull and snout: an ellipsoid that tapers toward the nose */
      for (i = 0; i < HEAD; i++) {
        var ra = R[(base + i) * 3], rb = R[(base + i) * 3 + 1], rcn = R[(base + i) * 3 + 2];
        var aa = -0.04 + ra * 0.32, tap = 1 - 0.55 * clamp((aa - 0.04) / 0.24, 0, 1), th2 = rb * Math.PI * 2;
        var uu = Math.sin(th2) * 0.07 * tap, vv = Math.cos(th2) * 0.08 * tap;
        if (uu < 0) uu *= 0.5;
        hp(aa, uu + 0.01, vv, rcn < 0.2 ? 3 : rcn < 0.6 ? 2 : 4, 0.8 + rcn * 0.4);
      }
      /* lower jaw, hinged at the back of the head */
      var ja = 0.08 + jaw * 0.5;
      for (i = 0; i < JAW; i++) {
        var rj = R[(base + HEAD + i) * 3], rj2 = R[(base + HEAD + i) * 3 + 1];
        var la = rj * 0.26, lu = -0.02 - 0.012 * Math.sin(rj2 * Math.PI), lv = (rj2 - 0.5) * 0.12 * (1 - rj * 0.5);
        hp(la * Math.cos(ja) - lu * Math.sin(ja) - 0.01, -la * Math.sin(ja) + lu * Math.cos(ja) - 0.01, lv, rj2 < 0.3 ? 3 : 4, 0.8);
      }
      /* horns: two antlers sweeping back and up, each with a tine */
      for (var side = -1; side <= 1; side += 2) {
        for (i = 0; i < HORN; i++) {
          var v = i / (HORN - 1);
          if (i < HORN - 8) { var vv2 = v / ((HORN - 8) / (HORN - 1)); hp(0.02 - 0.24 * vv2, 0.07 + 0.17 * vv2 - 0.05 * vv2 * vv2, side * (0.04 + 0.06 * vv2), 3, 1.1 - vv2 * 0.3); }
          else { var tv = (i - (HORN - 8)) / 7; hp(-0.1 - 0.02 * tv, 0.16 + 0.08 * tv, side * (0.075 + 0.02 * tv), 3, 1); }
        }
      }
      /* whiskers: long ivory barbels from the snout, trailing and waving */
      for (side = -1; side <= 1; side += 2) {
        for (i = 0; i < WHISK; i++) {
          var wv = i / (WHISK - 1);
          hp(0.26 - 0.5 * wv, -0.02 - 0.06 * wv + 0.07 * wv * Math.sin(wv * 7 - clock * 3.2 + side), side * (0.035 + 0.22 * wv + 0.04 * Math.sin(wv * 5 - clock * 2.4)), 4, 1 - wv * 0.55);
        }
      }
      /* eyes */
      hp(0.075, 0.06, -0.05, 5, 1.2 + jaw * 0.6); hp(0.075, 0.06, 0.05, 5, 1.2 + jaw * 0.6);
      /* mane: flickering gold tufts behind the head */
      var mb = base + HEAD + JAW + HORN * 2 + WHISK * 2 + 2;
      for (i = 0; i < MANE; i++) {
        var m1 = R[(mb + i) * 3], m2 = R[(mb + i) * 3 + 1], m3 = R[(mb + i) * 3 + 2];
        var sm = m1 * 0.11, FM = frame(sm), rm = radius(sm), am = (m2 - 0.5) * Math.PI * 1.3 + Math.PI / 2;
        var lm = rm * (1.2 + m3 * 1.6) * (0.85 + 0.15 * Math.sin(clock * 6 + i));
        at(FM, 0.04 * m3, Math.sin(am) * lm, Math.cos(am) * lm, m3 < 0.5 ? 3 : 6, 0.55 + 0.5 * (1 - m3));
      }
      /* four legs, three toes each, paddling */
      var legs = [[0.2, -1], [0.22, 1], [0.56, -1], [0.58, 1]];
      for (j = 0; j < 4; j++) {
        var FL = frame(legs[j][0]), sd = legs[j][1], rl = radius(legs[j][0]), sw2 = Math.sin(clock * 2.4 + j * 1.6) * 0.06;
        for (i = 0; i < LEG; i++) {
          var lv2 = i / LEG;
          if (i < 18) { var e = lv2 / 0.6; at(FL, sw2 * e + 0.02 * e, -rl * 0.5 - 0.09 * e, sd * (rl + 0.05 * e), 3, 0.9); }
          else { var toe = (i - 18) % 3, te = Math.floor((i - 18) / 3) / 4; at(FL, sw2 + 0.02 - 0.03 * te + (toe - 1) * 0.02 * te * 2, -rl * 0.5 - 0.09 - 0.03 * te, sd * (rl + 0.05 + (toe - 1) * 0.015 * te), 4, 0.9); }
        }
      }
      /* tail: a flame fan at the tip */
      var tb = mb + MANE + LEG * 4;
      for (i = 0; i < TAIL; i++) {
        var t1 = R[(tb + i) * 3], t2 = R[(tb + i) * 3 + 1], t3 = R[(tb + i) * 3 + 2];
        var st = 0.9 + t1 * 0.1, FT = frame(st), ft = (t2 - 0.5) * 0.24 * (0.4 + t1) * (0.9 + 0.1 * Math.sin(clock * 5 + i));
        at(FT, 0.05 * t3, ft, ft * 0.3, t3 < 0.5 ? 3 : 6, 0.5 + t1 * 0.5);
      }
      /* fire: embers from the mouth while it roars */
      var mx = o[0] + fx * 0.28, my = o[1] + fy * 0.28, mz = o[2] + fz * 0.28;
      for (i = 0; i < FIRE; i++) {
        var fp = fire[i];
        if (fp.life <= 0 && roar >= 0.1 && roar < 1.3 && rnd() < 0.35) {
          var spd = 0.9 + rnd() * 0.8;
          fp.x = mx; fp.y = my; fp.z = mz; fp.life = 0.6 + rnd() * 0.5;
          fp.vx = (fx + (rnd() - 0.5) * 0.5) * spd; fp.vy = (fy + (rnd() - 0.3) * 0.5) * spd; fp.vz = (fz + (rnd() - 0.5) * 0.5) * spd;
        }
        if (fp.life > 0) { fp.life -= dt; fp.x += fp.vx * dt; fp.y += fp.vy * dt; fp.z += fp.vz * dt; fp.vx *= 0.97; fp.vy = fp.vy * 0.97 + dt * 0.4; fp.vz *= 0.97; }
        put(fp.x, fp.y, fp.z, 6, fp.life > 0 ? Math.min(1.4, fp.life * 2.2) : 0);
      }
      fit(c, g, 1);
      g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
      g.bindBuffer(g.ARRAY_BUFFER, bp); g.bufferSubData(g.ARRAY_BUFFER, 0, pos.subarray(0, n * 3));
      g.bindBuffer(g.ARRAY_BUFFER, bk); g.bufferSubData(g.ARRAY_BUFFER, 0, kind.subarray(0, n * 2));
      g.uniform1f(uS, c.height * 0.06); g.uniform1f(uA, c.width ? c.height / c.width : 1);
      g.drawArrays(g.POINTS, 0, n);
    };
    c.addEventListener("click", function () {
      roar = 0;
      host.classList.remove("ping"); void host.offsetWidth; host.classList.add("ping");
      if (still) { roar = 0.6; draw(lastT); roar = -1; }
    });
    loop(host, draw);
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
    liquid(d.querySelector(".hero,.g-hero") || d.body);
    var globe = d.querySelector(".globe");
    if (globe) dragon(globe);
    kinetic();
    counters();
    stamps();
    scrolly();
    if (fine && !still) { magnets(); smooth(); }
  };
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", start); else start();
})();
