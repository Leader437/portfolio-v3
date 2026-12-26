/* ============================================================================
   JOURNEY DOTS: one cloud of dots in 3D that takes a new shape for every
   chapter of journey.html and ends as the dotted portrait from the home page.
   Plain WebGL, no library. Every shape is a list of the same number of points
   [x, y, z, tone], made once; the graphics card moves each dot from its place
   in shape A to its place in shape B.

     const dots = JourneyDots.create(canvas, { count: 36000 });
     dots.draw({ a: "book", b: "gear", t: .4, time, dark: 1, dim: 1, mouse: [x, y], tilt: [x, y] });

   tone: 0 the ink, 1 the orange, -1 a faint dot. +4 marks the second gear.
   ========================================================================== */
window.JourneyDots = (() => {
  "use strict";
  const TAU = Math.PI * 2, { sin, cos, sqrt, abs, min, max, floor, PI } = Math;

  /* ---- the same "random" numbers on every visit, so the shapes never differ */
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const mix = (a, b, t) => a + (b - a) * t;

  /* ---- shapes. Each fills a box of about -1..1 --------------------------- */
  const LAND = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP8DAPz//38AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADw///f////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD+///7//////9/AAAAAAAAAAAAAAAAAIABAAAAAAAAAAAAAAAAAAAAAAAAAMD//3////////8fAACA/38AAAAAAAAAAPAPAAAAAAAAAAAAAAAAAAAAAAAAAMD//+////////8PAACA/w8AAAAAAAAAAIABAAAAAAAAAAAAAAAAAAAAAAAAAAD//+P///////8HAAAA/AMAAAAAAAAAAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAD8fwD///////8DAAAAAAAAAAAA/AAAAMB/AAAAAAAAAAAAAAAAAAAAAAAAAAD/DwAA/P////8BAAAAAAAAAADAPwAAgP//AQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA+P////8BAAAAAAAAAAD4BwAA/P//DwAAAAAAAAAAAAAAAAAAAH4AAAD4HwAA+P////8BAAAAAAAAAAD+AQDw////fwAAAAAAAAAAAAAAAAAAgP//DwDw/wAA8P////8AAAAAAAAAAAD/AAf+//////8DAAAAAAAAAAAAAAAAAP//HyDw/wcA4P///38AAAAAAAAAAAA/gA////////8f/v8DAAAAAADgPwAAAMD/P/CA/z8AwP///z8AAAAAAPwDAAAAgA//////////////AQAAAAD+/////8P/H/jBwP8AwP///wcAAAAAwP8fAAAAg4////////////////8BAAD//////38AAPj/Af4BwP//PwAAAAAA8P//AQDA////////////////////D8D/////////////A/wPwP//BwAAAAAA/P//H////////////////////////+D///////////9/AP4/wP//AAAAAAAA/v//H/////////////////////////H///////////8fgP8fgP8fAPA/AAAA/+N/gP//////////////////////AID///////////8PAPwPAP8PAOAfAADA//B/8P////////////////////8/AAD+///////////jB/APAP8HAAACAADwf/j///////////////////////9/AID///////////+AAQAAAP4DAAAAAAD8P/z/////////////////////////AID//////////z8AwB8AAPwDAAAAAAD+H/7//////////////////////v8BAAD///z//////z8AwD8AAMABAAAAAAD+P/z///////////////////8/+H8AAAD+HwD+/////z8AwD8MAAAAAAAAAAD+f8D///////////////////8P/AAAAADAAwD4/////z8AwH8fAAAAAAAAgAGYP/j//////////////////wMAfgAAAADgAADA/////38AwP8/AAAAAAAAwAMAH/z//////////////////wEAfwAAAAA4AAAA//////8DwP8/AAAAAAAAwAMwD/7//////////////////wAAfwAAAAAEAAAA/v////8/wP//AAAAAAAAwAMwAv7/////////////////fwAAfwAAAAAAAAAA/P//////4///AwAAAAAAOAYw4P//////////////////PwAAPwAAAAAAAAAA+P//////4///BwAAAAAAPA74////////////////////PwQADwAAAAAAAAAA+P//////4///DwAAAAAAPD/+/////////////////////wUABwAAAAAAAAAA8P//////9///FwAAAAAAAB7//////////////////////wUAAQAAAAAAAAAA4P//////////OQAAAAAAgMP//////////////////////wQAAAAAAAAAAAAAAP////////8AeAAAAAAAAPz//////////////////////wQAAAAAAAAAAAAAAP////////8PfAAAAAAAAP///////////////////////wQAAAAAAAAAAAAAAP////////8HcAAAAAAAAP7/////////////////////fwQAAAAAAAAAAAAAAP////////8HAAAAAAAAAPz////3+R/+////////////PwQAAAAAAAAAAAAAAP////////9/AAAAAAAAAPz//f/z/Af+////////////HwAAAAAAAAAAAAAAAP////////8eAAAAAAAAAPz/+P8B/If/////////////DwYAAAAAAAAAAAAAAP///////z8AAAAAAAAA8PzH8/8A8Af/////////////Bx8AAAAAAAAAAAAAAP///////x8AAAAAAAAA+H+gw38A4A/+//////////9/AA8AAAAAAAAAAAAAAP///////x8AAAAAAAAA+D8An//x4B/+//////////8/AAMAAAAAAAAAAAAAAP///////wMAAAAAAAAA+B8wuMf//z/+//////////8fAAMAAAAAAAAAAAAAAP///////wMAAAAAAAAA+A8wEIf//x/+/////////0ceAAMAAAAAAAAAAAAAAP7//////wEAAAAAAAAA+A8AAI7//x/8/////////wMegAMAAAAAAAAAAAAAAPz//////wAAAAAAAAAA+AcABoz//z/8/////////z8egAEAAAAAAAAAAAAAAPz//////wAAAAAAAAAAQMB/AAQA/////////////x8c4AEAAAAAAAAAAAAAAPj//////wAAAAAAAAAAwPx/AABA/////////////w8c/gEAAAAAAAAAAAAAAPD/////fwAAAAAAAAAA4P9/AAAA/////////////w+AHwAAAAAAAAAAAAAAAMD/////PwAAAAAAAAAA8P9/AACA/////////////w/AAwAAAAAAAAAAAAAAAID/////DwAAAAAAAAAA+P//BwSA/////////////x/AAAAAAAAAAAAAAAAAAAD/////BwAAAAAAAAAA/P//Dz/A/////////////z9AAAAAAAAAAAAAAAAAAAD/////BwAAAAAAAAAA/P//v////////////////z8AAAAAAAAAAAAAAAAAAAD+/z8HBwAAAAAAAAAA/v///////+///////////z8AAAAAAAAAAAAAAAAAAAD2/w8ABgAAAAAAAAAA/////////x///////////x8AAAAAAAAAAAAAAAAAAADs/wcADAAAAAAAAACA//////8//x/+/////////x8AAAAAAAAAAAAAAAAAAADI/wcADAAAAAAAAADA//////8//z/g/////////w8AAAAAAAAAAAAAAAAAAACY/wcAAAAAAAAAAADg//////9//n+I/////////wcAAAAAAAAAAAAAAAAAAAAQ/wMAAAAAAAAAAADg//////9//P8fgP///////yMAAAAAAAAAAAAAAAAAAAAA/gMAAAAAAAAAAADw/////////P9/AP7//////xEAAAAAAAAAAAAAAAAAAAAA/AMAHgAAAAAAAADw////////+P//AP7/////PxAAAAAAAAAAAAAAAAAAAAAA/AcAcAAAAAAAAAD4////////+f9/AOT/H///BAAAAAAAAAAAAAAAAAAAAAAA+Ace4AEAAAAAAAD4////////8f9/AOD/B/5/AAAAAAAAAAAAAAAAAAAAAAAA8A8eABwAAAAAAAD4////////4f8/AOD/Af4/BgAAAAAAAAAAAAAAAAAAAAAAwB8PAHwAAAAAAADw////////4/8PAOD/APw/AgAAAAAAAAAAAAAAAAAAAAAAgP8PAAAAAAAAAADw////////x/8HAOB/APw/ADAAAAAAAAAAAAAAAAAAAAAAAP4PAAAAAAAAAADw////////h/8BAMA/APz/ADAAAAAAAAAAAAAAAAAAAAAAAMB/AAAAAAAAAAD4////////j38AAMAfAMD/AXAAAAAAAAAAAAAAAAAAAAAAAAD/AQAAAAAAAAD4////////nx8AAMAfAMD/AWAAAAAAAAAAAAAAAAAAAAAAAAD8AQAAAAAAAAD4////////vwcAAIAPAMD/AcAAAAAAAAAAAAAAAAAAAAAAAADgAAAAAAAAAADw////////fwAAAIAPAMD+AQAAAAAAAAAAAAAAAAAAAAAAAADgABwAAAAAAADg////////f0AAAAAPAMD4AYABAAAAAAAAAAAAAAAAAAAAAADAAf8/AAAAAADA/////////38AAAAPAABwAMABAAAAAAAAAAAAAAAAAAAAAACAg/9/AAAAAADA/////////38AAAAGAAAgAAACAAAAAAAAAAAAAAAAAAAAAAAA7/9/AAAAAACA/////////z8AAAASAMAAAIADAAAAAAAAAAAAAAAAAAAAAAAAyP//AQAAAAAA/////////z8AAAAwAIAAAMADAAAAAAAAAAAAAAAAAAAAAAAAgP//AwAAAAAA/v///////x8AAAAQAIADAAMAAAAAAAAAAAAAAAAAAAAAAAAAgP//fwAAAAAA+Af+/////x8AAAAAAAgDAAcAAAAAAAAAAAAAAAAAAAAAAAAAgP///wAAAAAAEADs/////w8AAAAAADAGgAcAAAAAAAAAAAAAAAAAAAAAAAAAwP///wEAAAAAAADA/////wcAAAAAAGAG4AMAAAAAAAAAAAAAAAAAAAAAAAAAwP///wMAAAAAAADA/////wMAAAAAAMAM8AMAAAAAAAAAAAAAAAAAAAAAAAAA4P///wMAAAAAAADg/////wEAAAAAAIAB/gMAAAAAAAAAAAAAAAAAAAAAAAAA8P///wMAAAAAAADg/////wAAAAAAAIAD/vEAAAAAAAAAAAAAAAAAAAAAAAAA8P///wcAAAAAAADg////fwAAAAAAAAAH/nAAAAAAAAAAAAAAAAAAAAAAAAAA+P///w8AAAAAAADg////PwAAAAAAAAAO/HCAAwAAAAAAAAAAAAAAAAAAAAAA+P////8AAAAAAADA////HwAAAAAAAAAe/DAA5wEAAAAAAAAAAAAAAAAAAAAA8P////8fAAAAAACA////DwAAAAAAAAA88DAA/wcAAAAAAAAAAAAAAAAAAAAA+P////9/AAAAAAAA////DwAAAAAAAAA4ABAA+B8AAAAAAAAAAAAAAAAAAAAA+P//////AQAAAAAA////BwAAAAAAAAAwABgAwH8AAAAAAAAAAAAAAAAAAAAA8P//////AQAAAAAA////BwAAAAAAAADAAQAAwP8AAAAAAAAAAAAAAAAAAAAA4P//////AQAAAAAA/v//BwAAAAAAAACAPwAAgP8AAAAAAAAAAAAAAAAAAAAA4P//////AQAAAAAA/v//DwAAAAAAAAAAYAAAAN8BAAAAAAAAAAAAAAAAAAAAwP//////AQAAAAAA/v//DwAAAAAAAAAAAAAAAIABAAAAAAAAAAAAAAAAAAAAwP//////AAAAAAAA/v//DwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgP////9/AAAAAAAA/v//HwAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAgP////8/AAAAAAAA/v//HwAAAAAAAAAAAADAHwQAAAAAAAAAAAAAAAAAAAAAAP////8fAAAAAAAA/v//HzAAAAAAAAAAAADADwYAAAAAAAAAAAAAAAAAAAAAAP////8fAAAAAAAA////HzgAAAAAAAAAAADODw4AAAAAAAAAAAAAAAAAAAAAAP7///8fAAAAAAAA////DzgAAAAAAAAAAAD/Dx4AAAAAAAAAAAAAAAAAAAAAAPj///8fAAAAAAAA////Bz8AAAAAAAAAAID/Pz4AAAAAAAAAAAAAAAAAAAAAAPD///8fAAAAAAAA////Ax8AAAAAAAAAAMD//z8AAAAAAAAAAAAAAAAAAAAAAMD///8PAAAAAAAA////AB8AAAAAAAAAAMD//z8AAAAAAAAAAAAAAAAAAAAAAMD///8PAAAAAAAA/v9/AB8AAAAAAAAAAOD//38AAAAAAAAAAAAAAAAAAAAAAMD///8PAAAAAAAA/v9/AA8AAAAAAAAAAP7///8BAAAAAAAAAAAAAAAAAAAAAMD///8HAAAAAAAA/P9/AA8AAAAAAAAAgP////8DAAAAAAAAAAAAAAAAAAAAAMD///8DAAAAAAAA/P9/AA8AAAAAAAAAwP////8HAAAAAAAAAAAAAAAAAAAAAMD///8AAAAAAAAA+P9/AA8AAAAAAAAAwP////8PAAAAAAAAAAAAAAAAAAAAAOD//z8AAAAAAAAA+P9/AAcAAAAAAAAAwP////8PAAAAAAAAAAAAAAAAAAAAAOD//x8AAAAAAAAA+P8fAAAAAAAAAAAAwP////8fAAAAAAAAAAAAAAAAAAAAAOD//wcAAAAAAAAA+P8fAAAAAAAAAAAAwP////8fAAAAAAAAAAAAAAAAAAAAAOD//wcAAAAAAAAA8P8PAAAAAAAAAAAAwP////8fAAAAAAAAAAAAAAAAAAAAAOD//wcAAAAAAAAA8P8PAAAAAAAAAAAAgP////8/AAAAAAAAAAAAAAAAAAAAAOD//wcAAAAAAAAA4P8HAAAAAAAAAAAAgP////8fAAAAAAAAAAAAAAAAAAAAAPD//wMAAAAAAAAA4P8DAAAAAAAAAAAAgP////8fAAAAAAAAAAAAAAAAAAAAAPD//wEAAAAAAAAA4P8BAAAAAAAAAAAAAP////8fAAAAAAAAAAAAAAAAAAAAAPD//wAAAAAAAAAAwP8AAAAAAAAAAAAAAP8D/P8PAAAAAAAAAAAAAAAAAAAAAPD/fwAAAAAAAAAAwH8AAAAAAAAAAAAAgP8A2P8HAAAAAAAAAAAAAAAAAAAAAPD/PwAAAAAAAAAAgAEAAAAAAAAAAAAAAB8AwP8HAAAAAAAAAAAAAAAAAAAAAPj/AwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwP8HAAAAAAAAAAAAAAAAAAAAAPj/BwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgP8DAAAEAAAAAAAAAAAAAAAAAPz/BwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP8DAAA8AAAAAAAAAAAAAAAAAPz/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAAAAA8AAAAAAAAAAAAAAAAAPw/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcAAAAAAAAAAAAAAAAAPwfAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAAAAAAAAAAAPwHAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAAAAADAAAAAAAAAAAAAAAAAPwPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAAAIADAAAAAAAAAAAAAAAAAPwHAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOABAAAAAAAAAAAAAAAAAP4DAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHAAAAAAAAAAAAAAAAAAAP4BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAAAAAAAAAAAAAAAAAAP4BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP4DAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP4BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD4AAAAAAAAAAAAAAAAAAAAAADw/////w8AAAAAAAAAAAAAAAAAAAAAAAAAAAD+AAAAAAAAAAAAAAAAAAD4/////////////z8AAAAAAAAAAAAAAAAAAAAAAIB/AAAAAAAAAAAAAAAAAP7///////////////8HAAAAAAAAAAAAAAAAAAAAAOB/AAAAAAAAAAAAAAD8////////////////////AQAAAAAAAAAAAAAAAAAAAPw/AAAAAAAAAP7/////////////////////////PwAAAAAAAAAAAAAAAAAAAP8/AAAAAAAA/P///////////////////////////wcAAAAAAAAAAAAAAAAA4P8/AAAAAAD4/////////////////////////////z8AAAAAAAAAAAAA+P////9/AAAAAMD//////////////////////////////z8AAAAAAADg//////////9/AAAAAPz//////////////////////////////z8AAAAAAPj/////////////AwAAgP///////////////////////////////z8AAAAA/v//////////////fwAA+P///////////////////////////////z8AAPz//////////////////w/w//////////////////////////////////8H////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////";
  let land = null;
  const isLand = (lon, lat) => {
    if (!land) land = Uint8Array.from(atob(LAND), (c) => c.charCodeAt(0));
    const c = min(359, max(0, floor(lon + 180))), r = min(179, max(0, floor(90 - lat))), i = r * 360 + c;
    return (land[i >> 3] >> (i & 7)) & 1;
  };
  const onGlobe = (lon, lat, r) => {
    const a = (lat * PI) / 180, b = (lon * PI) / 180;
    return [r * cos(a) * sin(b), r * sin(a), r * cos(a) * cos(b)];
  };
  // where the wire runs: Burewala, Pakistan, to Canada
  const HOME = [72.65, 30.16], AWAY = [-73.6, 45.5];

  // a flat outline and its fill, given a thickness: used for the brackets and slabs
  const box = (cx, cy, cz, w, h, d, ang) => {
    const f = rnd() * (w * h * 2 + w * d * 2 + h * d * 2);
    let x = (rnd() - 0.5) * w, y = (rnd() - 0.5) * h, z = (rnd() - 0.5) * d;
    if (f < w * h * 2) z = (rnd() < 0.5 ? -d : d) / 2;
    else if (f < w * h * 2 + w * d * 2) y = (rnd() < 0.5 ? -h : h) / 2;
    else x = (rnd() < 0.5 ? -w : w) / 2;
    return [cx + x * cos(ang) - y * sin(ang), cy + x * sin(ang) + y * cos(ang), cz + z];
  };

  const SHAPES = {
    // a wide field of dots, rolling: before the story takes shape
    field() {
      const z = mix(0.6, -5, rnd()), x = (rnd() - 0.5) * (4.2 - z) * 1.5;
      const y = -1.36 + 0.17 * sin(x * 1.7 + z * 0.9) + 0.13 * sin(z * 2.1 - x * 0.6);
      return [x, y, z, rnd() < 0.02 ? 1 : 0];
    },

    // an open book: two curved pages with lines of text, and the thickness under them
    book() {
      const side = rnd() < 0.5 ? -1 : 1, k = rnd();
      let u, v, drop = 0, tone = 0;
      if (k < 0.58) {                                     // the lines of text
        const n = floor(rnd() * 11), end = n === 10 ? 0.5 : 0.8 + 0.13 * abs(sin(n * 7.3 + side));
        u = mix(0.13, end, rnd()); v = mix(0.56, -0.54, n / 10) + (rnd() - 0.5) * 0.03;
        if (side < 0 && n === 0) { u = mix(0.13, 0.55, rnd()); tone = 1; }
      } else if (k < 0.72) {                              // the paper itself, faint
        u = rnd(); v = mix(-0.7, 0.7, rnd()); tone = -1;
      } else if (k < 0.9) {                               // the page edges
        const e = rnd(); drop = rnd() * 0.13;
        if (e < 0.4) { u = 1; v = mix(-0.7, 0.7, rnd()); } else { u = rnd(); v = e < 0.7 ? -0.7 : 0.7; }
      } else { u = rnd() * 0.02; v = mix(-0.7, 0.7, rnd()); drop = rnd() * 0.16; }
      const z = 0.36 * sin(min(1, u * 1.15) * PI * 0.82) * (1 - u * 0.35) - drop;
      return [side * u * 1.02, v * 1.05, z - 0.1, tone];
    },

    // two gears that mesh: sixteen teeth and eight
    gear() {
      const small = rnd() < 0.27, T = small ? 8 : 16, R = small ? 0.39 : 0.78, d = 0.2;
      const phase = small ? PI / 8 : 0;                   // a tooth of one sits in a gap of the other
      const rim = (a) => {
        const s = ((((a - phase) * T) / TAU) % 1 + 1.5) % 1 - 0.5, q = abs(s);
        return R - (R / T) * 2.2 * min(1, max(0, (q - 0.17) / 0.12));
      };
      const hole = small ? 0.12 : 0.2, tone = small ? 1 : 0;
      let x, y, z = (rnd() < 0.5 ? -d : d) / 2;
      const k = rnd();
      if (k < 0.34) {                                     // the toothed wall
        const a = rnd() * TAU, r = rim(a); x = r * cos(a); y = r * sin(a); z = (rnd() - 0.5) * d;
      } else if (k < 0.5) {                               // its two bright edges
        const a = rnd() * TAU, r = rim(a); x = r * cos(a); y = r * sin(a);
      } else if (k < 0.6) {                               // the bore
        const a = rnd() * TAU; x = hole * cos(a); y = hole * sin(a); z = (rnd() - 0.5) * d;
      } else {                                            // the faces, with round windows cut out of the big one
        for (let i = 0; i < 40; i++) {
          const a = rnd() * TAU, r = sqrt(rnd()) * R; x = r * cos(a); y = r * sin(a);
          if (r > rim(a) || r < hole) continue;
          if (!small) {
            const w = Math.round((a / TAU) * 5) * (TAU / 5);
            if ((x - 0.42 * cos(w)) ** 2 + (y - 0.42 * sin(w)) ** 2 < 0.125 ** 2) continue;
          }
          break;
        }
      }
      return [x, y, z, tone + (small ? 4 : 0)];
    },

    // </>
    code() {
      const k = rnd(), w = 0.17, d = 0.26;
      if (k < 0.3) { const p = box(0, 0, 0, w, 1.55, d, -0.3); return [...p, 1]; }
      const s = k < 0.65 ? -1 : 1, up = rnd() < 0.5 ? 1 : -1, len = 0.74, a = 0.72;
      // one arm of a bracket, from its point outward
      const p = box(s * (0.98 - (len / 2) * cos(a)), up * (len / 2) * sin(a) * 1.02, 0, len + w * 0.6, w, d, -s * up * a);
      return [...p, 0];
    },

    // a paper plane and the line it has flown
    plane() {
      const k = rnd();
      if (k < 0.13) {
        const t = rnd() ** 0.8, a = t * 5.2, j = (rnd() - 0.5) * 0.02;
        return [0.1 * sin(a) * t + j, -0.1 + 0.2 * sin(t * 4.2), -0.8 - t * 1.25, 1];
      }
      const N = [0, 0.02, 1.2], W = [0.86, 0.2, -0.75], F = [0.1, 0.13, -0.75], K = [0, -0.36, -0.68], s = rnd() < 0.5 ? -1 : 1;
      const tri = rnd() < 0.72 ? [N, W, F] : [N, F, K];
      let a = rnd(), b = rnd(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
      if (k > 0.72) { const e = floor(rnd() * 3); if (e === 0) a = 0; else if (e === 1) b = 0; else b = 1 - a; }  // the creases
      const p = [0, 1, 2].map((i) => tri[0][i] + (tri[1][i] - tri[0][i]) * a + (tri[2][i] - tri[0][i]) * b);
      return [p[0] * s, p[1], p[2], 0];
    },

    // the stack: a page on top, the server in the middle, the database under them
    stack() {
      const k = rnd();
      if (k < 0.4) {                                      // the page: a frame, a bar, a picture, lines
        const e = rnd();
        if (e < 0.34) { const p = box(0, 0, 0, 1.5, 1.1, 0.06, 0), q = rnd(); if (q < 0.5) p[0] = (rnd() < 0.5 ? -0.75 : 0.75); else p[1] = (rnd() < 0.5 ? -0.55 : 0.55); return [p[0], 0.72 + p[2], -p[1], 0]; }
        if (e < 0.44) return [mix(-0.75, 0.75, rnd()), 0.75, -0.38, 0];
        if (e < 0.72) return [mix(-0.62, -0.02, rnd()), 0.75, mix(-0.22, 0.4, rnd()), 1];
        const n = floor(rnd() * 5); return [mix(0.12, n === 4 ? 0.4 : 0.64, rnd()), 0.75, mix(-0.2, 0.38, n / 4) + (rnd() - 0.5) * 0.02, 0];
      }
      if (k < 0.68) {                                     // the server: a slab with rows of lights
        const p = box(0, 0, 0, 1.5, 0.26, 1.1, 0), lit = rnd() < 0.22;
        if (lit) return [-0.6 + floor(rnd() * 6) * 0.11 + (rnd() - 0.5) * 0.03, 0.05 + (rnd() < 0.5 ? 0.05 : -0.05) + (rnd() - 0.5) * 0.03, 0.56, 1];
        return [p[0], p[1] + 0.05, p[2], rnd() < 0.3 ? -1 : 0];
      }
      const a = rnd() * TAU, e = rnd(), r = 0.56;         // the database: a drum with three rings
      if (e < 0.5) { const n = floor(rnd() * 4); return [r * cos(a), -0.92 + n * 0.16 + (rnd() - 0.5) * 0.015, r * sin(a), 0]; }
      if (e < 0.75) return [r * cos(a), mix(-0.92, -0.44, rnd()), r * sin(a), -1];
      const q = sqrt(rnd()) * r; return [q * cos(a), -0.44, q * sin(a), 0];
    },

    // the Earth, and one wire from Pakistan to Canada
    globe() {
      const k = rnd();
      if (k < 0.1) {
        const p = onGlobe(HOME[0], HOME[1], 1), q = onGlobe(AWAY[0], AWAY[1], 1), t = rnd();
        const w = Math.acos(p[0] * q[0] + p[1] * q[1] + p[2] * q[2]), s = sin(w), A = sin((1 - t) * w) / s, B = sin(t * w) / s;
        const h = 0.95 * (1 + 0.24 * sin(t * PI)), j = 0.012;
        return [0, 1, 2].map((i) => (p[i] * A + q[i] * B) * h + (rnd() - 0.5) * j).concat(1);
      }
      if (k < 0.14) {                                     // a small ring at each end
        const e = rnd() < 0.5 ? HOME : AWAY, a = rnd() * TAU, r = rnd() < 0.5 ? 1.5 : 4;
        return [...onGlobe(e[0] + (r * cos(a)) / cos((e[1] * PI) / 180), e[1] + r * sin(a), 0.957), 1];
      }
      for (let i = 0; i < 60; i++) {
        const lat = (Math.asin(rnd() * 2 - 1) * 180) / PI, lon = rnd() * 360 - 180;
        if (isLand(lon, lat)) return [...onGlobe(lon, lat, 0.95), 0];
        if (i === 0 && rnd() < 0.17) return [...onGlobe(lon, lat, 0.945), -1];
      }
      return [0, 0.95, 0, -1];
    },
  };

  /* how each shape stands, and what it does while you look at it (time in seconds) */
  const POSE = {
    field: (s) => ({ rx: 0.05, ry: sin(s * 0.08) * 0.03, rz: 0, y: sin(s * 0.3) * 0.03 }),
    book: (s) => ({ rx: -0.72 + sin(s * 0.5) * 0.05, ry: sin(s * 0.4) * 0.2, rz: 0.05, y: sin(s * 0.7) * 0.03 }),
    gear: (s) => ({ rx: -0.28, ry: 0.5 + sin(s * 0.35) * 0.16, rz: 0, y: 0 }),
    code: (s) => ({ rx: 0.1, ry: -0.42 + sin(s * 0.45) * 0.34, rz: 0, y: sin(s * 0.7) * 0.03 }),
    plane: (s) => ({ rx: 0.42 + sin(s * 0.9) * 0.06, ry: 0.86 + sin(s * 0.4) * 0.12, rz: sin(s * 0.7) * 0.16, y: sin(s * 0.9) * 0.05 }),
    stack: (s) => ({ rx: 0.5, ry: 0.66 + sin(s * 0.3) * 0.24, rz: 0, y: 0 }),
    globe: (s) => ({ rx: 0.86, ry: 0.06 + sin(s * 0.22) * 0.3, rz: 0, y: 0 }),
    portrait: (s) => ({ rx: 0, ry: sin(s * 0.35) * 0.07, rz: 0, y: 0 }),
  };

  const turn = ({ rx, ry, rz }, scale) => {               // column-major, R = Rx * Ry * Rz
    const a = cos(rx), b = sin(rx), c = cos(ry), d = sin(ry), e = cos(rz), f = sin(rz), k = scale;
    return [c * e * k, (a * f + b * d * e) * k, (b * f - a * d * e) * k, -c * f * k, (a * e - b * d * f) * k, (b * e + a * d * f) * k, d * k, -b * c * k, a * c * k];
  };

  const VERT = `
    attribute vec4 pa, pb; attribute vec2 rnd;
    uniform mat3 ma, mb; uniform vec4 sa, sb;             // sa: shift x, y (screen), lift, is it the gears
    uniform float t, spin, size, grain, dim, low, part; uniform vec2 view, mouse, face;   // face: which of the two is the portrait
    varying float tone, fade;
    vec3 place(vec4 p, mat3 m, vec4 s) {
      vec3 q = p.xyz;
      if (s.w > .5) {
        float second = step(2., p.w), a = mix(spin, -spin * 2., second), c = cos(a), n = sin(a);
        q.xy = mat2(c, n, -n, c) * q.xy;
        q.xy += mix(vec2(-.27, .2), vec2(-.27, .2) + vec2(.7424, -.7424), second);
      }
      q = m * q; q.y += s.z; return q;
    }
    float toneOf(vec4 p) { return p.w > 2. ? p.w - 4. : p.w; }
    void main() {
      float k = clamp(t * 1.5 - rnd.x * .5, 0., 1.); k = k * k * (3. - 2. * k);
      vec3 p = mix(place(pa, ma, sa), place(pb, mb, sb), k);
      float air = 4. * k * (1. - k);                      // between two shapes the dots are blown about
      p += air * .34 * vec3(sin(p.y * 3.1 + rnd.y * 6.3), sin(p.z * 2.7 + rnd.x * 6.3 + 1.), cos(p.x * 2.9 + rnd.y * 6.3));
      float z = 4.2 - p.z;
      vec2 c = p.xy / (z * .3153) / vec2(view.x / view.y, 1.) + mix(sa.xy, sb.xy, k);
      vec2 d = (c - mouse) * vec2(view.x / view.y, 1.); float r = length(d);
      float push = smoothstep(.3, 0., r);                 // the pointer parts them
      c += (r > .0001 ? d / r : vec2(0.)) * push * .075 * part / vec2(view.x / view.y, 1.);
      tone = mix(toneOf(pa), toneOf(pb), k);
      fade = dim * mix(.5, 1., smoothstep(-1.3, 1., p.z)) * step(.35, z) * smoothstep(low, low + .16, c.y) * (1. - smoothstep(6., 11., z) * .5);
      gl_Position = vec4(c, 0., 1.);
      gl_PointSize = mix(size * (.65 + .7 * rnd.y) * (tone < -.3 ? .75 : 1.), grain, mix(face.x, face.y, k)) * (4.2 / max(z, .4));
    }`;
  const FRAG = `
    precision mediump float; uniform vec3 ink, lit; varying float tone, fade;
    void main() {
      float r = length(gl_PointCoord - .5); if (r > .5) discard;
      gl_FragColor = vec4(mix(ink, lit, clamp(tone, 0., 1.)), smoothstep(.5, .32, r) * fade * (tone < 0. ? 1. + tone * .72 : 1.));
    }`;

  function create(canvas, { count = 36000, portrait = "assets/site/portrait-tone.webp" } = {}) {
    const gl = canvas.getContext("webgl", { alpha: true, antialias: false, powerPreference: "low-power" });
    if (!gl) return null;
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, make(gl.VERTEX_SHADER, "precision highp float;" + VERT)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog); gl.useProgram(prog);
    const U = {}; for (const n of ["ma", "mb", "sa", "sb", "t", "spin", "size", "grain", "face", "dim", "low", "part", "view", "mouse", "ink", "lit"]) U[n] = gl.getUniformLocation(prog, n);
    const A = {}; for (const n of ["pa", "pb", "rnd"]) { A[n] = gl.getAttribLocation(prog, n); gl.enableVertexAttribArray(A[n]); }
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const noise = new Float32Array(count * 2); for (let i = 0; i < noise.length; i++) noise[i] = rnd();
    const nb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.bufferData(gl.ARRAY_BUFFER, noise, gl.STATIC_DRAW);
    gl.vertexAttribPointer(A.rnd, 2, gl.FLOAT, false, 0, 0);

    const buffers = {};
    const store = (name, pts) => {
      // sorted by height, so dots travel across to the next shape and do not all cross over
      pts.sort((p, q) => q[1] - p[1]);
      const f = new Float32Array(count * 4); for (let i = 0; i < count; i++) f.set(pts[i], i * 4);
      buffers[name] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffers[name]); gl.bufferData(gl.ARRAY_BUFFER, f, gl.STATIC_DRAW);
    };
    const need = (name) => { if (!buffers[name]) { const p = []; for (let i = 0; i < count; i++) p.push(SHAPES[name]()); store(name, p); } };

    // the portrait. The picture holds the light and shade of the home page's dotted one. Dots are spread evenly, closer
    // where it is light, and each one is as bright as its place: at one brightness the face filled up to plain white
    const ready = new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = portrait; }).then((im) => {
      const W = im.naturalWidth, H = im.naturalHeight, c = document.createElement("canvas"); c.width = W; c.height = H;
      const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0);
      const px = g.getImageData(0, 0, W, H).data, want = new Float32Array(W * H), D = new Float32Array(W * H), AREA = 1.5;
      // how much dot each place needs to look as light as it should; k is set so that all of it takes `count` dots
      for (let i = 0; i < W * H; i++) want[i] = px[i * 4] > 5 ? -Math.log(1 - min(0.86, (px[i * 4] / 255) * 0.86)) / AREA : 0;
      const at = (i, k) => (want[i] ? min(0.96, want[i] / 0.3, k * Math.sqrt(want[i])) : 0); let lo = 0, hi = 8;
      for (let n = 0; n < 14; n++) { const k = (lo + hi) / 2; let sum = 0; for (let i = 0; i < W * H; i += 7) sum += at(i, k); if (sum * 7 > count) hi = k; else lo = k; }   // every seventh place is enough to weigh it
      for (let i = 0; i < W * H; i++) D[i] = at(i, hi);
      const pts = [], err = D.slice();
      for (let y = 0; y < H; y++) { const dir = y % 2 ? -1 : 1; for (let q = 0; q < W; q++) {      // error diffusion, back and forth
        const x = dir > 0 ? q : W - 1 - q, i = y * W + x; if (!D[i]) continue;
        const on = err[i] > 0.5 + (rnd() - 0.5) * 0.5 ? 1 : 0, e = err[i] - on;
        if (x + dir >= 0 && x + dir < W) { err[i + dir] += e * 0.4375; if (y < H - 1) err[i + W + dir] += e * 0.0625; }
        if (y < H - 1) { err[i + W] += e * 0.3125; if (x - dir >= 0 && x - dir < W) err[i + W - dir] += e * 0.1875; }
        if (!on) continue;
        const u = ((x + 0.5 + (rnd() - 0.5) * 0.5) / W - 0.545) * 2.5, v = (0.56 - (y + 0.5 + (rnd() - 0.5) * 0.5) / H) * 2.5;
        pts.push([u, v, 0.42 * Math.exp(-(u * u * 2.4 + (v - 0.35) ** 2 * 1.6)) - 0.1, (min(1, max(0.28, want[i] / D[i])) - 1) / 0.72]);
      } }
      while (pts.length > count) pts.splice(floor(rnd() * pts.length), 1);
      for (let n = pts.length, j = 0; pts.length < count; j++) { const p = pts[(j * 7919) % n].slice(); p[3] = -1; pts.push(p); }
      store("portrait", pts);
    });

    let W = 0, H = 0, dpr = 1;
    const resize = () => {
      W = canvas.clientWidth; H = canvas.clientHeight; dpr = min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();

    const GRAIN = 1.75, INK = [[0.11, 0.098, 0.09], [0.96, 0.96, 0.957]], LIT = [[0.96, 0.286, 0], [1, 0.416, 0.169]];
    const draw = ({ a, b, t, time, dark, dim = 1, mouse = [9, 9], tilt = [0, 0] }) => {
      if (a === "portrait" && !buffers.portrait) a = b; if (b === "portrait" && !buffers.portrait) b = a;
      if (!SHAPES[a] && !buffers[a]) return;
      need(a); need(b);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const tall = W < H * 0.95, squat = tall && H < 720, half = (W / H) * 1.324;  // half the width of the view, in the shapes' own units
      const set = (name, m, s) => {
        const p = POSE[name](time), wide = name === "field", face = name === "portrait";
        const k = wide ? 1 : tall ? min(0.78, half * (face ? 1.0 : 0.86)) * (squat ? (H < 600 ? 0.72 : 0.84) : 1) : min(1, half * 0.48) * (face ? 0.97 : 0.94);
        // the open field barely turns with the pointer (turned further, its far corner came into view and
        // one side of the page ran out of dots) and is as wide as the screen needs
        const mat = turn({ rx: p.rx + tilt[1] * (wide ? 0.03 : 0.14), ry: p.ry + tilt[0] * (wide ? 0.06 : 0.24), rz: p.rz }, k);
        if (wide) { const w = max(1, (W / H) * 0.6); mat[0] *= w; mat[1] *= w; mat[2] *= w; }
        gl.uniformMatrix3fv(m, false, mat);
        const sx = wide || tall ? 0 : 0.42, sy = wide ? 0 : tall ? (squat ? (H < 600 ? 0.58 : 0.5) : 0.4) : face ? -0.01 : 0.03;
        gl.uniform4f(s, sx, sy, p.y, name === "gear" ? 1 : 0);
      };
      set(a, U.ma, U.sa); set(b, U.mb, U.sb);
      gl.uniform1f(U.t, t); gl.uniform1f(U.spin, time * 0.32); gl.uniform1f(U.dim, dim);
      // the dots fade out above what stands under them: the rail, or on a phone the words
      const lowOf = (n) => (tall && n !== "field" ? (squat ? (H < 600 ? 0.28 : 0.16) : -0.02) : -0.88);
      gl.uniform1f(U.low, mix(lowOf(a), lowOf(b), t));
      const wide = (a === "field" ? 1 - t : 0) + (b === "field" ? t : 0);   // the open field takes bigger dots
      gl.uniform1f(U.part, 1 - 0.6 * wide);
      gl.uniform1f(U.size, (1 + 0.55 * wide) * dpr * (tall ? 1.75 : max(1.9, min(2.7, H / 370))));
      const kf = tall ? min(0.78, half) * (squat ? (H < 600 ? 0.72 : 0.84) : 1) : min(1, half * 0.48) * 0.97;   // one step of the portrait's picture, on the screen
      gl.uniform1f(U.grain, max(1.4, (2.5 / 532) * kf * 0.3776 * H * dpr * GRAIN)); gl.uniform2f(U.face, +(a === "portrait"), +(b === "portrait"));
      gl.uniform2f(U.view, W, H); gl.uniform2f(U.mouse, mouse[0], mouse[1]);
      gl.uniform3fv(U.ink, INK[0].map((v, i) => mix(v, INK[1][i], dark))); gl.uniform3fv(U.lit, LIT[0].map((v, i) => mix(v, LIT[1][i], dark)));
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[a]); gl.vertexAttribPointer(A.pa, 4, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[b]); gl.vertexAttribPointer(A.pb, 4, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.POINTS, 0, count);
    };
    return { draw, resize, ready, need, names: Object.keys(SHAPES) };
  }
  return { create };
})();
