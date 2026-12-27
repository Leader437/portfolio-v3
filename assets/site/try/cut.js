/* Founders makes films, so this is a cutting desk: six parts of their real site (one recording), put in any order.
   A clip from the bin goes on the end of the strip; a clip on the strip comes off when pressed. Play runs the cut. */
(() => {
  "use strict";
  const toy = document.querySelector("[data-cut]"); if (!toy) return;
  const $ = (s) => toy.querySelector(s), bin = [...toy.querySelectorAll("[data-clip]")], strip = $("[data-strip]"), play = $("[data-play]"), v = $("video"), code = $("[data-time]"), head = $(".cut__head");
  const LEN = 2, clips = bin.map((b) => ({ from: +b.dataset.clip, name: b.dataset.name, img: b.querySelector("img").getAttribute("src") }));
  let cut = [0, 3, 5], at = -1, on = false, seen = false;
  const talk = (t) => { $("[data-say]").textContent = t; }, stamp = (s) => { const f = Math.floor(s * 24); code.textContent = `00:${String(Math.floor(f / 24)).padStart(2, "0")}:${String(f % 24).padStart(2, "0")}`; };
  let asked = false; const load = () => { if (asked) return; asked = true; v.preload = "auto"; window.pjFilm(v.dataset.src).then((u) => { v.src = u; }); };
  const mark = (t) => { head.style.transform = `translateX(${(cut.length ? (t / (cut.length * LEN)) * strip.clientWidth : 0).toFixed(1)}px)`; stamp(t); [...strip.children].forEach((e, i) => e.classList.toggle("is-now", i === at)); };
  const draw = () => {
    strip.style.setProperty("--c", Math.max(4, cut.length)); play.disabled = !cut.length; $("[data-clear]").disabled = !cut.length;
    strip.replaceChildren(...cut.map((k, i) => { const li = document.createElement("li"); li.innerHTML = `<button type="button" aria-label="Take ${clips[k].name} off the strip"><img src="${clips[k].img}" alt=""><span>${clips[k].name}</span></button>`; li.firstChild.addEventListener("click", () => { stop(); cut.splice(i, 1); draw(); talk(cut.length ? "Cut. On the floor with it." : "An empty reel. Bold."); (strip.children[Math.min(i, cut.length - 1)]?.firstChild || bin[0]).focus({ preventScroll: true }); }); return li; }));
    bin.forEach((b) => { b.disabled = cut.length >= 8; }); head.hidden = !cut.length; mark(0);
  };
  const stop = () => { on = false; at = -1; v.pause(); play.textContent = "Play your cut"; toy.classList.remove("is-playing"); mark(0); };
  const next = () => { at++; if (at >= cut.length) { const s = cut.length * LEN; stop(); talk(cut.length > 5 ? `${s} seconds. A director's cut.` : `${s} seconds. I'd watch it again.`); return; } v.currentTime = clips[cut[at]].from; v.play().catch(() => {}); };
  const tick = () => { if (!on) return; const t = v.currentTime - clips[cut[at]].from; if (!v.seeking) { mark(at * LEN + Math.max(0, Math.min(LEN, t))); if (t >= LEN || v.ended) next(); } if (on) requestAnimationFrame(tick); };
  bin.forEach((b, k) => b.addEventListener("click", () => { toy.classList.add("is-used"); stop(); load(); cut.push(k); draw(); v.currentTime = clips[k].from; strip.lastChild.animate?.([{ transform: "translateY(-26px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 380, easing: "cubic-bezier(.2, .8, .2, 1)" }); talk(cut.length >= 8 ? "The reel is full." : `${clips[k].name} goes on the end.`); }));
  play.addEventListener("click", () => { toy.classList.add("is-used"); if (on) { stop(); return; } load(); on = true; at = -1; play.textContent = "Stop"; toy.classList.add("is-playing"); talk("Rolling."); const go = () => { if (!on) return; next(); requestAnimationFrame(tick); }; if (v.readyState >= 1) go(); else v.addEventListener("loadedmetadata", go, { once: true }); });
  $("[data-clear]").addEventListener("click", () => { stop(); cut = []; draw(); talk("Clean reel. Pick a first shot."); bin[0].focus({ preventScroll: true }); });
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen) load(); else if (on) stop(); }, { rootMargin: "30% 0px" }).observe(toy);
  addEventListener("resize", () => mark(0)); draw();
})();
