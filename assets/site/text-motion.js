/* Text motion: one quiet language for the words on the page (the hero has its own entrance).
   - section headings and the closing line rise line by line out of a mask as they come into view (once)
   - the big About paragraph lights up word by word as it scrolls through the screen
   - the nav links roll their letters up on hover and focus
   Nothing hides without script; under reduced motion all of it is skipped and the words stand still. */
(() => {
  "use strict";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) return;

  /* ---- nav letters roll on hover (CSS does the motion; this only builds the letters) ----- */
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (fine) {
    document.querySelectorAll(".nav__link").forEach((a) => {
      const text = a.textContent.trim();
      if (!text || a.querySelector(".roll")) return;
      a.setAttribute("aria-label", text);
      const roll = document.createElement("span");
      roll.className = "roll";
      roll.setAttribute("aria-hidden", "true");
      [...text].forEach((ch, i) => {
        const c = document.createElement("span");
        c.className = "roll__ch";
        c.style.setProperty("--i", i);
        c.innerHTML = "<span></span><span></span>";
        c.firstChild.textContent = c.lastChild.textContent = ch;
        roll.appendChild(c);
      });
      a.textContent = "";
      a.appendChild(roll);
    });
  }

  if (!window.gsap || !window.ScrollTrigger || !window.SplitText) return;
  gsap.registerPlugin(ScrollTrigger, SplitText);

  // splits wait for the web fonts, so the lines are measured in the real face
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
    /* ---- headings rise line by line out of a mask -------------------------------------------- */
    document.querySelectorAll("main > section:not(.hero, .work) h2, .close-title").forEach((h) => {
      SplitText.create(h, {
        type: "lines", mask: "lines", linesClass: "tm-line", autoSplit: true,
        aria: h.querySelector("a") ? "none" : "auto",   // a heading with a link in it stays readable, or the link would be hidden
        onSplit: (self) => {
          h.querySelectorAll("a:empty").forEach((a) => a.remove());   // the split leaves an empty twin of a link behind
          return gsap.from(self.lines, {
            yPercent: 110, duration: 1.15, ease: "expo.out", stagger: 0.09,
            scrollTrigger: { trigger: h, start: "top 88%", once: true },
          });
        },
      });
    });

    /* ---- the About paragraph lights up word by word as it scrolls through --------------------- */
    const big = document.querySelector(".about__big");
    if (big) {
      SplitText.create(big, {
        type: "words", wordsClass: "tm-word", autoSplit: true,
        onSplit: (self) => gsap.fromTo(self.words, { opacity: 0.16 }, {
          opacity: 1, ease: "none", stagger: 0.1,
          // on a desktop it is fully lit by the time the section stands on the screen
          scrollTrigger: innerWidth > 1023 ? { trigger: "#about", start: "top 55%", end: "top 6%", scrub: 0.6 } : { trigger: big, start: "top 88%", end: "bottom 62%", scrub: 0.6 },
        }),
      });
    }
    ScrollTrigger.refresh();
  });
})();
