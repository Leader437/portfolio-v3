/* Stockforge: a small till. The shelf holds one medicine in three batches; the bill takes from the batch that
   expires first, as the real app does (its allocateLines, src/shared/batch-lines.ts). Money is whole paisa.
   A saved bill can't be changed; a return puts the boxes back in the batch they came from. */
(() => {
  "use strict";
  const toy = document.querySelector("[data-till]"); if (!toy) return;
  const $ = (s) => toy.querySelector(s), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const RATE = 3500, day = 864e5, fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const rs = (paisa) => "Rs " + (paisa / 100).toLocaleString("en-US", { minimumFractionDigits: 2 });
  const start = () => [["B-041", 14, 24], ["B-042", 18, 163], ["B-043", 24, 412]].map(([code, qty, days], id) => ({ id, code, left: qty, all: qty, exp: fmt.format(Date.now() + days * day), days }));
  let shelf = start(), qty = 0, saved = null, bill = 1;
  const slide = $(".slide"), num = $("[data-num]"), rows = $("[data-shelf]"), lines = $("[data-lines]"), total = $("[data-total]"), paisa = $("[data-paisa]"), say = $("[data-say]"), trail = $("[data-trail]"), paper = $(".till__bill");
  const btn = { save: $("[data-save]"), edit: $("[data-edit]"), back: $("[data-back]"), fresh: $("[data-fresh]") };
  const talk = (t) => { say.textContent = t; };
  const boxes = (n) => (n === 1 ? "1 box" : n + " boxes");

  // earliest expiry first, each batch until it is empty
  const allocate = (n) => shelf.map((b) => { const take = Math.min(n, b.left); n -= take; return { b, take }; }).filter((t) => t.take > 0);

  const drawShelf = () => {
    rows.replaceChildren(...shelf.map((b) => {
      const li = document.createElement("li"); li.className = "till__batch"; li.dataset.id = b.id;
      li.innerHTML = `<p class="till__exp"><b>${b.code}</b><span>expires ${b.exp}</span></p><div class="till__cells" aria-hidden="true">${"<i></i>".repeat(b.all)}</div><p class="till__left"></p>`;
      return li;
    }));
  };
  const drawLines = (takes) => {
    const have = new Map([...lines.children].map((e) => [e.dataset.id, e]));
    lines.replaceChildren(...takes.map(({ b, take, back = 0 }) => {
      const li = have.get(String(b.id)) || Object.assign(document.createElement("li"), { innerHTML: "<span></span><span></span><span></span>" });
      li.dataset.id = b.id; const [x, y, z] = li.children;
      x.textContent = b.code; y.textContent = `${boxes(take)}${back ? `, ${back} back` : ""}`; z.textContent = rs((take - back) * RATE);
      return li;
    }));
    const sum = takes.reduce((s, t) => s + (t.take - (t.back || 0)) * RATE, 0);
    total.textContent = rs(sum); paisa.textContent = `kept as ${sum.toLocaleString("en-US")} paisa`;
  };
  const cells = (id) => rows.children[id].querySelectorAll("i");
  const update = () => {
    const takes = saved || allocate(qty);
    shelf.forEach((b, id) => {
      const t = takes.find((x) => x.b === b), out = t && !saved ? t.take : 0, left = b.left - out;
      const list = cells(id); list.forEach((c, k) => { const gone = k < b.all - left; if (gone !== c.classList.contains("is-out")) { c.style.transitionDelay = calm ? "" : (gone ? (k % 7) * 12 : 0) + "ms"; c.classList.toggle("is-out", gone); } });
      rows.children[id].querySelector(".till__left").textContent = left ? `${left} left` : "empty"; rows.children[id].classList.toggle("is-open", !!out);
    });
    drawLines(takes); num.textContent = qty; slide.style.setProperty("--v", (qty / slide.max) * 100 + "%"); slide.setAttribute("aria-valuetext", boxes(qty));
    btn.save.disabled = !qty;
  };
  const speak = () => {
    const t = allocate(qty).length;
    talk(!qty ? "Nothing on the bill yet." : qty === +slide.max ? "That's the whole shelf. He'll need to order more." : t === 1 ? "These come from the batch that expires first." : t === 2 ? "First batch is empty, so I opened the next one." : "Two batches down. The freshest one goes last.");
  };
  const log = (t) => { const li = document.createElement("li"), now = new Date(); li.textContent = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}  ${t}`; trail.append(li); while (trail.children.length > 4) trail.firstChild.remove(); };
  const set = (n) => { toy.classList.add("is-used"); qty = Math.max(0, Math.min(+slide.max, n)); slide.value = qty; update(); speak(); };
  const lock = (on) => { toy.classList.toggle("is-saved", on); slide.disabled = on; toy.querySelectorAll("[data-step]").forEach((b) => { b.disabled = on; }); btn.save.hidden = on; btn.edit.hidden = btn.back.hidden = btn.fresh.hidden = !on; };

  slide.max = shelf.reduce((s, b) => s + b.left, 0);
  slide.addEventListener("input", () => set(+slide.value));
  toy.querySelectorAll("[data-step]").forEach((b) => b.addEventListener("click", () => set(qty + +b.dataset.step)));
  btn.save.addEventListener("click", () => {
    saved = allocate(qty).map((t) => ({ ...t, back: 0 })); saved.forEach((t) => { t.b.left -= t.take; });
    lock(true); update(); log(`Bill ${bill} saved. ${boxes(qty)}, ${total.textContent}`); talk("Saved. Go on, try to change it."); btn.edit.focus({ preventScroll: true });
  });
  btn.edit.addEventListener("click", () => { talk("No. A saved bill stays saved. Take boxes back instead, and I'll write it down."); if (!calm) paper.animate([0, -7, 6, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380, easing: "ease-out" }); });
  btn.back.addEventListener("click", () => {
    const t = saved.find((x) => x.take - x.back > 0); if (!t) return;
    const n = Math.min(2, t.take - t.back); t.back += n; t.b.left += n; update();
    log(`${boxes(n)} back in ${t.b.code}. ${rs(n * RATE)} off bill ${bill}`); talk(`Back in ${t.b.code}, the batch they came from.`);
    if (!saved.some((x) => x.take - x.back > 0)) { btn.back.disabled = true; talk("Everything came back. The bill is still on record."); }
  });
  btn.fresh.addEventListener("click", () => { saved = null; bill++; if (shelf.reduce((s, b) => s + b.left, 0) < 6) shelf = start(); slide.max = shelf.reduce((s, b) => s + b.left, 0); btn.back.disabled = false; lock(false); qty = 0; slide.value = 0; drawShelf(); update(); $("[data-no]").textContent = bill; talk("New bill. The shelf remembers the last one."); slide.focus({ preventScroll: true }); });
  drawShelf(); lock(false); qty = 9; slide.value = 9; update(); speak();
})();
