/* ============================================================================
   DotPortrait: turns every bright pixel of a 1-bit dithered image into a
   particle that the pointer pushes away and a spring pulls home.

   Self-contained: no libraries, no build step. Copy this file into any site.

     const portrait = DotPortrait.create(containerElement, {
       src: "portrait-dither.png",   // same-origin URL or data: URI
       repelRadius: 80,
     });
     portrait.destroy();             // removes the canvas and all listeners

   The canvas fills its container (the image is fitted inside it, centred)
   and is transparent apart from the dots, so it sits on any dark ground.
   ========================================================================== */
const DotPortrait = (() => {
  "use strict";

  /* ---- CONFIG: every tunable value lives here ---------------------------- */
  const DEFAULTS = {
    src: "",                 // image URL (must be same-origin or a data: URI)
    threshold: 128,          // 0-255: pixels brighter than this become dots
    dotSize: 1,              // dot edge in screen pixels
    grain: 0.45,             // 0-1: how strong the dot pattern is over the clear picture

    repelRadius: 80,         // CSS px: how far from the cursor dots are pushed
    repelStrength: 2.6,      // push at the cursor's centre (CSS px per frame^2);
                             //   falls off smoothly to 0 at repelRadius
    springStiffness: 0.045,  // 0-1: how hard each dot is pulled back home
    friction: 0.86,          // 0-1: velocity kept per frame (lower = calmer)

    intro: true,             // dots fly in from random positions on load
    introDuration: 1500,     // ms for the fly-in
    introStagger: 0.35,      // 0-1: share of the intro spent staggering dots

    blockTouchScroll: false, // true: dragging on the portrait never scrolls the
                             //   page (touch-action: none). false: vertical
                             //   swipes still scroll; sideways drags push dots
    pauseOffscreen: true,    // stop all work while the canvas is scrolled away
    sleepThreshold: 0.02,    // image px: a dot this close to home and this slow sleeps
    backing: "",             // a CSS colour: fills the subject's outline (the image's
                             //   opaque pixels) under the dots, so whatever lies behind
                             //   the canvas is hidden by the person, not seen between dots
  };

  const STEP = 1000 / 60;    // fixed physics step, so 120 Hz screens feel the same

  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("DotPortrait: could not load " + src));
      img.src = src;
    });
  }

  function create(container, options) {
    const cfg = Object.assign({}, DEFAULTS, options || {});
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText =
      "position:absolute;left:0;top:0;width:100%;height:100%;display:block;" +
      "touch-action:" + (cfg.blockTouchScroll ? "none" : "pan-y") + ";";
    if (getComputedStyle(container).position === "static") container.style.position = "relative";
    container.appendChild(canvas);
    const ctx = canvas.getContext("2d");

    // Offscreen buffer at the size the portrait has on this screen, one buffer pixel per screen
    // pixel ("image px" below means these): dots are written here as
    // raw pixels, then the whole buffer is drawn to the visible canvas once.
    const buf = document.createElement("canvas");
    const bctx = buf.getContext("2d");

    let W = 0, H = 0, count = 0;
    let hx, hy, x, y, vx, vy, sx, sy, delay, colour; // per-dot typed arrays
    let imageData, pixels;                           // Uint32 view of the buffer
    let drawn, occ;                                  // each dot's drawn pixel; dots per pixel

    // Layout: where the image sits inside the canvas, in CSS px.
    let scale = 1, offX = 0, offY = 0, cssW = 0, cssH = 0, dpr = 1;

    const pointer = { x: 0, y: 0, active: false, lastMove: 0 };
    let peakV = 0;                     // the fastest active dot in the last step (image px per step)
    let rafId = 0, lastTime = 0, acc = 0, running = false, visible = true;
    let introStart = 0, introDone = !cfg.intro;
    let sil = null, silA = 1;          // the outline fill, and how far it has faded in
    let destroyed = false;
    const cleanups = [];

    /* ---- 1. Read the image, then draw it anew for this screen --------------
       The PNG is a pattern of dots one pixel wide. Squeezed by the browser to the size the layout asks
       for, that pattern beats against the screen's pixels and shows as light bands across the face. So
       it is never squeezed: the picture under the dots is averaged out of them (over two of the PNG's
       pixels at least, the width at which its every-other-pixel lines cancel), and the dots are laid
       again on the screen's own grid by error diffusion. One dot is then always one screen pixel. */
    let srcW = 0, srcH = 0, srcDot, srcMask;
    function readImage(img) {
      srcW = img.naturalWidth; srcH = img.naturalHeight;
      const c = document.createElement("canvas"); c.width = srcW; c.height = srcH;
      const g = c.getContext("2d", { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, srcW, srcH).data, n = srcW * srcH;
      srcDot = new Float32Array(n); srcMask = new Float32Array(n);
      for (let p = 0, i = 0; p < n; p++, i += 4) {
        const a = d[i + 3] / 255;
        srcMask[p] = a;
        srcDot[p] = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) * a > cfg.threshold ? 1 : 0;
      }
    }

    // averages a picture down (or up) to w x h, each new pixel over exactly `wide` of the old ones
    function resample(from, w, h, least) {
      const plan = (n, m) => {
        const step = n / m, wide = Math.max(step, least), taps = Math.ceil(wide) + 1;
        const at = new Int32Array(m), wt = new Float32Array(m * taps);
        for (let i = 0; i < m; i++) {
          const lo = (i + 0.5) * step - wide / 2, hi = lo + wide, first = Math.floor(lo);
          at[i] = first; let sum = 0;
          for (let k = 0; k < taps; k++) {
            const q = first + k, v = q < 0 || q >= n ? 0 : Math.max(0, Math.min(hi, q + 1) - Math.max(lo, q));
            wt[i * taps + k] = v; sum += v;
          }
          for (let k = 0; k < taps; k++) wt[i * taps + k] /= sum || 1;
        }
        return { at, wt, taps };
      };
      const X = plan(srcW, w), Y = plan(srcH, h), mid = new Float32Array(w * srcH), out = new Float32Array(w * h);
      const { at: xa, wt: xw, taps: xt } = X, { at: ya, wt: yw, taps: yt } = Y;
      for (let r = 0; r < srcH; r++) {
        const row = r * srcW, to = r * w;
        for (let i = 0, q = 0; i < w; i++) {
          let v = 0;
          for (let k = 0, o = row + xa[i]; k < xt; k++, q++) { const g = xw[q]; if (g !== 0) v += g * from[o + k]; }
          mid[to + i] = v;
        }
      }
      for (let j = 0; j < h; j++) for (let k = 0; k < yt; k++) {
        const g = yw[j * yt + k]; if (g === 0) continue;
        for (let i = 0, a = (ya[j] + k) * w, b = j * w; i < w; i++) out[b + i] += g * mid[a + i];
      }
      return out;
    }

    function buildParticles(w, h) {
      W = w; H = h;
      buf.width = W; buf.height = H;
      const tone = resample(srcDot, W, H, 2), mask = resample(srcMask, W, H, 1);
      // Floyd-Steinberg, left to right and back again, inside the outline only
      const rest = tone.slice(), level = new Uint8Array(W * H), g = cfg.grain;
      count = 0;
      for (let r = 0; r < H; r++) {
        const s = r & 1 ? -1 : 1;
        for (let k = 0, c = s > 0 ? 0 : W - 1; k < W; k++, c += s) {
          const p = r * W + c;
          if (mask[p] < 0.5) { level[p] = tone[p] * (1 - g) * 255; if (level[p] > 3) count++; continue; }
          const dot = rest[p] > 0.5 ? 1 : 0, e = rest[p] - dot;
          const ahead = c + s >= 0 && c + s < W, behind = c - s >= 0 && c - s < W;
          if (ahead) rest[p + s] += e * 0.4375;
          if (r + 1 < H) {
            if (behind) rest[p + W - s] += e * 0.1875;
            rest[p + W] += e * 0.3125;
            if (ahead) rest[p + W + s] += e * 0.0625;
          }
          level[p] = Math.min(255, (tone[p] + g * (dot - tone[p])) * 255 + 0.5);
          if (level[p] > 3) count++;
        }
      }

      hx = new Float32Array(count); hy = new Float32Array(count);
      x = new Float32Array(count);  y = new Float32Array(count);
      vx = new Float32Array(count); vy = new Float32Array(count);
      sx = new Float32Array(count); sy = new Float32Array(count);
      delay = new Float32Array(count);
      colour = new Uint32Array(count);   // white, as strong as the dot (little-endian RGBA)
      for (let p = 0, n = 0; p < level.length; p++) {
        if (level[p] <= 3) continue;
        hx[n] = x[n] = p % W; hy[n] = y[n] = (p / W) | 0;
        colour[n++] = ((level[p] << 24) | 0xffffff) >>> 0;
      }

      // The outline: every pixel the image covers, in the backing colour.
      if (cfg.backing) {
        sil = document.createElement("canvas");
        sil.width = W; sil.height = H;
        const sctx = sil.getContext("2d");
        sctx.fillStyle = cfg.backing;
        sctx.fillRect(0, 0, 1, 1);
        const c = sctx.getImageData(0, 0, 1, 1).data;
        const out = sctx.createImageData(W, H), o = out.data;
        for (let p = 0, i = 0; p < mask.length; p++, i += 4) {
          if (mask[p] <= 0) continue;
          o[i] = c[0]; o[i + 1] = c[1]; o[i + 2] = c[2]; o[i + 3] = mask[p] * 255 + 0.5;
        }
        sctx.putImageData(out, 0, 0);
      }

      imageData = bctx.createImageData(W, H);
      pixels = new Uint32Array(imageData.data.buffer);
      drawn = new Int32Array(count).fill(-1);
      occ = new Uint16Array(W * H);
    }

    function seedIntro() {
      for (let i = 0; i < count; i++) {
        // Start anywhere inside the image's frame, then fly home.
        sx[i] = Math.random() * W;
        sy[i] = Math.random() * H;
        x[i] = sx[i]; y[i] = sy[i];
        vx[i] = vy[i] = 0;
        delay[i] = Math.random() * cfg.introStagger;
      }
    }

    /* ---- Layout: the image fitted in the container, on whole screen pixels ---- */
    const target = () => {
      const k = Math.min(canvas.width / srcW, canvas.height / srcH, 1600 / Math.max(srcW, srcH));
      return [Math.max(1, Math.round(srcW * k)), Math.max(1, Math.round(srcH * k))];
    };
    function build() {
      const [w, h] = target();
      if (w === W && h === H) return false;
      buildParticles(w, h); buildGrid(); activeN = releasedN = 0;
      if (!introDone && introStart) seedIntro();     // resized while the dots are still flying in
      return true;
    }
    let later = 0, snapY = 0;
    function resize() {
      if (destroyed) return;
      const rect = container.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      const w = Math.max(1, Math.round(rect.width * dpr)), h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      cssW = w / dpr; cssH = h / dpr;
      // the canvas starts on a whole screen pixel too, or the browser would soften it
      const off = (v) => Math.round(v * dpr) / dpr - v;
      if (window.scrollY === 0) snapY = off(rect.top);
      canvas.style.width = cssW + "px"; canvas.style.height = cssH + "px";
      canvas.style.left = off(rect.left) + "px"; canvas.style.top = snapY + "px";
      if (!W) return;
      place(); draw();
      const [tw, th] = target();
      clearTimeout(later);                 // while the window is dragged the old dots stretch along
      if (tw !== W || th !== H) later = setTimeout(() => { if (!destroyed && build()) { place(); render(true); wake(); } }, 140);
    }
    function place() {
      const [w, h] = target();
      scale = w === W && h === H && Math.max(w, h) < 1600 ? 1 / dpr : Math.min(cssW / W, cssH / H);
      offX = Math.round((cssW - W * scale) / 2 * dpr) / dpr;
      offY = Math.round((cssH - H * scale) / 2 * dpr) / dpr;
    }

    /* ---- 2. Physics -------------------------------------------------------- */
    function stepIntro(now) {
      const t = Math.min(1, (now - introStart) / cfg.introDuration);
      const span = 1 - cfg.introStagger;
      for (let i = 0; i < count; i++) {
        const p = Math.min(1, Math.max(0, (t - delay[i]) / span));
        const e = easeOutCubic(p);
        x[i] = sx[i] + (hx[i] - sx[i]) * e;
        y[i] = sy[i] + (hy[i] - sy[i]) * e;
      }
      silA = easeOutCubic(t);
      if (t >= 1) introDone = true;
    }

    /* Only dots that move are simulated. A resting dot sits exactly at home,
       so a grid of home positions finds the ones the cursor reaches; they join
       the active list and leave it once they are home and still again. */
    const CELL = 16;                       // grid cell edge, image px
    let gridCols = 0, gridRows = 0, cellStart, cellItems;
    let active, isActive, activeN = 0;     // dots being simulated
    let released, releasedN = 0;           // dots that went to sleep this frame

    function buildGrid() {
      gridCols = Math.ceil(W / CELL); gridRows = Math.ceil(H / CELL);
      const cells = gridCols * gridRows;
      cellStart = new Int32Array(cells + 1);
      cellItems = new Int32Array(count);
      const cellOf = new Int32Array(count);
      for (let i = 0; i < count; i++) {
        const c = ((hy[i] / CELL) | 0) * gridCols + ((hx[i] / CELL) | 0);
        cellOf[i] = c; cellStart[c + 1]++;
      }
      for (let c = 0; c < cells; c++) cellStart[c + 1] += cellStart[c];
      const fill = cellStart.slice(0, cells);
      for (let i = 0; i < count; i++) cellItems[fill[cellOf[i]]++] = i;
      active = new Int32Array(count); isActive = new Uint8Array(count);
      released = new Int32Array(count);
    }

    function wakeNear(mx, my, R) {
      const R2 = R * R;
      const c0 = Math.max(0, ((mx - R) / CELL) | 0), c1 = Math.min(gridCols - 1, ((mx + R) / CELL) | 0);
      const r0 = Math.max(0, ((my - R) / CELL) | 0), r1 = Math.min(gridRows - 1, ((my + R) / CELL) | 0);
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const cell = r * gridCols + c;
          for (let j = cellStart[cell], e = cellStart[cell + 1]; j < e; j++) {
            const i = cellItems[j];
            if (isActive[i]) continue;
            const dx = hx[i] - mx, dy = hy[i] - my;
            if (dx * dx + dy * dy < R2) { isActive[i] = 1; active[activeN++] = i; }
          }
        }
      }
    }

    // One fixed physics step over the active dots.
    function stepPhysics() {
      const k = cfg.springStiffness, f = cfg.friction, rest = cfg.sleepThreshold;
      let mx = 0, my = 0, R = 0, R2 = 0, push = 0;
      const on = pointer.active;
      if (on) {
        // Cursor and radius in image pixels; push converted from CSS px.
        mx = (pointer.x - offX) / scale;
        my = (pointer.y - offY) / scale;
        R = cfg.repelRadius / scale; R2 = R * R;
        push = cfg.repelStrength / scale;
        wakeNear(mx, my, R);
      }
      let keep = 0; peakV = 0;
      for (let j = 0; j < activeN; j++) {
        const i = active[j];
        let ax = (hx[i] - x[i]) * k, ay = (hy[i] - y[i]) * k;  // spring home
        let inside = false;
        if (on) {
          const dx = x[i] - mx, dy = y[i] - my;
          const d2 = dx * dx + dy * dy;
          if (d2 < R2) {
            inside = true;
            const dist = Math.sqrt(d2) || 0.001;
            const fall = 1 - dist / R;            // 1 at the cursor, 0 at the edge
            const force = fall * fall * push;     // smooth quadratic falloff
            ax += (dx / dist) * force;
            ay += (dy / dist) * force;
          }
        }
        vx[i] = (vx[i] + ax) * f; vy[i] = (vy[i] + ay) * f;  // friction
        x[i] += vx[i]; y[i] += vy[i];                         // integrate
        const v = Math.abs(vx[i]) + Math.abs(vy[i]); if (v > peakV) peakV = v;
        const m = Math.abs(vx[i]) + Math.abs(vy[i]) + Math.abs(hx[i] - x[i]) + Math.abs(hy[i] - y[i]);
        if (!inside && m < rest) {
          x[i] = hx[i]; y[i] = hy[i]; vx[i] = vy[i] = 0;      // home: go to sleep
          isActive[i] = 0; released[releasedN++] = i;
        } else {
          active[keep++] = i;
        }
      }
      activeN = keep;
    }

    function snapHome() {
      x.set(hx); y.set(hy); vx.fill(0); vy.fill(0);
      if (isActive) { isActive.fill(0); activeN = 0; releasedN = 0; }
    }

    /* ---- 3. Drawing: raw pixels into one ImageData, one drawImage ---------
       Full redraw for the intro and for big dots. While the pointer plays with
       1px dots, only dots whose pixel changed are touched, and only the dirty
       rectangle is uploaded: a few hundred dots move, not all of them. */
    function pixelIndex(i) {
      const px = (x[i] + 0.5) | 0, py = (y[i] + 0.5) | 0;
      return (px >= 0 && px < W && py >= 0 && py < H) ? py * W + px : -1;
    }

    function redrawDot(i, box) {
      const idx = pixelIndex(i), old = drawn[i];
      if (idx === old) return;
      if (old >= 0) {
        if (--occ[old] === 0) pixels[old] = 0;
        const ox = old % W, oy = (old / W) | 0;
        if (ox < box[0]) box[0] = ox; if (ox > box[2]) box[2] = ox;
        if (oy < box[1]) box[1] = oy; if (oy > box[3]) box[3] = oy;
      }
      if (idx >= 0) {
        occ[idx]++; pixels[idx] = colour[i];
        const nx = idx % W, ny = (idx / W) | 0;
        if (nx < box[0]) box[0] = nx; if (nx > box[2]) box[2] = nx;
        if (ny < box[1]) box[1] = ny; if (ny > box[3]) box[3] = ny;
      }
      drawn[i] = idx;
    }

    const dirty = [0, 0, 0, 0];
    function renderIncremental() {
      dirty[0] = W; dirty[1] = H; dirty[2] = -1; dirty[3] = -1;
      for (let j = 0; j < activeN; j++) redrawDot(active[j], dirty);
      for (let j = 0; j < releasedN; j++) redrawDot(released[j], dirty);
      releasedN = 0;
      if (dirty[2] >= 0) {
        bctx.putImageData(imageData, 0, 0, dirty[0], dirty[1], dirty[2] - dirty[0] + 1, dirty[3] - dirty[1] + 1);
        draw();
      }
    }

    function render(full) {
      const s = cfg.dotSize | 0 || 1;
      if (s === 1 && !full) { renderIncremental(); return; }
      pixels.fill(0);
      if (s === 1) {
        occ.fill(0);
        for (let i = 0; i < count; i++) {
          const idx = pixelIndex(i);
          drawn[i] = idx;
          if (idx >= 0) { occ[idx]++; pixels[idx] = colour[i]; }
        }
      } else {
        for (let i = 0; i < count; i++) {
          const px0 = (x[i] + 0.5) | 0, py0 = (y[i] + 0.5) | 0;
          for (let oy = 0; oy < s; oy++) {
            const py = py0 + oy; if (py < 0 || py >= H) continue;
            const row = py * W;
            for (let ox = 0; ox < s; ox++) {
              const px = px0 + ox; if (px >= 0 && px < W) pixels[row + px] = colour[i];
            }
          }
        }
      }
      bctx.putImageData(imageData, 0, 0);
      draw();
    }

    function draw() {
      if (!W) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // At rest the buffer lands on the screen's pixels one to one; only a window being dragged scales it.
      ctx.imageSmoothingEnabled = Math.abs(scale * dpr - 1) > 1e-6;
      ctx.imageSmoothingQuality = "high";
      if (sil) {
        ctx.globalAlpha = silA;
        ctx.drawImage(sil, offX, offY, W * scale, H * scale);
        ctx.globalAlpha = 1;
      }
      ctx.drawImage(buf, offX, offY, W * scale, H * scale);
    }

    /* ---- The loop: runs only while something moves ------------------------ */
    function frame(now) {
      rafId = 0;
      if (destroyed || !visible) { running = false; return; }
      if (!lastTime) lastTime = now;
      acc += Math.min(100, now - lastTime);
      lastTime = now;

      const full = !introDone;
      if (full) {
        stepIntro(now);
        acc = 0;
      } else {
        let steps = 0;
        while (acc >= STEP && steps < 3) { stepPhysics(); acc -= STEP; steps++; }
        if (acc > STEP) acc = 0;           // too far behind: drop the backlog
      }
      render(full);

      // Sleep once every dot is home and the pointer is away.
      if (introDone && !pointer.active && activeN === 0) {
        render(true);                      // one exact redraw
        running = false; lastTime = 0; acc = 0;
        return;
      }
      // A resting cursor: the hole has settled around it, so pause until the pointer moves again.
      // (dots at the rim of the hole keep a tiny chatter, so the test is on screen: under 0.1 CSS px a frame)
      if (introDone && pointer.active && now - pointer.lastMove > 300 && peakV * scale < 0.1) {
        running = false; lastTime = 0; acc = 0;
        return;
      }
      rafId = requestAnimationFrame(frame);
    }

    function wake() {
      if (running || destroyed || !visible || reduced.matches || !count) return;
      running = true; lastTime = 0; acc = STEP;
      rafId = requestAnimationFrame(frame);
    }

    /* ---- Pointer events (mouse, pen and touch) ---------------------------- */
    function toLocal(e) {
      const r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
    }
    function onMove(e) { toLocal(e); pointer.active = true; pointer.lastMove = performance.now(); wake(); }
    function onLeave() { pointer.active = false; wake(); }

    function on(target, type, fn, opts) {
      target.addEventListener(type, fn, opts);
      cleanups.push(() => target.removeEventListener(type, fn, opts));
    }

    function bindInteraction() {
      on(canvas, "pointermove", onMove, { passive: true });
      on(canvas, "pointerdown", onMove, { passive: true });
      on(canvas, "pointerleave", onLeave);
      on(canvas, "pointercancel", onLeave); // a vertical swipe became a scroll
      on(canvas, "pointerup", (e) => { if (e.pointerType !== "mouse") onLeave(); });
    }

    /* ---- Start ------------------------------------------------------------ */
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    cleanups.push(() => ro.disconnect(), () => clearTimeout(later));
    on(window, "resize", resize, { passive: true });   // also a zoom, or a move to another screen

    if (cfg.pauseOffscreen && "IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        visible = entries[entries.length - 1].isIntersecting;
        if (visible) wake(); else pointer.active = false;
      });
      io.observe(container);
      cleanups.push(() => io.disconnect());
    }

    // Switching reduced motion on mid-session: settle and stop at once.
    const onReducedChange = () => {
      if (reduced.matches && count) { cancelAnimationFrame(rafId); running = false; introDone = true; silA = 1; snapHome(); render(true); }
    };
    reduced.addEventListener("change", onReducedChange);
    cleanups.push(() => reduced.removeEventListener("change", onReducedChange));

    const ready = loadImage(cfg.src).then((img) => {
      if (destroyed) return;
      readImage(img);
      resize(); build(); place();
      if (reduced.matches) {         // static image, no animation, no listeners
        introDone = true; silA = 1; render(true);
        return;
      }
      bindInteraction();
      if (cfg.intro) { seedIntro(); introDone = false; introStart = performance.now(); silA = 0; }
      render(true);
      wake();
    });

    return {
      canvas,
      ready,                                   // resolves once the dots are built
      get count() { return count; },
      get running() { return running; },
      destroy() {
        destroyed = true;
        cancelAnimationFrame(rafId);
        cleanups.forEach((fn) => fn());
        canvas.remove();
      },
    };
  }

  return { create, DEFAULTS };
})();

if (typeof window !== "undefined") window.DotPortrait = DotPortrait;
