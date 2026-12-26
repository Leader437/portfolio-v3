/* The phone menu (below 1024px). The button's word turns from Menu to Close; the dark ground drops in
   as six columns and the words rise onto their rules (the motion is CSS, keyed to .is-open). The
   section in view is underlined by the pen. A tapped word is underlined at once, the menu closes and
   the page glides to it. Escape and the button close it; focus stays inside while it is open and goes
   back to the button after. */
(() => {
  "use strict";
  const menu = document.getElementById("mnav");
  const btn = document.querySelector(".mnav__toggle");
  const nav = document.querySelector(".nav");
  if (!menu || !btn) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const links = [...menu.querySelectorAll(".mnav__link")];
  let open = false;

  // the section in view, for the pen
  let current = null;
  // on journey.html the words lead to the home page's sections: plain links there
  const targetOf = (a) => { const h = a.getAttribute("href"); return h.length > 1 && h[0] === "#" ? document.getElementById(h.slice(1)) : null; };
  const sections = links.map(targetOf).filter(Boolean);
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => { if (e.isIntersecting) current = "#" + e.target.id; });
  }, { rootMargin: "-45% 0px -50% 0px" });
  sections.forEach((s) => io.observe(s));
  const mark = (href) => links.forEach((a) => {
    const on = a.getAttribute("href") === href;
    a.classList.toggle("is-current", on);
    if (on) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
  });

  function set(next, { focus = true } = {}) {
    if (next === open) return;
    open = next;
    menu.inert = !open;
    menu.classList.toggle("is-open", open);
    nav && nav.classList.toggle("is-menu", open);
    document.documentElement.classList.toggle("mnav-locked", open);
    btn.setAttribute("aria-expanded", String(open));
    btn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    if (window.lenis) open ? window.lenis.stop() : window.lenis.start();
    if (open) {
      menu.style.removeProperty("--pen-delay");          // on opening, the pen waits for the words
      mark(current);
      if (focus) setTimeout(() => links[0].focus({ preventScroll: true }), reduced ? 0 : 450);
    } else if (focus) btn.focus({ preventScroll: true });
  }

  btn.addEventListener("click", () => set(!open));

  // a word: underline it, close, then glide to its section
  links.forEach((a) => a.addEventListener("click", (e) => {
    const target = targetOf(a);
    if (!target) return;
    e.preventDefault();
    menu.style.setProperty("--pen-delay", "0s");        // a chosen word is underlined at once
    mark(a.getAttribute("href"));
    setTimeout(() => {
      set(false, { focus: false });
      setTimeout(() => {
        if (window.glideTo) window.glideTo(target);
        else target.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
        target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      }, reduced ? 0 : 380);
    }, reduced ? 0 : 420);
  }));
  // the email and the other sites close it as they go
  menu.querySelectorAll(".mnav__foot a").forEach((a) => a.addEventListener("click", () => set(false, { focus: false })));

  document.addEventListener("keydown", (e) => {
    if (!open) return;
    if (e.key === "Escape") { e.preventDefault(); set(false); return; }
    if (e.key !== "Tab") return;
    // focus goes round the menu and its button only
    const ring = [btn, ...menu.querySelectorAll("a[href]")];
    const i = ring.indexOf(document.activeElement);
    if (e.shiftKey && (i <= 0)) { e.preventDefault(); ring[ring.length - 1].focus(); }
    else if (!e.shiftKey && i === ring.length - 1) { e.preventDefault(); ring[0].focus(); }
  });

  // the desktop has no menu: it closes when the screen grows past the phone and tablet sizes
  window.matchMedia("(min-width: 1024px)").addEventListener("change", (e) => { if (e.matches) set(false, { focus: false }); });
})();
