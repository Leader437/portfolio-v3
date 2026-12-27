/* Réno Énergie: they find where a house loses heat, so here is a thermal camera for their site. The same
   screenshot twice, once in heat colours, seen through a round lens that follows the pointer (or a finger).
   Pass it over a warm spot and I say what is there. The buttons under it do the same for a keyboard. */
(() => {
  "use strict";
  const toy = document.querySelector("[data-heat]"); if (!toy) return;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, view = toy.querySelector(".heat__view"), spots = [...toy.querySelectorAll("[data-spot]")], say = toy.querySelector("[data-say]"), count = toy.querySelector("[data-count]");
  const at = spots.map((b) => b.dataset.spot.split(" ").map(Number)), marks = at.map(([x, y], i) => { const m = document.createElement("span"); m.className = "heat__mark"; m.textContent = i + 1; m.style.left = x + "%"; m.style.top = y + "%"; m.setAttribute("aria-hidden", "true"); view.append(m); return m; });
  let x = 62, y = 40, tx = 62, ty = 40, on = -1, used = false, raf = 0, seen = false;
  const found = new Set();
  const pick = (i) => {
    if (i === on) return; on = i;
    spots.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
    if (i < 0) return;
    found.add(i); marks[i].classList.add("is-found"); spots[i].classList.add("is-found"); say.textContent = spots[i].dataset.note;
    count.textContent = found.size === spots.length ? "All found. No leaks." : `${found.size} of ${spots.length} found`;
  };
  const near = () => { const w = view.clientWidth, h = view.clientHeight, r = Math.min(w * 0.11, 130); let best = -1, d0 = r; at.forEach(([a, b], i) => { const d = Math.hypot(((a - x) / 100) * w, ((b - y) / 100) * h); if (d < d0) { d0 = d; best = i; } }); return best; };
  const frame = (t) => {
    raf = 0; if (!seen) return;
    if (!used && !calm) { tx = 58 + Math.sin(t / 2300) * 25; ty = 47 + Math.sin(t / 1500) * 20; }        // nobody holds the camera yet: it looks around
    x += (tx - x) * (calm ? 1 : 0.16); y += (ty - y) * (calm ? 1 : 0.16);
    view.style.setProperty("--x", x.toFixed(2) + "%"); view.style.setProperty("--y", y.toFixed(2) + "%");
    if (used) { const i = near(); if (i >= 0) pick(i); }
    if (!used || Math.abs(tx - x) + Math.abs(ty - y) > 0.05) wake();
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const point = (e) => { const b = view.getBoundingClientRect(); used = true; toy.classList.add("is-used"); tx = ((e.clientX - b.left) / b.width) * 100; ty = Math.max(0, Math.min(100, ((e.clientY - b.top) / b.height) * 100)); wake(); };
  view.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" || e.buttons) point(e); });
  view.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") view.setPointerCapture?.(e.pointerId); point(e); });
  spots.forEach((b, i) => b.addEventListener("click", () => { used = true; toy.classList.add("is-used"); [tx, ty] = at[i]; pick(i); wake(); }));
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen) wake(); }).observe(view);
})();
