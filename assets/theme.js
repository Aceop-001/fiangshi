/* Fiangshi colour themes: Night (default), Day, Blue Moon, Red Velvet.
   Loaded in <head> without defer, so the saved theme is on <html> before the first paint (no flash).
   It stores one word in localStorage under "fiangshi-theme" and nothing else; no network. Without it the page is Night.
   The switch is a small sky: two bodies on a rotor. A press turns the rotor half a circle, so the current theme sets
   below the horizon and the next one rises; then the body that went down is repainted as the one after that. */
(function () {
  var d = document.documentElement, KEY = "fiangshi-theme", ALL = ["night", "day", "moon", "velvet"];
  var t = null;
  try { t = localStorage.getItem(KEY); } catch (e) {}
  if (ALL.indexOf(t) < 0) t = "night";
  d.setAttribute("data-theme", t);

  var next = function (x) { return ALL[(ALL.indexOf(x) + 1) % ALL.length]; };

  function paintMeta() {
    var m = document.querySelector('meta[name="theme-color"]');
    var bg = getComputedStyle(d).getPropertyValue("--bg").trim();
    if (m && bg) m.setAttribute("content", bg);
  }
  function apply(x) {
    d.setAttribute("data-theme", x);
    try { localStorage.setItem(KEY, x); } catch (e) {}
    paintMeta();
  }
  function spread(btn, x) {
    var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!document.startViewTransition || still) {
      d.classList.add("thm-fade");
      apply(x);
      setTimeout(function () { d.classList.remove("thm-fade"); }, 520);
      return;
    }
    // the new theme spreads out from the horizon of the sky button
    var r = btn.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height;
    var R = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
    var vt = document.startViewTransition(function () { apply(x); });
    vt.ready.then(function () {
      d.animate({ clipPath: ["circle(0px at " + cx + "px " + cy + "px)", "circle(" + R + "px at " + cx + "px " + cy + "px)"] },
        { duration: 750, easing: "cubic-bezier(.23,1,.32,1)", delay: 120, fill: "both", pseudoElement: "::view-transition-new(root)" });
    });
  }

  function wire(btn) {
    var labels = (btn.getAttribute("data-theme-labels") || "").split("|");
    var say = btn.getAttribute("data-theme-say") || "Theme";
    var a = btn.querySelector(".sky-a"), b = btn.querySelector(".sky-b");
    var turns = 0; // half turns so far; even: a is up, odd: b is up
    var label = function (x) { return labels[ALL.indexOf(x)] || x; };
    function name(cur) {
      var s = say + ": " + label(cur) + " → " + label(next(cur));
      btn.setAttribute("aria-label", s);
      btn.title = s;
    }
    var cur0 = d.getAttribute("data-theme");
    a.setAttribute("data-t", cur0);
    b.setAttribute("data-t", next(cur0));
    name(cur0);
    btn.hidden = false;
    var busy = false, now = cur0;
    btn.addEventListener("click", function () {
      if (busy) return; // one turn at a time keeps the sky and the page in step
      busy = true;
      setTimeout(function () { busy = false; }, 900);
      // the switch keeps its own state: on a slow device the page may repaint a beat after the press
      var to = next(now);
      now = to;
      var up = turns % 2 ? b : a, down = turns % 2 ? a : b;
      down.setAttribute("data-t", to); // the body below the horizon is the one about to rise
      turns++;
      var mine = turns;
      btn.style.setProperty("--rot", (-180 * turns) + "deg");
      spread(btn, to);
      name(to);
      // once the old body is below the horizon, repaint it as the theme after this one
      setTimeout(function () { if (turns === mine) up.setAttribute("data-t", next(to)); }, 1050);
    });
  }
  function init() {
    var bs = document.querySelectorAll(".sky");
    for (var i = 0; i < bs.length; i++) wire(bs[i]);
    paintMeta();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
