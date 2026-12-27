/* Loads ahead, in the background. It starts as soon as the page's own scripts are in, so the seconds the loader
   plays are already used: first the pictures further down the page, two at a time, then the films, one at a time.
   Everything goes at low priority, so it never holds up what is on the screen.
   With data saving on, or on a slow line, films wait until they are needed; under reduced motion they never play.
   Links: the next page is fetched when a pointer rests on its link, or a finger touches it. */
(() => {
  "use strict";
  const line = navigator.connection, reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const thrifty = !!line && (line.saveData || /2g|3g/.test(line.effectiveType || ""));
  const phone = matchMedia("(max-width: 767px)").matches;
  const all = (s) => [...document.querySelectorAll(s)];

  /* a film is fetched whole (about 1 MB) and played from memory: it starts at once, and a jump in it is instant on any host */
  const kept = {};
  const keepFilm = window.keepFilm = (url, soon) => (kept[url] ||= fetch(url, { priority: soon ? "high" : "low" })
    .then((r) => { if (!r.ok) throw 0; return r.blob(); }).then((b) => URL.createObjectURL(b)).catch(() => url));
  keepFilm.ahead = !thrifty && !reduced;

  const settled = (im) => (im.complete && im.currentSrc ? Promise.resolve() : new Promise((r) => { im.addEventListener("load", r, { once: true }); im.addEventListener("error", r, { once: true }); setTimeout(r, 8000); }));
  const inTurn = async (jobs, side) => { const next = async () => { while (jobs.length) await jobs.shift()(); }; await Promise.all(Array.from({ length: side }, next)); };

  const start = async () => {
    const walk = document.querySelector(".walk[data-films]"), slug = walk && walk.dataset.films, size = phone ? "p" : "d";
    const lazy = all("main img[loading=lazy]").filter((im) => !(phone && slug && im.closest(".walk")));
    const pics = lazy.map((im) => () => { im.fetchPriority = "low"; im.loading = "eager"; return settled(im); });
    if (phone && slug) walk.querySelectorAll(".walk__list li").forEach((_, i) => pics.unshift(() => { const im = new Image(); im.fetchPriority = "low"; im.src = `${slug}-p${i + 1}.webp`; return settled(im); }));
    await inTurn(pics, thrifty ? 1 : 2);
    if (!keepFilm.ahead) return;
    const films = all("main video[data-src]").map((v) => v.getAttribute("data-src"));
    if (slug) films.unshift(`${slug}-${size}.mp4`);
    // on a phone the first two; the others follow one ahead of the visitor
    await inTurn([...new Set(films)].slice(0, phone ? 2 : 99).map((url) => () => keepFilm(url)), 1);
  };
  const begin = () => setTimeout(start, 60);
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", begin, { once: true }) : begin();

  /* ---- the next page */
  if (thrifty) return;
  if (HTMLScriptElement.supports && HTMLScriptElement.supports("speculationrules")) {
    const s = document.createElement("script"); s.type = "speculationrules";
    s.textContent = JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: "/*" }, { not: { href_matches: "/*.pdf" } }, { not: { selector_matches: "[href^='#'], [download]" } }] }, eagerness: "moderate" }] });
    document.head.append(s); return;
  }
  const had = new Set();
  const ahead = (e) => {
    const a = e.target.closest && e.target.closest("a[href]"); if (!a || a.origin !== location.origin || a.pathname === location.pathname || /\.pdf$/.test(a.pathname) || had.has(a.pathname)) return;
    had.add(a.pathname); const l = document.createElement("link"); l.rel = "prefetch"; l.href = a.pathname; document.head.append(l);
  };
  document.addEventListener("pointerover", ahead, { passive: true }); document.addEventListener("touchstart", ahead, { passive: true });
})();
