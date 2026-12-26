/* The navbar: one bar in the middle of the screen with the logo at its heart.

   - At the very top there is only the logo and the words, standing a little apart. A short scroll pours the
     glass out of the logo to both sides and the words close up into it.
   - Going down the page it folds back into the logo; a small scroll up, the pointer, a tap or the keyboard
     opens it again.
   - The logo is 18 dots that draw an S and its orange full stop. Over a word in the bar the same 18 dots
     draw a small picture of where that word leads. Over the logo itself a swell runs along the S.

   The glass is one drawn outline (a round coin joined to the bar by two soft curves), sprung by one number,
   its half width; the words move only by translate and opacity (site.css). Nothing runs while it rests. */
(() => {
  "use strict";
  const nav = document.querySelector(".nav");
  if (!nav) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cls = nav.classList, logo = nav.querySelector(".nav__logo");

  /* ---- the glass ------------------------------------------------------------ */
  const glass = nav.querySelector(".nav__glass"), edge = nav.querySelector(".nav__edge"), line = edge.querySelector("path");
  const PAD = 24;                                   // room each side for the spring's overshoot (the same in site.css)
  let R = 35, H = 25, FILLET = 22, open = 300, cx = 324, cy = 35, w = 0, v = 0, raf = 0, last = 0;

  // half width w: a plain circle at R; past it a drop on each side, joined to the coin by a curve that
  // touches both; then the bar's straight edge
  const outline = (w) => {
    const n = (a) => a.toFixed(2), at = (x, y) => n(cx + x) + " " + n(cy + y);
    if (w <= R + 0.5) return `M${at(-R, 0)}A${R} ${R} 0 0 1 ${at(R, 0)}A${R} ${R} 0 0 1 ${at(-R, 0)}Z`;
    const f = FILLET, c = w - H, s = R + f, t = H + f;
    const x = Math.min(Math.sqrt(s * s - t * t), (s * s - t * t + c * c) / (2 * c)), y = Math.sqrt(Math.max(0, s * s - x * x));
    const tx = x * R / s, ty = y * R / s;           // where the curve leaves the coin
    const ex = x >= c - 0.01 ? c : null;            // the bar's cap: a half circle, or more of one while it is still a drop
    let px = c, py = H, far = 0;
    const straight = c > Math.sqrt(s * s - t * t);
    if (!straight) { px = c + (x - c) * H / t; py = y * H / t; far = px < c ? 1 : 0; }
    const lx = straight ? x : px, ly = straight ? H : py;
    const cap = (k) => (straight ? `L${at(k * c, k * -H)}` : "") + `A${H} ${H} 0 ${far} 1 ${at(k * px, k * py)}` + (straight ? `L${at(k * lx, k * ly)}` : "");
    return `M${at(-tx, -ty)}A${R} ${R} 0 0 1 ${at(tx, -ty)}A${f} ${f} 0 0 0 ${at(lx, -ly)}${cap(1)}A${f} ${f} 0 0 0 ${at(tx, ty)}` +
      `A${R} ${R} 0 0 1 ${at(-tx, ty)}A${f} ${f} 0 0 0 ${at(-lx, ly)}${cap(-1)}A${f} ${f} 0 0 0 ${at(-tx, -ty)}Z`;
  };
  const draw = () => { const d = outline(w); glass.style.clipPath = `path("${d}")`; line.setAttribute("d", d); };
  const goal = () => (cls.contains("is-top") || cls.contains("is-fold") || cls.contains("is-menu") ? R : open);

  /* ---- the logo's dots ------------------------------------------------------- */
  const PICTURES = {
    s: [[61.0,23.0,2.7],[58.3,17.1,3.7],[52.6,11.3,4.5],[43.4,8.1,5.2],[32.4,9.4,5.8],[22.7,16.6,6.3],[20.3,29.3,6.7],[28.2,40.0,6.9],[41.0,46.0,7.0],[53.7,51.9,6.9],[61.6,62.6,6.7],[59.3,75.3,6.3],[49.8,82.6,5.8],[38.7,83.9,5.2],[29.5,80.8,4.5],[23.7,75.0,3.7],[21.0,69.1,2.7],[79,81,5.6]],
    work: [[29,13,5],[46,13,5],[63,13,5],[80,13,5],[12,30,3.2],[29,30,3.2],[46,30,3.2],[63,30,3.2],[80,30,3.2],[12,47,4.6],[12,63,4.6],[80,47,4.6],[80,63,4.6],[12,80,4.6],[34.7,80,4.6],[57.3,80,4.6],[80,80,4.6],[12,13,6.6]],
    process: [[8,82,3.4],[21,82,3.7],[34,82,4.1],[34,69,4.4],[34,56,4.7],[47,56,5.0],[60,56,5.4],[60,43,5.7],[60,30,6.0],[73,30,6.4],[86,30,6.7],[34,82,4.1],[34,69,4.4],[34,56,4.7],[47,56,5.0],[60,56,5.4],[60,43,5.7],[86,12,7]],
    about: [[46.0,9.0,4.6],[66.0,14.9,4.6],[79.7,30.6,4.6],[82.6,51.3,4.6],[74.0,70.2,4.6],[56.4,81.5,4.6],[35.6,81.5,4.6],[18.0,70.2,4.6],[9.4,51.3,4.6],[12.3,30.6,4.6],[26.0,14.9,4.6],[33,38,5.4],[29,56,3.6],[37,62,4],[46,64.5,4.2],[55,62,4],[63,56,3.6],[59,38,5.8]],
    journey: [[53.7,84.0,6.0],[62.1,80.2,5.8],[67.7,76.5,5.5],[69.7,72.8,5.3],[68.0,69.0,5.1],[63.2,65.2,4.9],[56.1,61.5,4.7],[47.9,57.8,4.4],[40.0,54.0,4.2],[33.6,50.2,4.0],[29.5,46.5,3.8],[28.1,42.8,3.5],[29.5,39.0,3.3],[33.3,35.2,3.1],[38.6,31.5,2.9],[44.6,27.8,2.6],[50.2,24.0,2.4],[50,11,6.4]],
    stack: [[12,62,4.2],[29,71,4.2],[46,80,4.2],[63,71,4.2],[80,62,4.2],[12,45,4.2],[29,54,4.2],[46,63,4.2],[63,54,4.2],[80,45,4.2],[12,28,4.2],[29,37,4.2],[46,46,4.2],[63,37,4.2],[80,28,4.2],[29,19,4.2],[63,19,4.2],[46,10,5.4]],
    archive: [[13,13,6.6],[35,13,6.6],[57,13,6.6],[79,13,6.6],[13,35,6.6],[35,35,6.6],[79,35,6.6],[13,57,6.6],[35,57,6.6],[57,57,6.6],[79,57,6.6],[13,79,6.6],[35,79,6.6],[57,79,6.6],[79,79,6.6],[13,13,6.6],[79,79,6.6],[57,35,8.4]]
  };
  const spots = [...logo.querySelectorAll("circle")];
  const now = PICTURES.s.map((d) => [...d, 0, 0, 0]);          // x, y, r and their speeds
  let want = PICTURES.s, name = "s", since = -1e4, wave = -1e4;
  const show = (next) => {
    if (next === name || !PICTURES[next]) return;
    name = next; want = PICTURES[next]; since = performance.now(); wake();
  };
  const dots = (dt, t) => {
    let still = true;
    now.forEach((d, i) => {
      if (t - since < i * 9) { still = false; return; }        // one after another along the stroke
      const u = (t - wave - i * 26) / 340, swell = u > 0 && u < 1 ? Math.sin(u * Math.PI) * 0.42 : 0;
      if (u < 1) still = false;
      for (let k = 0; k < 3; k++) {
        const to = k === 2 ? want[i][2] * (1 + swell) : want[i][k];
        if (reduced) { d[k] = to; d[k + 3] = 0; continue; }
        d[k + 3] += ((to - d[k]) * 210 - d[k + 3] * 21) * dt; d[k] += d[k + 3] * dt;
        if (Math.abs(to - d[k]) > 0.05 || Math.abs(d[k + 3]) > 0.6) still = false;
      }
    });
    if (still) now.forEach((d, i) => { for (let k = 0; k < 3; k++) { d[k] = want[i][k]; d[k + 3] = 0; } });
    spots.forEach((s, i) => { s.setAttribute("cx", now[i][0].toFixed(2)); s.setAttribute("cy", now[i][1].toFixed(2)); s.setAttribute("r", Math.max(0.1, now[i][2]).toFixed(2)); });
    return still;
  };

  /* ---- one clock for both, only while something moves -------------------------- */
  const tick = (t) => {
    const to = goal(), all = Math.min(0.05, last ? (t - last) / 1000 : 0.016), steps = Math.ceil(all / 0.009), dt = all / steps;
    last = t;
    const [k, c] = to > R ? [150, 19.5] : [210, 29];           // pours out with a little give, folds in without any
    let done = true;
    for (let i = 0; i < steps; i++) { v += ((to - w) * k - v * c) * dt; w = Math.max(R, w + v * dt); }
    if (reduced || (Math.abs(to - w) < 0.2 && Math.abs(v) < 4)) { w = to; v = 0; } else done = false;
    draw();
    let still = true;
    for (let i = 0; i < steps; i++) still = dots(dt, t);
    raf = done && still ? 0 : requestAnimationFrame(tick);
    if (!raf) last = 0;
  };
  function wake() { if (!raf) raf = requestAnimationFrame(tick); }

  const measure = () => {
    const h = nav.offsetHeight, wide = nav.offsetWidth, css = getComputedStyle(nav), full = Math.abs(w - open) < 1;
    R = h / 2; H = parseFloat(css.getPropertyValue("--bar-h")) / 2 || R * 0.7; FILLET = R * 0.63;
    open = wide / 2; cx = open + PAD; cy = R;
    if (full || w < R) w = goal();
    draw(); wake();
  };
  measure();
  new ResizeObserver(measure).observe(nav);                     // also when the fonts arrive
  new MutationObserver(wake).observe(nav, { attributes: true, attributeFilter: ["class"] });

  /* ---- scrolling: apart at the top, poured through the hero, folded going down ---- */
  let lastY = scrollY, run = 0, queued = false, held = false, asked = 0;
  // the work section settles onto a project by itself, a little up or down: only the way the wheel was turned counts
  addEventListener("wheel", (e) => { asked = Math.sign(e.deltaY) || asked; }, { passive: true });
  ["touchstart", "keydown", "pointerdown"].forEach((n) => addEventListener(n, () => { asked = 0; }, { passive: true }));
  const fold = (on) => cls.toggle("is-fold", on);
  const update = () => {
    queued = false;
    const y = scrollY, d = y - lastY;
    lastY = y;
    // Lenis glides the last pixels to the top slowly: the scroll's destination decides, so the bar opens
    // out as the page sets off upward. Two thresholds, so a scroll resting near one never flickers.
    const to = window.lenis ? window.lenis.targetScroll : y;
    if (y <= 8 || (d < 0 && (y < 140 || (to <= 8 && y < innerHeight * 0.5)))) cls.add("is-top");
    else if (y > 32 && to > 32 && (d > 0 || y >= 140)) cls.remove("is-top");
    if (y < innerHeight || cls.contains("is-menu") || held || nav.querySelector(":focus-visible")) { run = 0; fold(false); return; }
    run = (d > 0) === (run > 0) ? run + d : d;                  // the distance travelled one way
    if (run > 12 && asked >= 0) fold(true); else if (run < -24 && asked <= 0) fold(false);
  };
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  cls.toggle("is-top", scrollY <= 32);
  if (scrollY >= innerHeight) fold(true);

  /* ---- the pointer, a tap and the keyboard open it --------------------------------- */
  let leave = 0, touch = false;
  logo.addEventListener("pointerdown", (e) => { touch = e.pointerType !== "mouse"; });
  logo.addEventListener("click", (e) => {
    if (touch && cls.contains("is-fold")) { e.preventDefault(); e.stopImmediatePropagation(); run = 0; fold(false); }
  }, true);
  nav.addEventListener("pointerover", (e) => { if (e.pointerType === "mouse") { clearTimeout(leave); held = true; fold(false); } });
  nav.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(leave);
    leave = setTimeout(() => { held = false; if (scrollY >= innerHeight && !nav.querySelector(":focus-visible")) fold(true); }, 700);
  });
  nav.addEventListener("focusin", () => { if (nav.querySelector(":focus-visible")) fold(false); });

  /* ---- the pictures ------------------------------------------------------------------- */
  let back = 0;
  const rest = () => (cls.contains("is-menu") ? "about" : "s");
  nav.querySelectorAll("[data-dots]").forEach((a) => {
    const on = () => { clearTimeout(back); show(a.dataset.dots); }, off = () => { clearTimeout(back); back = setTimeout(() => show(rest()), 140); };
    a.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") on(); });
    a.addEventListener("pointerleave", off);
    a.addEventListener("focus", () => { if (a.matches(":focus-visible")) on(); });
    a.addEventListener("blur", off);
  });
  logo.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && !reduced && performance.now() - wave > 800) { wave = performance.now(); wake(); } });
  // the phone menu: the logo smiles while it is open
  let menu = false;
  new MutationObserver(() => { if (cls.contains("is-menu") !== menu) { menu = !menu; clearTimeout(back); show(rest()); } }).observe(nav, { attributes: true, attributeFilter: ["class"] });
})();
