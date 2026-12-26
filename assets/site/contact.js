/* The contact page: the empty frame from the Work board, and the visitor fills it.

   The message is one sentence with blanks. Every blank changes the frame beside it: the kind of site picks the
   layout, its name becomes the headline, each word of "it has to" becomes a bar of text as long as the word.
   The page in the frame is drawn small on a hidden canvas, one pixel to a dot, and the dots fly to the lit ones.
   A dot whose place stays lit stays where it is, so typing one letter moves only that part.
   Two cursors work in the frame: Saif's goes where the drawing changes, the visitor's carries their name.

   Nothing is sent from here: the buttons open the visitor's own email or WhatsApp with the message written.
   Without WebGL the dots are drawn on a plain canvas; under reduced motion they are simply in place. */
(() => {
  "use strict";
  const form = document.querySelector("[data-tell]"), frame = document.querySelector("[data-frame]");
  if (!form || !frame) return;
  const MAIL = "connect.saifurrehman@gmail.com", CHAT = "https://wa.me/923046501042";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const { min, max, round, ceil, floor, exp, hypot, random } = Math;
  const f = Object.fromEntries(["name", "kind", "title", "job", "have"].map((k) => [k, form.elements[k]]));
  const val = (k) => f[k].value.replace(/\s+/g, " ").trim();

  /* ---- the message ----------------------------------------------------------- */
  const stop = (s) => (/[.!?…]$/.test(s) ? s : s + ".");
  const message = () => {
    const title = val("title"), job = val("job");
    return {
      subject: title ? `${title}: ${val("kind")}` : `A new project: ${val("kind")}`,
      body: [`Hi Saif, I'm ${stop(val("name"))}`, stop(`I'm making ${val("kind")}${title ? ` called ${title}` : ""}`), job && stop(`It has to ${job}`), stop(`So far I have ${val("have")}`)].filter(Boolean).join("\n\n"),
    };
  };
  const status = form.querySelector("[role=status]"), oops = form.querySelector("[role=alert]");
  const ready = () => {
    if (val("name")) return true;
    oops.textContent = "He'll want a name to say hi to."; f.name.setAttribute("aria-invalid", "true"); f.name.focus();
    return false;
  };
  const follow = (href, tab) => { const a = document.createElement("a"); a.href = href; if (tab) { a.target = "_blank"; a.rel = "noopener"; } a.click(); };
  const done = (text) => { status.textContent = text; if (view) { view.bye = true; view.draw(true); } };
  form.addEventListener("submit", (e) => {
    e.preventDefault(); if (!ready()) return;
    const m = message(); follow(`mailto:${MAIL}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`);
    done("It's written out in your email app. Press send there. No email app? Copy the message instead.");
  });
  form.querySelector("[data-chat]").addEventListener("click", () => {
    if (!ready()) return;
    follow(`${CHAT}?text=${encodeURIComponent(message().body)}`, true); done("It's written out in WhatsApp. Press send there.");
  });
  form.querySelector("[data-take]").addEventListener("click", async () => {
    if (!ready()) return;
    try { await navigator.clipboard.writeText(message().body); done(`Copied. Send it to ${MAIL}.`); }
    catch { status.textContent = "Your browser didn't let me copy it. Try the email button."; }
  });

  /* ---- the blanks grow with what is in them ------------------------------------ */
  const grow = (el) => { el.parentElement.dataset.v = (el.tagName === "SELECT" ? el.selectedOptions[0].text : el.value || el.placeholder) + (el.tagName === "TEXTAREA" ? " " : ""); el.parentElement.classList.toggle("is-full", !!el.value); };
  const tag = document.querySelector("[data-tag]"), you = frame.querySelector("[data-you]"), saif = frame.querySelector("[data-saif]");
  let view = null;
  const changed = (el) => {
    grow(el); status.textContent = "";
    if (el === f.name) { oops.textContent = ""; f.name.removeAttribute("aria-invalid"); you.querySelector("b").textContent = val("name").slice(0, 18) || "You"; }
    if (el === f.title) tag.textContent = "07  " + (val("title").slice(0, 32) || "Yours");
    if (view) { view.bye = false; view.draw(el === f.kind); }
  };
  Object.values(f).forEach((el) => { el.addEventListener("input", () => changed(el)); grow(el); });
  // one sentence: Enter in the long blank does not break the line
  f.job.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); f.have.focus(); } });

  /* ---- the page in the frame ----------------------------------------------------- */
  const WHITE = "245,245,244", ORANGE = "255,106,43";
  const compose = (g, W, H, s) => {
    const at = {}, u = W / 100, col = (a, o) => `rgba(${o ? ORANGE : WHITE},${a})`;
    const box = (x, y, w, h, a = 1, o = false, r = 0) => { g.fillStyle = col(a, o); g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); g.fill(); };
    const ball = (x, y, r, a = 1, o = false) => { g.fillStyle = col(a, o); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    const pic = (x, y, w, h, k = 0) => {
      const l = g.createLinearGradient(x, y, x, y + h); l.addColorStop(0, col(0.12)); l.addColorStop(1, col(0.42)); g.fillStyle = l; g.fillRect(x, y, w, h);
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      if (k === 0) { ball(x + w * 0.72, y + h * 0.3, min(w, h) * 0.13, 1, true); g.fillStyle = col(0.85); g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w * 0.34, y + h * 0.42); g.lineTo(x + w * 0.55, y + h * 0.72); g.lineTo(x + w * 0.74, y + h * 0.5); g.lineTo(x + w * 1.05, y + h); g.fill(); }
      if (k === 1) ball(x + w / 2, y + h / 2, min(w, h) * 0.3, 0.9);
      if (k === 2) box(x + w / 2 - h * 0.2, y + h * 0.2, h * 0.4, h * 0.6, 0.9, false, h * 0.08);
      if (k === 3) { g.fillStyle = col(0.9); g.beginPath(); g.moveTo(x + w / 2, y + h * 0.18); g.lineTo(x + w / 2 + h * 0.34, y + h * 0.8); g.lineTo(x + w / 2 - h * 0.34, y + h * 0.8); g.fill(); }
      g.restore();
    };
    // the headline: the biggest size at which the words fit the room
    const type = (text, x, y, w, h, lines, foot = false) => {
      const words = text.toUpperCase().split(" "); let size = h, rows = [];
      g.textBaseline = "alphabetic";
      for (; size > 5 * s; size *= 0.94) {
        g.font = `600 ${size}px "Hanken Grotesk", system-ui, sans-serif`; if ("letterSpacing" in g) g.letterSpacing = -0.03 * size + "px";
        rows = [""]; words.forEach((q) => { const t = (rows[rows.length - 1] + " " + q).trim(); if (rows[rows.length - 1] && g.measureText(t).width > w) rows.push(q); else rows[rows.length - 1] = t; });
        if (rows.length <= lines && rows.length * size * 0.86 <= h && rows.every((r) => g.measureText(r).width <= w)) break;
      }
      rows = rows.slice(0, lines); g.fillStyle = col(1); const top = foot ? y + h - rows.length * size * 0.86 : y;
      rows.forEach((r, i) => { while (r.length > 1 && g.measureText(r).width > w) r = r.slice(0, -1); g.fillText(r, x, top + size * (0.74 + i * 0.86)); });
      if ("letterSpacing" in g) g.letterSpacing = "0px";
      at.head = [x + min(w, g.measureText(rows[rows.length - 1]).width), top + rows.length * size * 0.86]; return top + rows.length * size * 0.86;
    };
    // what it has to do: a bar for every word, as long as the word
    const text = (x, y, w, lines, a = 0.62) => {
      const words = (val("job") || "say what it is for and who it is for").split(" "), hgt = max(1.5 * u, s * 1.4), lead = hgt * 2; let cx = x, row = 0;
      for (const q of words) { const l = min(w, max(1.6, q.length * 1.05) * u); if (cx > x && cx + l > x + w) { cx = x; if (++row >= lines) break; } box(cx, y + row * lead, l, hgt, a); cx += l + 1.3 * u; }
      at.text = [min(cx, x + w), y + row * lead + hgt]; return y + (min(row, lines - 1) + 1) * lead;
    };
    const bar = (x, y, w, a = 0.45, o = false) => box(x, y, w, max(1.3 * u, s * 1.3), a, o);
    const nav = (x = 5 * u) => { ball(x + 1.6 * u, 6 * u, 1.7 * u, 1, true); [0, 1, 2].forEach((i) => bar(W - (12 + i * 9) * u, 5.4 * u, 6.5 * u, 0.55)); at.nav = [W - 24 * u, 9 * u]; };
    const button = (x, y) => { box(x, y, 15 * u, 5 * u, 1, true, 1.2 * u); };
    const M = 5 * u, name = val("title") || "Your site", kind = [0, 1, 2, 3, 3, 4, 5][f.kind.selectedIndex];   // a business system is drawn as a web app

    if (view.bye) { type("Talk soon.", M, H * 0.26, W - 2 * M, H * 0.5, 2); at.nav = at.text = at.pic = at.head; return at; }
    if (kind === 0) {                                              // a landing page
      nav(); const y = type(name, M, 14 * u, W - 2 * M, H * 0.38, 2) + 3.4 * u, e = text(M, y, 34 * u, 3); button(M, e + 1.6 * u);
      pic(48 * u, y, W - 48 * u - M, H - y); at.pic = [70 * u, y + 8 * u];
    } else if (kind === 1) {                                       // a full website: a page with more pages behind it
      const pw = 27 * u, py = H * 0.6; nav(); const y = type(name, M, 13 * u, 56 * u, H * 0.3, 2) + 3 * u; text(M, y, 40 * u, 1); pic(66 * u, 12 * u, W - 66 * u - M, py - 16 * u);
      [0, 1, 2].forEach((i) => { const x = M + i * (pw + 4.5 * u); pic(x, py, pw, H * 0.22, i ? i : 3); bar(x, py + H * 0.22 + 2.2 * u, 16 * u, 0.9); bar(x, py + H * 0.22 + 5.2 * u, 22 * u, 0.4); }); at.pic = [M + pw, py + 6 * u];
    } else if (kind === 2) {                                       // an online store
      nav(); const y = type(name, M, 12 * u, 58 * u, H * 0.17, 1); text(M, y + 2 * u, 52 * u, 1); const top = y + 7.5 * u, cw = (W - 2 * M - 9 * u) / 4, ch = (H - top) / 2;
      for (let i = 0; i < 8; i++) { const x = M + (i % 4) * (cw + 3 * u), yy = top + floor(i / 4) * ch, ph = ch - 8 * u; pic(x, yy, cw, ph, [1, 2, 3, 1, 3, 1, 2, 2][i]); bar(x, yy + ph + 1.5 * u, cw * 0.6, 0.75); bar(x + cw - 4 * u, yy + ph + 1.5 * u, 4 * u, 1, true); } at.pic = [M + cw, top + 5 * u];
    } else if (kind === 3) {                                       // a web app
      const sx = 21 * u; box(0, 0, sx, H, 0.13); ball(6 * u, 6 * u, 1.7 * u, 1, true); for (let i = 0; i < 6; i++) bar(4.4 * u, (14 + i * 5) * u, [10, 12, 8, 11, 7, 9][i] * u, i === 1 ? 1 : 0.42, i === 1); at.nav = [15 * u, 20 * u];
      const x = sx + 4 * u, w = W - x - M, y = type(name, x, 5 * u, w, H * 0.16, 1) + 1.6 * u, e = text(x, y, w * 0.8, 1) + 1.5 * u, cy = e + 14 * u;
      [0, 1, 2].forEach((i) => { const cw = (w - 5 * u) / 3, cx = x + i * (cw + 2.5 * u); box(cx, e, cw, 11.5 * u, 0.2); bar(cx + 2 * u, e + 2 * u, 7 * u, 0.6); box(cx + 2 * u, e + 5.4 * u, [11, 8, 13][i] * u, 3.6 * u, 1); });
      const pts = [0.72, 0.6, 0.66, 0.42, 0.5, 0.28, 0.34, 0.12], ph = H - cy - 3 * u, line = () => { g.beginPath(); pts.forEach((p, i) => g.lineTo(x + (i / 7) * w, cy + p * ph)); };
      line(); g.lineTo(x + w, cy + ph); g.lineTo(x, cy + ph); const l = g.createLinearGradient(0, cy, 0, cy + ph); l.addColorStop(0, col(0.45)); l.addColorStop(1, col(0.06)); g.fillStyle = l; g.fill(); line(); g.strokeStyle = col(1, true); g.lineWidth = max(1.1 * u, s * 1.3); g.stroke(); at.pic = [x + w * 0.72, cy + 0.3 * ph];
    } else if (kind === 4) {                                       // a portfolio: the pictures lead, the name fills the foot
      nav(); pic(M, 12 * u, 36 * u, H * 0.4, 0); pic(M + 39 * u, 12 * u, 21 * u, H * 0.26, 1); pic(M + 63 * u, 12 * u, W - 2 * M - 63 * u, H * 0.4, 3); text(M + 39 * u, 12 * u + H * 0.26 + 2.6 * u, 21 * u, 2);
      type(name, M, H * 0.6, W - 2 * M, H * 0.34, 2, true); at.pic = [M + 36 * u, 20 * u];
    } else {                                                       // something else: loose parts, nothing placed yet
      type(name, M, 8 * u, W - 2 * M, H * 0.3, 2); ball(20 * u, H * 0.68, 9 * u, 0.8); box(38 * u, H * 0.52, 15 * u, 15 * u, 1, true, 2 * u); g.fillStyle = col(0.5); g.beginPath(); g.moveTo(68 * u, H * 0.5); g.lineTo(79 * u, H * 0.84); g.lineTo(57 * u, H * 0.84); g.fill();
      g.strokeStyle = col(0.9); g.lineWidth = 2 * u; g.beginPath(); g.arc(88 * u, H * 0.62, 6 * u, 0, 7); g.stroke(); text(M, H * 0.9, W - 2 * M, 1); at.pic = [53 * u, H * 0.52 + 15 * u]; at.nav = [30 * u, H * 0.6];
    }
    return at;
  };

  /* ---- the dots --------------------------------------------------------------------- */
  const canvas = frame.querySelector("canvas"), MAX = 16000, STEP = 5;
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, powerPreference: "low-power" }), flat = gl ? null : canvas.getContext("2d");
  let u = null;
  const setUp = () => {
    const prog = gl.createProgram();
    [[gl.VERTEX_SHADER, `attribute vec4 d; uniform vec3 view; varying vec4 col;
      void main() { gl_Position = vec4(d.x / view.x * 2. - 1., 1. - d.y / view.y * 2., 0., 1.); gl_PointSize = max(1., abs(d.z) * view.z); float a = min(1., abs(d.z));
        col = vec4(mix(vec3(.96, .96, .957), vec3(1., .416, .169), d.w) * a, a); }`],
    [gl.FRAGMENT_SHADER, `precision mediump float; varying vec4 col; void main() { gl_FragColor = col * smoothstep(.5, .36, length(gl_PointCoord - .5)); }`]]
      .forEach(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); });
    gl.linkProgram(prog); gl.useProgram(prog); u = gl.getUniformLocation(prog, "view");
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, MAX * 16, gl.DYNAMIC_DRAW);
    const a = gl.getAttribLocation(prog, "d"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };
  if (gl) { setUp(); canvas.addEventListener("webglcontextlost", (e) => e.preventDefault()); canvas.addEventListener("webglcontextrestored", () => { setUp(); view.size(); }); }

  // a dot: x, y, size now, and the pace it flies at; where it belongs (its cell), the size and colour there
  const dots = [], out = new Float32Array(MAX * 4), sheet = document.createElement("canvas"), pen = sheet.getContext("2d", { willReadFrequently: true });
  let W = 0, H = 0, S = 4, cols = 0, rows = 0, raf = 0, last = 0, seen = false, spots = null, calm = 0;
  const hand = { x: 0, y: 0, tx: 0, ty: 0 }, guest = { x: 0, y: 0, tx: 0, ty: 0 }, ptr = { x: -999, y: -999, on: false };
  const wake = () => { if (!raf && seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  view = {
    bye: false,
    draw(all) {
      if (!W) return;
      pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, cols, rows); pen.setTransform(1 / S, 0, 0, 1 / S, 0, 0);
      spots = compose(pen, W, H, S);
      const px = pen.getImageData(0, 0, cols, rows).data, lit = (c) => px[c * 4 + 3] > 22, taken = new Uint8Array(cols * rows), free = [], fresh = [], now = performance.now();
      const set = (d, c) => { d.c = c; d.tx = ((c % cols) + 0.5) * S; d.ty = (floor(c / cols) + 0.5) * S; d.ts = S * (0.3 + 0.62 * (px[c * 4 + 3] / 255)); d.o = px[c * 4 + 2] < px[c * 4] * 0.62 ? 1 : 0; };
      dots.forEach((d) => { if (d.c >= 0 && lit(d.c) && !taken[d.c]) { taken[d.c] = 1; set(d, d.c); } else free.push(d); });
      for (let c = 0; c < cols * rows; c++) if (lit(c) && !taken[c]) fresh.push(c);
      // the dots set free take the new places in the same order, so they cross the page together
      free.sort((a, b) => a.c - b.c); let mx = 0, my = 0;
      const used = new Set();
      fresh.forEach((c, i) => {
        let d = null;
        if (free.length) { const k = fresh.length <= free.length ? floor((i * free.length) / fresh.length) : i; if (k < free.length) { d = free[k]; used.add(k); } }
        if (!d) { if (dots.length >= MAX) return; const q = random() * 6.28, r = random() * 14; d = { x: hand.x + Math.cos(q) * r, y: hand.y + Math.sin(q) * r, s: 0, r: 4.5 + random() * 6, w: 0, m: random() - 0.5 }; dots.push(d); }
        set(d, c); d.w = now + (all ? random() * 380 : random() * 90); mx += d.tx; my += d.ty;
      });
      free.forEach((d, k) => { if (!used.has(k)) { d.c = -1; d.ts = 0; d.w = now; } });
      if (fresh.length > 3) { hand.tx = mx / fresh.length; hand.ty = my / fresh.length; calm = now + 1300; }   // Saif's cursor goes where the work is
      place();
      if (reduced) { settle(); paint(); } else wake();
    },
    size() {
      const w = canvas.clientWidth, h = canvas.clientHeight, dpr = min(devicePixelRatio || 1, 2); if (!w || !h) return;
      const first = !W; W = w; H = h; S = min(4, max(1.9, W / 176)); cols = ceil(W / S); rows = ceil(H / S); sheet.width = cols; sheet.height = rows;
      canvas.width = round(W * dpr); canvas.height = round(H * dpr);
      if (gl) { gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform3f(u, W, H, dpr); } else flat.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (first) { hand.x = hand.tx = W * 0.5; hand.y = hand.ty = H * 0.62; guest.x = guest.tx = W * 0.1; guest.y = guest.ty = H * 0.9; }
      dots.forEach((d) => { d.c = -1; }); view.draw(first); if (!first) { settle(); paint(); }
    },
  };
  const settle = () => { for (let i = dots.length - 1; i >= 0; i--) { const d = dots[i]; if (d.c < 0) { dots[i] = dots[dots.length - 1]; dots.pop(); } else { d.x = d.tx; d.y = d.ty; d.s = d.ts; d.w = 0; } } hand.tx = hand.x = W; hand.ty = hand.y = H; guest.x = guest.tx; guest.y = guest.ty; };

  // the visitor's cursor stands at the part their blank changes; a mouse over the frame takes it
  const FOR = { name: "nav", kind: "pic", title: "head", job: "text", have: "pic" };
  const place = () => {
    if (ptr.on || !spots) return;
    const k = FOR[document.activeElement?.name], p = k && spots[k];
    guest.tx = p ? min(W - 70, max(6, p[0] + 4)) : W * 0.09; guest.ty = p ? min(H - 34, max(6, p[1] + 2)) : H * 0.86;
  };
  form.addEventListener("focusin", () => { place(); if (reduced) { guest.x = guest.tx; guest.y = guest.ty; paint(); } else wake(); });
  form.addEventListener("focusout", () => setTimeout(() => { place(); if (!reduced) wake(); }));

  const paint = () => {
    const R = 44; let n = 0;
    if (flat) flat.clearRect(0, 0, W, H);
    for (const d of dots) {
      if (d.s < 0.15 || n >= MAX) continue;
      let { x, y } = d;
      if (ptr.on) { const a = x - ptr.x, b = y - ptr.y, l = hypot(a, b); if (l < R && l > 0.01) { const k = ((R - l) / R) ** 2 * 22; x += (a / l) * k; y += (b / l) * k; } }
      if (flat) { flat.fillStyle = d.o ? `rgb(${ORANGE})` : `rgb(${WHITE})`; flat.fillRect(x - d.s / 2, y - d.s / 2, d.s, d.s); n++; continue; }
      const i = n++ * 4; out[i] = x; out[i + 1] = y; out[i + 2] = d.s; out[i + 3] = d.o;
    }
    if (gl) { gl.clear(gl.COLOR_BUFFER_BIT); gl.bufferSubData(gl.ARRAY_BUFFER, 0, out.subarray(0, n * 4)); gl.drawArrays(gl.POINTS, 0, n); }
    saif.style.transform = `translate(${(hand.x - 3).toFixed(1)}px,${(hand.y - 3).toFixed(1)}px)`; you.style.transform = `translate(${(guest.x - 2).toFixed(1)}px,${(guest.y - 2).toFixed(1)}px)`;
  };
  const tick = (now) => {
    raf = 0; if (!seen) return;
    const dt = min(0.05, (now - last) / 1000 || 0.016); last = now; let busy = false;
    for (let i = dots.length - 1; i >= 0; i--) {
      const d = dots[i]; if (d.w > now) { busy = true; continue; }
      const k = 1 - exp(-dt * d.r), a = d.tx - d.x, b = d.ty - d.y;
      if (d.c >= 0) { d.x += (a - b * d.m * 0.9) * k; d.y += (b + a * d.m * 0.9) * k; }                       // a slight bow in the flight
      d.s += (d.ts - d.s) * (1 - exp(-dt * (d.c < 0 ? 12 : STEP)));
      if (d.c < 0 && d.s < 0.2) { dots[i] = dots[dots.length - 1]; dots.pop(); busy = true; continue; }
      if (Math.abs(a) + Math.abs(b) > 0.08 || Math.abs(d.ts - d.s) > 0.04) busy = true;
    }
    if (calm && now > calm) { calm = 0; hand.tx = W; hand.ty = H; }                                          // done: back to the frame's corner
    if (calm) busy = true;
    [[hand, 7], [guest, ptr.on ? 30 : 8]].forEach(([c, r]) => { const k = 1 - exp(-dt * r); c.x += (c.tx - c.x) * k; c.y += (c.ty - c.y) * k; if (Math.abs(c.tx - c.x) + Math.abs(c.ty - c.y) > 0.2) busy = true; });
    paint(); if (busy) raf = requestAnimationFrame(tick);
  };

  if (!reduced) {
    const over = (e) => { if (e.pointerType !== "mouse") return; const r = canvas.getBoundingClientRect(); ptr.on = true; ptr.x = guest.tx = e.clientX - r.left; ptr.y = guest.ty = e.clientY - r.top; wake(); };
    frame.addEventListener("pointermove", over);
    frame.addEventListener("pointerleave", () => { ptr.on = false; place(); wake(); });
  }
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; wake(); }).observe(frame);
  document.addEventListener("visibilitychange", wake);
  // what time it is at Saif's desk
  const clock = document.querySelector("[data-clock]");
  if (clock) { const show = () => { clock.textContent = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", hour: "2-digit", minute: "2-digit" }).format(new Date()); }; show(); setInterval(show, 20000); clock.parentElement.hidden = false; }
  // a page brought back from history may come with its blanks filled in
  addEventListener("pageshow", () => Object.values(f).forEach(changed));
  (document.fonts ? Promise.all([document.fonts.load('600 40px "Hanken Grotesk"'), document.fonts.ready]).catch(() => {}) : Promise.resolve()).then(() => {
    frame.classList.add("is-live"); new ResizeObserver(() => view.size()).observe(canvas);
  });
})();
