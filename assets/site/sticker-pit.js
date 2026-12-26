/* The sticker pit in the footer: what I work with and how, as round stickers that drop into the
   footer when it comes into view and pile up on its floor. Grab one and throw it, sweep the pointer
   through them to push them about, click the empty floor to bump the pile; the "Let's talk" sticker
   opens an email when it is clicked rather than dragged. A small Verlet simulation (circles, gravity,
   collisions, a floor with friction), drawn as DOM elements moved by transform; it sleeps when the pile
   is still and while the footer is off screen. Without script the stickers stand as a row of badges;
   under reduced motion the pile is settled at once and stays put. */
(() => {
  "use strict";
  const pit = document.querySelector("[data-pit]");
  if (!pit) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const els = [...pit.querySelectorAll(".pit__s")];
  const hint = pit.querySelector(".pit__hint");
  pit.classList.add("is-live");
  if (hint && matchMedia("(hover: none)").matches) hint.textContent = "Throw these. I don't mind.";

  let W = 0, H = 0, k = 1;
  const bodies = els.map((el) => ({
    el, base: parseFloat(el.dataset.r || "60"), r: 0,
    x: 0, y: 0, px: 0, py: 0, ang: 0, pang: 0, live: false, tilt: (Math.random() - 0.5) * 0.5,
    href: el.dataset.href || null,
  }));

  // a word's size inside its sticker: the longest word fits the sticker's width
  bodies.forEach((b) => {
    const long = Math.max(...b.el.textContent.trim().split(/\s+/).map((w) => w.length));
    b.el.style.setProperty("--f", Math.min(0.36, 2.9 / Math.max(1, long)).toFixed(3));
  });

  function measure() {
    W = pit.clientWidth; H = pit.clientHeight;
    k = Math.max(0.52, Math.min(1.08, W / 1280));
    bodies.forEach((b) => {
      b.r = b.base * k;
      b.el.style.setProperty("--r", b.r.toFixed(1) + "px");
      if (b.live) {                                   // keep it inside the new walls
        b.x = Math.min(Math.max(b.x, b.r), W - b.r); b.px = b.x;
        b.y = Math.min(b.y, H - b.r); b.py = b.y;
      }
    });
  }

  /* ---- the simulation ------------------------------------------------------------------------ */
  const G = 2600;                 // gravity, px/s^2
  const ROOF = 150;               // px above the pit a sticker may fly: the pit shows that much and no more
  const SUB = 3;                  // substeps a frame
  let grabbed = null, gx = 0, gy = 0;

  function step(dt) {
    const h = dt / SUB;
    for (let s = 0; s < SUB; s++) {
      for (const b of bodies) {
        if (!b.live) continue;
        let vx = (b.x - b.px) * 0.995, vy = (b.y - b.py) * 0.995;
        const max = 70;                                           // no tunnelling through the floor
        const sp = Math.hypot(vx, vy);
        if (sp > max) { vx *= max / sp; vy *= max / sp; }
        b.px = b.x; b.py = b.y;
        b.x += vx; b.y += vy + G * h * h;
        if (b === grabbed) {                                       // the hand pulls it hard
          b.x += (gx - b.x) * 0.5; b.y += (gy - b.y) * 0.5;
        }
      }
      for (let it = 0; it < 3; it++) {
        for (let i = 0; i < bodies.length; i++) {
          const a = bodies[i];
          if (!a.live) continue;
          for (let j = i + 1; j < bodies.length; j++) {
            const c = bodies[j];
            if (!c.live) continue;
            const dx = c.x - a.x, dy = c.y - a.y, min = a.r + c.r;
            const d2 = dx * dx + dy * dy;
            if (d2 >= min * min || d2 === 0) continue;
            const d = Math.sqrt(d2), over = (min - d) / d;
            // the bigger sticker gives less; the one in the hand gives nothing
            let ma = a === grabbed ? 0 : 1 / (a.r * a.r), mc = c === grabbed ? 0 : 1 / (c.r * c.r);
            const sum = ma + mc || 1;
            a.x -= dx * over * (ma / sum); a.y -= dy * over * (ma / sum);
            c.x += dx * over * (mc / sum); c.y += dy * over * (mc / sum);
          }
          // walls, a soft roof just above the pit, and the floor
          if (a.x < a.r) { a.x = a.r; a.px = a.x + (a.x - a.px) * 0.4; }
          if (a.entering) { if (a.y > a.r - ROOF) a.entering = false; }   // a new one falls in through the roof
          else if (a.y < a.r - ROOF) { a.y = a.r - ROOF; a.py = a.y + (a.y - a.py) * 0.3; }
          if (a.x > W - a.r) { a.x = W - a.r; a.px = a.x + (a.x - a.px) * 0.4; }
          if (a.y > H - a.r) {
            a.y = H - a.r;
            a.py = a.y + (a.y - a.py) * 0.3;                       // a little bounce
            a.px = a.x - (a.x - a.px) * 0.86;                      // floor friction
          }
        }
      }
    }
    // they roll as they travel, and like a weighted toy each rights itself to its own slight tilt, so
    // the words come to rest readable
    for (const b of bodies) {
      if (!b.live) continue;
      b.ang += ((b.x - b.px) / b.r) * SUB * 0.9;
      const goal = b.tilt + Math.round((b.ang - b.tilt) / (Math.PI * 2)) * Math.PI * 2;
      b.ang += (goal - b.ang) * (b === grabbed ? 0.02 : 0.045);
    }
  }

  function render() {
    for (const b of bodies) {
      if (!b.live) continue;
      b.el.style.transform = `translate3d(${(b.x - b.r).toFixed(1)}px, ${(b.y - b.r).toFixed(1)}px, 0) rotate(${b.ang.toFixed(3)}rad)`;
    }
  }

  /* ---- the loop: runs while anything moves and the footer is on screen ------------------------ */
  let raf = 0, last = 0, still = 0, visible = false;
  function frame(t) {
    raf = 0;
    const dt = Math.min(1 / 30, last ? (t - last) / 1000 : 1 / 60);
    last = t;
    step(dt);
    render();
    let e = 0;
    for (const b of bodies) if (b.live) e += Math.abs(b.x - b.px) + Math.abs(b.y - b.py);
    still = e < 0.15 * bodies.length && !grabbed && !dropping ? still + 1 : 0;
    if (visible && still < 45) raf = requestAnimationFrame(frame);
  }
  const wake = () => { still = 0; if (!raf && visible && !reduced) { last = 0; raf = requestAnimationFrame(frame); } };
  // leaving the screen with stickers in the air: finish their fall at once, so none is left hanging
  // mid-flight to be found later where it stopped
  const settle = () => {
    if (grabbed) { grabbed.el.classList.remove("is-held"); grabbed = null; }
    for (let n = 0; n < 600; n++) {
      step(1 / 60);
      let e = 0;
      for (const b of bodies) if (b.live) e += Math.abs(b.x - b.px) + Math.abs(b.y - b.py);
      if (n > 30 && e < 0.05 * bodies.length) break;
    }
    for (const b of bodies) { b.px = b.x; b.py = b.y; }
    render();
  };

  /* ---- the drop ------------------------------------------------------------------------------- */
  let dropped = false, dropping = false;
  function place(b, i) {
    b.x = b.px = b.r + Math.random() * Math.max(1, W - 2 * b.r);
    b.y = b.py = -b.r - 40 - (i % 4) * 30;
    b.px -= (Math.random() - 0.5) * 6;                          // a little sideways drift
    b.ang = b.pang = (Math.random() - 0.5) * 1.2;
    b.live = true; b.entering = true;
    b.el.classList.add("is-in");
  }
  function drop() {
    if (dropped) return;
    dropped = true;
    if (reduced) {                                               // settled at once, then still
      bodies.forEach((b, i) => { place(b, i); b.y = b.py = -b.r - i * 2 * b.r; });
      for (let n = 0; n < 900; n++) step(1 / 60);
      for (const b of bodies) { b.px = b.x; b.py = b.y; }
      render();
      return;
    }
    dropping = true;
    const order = bodies.map((b, i) => i).sort(() => Math.random() - 0.5);
    order.forEach((i, n) => setTimeout(() => {
      place(bodies[i], n);
      wake();
      if (n === order.length - 1) setTimeout(() => { dropping = false; if (!visible) settle(); }, 900);
    }, n * 110));
  }

  measure();
  new ResizeObserver(() => { measure(); if (reduced && dropped) { for (let n = 0; n < 300; n++) step(1 / 60); render(); } else wake(); }).observe(pit);
  new IntersectionObserver((es) => {
    const was = visible, en = es[es.length - 1];        // a fast scroll can bring several at once: the latest counts
    visible = en.isIntersecting;
    if (visible && en.intersectionRatio > 0.3) drop();
    if (visible) wake();
    else if (was && dropped && !reduced) { cancelAnimationFrame(raf); raf = 0; settle(); }
  }, { threshold: [0, 0.3] }).observe(pit);

  /* ---- hands ----------------------------------------------------------------------------------- */
  const at = (e) => { const r = pit.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let down = null, lastP = null, touched = false;
  const used = () => { if (!touched) { touched = true; hint && hint.classList.add("is-gone"); } };

  pit.addEventListener("pointerdown", (e) => {
    if (reduced || e.button > 0) return;
    const [x, y] = at(e);
    const el = e.target.closest(".pit__s");
    const b = el && bodies.find((o) => o.el === el);
    down = { x, y, t: performance.now(), b };
    if (b && b.live) {
      grabbed = b; gx = x; gy = y;
      b.el.classList.add("is-held");
      try { pit.setPointerCapture(e.pointerId); } catch { /* a pointer already gone */ }
      e.preventDefault();
      used(); wake();
    }
  });
  pit.addEventListener("pointermove", (e) => {
    const [x, y] = at(e);
    if (grabbed) { gx = x; gy = y; wake(); }
    else if (e.pointerType === "mouse" && lastP && !reduced) {
      // a sweep of the pointer pushes what it passes through
      const vx = x - lastP[0], vy = y - lastP[1];
      let hit = false;
      for (const b of bodies) {
        if (!b.live) continue;
        const d = Math.hypot(b.x - x, b.y - y);
        if (d < b.r + 18) { b.px -= vx * 0.35; b.py -= vy * 0.35; hit = true; }
      }
      if (hit) { used(); wake(); }
    }
    lastP = [x, y];
  });
  const up = (e) => {
    if (!down) return;
    const [x, y] = at(e);
    const quick = Math.hypot(x - down.x, y - down.y) < 6 && performance.now() - down.t < 350;
    if (grabbed) { grabbed.el.classList.remove("is-held"); grabbed = null; }
    if (quick && down.b && down.b.href) window.location.href = down.b.href;
    else if (quick && !down.b && !reduced) {
      // a click on the floor bumps whatever is near it up and away
      for (const b of bodies) {
        if (!b.live) continue;
        const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy);
        const reach = 260 * Math.max(0.7, k);
        if (d > reach) continue;
        const f = (1 - d / reach) * 22;
        b.px -= (dx / (d || 1)) * f * 0.5;                        // away from the click
        b.py += f * (0.8 + 0.3 * Math.max(0, -dy / (d || 1)));     // and up
      }
      used(); wake();
    }
    down = null;
  };
  pit.addEventListener("pointerup", up);
  pit.addEventListener("pointercancel", () => { if (grabbed) grabbed.el.classList.remove("is-held"); grabbed = null; down = null; });
  pit.addEventListener("pointerleave", () => { lastP = null; });
  // reduced motion: the stickers stand still, and the email sticker still answers a click
  if (reduced) pit.addEventListener("click", (e) => {
    const el = e.target.closest(".pit__s[data-href]");
    if (el) window.location.href = el.dataset.href;
  });
})();
