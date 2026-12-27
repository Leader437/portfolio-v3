/* The project pages: the name's entrance, the walk through the real site, the next project's picture.
   The walk: the section stays while you scroll, and your scroll is the site's scroll. With a mouse the film
   follows your hand; on a touch screen each part plays by itself (phones seek video badly). The film is a
   recording of the live site, so its own motion is in it. A project without a film (Stockforge) shows its
   real screens instead. Under reduced motion none of this runs: the section is a list of pictures. */
(() => {
  "use strict";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  // a film is fetched whole (about 1 MB) and played from memory: then every jump in it is instant, on any host
  const kept = {};
  window.pjFilm = (url) => (kept[url] ||= fetch(url).then((r) => { if (!r.ok) throw 0; return r.blob(); }).then((b) => URL.createObjectURL(b)).catch(() => url));
  document.querySelectorAll("[data-toy]").forEach((e) => { e.hidden = false; });
  if (reduced) return;

  /* ---- the name: its letters rise one after the other ---- */
  const h1 = document.querySelector(".pj h1");
  if (h1 && h1.animate) {
    const word = h1.textContent; h1.setAttribute("aria-label", word); h1.textContent = "";
    const letters = [...word].map((c) => { const s = document.createElement("span"); s.className = "ch"; s.setAttribute("aria-hidden", "true"); s.textContent = c === " " ? "\u00a0" : c; h1.append(s); return s; });
    const rise = () => letters.forEach((s, i) => s.animate([{ transform: "translateY(.5em) rotate(4deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 900, delay: 60 + i * 38, easing: "cubic-bezier(.16, 1, .3, 1)", fill: "backwards" }));
    if (document.documentElement.classList.contains("ld-on")) {
      new MutationObserver((_, o) => { if (!document.documentElement.classList.contains("ld-on")) { o.disconnect(); rise(); } }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    } else rise();
  }

  /* ---- headings rise line by line, as on the home page ---- */
  if (window.gsap && window.ScrollTrigger && window.SplitText) {
    gsap.registerPlugin(ScrollTrigger, SplitText);
    document.fonts.ready.then(() => document.querySelectorAll(".toy h2, .know h2").forEach((h) => SplitText.create(h, {
      type: "lines", mask: "lines", autoSplit: true,
      onSplit: (self) => gsap.from(self.lines, { yPercent: 110, duration: 1.1, ease: "expo.out", stagger: 0.09, scrollTrigger: { trigger: h, start: "top 90%", once: true } }),
    })));
    const pic = document.querySelector(".next__pic");
    if (pic) gsap.fromTo(pic, { "--up": "90px" }, { "--up": "0px", ease: "none", scrollTrigger: { trigger: ".next", start: "top bottom", end: "bottom bottom", scrub: true } });
  }

  /* ---- the walk ---- */
  const walk = document.querySelector(".walk");
  if (!walk) return;
  const items = [...walk.querySelectorAll(".walk__list li")], n = items.length;
  const view = walk.querySelector(".walk__view"), screen = walk.querySelector(".walk__screen"), bar = walk.querySelector(".walk__bar i");
  const picks = [...walk.querySelectorAll("[data-size]")], slug = walk.dataset.films;
  walk.style.setProperty("--n", n); walk.classList.add("is-live");

  const span = (li, k) => (li.dataset[k] || "0 0").split(" ").map(Number);
  let mode = "d", at = -1, near = false, seen = false, want = 0, now = 0;
  /* Every part has its own picture, and that picture changes whatever happens. The film lies over it and is shown
     only while it proves that it runs: some browsers have no H.264, some refuse to play, some never repaint a paused
     video. With a mouse its frames are drawn on a canvas, so what is shown is what was decoded. */
  const films = {}, stills = {}, still = (m) => (stills[m] ||= items.map((li, i) => { const im = li.querySelector("img").cloneNode(); im.removeAttribute("loading"); im.alt = ""; im.decoding = "async"; if (m === "p") { im.width = 546; im.height = 1182; im.src = `${slug}-p${i + 1}.webp`; } screen.prepend(im); return im; }));
  const canvas = document.createElement("canvas"), g = canvas.getContext("2d"), tiny = document.createElement("canvas"), tg = tiny.getContext("2d", { willReadFrequently: true }); tiny.width = 12; tiny.height = 8;
  let drawn = null, late = 0;                       // what the canvas holds: { m, t, ok }
  const proof = {};                                 // per film: the last sampled frame, to see that the pictures really differ
  const sample = (v) => { try { tg.drawImage(v, 0, 0, 12, 8); const d = tg.getImageData(0, 0, 12, 8).data; let lo = 255, hi = 0; for (let i = 0; i < d.length; i++) if (i % 4 < 3) { lo = Math.min(lo, d[i]); hi = Math.max(hi, d[i]); } return { flat: hi - lo < 6, key: d.join() }; } catch { return null; } };
  const draw = (m) => {
    const v = films[m]; if (!fine || m !== mode || v.readyState < 2 || v.seeking) return;   // mid-seek the clock is already new, the frame still old
    if (canvas.width !== v.videoWidth) { canvas.width = v.videoWidth; canvas.height = v.videoHeight; }
    g.drawImage(v, 0, 0, canvas.width, canvas.height);
    const t = v.currentTime, q = proof[m]; let ok = q ? q.ok : true;
    if (!q || !q.ok || Math.abs(t - q.t) > 0.8) {   // a blank frame, or the very same frame far along the film, is no film
      const s = sample(v), same = s && q && q.key === s.key && Math.abs(t - q.t) > 0.8; ok = !s || (!s.flat && !same);
      proof[m] = { t: same ? q.t : t, ok, key: s && !s.flat ? s.key : null };
    }
    drawn = { m, t, ok };
  };
  if (slug) { canvas.setAttribute("aria-hidden", "true"); bar.parentElement.before(canvas); }
  const film = (m) => {
    if (films[m]) return films[m];
    const v = document.createElement("video");
    v.muted = true; v.playsInline = true; v.preload = "auto"; v.setAttribute("aria-hidden", "true"); v.tabIndex = -1;
    v.addEventListener("seeked", () => { draw(m); clearTimeout(v.again); v.again = setTimeout(() => draw(m), 90); }); v.addEventListener("loadeddata", () => draw(m));
    v.addEventListener("error", () => { v.dead = true; lift(); }); window.pjFilm(`${slug}-${m}.mp4`).then((u) => { v.src = u; });
    if (!fine) screen.insertBefore(v, canvas);
    return (films[m] = v);
  };
  const show = () => {
    if (slug && !near) return;
    still(mode); Object.entries(stills).forEach(([m, all]) => all.forEach((im, i) => im.classList.toggle("is-shown", m === mode && i === at)));
    if (slug) { film(mode); Object.entries(films).forEach(([m, v]) => { if (m !== mode) v.pause(); }); lift(); }
  };
  const inPart = (t) => { const [a, b] = span(items[Math.max(0, at)], mode); return t > a - 0.12 && t < b + 0.12; };
  const lift = () => {                              // is the film good enough to lie over the picture?
    if (!fine) { Object.entries(films).forEach(([m, v]) => v.classList.toggle("is-shown", m === mode && !v.dead && !!v.ran && inPart(v.currentTime))); return; }
    const good = drawn && drawn.m === mode && drawn.ok && !films[mode].dead && inPart(drawn.t), t = performance.now();
    if (good) late = 0; else if (!late) late = t;
    if (!drawn || drawn.m !== mode || good || t - late > 260) canvas.classList.toggle("is-shown", !!good);   // a short wait for a seek is not a failure
  };
  const playPart = () => {                          // touch: this part of the film, once
    if (fine || !slug || !near || at < 0) return;
    const v = film(mode), [a] = span(items[at], mode), go = () => { v.ran = false; v.currentTime = a; if (seen) v.play().catch(() => {}); };
    if (v.readyState >= 1) go(); else v.addEventListener("loadedmetadata", go, { once: true });
  };
  const choose = (i) => {
    if (i === at) return; at = i;
    items.forEach((li, k) => { li.classList.toggle("is-on", k === i); const b = li.querySelector("button"); k === i ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current"); });
    show(); playPart();
  };
  const place = () => { const r = walk.getBoundingClientRect(), room = r.height - innerHeight; return clamp(-r.top / room) * n; };
  const update = () => {
    const p = place(), i = Math.min(n - 1, Math.floor(p)), f = clamp((p - i - 0.06) / 0.88);
    choose(i); bar.style.transform = `scaleX(${(p / n).toFixed(4)})`;
    const [a, b] = span(items[i], mode); want = a + (b - a) * f;
  };
  const tick = () => {
    if (!seen || !slug) return;
    lift();
    const v = films[mode]; if (!v || v.readyState < 1) return;
    if (!fine) { const [a, b] = span(items[at], mode); if (!v.paused && v.currentTime > a + 0.02) v.ran = true; if (!v.paused && v.currentTime >= b) v.pause(); return; }
    now += Math.abs(want - now) > 1.2 ? want - now : (want - now) * 0.16;      // a new part is a cut, not a race through the film
    if (Math.abs(v.currentTime - now) > 0.02 && !v.seeking) v.currentTime = now;
  };
  const loop = () => { if (!seen) return; tick(); requestAnimationFrame(loop); };
  const goTo = (i) => {
    const y = scrollY + walk.getBoundingClientRect().top + ((i + 0.08) / n) * (walk.offsetHeight - innerHeight);
    if (window.lenis) window.lenis.scrollTo(y, { duration: 0.9 }); else scrollTo({ top: y, behavior: "smooth" });
  };
  items.forEach((li, i) => li.querySelector("button").addEventListener("click", () => goTo(i)));
  const setMode = (m) => { mode = m; picks.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.size === m))); view.classList.toggle("is-phone", m === "p"); show(); update(); now = want; playPart(); };
  picks.forEach((b) => b.addEventListener("click", () => setMode(b.dataset.size)));
  if (slug && matchMedia("(max-width: 767px)").matches) setMode("p");

  addEventListener("scroll", update, { passive: true }); addEventListener("resize", update, { passive: true });
  new IntersectionObserver((es, o) => { if (es.some((e) => e.isIntersecting)) { o.disconnect(); near = true; show(); update(); now = want; playPart(); } }, { rootMargin: "120% 0px" }).observe(walk);
  new IntersectionObserver((es) => { const s = es[es.length - 1].isIntersecting; if (s === seen) return; seen = s; if (s) { loop(); playPart(); } else Object.values(films).forEach((v) => v.pause()); }).observe(walk);
  update();
})();
