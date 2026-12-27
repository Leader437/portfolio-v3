/* ============================================================================
   ONE PAGE, TAKEN APART (#stack): a web page made of dots, in 3D. It gathers as
   the section arrives, comes apart into five layers while you scroll, and closes
   into one page again. The layer in turn lights up and its tools' logos stand
   over it. Point at a layer's name to light it; click it to go to its place.
   Plain WebGL, no library; the same dots as journey.html.
   Reduced motion: the page rests open, every layer lit; names still light theirs.
   No WebGL or no script: the heading and the list of tools, as they are.
   ========================================================================== */
(() => {
  "use strict";
  const root = document.querySelector("[data-layers]");
  if (!root) return;
  const canvas = root.querySelector(".layers__dots"), stage = root.querySelector(".layers__stage");
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const { sin, cos, sqrt, abs, min, max, floor, PI } = Math, TAU = PI * 2, L = 5;
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const mix = (a, b, t) => a + (b - a) * t;

  /* ---- the page lies flat: x across, z down it (its top is far away), y up.
     Each layer is drawn on the same page, so closed they read as one. [x, y, z, tone] */
  const X = 0.95, Z = 0.64;
  const line = (x0, z0, x1, z1, y = 0, w = 0.012) => { const t = rnd(); return [mix(x0, x1, t) + (rnd() - 0.5) * w, y, mix(z0, z1, t) + (rnd() - 0.5) * w]; };
  const edge = (x0, z0, x1, z1, y) => {
    const w = x1 - x0, h = z1 - z0, f = rnd() * (w + h);
    return f < w ? line(x0, 0, x1, 0, y).map((v, i) => (i === 2 ? v + (rnd() < 0.5 ? z0 : z1) : v)) : line(0, z0, 0, z1, y).map((v, i) => (i === 0 ? v + (rnd() < 0.5 ? x0 : x1) : v));
  };
  const fill = (x0, z0, x1, z1, y = 0) => [mix(x0, x1, rnd()), y, mix(z0, z1, rnd())];
  const block = (x0, z0, x1, z1, h) => {                 // a slab: its lid, its rim, its corners
    const k = rnd();
    if (k < 0.62) return fill(x0, z0, x1, z1, h);
    const p = edge(x0, z0, x1, z1, 0); p[1] = k < 0.8 ? h : rnd() * h; return p;
  };
  const LAYERS = [
    // design: the frame with its handles, the drawing on it, and the cursor
    () => {
      const k = rnd();
      if (k < 0.24) return [...edge(-X, -Z, X, Z, 0), 0];
      if (k < 0.36) { const s = 0.045, cx = rnd() < 0.5 ? -X : X, cz = rnd() < 0.5 ? -Z : Z; return [...fill(cx - s, cz - s, cx + s, cz + s, 0.012), 1]; }
      if (k < 0.42) return [...line(-0.84, -0.5, -0.62, -0.5), 0];
      if (k < 0.47) { const n = floor(rnd() * 3); return [...line(0.4 + n * 0.17, -0.5, 0.5 + n * 0.17, -0.5), 0]; }
      if (k < 0.62) { const n = floor(rnd() * 2); return [...line(-0.84, -0.26 + n * 0.13, n ? -0.24 : -0.08, -0.26 + n * 0.13, 0, 0.05), 0]; }
      if (k < 0.7) { const n = floor(rnd() * 3); return [...line(-0.84, 0.04 + n * 0.07, n === 2 ? -0.5 : -0.3, 0.04 + n * 0.07), 0]; }
      if (k < 0.8) return [...edge(0.12, -0.3, 0.84, 0.2, 0), 0];
      if (k < 0.85) return [...(rnd() < 0.5 ? line(0.12, -0.3, 0.84, 0.2) : line(0.12, 0.2, 0.84, -0.3)), 0];
      if (k < 0.93) { const n = floor(rnd() * 3), x = -0.84 + n * 0.58; return [...edge(x, 0.33, x + 0.52, 0.54, 0), 0]; }
      let a = rnd(), b = rnd(); if (a + b > 1) { a = 1 - a; b = 1 - b; }     // the cursor, standing a little above
      if (rnd() < 0.22) { const t = rnd(), w = (rnd() - 0.5) * 0.045; return [0.02 + t * 0.09 + w, 0.1, 0.24 + t * 0.15 - w * 0.6, 1]; }
      return [-0.08 + a * 0.02 + b * 0.22, 0.1, 0.02 + a * 0.3 + b * 0.2, 1];
    },
    // motion: a sheet that rolls (the shader moves it) and the curve that eases it
    () => {
      const k = rnd();
      if (k < 0.2) { const t = rnd(), e = t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2; return [mix(-0.8, 0.8, t) + (rnd() - 0.5) * 0.02, 0.05, mix(0.5, -0.5, e) + (rnd() - 0.5) * 0.02, 1]; }
      if (k < 0.62) { const n = floor(rnd() * 15); return [mix(-X, X, rnd()), 0, mix(-Z, Z, n / 14), 0]; }
      const n = floor(rnd() * 21); return [mix(-X, X, n / 20), 0, mix(-Z, Z, rnd()), 0];
    },
    // style: the same page, filled in
    () => {
      const k = rnd();
      if (k < 0.1) return [...edge(-X, -Z, X, Z, 0), 0];
      if (k < 0.16) return [...block(-0.84, -0.54, -0.62, -0.46, 0.03), 0];
      if (k < 0.32) { const n = rnd() < 0.55 ? 0 : 1; return [...block(-0.84, -0.3 + n * 0.14, n ? -0.24 : -0.08, -0.2 + n * 0.14, 0.04), 0]; }
      if (k < 0.62) return [...block(0.12, -0.3, 0.84, 0.2, 0.07), 1];
      if (k < 0.7) return [...block(-0.84, 0.06, -0.56, 0.16, 0.04), 1];
      const n = floor(rnd() * 3), x = -0.84 + n * 0.58; return [...block(x, 0.33, x + 0.52, 0.54, 0.05), n === 1 ? 0 : -1];
    },
    // build: components inside components, and the brackets they are written in
    () => {
      const k = rnd();
      if (k < 0.2) { const p = edge(-X, -Z, X, Z, 0); p[1] = rnd() * 0.07; return [...p, 0]; }
      if (k < 0.32) { const p = edge(-0.86, -0.56, 0.86, -0.42, 0); p[1] = rnd() * 0.07; return [...p, 0]; }
      if (k < 0.46) { const p = edge(-0.86, 0.32, 0.86, 0.55, 0); p[1] = rnd() * 0.07; return [...p, 0]; }
      if (k < 0.58) { const n = floor(rnd() * 4), x = -0.8 + n * 0.41; const p = edge(x, 0.37, x + 0.35, 0.5, 0); p[1] = rnd() * 0.07; return [...p, 0]; }
      if (k < 0.72) { const t = rnd(); return [0.09 - t * 0.18 + (rnd() - 0.5) * 0.05, rnd() * 0.11, -0.3 + t * 0.5, 1]; }
      const s = rnd() < 0.5 ? -1 : 1, t = rnd(), u = rnd() < 0.5 ? -1 : 1;
      return [s * (0.56 - t * 0.3) + (rnd() - 0.5) * 0.06, rnd() * 0.11, -0.05 + u * t * 0.23, 0];
    },
    // underneath: the server with its lights, and the database
    () => {
      const k = rnd(), H = 0.2;
      if (k < 0.5) {
        if (k < 0.1) { const n = floor(rnd() * 7), m = floor(rnd() * 2); return [-0.84 + n * 0.1 + (rnd() - 0.5) * 0.035, 0.06 + m * 0.08 + (rnd() - 0.5) * 0.025, Z + 0.005, 1]; }
        const p = edge(-X, -Z, 0.18, Z, 0), q = rnd(); p[1] = q < 0.4 ? H : q < 0.7 ? 0 : rnd() * H;
        if (rnd() < 0.34) return [...fill(-X, -Z, 0.18, Z, H), -1];
        return [...p, 0];
      }
      const a = rnd() * TAU, r = 0.34, cx = 0.6, e = rnd();
      if (e < 0.55) { const n = floor(rnd() * 4); return [cx + r * cos(a), n * 0.1, r * sin(a), 0]; }
      if (e < 0.75) return [cx + r * cos(a), rnd() * 0.3, r * sin(a), -1];
      const q = sqrt(rnd()) * r; return [cx + q * cos(a), 0.3, q * sin(a), e < 0.86 ? 1 : 0];
    },
  ];
  const WIRES = [[-0.7, -0.45], [0.7, -0.45], [0.7, 0.48], [-0.7, 0.48], [0.05, 0]];   // what runs between the layers

  const count = innerWidth < 900 ? 17000 : 32000, STRIDE = 7;
  let sown = false;
  const sow = () => {                                    // 32000 dots take a moment: not while the page opens
    if (sown) return; sown = true;
    const data = new Float32Array(count * STRIDE);
    for (let i = 0; i < count; i++) {
    let p, l;
    if (i % 24 === 0) { const w = WIRES[floor(rnd() * WIRES.length)]; p = [w[0], rnd(), w[1], 1]; l = 5; }
    else { l = i % L; p = LAYERS[l](); }
    data.set([...p, l, rnd(), rnd()], i * STRIDE);
    }
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  };

  const VERT = `precision highp float;
    attribute vec4 p; attribute vec3 q;                   // q: layer, two random numbers
    uniform mat3 m; uniform vec4 off[5]; uniform vec2 ends, view, mouse, shift;
    uniform float time, gather, wires, size, low;         // off: x, y, z and light of each layer
    varying float tone, fade;
    void main() {
      vec3 w = p.xyz; float light; vec4 o = vec4(0.);
      if (q.x > 4.5) { w.y = mix(ends.x, ends.y, fract(p.y + time * (.05 + .07 * q.y))); light = wires; }
      else {
        for (int i = 0; i < 5; i++) if (abs(float(i) - q.x) < .5) o = off[i];
        if (abs(q.x - 1.) < .5) w.y += .05 * sin(w.x * 4.6 + time * 1.7) * cos(w.z * 3.4 - time * 1.1) + (p.w > .5 ? .03 : 0.);
        w += o.xyz; light = o.w;
      }
      float k = clamp(gather * 1.6 - q.y * .6, 0., 1.); k = k * k * (3. - 2. * k);
      vec3 s = vec3(sin(q.y * 91.) * 2.2, (q.z - .5) * 2.6, cos(q.y * 57. + q.z * 9.) * 1.5);
      w = m * mix(s, w, k);
      float z = 4.2 - w.z, a = view.x / view.y;
      vec2 c = w.xy / (z * .3153) / vec2(a, 1.) + shift;
      vec2 d = (c - mouse) * vec2(a, 1.); float r = length(d);
      c += (r > .0001 ? d / r : vec2(0.)) * smoothstep(.24, 0., r) * .05 / vec2(a, 1.);
      tone = p.w; fade = light * mix(.45, 1., smoothstep(-1.2, .9, w.z)) * mix(.5, 1., k) * smoothstep(low, low + .14, c.y);
      gl_Position = vec4(c, 0., 1.);
      gl_PointSize = size * (.65 + .7 * q.z) * (4.2 / max(z, .4)) * (tone < -.3 ? .8 : 1.);
    }`;
  const FRAG = `precision mediump float; varying float tone, fade;
    void main() {
      float r = length(gl_PointCoord - .5); if (r > .5) discard;
      gl_FragColor = vec4(mix(vec3(.96, .96, .957), vec3(1., .416, .169), clamp(tone, 0., 1.)), smoothstep(.5, .32, r) * fade * (tone < 0. ? .45 : 1.));
    }`;
  const shader = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn("Layers are off:", gl.getProgramInfoLog(prog)); return; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  [["p", 4, 0], ["q", 3, 16]].forEach(([n, s, o]) => { const a = gl.getAttribLocation(prog, n); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, s, gl.FLOAT, false, STRIDE * 4, o); });
  gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const U = {}; ["m", "off", "ends", "view", "mouse", "shift", "time", "gather", "wires", "size", "low"].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });

  root.classList.add("is-live");
  const rows = [...root.querySelectorAll(".layer")];
  const chips = rows.map((r) => [...root.querySelectorAll(`.chips[data-for="${r.dataset.layer}"] .chip`)]);

  /* ---- measures */
  const head = root.querySelector("h2"), list = root.querySelector(".layers__list");
  let from = 0, to = 1;                                  // on a phone: the room between the heading and the list
  let W = 1, H = 1, top = 0, run = 1, tall = false, dpr = 1, dirty = true;
  const measure = () => {
    W = stage.clientWidth; H = stage.clientHeight; dpr = min(1.5, devicePixelRatio || 1); tall = (innerWidth < 900 && innerWidth < innerHeight * 1.25) || innerWidth < innerHeight * 0.95;   // as in site.css
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); gl.viewport(0, 0, canvas.width, canvas.height);
    run = max(1, root.offsetHeight - H); dirty = true;
    from = head.offsetTop + head.offsetHeight + (H < 720 ? 24 : 26); to = list.offsetTop - 6;
  };
  measure(); addEventListener("resize", measure, { passive: true });
  if (document.fonts) document.fonts.ready.then(measure);

  /* ---- which layer is in turn: the scroll says, a name under the pointer overrules */
  const FROM = 0.13, TO = 0.87;
  const SHUT = [1, 0.1, 0.9, 0.16, 0.4];                 // closed, the page shows its face; what is inside only glimmers
  let over = -1, active = -2;
  const setActive = (i) => {
    if (i === active) return; active = i;
    rows.forEach((r, k) => { r.classList.toggle("is-on", k === i); r.classList.toggle("is-rest", i < 0); });
    chips.forEach((g, k) => g.forEach((c) => c.classList.toggle("is-on", k === i)));
  };
  rows.forEach((r, i) => {
    const b = r.querySelector("button");
    if (fine) { r.addEventListener("pointerenter", () => { over = i; dirty = true; }); r.addEventListener("pointerleave", () => { over = -1; dirty = true; }); }
    b.addEventListener("click", () => {
      if (reduced) { over = over === i && !fine ? -1 : i; dirty = true; return; }
      const y = root.getBoundingClientRect().top + scrollY + run * mix(FROM, TO, (i + 0.5) / L);
      over = -1;
      if (window.lenis) lenis.scrollTo(y, { duration: 0.9, force: true }); else scrollTo({ top: y, behavior: "smooth" });
    });
    b.addEventListener("focus", () => { if (b.matches(":focus-visible")) { over = i; dirty = true; } });
    b.addEventListener("blur", () => { over = -1; dirty = true; });
  });

  const m = { x: 9, y: 9, gx: 0, gy: 0, tx: 0, ty: 0 };
  if (fine && !reduced) {
    stage.addEventListener("pointermove", (e) => { const r = stage.getBoundingClientRect(); m.x = ((e.clientX - r.left) / W) * 2 - 1; m.y = 1 - ((e.clientY - r.top) / H) * 2; m.gx = m.x; m.gy = -m.y; }, { passive: true });
    stage.addEventListener("pointerleave", () => { m.x = m.y = 9; m.gx = m.gy = 0; });
  }

  /* ---- each frame */
  const cur = { open: 0, y: Array(L).fill(0), x: Array(L).fill(0), light: Array(L).fill(1), wires: 0 };
  const offs = new Float32Array(L * 4);
  let time = 0, prev = 0, seen = false, raf = 0;
  const frame = (now) => {
    raf = seen ? requestAnimationFrame(frame) : 0;
    const dt = min(0.05, (now - prev) / 1000 || 0); prev = now;
    if (reduced && !dirty) return;
    dirty = false; time += reduced ? 0 : dt; sow();
    top = root.getBoundingClientRect().top;
    const p = reduced ? 0.5 : clamp(-top / run), gather = reduced ? 1 : smooth(H * 0.85, H * 0.08, top);
    const open = reduced ? 1 : smooth(0.02, 0.15, p) * (1 - smooth(0.88, 0.98, p));
    const turn = p > FROM && p < TO && !reduced ? min(L - 1, floor(((p - FROM) / (TO - FROM)) * L)) : -1;
    setActive(over >= 0 ? over : turn);
    const e = reduced ? 1 : 1 - Math.exp(-dt * 7);
    m.tx += (m.gx - m.tx) * e * 0.6; m.ty += (m.gy - m.ty) * e * 0.6;

    // the layers: spread around the middle, with more air over the one in turn
    const want = []; let y = 0;
    for (let i = L - 1; i >= 0; i--) { want[i] = y; y += 0.4 + (i === active ? 0.2 : 0); }
    const mid = (want[0] + want[L - 1]) / 2;
    const o2 = over >= 0 ? max(open, 0.9) : open;
    for (let i = 0; i < L; i++) {
      // closed, the sheets lie a hair apart, the server just under them
      const shut = (L - 1 - i) * 0.035 - (i === L - 1 ? 0.24 : 0);
      cur.y[i] += (mix(shut, want[i] - mid, o2) - cur.y[i]) * e;
      cur.x[i] += ((i === active ? 0.1 : 0) - cur.x[i]) * e;
      cur.light[i] += ((active < 0 ? mix(SHUT[i], 1, o2) : i === active ? 1 : 0.2) - cur.light[i]) * e;
      offs.set([cur.x[i], cur.y[i], 0, cur.light[i]], i * 4);
    }
    cur.wires += (o2 * (active < 0 ? 0.9 : 0.5) - cur.wires) * e;

    const rx = 0.56 + m.ty * 0.08, ry = -0.66 + p * 0.55 + (reduced ? 0 : sin(time * 0.3) * 0.05) + m.tx * 0.16;
    const half = (W / H) * 1.324, k = tall ? min(0.68, half * 0.72, (to - from) / (0.8 * H)) : min(0.86, half * 0.4);
    const a = cos(rx), b = sin(rx), c = cos(ry), d = sin(ry);
    const M = [c * k, b * d * k, -a * d * k, 0, a * k, b * k, d * k, -b * c * k, a * c * k];
    const sx = tall ? 0 : 0.42, sy = tall ? 0.985 - (from + to) / H : -0.02;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniformMatrix3fv(U.m, false, M); gl.uniform4fv(U.off, offs); gl.uniform2f(U.ends, cur.y[L - 1] + 0.2, cur.y[0]);
    gl.uniform2f(U.view, W, H); gl.uniform2f(U.mouse, m.x, m.y); gl.uniform2f(U.shift, sx, sy);
    gl.uniform1f(U.time, time); gl.uniform1f(U.gather, clamp(gather)); gl.uniform1f(U.wires, cur.wires);
    gl.uniform1f(U.size, dpr * (tall ? 1.7 : clamp(H / 370, 1.8, 2.7))); gl.uniform1f(U.low, tall ? 0.98 - (2 * (to + 6)) / H : -1.2);
    gl.drawArrays(gl.POINTS, 0, count);

    // the logos stand over their layer, wherever it is
    chips.forEach((g, i) => {
      if (i !== active && !g.some((n) => n._o)) return;
      g.forEach((n, j) => {
        n._o = i === active;
        const u = g.length > 1 ? j / (g.length - 1) - 0.5 : 0, px = u * (g.length > 3 ? 1.66 : g.length > 2 ? 1.2 : 0.9) + cur.x[i], pz = g.length > 1 ? (j % 2 ? 0.2 : -0.2) : 0, py = cur.y[i] + 0.3;
        const X3 = M[0] * px + M[3] * py + M[6] * pz, Y3 = M[1] * px + M[4] * py + M[7] * pz, Z3 = M[2] * px + M[5] * py + M[8] * pz, q = 1 / ((4.2 - Z3) * 0.3153);
        const cx = ((X3 * q * H) / W + sx) * 0.5 + 0.5, cy = 0.5 - (Y3 * q + sy) * 0.5;
        n.style.transform = `translate3d(${(cx * W).toFixed(1)}px, ${(cy * H).toFixed(1)}px, 0) translate(-50%, -100%)`;
      });
    });
  };
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen && !raf) { prev = performance.now(); dirty = true; raf = requestAnimationFrame(frame); } }, { rootMargin: "20% 0px" }).observe(root);
  setTimeout(() => (window.requestIdleCallback || setTimeout)(sow), 5000);
})();
