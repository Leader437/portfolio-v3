/* The loader: a still surface of dots in space, and an orange dot that bounces on it. Every landing sends a
   ring of waves out through the surface. When the page is ready the last landing throws the dots off: on the
   homepage they fly into the portrait, on the journey page they pour into the waves, and the orange dot
   shoots up to be the full stop of the logo.
   It waits for the page honestly: the dot falls once the scripts have run, and it simply keeps bouncing
   until the fonts and the portrait are in.

   Who sees it is decided by the line in the head (html.ld-on): the first page of a visit and a reload.
   Not when moving between the pages, not with the back button, not under reduced motion.
   A scroll, a tap or a key hurries it. If anything here fails, ldOff() gives the page its usual entrance. */
(() => {
  "use strict";
  const html = document.documentElement;
  if (!html.classList.contains("ld-on")) return;

  const DROP = 0.86, BOUNCE = 0.76, LANDINGS = 3, FLY = 1.95;   // seconds, and how many landings at least
  const CALM = 0.75, LATE = 1.3;                           // the waves run at this pace; the words wait this much longer for the dots
  const SLOWEST = 6000;                                    // ms: the page never waits longer than this
  const SRC = "assets/site/portrait-dither.webp";

  const VERT = `
  attribute vec4 a, b; attribute vec2 l, h;                // a: loose place, chances; b: kind, how far out, place in the ball; l: place on the surface; h: in the portrait
  uniform vec2 R, M, C; uniform vec3 P, L, W; uniform vec4 Q; uniform float D, T, K, G, F, E, mode;
  varying vec4 c;
  float ease(float t) { t = clamp(t, 0., 1.); return 1. - pow(1. - t, 4.); }
  float swing(float t) { t = clamp(t, 0., 1.); return t * t * t * (t * (t * 6. - 15.) + 10.); }
  // one landing, t seconds ago: the middle gives way and swings back, a ring of waves runs outward
  float wave(float r, float t) {
    if (t < 0.) return 0.;
    float d = r - t * 1.25;
    return cos(d * 24.) * exp(-d * d * 34.) * smoothstep(0., .14, t) * exp(-t * 1.35) * .1
      - exp(-r * r * 46.) * sin(t * 15.) * exp(-t * 6.) * .17;
  }
  void main() {
    float k = b.x, r = b.y, dust = step(.5, k) * step(k, 1.5), more = step(1.5, k) * step(k, 2.5), ball = step(2.5, k);
    // loose: drifting all over the screen
    vec2 loose = a.xy * R + vec2(sin(T * .7 + a.z * 40.), cos(T * .6 + a.w * 40.)) * 14.;

    // the surface: a disc of rings, turning slowly, seen from a little above
    float s = sin(T * .1), o = cos(T * .1);
    vec2 g3 = mat2(o, s, -s, o) * l;
    float up = wave(r, W.x) + wave(r, W.y) + wave(r, W.z) + sin(r * 11. - T * 2.2) * .008;
    float near = 1. / (1. - g3.y * .3);                    // nearer is larger
    vec2 at = C + vec2(g3.x, g3.y * .36 - up) * near * K;
    float g = ease((G - r * .42 - a.w * .08) / .5) * (1. - dust);   // it settles from the middle outward
    if (more > .5) g = 1.;

    vec2 off = (loose - at) * (1. - g);                     // each dot curls into its place
    float t = (1. - g) * (1.1 + a.w * .8);
    vec2 p = at + mat2(cos(t), sin(t), -sin(t), cos(t)) * off;
    vec2 away = p - M; float by = max(0., 1. - length(away) / 110.);
    p += away / max(1., length(away)) * by * by * 30. * (1. - F) * g;

    float lit = (.36 + .36 * near * near + up * 7.) * (1. - smoothstep(.62, 1., r) * .9);
    float warm = exp(-r * r * 34.) * E;                   // the dot's light on the dots under it
    float size = mix(1.5, 1.2 + .75 * near + max(0., up) * 6., g);
    float alpha = mix(.16 + .3 * a.z, clamp(lit + warm * .5, .05, 1.), g) * smoothstep(0., .35, T) * (1. - more);

    // the way out: from the middle outward, as the last wave passes
    float f = swing((F - r * .2 - a.z * .14) / .66);
    if (mode < .5) {
      vec2 to = P.xy + (h + .5 + (a.zw - .5) * 1.6) * P.z;   // a little loose, or the picture's rows would beat against the screen's
      vec2 way = to - p;
      p += way * f + vec2(-way.y, way.x) * sin(f * 3.14159) * (a.w - .5) * .42;
      size = mix(size, P.z, f);
      alpha = mix(alpha, 1., smoothstep(more > .5 ? .3 : .02, more > .5 ? .85 : .5, f));
    } else if (mode < 1.5) {
      float x = a.z; float y = .80 + .055 * sin(x * 7. + 1.) + .03 * sin(x * 13. + T * .6) + a.w * a.w * .16;
      vec2 to = vec2(x, y) * R; vec2 way = to - p;
      p += way * f + vec2(-way.y, way.x) * sin(f * 3.14159) * (a.w - .5) * .3;
      alpha = mix(alpha, 0., smoothstep(.72, 1., f)) * (1. - more);
    } else {
      p += (p - R * .5 + (a.zw - .5) * R * .5) * f * 1.1;
      alpha *= (1. - smoothstep(.1, .8, f)) * (1. - more);
    }
    warm *= 1. - f;
    if (ball > .5) {                                        // up like a shot, and down to size on the way
      float u = clamp(F / .62, 0., 1.), e = 1. - pow(1. - u, 3.);
      vec2 rim = mix(vec2(Q.z / Q.w, Q.z * Q.w), vec2(max(1., L.z - .8)), e);
      p = mix(vec2(C.x, Q.y) - vec2(0., Q.z * Q.w), L.xy, e) + b.zw * rim;
      p.x += sin(e * 3.14159) * Q.x;
      size = mix(3., 1.6, e); alpha = 1.; warm = 1.;
    }
    float px = size * D;                                   // a dot under one pixel is one pixel, fainter
    alpha *= min(1., pow(px, 1.4));
    c = vec4(mix(vec3(1.), vec3(1., .416, .169), warm), 1.) * alpha;
    gl_PointSize = max(1., px);
    gl_Position = vec4(p / R * 2. - 1., 0., 1.) * vec4(1., -1., 1., 1.);
  }`;
  const FRAG = "precision mediump float; varying vec4 c; void main() { gl_FragColor = c; }";

  const el = document.createElement("div");
  el.className = "ld"; el.setAttribute("aria-hidden", "true");
  el.innerHTML = '<div class="ld__bg"></div><canvas></canvas>';
  const cv = el.lastChild;
  let gl = null, raf = 0, over = false;

  const finish = () => {
    if (over) return; over = true;
    cancelAnimationFrame(raf); clearTimeout(guard); unlock();
    html.classList.remove("ld-on", "ld-fly");
    el.remove();
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  };
  const guard = setTimeout(finish, SLOWEST + 4000);        // whatever stalls, the page stands

  /* ---- a scroll, a tap or a key: hurry, and leave the page where it is until the loader is done */
  let hurry = false;
  const KEYS = [" ", "ArrowDown", "ArrowUp", "PageDown", "PageUp", "End", "Home"];
  const hold = (e) => {
    hurry = true;
    if (e.type === "keydown" && !KEYS.includes(e.key)) return;
    if (e.type !== "pointerdown") { e.preventDefault(); e.stopImmediatePropagation(); }
  };
  const EVENTS = ["wheel", "touchmove", "keydown", "pointerdown"];
  EVENTS.forEach((t) => window.addEventListener(t, hold, { capture: true, passive: false }));
  function unlock() { EVENTS.forEach((t) => window.removeEventListener(t, hold, { capture: true })); }

  try {
    gl = cv.getContext("webgl", { alpha: true, antialias: false, depth: false, premultipliedAlpha: true });
    if (!gl) throw new Error("no WebGL");
    const prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(([type, src]) => {
      const s = gl.createShader(type); gl.shaderSource(s, (type === gl.FRAGMENT_SHADER ? "" : "precision highp float;") + src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    });
    gl.linkProgram(prog); gl.useProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    const u = {}; ["R", "M", "C", "P", "L", "W", "Q", "D", "T", "K", "G", "F", "E", "mode"].forEach((n) => (u[n] = gl.getUniformLocation(prog, n)));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    html.appendChild(el);

    /* ---- the dots */
    const rnd = Math.random;
    const small = innerWidth < 900;
    const MAX = 106000, DUST = small ? 900 : 2400;
    let vw = 1, vh = 1, dpr = 1, k = 1;                     // k: the surface, from its middle to its edge
    const size = () => {
      vw = el.clientWidth || innerWidth; vh = el.clientHeight || innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
      k = Math.min(vw * 0.6, vh * 0.62, 620);
      gl.viewport(0, 0, cv.width, cv.height);
    };
    size();
    const watch = new ResizeObserver(size); watch.observe(el);   // the scrollbar arrives after the first measure, without a resize event
    // rings of dots, each about as far from its neighbours as from the next ring
    const RINGS = Math.round(Math.min(58, Math.max(26, k / 9.5))), spots = [];
    for (let j = 1; j <= RINGS; j++) for (let i = 0, n = Math.round(j * 6.28318), turn = rnd(); i < n; i++) spots.push([j / RINGS, ((i + turn) / n) * 6.28318]);
    const DISC = spots.length, BALL = 700, BASE = DISC + DUST + BALL;
    const A = new Float32Array(MAX * 4), B = new Float32Array(MAX * 4), O = new Float32Array(MAX * 2), H = new Float32Array(MAX * 2);
    for (let i = 0; i < MAX; i++) {
      const j = i * 4, s = i - DISC - DUST;
      A[j] = rnd() * 1.16 - 0.08; A[j + 1] = rnd() * 1.16 - 0.08; A[j + 2] = rnd(); A[j + 3] = rnd();
      const [far, turn] = i < DISC ? spots[i] : [Math.sqrt(rnd()), rnd() * 6.28318];
      O[i * 2] = Math.cos(turn) * far; O[i * 2 + 1] = Math.sin(turn) * far; B[j + 1] = far;
      if (s >= 0 && s < BALL) {
        const d = Math.sqrt((s + 0.5) / BALL), t = s * 2.39996;
        B[j] = 3; B[j + 2] = Math.cos(t) * d; B[j + 3] = Math.sin(t) * d;
      } else if (i >= DISC) B[j] = i < BASE ? 1 : 2;        // the dust, and the rest of the portrait's dots, unseen in the surface
    }
    const put = (name, data, n) => {
      const at = gl.getAttribLocation(prog, name);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0);
    };
    put("a", A, 4); put("b", B, 4); put("l", O, 2); put("h", H, 2);

    /* ---- what the page is really waiting for */
    const home = !location.pathname.endsWith("journey.html");
    let go = false, loaded = 0.06, dots = 0, IW = 1, IH = 1;
    const step = (v) => () => { loaded += v; };
    const dom = new Promise((r) => (document.readyState === "complete" ? r() : document.addEventListener("DOMContentLoaded", r, { once: true })));
    // the scripts start all at once and keep the browser busy for a moment: the dots only drift until that is
    // over (the page's load event, or 400ms after the scripts ran if pictures are still on their way)
    dom.then(() => document.readyState === "complete" ? 0 : Promise.race([
      new Promise((r) => addEventListener("load", r, { once: true })), new Promise((r) => setTimeout(r, 400)),
    ])).then(() => new Promise((r) => setTimeout(r, 40))).then(step(0.49)).then(() => { go = true; });
    dom.then(() => document.fonts?.ready).then(step(0.2), step(0.2));
    if (!home) loaded += 0.25;
    else {
      const img = new Image();
      img.onerror = step(0.25);
      img.onload = () => {
        try {
          const c = document.createElement("canvas"); IW = c.width = img.naturalWidth; IH = c.height = img.naturalHeight;
          const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
          const d = g.getImageData(0, 0, IW, IH).data, at = [];
          for (let i = 0, n = IW * IH; i < n; i++) if (d[i * 4 + 3] && (d[i * 4] * d[i * 4 + 3]) / 255 > 128) at.push(i);
          const n = Math.min(MAX, at.length);
          for (let i = 0; i < n; i++) {                     // every dot of the portrait gets one, at random
            const j = i + ((rnd() * (at.length - i)) | 0), v = at[j]; at[j] = at[i];
            H[i * 2] = v % IW; H[i * 2 + 1] = (v / IW) | 0;
          }
          put("h", H, 2); dots = n;
        } catch (e) { console.warn("loader: portrait", e.message); }
        loaded += 0.25;
      };
      img.src = SRC;
    }

    /* ---- the pointer pushes the dots about */
    const m = [-999, -999];
    const move = (e) => { m[0] = e.clientX; m[1] = e.clientY; };
    addEventListener("pointermove", move, { passive: true });

    /* ---- the hero's words come in under the flying dots, the way motion.js brings them */
    const enter = () => {
      const EASE = "cubic-bezier(.22, 1, .36, 1)", nav = document.querySelector(".nav");
      nav?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: 250 * LATE, easing: "ease", fill: "backwards" });
      if (mode === 1) {                                     // the journey's title waits until the dots have fallen past it
        document.querySelectorAll("#start h1, #start .ch__text").forEach((n, i) => n.animate(
          [{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], { duration: 1100, delay: (820 + i * 130) * LATE, easing: EASE, fill: "backwards" }));
        return;
      }
      const hero = document.querySelector(".hero--portrait"), h1 = hero?.querySelector("h1");
      if (!h1 || scrollY > vh * 0.5) return;
      const was = [...h1.childNodes], words = [];
      const now = was.map((n) => {
        if (n.nodeType !== 3) return n.cloneNode(true);
        const f = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((t) => {
          if (!t.trim()) { f.append(t); return; }
          const o = document.createElement("span"), i = document.createElement("span");
          o.className = "m-w"; i.className = "m-w__in"; i.textContent = t; o.append(i); f.append(o); words.push(i);
        });
        return f;
      });
      h1.replaceChildren(...now);
      let line = -1, y = null;
      const all = words.map((w) => {
        const t = w.parentNode.offsetTop; if (y === null || Math.abs(t - y) > 8) { line++; y = t; }
        return w.animate([{ transform: "translateY(calc(100% + .2em))" }, { transform: "none" }], { duration: 1200, delay: (320 + line * 110) * LATE, easing: EASE, fill: "both" });
      });
      Promise.all(all.map((x) => x.finished)).catch(() => {}).then(() => h1.replaceChildren(...was));
      [[".hero-notice", 380], [".hero__lead", 640], [".hero-actions", 720]].forEach(([s, delay]) =>
        hero.querySelector(s)?.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 900, delay: delay * LATE, easing: EASE, fill: "backwards" }));
    };

    /* ---- the clock: a busy frame slows it down, it never jumps */
    let T = 0, S = 0, F = 0, G = 0, hits = [], mode = 2, out = false, last = 0, box = null, dot = null, ended = 0;
    const began = performance.now();
    const release = () => {
      out = true; unlock();
      box = document.getElementById("portrait"); dot = document.querySelector(".nav__logo .logo-dot");
      const start = scrollY < vh * 0.4;
      mode = home ? (dots && box && start ? 0 : 2) : start ? 1 : 2;
      html.classList.add("ld-fly"); html.classList.remove("ld-on");
      if (mode !== 0) html.classList.add("ld-land");       // nothing flies into the portrait: it is simply there
      el.classList.add("is-off");
      enter();
    };
    const frame = (now) => {
      if (over) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.045, last ? (now - last) / 1000 : 0.016); last = now; T += dt;
      if (!out) {
        const ready = now - began > SLOWEST || (go && loaded > 0.999), n = Math.floor(S);
        if (go || ready) { S += dt / (hurry ? 0.24 : n ? BOUNCE : DROP); G += dt / (hurry ? 0.5 : 1.4); }
        if (Math.floor(S) > n) {                            // it lands
          hits.unshift(T); hits.length = Math.min(3, hits.length);
          if (ready && (hurry || n + 1 >= LANDINGS)) { S = n + 1; release(); }
        }
      } else { F = Math.min(1, F + dt / (hurry ? 1.3 : FLY)); G += dt; }

      gl.uniform2f(u.R, vw, vh); gl.uniform1f(u.D, dpr); gl.uniform1f(u.T, T); gl.uniform1f(u.K, k); gl.uniform1f(u.G, G); gl.uniform1f(u.F, F); gl.uniform1f(u.mode, mode);
      const floor = vh * 0.6, n = Math.floor(S), q = S - n, since = hits.length ? T - hits[0] : 9;
      const high = out ? 0 : n ? 4 * vh * 0.32 * q * (1 - q) : vh * 0.72 * (1 - q * q);         // where the ball is, above the surface
      const speed = out ? 1 : n ? Math.abs(1 - 2 * q) : q;                                      // long when fast, flat as it strikes
      const long = 1 + 0.2 * speed * speed * Math.min(1, high / 40) - 0.34 * Math.exp(-since * 16) * (out ? 0 : 1);
      gl.uniform2f(u.M, m[0], m[1]); gl.uniform2f(u.C, vw / 2, floor);
      gl.uniform3f(u.W, ...[0, 1, 2].map((i) => (i < hits.length ? (T - hits[i]) * CALM : -1)));
      gl.uniform4f(u.Q, vw * 0.03, floor - high, Math.max(9, k * 0.034), long);
      gl.uniform1f(u.E, Math.exp(-high / (vh * 0.07)) * (1 - F));
      if (out && dot) {                                     // the full stop of the logo's S
        const l = dot.getBoundingClientRect(); gl.uniform3f(u.L, l.left + l.width / 2, l.top + l.height / 2, l.width / 2);
      } else gl.uniform3f(u.L, vw / 2, -40, 4);
      if (mode === 0 && out) {                              // read each frame, so a scroll takes the target along
        const r = box.getBoundingClientRect(), s = Math.min(r.width / IW, r.height / IH);
        gl.uniform3f(u.P, r.left + (r.width - IW * s) / 2, r.top + (r.height - IH * s) / 2, s);
      }
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.POINTS, 0, !out || mode ? BASE : Math.max(dots, BASE));

      if (F >= 1) {                                         // the real portrait takes over from the dots that drew it
        ended += dt; html.classList.add("ld-land"); el.classList.add("is-gone");
        if (ended > 0.6) { removeEventListener("pointermove", move); watch.disconnect(); html.classList.remove("ld-land"); finish(); }
      }
    };
    raf = requestAnimationFrame(frame);
  } catch (e) {
    console.warn("loader is off:", e.message);
    finish(); window.ldOff?.();
  }
})();
