/* WapsiLoad: how much of somebody's empty truck do you need, and what does it cost? The same sums as the
   product's own pricing (backend/src/modules/pricing): distance = straight line x 1.2, price per kilo =
   (km x the truck's rate per km / its payload) x 0.6, against hiring the smallest whole truck that fits.
   The map is the product's own list of cities, drawn from their positions. Then the shipment is sent,
   and it is only delivered once the code is typed in, as in the product. */
(() => {
  "use strict";
  const toy = document.querySelector("[data-load]"); if (!toy) return;
  const $ = (s) => toy.querySelector(s), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const C = {"Karachi":[24.8607,67.0011],"Hyderabad":[25.396,68.3578],"Nawabshah":[26.2442,68.41],"Sukkur":[27.7052,68.8574],"Larkana":[27.557,68.2264],"Rahim Yar Khan":[28.4202,70.2952],"Bahawalpur":[29.3956,71.6836],"Multan":[30.1575,71.5249],"Dera Ghazi Khan":[30.0459,70.6403],"Sahiwal":[30.6682,73.1114],"Okara":[30.8138,73.4534],"Faisalabad":[31.4504,73.135],"Jhang":[31.2681,72.3181],"Sargodha":[32.0836,72.6711],"Lahore":[31.5204,74.3587],"Gujranwala":[32.1877,74.1945],"Sialkot":[32.4945,74.5229],"Gujrat":[32.5731,74.0789],"Jhelum":[32.9425,73.7257],"Rawalpindi":[33.5651,73.0169],"Islamabad":[33.6844,73.0479],"Peshawar":[34.0151,71.5249],"Mardan":[34.1986,72.0404],"Dera Ismail Khan":[31.8626,70.9019],"Quetta":[30.1798,66.975],"Thatta":[24.7461,67.9235],"Badin":[24.6559,68.837],"Mirpur Khas":[25.5276,69.0111],"Sanghar":[26.0464,68.9481],"Dadu":[26.7319,67.775],"Khairpur":[27.5295,68.7592],"Shikarpur":[27.9556,68.6382],"Jacobabad":[28.2769,68.4514],"Ghotki":[28.006,69.315],"Khanpur":[28.6471,70.656],"Rajanpur":[29.1044,70.3301],"Bahawalnagar":[29.9987,73.2536],"Vehari":[30.0445,72.3556],"Khanewal":[30.3017,71.9321],"Pakpattan":[30.3436,73.387],"Layyah":[30.9693,70.9428],"Kasur":[31.1187,74.4507],"Bhakkar":[31.6333,71.0667],"Chiniot":[31.72,72.9789]};
  const ROUTES = [["Multan", "Bahawalpur", "Rahim Yar Khan", "Sukkur", "Hyderabad", "Karachi"], ["Lahore", "Sahiwal", "Multan", "Rahim Yar Khan", "Sukkur", "Hyderabad", "Karachi"], ["Faisalabad", "Sargodha", "Rawalpindi", "Islamabad"], ["Sialkot", "Gujrat", "Jhelum", "Rawalpindi", "Peshawar"]];
  const TRUCKS = [["Shehzore", 1500, 70], ["Mazda", 5000, 110], ["6-wheeler", 10000, 160], ["10-wheeler", 18000, 220]], HOME = TRUCKS[3];
  const rad = (d) => (d * Math.PI) / 180;
  const roadKm = (a, b) => { const h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2; return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)) * 1.2); };
  const quote = (r, kg) => { const km = roadKm(C[r[0]], C[r[r.length - 1]]), rate = Math.round(((km * HOME[2]) / HOME[1]) * 0.6 * 2) / 2, t = TRUCKS.find((x) => x[1] >= kg); return { km, rate, shared: Math.round(kg * rate), whole: km * t[2], truck: t[0] }; };
  const rs = (n) => "Rs " + Math.round(n).toLocaleString("en-US");

  const cv = $("canvas"), g = cv.getContext("2d"), slide = $(".slide"), bed = $("[data-bed]"), picks = [...toy.querySelectorAll("[data-route]")], steps = [...toy.querySelectorAll("[data-steps] li")];
  const cells = Array.from({ length: 72 }, () => { const i = document.createElement("i"); bed.append(i); return i; });   // 250 kg each: an 18-ton truck
  let r = ROUTES[0], kg = 800, W = 0, H = 0, p = 0, draw = 1, raf = 0, code = "", sending = false;
  const talk = (t) => { $("[data-say]").textContent = t; };

  const xy = ([lat, lng]) => { const k = Math.min((W - 90) / 8.6, (H - 70) / 11.2), cx = 70.75, cy = 29.4; return [W / 2 + (lng - cx) * k * 0.93, H / 2 - (lat - cy) * k * 1.02]; };
  const along = (t) => { const pts = r.map((c) => xy(C[c])), seg = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1])), all = seg.reduce((a, b) => a + b, 0); let d = t * all; for (let i = 0; i < seg.length; i++) { if (d <= seg[i] || i === seg.length - 1) { const f = Math.min(1, d / seg[i]); return { i, x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f }; } d -= seg[i]; } };
  const paint = () => {
    g.clearRect(0, 0, W, H);
    const small = W < 420, on = new Set(r);
    for (const [n, c] of Object.entries(C)) { const [x, y] = xy(c); g.fillStyle = on.has(n) ? "#ecb48f" : "#f9f1f066"; g.beginPath(); g.arc(x, y, on.has(n) ? 4 : 2.6, 0, 7); g.fill(); }
    g.strokeStyle = "#ecb48f"; g.lineWidth = 2; g.lineJoin = "round"; g.setLineDash([2, 6]); g.lineCap = "round"; g.beginPath();
    for (let t = 0; t <= draw + 1e-6; t += 0.01) { const q = along(Math.min(t, draw)); t ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); } g.stroke(); g.setLineDash([]);
    if (p > 0) { g.lineWidth = 4; g.beginPath(); for (let t = 0; t <= p + 1e-6; t += 0.01) { const q = along(Math.min(t, p)); t ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); } g.stroke(); }
    g.font = `500 ${small ? 13 : 15}px "Hanken Grotesk", sans-serif`; g.fillStyle = "#f9f1f0"; g.textBaseline = "middle";
    [r[0], r[r.length - 1]].forEach((n) => { const [x, y] = xy(C[n]), left = x > W * 0.62; g.textAlign = left ? "right" : "left"; g.fillText(n, x + (left ? -13 : 13), y); });
    const q = along(p); g.fillStyle = "#ff6a2b"; g.strokeStyle = "#310d1a"; g.lineWidth = 3; g.beginPath(); g.arc(q.x, q.y, 9, 0, 7); g.fill(); g.stroke();
  };
  const size = () => { const b = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); W = b.width; H = b.height; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); paint(); };
  const run = (ms, on, done) => { cancelAnimationFrame(raf); if (calm) { on(1); paint(); done && done(); return; } const t0 = performance.now(); const f = (t) => { const k = Math.min(1, (t - t0) / ms); on(k); paint(); if (k < 1) raf = requestAnimationFrame(f); else done && done(); }; raf = requestAnimationFrame(f); };

  const update = () => {
    const q = quote(r, kg);
    $("[data-kg]").textContent = kg.toLocaleString("en-US"); slide.style.setProperty("--v", ((kg - slide.min) / (slide.max - slide.min)) * 100 + "%"); slide.setAttribute("aria-valuetext", kg + " kilos");
    $("[data-shared]").textContent = rs(q.shared); $("[data-whole]").textContent = rs(q.whole); $("[data-truck]").textContent = q.truck; $("[data-saved]").textContent = rs(q.whole - q.shared);
    $("[data-sum]").textContent = `${q.km.toLocaleString("en-US")} km x Rs ${HOME[2]} / ${HOME[1].toLocaleString("en-US")} kg x 0.6 = Rs ${q.rate} a kilo`;
    cells.forEach((c, i) => c.classList.toggle("is-yours", i < Math.ceil(kg / 250)));
  };
  const reset = () => { cancelAnimationFrame(raf); sending = false; p = 0; toy.classList.remove("is-asking", "is-done"); steps.forEach((s) => s.classList.remove("is-on")); $("[data-send]").disabled = false; slide.disabled = false; $("[data-code]").value = ""; };
  const step = (k) => steps.forEach((s, i) => s.classList.toggle("is-on", i <= k));

  picks.forEach((b, i) => b.addEventListener("click", () => { toy.classList.add("is-used"); reset(); r = ROUTES[i]; picks.forEach((x) => x.setAttribute("aria-pressed", String(x === b))); update(); talk("This truck is driving home anyway."); run(700, (k) => { draw = 1 - (1 - k) ** 3; }); }));
  slide.addEventListener("input", () => { toy.classList.add("is-used"); if (toy.classList.contains("is-done")) { reset(); paint(); } kg = +slide.value; update(); talk(kg <= 1000 ? "A small corner of an 18-ton truck." : kg <= 2000 ? "Still mostly empty. The driver would like more." : "Now you're a real customer."); });
  $("[data-send]").addEventListener("click", () => {
    if (sending) return; toy.classList.add("is-used"); reset(); sending = true; $("[data-send]").disabled = true; slide.disabled = true; step(0); talk("Requested. The driver says yes.");
    code = String(Math.floor(100000 + Math.random() * 900000)); $("[data-secret]").textContent = code.slice(0, 3) + " " + code.slice(3);
    setTimeout(() => { if (!sending) return; step(1); setTimeout(() => { if (!sending) return; step(2); talk("Loaded, and on the road."); run(3600, (k) => { p = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; if (k > 0.12) step(3); }, () => { toy.classList.add("is-asking"); left = 5; talk("It's there. Without the code it isn't delivered."); $("[data-code]").focus({ preventScroll: true }); }); }, calm ? 0 : 500); }, calm ? 0 : 700);
  });
  let left = 5;
  $("[data-form]").addEventListener("submit", (e) => {
    e.preventDefault(); const v = $("[data-code]").value.replace(/\D/g, "");
    if (v === code) { toy.classList.remove("is-asking"); toy.classList.add("is-done"); step(4); sending = false; $("[data-send]").disabled = false; slide.disabled = false; talk("Delivered. The real one wants a photo as well."); $("[data-send]").focus({ preventScroll: true }); return; }
    left--; talk(left > 0 ? `Not that one. ${left} ${left === 1 ? "try" : "tries"} left.` : "Five wrong tries locks it. Here's a new code."); if (!left) { left = 5; code = String(Math.floor(100000 + Math.random() * 900000)); $("[data-secret]").textContent = code.slice(0, 3) + " " + code.slice(3); $("[data-code]").value = ""; }
  });
  new ResizeObserver(size).observe(cv); update(); document.fonts?.ready.then(paint);
})();
