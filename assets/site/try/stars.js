/* Persée is French for Perseus, so here is the real constellation: eleven stars at their true places in the sky
   (right ascension and declination, in degrees). On a wide screen it lies on its side, as it does on some nights.
   Six of the stars hold a piece of the site. Algol, the second brightest, really does fade every 2.9 days; here
   it does it every few seconds. */
(() => {
  "use strict";
  const toy = document.querySelector("[data-stars]"); if (!toy) return;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, sky = toy.querySelector(".sky__map"), cv = sky.querySelector("canvas"), g = cv.getContext("2d"), keys = [...toy.querySelectorAll("[data-star]")];
  const pic = toy.querySelector("[data-pic]"), say = toy.querySelector("[data-say]"), name = toy.querySelector("[data-title]"), count = toy.querySelector("[data-count]");
  const S = { eta: [42.67, 55.9, 3.8], gamma: [46.2, 53.51, 2.9], alpha: [51.08, 49.86, 1.8], delta: [55.73, 47.79, 3], epsilon: [59.46, 40.01, 2.9], xi: [59.74, 35.79, 4], zeta: [58.53, 31.88, 2.9], omicron: [56.08, 32.29, 3.8], kappa: [47.37, 44.86, 3.8], beta: [47.04, 40.96, 2.1], rho: [46.29, 38.84, 3.4] };
  const OWN = { gamma: ["eta", "alpha"], alpha: ["kappa", "delta"], delta: ["epsilon"], epsilon: ["xi"], beta: ["kappa", "rho"], zeta: ["xi", "omicron"] };
  let W = 0, H = 0, P = {}, dust = [], seen = false, raf = 0, on = null, mx = 0, my = 0, ex = 0, ey = 0; const lit = new Map();
  const size = () => {
    const b = sky.getBoundingClientRect(), d = Math.min(1.75, devicePixelRatio || 1); W = b.width; H = b.height; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    const wide = W > H * 1.05, raw = Object.fromEntries(Object.entries(S).map(([k, [ra, dec, m]]) => { const x = -(ra - 51.5) * Math.cos((44 * Math.PI) / 180), y = -(dec - 44); const a = wide ? -1.32 : 0; return [k, [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), m]]; }));
    const xs = Object.values(raw).map((p) => p[0]), ys = Object.values(raw).map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = W < 500 ? 46 : 84, k = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0));
    P = Object.fromEntries(Object.entries(raw).map(([n, [x, y, m]]) => [n, [W / 2 + (x - (x0 + x1) / 2) * k, H / 2 + (y - (y0 + y1) / 2) * k, m]]));
    keys.forEach((b) => { const [x, y] = P[b.dataset.star]; b.style.left = x + "px"; b.style.top = y + "px"; b.classList.toggle("is-left", x > W * 0.72); });
    let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; dust = Array.from({ length: Math.round((W * H) / 3400) }, () => [r() * W, r() * H, 0.4 + r() ** 5 * 1.5, r() * 6.3, 0.3 + r()]);
    paint(0);
  };
  const paint = (t) => {
    g.clearRect(0, 0, W, H); ex += (mx - ex) * 0.06; ey += (my - ey) * 0.06;
    g.fillStyle = "#fff"; for (const [x, y, r, ph, z] of dust) { g.globalAlpha = 0.18 + 0.3 * (0.5 + 0.5 * Math.sin(t / 1300 + ph)) + r * 0.12; g.beginPath(); g.arc(x - ex * 16 * z, y - ey * 16 * z, r, 0, 7); g.fill(); }
    g.globalAlpha = 1; g.lineWidth = 1.5; g.strokeStyle = "#f6353a"; const now = performance.now();
    for (const [k, t0] of lit) { const f = calm ? 1 : 1 - (1 - Math.min(1, (now - t0) / 800)) ** 3; for (const n of OWN[k]) { const a = P[k], b = P[n]; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); g.stroke(); } }
    const touched = new Set([...lit.keys()].flatMap((k) => [k, ...OWN[k]]));
    for (const [n, [x, y, m]] of Object.entries(P)) {
      const key = n in OWN, hot = touched.has(n); let r = Math.max(2, 6.6 - m * 1.25); if (n === "beta" && !calm) r *= 1 - 0.4 * Math.max(0, Math.sin(t / 900)) ** 8;
      const glow = g.createRadialGradient(x, y, 0, x, y, r * (key ? 7 : 4)); glow.addColorStop(0, hot ? "#f6353acc" : "#ffffff59"); glow.addColorStop(1, hot ? "#f6353a00" : "#ffffff00"); g.fillStyle = glow; g.beginPath(); g.arc(x, y, r * (key ? 7 : 4), 0, 7); g.fill();
      g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      if (key && !lit.has(n)) { g.globalAlpha = calm ? 0.8 : 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t / 600 + x)); g.strokeStyle = "#fff"; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r + 8, 0, 7); g.stroke(); g.globalAlpha = 1; g.strokeStyle = "#f6353a"; g.lineWidth = 1.5; }
      if (n === on) { g.beginPath(); g.arc(x, y, r + 10, 0, 7); g.lineWidth = 2; g.stroke(); g.lineWidth = 1.5; }
    }
  };
  const loop = (t) => { raf = 0; if (!seen) return; paint(t); if (!calm) raf = requestAnimationFrame(loop); };
  const pick = (b) => {
    toy.classList.add("is-used"); on = b.dataset.star; if (!lit.has(on)) lit.set(on, performance.now());
    keys.forEach((x) => x.setAttribute("aria-pressed", String(x === b))); b.classList.add("is-lit"); toy.classList.add("has-pic");
    pic.src = b.dataset.img; pic.alt = b.dataset.alt; if (!calm) pic.animate([{ opacity: 0, transform: "scale(1.03)" }, { opacity: 1, transform: "none" }], { duration: 450, easing: "ease-out" });
    name.textContent = b.dataset.name; say.textContent = b.dataset.note; count.textContent = lit.size === keys.length ? "That's Perseus. All eleven stars." : `${lit.size} of ${keys.length} lit`; if (calm) paint(0);
  };
  keys.forEach((b) => b.addEventListener("click", () => pick(b)));
  sky.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const b = sky.getBoundingClientRect(); mx = (e.clientX - b.left) / b.width - 0.5; my = (e.clientY - b.top) / b.height - 0.5; });
  new ResizeObserver(size).observe(sky);
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen && !raf) raf = requestAnimationFrame(loop); }).observe(sky);
})();
