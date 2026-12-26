/* ============================================================================
   DOT BOARD: the Stack section. One square board of small dots, the same idea
   as the dotted portrait in the hero. Point at a tool's name (or tab to it, or
   tap it) and the dots swell and colour into that tool's logo, in a wave that
   starts beside the name. Nothing flies: every dot stays where it is and only
   changes size and colour. At rest nothing runs.

   Markup: [data-board] holds the buttons ([data-logo], [data-note]), the note
   ([data-board-note]), a live region ([data-board-live]) and the <canvas>.
   With reduced motion the logo changes at once and the dots ignore the pointer.
   ========================================================================== */
(() => {
  "use strict";
  const root = document.querySelector("[data-board]");
  if (!root) return;
  const canvas = root.querySelector("canvas"), ctx = canvas.getContext("2d");
  const names = [...root.querySelectorAll("[data-logo]")];
  const note = root.querySelector("[data-board-note]");
  const live = root.querySelector("[data-board-live]");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const WAVE = 360, TURN = 460;                   // ms: the wave's crossing, and one dot's change
  const OFF = { s: 0.18, r: 245, g: 245, b: 244, a: 0.26 }; // a dot at rest: size is a share of the pitch
  const LENS = 92;                                // px: how far round the pointer dots swell
  const INTRO = ["react", "gsap", "figma"];       // after the first logo, shown once, then the board rests

  let N = 0, size = 0, pitch = 0, dpr = 1;
  let cur, from, to, delay;                       // five numbers a dot: size, r, g, b, alpha
  let current = names.find((b) => b.getAttribute("aria-pressed") === "true") || names[0];
  let start = 0, moving = false, raf = 0, seen = false, introTimer = 0;
  const lens = { x: 0, y: 0, tx: 0, ty: 0, k: 0, on: false };
  const images = new Map(), sampled = new Map();

  const load = (btn) => {
    const src = btn.dataset.logo;
    if (!images.has(src)) {
      const get = () => new Promise((ok, no) => {
        const im = new Image();
        im.onload = () => ok(im); im.onerror = no; im.src = src;
      });
      // a dropped request is tried once more, then forgotten, so the next hover asks for it again
      const p = get().catch(() => new Promise((r) => setTimeout(r, 400)).then(get));
      p.catch(() => images.delete(src));
      images.set(src, p);
    }
    return images.get(src);
  };

  /* a logo read onto the board: each dot takes the average colour of its cell, and swells with how
     much of the cell the logo covers */
  const sample = async (btn) => {
    const key = btn.dataset.logo + "|" + N;
    if (sampled.has(key)) return sampled.get(key);
    const n = N, im = await load(btn), Q = 4;
    const ratio = im.naturalWidth / im.naturalHeight;
    let w = Math.sqrt(0.46 * ratio) * n, h = w / ratio;       // logos share one area, so none looks small
    const k = Math.min(1, (n * 0.96) / w, (n * 0.84) / h);
    w *= k; h *= k;
    const c = document.createElement("canvas");
    c.width = c.height = n * Q;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.imageSmoothingQuality = "high";
    g.drawImage(im, ((n - w) / 2) * Q, ((n - h) / 2) * Q, w * Q, h * Q);
    const px = g.getImageData(0, 0, n * Q, n * Q).data;
    const ink = btn.hasAttribute("data-ink");                 // a black logo is shown in white
    const out = new Float32Array(n * n * 5);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let r = 0, gr = 0, b = 0, a = 0;
      for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) {
        const p = ((y * Q + j) * n * Q + x * Q + i) * 4, al = px[p + 3];
        r += px[p] * al; gr += px[p + 1] * al; b += px[p + 2] * al; a += al;
      }
      const o = (y * n + x) * 5, cover = a / (Q * Q * 255);
      if (a) { r /= a; gr /= a; b /= a; }
      const dark = 0.299 * r + 0.587 * gr + 0.114 * b < 42;   // black inside a colour logo stays unlit
      if (cover < 0.14 || (dark && !ink)) { out.set([OFF.s, OFF.r, OFF.g, OFF.b, OFF.a], o); continue; }
      out.set(ink ? [0.86 * Math.sqrt(cover), 245, 245, 244, 1] : [0.86 * Math.sqrt(cover), r, gr, b, 1], o);
    }
    sampled.set(key, out);
    return out;
  };

  const back = (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);   // a small overshoot

  const draw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const rest = new Path2D();
    for (let i = 0; i < N * N; i++) {
      const o = i * 5, x = ((i % N) + 0.5) * pitch, y = (((i / N) | 0) + 0.5) * pitch;
      let s = cur[o], a = cur[o + 4];
      if (lens.k > 0.01) {
        const d = Math.hypot(x - lens.x, y - lens.y);
        if (d < LENS) {
          const f = (1 - d / LENS) * (1 - d / LENS) * lens.k;
          s = Math.min(0.98, s + f * 0.5); a = Math.min(1, a + f * 0.6);
        }
      }
      const r = (s * pitch) / 2;
      if (a <= OFF.a + 0.001) { rest.rect(x - r * 0.89, y - r * 0.89, r * 1.78, r * 1.78); continue; }   // under 2px: a square reads the same and draws faster
      ctx.fillStyle = `rgba(${cur[o + 1] | 0},${cur[o + 2] | 0},${cur[o + 3] | 0},${a.toFixed(2)})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
    }
    ctx.fillStyle = `rgba(${OFF.r},${OFF.g},${OFF.b},${OFF.a})`;
    ctx.fill(rest);
  };

  const advance = (now) => {
    const t = now - start;
    let busy = false;
    for (let i = 0; i < N * N; i++) {
      const o = i * 5, p = Math.min(1, Math.max(0, (t - delay[i]) / TURN));
      if (p < 1) busy = true;
      // the old dot shrinks to rest, then the new one swells in its own colour: no muddy in-between
      if (p < 0.4) {
        const e = p / 0.4;
        cur[o] = from[o] + (OFF.s - from[o]) * e;
        cur[o + 1] = from[o + 1]; cur[o + 2] = from[o + 2]; cur[o + 3] = from[o + 3];
        cur[o + 4] = from[o + 4] + (OFF.a - from[o + 4]) * e;
      } else {
        const q = (p - 0.4) / 0.6;
        cur[o] = Math.max(0.05, OFF.s + (to[o] - OFF.s) * back(q));
        cur[o + 1] = to[o + 1]; cur[o + 2] = to[o + 2]; cur[o + 3] = to[o + 3];
        cur[o + 4] = OFF.a + (to[o + 4] - OFF.a) * Math.min(1, q * 2);
      }
    }
    moving = busy;
  };

  const frame = (now) => {
    raf = 0;
    if (moving) advance(now);
    lens.x += (lens.tx - lens.x) * 0.22; lens.y += (lens.ty - lens.y) * 0.22;
    lens.k += ((lens.on ? 1 : 0) - lens.k) * 0.14;
    draw();
    const lensBusy = lens.on ? Math.abs(lens.tx - lens.x) + Math.abs(lens.ty - lens.y) > 0.3 || lens.k < 0.99 : lens.k > 0.01;
    if (moving || lensBusy) wake();
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };

  /* show a tool. The text changes at once; the board follows as soon as its logo is read */
  const show = async (btn, instant) => {
    current = btn;
    names.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    note.textContent = btn.dataset.note;
    let next;
    try { next = await sample(btn); } catch (e) { return; }
    if (btn !== current || next.length !== cur.length) return;   // another name was picked meanwhile
    to = next;
    if (instant || reduced) { cur.set(to); moving = false; draw(); return; }
    from.set(cur);
    const b = btn.getBoundingClientRect(), c = canvas.getBoundingClientRect();
    const ox = Math.min(c.width, Math.max(0, b.left + b.width / 2 - c.left));
    const oy = Math.min(c.height, Math.max(0, b.top + b.height / 2 - c.top));
    const far = Math.hypot(Math.max(ox, c.width - ox), Math.max(oy, c.height - oy));
    for (let i = 0; i < N * N; i++) {
      delay[i] = (Math.hypot(((i % N) + 0.5) * pitch - ox, (((i / N) | 0) + 0.5) * pitch - oy) / far) * WAVE;
    }
    start = performance.now(); moving = true; wake();
  };

  const pick = (btn, say) => {
    clearTimeout(introTimer); seen = true;
    if (say) live.textContent = btn.textContent.trim() + ". " + btn.dataset.note;
    if (btn !== current) show(btn);
  };

  const layout = () => {
    const w = canvas.clientWidth;
    if (!w) return;
    const n = w < 420 ? 52 : 68, d = Math.min(2, window.devicePixelRatio || 1);
    if (w === size && n === N && d === dpr) return;
    const fresh = n !== N;
    size = w; N = n; dpr = d; pitch = w / n;
    canvas.width = canvas.height = Math.round(w * d);
    if (fresh) {
      cur = new Float32Array(n * n * 5); from = new Float32Array(n * n * 5); delay = new Float32Array(n * n);
      for (let i = 0; i < n * n; i++) cur.set([OFF.s, OFF.r, OFF.g, OFF.b, OFF.a], i * 5);
      moving = false;
      if (seen || reduced) show(current, true);
    }
    draw();
  };

  names.forEach((btn) => {
    if (finePointer) btn.addEventListener("pointerenter", () => pick(btn));
    btn.addEventListener("focus", () => { if (btn.matches(":focus-visible")) pick(btn, true); });
    btn.addEventListener("click", () => pick(btn, true));
  });
  // a click on the board itself goes on to the next tool
  canvas.addEventListener("click", () => pick(names[(names.indexOf(current) + 1) % names.length]));
  if (finePointer && !reduced) {
    canvas.addEventListener("pointermove", (e) => {
      const r = canvas.getBoundingClientRect();
      lens.tx = e.clientX - r.left; lens.ty = e.clientY - r.top;
      if (!lens.on) { lens.on = true; if (lens.k < 0.05) { lens.x = lens.tx; lens.y = lens.ty; } }
      wake();
    });
    canvas.addEventListener("pointerleave", () => { lens.on = false; wake(); });
  }

  layout();
  new ResizeObserver(layout).observe(canvas);

  // logos are fetched a little before the section arrives
  const ahead = new IntersectionObserver((es) => {
    if (!es[es.length - 1].isIntersecting) return;
    ahead.disconnect();
    names.forEach((b) => load(b).catch(() => {}));
  }, { rootMargin: "800px" });
  ahead.observe(root);

  if (!reduced) {
    const first = new IntersectionObserver((es) => {
      if (!es[es.length - 1].isIntersecting) return;
      first.disconnect();
      if (seen) return;
      seen = true;
      show(current);
      let i = 0;
      const step = () => {
        const id = INTRO[i++], btn = id && names.find((b) => b.dataset.tool === id);
        if (!btn) return;
        show(btn);
        introTimer = setTimeout(step, 1400);
      };
      introTimer = setTimeout(step, 1500);
    }, { threshold: 0.45 });
    first.observe(canvas);
  }
})();
