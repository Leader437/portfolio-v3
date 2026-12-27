/* The Work section: one big design board, and the camera flies over it.

   Every site is a frame on the board, in a ring around the headline. The section opens on the whole board,
   tilted like a sheet on a desk; scrolling flies into the first frame, then from frame to frame. An orange
   cursor gets there first and selects it, and a site that has a film starts to move. The last frame is empty:
   it is the visitor's. The small map jumps to any frame, and so does a click on a frame at the edge.

   Only one element moves (the board); the dots, names and the cursor are placed over it by the same sums.
   Without script, under reduced motion and on a very low window the section is a plain list.
   site.js calls buildWork(mm) at its place in the page's order, so the pinned sections add up. */
window.buildWork = (mm) => {
  "use strict";
  const work = document.getElementById("work");
  if (!work) return;
  const { sin, cos, PI, min, max, abs, round, floor, hypot } = Math;
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const out = (t) => 1 - (1 - t) ** 3;

  mm.add({ ok: "(min-height: 600px) and (prefers-reduced-motion: no-preference), (min-width: 780px) and (min-height: 340px) and (prefers-reduced-motion: no-preference)", phone: "(max-width: 767px)" }, (ctx) => {
    if (!ctx.conditions.ok) return;
    const phone = ctx.conditions.phone;
    const stage = work.querySelector(".work__stage"), board = work.querySelector(".work__board"), head = work.querySelector(".work__head");
    const items = [...work.querySelectorAll(".project")], n = items.length;
    const shots = items.map((e) => e.querySelector(".project__shot")), infos = items.map((e) => e.querySelector(".project__info"));
    const names = items.map((e) => e.dataset.name), links = shots.map((s) => s.querySelector("a"));
    const word = (a) => a.dataset.word || "Start";   // what the cursor says over a frame
    work.classList.add("work--board");
    const made = [], add = (tag, cls, parent) => { const e = document.createElement(tag); e.className = cls; parent.append(e); made.push(e); return e; };

    // what lies over the board: the dots under it, the frames' names, the cursor, the map
    const dots = add("canvas", "work__dots", stage); dots.setAttribute("aria-hidden", "true"); stage.prepend(dots);
    const over = add("div", "work__over", stage); over.setAttribute("aria-hidden", "true");
    const tags = names.map((t, i) => { const e = add("span", "work__tag", over); e.textContent = i < n - 1 ? String(i + 1).padStart(2, "0") + "  " + t : t; return e; });
    const cur = add("div", "work__cursor", over);
    cur.innerHTML = '<svg viewBox="0 0 20 22" width="20" height="22"><path d="M2 1.5 18 12l-7.2 1.4L7 20.2z"/></svg><b>Saif</b>';
    const map = add("div", "work__map", stage); map.setAttribute("role", "group"); map.setAttribute("aria-label", "Jump to a project");
    const picks = names.map((t, i) => { const b = add("button", "work__pick", map); b.type = "button"; b.setAttribute("aria-label", t); b.addEventListener("click", () => goTo(i + 1)); return b; });
    const eye = add("span", "work__eye", map);
    shots.forEach((s) => { const e = add("span", "work__sel", s); e.setAttribute("aria-hidden", "true"); e.innerHTML = "<i></i><i></i><i></i><i></i>"; });

    /* ---- where everything lies. The ring: three above, one at each side, two below; the headline is in the middle */
    const RING = [[-1, -1], [0, -1], [1, -1], [1, 0], [0.5, 1], [-0.5, 1], [-1, 0]];
    const NUDGE = [[-0.03, 0.06], [0.04, 0.01], [0.09, 0.07], [0.04, 0], [0.02, -0.04], [-0.02, 0.05], [-0.04, 0]];
    let W = 0, H = 0, fw = 0, fh = 0, side = 0, spots = [], home = null, persp = 1500, dpr = 1, mapK = 1, mapB = null;
    const g = dots.getContext("2d");
    const layout = () => {
      W = document.documentElement.clientWidth; H = innerHeight;   // not the stage: while it is pinned it still has the old window's size
      persp = max(1100, W * 1.05);
      board.style.left = W / 2 + "px"; board.style.top = H / 2 + "px";
      work.classList.remove("work--beside"); side = 0;
      let top = phone ? 92 : 104; const wide = phone ? 0 : min(740, W - 56), foot = phone ? 24 : 34;
      // the text is measured first; the picture takes what is left
      fw = phone ? W - 40 : W < 1024 ? W - 72 : min(W * 0.56, max(1080, W * 0.5));
      infos.forEach((e) => { e.style.width = max(fw, wide) + "px"; });
      let text = max(...infos.map((e) => e.offsetHeight)), gap = phone ? 22 : 26;
      fh = fw / 1.6;
      // a short, wide window (a laptop at 150%): under the picture the text would leave it tiny, so it stands beside it
      const tw = clamp(W * 0.3, 280, 420), low = H < 480, head2 = low ? 60 : 92, side2 = (low ? 40 : 52) + tw;
      const wideBeside = min(W - (W < 1000 ? 76 : 112) - side2, (H - head2 - (low ? 30 : 56)) * 1.6, 1080), room = H - top - foot - text - gap;
      const beside = innerWidth >= 780 && room < 340 && (room < 200 || wideBeside > min(fw, room * 1.6));
      if (beside) {
        work.classList.add("work--beside"); infos.forEach((e) => { e.style.width = tw + "px"; });
        side = side2; top = head2; gap = text = 0; fw = wideBeside; fh = fw / 1.6;
      } else if (fh > H - top - foot - text - gap) { fh = max(phone ? 150 : 200, H - top - foot - text - gap); if (!phone) fw = max(fh * 1.6, min(fw, wide)); }
      top += max(0, H - top - foot - fh - gap - text) * (phone ? 0.3 : 0.5);        // room to spare: the block moves toward the middle
      const dx = phone ? W * 1.02 : fw + side + max(W * 0.12, 120), dy = min(H, fh + gap + text + (phone ? 90 : 170));
      spots = RING.map(([a, b], i) => ({ x: a * dx + NUDGE[i][0] * W, y: b * dy + NUDGE[i][1] * H }));
      const lift = (top + fh / 2) - H / 2;                       // the frame's middle, seen from the screen's middle
      spots.forEach((p, i) => {
        const pic = shots[i], w = phone ? fw : min(fw, fh * 1.6); p.w = w; p.h = fh;
        pic.style.cssText = `width:${w}px;height:${fh}px;left:${p.x - w / 2}px;top:${p.y - fh / 2 + lift}px`;
        if (beside) { infos[i].style.left = p.x + w / 2 + side - tw + "px"; infos[i].style.top = p.y + lift - infos[i].offsetHeight / 2 + "px"; }
        else { infos[i].style.width = max(w, wide) + "px"; infos[i].style.left = p.x - max(w, wide) / 2 + "px"; infos[i].style.top = p.y + fh / 2 + lift + gap + "px"; }
        p.fy = p.y + lift;
      });
      const s = phone ? (W * 1.42) / (2 * dx + fw) : min((W * (side ? 0.88 : 0.97)) / (2 * dx + fw), 0.46);
      home = { x: 0, y: lift - (phone ? 0 : 0.04 * H / s), s, rx: phone ? 0.34 : 0.5, rz: phone ? -0.1 : -0.13 };
      head.style.width = (phone ? W * 0.62 : W * 0.4) / s + "px"; head.style.setProperty("--h2", (phone ? W * 0.108 : min(W * 0.046, 84)) / s + "px");
      head.style.top = lift + "px";
      dpr = min(devicePixelRatio || 1, 1.5); dots.width = round(W * dpr); dots.height = round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      map.classList.toggle("is-tight", phone && top < 140);
      const mw = map.clientWidth, mh = map.clientHeight, bw = 2 * dx + fw * 1.25, bh = 2 * dy + fh * 1.5; mapK = min(mw / bw, mh / bh); mapB = { x: mw / 2, y: mh / 2 - lift * mapK };
      picks.forEach((b, i) => { const p = spots[i]; b.style.cssText = `left:${mapB.x + p.x * mapK}px;top:${mapB.y + p.fy * mapK}px;width:${p.w * mapK}px;height:${fh * mapK}px`; });
      dirty = true;
    };

    /* ---- the camera. p runs 0 (the whole board) to n (the last frame); it rests at every whole number */
    const REST = 0.17;
    const cam = { x: 0, y: 0, s: 1, rx: 0, rz: 0 }, state = { p: 0, in: 0 }, ptr = { x: 0, y: 0, tx: 0, ty: 0 };
    let dirty = true, at = -2, hand = { x: 0, y: 0 };
    const stop = (i) => (i === 0 ? home : { x: spots[i - 1].x + side / 2, y: spots[i - 1].y, s: 1, rx: 0, rz: 0 });
    const corner = (i) => (i === 0 ? { x: 0.3 * spots[2].x, y: (phone ? 0.25 : 0.35) * spots[4].y } : { x: spots[i - 1].x + spots[i - 1].w / 2, y: spots[i - 1].fy + fh * (!side && spots[i - 1].w < infos[0].offsetWidth - 40 ? 0.2 : 0.5) });   // beside the picture where the name is wider than it
    const aim = () => {
      const i = min(n - 1, floor(state.p)), raw = clamp((state.p - i - REST) / (1 - 2 * REST)), t = ease(raw), a = stop(i), b = stop(i + 1), up = sin(PI * t);
      const x = mix(a.x, b.x, t), y = mix(a.y, b.y, t), far = i === 0 ? 0 : clamp(hypot(b.x - a.x, b.y - a.y) / hypot(W, H));
      cam.s = mix(a.s, b.s, i === 0 ? t * t : t) * (1 - up * (i === 0 ? 0 : 0.3 + 0.14 * far));
      const way = i ? clamp((b.x - a.x) / W, -1, 1) : 0;
      cam.rx = mix(a.rx, b.rx, t) + up * (i ? 0.42 : 0) + (1 - state.in) * 0.5; cam.rz = mix(a.rz, b.rz, t) + up * (i ? -0.07 * (way || 0.6) : 0);
      const still = 1 - up; cam.x = x + (ptr.x * 26 * (0.4 + 0.6 * still)) / cam.s; cam.y = y + (ptr.y * 18 * (0.4 + 0.6 * still)) / cam.s;
      const c = corner(i), d = corner(i + 1), h = out(clamp((state.p - i - REST * 0.6) / 0.52)), arc = sin(PI * h);   // the cursor is there first
      hand.x = mix(c.x, d.x, h) + arc * (d.y - c.y) * 0.12; hand.y = mix(c.y, d.y, h) - arc * (d.x - c.x) * 0.12;
      return round(state.p) === 0 ? -1 : abs(state.p - round(state.p)) < 0.3 ? round(state.p) - 1 : -1;
    };
    // the same sums the browser does for the board: board -> screen
    const project = (x, y) => {
      const X = (x - cam.x) * cam.s, Y = (y - cam.y) * cam.s, c = cos(cam.rz), s = sin(cam.rz);
      const u = X * c - Y * s, v = X * s + Y * c, k = persp / (persp - v * sin(cam.rx));
      return [W / 2 + u * k, H / 2 + v * cos(cam.rx) * k, k];
    };

    const paintDots = () => {
      g.clearRect(0, 0, W, H);
      // as in a design tool: zoomed out, every second dot goes
      const cell = phone ? 40 : 48, fine = clamp((cam.s - 0.45) / 0.3), reach = (hypot(W, H) * 0.72) / cam.s;
      const x0 = Math.ceil((cam.x - reach) / cell), x1 = floor((cam.x + reach) / cell), y0 = Math.ceil((cam.y - reach) / cell), y1 = floor((cam.y + reach) / cell), step = fine > 0 ? 1 : 2;
      g.fillStyle = "#f5f5f4";
      for (let j = y0 + (step === 2 ? abs(y0 % 2) : 0); j <= y1; j += step) for (let i = x0 + (step === 2 ? abs(x0 % 2) : 0); i <= x1; i += step) {
        const q = project(i * cell, j * cell); if (q[0] < -4 || q[0] > W + 4 || q[1] < -4 || q[1] > H + 4 || q[2] < 0) continue;
        const main = i % 2 === 0 && j % 2 === 0; g.globalAlpha = (main ? 0.3 : 0.3 * fine) * clamp(q[2], 0.35, 1.2) * state.in;
        if (g.globalAlpha < 0.02) continue;
        const r = 1.7 * clamp(q[2], 0.6, 1.4); g.fillRect(q[0] - r / 2, q[1] - r / 2, r, r);
      }
      g.globalAlpha = 1;
    };

    const keep = window.keepFilm || ((url) => Promise.resolve(url));   // warm.js: films come whole, ahead of the visitor
    const films = shots.map((s) => { const v = s.querySelector("video"); if (v) { v.muted = true; v.addEventListener("playing", () => s.classList.add("is-moving")); } return v; });
    const choose = (i) => {
      if (i === at) return; at = i;
      items.forEach((e, k) => e.classList.toggle("is-current", k === i));
      picks.forEach((b, k) => (k === i ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current")));
      links.forEach((a, k) => a && a.setAttribute("data-cursor", k === i ? word(a) : "Go"));
      films.forEach((v, k) => {
        if (!v) return;
        clearTimeout(v.wait);
        // the sharp still first, then the site moves; left behind, it is the still again
        if (k === i) {
          const from = performance.now();
          keep(v.dataset.src, true).then((u) => { if (at !== k) return; if (!v.src) v.src = u; v.wait = setTimeout(() => v.play().catch(() => {}), max(0, 900 - (performance.now() - from))); });
          const next = films.slice(k + 1).find(Boolean); if (next && keep.ahead) keep(next.dataset.src);
        }
        else if (v.src) { shots[k].classList.remove("is-moving"); v.wait = setTimeout(() => { v.pause(); v.currentTime = 0; }, 500); }
      });
    };

    const paint = () => {
      choose(aim());
      board.style.transform = `perspective(${persp}px) rotateX(${cam.rx.toFixed(4)}rad) rotateZ(${cam.rz.toFixed(4)}rad) scale(${cam.s.toFixed(4)}) translate(${(-cam.x).toFixed(2)}px,${(-cam.y).toFixed(2)}px)`;
      head.style.opacity = side ? clamp((0.92 - cam.s) / 0.3).toFixed(3) : "";   // beside the picture the text needs the headline's place
      paintDots(); map.classList.toggle("is-on", state.p > 0.3);
      tags.forEach((e, i) => { const p = spots[i], q = project(p.x - p.w / 2, p.fy - fh / 2); e.style.transform = `translate(${q[0].toFixed(1)}px,${(q[1] - 22).toFixed(1)}px) rotate(${(cam.rz * 0.9).toFixed(4)}rad)`; });
      const q = project(hand.x, hand.y); cur.style.transform = `translate(${(q[0] - 4).toFixed(1)}px,${(q[1] - 4).toFixed(1)}px)`;
      const vw = (W / cam.s) * mapK, vh = (H / cam.s) * mapK;
      eye.style.cssText = `width:${vw.toFixed(1)}px;height:${vh.toFixed(1)}px;transform:translate(${(mapB.x + cam.x * mapK - vw / 2).toFixed(1)}px,${(mapB.y + cam.y * mapK - vh / 2).toFixed(1)}px)`;
    };

    layout();
    const tl = gsap.to(state, {
      p: n, ease: "none", onUpdate: () => { dirty = true; },
      scrollTrigger: {
        trigger: stage, start: "top top", end: () => "+=" + innerHeight * 0.75 * n, pin: stage, pinSpacing: true, scrub: phone ? 0.4 : 0.7,
        // comes to rest on the nearest frame, never skips ahead of the hand
        snap: phone ? undefined : { snapTo: 1 / n, inertia: false, directional: false, duration: { min: 0.3, max: 0.9 }, delay: 0.14, ease: "power1.inOut" },
        invalidateOnRefresh: true, onRefreshInit: layout,
      },
    });
    const enter = gsap.to(state, { in: 1, ease: "none", onUpdate: () => { dirty = true; }, scrollTrigger: { trigger: stage, start: "top 90%", end: "top top", scrub: true } });
    const st = tl.scrollTrigger, yOf = (i) => st.start + (i * (st.end - st.start)) / n;
    function goTo(i) {
      const y = yOf(i), d = clamp(1 + 0.3 * abs(i - state.p), 1.2, 2.6);
      if (window.lenis) window.lenis.scrollTo(y, { duration: d }); else window.scrollTo({ top: y, behavior: "smooth" });
    }

    let seen = false;
    const tick = () => {
      if (!seen) return;
      const x = ptr.x + (ptr.tx - ptr.x) * 0.07, y = ptr.y + (ptr.ty - ptr.y) * 0.07;
      if (abs(x - ptr.x) + abs(y - ptr.y) > 0.0004) { ptr.x = x; ptr.y = y; dirty = true; }
      if (dirty) { dirty = false; paint(); }
    };
    gsap.ticker.add(tick);
    const io = new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; dirty = true; if (!seen) { at = -2; films.forEach((v) => { if (v) { clearTimeout(v.wait); v.pause(); } }); } }); io.observe(stage);
    const soon = new IntersectionObserver((es) => { if (!es.some((e) => e.isIntersecting)) return; soon.disconnect(); shots.forEach((s) => { const im = s.querySelector("img"); if (im) { im.loading = "eager"; im.decode().catch(() => {}); } }); }, { rootMargin: "150% 0px" }); soon.observe(work);

    const onMove = (e) => { if (e.pointerType === "mouse") { ptr.tx = e.clientX / W - 0.5; ptr.ty = e.clientY / H - 0.5; } };
    const onLeave = () => { ptr.tx = ptr.ty = 0; };
    stage.addEventListener("pointermove", onMove); stage.addEventListener("pointerleave", onLeave);
    // a click on a frame that is not the chosen one flies there first
    const onClick = (e) => { const s = e.target.closest(".project__shot"), i = shots.indexOf(s); if (i < 0 || i === at) return; e.preventDefault(); goTo(i + 1); };
    board.addEventListener("click", onClick);
    // Tab walks the board: focusing a project's link brings its frame
    const onFocus = (e) => { const i = infos.findIndex((x) => x.contains(e.target)); if (i < 0 || i === at || !e.target.matches(":focus-visible")) return; if (window.lenis) window.lenis.scrollTo(yOf(i + 1), { immediate: true, force: true }); else window.scrollTo(0, yOf(i + 1)); };
    board.addEventListener("focusin", onFocus);
    document.fonts?.ready.then(() => { layout(); });

    return () => {
      gsap.ticker.remove(tick); io.disconnect(); soon.disconnect(); enter.scrollTrigger?.kill();
      stage.removeEventListener("pointermove", onMove); stage.removeEventListener("pointerleave", onLeave); board.removeEventListener("click", onClick); board.removeEventListener("focusin", onFocus);
      films.forEach((v, k) => { if (v) { clearTimeout(v.wait); v.pause(); shots[k].classList.remove("is-moving"); } }); made.forEach((e) => e.remove());
      [board, head, ...shots, ...infos].forEach((e) => e.removeAttribute("style")); items.forEach((e) => e.classList.remove("is-current"));
      links.forEach((a) => a && a.setAttribute("data-cursor", word(a))); work.classList.remove("work--board", "work--beside");
    };
  });
};
