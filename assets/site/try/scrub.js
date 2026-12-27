/* Barbex cleans barbecues, so their site starts dirty: a canvas of grease and soot over a real screenshot, and the
   pointer is the brush. How clean it is comes from a small copy of the canvas, read a few times a second.
   Close to clean, the last of it wipes itself off. A button does the whole job for a keyboard. */
(() => {
  "use strict";
  const toy = document.querySelector("[data-scrub]"); if (!toy) return;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, view = toy.querySelector(".scrub__view"), cv = view.querySelector("canvas"), g = cv.getContext("2d");
  const say = toy.querySelector("[data-say]"), pct = toy.querySelector("[data-pct]"), wipe = toy.querySelector("[data-wipe]"), again = toy.querySelector("[data-again]"), bar = toy.querySelector(".scrub__bar i");
  const probe = document.createElement("canvas"), pg = probe.getContext("2d", { willReadFrequently: true }); probe.width = 48; probe.height = 30;
  let W = 0, H = 0, last = null, clean = 0, done = false, checked = 0, full = 1, tone = "";
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grime = () => {
    seed = 7; done = false; clean = 0; tone = ""; g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H);
    const base = g.createLinearGradient(0, 0, W * 0.3, H); base.addColorStop(0, "#2a1a10"); base.addColorStop(0.55, "#1d130d"); base.addColorStop(1, "#2f1c0f"); g.globalAlpha = 0.955; g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 150; i++) { const x = rnd() * W, y = rnd() * H, r = (0.02 + rnd() * 0.1) * W, c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, rnd() < 0.45 ? "#6b3d1766" : "#0a060480"); c.addColorStop(1, "#0a060400"); g.fillStyle = c; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (let i = 0; i < 1500; i++) { g.globalAlpha = 0.25 + rnd() * 0.6; g.fillStyle = rnd() < 0.3 ? "#8a5424" : "#070403"; const r = 0.6 + rnd() ** 4 * W * 0.007; g.beginPath(); g.ellipse(rnd() * W, rnd() * H, r * (1 + rnd()), r, rnd() * 3, 0, 7); g.fill(); }
    // the grill has been here: bars burnt in, and the fat that ran down
    g.globalAlpha = 0.34; g.fillStyle = "#050302"; for (let x = W * 0.03; x < W; x += W * 0.062) g.fillRect(x, 0, W * 0.016, H);
    for (let i = 0; i < 26; i++) { const x = rnd() * W, y = rnd() * H * 0.6, l = H * (0.08 + rnd() * 0.3), w = 2 + rnd() * W * 0.006, d = g.createLinearGradient(0, y, 0, y + l); d.addColorStop(0, "#9a5d2600"); d.addColorStop(1, "#b06f2f"); g.globalAlpha = 0.5; g.fillStyle = d; g.beginPath(); g.roundRect(x, y, w, l, w); g.fill(); g.beginPath(); g.arc(x + w / 2, y + l, w * 0.95, 0, 7); g.fill(); }
    g.globalAlpha = 1; full = measure() || 1; draw(0);
  };
  const measure = () => { pg.clearRect(0, 0, 48, 30); pg.drawImage(cv, 0, 0, 48, 30); const d = pg.getImageData(0, 0, 48, 30).data; let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i]; return s; };
  const draw = (v) => {
    clean = Math.max(clean, v); const n = Math.round(clean * 100); pct.textContent = n + "%"; bar.style.transform = `scaleX(${clean})`;
    const t = n < 1 ? "Go on, scrub it. The site is under there." : n < 25 ? "That's years of burgers." : n < 55 ? "It has a face." : n < 100 ? "Nearly. Get the corners." : "Spotless. That's the whole job.";
    if (t !== tone) { tone = t; say.textContent = t; }
  };
  const stroke = (x, y) => {
    const r = Math.max(26, W * 0.047); g.globalCompositeOperation = "destination-out"; g.lineCap = "round"; g.lineJoin = "round";
    const a = last || [x - 0.1, y];
    [[1, 0.5], [0.72, 0.8], [0.46, 1]].forEach(([k, al]) => { g.globalAlpha = al; g.lineWidth = 2 * r * k; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(x, y); g.stroke(); });
    g.globalAlpha = 1; last = [x, y];
    const t = performance.now(); if (t - checked > 160) { checked = t; const c = 1 - measure() / full; draw(Math.min(0.99, c)); if (c > 0.86) finish(); }
  };
  const finish = () => {
    if (done) return; done = true; toy.classList.add("is-used", "is-clean"); wipe.hidden = true; again.hidden = false;
    if (calm) { g.clearRect(0, 0, W, H); draw(1); return; }
    const t0 = performance.now(), f = (t) => { const k = Math.min(1, (t - t0) / 900), x = -0.2 * W + 1.45 * W * (1 - (1 - k) ** 2); g.globalCompositeOperation = "destination-out"; g.beginPath(); g.moveTo(-W, 0); g.lineTo(x, 0); g.lineTo(x - W * 0.2, H); g.lineTo(-W, H); g.fill(); draw(Math.max(clean, Math.min(1, clean + (1 - clean) * k))); if (k < 1) requestAnimationFrame(f); else { g.clearRect(0, 0, W, H); draw(1); } };
    requestAnimationFrame(f);
  };
  const pos = (e) => { const b = view.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * W, ((e.clientY - b.top) / b.height) * H]; };
  view.addEventListener("pointermove", (e) => { if (done) return; if (e.pointerType !== "mouse" && !e.buttons) return; toy.classList.add("is-used"); stroke(...pos(e)); });
  view.addEventListener("pointerdown", (e) => { if (done) return; last = null; stroke(...pos(e)); });
  ["pointerleave", "pointerup", "pointercancel"].forEach((n) => view.addEventListener(n, (e) => { if (n === "pointerleave" || e.pointerType !== "mouse") last = null; }));
  wipe.addEventListener("click", () => { finish(); again.focus({ preventScroll: true }); });
  again.addEventListener("click", () => { toy.classList.remove("is-clean"); wipe.hidden = false; again.hidden = true; grime(); wipe.focus({ preventScroll: true }); });
  const size = () => { const b = view.getBoundingClientRect(); if (!b.width || Math.abs(b.width - W) < 2) return; W = Math.round(b.width); H = Math.round(b.height); cv.width = W; cv.height = H; if (!done) grime(); };
  new ResizeObserver(size).observe(view); size();
})();
