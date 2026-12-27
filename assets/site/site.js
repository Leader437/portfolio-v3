/* Saif ur Rehman portfolio: the page's own behaviour.
   - the dotted portrait in the hero (DotPortrait, assets/site/dot-portrait.js)
   - smooth scrolling (Lenis, run on GSAP's ticker; mouse and trackpad only) and the place where #work (work.js) is built
   - the archive's preview that follows the pointer
   Under reduced motion: no smoothing, no pin, a static portrait. */
(() => {
  "use strict";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- the dotted portrait ---------------------------------------------- */
  const portraitBox = document.getElementById("portrait");
  if (portraitBox && window.DotPortrait) {
    DotPortrait.create(portraitBox, {
      src: "assets/site/portrait-dither.webp",
      repelRadius: 80,
      intro: !document.documentElement.classList.contains("ld-on"), // the loader flies its own dots into place
      blockTouchScroll: false, // vertical swipes keep scrolling the page on a phone
      // the person stands in front of the headline: their outline is filled with the hero's ground
      backing: getComputedStyle(portraitBox.closest("section") || document.body).backgroundColor,
    });
  }

  /* ---- the background grid -------------------------------------------------
     A still grid in every section for everyone; with a mouse (and motion allowed) the grid
     brightens around the cursor and each cell the cursor crosses lights up, then fades. */
  const gridHosts = [...document.querySelectorAll("main > section, footer.closing")];
  const grids = gridHosts.map((host) => {
    const el = document.createElement("div");
    el.className = "gridfx";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = '<div class="gridfx__base"></div><div class="gridfx__spot"></div>';
    host.prepend(el);
    return { host, el, cells: [], next: 0, cell: 72, x0: 0, last: "" };
  });
  const lively = window.matchMedia("(hover: hover) and (pointer: fine)").matches && !reduced;
  if (lively && grids.length) {
    const POOL = 10;
    const measure = (g) => {
      g.cell = parseFloat(getComputedStyle(g.el).getPropertyValue("--cell")) || 72;
      const w = g.el.clientWidth;
      g.x0 = ((((w - g.cell) / 2) % g.cell) + g.cell) % g.cell;   // the first line (background-position: 50% 0 centres a tile)
    };
    grids.forEach((g) => {
      for (let i = 0; i < POOL; i++) { const c = document.createElement("div"); c.className = "gridfx__cell"; g.el.appendChild(c); g.cells.push(c); }
      measure(g);
    });
    window.addEventListener("resize", () => grids.forEach(measure), { passive: true });

    /* each section gets one 520px spotlight: a box of brighter grid lines with a fixed round mask,
       moved by transform. (A mask following the cursor across the whole section repainted a layer up
       to 3,600px tall on every move.) The box's lines are shifted to sit on the still grid's lines. */
    const SPOT = 520;
    grids.forEach((g) => { g.spot = g.el.querySelector(".gridfx__spot"); });
    let cur = null, px = -1, py = -1, queued = false, hostHint = null, rects = null;
    const off = () => { if (cur) cur.el.classList.remove("is-on"); cur = null; };
    const fade = [{ opacity: 1 }, { opacity: 0 }];
    const light = (g, cx, cy) => {
      const key = cx + ":" + cy;
      if (key === g.last) return;
      g.last = key;
      const c = g.cells[g.next]; g.next = (g.next + 1) % g.cells.length;
      c.style.transform = `translate3d(${g.x0 + cx * g.cell - g.cell}px, ${cy * g.cell}px, 0)`;
      c.getAnimations().forEach((an) => an.cancel());
      c.animate(fade, { duration: 1300, easing: "cubic-bezier(.2,.7,.2,1)" });   // runs on the compositor, no reflow
    };
    const hostAt = (y) => {                    // which section is under the pointer, from cached edges
      if (!rects) rects = grids.map((g) => g.host.getBoundingClientRect());
      for (let i = 0; i < grids.length; i++) if (y >= rects[i].top && y < rects[i].bottom) return grids[i];
      return null;
    };
    const update = () => {
      queued = false;
      if (px < 0) return;
      // reads first, then writes, so the frame never lays out twice
      const g = hostHint ? grids.find((x) => x.host === hostHint) : hostAt(py);
      hostHint = null;
      if (!g) { off(); return; }
      const r = g.el.getBoundingClientRect();
      const x = px - r.left, y = py - r.top;
      if (g !== cur) { off(); cur = g; g.el.classList.add("is-on"); }
      const L = x - SPOT / 2, T = y - SPOT / 2;
      g.spot.style.transform = `translate3d(${L}px, ${T}px, 0)`;
      g.spot.style.backgroundPosition = `${(((g.x0 - L) % g.cell) + g.cell) % g.cell}px ${(((-T) % g.cell) + g.cell) % g.cell}px`;
      light(g, Math.floor((x - g.x0) / g.cell) + 1, Math.floor(y / g.cell));
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    document.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      px = e.clientX; py = e.clientY;
      hostHint = e.target && e.target.closest ? e.target.closest("main > section, footer.closing") : null;
      queue();
    }, { passive: true });
    window.addEventListener("scroll", () => { rects = null; queue(); }, { passive: true });   // the page moves under a still cursor
    window.addEventListener("resize", () => { rects = null; }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => { px = -1; off(); });
    window.addEventListener("blur", () => { px = -1; off(); });
  }

  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  /* ---- smooth scrolling: a mouse or trackpad only, never under reduced motion */
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  // Lenis keeps the page's own scroll (anchors, find-in-page, sticky all work); GSAP's ticker drives it so
  // ScrollTrigger and the smoothing share one frame
  if (!reduced && finePointer && window.Lenis) {
    const lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1, anchors: false });   // section links: see "glide" below
    window.lenis = lenis;
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  /* ---- glide: every link to a section travels there on a timed, eased curve. (Lenis's own anchor
     scroll eases by a share of the distance each frame, so a long trip, through the pinned sections,
     covered most of the page in a few frames and read as a jump.) The trip takes longer the further it
     goes, within 0.9 to 2.2 s; on a touch screen the browser's own smooth scroll does it; under reduced
     motion it is instant. The skip link keeps its plain jump. */
  let glideRaf = 0;
  const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const sectionTop = (el) => {
    const host = el.parentElement && el.parentElement.classList.contains("pin-spacer") ? el.parentElement : el;
    return host.getBoundingClientRect().top + window.scrollY;
  };
  window.glideTo = (el, { duration } = {}) => {
    const y = Math.max(0, sectionTop(el));
    const dist = Math.abs(y - window.scrollY);
    const d = duration || Math.min(2.2, Math.max(0.9, 0.7 + dist / 5000));
    if (window.lenis) { window.lenis.scrollTo(y, { duration: d, easing: easeInOut, force: true }); return; }
    if (reduced) { window.scrollTo(0, y); return; }
    // touch screens: the same timed curve, frame by frame (the browser's own smooth scroll races a long
    // trip in a handful of frames); a finger on the screen takes over at once
    cancelAnimationFrame(glideRaf);
    const from = window.scrollY, t0 = performance.now();
    const stop = () => { cancelAnimationFrame(glideRaf); off(); };
    const off = () => { removeEventListener("touchstart", stop); removeEventListener("wheel", stop); };
    addEventListener("touchstart", stop, { passive: true, once: true });
    addEventListener("wheel", stop, { passive: true, once: true });
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / (d * 1000));
      window.scrollTo(0, from + (y - from) * easeInOut(p));
      if (p < 1) glideRaf = requestAnimationFrame(tick); else off();
    };
    glideRaf = requestAnimationFrame(tick);
  };
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.classList.contains("skip-link")) return;
    const id = a.getAttribute("href");
    const el = id.length > 1 && document.getElementById(id.slice(1));
    if (!el) return;
    e.preventDefault();
    window.glideTo(el);
    if (location.hash !== id) history.pushState(null, "", id);
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
  });

  /* ---- the Work section (assets/site/work.js), built here so the pinned sections add up in order */
  const mm = gsap.matchMedia();
  if (window.buildWork) window.buildWork(mm);

  /* ---- the hero's exit: as the hero scrolls away, the claim lifts faster than the page and the
     portrait sinks a little behind it, so the two part like layers at different depths */
  const hero = document.querySelector(".hero--portrait");
  mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
    if (!hero) return;
    const h = () => hero.offsetHeight;
    gsap.fromTo(hero, { "--hero-ty": "0px", "--hero-py": "0px", "--hero-fade": 1 }, {
      "--hero-ty": () => -h() * 0.22 + "px", "--hero-py": () => h() * 0.12 + "px", "--hero-fade": 0.35, ease: "none",
      scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true, invalidateOnRefresh: true },
    });
    return () => gsap.set(hero, { "--hero-ty": "0px", "--hero-py": "0px", "--hero-fade": 1 });
  });

  /* ---- the page that draws itself (#process) --------------------------------
     One pen draws the page line after line, at one speed, so a long line takes
     longer than a short one. The timeline runs 0-10: the sketch (0-6), the
     measurements (6-8), live (8-10). A desktop holds the section for three screens
     of scroll; a phone draws it as it passes; reduced motion never builds it, so
     the drawing rests finished. */
  const draw = document.getElementById("process");
  const buildDraw = (scrollTrigger) => {
    const q = (sel) => gsap.utils.toArray(draw.querySelectorAll(sel));
    const svg = draw.querySelector(".draw__svg");
    const steps = q(".draw__step");
    const pen = draw.querySelector(".dr-pen");
    const cursor = draw.querySelector(".dr-cursor");
    const arrow = draw.querySelector(".dr-line--btn");
    const ripple = draw.querySelector(".dr-ripple");
    const paper = getComputedStyle(svg).color;
    const ink = getComputedStyle(draw).backgroundColor;
    const len = (p) => p.getTotalLength();

    gsap.set(q(".dr-line, .dr-red"), { strokeDasharray: 1, strokeDashoffset: 1 });
    gsap.set(q(".dr-guide"), { scaleY: 0, transformOrigin: "50% 0%" });
    gsap.set(q(".dr-tag"), { opacity: 0, scale: 0.6, transformOrigin: "50% 50%" });
    gsap.set(q(".dr-fill, .dr-live"), { opacity: 0 });
    gsap.set(arrow, { stroke: paper });
    gsap.set(cursor, { x: 960, y: 640, opacity: 0 });
    gsap.set(ripple, { opacity: 0, scale: 0.3, transformOrigin: "50% 50%" });

    /* the running order: each item is a stroke the pen draws, or a pause where
       something grows or pops without the pen. Lengths become time, then each
       phase is fitted into its slot of the timeline. */
    const SPEED = 900;                       // svg units of line per unit of time
    const plan = (items, from, to) => {
      const w = items.map((it) => it.path ? 0.12 + len(it.path) / SPEED : it.dur);
      const k = (to - from) / w.reduce((a, b) => a + b, 0);
      let t = from;
      return items.map((it, i) => { const d = w[i] * k; const o = Object.assign({ at: t, dur: d }, it); t += d; return o; });
    };
    const sketch = plan([
      ...q(".dr-frame .dr-line").map((path) => ({ path })),
      { guides: true, dur: 1.1 },
      ...q(".dr-page .dr-line").map((path) => ({ path })),
    ], 0, 6);
    const measure = plan(q(".dr-dim").flatMap((d) => [
      ...d.querySelectorAll(".dr-red"),
    ].map((path) => ({ path })).concat({ tag: d.querySelector(".dr-tag"), dur: 0.35 })), 6, 8);

    const strokes = [];
    let tl = null;
    let on = -1;
    const light = (i) => { if (i === on) return; on = i; steps.forEach((s, k) => s.classList.toggle("is-on", k === i)); };
    const movePen = () => {
      if (!tl) return;
      const t = tl.time();
      light(t < 6 ? 0 : t < 8 ? 1 : 2);
      const s = strokes.find((s) => t >= s.at && t < s.at + s.dur);
      if (!s) { pen.style.opacity = 0; return; }
      const p = s.path.getPointAtLength(s.len * ((t - s.at) / s.dur));
      pen.setAttribute("transform", `translate(${p.x} ${p.y})`);
      pen.style.opacity = 1;
    };
    tl = gsap.timeline({ defaults: { ease: "none" }, onUpdate: movePen, scrollTrigger });

    [...sketch, ...measure].forEach((it) => {
      if (it.path) {
        strokes.push({ path: it.path, len: len(it.path), at: it.at, dur: it.dur });
        tl.to(it.path, { strokeDashoffset: 0, duration: it.dur, autoRound: false }, it.at);   // GSAP rounds px by default: 1px to 0px would snap whole lines on
      } else if (it.guides) {
        tl.to(q(".dr-guide"), { scaleY: 1, duration: it.dur * 0.5, stagger: it.dur * 0.07, ease: "power2.out" }, it.at);
      } else if (it.tag) {
        tl.to(it.tag, { opacity: 1, scale: 1, duration: it.dur, ease: "back.out(2.2)" }, it.at);
      }
    });
    // live: the scaffolding steps back, the page fills in, the cursor clicks the button
    tl.to(q(".dr-guides, .dr-reds"), { opacity: 0.18, duration: 0.6 }, 8)
      .to(q(".dr-fill"), { opacity: 1, duration: 0.6, stagger: 0.1 }, 8.1)
      .to(arrow, { stroke: ink, duration: 0.3 }, 8.2)
      .to(q(".dr-live"), { opacity: 1, duration: 0.4 }, 8.35)
      .to(cursor, { opacity: 1, duration: 0.25 }, 8.4)
      .to(cursor, { x: 166, y: 378, duration: 0.9, ease: "power2.inOut" }, 8.4)
      .to(cursor, { scale: 0.82, duration: 0.1, yoyo: true, repeat: 1, transformOrigin: "0% 0%" }, 9.3)
      .to(ripple, { keyframes: [{ opacity: 1, scale: 0.3, duration: 0.01 }, { opacity: 0, scale: 1.7, duration: 0.5, ease: "power2.out" }] }, 9.35)
      .to({}, { duration: 0.1 }, 9.9);
    movePen();
    return tl;
  };
  if (draw) {
    const dm = gsap.matchMedia();
    dm.add("(min-width: 1024px) and (min-height: 500px) and (prefers-reduced-motion: no-preference)", () => {
      const stage = draw.querySelector(".draw__stage");
      draw.classList.add("draw--pinned");
      buildDraw({ trigger: stage, start: "top top", end: () => "+=" + window.innerHeight * 3, pin: stage, pinSpacing: true, scrub: 1, invalidateOnRefresh: true });
      return () => draw.classList.remove("draw--pinned");
    });
    dm.add("(max-width: 1023px) and (prefers-reduced-motion: no-preference), (max-height: 499px) and (prefers-reduced-motion: no-preference)", () => {
      buildDraw({ trigger: draw.querySelector(".draw__svg"), start: "top 85%", end: "bottom 15%", scrub: 0.8 });
    });
  }

  /* ---- archive preview -------------------------------------------------------- */
  const list = document.querySelector("[data-archive]");
  const preview = document.querySelector(".archive__preview");
  if (list && preview && finePointer) {
    const host = preview.parentElement;
    const xTo = gsap.quickTo(preview, "x", { duration: reduced ? 0 : 0.45, ease: "power3" });
    const yTo = gsap.quickTo(preview, "y", { duration: reduced ? 0 : 0.45, ease: "power3" });
    let shown = false;
    // right of the cursor, or left of it near the right edge, so the preview never leaves the screen
    const px = (e, r) => (e.clientX + 24 + preview.offsetWidth > window.innerWidth - 16 ? e.clientX - r.left - preview.offsetWidth - 24 : e.clientX - r.left + 24);
    const place = (e) => {
      const r = host.getBoundingClientRect();
      xTo(px(e, r));
      yTo(e.clientY - r.top - preview.offsetHeight - 20);
    };
    list.querySelectorAll("[data-preview]").forEach((row) => {
      row.addEventListener("pointerenter", (e) => {
        preview.src = row.dataset.preview;
        if (!shown) {
          const r = host.getBoundingClientRect();
          gsap.set(preview, { x: px(e, r), y: e.clientY - r.top - preview.offsetHeight - 20 });
          gsap.to(preview, { autoAlpha: 1, scale: 1, duration: reduced ? 0 : 0.3, ease: "power2.out", overwrite: "auto" });
          shown = true;
        }
      });
    });
    list.addEventListener("pointermove", place);
    const hide = () => {
      shown = false;
      gsap.to(preview, { autoAlpha: 0, scale: 0.96, duration: reduced ? 0 : 0.2, overwrite: "auto" });
    };
    list.addEventListener("pointerleave", hide);

    // a still mouse while the page scrolls: the rows slide under it, so the preview switches to the
    // row now under the pointer and keeps its place beside the cursor (pointerenter never fires then).
    // Checked on each scroll event itself, so it never falls behind the scroll.
    let mx = -1, my = -1;
    window.addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => { mx = my = -1; });
    window.addEventListener("scroll", () => {
      if (mx < 0) return;
      const el = document.elementFromPoint(mx, my);
      const row = el && list.contains(el) ? el.closest("[data-preview]") : null;
      if (!row) { if (shown) hide(); return; }
      const e = { clientX: mx, clientY: my };
      if (preview.getAttribute("src") !== row.dataset.preview) preview.src = row.dataset.preview;
      if (!shown) {
        const r = host.getBoundingClientRect();
        gsap.set(preview, { x: px(e, r), y: my - r.top - preview.offsetHeight - 20 });
        gsap.to(preview, { autoAlpha: 1, scale: 1, duration: reduced ? 0 : 0.3, ease: "power2.out", overwrite: "auto" });
        shown = true;
      } else place(e);
    }, { passive: true });
  }

  /* ---- copy the email (for a laptop with no mail app behind mailto:) -------- */
  document.querySelectorAll("[data-copy]").forEach((btn) => {
    const status = btn.parentElement.querySelector('[role="status"]');
    let timer = 0;
    btn.addEventListener("click", async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(btn.dataset.copy); ok = true; } catch (e) { ok = false; }
      if (status) status.textContent = ok ? "Copied to your clipboard" : "Copy failed: select the address above";
      clearTimeout(timer);
      timer = setTimeout(() => { if (status) status.textContent = ""; }, 2400);
    });
  });

  /* ---- the nav marks the section on screen ----------------------------------- */
  const navLinks = [...document.querySelectorAll('.nav__link[href^="#"]')];
  const targets = navLinks.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
  if (targets.length && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        navLinks.forEach((a) => (a.getAttribute("href") === "#" + en.target.id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    targets.forEach((t) => io.observe(t));
  }
})();
