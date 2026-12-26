/* A hand-drawn underline that draws itself under one phrase of a heading:
   <h2 data-scribble="ship it">…</h2>. It is drawn like ink, not like a line: a filled stroke that
   starts thin, swells under the word, thins into a looser loop back and ends on a flick, revealed
   along its path by a mask, so it reads as one pen movement. The SVG sits beside the heading (never
   inside it: SplitText rebuilds the heading's insides) and is placed under the phrase by measuring it,
   again whenever the layout changes. It draws once when it comes into view, and again whenever the
   pointer comes onto the heading. Under reduced motion it stands drawn. */
(() => {
  "use strict";
  const heads = [...document.querySelectorAll("[data-scribble]")];
  if (!heads.length) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NS = "http://www.w3.org/2000/svg";
  const VB_W = 300, VB_H = 44;

  // the pen's path: a quick stroke along the word, a turn at its end, a looser loop back under it,
  // and a short lift at the finish
  const PATH = "M2 17 C 46 11, 128 7, 296 11 C 300 11.2, 299 13.4, 293 13.8 C 226 16, 150 19, 98 24 C 70 27, 66 34, 96 35 C 146 37, 206 34, 252 29 C 262 28, 270 26.5, 276 25";
  // pressure along the stroke (0 to 1 of its length): light on, full under the word, lighter on the loop, lifted at the end
  const pressure = (t) => {
    const on = Math.min(1, t / 0.07);
    const off = Math.min(1, (1 - t) / 0.12);
    const loop = t < 0.52 ? 1 : 0.78;
    return Math.max(0.18, Math.pow(on, 0.7) * Math.pow(off, 0.8) * loop);
  };

  const ctx = document.createElement("canvas").getContext("2d");
  let uid = 0;

  // the phrase's box on screen: the last line it sits on, when it breaks across two
  function phraseRect(head, phrase) {
    const walker = document.createTreeWalker(head, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let text = "";
    for (let n; (n = walker.nextNode());) { nodes.push([n, text.length]); text += n.data; }
    const at = text.toLowerCase().lastIndexOf(phrase.toLowerCase());
    if (at < 0) return null;
    const find = (i) => { for (let k = nodes.length - 1; k >= 0; k--) if (nodes[k][1] <= i) return [nodes[k][0], i - nodes[k][1]]; };
    const r = document.createRange();
    r.setStart(...find(at));
    const [en, eo] = find(at + phrase.length - 1);
    r.setEnd(en, eo + 1);
    const rects = [...r.getClientRects()].filter((b) => b.width > 2);
    return rects[rects.length - 1] || null;
  }

  // the inked shape: the centre line sampled, pushed out each side by the pen's width there
  function inkShape(guide, width) {
    const len = guide.getTotalLength();
    const N = 140, L = [], R = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const p = guide.getPointAtLength(t * len);
      const q = guide.getPointAtLength(Math.min(len, t * len + 0.6));
      const o = guide.getPointAtLength(Math.max(0, t * len - 0.6));
      let dx = q.x - o.x, dy = q.y - o.y;
      const d = Math.hypot(dx, dy) || 1;
      dx /= d; dy /= d;
      const w = (width * pressure(t)) / 2;
      L.push([p.x - dy * w, p.y + dx * w]);
      R.push([p.x + dy * w, p.y - dx * w]);
    }
    const pts = L.concat(R.reverse());
    return "M" + pts.map(([x, y]) => x.toFixed(2) + " " + y.toFixed(2)).join(" L") + " Z";
  }

  heads.forEach((head) => {
    const phrase = head.dataset.scribble;
    const id = "scribble-mask-" + ++uid;
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "scribble");
    svg.setAttribute("viewBox", `0 0 ${VB_W} ${VB_H}`);
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML =
      `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-10" y="-10" width="${VB_W + 20}" height="${VB_H + 20}">` +
      `<path class="scribble__reveal" d="${PATH}" pathLength="1" fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round"/></mask></defs>` +
      `<path class="scribble__ink" mask="url(#${id})"/>` +
      `<circle class="scribble__flick" r="1"/>`;
    const reveal = svg.querySelector(".scribble__reveal");
    const ink = svg.querySelector(".scribble__ink");
    const flick = svg.querySelector(".scribble__flick");
    head.after(svg);

    let lastW = 0;
    function place() {
      const word = phraseRect(head, phrase);
      if (!word) return;
      // measured from the heading's own box, laid on its untransformed place (offsetLeft/Top), so a
      // line still rising does not move the mark
      const h = head.getBoundingClientRect();
      const cs = getComputedStyle(head);
      const fs = parseFloat(cs.fontSize);
      ctx.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
      const base = word.bottom - ctx.measureText("x").fontBoundingBoxDescent;   // the baseline
      const w = word.width * 1.08;
      svg.style.width = w + "px";
      svg.style.height = (w * VB_H) / VB_W + "px";
      svg.style.left = head.offsetLeft + (word.left - h.left) - word.width * 0.04 + "px";
      svg.style.top = head.offsetTop + (base - h.top) + fs * 0.05 + "px";
      // the pen's width, in the drawing's own units
      const pen = (Math.max(4, fs * 0.075) * VB_W) / w;
      if (Math.abs(pen - lastW) > 0.05) {
        lastW = pen;
        ink.setAttribute("d", inkShape(reveal, pen));
        reveal.setAttribute("stroke-width", (pen * 1.5).toFixed(2));
        // a small drop of ink just past the lift
        flick.setAttribute("cx", "283");
        flick.setAttribute("cy", "23.4");
        flick.setAttribute("r", (pen * 0.26).toFixed(2));
      }
    }

    let drawn = false;
    function draw() {
      place();
      drawn = true;
      svg.classList.add("is-drawn");
    }
    // the pointer on the heading: the pen goes over it again
    function redraw() {
      if (!drawn || reduced) return;
      svg.classList.remove("is-drawn");
      void svg.getBoundingClientRect();
      requestAnimationFrame(() => svg.classList.add("is-drawn"));
    }

    if (reduced) draw();
    else {
      new IntersectionObserver((es, o) => {
        if (!es[es.length - 1].isIntersecting) return;
        o.disconnect();
        setTimeout(draw, 1000);              // after the heading's own lines have risen (text-motion.js)
      }, { threshold: 0.6 }).observe(head);
      head.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") redraw(); });
    }

    let t = 0;
    const again = () => { if (!drawn) return; cancelAnimationFrame(t); t = requestAnimationFrame(place); };
    new ResizeObserver(again).observe(head);
    window.addEventListener("resize", again);
    document.fonts && document.fonts.ready.then(again);
  });
})();
