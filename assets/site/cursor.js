/* ============================================================================
   The cursor: a dot on the pointer and a ring that glides after it.
   - They take the opposite colour of what really lies under them, read from the
     page itself (backgrounds, and the pixels of pictures and films), with a thin
     outline of the other colour, so they show on anything. (An inverting blend looked alike but made the browser blend
     every frame of the animated portrait under it.)
   - The ring stretches a little along a fast move.
   - Over a link or button the ring swells into a soft tinted disc;
     over [data-cursor="Label"] it becomes a cobalt badge with that word; over
     the portrait or the dotted name ([data-cursor-size="lg"]) it opens into a
     wide thin lens. A press squeezes it.
   - Buttons lean toward the pointer (magnetic), and spring back on leave.
   Only with a mouse or trackpad (hover + fine pointer) and without reduced
   motion; otherwise the system cursor stays and none of this runs.

   Kept light: the dot and the ring are two small fixed layers with no blending,
   moved only by transform; a frame writes, never reads layout,
   except a magnetic button's box, measured once when the pointer enters it;
   the hover state is worked out only when the element under the pointer
   changes; the loop sleeps once the ring has caught up and every button is
   back in place.
   ========================================================================== */
(() => {
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  if (!fine.matches || calm.matches) return;

  const root = document.documentElement;
  const ring = document.createElement("div");
  ring.className = "cursor-ring";
  ring.setAttribute("aria-hidden", "true");
  ring.innerHTML = '<span class="cursor-ring__disc"></span><span class="cursor-ring__label"></span>';
  const dot = document.createElement("div");
  dot.className = "cursor-dot";
  dot.setAttribute("aria-hidden", "true");
  document.body.append(ring, dot);
  const label = ring.querySelector(".cursor-ring__label");
  // until the first move the system's own pointer stays: a fresh page never starts with no cursor at all

  const p = { x: -100, y: -100 };       // the pointer
  const r = { x: -100, y: -100 };       // the ring, easing after it
  let raf = 0, seen = false, state = "", lastTarget = null, magnet = null, mBox = null;
  const MAG = ".btn, [data-magnetic]";   // (the nav's logo and toggle ride the nav's own morph, which moves them by translate)
  const settling = new Set();           // buttons springing back after the pointer left

  const setState = (s, text) => {
    if (s === state && (s !== "label" || label.textContent === text)) return;
    ring.classList.remove("is-link", "is-label", "is-lens");
    dot.classList.toggle("is-hidden", s === "label");
    if (s) ring.classList.add("is-" + s);
    if (s === "label") label.textContent = text;
    state = s;
  };

  /* ---- what is under the pointer: dark or light? From the top down, the first thing that covers it decides:
     a picture or a film by its own pixels there, anything else by its background colour. */
  const PAINTED = ".walk__screen canvas, .scrub__view canvas";      // canvases that hold a picture; the dotted ones are see-through
  const tiny = document.createElement("canvas"); tiny.width = tiny.height = 1;
  const tg = tiny.getContext("2d", { willReadFrequently: true });
  const luma = (R, G, B) => (0.299 * R + 0.587 * G + 0.114 * B) / 255;
  const pixel = (el, x, y) => {
    const w = el.naturalWidth || el.videoWidth || (el.tagName === "CANVAS" && el.width), h = el.naturalHeight || el.videoHeight || (el.tagName === "CANVAS" && el.height);
    if (!w || !h) return null;
    const b = el.getBoundingClientRect(), cs = getComputedStyle(el), fill = cs.objectFit === "fill" || el.tagName === "CANVAS" && cs.objectFit !== "cover";
    const kx = b.width / w, ky = b.height / h, k = Math.max(kx, ky), at = cs.objectPosition.split(" ").map((v) => (v.endsWith("%") ? parseFloat(v) / 100 : 0.5));
    const sx = fill ? (x - b.left) / kx : (x - b.left - (b.width - w * k) * at[0]) / k, sy = fill ? (y - b.top) / ky : (y - b.top - (b.height - h * k) * at[1]) / k;
    const a = 14 / (fill ? kx : k);                                 // about the size of the ring, as one pixel
    try {
      tg.clearRect(0, 0, 1, 1); tg.drawImage(el, Math.max(0, Math.min(w - a, sx - a / 2)), Math.max(0, Math.min(h - a, sy - a / 2)), a, a, 0, 0, 1, 1);
      const d = tg.getImageData(0, 0, 1, 1).data; return d[3] < 128 ? null : luma(d[0], d[1], d[2]);
    } catch { return null; }
  };
  const under = (x, y) => {
    for (const el of document.elementsFromPoint(x, y)) {
      const cs = getComputedStyle(el); if (+cs.opacity < 0.5) continue;
      if (/^(IMG|VIDEO)$/.test(el.tagName) || el.matches(PAINTED)) { const v = pixel(el, x, y); if (v !== null) return v; }
      const c = cs.backgroundColor.match(/^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?/);
      if (c && (c[4] === undefined || +c[4] > 0.5)) return luma(+c[1], +c[2], +c[3]);
      if (el.matches(".nav")) return 0;
    }
    return 1;
  };
  let onLight = null, read = 0, later = 0;
  const ground = () => {
    clearTimeout(later); later = 0; read = performance.now(); if (!seen) return;
    const v = under(p.x, p.y), light = onLight === null ? v > 0.45 : v > (onLight ? 0.4 : 0.5);   // a little slack, so a grey does not make it blink
    if (light !== onLight) { onLight = light; ring.classList.toggle("on-light", light); dot.classList.toggle("on-light", light); }
  };
  // at most seven times a second while it moves, and once more where it stops
  const groundSoon = () => { if (later) return; later = setTimeout(ground, Math.max(0, 140 - (performance.now() - read))); };

  const look = (t) => {
    if (t === lastTarget) return;       // same element: nothing to work out
    lastTarget = t;
    const ok = t && t.closest;
    // over [data-cursor-native] (the portrait) the page's own pointer shows, as in the portrait's first demo
    const native = !!(ok && t.closest("[data-cursor-native]"));
    ring.classList.toggle("is-away", native); dot.classList.toggle("is-away", native);
    const labelled = ok && t.closest("[data-cursor]");
    if (labelled) setState("label", labelled.getAttribute("data-cursor"));
    else if (ok && t.closest('[data-cursor-size="lg"]')) setState("lens");
    else if (ok && t.closest("a, button, [role='button'], label, summary")) setState("link");
    else setState("");
    const m = (ok && t.closest(MAG)) || null;
    if (m !== magnet) {
      if (magnet) settling.add(magnet);
      magnet = m;
      if (m) {
        settling.delete(m);
        if (!m._mag) m._mag = { x: 0, y: 0 };
        const b = m.getBoundingClientRect();   // once, on entry; less the lean it may still carry
        mBox = { cx: b.left + b.width / 2 - m._mag.x, cy: b.top + b.height / 2 - m._mag.y };
      }
    }
  };

  const tick = () => {
    raf = 0;
    let tx = p.x, ty = p.y, busy = false;
    if (magnet && mBox) {
      // the ring is drawn a little toward the button's centre; the button leans toward the pointer
      tx += (mBox.cx - p.x) * 0.3; ty += (mBox.cy - p.y) * 0.3;
      const m = magnet._mag, mx = (p.x - mBox.cx) * 0.22, my = (p.y - mBox.cy) * 0.3;
      m.x += (mx - m.x) * 0.25; m.y += (my - m.y) * 0.25;
      magnet.style.translate = `${m.x.toFixed(2)}px ${m.y.toFixed(2)}px`;
      if (Math.abs(mx - m.x) + Math.abs(my - m.y) > 0.05) busy = true;
    }
    settling.forEach((b) => {
      const m = b._mag; m.x *= 0.75; m.y *= 0.75;
      if (Math.abs(m.x) + Math.abs(m.y) < 0.05) { m.x = m.y = 0; b.style.translate = ""; settling.delete(b); }
      else { b.style.translate = `${m.x.toFixed(2)}px ${m.y.toFixed(2)}px`; busy = true; }
    });
    const dx = tx - r.x, dy = ty - r.y;
    r.x += dx * 0.3; r.y += dy * 0.3;
    const speed = Math.hypot(dx, dy);
    if (speed > 0.15) busy = true;
    else { r.x = tx; r.y = ty; }
    // a stretch along a fast move (not while it carries a word)
    const st = state === "label" || speed < 1 ? 0 : Math.min(speed / 300, 0.22);
    ring.style.transform = st
      ? `translate3d(${r.x.toFixed(1)}px, ${r.y.toFixed(1)}px, 0) rotate(${(Math.atan2(dy, dx) * 57.2958).toFixed(1)}deg) scale(${(1 + st).toFixed(3)}, ${(1 - st * 0.6).toFixed(3)})`
      : `translate3d(${r.x.toFixed(1)}px, ${r.y.toFixed(1)}px, 0)`;
    if (busy) raf = requestAnimationFrame(tick);
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };

  window.addEventListener("pointermove", (e) => {
    if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    p.x = e.clientX; p.y = e.clientY;
    // the dot sits on the pointer at once, straight from the event
    dot.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
    if (!seen) { seen = true; root.classList.add("has-cursor"); ground(); r.x = p.x; r.y = p.y; ring.classList.add("is-on"); dot.classList.add("is-on"); }
    if (e.target !== lastTarget) ground(); else groundSoon();
    look(e.target);
    wake();
  }, { passive: true });

  // what lies under a still pointer changes as the page scrolls: checked once the scroll settles,
  // not on every scroll frame (a hit test per frame fought the smooth scroll)
  let st = 0;
  window.addEventListener("scroll", () => {
    if (!seen) return;
    groundSoon();
    clearTimeout(st);
    st = setTimeout(() => { ground(); lastTarget = null; look(document.elementFromPoint(p.x, p.y)); if (magnet) wake(); }, 90);
  }, { passive: true });
  // a film or a section can change under a pointer that rests
  setInterval(() => { if (seen && !document.hidden && performance.now() - read > 600) ground(); }, 700);
  document.addEventListener("pointerdown", () => ring.classList.add("is-down"));
  document.addEventListener("pointerup", () => ring.classList.remove("is-down"));
  document.addEventListener("mouseleave", () => {
    ring.classList.remove("is-on"); dot.classList.remove("is-on"); seen = false; lastTarget = null;
    if (magnet) { settling.add(magnet); magnet = null; wake(); }
  });

  // a switch to touch or to reduced motion hands the pointer back to the system
  const off = () => { if (!fine.matches || calm.matches) { root.classList.remove("has-cursor"); ring.remove(); dot.remove(); } };
  fine.addEventListener?.("change", off);
  calm.addEventListener?.("change", off);
})();
