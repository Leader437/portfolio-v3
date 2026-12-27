/* journey.html: turns the scroll into the story.
   - which chapter you are in, and how far between two of them, drives the dots (journey-dots.js),
     the ground, the year counter and the rail
   - in the work chapters the real sites come out of the depth one after another and fly past
   Reduced motion: no morph (one shape fades into the next), no drift, the sites change by fading,
   the films stay on their first picture. */
(() => {
  "use strict";
  const jny = document.getElementById("journey");
  if (!jny || !CSS.supports("translate", "0 1px")) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  jny.classList.add("is-live");
  const root = jny.style, canvas = jny.querySelector(".jny__dots");
  let dots = null;
  try { dots = window.JourneyDots && JourneyDots.create(canvas, { count: innerWidth < 900 ? 20000 : 36000 }); } catch (e) { console.warn("Journey dots are off:", e.message); }
  if (dots) dots.ready.then(() => { dirty = true; }).catch(() => {});

  const chapters = [...jny.querySelectorAll(".ch")].map((el) => ({
    el, shape: el.dataset.shape, date: +el.dataset.date, year: +(el.dataset.year || 2020), hold: +el.dataset.hold,
    dark: el.classList.contains("ch--dark") ? 1 : 0, copy: el.querySelector(".ch__copy") || el.querySelector(".wrap"),
    cards: [...el.querySelectorAll(".shotcard")].map((c) => ({ el: c, video: c.querySelector("video"), date: yearOf(c.querySelector("time").dateTime), on: null })),
  }));
  function yearOf(iso) { const [y, m, d] = iso.split("-").map(Number); return y + (m - 1) / 12 + d / 372; }
  const last = chapters.length - 1;
  const leadOf = (k) => (k === last ? 0.3 : 0.5);         // screens of scroll the dots have to themselves first
  const years = [...jny.querySelectorAll(".rail [data-y]")];

  /* ---- measures: only on resize, so a frame never reads layout */
  let vh = 1, narrow = false, dirty = true;
  const measure = () => {
    vh = chapters[0].el.querySelector(".ch__stage").offsetHeight || innerHeight;
    narrow = (innerWidth < 900 && innerWidth / innerHeight < 1.25) || innerWidth / innerHeight < 0.95;   // as in journey.css
    const base = jny.getBoundingClientRect().top + scrollY;
    const railh = jny.querySelector(".rail").offsetHeight;
    chapters.forEach((c) => {
      c.top = base + c.el.offsetTop; c.len = c.el.offsetHeight - vh;
      const s = c.el.querySelector(".ch__stage").getBoundingClientRect(), r = c.copy.getBoundingClientRect(), year = c.copy.querySelector(".ch__year");
      c.room = clamp((vh - railh - (r.bottom - s.top)) / vh, 0, 0.38);   // between its last line and the row of years
      c.under = year ? year.offsetHeight + 2 : 0;                        // where its words start, below the big year
    });
    root.setProperty("--sbw", innerWidth - document.documentElement.clientWidth + "px");
    if (dots) dots.resize();
    dirty = true;
  };
  measure();
  addEventListener("resize", measure, { passive: true });
  if (document.fonts) document.fonts.ready.then(measure);

  /* ---- pointer */
  const m = { x: 9, y: 9, tx: 0, ty: 0, gx: 0, gy: 0 };
  if (fine && !reduced) {
    addEventListener("pointermove", (e) => { m.x = (e.clientX / innerWidth) * 2 - 1; m.y = 1 - (e.clientY / innerHeight) * 2; m.gx = m.x; m.gy = -m.y; }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => { m.x = m.y = 9; m.gx = m.gy = 0; });
  }

  /* ---- pause */
  let paused = reduced;
  const btn = jny.querySelector(".rail__pause");
  if (reduced) btn.hidden = true;
  btn.addEventListener("click", () => { paused = !paused; btn.setAttribute("aria-pressed", String(paused)); btn.setAttribute("aria-label", paused ? "Play motion" : "Pause motion"); dirty = true; });

  const film = (c, on) => {
    const v = c.video; if (!v || c.on === on) return; c.on = on;
    if (!on) { v.pause(); return; }
    if (!v.src) {
      if (v.asked) return; v.asked = true;
      v.addEventListener("playing", () => v.classList.add("is-on"), { once: true });
      (window.keepFilm || ((url) => Promise.resolve(url)))(v.dataset.src, true).then((u) => { v.src = u; if (c.on) v.play().catch(() => { c.on = null; }); });
      return;
    }
    v.play().catch(() => { c.on = null; });
  };

  /* ---- one card at place d: 0 in front of you, above 0 still coming, below 0 gone past */
  const placeCard = (c, d, i) => {
    const o = reduced ? (Math.abs(d) < 0.5 ? 1 : 0) : d > 0 ? 1 - smooth(1.1, 1.9, d) : 1 - smooth(0.1, 0.5, -d);
    const near = Math.abs(d) < 0.35, seen = o > 0.01;
    c.el.style.visibility = seen ? "visible" : "hidden";
    c.el.style.opacity = o.toFixed(3);
    c.el.classList.toggle("is-near", near);
    if (seen) {
      const side = i % 2 ? -1 : 1, far = Math.max(d, 0), past = Math.max(-d, 0), w = narrow ? 0.45 : 1;
      const x = side * far * 230 * w + past * (narrow ? side * 220 : 520);
      const y = (i % 3 - 1) * far * 170 * w - past * past * 200 * side;
      const z = -far * 1050 + past * 760;
      c.el.style.transform = reduced ? "none" : `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${z.toFixed(1)}px) rotateY(${(-side * far * 9 - past * 26 + m.tx * 4).toFixed(2)}deg) rotateX(${(m.ty * -3).toFixed(2)}deg)`;
      c.el.style.zIndex = String(100 - Math.round(d * 10));
    }
    film(c, seen && Math.abs(d) < 0.55 && !paused);
  };

  /* ---- the whole page from one number: the scroll */
  let y0 = -1, time = 0, dimNow = 1;
  const state = { a: 0, t: 0, dim: 1, dark: 1 };
  const layout = (y) => {
    let i = 0; while (i < last && y >= chapters[i + 1].top - vh) i++;
    // i is the last chapter that has started to come in; t is how far it has come in
    const inT = i ? clamp((y - (chapters[i].top - vh)) / vh) : 1;
    const from = i && inT < 1 ? i - 1 : i, t = i && inT < 1 ? inT : 0, A = chapters[from], B = chapters[i];
    state.a = from; state.t = t;
    state.dark = lerp(A.dark, B.dark, smooth(0.32, 0.62, t));
    root.setProperty("--ground", mixRGB([245, 245, 244], [28, 25, 23], state.dark));
    root.setProperty("--jink", mixRGB([28, 25, 23], [245, 245, 244], smooth(0.3, 0.7, state.dark)));

    let date = lerp(A.date, B.date, t), dim = 1;
    chapters.forEach((c, k) => {
      const into = (y - c.top) / vh;                       // 0 when its stage takes hold
      const out = (y - c.top - c.len) / vh;                // above 0 when it lets go
      const from0 = -c.room - 0.04;                        // coming in, the words show once they are clear of the row of years
      const o = Math.min(k ? smooth(from0, Math.max(-0.08, from0 + 0.2), into) : 1, k === last ? 1 : 1 - smooth(0.02, 0.34, out));
      c.copy.style.setProperty("--o", o.toFixed(3));
      c.copy.style.visibility = o < 0.01 ? "hidden" : "visible";
      // leaving, they slip away under the big year, not over it
      const cut = c.under && k !== last && out > 0 && out < 0.5 ? c.under + out * vh : 0;
      if (cut !== c.cut) { c.cut = cut; const g = cut ? `linear-gradient(transparent ${cut.toFixed(1)}px, #000 ${(cut + 22).toFixed(1)}px)` : ""; c.copy.style.maskImage = g; c.copy.style.webkitMaskImage = g; }
      if (!c.cards.length) return;
      const lead = leadOf(k), step = 0.62;
      const run = into - lead, n = c.cards.length;
      const live = into > -0.1 && out < 0.9;
      // each site rests in front of you for a moment, then makes way
      const raw = run / step - 0.9, whole = Math.floor(raw), f = raw - whole;
      const p = whole + smooth(0.22, 0.98, f);
      c.cards.forEach((card, j) => { if (live) placeCard(card, j - p, j); else if (card.on !== false || card.el.style.visibility !== "hidden") { card.el.style.visibility = "hidden"; film(card, false); } });
      if (live && k === from) {
        const near = clamp(p + 1.1) * clamp(n - 0.35 - p, 0, 1);
        dim = Math.min(dim, 1 - 0.93 * smooth(0, 1, near));
        const q = clamp(p, 0, n - 1), j = Math.floor(q);
        if (p > 0) date = Math.max(date, lerp(c.cards[j].date, c.cards[Math.min(n - 1, j + 1)].date, q - j));
      }
    });
    state.dim = dim;
    // the year turns over while the dots are between shapes
    const digit = lerp(A.year, B.year, smooth(0.3, 0.7, t)) - 2020;
    root.setProperty("--digit", digit.toFixed(3));
    root.setProperty("--odo", from === 0 ? smooth(0.55, 0.95, t).toFixed(3) : "1");
    const over = Math.max(0, y - chapters[last].top - chapters[last].len);
    root.setProperty("--odoy", -over + "px");
    root.setProperty("--raily", -over + "px");
    const p = clamp((date - 2020) / 7);
    root.setProperty("--p", p.toFixed(4));
    years.forEach((el) => { const on = Math.floor(date) === +el.dataset.y; el.classList.toggle("is-on", on); if (on) el.setAttribute("aria-current", "true"); else el.removeAttribute("aria-current"); });
  };
  const mixRGB = (a, b, t) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(" ")})`;

  let prev = 0, skip = false;
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - prev) / 1000 || 0); prev = now;
    const y = scrollY, moved = y !== y0;
    const lean = Math.abs(m.gx - m.tx) + Math.abs(m.gy - m.ty) > 0.002;
    m.tx += (m.gx - m.tx) * 0.06; m.ty += (m.gy - m.ty) * 0.06;
    if (moved || dirty || lean) { y0 = y; layout(y); }
    const easing = Math.abs(dimNow - state.dim) > 0.004;
    if (paused && !moved && !dirty && !lean && !easing) return;
    dirty = false;
    if (!paused) time += dt;
    if (!dots || y > chapters[last].top + chapters[last].len + vh) return;
    dimNow = reduced ? state.dim : dimNow + (state.dim - dimNow) * 0.14;
    // behind a site the dots are only a shimmer: every other frame is enough, and leaves room for the film
    // (never while paused: that one frame may be the only one drawn)
    if (!paused && dimNow < 0.2 && state.dim < 0.2 && (skip = !skip)) return;
    const A = chapters[state.a], B = chapters[Math.min(last, state.a + 1)];
    let t = state.t, dim = dimNow;
    if (reduced) { dim *= Math.abs(2 * t - 1); t = t < 0.5 ? 0 : 1; }
    dots.draw({ a: A.shape, b: B.shape, t, time: time + 2, dark: state.dark, dim, mouse: [m.x, m.y], tilt: [m.tx, m.ty] });
  };
  requestAnimationFrame(frame);

  /* ---- keyboard: a site that takes focus is brought to the front */
  chapters.forEach((c) => c.cards.forEach((card, j) => {
    const a = card.el.querySelector("a"); if (!a) return;
    a.addEventListener("focus", () => {
      if (!a.matches(":focus-visible")) return;
      const y = c.top + (leadOf(chapters.indexOf(c)) + 0.62 * (j + 1)) * vh;
      requestAnimationFrame(() => { if (window.lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y); });
    });
  }));

  /* the shapes further on are worked out while nothing else is going on */
  if (dots) { const todo = dots.names.slice(); const next = () => { const n = todo.shift(); if (!n) return; dots.need(n); (window.requestIdleCallback || setTimeout)(next); }; (window.requestIdleCallback || setTimeout)(next); }
})();
