/* About: both sides of the handoff. The name runs across the section and one orange line cuts it: left of the
   line it is a drawing (an outline with its anchor points), right of it the same letters are built, out of dots.
   The line crosses the name as the section scrolls in and rests in the middle; a mouse over the name, or a
   finger dragged along it, moves it. The dots nearest the line are still on their way to their place.
   Without WebGL the built half is plain filled letters; under reduced motion nothing moves. */
(() => {
  "use strict";
  const box = document.querySelector("[data-sides]");
  if (!box) return;
  const canvas = box.querySelector(".sides__dots");
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: "low-power" });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const VERT = `
    precision highp float;
    attribute vec2 pos; attribute vec3 rnd;
    uniform vec2 view, off; uniform float line, reach, time, dpr, grain;
    varying vec4 col;
    void main() {
      float d = pos.x - line - rnd.x * 16.;                     // how far the line has passed this dot
      float k = clamp(d / reach, 0., 1.); k = 1. - pow(1. - k, 3.);
      float air = 1. - k, w = rnd.y * 6.283 + time * (.5 + rnd.z);
      vec2 p = pos + vec2(-rnd.x * .35 + .1 * cos(w), (rnd.z - .5) * 1.1 + .1 * sin(w)) * air * reach * .8;
      p.x = max(p.x, line + 1.);
      float hot = step(.955, rnd.y) + air * step(.5, rnd.z);
      vec3 c = mix(vec3(.96, .96, .957), vec3(1., .416, .169), clamp(hot, 0., 1.));
      float a = smoothstep(0., 5., d) * (.6 + .4 * k) * (.72 + .28 * rnd.z);
      col = vec4(c * a, a);
      vec2 q = (p + off) / view * 2. - 1.;
      gl_Position = vec4(q.x, -q.y, 0., 1.);
      gl_PointSize = grain * dpr * (.62 + .5 * rnd.z);
    }`;
  const FRAG = `
    precision mediump float; varying vec4 col;
    void main() { gl_FragColor = col * smoothstep(.5, .34, length(gl_PointCoord - .5)); }`;

  let u = {}, n = 0, buf = null, W = 0, H = 0;
  if (gl) {
    const prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); });
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn("about: dots off:", gl.getProgramInfoLog(prog)); return; }
    gl.useProgram(prog);
    ["view", "off", "line", "reach", "time", "dpr", "grain"].forEach((k) => (u[k] = gl.getUniformLocation(prog, k)));
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    [["pos", 2, 0], ["rnd", 3, 8]].forEach(([k, c, o]) => { const at = gl.getAttribLocation(prog, k); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, c, gl.FLOAT, false, 20, o); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  // the letters, filled with dots: one path in the page serves both sides
  const fill = () => {
    W = box.clientWidth; H = box.querySelector(".sides__draw").clientHeight;
    if (!gl || !W || !H) return;
    const svg = [...box.querySelectorAll(".sides__draw svg")].find((s) => s.clientWidth), vb = svg.viewBox.baseVal, k = W / vb.width;
    const c = document.createElement("canvas"); c.width = Math.ceil(W); c.height = Math.ceil(H);
    const g = c.getContext("2d", { willReadFrequently: true }); g.scale(k, k); g.fill(new Path2D(svg.querySelector(".sides__out").getAttribute("d")));
    const px = g.getImageData(0, 0, c.width, c.height).data, step = W < 700 ? 2.5 : 2.9, pts = [];
    let seed = 11; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let y = 0, row = 0; y < c.height; y += step * 0.87, row++) for (let x = row % 2 ? step / 2 : 0; x < c.width; x += step) {
      const a = x + (r() - 0.5) * step * 0.35, b = y + (r() - 0.5) * step * 0.35;
      if (px[((b | 0) * c.width + (a | 0)) * 4 + 3] > 128) pts.push(a, b, r(), r(), r());
    }
    n = pts.length / 5; gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.offsetWidth * dpr); canvas.height = Math.round(canvas.offsetHeight * dpr); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.view, canvas.offsetWidth, canvas.offsetHeight); gl.uniform2f(u.off, -canvas.offsetLeft, -canvas.offsetTop);
    gl.uniform1f(u.dpr, dpr); gl.uniform1f(u.grain, step * 0.92);
  };

  let x = 0.5, speed = 0, pull = null, seen = false, raf = 0, last = 0;
  const rest = () => {                                          // where the scroll puts the line
    if (reduced) return 0.5;
    const r = box.getBoundingClientRect(), from = innerHeight * 0.95, to = innerHeight * 0.45;
    const t = clamp((from - r.top) / (from - to), 0, 1); return 1 - 0.5 * t * t * (3 - 2 * t);
  };
  const paint = (now) => {
    const px = x * W;
    box.style.setProperty("--x", px.toFixed(1) + "px");
    box.style.setProperty("--l", clamp((px - 118) / 30, 0, 1).toFixed(2)); box.style.setProperty("--r", clamp((W - px - (W < 700 ? 118 : 215)) / 30, 0, 1).toFixed(2));
    if (!gl) return;
    gl.uniform1f(u.line, px); gl.uniform1f(u.time, now / 1000); gl.uniform1f(u.reach, (W < 700 ? 60 : 130) * (1 + Math.min(1.6, speed * 60)));
    gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.POINTS, 0, n);
  };
  const tick = (now) => {
    raf = 0; if (!seen) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    const to = pull === null ? rest() : pull, was = x;
    x += (to - x) * (1 - Math.exp(-dt * (pull === null ? 5 : 11)));
    speed += (Math.abs(x - was) - speed) * (1 - Math.exp(-dt * 6));
    paint(now); raf = requestAnimationFrame(tick);              // the loose dots by the line keep drifting while it is on screen
  };

  if (gl) box.classList.add("is-live");
  if (reduced) { fill(); paint(0); new ResizeObserver(() => { fill(); paint(0); }).observe(box); return; }
  x = 1;
  const go = () => { if (!raf && seen) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  new ResizeObserver(() => { fill(); if (seen) paint(performance.now()); }).observe(box);
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; go(); }).observe(box);
  const move = (e) => { const r = box.getBoundingClientRect(); pull = clamp((e.clientX - r.left) / r.width, 0, 1); };
  box.addEventListener("pointermove", move);
  box.addEventListener("pointerdown", move);
  ["pointerleave", "pointercancel"].forEach((k) => box.addEventListener(k, () => { pull = null; }));
  box.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") pull = null; });
})();
