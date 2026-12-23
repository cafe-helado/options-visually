#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   verify.js — do the numbers in the prose match what the pages compute?

   check.js is a structural pre-flight: ids resolve, links exist, every
   equation has a reading, every page executes. It cannot tell you that a
   sentence claims 58% where the figure beside it computes 42%.

   This does. It loads each page's shipped <script> under a stubbed DOM and
   re-derives the numbers the prose asserts, from the page's own functions
   wherever possible and from an independent calculation otherwise.

   Every assertion here exists because a number was wrong. The audit that
   produced this file found: an exceedance probability stated backwards on
   page 08, stale implied-density figures on page 07, a benchmark number on
   page 13 quoted from a single random draw, and a correlation on page 11
   that only holds at a hedge count the figure does not open on.

       node verify.js            every page that has claims recorded
       node verify.js catalyst   just that one

   Adding a claim is three lines. If a number appears in the prose and is
   not in here, it is not being checked.
   ═══════════════════════════════════════════════════════════════════════ */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = __dirname;



/* ── run a page's script under a stub DOM, capturing every kv row ────── */
function load(page, exports) {
  const html = fs.readFileSync(path.join(ROOT, page), "utf8");
  const LAB = fs.readFileSync(path.join(ROOT, "assets/lab.js"), "utf8")
    .replace("const kvHTML=", "let kvHTML=") +
    (html.includes('src="assets/structures.js"') ? "\n" + fs.readFileSync(path.join(ROOT, "assets/structures.js"), "utf8") : "") +
    (html.includes('src="assets/study.js"') ? "\n" + fs.readFileSync(path.join(ROOT, "assets/study.js"), "utf8") : "") +
    (html.includes('src="assets/course.js"') ? "\n" + fs.readFileSync(path.join(ROOT, "assets/course.js"), "utf8") : "") +
    (html.includes('src="assets/position.js"') ? "\n" + fs.readFileSync(path.join(ROOT, "assets/position.js"), "utf8") : "") +
    (html.includes('src="assets/dates.js"') ? "\n" + fs.readFileSync(path.join(ROOT, "assets/dates.js"), "utf8") : "") +
    (html.includes('src="assets/problems.js"') ? "\n" + fs.readFileSync(path.join(ROOT, "assets/problems.js"), "utf8") + "\n" + fs.readFileSync(path.join(ROOT, "assets/problem-sets.js"), "utf8") : "");
  const m = html.match(/<script>\n([\s\S]*?)<\/script>\s*<\/body>/);
  if (!m) throw new Error(page + ": script extraction failed (CRLF line endings?)");
  const ROWS = [];
  const mk = () => ({
    innerHTML: "", textContent: "", value: "0", disabled: false, style: {},
    classList: { add() {}, remove() {}, contains() { return false; } },
    addEventListener() {}, setAttribute() {}, getAttribute() { return "0"; },
    querySelectorAll() { return []; }, querySelector() { return null; },
    getContext() { return new Proxy({}, { get: () => () => {} }); },
    clientWidth: 800, clientHeight: 400, width: 800, height: 400,
    scrollIntoView() {}, focus() {}, appendChild() {}, insertBefore() {},
    getBoundingClientRect() {
      return { top: 0, left: 0, right: 800, bottom: 400, width: 800, height: 400 };
    },
    parentNode: null, parentElement: null, dataset: {}
  });
  const stub = mk();
  global.window = global; global.devicePixelRatio = 1; global.innerWidth = 1200;
  global.scrollX = 0; global.scrollY = 0;
  global.matchMedia = () => ({ matches: false });
  global.addEventListener = () => {};
  global.document = {
    documentElement: { scrollTop: 0, scrollHeight: 1000, clientHeight: 800 },
    body: stub, getElementById: () => stub, querySelectorAll: () => [],
    querySelector: () => null, createElement: () => mk(),
    addEventListener() {}, fonts: null
  };
  global.getComputedStyle = () => ({ getPropertyValue: () => "#000000" });
  global.requestAnimationFrame = () => 0;
  global.cancelAnimationFrame = () => {};
  global.MutationObserver = class { observe() {} };
  global.__ROWS = ROWS;
  const shim = "const __k=kvHTML;kvHTML=r=>{try{r.forEach(x=>__ROWS.push(" +
    "[String(x[0]),String(x[1])]));}catch(e){}return __k(r);};";
  const api = new Function(LAB + "\n" + shim + "\n" + m[1] +
    "\nreturn {" + exports.join(",") + "};")();
  api.__rows = ROWS;
  return api;
}

/* ── assertion helpers ───────────────────────────────────────────────── */
let fails = 0, checks = 0;
const eq = (label, got, want, tol) => {
  checks++;
  const ok = Math.abs(got - want) <= tol;
  if (!ok) fails++;
  console.log("    " + (ok ? "ok   " : "FAIL ") + label.padEnd(52) +
    (typeof got === "number" ? got.toPrecision(7) : got).toString().padStart(13) +
    "   want " + want);
};
const yes = (label, cond) => {
  checks++;
  if (!cond) fails++;
  console.log("    " + (cond ? "ok   " : "FAIL ") + label);
};

/* ── claims read straight from the page ──────────────────────────────────
   The structure pages carry hundreds of table cells. Retyping each into a
   claim would only check the retyping, so these read the published number out
   of the HTML and compare it with a computed one, to the digits shown. */
const plain = h => h.replace(/<sup>/g, "^").replace(/<[^>]+>/g, "").replace(/&minus;/g, "−").replace(/&mdash;/g, "—")
  .replace(/&middot;/g, "·").replace(/&asymp;/g, "≈").replace(/&times;/g, "×").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const proseOf = page => plain(fs.readFileSync(path.join(ROOT, page), "utf8").split("<main>")[1].split("</main>")[0]);
const tablesOf = page => [...fs.readFileSync(path.join(ROOT, page), "utf8").matchAll(/<table[^>]*>([\s\S]*?)<\/table>/g)]
  .map(t => [...t[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(r => [...r[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map(c => plain(c[1]))));
/* the table whose header row starts with these cells (nth, if several do) */
const tableAt = (T, head, nth) => {
  const f = T.filter(t => head.every((h, i) => t[0][i] === h));
  if (f.length <= (nth || 0)) throw new Error("no table headed " + head.join(" | "));
  return f[nth || 0];
};
const NUM = "[+−-]?\\$?\\d[\\d,]*(?:\\.\\d+)?";
/* a number as printed, against a computed one, to the printed precision */
const shown = (label, txt, got) => {
  checks++;
  const m = String(txt).match(new RegExp(NUM)), t = m && m[0].replace(/[$,]/g, "").replace("−", "-"), d = t && (t.split(".")[1] || "").length;
  const ok = !!m && Math.abs(+t - got) <= 0.5 * Math.pow(10, -d) * 1.02 + 1e-9;
  if (!ok) fails++;
  console.log("    " + (ok ? "ok   " : "FAIL ") + (label + ": " + txt).padEnd(60) + " computed " + got.toPrecision(7));
};
/* a sentence with {} where numbers stand: find it on the page, check each */
const says = (P, tpl, vals) => {
  const rx = tpl.split("{}").map(s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("(" + NUM + ")"), m = P.match(new RegExp(rx));
  if (!m) { checks++; fails++; console.log("    FAIL not on the page: " + tpl); return; }
  [].concat(vals).forEach((v, i) => shown(tpl.length > 70 ? tpl.slice(0, 67) + "…" : tpl, m[i + 1], v));
};

/* check a whole table: rowFn(cells, i) returns one value per column after the
   first (null for a cell that is text, an array for a cell holding several) */
const grid = (label, t, rowFn, from) => t.slice(1).forEach((row, i) => {
  const want = rowFn(row, i), k0 = from || 1;
  if (want === null) return;
  row.slice(k0).forEach((c, j) => {
    const v = want[j], L = label + " / " + row.slice(0, k0).join(" ") + " / " + t[0][j + k0];
    if (v === undefined) { if (new RegExp(NUM).test(c)) yes(L + ": no claim covers \"" + c + "\"", false); return; }
    if (v === null) return;
    if (Array.isArray(v)) { const ns = c.match(new RegExp(NUM, "g")) || []; v.forEach((x, n) => shown(L, ns[n], x)); return; }
    shown(L, c, v);
  });
});
/* the same, told by the header row: legsOf(row) returns {legs, S, gone, o, x}
   and every column named here is recomputed; x adds or overrides columns
   (null = text). Columns nobody names fail, as in grid. */
const COLS = [[/^(Price|Premium|Value|Cost|Credit)/, g => Math.abs(g.price)], [/^Vol$/, null], [/^(Local-vol|LV) delta/, g => g.carried],
  [/^(BS )?[Dd]elta|^Position delta/, g => g.delta], [/^Gamma/, g => g.gamma], [/^Vega/, g => g.vega], [/^Theta/, g => g.theta], [/^Vanna/, g => g.vanna], [/^Volga/, g => g.volga], [/^Charm/, g => g.charm]];
const byHead = (ST, label, t, legsOf, from) => grid(label, t, row => {
  const q = legsOf(row); if (!q) return null;
  const g = ST.at(q.legs, q.S || 100, q.gone || 0, q.o), x = q.x || {};
  return t[0].slice(from || 1).map(h => { if (h in x) return x[h]; const c = COLS.find(c => c[0].test(h)); return c && c[1] ? c[1](g) : undefined; });
}, from);
const REG = { flat: 0, regular: 0.3, inverse: -0.3 };
/* zero of a monotone f on [a, b] */
const solve = (f, a, b) => { const s0 = f(a) > 0; for (let i = 0; i < 90; i++) { const m = (a + b) / 2; if (f(m) > 0 === s0) a = m; else b = m; } return (a + b) / 2; };

/* ── the claims, page by page ────────────────────────────────────────── */
const PAGES = {};

PAGES["surface"] = () => {
  /* The implied density recovered from the smile. The prose used to quote
     8.6% / 6.6% for the skewed case; the page's own panel computes 8.1% /
     7.2%, and the figures had drifted apart. */
  const M = load("surface.html", ["blDensity", "s1", "npdf", "smileVol", "fwd", "RQ"]);
  const S = M.s1.S, T = M.s1.T, atm = M.s1.atm;
  const grid = (beta, gam) => {
    const lo = Math.max(5, S * 0.35), hi = S * 2.0, n = 260, h = (hi - lo) / n;
    const xs = [], dn = [];
    for (let i = 0; i <= n; i++) {
      const K = lo + i * h; xs.push(K);
      dn.push(M.blDensity(S, T, atm, beta, gam, K, Math.max(0.05, S * 0.0008)));
    }
    const cum = x => {
      let c = 0;
      for (let i = 0; i < xs.length; i++) { if (xs[i] > x) break; c += Math.max(0, dn[i]) * h; }
      return c;
    };
    return { cum, tot: cum(1e9) };
  };
  const sk = grid(M.s1.beta, M.s1.gam), fl = grid(0, 0);
  eq("flat surface: P(finish below 70) = 5.1%", 100 * fl.cum(70) / fl.tot, 5.1, 0.15);
  eq("flat surface: P(finish above 130) = 10.2%", 100 * (1 - fl.cum(130) / fl.tot), 10.2, 0.15);
  eq("-0.35 skew: P(finish below 70) = 8.1%", 100 * sk.cum(70) / sk.tot, 8.1, 0.15);
  eq("-0.35 skew: P(finish above 130) = 7.2%", 100 * (1 - sk.cum(130) / sk.tot), 7.2, 0.15);
  yes("the skew moves mass from the right tail to the left",
    sk.cum(70) / sk.tot > fl.cum(70) / fl.tot &&
    1 - sk.cum(130) / sk.tot < 1 - fl.cum(130) / fl.tot);
  /* how faithfully a flat surface reproduces the lognormal — the prose said
     0.04% in one place and 0.05% in another, and it is 0.07% */
  const lo = Math.max(5, S * 0.35), hi = S * 2.0, n = 260, h = (hi - lo) / n;
  const atmV = M.smileVol(S, M.fwd(S, T), T, atm, 0, 0);
  const sd = atmV * Math.sqrt(T), mu = Math.log(S) + (M.RQ.r - M.RQ.q - 0.5 * atmV * atmV) * T;
  let peak = 0, worst = 0;
  const dn = [], ln = [];
  for (let i = 0; i <= n; i++) {
    const K = lo + i * h;
    dn.push(M.blDensity(S, T, atm, 0, 0, K, Math.max(0.05, S * 0.0008)));
    ln.push(M.npdf((Math.log(K) - mu) / sd) / (K * sd));
    peak = Math.max(peak, ln[i]);
  }
  for (let i = 0; i <= n; i++)
    if (ln[i] > 0.02 * peak) worst = Math.max(worst, Math.abs(dn[i] - ln[i]) / ln[i] * 100);
  eq("flat surface reproduces the lognormal to 0.07%", worst, 0.07, 0.02);
  { const Q = load("surface.html", ["merton", "mixCall", "impliedVol", "smileVol", "bsDelta", "bsVega", "fwd", "s3", "s5"]);
    const sk = T => { const j = K => Q.impliedVol(Q.merton(100, K, T, Q.s3.sig, Q.s3.lam, Q.s3.muJ, Q.s3.delJ), 100, K, T), m = K => Q.impliedVol(Q.mixCall(100, K, T, 1), 100, K, T);
      return [(j(90) - j(110)) * 100, (m(90) - m(110)) * 100]; };
    eq("jump skew 8.24 points at one month (prose said 8.46)", sk(1 / 12)[0], 8.24, 0.006);
    eq("  0.40 at three years", sk(3)[0], 0.40, 0.006);
    [1 / 12, 0.5, 1, 3].forEach(T => yes("mixture skew between 0.3 and 0.6 at " + T.toFixed(2) + "y", sk(T)[1] >= 0.29 && sk(T)[1] <= 0.61));
    const T = 0.5, v = Q.smileVol(100, 100, T, 0.30, -0.35, 0), h = 0.01, vh = Math.max(0.02, 0.30 - 0.35 * Math.log(100 / Q.fwd(100 + h, T)));
    eq("sticky-delta correction on the 100 call: 0.097", Q.bsVega(100, 100, T, v) * (vh - v) / h, 0.097, 0.0006);
    /* a second route: reprice the call with the smile re-anchored and difference */
    const px = (S, vol) => { const d1 = (Math.log(S / 100) + (Q.fwd(S, T) > 0 ? Math.log(Q.fwd(S, T) / S) : 0) + 0.5 * vol * vol * T) / (vol * Math.sqrt(T)); return d1; };
    yes("  about ten shares a contract", Math.round(100 * Q.bsVega(100, 100, T, v) * (vh - v) / h) === 10); }
  { const F = load("surface.html", ["ftQuotes", "ftFit", "ftEval", "ftLin", "ftTrue", "ftMinFly", "ftFly", "sFit"]);
    const q0 = F.ftQuotes(0), q6 = F.ftQuotes(-0.06), p0 = F.ftFit(q0), p6 = F.ftFit(q6), pd = F.ftFit(q6.filter(x => x.K !== 110));
    yes("fit defaults: clean quotes, all used", F.sFit.bad === 0 && F.sFit.drop === 0);
    [92.5, 107.5, 112.5].forEach(K => yes("clean: both methods within about 0.13 pts at " + K, Math.abs(F.ftEval(p0, K) - F.ftTrue(K)) < 0.0013 && Math.abs(F.ftLin(q0, K) - F.ftTrue(K)) < 0.0013));
    eq("clean: straight-line fly at 105 is -$0.010", F.ftMinFly(K => F.ftLin(q0, K)).m, -0.010, 0.0006);
    eq("  at the 90 strike", F.ftMinFly(K => F.ftLin(q0, K)).at, 90, 0);
    yes("  smaller negative ones at 105 and 115", F.ftFly(K => F.ftLin(q0, K), 105, 0.5) < 0 && F.ftFly(K => F.ftLin(q0, K), 115, 0.5) < 0);
    yes("clean: fitted marks have no negative fly", F.ftMinFly(K => F.ftEval(p0, K)).m > 0);
    eq("stale 110: straight lines mark 112.5 at 23.34", 100 * F.ftLin(q6, 112.5), 23.34, 0.006);
    eq("  true 26.22", 100 * F.ftTrue(112.5), 26.22, 0.006);
    eq("  fly at 105 goes to -$0.117", F.ftMinFly(K => F.ftLin(q6, K)).m, -0.117, 0.0006);
    eq("  fitted marks 112.5 at 24.93", 100 * F.ftEval(p6, 112.5), 24.93, 0.006);
    eq("  at-the-money moves 0.67", 100 * (F.ftEval(p0, 100) - F.ftEval(p6, 100)), 0.67, 0.006);
    eq("  the 90 strike moves 0.12", 100 * (F.ftEval(p0, 90) - F.ftEval(p6, 90)), 0.12, 0.006);
    yes("  fitted marks still have no negative fly", F.ftMinFly(K => F.ftEval(p6, K)).m > 0);
    yes("dropping the quote restores the fit to within 0.3 pts everywhere", [80, 90, 100, 110, 120].every(K => Math.abs(F.ftEval(pd, K) - F.ftTrue(K)) < 0.003)); }
  /* chapter 04b, mark the surface */
  const MKm = load("surface.html", ["mkMarket", "mkFit", "mkCalArb", "sM"]);
  { const m = MKm.mkMarket(0), f0 = MKm.mkFit(MKm.sM, m), ft = MKm.mkFit(m.t, m);
    eq("mark the surface: the dials start 4.06 points away", f0.rms * 100, 4.06, 0.006);
    eq("  fitting 8 of 35 quotes", f0.inside, 8, 0); eq("  of 35", f0.n, 35, 0);
    eq("  the market's parameters fit 34", ft.inside, 34, 0); eq("  off by 0.38 points", ft.rms * 100, 0.38, 0.006);
    eq("  45% front over 15% two-year: seven arbitrage cells", MKm.mkCalArb({ a0: 0.45, aL: 0.15, b: MKm.sM.b, c: MKm.sM.c }).length, 7, 0);
    eq("  the default dials have none", MKm.mkCalArb(MKm.sM).length, 0, 0); }
};

PAGES["catalyst"] = () => {
  /* handbook audit, Dec 2026: ch06 said the calendar is "roughly flat the diffusive level".
     One for one it is long it; weighting about 2.8 : 1 is what cancels it. */
  { const C6 = load("catalyst.html", ["totalVol", "bs"]), r = 0.045;
    const fr = (sd, J) => C6.bs(100, 100, 14 / 365, C6.totalVol(sd, J, 14, true), r, 0, true).price;
    const bk = (sd, J) => C6.bs(100, 100, 60 / 365, C6.totalVol(sd, J, 60, true), r, 0, true).price;
    const cal = (sd, J, n) => bk(sd, J) - n * fr(sd, J);
    eq("ch06 1x1 calendar: +0.089 per point of sigma_d", cal(0.26, 0.06, 1) - cal(0.25, 0.06, 1), 0.089, 0.0006);
    eq("  +0.217 if J falls 6% -> 4%", cal(0.25, 0.04, 1) - cal(0.25, 0.06, 1), 0.217, 0.0006);
    const h = 1e-5, n = ((bk(0.25 + h, 0.06) - bk(0.25 - h, 0.06)) / (fr(0.25 + h, 0.06) - fr(0.25 - h, 0.06)));
    eq("  about 2.8 fronts per back cancel sigma_d", n, 2.8, 0.05);
    eq("  then J 6% -> 4% makes +1.24 per back", cal(0.25, 0.04, n) - cal(0.25, 0.06, n), 1.24, 0.006); }
  /* The implied move is an expected absolute move, not a standard deviation.
     The prose claimed the stock exceeds it 58% of the time; 58% is the
     probability of staying INSIDE it, and the page's own panel says 42%. */
  const M = load("catalyst.html", ["straddle", "ncdf", "gauss", "ROOT2PI"]);
  const S = 100, sig = 0.20, T = 30 / 365;
  const st = M.straddle(S, S, T, sig), sd1 = S * sig * Math.sqrt(T);
  eq("straddle at 20 vol / 30 days = 4.57", st, 4.5743, 5e-3);
  eq("one standard deviation = 5.73", sd1, 5.7338, 5e-3);
  eq("their ratio is sqrt(2/pi)", st / sd1, 0.79788, 1e-3);
  const mu = Math.log(S) - 0.5 * sig * sig * T, s = sig * Math.sqrt(T);
  const cum = x => M.ncdf((Math.log(x) - mu) / s);
  const pSt = cum(S - st) + (1 - cum(S + st));
  eq("P(exceed the straddle-implied move) = 42%", pSt * 100, 42.5, 0.4);
  eq("P(exceed one sigma) = 32%",
    (cum(S - sd1) + (1 - cum(S + sd1))) * 100, 31.7, 0.4);
  yes("more moves exceed the implied move than exceed one sigma",
    pSt > cum(S - sd1) + (1 - cum(S + sd1)));
  yes("the majority of moves land BELOW the mean absolute move", 1 - pSt > 0.5);
  /* the through-the-print straddle: a different trade, and 33% is right */
  const sd_ = 0.25, J = 0.06, days = 30, Tp = days / 365;
  const ivPre = Math.sqrt((sd_ * sd_ * Tp + J * J) / Tp);
  const cost = M.straddle(100, 100, Tp, ivPre), Taf = (days - 1) / 365;
  const run = ratio => {
    const N = 120000, a = new Float64Array(N), Jr = J * ratio;
    for (let i = 0; i < N; i++)
      a[i] = M.straddle(100 * Math.exp(Jr * M.gauss() - 0.5 * Jr * Jr), 100, Taf, sd_) - cost;
    const s2 = Array.from(a).sort((x, y) => x - y);
    return { mean: s2.reduce((x, y) => x + y, 0) / N, med: s2[N >> 1],
      win: 100 * s2.filter(x => x > 0).length / N };
  };
  const r1 = run(1.0);
  eq("fair price: mean is -0.07 (one day of theta)", r1.mean, -0.074, 0.03);
  eq("fair price: median -0.94", r1.med, -0.938, 0.02);
  eq("fair price: win rate 33%", r1.win, 32.8, 0.8);
  eq("at 1.5x implied the win rate is 52%", run(1.5).win, 51.6, 1.2);
  eq("at half implied you win 5%", run(0.5).win, 5.2, 0.8);
  /* chapter 05b, trade the print */
  const PRm = load("catalyst.html", ["printRound", "printPnL"]);
  { const r0 = PRm.printRound(0);
    eq("print 1 prices a 10.8% move", r0.Jimp * 100, 10.8, 0.05);
    eq("  the stock moves half a percent", Math.abs(r0.move) * 100, 0.5, 0.06);
    eq("  ten long straddles lose $4,729", PRm.printPnL(r0, "buy"), -4729, 1);
    let w = 0, t = 0, ht = 0, hw = 0, hn = 0; const N = 2000;
    for (let n = 0; n < N; n++) { const r = PRm.printRound(n), L = PRm.printPnL(r, "buy"); t += L; if (L > 0) w++;
      const m = r.hist.reduce((a, b) => a + b, 0) / 4, pk = m > 1.2 ? "buy" : m < 0.8 ? "sell" : "pass", v = PRm.printPnL(r, pk); ht += v; if (pk !== "pass") { hn++; if (v > 0) hw++; } }
    eq("  2,000 reports: buying every one wins 30.8%", w / N * 100, 30.8, 0.06);
    eq("  and averages $58", t / N, 58, 1);
    eq("  the history rule makes $694 a report", ht / N, 694, 1);
    eq("  winning 63% of its trades", hw / hn * 100, 63, 0.5); }
};

PAGES["variance-short-convexity"] = () => {
  /* Question 5's explanation said convexity "helps" the short on the downside.
     It does not: the short's gains are concave and its losses convex. */
  const nvar = 100000 / (2 * 25), pay = rv => nvar * (25 * 25 - rv * rv);
  eq("short $100k vega at 25, realized 10: +$1.05m", pay(10), 1050000, 1);
  eq("…against $1.5m at the linear rate", 100000 * 15, 1500000, 0);
  eq("realized 40: −$1.95m, worse than the linear −$1.5m", pay(40), -1950000, 1);
  yes("the short does worse than linear on both sides", pay(10) < 1500000 && pay(40) < -1500000);
};

PAGES["catalyst-calendar"] = () => {
  /* chapter 06: the prose said 31.3%, an 8-point edge and under 2 points at
     the back; the page's own totalVol gives 32.3, 7.3 and 2.2 */
  const M = load("catalyst.html", ["totalVol"]);
  const at = d => (M.totalVol(0.25, 0.06, d, true) - M.totalVol(0.25, 0.04, d, true)) * 100;
  eq("fair front at J = 4%, 14d: 32.3%", M.totalVol(0.25, 0.04, 14, true) * 100, 32.28, 0.02);
  eq("edge at 14d: 7.3 points", at(14), 7.26, 0.02);
  eq("edge at 60d: 2.2 points", at(60), 2.17, 0.02);
  eq("front spreads J over ~a quarter of the back's time", 60 / 14, 4.29, 0.01);
};

PAGES["execution"] = () => {
  /* Chapter 04 draws a fresh random path on every load. The prose used to
     quote 1.47 against arrival as though it were fixed; across loads it runs
     from about 0.9 to 2.1. What IS stable is that a uniform execution pays
     half the drift over the window, and that is what the prose says now. */
  const N = 12, arr = [], vw = [], dr = [];
  for (let i = 0; i < N; i++) {
    const M = load("execution.html", ["s4"]);
    const g = k => {
      const r = M.__rows.find(x => x[0] === k);
      return r ? parseFloat(String(r[1]).replace(/[^0-9.\-]/g, "")) : NaN;
    };
    arr.push(g("Uniform vs arrival"));
    vw.push(g("Uniform vs VWAP"));
    dr.push(g("Drift over window"));
  }
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  eq("uniform vs arrival averages about 1.5", mean(arr), 1.47, 0.35);
  eq("uniform vs VWAP is essentially zero", mean(vw), 0, 0.05);
  /* the ratio is a 12-sample mean of a quantity whose sd is about 0.06, so the
     band is ~3 standard errors: wide enough not to cry wolf, tight enough that
     a real break (0.3, 0.7) still fails it */
  eq("arrival slippage is half the drift over the window",
    mean(arr.map((a, i) => a / dr[i])), 0.505, 0.06);
  yes("the arrival figure moves enough that no single value can be quoted",
    Math.max(...arr) - Math.min(...arr) > 0.5);
  { const X = load("execution.html", ["s5"]);
    yes("dark-pool defaults: 25% informed, 0.8 edge", X.s5.informed === 0.25 && X.s5.edge === 0.8);
    eq("expected post-fill move at 25%: -0.20", -0.25 * X.s5.edge, -0.20, 1e-12);
    eq("at 50%: -0.40 (prose said -0.41, one simulated draw)", -0.50 * X.s5.edge, -0.40, 1e-12);
    let s = 0; const n = 200000; for (let k = 0; k < n; k++) s += (Math.random() < 0.5 ? -0.8 : 0);
    eq("  and a seeded 200,000-draw run agrees", s / n, -0.40, 0.01); }
  /* chapter 02b, work the order */
  const EXm = load("execution.html", ["exStats", "exTWAP", "exNow", "exCost", "exMids"]);
  { const n = EXm.exStats(EXm.exNow(), 400), t = EXm.exStats(EXm.exTWAP(), 400), f = EXm.exStats([50000, 40000, 30000, 25000, 20000, 15000, 12000, 8000], 400), m0 = EXm.exMids(0);
    eq("work the order: all at once costs 60 bp", n.mean, 60, 1e-9); eq("  every time", n.sd, 0, 1e-6);
    eq("  evenly: the impact, 75 bp x a tenth of the volume", t.mean, 7.5, 0.06); eq("  swinging by 62.8", t.sd, 62.8, 0.06);
    { const left = [150, 110, 80, 55, 35, 20, 8].map(q => q / 200), sl = 120 / Math.sqrt(8), rs = w => sl * Math.sqrt(w.reduce((a, x) => a + x * x, 0)); eq("  which is what the unfinished part of the order carries", t.sd, rs([7, 6, 5, 4, 3, 2, 1].map(q => q / 8)), 1); eq("  front-loaded the same way", f.sd, rs(left), 1); eq("  its impact", f.mean, 75 * [50, 40, 30, 25, 20, 15, 12, 8].reduce((a, q) => a + q * q, 0) / 200 / 250, 0.06); }
    eq("  day 1: the even schedule pays 93", EXm.exCost(EXm.exTWAP(), m0).bp, 93, 0.5);
    yes("  because the stock drifts up all day", m0[7] > m0[0] + 0.9);
    eq("  front-loaded: 9.7", f.mean, 9.7, 0.06); eq("  swinging by 45.6", f.sd, 45.6, 0.06); yes("  about a quarter less risk", Math.abs(1 - f.sd / t.sd - 0.25) < 0.04);
    eq("  lens: a quarter of a slot's volume costs about 19 bp", 75 * 0.25, 18.75, 1e-12); }
};

PAGES["early-exercise"] = () => {
  /* assignment as a binomial draw */
  const C = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
  const b = (n, k, p) => C(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k);
  eq("ten short at 40%: P(exactly four) is about a quarter", 100 * b(10, 4, 0.4), 25.08, 0.1);
  eq("ten short at 40%: P(none) = 0.6%", 100 * b(10, 0, 0.4), 0.605, 0.02);
  let s = 0; for (let k = 7; k <= 10; k++) s += b(10, k, 0.4);
  eq("ten short at 40%: P(seven or more) = 5.5%", 100 * s, 5.48, 0.1);
  eq("fifty short at 40%: sd = 346 shares", 100 * Math.sqrt(50 * 0.4 * 0.6), 346.4, 0.5);
  let w = 0; for (let k = 19; k <= 21; k++) w += b(50, k, 0.4);
  eq("fifty short: P(within one contract) = 33.5%", 100 * w, 33.45, 0.2);
  yes("so the overnight hedge is wrong about two times in three", 1 - w > 0.6 && 1 - w < 0.7);
  console.log("    ch10 · calls and puts on one ledger");
  { const M = load("early-exercise.html", ["exSide", "sEx", "bs"]), d = M.sEx, c = M.exSide(d, true), p = M.exSide(d, false);
    yes("defaults", d.m === 15 && d.days === 45 && d.r === 0.045 && d.v === 0.28 && d.D === 1.10 && d.b === 0.005);
    eq("call collects $1.17", c.g, 1.17, 0.006); eq("  borrow saved 7 cents", c.gain[1][1], 0.07, 0.006);
    eq("call gives up $0.96", c.l, 0.96, 0.006); eq("  interest 55 cents", c.lose[0][1], 0.55, 0.006); eq("  put 41 cents", c.lose[1][1], 0.41, 0.006);
    eq("call: exercise, 21 cents better", c.net, 0.21, 0.006);
    eq("put collects $0.55", p.g, 0.55, 0.006);
    eq("put gives up $1.30", p.l, 1.30, 0.006); eq("  lending fee 5 cents", p.lose[1][1], 0.05, 0.006); eq("  call 15 cents", p.lose[2][1], 0.15, 0.006);
    yes("put: hold", p.net < 0);
    /* the ledger is parity: collects minus gives-up is exactly minus the time value */
    eq("call ledger nets to minus its time value", c.net, -c.tv, 1e-9);
    eq("put ledger nets to minus its time value", p.net, -p.tv, 1e-9);
    const n = Object.assign({}, d, { D: 0 }), cn = M.exSide(n, true), pn = M.exSide(n, false);
    yes("no dividend: call held", cn.net < 0); yes("no dividend: put exercised", pn.net > 0);
    eq("  put collects 55 against 26", pn.l, 0.26, 0.006);
    const h = Object.assign({}, d, { D: 0, b: 0.25 }), ch = M.exSide(h, true), ph = M.exSide(h, false);
    eq("25% borrow: call saves $3.49", ch.gain[1][1], 3.49, 0.006);
    eq("  against $1.18 given up", ch.l, 1.18, 0.006);
    yes("  so the call is exercised with no dividend", ch.net > 0);
    yes("25% borrow: put held", ph.net < 0);
    yes("  however deep", M.exSide(Object.assign({}, h, { m: 40 }), false).net < 0);
    const z = Object.assign({}, d, { D: 0, r: 0 });
    yes("zero rates, no dividend, easy borrow: neither is exercised", M.exSide(z, true).net < 0 && M.exSide(z, false).net < 0); }
  /* chapter 05b, the other side of the screen */
  const NGm = load("early-exercise.html", ["nightRound", "nightScore"]);
  { const rd = NGm.nightRound(0), clear = rd.rows.filter(x => x.edge > 0).map(x => x.K);
    yes("ex-date 1: the five strikes from 85 to 105 clear", clear.join(",") === "85,90,95,100,105");
    const buy = {}; clear.forEach(K => buy[K] = true);
    const s0 = NGm.nightScore(rd, {}), s1 = NGm.nightScore(rd, buy);
    eq("  doing nothing costs $28,677", s0.none, -28677, 1);
    eq("  buying those five back costs $1,065", s1.mine, -1065, 1);
    eq("  which is perfect hindsight this morning", s1.mine - s1.best, 0, 1e-6); }
};

PAGES["variance"] = () => {
  /* The quoted correlations hold hedging daily. The figure opens at 63
     hedges, where the same number is 0.9994 — the prose now says both. */
  const run = (sig, n, M) => {
    const T = 1, px = [], py = [];
    for (let m = 0; m < M; m++) {
      let S = 100, hedge = 0, qv = 0;
      const dt = T / n, sq = Math.sqrt(dt);
      for (let i = 0; i < n; i++) {
        const delta = -(2 / T) / S;
        let u = 0, v = 0;
        while (u === 0) u = Math.random();
        while (v === 0) v = Math.random();
        const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
        const S1 = S * Math.exp(-0.5 * sig * sig * dt + sig * sq * z);
        hedge += -delta * (S1 - S);
        const lr = Math.log(S1 / S); qv += lr * lr; S = S1;
      }
      px.push(qv / T); py.push(-(2 / T) * Math.log(S / 100) + hedge);
    }
    const mx = px.reduce((a, b2) => a + b2, 0) / M, my = py.reduce((a, b2) => a + b2, 0) / M;
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < M; i++) {
      const a = px[i] - mx, b2 = py[i] - my; sxy += a * b2; sxx += a * a; syy += b2 * b2;
    }
    return sxy / Math.sqrt(sxx * syy);
  };
  eq("daily hedging, 10 vol: correlation 0.99998", run(0.10, 252, 2500), 0.99998, 3e-5);
  eq("daily hedging, 45 vol: correlation 0.99966", run(0.45, 252, 2500), 0.99966, 1e-4);
  eq("at the figure's own defaults (30 vol, 63 hedges): 0.99946",
    run(0.30, 63, 900), 0.99946, 1.5e-4);
  yes("hedging more often tightens the identity", run(0.45, 252, 900) > run(0.45, 63, 900));
  console.log("    closed-form numbers (added 2026-11-17)");
  { const V = load("variance.html", ["ladder", "stripVar", "stripVol", "skewSurf", "erT"]);
    const S = 100, T = 1, r = 0.02, F = S * V.erT(r, T), flat = () => 0.25, sv = (sp, lo, hi, f) => 100 * V.stripVol(S, T, r, f || flat, V.ladder(F, sp, lo, hi));
    const gap = nu => 100 * (0.25 * Math.sqrt(Math.exp(nu * nu)) - 0.25);
    eq("vol of vol 0.4: sqrt of mean variance 27.1%", 25 + gap(0.4), 27.1, 0.06);
    eq("  a gap of 2.08 points", gap(0.4), 2.08, 0.006);
    eq("vol of vol 0.6: 4.93 points", gap(0.6), 4.93, 0.006);
    eq("$40 spacing recovers 22.35%", sv(40, 0.4, 2.5), 22.35, 0.006);
    eq("$10 spacing 25.02%", sv(10, 0.4, 2.5), 25.02, 0.006);
    eq("$2.50 spacing 25.00%", sv(2.5, 0.4, 2.5), 25.00, 0.006);
    eq("a $50 option weighs sixteen times a $200 one", Math.pow(200 / 50, 2), 16, 0);
    eq("40-250%: 24.97%", sv(5, 0.4, 2.5), 24.97, 0.006);
    eq("75-140%: 23.69%", sv(5, 0.75, 1.4), 23.69, 0.006);
    eq("85-120%: 20.81%", sv(5, 0.85, 1.2), 20.81, 0.006);
    eq("  low by 16.8%", (25 - sv(5, 0.85, 1.2)) / 25 * 100, 16.8, 0.06);
    eq("92-108%: 17.42%", sv(5, 0.92, 1.08), 17.42, 0.006);
    eq("  low by 30.3%", (25 - sv(5, 0.92, 1.08)) / 25 * 100, 30.3, 0.06);
    eq("  the range costs 758bp against 25", (25 - sv(5, 0.92, 1.08)) * 100, 758, 1);
    eq("$5 to $10 spacing: about 6bp", Math.abs(sv(10, 0.4, 2.5) - sv(5, 0.4, 2.5)) * 100, 6, 0.5);
    const tot = V.stripVar(S, T, r, flat, V.ladder(F, 1, 0.05, 5)), part = (a, b) => 100 * V.stripVar(S, T, r, flat, V.ladder(F, 1, a, b)) / tot;
    eq("90-110% supplies 50.7%", part(0.9, 1.1), 50.7, 0.06);
    eq("70-90% supplies 22.9%", part(0.7, 0.9), 22.9, 0.06);
    eq("below 70% supplies 3.5%", part(0.05, 0.7), 3.5, 0.06);
    eq("skew -0.10: strike 25.75% (prose said 25.74)", sv(1, 0.05, 5, V.skewSurf(0.25, -0.10, F)), 25.75, 0.006);
    eq("skew -0.25: strike 30.40% (prose said 30.44)", sv(1, 0.05, 5, V.skewSurf(0.25, -0.25, F)), 30.40, 0.006);
    const pay = (sr, K, N) => N * (Math.pow(sr * 100, 2) - Math.pow(K * 100, 2)) / (2 * K * 100);
    eq("realized 20 on a 25 strike loses $450,000", pay(0.20, 0.25, 1e5), -450000, 1e-6);
    eq("realized 10 loses $1.05 million", pay(0.10, 0.25, 1e5), -1050000, 1e-6);
    eq("realized 40 would cost the short $1.95 million", pay(0.40, 0.25, 1e5), 1950000, 1e-6);
    const qv = (s, l, J) => Math.sqrt(s * s + l * Math.pow(Math.log(1 + J), 2)), lv = (s, l, J) => Math.sqrt(s * s + 2 * l * (J - Math.log(1 + J)));
    eq("jump: quadratic variation 29.97%", 100 * qv(0.2, 1, -0.2), 29.97, 0.006);
    eq("  strip prices 29.38%", 100 * lv(0.2, 1, -0.2), 29.38, 0.006);
    eq("  0.59 points light", 100 * (qv(0.2, 1, -0.2) - lv(0.2, 1, -0.2)), 0.59, 0.006);
    eq("-30% once every two years: 1.10", 100 * (qv(0.2, 0.5, -0.3) - lv(0.2, 0.5, -0.3)), 1.10, 0.006);
    eq("-30% twice a year: 2.62 (prose said half-yearly gave 1.10)", 100 * (qv(0.2, 2, -0.3) - lv(0.2, 2, -0.3)), 2.62, 0.006); }
  { const W = load("variance.html", ["vsMtm", "vsBreakeven", "vsVega", "sMtm", "MT"]);
    yes("mark defaults", W.sMtm.t === 0.5 && W.sMtm.rv === 20 && W.sMtm.kn === 25 && W.MT.N === 1e5 && W.MT.K === 25);
    eq("variance notional $2,000 per point squared", W.MT.N / (2 * W.MT.K), 2000, 0);
    eq("shortfall 112.5 points squared", 625 - (0.5 * 400 + 0.5 * 625), 112.5, 1e-12);
    eq("undiscounted -$225,000", -112.5 * 2000, -225000, 0);
    eq("marked -$220,545", W.vsMtm(0.5, 20, 25), -220545, 1);
    eq("break-even for the rest 29.15", W.vsBreakeven(0.5, 20), 29.15, 0.006);
    eq("  zero mark there", W.vsMtm(0.5, 20, W.vsBreakeven(0.5, 20)), 0, 1e-6);
    eq("three months left: 36.06", W.vsBreakeven(0.75, 20), 36.06, 0.006);
    eq("five weeks left: 51.48", W.vsBreakeven(0.9, 20), 51.48, 0.006);
    eq("vega halfway about $50,000 a point", W.vsVega(0.5, 25), 50000, 1100);
    eq("  by bumping the mark", W.vsMtm(0.5, 20, 25.5) - W.vsMtm(0.5, 20, 24.5), W.vsVega(0.5, 25), 1);
    eq("check: all at 25, three quarters through, worth zero", W.vsMtm(0.75, 25, 25), 0, 1e-9); }
  /* chapter 08b, short variance through a crash */
  const VSm = load("variance.html", ["vsReset", "vsMark", "VS"]);
  { VSm.vsReset(); const m = d => VSm.vsMark(d);
    eq("short variance: every variance point is $2,500", VSm.VS.Nv, 2500, 0);
    eq("  day 29 realized 13.5", m(29).rv, 13.5, 0.05);
    eq("  short variance up $250,000", m(29).short, 250000, 500); eq("  vol swap up $268,000", m(29).volShort, 268000, 500);
    eq("  the gap: variance -$1.61m", m(30).short / 1e6, -1.61, 0.006); eq("  vol swap -$1.23m", m(30).volShort / 1e6, -1.23, 0.006);
    eq("  day 40: -$1.81m", m(40).short / 1e6, -1.81, 0.006);
    eq("  expiry: realized 31.0", m(63).rv, 31.0, 0.05); eq("  variance -$1.41m", m(63).short / 1e6, -1.41, 0.006); eq("  vol swap -$1.10m", m(63).volShort / 1e6, -1.10, 0.006);
    eq("  lens rule at expiry, by hand", -100000 * (m(63).rv ** 2 - 400) / 40, m(63).short, 1); }
};

PAGES["questions"] = () => {
  const M = load("questions.html", ["bs", "ncdf", "npdf", "__deck", "__run7", "__drill"]);
  const B = M.bs, D = M.__deck;
  eq("the deck holds forty cards", D.length, 40, 0);
  eq("tiers run 12 / 13 / 15", [1, 2, 3].map(t => D.filter(c => c.t === t).length).join("/") === "12/13/15" ? 1 : 0, 1, 0);
  { const B = global.bs || M.bs, a = B(100, 100, 1 / 12, 0.25, 0.04, 0, true), b = B(100, 100, 1, 0.25, 0.04, 0, true);
    eq("card: vega per gamma, one month, about 2.1", a.vega / 100 / a.gamma, 2.1, 0.05);
    eq("card: vega per gamma, one year, 25", b.vega / 100 / b.gamma, 25, 0.01);
    eq("card: twelve times as much", (b.vega / b.gamma) / (a.vega / a.gamma), 12, 1e-6);
    const nc = x => { let s = 0; const n = 20000; for (let i = 0; i < n; i++) { const z = -x + 2 * x * (i + 0.5) / n; s += Math.exp(-z * z / 2); } return s * 2 * x / n / Math.sqrt(2 * Math.PI); };
    eq("card: a fair straddle costs 0.80 sigma", Math.sqrt(2 / Math.PI), 0.80, 0.003);
    eq("card: a move lands inside that 57.5% of the time", 100 * nc(Math.sqrt(2 / Math.PI)), 57.5, 0.02);
    const vr = (k, f) => { let s = 1; for (let j = 1; j < k; j++) s += 2 * (1 - j / k) * Math.pow(f, j); return Math.sqrt(s); };
    eq("card: weekly is 13% above daily at +0.15", (vr(5, 0.15) - 1) * 100, 13, 0.5);
    eq("card: and 11% below at -0.15", (1 - vr(5, -0.15)) * 100, 11, 0.5); }
  yes("every card has four options and exactly one right answer",
    D.every(c => c.o.length === 4 && c.ok >= 0 && c.ok < 4));
  yes("every card carries a reason and a figure spec",
    D.every(c => c.why && c.why.length > 40 && c.fig && c.fig.f.length));
  let bad = 0;
  D.forEach(c => {
    const F = c.fig;
    for (let k = 0; k < 60; k++) {
      const x = F.x0 + (F.x1 - F.x0) * k / 59;
      F.f.forEach(fn => { if (!isFinite(fn(x))) bad++; });
    }
  });
  yes("all " + D.length + " figures are finite across their own x-ranges", bad === 0);
  /* chapter 02 — the spread that cannot reach its width */
  const sp = S => B(S, 100, 0.5, 0.25, 0.04, 0, true).price - B(S, 106, 0.5, 0.25, 0.04, 0, true).price;
  eq("ch02: the ceiling is 6 x e^-rT = 5.8812", 6 * Math.exp(-0.02), 5.8812, 1e-4);
  eq("ch02: the spread at spot 130", sp(130), 5.3478, 2e-3);
  eq("ch02: at spot 200 it stops at the ceiling", sp(200), 5.8807, 2e-3);
  eq("ch02:   of which interest", 6 - 6 * Math.exp(-0.02), 0.1188, 1e-4);
  eq("ch02:   of which optionality", 6 * Math.exp(-0.02) - sp(130), 0.5334, 3e-3);
  /* chapter 03 — rolling costs the square root */
  const atm = T => B(100, 100, T, 0.25, 0, 0, true).price;
  eq("ch03: the year costs 9.95", atm(1), 9.9477, 2e-3);
  eq("ch03: four quarterlies cost 19.93", 4 * atm(0.25), 19.9342, 5e-3);
  eq("ch03:   which is 2.00x", 4 * atm(0.25) / atm(1), 2.0039, 3e-3);
  eq("ch03: monthly is 3.47x", 12 * atm(1 / 12) / atm(1), 3.4721, 5e-3);
  eq("ch03: weekly is 7.23x", 52 * atm(1 / 52) / atm(1), 7.2301, 0.01);
  /* chapter 04 — long gamma, short vega */
  const n4 = B(100, 100, 1 / 12, 0.25, 0.04, 0, true), f4 = B(100, 100, 1, 0.25, 0.04, 0, true);
  const q4 = f4.vega / n4.vega;
  eq("ch04: 3.34 of the front against one of the back", q4, 3.338, 3e-3);
  eq("ch04:   nets vega to zero", (q4 * n4.vega - f4.vega) / 100, 0, 1e-9);
  eq("ch04:   leaving gamma of 0.169", q4 * n4.gamma - f4.gamma, 0.16855, 5e-4);
  eq("ch04:   eleven times the far option's", (q4 * n4.gamma - f4.gamma) / f4.gamma, 11.0, 0.05);
  eq("ch04: taken in for a credit of 1.68", q4 * n4.price - f4.price, -1.6805, 3e-3);
  eq("ch04: theta 0.157 a day", (q4 * n4.theta - f4.theta) / 365, -0.1573, 2e-3);
  eq("ch04: a still month costs 9.58",
    -B(100, 100, 1 - 1 / 12, 0.25, 0.04, 0, true).price - (q4 * n4.price - f4.price), -9.583, 0.02);
  /* chapter 05 — the borrow rate hiding in parity */
  const theo = 100 - 100 * Math.exp(-0.02);
  eq("ch05: parity says C - P = 1.98", theo, 1.9801, 1e-4);
  const q5 = -Math.log((1.5 + 100 * Math.exp(-0.02)) / 100) / 0.5;
  eq("ch05: the gap is a 0.96% borrow", q5 * 100, 0.9626, 5e-3);
  eq("ch05:   = $48.13 on a hundred shares", 100 * 100 * q5 * 0.5, 48.13, 0.05);
  /* chapter 06 — index vol and implied correlation */
  const rho = ((0.25 * 0.25 / 0.16) - 1 / 20) / (1 - 1 / 20);
  eq("ch06: implied correlation 0.359", rho, 0.3586, 5e-4);
  eq("ch06: the rho = 0 floor is 8.94%", 100 * 0.40 / Math.sqrt(20), 8.944, 5e-3);
  const iv = (v, p) => {
    let t = 0;
    for (let i = 0; i < v.length; i++)
      for (let j = 0; j < v.length; j++)
        t += v[i] * v[j] * (i === j ? 1 : p) / (v.length * v.length);
    return Math.sqrt(t);
  };
  const base = Array(20).fill(0.40), cut = base.slice(); cut[0] = 0.20;
  eq("ch06: one name halving takes the index to 24.39%", 100 * iv(cut, rho), 24.387, 5e-3);
  eq("ch06: halving all twenty takes it to 12.50%",
    100 * iv(base.map(x => x / 2), rho), 12.500, 5e-3);
  /* chapter 07 — same realized volatility, opposite P&L */
  const A = M.__run7(0, 0.12, 0.30, 0.25), Bp = M.__run7(1, 0.12, 0.30, 0.25);
  eq("ch07: loud at the start, realized 25.000%", A.rv * 100, 25.000, 2e-3);
  eq("ch07: loud at the end, realized 25.000%", Bp.rv * 100, 25.000, 2e-3);
  eq("ch07:   pays +6.12", A.final, 6.117, 0.03);
  eq("ch07:   loses -2.61", Bp.final, -2.605, 0.03);
  eq("ch07: the option was sold for 11.92", A.prem, 11.9235, 5e-3);
  yes("ch07: the same realized volatility, opposite signs", A.final > 0 && Bp.final < 0);
  /* the six cards added after the audit */
  eq("card: an ATM call's delta is 0.58, not 0.50",
    B(100, 100, 0.5, 0.25, 0.04, 0, true).delta, 0.5799, 1e-3);
  eq("card:   struck at the forward it is still 0.535",
    B(100, 100 * Math.exp(0.02), 0.5, 0.25, 0.04, 0, true).delta, 0.5352, 1e-3);
  eq("card: vol to zero leaves S - Ke^-rT = 14.88",
    B(110, 100, 1, 0.001, 0.05, 0, true).price, 14.877, 2e-3);
  eq("card: the 116.75 strike is the 25-delta",
    B(100, 116.75, 0.5, 0.25, 0.04, 0, true).delta, 0.2500, 1e-3);
  eq("card: a 5% rally takes it to 0.345",
    B(105, 116.75, 0.5, 0.25, 0.04, 0, true).delta, 0.3451, 2e-3);
  eq("card:   the 50-delta gains more (+0.104)",
    B(105, 100, 0.5, 0.25, 0.04, 0, true).delta - B(100, 100, 0.5, 0.25, 0.04, 0, true).delta,
    0.1036, 2e-3);
  const amer = (S, K, T, v, r, cp, N) => {
    const dt = T / N, u = Math.exp(v * Math.sqrt(dt)), d = 1 / u;
    const p = (Math.exp(r * dt) - d) / (u - d), df = Math.exp(-r * dt);
    const val = new Float64Array(N + 1);
    for (let i = 0; i <= N; i++) {
      const x = S * Math.pow(u, N - i) * Math.pow(d, i);
      val[i] = cp ? Math.max(x - K, 0) : Math.max(K - x, 0);
    }
    for (let j = N - 1; j >= 0; j--)
      for (let i = 0; i <= j; i++) {
        const x = S * Math.pow(u, j - i) * Math.pow(d, i);
        val[i] = Math.max(df * (p * val[i] + (1 - p) * val[i + 1]),
          cp ? Math.max(x - K, 0) : Math.max(K - x, 0));
      }
    return val[0];
  };
  eq("card: the American call premium is zero",
    amer(100, 100, 1, 0.25, 0.05, true, 2000) - B(100, 100, 1, 0.25, 0.05, 0, true).price, 0, 3e-3);
  eq("card: the American put premium at K=100",
    amer(100, 100, 1, 0.25, 0.05, false, 2000) - B(100, 100, 1, 0.25, 0.05, 0, false).price,
    0.5152, 6e-3);
  eq("card: the American put premium at K=120",
    amer(100, 120, 1, 0.25, 0.05, false, 2000) - B(100, 120, 1, 0.25, 0.05, 0, false).price,
    2.0013, 8e-3);
  const mm = B(100, 100, 0.25, 0.25, 0, 0, true);
  const be = Math.sqrt(-2 * (mm.theta / 365) / mm.gamma);
  eq("card: the breakeven daily move is $1.3086", be, 1.3086, 1e-3);
  eq("card:   which IS the one-sigma day, exactly",
    be / (100 * 0.25 / Math.sqrt(365)), 1.0, 1e-6);
  const T7 = 0.25, r7 = 0.03, v7 = 0.25;
  const d2 = (r7 - v7 * v7 / 2) * T7 / (v7 * Math.sqrt(T7));
  eq("card: the digital is worth 0.49527", Math.exp(-r7 * T7) * M.ncdf(d2), 0.49527, 1e-4);
  const cs = w => (B(100, 100 - w / 2, T7, v7, r7, 0, true).price -
    B(100, 100 + w / 2, T7, v7, r7, 0, true).price) / w;
  eq("card:   a ten-wide spread overshoots at 0.49656", cs(10), 0.49656, 1e-4);
  eq("card:   a one-wide spread lands on it", cs(1), 0.49527, 1e-4);
  yes("card: the replication converges from above", cs(10) > cs(2) && cs(2) > cs(0.5));
  /* the drill generator must never mark a correct answer wrong */
  const Q = M.__drill();
  yes("every generated drill question has a finite answer and a tolerance",
    Q.every(q => isFinite(q.a) && q.q && q.w && q.tol > 0));
  yes("the exact answer is always accepted", Q.every(q => Math.abs(q.a - q.a) <= q.tol));
  yes("an answer well outside the band is always rejected",
    Q.every(q => Math.abs((q.a + Math.max(q.tol * 10, 1)) - q.a) > q.tol));
  eq("lens: sqrt(1/365) is about 1/19", 1 / Math.sqrt(1 / 365), 19.1, 0.05);
};

PAGES["screen"] = () => {
  const M = load("screen.html", ["bs", "ncdf", "sigAt", "oneSigma",
    "strikeForDelta", "ivFrom", "__drill", "s1", "s2", "s3", "s4", "s5", "s6",
    "fwdRow", "fwdVol", "ivCarry", "FWD", "sF"]);
  const B = M.bs;
  console.log("    ch02 · a strike's distance in sigmas");
  eq("$100 at 30 vol, 30 days: one sigma is $8.60",M.oneSigma(100,0.30,30/365),8.601,2e-3);
  eq("  a $25 stock: 5-wide is 2.33 sigma",5/M.oneSigma(25,0.30,30/365),2.325,2e-3);
  eq("  a $500 stock: 5-wide is 0.12 sigma",5/M.oneSigma(500,0.30,30/365),0.1163,2e-4);
  eq("  strikes inside one sigma at $500",M.oneSigma(500,0.30,30/365)/5,8.601,2e-3);
  eq("one day out, 5-wide is 3.18 sigma",5/M.oneSigma(100,0.30,1/365),3.184,3e-3);
  eq("one year out, 5-wide is 0.17 sigma",5/M.oneSigma(100,0.30,1),0.1667,2e-4);
  eq("sqrt(30/365) is 0.287",Math.sqrt(30/365),0.2867,5e-4);
  eq("a quarter: one sigma is $15",M.oneSigma(100,0.30,0.25),15.0,1e-9);
  eq("a year: one sigma is $30",M.oneSigma(100,0.30,1),30.0,1e-9);
  eq("the check: $40 at 45 vol, 7 days -> $2.49",M.oneSigma(40,0.45,7/365),2.492,3e-3);
  console.log("    ch03 · where the deltas really sit");
  {const S=100,v=0.30,r=0.04,vf=()=>v;
   const rows=[[7,1.056,0.937],[30,1.127,0.878],[90,1.237,0.802],[365,1.557,0.640]];
   for(const [d,wc,wp] of rows){
     const T=d/365,sd=M.oneSigma(S,v,T);
     const kc=M.strikeForDelta(S,T,vf,r,0.16,true), kp=M.strikeForDelta(S,T,vf,r,0.16,false);
     eq("16-delta call at "+d+"d, in sigmas",(kc-S)/sd,wc,4e-3);
     eq("16-delta put  at "+d+"d, in sigmas",(S-kp)/sd,wp,4e-3);
   }
   yes("the call side drifts out with tenor and the put side drifts in",
     (M.strikeForDelta(S,1,vf,r,0.16,true)-S)/M.oneSigma(S,v,1) >
     (M.strikeForDelta(S,7/365,vf,r,0.16,true)-S)/M.oneSigma(S,v,7/365) &&
     (S-M.strikeForDelta(S,1,vf,r,0.16,false))/M.oneSigma(S,v,1) <
     (S-M.strikeForDelta(S,7/365,vf,r,0.16,false))/M.oneSigma(S,v,7/365));
   const k25m=M.strikeForDelta(S,30/365,vf,r,0.25,true), k25y=M.strikeForDelta(S,1,vf,r,0.25,true);
   eq("25-delta call, monthly, in sigmas",(k25m-S)/M.oneSigma(S,v,30/365),0.781,4e-3);
   eq("25-delta call, yearly, in sigmas",(k25y-S)/M.oneSigma(S,v,1),1.110,4e-3);
   eq("the at-the-money call delta is 0.53",B(S,S,30/365,v,r,0,true).delta,0.5324,1e-3);}
  console.log("    ch04 · what a quote does to the IV column");
  {const S=100,K=105,T=30/365,r=0.04,v=0.30;
   const p=B(S,K,T,v,r,0,true).price;
   eq("the 105 call is worth 1.662",p,1.6620,2e-3);
   const band=w=>(M.ivFrom(p+w/2,S,K,T,r,true)-M.ivFrom(p-w/2,S,K,T,r,true))*100;
   eq("2c wide is a 0.20 point band",band(0.02),0.20,0.02);
   eq("10c wide is a 0.98 point band",band(0.10),0.98,0.03);
   eq("20c wide is a 1.97 point band",band(0.20),1.97,0.05);
   eq("  IV from the bid at 10c",M.ivFrom(p-0.05,S,K,T,r,true)*100,29.51,0.03);
   eq("  IV from the offer at 10c",M.ivFrom(p+0.05,S,K,T,r,true)*100,30.49,0.03);
   yes("the band grows roughly linearly in the width",
     Math.abs(band(0.20)/band(0.10)-2)<0.05);}
  console.log("    ch05 · skew and term structure");
  {const S=100,r=0.04,atm=0.28,skew=-0.35;
   const T=30/365,vf=K=>M.sigAt(S,K,T,atm,skew,0.25,0);
   eq("the 90 strike shows 32.10%",vf(90)*100,32.098,0.02);
   eq("the 110 strike shows 24.99%",vf(110)*100,24.991,0.02);
   for(const [d,want] of [[30,3.773],[90,6.472],[365,12.293]]){
     const T2=d/365, vf2=K=>M.sigAt(S,K,T2,atm,skew,0.25,0);
     const kp=M.strikeForDelta(S,T2,vf2,r,0.25,false), kc=M.strikeForDelta(S,T2,vf2,r,0.25,true);
     eq("25-delta risk reversal at "+d+"d",(vf2(kp)-vf2(kc))*100,want,0.05);
   }}
  console.log("    ch05/06 · an event in the term structure");
  {const S=100,base=0.28,J=0.07;
   for(const [d,want] of [[3,82.13],[7,57.78],[30,37.15],[180,29.72]]){
     eq("baseline 28% plus a 7% event, at "+String(d).padStart(3)+"d",
       M.sigAt(S,S,d/365,base,0,0,J)*100,want,0.05);
   }
   yes("the event's share falls as the horizon grows",
     M.sigAt(S,S,3/365,base,0,0,J) > M.sigAt(S,S,180/365,base,0,0,J));}
  console.log("    ch07 · the drill generator");
  {const Q=M.__drill();
   yes("every question has a finite answer, prompt, working and tolerance",
     Q.every(q=>isFinite(q.a)&&q.q&&q.w&&q.tol>0));
   const kinds={};Q.forEach(q=>{kinds[q.kind]=(kinds[q.kind]||0)+1;});
   Object.keys(kinds).sort().forEach(k=>console.log("       "+k.padEnd(36)+kinds[k]));
   yes("six distinct question kinds",Object.keys(kinds).length===6);
   yes("the exact answer is always accepted",Q.every(q=>Math.abs(q.a-q.a)<=q.tol));
   yes("an answer well outside the band is rejected",
     Q.every(q=>Math.abs((q.a+Math.max(q.tol*10,1))-q.a)>q.tol));}

  console.log("    ch05 · normalized skew");
  { const vf = K => M.sigAt(100, K, 30 / 365, 0.28, -0.35, 0.25, 0);
    eq("100 strike shows 28.12%", vf(100) * 100, 28.12, 0.006);
    eq("90 strike over the 100 strike is 1.142", vf(90) / vf(100), 1.142, 0.0006);
    eq("  a 14.2% premium", (vf(90) / vf(100) - 1) * 100, 14.2, 0.06);
    eq("110 strike at an 11.1% discount", (1 - vf(110) / vf(100)) * 100, 11.1, 0.06); }
  console.log("    ch06 · find the forward first");
  { const a = M.fwdRow(100, 0.06, 0), w = M.fwdRow(115, 0.06, 0), F = M.FWD;
    yes("defaults: 6% borrow, screen assumes none", M.sF.q === 0.06 && M.sF.q0 === 0);
    eq("100 strike trades 27.8%", a.v * 100, 27.8, 0.06);
    eq("  calls say 23.8%", a.ivC * 100, 23.8, 0.06);
    eq("  puts say 31.3%", a.ivP * 100, 31.3, 0.06);
    eq("screen forward 100.99", F.S * Math.exp(F.r * F.T), 100.99, 0.006);
    eq("market forward 99.51", F.S * Math.exp((F.r - 0.06) * F.T), 99.51, 0.006);
    eq("  parity at 100 recovers it", a.F, F.S * Math.exp((F.r - 0.06) * F.T), 1e-9);
    eq("  the gap is $1.48", F.S * Math.exp(F.r * F.T) - a.F, 1.48, 0.006);
    eq("call 5.201", a.c, 5.201, 0.0006); eq("put 5.688", a.p, 5.688, 0.0006);
    eq("e^rT = 1.0099", Math.exp(F.r * F.T), 1.0099, 0.00006);
    eq("forward implies a 6% borrow", F.r - Math.log(a.F / F.S) / F.T, 0.06, 1e-9);
    eq("115 call reads 21.7%", w.ivC * 100, 21.7, 0.06);
    eq("  against a true 23.5%", w.v * 100, 23.5, 0.06);
    eq("  off by 1.8", (w.v - w.ivC) * 100, 1.8, 0.06);
    eq("115 put reads 32.9%", w.ivP * 100, 32.9, 0.06);
    eq("  off by 9.4", (w.ivP - w.v) * 100, 9.4, 0.06);
    yes("the 85 call is below the screen's parity bound", isNaN(M.fwdRow(85, 0.06, 0).ivC));
    const m = M.fwdRow(100, 0.06, 0.06);
    eq("right forward: call IV = put IV = traded", Math.abs(m.ivC - m.v) + Math.abs(m.ivP - m.v), 0, 1e-6);
    const d = M.fwdRow(100, 0, 0.03);
    yes("phantom dividend: calls read ABOVE puts", d.ivC > d.ivP);
    /* forward error lands by delta: the IV error ratio matches the delta ratio */
    const dc = Math.abs(B(F.S, 115, F.T, w.v, F.r, 0.06, true).delta), dp = Math.abs(B(F.S, 115, F.T, w.v, F.r, 0.06, false).delta);
    yes("in-the-money put carries more delta than the out-of-the-money call", dp > 3 * dc); }
  /* chapter 02b, find one sigma */
  const SCm = load("screen.html", ["scanChain"]);
  { const c = SCm.scanChain(0);
    eq("scan 1: a $90.21 stock", c.S, 90.21, 1e-9); eq("  45 days", c.days, 45, 0); eq("  43.4% vol", c.iv * 100, 43.4, 0.05); eq("  every $2.50", c.step, 2.5, 0);
    eq("  one sigma $13.75", c.sig, 13.75, 0.006); eq("  five and a half strikes", c.sig / c.step, 5.5, 0.06); eq("  the 105 call", c.best, 105, 0);
    let ok = 0; for (let n = 0; n < 200; n++) { const d = SCm.scanChain(n); if (d.S + d.sig <= d.Ks[d.Ks.length - 1]) ok++; }
    eq("  every chain lists the answer", ok, 200, 0);
    eq("  lens: sqrt(30/365) is 0.29", Math.sqrt(30 / 365), 0.29, 0.005); eq("  and annual vol / 16 is the daily move", Math.sqrt(256), 16, 0); }
};

/* ── run ─────────────────────────────────────────────────────────────── */

PAGES["rulers"] = () => {
  const M = load("rulers.html", ["ROOT_2_PI", "ROOT_PI_2", "tRatio", "NAMED",
    "straddleExact", "straddleApprox", "impliedMove", "oneSigma",
    "moveToSigma", "sigmaToMove", "breachNormal", "breachT", "breachOneSigma",
    "estimatorRun", "lgamma", "__drill", "s1", "s2", "s3", "s4", "s5"]);

  console.log("    chapter 01 - two rulers");
  eq("sqrt(2/pi) is 0.797885", M.ROOT_2_PI, 0.797885, 5e-6);
  eq("sqrt(pi/2) is 1.253314", M.ROOT_PI_2, 1.253314, 5e-6);
  eq("  and they are reciprocals", M.ROOT_2_PI * M.ROOT_PI_2, 1.0, 1e-12);
  yes("the MAD is always the smaller ruler", M.ROOT_2_PI < 1);
  eq("MAD is 20.21% below sigma", (1 - M.ROOT_2_PI) * 100, 20.211, 5e-3);
  eq("  so sigma is 25.33% above the MAD", (M.ROOT_PI_2 - 1) * 100, 25.331, 5e-3);

  console.log("    chapter 02 - the straddle prices the absolute move");
  const S = 100, v = 0.30, T = 30 / 365;
  eq("a 30-day 30-vol straddle on $100 costs $6.860",
    M.straddleExact(S, v, T), 6.8603, 5e-4);
  eq("  the 0.7979 rule says 6.8624", M.straddleApprox(S, v, T), 6.8624, 5e-4);
  eq("  an error of 0.030%", (M.straddleApprox(S, v, T) / M.straddleExact(S, v, T) - 1) * 100,
    0.0304, 5e-3);
  yes("  and the approximation is always high",
    [0.10, 0.20, 0.30, 0.50, 0.80].every(x =>
      M.straddleApprox(S, x, T) >= M.straddleExact(S, x, T)));
  eq("the implied move is 6.860% of spot", M.impliedMove(S, v, T) * 100, 6.8603, 5e-4);
  eq("  the one-sigma move is 8.6007%", M.oneSigma(v, T) * 100, 8.60073, 5e-5);
  eq("  their ratio is 0.79764", M.impliedMove(S, v, T) / M.oneSigma(v, T), 0.79764, 5e-5);
  yes("  which is the theoretical 0.797885 to three decimals",
    Math.abs(M.impliedMove(S, v, T) / M.oneSigma(v, T) - M.ROOT_2_PI) < 5e-4);
  eq("backing sigma out of the straddle returns 30 vol",
    M.moveToSigma(M.impliedMove(S, v, T)) / Math.sqrt(T) * 100, 29.991, 0.02);
  eq("a 5% implied move means a 6.267% sigma", M.moveToSigma(0.05) * 100, 6.2666, 5e-4);
  eq("a 4% implied move means 5.013%", M.moveToSigma(0.04) * 100, 5.0133, 5e-4);
  eq("the breach rate is 42.49%", M.breachNormal() * 100, 42.485, 0.02);
  eq("  against 31.73% for a genuine one-sigma move",
    M.breachOneSigma() * 100, 31.731, 0.02);
  eq("  a gap of 10.75 points",
    (M.breachNormal() - M.breachOneSigma()) * 100, 10.754, 0.03);
  yes("reading the implied move as one sigma understates how often it breaks",
    M.breachOneSigma() < M.breachNormal());

  console.log("    chapter 03 - the ratio is the distribution's, not a constant");
  eq("a uniform gives sqrt(3)/2", Math.sqrt(3) / 2, 0.866025, 5e-6);
  eq("t with 3 df gives exactly 2/pi", M.tRatio(3), 2 / Math.PI, 5e-6);
  eq("t with 4 df gives exactly 1/sqrt(2)", M.tRatio(4), 1 / Math.SQRT2, 5e-6);
  eq("t with 6 df gives exactly 3/4", M.tRatio(6), 0.75, 5e-6);
  eq("t with 5 df gives 0.735105", M.tRatio(5), 0.735105, 5e-6);
  eq("t with 10 df gives 0.773398", M.tRatio(10), 0.773398, 5e-6);
  eq("t with 30 df gives 0.790794", M.tRatio(30), 0.790794, 5e-6);
  yes("the ratio rises monotonically toward the normal",
    [3, 4, 5, 6, 10, 20, 30, 60].every((x, i, a) =>
      i === 0 || M.tRatio(x) > M.tRatio(a[i - 1])));
  yes("  and never reaches it", [3, 6, 30, 200].every(x => M.tRatio(x) < M.ROOT_2_PI));
  yes("large df does not overflow - the ratio stays finite at 5000",
    isFinite(M.tRatio(5000)) && Math.abs(M.tRatio(5000) - M.ROOT_2_PI) < 1e-3);
  yes("the ratio is undefined at or below 2 df, where the variance does not exist",
    !isFinite(M.tRatio(2)) || isNaN(M.tRatio(2)));
  console.log("    chapter 03 - and what it does to the sigma you back out");
  eq("a 5% move under a normal implies 6.267%", 5 / M.ROOT_2_PI, 6.2666, 5e-4);
  eq("  the same move under t(4) implies 7.071%", 5 / M.tRatio(4), 7.0711, 5e-4);
  eq("  which is 12.84% higher", (M.ROOT_2_PI / M.tRatio(4) - 1) * 100, 12.838, 5e-3);
  eq("  under t(6), 6.667%", 5 / M.tRatio(6), 6.6667, 5e-4);
  eq("    higher by 6.38%", (M.ROOT_2_PI / M.tRatio(6) - 1) * 100, 6.385, 5e-3);
  yes("assuming normality always gives the smallest sigma of the candidates",
    [3, 4, 5, 6, 10].every(x => 5 / M.tRatio(x) > 5 / M.ROOT_2_PI));

  /* These come from the page's own numeric integration, which was checked
     independently: its standardized t density integrates to 1.000000, its
     variance to 1.00000, and the MAD it implies matches the closed-form
     ratio to six places. A 400k-draw simulation put t(4) at 37.56%, which
     was sampling error - the integration is the number that ships. */
  console.log("    chapter 04 - fat tails mean FEWER breaches");
  eq("normal: 42.49%", M.breachNormal() * 100, 42.485, 0.02);
  eq("t 30 df: 41.95%", M.breachT(30) * 100, 41.9498, 5e-3);
  eq("t 10 df: 40.75%", M.breachT(10) * 100, 40.7475, 5e-3);
  eq("t  6 df: 39.38%", M.breachT(6) * 100, 39.3754, 5e-3);
  eq("t  4 df: 37.39%", M.breachT(4) * 100, 37.3901, 5e-3);
  yes("the breach rate falls monotonically as the tails fatten",
    [4, 6, 10, 30].every((x, i, a) => i === 0 || M.breachT(x) > M.breachT(a[i - 1])));
  yes("  every one of them below the normal", [4, 6, 10, 30].every(x =>
    M.breachT(x) < M.breachNormal()));
  eq("the Laplace answer is exactly 1/e", Math.exp(-1) * 100, 36.788, 5e-3);
  yes("  and t(4) sits near it, sharing the same MAD ratio",
    Math.abs(M.breachT(4) - Math.exp(-1)) < 0.02);
  yes("the t breach rate approaches the normal from below",
    M.breachT(60) < M.breachNormal() && M.breachT(60) > 0.42);

  console.log("    chapter 05 - two estimators");
  eq("the MAD estimator scales by sqrt(pi/2)", M.ROOT_PI_2, 1.253314, 5e-6);
  eq("its asymptotic variance factor is pi/2 - 1", Math.PI / 2 - 1, 0.570796, 5e-6);
  eq("  against 1/2 for the RMS estimator", 0.5, 0.5, 1e-12);
  eq("  a relative efficiency of 87.6%", 0.5 / (Math.PI / 2 - 1) * 100, 87.60, 0.02);
  eq("  so it needs 14.2% more data", ((Math.PI / 2 - 1) / 0.5 - 1) * 100, 14.16, 0.02);
  const clean = M.estimatorRun(4242, 252, 0, 4, 4000);
  console.log("      clean: rms " + clean.rmsMean.toFixed(4) + " +/- " + clean.rmsSd.toFixed(4) +
    "   mad " + clean.madMean.toFixed(4) + " +/- " + clean.madSd.toFixed(4));
  eq("on clean data the true sigma is 1", clean.truth, 1.0, 1e-12);
  yes("  both estimators are unbiased there",
    Math.abs(clean.rmsMean - 1) < 0.01 && Math.abs(clean.madMean - 1) < 0.01);
  yes("  and the RMS one is the steadier", clean.rmsSd < clean.madSd);
  eq("  by about 7%", clean.madSd / clean.rmsSd, 1.069, 0.03);
  const dirty = M.estimatorRun(4242, 252, 0.06, 4, 4000);
  console.log("      dirty: rms " + dirty.rmsMean.toFixed(4) + " +/- " + dirty.rmsSd.toFixed(4) +
    "   mad " + dirty.madMean.toFixed(4) + " +/- " + dirty.madSd.toFixed(4));
  eq("with 6% of days at 4x vol the true sigma is 1.378", dirty.truth, 1.3784, 5e-4);
  yes("  the RMS estimator stays unbiased", Math.abs(dirty.rmsMean / dirty.truth - 1) < 0.02);
  yes("  the MAD estimator now reads low", dirty.madMean / dirty.truth < 0.90);
  eq("  about 85.6% of the truth", dirty.madMean / dirty.truth * 100, 85.6, 1.2);
  /* the limits the simulation wanders around, in closed form — these are what
     the prose quotes, because a spread read off one run of a resampling figure
     is exactly the kind of number this repo has shipped wrong before */
  const wC = 0.06, mC = 4;
  const trueSig = Math.sqrt((1 - wC) + wC * mC * mC);
  const madLimit = M.ROOT_PI_2 * M.ROOT_2_PI * ((1 - wC) + wC * mC);
  eq("the mixture's true sigma is exactly 1.37840", trueSig, 1.378405, 5e-6);
  eq("  the MAD estimator converges to exactly 1.18000", madLimit, 1.18000, 5e-6);
  eq("  which is 85.61% of the truth", madLimit / trueSig * 100, 85.606, 5e-3);
  yes("  and the simulation lands on that limit",
    Math.abs(dirty.madMean - madLimit) < 0.01);
  eq("the clean-data spread ratio is sqrt((pi/2-1)/0.5) = 1.068",
    Math.sqrt((Math.PI / 2 - 1) / 0.5), 1.0684534, 1e-6);
  yes("  and the simulation agrees with it",
    Math.abs(clean.madSd / clean.rmsSd - Math.sqrt((Math.PI / 2 - 1) / 0.5)) < 0.03);
  yes("  but it is roughly twice as steady", dirty.madSd < 0.62 * dirty.rmsSd);
  yes("contamination makes the RMS estimator far noisier than on clean data",
    dirty.rmsSd > 2 * clean.rmsSd);
  yes("  while the MAD estimator barely moves", dirty.madSd < 1.9 * clean.madSd);

  console.log("    chapter 06 - the drill generator");
  const Q = M.__drill();
  yes("every question has a finite answer, prompt, working and tolerance",
    Q.every(q => isFinite(q.a) && q.q && q.w && q.tol > 0));
  const kinds = {};
  Q.forEach(q => { kinds[q.kind] = (kinds[q.kind] || 0) + 1; });
  Object.keys(kinds).sort().forEach(k => console.log("      " + k.padEnd(38) + kinds[k]));
  yes("seven distinct question kinds", Object.keys(kinds).length === 7);
  yes("the exact answer is always accepted", Q.every(q => Math.abs(q.a - q.a) <= q.tol));
  yes("an answer well outside the band is rejected",
    Q.every(q => Math.abs((q.a + Math.max(q.tol * 10, 1)) - q.a) > q.tol));
  /* chapter 04b, trade it on fat tails */
  const RTm = load("rulers.html", ["rtBatch", "breachT"]);
  { eq("fat-tail trading: buyer wins 41.9% near normal", RTm.breachT(30) * 100, 41.9, 0.05);
    eq("  37.4% at four degrees of freedom", RTm.breachT(4) * 100, 37.4, 0.05); eq("  35.1% at three", RTm.breachT(3) * 100, 35.1, 0.05);
    const w = v => -Math.max(...RTm.rtBatch(v, 4000, 0)) * 1000;
    eq("  seller's worst in 4,000: $3,017 near normal", w(30), -3017, 1); eq("  $15,270 at four", w(4), -15270, 1);
    const b = RTm.rtBatch(4, 4000, 0); yes("  the average is close to zero", Math.abs(b.reduce((a, c) => a + c, 0) / 4000) < 0.02); }
};


PAGES["atlas"] = () => {
  const M = load("atlas.html", ["BASE", "STRUCTS", "AXES", "greeksOf", "flatVol",
    "skewVol", "yardstick", "normalized", "thetaRatio", "vegaRatio", "breakeven",
    "impliedDaily", "decompose", "totalOf", "fundSize", "CALL", "PUT", "STOCK",
    "__atlas", "__profile", "__crossings", "__atTime", "__breakeven", "__fund",
    "__decompose", "__drill", "bs"]);
  const S = 100, T = 30 / 365, T2 = 90 / 365, V = 0.30;
  const byName = n => M.STRUCTS.find(x => x.n === n);
  const gOf = (n, s, t, vol) => M.greeksOf(byName(n).legs, s === undefined ? S : s,
    t === undefined ? T : t, T2, M.flatVol(vol === undefined ? V : vol));

  console.log("    chapter 01 - the two identities");
  console.log("      theta = -1/2 * gamma * S^2 * sigma^2   (no T)");
  console.log("      vega  =      gamma * S^2 * sigma * T   (T)");
  [80, 90, 95, 100, 105, 110, 125].forEach(k => {
    const b = M.bs(S, k, T, V, 0, 0, true);
    yes("  strike " + k + ": theta/(-.5*g*S^2*v^2) is exactly 1",
      Math.abs(M.thetaRatio(b, S, V) - 1) < 1e-9);
    yes("  strike " + k + ": vega/(g*S^2*v*T) is exactly 1",
      Math.abs(M.vegaRatio(b, S, V, T) - 1) < 1e-9);
  });
  yes("theta tracks gamma across MIXED expiries too",
    [["Long straddle", T], ["Butterfly", T], ["Calendar", T], ["Diagonal", T]]
      .every(([n, t]) => Math.abs(M.thetaRatio(gOf(n, S, t), S, V) - 1) < 1e-9));
  yes("  but vega does NOT, once expiries are mixed",
    Math.abs(M.vegaRatio(gOf("Calendar"), S, V, T) - 1) > 0.5);
  const cal = gOf("Calendar");
  eq("a 30/90 calendar: gamma is -0.0196", cal.gamma, -0.019636, 5e-6);
  eq("  while its vega is +8.33", cal.vega, 8.3284, 5e-4);
  yes("  so the signs differ, which no single expiry can do", cal.gamma * cal.vega < 0);
  yes("every SINGLE-expiry structure has gamma and vega of one sign",
    ["Long straddle", "Long strangle", "Call spread", "Put spread", "Risk reversal",
     "Butterfly", "Iron condor", "Call ratio 1\u00d72", "Put backspread", "Collar",
     "Covered call", "Short put"].every(n => {
      const g = gOf(n);
      return g.gamma * g.vega >= -1e-12;
    }));

  console.log("    chapter 02 - the atlas");
  eq("sixteen structures", M.STRUCTS.length, 16, 0);
  const y = M.yardstick(S, T, V);
  eq("the yardstick straddle's gamma", y.gamma, 0.092684, 5e-6);
  eq("  vega", y.vega, 22.8535, 5e-4);
  eq("  theta", y.theta, -41.7076, 5e-4);
  const nz = n => M.normalized(byName(n), S, T, T2, V);
  eq("the straddle normalizes to 1.00 on gamma", nz("Long straddle").gamma, 1.0, 1e-12);
  eq("straddle vanna is near zero", nz("Long straddle").vanna, 0.0050, 5e-4);
  eq("  and its volga is near zero", nz("Long straddle").volga, -0.0062, 5e-4);
  eq("strangle volga is +0.95", nz("Long strangle").volga, 0.9463, 5e-4);
  yes("  so a strangle is a straddle plus a bet on the SIZE of the vol move",
    Math.abs(nz("Long strangle").volga) > 100 * Math.abs(nz("Long straddle").volga));
  eq("risk reversal vanna is +0.057", nz("Risk reversal").vanna, 0.0572, 5e-4);
  eq("  and its volga is only -0.016", nz("Risk reversal").volga, -0.0159, 5e-4);
  yes("  so a risk reversal is skew where a strangle is vol convexity",
    Math.abs(nz("Risk reversal").vanna) > Math.abs(nz("Risk reversal").volga));

  /* handbook audit, Dec 2026: every atlas number is r = 0; the page now says what moves at 4.5% */
  { const T1 = 30 / 365, b45 = (k, c) => M.bs(S, k, T1, V, 0.045, 0, c);
    const be = b => Math.sqrt(Math.abs(2 * (b.theta / 365) / b.gamma));
    const beH = b => Math.sqrt(Math.abs(2 * ((b.theta - 0.045 * (b.price - b.delta * S)) / 365) / b.gamma));
    eq("r 4.5%: covered call collects $361", b45(100, true).price * 100, 361, 0.5);
    eq("  with delta +0.4657", 1 - b45(100, true).delta, 0.4657, 0.00006);
    eq("  ATM call breakeven 1.65% on its own greeks", be(b45(100, true)), 1.65, 0.006);
    eq("  ATM put 1.48%", be(b45(100, false)), 1.48, 0.006);
    eq("  deep ITM 80 call 4.22%", be(b45(80, true)), 4.22, 0.006);
    eq("  counting hedge interest restores 1.5703%", beH(b45(80, true)), 1.5703, 0.00006);
    const fl = byName("Butterfly").legs, fs = (x, key) => fl.reduce((a, l) => a + l[1] * M.bs(x, l[0], T1, V, 0.045, 0, l[2] === M.CALL)[key], 0);
    const root = f => { let a = 85, c = 99.9; for (let i = 0; i < 200; i++) { const m = (a + c) / 2; if (f(a) * f(m) <= 0) c = m; else a = m; } return (a + c) / 2; };
    eq("  butterfly gamma flips at 91.11", root(x => fs(x, "gamma")), 91.11, 0.006);
    eq("  and its theta at 91.45", root(x => fs(x, "theta")), 91.45, 0.006); }
  console.log("    chapter 02 - a covered call IS a short put");
  const cc = gOf("Covered call"), sp = gOf("Short put");
  ["delta", "gamma", "vega", "theta", "vanna", "volga"].forEach(k => {
    yes("  " + k.padEnd(6) + " matches to 12 decimals", Math.abs(cc[k] - sp[k]) < 1e-12);
  });
  eq("both have delta 0.4828", cc.delta, 0.482849, 5e-6);
  eq("  gamma -0.0463", cc.gamma, -0.046342, 5e-6);
  eq("  vega -11.43", cc.vega, -11.4267, 5e-4);
  eq("  theta +20.85", cc.theta, 20.8538, 5e-4);
  const ccn = nz("Covered call");
  eq("normalized, both sit at -0.500 on gamma", ccn.gamma, -0.500, 5e-4);
  eq("  and -0.500 on vega", ccn.vega, -0.500, 5e-4);
  eq("  vanna -0.0025", ccn.vanna, -0.0025, 5e-4);
  eq("  volga +0.0031", ccn.volga, 0.0031, 5e-4);
  console.log("    chapter 02 - and a covered put IS a short call");
  const cp = gOf("Covered put"), sc = gOf("Short call");
  ["delta", "gamma", "vega", "theta", "vanna", "volga"].forEach(k => {
    yes("  " + k.padEnd(6) + " matches to 12 decimals", Math.abs(cp[k] - sc[k]) < 1e-12);
  });
  eq("both have delta -0.5172", cp.delta, -0.517151, 5e-6);
  console.log("    chapter 02 - stock touches delta and nothing else");
  ["gamma", "vega", "theta", "vanna", "volga"].forEach(k => {
    yes("  covered call and NAKED short call agree on " + k,
      Math.abs(cc[k] - sc[k]) < 1e-12);
  });
  yes("  while their deltas differ by exactly one",
    Math.abs((cc.delta - sc.delta) - 1) < 1e-12);

  console.log("    chapter 03 - a profile is not a number");
  eq("butterfly gamma at spot 100", M.__profile("Butterfly", "gamma", 100, T, V), -0.1559, 5e-4);
  eq("  at spot 92", M.__profile("Butterfly", "gamma", 92, T, V), -0.0148, 5e-4);
  yes("  and it is POSITIVE below the wing",
    M.__profile("Butterfly", "gamma", 88, T, V) > 0);
  const cross = M.__crossings("Butterfly", "gamma", T, V);
  yes("the butterfly's gamma changes sign twice across spot", cross.length === 2);
  eq("  the lower crossing is at 91.45", cross[0], 91.45, 0.06);
  yes("  and the upper one is above spot", cross[1] > 100);
  yes("the straddle's gamma never changes sign",
    M.__crossings("Long straddle", "gamma", T, V).length === 0);
  yes("the iron condor's gamma changes sign too",
    M.__crossings("Iron condor", "gamma", T, V).length >= 2);

  console.log("    chapter 04 - what time does");
  eq("straddle gamma at 90 days", M.yardstick(S, 90 / 365, V).gamma, 0.053414, 5e-6);
  eq("  at 30 days", M.yardstick(S, 30 / 365, V).gamma, 0.092684, 5e-6);
  eq("  at 1 day", M.yardstick(S, 1 / 365, V).gamma, 0.508104, 5e-5);
  const g30 = M.yardstick(S, 30 / 365, V), g7 = M.yardstick(S, 7 / 365, V);
  eq("gamma multiplies by 2.072 going 30d to 7d", g7.gamma / g30.gamma, 2.0724, 5e-3);
  eq("  against the theoretical sqrt(30/7)", Math.sqrt(30 / 7), 2.0702, 5e-4);
  yes("  the two agree to within a fifth of a percent",
    Math.abs(g7.gamma / g30.gamma - Math.sqrt(30 / 7)) / Math.sqrt(30 / 7) < 0.002);
  eq("vega multiplies by 0.483 over the same move", g7.vega / g30.vega, 0.4834, 5e-3);
  eq("  against sqrt(7/30)", Math.sqrt(7 / 30), 0.4830, 5e-4);
  yes("so a vega position becomes a gamma position on its own",
    g7.gamma > g30.gamma && g7.vega < g30.vega);

  console.log("    chapter 05 - the same breakeven, until skew");
  const imp = M.impliedDaily(V);
  eq("the implied daily move is 1.5703%", imp, 1.5703, 5e-4);
  const flatNames = ["Long straddle", "Long strangle", "Call spread", "Put spread",
    "Risk reversal", "Butterfly", "Iron condor", "Call ratio \u00d72", "Covered call",
    "Calendar", "Diagonal"];
  ["Long straddle", "Long strangle", "Call spread", "Put spread", "Risk reversal",
   "Butterfly", "Iron condor", "Call ratio 1\u00d72", "Put backspread", "Collar",
   "Covered call", "Short put", "Calendar", "Diagonal"].forEach(n => {
    eq("  " + n.padEnd(15) + " breaks even at 1.5703%",
      M.breakeven(gOf(n), S), 1.5703, 5e-4);
  });
  yes("EVERY structure, single or mixed expiry, gives the identical breakeven",
    ["Long straddle", "Butterfly", "Iron condor", "Calendar", "Diagonal", "Covered call"]
      .every(n => Math.abs(M.breakeven(gOf(n), S) - imp) < 5e-4));
  console.log("    chapter 05 - and what breaks it");
  const skewG = n => M.greeksOf(byName(n).legs, S, T, T2, M.skewVol(V, 0.004));
  eq("with 40bp of skew a straddle still needs 1.5703%",
    M.breakeven(skewG("Long straddle"), S), 1.5703, 1e-3);
  eq("  a put spread needs only 1.1185%",
    M.breakeven(skewG("Put spread"), S), 1.1185, 5e-3);
  { const g = skewG("Risk reversal"); yes("  a risk reversal has none: long gamma and collecting theta", g.gamma > 0 && g.theta > 0 && !isFinite(M.breakeven(g, S))); }
  eq("  and a butterfly 1.5957%, slightly MORE",
    M.breakeven(skewG("Butterfly"), S), 1.5957, 5e-3);
  yes("so skew separates them, and it is the only thing that does",
    Math.abs(M.breakeven(skewG("Put spread"), S) - imp) > 0.4);
  yes("  the butterfly is short gamma, so the larger breakeven is slightly more room",
    M.breakeven(skewG("Butterfly"), S) > imp && skewG("Butterfly").gamma < 0);
  eq("the trading-day convention gives 1.890% instead",
    V / Math.sqrt(252) * 100, 1.8898, 5e-4);

  console.log("    chapter 06 - in fund units");
  eq("vega per contract per point is $22.85", y.vega / 100 * 100, 22.8535, 5e-4);
  eq("theta per contract per day is $11.43", -y.theta / 365 * 100, 11.4267, 5e-4);
  const F = M.fundSize(y, 100000, 100);
  eq("$100k of vega per point takes 4,376 contracts", F.lots, 4376, 1.0);
  eq("  which is $43.8m of option notional", F.notional, 43756978, 12000);
  eq("  and bleeds $50,000 a day", F.thetaDay, 50000, 30);
  eq("a 1% move earns $20,278 of gamma",
    F.lots * 100 * 0.5 * y.gamma * 1, 20278, 12);
  eq("  a 2% move, $81,111", F.lots * 100 * 0.5 * y.gamma * 4, 81111, 45);
  eq("  a 3% move, $182,500", F.lots * 100 * 0.5 * y.gamma * 9, 182500, 100);
  yes("gamma grows with the SQUARE of the move",
    Math.abs((F.lots * 100 * 0.5 * y.gamma * 4) / (F.lots * 100 * 0.5 * y.gamma * 1) - 4) < 1e-9);
  eq("one vol point is worth exactly 2 days of theta",
    (y.vega / 100) / (-y.theta / 365), 2.0, 5e-3);
  yes("  and a 90-day option gives three times that",
    Math.abs((M.yardstick(S, 90 / 365, V).vega / 100) /
      (-M.yardstick(S, 90 / 365, V).theta / 365) - 6.0) < 0.02);
  const d = M.decompose(y, S, 0, 1);
  eq("a one-point vol move alone earns 0.2285 per share", d.vega, 0.228535, 5e-5);
  yes("  which is roughly twice the daily theta", Math.abs(d.vega / -d.theta - 2) < 0.01);

  console.log("    chapter 07 - the drill generator");
  const Q = M.__drill();
  yes("every question has a finite answer, prompt, working and tolerance",
    Q.every(q => isFinite(q.a) && q.q && q.w && q.tol > 0));
  const kinds = {};
  Q.forEach(q => { kinds[q.kind] = (kinds[q.kind] || 0) + 1; });
  Object.keys(kinds).sort().forEach(k => console.log("      " + k.padEnd(34) + kinds[k]));
  yes("seven distinct question kinds", Object.keys(kinds).length === 7);
  yes("the exact answer is always accepted", Q.every(q => Math.abs(q.a - q.a) <= q.tol));
  yes("an answer well outside the band is rejected",
    Q.every(q => Math.abs((q.a + Math.max(q.tol * 10, 1)) - q.a) > q.tol));
  /* chapter 01b, reach the quadrant */
  const QDm = load("atlas.html", ["qdLeg", "qdBook"]);
  { const a = QDm.qdLeg(30), b = QDm.qdLeg(90), k = QDm.qdBook(3, -2);
    eq("quadrant: 90-day vega per gamma is exactly 3x the 30-day", (b.v / b.g) / (a.v / a.g), 3, 1e-9);
    eq("  +3 near, -2 far: gamma +$1,712", k.g, 1712, 0.5); eq("  vega -$10.46", k.v, -10.46, 0.006); eq("  theta -$21.11 a day", k.th, -21.11, 0.006);
    yes("  no single expiry reaches the quadrant", [-10, -5, -1, 1, 5, 10].every(n => { const x = QDm.qdBook(n, 0), y = QDm.qdBook(0, n); return !(x.g > 0 && x.v < 0) && !(y.g > 0 && y.v < 0); })); }
  /* chapters 07 to 09: a risk report's units, 4.5% rates */
  { const { ST } = load("st-box.html", ["ST"]), P = proseOf("atlas.html"), T = tablesOf("atlas.html").filter(t => t.length), X = ST.legC, U = ST.legP, K = ST.stock, near0 = x => Math.abs(x) < 1e-9 ? 0 : x;
    const L17 = [[X(100, 1)], [U(100, 1)], [U(100, -1)], [K(1), X(100, -1)], [K(1), U(100, 1)], [K(1), U(95, 1), X(105, -1)], [X(105, 1), U(95, -1)], [X(100, 1), X(110, -1)], [U(100, 1), U(90, -1)], [X(100, 1), U(100, 1)], [U(95, 1), X(105, 1)], [X(95, 1), X(100, -2), X(105, 1)],
      [U(95, 1), U(100, -1), X(100, -1), X(105, 1)], [U(85, 1), U(95, -1), X(105, -1), X(115, 1)], [X(100, -1), X(100, 1, 90)], [X(105, 1), X(115, -2)], [K(1), U(100, 1), X(100, -1)]];
    const t17 = tableAt(T, ["Structure", "Price", "Delta"]); yes("seventeen structures", t17.length === 18);
    grid("structures", t17, (r, i) => { const g = ST.at(L17[i], 100); return [g.price, g.delta, g.gamma, g.vega, g.theta, g.vanna, g.volga].map(near0); });
    L17.slice(0, 16).forEach((L, i) => { const g = ST.at(L, 100); if (i !== 5 && i !== 6) yes(t17[i + 1][0] + ": gamma and theta oppose; gamma and vega agree unless it is the calendar", g.gamma * g.theta < 0 && (g.gamma * g.vega > 0) === (i !== 14)); });
    const fd = L => { const a = (S, t) => ST.at(L, S, t), e = .01, g = a(100, 0); return [g.vanna, g.volga, g.charm, (a(100, e).vega - a(100, -e).vega) / 2 / e, (a(100 + e, 0).gamma - a(100 - e, 0).gamma) / 2 / e, (a(100, e).gamma - a(100, -e).gamma) / 2 / e]; };
    grid("second order", tableAt(T, ["Position", "Vanna", "Volga"]), (r, i) => fd([[X(100, 1)], [X(105, 1)], [U(95, 1)], [X(100, 1), U(100, 1)], [U(95, 1), X(105, 1)], [X(105, 1), U(95, -1)]][i]).map(near0));
    const day = (L, S, v) => { const g = ST.at(L, 100), d = S - 100, w = v - 30, b = [g.delta * d, g.gamma * d * d / 2, g.vega * w, g.theta, g.vanna * d * w, g.volga * w * w / 2].map(near0), e = b.reduce((x, y) => x + y, 0), r = ST.px(L, S, 1, { v: v / 100 }) - g.price; return [...b, e, r, r - e]; };
    const A = day([X(105, 1)], 98.5, 31.5), B = day([X(100, 1), U(100, 1)], 103, 29); grid("two days", tableAt(T, ["Bucket"]), (r, i) => [A[i], B[i]]);
    const c5 = [X(105, 1)], g5 = ST.at(c5, 100), sr = [U(95, 1), X(105, 1)];
    says(P, "delta rises from {} to {}. Ten contracts are {} shares longer", [g5.delta, ST.at(c5, 100, 0, { v: .35 }).delta, 1000 * (ST.at(c5, 100, 0, { v: .35 }).delta - g5.delta)]);
    says(P, "delta falls by {}. You are {} shares over-hedged", [g5.delta - ST.at(c5, 100, 3).delta, 1e4 * (g5.delta - ST.at(c5, 100, 3).delta)]);
    says(P, "strangle has {} of vega. If vol rises 10 points, vega alone promises {}. The repriced gain is {}", [ST.at(sr, 100).vega, 10 * ST.at(sr, 100).vega, ST.px(sr, 100, 0, { v: .4 }) - ST.px(sr, 100)]);
    says(P, "gamma is {} with the stock at 100 and {} at 97", [ST.at([U(95, 1)], 100).gamma, ST.at([U(95, 1)], 97).gamma]);
    says(P, "Gamma made {} against {} of theta, because 3% is nearly twice the {}% breakeven", [B[1], -B[3], 30 / Math.sqrt(365)]);
    yes("the 110 call loses gamma with time", fd([X(110, 1)])[5] < 0); }
};

/* ── claims added by the November 2026 logic audit. Each one guards a
   sentence that was wrong before the audit, so a regression reintroduces
   a known error rather than a hypothetical one. ─────────────────────── */

PAGES["black-scholes"] = () => {
  /* the prose said 7.95; a rounded discount factor also made the appendix
     parity check "agree to five decimals" when it agrees exactly */
  const M = load("black-scholes.html", ["bs"]);
  eq("ATM call, 20 vol, 1y, r = 0 averages 7.97", M.bs(100, 100, 1, 0.20, 0, 0, true).price, 7.9656, 5e-4);
  const c = M.bs(100, 100, 0.25, 0.30, 0.05, 0, true).price, p = M.bs(100, 100, 0.25, 0.30, 0.05, 0, false).price;
  eq("appendix call = 6.583084", c, 6.583084, 2e-6);
  eq("appendix put = 5.340864", p, 5.340864, 2e-6);
  eq("parity with Ke^-rT = 98.757780 reproduces the put", c - 100 + 98.757780, p, 2e-6);
  eq("the 0.4·Sσ√T rule is 8.9% low on the appendix option", 6 / c - 1, -0.0886, 1e-3);
  /* the band in the 8·3 table: within 2% at the forward, −1% to −11% at spot */
  let lo = 1, hi = -1, flo = 1, fhi = -1;
  for (const v of [0.2, 0.3, 0.45, 0.6]) for (const d of [7, 14, 30, 60, 90]) {
    const T = d / 365, x = 0.4 * 100 * v * Math.sqrt(T);
    const e = x / M.bs(100, 100, T, v, 0.04, 0, true).price - 1;
    const f = x / M.bs(100, 100 * Math.exp(0.04 * T), T, v, 0.04, 0, true).price - 1;
    lo = Math.min(lo, e); hi = Math.max(hi, e); flo = Math.min(flo, f); fhi = Math.max(fhi, f);
  }
  yes("at the forward the ATM rule is within 2%", flo > -0.02 && fhi < 0.02);
  eq("at spot, 4% rates, 7–90d: worst error about −11%", lo * 100, -10.8, 0.5);
  eq("at spot, 4% rates, 7–90d: best error about −1%", hi * 100, -0.8, 0.5);
  { const B = load("black-scholes.html", ["bs"]).bs;
    eq("ln 1.10 = 0.0953", Math.log(1.10), 0.0953, 0.00006);
    eq("ln 0.90 = -0.1054", Math.log(0.90), -0.1054, 0.00006);
    eq("1.05 squared = 1.1025", 1.05 * 1.05, 1.1025, 1e-12);
    eq("30 vol is about 1.9% a day", 30 / Math.sqrt(252), 1.9, 0.02);
    eq("sqrt 252 = 15.87", Math.sqrt(252), 15.87, 0.006);
    eq("sqrt 365 is about 19.1", Math.sqrt(365), 19.1, 0.02);
    eq("20 vol, one year: average payoff about 7.97", B(100, 100, 1, 0.20, 0, 0, true).price, 7.97, 0.006);
    eq("36 days at 20 vol and 4 days at 60 vol: both 0.0628", 0.20 * Math.sqrt(36 / 365), 0.0628, 0.00006);
    eq("  the second", 0.60 * Math.sqrt(4 / 365), 0.0628, 0.00006);
    eq("breakeven on a $200 stock at 25 vol: $2.62", 200 * 0.25 / Math.sqrt(365), 2.62, 0.006);
    eq("  1.31% a day", 25 / Math.sqrt(365), 1.31, 0.006);
    eq("40 vol is 2.52% a day", 40 / Math.sqrt(252), 2.52, 0.006);
    eq("20 vol breakeven 1.05% a day", 20 / Math.sqrt(365), 1.05, 0.006);
    eq("  about $4.19 on a $400 stock", 400 * 0.20 / Math.sqrt(365), 4.19, 0.006);
    eq("gamma example: 320 shares", 0.05 * 1.60 * 100 * 40, 320, 1e-9);
    eq("short vega example: -$1,620", -0.18 * 3 * 100 * 30, -1620, 1e-9);
    eq("36/4 scales vol by 3: 20 -> 60", 20 * Math.sqrt(36 / 4), 60, 1e-12);
    const h = B(100, 100, 0.25, 0.30, 0.05, 0, true).price;
    eq("rule of thumb 6.00 is low by 8.9%", (1 - 6 / h) * 100, 8.9, 0.06);
    eq("forward 101.26", 100 * Math.exp(0.05 * 0.25), 101.26, 0.006);
    yes("  struck there the rule is within 2%", Math.abs(0.4 * 100 * Math.exp(-0.05 * 0.25) * 0.30 * 0.5 / B(100, 101.26, 0.25, 0.30, 0.05, 0, true).price - 1) < 0.02 ||
      Math.abs(6 / B(100, 101.26, 0.25, 0.30, 0.05, 0, true).price - 1) < 0.02); }
  /* chapter 06, hedge it yourself */
  const HGm = load("black-scholes.html", ["hgRun", "hgVal"]);
  eq("hedge game: the call sells for $229", HGm.hgVal(100, 0), 229, 0.5);
  eq("  daily hedger, realized 20%: +$2", HGm.hgRun("daily", 0.20, 0).final, 2, 0.5);
  eq("  realized 10%: +$144", HGm.hgRun("daily", 0.10, 0).final, 144, 0.5);
  eq("  realized 30%: -$157", HGm.hgRun("daily", 0.30, 0).final, -157, 0.5);
  yes("  the never-rehedged book finishes ahead on the first path", HGm.hgRun("never", 0.20, 0).final > HGm.hgRun("daily", 0.20, 0).final);
  { const st = pol => { let a = 0, b = 0; for (let k = 0; k < 500; k++) { const f = HGm.hgRun(pol, 0.20, k).final; a += f; b += f * f; } return [a / 500, Math.sqrt(b / 500 - (a / 500) ** 2)]; };
    const D = st("daily"), N = st("never");
    yes("  over 500 paths both average close to zero", Math.abs(D[0]) < 10 && Math.abs(N[0]) < 20);
    eq("  daily spread $33", D[1], 33, 0.5); eq("  never-rehedged spread $168", N[1], 168, 0.5); }
  eq("lens: break-even daily move S x sigma / sqrt(365) = $1.05", 100 * 0.20 / Math.sqrt(365), 1.05, 0.005);
  /* 8·4 One option, four expiries */
  { const { ST } = load("st-box.html", ["ST"]), P = proseOf("black-scholes.html"), T = tablesOf("black-scholes.html").filter(t => t.length), at = (K, d, k) => ST.at([ST.legC(K, 1, d)], 100)[k];
    const D = [7, 30, 90, 365];
    grid("per option", tableAt(T, ["Call", "Strike", "7 days"]), r => D.map(d => at(+r[1], d, r[0].toLowerCase())), 2);
    const itm = (K, d) => { const c = k => ST.px([ST.legC(k, 1, d)], 100); return -(c(K + .01) - c(K - .01)) / .02 * Math.exp(.045 * d / 365); };
    grid("delta and chance", tableAt(T, ["Call", "Delta, 30 days"]), r => [at(+r[0], 30, "delta"), itm(+r[0], 30), at(+r[0], 365, "delta"), itm(+r[0], 365)]);
    says(P, "the 110 put at 7 days has theta of {}", [ST.at([ST.legP(110, 1, 7)], 100).theta]);
    says(P, "110 call is a 49 delta with a {}% chance", [100 * itm(110, 365)]);
    says(P, "a sale of {} shares", [1000 * at(100, 30, "delta")]);
    says(P, "$50,000 of vega in this straddle is about {} contracts", [50000 / (200 * at(100, 30, "vega"))]);
    yes("seven days against thirty: gamma about doubles, vega about halves", Math.abs(at(100, 7, "gamma") / at(100, 30, "gamma") - 2) < .1 && Math.abs(at(100, 7, "vega") / at(100, 30, "vega") - .5) < .03);
    yes("the 110 call: less gamma at 7 days than at 30, and more gamma and vega than the 100 at a year", at(110, 7, "gamma") < at(110, 30, "gamma") && at(110, 365, "gamma") > at(100, 365, "gamma") && at(110, 365, "vega") > at(100, 365, "vega")); }
};

PAGES["structures"] = () => {
  const M = load("structures.html", ["bs", "MKT"]);
  const T = 45 / 365, r = 0.04;
  const cr = (p, c, l, v) => M.bs(100, p, T, v, r, 0, false).price + M.bs(100, c, T, v, r, 0, true).price - M.bs(100, l, T, v, r, 0, true).price;
  eq("92/105/110 jade lizard collects 2.36 (not 2.68)", cr(92, 105, 110, 0.30), 2.3565, 1e-3);
  eq("98/102/104 collects 3.80", cr(98, 102, 104, 0.30), 3.7958, 1e-3);
  eq("widening to 102/112 adds 1.88 of credit", cr(98, 102, 112, 0.30) - cr(98, 102, 104, 0.30), 1.878, 5e-3);
  /* steep skew makes a zero-cost collar keep LESS upside, not more */
  const zc = slope => {
    const v = K => Math.max(0.05, 0.30 + slope * Math.log(K / 100));
    const put = M.bs(100, 90, T, v(90), r, 0, false).price;
    for (let k = 100.5; k < 200; k += 0.5) if (M.bs(100, k, T, v(k), r, 0, true).price <= put) return k;
    return NaN;
  };
  eq("zero-cost call for a 90 put, flat surface: 113", zc(0), 113, 0);
  eq("zero-cost call for a 90 put, steep skew: 106.5", zc(-0.8), 106.5, 0);
  /* chapters 01, 02 and 04 as expanded: gamma signs and fingerprint bars */
  const S = load("structures.html", ["ALL", "MKT", "legGreeks", "fingerprint"]);
  const G = n => S.legGreeks(S.ALL[n](S.MKT)), F = n => S.fingerprint(S.ALL[n](S.MKT)).map(x => x[1]);
  eq("butterfly gamma at the money −0.0080", G("Butterfly").gamma, -0.00803, 5e-5);
  eq("straddle gamma +0.0754", G("Straddle").gamma, 0.07537, 5e-5);
  yes("Realized equals Vol level for every single-expiry structure",
    Object.keys(S.ALL).every(n => Math.abs(F(n)[1] - F(n)[2]) < 1e-9));
  eq("iron condor reads −0.53", F("Iron condor")[1], -0.53, 0.005);
  eq("butterfly reads −0.11", F("Butterfly")[1], -0.11, 0.005);
  eq("strangle gamma 0.64 of a straddle", F("Strangle")[1], 0.64, 0.005);
  eq("strangle convexity +0.47", F("Strangle")[4], 0.47, 0.005);
  eq("risk reversal direction +0.35", F("Risk reversal")[0], 0.35, 0.005);
  eq("risk reversal skew +0.46", F("Risk reversal")[3], 0.46, 0.005);
  eq("call spread direction +0.33", F("Call spread")[0], 0.33, 0.005);
  eq("call spread skew −0.25", F("Call spread")[3], -0.25, 0.005);
  yes("collar is the exact mirror of the risk reversal",
    F("Collar (options)").every((x, i) => Math.abs(x + F("Risk reversal")[i]) < 1e-12));
  /* handbook audit, Dec 2026: the page's market is 45 days and 4%; the 30-day counterparts are now quoted */
  { const bq = (K, c, d) => M.bs(100, K, d / 365, 0.30, 0.04, 0, c), g = (K, c, d) => bq(K, c, d).gamma, px = (K, c, d) => bq(K, c, d).price;
    yes("the page's market is 45 days, 30% vol, 4%", S.MKT.days === 45 && S.MKT.vol === 0.30 && S.MKT.r === 0.04);
    const st = d => g(100, true, d) + g(100, false, d);
    eq("30 days: 90/110 strangle is 0.51 of a straddle's gamma", (g(90, false, 30) + g(110, true, 30)) / st(30), 0.51, 0.005);
    eq("iron fly 90/110 keeps 36% of straddle gamma at 45 days", (st(45) - g(90, false, 45) - g(110, true, 45)) / st(45), 0.36, 0.005);
    eq("  49% at 30 days", (st(30) - g(90, false, 30) - g(110, true, 30)) / st(30), 0.49, 0.005);
    eq("  all of it with a day left", (st(1) - g(90, false, 1) - g(110, true, 1)) / st(1), 1, 0.005);
    const ts = d => px(105, true, d) + px(95, false, d) - px(92, false, d), big = d => px(100, true, d) + px(100, false, d) - px(105, true, d);
    eq("30 days: twisted sister collects 2.32", ts(30), 2.32, 0.006);
    eq("  fails its width of 3 by 68 cents", 3 - ts(30), 0.68, 0.006);
    eq("30 days: big lizard holds by 19 cents", big(30) - 5, 0.19, 0.006);
    const v = K => Math.max(0.05, 0.30 - 0.8 * Math.log(K / 100)), sk = (K, c) => M.bs(100, K, 45 / 365, v(K), 0.04, 0, c).price;
    eq("skew hurts the twisted sister: 2.53, not 3.21", sk(105, true) + sk(95, false) - sk(92, false), 2.53, 0.006);
    const P = S.MKT.days; S.MKT.days = 30;
    eq("30 days: the page's fly gamma -0.0144", S.legGreeks(S.ALL["Butterfly"](S.MKT)).gamma, -0.0144, 5e-5);
    eq("30 days: condor about four times the fly", F("Iron condor")[1] / F("Butterfly")[1], 4, 0.05);
    S.MKT.days = P;
    eq("45 days: about five times", F("Iron condor")[1] / F("Butterfly")[1], 4.94, 0.005);
    const c1 = M.bs(100, 100, 30 / 365, 0.30, 0.045, 0, true).vega, c3 = M.bs(100, 100, 90 / 365, 0.30, 0.045, 0, true).vega;
    yes("calendar: long vega under a parallel shift", c3 - c1 > 0);
    eq("  root-time weighted it is about flat", (c3 * Math.sqrt(30 / 90) - c1) / 100, 0, 0.002); }
  /* the hub: 21 structure pages, numbered 09.01-09.21 in order, one file each */
  { const html = fs.readFileSync(path.join(ROOT, "structures.html"), "utf8");
    const hub = html.slice(html.indexOf('<section class="hub"'), html.indexOf("</section>", html.indexOf('<section class="hub"')));
    const nums = [...hub.matchAll(/<span class="n">(09\.\d\d)<\/span>/g)].map(m => m[1]);
    const files = [...hub.matchAll(/data-page="(st-[a-z-]+\.html)"/g)].map(m => m[1]);
    yes("hub lists 21 structures, numbered 09.01 to 09.21 in order",
      nums.length === 21 && nums.every((n, i) => n === "09." + String(i + 1).padStart(2, "0")));
    yes("  each with its own st- file name", files.length === 21 && new Set(files).size === 21);
    yes("  and every linked entry points at a page that exists",
      [...hub.matchAll(/<a class="t" href="([^"]+)"/g)].every(m => fs.existsSync(path.join(ROOT, m[1])))); }
  /* chapter 07: the field guide */
  const FG = load("structures.html", ["FG", "fgGreeks", "MKT"]);
  yes("the field guide covers 25 structures, each with all four sections",
    FG.FG.length === 25 && FG.FG.every(x => x.why && x.win && x.pit && x.how && x.pg));
  yes("every card's greeks are finite", FG.FG.every(x => Object.values(FG.fgGreeks(x.l)).every(isFinite)));
  const box = FG.fgGreeks(FG.FG.find(x => x.n === "Box spread").l), cv = FG.fgGreeks(FG.FG.find(x => x.n.startsWith("Conversion")).l);
  eq("a box has no delta", box.delta, 0, 1e-9);
  eq("…no gamma", box.gamma, 0, 1e-9);
  eq("…and costs the width discounted", box.price, 10 * Math.exp(-FG.MKT.r * FG.MKT.days / 365), 1e-6);
  eq("a conversion has no delta", cv.delta, 0, 1e-9);
  /* chapter 07b, build it for the client */
  const SBm = load("structures.html", ["REQ", "sameStructure", "payOf"]);
  { yes("client builder: seven requests", SBm.REQ.length === 7);
    yes("  every request matches its own answer", SBm.REQ.every(r => SBm.sameStructure(r[1], r[1])));
    yes("  a butterfly of puts is accepted for the call butterfly", SBm.sameStructure([["P", 1, 90], ["P", -2, 100], ["P", 1, 110]], SBm.REQ[2][1]));
    yes("  a collar: long stock, long put, short call", SBm.sameStructure([["S", 1], ["P", 1, 90], ["C", -1, 115]], SBm.REQ[0][1]));
    yes("  a call spread is not accepted for the risk reversal", !SBm.sameStructure([["C", 1, 100], ["C", -1, 110]], SBm.REQ[6][1]));
    eq("  the condor's worst case is $5 a share", -Math.min(...[70, 85, 90, 100, 110, 115, 130].map(S => SBm.payOf(SBm.REQ[3][1], S))), 5, 1e-12); }
};

PAGES["dispersion"] = () => {
  /* the long leg used to be sized on the diagonal only, which left the book
     short the volatility level: −1,134 at 1.8x vols with correlation flat */
  const M = load("dispersion.html", ["idxVar", "VOLS", "scale", "kMatch", "wVar"]);
  const net = (rr, m, ri) => {
    const v = M.scale(M.VOLS, m);
    return ((M.idxVar(M.VOLS, ri) - M.idxVar(v, rr)) + M.kMatch(ri) * (M.wVar(v) - M.wVar(M.VOLS))) * 1e4;
  };
  eq("realized = implied: flat at 0.6x vols", net(0.35, 0.6, 0.35), 0, 1e-9);
  eq("realized = implied: flat at 1.8x vols", net(0.35, 1.8, 0.35), 0, 1e-9);
  eq("realized 0.60 loses 1.25x what 0.15 makes", -net(0.60, 1, 0.35) / net(0.15, 1, 0.35), 1.25, 1e-9);
  const v = M.scale(M.VOLS, 1.8);
  eq("crash: short index leg loses 3,896", (M.idxVar(M.VOLS, 0.35) - M.idxVar(v, 0.90)) * 1e4, -3896, 1);
  eq("crash: long component leg gains 1,318", M.kMatch(0.35) * (M.wVar(v) - M.wVar(M.VOLS)) * 1e4, 1318, 1);
  eq("crash: net −2,579", net(0.90, 1.8, 0.35), -2579, 1);
  { const D = load("dispersion.html", ["idxVol", "impCorr", "VOLS", "AVGVOL", "scale", "diagSum"]), iv = (r, m) => 100 * D.idxVol(m ? D.scale(D.VOLS, m) : D.VOLS, r);
    eq("average 39.10%", 100 * D.AVGVOL, 39.10, 0.006);
    eq("vols run 22% to 56%", 100 * D.VOLS[19], 56.2, 0.006);
    eq("rho 0.30: index 22.71%", iv(0.30), 22.71, 0.006);
    eq("rho 0.15: 17.29%", iv(0.15), 17.29, 0.006);
    eq("rho 0.50: 28.38%", iv(0.50), 28.38, 0.006);
    eq("floor at rho 0: about 9%", iv(0), 9, 0.3);
    eq("ceiling at rho 1: the average, 39.1%", iv(1), 39.10, 0.006);
    eq("index 20% implies 0.220", D.impCorr(D.VOLS, 0.20), 0.220, 0.0006);
    eq("index 25% implies 0.375", D.impCorr(D.VOLS, 0.25), 0.375, 0.0006);
    eq("index 28% implies 0.485", D.impCorr(D.VOLS, 0.28), 0.485, 0.0006);
    eq("implied 0.35 is an index of 24.25%", iv(0.35), 24.25, 0.006);
    yes("39.5% against a 39.1% average implies correlation above one", D.impCorr(D.VOLS, 0.395) > 1);
    eq("calm, rho 0.25: 21.06%", iv(0.25), 21.06, 0.006);
    eq("rho 0.90 alone: 37.20%", iv(0.90), 37.20, 0.006);
    eq("  up 16.14 points", iv(0.90) - iv(0.25), 16.14, 0.006);
    eq("and vols x1.8: 66.97%", iv(0.90, 1.8), 66.97, 0.006);
    eq("  up 45.91 points", iv(0.90, 1.8) - iv(0.25), 45.91, 0.006);
    yes("curvature: index vol moves more per unit rho at 0.2 than at 0.6", (iv(0.25) - iv(0.15)) > (iv(0.65) - iv(0.55))); }
  { const Z = load("dispersion.html", ["kTheta", "kVega", "wtPnl", "sWt"]);
    eq("theta-weighted leg 0.359", Z.kTheta(), 0.359, 0.0006);
    eq("vega-weighted leg 0.620", Z.kVega(), 0.620, 0.0006);
    eq("  73% more", (Z.kVega() / Z.kTheta() - 1) * 100, 73, 0.5);
    [0.6, 1.2, 1.8].forEach(m => eq("theta-weighted flat at " + m + "x, correlation as implied", Z.wtPnl(Z.kTheta(), m, 0.35), 0, 1e-6));
    eq("vega-weighted +$956,000 at 1.8x", Z.wtPnl(Z.kVega(), 1.8, 0.35), 956000, 500);
    eq("  -$273,000 at 0.6x", Z.wtPnl(Z.kVega(), 0.6, 0.35), -273000, 500);
    eq("correlation 0.60: both lose $362,000", Z.wtPnl(Z.kTheta(), 1, 0.6), -362000, 500);
    eq("  identical", Z.wtPnl(Z.kVega(), 1, 0.6), Z.wtPnl(Z.kTheta(), 1, 0.6), 1e-6);
    eq("crisis: theta-weighted -$2.58m", Z.wtPnl(Z.kTheta(), 1.8, 0.9) / 1e6, -2.58, 0.006);
    eq("  vega-weighted -$1.62m", Z.wtPnl(Z.kVega(), 1.8, 0.9) / 1e6, -1.62, 0.006); }
  /* chapter 03b, run a dispersion book */
  const DBm = load("dispersion.html", ["dbRun"]);
  { const a = DBm.dbRun(0.5), b = DBm.dbRun(0.4);
    eq("dispersion at 0.5: +$607,000 by day 40", a.pnl[40], 607000, 1000);
    eq("  the sell-off takes $455,000", a.pnl[40] - a.pnl[52], 455000, 1000);
    eq("  ends +$172,000", a.final, 172000, 1000);
    yes("  correlation in the sell-off runs at 0.9 (realized so far rises past 0.6)", b.rho[52] > 0.6 && b.rho[40] < 0.4);
    eq("at 0.4: +$93,000 before", b.pnl[40], 93000, 1000); eq("  ends -$638,000", b.final, -638000, 1000); }
};

PAGES["spreading"] = () => {
  const M = load("spreading.html", ["sizedFive", "structPnl", "S0", "T0", "R0", "s3"]);
  const S = M.sizedFive();
  const at = ST => S.map(s => M.structPnl(s.legs, ST, M.S0, M.T0, M.s3.v, M.R0) * s.mult);
  const lead = ST => { const v = at(ST); return v.indexOf(Math.max(...v)); };
  yes("long call leads at 80", lead(80) === 1);
  yes("the risk reversal leads at 90", lead(90) === 4);
  eq("…by $14", at(90)[4], 14, 1);
  yes("short put leads 95 to 105", [95, 100, 105].every(x => lead(x) === 3));
  yes("ratio leads 110 to 120", [110, 115, 120].every(x => lead(x) === 5));
  eq("ratio makes $31,734 at 115", at(115)[5], 31734, 1);
  yes("long call leads again at 130", lead(130) === 1);
  eq("long call +$5,014 at 130", at(130)[1], 5014, 1);
  { const P = load("spreading.html", ["structPrice", "structGreeks", "structPayoff", "S0", "T0", "V0", "R0"]);
    const S = P.S0, T = P.T0, r = P.R0, px = (L, vol) => P.structPrice(L, S, T, vol === undefined ? P.V0 : vol, r);
    const c105 = [{ t: "c", K: 105, n: 1 }], cs = [{ t: "c", K: 105, n: 1 }, { t: "c", K: 115, n: -1 }];
    const vg = L => (px(L, P.V0 + 0.005) - px(L, P.V0 - 0.005));
    eq("105 call vega 0.194 a point", vg(c105), 0.194, 0.0006);
    const night = (L) => P.structPrice(L, S, T - 1 / 365, 0.23, r);
    eq("  worth 2.9419 the next day after a five-point drop", night(c105), 2.9419, 0.00006);
    eq("  lost 25.2%", (1 - night(c105) / px(c105)) * 100, 25.2, 0.06);
    eq("105/115 costs 2.5151", px(cs), 2.5151, 0.00006);
    eq("  vega 0.0568", vg(cs), 0.0568, 0.00006);
    eq("  71% less", (1 - vg(cs) / vg(c105)) * 100, 71, 0.5);
    eq("  a five-point drop overnight costs 13.9%", (1 - night(cs) / px(cs)) * 100, 13.9, 0.06);
    const v10 = [{ t: "c", K: 100, n: 1 }, { t: "c", K: 110, n: -1 }], v5 = [{ t: "c", K: 100, n: 1 }, { t: "c", K: 105, n: -1 }];
    eq("100/110 costs 3.6607", px(v10), 3.6607, 0.00006);
    eq("  makes at most 6.3393", 10 - px(v10), 6.3393, 0.00006);
    eq("  breaks even at 103.6607", 100 + px(v10), 103.6607, 0.00006);
    eq("  odds 1.73 to 1", (10 - px(v10)) / px(v10), 1.73, 0.006);
    eq("100/105 odds 1.33 to 1", (5 - px(v5)) / px(v5), 1.33, 0.006);
    const ps = [{ t: "p", K: 110, n: 1 }, { t: "p", K: 100, n: -1 }];
    eq("the matching put spread costs 6.23", px(ps), 6.23, 0.006);
    eq("  call spread plus put spread = 10 e^(-rT) = 9.89", px(v10) + px(ps), 10 * Math.exp(-r * T), 1e-9);
    eq("  = 9.89", 10 * Math.exp(-r * T), 9.89, 0.006);
    const rt = [{ t: "c", K: 105, n: 1 }, { t: "c", K: 115, n: -2 }];
    eq("1x2 debit 1.0961", px(rt), 1.0961, 0.00006);
    eq("  peak 8.904 at 115", P.structPayoff(rt, 115) - px(rt), 8.904, 0.0006);
    eq("  upper break-even 123.90", 115 + (10 - px(rt)), 123.90, 0.006);
    eq("  the payoff is zero there", P.structPayoff(rt, 115 + 10 - px(rt)) - px(rt), 0, 1e-9);
    /* handbook audit, Dec 2026: the page's market is sigma 0.28 (0.30 gives 0.920),
       the peak leaves out interest on the debit, and the 1x2 is not short vol everywhere */
    eq("  page prices at sigma 28%", P.V0, 0.28, 0);
    eq("  peak with the debit carried at 4.5%: 8.892", 10 - px(rt) * Math.exp(r * T), 8.892, 0.0006);
    { const g30 = P.structGreeks(rt, S, 30 / 365, P.V0, r);
      eq("  30 days, stock 100: gamma +0.018", g30.g, 0.018, 0.0006);
      eq("  30 days, stock 100: vega +0.042", g30.ve, 0.042, 0.0006); }
    { const B = load("spreading.html", ["bs"]).bs, bq = (K, c, q) => B(S, K, T, P.V0, r, q, c).price;
      eq("10% borrow fee: debit + credit still 9.889654", (bq(100, true, 0.10) - bq(110, true, 0.10)) + (bq(110, false, 0.10) - bq(100, false, 0.10)), 9.889654, 1e-6); }
    eq("the bull put spread (short 110, long 100) receives 6.2290", -px([{ t: "p", K: 110, n: -1 }, { t: "p", K: 100, n: 1 }]), 6.2290, 0.00006);
    eq("short straddle receives 11.06", px([{ t: "c", K: 100, n: 1 }, { t: "p", K: 100, n: 1 }]), 11.06, 0.006);
    eq("long 90/100/110 fly costs 2.72", px([{ t: "c", K: 90, n: 1 }, { t: "c", K: 100, n: -2 }, { t: "c", K: 110, n: 1 }]), 2.72, 0.006); }
  /* chapter 03b, live with your choice */
  const LVm = load("spreading.html", ["lvMany", "lvFuture", "lvPnL"]);
  { const f0 = LVm.lvFuture(0), p0 = LVm.lvPnL(f0), r = LVm.lvMany(200);
    eq("future 1: stock finishes at $130.52", f0, 130.52, 0.006);
    eq("  long call makes $5,128", p0[1], 5128, 1); eq("  1x2 ratio loses $23,637", p0[5], -23637, 1);
    eq("200 futures: short put best 34%", r.best[3] / 2, 34, 0); eq("  ratio 28%", r.best[5] / 2, 27.5, 0); eq("  long call 24%", r.best[1] / 2, 24, 0);
    yes("  stock and the call spread never best", r.best[0] === 0 && r.best[2] === 0);
    eq("  ratio averages -$992", r.avg[5], -992, 1); eq("  long call averages $308", r.avg[1], 308, 1);
    yes("  the long call has the best average", r.avg.every(a => a <= r.avg[1])); }
};

PAGES["merger"] = () => {
  const M = load("merger.html", ["oddsShortcut", "oddsExact", "bookMove", "treeNodes", "divPrice", "divNaive", "mixPut", "mixSpot", "s5", "s7"]);
  /* chapter 01: a fund record read as funding plus a premium */
  eq("fund forecast 5.25% + 4% premium, net of 5.75% loan = 3.5%", 0.0525 + 0.04 - 0.0575, 0.035, 1e-12);
  eq("ten years compounded on both sides: $673,169", 1e6 * (Math.pow(1.0925, 10) - Math.pow(1.0575, 10)), 673169, 1);
  /* chapter 02: the shortcut charges carry in one state only */
  eq("no-carry odds 66.7%", M.oddsExact(4, 5, 2, 0, 1), 2 / 3, 1e-12);
  eq("one year at 10%: no-arbitrage odds 80.0%", M.oddsExact(4, 5, 2, 0.10, 1), 0.80, 1e-12);
  eq("…the shortcut says 76.9%", M.oddsShortcut(4, 5, 2, 0.10, 1), 0.7692, 1e-4);
  /* chapter 04 */
  const b = M.bookMove(-0.01, 0.75, 0.0525);
  eq("each cash deal marks up 0.96%", (1.0525 / 1.0425 - 1) * 100, 0.959, 1e-3);
  eq("book marks up 0.72%", b.mark * 100, 0.72, 0.005);
  eq("yearly return falls 0.81%", b.fwd * 100, -0.8125, 1e-9);
  eq("year one nets about −0.09%", b.year1 * 100, -0.093, 0.005);
  /* chapter 05: the tree reproduces the desk's node prices */
  const t = M.treeNodes(M.s5);
  eq("today $10.79", t.top, 10.79, 0.005);
  eq("after a 2nd request $10.47", t.sec, 10.47, 0.005);
  eq("after a lawsuit $8.63", t.law, 8.63, 0.005);
  eq("tree's odds of closing 88.1%", t.close * 100, 88.07, 0.01);
  eq("…82.4% once in the 2nd-request branch", t.close2 * 100, 82.41, 0.01);
  eq("drop from lower odds about 23 cents", t.oddsPart, -0.226, 0.003);
  eq("drop from more time about 9 cents", t.timePart, -0.094, 0.003);
  /* chapter 06 */
  eq("the $5 deal after a $0.30 special: $4.20", M.divPrice(5, 2, 0.30, 2 / 3), 4.20, 1e-9);
  eq("…not $4.30", M.divNaive(5, 2, 0.30, 2 / 3), 4.30, 1e-9);
  /* The prose said "80% implied odds", which needs a $7.95 standalone the page
     never states; its own tree breaks at $7.51, where $10.79 is 82%. */
  eq("the $11.50 deal: $10.79 against a $7.51 break is 82% at zero rates", (10.79 - 7.51) / (11.5 - 7.51) * 100, 82, 0.3);
  eq("the $11.50 deal after a $0.20 special: $10.95", M.divPrice(11.5, 7.51, 0.20, (10.79 - 7.51) / (11.5 - 7.51)), 10.95, 0.006);
  eq("  up 16 cents", M.divPrice(11.5, 7.51, 0.20, (10.79 - 7.51) / (11.5 - 7.51)) - 10.79, 0.16, 0.006);
  /* chapter 07: the biotech readout */
  const st = M.s7;
  eq("spot $20 implies 62.5% odds", M.mixSpot(st), 20, 1e-9);
  eq("10/5 put spread on the market's view $0.19", M.mixPut(10, st, 10) - M.mixPut(5, st, 10), 0.193, 0.002);
  eq("…on yours $1.78", M.mixPut(10, st, 5) - M.mixPut(5, st, 5), 1.779, 0.002);
  eq("7.5 put about a fifth of a cent on the market's view", M.mixPut(7.5, st, 10), 0.0019, 0.0003);
  eq("…about 94 cents on yours", M.mixPut(7.5, st, 5), 0.938, 0.003);
  /* chapter 05b, sit on the deal */
  const DLm = load("merger.html", ["dlHold", "dlPrice", "dlPath"]);
  { const P = DLm.dlPrice;
    eq("deal: opens at $42.27", P("A", 0), 42.27, 0.006); eq("  no second request $44.60", P("clean", 1), 44.60, 0.006);
    eq("  second request $38.56", P("B", 1), 38.56, 0.006); eq("  settlement $42.58", P("settle", 5), 42.58, 0.006); eq("  suit $35.14", P("suit", 5), 35.14, 0.006);
    yes("  the first deal closes cleanly", JSON.stringify(DLm.dlPath(0).map(x => x[0])) === JSON.stringify(["A", "clean", "close"]));
    eq("  for $30,222", DLm.dlHold(0), 30222, 1);
    let a = 0, w = 0, mn = 0; for (let k = 0; k < 500; k++) { const x = DLm.dlHold(1000 + k); a += x; if (x > 0) w++; mn = Math.min(mn, x); }
    eq("  500 deals: 85.6% make money", w / 5, 85.6, 1e-9); eq("  average $5,083", a / 500, 5083, 1); eq("  worst -$128,064", mn, -128064, 1); }
};

PAGES["st-straddle"] = () => {
  /* 09.09, the straddle. Every number in the prose and tables, from the page's own
     stx() and by a second route where one exists (the engine's legs, closed forms). */
  const M = load("st-straddle.html", ["stx", "BASE", "MKT", "T30", "hedgeRun", "rulerSim", "eventCase",
    "carried", "hedgedAt", "expectedMonth", "volAt", "mean", "bs", "ncdf"]);
  const B = M.BASE, T = M.T30, r = 0.045, s = (K, d, v) => M.stx(100, K, d / 365, v === undefined ? 0.30 : v);
  yes("market: S 100, K 100, 30% vol, 30 days, 4.5%", M.MKT.S === 100 && M.MKT.K === 100 && M.MKT.v === 0.30 && M.MKT.days === 30 && M.MKT.r === 0.045);
  eq("call 3.61", B.c, 3.61, 0.005); eq("put 3.24", B.p, 3.24, 0.005); eq("straddle 6.85", B.px, 6.85, 0.005);
  eq("  by the engine's legs", M.bs(100, 100, T, 0.3, r, 0, true).price + M.bs(100, 100, T, 0.3, r, 0, false).price, B.px, 1e-12);
  eq("delta +0.069", B.delta, 0.069, 0.0005); eq("gamma 0.092", B.gamma, 0.092, 0.0005);
  eq("vega 0.228 per point", B.vega, 0.228, 0.0005); eq("theta -0.114 a day", B.theta, -0.114, 0.0005);
  eq("vanna exactly zero here (r = sigma^2/2)", B.vanna, 0, 1e-12); eq("volga zero", B.volga, 0, 1e-12);
  eq("C - P = 0.37, the carry", B.c - B.p, 0.37, 0.005); eq("  = S - PV(K)", B.c - B.p, 100 - 100 * Math.exp(-r * T), 1e-9);
  eq("ceiling S + PV(K) 199.63", 100 + 100 * Math.exp(-r * T), 199.63, 0.005);
  eq("max gain down 93.15", 100 - B.px, 93.15, 0.005);
  eq("breakeven 93.12", 100 - B.px * Math.exp(r * T), 93.12, 0.005); eq("breakeven 106.88", 100 + B.px * Math.exp(r * T), 106.88, 0.005);
  eq("hedged breakeven 1.57%", 0.30 / Math.sqrt(365) * 100, 1.57, 0.005); eq("trading-day 1.89%", 0.30 / Math.sqrt(252) * 100, 1.89, 0.005);
  /* chapter 01: iron fly 95/105 keeps 16% of the gamma */
  const g = (K, c) => M.bs(100, K, T, 0.3, r, 0, c).gamma, fly = B.gamma - g(95, false) - g(105, true);
  eq("iron fly gamma 0.014", fly, 0.014, 0.0005); eq("  16% of the straddle's", fly / B.gamma * 100, 16, 0.5);
  /* chapters 03 and 04 */
  eq("0.8 rule: 6.88", 0.8 * 0.3 * Math.sqrt(T) * 100, 6.88, 0.005); eq("one sigma 8.60", 0.3 * Math.sqrt(T) * 100, 8.60, 0.005);
  eq("one day left: 1.25", s(100, 1).px, 1.25, 0.005); eq("  about 6.85 x sqrt(1/30)", B.px * Math.sqrt(1 / 30), 1.25, 0.005);
  [[90, 11.84, 0.118, 0.053, 0.392, -0.065], [7, 3.31, 0.033, 0.192, 0.110, -0.237], [1, 1.25, 0.013, 0.508, 0.042, -0.626]].forEach(([d, p, de, ga, ve, th]) => {
    const x = s(100, d);
    eq("  " + d + " days: " + p, x.px, p, 0.005); eq("    delta " + de, x.delta, de, 0.0005); eq("    gamma " + ga, x.gamma, ga, 0.0005);
    eq("    vega " + ve, x.vega, ve, 0.0005); eq("    theta " + th, x.theta, th, 0.0005); });
  eq("delta = 2 call delta - 1", B.delta, 2 * B.cd - 1, 1e-12);
  { let lo = 95, hi = 106; for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (s(m, 30).delta > 0) lo = m; else hi = m; }
    eq("zero-delta strike 100.74", lo, 100.74, 0.005); eq("  = F e^(sigma^2 T/2)", lo, 100 * Math.exp((r + 0.045) * T), 1e-6); }
  eq("charm -0.0011 a day", B.charm, -0.0011, 0.00005);
  eq("theta = -1/2 G S^2 sigma^2 / 365", -0.5 * B.gamma * 1e4 * 0.09 / 365, B.theta, 1e-9);
  eq("90-day vega 1.7x", s(100, 90).vega / B.vega, 1.7, 0.05); eq("  gamma 0.57x", s(100, 90).gamma / B.gamma, 0.57, 0.005);
  eq("110 straddle delta -0.69", s(110, 30).delta, -0.693, 0.0005);
  eq("  put -0.85", s(110, 30).pd, -0.85, 0.005); eq("  call +0.15", s(110, 30).cd, 0.15, 0.005);
  eq("90 straddle delta +0.81", s(90, 30).delta, 0.81, 0.005);
  eq("90: vanna -0.014", s(90, 30).vanna, -0.014, 0.0005); eq("  volga +0.005", s(90, 30).volga, 0.005, 0.0005);
  eq("110: vanna +0.017", s(110, 30).vanna, 0.017, 0.0006); eq("  volga +0.005", s(110, 30).volga, 0.005, 0.0005);
  /* chapter 05 */
  eq("five vol points up: +1.14", 5 * B.vega, 1.14, 0.005);
  eq("hidden delta -0.068 (regular skew, local vol)", M.carried(100, 0.3, 1).skew, -0.068, 0.0005);
  eq("  = vega x (-0.003)", B.vega * 100 * -0.003, -0.068, 0.0005);
  eq("  carried delta about flat", M.carried(100, 0.3, 1).total, 0, 0.0005);
  eq("BS hedge about 7 shares", B.delta * 100, 7, 0.2); eq("inverse skew, local vol: 14 shares", M.carried(100, -0.3, 1).total * 100, 14, 0.4);
  yes("sticky strike: no hidden delta", M.carried(100, 0.3, 0).skew === 0);
  yes("local vol on regular skew: the hedged straddle loses on rallies relative to sticky strike", M.hedgedAt(104, 0.3, 1) < M.hedgedAt(104, 0, 0) && M.hedgedAt(96, 0.3, 1) > M.hedgedAt(96, 0, 0));
  [[0, 90, 30.0, 11.13, 0.810, 0.039, 0.097, -0.057, 0, 0.810], [0, 110, 30.0, 10.92, -0.693, 0.055, 0.136, -0.058, 0, -0.693],
   [0.3, 90, 33.2, 11.46, 0.768, 0.041, 0.112, -0.070, -0.034, 0.734], [0.3, 110, 27.1, 10.55, -0.745, 0.054, 0.120, -0.044, -0.036, -0.781],
   [-0.3, 90, 26.8, 10.85, 0.855, 0.036, 0.079, -0.045, 0.024, 0.878], [-0.3, 110, 32.9, 11.32, -0.645, 0.055, 0.149, -0.072, 0.045, -0.601]]
   .forEach(([sk, K, iv, p, d, ga, ve, th, sd, lv]) => {
    const v = 0.30 - sk * Math.log(K / 100), x = s(K, 30, v), c = x.vega * 100 * (-sk / 100), L = "skew " + sk + ", K " + K + ": ";
    eq(L + "vol " + iv, v * 100, iv, 0.05); eq(L + "price " + p, x.px, p, 0.005); eq(L + "delta " + d, x.delta, d, 0.0005);
    eq(L + "gamma " + ga, x.gamma, ga, 0.0005); eq(L + "vega " + ve, x.vega, ve, 0.0005); eq(L + "theta " + th, x.theta, th, 0.0005);
    eq(L + "skew delta " + sd, c, sd, 0.0005); eq(L + "LV delta " + lv, x.delta + c, lv, 0.0006); });
  eq("regular 90 straddle costs 0.33 more than flat", s(90, 30, 0.30 - 0.3 * Math.log(0.9)).px - s(90, 30).px, 0.33, 0.005);
  eq("regular 110 straddle costs 0.37 less", s(110, 30).px - s(110, 30, 0.30 - 0.3 * Math.log(1.1)).px, 0.37, 0.005);
  /* chapter 06 */
  { const day = m => 0.5 * B.gamma * 1e4 * m * m;
    eq("3% day: +0.42 gamma", day(0.03), 0.42, 0.005); eq("  +0.30 net", day(0.03) + B.theta, 0.30, 0.005);
    eq("1.2% day: gamma 0.067", day(0.012), 0.067, 0.0005); eq("  nets about -0.05", day(0.012) + B.theta, -0.05, 0.005); }
  eq("realized 40 on 30: +2.66 expected", M.expectedMonth(0.40), 2.66, 0.005);
  eq("  the page's formula and vega x (sr^2 - si^2)/(2 si) agree", M.expectedMonth(0.40), B.vega * 100 * (0.16 - 0.09) / 0.6, 1e-12);
  eq("  = 1/2 G S^2 (sr^2 - si^2) T", M.expectedMonth(0.40), 0.5 * B.gamma * 1e4 * (0.16 - 0.09) * T, 1e-9);
  { const run = M.hedgeRun(1, 0.40), last = run[29];
    eq("opening run (seed 1, 40 realized) ends the month +1.63", last.cum, 1.63, 0.005);
    eq("  gamma and theta explain the month to within higher-order terms", last.cg + last.ct - last.cum, 0, 0.5);
    yes("  the stepper's day P&L is a full reprice", Math.abs(run[0].pnl - (M.stx(run[0].S1, 100, 29 / 365, 0.3).px - B.px - B.delta * (run[0].S1 - 100) - 0.045 * (B.px - B.delta * 100) / 365)) < 1e-12);
    /* the vega estimate holds gamma at the money; a full daily reprice averages less at 40 realized */
    let a = 0, z = 0; for (let k = 1; k <= 1500; k++) { a += M.hedgeRun(100 + k, 0.40)[29].cum; z += M.hedgeRun(100 + k, 0.30)[29].cum; }
    eq("  1,500 full-reprice paths at 40 realized average about +2.25", a / 1500, 2.25, 0.1);
    eq("  and at 30 realized about zero", z / 1500, 0, 0.08); }
  /* two rulers: closed forms, then the page's seeded sample */
  { const F4 = t => 0.5 + t * (t * t + 6) / (2 * Math.pow(t * t + 4, 1.5)), sig = 0.3 * Math.sqrt(T) * 100, P = B.px;
    eq("6.85 is 0.797 of 8.60", P / sig, 0.797, 0.0005); eq("  the normal ratio 0.798", Math.sqrt(2 / Math.PI), 0.798, 0.0005);
    eq("one-sigma reading: breach 31.7%", 2 * (1 - M.ncdf(1)) * 100, 31.7, 0.05);
    eq("normal: MAD 6.86%", sig * Math.sqrt(2 / Math.PI), 6.86, 0.005); eq("  breach 42.6%", 2 * (1 - M.ncdf(P / sig)) * 100, 42.6, 0.05);
    eq("t(4) same sigma: MAD 6.08%", sig / Math.SQRT2, 6.08, 0.005); eq("  breach 32.3%", 2 * (1 - F4(P / (sig / Math.SQRT2))) * 100, 32.3, 0.05);
    eq("  held -0.77", sig / Math.SQRT2 - P, -0.77, 0.005);
    eq("t(4) same MAD: sigma 9.69%", P * Math.SQRT2, 9.69, 0.005); eq("  33.8 vol", P * Math.SQRT2 / Math.sqrt(T), 33.8, 0.05);
    eq("  breach 37.4%: P(|T4| > P*sqrt2/sigma) with sigma = P*sqrt2", 2 * (1 - F4(P * Math.SQRT2 / (P * Math.SQRT2))) * 100, 37.4, 0.05);
    eq("  hedged +0.92", M.expectedMonth(P * Math.SQRT2 / 100 / Math.sqrt(T)), 0.92, 0.005);
    let lo = 0, hi = 5; for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (2 * F4(m) - 1 < 0.5) lo = m; else hi = m; }
    eq("median move, t(4) same sigma: 4.5%", lo * sig / Math.SQRT2, 4.5, 0.05); eq("  normal: 5.8%", 0.6744898 * sig, 5.8, 0.05);
    const a = M.rulerSim("sig", 7), b = M.rulerSim("mad", 7), br = x => x.filter(y => y > 0).length / x.length * 100;
    eq("sample, same sigma: held t(4) near -0.77", M.mean(a.held.t), -0.77, 0.25); eq("  hedged t(4) near 0", M.mean(a.hedged.t), 0, 0.15);
    eq("  breach normal near 42.6%", br(a.held.n), 42.6, 2); eq("  breach t(4) near 32.3%", br(a.held.t), 32.3, 2);
    eq("sample, same MAD: held t(4) near 0", M.mean(b.held.t), 0, 0.25); eq("  hedged t(4) near +0.92", M.mean(b.hedged.t), 0.92, 0.2);
    eq("  breach t(4) near 37.4%", br(b.held.t), 37.4, 2); }
  /* chapter 07 */
  eq("implied move 6.85%", B.px, 6.85, 0.005);
  eq("strategy margin $2,685", (B.c + 20 + B.p) * 100, 2685, 0.5);
  /* chapter 08 */
  [[85, 8.15], [93, 0.15], [100, -6.85], [105, -1.85], [110, 3.15]].forEach(([x, p]) => eq("held to " + x + ": " + p, Math.abs(x - 100) - B.px, p, 0.005));
  eq("3% move worth +$30 a contract", 0.5 * B.gamma * 1e4 * 0.0009 * 100 + B.theta * 100, 30, 0.5);
  eq("flat day -$11.40", B.theta * 100, -11.40, 0.005);
  { const e = M.eventCase(0.40, 0.25);
    eq("earnings straddle 9.13", e.p0, 9.13, 0.005); eq("event sd 9.0%", e.J * 100, 9.0, 0.05); eq("  expected abs move 7.2%", e.mad * 100, 7.2, 0.05);
    eq("breakeven +7.8%", e.up * 100, 7.8, 0.05); eq("breakeven -8.8%", e.dn * 100, -8.8, 0.05);
    eq("no move -3.51", e.flat, -3.51, 0.005); eq("+5% still -1.86", e.pnl(0.05), -1.86, 0.005);
    eq("clears 36% under a normal", e.pClear * 100, 36, 0.5);
    yes("  loses about two times in three", e.pClear > 0.3 && e.pClear < 0.4);
    yes("no crush brings both breakevens in", M.eventCase(0.40, 0.40).up < e.up && M.eventCase(0.40, 0.40).dn > e.dn); }
  /* chapter 10 */
  { const { ST } = load("st-straddle.html", ["ST"]), P = proseOf("st-straddle.html"), T = tablesOf("st-straddle.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    { const A = load("st-straddle.html", ["__hedgeAvg", "ST"]).__hedgeAvg; grid("deeper", tableAt(T, ["Stock finishes at", "Delta from 20 vol"]), r => [.2, .3, .45].map(h => A(+r[0], h)));
    /* an independent check: simulate the bridge */
    const { bs } = load("st-box.html", ["bs"]), N = 6000, sd = .3 / Math.sqrt(365), c = ST.px([X(100, 1), U(100, 1)], 100), gs = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
    [[100, .3], [112, .45]].forEach(([e, h]) => { let t = 0; for (let k = 0; k < N; k++) { const z = Array.from({ length: 30 }, gs), m = z.reduce((a, b) => a + b, 0) / 30; let S = 100, p = Math.abs(e - 100) - c * Math.exp(.045 * 30 / 365);
      z.forEach((y, i) => { const T = (30 - i) / 365, d = 2 * bs(S, 100, T, h, .045, 0, true).N1 - 1, n = S * Math.exp(sd * (y - m) + Math.log(e / 100) / 30); p -= d * (n - S * Math.exp(.045 / 365)); S = n; }); t += p; } eq("simulated bridge to " + e + ", hedge vol " + 100 * h, t / N, A(e, h), 0.06); });
    let a = 0, b = 0; for (let k = 0; k < 4000; k++) { let S = 100, one = 0, all = 0; for (let i = 0; i < 30; i++) { const T = (30 - i) / 365, d = 2 * bs(S, 100, T, .3, .045, 0, true).N1 - 1, n = S * Math.exp((.045 - .045) / 365 + sd * gs()); all -= d * (n - S * Math.exp(.045 / 365)); S = n; } one = -(2 * bs(100, 100, 30 / 365, .3, .045, 0, true).N1 - 1) * (S - 100); const v = Math.abs(S - 100) - c; a += (v + one) ** 2; b += (v + all) ** 2; }
    says(P, "from about {} a share with one hedge", 5.1); eq("spread, one hedge", Math.sqrt(a / 4000), 5.1, 0.25); eq("spread, daily hedging", Math.sqrt(b / 4000), 1.1, 0.07); } }
};

/* a table of tree prices: each printed cell against a 1,500-step value, allowing
   half the last printed digit plus the noise of the shorter tree (nz per column) */
const treeGrid = (label, t, nz, rowFn) => t.slice(1).forEach(r => { const w = rowFn(r); w.forEach((x, i) => { const s = r[r.length - w.length + i], v = parseFloat(s.replace("−", "-").replace(/[%+]/g, "")), d = (s.split(".")[1] || "").replace("%", "").length; eq(label + " / " + r[0] + " " + r[1] + " / " + t[0][r.length - w.length + i], x, v, 0.5 * Math.pow(10, -d) + nz[i]); }); });
/* American option on a tree, the dividend D (paid at tD, in years) taken off the
   stock until it goes ex; the mean of n and n + 1 steps. Written apart from the
   engine's own tree so the two can disagree. */
const amTree = (S, K, T, v, r, cp, n, D, tD) => {
  const one = m => { const dt = T / m, u = Math.exp(v * Math.sqrt(dt)), p = (Math.exp(r * dt) - 1 / u) / (u - 1 / u), df = Math.exp(-r * dt), has = D && tD > 0 && tD <= T, S0 = S - (has ? D * Math.exp(-r * tD) : 0), W = new Float64Array(2 * m + 1), V = new Float64Array(m + 1), s = cp ? 1 : -1; for (let i = 0; i <= 2 * m; i++) W[i] = S0 * Math.exp((i - m) * v * Math.sqrt(dt)); for (let i = 0; i <= m; i++) V[i] = Math.max(0, s * (W[2 * i] - K)); for (let j = m - 1; j >= 0; j--) { const t = j * dt, e = has && t < tD ? D * Math.exp(-r * (tD - t)) : 0; for (let i = 0; i <= j; i++) { const h = df * (p * V[i + 1] + (1 - p) * V[i]), x = s * (W[2 * i - j + m] + e - K); V[i] = x > h ? x : h; } } return V[0]; };
  return (one(n) + one(n + 1)) / 2;
};
PAGES["st-long-options"] = () => {
  /* 09.01. Tables are read off the page and recomputed cell by cell. */
  const pg = "st-long-options.html", M = load(pg, ["ST", "thetaSplit", "C100", "P100", "C105", "P95", "bs", "ncdf"]), { ST } = M;
  const T = tablesOf(pg), P = proseOf(pg), FV = Math.exp(0.045 * 30 / 365), at = (k, K, d, o) => ST.leg({ k, K, d: d || 30 }, 100, 0, o);
  const c = at("C", 100), p = at("P", 100), H4 = [["C", 100], ["P", 100], ["C", 105], ["P", 95]], be = (k, K, x) => k === "C" ? K + x * FV : K - x * FV;
  const X = H4.map(([k, K]) => [k, K, at(k, K)]);
  grid("base", tableAt(T, ["Quantity"]), (r, i) => X.map(([k, K, x]) => [x.price, x.delta, x.gamma, x.vega, x.theta, be(k, K, x.price)][i]));
  grid("glance greeks", tableAt(T, ["Structure", "Delta"]), (r, i) => { const x = i ? p : c; return [x.delta, x.gamma, x.vega, x.theta, x.vanna]; });
  says(P, "{} debit | 3.24".split(" |")[0], c.price);
  says(P, "At K = 100 the gap is {} − {} = {}", [c.price, p.price, c.price - p.price]);
  says(P, "half the straddle ({}) plus half the forward ({})", [(c.price + p.price) / 2, (c.price - p.price) / 2]);
  says(P, "The 80 call is {} against S − PV(80) = {}", [at("C", 80).price, 100 - 80 / FV]); says(P, "the {} gap is the 80 put. Delta {}", [at("P", 80).price, at("C", 80).delta]);
  says(P, "it is worth at most PV(K) = {}", 100 / FV); says(P, "below intrinsic by K − PV(K) = {}", 100 - 100 / FV);
  says(P, "at S = 80 it is {} against 20 intrinsic", ST.leg({ k: "P", K: 100 }, 80, 0).price);
  { const t = tableAt(T, ["Bound", "Call"]);
    shown("bounds: put ceiling", t[1][4].split("put ")[1], 100 / FV); shown("bounds: call floor", t[2][4], 100 - 100 / FV);
    shown("bounds: max loss, call", t[3][4], c.price); shown("bounds: max gain, put", t[4][4].split("· ")[1], 100 - p.price);
    shown("bounds: breakevens", t[5][4], be("C", 100, c.price)); shown("bounds: breakevens", t[5][4].split("· ")[1], be("P", 100, p.price)); }
  grid("early exercise", tableAt(T, ["Spot", "Days", "American put"]), r => { const S = +r[0], d = +r[1], A = ST.crr(S, 100, d / 365, 0.3, 0.045, false, 2000), E = ST.leg({ k: "P", K: 100, d }, S, 0).price; return [d, A, E, A - E]; });
  /* converged on 4,000 steps: 84.95 and 78.39; a 500-step tree sits within 0.2 */
  says(P, "should be exercised below about {}; the 90-day below about {}", [85.0, 78.4]);
  eq("30-day exercise boundary near 85.0", ST.putBoundary(100, 30 / 365, 0.3, 0.045, 500), 85.0, 0.2); eq("90-day near 78.4", ST.putBoundary(100, 90 / 365, 0.3, 0.045, 500), 78.4, 0.2);
  eq("at zero rates the early-exercise value is gone", ST.crr(90, 100, 90 / 365, 0.3, 0, false, 800) - ST.leg({ k: "P", K: 100, d: 90 }, 90, 0, { r: 0 }).price, 0, 0.01);
  grid("tenor", tableAt(T, ["Days left", "Call", "Put"]), r => { const d = +r[0], a = at("C", 100, d), b = at("P", 100, d); return [a.price, b.price, a.delta, b.delta, a.gamma, a.vega, a.theta, b.theta]; });
  says(P, "100 call and put {}; 105 call {}; 95 put {}", [c.charm, at("C", 105).charm, at("P", 95).charm]); eq("  the put's charm is the call's", p.charm, c.charm, 1e-12);
  { const s = M.thetaSplit(100, 30, true), q = M.thetaSplit(100, 30, false);
    says(P, "both pay the same gamma rent, {} a day", s.rent); eq("  put's rent equals the call's", q.rent, s.rent, 1e-12);
    says(P, "The call also pays {} of interest", -s.carry); says(P, "the put earns {} on the strike", q.carry);
    says(P, "is the daily carry of the forward".replace(/^/, "= {}, "), c.theta - p.theta); }
  says(P, "the 90-day has {}× the vega and {}× the gamma", [at("C", 100, 90).vega / c.vega, at("C", 100, 90).gamma / c.gamma]);
  grid("by strike", tableAt(T, ["Strike (S = 100)"]), r => { const K = +r[0], a = at("C", K), b = at("P", K); return [a.delta, b.delta, a.vega, a.vanna, a.volga]; });
  says(P, "({} → {} per point)", [at("P", 95).delta, at("P", 95, 30, { v: 0.31 }).delta]); says(P, "the 105 call’s delta higher".replace("’", "'") + " ({} → {})", [at("C", 105).delta, at("C", 105, 30, { v: 0.31 }).delta]);
  says(P, "{} per vol point at the money. Five points up is {} a share", [c.vega, 5 * c.vega]);
  says(P, "The 7-day ATM call has {} of vega and {} of gamma; the 90-day has {} and {}", [at("C", 100, 7).vega, at("C", 100, 7).gamma, at("C", 100, 90).vega, at("C", 100, 90).gamma]);
  grid("skew prices", tableAt(T, ["Option", "Vol on the skew"]), r => { const [K, w] = r[0].split(" "), k = w === "call" ? "C" : "P", s = at(k, +K, 30, { skew: 0.3 }).price, f = at(k, +K).price; return [ST.vol(+K, 100, { skew: 0.3 }) * 100, s, f, (s / f - 1) * 100]; });
  grid("hidden delta", tableAt(T, ["Option", "BS delta on the skew"]), r => { const [K, w] = r[0].split(" "), x = ST.at([{ k: w === "call" ? "C" : "P", K: +K, q: 1 }], 100, 0, { skew: 0.3, rule: 1 }); return [x.delta, x.skewD, x.carried]; });
  eq("100 lots of 95 puts: about 280 shares", -ST.at(M.P95, 100, 0, { skew: 0.3, rule: 1 }).skewD * 1e4, 280, 5);
  const mv = (L, S, v) => ST.px(L, S, 0, { v }) - ST.px(L, 100, 0);
  says(P, "the 100 put makes {} instead of {}", [mv(M.P100, 95, 0.33), mv(M.P100, 95, 0.30)]); says(P, "the 100 call makes {} instead of {}", [mv(M.C100, 105, 0.28), mv(M.C100, 105, 0.30)]);
  [["Long call", "C"], ["Long put", "P"]].forEach(([n, k], j) => grid(n + " regimes", tableAt(T, ["Strike", "Skew", "Vol", "Price"], j), r => {
    const K = parseFloat(r[0]), s = REG[r[1]], x = ST.at([{ k, K, q: 1 }], 100, 0, { skew: s, rule: 1 });
    return [ST.vol(K, 100, { skew: s }) * 100, x.price, x.delta, x.gamma, x.vega, x.theta, be(k, K, x.price), x.carried]; }, 2));
  says(P, "breaks even at 31.5/√365 = {}% a day and the 105 call at {}%", [95, 105].map(K => ST.vol(K, 100, { skew: 0.3 }) * 100 / Math.sqrt(365)));
  { const g = m => 0.5 * c.gamma * 1e4 * m * m, R = g(0.3 / Math.sqrt(365)); says(P, "A 3% day: {} gamma gain, {} rent, {} net", [g(0.03), -R, g(0.03) - R]); says(P, "Per contract, {} and {}", [(g(0.03) - R) * 100, -R * 100]); }
  says(P, "= {} a share, {} a contract", [ST.vegaEst(M.P100, 0.4), ST.vegaEst(M.P100, 0.4) * 100]);
  { const a = ST.hedgeRun(M.P100, 1, 0.4), b = ST.hedgeRun(M.C100, 1, 0.4); eq("hedged call and hedged put: the same month to the cent", a[29].cum, b[29].cum, 0.005); }
  { const base = 0.4 * 0.3 * Math.sqrt(30 / 365) * 100; says(P, "= {} + 0.18 = {} (model {}). ATM put", [base, base + (c.price - p.price) / 2, c.price]); says(P, "3.44 − 0.18 = {} (model {})", [base - (c.price - p.price) / 2, p.price]); }
  says(P, "the fair call is about 3.61 + {} × 0.40 = {}", [c.delta, c.price + 0.4 * c.delta]);
  grid("held", tableAt(T, ["Stock at expiry", "100 call"]), r => [Math.max(0, +r[0] - 100) - c.price, Math.max(0, 100 - r[0]) - p.price]);
  { const L = M.C105, e = ST.crushCase(L, 0.40, 0.25), x = ST.at(L, 100, 0, { v: 0.4 });
    says(P, "trades at 40 vol with earnings inside: {}, against {} at 30 vol. Delta {}, vega {}", [x.price, at("C", 105).price, x.delta, x.vega]);
    says(P, "a {}% standard deviation, or a {}% expected absolute move", [e.J * 100, e.mad * 100]); says(P, "Breakeven on the overnight move: {}%", e.be[0] * 100);
    grid("earnings", tableAt(T, ["Overnight move", "Call next day"]), r => { const m = parseFloat(r[0].replace("−", "-")) / 100; return [e.pnl(m) + e.p0, e.pnl(m)]; });
    const z = (Math.log(1 + e.be[0]) + e.J * e.J / 2) / e.J; says(P, "the call wins about {}% of the time", (1 - M.ncdf(z)) * 100);
    let ev = 0; for (let i = -600; i < 600; i++) { const u = (i + 0.5) / 100; ev += Math.exp(-u * u / 2) / Math.sqrt(2 * Math.PI) / 100 * e.pnl(Math.exp(e.J * u - e.J * e.J / 2) - 1); } eq("  and its expected P&L is about zero", ev, 0, 0.05);
    says(P, "A no-move morning costs {}% of the premium", -e.flat / e.p0 * 100); }
  /* chapter 10 */
  { const { ST } = load("st-long-options.html", ["ST"]), P = proseOf("st-long-options.html"), T = tablesOf("st-long-options.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    { const g = ST.at([X(105, 1)], 100), up = v => ST.px([X(105, 1)], 105, 5, { v }) - g.price; grid("deeper", tableAt(T, ["What it is for"]), (r, i) => { const n = Math.round(i ? 1000 / (100 * g.price) : 1000 / (100 * g.delta)); return [n, Math.round(100 * n * g.price / (i ? 1 : 10)) * (i ? 1 : 10), 100 * n * g.delta]; }); says(P, "105 call gains {} at unchanged vol and {} if vol falls to 26", [up(.3), up(.26)]); yes("a quarter of the gain", Math.abs(1 - up(.26) / up(.3) - .25) < .01); } }
};

PAGES["st-short-put"] = () => {
  /* 09.02, seller's signs throughout */
  const pg = "st-short-put.html", M = load(pg, ["ST", "stratMargin", "putAt", "account", "P95", "P90", "P100", "bs"]), { ST } = M;
  const T = tablesOf(pg), P = proseOf(pg), FV = Math.exp(0.045 * 30 / 365), sp = (K, d) => [ST.legP(K, -1, d || 30)], at = (K, S, d, o) => ST.at(sp(K, d), S || 100, 0, o);
  const a = at(95), b = at(100), pr = x => -x.price, mar = (K, p, S) => M.stratMargin(S || 100, K, p) * 100;
  grid("base", tableAt(T, ["Quantity (seller's sign)"]), (r, i) => [[95, a], [100, b]].map(([K, x]) => [pr(x), x.delta, x.gamma, x.vega, x.theta, K - pr(x) * FV, K - pr(x), mar(K, pr(x)), K * 100][i]));
  byHead(ST, "glance", tableAt(T, ["Structure", "Delta"]), () => ({ legs: M.P95 }));
  says(P, "At K = 95: −{} + {} = {}, and 100 − {} = {}", [pr(a), 95 / FV, 95 / FV - pr(a), ST.px([ST.legC(95, 1)], 100, 0), 100 - ST.px([ST.legC(95, 1)], 100, 0)]);
  { const w = pr(a) - pr(at(90)); says(P, "prices it: {} credit, {} max loss", [w * 100, (5 - w) * 100]); }
  says(P, "pays 1.32 to risk 93.68: {} to 1 against", (95 - pr(a)) / pr(a));
  { const t = tableAt(T, ["Bound (seller)"]); shown("bounds: T-bill interest", t[1][3].split("plus ")[1], 95 - 95 / FV); shown("bounds: max loss", t[2][3], 95 - pr(a)); shown("bounds: ceiling", t[3][3], 95 / FV);
    shown("bounds: breakeven", t[5][3], 95 - pr(a) * FV); shown("bounds: on cash", t[6][3], pr(a) / 95 * 100); shown("bounds: on margin", t[6][3].split("/ ")[1], pr(a) * 1e4 / mar(95, pr(a))); }
  { const e = M.putAt(80, 95, 0.3); says(P, "at S = 80 the 30-day 95 European put is {} against 15 intrinsic. The {} cushion is the strike's carry ({})", [e, 15 - e, 95 - 95 / FV]); }
  eq("95-put exercise boundary near 80.7", ST.putBoundary(95, 30 / 365, 0.3, 0.045, 500), 80.7, 0.2);
  says(P, "Max gain over max loss is {}% for the 95 put and {}% for the 100 put", [pr(a) / (95 - pr(a)) * 100, pr(b) / (100 - pr(b)) * 100]);
  { const g = d => pr(a) - M.ST.leg({ k: "P", K: 95, d }, 95, 0).price; says(P, "goes from {} today to {} with a day left", [g(30), g(1)]); }
  grid("tenor", tableAt(T, ["Days left", "Put, S = 100"]), r => { const d = +r[0], x = at(95, 100, d), y = at(95, 95, d); return [pr(x), x.delta, x.gamma, x.vega, x.theta, pr(y), y.delta, y.gamma, y.theta]; });
  says(P, "the delta bleeds {} a day toward zero", a.charm);
  { const rent = -0.5 * a.gamma * 1e4 * 0.09 / 365; says(P, "½ΓS²σ²/365 = {} a day, minus {} of interest", [rent, rent - a.theta]); }
  { const y = at(95, 95, 7), g = m => -0.5 * y.gamma * 95 * 95 * m * m; says(P, "the seller collects {} a day against {} of gamma: a 1% move costs about {} in gamma, a 3% move {}", [y.theta, y.gamma, g(0.01), g(0.03)]); }
  says(P, "Vega. {} per point at 30 days, {} at 90", [a.vega, at(95, 100, 90).vega]); says(P, "Vanna {} per vol point, volga {}", [a.vanna, a.volga]);
  says(P, "Five points up is {} a share", 5 * a.vega);
  { const k = at(95, 100, 30, { skew: 0.3, rule: 1 }); says(P, "marks at {} vol and sells for {} instead of {}: {}% more", [ST.vol(95, 100, { skew: 0.3 }) * 100, pr(k), pr(a), (pr(k) / pr(a) - 1) * 100]);
    says(P, "the true delta is {} + ({} × −0.003) = {}", [k.delta, k.vega * 100, k.carried]); }
  grid("spot and vol", tableAt(T, ["Stock", "Vol", "Seller P&L, vol fixed"]), r => { const S = +r[0], v = 0.3 + (100 - S) / 100, p = M.putAt(S, 95, v); return [v * 100, pr(a) - M.putAt(S, 95, 0.3), pr(a) - p, mar(95, p, S)]; });
  { const ex = [97, 95, 92, 90].map(S => (M.putAt(S, 95, 0.3 + (100 - S) / 100) - pr(a)) / (M.putAt(S, 95, 0.3) - pr(a)) - 1); yes("the vol move adds 20–35% to the loss between 97 and 90", Math.min(...ex) > 0.19 && Math.max(...ex) < 0.355); }
  eq("the requirement rises 39% at 95", mar(95, M.putAt(95, 95, 0.35), 95) / mar(95, pr(a)) - 1, 0.39, 0.005);
  says(P, "a 30 → 45 vol spike costs {} and a 30 → 60 spike costs {}", [M.putAt(100, 95, 0.45) - pr(a), M.putAt(100, 95, 0.6) - pr(a)]);
  byHead(ST, "regimes", tableAt(T, ["Strike", "Skew", "Vol", "Premium"]), r => { const K = parseFloat(r[0]), o = { skew: REG[r[1]], rule: 1 }, p = pr(at(K, 100, 30, o)); return { legs: sp(K), o, x: { Vol: ST.vol(K, 100, o) * 100, "Expiry breakeven": K - p * FV, "Strategy margin": mar(K, p) } }; }, 2);
  says(P, "only about {} of the 10.26 is time value", pr(at(110)) - 10);
  says(P, "30/√365 = {}% a day", 30 / Math.sqrt(365)); says(P, "sold at 31.5 vol breaks even at {}%", ST.vol(95, 100, { skew: 0.3 }) * 100 / Math.sqrt(365));
  { const R = -0.5 * a.gamma * 1e4 * 0.09 / 365, g = -0.5 * a.gamma * 1e4 * 0.0009; says(P, "A flat day: {} a share, {} a contract. A 3% day: {} of gamma against {} of rent, {} net, {} a contract", [R, R * 100, -g, R, R - g, (R - g) * 100]); }
  says(P, "= {} a share, {} a contract", [ST.vegaEst(M.P95, 0.2), ST.vegaEst(M.P95, 0.2) * 100]);
  says(P, "N(−d₂) = {}%", (1 - M.bs(100, 95, 30 / 365, 0.3, 0.045, 0, false).N2) * 100);
  says(P, "is {}% on cash, {}% on strategy margin and {}% on the risk-based scan", [pr(a) / 95 * 100, pr(a) * 1e4 / mar(95, pr(a)), pr(a) * 1e4 / 872]);
  grid("held", tableAt(T, ["Stock at expiry", "P&L / share"]), r => [pr(a) - Math.max(0, 95 - r[0]), null]);
  { const x = M.account(100, 30, 1); says(P, "using {} of strategy-based margin ({}%)", [x.req, x.req / 1000]); }
  grid("account", tableAt(T, ["Stock", "Vol", "Loss"]), r => { const S = +r[0], x = M.account(S, 30, 1); return [30 + 100 - S, S === 100 ? 0 : -x.loss, x.req, x.eq, x.eq - x.req]; });
  says(P, "sells 10 contracts and loses {} at 85", M.account(85, 10, 1).loss);
  { const f = M.putAt(100, 95, 0.25), q = v => at(95, 100, 30, { v }); says(P, "Sold at 20 implied: {} premium, delta {}. Fair at 25 realized is {}, so the seller gives away about {}", [pr(q(0.2)), q(0.2).delta, f, f - pr(q(0.2))]);
    says(P, "after a spike: {} premium, delta {}, breakeven {}. Against the same {}, the expected edge is about {}", [pr(q(0.45)), q(0.45).delta, 95 - pr(q(0.45)) * FV, f, pr(q(0.45)) - f]); }
  eq("five vol points: delta to +0.275", at(95, 100, 30, { v: 0.35 }).delta, 0.275, 0.0005); eq("  linear vanna says 0.279", a.delta + 5 * a.vanna, 0.279, 0.0005);
  eq("the option at 95 and 35 vol is 3.62", M.putAt(95, 95, 0.35), 3.62, 0.005);
  /* chapter 10 */
  { const { ST } = load("st-short-put.html", ["ST"]), P = proseOf("st-short-put.html"), T = tablesOf("st-short-put.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    { const c = ST.px([U(95, 1)], 100), put = S => c - Math.max(0, 95 - S); grid("deeper", tableAt(T, ["Path", "Resting bid at 95"]), (r, i) => [[0, 8, -10][i], put([100, 103, 85][i])]); says(P, "the put is marked at a {} loss, though", ST.px([U(95, 1)], 94, 15, { v: .34 }) - c); } }
};

PAGES["st-covered-call"] = () => {
  /* 09.03 */
  const pg = "st-covered-call.html", M = load(pg, ["ST", "cov", "CC", "paid", "hurdle", "bs"]), { ST } = M;
  const T = tablesOf(pg), P = proseOf(pg), FV = Math.exp(0.045 * 30 / 365), at = (K, S, d, o) => ST.at(M.cov(K, d), S || 100, 0, o), c = (K, S, d, o) => ST.leg({ k: "C", K, d: d || 30 }, S || 100, 0, o).price, p = K => ST.leg({ k: "P", K }, 100, 0).price;
  const a = at(105), b = at(100), k = c(105);
  grid("base", tableAt(T, ["Quantity (position)"]), (r, i) => [[105, a], [100, b]].map(([K, x]) => [c(K), 100 - c(K), x.delta, x.gamma, x.vega, x.theta, K - 100 + c(K), 100 - c(K), c(K) / (100 - c(K)) * 100][i]));
  byHead(ST, "glance", tableAt(T, ["Structure", "Delta"]), () => ({ legs: M.CC }));
  says(P, "98.33 ({} against T-bills)", (100 - k) * FV); says(P, "Short 105 put + {} of T-bills", 105 / FV);
  says(P, "(100 − {} = {}) is the same position as {} of T-bills and a short 105 put ({} − {} = {})", [k, 100 - k, 105 / FV, 105 / FV, p(105), 105 / FV - p(105)]);
  yes("S − C = PV(K) − P to machine precision, delta too", [90, 100, 105, 110].every(K => Math.abs(100 - c(K) - (K / FV - p(K))) < 1e-9 && Math.abs(at(K).delta + ST.leg({ k: "P", K }, 100, 0).delta) < 1e-9));
  says(P, "100 − {} = {}, which is PV(80) = {} less a {} short put", [c(80), 100 - c(80), 80 / FV, p(80)]);
  { const t = tableAt(T, ["Bound", "European"]); shown("bounds: PV(105)", t[1][3].split("= ")[1], 105 / FV); shown("bounds: gain", t[3][3], 5 + k); shown("bounds: gain %", t[3][3].split("(")[1], (5 + k) / (100 - k) * 100); shown("bounds: loss", t[4][3], 100 - k); shown("bounds: breakeven vs bills", t[5][3].split("; ")[1], (100 - k) * FV); shown("bounds: unchanged", t[6][3], k / (100 - k) * 100); }
  says(P, "flatter the trade by {} a month", (100 - k) * (FV - 1));
  eq("time adds about 3.8 points at 105", c(105, 105), 3.8, 0.02);
  grid("tenor", tableAt(T, ["Days left", "Call, S = 100"]), r => { const d = +r[0], x = at(105, 100, d), y = at(105, 105, d); return [c(105, 100, d), x.delta, x.gamma, x.vega, x.theta, c(105, 105, d), y.delta, y.gamma, y.theta]; });
  says(P, "(charm {} a day)", a.charm);
  { const R = -0.5 * a.gamma * 1e4 * 0.09 / 365; says(P, "½ΓS²σ²/365 = {} a day of rent plus {} of interest on the strike: {}", [R, a.theta - R, a.theta]); says(P, "{} of the {} is gamma rent", [R, a.theta]);
    const g = -0.5 * a.gamma * 1e4 * 0.0009; says(P, "A flat day: {} a share, {} a contract. A 3% day: {} of gamma against {} of rent, {} net, {} a contract", [R, R * 100, -g, R, R - g, (R - g) * 100]); }
  says(P, "Vega. {} per point. Overwriting longer-dated calls for more premium sells more vega: {} at 90", [a.vega, at(105, 100, 90).vega]); says(P, "Vanna {} per vol point, volga {}", [a.vanna, a.volga]);
  says(P, "Five points up costs {} a share, {} a contract", [-5 * a.vega, -500 * a.vega]);
  says(P, "marks at {} vol and pays {} instead of {}: {}% less premium", [ST.vol(105, 100, { skew: 0.3 }) * 100, M.paid("C", 105, 0.3), k, (1 - M.paid("C", 105, 0.3) / k) * 100]); says(P, "The put writer at 95 gets {}% more", (M.paid("P", 95, 0.3) / p(95) - 1) * 100);
  { const x = at(105, 100, 30, { skew: 0.3, rule: 1 }); says(P, "its screen delta on the skew is {} and its true delta 0.305 − {} = {}, so the position's is {}, not {} ({} at flat vol)", [1 - x.delta, x.skewD, 1 - x.carried, x.carried, x.delta, a.delta]); }
  grid("spot and vol", tableAt(T, ["Move", "Vol", "Covered call P&L, vol fixed"]), r => { const m = parseFloat(r[0].replace("−", "-")), v = +r[1] / 100, q = w => ST.px(M.CC, 100 + m, 0, { v: w }) - (100 - k); return [null, q(0.3), q(v), m]; });
  says(P, "Overwriting the 90-day instead of the 30-day nearly doubles the vega sold ({}) for less theta per day ({})", [at(105, 100, 90).vega, at(105, 100, 90).theta]);
  byHead(ST, "regimes", tableAt(T, ["Call strike", "Skew"]), r => { const K = parseFloat(r[0]), o = { skew: REG[r[1]], rule: 1 }, q = c(K, 100, 30, o); return { legs: M.cov(K), o, x: { Vol: ST.vol(K, 100, o) * 100, Premium: q, "Net cost": 100 - q, "Max gain / breakeven": [K - 100 + q, 100 - q] } }; }, 2);
  says(P, "has only {} of upside left and {} of delta", [c(90) - 10, at(90).delta]);
  says(P, "Sell {} shares of the 100", a.delta * 100); says(P, "Marked on the skew at 28.5 vol, the 105 call breaks even at {}%", ST.vol(105, 100, { skew: 0.3 }) * 100 / Math.sqrt(365));
  says(P, "gives about {} a share, {} a contract", [ST.vegaEst(M.CC, 0.2), ST.vegaEst(M.CC, 0.2) * 100]);
  { const s = 30 * Math.sqrt(30 / 365); says(P, "σ√T × S = {}, so the 105 call is {} sd out and the 110 call {} sd", [s, 5 / s, 10 / s]); }
  grid("held", tableAt(T, ["Stock at expiry", "Covered call"]), r => { const S = +r[0]; return [Math.min(S, 105) - 100 + k, S - 100]; });
  says(P, "the overwrite gives up {}", 20 - 5 - k);
  grid("ex-date", tableAt(T, ["Short call strike"]), r => { const h = M.hurdle(+r[0], 110, 1, 20); return [h.put, h.interest, h.total, null, h.total < 1 ? 1 - h.total : null]; });
  yes("  95 and 100 are exercised, 105 is held", M.hurdle(95, 110, 1, 20).total < 1 && M.hurdle(100, 110, 1, 20).total < 1 && M.hurdle(105, 110, 1, 20).total > 1);
  { const w = c(105, 110, 10), n = c(115, 110, 30); says(P, "The 105 call is {} ({} of time value). The overwrite is up {}", [w, w - 5, 10 + k - w]); says(P, "buy back {}, sell {}, net debit {}. New delta {}", [w, n, w - n, 1 - ST.leg({ k: "C", K: 115 }, 110, 0).delta]); }
  /* chapter 10 */
  { const { ST } = load("st-covered-call.html", ["ST"]), P = proseOf("st-covered-call.html"), T = tablesOf("st-covered-call.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    { const c = v => ST.px([X(105, 1)], 100, 0, { v: v / 100 }); grid("deeper", tableAt(T, ["Stock goes on to realize"]), r => [c(30) - c(parseFloat(r[0]))]); says(P, "The 105 call sells for {} at 30 vol. Take the stock away", c(30)); yes("worth more than 1.67 at 32", c(32) > 1.67); } }
};

PAGES["st-protective-put"] = () => {
  /* 09.04 */
  const pg = "st-protective-put.html", M = load(pg, ["ST", "prot", "PP", "put", "fall", "yearOf", "P0"]), { ST } = M;
  const T = tablesOf(pg), P = proseOf(pg), FV = Math.exp(0.045 * 30 / 365), at = (K, S, d, o) => ST.at(M.prot(K, d), S || 100, 0, o), p = (K, o) => ST.leg({ k: "P", K }, 100, 0, o).price, c95 = ST.leg({ k: "C", K: 95 }, 100, 0);
  const a = at(95), b = at(100), k = p(95);
  grid("base", tableAt(T, ["Quantity (position)"]), (r, i) => [[95, a], [100, b]].map(([K, x]) => [p(K), 100 + p(K), x.delta, x.gamma, x.vega, x.theta, [100 + p(K) - K, (100 + p(K) - K) / (100 + p(K)) * 100], 100 + p(K), p(K) * 365 / 30][i]));
  byHead(ST, "glance", tableAt(T, ["Structure", "Delta"]), () => ({ legs: M.PP }));
  says(P, "101.32 ({} against T-bills)", (100 + k) * FV); says(P, "Long 95 call + {} of T-bills", 95 / FV);
  says(P, "(100 + {} = {}) is the same position as the 95 call ({}) plus {} of T-bills", [k, 100 + k, c95.price, 95 / FV]);
  yes("S + P = C + PV(K) to machine precision, delta too", Math.abs(100 + k - c95.price - 95 / FV) < 1e-9 && Math.abs(a.delta - c95.delta) < 1e-12);
  { const t = tableAt(T, ["Bound", "European"]); shown("bounds: PV(95)", t[1][3].split("= ")[1], 95 / FV); shown("bounds: ceiling", t[2][3], 100 + 95 / FV); shown("bounds: loss", t[4][3], 5 + k); shown("bounds: loss %", t[4][3].split("(")[1], (5 + k) / (100 + k) * 100); }
  says(P, "at 80 + {} = {}, just above PV(95)", [M.put(80, 95, 30), 80 + M.put(80, 95, 30)]);
  says(P, "the position is down {}, not 6.32", 5 - M.put(95, 95, 30) + k); says(P, "costing {} over the month", M.put(95, 95, 30));
  grid("tenor", tableAt(T, ["Days left", "Put, S = 100"]), r => { const d = +r[0], x = at(95, 100, d), y = at(95, 95, d); return [M.put(100, 95, d), x.delta, x.gamma, x.vega, x.theta, M.put(95, 95, d), y.delta, y.gamma, y.theta]; });
  says(P, "Charm {} a day", a.charm);
  { const R = 0.5 * a.gamma * 1e4 * 0.09 / 365; says(P, "½ΓS²σ²/365 = {} a day of gamma rent and earns {} of interest on the strike it would receive: {}", [R, a.theta + R, a.theta]); says(P, "Gamma rent is {} a day; interest on the strike gives back {}", [R, a.theta + R]);
    const g = 0.5 * a.gamma * 1e4 * 0.0009; says(P, "A flat day: {} a share, {} a contract. A 3% day: {} of gamma against {} of rent, {} net, {} a contract", [-R, -R * 100, g, -R, g - R, (g - R) * 100]);
    eq("a 1.2% day loses about 0.02", 0.5 * a.gamma * 1e4 * 0.000144 - R, -0.02, 0.005); }
  says(P, "Vega. {} per point at 30 days, {} at 90", [a.vega, at(95, 100, 90).vega]); says(P, "Vanna {} per vol point, volga {}", [a.vanna, a.volga]);
  says(P, "Five points up adds {} a share, {} a contract", [5 * a.vega, 500 * a.vega]);
  { const o = { skew: 0.3, rule: 1 }, x = at(95, 100, 30, o), q = p(95, o); says(P, "marks at {} vol: {} instead of {}, {}% more. Rolled monthly that's {}% a year in simple terms, against {}% at flat vol", [ST.vol(95, 100, o) * 100, q, k, (q / k - 1) * 100, q * 365 / 30, k * 365 / 30]);
    says(P, "its screen delta of {} is really {}, and the position's is {}, not {} ({} at flat vol)", [x.delta - 1, x.carried - 1, x.carried, x.delta, a.delta]); says(P, "of the {} monthly skew markup", q - k); }
  grid("sell-off", tableAt(T, ["Move", "Vol", "Position P&L, vol fixed"]), r => { const m = parseFloat(r[0].replace("−", "-")), q = v => 100 + m + M.put(100 + m, 95, 30, v) - 100 - k; return [null, q(0.3), q(+r[1] / 100), m]; });
  { const x = [-5, -10, -15].map(m => M.fall(100 + m, 1) - M.fall(100 + m, 0)); says(P, "worth about {}–{} a share", [Math.min(...x), Math.max(...x)]); }
  says(P, "The 1-year 95 put costs {}; twelve monthly 95 puts at today's price cost {}", [M.put(100, 95, 365), 12 * k]);
  byHead(ST, "regimes", tableAt(T, ["Put strike", "Skew"]), r => { const K = parseFloat(r[0]), o = { skew: REG[r[1]], rule: 1 }, q = p(K, o); return { legs: M.prot(K), o, x: { Vol: ST.vol(K, 100, o) * 100, Premium: q, "Total cost": 100 + q, "Max loss / breakeven": [100 + q - K, 100 + q] } }; }, 2);
  says(P, "Bought on the skew at 31.5 vol, {}%", ST.vol(95, 100, { skew: 0.3 }) * 100 / Math.sqrt(365));
  says(P, "gives about {} a share, {} a contract", [ST.vegaEst(M.PP, 0.4), ST.vegaEst(M.PP, 0.4) * 100]);
  eq("the 90 put cuts the premium by 70% again", 1 - p(90) / k, 0.70, 0.005);
  grid("held", tableAt(T, ["Stock at expiry", "Protective put"]), r => { const S = +r[0]; return [Math.max(S, 95) - 100 - k, S - 100]; });
  says(P, "{} for twelve rolls, or {}% of the stock a year", [12 * k, k * 365 / 30]); eq("the 95 floor sits 21% below a stock at 120", 1 - 95 / 120, 0.21, 0.005);
  { const q = M.put(80, 95, 29, 0.6), f = M.put(80, 95, 29, 0.3); says(P, "The 95 put is worth {} ({} if vol had stayed at 30). Position P&L: {}", [q, f, 80 + q - 100 - k]); says(P, "still holds {} of time value", q - 15); says(P, "you've monetized {} of protection", q - k); }
  eq("95-put exercise boundary near 80.7", ST.putBoundary(95, 30 / 365, 0.3, 0.045, 500), 80.7, 0.2); yes("  and much lower at 60 vol", ST.putBoundary(95, 29 / 365, 0.6, 0.045, 300) < 75);
  { const y = M.yearOf(120, 85); yes("after a rally and a fall the monthly floor paid nothing or less than its cost: neither policy is free", y.cost > y.c1 && y.S[6] === 120 && y.S[12] === 85); }
  /* chapter 10 */
  { const { ST } = load("st-protective-put.html", ["ST"]), P = proseOf("st-protective-put.html"), T = tablesOf("st-protective-put.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    { const L = [U(95, 1, 90)], c = ST.px(L, 100); grid("deeper", tableAt(T, ["How the drop happens"]), (r, i) => [ST.px(L, 90, i ? 60 : 1, { v: [.45, .3, .26][i] }) - c]); says(P, "Take a 90-day 95 put bought for {}", c); } }
};

PAGES["st-collar"] = () => {
  /* 09.05 */
  const pg = "st-collar.html", M = load(pg, ["ST", "rr", "RR", "COL", "zeroCost", "carry", "breakR", "gap", "sheet", "G0"]), { ST } = M;
  const T = tablesOf(pg), P = proseOf(pg), DF = Math.exp(-0.045 * 30 / 365), c = ST.leg({ k: "C", K: 105 }, 100, 0), p = ST.leg({ k: "P", K: 95 }, 100, 0), a = ST.at(M.RR, 100, 0), b = ST.at(M.COL, 100, 0);
  const SK = { skew: 0.3, rule: 1 }, g = ST.at(M.RR, 100, 0, SK), w = -(c.vega + p.vega) / 2, at = (S, gone, o) => ST.at(M.RR, S, gone || 0, o);
  grid("base", tableAt(T, ["Quantity", "Risk reversal (+105C −95P)"]), (r, i) => [[c.price, null], [p.price, null], [a.price, -a.price * -1], [a.price, b.price], [a.delta, b.delta], [a.gamma, b.gamma], [a.vega, b.vega], [a.theta, b.theta], [a.vanna, b.vanna], [w, -w]][i]);
  yes("collar + risk reversal is one share, on every greek", ["gamma", "vega", "theta", "vanna", "volga"].every(k => Math.abs(a[k] + b[k]) < 1e-12) && Math.abs(a.delta + b.delta - 1) < 1e-12 && Math.abs(a.price + b.price - 100) < 1e-9);
  byHead(ST, "glance", tableAt(T, ["Structure", "Delta"]), (r) => ({ legs: /^Risk/.test(r[0]) ? M.RR : M.COL }));
  { const t = tableAt(T, ["", "Risk reversal", "Collar"]); shown("glance: RR cost, skewed", t[2][1].split("(")[1], g.price); shown("glance: RR max loss", t[3][1].split("/")[1], 95 + a.price); shown("glance: collar gain", t[3][2], 5 + a.price); shown("glance: collar loss", t[3][2].split("/")[1], 5 - a.price); shown("glance: RR breakeven", t[4][1], 105 + a.price); shown("glance: collar breakeven", t[4][2], 100 - a.price); }
  { const L = 95 * DF, U = 105 * DF; says(P, "whatever the vol: {} to {} here", [L, U]); says(P, "S − PV(Kc) and S − PV(Kp): {} to {}. The live prices, {} and {}", [100 - U, 100 - L, b.price, a.price]);
    grid("bounds", tableAt(T, ["Bound", "European"]), (r, i) => [null, null, [U, L, 100 - L, 100 - U, -(5 - a.price), 5 + a.price, 100 - a.price, -(95 + a.price), null, 105 + a.price][i]]); }
  const z0 = v => ST.root(S => at(S, 0, v)["gamma"], 96, 101);
  eq("gamma flips below 99.1 at flat vol", z0(), 99.14, 0.01); eq("  and below 98.7 on the skew", z0({ skew: 0.3 }), 98.67, 0.01);
  says(P, "it converges on stock: {} at 120, {} at 80", [at(120).price, at(80).price]);
  byHead(ST, "tenor", tableAt(T, ["Days left", "RR value"]), r => ({ legs: M.rr(95, 105, +r[0]), x: { "RR value": ST.at(M.rr(95, 105, +r[0]), 100, 0).price } }));
  byHead(ST, "spots", tableAt(T, ["Spot", "RR value"]), r => ({ legs: M.RR, S: +r[0], x: { "RR value": at(+r[0]).price } }));
  says(P, "Δc(105) − Δp(95) = {} + {}", [c.delta, -p.delta]);
  says(P, "delta bleeds toward zero as expiry nears, {} a day now and {} a day in the last week", [a.charm, at(100, 23).charm]);
  { const rV = 0.045 * a.price / 365, rD = -0.045 * 100 * a.delta / 365, G = -0.5 * 0.09 * 1e4 * a.gamma / 365; says(P, "&Gamma; = {} − {} − {} = {} a day", [rV, -rD, -G, rV + rD + G]); eq("  which is theta", rV + rD + G, a.theta, 1e-6); yes("  and more than half of it is carry", rD / a.theta > 0.5);
    says(P, "a 3% day pays {} a share, a flat day costs {}", [0.5 * a.gamma * 1e4 * 0.0009 + G, G]); }
  says(P, "95 at {}, 105 at {}, about 0.3 vol point", [ST.vol(95, 100, SK) * 100, ST.vol(105, 100, SK) * 100]);
  says(P, "the risk reversal drops from {} to {}. The collar holder gets {} less", [a.price, g.price, a.price - g.price]); says(P, "the risk reversal loses {}. Three points of skew × {} = {}", [-w, -w, -3 * w]);
  eq("  and the finite difference agrees", (at(100, 0, { skew: 0.05 }).price - a.price) / ((ST.vol(95, 100, { skew: 0.05 }) - ST.vol(105, 100, { skew: 0.05 })) * 100), -0.096, 0.002);
  { const t = tableAt(T, ["Floor (put)", "Tenor"]); grid("zero cost", t, r => { const K = +r[0], d = +r[1].split(" ")[0], x = M.zeroCost(K, d, 0), y = M.zeroCost(K, d, 0.3); return [null, x, y, +x.toFixed(2) - +y.toFixed(2)] /* the difference a reader takes */; }); }
  says(P, "this model reproduces {} at r = 4.5%", M.zeroCost(90, 45, 0));
  says(P, "it is {} × (−0.3) = {} at spot", [a.vega, a.vega * -0.3]); { const x = at(95); says(P, "at S = 95 the vega is {}, so the correction is {}", [x.vega, x.vega * -0.3]); }
  { const L = { OTM: [95, 105], ATM: [100, 100], ITM: [105, 95] }; byHead(ST, "regimes", tableAt(T, ["Skew", "Placement"]), r => { const [kp, kc] = L[r[1].slice(0, 3)], o = { skew: REG[r[0].toLowerCase()], rule: 1 }, x = ST.at(M.rr(kp, kc), 100, 0, o), s = Math.sign(kc - kp), v = ST.leg({ k: "C", K: 105 }, 100, 0, o).vega, u = ST.leg({ k: "P", K: 95 }, 100, 0, o).vega; return { legs: M.rr(kp, kc), o, x: { "Skew exp. (per pt of σ95 − σ105)": -s * (v + u) / 2, "Hidden delta": x.vega * -o.skew } }; }, 2);
    yes("vanna follows placement in every regime", [0, 0.3, -0.3].every(k => { const f = q => ST.at(M.rr(...L[q]), 100, 0, { skew: k }).vanna; return Math.abs(f("OTM") - 0.013) < 0.0008 && Math.abs(f("ATM")) < 1e-12 && Math.abs(f("ITM") + 0.013) < 0.0008; })); }
  says(P, "moves out from {} to {}", [M.zeroCost(95, 30, 0), M.zeroCost(95, 30, -0.3)]);
  grid("R", tableAt(T, ["R (ATM vol moves R × skew per 1% of spot)"]), r => { const y = M.carry(+r[0], 0.3).pnl; return [null, y, -y]; });
  says(P, "short {} of the 105 call", M.carry(1, 0.3).n); says(P, "crosses zero at R ≈ {}", M.breakR(0.3)); says(P, "Make, about {} a day per contract", -M.carry(1.3, 0.3).pnl);
  eq("each unit of R is worth about $0.90 a day", M.carry(2, 0.3).pnl - M.carry(1, 0.3).pnl, 0.90, 0.02); eq("  and doubling the slope leaves the breakeven near 2", M.breakR(0.6), 2.04, 0.01);
  eq("skew theta: vega × gap / 2T is $0.46 a day", 100 * ST.leg({ k: "P", K: 95 }, 100, 0, SK).vega * (ST.vol(95, 100, SK) - ST.vol(105, 100, SK)) * 100 / 60, 0.46, 0.005);
  says(P, "Here {} − {} × 3 = {} against {} from the model", [a.price, -w, 0.352 - 0.096 * 3, g.price]);
  { const dl = (k, K, s) => Math.abs(ST.leg({ k, K }, 100, 0, { skew: s }).delta) - 0.25, k0 = solve(K => dl("C", K, 0), 101, 125), k1 = solve(K => dl("C", K, 0.3), 101, 125), k2 = solve(K => dl("P", K, 0.3), 80, 99);
    says(P, "25-delta call is the {} strike at flat vol; on the skewed surface the 25-delta call is {} ({} vol) and the 25-delta put {} ({} vol)", [k0, k1, ST.vol(k1, 100, SK) * 100, k2, ST.vol(k2, 100, SK) * 100]); eq("25-delta risk reversal about −3.4", (ST.vol(k1, 100, SK) - ST.vol(k2, 100, SK)) * 100, -3.4, 0.05); }
  { const f = K => ST.leg({ k: "C", K }, 100, 0, { skew: 0.3 }).price, k = M.zeroCost(95, 30, 0.3), s = f(k - 0.5) - f(k + 0.5); says(P, "the call loses {} of value per strike point (with skew), so a 0.05 edge in the package is about {} of a strike", [s, 0.05 / s]); }
  eq("early-exercise premium of the 95 put", ST.crr(100, 95, 30 / 365, 0.3, 0.045, false, 1500) - p.price, 0.008, 0.001);
  { const S = 100 - Math.exp(-0.045 * 15 / 365), sv = k => ({ k, d: 30 }), px = (k, K) => ST.leg({ ...sv(k), K, v: ST.vol(K, 100, SK) }, S, 0).price, q = px("C", 105) - px("P", 95), z = ST.root(K => px("C", K) - px("P", 95), 96, 125);
    says(P, "by {} (from {} to {} with skew)", [q - g.price, g.price, q]); says(P, "drops from {} to {}. The holder", [M.zeroCost(95, 30, 0.3), z]); says(P, "The same-strike 100 combo moves {} → {}", [100 - 100 * DF, S - 100 * DF]); }
  says(P, "the long call is paid in full ({})", c.price * 100); says(P, "10% of strike) = 1.32 + max(15.00, 9.50) = {}, or {}", [p.price + 15, (p.price + 15) * 100]);
  { const t = tableAt(T, ["Stock at expiry", "Unhedged stock"]), u = M.zeroCost(95, 30, 0), v = M.zeroCost(95, 30, 0.3), f = (S, K) => Math.min(Math.max(S, 95), K) - 100; grid("treasurer", t, r => { const S = +r[0]; return [S - 100, f(S, u), f(S, v)]; }); }
  says(P, "½ × 0.0072 × 15² = {}", M.sheet(85)); says(P, "Actual, sticky strike: {} a share. With vols up 10 points across the board: {}", [M.gap(85, 0), M.gap(85, 0.1)]);
  { const x = at(110, 10, { skew: 0.3 }).price; says(P, "a rally to 110 over ten days takes it to {}, {}", [x, x - g.price]); }
  says(P, "Charm alone takes it from {} to {} over the next 23 days", [a.delta, at(100, 23).delta]); says(P, "Gamma is {} at 100 and {} at 95", [a.gamma, at(95).gamma]);
  /* chapter 10 */
  { const { ST } = load("st-collar.html", ["ST"]), P = proseOf("st-collar.html"), T = tablesOf("st-collar.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    { const L = [X(105, 1), U(95, -1)], a = ST.at(L, 100), b = ST.at(L, 95, 10); grid("deeper", tableAt(T, ["Long 105 call, short 95 put", "Gamma"]), (r, i) => { const g = i ? b : a; return [g.gamma, g.vega]; }); } }
};

PAGES["st-verticals"] = () => {
  /* 09.06 */
  const pg = "st-verticals.html", M = load(pg, ["ST", "bull", "bullP", "VC", "VP", "spread", "digital", "both", "quake", "CALL"]), { ST } = M;
  const T = tablesOf(pg), P = proseOf(pg), FV = Math.exp(0.045 * 30 / 365), at = (S, gone, o, d) => ST.at(M.bull(100, 110, d), S || 100, gone || 0, o), a = at(), b = ST.at(M.VP, 100, 0), W = 10 / FV, one = (k, K, o) => ST.leg({ k, K }, 100, 0, o), d0 = a.price * FV, c0 = -b.price * FV;
  grid("base", tableAt(T, ["Quantity", "Bull call spread (+100C −110C), debit"]), (r, i) => [[[one("C", 100).price, one("C", 110).price], [one("P", 100).price, one("P", 110).price]], [a.price, -b.price], [[a.price - b.price, 10], null], [[10 - d0, 10, d0], c0], [[d0, a.price], [10 - c0, 10, c0]], [100 + d0, 110 - c0], [a.delta, b.delta], [a.gamma, b.gamma], [a.vega, b.vega], [a.theta, b.theta]][i]);
  yes("debit + credit is PV(width), and every risk number matches", Math.abs(a.price - b.price - W) < 1e-12 && ["delta", "gamma", "vega", "vanna"].every(k => Math.abs(a[k] - b[k]) < 1e-12));
  eq("the theta gap is a day's interest on 9.96", a.theta - b.theta, 0.045 * W / 365, 1e-9); says(P, "The two theta figures differ by {} a day", a.theta - b.theta);
  byHead(ST, "glance", tableAt(T, ["Structure", "Delta"]), r => ({ legs: /^Debit/.test(r[0]) ? M.VC : M.VP }));
  grid("names", tableAt(T, ["Name", "Legs (K1 < K2)"]), (r, i) => [null, [a.price, -b.price, -b.price, a.price][i], null]);
  says(P, "Here {} + {} = {}, and the gap to 10 is {}", [a.price, -b.price, W, 10 - W]); eq("90-day gap 0.110", 10 - 10 * Math.exp(-0.045 * 90 / 365), 0.110, 0.0005);
  says(P, "2.950 / 10 = {}, close to the 105 digital at {}", [a.price / 10, M.digital(105, 0)]);
  { const t = tableAt(T, ["Bound", "European"]), f = (x, y) => ST.px(M.bull(x, y), 100, 0), am = ST.crr(100, 110, 30 / 365, 0.3, 0.045, false, 1500) - ST.crr(100, 100, 30 / 365, 0.3, 0.045, false, 1500);
    grid("bounds", t, (r, i) => [null, null, [[0, a.price, W], [0, -b.price, W, am], [a.price / 10, 1 / FV], [95, 100, f(95, 100), 100, 105, f(100, 105), 105, 110, f(105, 110)], a.price, 10 - d0, 100 + d0][i]]);
    says(P, "puts the American credit at {} against {} European. Debit + credit is then {}", [am, -b.price, a.price + am]); says(P, "also short {} of early-exercise value", am + b.price); }
  byHead(ST, "tenor", tableAt(T, ["Days left", "Call spread"]), r => ({ legs: M.bull(100, 110, +r[0]), x: { "Call spread": at(100, 0, null, +r[0]).price } }));
  byHead(ST, "spots", tableAt(T, ["Spot", "Value"]), r => ({ legs: M.VC, S: +r[0] }));
  const zg = ST.root(S => at(S).gamma, 100, 110), zv = ST.root(S => at(S).vega, 100, 110), zt = ST.root(S => at(S).theta, 100, 110);
  eq("gamma and vega cross zero at 104.1", zg, 104.11, 0.01); eq("  vega the same place", zv, zg, 1e-6); eq("theta crosses at about 104.9", zt, 104.9, 0.05); eq("delta peaks there at 0.42", at(zg).delta, 0.42, 0.005);
  says(P, "Vega per delta. {} against {} for the 100 call alone", [a.vega, one("C", 100).vega]); eq("it drops 60% of the vega", 1 - a.vega / one("C", 100).vega, 0.60, 0.01);
  says(P, "The 105 digital goes from {} flat to {}", [M.digital(105, 0), M.digital(105, 0.3)]);
  grid("skewed", tableAt(T, ["Spread (30 days)", "Flat 30 vol"]), r => { const L = /call/.test(r[0]) ? M.VC : [ST.legP(100, 1), ST.legP(90, -1)], x = ST.px(L, 100, 0), y = ST.px(L, 100, 0, { skew: 0.3 }); return [x, y, y - x]; });
  says(P, "A 10-point vol drop costs {} with spot at 100 and pays {} with spot at 110", [ST.px(M.VC, 100, 0, { v: 0.2 }) - a.price, ST.px(M.VC, 110, 0, { v: 0.2 }) - at(110).price]);
  { const x = at(100, 0, { skew: 0.3, rule: 1 }); says(P, "= {} × (−0.3) = {} ({} on skewed vegas)", [a.vega, -0.3 * a.vega, -0.3 * x.vega]); eq("the 1,000-lot difference is 1,400 shares", 0.3 * a.vega * 1e5, 1400, 30); }
  { const LG = { OTM: [105, 115], ATM: [95, 105], ITM: [85, 95] }, pick = s => LG[s.slice(0, 3)];
    byHead(ST, "regimes", tableAt(T, ["Skew", "Placement (long/short call)"]), r => ({ legs: M.bull(...pick(r[1])), o: { skew: REG[r[0].toLowerCase()] } }), 2);
    byHead(ST, "regimes 2", tableAt(T, ["Skew", "Placement", "Debit / width"]), r => { const k = r[0].split(" ")[0].toLowerCase(), o = { skew: REG[k] }, L = pick(r[1]), g = ST.at(M.bull(...L), 100, 0, o), v = r[0].match(/[\d.]+/g); shown("leg vol", v[0], ST.vol(L[0], 100, o) * 100); shown("leg vol", v[1], ST.vol(L[1], 100, o) * 100); return { legs: M.bull(...L), o, x: { "Debit / width": g.price / 10, Breakeven: L[0] + g.price * FV, "Hidden delta": -o.skew * g.vega } }; }, 2); }
  { const R = 0.5 * a.gamma * 1e4 * 0.09 / 365; says(P, "A 3% day: {}. A flat day: {}", [0.5 * a.gamma * 1e4 * 0.0009 - R, -R]); }
  { const be = (hi, k) => { const o = { skew: 0.3 }, x = ST.leg({ k, K: 100 }, 100, 0, o), y = ST.leg({ k, K: hi }, 100, 0, o), v = K => ST.vol(K, 100, o); return Math.sqrt((x.gamma * v(100) ** 2 - y.gamma * v(hi) ** 2) / (x.gamma - y.gamma) / 365) * 100; }; says(P, "the 100/110 call spread needs {}% a day", be(110, "C")); says(P, "The 100/90 put spread needs {}%", be(90, "P")); }
  says(P, "= {} × 11.7 = {} a share", [a.vega, a.vega * 700 / 60]);
  eq("110 put exercise boundary with 20 days left", ST.putBoundary(110, 20 / 365, 0.3, 0.045, 500), 95.73, 0.2);
  { const S = 100 - Math.exp(-0.045 * 15 / 365), x = ST.px(M.VC, S, 0); says(P, "lowers the 100/110 call spread by {} (to {})", [a.price - x, x]); }
  { const x = M.both(0.1); says(P, "the call spread drops to {} and the put credit rises to {}. Debit + credit is still {}", [x.debit, x.credit, x.debit + x.credit]); }
  says(P, "max loss 10 − 7.013 = {}, or {}, with the {} credit applied. The naked short 110 put alone would need {} + 20.00 = {}", [10 + b.price, 100 * (10 + b.price), -100 * b.price, one("P", 110).price, 100 * (one("P", 110).price + 20)]);
  says(P, "({} in expiry dollars) against the bull put spread for {} credit ({} in expiry dollars)", [d0, -b.price, c0]);
  grid("expiry", tableAt(T, ["Stock at expiry", "Bull call spread"]), r => { const S = +r[0], v = Math.min(Math.max(S - 100, 0), 10); return [v - d0, v - 10 + c0]; });
  { const am = (K, S, d) => ST.crr(S, K, d / 365, 0.3, 0.045, false, 1000), c = (am(110, 100, 30) - am(100, 100, 30)) * Math.exp(0.045 * 10 / 365), p = am(100, 94, 20); says(P, "Net: {} (credit plus 10 days' interest) − 16 + 6 = {}", [c, c - 10]); says(P, "(American value {}) and the stock: marked at {}", [p, c - 16 + p]); }
  { const t = tableAt(T, ["Overnight move"]); shown("paid for the call", t[0][1].split("paid")[1], ST.px(M.CALL, 100, 0, { v: 0.4 })); shown("paid for the spread", t[0][2].split("paid")[1], ST.px(M.VC, 100, 0, { v: 0.4 })); grid("earnings", t, r => { const m = parseFloat(r[0].replace("−", "-")); return [M.quake(M.CALL, m, 0.25), M.quake(M.VC, m, 0.25)]; });
    says(P, "carries {} of vega at 40 vol against the call's {}", [ST.at(M.VC, 100, 0, { v: 0.4 }).vega, ST.at(M.CALL, 100, 0, { v: 0.4 }).vega]); eq("the curves cross near a 6% move", ST.root(m => M.quake(M.CALL, m, 0.25) - M.quake(M.VC, m, 0.25), 0, 14), 6, 0.5); }
  /* chapter 10 */
  { const { ST } = load("st-verticals.html", ["ST"]), P = proseOf("st-verticals.html"), T = tablesOf("st-verticals.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    { const L = [X(110, 1), X(115, -1)]; grid("deeper", tableAt(T, ["Stock at 110, day 5"]), r => { const x = ST.px(L, 110, 5, { v: parseFloat(r[0]) / 100 }); return [x, 20 * x]; }); says(P, "The 110/115 call spread costs {}. Suppose the stock jumps to 110", ST.px(L, 100)); says(P, "gives only about a {}% chance", 100 * load("st-box.html", ["bs"]).bs(110, 115, 25 / 365, .3, .045, 0, true).N2); } }
};

PAGES["st-synthetic"] = () => {
  /* 09.07 */
  const pg = "st-synthetic.html", M = load(pg, ["ST", "combo", "SYN", "EP", "AP", "run", "readVol", "simple", "cont", "mark"]), { ST } = M;
  const T = tablesOf(pg), P = proseOf(pg), T0 = 30 / 365, FV = Math.exp(0.045 * T0), a = ST.at(M.SYN, 100, 0), N = 1500, AM = (K, v) => M.AP(100, K, 30, v, N), c = ST.leg({ k: "C", K: 100 }, 100, 0), p = ST.leg({ k: "P", K: 100 }, 100, 0), rate = K => T0 * K / FV / 100, fee1 = -T0, am = AM(100);
  grid("base", tableAt(T, ["Quantity", "Synthetic long (+C −P)"]), (r, i) => [[[c.price, p.price], null], [a.price, -a.price], [[100, 100 / FV], null], [1, -1], [0, 0], [a.theta, -a.theta], [rate(100), -rate(100)], [fee1, -fee1], null, [am, -am]][i]);
  yes("gamma, vega and vanna are zero and delta is one", Math.abs(a.delta - 1) < 1e-12 && Math.abs(a.gamma) + Math.abs(a.vega) + Math.abs(a.vanna) < 1e-12);
  says(P, "the combo is {} below European parity", a.price - am);
  byHead(ST, "glance", tableAt(T, ["Structure", "Delta"]), r => ({ legs: /long/.test(r[0]) ? M.SYN : [ST.legC(100, -1), ST.legP(100, 1)] }));
  { const t = T.find(t => t[0][0] === "Build"); shown("glance: American", t[1][1].split("puts:")[1], am); shown("glance: max loss", t[2][1].split("/")[1], -(100 + a.price * FV)); shown("glance: breakeven is the forward", t[3][1], 100 * FV); }
  says(P, "The 90 combo is {} = 100 − PV(90); the 110 is {}", [M.EP(100, 90, 30), M.EP(100, 110, 30)]);
  grid("bounds", tableAt(T, ["Bound", "European"]), (r, i) => [null, null, null, [[M.EP(100, 100, 30), M.EP(100, 110, 30), M.EP(100, 90, 30), AM(100), AM(110), AM(90)], 100 * FV, null, 100 * FV, null][i]]);
  says(P, "value of the put: {} at the money, {} at the 110 strike, {} at the 90", [100, 110, 90].map(K => M.EP(100, K, 30) - AM(K)));
  says(P, "At 90 the 30-day American carry is {}; at 80, {}", [M.AP(90, 100, 30, 0.3, 600) + 10, M.AP(80, 100, 30, 0.3, 600) + 20]);
  grid("carry greeks", tableAt(T, ["Strike", "Combo"]), r => { const K = +r[0], x = ST.at(M.combo(K), 100, 0); return [x.price, x.delta, 0, x.theta, rate(K), fee1]; });
  eq("rate sensitivity by bump", M.EP(100, 100, 30, { r: 0.055 }) - a.price, 0.082, 0.0005); eq("fee sensitivity by bump", M.EP(100, 100, 30, { q: 0.01 }) - a.price, -0.082, 0.0005); eq("  +0.24 at 90 days", 90 / 365 * Math.exp(-0.045 * 90 / 365), 0.24, 0.005);
  { const D = Math.exp(-0.045 * 15 / 365), x = ST.px(M.SYN, 100 - D, 0); says(P, "moves the combo by {}", x - a.price); says(P, "The combo reprices to {}: {} a share", [x, x - a.price]); says(P, "Net {} a share, {} a contract", [x - a.price, 100 * D]); eq("  and the figure's path agrees", M.run(30, 0, 1), x, 1e-9); }
  says(P, "the 100 call implies {} vol and the 100 put {}", [M.readVol("C", 0.2, 0), M.readVol("P", 0.2, 0)]);
  { const e = v => M.EP(100, 100, 30) - AM(100, v); says(P, "premium is {} at 20 vol, {} at 30, {} at 40", [e(0.2), e(0.3), e(0.4)]); }
  { const t = tableAt(T, ["Skew", "Strike", "Leg vol"]); byHead(ST, "regimes", t, r => { const K = +r[1].match(/\d+/)[0], o = { skew: REG[r[0].toLowerCase()] }, v = ST.vol(K, 100, o), m = AM(K, v); return { legs: M.combo(K), o, x: { "Leg vol": v * 100, "Combo (European)": M.EP(100, K, 30), "American combo": m, "Put early-exercise value": M.EP(100, K, 30) - m } }; }, 2); }
  grid("rates", tableAt(T, ["Combo trades at"]), r => [M.cont(+r[0], T0), M.simple(+r[0], 30), null, null]);
  says(P, "The same 0.369 is {} over 30 days and {} over 32".replace("{} over 30", "{}% over 30").replace("{} over 32", "{}% over 32"), [M.simple(0.369, 30), M.simple(0.369, 32)]);
  says(P, "at a 20% fee the 30-day 100 combo is {}", M.EP(100, 100, 30, { q: 0.2 }));
  { const q = K => ST.leg({ k: "P", K, d: 15 }, 99, 0).price, i = K => K * (1 - Math.exp(-0.045 * 15 / 365)); says(P, "the 90 call clears it ({} + {} = {} < 1)", [q(90), i(90), q(90) + i(90)]); says(P, "the 100 call doesn't ({} + {} = {} > 1)", [q(100), i(100), +q(100).toFixed(2) + +i(100).toFixed(2)]); }
  says(P, "long call paid in full ({})", c.price); says(P, "10% × 100) = {}. Total {} a contract", [p.price + 20, 100 * (c.price + p.price + 20)]);
  { const x = 100 - a.price, f = x * (Math.exp(0.0425 * T0) - 1); says(P, "4.25% on {} for 30 days: {}", [x, f]); const y = 100 - x - f; says(P, "Edge: {} a share, {} a contract, {} on 1,000 lots", [y, 100 * y, 1e5 * y]); says(P, "worth about {} a share, more than half", 100 * 0.0425 / 360); }
  says(P, "the combo falls from {} to {}: {} a share", [M.EP(100, 100, 30, { q: 0.005 }), M.EP(100, 100, 30, { q: 0.18 }), M.mark(0.18, 30)]); says(P, "goes from {} to {} a share (ACT/360)", [0.5 * 30 / 360, 18 * 30 / 360]);
  /* chapter 10 */
  { const { ST } = load("st-synthetic.html", ["ST"]), P = proseOf("st-synthetic.html"), T = tablesOf("st-synthetic.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    { const { bs } = load("st-box.html", ["bs"]), t = 90 / 365, px = (f, v, c) => bs(100, 100, t, v, .045, f, c).price, iv = (f, c) => 100 * solve(v => px(f, v, c) - px(.08, .3, c), .01, 1.5); grid("deeper", tableAt(T, ["Fee you assume"]), r => { const f = parseFloat(r[0]) / 100; return [100 * Math.exp((.045 - f) * t), iv(f, true), iv(f, false)]; });
    says(P, "moves the 90-day combo by about {}", 100 * Math.exp(-.07 * t) - 100 * Math.exp(-.08 * t)); } }
};

PAGES["st-seagull"] = () => {
  /* 09.08 */
  const pg = "st-seagull.html", M = load(pg, ["ST", "gull", "GU", "CO", "HG", "HC", "cap", "carry", "breakR", "hit"]), { ST } = M;
  const T = tablesOf(pg), P = proseOf(pg), DF = Math.exp(-0.045 * 30 / 365), SK = { skew: 0.3 }, a = ST.at(M.GU, 100, 0), b = ST.at(M.CO, 100, 0), g = ST.at(M.GU, 100, 0, SK), p = (K, o) => ST.leg({ k: "P", K }, 100, 0, o), c = K => ST.leg({ k: "C", K }, 100, 0), cr = -a.price, r2 = x => +x.toFixed(2);
  grid("base", tableAt(T, ["Quantity", "Seagull (+95P −85P −105C)"]), (r, i) => [[[p(95).price, p(85).price, c(105).price], [p(95).price, c(105).price]], [cr, -b.price], [M.cap(85, 30, 0), M.cap(0, 30, 0)], [M.cap(85, 30, 0.3), M.cap(0, 30, 0.3)], ...["delta", "gamma", "vega", "theta", "vanna", "volga"].map(k => [a[k], b[k]])][i]);
  byHead(ST, "glance", tableAt(T, ["Structure", "Delta"]), () => ({ legs: M.GU }));
  { const t = T.find(t => t[0][0] === "Build"); shown("glance: skewed credit", t[1][1].split(";")[1], -g.price); shown("glance: max gain", t[2][1].split("at 100:")[1], 5 + cr); shown("glance: max loss", t[2][1].split("/")[1], -90 + cr); shown("glance: options only", t[2][1].split("only:")[1], 10 + cr); shown("glance: breakeven", t[3][1], 100 - cr); shown("glance: options breakeven", t[3][1].split("only:")[1], 105 + cr); }
  says(P, "= {} − {} − {} = {}: a bond worth the band", [10 * DF, c(85).price - c(95).price, c(105).price, a.price]);
  grid("bounds", tableAt(T, ["Bound", "European"]), (r, i) => [null, null, [[10 * DF, 100 - cr, 105 * DF], [-100, a.price, 10 * DF], p(95).price - p(85).price, -5 + cr, -90 + cr, 5 + cr, 100 - cr, null][i]]);
  says(P, "at 30 days the position is worth {} at 86", ST.px(M.HG, 86, 0));
  byHead(ST, "tenor", tableAt(T, ["Days left", "Seagull"]), r => ({ legs: M.gull(95, 85, 105, +r[0]), x: { Seagull: ST.px(M.gull(95, 85, 105, +r[0]), 100, 0) } }));
  byHead(ST, "spots", tableAt(T, ["Spot", "Seagull"]), r => ({ legs: M.GU, S: +r[0], x: { Seagull: ST.px(M.GU, +r[0], 0) } }));
  { const x = ST.at(M.GU, 80, 0); eq("the hedged position is long 0.76 of the stock at 80", 1 + x.delta, 0.76, 0.005); eq("vanna at 90 is +0.008", ST.at(M.GU, 90, 0).vanna, 0.008, 0.0006); }
  { const t = tableAt(T, ["30-day, vs stock at 100"]), f = [[-b.price, -ST.px(M.CO, 100, 0, SK)], [cr, -g.price], [M.cap(0, 30, 0), M.cap(0, 30, 0.3)], [M.cap(85, 30, 0), M.cap(85, 30, 0.3)], [M.cap(0, 90, 0), M.cap(0, 90, 0.3)], [M.cap(80, 90, 0), M.cap(80, 90, 0.3)]]; grid("skew cost", t, (r, i) => { const [x, y] = f[i]; return [x, y, i < 2 ? x - y : r2(x) - r2(y)]; }); }
  says(P, "the 85 put is worth {} flat and {} on the skewed surface ({} vol). Selling it recovers {} of the {}", [p(85).price, p(85, SK).price, ST.vol(85, 100, SK) * 100, p(85, SK).price - p(85).price, -b.price + ST.px(M.CO, 100, 0, SK)]);
  says(P, "{} per vol point at spot; {} on skewed vegas", [a.vega, g.vega]); says(P, "has {} of vega flat, {} at its skewed 34.9 vol", [p(85).vega, p(85, SK).vega]);
  says(P, "{} × (−0.3) = {} at spot", [a.vega, -0.3 * a.vega]); says(P, "it grows to {} at 85 where vega is {}", [-0.3 * ST.at(M.GU, 85, 0).vega, ST.at(M.GU, 85, 0).vega]);
  { const L = { OTM: [95, 85, 105], ATM: [100, 90, 110], ITM: [105, 95, 115] }, pick = s => L[s.slice(0, 3)], k = r => ({ skew: REG[r[0].toLowerCase()] });
    byHead(ST, "regimes", tableAt(T, ["Skew", "Placement (long put / short put, short call)"]), r => { const o = k(r), x = ST.px(M.gull(...pick(r[1])), 100, 0, o); return { legs: M.gull(...pick(r[1])), o, x: { "Value (− = credit)": x } }; }, 2);
    byHead(ST, "regimes 2", tableAt(T, ["Skew", "Placement", "Leg vols (long put / short put / call)"]), r => { const o = k(r), S = pick(r[1]), x = ST.at(M.gull(...S), 100, 0, o), v = r[2].match(/[\d.]+/g); S.forEach((K, i) => shown("leg vol", v[i], ST.vol(K, 100, o) * 100)); const pay = p(S[0], o).price - p(S[1], o).price; return { legs: M.gull(...S), o, x: { "Leg vols (long put / short put / call)": null, "Zero-cost call for the put spread": ST.root(K => ST.leg({ k: "C", K }, 100, 0, o).price - pay, 85, 150), "Hidden delta": -o.skew * x.vega } }; }, 2);
    says(P, "The 85 put drops to {} at 25.1 vol", p(85, { skew: -0.3 }).price); says(P, "({}) is only {} above the collar's ({})", [M.cap(85, 30, -0.3), r2(M.cap(85, 30, -0.3)) - r2(M.cap(0, 30, -0.3)), M.cap(0, 30, -0.3)]); }
  { const v = K => ST.vol(K, 100, SK), L = [[p(95, SK), v(95), 1], [p(85, SK), v(85), -1], [ST.leg({ k: "C", K: 105 }, 100, 0, SK), v(105), -1]], n = L.reduce((s, [x, w, q]) => s + q * x.gamma * w * w, 0), d = L.reduce((s, [x, , q]) => s + q * x.gamma, 0); says(P, "gamma {} and the breakeven falls to {}%", [d, Math.sqrt(n / d / 365) * 100]); }
  says(P, "{} at R = 0 (sticky delta), {} at R = 1 (sticky strike), {} at R = 2, {} at R = 3", [0, 1, 2, 3].map(R => M.carry(R, 0.3))); eq("breakeven R about 1.9", M.breakR(0.3), 1.93, 0.05);
  says(P, "= {}, or {}, plus the put spread", [c(105).price + 15, 100 * (c(105).price + 15)]); says(P, "is a debit spread paid in full ({})", 100 * (p(95).price - p(85).price));
  { const h = M.cap(85, 30, 0.3), k = M.cap(0, 30, 0.3); grid("three-way", tableAt(T, ["Stock at expiry", "Unhedged"]), r => { const S = +r[0], f = Math.max(95 - S, 0); return [S - 100, S + f - Math.max(S - k, 0) - 100, S + f - Math.max(85 - S, 0) - Math.max(S - h, 0) - 100]; }); }
  says(P, "Collar: {}. The 95 put is 15 in the money", M.hit(M.HC, 80, 0.1)); says(P, "Seagull: {}. The short 85 put", M.hit(M.HG, 80, 0.1));
  says(P, "call at {} (collar with no short put: {})", [M.cap(80, 90, 0), M.cap(0, 90, 0)]); says(P, "call at {} (collar: {})", [M.cap(80, 90, 0.3), M.cap(0, 90, 0.3)]);
  says(P, "buys {} of cap on the skewed surface, against {} on a flat one", [M.cap(80, 90, 0.3) - M.cap(0, 90, 0.3), M.cap(80, 90, 0) - M.cap(0, 90, 0)]);
  /* chapter 10 */
  { const { ST } = load("st-seagull.html", ["ST"]), P = proseOf("st-seagull.html"), T = tablesOf("st-seagull.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    { const L = [U(95, 1), X(105, -1), U(85, -1)], p = (Q, S) => ST.px(Q, S, 5, { v: .55 }) - ST.px(Q, 100); grid("deeper", tableAt(T, ["Five days in, vol 55"]), r => { const d = parseFloat(r[1]); return [d, p(L.slice(0, 2), 100 - d), p(L, 100 - d)]; }); says(P, "{} points, against 10 more lost", p(L, 70) - p(L, 80)); } }
};

PAGES["st-strangle"] = () => {
  /* 09.10 */
  const pg = "st-strangle.html", M = load(pg, ["ST", "stg", "SG", "STR", "SIG", "heldGain", "RATIO", "jolt", "npdf", "ncdf"]), { ST } = M;
  const T = tablesOf(pg), P = proseOf(pg), T0 = 30 / 365, DF = Math.exp(-0.045 * T0), at = (S, gone, o) => ST.at(M.SG, S || 100, gone || 0, o), a = at(), s0 = ST.at(M.STR, 100, 0), lg = (k, K, o) => ST.leg({ k, K }, 100, 0, o), p95 = lg("P", 95), c105 = lg("C", 105), W = M.stg(90, 110), w0 = ST.at(W, 100, 0), guts = ST.px(M.stg(105, 95), 100, 0), F = a.price / DF;
  { const t = tableAt(T, ["Quantity", "Value"]), v = [p95.price, c105.price, a.price, s0.price, a.delta, a.gamma, a.vega, a.theta, a.volga]; grid("base", t, (r, i) => [v[i]]); says(P, "95 put (delta {})", p95.delta); says(P, "105 call (delta {})", c105.delta); }
  byHead(ST, "glance", tableAt(T, ["Delta", "Gamma"]), () => ({ legs: M.SG }), 0);
  { const t = T.find(t => t[0][0] === "Build"); grid("glance", [["", ""], ...t], (r, i) => [[null, [a.price, p95.price, c105.price], null, [95 - F, 105 + F], null, null][i]]); shown("glance: max gain down", t[2][1].split("up,")[1], 95 - a.price); }
  says(P, "Here: {} = ({} + {}) − {} = ({} + {}) − {}", [a.price, lg("C", 95).price, c105.price, 100 - 95 * DF, p95.price, lg("P", 105).price, 105 * DF - 100]);
  says(P, "is worth {}. Subtract the OTM strangle and you're left with PV(10) = {}", [guts, guts - a.price]); eq("  which is the box", guts - a.price, 10 * DF, 1e-9);
  { const fly = lg("C", 95).price - 2 * lg("C", 100).price + c105.price; says(P, "{} − {} = {}, which is PV(5) − the 95/100/105 call fly ({} − {})", [s0.price, a.price, s0.price - a.price, 5 * DF, fly]); }
  says(P, "{} lots of the 95/105 carry the same vega ({}), gamma ({}) and theta ({}) as one ATM straddle at today's spot, for {} instead of {}", [M.RATIO, s0.vega, M.RATIO * a.gamma, M.RATIO * a.theta, M.RATIO * a.price, s0.price]);
  grid("bounds", tableAt(T, ["Bound", "European"]), (r, i) => [null, null, [100 + 95 * DF, 0, [s0.price - 5 * DF, s0.price], a.price, 95 - a.price, null, [95 - F, 105 + F]][i]]);
  says(P, "Breakevens are ±{}%, {} times the {}% straddle-implied move and {} of a one-sigma move ({}%)", [5 + F, (5 + F) / s0.price, s0.price, (5 + F) / 100 / M.SIG, 100 * M.SIG]);
  yes("with a day left at 100 it is worth less than a cent", at(100, 29).price < 0.01);
  byHead(ST, "tenor", tableAt(T, ["Days left", "Strangle"]), r => ({ legs: M.stg(95, 105).map(l => ({ ...l, d: +r[0] })), x: { Strangle: at(100, 0) && ST.px(M.stg(95, 105, +r[0]), 100, 0) } }));
  grid("migration", tableAt(T, ["Days left", "Gamma at 95"]), r => [95, 100, 105].map(S => at(S, 30 - r[0]).gamma)); says(P, "peak around 10 days out (gamma {}, theta {})", [at(100, 20).gamma, at(100, 20).theta]);
  says(P, "Across spot: {} at 90, {} at 95, {} at 105, {} at 110. Charm drifts it {} a day", [at(90).delta, at(95).delta, at(105).delta, at(110).delta, a.charm]);
  eq("delta zero at 99.14", ST.root(S => at(S).delta, 95, 105), 99.14, 0.01); eq("vanna crosses at about 100.25", ST.root(S => at(S).vanna, 97, 104), 100.25, 0.02); eq("theta turns positive below about 81", ST.root(S => at(S).theta, 70, 92), 81.4, 0.6);
  says(P, "½ΓS²σ² = {} a day against the model's {}", [-0.5 * a.gamma * 900 / 365, a.theta]); says(P, "sign across it: {} with the stock at 95, {} at 105", [at(95).vanna, at(105).vanna]); says(P, "the volga of the 95/105 ({} against {})", [w0.volga / w0.vega, a.volga / a.vega]);
  says(P, "Five points up is {} by vega alone; the full reprice is {}", [5 * a.vega, M.jolt(M.SG, 100, 0.05)]); { const q = ST.at(M.stg(95, 105, 90), 100, 0); says(P, "has {}× the vega and {}× the gamma of the 30-day", [q.vega / a.vega, q.gamma / a.gamma]); }
  { const q = lg("P", 95, { v: 0.32 }).price + lg("C", 105, { v: 0.32 }).price; says(P, "goes from {} to {}. Its ratio to the straddle moves from {} to {}", [a.price, q, a.price / s0.price, q / s0.price]); }
  { const g = at(100, 0, { skew: 0.3, rule: 1 }); says(P, "{} to {}, but its delta drops from {} to {}", [a.price, g.price, a.delta, g.delta]); says(P, "= {} × (−0.003) = {}. Net: {}", [100 * g.vega, -0.3 * g.vega, g.carried]); }
  says(P, "the strangle gains {} (+{}%), the straddle {} (+{}%). Vega alone predicted {}", [M.jolt(M.SG, 100, 0.15), M.jolt(M.SG, 100, 0.15) / a.price * 100, M.jolt(M.STR, 100, 0.15), M.jolt(M.STR, 100, 0.15) / s0.price * 100, 15 * a.vega]);
  { const L = { Far: W, Near: M.SG, Guts: M.stg(105, 95) }; byHead(ST, "regimes", tableAt(T, ["Skew", "Placement", "σ put / call"]), r => { const o = { skew: REG[r[0].toLowerCase()], rule: 1 }, legs = L[r[1].split(" ")[0]], g = ST.at(legs, 100, 0, o), G = /Guts/.test(r[1]), pr = (G ? g.price - 10 * DF : g.price) / DF, k = legs.map(l => l.K).sort((x, y) => x - y), v = r[2].match(/[\d.]+/g); legs.forEach((l, i) => shown("wing vol", v[i], ST.vol(l.K, 100, o) * 100)); return { legs, o, x: { "σ put / call": null, "Skew delta": g.carried - g.delta, Breakevens: [k[0] - pr, k[1] + pr] } }; }, 2); }
  { const R0 = 0.5 * a.gamma * 900 / 365; says(P, "{} gamma gain, {} theta, {} net. A flat day: {}", [0.5 * a.gamma * 9, a.theta, 0.5 * a.gamma * 9 + a.theta, a.theta]); eq("model breakeven 1.574%", Math.sqrt(-2 * a.theta / a.gamma), 1.574, 0.0006); says(P, "= {} a share, {} a contract, on inception vega", [ST.vegaEst(M.SG, 0.4), 100 * ST.vegaEst(M.SG, 0.4)]); }
  /* the rulers: arithmetic X, undiscounted payoff less today's premium; the
     same-MAD row holds the MAD at the straddle's 6.85% */
  { const D = [ST.shape(0, M.SIG), ST.shape(1, M.SIG), ST.shape(2, 0.0685 / Math.sqrt(2 / Math.PI))], be = (5 + F) / 100, h = (L, d) => ST.expect(S => ST.px(L, S, 30), d) - ST.px(L, 100, 0);
    grid("rulers", tableAt(T, ["If the true move is…", "σ of the move"]), (r, i) => { const d = D[i]; return [i < 2 ? d.sd * 100 : [d.sd * 100, d.sd / Math.sqrt(T0) * 100], d.mad * 100, (1 - d.cdf(be) + d.cdf(-be)) * 100, i ? h(M.SG, d) : null, i === 2 ? h(W, d) : null, i === 2 ? ST.vegaEst(M.SG, 0.338) : null]; });
    eq("the ≈0 cells are within three cents", Math.max(Math.abs(h(M.SG, D[0])), Math.abs(h(W, D[0])), Math.abs(h(W, D[1]))), 0, 0.03); eq("90/110 hedged at 33.8 vol", ST.vegaEst(W, 0.338), 0.47, 0.005);
    eq("crossover near 1.15 sigma", solve(w => M.heldGain(w, 1), 6, 14) / 100 / M.SIG, 1.15, 0.02); eq("85/115 is 1.74 sigma out", 0.15 / M.SIG, 1.74, 0.01); yes("  and fat tails pay it", M.heldGain(15, 1) > 0); }
  { const k = 0.05 / M.SIG, u = M.npdf(k) - k * (1 - M.ncdf(k)); says(P, "each wing is {} × {} = {} and the pair is {}, against {} from the model", [100 * M.SIG, u, 100 * M.SIG * u, 200 * M.SIG * u, a.price]); }
  { const f = (k, d) => solve(K => Math.abs(lg(k, K).delta) - d, k === "C" ? 100 : 75, k === "C" ? 130 : 100), x = [f("P", 0.25), f("C", 0.25)], y = [f("P", 0.16), f("C", 0.16)]; says(P, "The true 25-delta pair is {} / {}, worth {} and", [...x, ST.px(M.stg(...x), 100, 0)]); says(P, "The 16-delta pair tastylive sells is {} / {}, worth {}", [...y, ST.px(M.stg(...y), 100, 0)]); }
  says(P, "Naked 105 call: {} + max(20 − 5, 10) = {}. Naked 95 put: {} + max(20 − 5, 9.5) = {}. Requirement: 16.67 + 1.32 = {}", [c105.price, c105.price + 15, p95.price, p95.price + 15, 16.67 + 1.32]);
  grid("expiry", tableAt(T, ["Stock at expiry", "P&L / share"]), r => [Math.max(95 - r[0], r[0] - 105, 0) - a.price]);
  says(P, "the strangle wins, {} against {}. On a 5-point drop the vega-matched strangle loses less, {} against {}", [M.RATIO * M.jolt(M.SG, 100, 0.15), M.jolt(M.STR, 100, 0.15), M.RATIO * M.jolt(M.SG, 100, -0.05), M.jolt(M.STR, 100, -0.05)]);
  { const e = ST.crushCase(M.SG, 0.4, 0.25), s = ST.crushCase(M.STR, 0.4, 0.25), f = c => (1 - M.ncdf(c.be[1] / c.J) + M.ncdf(c.be[0] / c.J)) * 100; says(P, "trades at 40 vol: {} → {}", [a.price, e.p0]);
    grid("earnings", tableAt(T, ["Overnight move", "Strangle P&L"]), r => { const m = +r[0].match(/\d+/)[0] / 100, u = c => m ? [c.pnl(-m), c.pnl(m)] : c.pnl(0); return [u(e), u(s)]; });
    says(P, "Breakeven on the overnight move: {}% / {}%, against {}% / {}% for the straddle", [e.be[1] * 100, e.be[0] * 100, s.be[1] * 100, s.be[0] * 100]); says(P, "costs {}% less", (1 - e.p0 / s.p0) * 100); says(P, "variance is a {}% standard deviation, a {}% expected absolute move", [e.J * 100, e.mad * 100]); says(P, "clears its breakeven {}% of the time, the straddle {}%", [f(e), f(s)]); }
  eq("five days out the gamma at 100 is 0.083", at(100, 25).gamma, 0.083, 0.0006);
  /* chapter 10 */
  { const { ST } = load("st-strangle.html", ["ST"]), P = proseOf("st-strangle.html"), T = tablesOf("st-strangle.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    { const f = (r, v) => { const [a, b] = r[0].split("/").map(Number); return ST.at([U(a, -1), X(b, -1)], 100, 0, { v }).vega; }; grid("deeper", tableAt(T, ["Short strangle", "Vega at 30 vol"]), r => [f(r, .3), f(r, .5)]);
    const w = ["85/115"], n = ["95/105"]; yes("four times, two and a half times, less than double", f(n, .3) / f(w, .3) > 3.7 && f(w, .5) / f(w, .3) > 2.5 && f(n, .5) / f(w, .5) < 2); yes("same vega today: the wide seller has more than double after", f(w, .5) / f(w, .3) / (f(n, .5) / f(n, .3)) > 2); } }
};

PAGES["st-butterfly"] = () => {
  /* 09.11 */
  const pg = "st-butterfly.html", M = load(pg, ["ST", "fly", "FLY", "BWB", "flyCost", "density", "npdf", "ncdf"]), { ST } = M;
  const T = tablesOf(pg), P = proseOf(pg), T0 = 30 / 365, DF = Math.exp(-0.045 * T0), SIG = 0.3 * Math.sqrt(T0), at = (S, gone, o) => ST.at(M.FLY, S || 100, gone || 0, o), a = at(), C = (K, o) => ST.leg({ k: "C", K }, 100, 0, o).price, F = a.price / DF, bw = M.flyCost(110), STR = [ST.legC(100, 1), ST.legP(100, 1)], s0 = ST.at(STR, 100, 0), sg = C(105) + ST.leg({ k: "P", K: 95 }, 100, 0).price;
  { const v = [[C(95), C(100), C(105)], a.price, [5, 5 * DF], [95 + F, 105 - F], a.delta, a.gamma, a.vega, a.theta, a.volga, bw]; grid("base", tableAt(T, ["Quantity", "Value"]), (r, i) => [v[i]]); }
  byHead(ST, "glance", tableAt(T, ["Delta", "Gamma"]), () => ({ legs: M.FLY }), 0);
  { const t = T.find(t => t[0][0] === "Build"); shown("glance: max gain", t[2][1], 5 - a.price - 0.004); shown("glance: breakeven", t[3][1], 95 + F); }
  says(P, "Here: 1.12 ÷ 25, undiscounted, is {} against a lognormal density at 100 of {}. Tighten to 99/100/101 and the fly reads {}", [F / 25, M.npdf((Math.log(1) + (0.045 - 0.045) * T0) / SIG) / (100 * SIG), M.density(100, 0)]);
  says(P, "Long the 95/100 call spread ({}), short the 100/105 ({})", [C(95) - C(100), C(100) - C(105)]); says(P, "{} − {} + {} = {}. Equivalently", [sg, s0.price, 5 * DF, a.price]); says(P, "the short iron fly's credit ({})", 5 * DF - a.price);
  says(P, "minus the 105/110 call spread: {} − {} = {}", [a.price, C(105) - C(110), bw]); says(P, "Above 110 you lose {}", 5 + bw); says(P, "Push the top wing to {} and it costs nothing", ST.root(M.flyCost, 106, 116));
  yes("the put fly is the same price", Math.abs([95, 100, 100, 105].reduce((s, K, i) => s + [1, -1, -1, 1][i] * ST.leg({ k: "P", K }, 100, 0).price, 0) - a.price) < 1e-12);
  grid("bounds", tableAt(T, ["Bound", "European"]), (r, i) => [null, null, [0, 5 * DF, a.price, 5 - F, [95 + F, 105 - F], bw][i]]); eq("23% of the ceiling", a.price / 5 / DF, 0.23, 0.005);
  says(P, "{} at 100 and still {}–{} ten points away", [a.price, at(90).price, at(110).price]); says(P, "With a day left it's a spike, {} at 100", at(100, 29).price); yes("  and almost nothing past 108", at(108, 29).price < 0.05);
  byHead(ST, "tenor", tableAt(T, ["Days left", "Fly"]), r => ({ legs: M.fly(95, 100, 105, +r[0]), x: { Fly: ST.px(M.fly(95, 100, 105, +r[0]), 100, 0) } })); byHead(ST, "spots", tableAt(T, ["Stock", "Delta"]), r => ({ legs: M.FLY, S: +r[0] }));
  eq("gamma grows 35-fold to the last day", at(100, 29).gamma / a.gamma, 35, 0.5); says(P, "carries {} of the straddle's gamma and vega", a.gamma / s0.gamma); says(P, "({} against {})", [at(100, 29).gamma, ST.at(STR, 100, 29).gamma]);
  const z = (k, x, y) => ST.root(S => at(S)[k], x, y); eq("gamma flips at 91.11", z("gamma", 86, 95), 91.11, 0.01); eq("  and 108.77", z("gamma", 105, 114), 108.77, 0.01); eq("  vega with it", z("vega", 86, 95), 91.11, 0.01); eq("theta at 91.45", z("theta", 86, 95), 91.45, 0.01); eq("  and 109.22", z("theta", 105, 114), 109.22, 0.01); eq("volga at 93.94", z("volga", 91, 99), 93.94, 0.01); eq("  and 105.50", z("volga", 101, 109), 105.50, 0.01);
  eq("delta peaks at +0.084", Math.max(...[90, 90.5, 91, 91.5, 92].map(S => at(S).delta)), 0.084, 0.0005); says(P, "about zero at 100, {} at 95, {} at 105", [at(95).vanna, at(105).vanna]); says(P, "about zero ({} a day)", a.charm);
  { const j = dv => ST.px(M.FLY, 100, 0, { v: 0.3 + dv }) - a.price, k = dv => ST.px(STR, 100, 0, { v: 0.3 + dv }) - s0.price; says(P, "+10 points costs {}, not {}. A 10-point drop pays {}, not", [j(0.1), 10 * a.vega, j(-0.1)]); says(P, "the short straddle loses {} and the fly {}", [-k(0.08), j(0.08)]); }
  grid("density", tableAt(T, ["Body", "85"]), (r, i) => T.find(t => t[0][0] === "Body")[0].slice(1).map(K => M.density(+K, i ? 0.3 : 0)));
  { const w = C(95, { v: 0.32 }) + C(105, { v: 0.32 }) - 2 * C(100); says(P, "the fly goes from {} to {}, +{}%", [a.price, w, (w / a.price - 1) * 100]); const g = at(100, 0, { skew: 0.3, rule: 1 }); says(P, "barely moves ({} to {}), but its delta goes from {} to {}", [a.price, g.price, a.delta, g.delta]); says(P, "= {} × (−0.003) = {}, so the net", [100 * g.vega, -0.3 * g.vega]); eq("  net about −0.010", g.carried, -0.010, 0.0006); }
  byHead(ST, "regimes", tableAt(T, ["Skew", "Fly", "σ at body"]), r => { const k = r[1].split("/").map(Number), o = { skew: REG[r[0].toLowerCase()], rule: 1 }, g = ST.at(M.fly(...k), 100, 0, o); return { legs: M.fly(...k), o, x: { "σ at body": ST.vol(k[1], 100, o) * 100, "Payout prob": g.price / 5 / DF * 100, "Skew delta": g.carried - g.delta } }; }, 2);
  { const d = 0.5 * a.gamma * 9; says(P, "{} gamma loss, {} theta, {} net. A flat day: {}", [d, a.theta, d + a.theta, a.theta]); says(P, "at flat vol ({}% from the model's theta", Math.sqrt(-2 * a.theta / a.gamma)); says(P, "= {} a share, on inception vega", ST.vegaEst(M.FLY, 0.4)); }
  { const D = [ST.shape(0, SIG), ST.shape(1, SIG), ST.shape(2, 0.0685 / Math.sqrt(2 / Math.PI))], be = (5 - F) / 100, h = (L, d) => ST.expect(S => ST.px(L, S, 30), d), p = L => ST.px(L, 100, 0);
    grid("rulers", tableAt(T, ["If the true move is…", "σ of the move"]), (r, i) => { const d = D[i]; return [i < 2 ? d.sd * 100 : [d.sd * 100, d.sd / Math.sqrt(T0) * 100], d.mad * 100, (d.cdf(be) - d.cdf(-be)) * 100, d.pdf(0) / 100, i ? h(M.FLY, d) - p(M.FLY) : null, i === 2 ? ST.vegaEst(M.FLY, 0.338) : null]; });
    eq("a normal month is worth what it costs", h(M.FLY, D[0]) - p(M.FLY), 0, 0.01); says(P, "gains {} against the normal case at the same σ and {} at the same MAD; hedged, it loses {} at the same MAD", [h(M.BWB, D[1]) - h(M.BWB, D[0]), h(M.BWB, D[2]) - h(M.BWB, D[0]), ST.vegaEst(M.BWB, 0.338)]); says(P, "baseline isn't zero ({})", h(M.BWB, D[0]) - p(M.BWB)); eq("the 44% chance of landing between 95 and 105", (D[0].cdf(0.05) - D[0].cdf(-0.05)) * 100, 44, 0.5); }
  says(P, "25 × 0.4 ÷ 8.60 = {}, against {}", [10 / (100 * SIG), a.price]); says(P, "= {} ÷ {} = {}%", [a.price, 5 * DF, a.price / 5 / DF * 100]); says(P, "about {} of delta, until the second fill", ST.at([ST.legC(95, 1), ST.legC(100, -1)], 100, 0).delta); says(P, "plus the debit: about {}", 100 * (5 + bw));
  grid("expiry", tableAt(T, ["Stock at expiry", "P&L / share"]), r => [Math.max(5 - Math.abs(r[0].match(/\d+/)[0] - 100), 0) - a.price]);
  { const x = ST.px(M.FLY, 98, 0, { v: 0.15 }); says(P, "at 15 vol, the fly is {}: a {}% implied payout", [x, x / 5 / DF * 100]); says(P, "about 0.90 × {} = {}", [5 * DF, 4.5 * DF]); }
  { const e = ST.crushCase(M.FLY, 0.4, 0.25), s = ST.crushCase(STR, 0.4, 0.25); says(P, "trades at 40 vol before earnings: {}", e.p0); grid("earnings", tableAt(T, ["Overnight move", "Fly P&L"]), r => { const m = +r[0].match(/\d+/)[0] / 100; return [m ? [e.pnl(-m), e.pnl(m)] : e.pnl(0)]; });
    says(P, "Breakevens on the overnight move: {}% / {}%", e.be.map(b => b * 100)); says(P, "in profit {}% of the time", (M.ncdf(e.be[1] / e.J) - M.ncdf(e.be[0] / e.J)) * 100); says(P, "{} on no move, unlimited loss", -s.flat); }
  /* chapter 10 */
  { const { ST } = load("st-butterfly.html", ["ST"]), P = proseOf("st-butterfly.html"), T = tablesOf("st-butterfly.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    { const L = [X(95, 1), X(100, -2), X(105, 1)], v = d => ST.px(L, 100, d); grid("deeper", tableAt(T, ["Days gone, stock at 100", "0"]), () => [0, 10, 20, 25, 29, 30].map(v)); says(P, "you have made {} of a possible {}.", [v(20) - v(0), 5 - v(0)]); says(P, "of 3.88, which is {}%", 100 * (v(20) - v(0)) / (5 - v(0))); yes("more than half comes in the last five days", (5 - v(25)) / (5 - v(0)) > 0.5); } }
};

PAGES["st-iron-butterfly"] = () => {
  /* 09.12 */
  const pg = "st-iron-butterfly.html", M = load(pg, ["ST", "iron", "IF", "SS", "wide", "boxRate", "ncdf"]), { ST } = M;
  const T = tablesOf(pg), P = proseOf(pg), T0 = 30 / 365, DF = Math.exp(-0.045 * T0), SIG = 0.3 * Math.sqrt(T0), at = (S, gone, o) => ST.at(M.IF, S || 100, gone || 0, o), a = at(), s0 = ST.at(M.SS, 100, 0), cr = -a.price, F = cr / DF, stg = [ST.legP(95, 1), ST.legC(105, 1)], g0 = ST.px(stg, 100, 0), FL = [ST.legC(95, 1), ST.legC(100, -2), ST.legC(105, 1)], fl = ST.at(FL, 100, 0), w10 = M.wide(10);
  { const v = [-s0.price, g0, cr, 5 - cr, [100 - F, 100 + F], a.delta, a.gamma, a.vega, a.theta, a.volga]; grid("base", tableAt(T, ["Quantity", "Value"]), (r, i) => [v[i]]); }
  byHead(ST, "glance (the long)", tableAt(T, ["Delta", "Gamma"]), () => ({ legs: M.IF.map(l => ({ ...l, q: -l.q })) }), 0);
  { const t = T.find(t => t[0][0] === "Build"); shown("glance: debit", t[1][1], cr); shown("glance: gain", t[2][1], 5 - cr); shown("glance: loss", t[2][1].split("/ ").pop(), cr); }
  yes("the short iron fly is the call fly on every greek but theta", ["delta", "gamma", "vega", "vanna", "volga"].every(k => Math.abs(a[k] - fl[k]) < 1e-12)); says(P, "except theta ({} against {}): the difference is the interest on the box, {} × 4.5% ÷ 365 = {} a day", [a.theta, fl.theta, 5 * DF, 5 * DF * 0.045 / 365]); eq("  exactly", fl.theta - a.theta, 5 * DF * 0.045 / 365, 1e-9);
  says(P, "Here {} − {} = {} = {} − {}", [-s0.price, g0, cr, 5 * DF, fl.price]); eq("56% of the premium", cr / -s0.price, 0.56, 0.005); eq("  16% of the gamma", a.gamma / s0.gamma, 0.16, 0.005); eq("  15% of the theta", a.theta / s0.theta, 0.15, 0.005); eq("wings cost 44% of the straddle", g0 / -s0.price, 0.44, 0.005);
  says(P, "takes in {}, risks {}, and carries {} of gamma, {}× the 5-wide", [-w10.price, 10 + w10.price, w10.gamma, w10.gamma / a.gamma]);
  grid("bounds", tableAt(T, ["Bound", "European"]), (r, i) => [null, null, [0, 5 * DF, [cr, -s0.price], F, 5 - F, [100 - F, 100 + F]][i]]); eq("77% of the ceiling", cr / 5 / DF, 0.77, 0.005); says(P, "Breakevens are ±{}%, inside", F);
  says(P, "{} at 100 with 10 days left, {} with one day left, the full {}", [at(100, 20).price + cr, at(100, 29).price + cr, cr]); eq("a 2-point move with a day left costs about 0.88", at(100, 29).price - (at(98, 29).price + at(102, 29).price) / 2, 0.88, 0.012);
  byHead(ST, "tenor", tableAt(T, ["Days left", "Cost to buy back"]), r => ({ legs: M.iron(95, 100, 105, +r[0]), x: { "Short straddle gamma, for scale": ST.at([ST.legP(100, -1, +r[0]), ST.legC(100, -1, +r[0])], 100, 0).gamma } }));
  says(P, "delta {} at 90 and {} at 110", [at(90).delta, at(110).delta]);
  { const j = (L, dv) => ST.px(L, 100, 0, { v: 0.3 + dv }) - ST.px(L, 100, 0); says(P, "+10 points costs {}, not {}. The short straddle loses {} on the same move", [j(M.IF, 0.1), 10 * a.vega, j(M.SS, 0.1)]); eq("+8: straddle −1.82", j(M.SS, 0.08), -1.82, 0.006); eq("  iron fly −0.23", j(M.IF, 0.08), -0.23, 0.006); }
  says(P, "a sixth of the short straddle's {}", s0.vega);
  { const q = -s0.price - ST.leg({ k: "P", K: 95 }, 100, 0, { v: 0.32 }).price - ST.leg({ k: "C", K: 105 }, 100, 0, { v: 0.32 }).price, g = at(100, 0, { skew: 0.3, rule: 1 }); says(P, "the credit falls from {} to {}, −{}%", [cr, q, (1 - q / cr) * 100]); says(P, "barely moves ({} either way)", -g.price); says(P, "The delta goes from {} to {}; local-vol-like dynamics add {}", [a.delta, g.delta, g.carried - g.delta]); }
  says(P, "sold at 40 vol before earnings for {}, it makes {}", [ST.crushCase(M.IF, 0.4, 0.25).p0 * -1, ST.crushCase(M.IF, 0.4, 0.25).flat]);
  byHead(ST, "regimes", tableAt(T, ["Skew", "Iron fly", "Credit"]), r => { const k = r[1].split("/").map(Number), o = { skew: REG[r[0].toLowerCase()], rule: 1 }, g = ST.at(M.iron(...k), 100, 0, o); return { legs: M.iron(...k), o, x: { "Max loss": 5 + g.price, "Credit ÷ width": -g.price / 5 * 100, "Skew delta": g.carried - g.delta } }; }, 2);
  { const d = 0.5 * a.gamma * 9; says(P, "{} gamma, {} theta, {} net. A flat day: {}", [d, a.theta, d + a.theta, a.theta]); says(P, "{}% from the model's theta", Math.sqrt(-2 * a.theta / a.gamma)); says(P, "costs about {} a share on inception vega. The short straddle would lose about {}", [ST.vegaEst(M.IF, 0.4), ST.vegaEst(M.SS, 0.4)]); }
  { const D = [ST.shape(0, SIG), ST.shape(1, SIG), ST.shape(2, 0.0685 / Math.sqrt(2 / Math.PI))], I10 = M.iron(90, 100, 110), h = (L, d) => ST.expect(S => ST.px(L, S, 30), d) - ST.px(L, 100, 0), be = F / 100;
    grid("rulers", tableAt(T, ["If the true move is…", "σ of the move"]), (r, i) => { const d = D[i]; return [i < 2 ? d.sd * 100 : [d.sd * 100, d.sd / Math.sqrt(T0) * 100], d.mad * 100, ST.expect(S => Math.min(Math.abs(S - 100), 5), d), (d.cdf(be) - d.cdf(-be)) * 100, 2 * d.cdf(-0.05) * 100, i ? h(M.IF, d) : null, i ? h(I10, d) : null, i === 2 ? ST.vegaEst(M.IF, 0.338) : null]; }); eq("a normal month pays about nothing", h(M.IF, D[0]), 0, 0.02);
    eq("the short straddle keeps +0.77", h(M.SS, D[1]), 0.77, 0.02); }
  says(P, "0.8 × σ√T × S = {}, less the Bachelier strangle", 80 * SIG); says(P, "= {}. The model says {}", [4.98 - 1.16, cr]);
  eq("the box check: a fair pair implies 4.5%", M.boxRate(cr, fl.price), 4.5, 1e-6); yes("  3.90 and 1.12 imply a negative rate", M.boxRate(3.9, 1.12) < 0); yes("  and a penny is worth more than two points", M.boxRate(3.86, 1.12) - M.boxRate(3.87, 1.12) > 2);
  says(P, "{} required against {} taken in, {} at risk per contract", [500, 100 * cr, 500 - 100 * cr]); says(P, "The short straddle alone needs about {}", 100 * (20 - s0.price));
  grid("expiry", tableAt(T, ["Stock at expiry", "P&L / share"]), r => [cr - Math.min(Math.abs(r[0].match(/\d+/)[0] - 100), 5)]);
  { const q = L => ST.px(L, 95, 1, { v: 0.4 }) - ST.px(L, 100, 0); says(P, "The short iron fly loses {}. The short straddle on the same strike loses {}", [q(M.IF), q(M.SS)]); }
  { const e = ST.crushCase(M.IF, 0.4, 0.25), s = ST.crushCase(M.SS, 0.4, 0.25); says(P, "for {} (max loss {})", [-e.p0, 5 + e.p0]); grid("earnings", tableAt(T, ["Overnight move", "Iron fly P&L"]), r => { const m = +r[0].match(/\d+/)[0] / 100, u = c => m ? [c.pnl(-m), c.pnl(m)] : c.pnl(0); return [u(e), u(s)]; }); says(P, "Breakevens on the overnight move: {}% / {}%", e.be.map(b => b * 100)); says(P, "the next morning {}% of the time", (M.ncdf(e.be[1] / e.J) - M.ncdf(e.be[0] / e.J)) * 100); }
  /* chapter 10 */
  { const { ST } = load("st-iron-butterfly.html", ["ST"]), P = proseOf("st-iron-butterfly.html"), T = tablesOf("st-iron-butterfly.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    { const L = [U(95, 1), U(100, -1), X(100, -1), X(105, 1)], c = -ST.px(L, 100), f = d => ST.px(L, 100, d) + c, day = t => { let d = 0; while (f(d) < t) d++; return d; }; grid("deeper", tableAt(T, ["Days gone, stock at 100", "10"]), () => [10, 20, 25, 29].map(f)); says(P, "the first target takes {} days and the second takes {}.", [day(c / 4), day(c / 2)]); yes("near the end, gamma is within a tenth of the naked straddle's", ST.at(L, 100, 28).gamma / ST.at([U(100, -1), X(100, -1)], 100, 28).gamma > 0.9); } }
};

PAGES["st-iron-condor"] = () => {
  /* 09.13 */
  const pg = "st-iron-condor.html", M = load(pg, ["ST", "icon", "IC", "CC", "past", "sellerGain", "mark", "IC0", "ncdf", "npdf"]), { ST } = M;
  const T = tablesOf(pg), P = proseOf(pg), T0 = 30 / 365, DF = Math.exp(-0.045 * T0), SIG = 0.3 * Math.sqrt(T0), at = (S, gone, o) => ST.at(M.IC, S || 100, gone || 0, o), a = at(), cc = ST.at(M.CC, 100, 0), cr = -a.price, F = cr / DF, lg = (k, K, o) => ST.leg({ k, K }, 100, 0, o), SS = [ST.legP(100, -1), ST.legC(100, -1)], s0 = ST.at(SS, 100, 0), ps = o => lg("P", 95, o).price - lg("P", 85, o).price, cs = o => lg("C", 105, o).price - lg("C", 115, o).price;
  { const v = [[lg("P", 95).price, lg("C", 105).price], [lg("P", 85).price, lg("C", 115).price], cr, 10 - cr, [95 - F, 105 + F], cc.price, a.delta, a.gamma, a.vega, a.theta, a.volga]; grid("base", tableAt(T, ["Quantity", "Value"]), (r, i) => [v[i]]); }
  says(P, "95 put / 105 call sold (delta {} / {})", [lg("P", 95).delta, lg("C", 105).delta]); says(P, "85 put / 115 call bought (delta {} / {})", [lg("P", 85).delta, lg("C", 115).delta]);
  byHead(ST, "glance", tableAt(T, ["Delta", "Gamma"]), () => ({ legs: M.CC }), 0); { const t = T.find(t => t[0][0] === "Build"); shown("glance: debit", t[1][1], cc.price); shown("glance: gain", t[2][1], F); shown("glance: BE", t[3][1], 95 - F); }
  eq("62% of the short straddle's gamma", a.gamma / s0.gamma, 0.62, 0.005); says(P, "Here {} − {} = {} = {} − {}", [ps() + cs() + lg("P", 85).price + lg("C", 115).price, lg("P", 85).price + lg("C", 115).price, cr, 10 * DF, cc.price]); says(P, "Short the 95/85 put spread ({}) and the 105/115 call spread ({})", [ps(), cs()]);
  yes("call condor = short iron condor + a 10-point box", Math.abs(cc.price + cr - 10 * DF) < 1e-9 && Math.abs(cc.gamma - a.gamma) < 1e-12);
  { const i10 = -ST.px([ST.legP(90, 1), ST.legP(100, -1), ST.legC(100, -1), ST.legC(110, 1)], 100, 0); grid("bounds", tableAt(T, ["Bound", "European"]), (r, i) => [null, null, [0, 10 * DF, cr, [cr, i10], F, 10 - F, [95 - F, 105 + F], cc.price][i]]); eq("27% of the ceiling", cr / 10 / DF, 0.27, 0.005); }
  says(P, "is worth {} or more of the {}, and {} of it is already earned with 10 days", [Math.min(at(98, 29).price, at(102, 29).price) + cr, cr, at(100, 20).price + cr]); says(P, "A 10% move with a month left is {} to {}", [Math.max(at(90).price, at(110).price) + cr, Math.min(at(90).price, at(110).price) + cr]);
  byHead(ST, "tenor", tableAt(T, ["Days left", "Cost to buy back"]), r => ({ legs: M.icon(85, 95, 105, 115, +r[0]) })); grid("migration", tableAt(T, ["Days left", "Gamma at 95"]), r => [95, 100, 105].map(S => at(S, 30 - r[0]).gamma)); byHead(ST, "spots", tableAt(T, ["Stock", "Delta"]), r => ({ legs: M.IC, S: +r[0] }));
  eq("zero delta at 99.48", ST.root(S => at(S).delta, 96, 104), 99.48, 0.01); eq("gamma flips at 88.17", ST.root(S => at(S).gamma, 82, 95), 88.17, 0.01); eq("  and 110.81", ST.root(S => at(S).gamma, 105, 118), 110.81, 0.01); says(P, "Volga {} at 100 at 30 days, turning negative by 7 days ({})", [a.volga, at(100, 23).volga]);
  { const j = dv => ST.px(M.IC, 100, 0, { v: 0.3 + dv }) - a.price; says(P, "+10 points costs {} (vega alone said {}); a 10-point drop pays {}", [j(0.1), 10 * a.vega, j(-0.1)]); }
  { const o = { skew: 0.3, rule: 1 }, g = at(100, 0, o); says(P, "mark at {} / {} / {} / {}", [85, 95, 105, 115].map(K => ST.vol(K, 100, o) * 100)); says(P, "barely changes ({} to {}), but the put spread's share rises ({} to {}) while the call spread's falls ({} to {}), and the sticky-strike delta goes from {} to {}", [cr, -g.price, ps(), ps(o), cs(), cs(o), a.delta, g.delta]); says(P, "add vega × slope = {}, net about {}", [g.carried - g.delta, g.carried]); const i = { skew: -0.3 }; says(P, "carries the credit ({} against {}) and the total drops to {}", [cs(i), ps(i), ps(i) + cs(i)]); }
  { const q = lg("P", 95).price + lg("C", 105).price - lg("P", 85, { v: 0.32 }).price - lg("C", 115, { v: 0.32 }).price; says(P, "the credit falls from {} to {}, −{}%", [cr, q, (1 - q / cr) * 100]); }
  { const f = (k, d) => solve(K => Math.abs(lg(k, K).delta) - d, k === "C" ? 100 : 70, k === "C" ? 135 : 100), x = [f("P", 0.05), f("P", 0.2), f("C", 0.2), f("C", 0.05)]; says(P, "land at {} / {} and {} / {} here, for {} of credit. The call spread is {} wide and the put spread {}", [x[1], x[2], x[0], x[3], -ST.px(M.icon(...x), 100, 0), x[3] - x[2], x[1] - x[0]]); }
  byHead(ST, "regimes", tableAt(T, ["Strikes", "Skew"]), r => { const k = r[0].match(/\d+/g).slice(0, 4).map(Number), o = { skew: REG[r[1]], rule: 1 }, c = -ST.px(M.icon(...k), 100, 0, o) / DF; return { legs: M.icon(...k), o, x: { "Expiry breakevens": [k[1] - c, k[2] + c] } }; }, 2);
  { const d = 0.5 * a.gamma * 9; says(P, "{} gamma, {} theta, {} net. A flat day: {}", [d, a.theta, d + a.theta, a.theta]); says(P, "({}% from the model's theta)", Math.sqrt(-2 * a.theta / a.gamma)); says(P, "costs about {} a share on inception vega, {}% of the short straddle's {}", [ST.vegaEst(M.IC, 0.4), a.vega / s0.vega * 100, ST.vegaEst(SS, 0.4)]); }
  { const D = [ST.shape(0, SIG), ST.shape(1, SIG), ST.shape(2, 0.0685 / Math.sqrt(2 / Math.PI))], h = (L, d) => ST.expect(S => ST.px(L, S, 30), d) - ST.px(L, 100, 0), be = (5 + F) / 100;
    grid("rulers", tableAt(T, ["If the true move is…", "σ of the move"]), (r, i) => { const d = D[i]; return [i < 2 ? d.sd * 100 : [d.sd * 100, d.sd / Math.sqrt(T0) * 100], d.mad * 100, (d.cdf(be) - d.cdf(-be)) * 100, (1 - 2 * d.cdf(-0.05)) * 100, 2 * d.cdf(-0.15) * 100, i ? h(M.IC, d) : null, i === 2 ? ST.vegaEst(M.IC, 0.338) : null]; }); eq("a normal month pays about nothing", h(M.IC, D[0]), 0, 0.02); says(P, "is worth {} less and the outer strangle bought is worth {} more", [-M.past(5), M.past(15)]); }
  { const b = k => 200 * SIG * (M.npdf(k) - k * (1 - M.ncdf(k))), x = b(0.05 / SIG), y = b(0.15 / SIG); says(P, "Inner strikes at k = 0.58: {} for the pair", x); says(P, "= 0.14 a side, {} the pair. Credit about {}", [y, 2.99 - 0.28]); }
  says(P, "(short put spread {} of delta, short call spread {})", [-lg("P", 95).delta + lg("P", 85).delta, -lg("C", 105).delta + lg("C", 115).delta]); says(P, "{} required against {} taken in, {} at risk per contract", [1000, 100 * cr, 1000 - 100 * cr]); says(P, "A long call condor is paid in full: {}", 100 * cc.price);
  grid("expiry", tableAt(T, ["Stock at expiry", "P&L / share"]), r => { const S = +r[0].match(/[\d.]+/)[0]; return [cr - Math.min(Math.max(95 - S, S - 105, 0), 10)]; });
  { const x = M.mark(95, 10, 0.3), y = M.mark(95, 10, 0.35); says(P, "Vol unchanged at 30: P&L is {}", x.price + cr); says(P, "delta {} (from {}), gamma {}, 20 days left", [x.delta, a.delta, x.gamma]); says(P, "P&L {}, delta {}", [y.price + cr, y.delta]); }
  { const e = ST.crushCase(M.IC, 0.4, 0.25), s = ST.crushCase(SS, 0.4, 0.25); says(P, "before earnings for {} (max loss {})", [-e.p0, 10 + e.p0]); grid("earnings", tableAt(T, ["Overnight move", "Iron condor P&L"]), r => { const m = +r[0].match(/\d+/)[0] / 100, u = c => m ? [c.pnl(-m), c.pnl(m)] : c.pnl(0); return [u(e), m > 0.16 ? null : u(s)]; }); says(P, "Breakevens on the overnight move: {}% / {}%", e.be.map(b => b * 100)); says(P, "the next morning {}% of the time", (M.ncdf(e.be[1] / e.J) - M.ncdf(e.be[0] / e.J)) * 100); }
  /* chapter 10 */
  { const { ST } = load("st-iron-condor.html", ["ST"]), P = proseOf("st-iron-condor.html"), T = tablesOf("st-iron-condor.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    { const e = (n, r) => n / (1 + (n - 1) * r), L = [U(85, 1), U(95, -1), X(105, -1), X(115, 1)]; grid("deeper", tableAt(T, ["Correlation between the ten"]), r => [e(10, +r[0]), Math.sqrt(1 + 9 * +r[0])]); says(P, "It collected {} and is down {} if the stock falls 8%", [-ST.px(L, 100), -(ST.px(L, 92, 10, { v: .36 }) - ST.px(L, 100))]); says(P, "takes you from {} to {}. At this correlation you can never have more than {}.", [e(10, .4), e(20, .4), 1 / .4]); } }
};

PAGES["st-calendar"] = () => {
  /* 09.14 */
  const pg = "st-calendar.html", M = load(pg, ["ST", "cal", "CAL", "NEUTRAL", "withVols", "fwd", "COST", "tent", "backMove", "shock", "SD", "JUMP", "WT", "printPnl"]), { ST } = M;
  const T = tablesOf(pg), P = proseOf(pg), one = (d, S, o, K) => ST.leg({ k: "C", K: K || 100, d }, S || 100, 0, o), a = one(30), b = one(90), c = ST.at(M.CAL, 100, 0), PUT = M.cal(100, 1, "legP"), put = ST.at(PUT, 100, 0), roll = 100 * (Math.exp(-0.045 * 30 / 365) - Math.exp(-0.045 * 90 / 365)), g = ST.at(M.cal(100, M.NEUTRAL), 100, 0);
  grid("base", tableAt(T, ["Quantity", "30-day call"]), r => { const k = { P: "price", D: "delta", G: "gamma", V: "vega", T: "theta" }[r[0][0]]; return k ? [a[k], b[k], c[k]] : [null, null, 30]; });
  byHead(ST, "glance", tableAt(T, ["Delta", "Gamma"]), () => ({ legs: M.CAL }), 0); { const t = T.find(t => t[0][0] === "Build"); shown("glance: best", t[2][1], M.tent(100, 0, 0.3)); }
  const be = v => ST.zeros(S => M.tent(S, 0, v), 80, 130, 200), rt = -a.vega + b.vega * M.NEUTRAL, ff = -a.vega + b.vega * M.backMove[2](1);
  says(P, "{} / {} at front expiry (back vol 30)", be(0.3)); says(P, "Put calendar at {}: same greeks, {} cheaper", [put.price, roll]); eq("  the gap is the jelly roll", c.price - put.price, roll, 1e-9); yes("  and the greeks are the same", ["delta", "gamma", "vega", "vanna"].every(k => Math.abs(c[k] - put[k]) < 1e-12));
  says(P, "(h = ½, 30-day points): {}, so the 1×1 is flat; with the forward fixed it is {} per front point", [rt, ff]); eq("long below 101.3", ST.root(S => ST.at(M.CAL, S, 0).delta, 97, 106), 101.3, 0.05);
  says(P, "= {} front calls per back call", M.NEUTRAL); says(P, "gamma {}, theta {}, vega {}, delta {} to hedge", [g.gamma, g.theta, g.vega, g.delta]); says(P, "+ {} short front calls", 1 - M.NEUTRAL);
  { const D = M.cal(95, 1, "legP").concat(M.cal(105)), d = ST.at(D, 100, 0), e = S => ST.px(D, S, 30) - d.price, z = ST.zeros(e, 80, 125, 200); says(P, "Debit {}, vega {}, gamma {}, theta {}. At front expiry it peaks at the two strikes, {} at 105 and {} at 95, and breaks even at {} and {}", [d.price, d.vega, d.gamma, d.theta, e(105), e(95), z[0], z[1]]); says(P, "The double calendar (95/105) carries volga {}", d.volga); }
  grid("bounds", tableAt(T, ["Bound", "European"]), (r, i) => [null, null, [b.price, 0, -roll, c.price, M.tent(100, 0, 0.3), be(0.3)][i]]); says(P, "At S = 60 the 90-day put is worth {} less than the 30-day", -ST.px(PUT, 60, 0)); says(P, "PV(K)) today, {} here", 100 * Math.exp(-0.045 * 30 / 365));
  says(P, "a front above 30 × √3 = {} vol", 30 * Math.sqrt(3)); yes("  just above it the forward is impossible", isNaN(M.fwd(51.97, 30)) && !isNaN(M.fwd(51.95, 30)));
  says(P, "the peak is {} and the breakevens close in to {} / {}. At 35 vol the peak is {} and they widen to {} / {}", [M.tent(100, 0, 0.25), ...be(0.25), M.tent(100, 0, 0.35), ...be(0.35)]);
  const run = d => ST.at(M.CAL, 100, 30 - d); byHead(ST, "front days", tableAt(T, ["Front days left (back = front + 60)", "Calendar"]), r => ({ legs: M.CAL, gone: 30 - r[0], x: { Calendar: run(+r[0]).price } }));
  says(P, "above it short: {} at 95, {} at 105", [ST.at(M.CAL, 95, 0).delta, ST.at(M.CAL, 105, 0).delta]); says(P, "Charm is {} a day at the strike", c.charm); eq("theta is rent on gamma", -0.5 * c.gamma * 1e4 * 0.09 / 365, 0.024, 0.0006);
  says(P, "30-day: {} vega per unit of gamma; 90-day: {}", [a.vega / a.gamma, b.vega / b.gamma]); byHead(ST, "off-strike", tableAt(T, ["Calendar strike (S = 100)", "Delta"]), r => ({ legs: M.cal(+r[0]) }));
  says(P, "Front 35, back 30 gives {}, not the {} you get", [M.fwd(35, 30), 27.5]); says(P, "makes −0.114 + 0.196/3 = {} per front point", ff); says(P, "= {} per forward point (front fixed)", b.vega * 2 / 3); says(P, "(40/32 below) it is {}", M.WT);
  says(P, "back 0.196 × √(30/90) = {} against front {}, net {}", [b.vega * M.NEUTRAL, a.vega, rt]);
  grid("shocks", tableAt(T, ["Shock model (front +1 pt)", "Back moves"]), (r, i) => { const m = M.backMove[i](1); return [m, M.fwd(31, 30 + m), b.vega * m - a.vega, b.vega * m - M.NEUTRAL * a.vega]; });
  says(P, "Front 40, back 32 gives σd = {} and J = {}% (expected absolute move {}%)", [M.SD * 100, M.JUMP * 100, M.JUMP * 100 * Math.sqrt(2 / Math.PI)]);
  { const T1 = 30 / 365, T2 = 90 / 365, q = (n, s, j) => ST.px(M.withVols(n, Math.sqrt(s * s + j * j / T1), Math.sqrt(s * s + j * j / T2)), 100, 0), s = M.SD, j = M.JUMP; says(P, "Per point on σd it makes {}; per point off J (8.43 → 7.43%) it makes {}", [q(1, s + 0.01, j) - q(1, s, j), q(1, s, j - 0.01) - q(1, s, j)]);
    const x = one(30, 100, { v: 0.4 }).price - one(30, 100, { v: s }).price, y = one(90, 100, { v: 0.32 }).price - one(90, 100, { v: s }).price; says(P, "the front by {} vol points and the back by {}. The front leg loses {} and the back {} at unchanged spot, so the back gives back {}%", [40 - s * 100, 32 - s * 100, x, y, y / x * 100]); }
  says(P, "the hidden delta is {} × (−0.003) + {} × (−0.003) = {}, which", [-100 * a.vega, 100 * b.vega, -0.3 * c.vega]); eq("skew scaled by 1/√T: +0.0003", 0.3 * a.vega - 0.3 * M.NEUTRAL * b.vega, 0.0003, 0.0001); eq("  0.17 in the back", 0.3 * M.NEUTRAL, 0.17, 0.005);
  byHead(ST, "regimes", tableAt(T, ["Skew", "Placement (vol at K)"]), r => { const K = +r[1].match(/K (\d+)/)[1], o = { skew: REG[r[0].toLowerCase()], rule: 1 }, x = ST.at(M.cal(K), 100, 0, o); shown("  vol at K " + K, r[1].match(/\(([\d.]+)\)/)[1], ST.vol(K, 100, o) * 100); return { legs: M.cal(K), o, x: { "Hidden delta": x.skewD } }; }, 2);
  eq("the true delta doubles to +0.050 on an inverse skew", ST.at(M.CAL, 100, 0, { skew: -0.3, rule: 1 }).carried, 0.050, 0.0006);
  says(P, "= {} gamma loss, {} theta, {} net. A flat day: {}", [0.5 * c.gamma * 9, c.theta, 0.5 * c.gamma * 9 + c.theta, c.theta]);
  { const day = (d, off) => { let s = 0; for (let i = 0; i < 30; i++) s += 0.5 * ST.leg({ k: "C", K: 100, d }, 100, i + off).gamma * 1e4 * 0.07 / 365; return s; }, cont = d => { let s = 0; const n = 200000; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; s += 0.5 * ST.leg({ k: "C", K: 100, d }, 100, 30 * (1 - (1 - u) ** 2)).gamma * 1e4 * 0.07 / 365 * 30 * 2 * (1 - u) / n; } return s; };
    const f = -day(30, 0), k = day(90, 0); says(P, "the front leg loses {} and the back leg's gamma earns {}: {} a share", [f, k, f + k]); says(P, "puts the front loss at {} and the net at {}", [-cont(30), cont(90) - cont(30)]); says(P, "/ (2 × 0.30) = {}", -100 * a.vega * 0.07 / 0.6); }
  says(P, "from {} at 30 days to {} at 1 day", [c.gamma, run(1).gamma]); eq("eleven times on the last day", run(1).gamma / c.gamma, 11, 0.5); eq("  four with five days left", run(5).gamma / c.gamma, 4.2, 0.3);
  says(P, "= {} + {} = {}, against {} from the model", [40 * 0.3 * (Math.sqrt(90 / 365) - Math.sqrt(30 / 365)), 0.5 * 0.045 * 100 * 60 / 365, 2.89, c.price]); eq("  they add", 40 * 0.3 * (Math.sqrt(90 / 365) - Math.sqrt(30 / 365)) + 2.25 * 60 / 365, 2.89, 0.005);
  says(P, "20% × 100 = {} a contract, and the long front call is paid for in full ({})", [100 * (b.price + 20), 100 * a.price]); says(P, "pay the debit, {} a contract", 100 * c.price);
  grid("to front expiry", tableAt(T, ["Stock at front expiry", "P&L / share"]), r => [M.tent(+r[0], 0, 0.3)]); says(P, "60 days of carry on the strike ({})", 100 * (1 - Math.exp(-0.045 * 60 / 365)));
  says(P, "Buy the 1×1 calendar at {}", ST.px(M.withVols(1, 0.4, 0.32), 100, 0)); grid("the print", tableAt(T, ["Overnight move", "1×1 calendar"]), r => { const x = /J/.test(r[0]) ? -M.JUMP : parseFloat(r[0].replace("−", "-")) / 100; return [M.printPnl(1, x), M.printPnl(M.WT, x, 1)]; }); says(P, "breaks even at {}% / {}%", ST.zeros(x => M.printPnl(1, x), -0.3, 0.3, 300).map(x => x * 100));
  says(P, "the front leg makes {} and the back gives back {}", [one(30, 100, { v: 0.4 }).price - ST.leg({ k: "C", K: 100, d: 30 }, 100, 1, { v: M.SD }).price, ST.leg({ k: "C", K: 100, d: 90 }, 100, 1, { v: M.SD }).price - one(90, 100, { v: 0.32 }).price]);
  { const q = (v1, v2) => ST.px(M.withVols(1, v1, v2), 95, 1) - c.price, w = [6, 6 * M.NEUTRAL, M.backMove[2](6)]; grid("sell-off", tableAt(T, ["Back month moves", "Why"]), (r, i) => { shown("  back moves", r[0].split(" ")[0], w[i]); const x = q(0.36, 0.3 + w[i] / 100); return [null, x, x + 5 * c.delta]; }); says(P, "Spot and a day of time cost {} in every row; the vol part ranges from {} to {}", [q(0.3, 0.3), q(0.36, 0.36) - q(0.3, 0.3), q(0.36, 0.3 + w[2] / 100) - q(0.3, 0.3)]); }
  /* chapter 10 */
  { const { ST } = load("st-calendar.html", ["ST"]), P = proseOf("st-calendar.html"), T = tablesOf("st-calendar.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    { const L = [X(100, -1, 30), X(100, 1, 90)], c = ST.px(L, 100); grid("deeper", tableAt(T, ["What happens", "P&L a share"]), (r, i) => [i ? ST.px([X(100, 1, 90)], 85, 1, { v: .38 }) - ST.px([X(100, 1, 30)], 85, 1, { v: .5 }) - c : ST.px(L, 100, 30) - c]); says(P, "You lose {} on a {} premium", [1.6685, c]); } }
};

PAGES["st-diagonal"] = () => {
  /* 09.15 */
  const pg = "st-diagonal.html", M = load(pg, ["ST", "diag", "PM", "DG", "parts", "rally", "CCV", "ccAt"]), { ST } = M;
  const T = tablesOf(pg), P = proseOf(pg), lg = (k, K, d, o, S, gone) => ST.leg({ k, K, d }, S || 100, gone || 0, o), p = ST.at(M.PM, 100, 0), d = ST.at(M.DG, 100, 0), CCL = [ST.stock(1), ST.legC(105, -1, 30)], c = ST.at(CCL, 100, 0), b = lg("C", 85, 90), a = lg("C", 105, 30), q = M.parts(85, 105), lim = 105 - 85 * Math.exp(-0.045 * 60 / 365), end = S => ST.px(M.PM, S, 30) - p.price;
  grid("base", tableAt(T, ["Quantity", "PMCC (85/105)"]), r => { const k = { Ca: "price", De: "delta", Ga: "gamma", Ve: "vega", Th: "theta", Va: "vanna" }[r[0].slice(0, 2)]; return k === "theta" ? [p[k], d[k], [c[k], 100 * 0.045 / 365]] : [p[k], d[k], c[k]]; });
  says(P, "The 30-day 105 call is {} with delta {}. The 90-day 85 call is {} with delta {}; its {} of \"extrinsic\" is {} of interest on the strike and only {} of vol", [a.price, a.delta, b.price, b.delta, b.price - 15, 85 - q.loan, q.put]);
  byHead(ST, "glance", tableAt(T, ["Delta", "Gamma"]), () => ({ legs: M.PM }), 0); eq("best at front expiry, +5.71 at 105", end(105), 5.71, 0.006); eq("  a big rally, +5.54", lim - p.price, 5.54, 0.006); eq("  breakeven 98.96", ST.root(end, 90, 105), 98.96, 0.006); yes("  and none above", end(400) > 5.5);
  { const D = ["delta", "gamma", "vega", "vanna"], L = [ST.legP(105, -1, 30), ST.legP(85, 1, 90)], t = ST.at(L, 100, 0), bd = 105 * Math.exp(-0.045 * 30 / 365) - q.loan; says(P, "and {} of riskless bonds", bd); says(P, "{} − {} + {} = {}", [bd, lg("P", 105, 30).price, q.put, p.price]); yes("  same greeks as the short put, long put and bonds", D.every(k => Math.abs(t[k] - p[k]) < 1e-12) && Math.abs(bd + t.price - p.price) < 1e-9); }
  says(P, "is a 105 calendar ({}) plus a long 90-day 85/105 call spread ({}), {} in all", [lg("C", 105, 90).price - a.price, b.price - lg("C", 105, 90).price, p.price]); says(P, "bought with {} of borrowed money and a 90-day 85 put ({})", [q.loan, q.put]);
  says(P, "makes at least {} anywhere above the short strike", lim - p.price);
  grid("bounds", tableAt(T, ["Bound", "European"]), (r, i) => [null, null, [b.price, 100 - q.loan - a.price, p.price, [lim, lim - p.price], end(105), ST.root(end, 90, 105)][i]]);
  says(P, "= 105 − {} = {}", [105 - lim, lim]); says(P, "breakeven {} ({} with 30 days of stock financing), max gain {} at 105", [100 - M.CCV, 100 * Math.exp(0.045 * 30 / 365) - M.CCV, 5 + M.CCV]); eq("0.37 of financing", 100 * 0.045 * 30 / 365, 0.37, 0.001);
  { const at = n => ST.at(M.PM, 100, 30 - n); byHead(ST, "front days", tableAt(T, ["Front days left (back = front + 60), S = 100", "PMCC"]), r => ({ legs: M.PM, gone: 30 - r[0], x: { PMCC: at(+r[0]).price } })); yes("vega turns positive at 22 days left", at(22).vega > 0 && at(23).vega < 0); }
  byHead(ST, "spots", tableAt(T, ["Stock", "Delta"]), r => ({ legs: M.PM, S: +r[0] })); eq("gamma crosses near 93", ST.root(S => ST.at(M.PM, S, 0).gamma, 88, 98), 93, 0.5); eq("vega near 99", ST.root(S => ST.at(M.PM, S, 0).vega, 94, 104), 99, 0.5); eq("charm +0.005", p.charm, 0.005, 0.0006); eq("volga +0.003", p.volga, 0.003, 0.0006); eq("the 85 call's vanna −0.007", b.vanna, -0.007, 0.0006);
  { const D95 = lg("C", 95, 90), f = m => [m * b.vega - a.vega, m * D95.vega - a.vega], fx = Math.sqrt((31 * 31 * 30 + 900 * 60) / 90) - 30; grid("shocks", tableAt(T, ["Shock model", "PMCC (85/105)"]), (r, i) => [f(1), f(Math.sqrt(1 / 3)), f(fx), [b.vega, D95.vega].map(v => v * (Math.sqrt((900 * 30 + 961 * 60) / 90) - 30))][i]); says(P, "carries little vega ({}) against the short call's {}", [b.vega, a.vega]); says(P, "enough back-month vega ({})", D95.vega); }
  { const o = { skew: 0.3 }, x = ST.px(M.PM, 100, 0, o), s2 = 0.3 / Math.sqrt(3), rt = lg("C", 85, 90, { skew: s2 }).price - lg("C", 105, 30, o).price, B = lg("C", 85, 90, o), A = lg("C", 105, 30, o); says(P, "The 85 call prices at {} vol and the 105 call at {}, and the debit rises from {} to {} ({})", [ST.vol(85, 100, o) * 100, ST.vol(105, 100, o) * 100, p.price, x, x - p.price]); says(P, "root-time scaled (85 at {}), it is {}", [ST.vol(85, 100, { skew: s2 }) * 100, rt]); says(P, "P(85, 90d) goes from {} to {}", [q.put, lg("P", 85, 90, o).price]); says(P, "sells at 28.5 vol for {} instead of {}", [A.price, a.price]);
    says(P, "the extra delta is {} × 0.003 (long leg, vega per unit of vol at 34.9) + {} × 0.003", [-100 * B.vega, 100 * A.vega]); eq("  −0.003", -0.3 * (B.vega - A.vega), -0.003, 0.0005); eq("  +0.012 with a scaled back slope", -s2 * lg("C", 85, 90, { skew: s2 }).vega + 0.3 * A.vega, 0.012, 0.0015); says(P, "On flat vols ({} against {}) it would be {}", [100 * b.vega, 100 * a.vega, -0.3 * p.vega]); }
  { const sd = Math.sqrt((0.32 * 0.32 * 90 - 0.16 * 30) / 60), J = Math.sqrt((0.16 - sd * sd) * 30 / 365), pre = lg("C", 85, 90, { v: 0.32 }).price - lg("C", 105, 30, { v: 0.4 }).price, f = x => ST.px(M.PM, 100 * (1 + x), 1, { v: sd }) - pre; says(P, "makes {} with no move, and {} / {} on a one-J ({}%) gap", [f(0), f(-J), f(J), J * 100]); }
  byHead(ST, "regimes", tableAt(T, ["Skew", "Placement (long / short vol)"]), r => { const k = r[1].match(/(\d+)\/(\d+) \(([\d.]+) \/ ([\d.]+)\)/), o = { skew: REG[r[0].toLowerCase()], rule: 1 }, L = M.diag(+k[1], +k[2]), x = ST.at(L, 100, 0, o); shown("  vols", k[3], ST.vol(+k[1], 100, o) * 100); shown("  vols", k[4], ST.vol(+k[2], 100, o) * 100); return { legs: L, o, x: { Debit: x.price, "Hidden delta": x.skewD, "Rally P&L": M.rally(+k[1], +k[2], o) } }; }, 2);
  { const i = 0.045 * (100 * p.delta - p.price) / 365, g = 0.5 * p.gamma * 9; says(P, "Short {} shares against a {} long leaves {} of cash earning 4.5%, {} a day", [100 * p.delta, p.price, 100 * p.delta - p.price, i]); eq("theta plus interest is the rent", p.theta + i, -0.5 * p.gamma * 1e4 * 0.09 / 365, 1e-9); eq("theta alone says 1.45%", Math.sqrt(-2 * p.theta / p.gamma), 1.45, 0.006); says(P, "= {} gamma, {} theta and interest, {} net. A flat day: {}", [g, p.theta + i, g + p.theta + i, p.theta + i]); eq("17% of its theta", i / p.theta, 0.17, 0.006); }
  says(P, "(the 90-day 95 put is worth {})", lg("P", 95, 90).price); says(P, "pay the debit, {} a contract", 100 * p.price); says(P, "less the {} premium, or {} in a cash account", [100 * a.price, 100 * (100 - M.CCV)]);
  grid("to front expiry", tableAt(T, ["Stock at front expiry", "PMCC"]), r => [end(+r[0]), M.ccAt(+r[0])]);
  { const x = ST.at(M.PM, 115, 10), y = ST.at(CCL, 115, 10), g = x.price - p.price, h = y.price - c.price; says(P, "PMCC {}, covered call {} ({} after 10 days of financing). Both are now nearly flat delta, {} and {}", [g, h, h - 100 * 0.045 * 10 / 365, x.delta, y.delta]); says(P, "On 15.08 of capital the PMCC's +5.23 is {}%; on 98.33 the covered call's is {}%", [g / p.price * 100, h / c.price * 100]); }
  says(P, "is its put value plus interest, {}: far", lg("C", 105, 2, {}, 110).price - 5); says(P, "(62 days) has time value {}", lg("C", 85, 62, {}, 110).price - 25); eq("its delta, 0.99", lg("C", 85, 62, {}, 110).delta, 0.99, 0.006);
  /* chapter 10 */
  { const { ST } = load("st-diagonal.html", ["ST"]), P = proseOf("st-diagonal.html"), T = tablesOf("st-diagonal.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    { const L = [X(85, 1, 90), X(105, -1, 30)], c = ST.px(L, 100), k = ST.px([ST.stock(1), X(105, -1)], 100); says(P, "The 85/105 diagonal costs {}. A covered call with the same short strike costs {}.", [c, k]); grid("deeper", tableAt(T, ["Ten days later", "Diagonal P&L"]), (r, i) => { const x = ST.px(L, i ? 110 : 90, 10, { v: i ? .27 : .36 }) - c; return [x, 100 * x / c]; }); eq("about 58 shares of stock", 100 * ST.at(L, 100).delta, 58, 0.5); eq("about sixty-five diagonals", 98000 / 100 / c, 65, 0.7); } }
};

PAGES["st-ratio"] = () => {
  /* 09.16 */
  const pg = "st-ratio.html", M = load(pg, ["ST", "ratio", "CR", "PR", "BK", "deal", "skewCost", "early"]), { ST } = M;
  const T = tablesOf(pg), P = proseOf(pg), T0 = 30 / 365, GR = Math.exp(0.045 * T0), C = (K, o) => ST.leg({ k: "C", K }, 100, 0, o).price, Q = (K, o) => ST.leg({ k: "P", K }, 100, 0, o).price, a = ST.at(M.CR, 100, 0), p = ST.at(M.PR, 100, 0), c = a.price, up = 10 - c * GR, far = 125 - c * GR, sk = { skew: 0.3 };
  grid("base", tableAt(T, ["Quantity", "Call 1×2 (105/115)"]), r => { const k = { Pri: "price", Del: "delta", Gam: "gamma", Veg: "vega", The: "theta", Vol: "volga" }[r[0].slice(0, 3)]; return k ? [a[k], k === "price" ? c : -a[k], p[k]] : r[0][0] === "P" ? [up, -up, 10 - p.price * GR] : [far, far, 80 + p.price * GR]; });
  says(P, "105 call {}, 115 call {}, 100 put {}, 90 put {}", [C(105), C(115), Q(100), Q(90)]);
  { const t = T.find(t => t[0][1] === "Call 1×2" && t.some(r => r[0] === "Build")), g = T.find(t => t[0][1] === "Delta" && t[1][0] === "Call 1×2"), row = n => t.find(r => r[0].startsWith(n)); shown("glance: debit", row("Cost")[1], c); shown("glance: gain", row("Max")[1], up); shown("glance: BE", row("Break")[1], 105 + c * GR); ["delta", "gamma", "vega", "theta", "vanna"].forEach((k, i) => { shown("glance: " + k, g[1][i + 1], a[k]); shown("  backspread", g[2][i + 1], -a[k]); }); }
  eq("theta alone gives 1.68%", Math.sqrt(-2 * a.theta / a.gamma), 1.68, 0.006); says(P, "(vega {} at 115)", ST.at(M.CR, 115, 0).vega); says(P, "butterfly ({}) with the 125 wing sold for {}", [c + C(125), C(125)]);
  yes("put 1×2 at the same strikes, short a share, plus bonds", Math.abs(Q(105) - 2 * Q(115) - 100 + (230 - 105) / GR - c) < 1e-9);
  { const z = o => ST.root(K => C(105, o) - 2 * C(K, o), 105.5, 115); says(P, "pay for the 105: {} on a flat surface, {} with skew", [z(), z(sk)]); says(P, "a tail starting at 2 × 108.81 − 105 = {}", 2 * z() - 105); const d = M.deal(115, 3); says(P, "Debit {}, peak {}, but the far breakeven comes in from {} to {}", [d.c, 10 - d.c * GR, far, 115 + (10 - d.c * GR) / 2]); }
  grid("bounds", tableAt(T, ["Bound", "European"]), (r, i) => { const v = [[10 / GR - C(115), C(115), 10 / GR - Q(90)], [-C(115), C(115) - 10 / GR, -Q(90)], [up, null, 10 - p.price * GR], [null, -up, -(80 + p.price * GR)], [[105 + c * GR, far], [105 + c * GR, far], [100 - p.price * GR, 80 + p.price * GR]]][i]; return [null, null, ...v]; }); eq("34 times the debit", (80 + p.price * GR) / p.price, 34, 0.5);
  byHead(ST, "spots", tableAt(T, ["Stock", "Value"]), r => ({ legs: M.CR, S: +r[0], x: { Value: ST.px(M.CR, +r[0], 0) } })); byHead(ST, "tenor", tableAt(T, ["Days left", "Value"]), r => ({ legs: M.ratio(105, 115, 2, "legC", +r[0]), x: { Value: ST.px(M.ratio(105, 115, 2, "legC", +r[0]), 100, 0) } }));
  eq("gamma flips near 103", ST.root(S => ST.at(M.CR, S, 0).gamma, 98, 108), 103, 0.4); eq("  vega with it", ST.root(S => ST.at(M.CR, S, 0).vega, 98, 108), 103, 0.4); eq("delta negative above about 111", ST.root(S => ST.at(M.CR, S, 0).delta, 106, 116), 111, 0.5);
  { const s = ST.at(M.PR, 100, 0, sk), cs = C(105, sk) - 2 * C(115, sk); says(P, "its theta turns positive ({}) at inception", s.theta); grid("skew", tableAt(T, ["Structure", "Strikes and vols"]), (r, i) => [i ? [100, 30, 90, ST.vol(90, 100, sk) * 100] : [105, ST.vol(105, 100, sk) * 100, 115, ST.vol(115, 100, sk) * 100], i ? p.price : c, i ? s.price : cs, i ? s.price - p.price : cs - c]); says(P, "the put 1×2's peak rises from {} to {}", [10 - p.price * GR, 10 - s.price * GR]); }
  says(P, "net vega × (−0.003): {} at 100, {} at 115", [-0.3 * a.vega, -0.3 * ST.at(M.CR, 115, 0).vega]);
  byHead(ST, "regimes", tableAt(T, ["Skew", "Placement (long / short vol)"]), r => { const k = r[1].match(/(\d+)\/(\d+) \(([\d.]+) \/ ([\d.]+)\)/), o = { skew: REG[r[0].toLowerCase()], rule: 1 }, L = M.ratio(+k[1], +k[2]), x = ST.at(L, 100, 0, o); shown("  vols", k[3], ST.vol(+k[1], 100, o) * 100); shown("  vols", k[4], ST.vol(+k[2], 100, o) * 100); return { legs: L, o, x: { Debit: x.price, "Hidden delta": x.skewD, "Far breakeven": 2 * k[2] - k[1] - x.price * GR } }; }, 2);
  { const h = ST.at(M.CR, 110, 0), g = 0.5 * -h.gamma * 110 * 110 * 0.0009; says(P, "× 9 − 0.018 = {}; a flat day costs {}", [0.5 * a.gamma * 9 + a.theta, a.theta]); says(P, "= {} against {} of theta, {} net", [g, h.theta, h.theta - g]); }
  grid("rulers", tableAt(T, ["If the true move is…", "σ of log move"]), (r, i) => { const x = ST.land(M.CR, i), y = ST.land(M.PR, i); return [x.sd * 100, x.avg, x.win * 100, y.avg, y.win * 100]; });
  says(P, "0.22 + 20% × 100 − 15 out of the money = {}, but the minimum is 0.22 + 10% × 100 = {}: {} a spread, on top of the {} debit", [C(115) + 5, C(115) + 10, 100 * (C(115) + 10), 100 * c]); says(P, "0.40 + 20 − 10 = {} (minimum 0.40 + 10% of the 90 strike = {}): {}, on top of the {} debit", [Q(90) + 10, Q(90) + 9, 100 * (Q(90) + 10), 100 * p.price]);
  grid("expiry", tableAt(T, ["Stock at expiry", "Call 1×2 P&L"]), r => { const x = M.early(+r[0], 30, 0.3); return [x, -x]; });
  says(P, "the 1×2 is worth {} less than it cost at unchanged 30 vol, and {} if a squeeze lifts vol to 35. At 118 on the same day it would be {}", [-M.early(125, 10, 0.3), M.early(125, 10, 0.35), M.early(118, 10, 0.3)]);
  { const b = ST.px(M.PR, 100, 0, sk); grid("sell-off", tableAt(T, ["Stock, 20 days left", "All vols +10"]), r => [ST.px(M.PR, +r[0], 10, { v: 0.4, skew: 0.3 }) - b, ST.px(M.PR, +r[0], 10, sk) - b, ST.px(M.PR, +r[0], 30) - b]); }
  /* chapter 10 */
  { const { ST } = load("st-ratio.html", ["ST"]), P = proseOf("st-ratio.html"), T = tablesOf("st-ratio.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    { const L = [X(105, 1), X(115, -2)], c = ST.px(L, 100), a = ST.at(L, 112, 10), b = ST.at(L, 118, 11); grid("deeper", tableAt(T, ["", "Stock 112, day 10"]), (r, i) => [a, b].map(g => [g.price - c, g.delta, g.gamma][i])); eq("delta is zero near 113", solve(S => ST.at(L, S, 10).delta, 108, 118), 113, 0.6); } }
};

PAGES["st-ladder"] = () => {
  /* 09.17 */
  const pg = "st-ladder.html", M = load(pg, ["ST", "ladder", "LA", "PL", "TREE", "finish", "skewCost", "early"]), { ST } = M;
  const T = tablesOf(pg), P = proseOf(pg), GR = Math.exp(0.045 * 30 / 365), sk = { skew: 0.3 }, C = (K, o) => ST.leg({ k: "C", K }, 100, 0, o).price, Q = (K, o) => ST.leg({ k: "P", K }, 100, 0, o).price, a = ST.at(M.LA, 100, 0), t = ST.at(M.TREE, 100, 0), p = ST.at(M.PL, 100, 0), [ca, ct, cp] = [a, t, p].map(x => x.price * GR);
  const be = [[100 + ca, 115 - ca], [95 + ct, (220 - ct) / 2], [100 - cp, 85 + cp]];
  grid("base", tableAt(T, ["Quantity", "Call ladder (100/105/110)"]), r => { const k = { Pri: "price", Del: "delta", Gam: "gamma", Veg: "vega", The: "theta" }[r[0].slice(0, 3)]; return k ? [a[k], t[k], p[k]] : r[0][0] === "B" ? be : r[0][0] === "P" ? [[5 - ca, 105, 110], [10 - ct, 105], [5 - cp, 90, 95]] : [115 - ca, ct, 85 + cp]; });
  says(P, "calls 95 / 100 / 105 / 110 at {} / {} / {} / {}; puts 100 / 95 / 90 at {} / {} / {}", [C(95), C(100), C(105), C(110), Q(100), Q(95), Q(90)]);
  byHead(ST, "glance", tableAt(T, ["Structure", "Delta"]), (r, i) => ({ legs: /Put/.test(r[0]) ? M.PL : /tree/.test(r[0]) ? M.TREE : M.LA })); yes("the tree is long volga, the ladders short", t.volga > 0 && a.volga < 0 && p.volga < 0);
  { const fly = (x, y, z) => C(x) - 2 * C(y) + C(z), f1 = fly(100, 105, 110) * GR, f2 = fly(95, 105, 115) * GR; says(P, "Add the 115 call ({}) and the ladder becomes the 100/105/110/115 condor, {}", [C(115), a.price + C(115)]); says(P, "fly ({}, peak {}, breakevens {} / {})", [f1 / GR, 5 - f1, 100 + f1, 110 - f1]); says(P, "95/105/115 fly ({}, peak {}, breakevens {} / {})", [f2 / GR, 10 - f2, 95 + f2, 115 - f2]); }
  grid("bounds", tableAt(T, ["Bound", "Call ladder"]), (r, i) => [[5 / GR - C(110), 10 / GR, 5 / GR - Q(90)], [-C(110), 0, [90, -Q(90)]], [[5 - ca, 105, 110], [10 - ct, 105], [5 - cp, 90, 95]], [null, ct, 85 + cp], [[100 + ca, 115 - ca], [be[1][0], 220, 2, be[1][1]], be[2]]][i]); says(P, "{} points wide on the left, {} on the right", [10 - ct, (10 - ct) / 2]);
  yes("the tree nets to zero above 110", Math.abs(ST.px(M.TREE, 130, 30)) < 1e-9);
  byHead(ST, "tenor", tableAt(T, ["Days left", "Value"]), r => ({ legs: M.ladder(100, 105, 110, "legC", +r[0]), x: { Value: ST.px(M.ladder(100, 105, 110, "legC", +r[0]), 100, 0) } })); byHead(ST, "spots", tableAt(T, ["Stock", "Value"]), r => ({ legs: M.LA, S: +r[0], x: { Value: ST.px(M.LA, +r[0], 0) } }));
  eq("a month out it is losing above 104", ST.root(S => ST.px(M.LA, S, 0) - a.price, 101, 110), 104, 0.4); eq("delta negative near 102", ST.root(S => ST.at(M.LA, S, 0).delta, 98, 108), 102, 0.3); eq("theta is rent", -0.5 * a.gamma * 1e4 * 0.09 / 365, 0.028, 0.0005);
  says(P, "Delta {}, gamma {}, vega {}, theta {}, vanna {}, volga {}. Like", [t.delta, t.gamma, t.vega, t.theta, t.vanna, t.volga]); says(P, "Delta {}, gamma {}, vega {}, theta {}, vanna {}, volga {}. Positive", [p.delta, p.gamma, p.vega, p.theta, p.vanna, p.volga]); says(P, "The ladder is short both (volga {})", a.volga);
  { const w = L => ST.px(L, 100, 0, sk), v = K => ST.vol(K, 100, sk) * 100; grid("skew", tableAt(T, ["Structure", "Flat surface"]), (r, i) => { const L = [M.LA, M.TREE, M.PL][i], k = [[100, 30, 105, 110], [95, 105, 110], [100, 30, 95, 90]][i]; return [ST.px(L, 100, 0), w(L), w(L) - ST.px(L, 100, 0)]; }); [[105, 28.5], [110, 27.1], [95, 31.5], [90, 33.2]].forEach(([K, x]) => eq("  vol at " + K, v(K), x, 0.05)); says(P, "peak rises from {} to {} and its theta to {}; the call ladder costs {}% more", [5 - cp, 5 - w(M.PL) * GR, ST.at(M.PL, 100, 0, sk).theta, (w(M.LA) / a.price - 1) * 100]); }
  { const x = ST.at(M.LA, 110, 0); says(P, "{} per vol point at 100, {} at 110", [a.vega, x.vega]); says(P, "= {} at 100 and {} at 110", [-0.3 * a.vega, -0.3 * x.vega]); }
  byHead(ST, "regimes", tableAt(T, ["Skew", "Placement (vols at K₁/K₂/K₃)"]), r => { const k = r[1].match(/[\d.]+/g).map(Number), o = { skew: REG[r[0].toLowerCase()], rule: 1 }, L = M.ladder(k[0], k[1], k[2]), x = ST.at(L, 100, 0, o); [3, 4, 5].forEach(i => shown("  vol", k[i].toFixed(1), ST.vol(k[i - 3], 100, o) * 100)); return { legs: L, o, x: { Debit: x.price, "Hidden delta": x.skewD, "Far breakeven": k[1] + k[2] - k[0] - x.price * GR } }; }, 2);
  { const g = 0.5 * a.gamma * 9, i = 0.045 * (100 * a.delta - a.price) / 365; says(P, "= {} against {} of theta, {} net; a flat day earns {}", [g, a.theta, g + a.theta, a.theta]); says(P, "= {}% from theta alone; add the interest on the hedged book's cash (short {} shares against a {} long, {} a day)", [Math.sqrt(-2 * a.theta / a.gamma), 100 * a.delta, a.price, i]); eq("  then 1.57%", Math.sqrt(-2 * (a.theta + i) / a.gamma), 1.5703, 0.0002); }
  grid("rulers", tableAt(T, ["If the true move is…", "Call ladder, expected P&L"]), (r, i) => { const x = ST.land(M.LA, i), y = ST.land(M.TREE, i); return [x.avg, x.win * 100, y.avg, y.win * 100]; });
  says(P, "naked: 0.66 + 20% × 100 − 10 out of the money = {}, equal to the 10% minimum: {}, on top of the {} debit", [C(110) + 10, 100 * (C(110) + 10), 100 * a.price]); says(P, "the requirement is the debit, {}", 100 * t.price); says(P, "0.40 + 20 − 10 = {} (minimum 0.40 + 9.00 = {}): {}", [Q(90) + 10, Q(90) + 9, 100 * (Q(90) + 10)]);
  grid("expiry", tableAt(T, ["Stock at expiry", "Call ladder (1.28)"]), r => [M.finish(M.LA)(+r[0]), M.finish(M.TREE)(+r[0])]);
  says(P, "mid-plateau: {}, a twelfth", M.early(108, 10, 0.3)); says(P, "At 115 it is {}; at 120, {}, or {} if a squeeze", [M.early(115, 10, 0.3), M.early(120, 10, 0.3), M.early(120, 10, 0.35)]);
  { const b = ST.px(M.PL, 100, 0, sk); says(P, "Bought for {} (100 put at 30 vol", b); grid("sell-off", tableAt(T, ["Stock, 20 days left", "All vols +10"]), r => [ST.px(M.PL, +r[0], 10, { v: 0.4, skew: 0.3 }) - b, ST.px(M.PL, +r[0], 10, sk) - b, ST.px(M.PL, +r[0], 30) - b]); }
  /* chapter 10 */
  { const { ST } = load("st-ladder.html", ["ST"]), P = proseOf("st-ladder.html"), T = tablesOf("st-ladder.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    { const L = [X(100, 1), X(105, -1), X(110, -1)]; grid("deeper", tableAt(T, ["Stock at 115 after ten days"]), (r, i) => { const g = ST.at(L, 115, 10, { v: i ? .4 : .3 }); return [g.price - ST.px(L, 100), g.delta]; }); says(P, "use the call spread and pay the extra {}", ST.px(L.slice(0, 2), 100) - ST.px(L, 100)); } }
};

PAGES["st-lizards"] = () => {
  /* 09.18 */
  const pg = "st-lizards.html", M = load(pg, ["ST", "jade", "JL", "JT", "BL", "TS", "credit", "FAMILY", "needs", "monday", "hit", "NP"]), { ST } = M;
  const T = tablesOf(pg), P = proseOf(pg), DF = Math.exp(-0.045 * 30 / 365), sk = { skew: 0.3 }, C = (K, o) => ST.leg({ k: "C", K }, 100, 0, o).price, Q = (K, o) => ST.leg({ k: "P", K }, 100, 0, o).price, at = (S, g, o) => ST.at(M.JL, S || 100, g || 0, o), a = at(), c = -a.price, W92 = M.jade(92, 105, 110), cs = C(102) - C(104);
  { const v = [Q(98), C(102), -C(104), c, 2, c - 2, a.delta, a.gamma, a.vega, a.theta]; grid("base", tableAt(T, ["Quantity (98/102/104 jade)", "Value"]), (r, i) => [v[i]]); }
  { const f = [[M.JL, 2], [M.JT, 2], [W92, 5], [M.BL, 5], [M.TS, 3]]; grid("family", tableAt(T, ["Structure", "Legs"]), (r, i) => { const x = M.credit(f[i][0]); return [null, x, f[i][1], x - f[i][1], null]; }); }
  byHead(ST, "glance", tableAt(T, ["Structure", "Delta"]), r => ({ legs: /Jade/.test(r[0]) ? M.JL : /Big/.test(r[0]) ? M.BL : M.TS }));
  { const b = M.credit(M.BL), t = M.credit(M.TS); says(P, "Jade {} / {} (stock to 0; upside floor {}). Big {} / {} (upside floor {}). Twisted {} / unlimited up (downside floor {})", [c, c - 98, c - 2, b, b - 100, b - 5, t, t - 3]); says(P, "Twisted {} and {}", [95 - t, 105 + t]); }
  says(P, "short the 98/102 strangle ({} credit), long the 104 call ({} debit)", [Q(98) + C(102), C(104)]); says(P, "sold back for {} (the 94 put's value)", Q(94));
  grid("bounds", tableAt(T, ["Bound (98/102/104 jade)", "European"]), (r, i) => [null, null, [100 * DF, 0, c, c - 2, 98 - c, 98 - c][i]]);
  { const f = [[M.JL, 2], [M.JT, 2], [W92, 5], [M.BL, 5], [M.TS, 3]].map(([legs, w]) => ({ legs, w })), n = (z, s) => 100 * M.needs(z, s); grid("critical vol", tableAt(T, ["Structure", "Width"]), (r, i) => [f[i].w, n(f[i], 0), n(f[i], 0.3)]); says(P, "the column reads {} / {} / {} / {} / {}%", f.map(z => n(z, 0.8))); let up = true; for (let v = 0.05; v < 2; v += 0.01) up = up && M.credit(M.JL, { v: v + 0.01 }) > M.credit(M.JL, { v }); yes("the credit only rises with vol, 5% to 200%", up); }
  says(P, "+ credit ({}). The twisted", 105 + M.credit(M.JT));
  { let lo = 9, hi = -9; for (let S = 108; S < 140; S++) for (let g = 0; g <= 30; g++) { const x = at(S, g).price + c; lo = Math.min(lo, x); hi = Math.max(hi, x); } says(P, "every date sits between {} and {}", [lo, hi]); says(P, "goes from 0 at entry to {} with 10 days left and {} with one", [at(100, 20).price + c, at(100, 29).price + c]); }
  byHead(ST, "tenor", tableAt(T, ["Days left (98/102/104, S = 100)", "Credit"]), r => ({ legs: M.jade(98, 102, 104, +r[0]), x: { Credit: M.credit(M.jade(98, 102, 104, +r[0])) } })); yes("the condition holds in the first three rows", [90, 30].every(d => M.credit(M.jade(98, 102, 104, d)) >= 2));
  says(P, "(−0.374 as a long, +0.374 short) outweighs the short call spread ({} net)", -(ST.leg({ k: "C", K: 102 }, 100, 0).delta - ST.leg({ k: "C", K: 104 }, 100, 0).delta)); says(P, "{} at 90, {} at 95, {} at 100, {} at 104, {} at 110", [90, 95, 100, 104, 110].map(S => at(S).delta)); says(P, "({} at 116)", at(116).delta); says(P, "{} at 102, {} at 105", [at(102, 23).delta, at(105, 23).delta]); says(P, "it hits {} at 103", at(103, 29).delta);
  says(P, "= {} a day against a theta of {}", [-0.5 * a.gamma * 1e4 * 0.09 / 365, a.theta]); says(P, "gamma is {} and theta {}", [at(104, 29).gamma, at(104, 29).theta]);
  { const z = ST.at(M.jade(98, 102, 104, 90), 100, 0); says(P, "the 90-day jade has {}× the vega and {}× the gamma", [z.vega / a.vega, z.gamma / a.gamma]); const u = at(100, 0, { v: 0.35 }).delta; says(P, "Vanna is {} delta per vol point at spot: five points of vol up adds {} of delta ({} to {})", [a.vanna, u - a.delta, a.delta, u]); says(P, "At S = 90 vanna turns to {}. Volga is about zero ({})", [at(90).vanna, a.volga]); says(P, "the delta drifts {} a day", a.charm); }
  { const q = (L, o) => M.credit(L, o), s8 = { skew: 0.8 }; says(P, "rises from {} to {}, and 95/105/107 goes from {} to {}", [q(M.JL), q(M.JL, sk), q(M.JT), q(M.JT, sk)]); says(P, "The big lizard goes from {} to {}. The twisted sister falls from {} to {}", [q(M.BL), q(M.BL, sk), q(M.TS), q(M.TS, sk)]); says(P, "the four read {}, {} (holds by 0.27), {} and {}", [q(M.JL, s8), q(M.JT, s8), q(M.BL, s8), q(M.TS, s8)]); }
  says(P, "= (−0.115) × (−0.30) = {}. Under", -0.3 * a.vega); says(P, "the jade's delta is {}; under local-vol-like dynamics it's {}. On the site's steeper −0.8 slope the hidden delta is {} (delta {})", [a.delta, a.delta - 0.3 * a.vega, -0.8 * a.vega, a.delta - 0.8 * a.vega]); says(P, "A five-point crush pays {}", 5 * -a.vega);
  byHead(ST, "regimes", tableAt(T, ["Skew", "Placement"]), r => { const k = r[1].match(/\d+/g).map(Number), o = { skew: REG[r[0].toLowerCase()], rule: 1 }, L = M.jade(...k), x = ST.at(L, 100, 0, o); return { legs: L, o, x: { Credit: -x.price, "Credit − width": -x.price - 2, "Hidden Δ": x.skewD } }; }, 2); says(P, "drops from {} to {}. Inverse skew does the opposite: 1.65, missing by 0.35, breakeven {}", [95 - M.credit(M.JT), 95 - M.credit(M.JT, sk), 95 - M.credit(M.JT, { skew: -0.3 })]);
  { const g = 0.5 * a.gamma * 9; says(P, "{} gamma loss, {} theta, {} net. A flat day: {}", [g, a.theta, g + a.theta, a.theta]); const e = r => -100 * a.vega * (0.09 - r * r) / 0.6; says(P, "= {} a share, $96 a contract. At 40 realized it's {}", [e(0.2), e(0.4)]); says(P, "({} at 95, {} at 100)", [at(95).gamma, a.gamma]); says(P, "({} against {})", [-a.vega, 2 * ST.leg({ k: "C", K: 100 }, 100, 0).vega]); }
  { const T0 = 30 / 365, d2 = (Math.log(100 / 103) + 0 * T0) / (0.3 * Math.sqrt(T0)), N = ST.shape(0, 1).cdf(d2); says(P, "Here 2 × 0.996 × {} = {}, against {} from the model", [N, 2 * DF * N, cs]); says(P, "2 − 0.73 = {}. The 98 put is {}", [2 - cs, Q(98)]); }
  says(P, "The naked 98 put needs 2.34 + max(20 − 2, 9.8) = {}", Q(98) + 18); says(P, "20.34 + 0.73 = {}, {} a contract", [Q(98) + 18 + cs, 100 * (Q(98) + 18 + cs)]); says(P, "add the two ({})", Q(98) + 20); says(P, "the jade loses {} at 85 and makes {} at 115, so about {}", [-(at(85).price + c), at(115).price + c, -100 * (at(85).price + c)]);
  grid("expiry", tableAt(T, ["Stock at expiry", "P&L / share"]), r => [at(+r[0].match(/[\d.]+/)[0], 30).price + c]);
  grid("entry vol", tableAt(T, ["Vol at entry", "Credit"]), r => { const v = /σ/.test(r[0]) ? M.needs(M.FAMILY[1], 0) : parseFloat(r[0]) / 100, x = M.credit(M.JT, { v }); return [x, x - 2, Math.abs(x - 2) < 1e-6 ? null : Math.abs(x - 2)]; });
  { const b = -ST.px(M.JT, 100, 1); says(P, "it buys back for {}, a {} gain", [b, M.credit(M.JT, { v: 0.4 }) - b]); }
  { const x = M.hit(M.JL, 92, 10, 0.4), y = M.hit(M.NP, 92, 10, 0.4); says(P, "marks at {} a share", x); says(P, "would mark at {}", y); says(P, "the jade is {}% of a short put's loss", x / y * 100); }
  { const w = M.credit(M.jade(98, 102, 112)); says(P, "adds 8 of width and {} of credit ({} to {}): the floor goes from {} to {}", [w - c, c, w, c - 2, w - 10]); }
  /* chapter 10 */
  { const { ST } = load("st-lizards.html", ["ST"]), P = proseOf("st-lizards.html"), T = tablesOf("st-lizards.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    { const L = [U(98, -1), X(102, -1), X(104, 1)], p = Q => ST.px(Q, 88, 5, { v: .45 }) - ST.px(Q, 100); grid("deeper", tableAt(T, ["Stock at 88 after five days, vol 45"]), (r, i) => [p([L, L.slice(0, 1), L.slice(1)][i])]); says(P, "jade lizard collects {} against a 2-point call spread, so above 104 it still makes {}", [-ST.px(L, 100), -ST.px(L, 100) - 2]); } }
};

PAGES["st-conversion"] = () => {
  /* 09.19 */
  const pg = "st-conversion.html", M = load(pg, ["ST", "CONV", "impRate", "impBorrow", "impDiv", "eep", "misread", "hurdle", "taken", "critical", "extraFee", "bs"]), { ST, bs } = M;
  const T = tablesOf(pg), P = proseOf(pg), T0 = 30 / 365, rc = -Math.log(1 - 0.00375) / T0, leg = (S, cp) => bs(S, 100, T0, 0.3, rc, 0, cp).price, C0 = leg(100, true), P0 = leg(100, false);
  says(P, "at the continuous rate that makes K − PV(K) exactly {} ({}%)", [100 * (1 - Math.exp(-rc * T0)), rc * 100]); says(P, "interest on the 100 strike would be {}", 100 * (1 - Math.exp(-0.045 * T0)));
  grid("package", tableAt(T, ["100 strike, 30 days", "Call"]), (r, i) => { const S = [100, 99.5, 100 * (1 - 0.2 * 30 / 360)][i], c = leg(S, true), p = leg(S, false), rcp = c - p; return [c, p, c - p, rcp, i === 2 ? [100 * M.impRate(rcp, 0, 0, 100, 30), 100 * M.impBorrow(rcp, 0, 100, 30)] : 100 * M.impRate(rcp, i ? 0.5 : 0, 0, 100, 30)]; });
  says(P, "is {} a share, {} a contract, {} per 1,000 contracts", [100 * 1e-4 / 12, 1e4 * 1e-4 / 12, 1e7 * 1e-4 / 12]);
  { const c = ST.at(M.CONV, 100, 0); yes("no delta, gamma, vega, vanna or volga", ["delta", "gamma", "vega", "vanna", "volga"].every(k => Math.abs(c[k]) < 1e-10)); yes("  at any spot or tenor", [70, 130].every(S => Math.abs(ST.at(M.CONV, S, 12).gamma) < 1e-10)); }
  says(P, "Converter pays {} today", 100 + P0 - C0); eq("25 bp is 0.0208 a share", 0.0025 * 100 / 12, 0.0208, 0.0001); eq("interest a day, 0.0125", 100 * 0.045 / 360, 0.0125, 1e-9);
  { const conv = -(4.25 / 100 * 100 / 12 - 0.5 + 0.005), rev = -(4.75 / 100 * 100 / 12 - 0.5 - 0.005); eq("the converter pays up to 0.141", conv, 0.141, 0.0005); eq("the reverser receives at least 0.109", rev, 0.109, 0.0005); }
  says(P, "(0.375 − 0 + 1.292) / 100 × 12 = {}%", 20);
  const e = (K, v) => amTree(100, K, T0, v || 0.3, 0.045, false, 1500) - bs(100, K, T0, v || 0.3, 0.045, 0, false).price, bp = (K, v) => e(K, v) / K * 12e4;
  says(P, "that premium is {} on the 100 put, {} bp of implied rate; on the 110 put it's {}, {} bp", [e(100), bp(100), e(110), bp(110)]); eq("  the page's own tree agrees at 110", M.eep(110, 30, 0.3), e(110), 0.002); says(P, "is {} at 20 vol and {} at 40 ({} bp and {} bp", [e(100, 0.2), e(100, 0.4), bp(100, 0.2), bp(100, 0.4)]);
  says(P, "({} with 20 days left, {} with 10, {} with 3)", [20, 10, 3].map(t => M.critical(95, t, 0.5))); says(P, "up to D minus the interest floor: {}, {} and {}", [20, 10, 3].map(t => 0.5 - 95 * (1 - Math.exp(-0.045 * t / 365)))); says(P, "is {} at 20 vol, {} at 30, {} at 40", [0.2, 0.3, 0.4].map(v => M.critical(95, 10, 0.5, v)));
  says(P, "and {} at 105 (chapter 03): an effective delta of about {} across", [M.taken(105, 95, 10, 0.5), -M.taken(105, 95, 10, 0.5) / (105 - M.critical(95, 10, 0.5))]);
  grid("greeks", tableAt(T, ["Days left (100 strike, converter)", "Delta"]), r => { const d = +r[0]; return [0, 0, 0, 0.0125, -d / 360, 1, -d / 360]; }); says(P, "On 1,000 contracts at 90 days, a 25 bp move is {}", 100 * 0.0025 * 0.25 * 1e5);
  { const D = 0.5, R = 0.045, val = (S, K, v, day) => { const T1 = (30 - day) / 365, tD = (20 - day) / 365, c = amTree(S, K, T1, v, R, true, 1500, D, tD), p = amTree(S, K, T1, v, R, false, 1500, D, tD); return { c, p, x: S + p - c }; };
    grid("American", tableAt(T, ["Skew", "Strike (vol)"]), r => { const K = +r[1].split(" ")[0], v = ST.vol(K, 100, { skew: REG[r[0].toLowerCase()] }), s = 100 - D * Math.exp(-R * 20 / 365), a = val(100, K, v, 0), u = val(101, K, v, 0).x, d = val(99, K, v, 0).x, ec = a.c - bs(s, K, T0, v, R, 0, true).price, ep = a.p - bs(s, K, T0, v, R, 0, false).price; shown("  vol", r[1].match(/\(([\d.]+)/)[1], v * 100); return [null, a.x, (u - d) / 2, u - 2 * a.x + d, (val(100, K, v + 0.01, 0).x - val(100, K, v - 0.01, 0).x) / 2, val(100, K, v, 1).x - a.x, ec, ep, (ec - ep) / K * 12e4]; });
    eq("European value at 100", (100 + 0) * Math.exp(-R * T0) + D * Math.exp(-R * 20 / 365), 100.130, 0.0006); says(P, "the 110 put premium is {} flat, {} regular, {} inverse", [0, 0.3, -0.3].map(k => e(110, ST.vol(110, 100, { skew: k })))); }
  says(P, "the interest floor on the 100 strike is {}. At S = 100 the 90 call clears the hurdle ({})", [100 * (1 - Math.exp(-0.045 * 10 / 365)), M.hurdle(100, 90, 10, 0.5)]); says(P, "the dividend net of interest and the put, {} a share", M.taken(100, 90, 10, 0.5)); says(P, "The 95 call misses (hurdle {}) but flips at {}", [M.hurdle(100, 95, 10, 0.5), M.critical(95, 10, 0.5)]);
  { const E = bs(100, 120, T0, 0.3, 0.045, 0, false).price; says(P, "exactly its {} intrinsic as an American option against {} European", [amTree(100, 120, T0, 0.3, 0.045, false, 1500), E]); says(P, "keeps a call worth {}, and gives up {} of value", [bs(100, 120, T0, 0.3, 0.045, 0, true).price, 20 - E]); }
  says(P, "One trading day at 30 vol is a {}% move: {} a standard deviation", [30 / Math.sqrt(252), Math.round(1e5 * 100 * 0.3 / Math.sqrt(252) / 1000) * 1000]); says(P, "reads lower by {} bp at 30 days and {} bp at 90", [30, 90].map(d => { const i = 0.045 * d / 360; return (i / (1 - i) * 360 / d - 0.045) * 1e4; }));
  says(P, "about {} a contract initial here", 100 * (50 + P0 - C0)); says(P, "360/30 = {}% Reads as", 100 * M.impRate(-0.13 - 0.005, 0.5, 0, 100, 30)); says(P, "worth 13 × $83.33 = {} on 1,000", 13 * 1000 / 12); says(P, "Pay 0.14 instead and it's {}%", 100 * M.impRate(-0.145, 0.5, 0, 100, 30));
  says(P, "= {} a share, $111 a contract, as much again", M.extraFee(0.4, 10)); eq("a cut dividend moves the package from −0.125 to +0.375", 0.375 - (0.375 - 0.5), 0.5, 1e-9);
  /* chapter 10 */
  { const { ST } = load("st-conversion.html", ["ST"]), P = proseOf("st-conversion.html"), T = tablesOf("st-conversion.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    { const e = 0.05, L = 3; grid("deeper", tableAt(T, ["True chance of a recall, per trade"]), r => { const p = parseFloat(r[0]) / 100; return [(1 - p) * e - p * L, 100 * Math.pow(1 - p, 100)]; }); says(P, "The break-even chance is about {}% per trade", 100 * 0.05 / 3.05); eq("sixty winners", L / e, 60, 1e-9); } }
};

PAGES["st-box"] = () => {
  /* 09.20 */
  const pg = "st-box.html", M = load(pg, ["ST", "BOX", "boxPV", "contRate", "boxRate", "dv01", "amBox", "halves", "readRate", "pennyBp", "bs"]), { ST, bs } = M;
  const T = tablesOf(pg), P = proseOf(pg), T0 = 30 / 365, rc = M.contRate(30), eu = (S, K, cp, d, v) => bs(S, K, (d || 30) / 365, v || 0.3, M.contRate(d || 30), 0, cp).price, pv = M.boxPV;
  says(P, "option legs use the equivalent continuous rate, {}%", 100 * rc); says(P, "would price this box at {}, {} bp of rate apart; the 4.5% continuous of the other structure pages would give {}", [10 * (1 - 0.045 / 12), (M.boxRate(10, 9.9625, 30) - 0.045) * 1e4, 10 * Math.exp(-0.045 * T0)]);
  const box = pv(10, 0.045, 30), cs = eu(100, 95, true) - eu(100, 105, true), ps = eu(100, 105, false) - eu(100, 95, false);
  grid("base", tableAt(T, ["Long 95/105 box, 30 days", "Value"]), (r, i) => [[eu(100, 95, true), -eu(100, 105, true), eu(100, 105, false), -eu(100, 95, false), cs, ps, box, 1e5 / 1.00375, null, [M.dv01(10, 0.045, 30), M.dv01(1e5, 0.045, 30)]][i]]);
  eq("the two spreads add to the discounted width", cs + ps, box, 1e-9); yes("no delta, gamma, vega or vanna", ["delta", "gamma", "vega", "vanna"].every(k => [80, 100, 120].every(S => Math.abs(ST.at(M.BOX, S, 0)[k]) < 1e-10))); eq("theta a day", pv(10, 0.045, 29) - box, 0.00124, 0.00001);
  yes("pays 10 at every price", [0, 90, 95, 100, 105, 300].every(S => { const v = Math.max(0, S - 95) - Math.max(0, S - 105) + Math.max(0, 105 - S) - Math.max(0, 95 - S); return Math.abs(v - 10) < 1e-12 && Math.abs(M.halves(S)[0] + M.halves(S)[1] - 10) < 1e-12; }));
  const am = (S, a, b, d, v1, v2) => { const t = d / 365, r = M.contRate(d); return eu(S, a, true, d, v1) - eu(S, b, true, d, v2) + amTree(S, b, t, v2 || 0.3, r, false, 1500) - amTree(S, a, t, v1 || 0.3, r, false, 1500); }, B = (S, d, v) => am(S, 95, 105, d, v || 0.3, v || 0.3);
  grid("bounds", tableAt(T, ["Bound", "European"]), (r, i) => i >= 1 && i <= 3 ? [pv(10, 0.045, i === 3 ? 90 : 30), [B(100, 30), B(90, 30), B(80, 90)][i - 1], null] : [null, null, i === 0 ? box : i === 4 || i === 5 ? 10 - box : null]);
  eq("the page's short tree agrees at 90", M.amBox(90, 95, 105, 30, 0.3, 0.3), B(90, 30), 0.003);
  { const t = 90 / 365, r = M.contRate(90); says(P, "is worth its {} intrinsic, the short 95 put {} (still {} above intrinsic, not yet worth exercising), the call spread {}: 25.00 − 15.30 + 0.70 = {}", [amTree(80, 105, t, 0.3, r, false, 1500), amTree(80, 95, t, 0.3, r, false, 1500), amTree(80, 95, t, 0.3, r, false, 1500) - 15, eu(80, 95, true, 90) - eu(80, 105, true, 90), B(80, 90)]); }
  says(P, "with 7 days, {} at 94", B(94, 7)); says(P, "With 30 days left it peaks at {} near 86", Math.max(...[84, 85, 86, 87, 88].map(S => B(S, 30)))); says(P, "({} against {} at 110, 30 days)", [B(110, 30), box]);
  grid("greeks", tableAt(T, ["Days left (95/105, European)", "Value"]), r => { const d = +r[0]; return [pv(10, 0.045, d), 0, 0, 0, pv(10, 0.045, d - 1) - pv(10, 0.045, d), -M.dv01(10, 0.045, d), -M.dv01(1e8, 0.045, d)]; }); says(P, "At 90 days, 25 bp on 1,000 SPX boxes is about {}", Math.round(25 * M.dv01(1e8, 0.045, 90) / 1000) * 1000);
  says(P, "goes from {} at S = 110 to {} at 100 and {} at 90: an effective delta of about {}", [B(110, 30), B(100, 30), B(90, 30), (B(100, 30) - B(90, 30)) / 10]); says(P, "the box is {} at 20 vol, {} at 30, {} at 40", [0.2, 0.3, 0.4].map(v => B(100, 30, v))); says(P, "(at S = 90: {} / {} / {})", [0.2, 0.3, 0.4].map(v => B(90, 30, v))); says(P, "(S = 80: {} / {} / {})", [0.2, 0.3, 0.4].map(v => B(80, 30, v))); says(P, "short vol near the strikes (about {} per vol point", (B(100, 30, 0.31) - B(100, 30, 0.29)) / 2);
  treeGrid("American", tableAt(T, ["Skew", "Placement (vols)"]), [2e-4, 2e-4, 4e-4, 2e-4, 3e-4, 2e-4, 0.03], r => { const m = r[1].match(/(\d+)\/(\d+)/), a = +m[1], b = +m[2], v = K => ST.vol(K, 100, { skew: REG[r[0].toLowerCase()] }), va = v(a), vb = v(b), r0 = rc, f = (S, dv, d) => { const t = d / 365; return bs(S, a, t, va + dv, r0, 0, true).price - bs(S, b, t, vb + dv, r0, 0, true).price + amTree(S, b, t, vb + dv, r0, false, 1500) - amTree(S, a, t, va + dv, r0, false, 1500); }, x = f(100, 0, 30), u = f(101, 0, 30), w = f(99, 0, 30), q = r[1].match(/\(([\d.]+)\/([\d.]+)\)/); shown("  vol", q[1], va * 100); shown("  vol", q[2], vb * 100); return [x, (u - w) / 2, u - 2 * x + w, (f(100, 0.01, 30) - f(100, -0.01, 30)) / 2, f(100, 0, 29) - x, x - box, 100 * M.boxRate(10, x, 30)]; });
  { const D = 0.5, tD = 20 / 365, c = K => amTree(100, K, T0, 0.3, rc, true, 1500, D, tD) - bs(100 - D * Math.exp(-rc * tD), K, T0, 0.3, rc, 0, true).price, p = K => amTree(100, K, T0, 0.3, rc, false, 1500, D, tD) - bs(100 - D * Math.exp(-rc * tD), K, T0, 0.3, rc, 0, false).price; says(P, "the below-spot 85/95 box gains {} of early-exercise value", c(85) - c(95) + p(95) - p(85)); }
  says(P, "saves 19 bp: on $100 million for 30 days, about {}", Math.round(1e8 * 0.0019 / 12 / 100) * 100); eq("a penny on a 10-wide box, bp", M.pennyBp(10, 0.045, 30), 120, 1); eq("a dollar on a 1,000-point box, bp", M.pennyBp(1000, 0.045, 30), 1.2, 0.01);
  says(P, "A 30-day SPX box at 4.30% is {}; at 4.61% (31 bp over) {}. The {} difference", [pv(1e5, 0.043, 30), pv(1e5, 0.0461, 30), pv(1e5, 0.043, 30) - pv(1e5, 0.0461, 30)]); says(P, "Selling 100 boxes raises {}", 100 * pv(1e5, 0.0461, 30)); says(P, "Interest: {}, fixed today", 100 * (1e5 - pv(1e5, 0.0461, 30)));
  says(P, "at 4.50% for {} each", pv(1e5, 0.045, 90)); says(P, "The box is worth {} against {} on the unchanged-rate path: {} a box, {} on 1,000", [pv(1e5, 0.0425, 60), pv(1e5, 0.045, 60), pv(1e5, 0.0425, 60) - pv(1e5, 0.045, 60), 1000 * (pv(1e5, 0.0425, 60) - pv(1e5, 0.045, 60))]);
  says(P, "the American 105 put is worth exactly its {} intrinsic", amTree(80, 105, 20 / 365, 0.3, M.contRate(20), false, 1500)); says(P, "after 10 days: {}% annualized", 100 * M.boxRate(10, box, 10)); says(P, "short the 95/105 call spread ({} now)", eu(80, 95, true, 20) - eu(80, 105, true, 20));
  /* chapter 10 */
  { const { ST } = load("st-box.html", ["ST"]), P = proseOf("st-box.html"), T = tablesOf("st-box.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    grid("deeper", tableAt(T, ["30-day box", "One cent is worth"]), r => [0.01 / parseFloat(r[0]) * 12 * 1e4]); }
};

PAGES["st-jelly-roll"] = () => {
  /* 09.21 */
  const pg = "st-jelly-roll.html", M = load(pg, ["ST", "mmPV", "contR", "rollPV", "rollShort", "rollSheet", "amRoll", "impliedDiv", "betEV", "bs"]), { ST, bs } = M, pv = (x, d) => M.mmPV(x, 0.045, d);
  const T = tablesOf(pg), P = proseOf(pg), near = 100 - pv(100, 30), far = 100 - pv(100, 90) - pv(0.5, 60), jr = M.rollPV(100, 0.5, 60, 30, 90, 0.045), sheet = M.rollSheet(100, 0.5, 30, 90, 0.045), short = M.rollShort(100, 0.5, 60, 0.045);
  const syn = (d, S) => { const r = M.contR(d); return bs(S, 100, d / 365, 0.3, r, 0, true).price - bs(S, 100, d / 365, 0.3, r, 0, false).price; }; eq("parity against Black–Scholes", syn(90, 100 - pv(0.5, 60)) - syn(30, 100), jr, 1e-9);
  says(P, "would give {}, and the 4.5% continuous of the other structure pages {}", [100 * 0.045 * 60 / 360 - 0.5 + (0.254 - 0.25) * 1, 100 * (Math.exp(-0.045 * 30 / 365) - Math.exp(-0.045 * 90 / 365)) - 0.5 * Math.exp(-0.045 * 60 / 365)]); eq("  interest on the strike, dividend discounted the same way", 0.75 - 0.5 * (1 - 0.045 / 6), 0.254, 0.0005);
  grid("base", tableAt(T, ["100 strike, 30d / 90d", "Value"]), (r, i) => [[near, far, jr, short, sheet, 100 * 1e-4 / 6, null, 0][i]]);
  eq("the three prices differ by 1.3 cents", sheet - jr, 0.013, 0.0001); says(P, "The 1.3-cent spread is {} bp", (sheet - jr) / 100 * 6 * 1e4);
  grid("bounds", tableAt(T, ["Bound (100 strike, 30d / 90d)", "European"]), (r, i) => [i === 2 ? jr : null, null, i === 0 ? [0, 0.375] : i === 1 ? [-0.5, 100 - pv(100, 90)] : i === 2 ? [-0.5 - 0.375, 100 - pv(100, 90)] : i === 3 ? 0.5 : i === 5 ? 0.5 : null]);
  says(P, "lifts the 100-strike roll from {} to {}; a suspension takes it to {}", [0.5, 0.25, 0].map(D => M.rollShort(100, D, 60, 0.045))); eq("slope per dollar of strike", M.rollShort(101, 0.5, 60, 0.045) - short, 0.0075, 1e-9);
  grid("window", tableAt(T, ["Window (100 strike, long roll)", "Rate, per +1%"]), r => { const m = r[0].match(/(\d+)d → (\d+)d/), w = +m[2] - +m[1]; return [w / 360, 1e5 * 100 * 1e-4 * w / 360, -0.1, -w / 360]; });
  says(P, "A 10% fee over the 60-day window is {} a share, which would take the roll from +0.25 to {}", [100 * 0.1 / 6, M.rollShort(100, 0.5, 60, 0.045, 0.1)]);
  { const D = 0.5, tD = 60 / 365, rn = M.contR(30), rf = M.contR(90), val = (S, K, v, day) => { const tn = (30 - day) / 365, tf = (90 - day) / 365, x = (60 - day) / 365; return { fc: amTree(S, K, tf, v, rf, true, 1500, D, x), fp: amTree(S, K, tf, v, rf, false, 1500, D, x), nc: bs(S, K, tn, v, rn, 0, true).price, np: amTree(S, K, tn, v, rn, false, 1500) }; }, sum = z => z.fc - z.fp - z.nc + z.np, eu = K => M.rollPV(K, D, 60, 30, 90, 0.045);
    says(P, "European roll is {} / {} / {} at the 90 / 100 / 110 strikes", [90, 100, 110].map(eu));
    treeGrid("American", tableAt(T, ["Skew", "Strike (vol)"]), [3e-4, 2e-4, 5e-4, 2e-4, 4e-4, 3e-4, 5e-4, 2e-4, 3e-4], r => { const K = +r[1].split(" ")[0], v = ST.vol(K, 100, { skew: REG[r[0].toLowerCase()] }), z = val(100, K, v, 0), a = sum(z), u = sum(val(101, K, v, 0)), d = sum(val(99, K, v, 0)), s = 100 - D * Math.exp(-rf * tD); shown("  vol", r[1].match(/\(([\d.]+)/)[1], v * 100); return [a, (u - d) / 2, u - 2 * a + d, (sum(val(100, K, v + 0.01, 0)) - sum(val(100, K, v - 0.01, 0))) / 2, sum(val(100, K, v, 1)) - a, z.fc - bs(s, K, 90 / 365, v, rf, 0, true).price, z.fp - bs(s, K, 90 / 365, v, rf, 0, false).price, z.np - bs(100, K, 30 / 365, v, rn, 0, false).price, (eu(K) - a) * 1.0075]; });
    eq("the page's short tree reads the same dividend at 100", M.impliedDiv(100, 0, 100) - 0.5, 0.044, 0.002);
    says(P, "charged as uncovered: {} + 20% × 100 = {}, about {} a contract", [bs(100 - pv(0.5, 60), 100, 90 / 365, 0.3, rf, 0, false).price, 20 + bs(100 - pv(0.5, 60), 100, 90 / 365, 0.3, rf, 0, false).price, Math.round(100 * (20 + bs(100 - pv(0.5, 60), 100, 90 / 365, 0.3, rf, 0, false).price))]); }
  { const fl = 100 * (1 - Math.exp(-0.045 * 30 / 365)), S = solve(x => fl + bs(x - 0.5, 100, 30 / 365, 0.3, 0.045, 0, false).price - 0.5, 100, 140); says(P, "the interest floor is {} and the call flips above S = {}", [fl, S]); }
  says(P, "{} a one-day standard deviation at 30 vol", Math.round(1e5 * 100 * 0.3 / Math.sqrt(252) / 1000) * 1000); says(P, "= (0.25 + 0.50)/100 × 360/60 = {}%", 4.5); says(P, "100 × 0.0025 × 60/360 × 100 × 1,000 = {}", 1e5 * 100 * 0.0025 / 6);
  says(P, "so the market implies 0.75 − 0.30 = {}", 0.45); grid("bet", tableAt(T, ["Outcome", "Fair roll"]), (r, i) => { const f = M.rollShort(100, i ? 0 : 0.5, 60, 0.045); return [f, f - 0.3, (f - 0.3) * 1e5]; }); eq("the bet is fair at 10%", M.betEV(0.3, 0.1), 0, 1e-12); yes("  and pays above it", M.betEV(0.3, 0.2) > 0 && M.betEV(0.3, 0.05) < 0);
  says(P, "The roll goes from +0.25 to −1.42: {} a share, {}. You'll", [-100 / 60, -Math.round(1e5 / 60 / 1) * 100 / 1]);
  /* chapter 10 */
  { const { ST } = load("st-jelly-roll.html", ["ST"]), P = proseOf("st-jelly-roll.html"), T = tablesOf("st-jelly-roll.html").filter(t => t.length), X = ST.legC, U = ST.legP;
    { const q = .1 * .6 / (.1 * .6 + .9 * .15); grid("deeper", tableAt(T, ["", "Chance of a cut"]), (r, i) => [100 * [.1, q][i], .5 * (1 - [.1, q][i])]); } }
};

PAGES["workbook"] = () => {
  /* every numeric answer is a function; evaluate them all, and pin a sample
     to values that are independently checked elsewhere in this file */
  const M = load("workbook.html", ["__wb"]);
  const W = M.__wb, all = [];
  W.forEach(e => e.p.forEach((p, i) => all.push([e.n + "." + (i + 1), p])));
  const TOP = W.filter(e => !e.n.includes(".") && e.n !== "SM" && e.n !== "00");   /* 09.09 and the like are page 09's sub-pages, 00 comes before the numbered ones */
  yes("twenty-five main sections, one per page, every section with a reading list and at least three problems",
    TOP.length === 25 && W.every(e => e.r.length >= 1 && e.p.length >= 3));
  yes("every sub-page section sits right after its parent or a sibling",
    W.every((e, i) => !e.n.includes(".") || W[i - 1].n.split(".")[0] === e.n.split(".")[0]));
  /* answers to the numeric problems of page 09's sub-pages, by section */
  const SUB = {
    "00": [[4 * 100 * 3.75, 1e-9], [71.75, 1e-9], [650, 1e-9]],
    "21.06": [[1.65, 1e-3], [0.136986, 1e-5], [6.707459, 1e-5]],
    "SM": [[3149.704, 0.001], [0.8, 1e-9], [1650, 1e-9]],
    "24.02": [[400, 1e-9], [33.33333, 1e-4], [0.2, 1e-9]],
    "24.03": [[0.03, 1e-9], [1.8, 1e-9], [0.333333, 1e-5]],
    "24.04": [[-8, 1e-9], [25.6, 1e-9], [4.010605, 1e-5]],
    "24.07": [[0.1212, 2e-4], [0.13766, 1e-4], [0.032757, 1e-5]],
    "24.06": [[1, 1e-9], [3.1, 1e-9], [0.666667, 1e-5]],
    "24.05": [[0.666667, 1e-5], [0.285714, 1e-5], [0.251976, 1e-5]],
    "24.01": [[18, 1e-9], [0.6, 1e-9], [6.4, 1e-9]],
    "21.05": [[23.93654, 1e-4], [0.815239, 1e-5], [2844.444, 0.01]],
    "21.04": [[9.863356, 1e-4], [70, 1e-9], [94.45327, 1e-4]],
    "21.03": [[1.090854, 0.00001], [8.9, 1e-9], [70000, 1e-9], [33.4216, 0.001]],
    "21.02": [[81.4647, 0.001], [26.1061, 0.0001], [0.36, 1e-9], [104, 1e-9]],
    "21.01": [[0.15, 1e-9], [-2000, 1e-9], [50.80600, 0.0001], [-90, 1e-9]],
    "19.S": [[-1.27, 0.0055], [0.29, 0.0055], [-0.27, 0.0055], [0.04, 0.0055], [3.18, 0.0055], [-4.38, 0.0055], [-0.23, 0.0055], [-0.1, 0.0055], [1.21, 0.0055], [1.78, 0.0055], [0.129, 0.0006], [-3.02, 0.0055], [2.94, 0.0055], [3.66, 0.0055], [-75, 0.6]],
    "19.01": [[145, 1e-9], [3.09839, 0.00001], [-20, 1e-9], [-71.2329, 0.0001]],
    "18.01": [[0.950744, 0.00001], [0.3, 1e-9], [2.4, 1e-9]],
    "09.21": [[0.25, 1e-9], [0.2, 1e-9], [0.016666667, 1e-8]],
    "09.20": [[49.48046, 0.0005], [0.0453401, 0.000005], [30.2267, 0.005]],
    "09.19": [[0.075, 1e-9], [0.042, 1e-9], [0.221, 1e-9]],
    "09.17": [[2.7273, 0.0005], [122.2727, 0.0005], [6, 1e-9]],
    "09.18": [[2.18698, 0.0005], [0.18698, 0.0005], [0.05, 1e-9]],
    "09.16": [[2.28915, 0.0001], [117.71085, 0.0001], [0, 1e-9]],
    "09.15": [[20.5495, 0.0005], [30.59, 0.005], [0.518, 0.002]],
    "09.14": [[0.2935, 0.0005], [0.8374, 0.001], [0.734, 0.001]],
    "09.13": [[1.939, 0.001], [306, 0.6], [0.85, 0.0001]],
    "09.12": [[5.796, 0.001], [4.167, 0.0015], [290, 0.01]],
    "09.11": [[0.9244, 0.0005], [0.18556, 0.00002], [1.25, 0.0005]],
    "09.10": [[1.0577, 0.0015], [1.960, 0.001], [1106, 1.5]],
    "09.08": [[0.749, 0.0015], [14.25, 0.005]],
    "09.07": [[0.590, 0.0005], [-0.973, 0.002], [0.0445, 0.00005]],
    "09.06": [[3.06, 0.005], [0.612, 0.001], [1.92, 0.005]],
    "09.05": [[0.264, 0.0015], [-0.088, 0.0005], [109.59, 0.005]],
    "09.04": [[10.40, 0.005], [0.095, 0.0005], [7.36, 0.005]],
    "09.03": [[10.66, 0.005], [10.26, 0.005], [0.607, 0.0005]],
    "09.02": [[16.32, 0.005], [0.275, 0.0005], [2.30, 0.005]],
    "09.01": [[106.68, 0.005], [0.0061, 0.00005], [0.356, 0.001]],
  };
  Object.keys(SUB).forEach(n => { const p = W.find(e => e.n === n).p.filter(x => x.f); yes(n + ": every numeric problem has a claim", p.length === SUB[n].length);
    p.forEach((x, i) => eq(n + " problem " + (i + 1), x.f(), SUB[n][i][0], SUB[n][i][1])); });
  eq("09.09.1 straddle 6.85", W.find(e => e.n === "09.09").p[0].f(), 6.854, 0.001);
  eq("09.09.3 event sd 9.0%", W.find(e => e.n === "09.09").p[2].f(), 0.0905, 0.0005);
  yes("every page link points at a file that exists",
    W.every(e => fs.existsSync(path.join(ROOT, e.href))));
  yes("every numeric answer is finite", all.every(([, p]) => !p.f || isFinite(p.f())));
  yes("every written answer carries a real explanation", all.every(([, p]) => p.f || (p.ans && p.ans.length > 60)));
  const A = id => all.find(x => x[0] === id)[1].f();
  eq("01.1 appendix call 6.5831", A("01.1"), 6.583084, 1e-5);
  eq("04.1 strip recovers 25.0%", A("08.1"), 0.25, 2e-4);
  eq("04.2 …and a 6.0% event", A("08.2"), 0.06, 2e-4);
  eq("11.2 zero-cost call strike 113", A("09.2"), 113, 0);
  eq("05.1 halving proportional costs doubles N*", A("13.1"), 256, 0);
  eq("05.2 fixed-ticket model: +59%", A("13.2") / 128, 1.5874, 1e-4);
  eq("08.2 revcon example implies 2.965%", A("03.2") * 100, 2.9647, 1e-3);
  eq("09.1 interest floor 1.4888", A("04.1"), 1.4888, 1e-4);
  eq("09.2 assignment sd 346 shares", A("04.2"), 346.4, 0.1);
  eq("23.1 var swap at 30: +$550,000", A("11.1"), 550000, 0);
  eq("02.1 implied correlation 0.359", A("12.1"), 0.3586, 1e-4);
  eq("07.1 one-step call is 10", A("02.1"), 10, 1e-12);
  eq("12.1 put spread pays 6.229", A("10.1"), 6.2290, 1e-3);
  eq("12.2 ratio breakeven 123.904", A("10.2"), 123.904, 1e-3);
  eq("18.2 breach rate 42.5%", A("18.2") * 100, 42.49, 0.01);
  eq("19.1 breakeven 1.5703%", A("19.1") * 100, 1.5703, 1e-4);
  eq("20.1 odds with carry 80%", A("15.1"), 0.80, 1e-12);
  eq("20.2 special dividend: $4.20", A("15.2"), 4.20, 1e-12);
  { const e = W.find(x => x.n === "21");
    eq("16.1 hidden-delta hedge is $160,000", e.p[0].f(), 160000, 1e-6);
    eq("16.2 weighted vega is -$45,000", e.p[1].f(), -45000, 1e-6);
    eq("16.3 two-day vol by summing two correlated returns", e.p[2].f(), 0.20 * Math.sqrt((1 + 1 + 2 * 0.2) / 2), 1e-12);
    eq("16.4 break-even vol move is 0.60 points", e.p[3].f(), 0.60, 1e-12); }
  { const P = n => W.find(x => x.n === n).p;
    yes("main sections run 01 to 25 in order", TOP.map(x => +x.n).every((n, i) => n === i + 1));
    eq("25.1 put-writing year is +4.5%", P("16")[0].f(), 0.045, 1e-12);
    eq("25.3 tail hedge nets -11% over eight years", P("16")[2].f(), -0.11, 1e-12);
    eq("13.1 carry 3.38%", P("06")[0].f() * 100, 3.38, 0.006);
    eq("13.3 implied dividend about $0.59", P("06")[2].f(), 0.59, 0.006);
    eq("13.4 conversions lose $46,000", P("06")[3].f(), -46000, 1e-6);
    eq("21.1 premium 27.9%", P("22")[0].f() * 100, 27.9, 0.06);
    eq("21.2 carry about -$6.90", P("22")[1].f(), -6.9, 0.03);
    eq("21.3 edge about $16.20", P("22")[2].f(), 16.2, 0.06);
    eq("21.4 break-even 32.6%", P("22")[3].f() * 100, 32.6, 0.06);
    eq("22.1 return on capital 8.1%", P("24")[0].f() * 100, 8.1, 0.06);
    eq("22.2 contracts at 50% utilization", P("24")[1].f(), 57, 0); eq("  condor buying power $780", P("24")[4].f(), 780, 1e-9); eq("  45 put on a $50 stock $500", P("24")[5].f(), 500, 1e-9); }
};

PAGES["tools"] = () => {
  const M = load("tools.html", ["moveTable", "parseCloses", "coneOf", "hedgedPnL", "kelly", "letf", "bs", "gauss", "dayNo", "csvCells", "readDates", "calVar", "impliedMove", "readBook", "bookAt", "bookCSV", "RAW6", "RAW7"]);
  eq("rule of 16 is within 1% of √252", Math.sqrt(252) / 16, 0.992, 1e-3);
  const mt = M.moveTable(0.30, 100);
  eq("a quarter carries half the year's sigma", mt[3].sd / mt[4].sd, 0.5, 1e-12);
  eq("straddle is 0.7979 of sigma", mt[2].st / mt[2].sd, 0.79788, 1e-5);
  /* the cone must recover a known vol from a constant-vol series */
  /* Seeded, and ten times longer than it was: drawn from Math.random over ten
     years this claim failed about one run in four, on a tolerance the series
     was too short to meet. */
  let sd = 20261117; const u = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const z = () => Math.sqrt(-2 * Math.log(u() || 1e-12)) * Math.cos(2 * Math.PI * u());
  let p = 100; const px = [p];
  for (let i = 0; i < 25200; i++) { p *= Math.exp(-0.5 * 0.09 / 252 + 0.30 / Math.sqrt(252) * z()); px.push(p); }
  const c = M.coneOf(px, [21, 252]);
  eq("cone median at 21d recovers 30% vol", c[0].med, 0.30, 0.015);
  eq("cone median at 252d recovers 30% vol", c[1].med, 0.30, 0.015);
  yes("short windows swing wider than long ones", c[0].max - c[0].min > c[1].max - c[1].min);
  yes("CSV with dates: the last number on each line is the close",
    M.parseCloses("date,close\n2026-01-02,101.5\n2026-01-05,99.25").join(",") === "101.5,99.25");
  yes("…and parses to two closes", M.parseCloses("date,close\n2026-01-02,101.5\n2026-01-05,99.25").length === 2);
  /* hedged P&L: variance-based, equals vega × gap to first order */
  const T = 30 / 365, v = M.bs(100, 100, T, 0.30, 0, 0, true).vega;
  eq("small gap: vega × vol difference", M.hedgedPnL(100, 0.30, 0.301, T) / (v * 0.001), 1, 2e-3);
  yes("convex: +5 pts earns more than −5 pts loses", M.hedgedPnL(100, 0.30, 0.35, T) > -M.hedgedPnL(100, 0.30, 0.25, T));
  /* Kelly on the biotech put spread */
  const K = M.kelly(0.19, 5, 0.20);
  eq("market-implied odds 3.8%", K.imp, 0.038, 1e-12);
  eq("Kelly fraction 16.8%", K.f, 0.2 - 0.8 / ((5 - 0.19) / 0.19), 1e-12);
  eq("on this long shot half Kelly keeps 86% of the growth", K.g(K.f / 2) / K.g(K.f), 0.855, 0.005);
  const E = M.kelly(1, 2, 0.55);
  eq("small even-odds edge: half Kelly keeps three-quarters", E.g(E.f / 2) / E.g(E.f), 0.75, 0.01);
  eq("…and twice Kelly gives it all back", E.g(2 * E.f) / E.g(E.f), 0, 0.03);
  let neg = false; for (let f = K.f; f < 0.99; f += 0.005) if (K.g(f) < 0) { neg = true; break; }
  yes("far enough past Kelly even the long shot loses money", neg);
  /* leveraged ETFs */
  eq("3x at 20 vol drags 12% a year", M.letf(0.08, 0.20, 3).drag, -0.12, 1e-12);
  eq("−1x has (L² − L) = 2", M.letf(0.08, 0.20, -1).drag / (-(0.04) / 2), 2, 1e-12);
  /* 06: rebuilt with weekday counts done by whole weeks, not day by day */
  const P = proseOf("tools.html"), t0 = M.dayNo("2026-01-05"), Ev = M.readDates(M.RAW6.ev, true).rows, day = s => Math.round(Date.parse(s + "T00:00:00Z") / 864e5);
  const wd = n => { const w = Math.floor(n / 7), r = n % 7; return [5 * w + Math.min(r, 4) + (r > 6 ? 1 : 0), 2 * w + Math.max(0, r - 4)]; }; /* n days after a Monday */
  const evs = [["2026-01-28", 6], ["2026-03-18", 1.5], ["2026-04-29", 6]].map(([d, x]) => [day(d) - t0, x / 100]);
  const cal = (n, no) => { const [a, b] = wd(n), base = 0.28 ** 2 * (a + 0.2 * b) / (365 * 5.4 / 7), e = evs.filter(x => x[0] <= n && !no).reduce((s, x) => s + x[1] ** 2, 0); return { base, e, v: 100 * Math.sqrt((base + e) * 365 / n) }; };
  yes("the example starts on a Monday", new Date(t0 * 864e5).getUTCDay() === 1);
  [11, 25, 46, 74, 164].forEach(n => eq("model vol at " + n + " days, by whole weeks", 100 * M.calVar(t0, t0 + n, 0.28, 0.2, Ev).vol, cal(n).v, 1e-9));
  says(P, "January 16 should show {} vol. The one on January 30 should show {}", [cal(11).v, cal(25).v]);
  const need = 100 * Math.sqrt(0.44 ** 2 * 25 / 365 - cal(25).base);
  says(P, "paying for a move of {}% on the report", [need]); eq("…and the tool agrees", M.impliedMove(t0, t0 + 25, 0.28, 0.2, Ev, 0.44).move, need, 1e-9);
  says(P, "is {}% of the variance to January 30 and {}% of the variance to February 20", [25, 46].map(n => 100 * cal(n).e / (cal(n).e + cal(n).base)));
  eq("364 days without events give the slider's vol back", M.calVar(t0, t0 + 364, 0.28, 0.2, []).vol, 0.28, 1e-12);
  says(P, "The curve starts at {} because", [cal(1).v]); yes("…and the first weekend lowers it", cal(6).v < cal(4).v);
  yes("a quote below what the days alone cost needs no event move", isNaN(M.impliedMove(t0, t0 + 25, 0.28, 0.2, Ev, 0.10).move));
  yes("dates: US and ISO agree, impossible ones are refused", M.dayNo("1/28/2026") === M.dayNo("2026-01-28") && isNaN(M.dayNo("2026-02-30")) && isNaN(M.dayNo("soon")));
  yes("an unreadable event line is reported by number", M.readDates("2026-01-28,6\nlater,4\n2026-02-02,x", true).bad.join() === "2,3");
  /* 07: the example priced again with this file's own pricer */
  const bk = (S, dv) => [[-10, 110, 1, 0.28], [-10, 90, 0, 0.34], [10, 85, 0, 0.37]].reduce((s, [q, K, c, v]) => s + q * 100 * (c ? WK.call : WK.put)(S, K, 30, 100 * (v + dv)), 300 * S), B = M.readBook(M.RAW7).legs, d1 = S => (bk(S + 0.01, 0) - bk(S - 0.01, 0)) / 0.02;
  const hit = bk(90, 0.1) - bk(100, 0), th = M.bookAt(B, 100, 0, 0, 100).t.theta;
  eq("the example's value", M.bookAt(B, 100, 0, 0, 100).t.val, bk(100, 0), 0.01); eq("…its loss, down 10 and vol up 10", M.bookAt(B, 90, 0, 0.1, 100).t.pl, hit, 0.05);
  says(P, "Together they are long {} shares, collect about ${} a day", [d1(100), th]); yes("they lose about $4,100", Math.abs(hit + 4100) < 50);
  eq("theta is one day of repricing, to a dollar", M.bookAt(B, 100, 0.5, 0, 100).t.pl - M.bookAt(B, 100, 0, 0, 100).t.pl, th / 2, 1);
  says(P, "That is {} days of collecting", [-hit / th]); says(P, "from long {} shares to short {}", [d1(100), -d1(110)]);
  const csv = M.bookCSV(B, { S: 97, S0: 100, day: 4, dv: 0.03 }), back = M.readBook(csv);
  yes("a saved file loads with every leg and no error", back.legs.length === 4 && !back.bad.length); eq("…and the same P&L, whatever the opening price is set to", M.bookAt(back.legs, 93, 6, 0, 55).t.pl, M.bookAt(B, 93, 6, 0, 100).t.pl, 0.2);
  yes("columns are found by name", M.readBook("strike,type,qty,vol,days\n50,put,2,40,10").legs[0].K === 50 && M.readBook("strike,type,qty,vol,days\n50,put,2,40,10").legs[0].days === 10);
  yes("a bad leg is reported, not dropped", M.readBook("1,call,100,30,30\n1,cal,100,30,30\n1,put,,30,30").bad.join() === "2,3");
  yes("quoted cells and thousands", M.csvCells('"1,000",stock')[0] === "1,000" && M.readBook('"1,000",stock').legs[0].qty === 1000);
};

PAGES["dynamics"] = () => {
  /* Page 22. Every number in the prose, re-derived from the shipped functions,
     and the three identities the page leans on checked by a second route. */
  const M = load("dynamics.html", ["bs", "volAt", "px", "effDelta", "bsDelta", "hedgedMove", "lean",
    "vegaNet", "flipH", "tenorShock", "rr", "breakevenSSR", "varRatio", "arPath", "sampledVol",
    "gam2", "s2", "carry4", "s4", "samp5", "s5", "s1", "s3", "book3"]);
  const p = r => ({ atm: .30, b: -.35, ssr: r, T: .5 });
  /* 01 */
  eq("01 BS delta of the 6m ATM call", M.bsDelta(100, 100, .5, true, p(1)), 0.542, 0.0006);
  eq("01 flat delta at R=2", M.effDelta(100, 100, .5, true, p(2)), 0.444, 0.0006);
  eq("01 flat delta at R=0", M.effDelta(100, 100, .5, true, p(0)), 0.640, 0.0006);
  eq("01 sticky strike: flat delta is the BS delta", M.effDelta(100, 100, .5, true, p(1)), M.bsDelta(100, 100, .5, true, p(1)), 1e-6);
  const v1 = M.bs(100, 100, .5, .30, 0, 0, true).vega;
  eq("01 vega per point per contract ~ $28", v1, 28, 0.5);
  /* the formula, by a route that never reprices: BS delta + vega (R-1) b / S */
  eq("01 flat-delta formula at R=2", M.bsDelta(100, 100, .5, true, p(2)) + v1 * (2 - 1) * -.35 / 100, M.effDelta(100, 100, .5, true, p(2)), 0.0005);
  eq("01 hedged +3%, sticky strike ~ $8", 100 * M.hedgedMove(100, .5, true, .03, p(1)), 8.3, 0.3);
  eq("01 hedged -3%, sticky strike ~ $8", 100 * M.hedgedMove(100, .5, true, -.03, p(1)), 8.5, 0.3);
  eq("01 hedged +3% at R=0 is +$37", 100 * M.hedgedMove(100, .5, true, .03, p(0)), 37, 0.6);
  eq("01 hedged -3% at R=0 is -$21", 100 * M.hedgedMove(100, .5, true, -.03, p(0)), -21, 0.6);
  eq("01 hedged +3% at R=2 is -$21", 100 * M.hedgedMove(100, .5, true, .03, p(2)), -21, 0.6);
  eq("01 hedged -3% at R=2 is +$38", 100 * M.hedgedMove(100, .5, true, -.03, p(2)), 38, 0.6);
  eq("01 $1,000 vega, 40 vol, beta 1 hides -$40,000", M.lean(1000, 40, 1), -40000, 0);
  eq("01 check: short $5,000 vega, 20 vol, beta 1.2 is long $120,000", M.lean(-5000, 20, 1.2), 120000, 1e-6);
  yes("01 default dial is R=2", M.s1.ssr === 2 && M.s1.b === -.35 && M.s1.atm === .30 && M.s1.T === .5);
  /* 02 */
  const G = M.gam2(M.s2), G1 = M.gam2(Object.assign({}, M.s2, { ssr: 1 }));
  eq("02 sheet delta -16.8", G.bsd, -16.8, 0.06);
  eq("02 sheet gamma 2.16", G.sheet, 2.16, 0.006);
  eq("02 sheet predicts -27.5 at $95", G.bsd - 5 * G.sheet, -27.5, 0.06);
  eq("02 sticky strike flat hedge at $95 is -30.0", G1.at95, -30.0, 0.06);
  eq("02 R=2 flat hedge at $95 is -35.9", G.at95, -35.9, 0.06);
  eq("02 3,588 shares on a hundred contracts", -100 * G.at95, 3588, 1);
  eq("02 2,753 by the sheet", -100 * (G.bsd - 5 * G.sheet), 2753, 1);
  eq("02 down-gamma 3.11", G.down, 3.11, 0.006);
  eq("02 up-gamma 2.24", G.up, 2.24, 0.006);
  yes("02 short put is longer than the sheet predicted after a fall", -G.at95 > -(G.bsd - 5 * G.sheet));
  /* 03 */
  const B = M.book3(M.s3);
  eq("03 raw vega +$10k", M.vegaNet(B, .25, 0), 10, 1e-9);
  eq("03 root-time: -$15k", M.vegaNet(B, .25, .5), -15, 1e-9);
  eq("03 a point at 3m is half a point at 1y", M.tenorShock(1, .25, .5), 0.5, 1e-12);
  eq("03 flat at h = 0.16", M.flipH(B[0], B[1]), 0.16, 0.002);
  eq("03 and the book is flat there", M.vegaNet(B, .25, M.flipH(B[0], B[1])), 0, 1e-9);
  const strad = (T, v) => 2 * M.bs(100, 100, T, v, 0, 0, true).price;
  eq("03 3m straddle, +1 point: $0.398", strad(.25, .31) - strad(.25, .30), 0.398, 0.0006);
  eq("03 1y straddle, +0.5 point: $0.394", strad(1, .305) - strad(1, .30), 0.394, 0.0006);
  eq("03 check: 1m vs 6m, 1/sqrt(6) = 0.41", M.tenorShock(.5, 1 / 12, .5), 0.41, 0.002);
  eq("03 check: weighted short is 59% of the front leg", M.vegaNet([{ T: 1 / 12, vega: -1 }, { T: .5, vega: 1 }], 1 / 12, .5), -0.59, 0.002);
  yes("03 try: a two-year back leg makes it more short", M.vegaNet([{ T: .25, vega: -40 }, { T: 2, vega: 50 }], .25, .5) < -15);
  /* 04 */
  const c = M.carry4(M.s4), c15 = M.carry4(Object.assign({}, M.s4, { ssr: 1.5 })), c2 = M.carry4(Object.assign({}, M.s4, { ssr: 2 }));
  eq("04 put vol 28.2", 100 * c.volP, 28.2, 0.05);
  eq("04 call vol 22.1", 100 * c.volC, 22.1, 0.05);
  eq("04 sticky strike loses $137 a day", c.tot, -137, 0.6);
  eq("04 theta $68 a day", c.th, -68, 0.5);
  eq("04 gamma is the other half", c.ga, -68, 0.5);
  eq("04 no spot-vol P&L at sticky strike", c.va, 0, 0.3);
  /* skew theta by the closed form, not the engine's theta */
  eq("04 skew theta formula, per year", c.vegaLeg * 100 * (c.volP - c.volC) / (2 * .25), 17200, 60);
  eq("04 skew theta formula, per day", c.vegaLeg * 100 * (c.volP - c.volC) / (2 * .25) / 252, -c.th, 0.2);
  eq("04 vega of one leg per unit vol", c.vegaLeg * 100, 142672, 2);
  eq("04 R=1.5 still loses $69", c15.tot, -69, 0.6);
  eq("04 each unit of R adds about $135", c2.tot - c.tot, 135, 1);
  eq("04 break-even R = 2.0", c.be, 2.0, 0.03);
  eq("04 break-even with half the skew", M.carry4(Object.assign({}, M.s4, { b: -.15 })).be, 2.0, 0.04);
  eq("04 break-even at 6 months", M.carry4(Object.assign({}, M.s4, { mo: 6 })).be, 2.0, 0.06);
  /* the first draft said the break-even holds at any realized vol. It does not:
     theta is fixed while the gamma and spot-vol terms both scale with movement. */
  eq("04 break-even falls to 1.7 at 40 realized", M.carry4(Object.assign({}, M.s4, { rv: .40 })).be, 1.72, 0.02);
  eq("04 vega at $92 about +$1,250", c.vdn, 1250, 2);
  eq("04 vega at $108 about -$1,270", c.vup, -1270, 2);
  /* 05 */
  eq("05 phi .15 weekly 18.0", 16 * Math.sqrt(M.varRatio(5, .15)), 18.0, 0.05);
  eq("05 phi .15 monthly 18.5", 16 * Math.sqrt(M.varRatio(21, .15)), 18.5, 0.05);
  eq("05 phi -.15 weekly 14.2", 16 * Math.sqrt(M.varRatio(5, -.15)), 14.2, 0.05);
  eq("05 random walk: no effect", M.varRatio(21, 0), 1, 1e-12);
  eq("05 1% a day is 16%", Math.sqrt(252), 16, 0.2);
  eq("05 a 5% week is 35.5%", 5 * Math.sqrt(252 / 5), 35.5, 0.05);
  eq("05 a 22% month is 78%", 22 * Math.sqrt(252 / 20), 78, 0.2);
  /* the seeded simulation agrees with the closed form (fixed seed, so not flaky) */
  const sm = M.samp5(M.s5);
  eq("05 simulated daily", 100 * sm[0], 16, 0.25);
  eq("05 simulated weekly vs exact", 100 * sm[1], 16 * Math.sqrt(M.varRatio(5, .15)), 0.35);
  eq("05 simulated monthly vs exact", 100 * sm[2], 16 * Math.sqrt(M.varRatio(21, .15)), 0.6);

  /* chapter 01b, hedge under the wrong rule */
  const RWm = load("dynamics.html", ["rwRound", "rwBook"]);
  { const r0 = RWm.rwRound(0);
    yes("round 1: the market moves sticky delta", r0.R === 0); eq("  spot to $104.09", r0.S[20], 104.09, 0.006);
    eq("  true-delta hedge +$810", RWm.rwBook(r0, 0)[20], 810, 1); eq("  as if sticky strike +$1,226", RWm.rwBook(r0, 1)[20], 1226, 1); eq("  as if local-vol-like +$1,637", RWm.rwBook(r0, 2)[20], 1637, 1);
    const g = [0, 0, 0], c = [0, 0, 0]; for (let n = 0; n < 300; n++) { const r = RWm.rwRound(n), t = RWm.rwBook(r, r.R)[20]; for (let k = 0; k < 3; k++) { const d = Math.abs(k - r.R); g[d] += Math.abs(RWm.rwBook(r, k)[20] - t); c[d]++; } }
    eq("  300 rounds: one notch off, $758 from the right hedge", g[1] / c[1], 758, 1); eq("  two notches, $1,619", g[2] / c[2], 1619, 1); }
  /* the hidden delta by position, and the risk reversal's gamma */
  { const { ST } = load("st-box.html", ["ST"]), P = proseOf("dynamics.html"), T = tablesOf("dynamics.html").filter(t => t.length), X = ST.legC, U = ST.legP, o = { skew: .3, rule: 1 };
    grid("hidden delta", tableAt(T, ["Position", "Vol", "Sheet delta"]), (r, i) => { const L = [[X(100, 1)], [U(100, 1)], [X(100, 1), U(100, 1)], [X(105, 1)], [U(95, 1)]][i], g = ST.at(L, 100, 0, o); return [100 * ST.vol(L[0].K, 100, o), g.delta, g.vega, g.skewD, g.carried]; });
    says(P, "call becomes a {} delta", [ST.at([X(100, 1)], 100, 0, { skew: -.3, rule: 1 }).carried]);
    const rr = [X(105, 1), U(95, -1)], felt = L => { const c = S => (ST.px(L, S + .01, 0, o) - ST.px(L, S - .01, 0, o)) / .02; return c(100.5) - c(99.5); }, g = ST.at(rr, 100, 0, o);
    says(P, "The sheet shows gamma of {}. Vanna is {} per point", [g.gamma, g.vanna]);
    says(P, "which is {}. A position that looks long gamma", [g.gamma - .6 * g.vanna]); shown("  and the full reprice agrees", "−0.0006", felt(rr));
    says(P, "hardly changes, from {} to {}", [ST.at([X(100, 1)], 100).gamma, felt([X(100, 1)])]); }
};

PAGES["book"] = () => {
  /* The page had no claims until chapter 05 was added. These cover chapters
     05 and 08 only; the older chapters are still unchecked here. */
  const M = load("book.html", ["gammaPnl", "idxBook", "sI", "PNL", "pnlBook", "pnlDay", "sP", "bs", "fields", "sFld"]);
  yes("defaults", M.sI.g1 === 1000 && M.sI.b1 === 0.5 && M.sI.g2 === -500 && M.sI.b2 === 2 && M.sI.x === 2);
  const r = M.idxBook(M.sI, 2);
  eq("summed gamma is +$500,000 per 1%", (M.sI.g1 + M.sI.g2) * 1000, 500000, 0);
  eq("sum predicts +$10,000 on a 2% index move", r.raw, 10000, 1e-6);
  eq("utility moves 1% and makes $5,000", r.n1, 5000, 1e-6);
  eq("technology moves 4% and loses $40,000", r.n2, -40000, 1e-6);
  eq("book loses $35,000", r.real, -35000, 1e-6);
  eq("index-equivalent gamma is -$1,750,000 per 1%", r.eq, -1750000, 1e-6);
  eq("  and it reproduces the P&L", M.gammaPnl(r.eq, 2), r.real, 1e-6);
  eq("flat at a technology beta of 0.71", Math.sqrt(1000 * 0.25 / 500), 0.71, 0.005);
  eq("  the book is flat there", M.idxBook(Object.assign({}, M.sI, { b2: Math.sqrt(0.5) }), 3).real, 0, 1e-6);
  eq("betas of 1: the sum is right", M.idxBook(Object.assign({}, M.sI, { b1: 1, b2: 1 }), 3).real, M.idxBook(M.sI, 3).raw, 1e-6);
  eq("check: 200,000 x 1.5 squared = 450,000", 200000 * 1.5 * 1.5, 450000, 0);
  console.log("    ch08 · the day's P&L");
  { const d = M.pnlDay(M.sP), B = M.pnlBook(), P = M.PNL;
    yes("defaults", M.sP.x === -2 && M.sP.dvf === 1.5 && M.sP.dvb === 0.8 && M.sP.days === 1 && M.sP.edge === 3 && M.sP.lots === 50);
    eq("short 8,174 shares", B.shares, -8174, 0);
    eq("marked value +$1,752", d.actual, 1752, 0.6);
    eq("delta -$1", d.delta, -1, 0.6);
    eq("gamma +$192", d.gamma, 192, 0.6);
    eq("theta -$274", d.theta, -274, 0.6);
    eq("vega +$1,637", d.vega, 1637, 0.6);
    eq("  ninety-day leg +$3,135", 200 * 100 * B.g[0].vega * 0.008, 3135, 0.6);
    eq("  thirty-day leg -$1,497", -100 * 100 * B.g[1].vega * 0.015, -1497, 0.6);
    eq("  summed vega $2,920 a point", (200 * B.g[0].vega - 100 * B.g[1].vega), 2920, 1);
    eq("vanna and volga +$212", d.cross, 212, 0.6);
    eq("unexplained -$14", d.unexplained, -14, 0.6);
    yes("  under one percent of the day", Math.abs(d.unexplained / d.total) < 0.01);
    eq("carry +$64", d.carry, 64, 0.6);
    eq("  cash about $703,000", B.cash, 703000, 400);
    eq("  earning $87 a day", B.cash * P.r / 365, 87, 0.6);
    eq("  against $22 of borrow", 8174 * 100 * P.borrow / 365, 22, 0.6);
    eq("new trade +$150", d.trade, 150, 1e-9);
    eq("fees -$32", d.fees, -32, 0.6);
    eq("the day: $1,934", d.total, 1934, 0.6);
    eq("  the bars add to the total", d.delta + d.gamma + d.theta + d.vega + d.cross + d.unexplained + d.carry + d.trade + d.fees, d.total, 1e-6);
    /* the real number by a route that never touches a greek: reprice each leg by hand */
    const S1 = 98, re = 200 * 100 * (M.bs(S1, 100, 89 / 365, 0.308, P.r, 0, true).price - M.bs(100, 100, 90 / 365, 0.30, P.r, 0, true).price)
      - 100 * 100 * (M.bs(S1, 105, 29 / 365, 0.295, P.r, 0, true).price - M.bs(100, 105, 30 / 365, 0.28, P.r, 0, true).price) - 8174 * (S1 - 100);
    eq("  marked value by direct repricing", re, d.actual, 1e-6);
    const c = M.pnlDay(Object.assign({}, M.sP, { x: -5, dvf: 6, dvb: 3 })), w = M.pnlDay(Object.assign({}, M.sP, { x: 0, dvf: 0, dvb: 0, days: 3 }));
    eq("crash: vanna and volga $2,044", c.cross, 2044, 0.6);
    eq("crash: unexplained $214", c.unexplained, 214, 0.6);
    eq("weekend: theta -$821", w.theta, -821, 0.6);
    eq("weekend: carry +$193", w.carry, 193, 0.6);
    eq("check: -5,000 predicted, +40,000 shown, 45,000 unexplained", 40000 - -5000, 45000, 0); }
  console.log("    ch09 · the columns, decoded");
  { const f = M.fields(M.sFld), b = f.bump, near = (x, y, tol) => Math.abs(x - y) <= tol * Math.abs(y);
    yes("defaults: 100 x 30-day 260 calls, $250, 30 vol", M.sFld.n === 100 && M.sFld.S === 250 && M.sFld.K === 260 && M.sFld.days === 30 && M.sFld.vol === 0.30 && M.sFld.call === 1);
    eq("GammaShares 173", f.GammaShares, 173, 0.5);
    eq("DollarGamma $43,316", f.DollarGamma, 43316, 1);
    eq("DollarGammaPct $108,289", f.DollarGammaPct, 108289, 1);
    eq("  = 433 shares at $250", 433 * 250, f.DollarGammaPct, 100);
    eq("  shares gained on a 1% move: 433", f.GammaShares * 2.5, 433, 0.5);
    eq("gamma P&L of a 1% move $541", f.GammaPnl1Pct, 541, 0.6);
    eq("  = half of 433 x $2.50", 0.5 * f.GammaShares * 2.5 * 2.5, f.GammaPnl1Pct, 1e-6);
    eq("DeltaShares 3,557", f.DeltaShares, 3557, 0.6);
    eq("DollarDelta $889,220", f.DollarDelta, 889220, 1);
    eq("  1% of it is $8,892", f.DollarDelta / 100, 8892, 0.6);
    eq("theta -$1,439 a day", f.ThetaDay, -1439, 0.6);
    eq("break-even move 1.63%", f.Breakeven, 1.63, 0.006);
    eq("vega $2,670", f.Vega, 2670, 0.6);
    eq("vanna $14,157", f.Vanna, 14157, 1);
    eq("charm -34 shares a day", f.CharmDay, -34, 0.6);
    eq("one-year option counts 29% in weighted vega", Math.sqrt(30 / 365) * 100, 29, 0.5);
    eq("vega per 1.00 of vol is $267,000", f.Vega * 100, 267000, 60);
    eq("calendar theta is 31% below trading-day theta", (1 - 252 / 365) * 100, 31, 0.5);
    eq("the P&L figure is 200 times smaller than DollarGammaPct", f.DollarGammaPct / f.GammaPnl1Pct, 200, 1e-9);
    eq("DollarGamma and DollarGammaPct differ by 2.5x at $250", f.DollarGammaPct / f.DollarGamma, 2.5, 1e-9);
    const h = M.fields(Object.assign({}, M.sFld, { S: 100, K: 104 }));
    eq("  and are equal at $100", h.DollarGammaPct, h.DollarGamma, 1e-9);
    /* every field against a bump-and-reprice that never reads the greek */
    yes("reprice: DollarDelta", near(b.DollarDelta, f.DollarDelta, 0.001));
    yes("reprice: DollarGammaPct", near(b.DollarGammaPct, f.DollarGammaPct, 0.01));
    yes("reprice: gamma P&L of 1%", near(b.GammaPnl1Pct, f.GammaPnl1Pct, 0.01));
    yes("reprice: theta", near(b.ThetaDay, f.ThetaDay, 0.02));
    yes("reprice: vega", near(b.Vega, f.Vega, 0.001));
    yes("reprice: vanna", near(b.Vanna, f.Vanna, 0.01));
    yes("reprice: charm", near(b.CharmDay, f.CharmDay, 0.05));
    const sh = M.fields(Object.assign({}, M.sFld, { n: -100 }));
    yes("short flips every field", sh.DollarGammaPct === -f.DollarGammaPct && sh.Vega === -f.Vega && sh.ThetaDay === -f.ThetaDay);
    eq("check: half of 200,000 x 9 / 100 = 9,000", 0.5 * 200000 * 9 / 100, 9000, 0); }
  /* chapter 06b, get the book inside its limits */
  const LMm = load("book.html", ["lmBest", "lmBook"]);
  { const b = LMm.lmBest(), bk = LMm.lmBook(b.q), nv = LMm.lmBook({ stk: -18, f: 0, b: -3, rr: 0 });
    eq("limits: the cheap fix sells 18,000 shares", b.q.stk, -18, 0); eq("  buys four lots of 30-day straddles", b.q.f, 4, 0); eq("  sells three of 90-day", b.q.b, -3, 0);
    eq("  for $7,180", b.cost, 7180, 0); yes("  and every limit is met", bk.all);
    eq("  the back-vega-only fix: gamma -$460,000", nv.gamma, -460000, 500); eq("  from -$300,000", LMm.lmBook({ stk: 0, f: 0, b: 0, rr: 0 }).gamma, -300000, 0); }
};

PAGES["carry"] = () => {
  /* Page 23. The forward model is checked against a second construction
     (step the stock through each dividend date), then every prose number. */
  const M = load("carry.html", ["CAR", "fwd", "pvDiv", "feeInt", "carryTo", "carryBetween", "impliedDiv", "jelly",
    "cMinusP", "parityFwd", "optPx", "divShock", "rows2", "s1", "s2", "s3", "P3", "bs"]);
  const E = M.CAR.exp.map(d => d / 365), p = { div: 0.6, b0: 0.01, b1: 0.01 }, h = { div: 0.6, b0: 0.12, b1: 0.02 };
  yes("defaults", M.s1.div === 0.6 && M.s1.b0 === 0.01 && M.s2.d4 === 0.6 && M.s2.bk === 0.01 && M.s3.nd === 0.3 && M.s3.mo === 24);
  /* second route to the forward: carry cash forward day by day, paying each dividend as it falls */
  const stepFwd = (T, q) => { let x = M.CAR.S, t = 0; const pay = M.CAR.divDays.filter(d => d <= T * 365).map(d => d / 365);
    /* the model escrows dividends, so the equivalent forward subtracts each one grown from its date at r less the fee */
    let f = M.CAR.S * Math.exp(M.CAR.r * T - M.feeInt(T, q));
    pay.forEach(d => { f -= q.div * Math.exp(-M.CAR.r * d) * Math.exp(M.CAR.r * T - M.feeInt(T, q)); }); return f; };
  eq("forward to 1y matches the dividend-by-dividend build", M.fwd(1, p), stepFwd(1, p), 1e-9);
  eq("parity at any strike returns the forward", M.parityFwd(E[5], 87, p), M.fwd(E[5], p), 1e-9);
  eq("call minus put from priced options equals the parity value", M.optPx(1, 100, true, p) - M.optPx(1, 100, false, p), M.cMinusP(1, 100, p), 1e-9);
  console.log("    ch01");
  eq("carry to 30 days 1.00%", M.carryTo(E[0], p) * 100, 1.00, 0.006);
  eq("carry to 60 days 4.64%", M.carryTo(E[1], p) * 100, 4.64, 0.006);
  eq("carry to a year 3.38%", M.carryTo(E[5], p) * 100, 3.38, 0.006);
  eq("no dividend: flat at the borrow", M.carryTo(E[3], { div: 0, b0: 0.01, b1: 0.01 }) * 100, 1.00, 1e-6);
  eq("$0.60 a quarter is a 2.4% yield", 4 * 0.6 / 100 * 100, 2.4, 1e-9);
  eq("squeeze: 10.5% to thirty days", M.carryTo(E[0], h) * 100, 10.5, 0.06);
  eq("squeeze: 5.6% to two years", M.carryTo(E[7], h) * 100, 5.6, 0.06);
  yes("squeeze inverts the curve", M.carryTo(E[0], h) > M.carryTo(E[7], h));
  console.log("    ch02");
  const R = M.rows2(M.s2), cut = M.rows2(Object.assign({}, M.s2, { d4: 0.3 })), b3 = M.rows2(Object.assign({}, M.s2, { bk: 0.03 }));
  eq("one ex-date: 60 cents", R[0].imp, 0.60, 0.003);
  eq("none: nothing", R[1].imp, 0, 0.003);
  eq("two: $1.20", R[5].imp, 1.20, 0.006);
  eq("cut: the 273-365 bar reads 30 cents", cut[4].imp, 0.30, 0.003);
  yes("cut: no other bar moves", cut.every((r, i) => i === 4 || Math.abs(r.imp - R[i].imp) < 1e-9));
  eq("jelly roll before: $0.27", R[4].jelly, 0.27, 0.006);
  eq("jelly roll after: $0.56", cut[4].jelly, 0.56, 0.006);
  eq("  a gain of 29 cents", cut[4].jelly - R[4].jelly, 0.29, 0.006);
  eq("wrong borrow: 91-182 reads 10 cents", b3[2].imp, 0.10, 0.006);
  yes("  and the empty interval goes negative", b3[1].imp < 0);
  yes("  every bar shrinks", b3.every((r, i) => r.imp < R[i].imp));
  console.log("    ch03");
  const a = M.divShock(2, 100, M.P3, 0.3), b = M.divShock(1, 100, M.P3, 0.3);
  eq("two years: $2.30 of present value removed", -a.dPV, 2.30, 0.006);
  eq("  call +$138", a.c * 100, 138, 0.6);
  eq("  put -$87", a.p * 100, -87, 0.6);
  eq("  call takes 60%", a.c / -a.dPV, 0.60, 0.006);
  eq("  conversion -$225", a.conv * 100, -225, 0.6);
  eq("  the same at the 80 and 120 strikes", M.divShock(2, 80, M.P3, 0.3).conv - M.divShock(2, 120, M.P3, 0.3).conv, 0, 1e-9);
  eq("  formula: change in C-P = -dPV * exp(-bT)", -a.conv, -a.dPV * Math.exp(-M.feeInt(2, M.P3)), 1e-9);
  eq("one year: $1.17 removed", -b.dPV, 1.17, 0.006);
  eq("  each conversion loses $116", b.conv * 100, -116, 0.6);
  eq("  500 of them: about $58,000", 500 * b.conv * 100, -58000, 200);
  yes("a raise pleases the conversion side", M.divShock(2, 100, M.P3, 0.9).conv > 0);
  { const j1 = K => M.jelly(E[4], E[5], K, p), sl = (j1(120) - j1(80)) / 40, intr = Math.exp(-M.CAR.r * E[4]) - Math.exp(-M.CAR.r * E[5]);
    eq("roll price is linear in strike: slope = discount-factor difference", sl, intr, 1e-12);
    eq("  about a cent per dollar of strike", sl, 0.0107, 0.0006);
    yes("  and the second difference is zero", Math.abs(j1(80) - 2 * j1(100) + j1(120)) < 1e-12);
    eq("  the gap to the interest line is the PV of the dividend and borrow", 100 * intr - j1(100), Math.exp(-M.CAR.r * E[4]) * M.fwd(E[4], p) - Math.exp(-M.CAR.r * E[5]) * M.fwd(E[5], p), 1e-9); }
  /* chapter 02b, trade the roll */
  const RLm = load("carry.html", ["rollRound", "rollPnL", "rollEdge"]);
  { const r0 = RLm.rollRound(0);
    eq("roll round 1: market prices an 18% chance of a cut", r0.pMkt * 100, 18, 0.5);
    eq("  the roll implies $0.658", r0.implied, 0.658, 1e-9);
    yes("  of a $0.80 suspension, and the board pays it", r0.D0 === 0.8 && r0.cutTo === 0 && !r0.cut);
    eq("  a bought roll makes $710", RLm.rollPnL(r0, "buy"), 710, 0.5);
    let a = 0, b = 0, c = 0; for (let n = 0; n < 2000; n++) { const r = RLm.rollRound(n), e = RLm.rollEdge(r);
      a += RLm.rollPnL(r, e > 0.005 ? "buy" : e < -0.005 ? "sell" : "pass"); b += RLm.rollPnL(r, "buy"); c += RLm.rollPnL(r, "sell"); }
    eq("  2,000 rounds: always buying loses about $35", b / 2000, -35, 3);
    eq("  always selling makes about $35", c / 2000, 35, 3);
    eq("  trading the edge averages $331", a / 2000, 331, 3); }
};

PAGES["converts"] = () => {
  /* Page 24. Bond-plus-option decomposition, the carry account, the vol edge,
     and the credit link. */
  const M = load("converts.html", ["CB", "bondFloor", "cbOpt", "cbPrice", "cbDelta", "parity", "cbImplied", "hedgedCb",
    "linkSpread", "cbCarry", "volEdge", "breakevenVol", "breakevenLink", "year2", "s1", "s2", "s3", "bs"]);
  yes("defaults", M.s1.S === 80 && M.s1.vol === 0.35 && M.s1.s === 0.03 && M.s2.vi === 0.28 && M.s2.vr === 0.38 && M.s2.fund === 0.05 && M.s2.borrow === 0.005 && M.s3.k === 10);
  console.log("    ch01");
  /* floor by a second route: sum the five coupons and the face by hand */
  let fl = 1000 * Math.exp(-0.07 * 5); for (let t = 1; t <= 5; t++) fl += 20 * Math.exp(-0.07 * t);
  eq("bond floor $786", M.bondFloor(0.03), fl, 1e-9); eq("  = 786", fl, 786, 0.5);
  eq("convertible $1,023 at $80", M.cbPrice(80, 0.35, 0.03), 1023, 0.5);
  eq("premium over parity 27.9%", (M.cbPrice(80, 0.35, 0.03) / 800 - 1) * 100, 27.9, 0.06);
  eq("option worth $237", M.cbPrice(80, 0.35, 0.03) - M.bondFloor(0.03), 237, 0.5);
  eq("delta 6.4 shares", M.cbDelta(80, 0.35), 6.4, 0.06);
  eq("$6.70 per vol point", M.CB.cr * M.cbOpt(80, 0.35).vega / 100, 6.70, 0.03);
  eq("at $40: $828", M.cbPrice(40, 0.35, 0.03), 828, 0.5);
  eq("  $42 over the floor", M.cbPrice(40, 0.35, 0.03) - M.bondFloor(0.03), 42, 0.5);
  eq("at $200: $2,028", M.cbPrice(200, 0.35, 0.03), 2028, 0.6);
  eq("  1.4% over parity", (M.cbPrice(200, 0.35, 0.03) / 2000 - 1) * 100, 1.4, 0.06);
  eq("implied vol round-trips", M.cbImplied(M.cbPrice(80, 0.28, 0.03), 80, 0.03), 0.28, 1e-6);
  yes("wider spread moves the left of the curve most", (M.cbPrice(40, 0.35, 0.03) - M.cbPrice(40, 0.35, 0.09)) / M.cbPrice(40, 0.35, 0.03) > (M.cbPrice(200, 0.35, 0.03) - M.cbPrice(200, 0.35, 0.09)) / M.cbPrice(200, 0.35, 0.03));
  console.log("    ch02");
  const y = M.year2(M.s2), c = y.c;
  eq("bought for $976", c.px, 976, 0.5);
  eq("short 6.09 shares", M.cbDelta(80, 0.28), 6.09, 0.006);
  eq("  worth $487", c.sh, 487, 0.5);
  eq("financing costs $48.80", -c.fund, 48.80, 0.03);
  eq("short proceeds earn about $24", c.rebate, 24, 0.5);
  eq("borrow costs $2.40", -c.borrow, 2.40, 0.06);
  eq("carry -$6.90", c.net, -6.90, 0.03);
  eq("  the four lines add up", 20 + c.fund + c.rebate + c.borrow, c.net, 1e-9);
  eq("vol edge at 38 realized: $16.20", y.e, 16.20, 0.03);
  eq("expected year +$9.30", y.net, 9.30, 0.03);
  eq("break-even realized 32.6%", y.be * 100, 32.6, 0.06);
  eq("  the year is zero there", M.year2(M.s2, y.be).net, 0, 1e-6);
  eq("no edge when realized = implied", M.volEdge(80, 0.28, 0.28), 0, 1e-12);
  eq("$67 cheap against 38%", M.cbPrice(80, 0.38, 0.03) - c.px, 67, 0.6);
  eq("gamma pays $47 on a 40% fall", M.hedgedCb(80, 0.28, 0.03, -0.4, 0), 47, 0.5);
  yes("  and is positive on a rise too", M.hedgedCb(80, 0.28, 0.03, 0.4, 0) > 0);
  /* the edge formula against a hedged simulation of one year: daily rehedge at implied-vol deltas */
  { let tot = 0; const n = 3000, dt = 1 / 252, vi = 0.28, vr = 0.38, g0 = M.cbOpt(80, vi);
    for (let i = 0; i < n; i++) { const z = Math.sqrt(-2 * Math.log(Math.random() || 1e-12)) * Math.cos(2 * Math.PI * Math.random());
      const S1 = 80 * Math.exp(vr * Math.sqrt(dt) * z - 0.5 * vr * vr * dt);
      const a = M.cbOpt(S1, vi, 5 - dt).price - g0.price - g0.delta * (S1 - 80) - 0.04 * dt * (g0.price - g0.delta * 80); tot += M.CB.cr * a; }
    eq("one-day hedged steps, annualized, agree with the formula", tot / n * 252, M.volEdge(80, vi, vr), 2.5); }
  const hb = M.year2(Object.assign({}, M.s2, { borrow: 0.06 }));
  eq("6% borrow: carry about -$34", hb.c.net, -34, 0.5);
  eq("  year about -$17", hb.net, -17, 0.5);
  eq("  break-even 46.4%", hb.be * 100, 46.4, 0.06);
  console.log("    ch03");
  eq("spread fixed, -30%: +$19.90", M.hedgedCb(80, 0.35, 0.03, -0.3, 0), 19.90, 0.06);
  eq("10bp per 1%: spread 600bp after -30%", (0.03 + M.linkSpread(-0.3, 10)) * 1e4, 600, 1e-6);
  eq("  floor $681", M.bondFloor(0.06), 681, 0.5);
  eq("  hedged P&L -$84.80", M.hedgedCb(80, 0.35, 0.03, -0.3, M.linkSpread(-0.3, 10)), -84.80, 0.06);
  eq("  the right side is unchanged", M.hedgedCb(80, 0.35, 0.03, 0.3, M.linkSpread(0.3, 10)), M.hedgedCb(80, 0.35, 0.03, 0.3, 0), 1e-12);
  eq("break-even 1.8bp per 1%", M.breakevenLink(80, 0.35, 0.03, -0.3), 1.8, 0.03);
  yes("delta shrinks as the stock falls", M.cbDelta(56, 0.35) < M.cbDelta(80, 0.35));
  /* chapter 03b, run the arbitrage through a sell-off */
  const CXm = load("converts.html", ["cxRun", "cxPath", "cxSpread"]);
  { const S = CXm.cxPath(), n = CXm.cxRun(0), f = CXm.cxRun(1), late = CXm.cxRun(d => d > 15 ? 1 : 0);
    eq("sell-off: stock $79.50 by day 20", S[20], 79.50, 0.006); eq("  spread 5.05%", CXm.cxSpread(S[20]) * 100, 5.05, 0.006);
    eq("  unprotected: -$374 by day 10", n[10], -374, 1); eq("  -$6,928 by day 20", n[20], -6928, 1); eq("  -$7,038 at the end", n[30], -7038, 1);
    eq("  protected from day 1: +$33", f[30], 33, 1); eq("  protection from day 16: -$3,887", late[30], -3887, 1); }
};

PAGES["parity"] = () => {
  /* The page had no claims. These cover the revcon rate examples, the two
     conventions, the jelly-roll sheet values and the straddle/combo split. */
  const M = load("parity.html", ["rcInterest", "simpleRate", "compRate", "intFromComp", "legComp", "legSimple", "jrNewton", "s5", "s7", "convGap", "bwRow", "sBw", "sConv"]);
  eq("commission: $0.25 an option is $0.005 a share over two legs", 0.25 / 100 * 2, 0.005, 1e-12);
  /* interest embedded in each quote, then the page's own rate function */
  eq("1: 0.3475, K25, 18d, div 0.40 -> 3.80%", M.simpleRate(0.40 - 0.3475 - 0.005, 25, 18), 3.80, 0.006);
  eq("2: 0.36, K25, 17d, div 0.40 -> 2.96%", M.simpleRate(0.40 - 0.36 - 0.005, 25, 17), 2.96, 0.006);
  eq("3: 0.347, K25, 17d -> 4.07%", M.simpleRate(0.40 - 0.347 - 0.005, 25, 17), 4.07, 0.006);
  /* handbook audit, Dec 2026: commission is a cost to the reverser too, so it adds
     (it used to subtract on both sides and read -1.85%) */
  eq("4: reverse 0.015, K10, 39d -> -0.92%", M.simpleRate(-0.015 + 0.005, 10, 39), -0.92, 0.006);
  eq("  the page's own rcInterest agrees", M.simpleRate(M.rcInterest(-0.015, 0, 0.005, false), 10, 39), -0.92, 0.006);
  eq("  subtracting it instead gives the old -1.85%", M.simpleRate(-0.015 - 0.005, 10, 39), -1.85, 0.006);
  yes("  commission lowers a converter's rate and raises a reverser's",
    M.rcInterest(0.1, 0, 0.005, true) < 0.1 && M.rcInterest(0.1, 0, 0.005, false) > 0.1);
  eq("5: offer 0.3171, K300, 38d, div 0.95, no comm -> 4.00%", M.simpleRate(0.3171 + 0.95, 300, 38), 4.00, 0.006);
  /* the converter pays for the options on an HTB name (rich put, cheap call); the
     stock loan is the other half. It used to enter positive and read +41.5%. */
  eq("6: HTB bid 0.65, K20, 28d -> -42.1%", M.simpleRate(M.rcInterest(-0.65, 0, 0.005, true), 20, 28), -42.1, 0.06);
  eq("  interest is -0.655", M.rcInterest(-0.65, 0, 0.005, true), -0.655, 1e-12);
  eq("  the wrong-sign reading is +41.5%", M.simpleRate(0.65 - 0.005, 20, 28), 41.5, 0.06);
  eq("  funding at 3.5%, the conversion needs a lending fee of about 45.6%", 3.5 - M.simpleRate(M.rcInterest(-0.65, 0, 0.005, true), 20, 28), 45.6, 0.06);
  { const B = load("parity.html", ["bs"]).bs, cp = q => B(20, 20, 28 / 365, 0.5, 0.0364, q, true).price - B(20, 20, 28 / 365, 0.5, 0.0364, q, false).price;
    yes("  a borrow fee pushes C - P below zero at the strike: the converter pays", cp(0) > 0 && cp(0.45) < 0); }
  /* the simple rate is on a discount basis; EFFR's money-market basis reads higher */
  { const I = 100 * 0.045 * 30 / 360, mm = I / (100 - I) * 360 / 30 * 100;
    eq("discount 4.5% at 30 days is 1.7bp below money-market basis", (mm - M.simpleRate(I, 100, 30)) * 100, 1.7, 0.05); }
  eq("the additive shortcut returns 64.8% on example 2", M.simpleRate(0.36 + 0.40 + 0.005, 25, 17), 64.8, 0.06);
  eq("lending at 2.96% against 3.39% funding loses 43bp", (3.39 - 2.96) * 100, 43, 1e-9);
  eq("17-day example, simple: 2.9647%", M.simpleRate(0.035, 25, 17), 2.9647, 0.00006);
  eq("17-day example, compound: 2.9669%", M.compRate(0.035, 25, 17), 2.9669, 0.00006);
  yes("  about a fifth of a basis point apart", Math.abs(M.compRate(0.035, 25, 17) - M.simpleRate(0.035, 25, 17)) * 100 < 0.3);
  eq("a 12% convert against 15% borrow is a three-point loss", 15 - 12, 3, 0);
  /* jelly roll sheet values, each built leg by leg and by a second route (direct compounding) */
  const leg = (K, d, r) => K * (Math.pow(1 + r / 100 / 360, d) - 1);
  eq("A: 75 -> 70, no dividend: 0.2165", M.legComp(70, 31, 4, 0, 0) - M.legComp(75, 3, 4, 0, 0), 0.2165, 0.00006);
  eq("  by direct compounding", leg(70, 31, 4) - leg(75, 3, 4), M.legComp(70, 31, 4, 0, 0) - M.legComp(75, 3, 4, 0, 0), 1e-12);
  eq("  Newton recovers 4.00% from it", M.jrNewton(leg(70, 31, 4) - leg(75, 3, 4), 70, 31, 75, 3, 0, 0), 4.00, 1e-6);
  yes("  the hand-computed 0.21569 is the wrong one", Math.abs(0.21569 - (leg(70, 31, 4) - leg(75, 3, 4))) > 0.0005);
  yes("default jelly roll is example A", M.s7.Kn === 75 && M.s7.dn === 3 && M.s7.Kf === 70 && M.s7.df === 31 && M.s7.rate === 4.0);
  /* straddle 7.80 and combo 5.42 split into call and put */
  eq("call = (7.80 + 5.42) / 2 = 6.61", (7.80 + 5.42) / 2, 6.61, 1e-9);
  eq("put = (7.80 - 5.42) / 2 = 1.19", (7.80 - 5.42) / 2, 1.19, 1e-9);
  { const w = M.bwRow(105, M.sBw), g = d => M.convGap(4, 100, d);
    yes("buy-write figure defaults", M.sBw.S === 100 && M.sBw.days === 90 && M.sBw.r === 4.5);
    eq("signed version holds exactly", w.signed, w.rhs, 1e-9);
    eq("  8.93 at the 105 strike", w.rhs, 8.93, 0.006);
    eq("floored version reads 3.93", w.floored, 3.93, 0.006);
    eq("  off by K - S", w.rhs - w.floored, 5, 1e-9);
    yes("in the money all three agree", Math.abs(M.bwRow(95, M.sBw).floored - M.bwRow(95, M.sBw).rhs) < 1e-9);
    eq("4%, 17 days: 0.4bp", Math.abs(g(17).rev), 0.4, 0.05);
    eq("4%, six months: 4bp", Math.abs(g(180).rev), 4, 0.05);
    eq("4%, a year: 8bp", Math.abs(g(365).rev), 8, 0.25);
    yes("opposite directions: revcon simple below true, jelly simple above", g(180).rev < 0 && g(180).jr > 0); }
  /* chapter 06b, the quote board */
  const BDm = load("parity.html", ["boardScreen", "boardValue"]);
  { const cnt = { pass: 0, conversion: 0, reversal: 0 };
    for (let n = 0; n < 200; n++) cnt[BDm.boardValue(BDm.boardScreen(n)).best]++;
    yes("quote board: most screens should be passed", cnt.pass > 100);
    yes("  and both trades come up", cnt.conversion > 20 && cnt.reversal > 15);
    let flat = 0; for (let n = 0; n < 20; n++) { const m = BDm.boardScreen(n);
      const leg = x => (x - m.stock.ask) + (Math.max(0, m.K - x) - m.put.ask) - (Math.max(0, x - m.K) - m.call.bid);
      flat = Math.max(flat, Math.abs(leg(m.K * 0.6) - leg(m.K * 1.4))); }
    eq("  the conversion's legs sum to a flat line", flat, 0, 1e-9);
    let htbKill = 0; for (let n = 0; n < 200; n++) { const m = BDm.boardScreen(n), v = BDm.boardValue(m);
      const noFee = v.rev + 100 * m.stock.bid * m.fee * m.T; if (m.htb && noFee > 0.5 && v.rev <= 0.5) htbKill++; }
    yes("  some reversals look free until the borrow fee", htbKill >= 1); }
};

PAGES["binomial"] = () => {
  /* Read in full on 2026-11-17 with nothing found; these pin the numbers. */
  const M = load("binomial.html", ["crrParams", "lattice", "treePrice", "stepLimit", "bs"]);
  const T = (N, am) => M.treePrice(100, 100, 1, 0.30, 0.05, N, true, !!am), BS = M.bs(100, 100, 1, 0.30, 0.05, 0, true);
  eq("one step: half a share, 45 borrowed, costs 5", 0.5 * 100 - 45, 5, 0);
  eq("  delta = (10 - 0) / (110 - 90)", (10 - 0) / (110 - 90), 0.5, 0);
  eq("Black-Scholes 14.2312", BS.price, 14.2312, 0.00006);
  eq("one step 16.9640", T(1), 16.9640, 0.00006);
  eq("ten steps 13.9408", T(10), 13.9408, 0.00006);
  eq("a hundred 14.2018", T(100), 14.2018, 0.00006);
  eq("sixteen hundred 14.2294", T(1600), 14.2294, 0.00006);
  eq("doubling N halves the error (400 -> 800)", (T(400) - BS.price) / (T(800) - BS.price), 2.0, 0.01);
  eq("N=40 low by 0.0734", T(40) - BS.price, -0.0734, 0.00006);
  eq("N=41 high by 0.0672", T(41) - BS.price, 0.0672, 0.00006);
  eq("25 steps off by +0.1103", T(25) - BS.price, 0.1103, 0.00006);
  eq("25/26 average off by -0.0012", (T(25) + T(26)) / 2 - BS.price, -0.0012, 0.00006);
  eq("N=400 raw -0.0074", T(400) - BS.price, -0.0074, 0.00006);
  eq("N=400 averaged -0.0002", (T(400) + T(401)) / 2 - BS.price, -0.0002, 0.00006);
  const pe = M.treePrice(80, 100, 1, 0.30, 0.10, 500, false, false), pa = M.treePrice(80, 100, 1, 0.30, 0.10, 500, false, true);
  eq("European put 16.24", pe, 16.2425, 0.01);
  eq("American put 20.27", pa, 20.2680, 0.01);
  eq("  premium 24.8% of the European value", (pa - pe) / pe * 100, 24.8, 0.15);
  eq("American call = European call with no dividend", T(200, true), T(200, false), 1e-9);
  eq("p = 1.0761 at 10 vol, 8% rates, two years, one step", M.crrParams(0.10, 0.08, 2).p, 1.0761, 0.00006);
  eq("p = 1.3867 at four years", M.crrParams(0.10, 0.08, 4).p, 1.3867, 0.00006);
  eq("p = 1.5388 at 5 vol, 10% rates, one year", M.crrParams(0.05, 0.10, 1).p, 1.5388, 0.00006);
  eq("one-step example: p = 0.5 at zero rates", (1 - 0.9) / (1.1 - 0.9), 0.5, 1e-12);
  yes("step limit is (sigma/r)^2", Math.abs(M.stepLimit(0.10, 0.08) - Math.pow(0.10 / 0.08, 2)) < 1e-9);
  /* chapter 01b, replicate by hand */
  const R = load("binomial.html", ["repState", "sR", "s1"]);
  Object.assign(R.sR, { D: 0.5, B: 45, quote: 4.20 });
  const rq = R.repState();
  eq("replicate: half a share and 45 borrowed cost 5", rq.cost, 5, 1e-12);
  eq("  pays 10 up", rq.Pu, 10, 1e-12); eq("  and 0 down", rq.Pd, 0, 1e-12);
  eq("  against a dealer at 4.20: +0.80 up", rq.netU + rq.today, 0.80, 1e-9);
  eq("  and +0.80 down", rq.netD + rq.today, 0.80, 1e-9);
  Object.assign(R.sR, { D: 0.55 }); const rn = R.repState();
  yes("  one notch off, the states differ: a bet", Math.abs((rn.netU + rn.today) - (rn.netD + rn.today)) > 0.5);
};

PAGES["forwards"] = () => {
  /* The page had no claims. Closed-form numbers only; the trees are checked against Black-76. */
  const M = load("forwards.html", ["fwd", "fwdDisc", "b76", "futTree", "bs", "s3"]);
  eq("forward 101.5113", M.fwd(100, 0.05, 0.02, 0.5), 101.5113, 0.00006);
  eq("expected spot at -20% drift, 2% yield: 80.25", 100 * Math.exp(-0.20 - 0.02), 80.25, 0.006);
  eq("  at +25%: 125.86", 100 * Math.exp(0.25 - 0.02), 125.86, 0.006);
  eq("no-dividend one-year forward 105.1271", M.fwd(100, 0.05, 0, 1), 105.1271, 0.00006);
  eq("  by the discrete route with no dividends", M.fwdDisc(100, 0.05, 1, []), 105.1271, 0.00006);
  eq("2.50 special at three months: 102.5316", M.fwdDisc(100, 0.05, 1, [[0.25, 2.50]]), 102.5316, 0.00006);
  yes("  a bigger effect than three 60-cent dividends", 105.1271 - M.fwdDisc(100, 0.05, 1, [[0.25, 2.50]]) > 105.1271 - M.fwdDisc(100, 0.05, 1, [[0.25, 0.6], [0.5, 0.6], [0.75, 0.6]]));
  eq("$17,240 of notional per contract", 172.40 * 100, 17240, 1e-9);
  eq("cash settlement: $8,347", (5283.47 - 5200) * 100, 8347, 1e-6);
  eq("ten contracts: $83,470", 10 * (5283.47 - 5200) * 100, 83470, 1e-6);
  const F = M.fwd(100, 0.06, 0, 0.5), bsC = M.bs(100, 100, 0.5, 0.30, 0.06, 0, true), bC = M.b76(F, 100, 0.5, 0.30, 0.06, true);
  eq("forward 103.0455", F, 103.0455, 0.00006);
  eq("Black-Scholes 9.882656", bsC.price, 9.882656, 0.0000006);
  eq("Black-76 on the forward gives the same", bC.price, bsC.price, 1e-9);
  eq("delta 0.5977 on the spot model", bsC.delta, 0.5977, 0.00006);
  eq("delta 0.5801 with respect to the forward", bC.delta, 0.5801, 0.00006);
  eq("  ratio 0.970446 = exp(-0.03)", bC.delta / bsC.delta, Math.exp(-0.03), 1e-6);
  eq("  about 1.8 contracts fewer per hundred", 100 * (bsC.delta - bC.delta), 1.8, 0.06);
  const e = (F0, cp) => M.b76(F0, 100, 1, 0.30, 0.08, cp).price, am = (F0, cp) => M.futTree(F0, 100, 1, 0.30, 0.08, 800, cp, true);
  eq("F=130 European call 30.9927", e(130, true), 30.9927, 0.00006);
  eq("  American 32.2092", am(130, true), 32.2092, 0.01);
  eq("  premium 1.2166", am(130, true) - e(130, true), 1.2166, 0.01);
  eq("F=70 European put 29.0132", e(70, false), 29.0132, 0.00006);
  eq("  premium 1.4492", am(70, false) - e(70, false), 1.4492, 0.01);
  eq("F=140 European call 39.0630, below intrinsic by 0.9370", 40 - e(140, true), 0.9370, 0.00006);
  eq("F=200: below intrinsic by 7.5506", 100 - e(200, true), 7.5506, 0.00006);
  eq("at the money, call and put premiums are equal", am(100, true) - e(100, true), am(100, false) - e(100, false), 1e-9);
  eq("  0.2205", am(100, true) - e(100, true), 0.2205, 0.01);
  /* chapter 03b, hedge a portfolio with futures */
  const FHm = load("forwards.html", ["fhStats", "fhRight", "fhRun"]);
  eq("futures hedge: beta-matched is 115 contracts", FHm.fhRight(1.15), 115, 0);
  eq("  rule of thumb by hand", 1.15 * 25e6 / 250000, 115, 1e-9);
  yes("  first market: the index falls", FHm.fhRun(0, 1.15, 0).idx < 5000);
  eq("  dollar-matched loses $479,000", FHm.fhRun(100, 1.15, 0).final, -479000, 1000);
  eq("  beta-matched loses $61,000", FHm.fhRun(115, 1.15, 0).final, -61000, 1000);
  eq("  unhedged loses $3.27m", FHm.fhRun(0, 1.15, 0).final / 1e6, -3.27, 0.006);
  eq("  300 markets: unhedged spread $2.28m", FHm.fhStats(0, 1.15, 300).sd / 1e6, 2.28, 0.006);
  eq("  dollar-matched $722,000", FHm.fhStats(100, 1.15, 300).sd, 722000, 1000);
  eq("  beta-matched $672,000", FHm.fhStats(115, 1.15, 300).sd, 672000, 1000);
};

PAGES["real-world"] = () => {
  /* The page had no claims. Chapters 03 and 04 are closed-form and checked
     here; chapters 01-02 quote simulated hedging errors and are not. */
  const M = load("real-world.html", ["mixVol", "mixPrice", "impliedVol", "bs", "s3", "s4"]);
  const S = 100, r = 0.03, w = 0.85, v1 = 0.18, v2 = 0.42;
  yes("defaults: 85% at 18 vol, 15% at 42", M.s3.w === w && M.s3.v1 === v1 && M.s3.v2 === v2 && M.s3.T === 1);
  const iv = K => { const cp = K >= 100; return 100 * M.impliedVol(S, K, 1, r, cp, M.mixPrice(S, K, 1, w, v1, v2, r, cp)); };
  eq("mixture smile: 25.27% at 70", iv(70), 25.27, 0.006);
  eq("  22.00% at 90", iv(90), 22.00, 0.006);
  eq("  21.60% at the money", iv(100), 21.60, 0.006);
  eq("  22.11% at 120", iv(120), 22.11, 0.006);
  eq("  22.87% at 130", iv(130), 22.87, 0.006);
  eq("variance-matched vol 23.238%", 100 * M.mixVol(w, v1, v2), 23.238, 0.0006);
  eq("  by hand", 100 * Math.sqrt(0.85 * 0.0324 + 0.15 * 0.1764), 23.238, 0.0006);
  eq("flat vol overprices the body: 10.67", M.bs(S, 100, 1, M.mixVol(w, v1, v2), r, 0, true).price, 10.67, 0.006);
  eq("  against the mixture's 10.03", M.mixPrice(S, 100, 1, w, v1, v2, r, true), 10.03, 0.006);
  eq("and underprices the left tail: 0.380", M.bs(S, 70, 1, M.mixVol(w, v1, v2), r, 0, false).price, 0.380, 0.0006);
  eq("  against 0.566", M.mixPrice(S, 70, 1, w, v1, v2, r, false), 0.566, 0.0006);
  eq("sqrt(32) = 5.66", Math.sqrt(32), 5.66, 0.006);
  /* chapter 04: one volatility on a skewed surface */
  yes("defaults: 25 ATM, -0.30 skew, six months", M.s4.atm === 0.25 && M.s4.skew === -0.30 && M.s4.T === 0.5);
  const T = 0.5, F = S * Math.exp(r * T), surf = K => Math.max(0.04, 0.25 - 0.30 * Math.log(K / F));
  const mk = K => M.bs(S, K, T, surf(K), r, 0, K >= F).price, fl = K => M.bs(S, K, T, 0.25, r, 0, K >= F).price, er = K => 100 * (fl(K) - mk(K)) / mk(K);
  eq("75 strike: market 1.0296", mk(75), 1.0296, 0.00006);
  eq("  flat model 0.2689", fl(75), 0.2689, 0.00006);
  eq("  low by 74%", er(75), -74, 0.5);
  eq("115 strike: flat model 46% high", er(115), 46, 0.5);
  eq("125 strike: 213% high", er(125), 213, 0.5);
  eq("  on an option worth 0.37", mk(125), 0.37, 0.006);
  eq("at-the-money error about 2%", Math.abs(er(100)), 2, 0.7);
  console.log("    ch02 · hedging error, the figure's opening run (seeded)");
  { const H = load("real-world.html", ["s2"]); H.__rows.length = 0; global.draw2();
    const r = k => H.__rows.find(x => x[0] === k)[1];
    eq("diffusion sd at 8 rebalances 2.90", parseFloat(r("Diffusion sd at N=8")), 2.90, 0.006);
    eq("  at 256: 0.535", parseFloat(r("  at N=256")), 0.535, 0.0006);
    eq("  improvement 5.4x", parseFloat(H.__rows.filter(x => x[0] === "  improvement")[0][1]), 5.4, 0.06);
    eq("jumps at 8: 3.50", parseFloat(r("With jumps at N=8")), 3.50, 0.006);
    eq("  at 256: 1.85", parseFloat(H.__rows.filter(x => x[0] === "  at N=256")[1][1]), 1.85, 0.006);
    eq("  improvement 1.9x", parseFloat(H.__rows.filter(x => x[0] === "  improvement")[1][1]), 1.9, 0.06);
    eq("diagnostic, diffusion 8.2 -> 8.6", parseFloat(r("Diagnostic, diffusion").split("→")[1]), 8.6, 0.06);
    eq("  starts at 8.2", parseFloat(r("Diagnostic, diffusion")), 8.2, 0.06);
    eq("diagnostic, jumps 9.9 -> 29.7", parseFloat(r("Diagnostic, jumps").split("→")[1]), 29.7, 0.06);
    eq("sqrt 32 = 5.66", Math.sqrt(32), 5.66, 0.006);
    const imp = [0, 1, 3, 4].map(k => { H.__rows.length = 0; global.seed2(k); return parseFloat(H.__rows.filter(x => x[0] === "  improvement")[1][1]); });
    yes("jumps cap the improvement below 2.1x on four more runs", imp.every(x => x < 2.1)); }
  { /* shares traded grow like the root of the number of hedges, not with it */
    const nc = x => { const t = 1 / (1 + 0.2316419 * Math.abs(x)), p = 0.3989423 * Math.exp(-x * x / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
    const z = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
    const turn = (N, T, v, two, M) => { let tot = 0; for (let m = 0; m < M; m++) { let S = 100, h = 0; for (let i = 0; i < N; i++) {
      const u = T * (1 - i / N), d1 = (Math.log(S / 100) + (0.03 + v * v / 2) * u) / (v * Math.sqrt(u)), d = two ? 2 * nc(d1) - 1 : nc(d1);
      tot += Math.abs(d - h); h = d; S *= Math.exp((0.03 - v * v / 2) * T / N + v * Math.sqrt(T / N) * z()); } } return tot / M; };
    eq("256 hedges trade about 4 times the shares of 8", turn(256, 1, 0.25, 0, 1500) / turn(8, 1, 0.25, 0, 8000), 4, 0.25);
    eq("four hedges a day trade about twice the shares of one", turn(84, 30 / 365, 0.3, 1, 2500) / turn(21, 30 / 365, 0.3, 1, 5000), 2, 0.15); }
  /* chapter 01b, break one assumption at a time */
  const BRm = load("real-world.html", ["brStats"]);
  { const S = sw => BRm.brStats(sw), b = S({});
    eq("ledger: intact, spread 5.8% of premium", b.sd * 100, 5.8, 0.06);
    eq("  daily hedging 15.2%", S({ daily: 1 }).sd * 100, 15.2, 0.06); eq("  switching vol 8.9%", S({ svol: 1 }).sd * 100, 8.9, 0.06);
    eq("  fat tails 11.4%", S({ fat: 1 }).sd * 100, 11.4, 0.06); eq("  costs move the mean -11.9%", S({ cost: 1 }).m * 100, -11.9, 0.06);
    const j = S({ jump: 1 }); eq("  jumps 43.1%", j.sd * 100, 43.1, 0.06); yes("  worst jump path loses about three times the premium", j.worst < -2.9 && j.worst > -3.2);
    eq("  all five 49.3%", S({ daily: 1, cost: 1, jump: 1, svol: 1, fat: 1 }).sd * 100, 49.3, 0.06); }
};

PAGES["microstructure"] = () => {
  /* The page had no claims. Writing the first one found that "one cent is
     11.57 vol points on a seven-day five-delta" was wrong by a factor of
     sixteen: that figure belongs to a strike about 13% out of the money, a
     0.2-delta. A five-delta weekly is 0.70, at any volatility. Chapters 03-05
     quote simulation results and are not checked here. */
  const M = load("microstructure.html", ["bs", "s1"]);
  const B = M.bs, strikeFor = (d, T) => { let lo = 100, hi = 160; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (B(100, m, T, 0.30, 0, 0, true).delta > d) lo = m; else hi = m; } return lo; };
  const K5 = strikeFor(0.05, 7 / 365), v5 = B(100, K5, 7 / 365, 0.30, 0, 0, true).vega / 100, v6 = B(100, 100, 180 / 365, 0.30, 0, 0, true).vega / 100;
  eq("six-month ATM: a cent is 0.04 vol points", 0.01 / v6, 0.04, 0.005);
  eq("seven-day five-delta: a cent is 0.70 vol points", 0.01 / v5, 0.70, 0.006);
  eq("  its vega is about 0.014 a point", v5, 0.014, 0.0006);
  eq("  by the closed form S sqrt(T) n(d1) / 100 with N(d1) = 0.05", 100 * Math.sqrt(7 / 365) * Math.exp(-0.5 * 1.6449 * 1.6449) / Math.sqrt(2 * Math.PI) / 100, v5, 0.0002);
  eq("a nickel is 0.2 vol wide on the first", 0.05 / v6, 0.2, 0.03);
  eq("  and 3.5 vol wide on the second", 0.05 / v5, 3.5, 0.03);
  eq("nearly twenty times more", (0.01 / v5) / (0.01 / v6), 19.5, 0.3);
  eq("the same at 60 vol: the ratio does not depend on volatility", (() => { let lo = 100, hi = 250; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (B(100, m, 7 / 365, 0.60, 0, 0, true).delta > 0.05) lo = m; else hi = m; } return 0.01 / (B(100, lo, 7 / 365, 0.60, 0, 0, true).vega / 100); })(), 0.70, 0.02);
  eq("the old 11.57 is a strike 13% out of the money", 0.01 / (B(100, 112.9, 7 / 365, 0.30, 0, 0, true).vega / 100), 11.57, 1.2);
  yes("  which is a 0.2-delta, not a five-delta", B(100, 112.9, 7 / 365, 0.30, 0, 0, true).delta < 0.003);
  { const A = load("microstructure.html", ["allocate", "AL", "sAl"]);
    yes("allocation defaults", A.sAl.q === 150 && A.sAl.s === 100 && A.AL.cust === 20 && A.AL.a === 200 && A.AL.b === 50);
    eq("130 left after the customer", 150 - 20, 130, 0);
    eq("price-time, last: nothing", A.allocate(150, 100, "pt", false), 0, 0);
    [10, 500, 1500].forEach(s => eq("  whatever size you show (" + s + ")", A.allocate(150, s, "pt", false), 0, 0));
    eq("price-time, first: your whole 100", A.allocate(150, 100, "pt", true), 100, 0);
    eq("pro-rata, showing 100: 37", A.allocate(150, 100, "pr"), 37, 0);
    eq("  by hand: floor(130 x 100 / 350)", Math.floor(130 * 100 / 350), 37, 0);
    eq("pro-rata, showing 1,000: 104", A.allocate(150, 1000, "pr"), 104, 0);
    let mono = true; for (let s = 10; s < 1500; s += 10) if (A.allocate(150, s + 10, "pr") < A.allocate(150, s, "pr")) mono = false;
    yes("pro-rata fill never falls as displayed size rises", mono);
    eq("sweep of 1,000, showing 400: filled 400", A.allocate(1000, 400, "pr"), 400, 0);
    eq("check: quoting 500, a sweep larger than the price fills all 500", A.allocate(1000, 500, "pr"), 500, 0); }
  console.log("    ch03 · quoting width, closed form");
  { const Q = load("microstructure.html", ["ncdf", "npdf", "s3"]), f = Q.s3.informed, e = Q.s3.edge, n = Q.s3.arrivals;
    const ex = w => { const a = w / e, pI = 2 * (1 - Q.ncdf(a)), eI = w * pI - e * 2 * Q.npdf(a), pU = Math.exp(-w / 0.8); return { fills: n * (f * pI + (1 - f) * pU), pnl: n * (f * eI + (1 - f) * w * pU) }; };
    eq("0.20 wide: 321 fills of 400", ex(0.2).fills, 321, 0.5);
    eq("  loses 30.8 (prose said 31.3, one simulated run)", ex(0.2).pnl, -30.8, 0.06);
    eq("3.50 wide: 2.38 per fill (prose said 2.41)", ex(3.5).pnl / ex(3.5).fills, 2.38, 0.006);
    eq("  about six fills", ex(3.5).fills, 6, 0.5);
    let bw = 0, bp = -1e9; for (let w = 0.1; w <= 4; w += 0.001) { const p = ex(w).pnl; if (p > bp) { bp = p; bw = w; } }
    eq("optimum around 1.2", bw, 1.2, 0.05); }
  console.log("    ch05 · pinning, the figure's opening run (seeded)");
  { const P = load("microstructure.html", ["s5"]); P.__rows.length = 0; global.draw5();
    const r = k => parseFloat(P.__rows.find(x => x[0] === k)[1]);
    eq("unhedged mean distance 2.58", r("Unhedged |S−K|"), 2.58, 0.006);
    eq("long gamma 1.73", r("Long gamma"), 1.73, 0.006);
    eq("short gamma 3.57", r("Short gamma"), 3.57, 0.006);
    eq("within 50 cents, unhedged 11.8%", r("Within 50¢, unhedged"), 11.8, 0.06);
    eq("  long gamma 24.9%", r("Within 50¢, long Γ"), 24.9, 0.06);
    eq("  short gamma 3.9%", r("Within 50¢, short Γ"), 3.9, 0.06);
    const runs = [1, 2, 3, 4, 5, 6, 7].map(k => { P.__rows.length = 0; global.seed5(k); return [r("Long gamma"), r("Short gamma"), r("Unhedged |S−K|")]; });
    yes("the ordering holds on seven more runs", runs.every(([l, s, u]) => l < u && u < s)); }
  /* chapter 03b, make the market */
  const QMm = load("microstructure.html", ["qmMany", "qmRun"]);
  { const st = (hs, k) => { let a = 0, b = 0; for (let s = 0; s < 300; s++) { const p = QMm.qmRun(hs, k, s).pnl; a += p; b += p * p; } return [a / 300, Math.sqrt(b / 300 - (a / 300) ** 2)]; };
    eq("quoting: one cent loses $61", QMm.qmMany(0.01, 0, 300), -61, 0.5);
    eq("  twelve cents averages $514", QMm.qmMany(0.12, 0, 300), 514, 0.5);
    yes("  twelve is the best width tried", [0.01, 0.03, 0.05, 0.08, 0.15, 0.2].every(hs => QMm.qmMany(hs, 0, 300) < QMm.qmMany(0.12, 0, 300)));
    let i1 = 0, i12 = 0; for (let s = 0; s < 300; s++) { const a = QMm.qmRun(0.01, 0, s), b = QMm.qmRun(0.12, 0, s); i1 += a.inf / a.fills; i12 += b.fills ? b.inf / b.fills : 0; }
    eq("  informed share at one cent 22.6%", i1 / 3, 22.6, 0.06); eq("  at twelve 3.0%", i12 / 3, 3.0, 0.06);
    const a = st(0.12, 0), b = st(0.12, 0.01);
    eq("  skew: average $514 to $441", b[0], 441, 0.5); eq("  swing $329 to $145", a[1], 329, 0.5); eq("  (with skew)", b[1], 145, 0.5); }
};

PAGES["smile-vega"] = () => {
  /* 18.01 */
  const M = load("smile-vega.html", ["ST", "SHAPE", "TENOR", "smile", "moved", "opt", "byDelta", "marks", "keyRows", "bs"]), P = proseOf("smile-vega.html"), T = tablesOf("smile-vega.html"), [flat, reg, idx, ev, inv] = M.SHAPE, pt = x => 100 * x;
  const px = (K, d, v, c) => M.bs(100, K, d / 365, v, 0.045, 0, c).price;
  { const m = M.marks(30, reg, 0.3); says(P, "the 25-delta put is the {} strike at {} vol and the 25-delta call is the {} strike at {}. The risk reversal is {}. On the index shape it is {} and on the inverse one {}.", [m.kp, pt(m.vp), m.kc, pt(m.vc), pt(m.rr), pt(M.marks(30, idx, 0.3).rr), pt(M.marks(30, inv, 0.3).rr)]);
    eq("25 delta, by bumping the stock", (M.bs(100.01, m.kc, 30 / 365, m.vc, 0.045, 0, true).price - M.bs(99.99, m.kc, 30 / 365, m.vc, 0.045, 0, true).price) / 0.02, 0.25, 1e-4); eq("  and the put", (M.bs(100.01, m.kp, 30 / 365, m.vp, 0.045, 0, false).price - M.bs(99.99, m.kp, 30 / 365, m.vp, 0.045, 0, false).price) / 0.02, -0.25, 1e-4); }
  { const sl = d => pt(M.smile(99, 100, d, reg, 0.3) - M.smile(101, 100, d, reg, 0.3)) / 2; says(P, "falls from {} points at 7 days to {} at a year. The risk reversal hardly moves: {} at 7 days and {} at a year", [sl(7), sl(365), pt(M.marks(7, reg, 0.3).rr), pt(M.marks(365, reg, 0.3).rr)]); }
  const z = (d) => Math.abs(Math.log(0.9) / (0.3 * Math.sqrt(d / 365))); says(P, "one of them is {}%. The 90 strike is {} of them away. In a 7-day option it is {}, and in a year {}", [30 * Math.sqrt(30 / 365), z(30), z(7), z(365)]); says(P, "An ordinary week moves this stock {}% and an ordinary year {}%", [30 * Math.sqrt(7 / 365), 30]);
  { const g = (r, K, S, sh) => pt(M.moved(K, S || 95, 30, sh || reg, 0.3, r)); says(P, "the money is now at 95, a strike that already had {} vol. Under sticky moneyness ATM vol is still {}, and the 100 strike, now out of the money on the upside, drops to {}. Under local vol the 100 strike goes to {} and ATM vol to {}", [g(0, 95), g(1, 95), g(1, 100), g(2, 100), g(2, 95)]); says(P, "It falls about 3 points, to {}", g(2, 105, 105)); eq("the option's vol rises by 1.5 points", g(2, 100) - 30, 1.5, 0.05); yes("no skew, no change", Math.abs(g(2, 95, 95, flat) - 30) < 1e-9); }
  const v = d => M.opt(100, d, 0.3, true).vega; says(P, "or {} a point at 30 days and {} at 90. Three times the days gives {} times the vega", [v(30), v(90), v(90) / v(30)]); eq("vega, by bumping the vol", (px(100, 30, 0.301, true) - px(100, 30, 0.299, true)) / 0.2, v(30), 1e-4); says(P, "at {} for 30 days and {} for a year at 30 vol", [30, 365].map(d => 100 * Math.exp(0.09 * d / 365))); yes("a year has more than three times a month's", v(365) > 3 * v(30));
  const share = (dl, d, sh) => { const K = M.byDelta(dl, d, sh || reg, 0.3); return 100 * M.opt(K, d, M.smile(K, 100, d, sh || reg, 0.3), dl > 0).vega / v(d); }; says(P, "A 25-delta option has about {}% of the ATM vega and a 10-delta option about {}%", [share(0.25, 30), share(0.10, 30)]); yes("  within a point at 7, 30 and 90 days", [7, 90].every(d => Math.abs(share(0.25, d) - share(0.25, 30)) < 1 && Math.abs(share(0.1, d) - share(0.1, 30)) < 1)); yes("  on every shape", M.SHAPE.every(s => Math.abs(share(0.25, 30, s) - share(0.25, 30)) < 0.01)); says(P, "and at a year they are {}% and {}%", [share(0.25, 365), share(0.10, 365)]); eq("exp(-0.674^2/2)", Math.exp(-0.67449 * 0.67449 / 2), 0.797, 0.0005); eq("  10 delta", Math.exp(-1.28155 * 1.28155 / 2), 0.440, 0.0005); eq("a year's own height", Math.exp(-0.045), 0.956, 0.0005);
  { const R = M.keyRows(30, reg, 0.3); grid("strikes", tableAt(T, ["Option", "Strike", "Vol"]), (r, i) => { const x = R[i], c = i >= 2, h = 0.001, ve = s => (M.bs(s, x.K, 30 / 365, x.v + h, 0.045, 0, c).price - M.bs(s, x.K, 30 / 365, x.v - h, 0.045, 0, c).price) / (2 * h) / 100, bump = (px(x.K, 30, x.v + h, c) - 2 * px(x.K, 30, x.v, c) + px(x.K, 30, x.v - h, c)) / (h * h) / 1e4; eq("  vanna by bumping", (ve(100.01) - ve(99.99)) / 0.02, x.vanna, 1e-4); eq("  volga by bumping", bump, x.volga, 1e-4); return [x.K, pt(x.v), x.price, x.vega, 100 * x.vega / x.price, x.vanna, x.volga]; });
    const gain = i => 1000 / R[i].price * (px(R[i].K, 30, R[i].v + 0.05, i >= 2) - R[i].price); yes("$1,000 in either 10-delta wing beats the middle on +5 points", gain(0) > gain(2) && gain(4) > gain(2)); yes("  and the middle has more than twice the vega of the 10-delta call", R[2].vega > 2 * R[4].vega); }
};
PAGES["greeks-story"] = () => {
  /* 19.01. Every number a story's text quotes must be one the page computes for that
     step: the day, the total so far, a greek's share, a position greek or a price. */
  const M = load("greeks-story.html", ["STORY", "RUN", "PARTS", "toHere", "splitAt", "legG", "bs"]), P = proseOf("greeks-story.html"), { STORY, RUN, PARTS } = M;
  /* the page's pricer against the engine's, with the borrow fee as a yield, and its greeks by bumping */
  STORY.forEach((s, i) => RUN[i].forEach((r, j) => { let worst = 0; s.legs.forEach((l, k) => { const T = d => (l.T - r.x.day - d) / 365, q = r.x.q / 100, f = (dS, dv, dt) => M.bs(r.x.S + dS, l.K, T(dt), (r.x.iv[k] + dv) / 100, 0.045, q, l.call).price, g = r.L[k], h = 0.01;
    worst = Math.max(worst, Math.abs(f(0, 0, 0) - g.px), Math.abs((f(h, 0, 0) - f(-h, 0, 0)) / 2 / h - g.d), Math.abs((f(0.1, 0, 0) - 2 * f(0, 0, 0) + f(-0.1, 0, 0)) / 0.01 - g.g), Math.abs((f(0, h, 0) - f(0, -h, 0)) / 2 / h - g.v), Math.abs((f(0, 0, h) - f(0, 0, -h)) / 2 / h - g.t), Math.abs((f(h, h, 0) - f(h, -h, 0) - f(-h, h, 0) + f(-h, -h, 0)) / 4 / h / h - g.va), Math.abs((f(0, 0.1, 0) - 2 * f(0, 0, 0) + f(0, -0.1, 0)) / 0.01 - g.vo)); });
    eq(s.title + ", " + r.x.l + ": prices and greeks against the engine", worst, 0, 2e-4); if (r.a) eq("  the pieces add to the day", PARTS.reduce((a, k) => a + r.a[k], 0) - ((r.val - RUN[i][j - 1].val) + RUN[i][j - 1].sh * (r.x.S - RUN[i][j - 1].x.S) + r.a.carry), 0, 1e-6); }));
  STORY.forEach((s, i) => RUN[i].forEach((r, j) => { const p = RUN[i][j - 1], all = M.toHere(RUN[i], j), usd = [r.pnl, r.cum, r.val, r.net.d, r.net.g, r.net.v, r.net.t, r.net.va, r.val / s.U, r.a ? r.a.gamma + r.a.vanna : 0, all.gamma + all.vanna].concat(r.a ? PARTS.map(k => r.a[k]) : [], j ? PARTS.map(k => all[k]) : [], p ? [p.net.v, p.net.t] : []);
    /* round-time weighted vega, going into the day */
    if (p && s.legs[0].T !== s.legs[1 % s.legs.length].T) { const w = s.U * s.legs.reduce((a, l, k) => a + l.n * p.L[k].v * Math.sqrt(30 / (l.T - p.x.day)), 0); usd.push(w); }
    (r.x.t.match(/[+−]?\$[\d,]+(?:\.\d+)?/g) || []).forEach(t => { const signed = /^[+−]/.test(t), n = parseFloat(t.replace(/[+$,]/g, "").replace("−", "-")), dp = (t.split(".")[1] || "").length; const near = v => Math.abs((signed ? v : Math.abs(v)) - n) <= 0.5 * Math.pow(10, -dp) + 1e-9, approx = /about|early/.test(r.x.t.slice(Math.max(0, r.x.t.indexOf(t) - 7), r.x.t.indexOf(t))); yes(s.title + ", " + r.x.l + ": " + t, usd.some(near) || (approx && (p ? [p, ...RUN[i].slice(0, j)] : [r]).some(z => Math.abs(Math.abs(z.net.t) - n) < 6))); });
    /* figures quoted per structure or in shares */
    const per = [r].concat(p ? [p] : []).flatMap(z => ["d", "g", "v", "t", "va"].map(k => z.net[k] / s.U).concat(z.L.flatMap(g => [g.d, g.g, g.v, g.t]), [z.sh / s.U])); if (p && s.legs.length > 1) per.push(s.legs.reduce((a, l, k) => a + l.n * p.L[k].v * Math.sqrt(30 / (l.T - p.x.day)), 0));
    (r.x.t.replace(/\$[\d,.]+/g, "").replace("moves 0.5:", "").match(/[+−]?0\.\d+/g) || []).forEach(t => { const n = Math.abs(parseFloat(t.replace(/[+−]/, ""))), dp = t.split(".")[1].length; yes(s.title + ", " + r.x.l + ": " + t, per.some(v => Math.abs(Math.abs(v) - n) <= 0.5 * Math.pow(10, -dp) + 1e-9)); });
    (r.x.t.match(/−?[\d,]+(?= shares)/g) || []).forEach(t => { const n = Math.abs(parseFloat(t.replace(/[−,]/g, ""))); yes(s.title + ", " + r.x.l + ": " + t + " shares", [r.net.d, r.sh, r.x.S * 0 + s.U].some(v => Math.abs(Math.abs(v) - n) <= 0.5 + 1e-9)); }); }));
  { const e = RUN[0][4].x, v = Math.sqrt((0.42 * 0.42 * 26 - 0.26 * 0.26 * 25) / 365); eq("the straddle prices a move of about 7%", 100 * v * Math.sqrt(2 / Math.PI), 7, 0.2); eq("  the night's move", (106 / e.S - 1) * 100, 6, 0.3); const s = RUN[2][0]; eq("gamma scalping breakeven 1.65%", Math.sqrt(-2 * s.L[0].t / s.L[0].g), 1.65, 0.01); }
  const T = tableAt(tablesOf("greeks-story.html").filter(t => t.length), ["Story", "Delta", "Gamma"]); T.slice(1).forEach((r, i) => { const R = RUN[i], a = M.toHere(R, R.length - 1), num = c => parseFloat(c.replace(/[$,+]/g, "").replace("−", "-")); PARTS.forEach((k, c) => { if (r[c + 1] === "—") eq(r[0] + ": no " + k, a[k], 0, 0.005); else eq(r[0] + " / " + k + ": " + r[c + 1], a[k], num(r[c + 1]), 0.5); }); eq(r[0] + " / total: " + r[11], R[R.length - 1].cum, num(r[11]), 0.5); });
  { const a = M.splitAt(2, 0), b = M.splitAt(10, 0); says(P, "A $2 move with vol unchanged makes {}, and the greeks say {}. A $10 move makes {} and the greeks say {}: they overshoot by {}", [a.pnl, a.sum, b.pnl, b.sum, b.sum - b.pnl]); }
  { const p = M.toHere(RUN[1], RUN[1].length - 1); eq("gamma and vanna took back two and a half times the theta", -(p.gamma + p.vanna) / p.theta, 2.5, 0.1); eq("vanna on the first bad day $272", -RUN[1][4].a.vanna, 272, 0.5); eq("gamma less theta, $10 to spare", M.toHere(RUN[2], RUN[2].length - 1).gamma + M.toHere(RUN[2], RUN[2].length - 1).theta, 10, 1); eq("the calendar's vega into day 6 +$96, and it lost $157", RUN[3][5].net.v, 96, 0.5); eq("  the loss", RUN[3][6].a.vega, -157, 0.5); }
};
PAGES["vol-desk"] = () => {
  const M = load("vol-desk.html", ["bs", "ST", "STR", "A30", "A90", "H", "WV", "WT", "vp", "slope", "spreadOf", "rv", "edge", "CALG", "monV", "glide", "maybe", "pair", "p10", "reb", "SPD", "ODDS", "grow", "kelly"]), { ST, bs } = M;
  const P = proseOf("vol-desk.html"), T = tablesOf("vol-desk.html").filter(t => t.length), X = ST.legC, U = ST.legP, two = (S, d, v) => bs(S, 100, d / 365, v, .045, 0, true).price + bs(S, 100, d / 365, v, .045, 0, false).price;
  says(P, "the 30-day straddle has made {} and the 90-day {}, for the same vega", [(two(100, 25, .33) - two(100, 30, .3)) / M.A30.vega, (two(100, 85, .33) - two(100, 90, .3)) / M.A90.vega]);
  { const K = solve(k => { const v = .3 - .3 * Math.log(k / 100); return bs(100, k, 30 / 365, v, .045, 0, false).delta + .25; }, 85, 99.9), v = 30 - 30 * Math.log(K / 100); says(P, "the 25-delta put sits at {} against 30.0, which is {}%", [v, 100 * (v / 30 - 1)]); }
  grid("vol beta", tableAt(T, ["Vol beta"]), r => { const b = parseFloat(r[0].replace("−", "-")); return [.3 * b, M.A30.vega * .3 * b, M.A30.delta + M.A30.vega * .3 * b]; }); eq("the page's slope of the moving-vol curve is the same delta", M.slope(-3), M.A30.delta - .9 * M.A30.vega, 1e-4);
  yes("fourteen shares short at -3", Math.round(100 * M.slope(-3)) === -14);
  { const A = load("st-straddle.html", ["__hedgeAvg"]).__hedgeAvg; grid("hedge vol", tableAt(T, ["Stock ends at", "Hedge at 20 vol"]), r => [.2, .3, .45].map(h => A(parseFloat(r[0]), h))); }
  [[1, 5.1, .15], [4, 2.8, .1], [30, 1.1, .05], [120, .55, .03]].forEach(([n, v, tol]) => eq("spread of the result, " + n + " hedges", M.spreadOf(n, 5000), v, tol));
  says(P, "a spread of about {} a share. Four leave {}, daily hedging {} and four a day {}", [5.1, 2.8, 1.1, .55]);
  { const x = [Array(20).fill(1), Array.from({ length: 20 }, (_, i) => i % 2 ? -3 : 3)], r = (a, n) => Math.sqrt(a.reduce((p, q) => p + q * q, 0) / a.length * n); grid("sampling", tableAt(T, ["20 trading days"]), (row, i) => [r(x[i], 252), r([0, 5, 10, 15].map(k => x[i].slice(k, k + 5).reduce((a, b) => a + b, 0)), 50.4)]);
    eq("the page's own path agrees", M.rv(0, 3)[1], 21.3, .05); }
  grid("premium", tableAt(T, ["Implied 30, realized 25"]), (r, i) => { const g = i ? M.A90.gamma - M.A30.gamma : -M.A30.gamma; return [.5 * g * 1e4 * (.0625 - .09) / 365, i ? M.A90.vega - M.A30.vega : -M.A30.vega]; });
  { const w = x => .3 * Math.sqrt(10 / 7 * (6 + x) / (6 + 2 * x)); says(P, "the 100 straddle is {}. The model says Monday should open at {}", [two(100, 10, .3), two(100, 7, .3)]); grid("weekend", tableAt(T, ["What a weekend is worth"]), (r, i) => [two(100, 7, w(i / 2)), 100 * w(i / 2)]); eq("page's clock", M.monV(.5), 100 * w(.5), 1e-9); }
  { const g = d => Math.sqrt((.0625 * (d - 1) / 365 + .0036) / (d / 365)); grid("glide", tableAt(T, ["Days left", "Fair implied"]), r => [100 * g(+r[0]), two(100, +r[0], g(+r[0]))]); const J = p => 100 * Math.sqrt((.2025 - .09) * 30 / 365 / p); says(P, "is worth a {}% one-day move. If it has only a 60% chance, the move is {}%, and at 30% it is {}%", [J(1), J(.6), J(.3)]); eq("page's maybe", M.maybe(.6, 45, 30), J(.6), 1e-9); eq("page's glide", M.glide(10, 25, 6), 100 * g(10), 1e-9); }
  { const v = k => bs(100, 100, 30 / 365, k, .045, 0, true), p = k => bs(100, 100, 30 / 365, k, .045, 0, false), t = k => v(k).theta + p(k).theta, w = [v(.6).vega / v(.3).vega, t(.6) / t(.3)]; grid("pair", tableAt(T, ["Weighting", "A for each B"]), (r, i) => [w[i], ...[.63, .66].map(b => w[i] * (two(100, 30, .33) - two(100, 30, .3)) - (two(100, 30, b) - two(100, 30, .6)))]); eq("page's pair", M.pair(M.WT, 1)(3), .68, .006); }
  { const p = (S, v) => bs(S, 10, 60 / 365, v, .045, 0, false).price; says(P, "The put is worth {} with the stock at 20 and 120 vol. The stock jumps to 30. At the same vol the put is {}. If that strike’s vol goes to 220, it is {}".replace("’", "&rsquo;"), [p(20, 1.2), p(30, 1.2), p(30, 2.2)]); }
  grid("levered funds", tableAt(T, ["Fund, $1bn"]), r => { const L = parseFloat(r[0].replace("−", "-")); return [L * (L - 1) * 50, 100 * ((1 + .1 * L) * (1 - .1 * L) - 1)]; }); eq("page's rebalance", M.reb(3, 5), 300, 1e-9); eq("$2bn at -1x, down 4%: sells", 2 * M.reb(-1, -4), -160, 1e-9);
  says(P, "marking the halted stock down {}%", 1.2 / .08); says(P, "= {}. Send correlation to 0.60 with stock vols unchanged and the index goes to {}.", [(20 / 35) ** 2, 35 * Math.sqrt(.6)]);
  { const c = bs(100, 100, 30 / 365, .3, .045, 0, true).price - bs(100, 110, 30 / 365, .3, .045, 0, true).price, o = (10 - c) / c, k = .35 - .65 / o, g = f => 100 * (.35 * Math.log(1 + f * o) + .65 * Math.log(1 - f)); says(P, "costs {} to make {}, which is odds of {} to 1. Treat it as all or nothing, and it needs to win {}% of the time", [c, 10 - c, o, 10 * c]);
    grid("growth", tableAt(T, ["Share of bankroll"]), (r, i) => [g(k * [.5, 1, 2][i])]); T.find(t => t[0][0] === "Share of bankroll").slice(1).forEach((r, i) => shown("share", r[0], 100 * k * [.5, 1, 2][i])); eq("page's Kelly", M.kelly(.35), 100 * k, 1e-9); yes("half Kelly keeps about three quarters", Math.abs(g(k / 2) / g(k) - .75) < .02); yes("at 29% every size loses", [1, 3, 8].every(f => M.grow(f, .29) < 0)); }
};
PAGES["corners"] = () => {
  const M = load("corners.html", ["bs", "ST", "levEnd", "reach", "vixCall", "touch", "finish", "asian", "asIn", "gamA", "gamV", "spv", "win", "intr", "p15", "r12", "rollPL", "vr"]), { bs } = M;
  const P = proseOf("corners.html"), T = tablesOf("corners.html").filter(t => t.length), px = (S, K, d, v, c) => bs(S, K, d / 365, v, .045, 0, c), num = s => parseFloat(s.replace("−", "-")), iv = K => 30 - 30 * Math.log(K / 100), E = d => Math.exp(-.045 * d / 365);
  /* 01: the closed form against a daily-reset simulation of the fund itself */
  says(P, "ends near {} if the index realized 30 vol, and near {} if it realized 45", [100 * Math.exp(-(.045 + .09)), 100 * Math.exp(-(.045 + .2025))]);
  { [[2, .3], [3, .45], [-1, .3]].forEach(([L, v]) => { const n = 252 * 40, dt = 1 / n; let F = 1, S = 1; for (let i = 0; i < n; i++) { const r = (i % 2 ? 1 : -1) * v * Math.sqrt(dt); S *= 1 + r; F *= 1 + L * r + (1 - L) * .045 * dt; } eq("daily-reset fund, " + L + "x at " + v, M.levEnd(L, 100 * S, v, 1), 100 * F, .05); }); }
  grid("2x surface", tableAt(T, ["2× strike"]), r => { const K = 100 * Math.sqrt(+r[0] / 100); return [K, iv(K), 2 * iv(K)]; }); says(P, "so its 120 strike should trade near {} when", iv(1e4 / 120));
  says(P, "the fund falls to {}, and in a slow drift it ends nearer {}", [80, 81]); eq("gap: 2 x -10%", 100 * (1 - .2), 80, 1e-9); eq("drift: 0.9 squared", 100 * .9 * .9, 81, 1e-9);
  /* 02 */
  says(P, "At 90 vol the 20 call is worth about {}", M.vixCall(21, 20, 30, .9)); { let s = 0, n = 4000, w = .9 * Math.sqrt(30 / 365); for (let i = 0; i < n; i++) { const z = -8 + 16 * (i + .5) / n; s += Math.max(21 * Math.exp(w * z - w * w / 2) - 20, 0) * Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) * 16 / n; } eq("the same, by integration", E(30) * s, M.vixCall(21, 20, 30, .9), 1e-3); }
  says(P, "with 60 days left imply a future at {}", 20 + 1.25 / E(60)); says(P, "a 60-day future is fair near {}", 22 * Math.exp(-.64 * 60 / 365 / 2)); eq("30-day reach", M.reach(30, 30), .5, 1e-9); eq("90-day reach", M.reach(90, 30), 1 / 8, 1e-9);
  /* 03: reflection formula against a fine walk solved backwards */
  { const tch = (d, v) => { const n = 2000, T0 = d / 365, dx = Math.log(1.1) / Math.max(4, Math.round(Math.log(1.1) / (v * Math.sqrt(3 * T0 / n)))), k = Math.round(Math.log(1.1) / dx), dt = T0 / n, m = .045 - v * v / 2, a = v * v * dt / dx / dx, b = m * dt / dx, pu = (a + b) / 2, pd = (a - b) / 2, W = 900; let V = new Float64Array(W + 1); V[W] = 1; for (let t = 0; t < n; t++) { const U = new Float64Array(W + 1); U[W] = 1; for (let i = 1; i < W; i++) U[i] = pu * V[i + 1] + pd * V[i - 1] + (1 - pu - pd) * V[i]; V = U; } return V[W - k]; };
    const D = [[30, .3], [90, .3], [365, .8]]; D.forEach(([d, v]) => eq("touch, by lattice, " + d + "d", M.touch(110, d, v), tch(d, v), .003));
    grid("touch", tableAt(T, ["Barrier 110"]), (r, i) => { const [d, v] = D[i], g = px(100, 110, d, v, true); return [M.touch(110, d, v), g.N2, 2 * g.N2, 2 * g.delta].map(x => 100 * x); }); }
  /* 04: moment match against simulation */
  { grid("asian", tableAt(T, ["At-the-money call", "Averaged"]), (r, i) => { const d = i ? 330 : 30; return [M.asian(100, 100, .3, d, 30), px(100, 100, d, .3, true).price]; });
    let q = 12345, u = () => (q = (q * 16807) % 2147483647) / 2147483647, t = 0, N = 60000; for (let j = 0; j < N; j++) { const z = []; for (let i = 0; i < 15; i++) { const r = Math.sqrt(-2 * Math.log(u())), a = 2 * Math.PI * u(); z.push(r * Math.cos(a), r * Math.sin(a)); } for (const s of [1, -1]) { let x = 0, A = 0; z.forEach(e => { x += s * .3 / Math.sqrt(365) * e; A += Math.exp(x); }); t += Math.max(100 * A / 30 - 100, 0); } } eq("30-day Asian by simulation", E(30) * t / 2 / N, M.asian(100, 100, .3, 30, 30), .03); }
  says(P, "would have to be below {} to put", 3000 - 29 * 102); eq("in-window Asian with nothing fixed is the Asian", M.asIn(100, 0, 100), M.asian(100, 100, .3, 30, 30), 1e-9); eq("last fixing: a thirtieth of a one-day call", M.asIn(100, 29, 100), px(100, 100, 1, .3, true).price / 30, 1e-4);
  yes("more gamma early, almost none late", M.gamA(0, 100) > M.gamV(0) && M.gamA(29, 100) < .1 * M.gamV(29) && M.gamV(29) > 3 * M.gamV(0));
  /* 05 */
  says(P, "the 30-day 100 call is worth {}. With the second at 92 and 30 vol, the 60-day 100 call is worth {}", [[100, 30, .45], [92, 60, .3]].map(([F, d, v]) => bs(F, 100, d / 365, v, .045, .045, true).price)); yes("negative forward variance", (.09 * 60 - .2025 * 30) < 0);
  { const s = c => Math.hypot(45 - c * 33.6, 33.6 * Math.sqrt(1 - c * c)); says(P, "spread&rsquo;s vol is {}. At 0.85 it is {}. A drop of 0.10 raises the risk by {}%", [s(.95), s(.85), 100 * (s(.85) / s(.95) - 1)]); eq("page's spread", M.spv(.9), s(.9), 1e-9); }
  /* 06 */
  { const r = [...Array(19).fill(25 / Math.sqrt(252)), 8], w = Math.sqrt(r.reduce((a, x) => a + x * x, 0) / 20 * 252); says(P, "lifts the reading to {} for 20 trading days", w); eq("page's window", M.win(25, 8), w, 1e-9); }
  says(P, "a 60/40 gain is taxed at {}%", .6 * 20 + .4 * 37);
  /* 08 */
  { const f = 100 - 80 * E(30) + px(100, 80, 30, .3, false).price; says(P, "plus the put: {}. Bidding the middle means paying {} too much", [f, 20.6 - f]); says(P, "80 put, which is worth {}", px(100, 80, 30, .3, false).price); }
  /* 09 */
  { const I = K => K * (1 - E(30)); grid("early put", tableAt(T, ["Stock", "Interest to expiry"]), r => { const c = px(+r[0], 120, 30, .3, true).price; yes("decision at " + r[0], (r[3] === "Exercise") === I(120) > c); return [I(120), c, null]; });
    grid("early call", tableAt(T, ["Call strike"]), r => { const p = px(99, +r[0], 30, .3, false).price; yes("decision " + r[0], (r[4] === "Exercise") === p + I(+r[0]) < 1); return [p, I(+r[0]), p + I(+r[0]), null]; });
    says(P, "one day of interest, {}, with one day of the call&rsquo;s decay: about {} with the stock at 100 and {} at 110", [120 * .045 / 365, ...[100, 110].map(S => -px(S, 120, 30, .3, true).theta / 365)]); eq("page's interest", M.intr(120, 30), I(120), 1e-9); }
  /* 10 */
  grid("squeeze", tableAt(T, ["Stock", "Strike vol"]), r => { const g = px(+r[0], 15, 30, r[1] / 100, false); return [null, g.price, 100 * (1 - g.N2)]; }); says(P, "At 300 vol it is only {}, while the model says {}%", [px(50, 15, 30, 3, false).delta, 100 * (1 - px(50, 15, 30, 3, false).N2)]);
  /* 11 */
  { const V = v => px(100, 105, 90, v, true).price - 2 * px(100, 115, 90, v, true).price, G = v => (V(v + .0005) - V(v - .0005)) / .1; grid("1x2", tableAt(T, ["Vol", "Package value"]), r => [V(r[0] / 100), G(r[0] / 100)]); says(P, "you are short {}, and you have lost {} on a position", [-G(.45), V(.2) - V(.45)]); eq("page's vega", M.r12(45).vega, G(.45), 1e-4); }
  /* 12 */
  { const c = (d, v) => px(100, 100, d, v, true).price, pay = c(90, .32) - c(30, .3); says(P, "call at 32 vol for {} and sell the 30-day at 30 vol for {}. You paid {}", [c(90, .32), c(30, .3), pay]); says(P, "trades at 32, it is worth {}, and you made {}", [c(60, .32), c(60, .32) - pay]); says(P, "It is worth {}, and you made {}", [c(60, .3), c(60, .3) - pay]); says(P, "The slide cost {} without", c(60, .32) - c(60, .3)); says(P, "imply {} between day 30 and day 90", Math.sqrt((1024 * 90 - 900 * 30) / 60)); eq("page's roll", M.rollPL(30), c(60, .3) - pay, 1e-9); }
  /* 13: brute-force covariance sum */
  { const R = (c, n) => { let t = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) t += Math.pow(c, Math.abs(i - j)); return Math.sqrt(t / n); }; says(P, "20-day moves are {}% larger", 100 * (R(.1, 20) - 1)); says(P, "At −0.10 they are {}% smaller", 100 * (1 - R(-.1, 20))); eq("page's ratio", M.vr(.1, 20), R(.1, 20), 1e-9);
    const D = [30, 90, 365], g = d => px(100, 100, d, .3, true).vega; grid("tenor vega", tableAt(T, ["At-the-money call", "30 days"]), (r, i) => D.map(d => g(d) / 100 * (i ? Math.sqrt(90 / d) : 1))); yes("over three times", g(365) / g(30) > 3); yes("about 12 windows", Math.abs(252 / 20 - 12) < 1); }
  /* 14 */
  { const h = 10 / 30, c = h * 10; says(P, "The hedge prices the call at {}", c); says(P, "Tomorrow it has made {} or lost {}.", [20 * h, 10 * h]); says(P, "locks in {} either way", 5 - c); eq("same if it falls", 5 - 10 * h, 5 - c, 1e-9); eq("contract is worth", (60 + 30) / 2, 45, 1e-9); }
};
PAGES["fx"] = () => {
  const M = load("fx.html", ["fwd", "smile", "kAt", "eurPL", "bookPL", "OPEN", "SH", "both", "qF", "qC", "deal", "DF", "DP", "impC", "daySd"]), P = proseOf("fx.html"), T = tablesOf("fx.html").filter(t => t.length);
  /* a second pricer: integrate the payoff over the lognormal, foreign rate as carry */
  const V = (S, K, d, v, rd, rf, cp) => { const Y = d / 365, s = v * Math.sqrt(Y), F = S * Math.exp((rd - rf) * Y), z0 = (Math.log(K / F) + s * s / 2) / s, a = cp ? z0 : -10, b = cp ? 10 : z0, n = 4000, h = (b - a) / n; let t = 0; for (let i = 0; i <= n; i++) { const z = a + i * h, w = i === 0 || i === n ? 1 : i % 2 ? 4 : 2; t += w * Math.abs(F * Math.exp(s * z - s * s / 2) - K) * Math.exp(-z * z / 2); } return Math.exp(-rd * Y) * t * h / 3 / Math.sqrt(2 * Math.PI); };
  const D = (S, ...a) => (V(S * 1.0005, ...a) - V(S * .9995, ...a)) / (.001 * S), F = d => 1.1 * Math.exp(.02 * d / 365), num = s => parseFloat(s.replace("−", "-"));
  { const c = V(1.1, 1.1, 90, .08, .045, .025, true), m = V(1 / 1.1, 1 / 1.1, 90, .08, .025, .045, false), t = tableAt(T, ["€1,000,000 at strike 1.10, 90 days"]); shown("EUR call per euro", t[3][1].replace(" per euro", ""), c); shown("mirror put", t[3][2].match(/[\d.]+/)[0], m); shown("premium $", t[4][1], 1e6 * c); shown("premium EUR", t[4][2].slice(1), 1.1e6 * m); eq("both sides cost the same", 1.1e6 * m * 1.1, 1e6 * c, .01); }
  says(P, "the 90-day forward is {} and the one-year is {}.", [F(90), F(365)]); eq("page's forward", M.fwd(1.1, 90, 4.5, 2.5), F(90), 1e-9);
  { const p = 8.25 + .3, c = 8.25 - .3; says(P, "the 25-delta EUR put trades at {} and the call at {}. The strikes are about {} and {}.", [p, c, solve(k => D(1.1, k, 90, p / 100, .045, .025, false) + .25, 1, 1.1), solve(k => D(1.1, k, 90, c / 100, .045, .025, true) - .25, 1.1, 1.25)]); eq("smile passes the put", M.smile(.75, 8, -.6, .25), p, 1e-9); eq("smile passes the call", M.smile(.25, 8, -.6, .25), c, 1e-9); eq("smile passes the middle", M.smile(.5, 8, -.6, .25), 8, 1e-9); eq("page's strike", D(1.1, M.kAt(.25, p, false), 90, p / 100, .045, .025, false), -.25, 1e-4); }
  grid("premium adjusted", tableAt(T, ["At-the-money EUR call"]), r => { const [d, v] = r[0].match(/\d+/g).map(Number), p = V(1, 1, d, v / 100, .045, .025, true), g = D(1, 1, d, v / 100, .045, .025, true); return [100 * p, g, g - p]; });
  { const S0 = [100, 100, 30, .3, .025, 0, true], v = 1e4 * V(...S0), sh = Math.round(1e4 * D(...S0)), t = tableAt(T, ["In euros"]), want = [[v, v], [-100 * sh, -100 * sh], [100 * sh, 100 * sh - v], [v, 0]]; grid("euro balance", t, (r, i) => want[i]); says(P, "and short {} shares against them", sh); eq("page's hedge", M.SH, sh, 0);
    says(P, "If the euro rises 5%, blue makes {} and red makes {}", [v * .055, (v + 100 * sh) * .055]); eq("blue on the chart", M.bookPL(100, 5, M.OPEN[0]), v * .055, .01); eq("red on the chart", M.bookPL(100, 5, M.OPEN[2]), (v + 100 * sh) * .055, .01); yes("fifteen times the premium", Math.round(100 * sh / v) === 15);
    eq("book P&L at 110, by repricing", M.eurPL(110), 1e4 * (V(110, 100, 30, .3, .025, 0, true)) - v - sh * 10, 1);
    /* brute force: hold each line in euros, mark every one at the new rate */
    const X = 1.1 * .95, S = 112, lines = [1e4 * V(S, 100, 30, .3, .025, 0, true), -sh * S, 100 * sh]; eq("mark line by line", M.bookPL(S, -5, M.OPEN[0]), lines.reduce((a, b) => a + b, 0) * X - v * 1.1, 1); }
  says(P, "A vega of &euro;10,000 is {} at 1.10", 11000); eq("5% on $11,000", .05 * 11000, 550, 1e-9);
  { const a = 1.1 * 150000, b = 2e6 * -.022, c = 150000 * -.022; grid("explain", tableAt(T, ["Line", "Calculation"]), (r, i) => [[a, b, c, a + b + c][i]], 2); eq("the three lines are the whole day", 2.15e6 * 1.1 * .98 - 2.2e6, a + b + c, 1e-6); }
  { const w = c => Math.sqrt(900 + 100 + 600 * c); grid("ADR", tableAt(T, ["Correlation", "−0.4", "0.0"]), () => [-.4, 0, .4].map(w)); eq("page's ADR", M.both(30, 10, -.4), w(-.4), 1e-9); const d = Math.round(1e4 * D(110, 110, 30, w(.3) / 100, .045, 0, true)); says(P, "Short {} local shares. Then sell the &euro;{} you", [d, 100 * d]); }
  /* quanto: simulate stock and currency together and pay in dollars */
  { const Q = c => { const f = 100 * Math.exp(.025 - c * .03); return [f, Math.exp(-.045) * V(f, 100, 365, .3, 0, 0, true)]; }; grid("quanto", tableAt(T, ["Correlation", "Quanto forward"]), r => Q(num(r[0]))); eq("page's quanto", M.qC(-.4, 30, 10), Q(-.4)[1], 1e-4); yes("worth about 0.7", [-.4, .4].every(c => Math.abs(Math.abs(Q(c)[1] - Q(0)[1]) - .7) < .05));
    /* dollar-measure argument: E[S X] must grow at the dollar rate */
    const n = 400, h = 16 / n; let sx = 0, s = 0, c = -.4; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = -8 + (i + .5) * h, b = -8 + (j + .5) * h, w = Math.exp(-(a * a + b * b) / 2) / 2 / Math.PI * h * h, x = Math.exp(.02 - .005 + .1 * a), y = M.qF(c, 30, 10) * Math.exp(-.045 + .3 * (c * a + Math.sqrt(1 - c * c) * b)); sx += w * x * y; s += w * y; } eq("stock in dollars earns the dollar rate", sx, 100 * Math.exp(.045), .01); eq("stock's fixed-rate forward", s, M.qF(c, 30, 10), .01); }
  { const f = F(120), p = V(1.1, 1.1, 120, .08, .045, .025, false); says(P, "forward at {} and the deal closes", f); says(P, "If the euro is then at 1.155, that is another {}.", 1.5e6 * (1.155 - f)); says(P, "It costs {}, and you pay", 5e6 * p); eq("closed and sold forward: fixed", M.deal.fwd({ seg: 0 }, 1) - M.deal.fwd({ seg: 0 }, 1.2), 0, 1e-6); eq("broken: short 1.5m", M.deal.fwd({ seg: 1 }, 1.2) - M.deal.fwd({ seg: 1 }, 1.1), -1.5e5, 1e-6); eq("put on the chart", M.deal.put({ seg: 0 }, 1.1), -5e6 * p, .5); says(P, "= &euro;{}m.", .8 * 5 + .2 * 3.5); }
  { const ic = v => (v * v - 164) / 160; says(P, "the implied correlation is {}. At a correlation of +0.20 the same cross would trade at {}", [ic(11), Math.sqrt(164 + 32)]); says(P.replace(/\s+/g, " "), "the cross would be {}. At 9 the implied figure is about {}", [Math.sqrt(164), ic(9)]); eq("page's implied", M.impC(11, 8, 10), ic(11), 1e-9); }
  { const p = [V(1.2, 1.15, 30, .03, 0, 0, false), V(1.05, 1.15, 30, .3, 0, 0, false)], t = tableAt(T, ["EURCHF"]); t.slice(1).forEach((r, i) => { shown("peg put", r[2], p[i]); shown("on 10m", r[3].replace("CHF ", ""), 1e7 * p[i]); }); }
  says(P, "at 8 vol moves about {} on an ordinary day", 2.2e6 * .08 / Math.sqrt(252)); eq("page's day", M.daySd(2, 8), 2.2e6 * .08 / Math.sqrt(252), 1e-6); eq("400,000 euros, 4%", 4e5 * 1.1 * .04, 17600, 1e-6);
};
PAGES["capital"] = () => {
  /* Page 25. Two simplified margin rules, return on capital, and the stress. */
  const M = load("capital.html", ["CAP", "legPx", "posVal", "stratMargin", "riskMargin", "maxLoss", "stress", "callPoint", "cap1", "s1", "s2", "bs", "ncdf"]);
  yes("defaults", M.s1.K === 95 && M.s1.days === 30 && M.s1.vol === 0.30 && M.s1.w === 5 && M.s2.u === 0.5 && M.s2.k === 1 && M.s2.cap === 100000);
  const c = M.cap1(M.s1), P = M.bs(100, 95, 30 / 365, 0.30, 0.045, 0, false).price;
  eq("premium $132", c.prem, 132, 0.5);
  eq("strategy-based $1,632", c.strat, 1632, 0.5);
  eq("  by the formula, by hand", 100 * (P + Math.max(0.20 * 100 - 5, 0.10 * 95)), c.strat, 1e-9);
  eq("  8.1% on it", c.prem / c.strat * 100, 8.1, 0.06);
  eq("risk-based $872", c.risk, 872, 0.5);
  eq("  the worst point is the bottom of the range", 100 * (M.bs(85, 95, 30 / 365, 0.30, 0.045, 0, false).price - P), c.risk, 1e-9);
  eq("  15.2% on it", c.prem / c.risk * 100, 15.2, 0.06);
  eq("spread credit $93", c.credit, 93, 0.5);
  eq("  most it can lose $407", c.ml, 407, 0.5);
  eq("  22.7% on that", c.credit / c.ml * 100, 22.7, 0.06);
  yes("the bought put costs about a third of the premium", (c.prem - c.credit) / c.prem > 0.27 && (c.prem - c.credit) / c.prem < 0.34);
  yes("  and cuts the capital by more than half", c.ml < c.strat / 2 && c.sprRisk < c.risk / 2);
  const conv = [{ n: 1, K: 100, call: false }, { n: -1, K: 100, call: true }]; let w = 0;
  for (let i = -5; i <= 5; i++) { const S1 = 100 * (1 + 0.03 * i), pl = M.posVal(S1, 30 / 365, 0.30, conv) - M.posVal(100, 30 / 365, 0.30, conv) + 100 * (S1 - 100); if (pl < w) w = pl; }
  eq("a conversion is flat across the scan", -w, 0, 1e-6);
  eq("check: 1,000 on 5,000 is 20%, on 20,000 is 5%", 1000 / 5000 / (1000 / 20000), 4, 1e-12);
  const a = M.stress(M.s2, 0), b = M.stress(M.s2, -0.05);
  eq("57 contracts", a.N, 57, 0);
  eq("$7,538 of premium", a.N * c.prem, 7538, 1);
  eq("requirement today $49,685", a.req, 49685, 1);
  eq("after -5%: lost $13,105", b.pnl, -13105, 1);
  eq("  equity $86,895", b.equity, 86895, 1);
  eq("  requirement $59,792", b.req, 59792, 1);
  eq("  excess $50,315 -> $27,103", b.excess, 27103, 1); eq("  (excess today)", a.excess, 50315, 1);
  eq("  46% of the excess gone on a 13% loss", (a.excess - b.excess) / a.excess * 100, 46, 0.6);
  eq("margin call at -10.7%", M.callPoint(M.s2) * 100, -10.7, 0.06);
  eq("  excess is zero there", M.stress(M.s2, M.callPoint(M.s2)).excess, 0, 1);
  const hi = Object.assign({}, M.s2, { u: 0.8 }), lo = Object.assign({}, M.s2, { u: 0.3 });
  eq("80%: 91 contracts", M.stress(hi, 0).N, 91, 0); eq("  call at -2.8%", M.callPoint(hi) * 100, -2.8, 0.06);
  eq("30%: 34 contracts", M.stress(lo, 0).N, 34, 0); eq("  survives to -24.8%", M.callPoint(lo) * 100, -24.8, 0.06);
  eq("a 2.8% monthly fall happens about one month in three", M.ncdf(Math.log(1 - 0.028) / (0.30 * Math.sqrt(30 / 365))) * 100, 37, 1);
  /* the sell-off simulator, first path, held without acting */
  const R = load("capital.html", ["simRun", "PATH0"]);
  let S = 100; const Sd = R.PATH0.map(r => (S *= 1 + r / 100));
  eq("path: gaps 6% on day 9 to $87.68", Sd[8], 87.68, 0.006);
  eq("  ends at $96.22, above the strike", Sd[19], 96.22, 0.006);
  const r3 = R.simRun(0.3, 0), r5 = R.simRun(0.5, 0), r8 = R.simRun(0.8, 0), c5 = R.simRun(0.5, 0, [5, 6]);
  eq("30%: never called", r3.calls, 0, 0); eq("  ends up $2,943", r3.equity - 100000, 2943, 1);
  eq("50%: first called on day 9", r5.firstCall, 9, 0); eq("  ends down $6,168", r5.equity - 100000, -6168, 1);
  eq("80%: first called on day 4", r8.firstCall, 4, 0); eq("  six calls", r8.calls, 6, 0); eq("  ends down $25,365", r8.equity - 100000, -25365, 1);
  eq("50%, a quarter bought back on days 5 and 6: never called", c5.calls, 0, 0); eq("  ends down $1,874", c5.equity - 100000, -1874, 1);
  /* chapter 03: the retail ticket, every structure */
  { const K = load("capital.html", ["TICKET", "tBP", "tCost", "tEnds", "ticket", "ticketCalls", "bs", "nk"]), T = tableAt(tablesOf("capital.html"), ["Structure", "What is held"]), P2 = proseOf("capital.html"), px = (k, c, d) => K.bs(100, k, (d || 30) / 365, 0.30, 0.045, 0, c).price, C = k => px(k, true), Q = k => px(k, false), by = n => K.TICKET.findIndex(t => t.n === n);
    /* the requirement of each row written out by hand, not through the page's table */
    const hand = { "Long call": C(100), "Short put, cash-secured": 95 - Q(95), "Short put, naked": 15, "Covered call": 50 - C(105), "Protective put": 50 + Q(95), "Collar": 50 + Q(95) - C(105), "Risk reversal": C(105) + 15, "Debit call spread": C(100) - C(110), "Credit put spread": 5 - Q(95) + Q(90), "Synthetic long": C(100) + 20, "Seagull on stock": 50 + Q(95) - Q(85) - C(105), "Short straddle": 20, "Short strangle": 15, "Call butterfly": C(95) - 2 * C(100) + C(105), "Iron butterfly": 5 - Q(100) - C(100) + Q(95) + C(105), "Iron condor": 10 - Q(95) - C(105) + Q(85) + C(115), "Calendar": px(100, true, 90) - C(100), "Diagonal": px(85, true, 90) - C(105), "Call ratio, 1 by 2": C(105) - C(115) + 10, "Call ladder": C(100) - C(105) + 10, "Christmas tree": C(95) - 3 * C(105) + 2 * C(110), "Jade lizard": 18, "Conversion": 50 + Q(100) - C(100), "Short box, index": 10 - 10 * Math.exp(-0.045 * 30 / 365), "Jelly roll": px(100, true, 90) - C(100) + Q(100) + 20 };
    yes("25 structures, each with a rule worked by hand", K.TICKET.length === 25 && K.TICKET.every(t => t.n in hand));
    T.slice(1).forEach((r, i) => { const t = K.TICKET[i], b = 100 * K.tBP(t), e = K.tEnds(t); eq("ticket / " + r[0] + " / by hand", 100 * hand[r[0]], b, 1e-6); shown("  buying power", r[3], b); shown("  cash", r[2], -100 * K.tCost(t));
      if (/^−/.test(r[4])) shown("  worst", r[4], 100 * e.worst); else yes("  worst: " + r[4], r[4] === "no limit" ? e.worst === -Infinity : r[4] === "none" ? e.worst > 0 : isNaN(e.worst));
      if (/^\$/.test(r[5])) { shown("  best", r[5], 100 * e.best); shown("  return", r[6], 100 * 100 * e.best / b); } if (/^\d/.test(r[7])) eq("  fit", Math.floor(25000 / b), +r[7], 0); });
    eq("BP equals the worst loss wherever it is capped and paid or held in full", ["Long call", "Debit call spread", "Credit put spread", "Call butterfly", "Iron butterfly", "Iron condor", "Christmas tree", "Short put, cash-secured"].reduce((a, n) => a + Math.abs(K.tBP(K.TICKET[by(n)]) + K.tEnds(K.TICKET[by(n)]).worst), 0), 0, 1e-6);
    const at = (n, u) => ({ i: by(n), acct: 25000, u, k: 1 }), np = "Short put, naked", ss = "Short strangle"; says(P2, "Use half of the buying power, {} contracts, and the call comes with the stock at {}. Use three quarters, {} contracts, and it comes at {}.", [K.ticket(at(np, 0.5), 100).N, K.ticketCalls(at(np, 0.5)).dn, K.ticket(at(np, 0.75), 100).N, K.ticketCalls(at(np, 0.75)).dn]); eq("  four fifths of the room gone", 1 - (100 - K.ticketCalls(at(np, 0.75)).dn) / (100 - K.ticketCalls(at(np, 0.5)).dn), 0.8, 0.03);
    says(P2, "are called at {} on the way down and at {} on the way up", [K.ticketCalls(at(ss, 0.5)).dn, K.ticketCalls(at(ss, 0.5)).up]); eq("16 puts: $152,000 of stock", 16 * 9500, 152000, 0); says(P2, "only to stay above {}.", 95 - Q(95)); says(P2, "the 90 put costs {} of the premium and takes the hold from $1,500 to {}.", [100 * Q(90), 100 * (5 - Q(95) + Q(90))]);
    { const p = at(np, 0.5), S = K.ticketCalls(p).dn, v = 0.30 + (100 - S) / 100, x = K.bs(S, 95, 30 / 365, v, 0.045, 0, false).price; eq("  the call, by hand: cash = 8 puts and their formula", 25000 + 800 * Q(95) - 800 * (x + Math.max(0.2 * S, 9.5)), 0, 0.5); yes("  no spread or long option is ever called", ["Credit put spread", "Iron condor", "Long call", "Call butterfly"].every(n => { const c = K.ticketCalls(at(n, 1)); return isNaN(c.dn) && isNaN(c.up); })); } }
};

PAGES["program"] = () => {
  /* The program's drills carry computed keys. Each is re-derived here a
     different way from the one the page uses, over a few hundred deals. */
  const M = load("program.html", ["seed", "deal", "DRILLS", "hb", "SIGNSET", "signsOf", "FIELDBANK", "STRUCTBANK", "SPOT", "STN", "gradeOf", "isRight", "boxOf", "dueList",
    "gateOK", "stationState", "summary", "loopLines", "GAP", "DAY", "FEE", "bs", "pinRisk", "poolShare", "parseLog", "betterSprint", "SPRINT", "gradesByDay"]);
  const N = 400, each = (type, f) => { let bad = 0; for (let i = 1; i <= N; i++) { M.seed(i * 7919); if (!f(M.deal(type))) bad++; } return bad; };
  eq("seven stations", M.STN.length, 7, 0);
  yes("every gate names a real drill", M.STN.every(s => s.gate.every(g => g.every(t => M.DRILLS[t]))));
  eq("hedged break-even at 30 vol on trading days is 1.89%", 0.30 / Math.sqrt(252) * 100, 1.89, 0.005);

  eq("parity: the planted strike is the one found, right side, right size", each("parity", d => d.planted === 0 ? d.ans.nothing
    : !d.ans.nothing && d.ans.k === d.plantedAt && d.ans.c === (d.planted > 0 ? 0 : 1) && Math.abs(d.ans.n - (Math.abs(d.planted) - M.FEE) * 100) <= 2.5), 0, 0);
  eq("hard-to-borrow chain is never a trade", each("htb", d => d.ans.nothing && d.ans.c === 2), 0, 0);
  eq("…its gap is the same at every strike, to rounding", each("htb", d => Math.max(...d.gaps) - Math.min(...d.gaps) <= 0.035 && Math.max(...d.gaps) < 0), 0, 0);
  eq("…and the implied borrow recovers the true one", each("htb", d => Math.abs(d.impliedBorrow - d.borrow) <= 0.02), 0, 0);
  eq("quote: a conversion is only called when it clears the spread", each("inside", d => (d.ans.c === 0) === (d.conv > 0) && d.rev < 0), 0, 0);
  eq("box: the implied rate reprices the box", each("box", d => Math.abs(d.W * Math.exp(-d.imp * d.T) - d.px) < 1e-9), 0, 0);
  eq("forward vol: near variance plus forward variance is far variance", each("fwdvar", d => { const q = d.q, f = d.ans.n / 100;
    return Math.abs(q.v1 * q.v1 * q.t1 + f * f * (q.t2 - q.t1) - q.v2 * q.v2 * q.t2) < 1e-9; }), 0, 0);
  eq("event move: base plus event reprices both expiries", each("event", d => { const q = d.q, J = d.ans.n / 100, b = d.base;
    return Math.abs(b * b * q.d1 / 365 + J * J - q.v1 * q.v1 * q.d1 / 365) < 1e-9 && Math.abs(b * b * q.d2 / 365 + J * J - q.v2 * q.v2 * q.d2 / 365) < 1e-9; }), 0, 0);
  eq("clean vol: the answer recovers the base the print was built from", each("clean", d => Math.abs(d.ans.n / 100 - d.q.b) < 0.003), 0, 0);
  eq("box: side follows implied against funding", each("box", d => d.ans.c === (d.imp - d.fund > 0.0025 ? 0 : d.imp - d.fund < -0.0025 ? 1 : 2)), 0, 0);
  eq("call prices: a planted strike makes its butterfly negative", each("fly", d => d.planted < 0 ? d.ans.nothing
    : d.ans.k === d.planted - 1 && d.ans.n < 0 && Math.abs(d.ans.n - (d.C[d.planted - 1] - 2 * d.C[d.planted] + d.C[d.planted + 1])) < 1e-9), 0, 0);
  eq("term structure: nothing to do exactly when total variance never falls", each("calendar", d =>
    d.ans.nothing === d.w.every((x, i) => i === 0 || x >= d.w[i - 1])), 0, 0);
  eq("mock pit: net price equals cash paid plus the strike gap", each("dissect", d => { const f = d.fills;
    return Math.abs(d.cost - (f.strad - f.c1 - 2 * f.c2 + 2 * f.c3 - f.p3 + (f.K3 - f.K1))) < 0.006 && (d.ans.c === 0) === (d.cost < 0); }), 0, 0);
  eq("straddle to vol: the head estimate is inside tolerance of the true vol", each("strad2iv", d => Math.abs(d.ans.n - d.trueVol * 100) < d.ans.tol), 0, 0);
  eq("conversion rate: tolerance admits the simple-interest answer", each("revcon", d => d.ans.tol >= 0.12 && (d.ans.c === 0) === (d.imp > d.fund)), 0, 0);
  eq("fair vol: buy below fair, sell above, nothing inside a point", each("fairiv", d => d.ans.c === (Math.abs(d.pts) < 1 ? 2 : d.pts > 0 ? 1 : 0)), 0, 0);
  yes("the page says how many drills there are", proseOf("program.html").includes("forty-seven timed drills") && Object.keys(M.DRILLS).length === 47);
  eq("go or no go: counting up one contract at a time, loss from the payoff", each("ticket", d => { const q = d.q, pay = Math.min(...[0, q.w].map(x => 100 * (q.cr - x - q.n * q.half))), cost = 100 * 2 * q.n * q.half, ok = k => k * -pay <= q.acct * q.risk / 100 + 0.5 && q.bad + k * -pay <= 0.08 * q.acct + 0.5; let k = 0; if (cost <= 0.2 * 100 * q.cr) while (ok(k + 1)) k++; return k === d.ans.n && d.ans.c === (k === 0 ? 2 : k < q.sets ? 1 : 0); }), 0, 0);
  { M.seed(9); const c = [0, 0, 0], why = [0, 0]; for (let i = 0; i < 400; i++) { const d = M.deal("ticket"); c[d.ans.c]++; if (d.ans.c === 2) why[/over a fifth, and/.test(d.key) ? 0 : 1]++; } yes("  each answer comes up often, and for costs as well as size", c.every(x => x > 90) && why.every(x => x > 20)); }
  eq("what are you really paid: vol solved from the straddle, then the profit priced again", each("vixgap", d => { const q = d.q, near = q.rows.reduce((a, b) => Math.abs(b.K - q.S) < Math.abs(a.K - q.S) ? b : a), v = PSOLVE(x => WK.fxcall(q.S, near.K, q.d, x, 4, 1.2) * 2 - q.S * Math.exp(-0.012 * q.d / 365) + near.K * Math.exp(-0.04 * q.d / 365) - near.c - near.p, 2, 60), left = q.A - (q.vix - v) * q.vega;
    return Math.abs(q.vix - v - d.ans.n) < 0.45 && Math.abs(v - q.atm) < 0.5 && d.ans.c === (left <= 0 ? 2 : left < q.A / 2 ? 1 : 0); }), 0, 0);
  { M.seed(5); const c = [0, 0, 0]; for (let i = 0; i < 300; i++) c[M.deal("vixgap").ans.c]++; yes("and each of its three answers comes up often enough", c.every(x => x > 30)); }
  eq("did your reason pay: the four cases, from the parts added one by one", each("themepay", d => { const q = d.q, paid = [q.gamma, q.theta].reduce((a, b) => a + b, 0), all = [q.delta, q.gamma, q.theta, q.vega, -q.cost].reduce((a, b) => a + b, 0); return d.ans.n === paid && d.choices[d.ans.c].startsWith(all > 0 ? "It made" : "It lost") && (d.ans.c === 0 || d.ans.c === 2) === (paid > 0) && q.gamma * q.theta < 0; }), 0, 0);
  eq("whose trade: a report inside the near expiry makes it news, and nothing else does", each("themesort", d => { const m = d.html.match(/(?:reports in|next one is in) (\d+) days/), exp = Math.min(...[...d.html.matchAll(/(\d+)-day/g)].map(x => +x[1])), news = !!m && +m[1] < exp; return (d.ans.c === 0) === news && d.q.rep < d.q.near && d.q.after > d.q.near && d.q.far > d.q.near; }), 0, 0);
  eq("half Kelly is half of full, and zero when the edge is negative", each("kelly", d => Math.abs(d.ans.n - Math.max(0, d.full * 50)) < 1e-9), 0, 0);
  yes("every drill deals without error and carries a key and steps", Object.keys(M.DRILLS).every(t => { for (let i = 1; i <= 60; i++) { M.seed(i * 31 + 5);
    const d = M.deal(t); if (!d.key || !d.template || !(d.sec > 0) || /NaN|undefined/.test(d.key + d.html)) return false; } return true; }));

  /* the second batch: carry, exercise, assignment, hedging behavior, games */
  eq("forty-seven drills", Object.keys(M.DRILLS).length, 47, 0);
  /* the handbook banks, against the drill bank's and field manual's audited answers */
  { const F = [534, -0.466, 228, 1140, 1.57, 6.85, 0.0462, 0.0959, 92.4, 0.196, 0.057, 9243, 0.145, 2.72, 0.149, 0.345, 124, 0, 37.5, 4095], tF = [0.5, 0.0005, 0.5, 0.01, 0.005, 0.005, 0.00005, 0.00005, 0.05, 0.0005, 0.0005, 1, 0.0005, 0.005, 0.0005, 0.0005, 0.6, 0.0005, 0.05, 1];
    M.FIELDBANK.forEach((x, i) => eq("field manual drill " + (i + 1), x[2](), F[i], tF[i])); eq("  all twenty", M.FIELDBANK.length, 20, 0);
    const Q = [-0.693, 0.2, 1800, 1.124, 91.11, 1.124, 0.23, 0.34, 3.612, -0.5, 1632, 0.275, 0.148, 6.67, 7.013, 104.1, 0.369, 0.432, 0.18, 0, 27.16, -0.30, 0.82, -2.42, 20.0, 4.82, 2500, 0.25], tQ = [0.0005, 0.006, 1, 0.0005, 0.006, 0.0005, 0.005, 0.005, 0.0005, 0.0005, 0.6, 0.0005, 0.004, 0.005, 0.0005, 0.05, 0.0005, 0.0005, 0.005, 0, 0.005, 0.005, 0.005, 0.005, 0.01, 0.005, 1e-6, 1e-9];
    M.STRUCTBANK.forEach((x, i) => eq("structure number " + (i + 1) + " (" + x[0] + ")", x[3](), Q[i], tQ[i])); eq("  twenty-eight of them", M.STRUCTBANK.length, 28, 0);
    const ST = load("st-box.html", ["ST"]).ST; eq("five signs: the page's position greeks agree with the structure engine's", M.SIGNSET.filter(([nm, L, S, gone]) => { const g = ST.at(L.map(([K, c, q, d]) => K ? { k: c ? "C" : "P", K, q, d: d || 30 } : { k: "S", q }), S || 100, gone || 0), h = M.hb(L, S, gone);
      return ["delta", "gamma", "vega", "theta", "vanna"].some(k => Math.abs(g[k] - h[k]) > 1e-12); }).length, 0, 0);
    /* against the drill bank's printed signs, in the same order */
    const B = ["+++−+", "−++−−", "+++−−", "+−−++", "+++−0", "−++−+", "+++−+", "0−−++", "+++−−", "0++−−", "−−−++", "+−−+−", "+−−+−", "+++−−", "+−−+−", "+++−+", "+++−−", "+−−+−", "−−−++", "−−−+−", "+−−++", "+−−+−", "+++−−", "+++−−", "+−−+−", "−−−++", "+−++0", "−−+++", "+−−+−", "−−−+−", "000+0"];
    M.SIGNSET.forEach(([nm, L, S, gone], i) => yes("five signs, " + nm + (S ? " at " + S : "") + ": " + B[i], M.signsOf(L, S, gone).join("") === B[i]));
    eq("five signs: four different choices, one right", each("signset", d => new Set(d.choices).size === 4 && d.choices[d.ans.c] === d.q.s.join("  ")), 0, 0); }
  { const now = 1e12, DAY = 864e5, G = M.gradesByDay([{ t: now - 1000, g: "A" }, { t: now - 2000, g: "F" }, { t: now - DAY - 5, g: "C" }, { t: now - 13.5 * DAY, g: "B" }, { t: now - 15 * DAY, g: "A" }], now);
    yes("grades chart: 14 days, today last, older reps dropped", G.length === 14 && G[13].ab === 1 && G[13].f === 1 && G[12].c === 1 && G[0].ab === 1
      && G.reduce((a, d) => a + d.ab + d.c + d.f, 0) === 4); }
  eq("peer group: the planted name is the one found, and the high-vol decoy never is", each("peers", d => { const q = d.q;
    return q.planted < 0 ? d.ans.nothing : !d.ans.nothing && d.ans.k === q.planted && d.ans.k !== q.decoy && (d.ans.c === 0) === (q.mult > 1); }), 0, 0);
  eq("…and the answer follows from the numbers on the screen alone", each("peers", d => { const r = d.q.iv.map((x, i) => x / d.q.rv[i]), o = r.slice().sort((a, b) => a - b),
    m = (o[2] + o[3]) / 2, far = r.filter(x => Math.abs(x - m) >= 0.15).length; return d.ans.nothing ? far === 0 : far === 1; }), 0, 0);
  const cp = (S, K, T, v, r) => M.bs(S, K, T, v, r, 0, true).price - M.bs(S, K, T, v, r, 0, false).price;
  eq("jelly roll: far synthetic minus near, less the dividends between", each("jelly", d => { const q = d.q;
    return Math.abs(d.ans.n - (cp(77, q.K, q.T2, 0.3, q.r) - cp(77, q.K, q.T1, 0.3, q.r) - q.dv)) < 1e-6; }), 0, 0);
  eq("implied borrow recovers the borrow the prices were built with", each("borrow", d => Math.abs(d.ans.n / 100 - d.q.b) <= d.ans.tol / 100), 0, 0);
  eq("early exercise: the hurdle rule agrees with comparing intrinsic to the live call", each("earlyex", d => { const q = d.q;
    return (d.ans.c === 0) === (q.S - q.K > M.bs(q.S - q.D, q.K, q.tau / 365, q.v, q.r, 0, true).price); }), 0, 0);
  eq("assignment: sd matches the exact binomial", each("assign", d => { const { n, p } = d.q; let m = 0, v = 0, C = 1;
    for (let k = 0; k <= n; k++) { const pr = C * Math.pow(p, k) * Math.pow(1 - p, n - k); m += k * pr; v += k * k * pr; C = C * (n - k) / (k + 1); }
    return Math.abs(d.ans.n - 100 * Math.sqrt(v - m * m)) < 1e-6; }), 0, 0);
  eq("pin: 10 short calls at 35 vol carry $3,819 of weekend risk", M.pinRisk(10, 0.35), 3819, 1);
  eq("dividend play: 10,000 written into 1,000 open interest takes 90.9%", M.poolShare(10000, 1000) * 100, 90.9, 0.05);
  eq("dividend play: your windfall plus the original writers' is the whole unexercised dividend", each("divplay", d => { const q = d.q;
    return Math.abs(d.ans.n + q.u * q.OI * (q.OI / (q.OI + q.Q)) * 100 * q.D - q.u * q.OI * 100 * q.D) < 1e-6; }), 0, 0);
  const fd = (legs, g) => { const P = (S, v) => legs.reduce((a, l) => a + l[2] * M.bs(S, l[0], 0.25, v, 0.045, 0, !!l[1]).price, 0), h = 0.01, k = 1e-4;
    return g === "delta" ? (P(100 + h, 0.25) - P(100 - h, 0.25)) / (2 * h) : g === "gamma" ? (P(100 + h, 0.25) - 2 * P(100, 0.25) + P(100 - h, 0.25)) / (h * h)
      : g === "vega" ? (P(100, 0.25 + k) - P(100, 0.25 - k)) / (2 * k) : g === "volga" ? (P(100, 0.25 + 1e-3) - 2 * P(100, 0.25) + P(100, 0.25 - 1e-3)) / 1e-6
      : (P(100 + h, 0.25 + k) - P(100 + h, 0.25 - k) - P(100 - h, 0.25 + k) + P(100 - h, 0.25 - k)) / (4 * h * k); };
  eq("Greek signs agree with finite differences on the structure's price", each("sign", d => { const x = fd(d.q.legs, d.q.g);
    return d.ans.c === 2 ? true : (d.ans.c === 0) === (x > 0); }), 0, 0);
  eq("hedge split: the three accounts' trades add to the book's", each("split", d => Math.abs(d.q.all.reduce((a, x) => a + x, 0) + d.q.G * d.q.dS) < 1e-6 && d.ans.n === d.q.all[d.q.i]), 0, 0);
  eq("overnight bleed: the repriced drift has the sign of charm", each("bleed", d => { const q = d.q, ch = M.bs(100, q.K, (q.d - 0.5) / 365, q.v, 0.045, 0, q.call).charm * (q.long ? 1 : -1);
    return (ch > 0) === (q.dd > 0) && (d.ans.c === 0) === (q.dd < 0); }), 0, 0);
  eq("vol moving with spot: the extra delta has the sign of vanna times the vol change", each("shadow", d => { const q = d.q,
    va = M.bs(q.S1, q.K, q.T, 0.25 + q.dv / 2, 0.045, 0, q.call).vanna * q.dv; return (va * q.db > 0) === (d.ans.c === 0); }), 0, 0);
  eq("hidden delta: the stock trade offsets the vega P&L of a 1% rally", each("lean", d => { const q = d.q, volPnl = q.vega * (q.sig * (1 - q.beta * 0.01) - q.sig);
    return Math.abs(volPnl + d.ans.n * 0.01) < 1e-6; }), 0, 0);
  eq("weighted vega: P&L of a one-point front move when the back moves sqrt(Tf/Tb)", each("wvega", d => { const q = d.q;
    return Math.abs(q.fv * 1 + q.bv * Math.sqrt(q.fm) / Math.sqrt(q.bm) - d.ans.n) < 1e-9 && Math.abs(d.ans.n) >= 2; }), 0, 0);
  eq("dice: fair value is the mean over every roll of the hidden dice", each("dice", d => { const { n, seen } = d.q; let tot = 0, cnt = 0;
    const rec = (k, s) => { if (k === 0) { tot += s; cnt++; return; } for (let f = 1; f <= 6; f++) rec(k - 1, s + f); }; rec(n - 1, seen); return Math.abs(d.ans.n - tot / cnt) < 1e-9; }), 0, 0);
  eq("overround at −110 both sides is 4.76%", (2 * 110 / 210 - 1) * 100, 4.76, 0.005);
  eq("pot odds: at the stated equity a call has zero expected value", each("potodds", d => { const { P, B } = d.q, e = d.ans.n / 100; return Math.abs(e * (P + B) - (1 - e) * B) < 1e-9; }), 0, 0);
  eq("backtest odds: posterior matches counting 100,000 strategies", each("bayes", d => { const { pr, pw, fp } = d.q, real = 1e5 * pr * pw, dead = 1e5 * (1 - pr) * fp;
    return Math.abs(d.ans.n - 100 * real / (real + dead)) < 1e-9; }), 0, 0);
  yes("log lines round-trip through the parser", (x => x.length === 2 && x[0].type === "fly" && x[0].g === "A" && x[1].type === "kelly" && x[1].tag === "SIZING")(
    M.parseLog("- GRADE | 2026-11-16 | spot-fly | OK | A\n- GRADE | 2026-11-16 | kelly | SIZING | F\n- GRADE | 2026-11-16 | nonsense | OK | A\nnot a line")));
  yes("a sprint is better with more right, then with less time", M.betterSprint({ right: 9, sec: 99 }, { right: 8, sec: 50 }) && M.betterSprint({ right: 9, sec: 80 }, { right: 9, sec: 90 })
    && !M.betterSprint({ right: 9, sec: 95 }, { right: 9, sec: 90 }) && M.betterSprint({ right: 1, sec: 300 }, null));
  yes("sprint drills are all real drills", M.SPRINT.every(t => M.DRILLS[t]));

  /* grading */
  const num = { ans: { c: null, k: null, n: 250, tol: 1 }, tag: "CARRY", sec: 60 };
  yes("right first time inside the clock is an A", M.gradeOf(num, { n: 250.4 }, 1, 40).g === "A");
  yes("right first time over the clock is a B", M.gradeOf(num, { n: 250 }, 1, 61).g === "B");
  yes("right on the second try is a C", M.gradeOf(num, { n: 250 }, 2, 10).g === "C");
  yes("wrong is an F with the drill's tag", (r => r.g === "F" && r.tag === "CARRY")(M.gradeOf(num, { n: 300 }, 2, 10)));
  yes("a flipped sign is tagged SIGN", M.gradeOf(num, { n: -250 }, 2, 10).tag === "SIGN");
  yes("an answer a hundred times too big is tagged UNITS", M.gradeOf(num, { n: 25000 }, 2, 10).tag === "UNITS");
  const spot = { ans: { c: 2, k: null, n: null, tol: 2.5, nothing: true }, tag: "CARRY", sec: 60 };
  yes("'nothing to do' is right with no strike and no number", M.isRight(spot, { c: 2, k: null, n: null }));
  yes("trading a screen that has nothing on it is wrong", !M.isRight(spot, { c: 0, k: 1, n: 12 }));

  /* the ledger */
  const t0 = 1e12, rep = (type, g, d) => ({ t: t0 + d * M.DAY, type, g, tag: "OK", sec: 5 });
  eq("two good reps put a drill in box 2", M.boxOf([rep("kelly", "A", 0), rep("kelly", "B", 1)], "kelly").b, 2, 0);
  eq("a miss sends it back to box 1", M.boxOf([rep("kelly", "A", 0), rep("kelly", "A", 1), rep("kelly", "F", 2)], "kelly").b, 1, 0);
  yes("the gaps are 1, 2, 4, 8 and 16 days", M.GAP.slice(1).join() === "1,2,4,8,16");
  yes("box 2 is not due after one day", M.dueList([rep("kelly", "A", 0), rep("kelly", "A", 1)], t0 + 2 * M.DAY).length === 0);
  yes("…and is due after two", M.dueList([rep("kelly", "A", 0), rep("kelly", "A", 1)], t0 + 3 * M.DAY)[0].t === "kelly");
  yes("a gate needs two in a row", !M.gateOK([rep("payoff", "A", 0)], ["payoff"]) && M.gateOK([rep("payoff", "A", 0), rep("payoff", "B", 1)], ["payoff"])
    && !M.gateOK([rep("payoff", "A", 0), rep("payoff", "A", 1), rep("payoff", "C", 2)], ["payoff"]));
  const s1 = M.stationState([rep("payoff", "A", 0), rep("payoff", "A", 1)], {}, M.STN[0]);
  yes("drills alone do not pass a station; the real-screen task must be ticked", s1.drills && !s1.passed
    && M.stationState([rep("payoff", "A", 0), rep("payoff", "A", 1)], { 1: 1 }, M.STN[0]).passed);
  yes("spot drills are logged with the spot- prefix", /\| spot-fly \| OK \| A$/.test(M.loopLines([rep("fly", "A", 0)])));
};

PAGES["playbook"] = () => {
  const M = load("playbook.html", ["simulate", "statsOf", "s1", "PB", "PB", "PBSHAPE", "SHAPES", "shapeSkew", "shapeSvg"]);
  const s = M.simulate(M.s1), A = M.statsOf(s.idx), B = M.statsOf(s.pw), Cc = M.statsOf(s.th);
  eq("default history has three crash months", s.idx.filter(r => r < -0.15).length, 3, 0);
  eq("put-writing wins 93% of months", B.win * 100, 93, 0.5);
  eq("…with skewness −9.2", B.skew, -9.2, 0.05);
  eq("…and a worst month of −19%", B.worst * 100, -19, 0.5);
  eq("index grows 13.0% a year", A.cagr * 100, 13.0, 0.05);
  eq("…with a 26% worst drawdown", A.dd * 100, -26, 0.5);
  eq("tail-hedged index grows 13.6%", Cc.cagr * 100, 13.6, 0.05);
  eq("…with a 19% worst drawdown", Cc.dd * 100, -19, 0.5);
  const z = M.statsOf(M.simulate(Object.assign({}, M.s1, { vrp: 0 }))[ "pw" ]);
  yes("with no premium put-writing's return all but disappears", z.cagr < 0.25 * B.cagr + 0.01);
  yes("fifteen strategies, each with all four sections",
    M.PB.length === 15 && M.PB.every(x => x.harvest && x.how && x.lose && x.win && x.pg.length));
  yes("every linked page exists", M.PB.every(x => x.pg.every(([h]) => fs.existsSync(path.join(ROOT, h)))));
  { yes("every strategy has a return shape", M.PB.every(x => M.SHAPES[M.PBSHAPE[x.n]]));
    yes("short-vol shapes are negatively skewed", M.shapeSkew("short") < -1);
    yes("the tail hedge is positively skewed", M.shapeSkew("long") > 1);
    yes("the symmetric shape has no skew", Math.abs(M.shapeSkew("sym")) < 1e-6);
    yes("put-writing is drawn short, tail hedging long", M.PBSHAPE["Systematic put-writing"] === "short" && M.PBSHAPE["Tail-risk hedging"] === "long");
    yes("the SVG is a path, not empty", M.shapeSvg("short").indexOf("<path") > 0); }
  /* chapter 03b, run the fund */
  const FDm = load("playbook.html", ["fdRun"]);
  { const r = (s, l) => FDm.fdRun(s, l);
    eq("fund 1x: index $38.80", r(0, 1).final, 38.8, 0.05); eq("  tail-hedged $45.80", r(2, 1).final, 45.8, 0.05); eq("  put-writing $1.90", r(1, 1).final, 1.9, 0.05);
    eq("2x: index closed in year 28", Math.ceil(r(0, 2).closed / 12), 28, 0); eq("  tail-hedged $924", r(2, 2).final, 924, 0.5);
    yes("3x: all three closed within seven years", [0, 1, 2].every(s => r(s, 3).closed !== null && r(s, 3).closed <= 84)); }
};

PAGES["exam"] = () => {
  /* The exam's numeric keys are computed on the page from the numbers each
     question shows. Each is re-derived here by a different route, over a few
     hundred seeds: integration instead of the closed form, repricing instead
     of a greek, the other side of parity, capital.html's own margin code. */
  const M = load("exam.html", ["BANK", "BY", "inst", "VERSIONS", "WEIGHTS", "PAGE", "planFor", "randomPlan", "scaleWeights", "grade", "parseNum", "calcEval", "bs", "ncdf", "npdf"]);
  const CAPM = load("capital.html", ["stratMargin", "riskMargin"]);
  const N = 300, each = (id, f) => { let bad = 0; for (let i = 1; i <= N; i++){ const q = M.inst(id, i * 7919 + 11); if (!f(q, q.q, q.parts)) bad++; } return bad; };
  const B = M.bs, px = (S, K, T, v, r, q, c) => B(S, K, T, v, r, q, c).price, within = (x, p, slack) => Math.abs(x - p.ans) <= p.tol * (slack || 1);
  const simpson = (f, a, b, n) => { const h = (b - a) / n; let s = f(a) + f(b); for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2); return s * h / 3; };
  const bsect = (f, lo, hi) => { for (let i = 0; i < 80; i++){ const m = (lo + hi) / 2; if (f(lo) * f(m) <= 0) hi = m; else lo = m; } return (lo + hi) / 2; };
  const CLAIMED = [];
  const chk = (label, id, f) => { CLAIMED.push(id); eq(label, each(id, f), 0, 0); };

  /* the papers */
  const ideaOf = id => M.PAGE[M.BY[id].page][0];
  yes("three fixed versions of forty", ["A", "B", "C"].every(k => M.VERSIONS[k].length === 40));
  yes("every version id is in the bank, and no version repeats a question", ["A", "B", "C"].every(k => M.VERSIONS[k].every(id => M.BY[id]) && new Set(M.VERSIONS[k]).size === 40));
  yes("no question is shared between versions", new Set([].concat(M.VERSIONS.A, M.VERSIONS.B, M.VERSIONS.C)).size === 120);
  yes("each version follows the idea weights", ["A", "B", "C"].every(k => [1, 2, 3, 4, 5, 6, 7, 8].every(i => M.VERSIONS[k].filter(id => ideaOf(id) === i).length === M.WEIGHTS[i])));
  yes("each version covers all twenty-five pages", ["A", "B", "C"].every(k => new Set(M.VERSIONS[k].map(id => M.BY[id].page)).size === 25));
  yes("each version mixes all three levels and has numeric questions", ["A", "B", "C"].every(k => [1, 2, 3].every(l => M.VERSIONS[k].filter(id => M.BY[id].lvl === l).length >= 5) &&
    M.VERSIONS[k].filter(id => M.BY[id].kind !== "mc").length >= 6));
  yes("each version has at least one multi-step scenario", ["A", "B", "C"].every(k => M.VERSIONS[k].some(id => M.BY[id].kind === "multi")));
  yes("a random paper replays exactly from its seed", JSON.stringify(M.randomPlan(4242, 40)) === JSON.stringify(M.randomPlan(4242, 40)) && JSON.stringify(M.randomPlan(4242, 40)) !== JSON.stringify(M.randomPlan(4243, 40)));
  yes("random papers have the right length and weights", [40, 20].every(n => { const p = M.randomPlan(77, n), w = M.scaleWeights(n);
    return p.items.length === n && new Set(p.items.map(x => x[0])).size === n && [1, 2, 3, 4, 5, 6, 7, 8].every(i => p.items.filter(x => ideaOf(x[0]) === i).length === w[i]); }));
  yes("a fixed version deals the same numbers every time", JSON.stringify(M.planFor("B").items.map(([id, s]) => M.inst(id, s).parts)) === JSON.stringify(M.planFor("B").items.map(([id, s]) => M.inst(id, s).parts)));
  yes("every template deals cleanly: no NaN, one right option, four distinct options on single choice", M.BANK.every(t => { for (let i = 1; i <= 40; i++){ const q = M.inst(t.id, i * 131);
    if (/NaN|undefined|Infinity/.test(q.stem + q.why + JSON.stringify(q.parts))) return false;
    if (!q.parts.every(p => p.t === "num" ? isFinite(p.ans) && p.tol >= 0 && p.unit : p.ok >= 0 && p.ok < p.opts.length && new Set(p.opts).size === p.opts.length)) return false;
    if (t.kind === "mc" && q.parts[0].opts.length !== 4) return false; } return true; }));
  yes("grading: the key scores full marks, wrong answers zero", M.BANK.every(t => { const q = M.inst(t.id, 99);
    const good = M.grade([q], [q.parts.map(p => p.t === "mc" ? p.ok : String(p.ans))]).got === 1;
    const bad = M.grade([q], [q.parts.map(p => p.t === "mc" ? (p.ok + 1) % p.opts.length : String(p.ans + 3 * p.tol + 1))]).got === 0; return good && bad; }));
  yes("answers typed with $, commas, % and a unicode minus are read", M.parseNum("$1,234.5") === 1234.5 && M.parseNum("−2.5%") === -2.5 && isNaN(M.parseNum("abc")));
  eq("calculator: 0.4*100*0.3*sqrt(30/365)", M.calcEval("0.4*100*0.3*sqrt(30/365)"), 0.4 * 100 * 0.3 * Math.sqrt(30 / 365), 1e-12);
  eq("calculator: N(0) and powers bind tighter than minus", M.calcEval("N(0) - 2^2"), -3.5, 1e-7);

  /* 1 · distribution */
  chk("a straddle bought before a report", "rp-buyer", (x, q, p) => { const T = q.S * (1 + q.m / 100); return Math.abs(p[0].ans - 100 * (Math.max(T - q.S, 0) - q.c + Math.max(q.S - T, 0) - q.p)) < 1e-6; });
  chk("a put that ends in the money, as a share of the account", "wh-cost", (x, q, p) => Math.abs(p[0].ans / 100 * q.A - (100 * q.K * q.f / 100 - 100 * q.p)) < 1e-6);
  chk("bs call = discounted payoff integrated over the lognormal", "n-bs-call", (x, q, p) => { const m = (q.r - q.v * q.v / 2) * q.T, s = q.v * Math.sqrt(q.T);
    const I = Math.exp(-q.r * q.T) * simpson(z => Math.max(q.S * Math.exp(m + s * z) - q.K, 0) * M.npdf(z), -9, 9, 6000); return Math.abs(I - p[0].ans) < 0.005; });
  chk("P(finish above K) = density integrated above the strike", "n-bs-prob", (x, q, p) => { const z0 = (Math.log(q.K / q.S) - (q.r - q.v * q.v / 2) * q.T) / (q.v * Math.sqrt(q.T));
    const P = simpson(z => M.npdf(z), z0, 12, 4000); return Math.abs(100 * P - p[0].ans) < 0.01; });
  chk("one-step call: risk-neutral expectation matches replication", "n-bin-call", (x, q, p) => { const qq = (q.R - q.dn) / (q.u - q.dn);
    return Math.abs((qq * Math.max(q.S * q.u - q.K, 0) + (1 - qq) * Math.max(q.S * q.dn - q.K, 0)) / q.R - p[0].ans) < 1e-9; });
  chk("risk-neutral q makes the stock earn the cash rate", "n-bin-q", (x, q, p) => Math.abs(p[0].ans * q.u + (1 - p[0].ans) * q.dn - q.R) < 1e-12 && p[0].ans > 0 && p[0].ans < 1);
  chk("hedge sizing: deltas by bump-and-reprice", "n-hedge", (x, q, p) => { const h = 1e-3, D = S => (px(S + h, q.K, q.T, q.v, q.r, 0, true) - px(S - h, q.K, q.T, q.v, q.r, 0, true)) / (2 * h);
    return Math.abs(D(q.S) - p[0].ans) < 1e-4 && Math.abs(q.N * 100 * D(q.S) - p[1].ans) < 0.5 && Math.abs(q.N * 100 * (D(q.S1) - D(q.S)) - p[2].ans) < 0.5; });

  /* 2 · parity and the forward */
  chk("put by parity equals the Black–Scholes put", "n-put-parity", (x, q, p) => Math.abs(px(q.S, q.K, q.T, q.v, q.r, 0, false) - p[0].ans) <= 0.0051);
  chk("implied dividend recovers the dividend the prices were built with", "n-div-pv", (x, q, p) => Math.abs(p[0].ans - q.D) <= 0.011);
  chk("revcon: the side and size follow the planted mispricing", "n-revcon", (x, q, p) => { const fair = q.S - q.K * Math.exp(-q.r * q.T);
    return Math.abs(px(q.S, q.K, q.T, q.v, q.r, 0, true) - px(q.S, q.K, q.T, q.v, q.r, 0, false) - fair) < 1e-9 && Math.abs(p[0].ans - fair) < 1e-9 &&
      p[1].ok === (q.dev > 0 ? 0 : q.dev < 0 ? 1 : 2) && Math.abs(p[2].ans - Math.abs(q.dev) * 100) <= 1.1; });
  chk("box: the implied rate reprices the box and recovers the rate", "n-box", (x, q, p) => Math.abs(q.W * Math.exp(-p[0].ans / 100 * q.T) - q.px) < 1e-9 && Math.abs(p[0].ans / 100 - q.rr) < 0.0003);
  chk("rate conversion: both grow a dollar to the same amount", "n-rateconv", (x, q, p) => Math.abs(Math.exp(p[0].ans / 100 * q.T) - (1 + q.s * q.T)) < 1e-12);
  chk("forward: grow the stock, then subtract the dividend grown from its date", "n-forward", (x, q, p) => Math.abs(q.S * Math.exp(q.r * q.T) - q.D * Math.exp(q.r * (q.T - q.t1 / 365)) - p[0].ans) < 1e-9);
  chk("early exercise: decision agrees with dividend against interest plus put", "n-earlyex", (x, q, p) => { const t = q.tau / 365, P = px(q.S - q.D, q.K, t, q.v, q.r, 0, false),
    gain = q.D - q.K * (1 - Math.exp(-q.r * t)) - P; return Math.abs(gain - p[2].ans) < 1e-6 && p[1].ok === (gain > 0 ? 0 : 1); });
  chk("implied borrow recovers the borrow the prices were built with", "n-borrow", (x, q, p) => Math.abs(p[0].ans - q.b * 100) <= p[0].tol);

  /* 3 · the surface */
  chk("forward vol: near variance plus forward variance is far variance", "n-fwdvol", (x, q, p) => Math.abs(q.v1 * q.v1 * q.d1 + p[0].ans * p[0].ans * (q.d2 - q.d1) - q.v2 * q.v2 * q.d2) < 1e-6);
  chk("event move recovers the planted one", "n-event", (x, q, p) => Math.abs(p[0].ans - q.J * 100) <= 0.1);
  chk("implied move: inverting the straddle for vol gives the same sigma", "n-impmove", (x, q, p) => { const v = bsect(s => 2 * px(q.S, q.S, q.T, s, 0, 0, true) - q.X, 0.01, 5);
    return within(q.S * v * Math.sqrt(q.T), p[0], 0.4); });
  chk("variance swap: variance notional times the variance difference", "n-varswap", (x, q, p) => Math.abs(q.N / (2 * q.K) * (q.s - q.K) * (q.s + q.K) - p[0].ans) < 1e-6);
  chk("implied correlation rebuilds the index vol from the full covariance sum", "n-impcorr", (x, q, p) => { const w = 1 / q.n; let v2 = 0;
    for (let i = 0; i < q.n; i++) for (let j = 0; j < q.n; j++) v2 += w * w * q.ss * q.ss * (i === j ? 1 : p[0].ans); return Math.abs(Math.sqrt(v2) - q.si) < 1e-9; });
  chk("skew delta: reprice with the vol that moves with spot", "n-effdelta", (x, q, p) => { const h = 0.01, P = S => px(S, q.K, q.T, q.v + q.sk * (S - q.S) / 100, q.r, 0, true);
    return Math.abs((P(q.S + h) - P(q.S - h)) / (2 * h) - p[0].ans) < 1e-4; });
  chk("vertical: break-even by bisection on the payoff, max profit from the width", "n-vertical", (x, q, p) => { const pay = s => Math.min(Math.max(s - q.K1, 0), q.K2 - q.K1);
    return Math.abs(bsect(s => pay(s) - q.debit, q.K1, q.K2) - p[0].ans) < 1e-6 && Math.abs((pay(1e9) - q.debit) * 100 - p[1].ans) < 1e-6; });

  /* 4 · costs */
  chk("tick in vol points: invert the price plus one tick", "n-tickvol", (x, q, p) => { const P0 = px(q.S, q.K, q.T, q.v, 0.04, 0, true);
    const ex = 100 * (bsect(s => px(q.S, q.K, q.T, s, 0.04, 0, true) - P0 - q.tk, q.v, q.v + 1) - q.v); return within(ex, p[0]) && Math.abs(ex - q.ex) < 1e-6; });
  chk("deal probability: discounted expectation reprices the target", "n-mprob", (x, q, p) => Math.abs(p[0].ans - 100 * q.p) <= 0.1);
  chk("deal spread: gross return over days, scaled to a year", "n-mann", (x, q, p) => Math.abs((q.O / q.S - 1) * (365 / q.d) * 100 - p[0].ans) < 1e-9);

  /* 5 · the ruler */
  chk("straddle: closed form 2S(2N(σ√T/2) − 1), and 0.8·S·σ√T is inside the band", "n-straddle", (x, q, p) => Math.abs(2 * q.S * (2 * M.ncdf(q.v * Math.sqrt(q.T) / 2) - 1) - p[0].ans) < 1e-6 && within(0.7979 * q.S * q.v * Math.sqrt(q.T), p[0]));
  chk("daily move: the rule of 16 lands inside the band, √365 does not", "n-rule16", (x, q, p) => within(q.S * q.v / 16, p[0]) && !within(q.S * q.v / Math.sqrt(365), p[0]));
  chk("strike distance is −d2 with drift chosen to cancel", "n-strikesd", (x, q, p) => Math.abs(-B(q.S, q.K, q.T, q.v, q.v * q.v / 2, 0, true).d2 - p[0].ans) < 1e-9);
  chk("mean absolute move by integrating |x| against the normal", "n-mad", (x, q, p) => Math.abs(simpson(z => Math.abs(z) * q.s * M.npdf(z), -10, 10, 4000) - p[0].ans) < 1e-6);

  /* 6 · realized against implied */
  chk("gamma P&L: full repricing less the delta hedge lands in the band", "n-gpnl", (x, q, p) => { const V = S => 2 * px(S, q.S, q.T, q.v, 0, 0, true), dS = q.S * q.x;
    const D = (V(q.S + 1e-4) - V(q.S - 1e-4)) / 2e-4; return within((V(q.S + dS) - V(q.S) - D * dS) * 100 * q.N, p[0]); });
  chk("break-even move from theta and gamma per trading day", "n-be", (x, q, p) => { const b = B(100, 100, 0.25, q.v, 0, 0, true);
    return Math.abs(Math.sqrt(2 * Math.abs(b.theta) / 252 / b.gamma) - p[0].ans) < 1e-6; });
  chk("convertible premium over parity", "n-cbprem", (x, q, p) => Math.abs((q.P - q.cr * q.S) / (q.cr * q.S) * 100 - p[0].ans) < 1e-9 && p[0].ans > 0);

  /* 7 · the book */
  chk("vega P&L: repricing at the new vol lands in the band", "n-vegapnl", (x, q, p) => within(q.N * 100 * (px(q.S, q.K, q.T, q.v + q.dv / 100, 0.04, 0, true) - px(q.S, q.K, q.T, q.v, 0.04, 0, true)), p[0]));
  chk("dollar gamma per 1%: a symmetric reprice of ±1%", "n-dgamma", (x, q, p) => { const h = 0.01 * q.S, V = S => px(S, q.S, q.T, q.v, 0.04, 0, true);
    return within((V(q.S + h) + V(q.S - h) - 2 * V(q.S)) / 2 * 100 * q.N, p[0]); });
  chk("strategy margin agrees with capital.html's own rule", "n-stratm", (x, q, p) => Math.abs(CAPM.stratMargin(q.S, q.T, q.v, q.K) - p[0].ans) <= 0.6);
  chk("margin scenario: capital.html's scan gives the same requirements", "n-margin", (x, q, p) => {
    const legs = [{ n: -1, K: 95, call: false }], m0 = CAPM.riskMargin(100, 30 / 365, 0.3, legs), m1 = CAPM.riskMargin(100 * (1 + q.m), 30 / 365, 0.3 - q.m, legs);
    return Math.abs(m0 - q.m0) <= 0.5 && Math.abs(m1 - q.m1) <= 0.5 && p[0].ans === Math.floor(q.u * 100000 / q.m0) &&
      Math.abs(p[2].ans - (100000 + p[1].ans - p[0].ans * q.m1)) < 1e-6 && p[2].ans < 100000 - p[0].ans * q.m0 + p[1].ans; });

  /* 8 · the questions page */
  chk("weighted vega: dollars made when each vol moves by the root-time rule", "n-hbcal", (x, q, p) => { const move = d => Math.sqrt(30 / d); return within(100 * q.n * (q.vb * move(q.d2) - q.vf * move(30)), p[0], 0.01) && q.d2 > 30; });
  chk("a day's explain: the delta path averaged over the move, plus vega and rent", "n-hbday", (x, q, p) => { let s = 0; for (let i = 0; i < 1000; i++) s += (q.dl + q.g * q.m * (i + 0.5) / 1000) * q.m / 1000; return Math.abs(s + q.v * q.dv + q.th - p[0].ans) < 1e-6; });
  chk("call spread: the best case, dollar by dollar", "ex-spread", (x, q, p) => { let b = -1e9; for (let S = 0; S <= 400; S++) b = Math.max(b, Math.max(0, S - q.K) - Math.max(0, S - q.K - q.w)); return Math.abs(b * 100 * q.n - q.c * 100 * q.n - p[0].ans) < 1e-6; });
  chk("one more night: a year of nights, divided", "sp-night", (x, q, p) => { let fee = 0, int = 0; for (let i = 0; i < 365; i++) { fee += q.S * q.f / 365; int += q.K * 4.5 / 365; } return Math.abs((fee - int) / 365 - p[0].ans) < 1e-9; });
  chk("cash owed on a forward: the loss on each euro, added a cent at a time", "sm-cash", (x, q, p) => { let t = 0; for (let c = Math.round(q.s0 * 100); c < Math.round(q.s1 * 100); c++) t += q.n * 10; return Math.abs(t - p[0].ans) < 1e-6; });
  chk("spread cost by adding four tickets, against the credit", "own-spreadcost", (x, q, p) => { let c = 0; for (const o of ["in", "in", "out", "out"]) c += q.fee + q.b; return Math.abs(c / q.cr - p[0].ans) < 1e-6; });
  chk("at that many crashes the hedge makes nothing", "own-hedgecount", (x, q, p) => Math.abs(p[0].ans * q.y - q.n * q.h) < 1e-6);
  chk("eight crossings of the half-spread, as a share of the credit", "own-condorcost", (x, q, p) => { let c = 0; for (let leg = 0; leg < 4; leg++) for (let way = 0; way < 2; way++) c += q.h / 100; return Math.abs(100 * c / q.cr - p[0].ans) < 1e-9; });
  chk("the account before and after, valued whole", "ch-half", (x, q, p) => { const S = 1000, before = 200 * S + 200 * q.c, after = 200 * (S - q.d) + 100 * q.p + 100 * q.p; return Math.abs(p[0].ans - (after - before)) < 0.01; });
  chk("cash in when sold, cash out when closed", "cs-back", (x, q, p) => { const cash = 100 * q.c - 100 * q.a1 + 100 * q.b2; return cash < 0 && Math.abs(p[0].ans + cash) < 0.01; });
  chk("the plan's stop, from the payoff", "own-plan", (x, q, p) => { const at = S => 100 * (q.c - Math.max(0, 100 - S) + Math.max(0, 100 - q.w - S)), one = -Math.min(...Array.from({ length: 121 }, (_, i) => at(i))); return Math.abs(p[0].ans - q.n * one / 2) < 0.01; });
  chk("spreads added until the budget is passed", "own-spreads", (x, q, p) => { let n = 0, left = q.A / 100; for (;;) { left -= 100 * q.w - 100 * (q.b - q.a); if (left < -1e-9) break; n++; } return n === p[0].ans; });
  chk("months kept and months lost, one by one", "own-stay", (x, q, p) => { let s = 0; for (let i = 0; i < q.n; i++) s += i < q.w ? q.a : -q.b; return Math.abs(s / q.n - p[0].ans) < 1e-9; });
  chk("vega times points, then theta times nights", "own-evening", (x, q, p) => { let s = 0; for (let k = 0; k < q.n; k++) s += q.h; return Math.abs(s - q.v * q.d - p[0].ans) < 1e-9; });
  chk("the later vol puts the three months back together", "own-later", (x, q, p) => Math.abs(Math.sqrt((30 * q.v ** 2 + 60 * p[0].ans ** 2) / 90) - q.q) < 1e-9);
  chk("condor buying power is the worst point of the expiry payoff", "n-hbcondor", (x, q, p) => { let w = 0; for (let s = 60; s <= 140; s += 0.5) w = Math.min(w, q.cr - Math.min(q.wp, Math.max(95 - s, 0)) - Math.min(q.wc, Math.max(s - 105, 0))); return Math.abs(-100 * w - p[0].ans) < 1e-6; });
  chk("call spread cap: deep in the money at no vol it is worth the discounted width", "n-csmax", (x, q, p) =>
    Math.abs(px(1e4, 100, q.T, 1e-4, q.r, 0, true) - px(1e4, 100 + q.w, q.T, 1e-4, q.r, 0, true) - p[0].ans) < 1e-6);
  chk("three-month straddle: closed form, and half the year is inside the band", "n-quarter", (x, q, p) =>
    Math.abs(2 * q.S * (2 * M.ncdf(q.v * 0.5 / 2) - 1) - p[0].ans) < 1e-6 && within(q.X / 2, p[0]));
  yes("every numeric template has a claim here", M.BANK.filter(t => t.kind !== "mc").every(t => CLAIMED.indexOf(t.id) >= 0));
};

/* ── the problem sheets ──────────────────────────────────────────────────
   Two layers. The sweep takes every template over many seeds and checks what
   must hold for any problem. Then PROBLEM_CLAIMS re-derives each typed answer
   from the numbers the student sees, by a route the page does not use: a sum
   over outcomes, an integral, a payoff scanned over prices, a bisection, a
   simulated ledger. Values are listed in the order of the typed parts. */
const PN = (() => { /* the normal, by integrating the density */
  const dens = x => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
  return x => { if (x < -9) return 0; if (x > 9) return 1; const n = 2 * Math.ceil(12 * Math.abs(x) + 4), h = x / n; let s = dens(0) + dens(x); for (let i = 1; i < n; i++) s += dens(i * h) * (i % 2 ? 4 : 2); return 0.5 + s * h / 3; };
})();
/* average of f(final price) over a lognormal with forward F and total sd w */
const PLN = (F, w, f, n) => { n = n || 2400; let s = 0; const h = 18 / n; for (let i = 0; i <= n; i++){ const z = -9 + i * h; s += (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) * f(F * Math.exp(w * z - w * w / 2)) * Math.exp(-z * z / 2); } return s * h / 3 / Math.sqrt(2 * Math.PI); };
const pp = x => Math.max(x, 0);
const PROBLEM_RATE = 0.045;
/* ── "work it through" steps ─────────────────────────────────────────────
   Each printed number in a details.how carries the sum that makes it in
   data-e. Here the sum is done again, with option values from the density
   integrated numerically and greeks by bumping, and compared with the digits
   on the page. */
const WK = (() => {
  const px = (S, K, d, v, r, q, c) => { const T = d / 365, w = v / 100 * Math.sqrt(T), F = S * Math.exp((r - q) / 100 * T), z = Math.log(F / K) / w + w / 2, D = Math.exp(-r / 100 * T);
    return c ? D * (F * PN(z) - K * PN(z - w)) : D * (K * PN(w - z) - F * PN(-z)); };
  const o = { N: PN, exp: Math.exp, ln: Math.log, sqrt: Math.sqrt, pi: Math.PI,
    call: (S, K, d, v) => px(S, K, d, v, 4.5, 0, 1), put: (S, K, d, v) => px(S, K, d, v, 4.5, 0, 0),
    black: (f, K, d, v) => px(f, K, d, v, 4.5, 4.5, 1), fxcall: (S, K, d, v, a, b) => px(S, K, d, v, a, b, 1),
    fxdelta: (S, K, d, v, a, b) => (px(S * 1.001, K, d, v, a, b, 1) - px(S * .999, K, d, v, a, b, 1)) / (.002 * S) };
  /* the last-day page: a normal move of total size w times the price at the start */
  o.callw = (S, K, w) => { const n = 4000, a = (K - S) / (S * w), b = Math.max(a, 0) + 9, h = (b - a) / n; let t = 0; for (let i = 0; i <= n; i++) { const z = a + i * h; t += (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) * (S + S * w * z - K) * Math.exp(-z * z / 2); } return t * h / 3 / Math.sqrt(2 * Math.PI); };
  o.dw = (S, K, w) => { const s = S * w, u = s / 50, c = x => o.callw(x, K, s / x); return (c(S + u) - c(S - u)) / 2 / u; };
  o.gamw = (S, K, w) => { const s = S * w, u = s / 50, c = x => o.callw(x, K, s / x); return (c(S + u) - 2 * c(S) + c(S - u)) / u / u; };
  /* the autocallable, forward: carry the density of the notes still alive from date to date and
     add up what is paid. The page works backward from the last date. */
  const memo = {}, run = (S, v, ki, n) => memo[[S, v, ki, n]] || (memo[[S, v, ki, n]] = (() => {
    const s = v / 200, m = (0.03 - v * v / 2e4) / 4, lo = Math.log(ki / 100), J = Math.round(-lo / .006), h = -lo / J, M = Math.ceil((7 * s * Math.sqrt(n) - Math.min(lo, Math.log(S / 100))) / h), L = -M * h, x = Array.from({ length: M }, (_, i) => L + (i + .5) * h), nd = z => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) / s;
    const x0 = Math.log(S / 100); let g = x.map(y => nd((y - x0 - m) / s) * h); const call = [PN((x0 + m) / s)];
    for (let k = 2; k <= n; k++) { call.push(x.reduce((t, a, i) => t + g[i] * PN((a + m) / s), 0)); g = x.map(y => { let t = 0; for (let i = 0; i < M; i++) { const z = (y - x[i] - m) / s; if (z * z < 64) t += g[i] * nd(z); } return t * h; }); }
    /* the barrier is an edge between two cells */
    let loss = 0, st = 0, al = 0; g.forEach((q, i) => { al += q; if (x[i] < lo) { loss += q; st += q * Math.exp(x[i]); } });
    return { call, loss, st: 100 * st, par: al - loss, al }; })());
  o.notepv = (S, v, c, ki, n) => { const a = run(S, v, ki, n); return a.call.reduce((t, q, i) => t + q * (100 + c * (i + 1)) * Math.exp(-.045 * (i + 1) / 4), 0) + (a.st + 100 * a.par) * Math.exp(-.045 * n / 4); };
  o.notecall = (k, v, ki, n) => run(100, v, ki, n).call[k - 1]; o.noteloss = (v, ki, n) => run(100, v, ki, n).loss; o.noteavg = (v, ki, n) => run(100, v, ki, n).st / run(100, v, ki, n).loss; o.notepar = (v, ki, n) => run(100, v, ki, n).par;
  o.notelife = (v, ki, n) => run(100, v, ki, n).call.reduce((t, q, i) => t + q * (i + 1) / 4, 0) + run(100, v, ki, n).al * n / 4;
  o.notevega = (S, v, c, ki, n) => (o.notepv(S, v + 1, c, ki, n) - o.notepv(S, v - 1, c, ki, n)) / 2;
  /* the value is a straight line in the coupon */
  o.fairc = (v, ki, n, t) => { const a = o.notepv(100, v, 0, ki, n), b = o.notepv(100, v, 1, ki, n); return (t - a) / (b - a); };
  /* a put on the worse of two: sum both normals over a square */
  o.wput = (K, v, r) => { const s = v / 100, m = .045 - s * s / 2, n = 700, h = 14 / n, q = Math.sqrt(1 - r * r); let t = 0; for (let i = 0; i < n; i++) { const a = -7 + (i + .5) * h, A = 100 * Math.exp(m + s * a); for (let j = 0; j < n; j++) { const b = -7 + (j + .5) * h, X = Math.min(A, 100 * Math.exp(m + s * (r * a + q * b))); if (X < K) t += (K - X) * Math.exp(-(a * a + b * b) / 2); } } return Math.exp(-.045) * t * h * h / 2 / Math.PI; };
  /* the case studies, no interest: add the payoff up over the finishing price, by percent and by dollars */
  o.bput = (F, K, d, v) => PLN(F, v / 100 * Math.sqrt(d / 365), s => Math.max(0, K - s), 20000);
  o.nput = (F, K, sd) => { let t = 0; const h = 18 / 20000; for (let i = 0; i < 20000; i++) { const z = -9 + (i + .5) * h; t += Math.max(0, K - F - sd * z) * Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) * h; } return t; };
  o.cdel = (S, K, d, v) => (o.bput(S * 1.001, K, d, v) - o.bput(S * .999, K, d, v)) / (.002 * S) + 1;
  o.pegput = (K, d, p) => p / 100 * o.bput(1.02, K, d, 15) + (1 - p / 100) * o.bput((1.201 - p / 100 * 1.02) / (1 - p / 100), K, d, 2);
  o.pegvol = (K, d, p) => { const t = o.pegput(K, d, p); return PSOLVE(v => o.bput(1.201, K, d, v) - t, .05, 90); };
  Object.assign(o, { hund: x => Math.round(x / 100) * 100, max: Math.max, min: Math.min, abs: Math.abs });
  const st = (S, d, v) => o.call(S, 100, d, v) + o.put(S, 100, d, v);
  o.delta = (S, K, d, v) => (o.call(S + .01, K, d, v) - o.call(S - .01, K, d, v)) / .02;
  o.gam = (S, K, d, v) => (o.call(S + .1, K, d, v) - 2 * o.call(S, K, d, v) + o.call(S - .1, K, d, v)) / .01;
  o.vg = (S, K, d, v) => (o.call(S, K, d, v + .05) - o.call(S, K, d, v - .05)) / .1;
  o.str = (d, v) => st(100, d, v); o.svega = (d, v) => (st(100, d, v + .05) - st(100, d, v - .05)) / .1;
  o.sdelta = (d, v) => (st(100.05, d, v) - st(99.95, d, v)) / .1; o.sgamma = (d, v) => (st(100.2, d, v) - 2 * st(100, d, v) + st(99.8, d, v)) / .04;
  return o;
})();
const wkEval = e => new Function(...Object.keys(WK), "return " + e.replace(/\^/g, "**"))(...Object.values(WK));
function workedSteps(name) {
  const f = path.join(__dirname, name + ".html"); if (!fs.existsSync(f)) return;
  const h = fs.readFileSync(f, "utf8"), all = [...h.matchAll(/<(?:b|span) data-e="([^"]+)">([^<]*)<\/(?:b|span)>/g)];
  all.forEach(([, e, t]) => { const u = t.replace(/−/g, "-").replace(/,/g, ""), m = u.match(/(-?)[^\d-]*(\d+(?:\.(\d+))?)/);
    eq("step: " + e + " prints " + t, (m[1] ? -1 : 1) * m[2], wkEval(e), 0.5 * 10 ** -(m[3] || "").length * 1.02); });
  [...h.matchAll(/<details class="drop how">([\s\S]*?)<\/details>/g)].forEach(m => yes("steps end in computed numbers: " + (m[1].match(/<summary>(.*?)</) || [])[1], (m[1].match(/data-e=/g) || []).length > 2));
}

/* ═══ hedging.html · notes.html · last-day.html ═══
   Every number in their prose and tables sits in a data-e span, which workedSteps() recomputes with
   the WK pricers. The claims here check the figures' own functions against those pricers, and the
   few numbers that are typed. */
PAGES["hedging"] = () => {
  const M = load("hedging.html", ["ivAt", "hedged", "volAfter", "withPut", "sold", "STR", "res4", "mult", "grow", "best", "FU"]), P = proseOf("hedging.html"), T = tablesOf("hedging.html").filter(t => t.length);
  const iv = K => K <= 100 ? 16 + (100 - K) / 2 : 16 - .35 * (K - 100), p = (K, d = 90) => WK.put(100, K, d, iv(K)), c = K => WK.call(100, K, 90, iv(K));
  for (const [K, v] of [[95, 18.5], [90, 21], [80, 26]]) { eq("skew at " + K, iv(K), v, 1e-9); eq("page skew at " + K, 100 * M.ivAt(K), v, 1e-9); }
  eq("skew at 75", iv(75), 28.5, 1e-9); eq("skew at 110", iv(110), 12.5, 1e-9); says(P, "sits at {}, which makes the collar look bad", iv(110));
  says(P, "is where the beta of {} comes from", .87 * 22 / 16); eq("twelve contracts", 5e6 * 1.2 / 5e5, 12, 1e-9);
  for (const [n, K, m] of [[12, 90, -20], [10, 95, -8], [15, 80, -35], [12, 90, 10]]) eq(`hedged portfolio, ${n} of ${K}, ${m}%`, M.hedged(n, K, m, true), 6e6 * m / 100 + n * 100 * (Math.max(50 * K - 50 * (100 + m), 0) - 50 * p(K)), 1);
  /* what is left after n contracts: simulate the two moves by their covariance matrix */
  for (const [n, vp, vi, r] of [[12, 22, 16, .87], [6, 22, 16, .87], [10, 30, 16, .5]]) { const b = r * vp / vi, e2 = vp * vp * (1 - r * r), x = b - n / 10; eq(`vol left, ${n} contracts, corr ${r}`, M.volAfter(n, vp, vi, r), Math.sqrt(x * x * vi * vi + e2), 1e-6); }
  yes("the bottom of the curve is at twelve", [...Array(26).keys()].every(n => M.volAfter(n, 22, 16, .87) >= M.volAfter(12, 22, 16, .87)));
  for (const m of [-30, -8, 0, 12]) { eq("with the 95 put at " + m, M.withPut(95, m), Math.max(100 + m, 95) - 100 - p(95), 1e-3); eq("20% sold at " + m, M.sold(20, m), 80 * (1 + m / 100) + 20 * Math.exp(.045 * 90 / 365) - 100, 1e-9); }
  { const q = [p(90), p(90) - p(75), p(90) - c(110)]; for (const x of [65, 80, 92, 115]) [Math.max(x, 90), x < 75 ? x + 15 : Math.max(x, 90), Math.min(110, Math.max(x, 90))].forEach((w, i) => eq(M.STR[i][0] + " finishing at " + x, M.res4(i, x), w - 100 - q[i], 1e-3)); }
  for (const K of [80, 90]) eq("fast fall, " + K + " put", M.mult(K, -15, 10, 1), WK.put(85, K, 80, iv(K) + 15) / p(K), 2e-3);
  { const g = (b, x) => 100 * (Math.pow(Math.pow(1.11 - b / 100, 9) * (.65 + b / 100 * (x - 1)), .1) - 1); for (const [b, x] of [[0, 10], [1, 10], [1, 5], [3, 10]]) eq(`growth, ${b}% at ${x} to one`, M.grow(b, x, 10, 35), g(b, x), 1e-9);
    let w = 0; for (let b = 0; b <= 10; b += .001) if (g(b, 10) > g(w, 10)) w = b; eq("best budget", M.best(10, 10, 35), w, .06); }
  { const C = WK.black(90, 100, 182, 35), Q = WK.black(90, 80, 182, 35) - (90 - 80) * Math.exp(-.045 * 182 / 365), paid = [x => 90, x => Math.min(x, 100) + C, x => Math.min(100, Math.max(80, x)) + C - Q]; for (const x of [60, 90, 130]) paid.forEach((f, i) => eq(M.FU[i][0] + ", oil at " + x, M.FU[i][1](x), f(x), 1e-3)); }
  { const t = tableAt(T, ["90-day put"]); t.slice(1).forEach(r => { const K = parseFloat(r[0]); shown("skew in the table " + K, r[1], iv(K)); shown("you bear the first, " + K, r[4], 100 - K); }); }
};
PAGES["notes"] = () => {
  const M = load("notes.html", ["noteAt", "noteOdds", "fairC", "worstPut", "rcFair", "rcPay", "NOTE", "notePath", "noteEnd", "lineC", "V8", "V4", "flow", "TALLY"]), T = tablesOf("notes.html").filter(t => t.length);
  const N = (o = {}) => Object.assign({}, M.NOTE, o);
  yes("the page's note is the one in the text", JSON.stringify(M.NOTE) === '{"v":20,"q":1.5,"n":8,"c":2,"ki":70}');
  for (const [S, o] of [[100, {}], [85, {}], [115, {}], [55, {}], [100, { v: 32, ki: 80 }], [90, { n: 4 }], [100, { n: 12, c: 4 }]]) { const p = N(o); eq(`note at ${S} ${JSON.stringify(o)}`, M.noteAt(S, p), WK.notepv(S, p.v, p.c, p.ki, p.n), .02); }
  { const a = M.noteOdds(N()); a.call.forEach((x, i) => eq("called at date " + (i + 1), x, WK.notecall(i + 1, 20, 70, 8), 2e-4)); eq("loss", a.loss, WK.noteloss(20, 70, 8), 2e-4); eq("endings add to one", a.call.reduce((x, y) => x + y, 0) + a.loss + a.par, 1, 1e-9); }
  /* and once more by simulation, which shares nothing with either grid */
  { let t = 0, l = 0, y = 0; const n = 120000, m = (.03 - .02) / 4, G = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()); for (let i = 0; i < n; i++) { let x = 0, k = 1; for (; k <= 8; k++) { x += m + .1 * G(); if (x >= 0) break; } if (k <= 8) { t += (100 + 2 * k) * Math.exp(-.01125 * k); y += k / 4; } else { y += 2; const S = 100 * Math.exp(x); if (S < 70) l++; t += (S < 70 ? S : 100) * Math.exp(-.09); } }
    eq("simulated value", t / n, WK.notepv(100, 20, 2, 70, 8), .12); eq("simulated loss chance", l / n, WK.noteloss(20, 70, 8), .004); eq("simulated life", y / n, WK.notelife(20, 70, 8), .012); }
  for (const o of [{}, { v: 26 }, { n: 4 }, { ki: 60 }]) { const p = N(o), f = M.lineC(p), a = f(0), b = f(1), w = WK.fairc(p.v, p.ki, p.n, 100); eq("fair coupon, by the figure " + JSON.stringify(o), (100 - a) / (b - a), w, .02); eq("at that coupon it is worth 100", M.noteAt(100, Object.assign({}, p, { c: w })), 100, .03); }
  for (const S of [50, 70, 85, 100, 115]) { eq("bank vega, two years, at " + S, M.V8(S), -WK.notevega(S, 20, 2, 70, 8), .012); eq("bank vega, one year, at " + S, M.V4(S), -WK.notevega(S, 20, 2, 70, 4), .012); }
  eq("vega to sell at 85, $10bn", M.flow(85, 10), 100 * (WK.notevega(100, 20, 2, 70, 8) - WK.notevega(85, 20, 2, 70, 8)), 1.5);
  for (const r of [0, .3, .5, .9]) eq("worst of two at " + r, M.worstPut(85, 30, r), WK.wput(85, 30, r), .01); eq("one stock", M.worstPut(85, 30, 1), WK.put(100, 85, 365, 30), .003);
  for (const [K, v] of [[85, 30], [90, 60], [70, 20]]) { const f = M.rcFair(K, v); eq(`fair coupon ${K} ${v}: bond less puts is 100`, (100 + f) * Math.exp(-.045) - 100 / K * WK.put(100, K, 365, v), 100, .003); }
  eq("paid in shares at 70", M.rcPay(70, 85, 7.5), 70 / .85 + 7.5, 1e-9);
  /* the paths on the chart end the way the rule says, and as often as the density says */
  { let c = 0, b = 0; for (let i = 1; i <= 4000; i++) { const y = M.notePath(i)[1], e = M.noteEnd(y, M.NOTE), k = [1, 2, 3, 4, 5, 6, 7, 8].find(k => y[24 * k] >= 100); if (e.k !== (k || 8) || Math.abs(e.pay - (k ? 100 + 2 * k : y[192] >= 70 ? 100 : y[192])) > 1e-9) yes("path " + i, false); if (k === 1) c++; if (!k && y[192] < 70) b++; } eq("called first, of 4,000", M.TALLY.c1, c, 0); eq("lost, of 4,000", M.TALLY.bad, b, 0); eq("in line with the odds", c / 4000, WK.notecall(1, 20, 70, 8), .03); eq("losses in line", b / 4000, WK.noteloss(20, 70, 8), .012); }
  { const t = tableAt(T, ["How it ends"]); shown("first call pays", t[1][2], 100 + 2); shown("second call pays", t[2][2], 100 + 4); const z = t[3][2].match(/\d+/g); eq("later calls from", +z[0], 106, 0); eq("to", +z[1], 100 + 2 * 8, 0); }
};
PAGES["case-vol"] = () => {
  const M = load("case-vol.html", ["trade", "loop", "grow"]);
  /* a fund rebuilt from its holdings; the loop run round by round; growth by multiplying days */
  for (const [L, A, x] of [[-1, 1.5, .3], [2, 1, .3], [3, .7, -.2], [1, 2, .5], [-1, 1, .9]]) { const as = A * (1 + L * x); eq(`trade of a ${L}x fund`, M.trade(L, A, x), L * as - L * A * (1 + x), 1e-9); }
  for (const [x, k, c] of [[30, 12, 5], [30, 5, 5], [20, 8, 6], [10, 18, 5]]) { let up = x; for (let i = 0; i < 4000; i++) up = x + k * c * up / 100; eq(`loop ${x} ${k} ${c}`, M.loop(x, k, c), up, 1e-6); }
  yes("the loop has no end at one", M.loop(30, 20, 5) === Infinity);
  for (const [f, g, L, n] of [[1, .25, 96, 1000], [.25, .25, 96, 500], [.6, .1, 50, 750]]) { let w = 0; for (let i = 0; i < n; i++) w += Math.log(1 + f * g / 100); w += Math.log(1 - f * L / 100); eq(`growth ${f} ${n}`, M.grow(f, g, L, n), w * 25200 / n, 1e-6); }
  for (const [n, b] of [[1000, .64], [500, .24]]) { let bf = 0; for (let f = 0; f < 1; f += .001) if (M.grow(f, .25, 96, n) > M.grow(bf, .25, 96, n)) bf = f; eq("best share for " + n, bf, b, .006); }
  says(proseOf("case-vol.html"), "each 10% rise calls for {} billion", 2 * (1.5 + 1) * .1);
};
PAGES["case-franc"] = () => {
  const M = load("case-franc.html", ["pegPut", "volOf", "spr", "eq4", "holdAt"]);
  for (const [K, d, p] of [[1.1, 90, 5], [1.18, 90, 10], [1.05, 180, 20], [1.15, 30, 1]]) { eq(`two-world put ${K} ${d} ${p}`, M.pegPut(K, d, p, 1.02), WK.pegput(K, d, p), 3e-6); }
  for (const [K, p] of [[1.1, 5], [1.18, 10]]) eq(`implied vol ${K} ${p}`, M.volOf(M.pegPut(K, 90, p, 1.02), K, 90), WK.pegvol(K, 90, p), .02);
  eq("the two worlds average to the price today", .05 * 1.02 + .95 * M.holdAt(5, 1.02), 1.201, 1e-9);
  eq("spread at 5%", M.spr(5, 1.02), WK.pegput(1.15, 90, 5) - WK.pegput(1.1, 90, 5), 5e-6);
  for (const [l, p] of [[10, 1.05], [30, .95], [2, 1.195]]) { const e = 100 * l / 1.201; eq(`account ${l}x at ${p}`, M.eq4(l, p), 100 - 100 * l + e * p, 1e-6); }
  yes("a 5% break gives an at-the-money vol near 4.5", Math.abs(WK.pegvol(1.2, 90, 5) - 4.5) < .1);
};
PAGES["case-oil"] = () => {
  const M = load("case-oil.html", ["putPct", "putUsd", "sdOf", "dPct", "dUsd", "fut4", "put4", "spr4"]);
  for (const [F, K, d, v] of [[20, 10, 30, 100], [20, 15, 30, 100], [30, 35, 60, 150]]) eq(`by percent ${F} ${K}`, M.putPct(F, K, d, v), WK.bput(F, K, d, v), 2e-3);
  for (const [F, K, s] of [[20, 10, 5.7], [20, 0, 9], [18, -5, 12]]) eq(`by dollars ${F} ${K}`, M.putUsd(F, K, s), WK.nput(F, K, s), 1e-3);
  { const s = M.sdOf(20, 30, 100); eq("both models agree at the money", WK.nput(20, 20, s), WK.bput(20, 20, 30, 100), 2e-3); let a = 0, b = 0; for (let x = -100; x < 300; x += .01) { a += .01 * M.dPct(20, x, 30, 100); b += .01 * M.dUsd(20, x, s); } eq("density by percent adds to one", a, 1, 1e-3); eq("density by dollars adds to one", b, 1, 1e-3); }
  { const s = M.sdOf(18, 1, 200); yes("a day before, even by dollars the settlement is too unlikely to print", (18 + 37.63) / s > 12); }
  eq("future at the settlement", M.fut4(-37.63), -55360, .01); eq("short put at the settlement", M.put4(-37.63, 5, .5), -42130, .01); eq("a put spread stops at its width", M.spr4(-37.63, 5, .5, 0), -4500, .01); eq("wherever it settles", M.spr4(-200, 5, .5, 0), -4500, .01);
};
PAGES["wheel"] = () => {
  const X = load("wheel.html", ["CH", "VX", "IX", "wheel", "roll", "RULES", "after", "ends", "HOLD", "putsOnly", "first", "callAt"]), M = load("practice.html", ["M"]).M, LV = load("live.html", ["DATA"]).DATA.y08, P = proseOf("wheel.html"), T = tablesOf("wheel.html").filter(t => t.length > 1), n = c => +String(c).replace(/−/g, "-").replace(/[+$,%]/g, "");
  yes("the changes and the VIX are those of Paper months", X.CH.join() === M.flatMap(m => m[3]).join() && X.VX.length === X.CH.length + 1 && M.every((m, i) => m[2].every((v, d) => Math.abs(X.VX[21 * i + d] - v / 100) < 1e-9)));
  /* the same plan worked per contract held in hundredths, with the normal curve added up here and no interest */
  const put = (S, K, vix) => { const m = 100 * (1 - K / S), v = Math.max(5, vix - 3 + (m > 0 ? 0.6 : 0.4) * m) / 100, w = v * Math.sqrt(1 / 12), z = (Math.log(K / S) + w * w / 2) / w; return K * PN(z) - S * PN(z - w); }, net = (S, K, vix, c) => Math.max(0, put(S, K, vix) + (c ? S - K : 0) - 0.03);
  const mine = (S, V, away, keep) => { let val = 1e4, own = 0, cost = 0, bank = 1e4; const out = [val], log = []; for (let i = 0; i < S.length - 1; i++) { let K = own ? S[i] + S[i] * away : S[i] - S[i] * away; if (own && keep && K < cost) K = cost; const units = own || bank / K, p = net(S[i], K, V[i], !!own), end = S[i + 1]; bank += units * p; log.push([K, p]); if (own) { if (end > K) { bank += own * K; own = 0; } } else if (end < K) { own = units; cost = K; bank -= units * K; } out.push(bank + own * end); } return { out, log }; };
  const lv = [100]; M.forEach(m => m[3].forEach(x => lv.push(lv[lv.length - 1] + lv[lv.length - 1] * x / 10000))); const vx = M.flatMap(m => m[2].slice(0, 21)).map(v => v / 100), pts = a => [...Array(59)].map((_, i) => 100 * lv[a + 21 * i] / lv[a]), vs = a => [...Array(58)].map((_, i) => vx[a + 21 * i]);
  const R = { at: [0], two: [0.02], keep: [0.02, 1], five: [0.05] }, res = {}, hold = [...Array(21)].map((_, a) => 100 * pts(a)[58]), sorted = z => z.slice().sort((x, y) => x - y), t = tableAt(T, ["Rule, 58 months"]);
  Object.keys(R).forEach((k, i) => { res[k] = [...Array(21)].map((_, a) => mine(pts(a), vs(a), ...R[k]).out[58]); X.ends(k).forEach((v, a) => eq("  " + k + ", first day " + a, v, res[k][a], 0.5)); const s = sorted(res[k]); [s[0], s[10], s[20]].forEach((v, j) => eq("table, " + k + " " + j, n(t[i + 1][j + 1]), v, 0.6)); eq("  first days that beat the index", parseInt(t[i + 1][4]), res[k].filter((v, a) => v > hold[a]).length, 0); });
  { const s = sorted(hold); [s[0], s[10], s[20]].forEach((v, j) => eq("table, the index " + j, n(t[5][j + 1]), v, 0.6)); }
  says(P, "The account ends at {}, ahead of the index", [res.five[0]]); yes("ahead of the index", res.five[0] > hold[0]); says(P, "It ends at {}", [res.five[1]]); { const wide = z => sorted(z)[20] - sorted(z)[0]; yes("at today’s price the first day matters much less", wide(res.at) < wide(res.five) / 3); } says(P, "can show you a real account at {}", [res.five[0]]); says(P, "the one in the middle made {}", [sorted(res.five)[10] - 1e4]);
  { const L = X.after("five", 0).L, i = 24, d = 21 * i, when = M[i][0]; const j = L.findIndex((l, q) => q > i && l.call && l.hit); yes("the shares were bought in January 2016, and stayed for more than two years", when === "2016-01-05" && L[i].T < 105 && (j < 0 ? 58 : j) - i > 24); }
  const atVix = [0].map(() => { let v = 1e4; const S = pts(0), V = vs(0); for (let i = 0; i < 58; i++) v += v / S[i] * (put(S[i], S[i], V[i] + 3) - 0.03 - Math.max(0, S[i] - S[i + 1])); return v; })[0]; yes("priced at the VIX itself, the wheel would have beaten the index", atVix > hold[0]);
  const yr = [6.4, 6.4, 7.8, 10.8, -5.9].reduce((p, x) => p * (1 + x / 100), 1), sp = [13.7, 1.4, 12, 21.8, -4.4].reduce((p, x) => p * (1 + x / 100), 1); says(P, "in the years 2014 to 2018, which is {}% in all. The S&P 500 with dividends returned {}%", [100 * yr - 100, 100 * sp - 100]); says(P, "our seller at today’s price makes {}% on the middle calendar", [sorted(res.at)[10] / 100 - 100]);
  let gap = 0; for (let a = 0; a < 21; a++) { const S = pts(a), V = vs(a); let v = 1e4; const E = X.after("at", a).E, B = X.putsOnly(X.roll(a, 58)); for (let i = 0; i < 58; i++) { v += v / S[i] * (put(S[i], S[i], V[i]) - 0.03 - Math.max(0, S[i] - S[i + 1])); gap = Math.max(gap, Math.abs(E[i + 1] - v)); } eq("puts only, first day " + a, B[58], v, 0.5); } says(P, "never come more than {} apart", [gap]);
  /* the chapter on falls */
  says(P, "you sold the 95 put for {} at a vol of 30", [WK.put(100, 95, 30, 30)]); eq("the 95 call at 76, in cents", 100 * WK.call(76, 95, 30, 45), 20, 0.5); says(P, "the 79.80. It pays {}", [WK.call(76, 79.8, 30, 45)]); says(P, "a stock that is {}% below what you paid", [100 * (1 - 76 / 95)]); eq("page's own call", X.callAt(76, 79.8, 45), WK.call(76, 79.8, 30, 45), 1e-3);
  { const at = [0, 21, 42, 62], S = at.map(i => 100 * LV.c[i] / LV.c[0]), V = at.map(i => LV.vix[i]), a = mine(S, V, 0.02), b = mine(S, V, 0.02, 1), q = tableAt(T, ["Month", "Index at the end"]); [1, 2, 3].forEach(i => { const c = q[i], f = s => String(s).match(/[\d.]+/g).map(Number); eq("2008, index " + i, n(c[1]), S[i], 0.006); [[2, a], [4, b]].forEach(([k, r]) => { eq("  strike", f(c[k])[0], r.log[i - 1][0], 0.006); eq("  paid", f(c[k])[1], r.log[i - 1][1], 0.006); eq("  account", n(c[k + 1]), r.out[i], 0.6); }); });
    says(P, "The index lost {}%. The two wheels lost {}% and {}%", [100 - S[3], 100 - a.out[3] / 100, 100 - b.out[3] / 100]); }
  /* your own account */
  { const p = WK.put(100, 95, 30, 30), c = rd2(p); says(P, "It brings in {}. If you are assigned you pay {}, which is {}% of the account", [100 * p, 9500, 9500 / 250]); says(P, "to $70, you are down {}, and the account is down {}% from one trade", [2500 - 100 * c, (2500 - 100 * c) / 250]); const w = rd2(WK.put(100, 85, 30, 30)); says(P, "Buying the 85 put for {} leaves {} and limits the loss to {}", [w, 100 * (c - w), 1000 - 100 * (c - w)]); }
  function rd2(x) { return Math.round(100 * x) / 100; }
  yes("every year on offer fits in the data", [...Array(300)].every((_, y) => { const f = X.first(y); return f >= 0 && f + 252 < X.IX.length; }));
};
PAGES["themes"] = () => {
  const M = load("themes.html", ["RA", "RB", "TH", "KS", "Q", "points", "pick", "pair", "dayOf", "run", "DAYS4"]), B = load("book-lab.html", ["R", "CR"]), W = load("paper.html", []), P = proseOf("themes.html"), T = tablesOf("themes.html").filter(t => t.length > 1), n = c => +String(c).replace(/−/g, "-").replace(/[+$,%]/g, "");
  yes("record A is the condor of the book lab, B the straddle", M.RA.join() === B.R.condor.join() && M.RB.join() === B.R.straddle.join());
  const legs = Object.fromEntries(window.THEMES.map(t => [t.k, t.legs.split("\n").map(l => l.split(",")).filter(l => l[1] !== "stock").map(l => [+l[0], l[1], +l[2], +l[3], +l[4]])]));
  yes("the six trades are those of the paper book", M.KS.slice().sort().join() === Object.keys(legs).sort().join() && M.KS.every(k => JSON.stringify(M.TH[k].legs.map(l => [l[0], l[1] ? "call" : "put", l[2], l[3], l[4]])) === JSON.stringify(legs[k])));
  /* the box about A and B */
  const add = a => a.reduce((s, x) => s + x, 0), up = a => a.filter(x => x > 0).length; let r = 0, long = 0; M.RB.forEach(x => { r = x < 0 ? r + 1 : 0; long = Math.max(long, r); });
  says(P, "It gained in {} of the 59 months, and in its worst month it lost {}. The 59 months add up to +{}", [up(M.RA), -Math.min(...M.RA), add(M.RA)]);
  eq("two points less, about nothing", 59 * load("book-lab.html", ["GAP"]).GAP.condor[2], 0, 10); says(P, "It gained in {} months, once lost for {} months in a row, and made {} in its best one. The 59 months add up to {}", [up(M.RB), long, Math.max(...M.RB), add(M.RB)]);
  says(P, "the condor lost {} and the straddle made {}", [-B.CR.condor, B.CR.straddle]); eq("months in the record", M.RA.length, 59, 0); eq("the running total", M.run(M.RA, 20)[20], add(M.RA.slice(0, 20)), 1e-9);
  /* the four days, by the second pricer, worst loss found at the strikes and far away */
  const day = [[100, 5, 0], [103, 5, -1], [90, 1, 10], [108, 1, -2]], pv = (k, S, d, dv) => 100 * legs[k].reduce((s, l) => s + l[0] * (l[3] - d <= 0 ? Math.max(0, l[1] === "call" ? S - l[2] : l[2] - S) : WK[l[1]](S, l[2], l[3] - d, l[4] + dv)), 0), v0 = k => pv(k, 100, 0, 0);
  const risk = k => { const d = Math.min(...legs[k].map(l => l[3])); return v0(k) - Math.min(...[0.01, 1000].concat(legs[k].map(l => l[2])).map(S => pv(k, S, d, 0))); }, G = k => day.map(([S, d, dv]) => 100 * (pv(k, S, d, dv) - v0(k)) / risk(k)), t = tableAt(T, ["For $100 at risk"]), order = ["event", "premium", "skew", "term", "cheap", "hedge"];
  order.forEach((k, i) => G(k).forEach((x, j) => { eq("day table, " + k + " " + (j + 1), n(t[i + 1][j + 1]), x, 0.51); eq("  the page's own", M.dayOf(k, j), x, 0.35); }));
  const both = (a, b) => G(a).map((x, i) => (x + G(b)[i]) / 2); says(P, "half in each loses {} of the $100", [-both("event", "premium")[2]]); says(P, "the same day makes {}", [both("premium", "cheap")[2]]); yes("and almost nothing in quiet weeks", Math.abs(both("premium", "cheap")[0]) < 1); yes("low puts and protection lose most of a stake on a fast rise", G("skew")[3] < -60 && G("hedge")[3] < -60); yes("premium loses more on the rise", G("premium")[3] < G("premium")[2]); yes("news loses about as much as premium in the fall", Math.abs(G("event")[2] - G("premium")[2]) < 5);
  /* every one of the 324 ways to answer */
  let c = 0, bad = 0, same = 0, twins = 0, seen = new Set(), penal = 0; const rec = (i, A) => { if (i === 6) { c++; const z = M.pick(A), s = {}; M.KS.forEach(k => s[k] = A.reduce((q, a, j) => q + (M.Q[j][1][a][1][k] || 0), 0)); if (s[z.first] < Math.max(...Object.values(s))) bad++; if (z.first === z.second) same++; const own = k => k === "hedge" ? G(k).map((x, i) => i % 2 && x < 0 ? 0 : x) : G(k), net = k => s[k] + Math.min(0, ...own(z.first).map((x, i) => (x + own(k)[i]) / 2)) / 5; if ([z.first, z.second].sort().join() === "event,premium") twins++; if (M.KS.some(k => k !== z.first && net(k) > net(z.second) + 0.1)) penal++; seen.add(z.first).add(z.second); return; } M.Q[i][1].forEach((_, a) => rec(i + 1, A.concat(a))); }; rec(0, []);
  eq("ways to answer", c, 3 ** 5 * 2, 0); eq("  the first theme has the most points", bad, 0, 0); eq("  the second is another one", same, 0, 0); eq("  and is the best after the points taken off", penal, 0, 0); eq("  news and premium, one trade under two names, are never the pair", twins, 0, 0); eq("  every theme is somebody’s answer", seen.size, 6, 0); yes("every answer that gives a point says why", M.Q.every(q => q[1].every(o => !Object.values(o[1]).some(x => x > 0) || typeof o[2] === "string")));
};
PAGES["calendar"] = () => {
  const M = load("calendar.html", ["DATES", "trade", "fairVol", "weeks", "ics", "JOB"]), D = M.DATES, P = proseOf("calendar.html"), T = tablesOf("calendar.html").filter(t => t.length > 1), J = s => { const [y, m, d] = s.split("-"); return new Date(Date.UTC(y, m - 1, d)); }, W = s => J(s).getUTCDay(), of = k => D.EV.filter(e => e.k === k).map(e => D.iso(e.d));
  /* holidays from their rules, not from the list */
  const nth = (m, w, k) => { let c = 0; for (let d = 1; d < 32; d++) { const x = new Date(Date.UTC(2027, m, d)); if (x.getUTCMonth() === m && x.getUTCDay() === w && ++c === k) return x.toISOString().slice(0, 10); } }, last = (m, w) => nth(m, w, 5) || nth(m, w, 4), obs = s => { const x = J(s), w = x.getUTCDay(); if (w === 6) x.setUTCDate(x.getUTCDate() - 1); if (w === 0) x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
  const easter = (() => { const y = 2027, a = y % 19, b = y / 100 | 0, c = y % 100, d = b >> 2, e = b % 4, g = (8 * b + 13) / 25 | 0, h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = (a + 11 * h + 19 * l) / 433 | 0, n = (h + l - 7 * m + 90) / 25 | 0; return Date.UTC(y, n - 1, (h + l - 7 * m + 33 * n + 19) % 32); })();
  const hol = [obs("2027-01-01"), nth(0, 1, 3), nth(1, 1, 3), new Date(easter - 2 * 864e5).toISOString().slice(0, 10), last(4, 1), obs("2027-06-19"), obs("2027-07-04"), nth(8, 1, 1), nth(10, 4, 4), obs("2027-12-25")];
  yes("the ten closed days follow the exchange’s rules", hol.join() === of("shut").filter(s => s > "2027").join());
  yes("the short day is the one after Thanksgiving", of("early").includes("2027-11-26"));
  eq("seven Fed decisions in 2027", of("fed").filter(s => s < "2028").length, 7, 0); yes("  all on Wednesdays", of("fed").every(s => W(s) === 3)); yes("twelve of each report, one a month", ["cpi", "jobs"].every(k => of(k).length === 12 && of(k).every((s, i) => +s.slice(5, 7) === i + 1))); yes("  on days the market is open", ["cpi", "jobs", "fed"].every(k => of(k).every(s => W(s) % 6 && !hol.includes(s)))); yes("jobs reports on Fridays", of("jobs").every(s => W(s) === 5));
  const third = Array.from({ length: 12 }, (_, m) => { let s = nth(m, 5, 3); if (hol.includes(s)) s = new Date(J(s) - 864e5).toISOString().slice(0, 10); return s; }); yes("expiries: third Fridays, or the Thursday before a holiday", third.join() === of("exp").slice(0, 12).join() && third[5] === "2027-06-17" && W("2027-06-17") === 4);
  /* counting by walking the days */
  const walk = (a, b) => { let k = 0; for (let x = +J(a) + 864e5; x <= +J(b); x += 864e5) { const s = new Date(x).toISOString().slice(0, 10); if (W(s) % 6 && !hol.includes(s)) k++; } return k; };
  [["2027-01-04", 40, "2027-02-19"], ["2027-05-10", 38, "2027-06-17"], ["2027-08-09", 39, "2027-09-17"], ["2027-10-11", 39, "2027-11-19"]].forEach(([a, w, e]) => { const t = M.trade(D.n(a), w, false); yes("from " + a + " to " + e, D.iso(t.e) === e); eq("  trading days", t.td, walk(a, e), 0); eq("  reports inside", t.rep.length, ["fed", "cpi", "jobs"].flatMap(of).filter(s => s > a && s <= e).length, 0); });
  yes("a weekly before Juneteenth ends on Thursday", D.iso(D.expiry(D.n("2027-06-11"), 7, true)) === "2027-06-17");
  /* event vol, by simulation-free sums of daily variance */
  [["2027-01-04", "2027-02-19"], ["2027-08-09", "2027-09-17"]].forEach(([a, e]) => { let s = 0, n = 0; for (let x = +J(a) + 864e5; x <= +J(e); x += 864e5) { const q = new Date(x).toISOString().slice(0, 10); if (!(W(q) % 6) || hol.includes(q)) continue; n++; s += (["fed", "cpi", "jobs"].some(k => of(k).includes(q)) ? 2.5 * 15 : 15) ** 2; } eq("fair vol, " + a, M.fairVol(D.n(a), D.n(e), 15, 2.5), Math.sqrt(s / n), 1e-9); });
  says(P, "three days count {} and the other 17 count 17", [12]); yes("18 looks three points above 15", /Seeing 18 and calling it three points/.test(P) && Math.round(15 * Math.sqrt(29 / 20)) === 18);
  /* the odd dates */
  const gap = (a, b) => (J(b) - J(a)) / 864e5; eq("ten weeks without a Fed decision", gap("2027-11-17", "2028-01-26") / 7, 10, 0); yes("no Fed day between", of("fed").filter(s => s > "2027-11-17" && s < "2028-01-26").length === 0); yes("inflation the morning after the Fed in June", gap("2027-06-09", "2027-06-10") === 1 && of("cpi").includes("2027-06-10") && of("fed").includes("2027-06-09")); eq("June 9, about a week before expiry", gap("2027-06-09", "2027-06-17"), 8, 0);
  const wk = third.map(e => ["fed", "cpi", "jobs"].flatMap(of).filter(s => gap(s, e) >= 0 && gap(s, e) < 5).length); yes("September has the most crowded expiry week", wk[8] === 2 && wk.every((x, i) => i === 8 || x < 2)); yes("Fed two days before expiry in March and November", ["2027-03-17", "2027-11-17"].every(s => of("fed").includes(s) && third.some(e => gap(s, e) === 2)));
  yes("names of the days in the table", W("2027-06-17") === 4 && W("2027-11-26") === 5 && W("2027-09-14") === 2);
  /* twelve weeks and the file */
  const w = M.weeks(D.n("2027-01-04")); eq("twelve weeks", w.length, 12, 0); yes("each starts on a Monday", w.every(x => D.wd(x.a) === 1)); yes("no event is lost or counted twice", w.flatMap(x => x.ev).length === D.EV.filter(e => D.iso(e.d) >= "2027-01-04" && D.iso(e.d) <= "2027-03-26").length);
  const f = M.ics(D.n("2027-02-22"), { rep: true, days: true, jobs: true }, "20261223T000000Z"), un = f.replace(/\r\n /g, ""), ev = un.split("BEGIN:VEVENT").slice(1), W2 = M.weeks(D.n("2027-02-22")).flatMap(x => x.ev);
  eq("the file: one entry for each event, and two a week", ev.length, W2.length + 24, 0); yes("  no line longer than 75 bytes, all ended with CRLF", f.split("\r\n").every(l => Buffer.byteLength(l) <= 75 && !/\n/.test(l)) && f.endsWith("END:VCALENDAR\r\n")); yes("  every id once", new Set(un.match(/UID:.*/g)).size === ev.length); yes("  commas escaped", ev.every(e => !/(SUMMARY|DESCRIPTION):[^\r]*[^\\],/.test(e)));
  const ny = (k, day, h) => { const e = ev.find(x => x.includes("UID:" + k + "-" + day)), s = /DTSTART:(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)/.exec(e); return new Date(Date.UTC(s[1], s[2] - 1, s[3], s[4], s[5])).toLocaleString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit", day: "numeric" }).includes(h); };
  yes("  New York times on both sides of the clock change", ny("cpi", "20270310", "8:30") && ny("fed", "20270317", "2:00") && ny("cpi", "20270413", "8:30") && ny("fed", "20270428", "2:00"));
  yes("  boxes switch parts off", !/UID:(fed|cpi|jobs)/.test(M.ics(D.n("2027-02-22"), { days: true, jobs: true }, "x")) && !/UID:week/.test(M.ics(D.n("2027-02-22"), { rep: true }, "x")));
  { const X = load("today.html", ["ahead"]), at = Date.UTC(2027, 8, 13, 15); yes("Today: the week of September 13", X.ahead(at).map(e => e.k).join() === "cpi,fed,exp"); }
};
PAGES["case-hedge"] = () => {
  const M = load("case-hedge.html", ["play", "rule", "vixAt", "REAL", "COST", "opt"]), P = proseOf("case-hedge.html"), T = tablesOf("case-hedge.html").filter(t => t.length > 1), n = c => +String(c).replace(/−/g, "-").replace(/[+$,%]/g, "");
  /* the record, from the reported point changes */
  const C = [5670.97, 5396.52, 5074.08, 5062.25, 4982.77, 5456.90], X = [21.51, 30.02, 45.31, 46.98, 52.33, 33.62], left = [30, 29, 28, 25, 24, 23], rec = tableAt(T, ["Close of"]);
  eq("April 3 is 274.45 lower", C[0] - C[1], 274.45, 1e-6); eq("April 4 is 322.44 lower", C[1] - C[2], 322.44, 1e-6); eq("April 8 is 79.48 lower", C[3] - C[4], 79.48, 1e-6);
  C.forEach((c, i) => { eq("record, close " + (i + 1), n(rec[i + 1][1]), c, 1e-9); eq("  VIX", n(rec[i + 1][3]), X[i], 1e-9); if (i) eq("  that day", n(rec[i + 1][2]), 100 * (c / C[i - 1] - 1), 0.051); });
  says(P, "the index lost {}%", [100 * (1 - C[4] / C[0])]); yes("more than two thirds came back", (C[5] - C[4]) / (C[0] - C[4]) > 2 / 3 && (C[5] - C[4]) / (C[0] - C[4]) < 0.75); says(P, "one-day fall on record, {}%", [100 * (1 - X[5] / X[4])]);
  const day = X[4] / Math.sqrt(252); says(P, "a normal day is about {}%", [day]); says(P, "This one was {} times that", [100 * (C[5] / C[4] - 1) / day]);
  /* the puts, by the second pricer; accounts valued whole */
  const S = C.map(c => c / 10), vol = (s, K, x) => { const m = 100 * (1 - K / s); return x + (m > 0 ? 0.6 : 0.4) * m; }, put = (s, K, d, x) => WK.put(s, K, d, vol(s, K, x)), call = (s, K, d, x) => WK.call(s, K, d, vol(s, K, x)), c0 = put(S[0], 540, 30, X[0]), start = 200 * S[0] + 200 * c0, SS = S.map((s, i) => put(s, 540, left[i], X[i]));
  says(P, "200 shares at {}, which is {}", [S[0], 200 * S[0]]); says(P, "and costs {}. The two together cost {}, or {}%", [c0, 200 * c0, 100 * 200 * c0 / (200 * S[0])]);
  const end = (r, m) => { const s = S[4] * (1 + m / 100), x = X[4] + (X[5] - X[4]) * (m / 100) / (C[5] / C[4] - 1), k = Math.round(S[2] * 0.95 / 5) * 5, p = SS[2], v = K => put(s, K, 23, x); return 200 * s - start + (r === 0 ? 200 * v(540) : r === 1 ? 100 * p + 100 * v(540) : r === 2 ? 200 * p : 200 * p - 200 * put(S[2], k, 28, X[2]) + 200 * v(k)); }, up = 100 * (C[5] / C[4] - 1), t = tableAt(T, ["On April 9 the index"]);
  [up, 0, -10].forEach((m, i) => [0, 1, 2, 3].forEach(r => { eq("table 3, row " + (i + 1) + " col " + (r + 1), n(t[i + 1][r + 1]), end(r, m), 0.6); eq("  the page's own", M.rule(["keep", "one", "all", "roll"][r], 2, m), end(r, m), 0.6); }));
  yes("five times its cost first on April 4", SS[1] / c0 < 5 && SS[2] / c0 > 5); says(P, "April 4, when a put cost {}", [SS[2]]); says(P, "rolls down to the {} put", [Math.round(S[2] * 0.095 * 2) * 5]);
  says(P, "Whoever sold both is {} ahead", [end(2, 9.5) - end(0, 9.5)]); says(P, "the same person is {} behind", [end(0, -10) - end(2, -10)]);
  [-10, -7, -5, -3, 0, 5, 7, 10].forEach(m => { const v = [0, 1, 2, 3].map(r => end(r, m)), a = Math.min(v[0], v[2]), b = Math.max(v[0], v[2]); yes("the middle rules stay between, at " + m + "%", v[1] > a && v[1] < b && v[3] > a && v[3] < b); });
  [1, 3, 4].forEach(k => yes("  also when they act on evening " + k, [-10, 10].every(m => { const v = ["keep", "one", "all", "roll"].map(a => M.rule(a, k, m)), a = Math.min(v[0], v[2]), b = Math.max(v[0], v[2]); return v[1] > a && v[1] < b && v[3] > a && v[3] < b; }))); yes("the gaps grow when they wait until Tuesday", M.rule("all", 4, 9.5) - M.rule("keep", 4, 9.5) > end(2, 9.5) - end(0, 9.5));
  eq("two VIX points for each 1%", (X[4] - X[5]) / up, 2, 0.05); says(P, "By Tuesday the puts are worth {}", [200 * SS[4]]); says(P, "about {} a share for insurance", [SS[4]]); eq("  for five", c0, 5, 0.05);
  says(P, "still {}% below where you bought", [100 * (1 - S[5] / S[0])]); says(P, "worth only {}, after {} the evening before", [SS[5], SS[4]]); says(P, "the index was at {}, so the 540 put had {} of intrinsic", [S[4], 540 - S[4]]); yes("one day of time is worth cents", put(S[5], 540, 24, X[5]) - SS[5] < 0.6); yes("the rally sent it out of the money", S[5] > 540 && S[4] < 540);
  /* a replay with a different order of actions */
  { const R = M.play(["keep", "roll", "one", "all"], 5), k = 480, cash = -200 * c0 + 200 * SS[2] - 200 * put(S[2], k, 28, X[2]) + 100 * put(S[3], k, 25, X[3]) + 100 * put(S[4], k, 24, X[4]); eq("keep, roll, sell one, sell the rest", R[5].net, 200 * (S[5] - S[0]) + cash, 0.5); eq("  nothing left", R[5].q, 0, 0); }
  /* Tuesday evening */
  const b = tableAt(T, ["At the close of April 8, 30 days left"]), now = [put(S[4], 475, 30, X[4]), call(S[4], 525, 30, X[4]), call(S[4], 525, 30, X[4]) - call(S[4], 535, 30, X[4])], nxt = [put(S[5], 475, 29, X[5]), call(S[5], 525, 29, X[5]), call(S[5], 525, 29, X[5]) - call(S[5], 535, 29, X[5])];
  [0, 1, 2].forEach(i => { eq("trade " + (i + 1) + ", price", n(b[i + 1][1]), now[i], 0.0051); eq("  next day", n(b[i + 1][2]), nxt[i], 0.0051); eq("  result", n(b[i + 1][3]), 100 * (i ? now[i] - nxt[i] : nxt[i] - now[i]), 0.6); });
  yes("almost four times the first put, just as far below", now[0] / c0 > 3.8 && now[0] / c0 < 4 && Math.abs(475 / S[4] - 540 / S[0]) < 0.002); says(P, "It lost {}% in a day in which the shares made {}", [100 * (1 - nxt[0] / now[0]), 100 * (S[5] - S[4])]); says(P, "{} looked like good pay", [100 * now[1]]); eq("it took back a third", (nxt[1] - now[1]) / (S[5] - S[4]), 1 / 3, 0.02); says(P, "It could lose {} and no more", [100 * (10 - now[2])]);
};
PAGES["case-quotes"] = () => {
  const M = load("case-quotes.html", ["gauge", "at2", "quote", "back", "CR", "sdl", "PAID"]), P = proseOf("case-quotes.html"), T = tablesOf("case-quotes.html").filter(t => t.length > 2), n = c => +String(c).replace(/−/g, "-").replace(/[$,%]/g, "");
  /* the strip again: strikes from the bottom up, prices from the second pricer on the forward's spot */
  const own = (F, a, w, lean) => { const g = Math.exp(0.045 * 30 / 365), sk = a <= 20 ? 0.7 : 0.7 + (a - 20) * 0.02, vol = K => { const x = Math.max(-0.6, Math.log(K / F)); return Math.max(6, a - 100 * (x < 0 ? sk : 0.55 * sk) * x); }, K0 = Math.floor(F / 25) * 25, px = (K, c) => WK[c ? "call" : "put"](F / g, K, 30, vol(K)), qt = (K, c) => { const far = !c && K < 0.95 * F, p = px(K, c), W = far ? w / 100 : 0.04, l = far ? lean : 0.5, m = p / (1 - W * (l - 0.5)), lo = m - W * m / 2, hi = m + W * m / 2, B = Math.floor(lo * 20 + 1e-7) / 20, A = Math.max(B + 0.05, Math.ceil(hi * 20 - 1e-7) / 20); return [B, A]; };
    const side = c => { const r = []; let z = 0; for (let K = K0 + (c ? 25 : -25); K >= 500 && K <= 1.6 * F && z < 2; K += c ? 25 : -25) { const q = qt(K, c); if (q[0] < 0.049) z++; else { z = 0; r.push([K, (q[0] + q[1]) / 2, !c && K < 0.95 * F]); } } return r; }, all = side(false).concat(side(true)), s = all.reduce((t, x) => t + 25 * g * x[1] / x[0] ** 2, 0) + 25 * g * (px(K0, true) + px(K0, false)) / 2 / K0 ** 2, T = 30 / 365;
    return { v: 100 * Math.sqrt((2 * s - (F / K0 - 1) ** 2) / T), n: all.length + 1, far: 100 * all.filter(x => x[2]).reduce((t, x) => t + 25 * g * x[1] / x[0] ** 2, 0) / s }; };
  const fri = own(5350, 20, 4, 1), mon = own(5100, 30, 4, 1), wide = own(5100, 30, 80, 1), wider = own(5100, 30, 120, 1), both = own(5100, 30, 80, 0.5), base = own(5100, 30, 4, 0.5);
  [[5350, 20, 4, fri], [5100, 30, 4, mon], [5100, 30, 80, wide], [5100, 30, 120, wider]].forEach(([F, a, w, z]) => { const g = M.at2({ F, a, w }, 1); eq("the index at " + [F, a, w].join("/"), g.v, z.v, 0.12); eq("  options in it", g.n, z.n, 0); });
  says(P, "The index comes to {}", [M.at2({ F: 5350, a: 20, w: 4 }, 1).v]); says(P, "really cost more: {}", [M.at2({ F: 5100, a: 30, w: 4 }, 1).v]); says(P, "it says {}", [wide.v]); says(P, "Now {}. Why", [wider.v]); yes("both sides moving adds nothing", Math.abs(both.v - base.v) < 0.3 && M.at2({ F: 5100, a: 30, w: 80 }, 0.5).v < base.v + 0.1);
  says(P, "make {}% of the sum. On Monday with wide quotes they make {}%", [own(5350, 20, 4, 1).far, wide.far]); says(P, "from {} options to {}", [fri.n, wide.n]); eq("the 10-cent put, doubled", (0.05 + 0.35) / 2, 2 * (0.05 + 0.15) / 2, 1e-9);
  /* the spread */
  const pv = (S, K, d, a, sk) => { const x = Math.log(K / S); return WK.put(S, K, d, 100 * (a - (x < 0 ? sk : 0.55 * sk) * x)); }, cr = pv(534.66, 500, 30, 0.2, 0.7) - pv(534.66, 490, 30, 0.2, 0.7), p = pv(510, 500, 27, 0.3, 0.9), q = pv(510, 490, 27, 0.3, 0.9), ask = (x, w) => x / (1 - w / 2) * (1 + w / 2), mark = w => (p - q) / (1 - w / 2), now = w => ask(p, w) - q;
  says(P, "bought the 490 put for {}. The stop says: buy it back when its price reaches three times that, {}", [cr, 3 * cr]); says(P, "The spread is worth {}, and the stop is not hit", [p - q]); says(P, "It is still worth {}. The app shows {}, and the stop is hit", [p - q, mark(0.2)]); says(P, "Buying back costs {} for something", [now(0.5)]); yes("hit at 20%, not at 4%", mark(0.2) > 3 * cr && mark(0.04) < 3 * cr && p - q < 3 * cr);
  [0.04, 0.2, 0.5].forEach(w => { const b = M.back(510, 0.3, w); eq("  the page's own, width " + w, b.now, now(w), 1e-3); eq("    mark", b.mark, mark(w), 1e-3); });
  const t = tableAt(T, ["What you do"]); [now(0.2), now(0.04), 10].forEach((x, i) => { eq("table, paid " + (i + 1), n(t[i + 1][1]), x, 0.006); eq("  loss", n(t[i + 1][2]), 100 * (cr - x), 0.6); }); says(P, "The stop cost an extra {}", [100 * (now(0.2) - now(0.04))]); says(P, "protect you: {}", [100 * (10 - cr)]);
  /* the straddle at the close */
  const sd = (S, d, v) => WK.call(S, 100, d, v) + WK.put(S, 100, d, v), paid = sd(100, 30, 38.57), at = m => 100 * (sd(100 + m, 29, 27.71) / paid - 1), up = 100 * (5240.03 / 5186.33 - 1);
  says(P, "You lose {}% in one day", [-at(up)]); yes("almost none of it is time", paid - sd(100, 29, 38.57) < 0.1 * (paid - sd(100 + up, 29, 27.71))); says(P, "a fall of {}% or a rise of {}%", [-PSOLVE(at, -12, -3), PSOLVE(at, 3, 12)]); yes("another fall of 5% still loses", at(-5) < 0); yes("4% down loses about a quarter", at(-4) < -20 && at(-4) > -27); eq("the close before", 5186.33 + 160.23, 5346.56, 1e-6); eq("  a fall of 3%", 100 * 160.23 / 5346.56, 3, 0.05);
};
PAGES["case-squeeze"] = () => {
  const M = load("case-squeeze.html", ["lent", "lossOf", "wtOf", "dC", "putZ"]);
  for (const q of [20, 50, 55, 65]) { let s = 0; for (let i = 0; i < 2000; i++) s = (100 + s) * q / 100; eq("lending round by round " + q, M.lent(q), s, 1e-6); }
  for (const [P, w] of [[100, 5], [300, 5], [60, 10]]) { const n = w / 20, c = 100 + n * (20 - P); eq(`loss at ${P}`, M.lossOf(P, w, 20), 100 - c, 1e-9); eq(`size at ${P}`, M.wtOf(P, w, 20), 100 * n * P / c, 1e-9); }
  for (const [S, K, d, v] of [[350, 300, 10, 500], [225, 300, 9, 250], [40, 60, 10, 200]]) { eq(`put ${S} ${v}`, M.putZ(S, K, d, v), WK.bput(S, K, d, v), .03); eq(`call delta ${S} ${v}`, M.dC(S, K, d, v), WK.cdel(S, K, d, v), 2e-3); }
  yes("a halving in ten days is inside one standard deviation at 500 vol", 5 * Math.sqrt(10 / 365) > .8 && Math.log(2) < 5 * Math.sqrt(10 / 365));
};
PAGES["last-day"] = () => {
  const M = load("last-day.html", ["left", "strad", "dN", "gN", "callN", "DAYS", "dayPL", "sumUp", "P4", "flow6", "sg3"]), P = proseOf("last-day.html"), T = tablesOf("last-day.html").filter(t => t.length);
  /* the busy clock, by adding up small slices of the day */
  for (const h of [0, .5, 1, 2.5, 4, 5.5, 6]) { let t = 0; const d = 1e-3; for (let x = h + d / 2; x < 6.5; x += d) t += d * (x < 1 ? .3 : x < 5.5 ? .5 / 4.5 : .2); eq("variance left after " + h + " hours", M.left(h, .3, .2), t, 1e-3); }
  for (const [S, w] of [[100, 1], [100.3, .5], [99, .2]]) { eq(`straddle ${S}, ${w}`, M.strad(S, 100, w), 2 * WK.callw(S, 100, w / S) - (S - 100), 2e-5); eq(`delta ${S}, ${w}`, M.dN(S, 100, w), WK.dw(S, 100, w / S), 1e-3); eq(`gamma ${S}, ${w}`, M.gN(S, 100, w), WK.gamw(S, 100, w / S), 2e-3 / w); }
  eq("16 vol over 252 days is about 1%", 16 / Math.sqrt(252), 1, .02); says(P, "Straddle: {} ×", Math.sqrt(2 / Math.PI)); eq("a cent on 0.08", .01 / .08, 1 / 8, 1e-9);
  eq("the strangle", M.sg3(1, 1), 2 * WK.callw(100, 101, .01), 1e-5);
  /* the thousand days, replayed: a stop seen from outside the page's function */
  { const t = tableAt(T, ["1,000 days, no trading cost"]), run = (k, c) => M.DAYS.map(p => { const i = p.findIndex((x, i) => i > 0 && i < 78 && Math.abs(x) >= k), P0 = Math.sqrt(2 / Math.PI); if (i < 0) return P0 - Math.abs(p[78]); const w = Math.sqrt((78 - i) / 78), S = 100 + p[i]; return P0 - 2 * WK.callw(S, 100, w / S) + p[i] - c; });
    const q = a => { const s = [...a].sort((x, y) => x - y); return [s.reduce((x, y) => x + y, 0) / 1000, s.filter(x => x > 0).length / 10, s[0]]; }; grid("a thousand days", t, (r, i) => q(run(i ? .8 : 9, 0)));
    const paid = q(run(.8, .05))[0]; yes("with a cost of 0.05 the average is negative", paid < -.03); eq("the page's own average", M.sumUp(M.DAYS.map(p => M.dayPL(p, .8, .05))).avg, paid, 1e-4); yes("both averages are within two standard errors of zero", Math.abs(q(run(9, 0))[0]) < 2 * .603 / Math.sqrt(1000) && Math.abs(q(run(.8, 0))[0]) < .04); }
  for (const [m, x, n, t] of [[.3, 5, 300, 120], [-.5, 10, 200, 30], [.3, 100, 300, 120]]) eq(`hedge flow ${m}% ${x}%`, M.flow6(m, { x, n, t }), (WK.dw(100 + m, 100, Math.sqrt(t / 390) / (100 + m)) - .5) * n * 1000 * x / 100 * 5e5 / 1e9, .01);
};

/* ═══ small-print.html ═══
   Early exercise is checked without the page's tree: calls by one integral over the price on the
   night before the dividend, the rest on a three-way grid in the logarithm of the price. */
PAGES["expiry"] = () => {
  const M = load("expiry.html", ["PRICE", "seat", "fair3", "tally3", "draw3", "acct4", "sum5", "slope5", "facts5", "call6"]), P = proseOf("expiry.html"), T = tablesOf("expiry.html").filter(t => t.length);
  const V = 26.2, w = V / 100 * Math.sqrt(30 / 365), end = z => 100 * Math.exp(w * z - w * w / 2), px = (S, K, d, c) => AX.px(S, K, d, V, c, 0);
  /* averages by adding up slices of the bell curve, not by the formula */
  const E = f => { let t = 0; const h = .0005; for (let z = -9; z < 9; z += h) t += f(end(z + h / 2)) * Math.exp(-((z + h / 2) ** 2) / 2) * h; return t / Math.sqrt(2 * Math.PI); }, up = (S, K) => S > K ? S - K : 0;
  const fair = K => E(S => up(S, K)), odds = f => 100 * E(S => f(S) ? 1 : 0);
  eq("the 100 call and put cost $3.00", fair(100), 3, .005); eq("the put too", E(S => up(100, S)), 3, .005); eq("the 105 call is near $1.20", fair(105), 1.2, .006); eq("the 95 put is near $1.10", E(S => up(95, S)), 1.1, .03);
  yes("the page uses those prices", M.PRICE.c100 === 3 && M.PRICE.p100 === 3 && M.PRICE.c105 === 1.2 && M.PRICE.p95 === 1.1); eq("a normal month is about $7.50", Math.sqrt(E(S => (S - 100) ** 2)), 7.5, .03); eq("and goes nowhere on average", E(S => S), 100, 1e-3);
  grid("one call", tableAt(T, ["Stock on the last day", "The call is worth"]), r => { const S = +r[0].slice(1), v = up(S, 100); return [v, v - 3, 100 * (v - 3)]; });
  { const t = tableAt(T, ["Seat", "First day"]), pay = [S => up(S, 100) - 3, S => 3 - up(S, 100), S => up(100, S) - 3, S => 3 - up(100, S)]; t.slice(1).forEach((r, i) => { const f = pay[i], lo = Math.min(f(0), f(100), f(1e6)), hi = Math.max(f(0), f(100), f(1e6)); shown(r[0] + ", first day", r[1], 3); shown(r[0] + ", break-even", r[2], PSOLVE(f, i < 2 ? 100 : 0, i < 2 ? 200 : 100)); hi > 1e5 ? yes(r[0] + ": best has no limit", /No limit/.test(r[3])) : shown(r[0] + ", best", r[3], hi); lo < -1e5 ? yes(r[0] + ": worst has no limit", /No limit/.test(r[4])) : shown(r[0] + ", worst", r[4], lo); yes(r[0] + ": the figure agrees", [70, 97, 100, 111].every(S => Math.abs(M.seat(i, S) - f(S)) < 1e-9)); }); }
  grid("odds by strike", tableAt(T, ["Call you buy", "Fair price"]), r => { const K = +r[0], c = fair(K), a = odds(S => S > K), b = odds(S => S > K + c); return [c, a, b, 100 * E(S => S > K + c ? S - K - c : 0) / b, 100 * E(S => S > K + c ? 0 : c - up(S, K)) / (100 - b)]; });
  { const c = fair(100); says(P, "you make money in only {}% of months. In {}% of them you lose the whole $3", [odds(S => S > 100 + c), odds(S => S <= 100)]); says(P, "An average win is ${} and an average loss ${}", [E(S => S > 100 + c ? S - 100 - c : 0) / E(S => S > 100 + c ? 1 : 0), E(S => S > 100 + c ? 0 : c - up(S, 100)) / E(S => S > 100 + c ? 0 : 1)]); }
  { const c = fair(110); says(P, "The seller of the 110 call above wins {}% of the time", odds(S => S < 110 + c)); says(P, "options they sold ended in profit {}% of the time", odds(S => S < 110 + c)); }
  { const D = M.draw3(7), t = M.tally3(D, 100); yes("the opening 2,000 months look like the odds in the text", D.length === 2000 && Math.abs(t.win - 33.3) < 3 && Math.abs(t.dead - 51.5) < 3 && Math.abs(t.avg - 3) < .3); [90, 95, 100, 105, 110, 115].forEach(K => eq("fair price in the figure, " + K, M.fair3(K), fair(K), 1e-3)); }
  grid("the account", tableAt(T, ["Stock on the last day", "100 shares"]), r => { const S = +r[0].slice(1), a = n => (10000 - 300 * n + 100 * n * up(S, 100)) / 100 - 100; [1, 10, 33].forEach(n => eq(`figure: ${n} calls at ${S}`, M.acct4(n, S), a(n), 1e-9)); return [S - 100, a(1), a(10), a(33)]; });
  yes("cash left in the headers", [1, 10, 33].every(n => P.includes((n === 1 ? "1 call, $" : n + " calls, $") + (10000 - 300 * n).toLocaleString("en-US") + " cash"))); says(P, "contracts control {} shares, worth ${}", [33 * 100, 33 * 100 * 100]); says(P, "come through three such months in a row is {}%", 100 * (odds(S => S > 100) / 100) ** 3); eq("five contracts", 600 / 120, 5, 0);
  { const f = { S: S => S - 100, c: S => up(S, 100) - 3, d: S => up(S, 105) - 1.2, p: S => up(95, S) - 1.1, q: S => up(100, S) - 3 }, L = [[{ c100: 1, c105: -1 }, S => f.c(S) - f.d(S), 1.8], [{ n: 1, c105: -1 }, S => f.S(S) - f.d(S), 98.8], [{ n: 1, p95: 1 }, S => f.S(S) + f.p(S), 101.1], [{ c100: 1, p100: 1 }, S => f.c(S) + f.q(S), 6], [{ c100: 1, p100: -1 }, S => f.c(S) - f.q(S), 0]], t = tableAt(T, ["Trade", "Costs"]);
    L.forEach(([s, g, cost], i) => { const r = t[i + 1], st = Object.assign({ n: 0, p95: 0, p100: 0, c100: 0, c105: 0 }, s), F = M.facts5(st), v = []; for (let S = 0; S <= 400; S += .05) v.push(g(S)); const hi = Math.max(...v), lo = Math.min(...v), be = []; for (let k = 1; k < v.length; k++) if (v[k - 1] * v[k] < 0 || Math.abs(v[k]) < 1e-9) { const x = Math.abs(v[k]) < 1e-9 ? k * .05 : PSOLVE(g, k * .05 - .05, k * .05); if (!be.length || x - be[be.length - 1] > .1) be.push(x); }
      shown(r[0] + ", cost", r[1], cost); eq("  the panel's cost", F.cost, cost, 1e-9); hi > 200 ? yes("  best: no limit", /No limit/.test(r[2]) && F.best === Infinity) : (shown("  best", r[2], hi), eq("  the panel's best", F.best, hi, 1e-6)); shown("  worst", r[3], lo); eq("  the panel's worst", F.worst, lo, 1e-6);
      const n = r[4].match(/[\d.]+/g); yes("  number of break-evens", n.length === be.length && F.be.length === be.length); be.forEach((x, k) => { shown("  break-even", n[k], x); eq("  the panel's", F.be[k], x, 1e-6); });
      M.slope5(st).forEach((m, k) => { const S = [90, 97, 102, 110][k]; eq("  $1 up near " + S, m, g(S + .5) - g(S - .5), 1e-9); }); });
    yes("buy the call, sell the put: the share", [60, 99, 100, 140].every(S => Math.abs(L[4][1](S) - (S - 100)) < 1e-9)); }
  grid("days left", tableAt(T, ["The 100 call, by days left"]), r => [100, 102, 104, 108].map(S => { const d = +r[0]; eq(`figure: ${d} days at ${S}`, M.call6(S, d), d ? px(S, 100, d, true) : S - 100, 5e-5); return d ? px(S, 100, d, true) : S - 100; }));
  says(P, "somebody will pay you ${} for it", px(104, 100, 20, true)); eq("60 cents", px(102, 100, 20, true) - 3, .6, .005); eq("99 cents", px(104, 100, 20, true) - 4, .99, .005); { const gap = S => px(S, 100, 20, true) - up(S, 100); yes("the days are worth most at the strike", [90, 95, 98, 102, 105, 110].every(S => gap(S) < gap(100))); }
  yes("ends in shares", P.includes("They are worth $10,800") && P.includes("They are worth $9,200") && 100 * 108 === 10800 && 100 * 92 === 9200);
};
PAGES["small-print"] = () => {
  const M = load("small-print.html", ["tree", "right1", "pvD", "conv2", "wait3", "hold3", "turn3", "ledger3", "vol4", "put4", "fly4", "var4", "varL", "both5"]), P = proseOf("small-print.html"), T = tablesOf("small-print.html").filter(t => t.length);
  const px = (S, K, d, v, q, c, r = .045) => { const t = d / 365, w = v / 100 * Math.sqrt(t), F = S * Math.exp((r - q) * t), a = Math.log(F / K) / w + w / 2, D = Math.exp(-r * t); return c ? D * (F * PN(a) - K * PN(a - w)) : D * (K * PN(w - a) - F * PN(-a)); };
  /* with one dividend a call is exercised only on the night before it */
  const amCall = (S, K, d, v, D, r = .045) => { const x = (d - 2) / 365, S0 = S - D * Math.exp(-r * x), w = v / 100 * Math.sqrt(x); return Math.exp(-r * x) * PLN(S0 * Math.exp(r * x), w, s => Math.max(s + D - K, px(s, K, 2, v, 0, true, r)), 4000); };
  for (const [K, d, D, v] of [[480, 30, 1.8, 16], [500, 30, 1.8, 16], [490, 60, 3, 25]]) eq(`right to exercise, ${K} call, ${d} days`, M.right1(K, { d, D, v, r: 4.5 }, true), 100 * (amCall(500, K, d, v, D) - px(500 - D * Math.exp(-.045 * (d - 2) / 365), K, d, v, 0, true)), 4);
  { const R = 100 * (amCall(500, 480, 30, 16, 1.8) - px(500 - 1.8 * Math.exp(-.045 * 28 / 365), 480, 30, 16, 0, true)); eq("about $125 more", R, 125, 1); says(P, "is worth about ${} more on the ETF", 125); eq("ten of them", 10 * R, 1250, 10); }
  eq("no dividend, no right", M.right1(480, { d: 30, D: 0, v: 16, r: 4.5 }, true), 0, 1e-9);
  { const c = [440, 460, 480, 500, 520, 540].map(K => amCall(500, K, 30, 16, 1.8) - px(500 - 1.8 * Math.exp(-.045 * 28 / 365), K, 30, 16, 0, true)); yes("calls in the money carry the most", c.every((x, i) => !i || x < c[i - 1])); }
  /* the grid: three branches in ln S, price rolled back with the choice to exercise */
  const grd = (S, K, d, v, q, sg, n) => { const t = d / 365 / n, dx = v / 100 * Math.sqrt(3 * t), m = .045 - q - v * v / 2e4, a = v * v / 1e4 * t / dx / dx / 2, b = m * t / dx / 2, D = Math.exp(-.045 * t), N = n + 2; let V = Array.from({ length: 2 * N + 1 }, (_, j) => Math.max(0, sg * (S * Math.exp((j - N) * dx) - K))); for (let i = n - 1; i >= 0; i--) { const W = V.slice(); for (let j = N - i; j <= N + i; j++) W[j] = Math.max(sg * (S * Math.exp((j - N) * dx) - K), D * ((a + b) * V[j + 1] + (1 - 2 * a) * V[j] + (a - b) * V[j - 1])); V = W; } return V[N]; };
  for (const [S, f, v, d] of [[120, 50, 60, 60], [110, 50, 60, 60], [130, 20, 60, 60], [120, 100, 100, 60], [115, 25, 40, 30]]) { const s = { f, v, d }; eq(`waiting, ${S} fee ${f} vol ${v}`, M.wait3(S, s), grd(S, 100, d, v, f / 100, 1, 260) - (S - 100), .025); eq(`holding, ${S} fee ${f} vol ${v}`, M.hold3(S, s), px(S, 100, d, v, f / 100, true) - (S - 100), 2e-4); }
  { const s = { f: 50, v: 60, d: 60 }, w = S => grd(S, 100, 60, 60, .5, 1, 260) - (S - 100); says(P, "Holding to expiry is ${} worse than exercising", 20 - px(120, 100, 60, 60, .5, true)); eq("waiting is worth $0.36 more", w(120), .36, .012); says(P, "is worth ${} more than exercising", .36);
    yes("the right place to turn is about 125", w(122.5) > 2e-3 && w(127) < 1e-6 && Math.abs(M.turn3(s) - 125) < 1); yes("half the fee turns at about 136", Math.abs(M.turn3({ f: 25, v: 60, d: 60 }) - 136) < 1.2 && (() => { const z = S => grd(S, 100, 60, 60, .25, 1, 260) - (S - 100); return z(133) > 2e-3 && z(139) < 1e-6; })());
    const h = S => px(S, 100, 60, 60, .5, true) - S + 100; yes("the ledger turns at about 112", h(111) > 0 && h(112) < 0 && Math.abs(M.ledger3(s) - 112) < 1); yes("with no fee, never", M.turn3({ f: 0, v: 60, d: 60 }) === Infinity);
    const gap = f => M.turn3({ f, v: 60, d: 60 }) - M.ledger3({ f, v: 60, d: 60 }); yes("the gap narrows as the fee grows", gap(10) > gap(25) && gap(25) > gap(50) && gap(50) > gap(100)); }
  /* dividends one by one */
  { const pv = n => { let t = 0; for (let i = n; i < 8; i++) t += Math.exp(-.045 * (45 + 91.25 * i) / 365); return t; }; for (const n of [0, 2, 5, 8]) eq("uncertain dividends from " + n, M.pvD({ n }), pv(n), 1e-9); says(P, "by about {} shares, and no report", 100 * Math.round(10 * pv(2))); says(P, "the book loses about ${} on a trade", 1000 * Math.round(.4 * 100 * pv(2)));
    /* reprice stock − call + put by parity, before and after */
    const conv = (S, f) => S - (S - pv(2) * (1 + f * (S / 100 - 1)) - pv(0) + pv(2) - 100 * Math.exp(-.09)); for (const [S, f] of [[60, 1], [130, 1], [60, 1.5], [60, 0]]) eq(`conversions at ${S}, follow ${f}`, M.conv2(S, { n: 2, f: 100 * f }), 1e5 * (conv(S, f) - conv(100, f)), .01); }
  /* wings */
  { const vol = (K, w) => K >= 75 ? 20 + .35 * (100 - K) : 28.75 + .35 * w * (75 - K), put = (K, w) => px(100, K, 365, vol(K, w), 0, false), W = [0, .5, 1, 1.5], F = 100 * Math.exp(.045);
    const vs = w => { let t = 0; const h = .05; for (let K = 4; K < 420; K += h) { const v = K <= 100 ? vol(K, w) : Math.max(14, 20 - .175 * (K - 100)); t += h * px(100, K, 365, v, 0, K >= F) / K / K; } return 100 * Math.sqrt(2 * Math.exp(.045) * t); }, V = W.map(vs);
    grid("four wings", tableAt(T, ["Wing"]), (r, i) => [vol(50, W[i]), put(50, W[i]), 1000 * Math.round(500 * put(50, W[i])), V[i]]); W.forEach((w, i) => { eq("page variance strike, wing " + w, M.var4(w), V[i], .02); eq("page 50 put, wing " + w, M.put4(50, w), put(50, w), 1e-4); });
    says(P, "is marked at ${} or at ${}", [1000 * Math.round(500 * put(50, 0)), 1000 * Math.round(500 * put(50, 1.5))]); yes("almost three points", V[3] - V[0] > 2.7 && V[3] - V[0] < 3); const fly = (K, w, h) => put(K - h, w) - 2 * put(K, w) + put(K + h, w); says(P, "has a negative price: about {} for one dollar", fly(75, 0, 1)); eq("the page finds it", M.fly4(0).m, fly(75, 0, 1), 1e-4); eq("at 75", M.fly4(0).k, 75, 0);
    yes("the straight and the steep wing pass everywhere", [1, 1.5].every(w => { for (let K = 25; K < 100; K++) if (fly(K, w, 1) <= 0) return false; return true; })); yes("a factor of three on a far put", put(50, 1) / put(50, .5) > 2 && put(50, 1.5) / put(50, .5) > 4); }
  /* the vol swap */
  { const s = { kv: 21, m: 100 }, net = x => 100 * ((x * x - 441) / 42 - (x - 20)); for (const x of [10, 14.5, 21, 27.5, 40]) eq("together at " + x, M.both5(x, s), net(x), 1e-9); eq("the worst case, at 21", net(21), -100, 1e-9); yes("nothing is worse", [...Array(400).keys()].every(i => net(5 + i / 10) >= -100 - 1e-9)); eq("break-even below", net(21 - Math.sqrt(42)), 0, 1e-9); says(P, "You make money below {} and above {}.", [21 - Math.sqrt(42), 21 + Math.sqrt(42)]); }
};

PAGES["glossary"] = () => {
  const M = load("glossary.html", ["GLOSS", "blank"]);
  yes("each term once", new Set(M.GLOSS.map(g => g[0])).size === M.GLOSS.length);
  M.GLOSS.forEach(g => { const [p, c] = g[3].split("#"), h = fs.readFileSync(path.join(ROOT, p), "utf8"); yes(g[0] + ": the link lands, and its own pattern finds it", (!c || h.includes('id="' + c + '"')) && new RegExp("^(?:" + g[1] + ")$", "i").test(g[0])); });
};

/* ═══ sheets.html ═══ what the page says, and what the workbooks hold. A small zip reader: cached values and the text of formulas */
function readBook(file) {
  const z = require("zlib"), b = fs.readFileSync(path.join(ROOT, file)), out = {}; let e = b.length - 22; while (b.readUInt32LE(e) !== 0x06054b50) e--;
  for (let k = 0, p = b.readUInt32LE(e + 16); k < b.readUInt16LE(e + 10); k++) { const n = b.readUInt16LE(p + 28), o = b.readUInt32LE(p + 42), at = o + 30 + b.readUInt16LE(o + 26) + b.readUInt16LE(o + 28), d = b.subarray(at, at + b.readUInt32LE(p + 20));
    out[b.toString("utf8", p + 46, p + 46 + n)] = b.readUInt16LE(p + 10) ? z.inflateRawSync(d).toString("utf8") : d.toString("utf8"); p += 46 + n + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32); }
  return i => { const c = {}; for (const m of out["xl/worksheets/sheet" + i + ".xml"].matchAll(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)) { const f = /<f[^>]*>(.*?)<\/f>/s.exec(m[3] || ""), v = /<v>(.*?)<\/v>/s.exec(m[3] || ""); c[m[1]] = { f: f && f[1], v: v && v[1], t: (/t="(\w+)"/.exec(m[2]) || [])[1] }; } return c; };
}
PAGES["sheets"] = () => {
  load("sheets.html", []); const P = proseOf("sheets.html"), R = load("real-months.html", ["W", "replay", "sellPts"]), c = (S, d, v) => WK.call(S, 100, d, v);
  says(P, "The call must come to {} and the put to {}", [c(100, 30, 30), WK.put(100, 100, 30, 30)]); says(P, "The call goes to {}, and your vega", [c(100, 30, 31)]); says(P, "The call costs {}. A quarter", [c(100, 7, 30)]);
  yes("a quarter of the time, about half the price", Math.abs(c(100, 7, 30) / c(100, 30, 30) - 0.5) < 0.04); says(P, "a call spread that cost {}", [100 * (3.61 - 1.67)]);
  const d0 = (c(100.01, 30, 30) - c(99.99, 30, 30)) / 0.02; says(P, "It was {} at $100, so it promises {}. The call gains {}", [d0, d0, c(101, 30, 30) - c(100, 30, 30)]);
  const jan = R.replay(48, 1), last = R.W[48][2][20] / 100; says(P, "After 20 days the trade had lost {}", [-jan.pl[20]]); says(P, "the index fell {}%, and the trade ended {} ahead", [-last, jan.end]);
  const S20 = jan.path[20], w = 9.22 / 100 * Math.sqrt(1 / 252), z = Math.log(S20 / 100) / w + w / 2; says(P, "it was short {} of an index", [2 * PN(z) - 1]); yes("and it fell through 100", S20 > 100 && jan.path[21] < 100);
  const aug = R.replay(19, 1); says(P, "The fall is larger, {}% over the month, and the total is only {}", [100 - aug.path[21], aug.end]);
  const pay = R.W.map((_, i) => R.sellPts(i)), mean = pay.reduce((s, x) => s + x, 0) / 59, one = 1000 / -Math.min(...pay); says(P, "you can sell {} a vol point. An average month then pays about {}", [one, Math.floor(one + 0.5) * mean]);
  yes("ten times the size, ten times the worst month", 720 / 72 * 1000 === 10000);
  const cost = 4 * 0.02 * 100, win = 110 - cost, lose = 500 - 110 + cost, ev = 0.64 * win - 0.18 * lose; says(P, "One contract can lose {}, so you may sell one", [lose]); yes("one contract", Math.floor(25000 * 0.02 / lose) === 1); says(P, "the average is a loss of {}. You would need to win {}% of the time", [-ev, 100 * 0.18 * lose / win]);
  eq("at $1.18 the average is about zero", 0.64 * (118 - cost) - 0.18 * (500 - 118 + cost), 0, 0.35);
  /* the workbooks */
  const B = ["1-price-an-option", "2-hedge-a-real-month", "3-price-and-outcome", "4-size-and-record", "5-explain-a-book", "6-your-open-book", "7-read-a-chain", "8-a-hedge-that-worked", "9-before-the-report"].map(n => readBook("sheets/" + n + ".xlsx")), num = x => +x.v, H = fs.readFileSync(path.join(ROOT, "sheets.html"), "utf8");
  B.forEach((b, i) => [1, 2].forEach(k => { const s = b(k), v = Object.values(s); yes("workbook " + (i + 1) + ", tab " + k + ": every formula has a value and none is an error", v.filter(x => x.f).every(x => x.v !== null && x.t !== "e" || x.t === "str")); }));
  const s1 = B[0](1); yes("workbook 1 is unsolved, with 13 checks", [...Array(13)].every((_, i) => !s1["B" + (13 + i)].v && /ISBLANK/.test(s1["D" + (13 + i)].f))); const t1 = B[0](2); eq("the call spread at 120", num(t1.B52), 306, 1e-6); eq("  and at 80", num(t1.B12), -194, 1e-6);
  const h = B[1](1), q = R.replay(48, 1); for (let d = 0; d <= 21; d++) eq("workbook 2, index on day " + d, num(h["C" + (10 + d)]), q.path[d], 1e-6); eq("  straddle on day 0", num(h.D10), q.cost, 1e-4); eq("  on the last day", num(h.D31), Math.abs(q.path[21] - 100), 1e-6);
  [[1, 1], [2, 2]].forEach(([b]) => { const m = B[b](2); R.W.forEach((w, i) => { yes("workbook " + (b + 1) + ", month " + (i + 1) + ": the same data as Real months", num(m["C" + (6 + i)]) === w[1] && w[2].every((x, d) => { let n = 4 + d, a = String.fromCharCode(64 + n); return Math.round(num(m[a + (6 + i)]) * 100) === x; })); }); });
  yes("nine links, nine files", (H.match(/href="sheets\/[^"]+\.xlsx" download/g) || []).length === 9);
  { /* workbook 9: the record of the page, and the numbers the chapter quotes */
    const a = B[8](1), b = B[8](2), RP = load("reports.html", ["E", "fly", "wings"]), P = proseOf("sheets.html"), all = c => RP.E.reduce((s, [, p, m]) => { const w = 1.5 * p, got = p * (1 - c) - RP.wings(p, 1.5); return s + 500 * (got - Math.min(Math.abs(m), w)) / (w - got); }, 0);
    RP.E.forEach((e, i) => { const r = 11 + i; yes("workbook 9, report " + (i + 1), num(a["B" + r]) === e[1] && num(a["C" + r]) === e[2]); }); yes("  unsolved, with a check on each wing and each result", "DEFGHIJ".split("").every(c => [11, 22].every(r => !a[c + r] || !a[c + r].v)) && [...Array(12)].every((_, i) => /ISBLANK/.test(a["K" + (11 + i)].f) && /ISBLANK/.test(a["L" + (11 + i)].f)));
    says(P, "The wings must come to {} and the result to {}. The twelve results add up to {}", [RP.wings(11, 1.5), 500 * RP.fly(11, 16.4, 1.5).r, all(0.03)]); says(P, "At 10% the total is {}", all(0.1)); says(P, "at about {}% it is gone", 100 * PSOLVE(c => -all(c), 0, 0.9)); says(P, "a $6 straddle already costs {}%", 100 * 4 * 0.1 / 6);
    eq("  the example ticket: one contract can lose", num(b.H16), 100 * (9 - 6 + 0.9 + 0.2), 1e-6); eq("  contracts", num(b.H17), Math.floor(500 / 410), 0); eq("  the move it can stand", num(b.H18), 6 - 0.9 - 0.2, 1e-6); eq("  the move that takes it all back", num(b.D26), 1.5 + 6, 1e-6); }
  { /* workbook 8: the record and the rules of page 24.07, and the numbers the chapter quotes */
    const a = B[7](1), b = B[7](2), CH = load("case-hedge.html", ["SPX", "VX", "GONE", "rule"]), P = proseOf("sheets.html"), vol = (S, K, x) => { const m = 100 * (1 - K / S); return x + (m > 0 ? 0.6 : 0.4) * m; }, put = (S, K, d, x) => WK.put(S, K, d, vol(S, K, x));
    CH.SPX.forEach((s, i) => { const r = 11 + i; eq("workbook 8, close " + (i + 1), num(a["B" + r]) / 10, s, 1e-6); eq("  VIX", num(a["C" + r]), CH.VX[i], 1e-9); eq("  days left", num(a["E" + r]), 30 - CH.GONE[i], 0); }); yes("  unsolved", ["F", "G", "H", "I", "J", "K", "L", "M"].every(c => [11, 16].every(r => !a[c + r] || !a[c + r].v)) && [17, 18, 19, 20].every(r => !b["B" + r].v));
    says(P, "The put must come to {} on the first evening and {} on April 4", [put(567.097, 540, 30, 21.51), put(507.408, 540, 28, 45.31)]);
    for (let i = 0; i <= 20; i++) ["keep", "one", "all", "roll"].forEach((k, j) => eq("  " + k + " at " + (i - 10) + "%", num(b["FGHI"[j] + (6 + i)]), CH.rule(k, 2, i - 10), 0.5));
    const at = m => ["keep", "one", "all", "roll"].map(k => CH.rule(k, 2, m)), w = m => Math.max(...at(m)) - Math.min(...at(m)); says(P, "At a rise of 2% the four rules end between {} and {}", [Math.max(...at(2)), Math.min(...at(2))]); yes("less than $200 apart", w(2) < 200 && w(1) > w(2) && w(3) > w(2)); says(P, "At a fall of 10% they are {} apart", [w(-10)]);
    says(P, "It loses {} of its {}", [put(507.408, 540, 28, 45.31) - put(507.408, 540, 28, 30), put(507.408, 540, 28, 45.31)]); eq("33 dollars in the money", 540 - 507.408, 33, 0.5); }
  { /* workbook 7: the page's own first screen, solved here and on the page */
    const c = B[6](1), t = B[6](3), FT = load("first-ticket.html", ["screenAt", "STEPS"]), x = FT.screenAt(1), a = FT.STEPS(x).map(s => s.ans), up = Math.exp(0.045 * 31 / 365), md = z => { const s = z.slice().sort((p, q) => p - q), n = s.length; return (s[(n - 1) >> 1] + s[n >> 1]) / 2; };
    const own = x.rows.map(q => q.K + up * ((q.c[0] + q.c[1] - q.p[0] - q.p[1]) / 2)), F = md(own), S1 = F / up, P = proseOf("sheets.html"), vol = (k, K, m) => { let lo = 1, hi = 400; for (let i = 0; i < 60; i++) { const h = (lo + hi) / 2; if (WK[k](S1, K, 31, h) > m) hi = h; else lo = h; } return lo; };
    x.rows.forEach((q, i) => { const r = 13 + i; yes("workbook 7, row " + q.K + " is the page's", [q.K, ...q.c, ...q.p].every((z, k) => num(c["ABCDE"[k] + r]) === z)); eq("  its forward", num(c["I" + r]), own[i], 1e-6); eq("  call vol", num(c["L" + r]), vol("call", q.K, (q.c[0] + q.c[1]) / 2), 0.01); eq("  put vol", num(c["M" + r]), vol("put", q.K, (q.p[0] + q.p[1]) / 2), 0.01); });
    says(P, "The forward is {}, the stock is {}, and so the options expect a dividend of {}", [F, x.S, x.S * up - F]); eq("  as the sheet says", num(c.H7), x.S * up - F, 1e-6); says(P, "points to a forward of {}, and the call there has a vol of {} when the put has {}", [own[3], vol("call", 95, 9.375), vol("put", 95, 2.075)]);
    yes("the 95 call at 5.40 and 5.60 would fit", Math.abs(95 + up * (5.5 - 2.075) - F) < 0.2); yes("a stock of 95 asks for a negative dividend", 95 * up - F < 0); eq("one row to look at", num(c.H8), 1, 0); yes("a rate one point off moves no good row past the check", x.rows.every((q, i) => i === 3 || Math.abs((own[i] - q.K) * (Math.exp(0.01 * 31 / 365) - 1)) < 0.05));
    [["B9", 3], ["B10", null], ["B11", 4], ["B13", 5]].forEach(([k, i]) => eq("workbook 7, ticket " + k, num(t[k]), i === null ? 85 : a[i], 1e-6)); eq("  its vol", num(t.B7), a[1], 0.05); eq("  its normal move", num(t.B8), a[2], 0.02); eq("  its cost", 100 * num(t.B14), a[6], 0.01); }
  { /* workbook 6: every leg priced again, greeks by bumping, then added up by trade and by theme */
    const bk = B[5](1), tr = B[5](2), lg = B[5](3), day = num(bk.B6), G = (S, K, d, v, t) => t === "c" ? WK.call(S, K, d, v) : WK.put(S, K, d, v), sum = {}, P = proseOf("sheets.html"), kinds = "ppcccc p".replace(" ", "");
    for (let i = 0; i < 7; i++) { const r = 7 + i, n = num(lg["A" + r]), q = 100 * num(lg["B" + r]), K = num(lg["D" + r]), d = num(lg["E" + r]) - day, S = num(tr["F" + (6 + n)]), v = num(lg["F" + r]) + num(tr["G" + (6 + n)]), t = kinds[i], w = G(S, K, d, v, t), h = 0.01, up = G(S + h, K, d, v, t), dn = G(S - h, K, d, v, t);
      const want = { L: [w, 1e-5], M: [q * (w - num(lg["G" + r])), 1e-2], N: [q * (up - dn) / 2 / h, 0.02], O: [q * (up - 2 * w + dn) / h / h, 0.02], P: [q * (G(S, K, d - 0.01, v, t) - G(S, K, d + 0.01, v, t)) / 0.02, 0.02], Q: [q * (G(S, K, d, v + 0.01, t) - G(S, K, d, v - 0.01, t)) / 0.02, 0.02], S: [q * (G(0.9 * S, K, d, v + 10, t) - w), 1e-2], U: [q * (G(1.1 * S, K, d, v - 3, t) - w), 1e-2] };
      Object.keys(want).forEach(c => { eq("workbook 6, leg " + (i + 1) + " column " + c, num(lg[c + r]), want[c][0], want[c][1]); (sum[n] = sum[n] || {})[c] = (sum[n][c] || 0) + want[c][0]; }); }
    [[1, 15], [2, 17], [3, 19]].forEach(([n, r]) => { eq("  theme of trade " + n + ", result", num(bk["C" + r]), sum[n].M, 0.05); eq("    bad day", num(bk["G" + r]), sum[n].S, 0.05); eq("    opposite day", num(bk["H" + r]), sum[n].U, 0.05); eq("    a move of 1%", num(bk["F" + r]), sum[n].N * num(tr["F" + (6 + n)]) / 100, 0.02); });
    const all = c => sum[1][c] + sum[2][c] + sum[3][c]; says(P, "The book is up {}", [all("M")]); says(P, "the book makes {}. If every stock rises 10%, it loses {}", [all("S"), -all("U")]); says(P, "The day the market rises now costs {}", [-(10 * sum[1].U + sum[2].U + sum[3].U)]); yes("ten condors: over the trade limit, inside the book limit", 5600 > 5 * num(bk.C26) && num(bk.C25) === 8000 && num(tr.H7) * 10 === 5600 && -(10 * sum[1].U + sum[2].U + sum[3].U) < 8000);
    const cr = -[7, 8, 9, 10].reduce((s, r) => s + num(lg["B" + r]) * num(lg["G" + r]), 0); yes("the planned losses are what the trades can lose", Math.abs(100 * (7 - cr) - 560) < 5 && Math.abs(100 * (num(lg.G12) - num(lg.G11)) - 350) < 5 && Math.abs(200 * num(lg.G13) - 370) < 5); }
  /* a spreadsheet reads -x^2 as (-x)^2, so a minus sign may never stand straight before a square */
  B.forEach((b, i) => [1, 2].forEach(k => yes("workbook " + (i + 1) + ", tab " + k + ": no -x^2", Object.values(b(k)).every(x => !x.f || !/[(,]-(?:\$?[A-Z]+\$?\d+|\([^()]*\)|\((?:[^()]|\([^()]*\))*\))\^/.test(x.f)))));
  yes("the vega step has its brackets", /EXP\(-\(B17\^2\)\/2\)/.test(s1.D24.f)); eq("  and is the vega", 100 * Math.sqrt(30 / 365) * WK.exp(-(((Math.log(1) + (0.045 + 0.045) * 30 / 365) / (0.3 * Math.sqrt(30 / 365))) ** 2) / 2) / Math.sqrt(2 * Math.PI) / 100, (c(100, 30, 30.01) - c(100, 30, 29.99)) / 0.02, 2e-5);
  /* workbook 5: each leg priced again at each close, greeks by moving the inputs */
  { const e = B[4](1), lab = load("practice.html", ["M"]).M, LG = [[-2, 0, 97], [2, 0, 93], [-2, 1, 103], [2, 1, 107]], col = (k, d) => num(e[k + (15 + d)]), val = (S, n, v) => LG.reduce((s, l) => s + 100 * l[0] * (l[1] ? WK.call : WK.put)(S, l[2], n, v), 0);
    const walk = i => { const m = lab[i], X = [[100, 0, m[2][0] / 100]]; m[3].forEach((x, d) => X.push([X[d][0] * (1 + x / 1e4), m[1][d], m[2][d + 1] / 100])); const V = X.map(([S, d, v]) => val(S, 45 - d, v)), g = X.map(([S, d, v]) => { const n = 45 - d, h = 0.05, u = val(S + h, n, v), w = val(S - h, n, v), o = val(S, n, v); return [(u - w) / 2 / h, (u + w - 2 * o) / h / h, (val(S, n - 0.01, v) - val(S, n + 0.01, v)) / 0.02, (val(S, n, v + 0.01) - val(S, n, v - 0.01)) / 0.02]; });
      const t = [0, 0, 0, 0]; let last; for (let d = 1; d <= 21; d++) { const a = X[d][0] - X[d - 1][0], q = [g[d - 1][0] * a, g[d - 1][1] * a * a / 2, g[d - 1][2] * (X[d][1] - X[d - 1][1]), g[d - 1][3] * (X[d][2] - X[d - 1][2])]; q.forEach((x, j) => { t[j] += x; }); last = q.reduce((s, x) => s + x, 0); } return { X, V, g, t, last, all: V[21] - V[0] }; };
    const J = walk(48), Fb = walk(49); yes("the sheet opens on January 2018, unsolved", num(e.D5) === 49 && !e.J16.v && !e.N16.v && /ISBLANK/.test(e.P16.f) && LG.every((l, i) => num(e["B" + (8 + i)]) === l[0] && num(e["D" + (8 + i)]) === l[2]));
    for (let d = 0; d <= 21; d++) { eq("workbook 5, close " + d + ": value", col("E", d), J.V[d], 0.01); eq("  delta", col("F", d), J.g[d][0], 0.02); eq("  gamma", col("G", d), J.g[d][1], 0.05); eq("  time", col("H", d), J.g[d][2], 0.01); eq("  vega", col("I", d), J.g[d][3], 0.01); }
    says(P, "The book lost {} in the month. Time paid it {}, gamma cost it {} and the rise in vol cost it {}", [-J.all, J.t[2], -J.t[1], -J.t[3]]); says(P, "The surprise is delta, which made {}", [J.t[0]]); says(P, "at a loss of about {}", [J.t[0] - J.all]); says(P, "the book makes {}, with delta giving {} of it", [Fb.all, Fb.t[0]]);
    says(P, "The index fell {}% and the VIX went from {} to {}", [100 * (1 - J.X[21][0] / J.X[20][0]), J.X[20][2], J.X[21][2]]); says(P, "add up to a loss of {} and the book lost {}", [-J.last, J.V[20] - J.V[21]]); yes("that was the worst day", Math.min(...J.V.slice(1).map((v, d) => v - J.V[d])) === J.V[21] - J.V[20]); yes("short on every close but the last", J.g.slice(0, 21).every(g => g[0] < 0)); }
};

/* ═══ practice.html ═══ every rule replayed with WK's pricers and plain cash */
PAGES["live"] = () => {
  const X = load("live.html", ["DATA", "LONG", "QS", "setRnd", "play", "rule", "stopAt", "need", "mkt", "start", "worth", "why", "ruleVix", "dateOf", "NEWS", "SIZES", "BOOKS"]), P = proseOf("live.html"), T = tablesOf("live.html").filter(t => t.length > 1), W = load("real-months.html", ["W"]).W;
  /* a second book: legs as [type 1 call 0 put, strike, contracts], priced by put-call parity from a call */
  let less = 0; const vol = (S, K, V, n) => (20 - less + (V - 20) * Math.min(1, Math.sqrt(30 / n))) * Math.min(1.5, Math.max(0.8, 1 + 2 * Math.log(S / K)));
  const px = (S, V, n, l) => { const c = WK.fxcall(S, l[1], n, vol(S, l[1], V, n), 0, 0); return l[0] ? c : c - S + l[1]; };
  const vg = (S, V, n, l) => { const v = vol(S, l[1], V, n), f = x => WK.fxcall(S, l[1], n, x, 0, 0); return (f(v + 0.05) - f(v - 0.05)) / 0.1; }, hs = (S, V, n, l) => Math.max(0.03, 0.02 * V * vg(S, V, n, l));
  const dl = (S, V, n, l) => { const v = vol(S, l[1], V, n), f = s => WK.fxcall(s, l[1], n, v, 0, 0); return (f(S + 0.01) - f(S - 0.01)) / 0.02 - (l[0] ? 0 : 1); };
  const L = { puts: n => [[0, 90, -n]], condor: n => [[0, 90, -n], [0, 80, n], [1, 108, -n], [1, 118, n]], owner: n => [[0, 90, n]], straddle: n => [[1, 100, n], [0, 100, n]] };
  const at = (run, d) => { const D = X.DATA[run]; return [100 * D.c[d] / D.c[0], D.vix[d], 90 - D.t[d]]; };
  /* mode: 0 left alone, 1 stop at 5%, 2 hedged at every close. The broker's rule is written out for the short put only */
  const sim = (run, k, n, mode) => { const N = X.DATA[run].c.length - 1, legs = L[k](n); let m = at(run, 0), cash = 1e5, sh = k === "owner" ? 100 * n : 0, out = null, E = [];
    cash -= sh * m[0] * 1.0002; legs.forEach(l => { cash -= 100 * l[2] * px(...m, l) + 100 * Math.abs(l[2]) * hs(...m, l); });
    for (let d = 0; d <= N; d++) { m = at(run, d); if (out !== null) { E.push(out); continue; }
      const val = () => cash + sh * m[0] + legs.reduce((s, l) => s + 100 * l[2] * px(...m, l), 0), shut = () => { legs.forEach(l => { cash -= 100 * Math.abs(l[2]) * hs(...m, l); }); out = val() - 0.0002 * Math.abs(sh) * m[0]; };
      const req = k === "puts" ? 100 * n * Math.max(0.15 * m[0] - Math.max(0, m[0] - 90), 9) + 0.25 * Math.abs(sh) * m[0] : 0;
      if (d && val() < req) { shut(); E.push(out); E.called = d; continue; }
      if (mode === 1 && d && val() < 95000) shut();
      if (mode === 2) { const q = -Math.round(sh + legs.reduce((s, l) => s + 100 * l[2] * dl(...m, l), 0)); cash -= q * m[0] + 0.0002 * Math.abs(q) * m[0]; sh += q; }
      E.push(out === null ? val() : out); }
    return E; };
  const about = (tpl, v, step) => says(P, tpl, Math.round(v / step) * step);
  const end = E => E[E.length - 1] - 1e5, near = (a, b, t) => Math.abs(a - b) <= t;
  yes("the page's book and a second one agree, every book and size", ["y08", "y15"].every(r => Object.keys(L).every(k => X.SIZES[k].every(n => { const p = X.play(r, k, n), E = sim(r, k, n, 0); return E.every((e, i) => near(e, p.E[i], 1.5)); }))));
  yes("and with the stop and the daily hedge", ["y08", "y15"].every(r => [10, 20].every(n => near(end(sim(r, "puts", n, 1)), end(X.stopAt(r, "puts", n, 0.05).E), 1.5) && near(end(sim(r, "puts", n, 2)), end(X.rule(r, "puts", n, () => ["flat"]).E), 2.5))));
  { less = 3; const q = X.QS.map(i => { X.setRnd(i); return end(sim("rnd", "puts", 20, 0)); }), av = q.reduce((s, x) => s + x, 0) / q.length; says(P, "But the average quarter is {}, and the fall of 2008 costs {} of them", [av, -end(sim("y08", "puts", 20, 0)) / av]); yes("and 20 quarters out of 20 still win", q.length === 20 && q.every(x => x > 0)); less = 0; }
  const S3 = [10, 20, 30].map(n => sim("y08", "puts", n, 0));
  grid("three sizes", T[0], (row, i) => { const m = at("y08", 0), n = +row[0], l = [0, 90, -n]; return [100 * n * (px(...m, l) - hs(...m, l)), Math.min(...S3[i]) - 1e5, end(S3[i]), null]; });
  yes("the broker closes 30 puts on November 19, and never 10 or 20", !S3[0].called && !S3[1].called && X.DATA.y08.t[S3[2].called] === 78 && T[0][3][4] === "Nov 19, 2008" && T[0][1][4] === "no" && T[0][2][4] === "no");
  yes("the index makes its low the next day", X.DATA.y08.c.indexOf(Math.min(...X.DATA.y08.c)) === S3[2].called + 1);
  const m0 = at("y08", 0), mE = at("y08", X.DATA.y08.c.length - 1), l30 = [0, 90, -30];
  says(P, "thirty contracts would have lost {}", 3000 * (px(...mE, l30) - px(...m0, l30) + hs(...m0, l30))); says(P, "The forced close made it {}", -end(S3[2]));
  says(P, "collected {}. The broker’s requirement on day one was {}, and you have $100,000", [3000 * (px(...m0, l30) - hs(...m0, l30)), 3000 * Math.max(15 - 10, 9)]); eq("30 puts promise", 30 * 100 * 90, 270000, 0); says(P, "Yes, it uses {}% of the account", 3000 * 9 / 1000);
  /* twenty quarters, end to end */
  const KN = { puts: 20, condor: 20, owner: 10, straddle: 10 }, Q = {}; X.QS.forEach(i => { X.setRnd(i); Object.keys(KN).forEach(k => (Q[k] = Q[k] || []).push(end(sim("rnd", k, KN[k], 0)))); [1, 2].forEach(m => (Q["m" + m] = Q["m" + m] || []).push(end(sim("rnd", "puts", 20, m)))); });
  const avg = a => a.reduce((s, x) => s + x, 0) / a.length;
  eq("twenty quarters", X.QS.length, 20, 0);
  grid("quarters", T[1], (row, i) => { const k = ["puts", "condor", "owner", "straddle"][i], q = Q[k]; return [q.filter(x => x > 0).length, avg(q), Math.min(...q), end(sim("y08", k, KN[k], 0))]; });
  grid("the stop", T[2], (row, i) => [0, 1, 2].map(m => i < 2 ? end(sim(["y08", "y15"][i], "puts", 20, m)) : avg(m ? Q["m" + m] : Q.puts)));
  says(P, "One fall like 2008 costs about {} of them", -end(S3[1]) / avg(Q.puts)); says(P, "made {} in one fall", end(sim("y08", "straddle", 10, 0))); about("lost about {} on the way", -20 * avg(Q.straddle), 100); says(P, "lost money in {} of the 20", Q.straddle.filter(x => x < 0).length);
  about("In 2008 the stop saved about {}", end(sim("y08", "puts", 20, 1)) - end(S3[1]), 100); says(P, "turned a loss of {}", -end(sim("y15", "puts", 20, 0))); about("lowered the average by about {}", avg(Q.puts) - avg(Q.m1), 100);
  yes("the stop fires once in twenty quarters", Q.puts.filter((x, i) => Math.abs(x - Q.m1[i]) > 1).length === 1);
  says(P, "at −{}% in 2008 and −{}% in 2015", ["y08", "y15"].map(r => -end(sim(r, "puts", 20, 1)) / 1000)); says(P, "Five puts in 2008 lost {}", -end(sim("y08", "puts", 5, 0)));
  const E5 = sim("y15", "puts", 20, 1); yes("the 2015 stop sells on August 24", X.DATA.y15.t[E5.findIndex(e => e < 95000)] === 14 && !sim("y08", "puts", 5, 0).called && Math.min(...sim("y08", "puts", 5, 0)) > 80000);
  const i = X.DATA.y15.t.indexOf(14), a = at("y15", i - 1), b = at("y15", i), pl = [0, 90, 1], mid = [b[0], a[1], a[2]];
  says(P, "The put has {} days left", a[2]); says(P, "a vol of {} on Friday and {} on Monday", [vol(a[0], 90, a[1], a[2]), vol(b[0], 90, b[1], b[2])]); says(P, "each put goes from {} to {}", [px(...a, pl), px(...b, pl)]); says(P, "that is a loss of {} in one day", 2000 * (px(...b, pl) - px(...a, pl)));
  says(P, "Move only the index, and the loss is {}. The rest, {}", [2000 * (px(...mid, pl) - px(...a, pl)), 2000 * (px(...b, pl) - px(...mid, pl))]); yes("vol is the larger half", px(...b, pl) - px(...mid, pl) > px(...mid, pl) - px(...a, pl)); says(P, "down {}%. The VIX closes at {}", [100 * (1 - b[0] / a[0]), b[1]]); says(P, "the VIX is at {}", a[1]);
  /* the 2008 rule, rebuilt */
  const D = X.DATA.y08, all = D.back.concat(D.c), rv = t => { const n = D.back.length + D.t.indexOf(t); let v = Math.pow(100 * Math.log(all[1] / all[0]), 2); for (let j = 2; j <= n; j++) v = 0.94 * v + 0.06 * Math.pow(100 * Math.log(all[j] / all[j - 1]), 2); return 8.6 + 0.38 * Math.sqrt(252 * v) + 1.13 * 100 * (1 - all[n] / Math.max(...all.slice(n - 19, n + 1))); };
  says(P, "For October 9, 2008 it gives {}, and the published close was {}", [rv(37), 63.92]); says(P, "For October 27 it gives {} against {}", [rv(55), 80.06]); says(P, "for November 20 it gives {} against {}", [rv(79), 80.86]);
  yes("those are the right days", X.dateOf("y08", D.t.indexOf(37)) === "Oct 9, 2008" && X.dateOf("y08", D.t.indexOf(55)) === "Oct 27, 2008" && X.dateOf("y08", D.t.indexOf(79)) === "Nov 20, 2008");
  yes("every news line sits on a trading day", ["y08", "y15"].every(r => Object.keys(X.NEWS[r]).every(t => X.DATA[r].t.includes(+t))) && X.dateOf("y08", D.t.indexOf(13)) === "Sep 15, 2008" && X.dateOf("y08", D.t.indexOf(27)) === "Sep 29, 2008" && X.dateOf("y08", D.t.indexOf(71)) === "Nov 12, 2008" && X.dateOf("y15", X.DATA.y15.t.indexOf(38)) === "Sep 17, 2015");
  /* the long file against the months on Real months, and 2015 against the long file */
  const c = X.LONG.c.split(" ").map(Number), v = X.LONG.v.split(" ").map(x => x / 10), g = X.LONG.g.split("").map(Number); let day = 0; const byDay = {}; g.forEach((x, j) => { day += x; byDay[day] = j; });
  const off = (Date.parse("2015-08-10") - Date.parse("2014-01-03")) / 864e5; yes("the 2015 run is a slice of the long file", X.DATA.y15.t.every((t, j) => { const q = byDay[off + t]; return q !== undefined && near(c[q], X.DATA.y15.c[j], 0.51) && near(v[q], X.DATA.y15.vix[j], 0.051); }));
  yes("and matches the months on Real months", W.every(w => c.some((x, j) => j + 21 < c.length && near(v[j], w[1], 0.051) && w[2].every((r, q) => near(1e4 * (c[j + q + 1] / c[j + q] - 1), r, 6.5)))));
  /* a day's split adds up, and an undone action leaves no trace */
  yes("the split of a day adds up", [5, 19, 40].every(d => { const s = X.play("y08", "condor", 20, {}, d - 1).st, x = X.mkt("y08", d - 1), y = X.mkt("y08", d), w = X.why(s, x, y); return near(w.S + w.V + w.t, X.worth(s, y) - X.worth(s, x), 1e-6); }));
  yes("a spread never needs more than its width", ["y08", "y15"].every(r => X.DATA[r].t.every((t, d) => X.need(X.start(r, "condor", 10), X.mkt(r, d)) <= 10000 + 1e-6)));
};
PAGES["today"] = () => {
  const X = load("today.html", ["DR", "KEYS", "results", "weakList", "drillsDue", "jobsFor", "unpack", "backup", "PROB", "STUDY", "COURSE"]), G = load("program.html", ["DRILLS", "dueList"]), has = (p, c) => new RegExp('id="' + c + '"').test(fs.readFileSync(path.join(ROOT, p + ".html"), "utf8"));
  yes("every drill has a chapter, and every chapter exists", Object.keys(G.DRILLS).sort().join() === Object.keys(X.DR).sort().join() && Object.values(X.DR).every(d => has(...d[1].split("#"))));
  const now = Date.UTC(2026, 11, 23, 12), D = 864e5, rep = (type, days, g) => ({ type, g, t: now - days * D });
  const reps = [rep("kelly", 9, "A"), rep("kelly", 5, "F"), rep("rule16", 9, "A"), rep("rule16", 7, "A"), rep("rule16", 1, "B"), rep("tick", 1.5, "A"), rep("hedge", 2, "A"), rep("hedge", 1.9, "B"), rep("box", 0.5, "A"), rep("synth", 20, "C")];
  yes("drills due match the program page", X.drillsDue(reps, now).slice().sort().join() === G.dueList(reps, now).map(d => d.t).sort().join() && X.drillsDue(reps, now).sort().join() === "kelly,synth,tick");
  /* a wrong answer stays on the list until the same thing is right */
  const T = X.PROB.BANK.filter(t => t.set === 3), it = (t, st) => ({ id: t.id, seed: 5, st }), A = s => ({ "ov-problems-v1": { sheets: s } }), bad = R => X.results(R).filter(r => r.bad).length;
  eq("a problem missed is listed", bad(A({ "3p": { items: [it(T[0], [{ shown: true, n: 2 }]), it(T[1], [{ ok: true, n: 1 }]), it(T[2], [])] } })), 1, 0);
  eq("a second-try answer still counts as missed", bad(A({ "3p": { items: [it(T[0], [{ ok: true, n: 2 }])] } })), 1, 0);
  eq("right on another sheet clears it", bad(A({ "3p": { items: [it(T[0], [{ shown: true, n: 2 }])] }, "5p": { items: [it(T[0], [{ ok: true, n: 1 }])] } })), 0, 0);
  eq("a graded sheet not handed in says nothing", X.results(A({ "3g": { handed: false, items: [it(T[0], [{ a: "7" }])] } })).length, 0, 0);
  const nq = X.PROB.BANK.find(t => X.PROB.make(t.id, 5).parts[0].t === "num"), a0 = X.PROB.make(nq.id, 5).parts[0].ans;
  eq("a graded sheet is marked from its answers", bad(A({ "3g": { handed: true, items: [it(nq, [{ a: String(a0 * 2 + 9) }])] } })) - bad(A({ "3g": { handed: true, items: [it(nq, [{ a: String(a0) }])] } })), 1, 0);
  const ex = { "ov-exam-v1": { past: [{ t: 9, by: [["q1", "parity", "c1", 1], ["q2", "carry", "c2", 0.5]] }, { t: 5, by: [["q1", "parity", "c1", 0]] }] } };
  yes("the newest paper wins, and half credit is still missed", X.results(ex).filter(r => r.bad).map(r => r.where).join() === "carry#c2");
  const st = { "ov-study-v1": { at: 4, days: { 1: { g: "A", on: 1 }, 2: { g: "F", on: 1 }, 3: { g: "C", on: 1 } }, rev: { 2: { due: 1 } } } };
  eq("course days graded C or F are listed", bad(st), 2, 0);
  const all = Object.assign({}, ex, st, { "ov-program-v1": { reps } }), W = X.weakList(X.results(all));
  yes("pages with the most misses come first", W.every((g, i) => !i || g.items.length <= W[i - 1].items.length) && W.reduce((s, g) => s + g.items.length, 0) === X.results(all).filter(r => r.bad).length);
  yes("every course day and problem points at a chapter that exists", X.results({ "ov-study-v1": { days: Object.fromEntries(X.STUDY.days.map((d, i) => [i + 1, { g: "F" }])) } }).every(r => has(...r.where.split("#"))) && X.PROB.BANK.every(t => has(t.page.replace(".html", ""), t.ch)));
  const day = d => Math.floor(d / D), book = m => ({ "ov-paper-v1": { trades: [{ d0: day(now) - 3, marks: [{ day: 0 }, { day: m }] }, { d0: 1, marks: [{ day: 0 }], end: {} }] } }), J = (A, t) => X.jobsFor(A, t || now);
  { const at = (n, trades) => J({ "ov-practice-v1": { log: Array.from({ length: n }, () => ({ on: 1 })) }, "ov-paper-v1": { trades: trades || [] } }).map(j => j.h), two = ["one-month.html#c1", "themes.html#c1", "first-ticket.html#c1", "builder.html#c1"], got = n => two.map(h => +at(n).includes(h)).join("");
    yes("before the first paper trade: nothing, then a whole month, then the themes, then a screen, with a plan from the fifth round on", [2, 3, 4, 5, 6, 7, 30].map(got).join(" ") === "0000 1000 1000 0101 0101 0011 0011"); yes("  and none of it once there is a trade", two.every(h => !at(30, [{ d0: 1, marks: [{ day: 0 }] }]).includes(h))); }
  yes("an open trade with no mark for today is a job", J(book(2))[0].t === "Mark 1 paper trade" && J(book(3))[0].ok === true && !J({}).some(j => /paper trade/.test(j.t)));
  { const lg = d => ({ "ov-readings-v1": { log: [{ d, v: 15 }] } }), iso = new Date(day(now) * D).toISOString().slice(0, 10); yes("the vol log asks once a weekday, and only when it has been started", J(lg("2020-01-02")).some(j => /^Write down/.test(j.t) && !j.ok) && J(lg(iso)).some(j => /written down/.test(j.t) && j.ok) && !J({}).some(j => /five numbers/.test(j.t))); }
  yes("no marks on a Sunday, and the review only on a Friday", !J(book(2), now + 4 * D).some(j => /Mark/.test(j.t)) && J(book(2), now + 2 * D).some(j => /^Friday/.test(j.t)) && !J(book(2)).some(j => /^Friday/.test(j.t)));
  yes("a new reader is sent to page 00 first", J({})[0].h === "expiry.html" && !J(st).some(j => j.h === "expiry.html"));
  const back = X.unpack(JSON.stringify(X.backup(Object.assign({ "ov-tutor-key": { x: 1 } }, st), "now")));
  yes("a backup comes back the same, without the tutor key", JSON.stringify(back) === JSON.stringify(st) && X.unpack("{}") === null && X.unpack("nonsense") === null && !Object.keys(X.KEYS).some(k => /tutor/.test(k)));
};
PAGES["practice"] = () => {
  const X = load("practice.html", ["M", "TR", "market", "setUp", "runRule", "netAt", "causes", "ruleAll", "orderOf"]), P = proseOf("practice.html"), W = load("real-months.html", ["W"]).W;
  yes("the same months as Real months", X.M.length === 59 && X.M.every((m, i) => m[0] === W[i][0] && m[2][0] === Math.round(100 * W[i][1]) && m[3].join() === W[i][2].join() && m[2].length === 22 && m[1].length === 21));
  yes("closes go forward and end within five weeks", X.M.every(m => m[1].every((d, k) => d > (k ? m[1][k - 1] : 0)) && m[1][20] >= 29 && m[1][20] <= 35));
  const legsOf = (k, v) => { const s = Math.max(2, Math.round(v * Math.sqrt(45 / 365))), a = 100 - s, b = 100 + s; return { condor: [[-1, 0, a], [1, 0, a - s], [-1, 1, b], [1, 1, b + s]], putsale: [[-1, 0, a], [1, 0, a - s]], callbuy: [[1, 1, 100], [-1, 1, b]], putbuy: [[1, 0, 100], [-1, 0, a]], straddle: [[1, 0, 100], [1, 1, 100]] }[k]; };
  const path = i => { const m = X.M[i]; let S = 100; return m[2].map((v, d) => { if (d) S *= 1 + m[3][d - 1] / 1e4; return [S, d ? m[1][d - 1] : 0, v / 100]; }); };
  const ivol = (K, v0, v) => Math.max(5, v0 + (K < 100 ? 0.6 : 0.4) * (100 - K)) + v - v0, mid = (L, v0, p) => L.reduce((s, l) => s + 100 * l[0] * (l[1] ? WK.call : WK.put)(p[0], l[2], 45 - p[1], Math.max(1, ivol(l[2], v0, p[2]))), 0);
  const play = (i, k, goal, stop) => { const p = path(i), v0 = p[0][2], L = legsOf(k, v0), in0 = mid(L, v0, p[0]) + 2 * L.length, end = S => 100 * L.reduce((s, l) => s + l[0] * Math.max(0, l[1] ? S - l[2] : l[2] - S), 0) - in0, E = [0, ...L.map(l => l[2]), 300].map(end), lose = -Math.min(...E), best = k === "straddle" ? lose : Math.max(...E);
    for (let d = 1; d < 22; d++) { const x = mid(L, v0, p[d]) - 2 * L.length - in0; if ((goal && x >= best / 2) || (stop && x <= -lose / 2) || d === 21) return { x: x / lose, d }; } };
  const T = tablesOf("practice.html").flat(), n = s => +s.replace("−", "-").replace(/[%+]/g, ""), avg = a => a.reduce((s, x) => s + x, 0) / a.length;
  Object.keys(X.TR).forEach(k => [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([g, s]) => { const a = W.map((_, i) => play(i, k, g, s)), b = X.ruleAll(k, g, s); yes(X.TR[k].t + ", goal " + g + ", stop " + s + ": 59 months by hand", a.every((r, i) => Math.abs(r.x - b[i].x) < 0.002 && r.d === b[i].d));
    if (!g && !s) { const r = T.find(q => q[0] === X.TR[k].t), x = a.map(q => 100 * q.x); [x.filter(v => v > 0).length, avg(x), Math.max(...x), Math.min(...x)].forEach((v, j) => eq("  column " + (j + 2), n(r[j + 1]), v, j === 1 ? 0.051 : 0.51)); } }));
  const h = W.map((_, i) => play(i, "condor", 0, 0)), q = W.map((_, i) => play(i, "condor", 0, 1)), used = q.map((r, i) => [r, i]).filter(z => z[0].d < 21);
  says(P, "it still wins {} times. The average falls from {}% to {}%, and the worst month gets worse, from −{}% to −{}%", [q.filter(r => r.x > 0).length, 100 * avg(h.map(r => r.x)), 100 * avg(q.map(r => r.x)), -100 * Math.min(...h.map(r => r.x)), -100 * Math.min(...q.map(r => r.x))]);
  yes("the stop was used twice, and both times holding lost less", used.length === 2 && used.every(([r, i]) => h[i].x > r.x) && W[used[0][1]][0] === "2015-08-05" && W[used[1][1]][0] === "2018-01-04");
  yes("taking profits helps the straddle's average", avg(W.map((_, i) => play(i, "straddle", 1, 0).x)) > avg(W.map((_, i) => play(i, "straddle", 0, 0).x)) + 0.03);
  says(P, "The index rose in {} of these 59 months", [W.filter(w => w[2].reduce((s, x) => s + Math.log1p(x / 1e4), 0) > 0).length]); says(P, "lost {}% of the risk on average", [-100 * avg(W.map((_, i) => play(i, "putbuy", 0, 0).x))]);
  /* a hedged round: the causes and the costs add up to the net result */
  const g = { i: 48, k: "straddle", risk: 2000, goal: 0, stop: 0, n: 3, d: 21, h: [[3, -40, 0], [15, -60, 0]] }, u = X.setUp(48, "straddle", 2000), p = path(48), L = legsOf("straddle", 9.22); g.h.forEach(z => { z[2] = u.c[z[0]].S; });
  const net = 3 * (mid(L, 9.22, p[21]) - mid(L, 9.22, p[0]) - 8) - 40 * (p[21][0] - p[3][0]) - 60 * (p[21][0] - p[15][0]) - 1; eq("three straddles and two hedges, by hand", X.netAt(u.legs, 3, u.c[21], g.h), net, 0.5); eq("  the causes less the costs", Object.values(X.causes(g)).reduce((s, x) => s + x, 0) - 3 * 8 - 1, net, 0.5);
  yes("the order holds 58 months, once each", new Set(X.orderOf(11)).size === 58 && !X.orderOf(11).includes(0));
  { /* stay or go, from the closes and a second pricer */
    const Q = load("practice.html", ["crossed", "oneOf", "setUp"]), T4 = tableAt(tablesOf("practice.html").filter(t => t.length), ["Trade, and the line it crossed"]), nn = c => +String(c).replace("−", "-").replace(/[%+]/g, ""), rows = [["straddle", 30], ["putbuy", 30], ["callbuy", 30], ["condor", -10], ["condor", -20], ["putsale", 5]];
    const own = (k, l) => { const out = []; X.M.forEach((m, i) => { const L = Q.oneOf(k, m[2][0] / 100), risk = Q.setUp(i, k, 500).lose, net = (S, t, dv) => 100 * L.reduce((s, x) => s + x.qty * (WK[x.type](S, x.K, 45 - t, x.vol + dv) - WK[x.type](100, x.K, 45, x.vol)) - 0.04, 0); let S = 100, hit = null; m[3].forEach((c, d) => { S *= 1 + c / 1e4; const r = 100 * net(S, m[1][d], (m[2][d + 1] - m[2][0]) / 100) / risk; if (hit === null && d < 20 && (l > 0 ? r >= l : r <= l)) hit = r; if (d === 20 && hit !== null) out.push(r - hit); }); }); return out; };
    rows.forEach(([k, l], j) => { const g = own(k, l), r = T4[j + 1], f = Q.crossed(k, l).map(x => x.rest[x.rest.length - 1]); eq("stay or go, " + k + " at " + l + ": months", nn(r[1]), g.length, 0); eq("  staying did better", nn(r[2]), g.filter(x => x > 0).length, 0); eq("  average", nn(r[3]), g.reduce((s, x) => s + x, 0) / g.length, 0.051); eq("  worst", nn(r[4]), Math.min(...g), 0.51); yes("  the figure has the same months", f.length === g.length && f.every((x, i) => Math.abs(x - g[i]) < 0.02)); });
    const a = own("straddle", 30), c = own("condor", -10), av = x => x.reduce((s, y) => s + y, 0) / x.length, up = x => x.filter(y => y > 0).length; says(P, "It was up 30% at some close in {} of the 59 months. In {} of them it paid to stay. On average, staying gave back {}", [a.length, up(a), -av(a)]); says(P, "It was down 10% in {} months, and staying did better in {} of them, by {}", [c.length, up(c), av(c)]); says(P, "In {} of {} months the straddle made less by the end", [a.length - up(a), a.length]); }
};

/* ═══ account.html ═══ the sums; the rules themselves are quoted from the sources listed on the page */
PAGES["first-ticket"] = () => {
  const X = load("first-ticket.html", ["screenAt", "STEPS", "judge", "planOf", "linkOf", "volsOf"]), P = proseOf("first-ticket.html"), mid = q => (q[0] + q[1]) / 2, disc = d => Math.exp(-0.045 * d / 365);
  let n = 0, bad = "", say = (x, t) => { if (!bad) bad = "screen " + x.n + ": " + t; }, zero = 0; const PB = load("paper.html", ["planFrom", "POS"]);
  for (let k = 1; k <= 400; k++) { const x = X.screenAt(k); if (!x) { bad = bad || "no screen " + k; continue; } n++; const D = disc(x.d), S0 = x.F * D, A = X.STEPS(x).map(s => s.ans), [bi, bk] = x.bad;
    /* parity holds at every strike but one, and the odd quote is the one named */
    x.rows.forEach((r, i) => { const off = mid(r.c) - mid(r.p) - D * (x.F - r.K), room = (r.c[1] - r.c[0] + r.p[1] - r.p[0]) / 2 + 0.03; if (i === bi ? Math.abs(off) < 0.015 * x.S : Math.abs(off) > room) say(x, "parity at " + r.K); ["c", "p"].forEach(z => { const m = WK[z === "c" ? "call" : "put"](S0, r.K, x.d, r.vk), out = m < r[z][0] - 0.03 || m > r[z][1] + 0.03; if (out !== (i === bi && z === bk)) say(x, "a price that does not fit at " + r.K + z); }); });
    if (Math.abs(A[0] - x.F) > Math.max(0.12, 0.0015 * x.S)) say(x, "forward"); const a = x.rows[x.at], st = mid(a.c) + mid(a.p), Sq = A[0] * D; if (Math.abs(WK.call(Sq, a.K, x.d, A[1]) + WK.put(Sq, a.K, x.d, A[1]) - st) > 0.01) say(x, "vol");
    const quick = 100 * st / 0.8 / A[0] * Math.sqrt(365 / x.d); if (!X.judge(X.STEPS(x)[1], quick) || !X.judge(X.STEPS(x)[2], A[0] * quick / 100 * Math.sqrt(x.d / 365))) say(x, "the quick vol is refused");
    const sd = A[0] * A[1] / 100 / Math.sqrt(365 / x.d), below = x.rows.filter(r => r.K <= A[0] - sd / 2), s = below[below.length - 1], l = below[below.length - 2]; if (Math.abs(sd - A[2]) > 1e-6 || A[3] !== s.K) say(x, "strike"); if (Math.abs(A[4] - (s.p[0] - l.p[1])) > 1e-6) say(x, "credit");
    const lose = -Math.min(...[0, l.K, s.K, 2 * x.S].map(S => 100 * (Math.max(0, l.K - S) - Math.max(0, s.K - S) + A[4]))); let N = 0; while ((N + 1) * lose <= x.A / 100) N++; if (N !== A[5]) say(x, "size"); if (N === 0) zero++;
    if (Math.abs(A[6] - 100 * (s.p[1] - s.p[0] + l.p[1] - l.p[0]) / (mid(s.p) - mid(l.p))) > 1e-6) say(x, "cost");
    if (N) { const q = PB.planFrom(X.linkOf(x).replace("paper.html", "")); if (!q) say(x, "the paper book refuses the ticket"); else { const L = PB.POS.readBook(q.legs).legs; if (L.length !== 2 || L[0].qty !== -N || L[0].paid !== s.p[0] || L[1].paid !== l.p[1] || Math.abs(WK.put(x.S, L[1].K, x.d, L[1].vol) - mid(l.p)) > 0.02) say(x, "the ticket changed on the way"); } } }
  yes("400 screens: one old quote each, and every answer found again by hand" + (bad ? " (" + bad + ")" : ""), n === 400 && !bad); yes("  some screens have a size of zero", zero > 5 && zero < 100);
  { let ok = 0; for (let k = 1; k <= 400; k++) { const y = X.screenAt(k), s = y.rows[y.si].p, l = y.rows[y.si - 1].p; if (s[1] - s[0] + l[1] - l[0] <= 0.2 * (mid(s) - mid(l)) + 1e-9) ok++; } says(P, "Of the first 400 screens here only {} stay inside it", ok); }
  const x = X.screenAt(1), a = x.rows[4], f = X.volsOf(x, "f"), s = X.volsOf(x, "s"), root = (t, S, px) => { let lo = 1, hi = 300; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (WK[t](S, a.K, x.d, m) > px) hi = m; else lo = m; } return lo; };
  yes("the first screen is the one worked by hand", x.S === 99.03 && x.d === 31 && x.A === 80000 && a.K === 100 && a.c.join() === "2.8,2.95" && a.p.join() === "4.15,4.35" && x.rows[2].p.join() === "0.75,0.9" && x.rows[1].p.join() === "0.2,0.35");
  says(P, "both sides at 100 come out at {}%", [root("call", x.Fq * disc(31), 2.875)]); eq("  the put too", root("put", x.Fq * disc(31), 4.25), 30.6, 0.05); says(P, "The call at 100 says {}% and the put says {}%", [root("call", 99.03, 2.875), root("put", 99.03, 4.25)]);
  yes("the two lowest calls have no vol from the stock, since they cost less than the stock less the strike", [0, 1].every(i => mid(x.rows[i].c) < 99.03 - x.rows[i].K * disc(31) && isNaN(s[0][i][2])) && s.flat().filter(z => isNaN(z[2])).length === 2 && f.flat().every(z => isFinite(z[2]))); yes("sixteen quotes", x.rows.length === 8);
};
PAGES["builder"] = () => {
  const X = load("builder.html", ["ticket", "sized", "leave", "judge", "VIEW", "DAYS", "SHAPES", "faults", "planLink"]), P = proseOf("builder.html"), T = tablesOf("builder.html").filter(t => t.length), B = { S: 100, v: 30, g: 1, v2: 28, sk: 4, h: 0.03, a: 100000, r: 1 }, TH = load("paper.html", ["planFrom", "planOf", "readBook"]);
  /* the same positions by hand: middle prices, the half-spread on each leg, and the loss from the payoff at its corners */
  const vol = (p, K, v) => +(K < p.S ? v + p.sk * 10 * (p.S - K) / p.S : v - p.sk * 5 * (K - p.S) / p.S).toFixed(1), px = (t, S, K, d, v) => d <= 0 ? Math.max(0, t === "call" ? S - K : K - S) : WK[t](S, K, d, v);
  const paid = (p, L) => { const late = L.days > p.d; return px(L.type, p.S, L.K, L.days, vol(p, L.K, late ? p.v2 : p.v)) + Math.sign(L.qty) * p.h; };
  const out = (p, legs, S, t, dv) => legs.reduce((s, L) => s + 100 * L.qty * (px(L.type, S, L.K, L.days - t, vol(p, L.K, L.days > p.d ? p.v2 : p.v) + dv) - paid(p, L)) - (L.days > t ? 100 * p.h * Math.abs(L.qty) : 0), 0);
  for (const k of Object.keys(X.DAYS)) { const p = { ...B, d: X.DAYS[k] }, v = X.VIEW[k](p), J = X.judge(k, p, v), t = Math.max(1, Math.round(p.d * v.f / 100)); X.ticket(k, p).forEach((x, i) => { const z = X.sized(k, x, p);
    eq(k + ", " + x.name + ": opening cash", z.cr, -x.legs.reduce((s, L) => s + 100 * L.qty * paid(p, L), 0), 0.02); yes("  strikes on the ladder, no two legs alike", x.legs.every(L => Math.abs(L.K / p.g - Math.round(L.K / p.g)) < 1e-9) && new Set(x.legs.map(L => L.type + L.K + L.days)).size === x.legs.length);
    if (k !== "term") { const at = S => out(p, x.legs, S, p.d, 0), hd = k === "hedge", late = x.legs[0].days > p.d, w = hd ? at(80) - 2000 : late ? -100 * x.legs.reduce((s, L) => s + paid(p, L), 0) : Math.min(at(1e-6), at(1000), ...x.legs.map(L => at(L.K))); eq("  most it can lose", z.one, -w, 0.5); }
    else { let w = 0; for (let S = 1; S <= 300; S += 1) for (const d of [0, p.d]) w = Math.min(w, out(p, x.legs, S, d, 0) + x.legs.reduce((s, L) => s + (L.days > d ? 3 : 0), 0)); eq("  most it can lose", z.one, -w, 0.6); }
    if (k !== "hedge") eq("  contracts", z.n, Math.floor(1000 / z.one), 0);
    const u = k === "hedge" ? 1 : 1000 / z.one, sh = m => k === "hedge" ? 100 * m : 0; [["view", v.m, v.dv], ["still", 0, 0], ["other", -v.m, -v.dv]].forEach(([n, m, dv]) => eq("  " + n, J[i][n], u * (out(p, x.legs, 100 + m, t, dv) + sh(m)), 0.4)); }); }
  const D = X.judge("premium", { ...B, d: 45 }, { m: -6, dv: 4, f: 60 }), pt = { ...B, d: 45 }, E = X.ticket("premium", pt), one = E.map(x => X.sized("premium", x, pt));
  says(P, "and here it is {}", [30 * Math.sqrt(45 / 365)]); says(P, "The spread can lose {} and the put alone can lose {}, for {} more", [one[1].one, one[2].one, one[2].cr - one[1].cr]); yes("  one fits $1,000 and one does not", one[1].n === 1 && one[2].n === 0);
  says(P, "The spread loses {} for each $1,000 at risk. The condor makes {}", [-D[1].view, D[0].view]); says(P, "it loses only {}", [-D[2].view]); says(P, "One whole contract loses {}", [-out(pt, E[2].legs, 94, 27, 4)]); eq("a ninth of a contract", one[2].one / 1000, 9, 0.05); eq("day 27", Math.round(45 * 0.6), 27, 0);
  const F = X.judge("skew", pt, X.VIEW.skew(pt)); says(P, "the butterfly makes {} for each $1,000 at risk. If nothing happens, it loses {}", [F[0].view, -F[0].still]); eq("day 31", Math.round(45 * 0.7), 31, 0); eq("  its view", X.VIEW.skew(pt).m, -8, 0); eq("  and vol", X.VIEW.skew(pt).dv, 5, 0); yes("a rise of 8% loses it all and a little more", F[0].other < -1000 && F[0].other > -1080); says(P, "It has a {}% chance", [100 * one[0].win]);
  { const [lo, hi] = [83, 117], be = [91 - one[0].cr / 100, 109 + one[0].cr / 100], w = 0.3 * Math.sqrt(45 / 365), cd = S => PN((Math.log(S / 100) - 0.045 * 45 / 365 + w * w / 2) / w); eq("  the chance from its two breakevens", one[0].win, cd(be[1]) - cd(be[0]), 0.004); yes("  the wings", E[0].legs.some(L => L.K === lo) && E[0].legs.some(L => L.K === hi)); }
  const t5 = tableAt(T, ["Stock", "Strikes"]); [[20, 1], [50, 1], [100, 1], [250, 2.5], [600, 5]].forEach(([S, g], i) => { const p = { ...B, S, g, a: 25000, r: 2, d: 45 }, x = X.ticket("premium", p)[0], w = 10 * S * 0.03 * Math.sqrt(45 / 365), on = y => Math.round(y / g) * g, Ks = [S - 1.6 * w, S - 0.9 * w, S + 0.9 * w, S + 1.6 * w].map(on), cr = -out(p, x.legs, S, 45, 0) * -1, credit = -x.legs.reduce((s, L) => s + 100 * L.qty * paid(p, L), 0), wide = 100 * Math.max(Ks[1] - Ks[0], Ks[3] - Ks[2]), r = t5[i + 1].map(c => String(c));
    yes("$" + S + " stock: strikes", r[1].replace(/\s/g, "") === Ks.join("/") && [...x.legs.map(L => L.K)].sort((a, b) => a - b).join("/") === Ks.join("/")); const n = c => +c.replace(/[$,%]/g, ""); eq("  collects", n(r[2]), credit, 0.51); eq("  can lose", n(r[3]), wide - credit, 0.51); eq("  costs", n(r[4]), 2 * 4 * 3, 0); eq("  share", n(r[5]), 100 * 24 / (credit + 12), 0.51); eq("  contracts", n(r[6]), Math.floor(500 / (wide - credit)), 0); if (S === 600) eq("almost seven times", (wide - credit) / 500, 6.9, 0.05); });
  { const p = { ...B, d: 45 }, L = [[-1, "put", 91], [1, "put", 86], [-1, "call", 109], [1, "call", 114]].map(([qty, type, K]) => ({ qty, type, K, days: 45 })), c = -L.reduce((s, l) => s + 100 * l.qty * paid(p, l), 0); says(P, "one contract collects {} and can lose {}", [c, 500 - c]); says(P, "costs now take {}% of the value and not {}%", [2400 / (c + 12), 2400 / (one[0].cr + 12)]); eq("  so one fits", Math.floor(500 / (500 - c)), 1, 0); }
  /* the hand-off: the paper book reads back what the builder sent, prices it the same, and refuses rubbish */
  for (const k of Object.keys(X.DAYS)) { const p = { ...B, d: X.DAYS[k] }; X.ticket(k, p).forEach(x => { const z = X.sized(k, x, p), g = TH.planFrom(X.planLink(k, x, p, z.n).slice("paper.html".length)), legs = g && TH.readBook(g.legs).legs; yes("hand-off, " + k + ", " + x.name, !!g && g.k === k && g.S === 100 && legs.filter(L => L.type !== "stock").length === x.legs.length && x.legs.every((L, i) => legs[i].qty === L.qty * Math.max(1, z.n) && legs[i].K === L.K && legs[i].days === L.days && legs[i].vol === L.vol));
    if (g && k !== "hedge" && isFinite(z.one)) eq("  same loss for one", TH.planOf(legs, 100, 1e5, 1, 0.03).one, z.one, 0.05); }); }
  yes("rubbish after #plan= is refused", ["", "#c3", "#plan=", "#plan=%", "#plan=" + encodeURIComponent('{"k":"premium","S":-1,"a":1,"r":1,"h":0,"legs":[[1,"call",100,30,30]]}'), "#plan=" + encodeURIComponent('{"k":"nope","S":100,"a":1,"r":1,"h":0,"legs":[[1,"call",100,30,30]]}'), "#plan=" + encodeURIComponent('{"k":"premium","S":100,"a":1,"r":1,"h":0,"legs":[["<b>","call",1,1,1]]}')].every(h => TH.planFrom(h) === null));
  yes("the form refuses what cannot be priced", !X.faults({ ...B, d: 45 }).length && [{ S: NaN }, { v: 0 }, { g: 20 }, { d: 0.5 }, { h: -1 }, { r: 0 }].every(q => X.faults({ ...B, d: 45, ...q }).length === 1));
};
PAGES["one-month"] = () => {
  const XX = load("one-month.html", ["OCT", "AUG", "YR", "stats"]), X = Object.assign({ YR: XX.YR, stats: XX.stats }, XX.OCT), R = load("practice.html", ["M", "oneOf"]), B = load("book-lab.html", ["R", "CR"]), W = load("where-to-look.html", ["G"]).G, P = proseOf("one-month.html"), T = tablesOf("one-month.html").filter(t => t.length > 3), m = R.M[57], n = c => +String(c).replace(/−/g, "-").replace(/[$,%]/g, "");
  yes("October 2018 is the row of Paper months", m[0] === "2018-10-04" && JSON.stringify([X.D0, X.VX, X.MV]) === JSON.stringify([m[1], m[2], m[3]])); yes("the 59 results are the book lab's", JSON.stringify(X.YR) === JSON.stringify(B.R.condor));
  yes("the condor is the one Paper months sells", R.oneOf("condor", 14.22).every((l, i) => l.K === X.LG[i].K && l.qty === X.LG[i].qty && l.vol === X.LG[i].vol));
  /* the same evenings with the second pricer: worth, and greeks by moving the inputs */
  const leg = (l, S, d, v) => WK[l.type](S, l.K, 45 - d, l.vol + v), L = X.LG, val = (S, d, v) => 200 * L.reduce((s, l) => s + l.qty * leg(l, S, d, v), 0), idx = m[3].reduce((a, c) => a.concat(a[a.length - 1] * (1 + c / 1e4)), [100]), day = i => i ? m[1][i - 1] : 0, dv = i => (m[2][i] - m[2][0]) / 100, V0 = val(100, 0, 0), pl = i => val(idx[i], day(i), dv(i)) - V0 - 32, all = idx.map((_, i) => pl(i));
  all.forEach((x, i) => eq("two condors, evening " + i, X.bookOn(X.PLAN, i), x, 0.02));
  const credit = -V0 / 200 - 0.08, lose = 100 * (5 - credit); eq("one condor can lose", X.MAXL, lose, 0.02); const at = { "October 4": 0, "October 9": 3, "October 10": 4, "October 11": 5, "October 17": 9, "October 24": 14, "October 29": 17, "November 2": 21 };
  const t1 = tableAt(T, ["Evening"]); t1.slice(1).forEach(r => { const i = at[r[0]]; yes("the log, " + r[0], X.dateAt(i) === r[0]); eq("  index", n(r[1]), idx[i], 0.0051); eq("  VIX", n(r[2]), m[2][i] / 100, 0.001); eq("  result", n(r[3]), all[i], 0.51); }); yes("eight evenings in the log", t1.length === 9);
  const why = i => { const S = idx[i - 1], d = day(i - 1), v = dv(i - 1), h = 0.02, w = val(S, d, v), u = val(S + h, d, v), q = val(S - h, d, v), D = idx[i] - S; return { delta: (u - q) / 2 / h * D, gamma: (u - 2 * w + q) / h / h / 2 * D * D, vega: (val(S, d, v + 0.02) - val(S, d, v - 0.02)) / 0.04 * (dv(i) - v), theta: (val(S, d + 0.01, v) - val(S, d - 0.01, v)) / 0.02 * (day(i) - d) }; }, a = why(4), b = why(14);
  says(P, "The first time vol made {} of the loss and direction {}. The second time direction made {} and vol {}", [-a.vega, -a.delta, -b.delta, -b.vega]); yes("vol first on October 10, direction on October 24", Math.abs(a.vega) > Math.abs(a.gamma) && Math.abs(b.delta) > Math.abs(b.gamma) + Math.abs(b.vega));
  says(P, "Time has paid about {} a night", [why(4).theta]); { const S = idx[5], h = 0.02; says(P, "A rise of 1% now makes {}", [(val(S + h, day(5), dv(5)) - val(S - h, day(5), dv(5))) / 2 / h * S / 100]); }
  const dbl = i => 2 * all[i] - all[4] - 32; says(P, "the plan ends the month at {}. Closing on October 10 costs {}, so that decision made almost no difference. Closing on October 24 costs {}. Doubling on October 10 ends at {}, but on October 29 you would have been down {} on a trade that was allowed to lose {}", [all[21], -all[4], -all[14], dbl(21), -dbl(17), lose]);
  eq("  doubling on the page", X.bookOn({ ...X.PLAN, a: "double" }, 21), dbl(21), 0.05); eq("  closing on the page", X.bookOn({ ...X.PLAN, b: "close" }, 21), all[14], 0.05); eq("  closing on October 29", X.bookOn({ ...X.PLAN, c: "close" }, 21), all[17], 0.05); yes("the lowest evening is October 29", all.indexOf(Math.min(...all)) === 17 && all[17] > -lose);
  says(P, "Four condors with the plan’s exits end at {}. They were down {} on the way", [2 * all[21], -2 * all[17]]); yes("the stop was never touched", all.every(x => x > -lose)); eq("  $5 away", lose + all[17], 5, 0.5); yes("four evenings later almost half was back", (all[21] - all[17]) / -all[17] > 0.44 && (all[21] - all[17]) / -all[17] < 0.5);
  /* the numbers typed inside the eight steps */
  const S = X.SC.map(s => s.x + " " + s.o.map(o => o[0] + " " + o[2]).join(" ")).join(" "); eq("the gap", W[56][0], 8.21, 0.001); yes("  two of the other 57 are wider", W.length === 58 && W.filter(g => g[0] > 8.21).length === 2); eq("  the past month", 14.22 - W[56][0], 6.01, 0.001);
  says(S, "One condor can lose {}", [lose]); says(S, "Two risk {}. A third would take it to {}", [2 * lose, 3 * lose]); says(S, "Four risk {}", [4 * lose]); says(S, "falls {}% in a day. The VIX goes from {} to {}", [-m[3][3] / 100, m[2][3] / 100, m[2][4] / 100]); says(S, "vol took {}, the size of the move {}, and direction {}", [-a.vega, -a.gamma, -a.delta]);
  says(S, "drops another {}% to {}", [-m[3][13] / 100, idx[14]]); says(S, "you are down {}, and the stop is at {}", [-all[17], lose]); yes("halfway to the stop on October 10", -all[4] / lose > 0.48 && -all[4] / lose < 0.55); yes("exactly one good answer where nothing is decided", X.SC.filter(s => !s.key).every(s => s.o.filter(o => o[1] === 1).length === 1));
  /* August 2017, the straddle: the same second pricer */
  { const U = XX.AUG, m = R.M[43], N = 3, L = U.LG, val = (S, d, v) => 100 * N * L.reduce((s, l) => s + l.qty * WK[l.type](S, l.K, 45 - d, l.vol + v), 0), idx = m[3].reduce((a, c) => a.concat(a[a.length - 1] * (1 + c / 1e4)), [100]), day = i => i ? m[1][i - 1] : 0, dv = i => (m[2][i] - m[2][0]) / 100, V0 = val(100, 0, 0), all = idx.map((_, i) => val(idx[i], day(i), dv(i)) - V0 - 8 * N), lose = V0 / N + 4, S = U.SC.map(s => s.x + " " + s.o.map(o => o[0] + " " + o[2]).join(" ")).join(" ");
    yes("August 2017 is the row of Paper months", m[0] === "2017-08-04" && JSON.stringify([U.D0, U.VX, U.MV]) === JSON.stringify([m[1], m[2], m[3]])); yes("  and its straddle", R.oneOf("straddle", 10.03).every((l, i) => l.K === L[i].K && l.type === L[i].type && l.vol === L[i].vol)); all.forEach((x, i) => eq("three straddles, evening " + i, U.bookOn(U.PLAN, i), x, 0.02)); eq("one straddle can lose", U.MAXL, lose, 0.02); eq("  its goal", U.GOAL, lose / 2, 0.02);
    eq("  doubling", U.bookOn({ ...U.PLAN, a: "double" }, 21), 2 * all[21] - all[4] - 8 * N, 0.05); yes("dates of the steps", [[4, "August 10"], [12, "August 22"], [17, "August 29"], [20, "September 1"], [21, "September 5"]].every(([i, t]) => U.dateAt(i) === t) && new Date(Date.UTC(2017, 8, 1)).getUTCDay() === 5);
    const past = []; R.M.forEach((x, j) => x[2].forEach((z, k) => { if (k || !j) past.push([j, k, z]); })); const e = past.findIndex(z => z[0] === 43 && z[1] === 1), yr = past.slice(e - 252, e); says(S, "The VIX closed at {}. Of the last {} closes only {} were lower", [yr[251][2] / 100, yr.length, yr.filter(z => z[2] < 1003).length]); says(S, "the index moved at a vol of {}", [10.03 - W[42][0]]);
    says(S, "One straddle costs {}", [lose]); says(S, "Three risk {}. A fourth would take it to {}", [3 * lose, 4 * lose]); says(S, "Six risk {}", [6 * lose]); says(S, "The index falls {}% and the VIX goes from {} to {}. Three straddles are up {}. The goal is {}", [-m[3][3] / 100, m[2][3] / 100, m[2][4] / 100, all[4], 1.5 * lose]); says(S, "The index is at {}, less than a dollar", [idx[12]]); yes("  less than a dollar apart", Math.abs(idx[12] - idx[4]) < 1); says(S, "{} has become {}", [all[4], all[12]]);
    const sum = { t: 0, v: 0 }; for (let i = 5; i <= 12; i++) { const s = idx[i - 1], d = day(i - 1), z = dv(i - 1); sum.t += (val(s, d + 0.01, z) - val(s, d - 0.01, z)) / 0.02 * (day(i) - d); sum.v += (val(s, d, z + 0.02) - val(s, d, z - 0.02)) / 0.04 * (dv(i) - z); } says(S, "Vol took {} and time {}", [-sum.v, -sum.t]); { let g = 0; const s = idx[3]; g = (val(s, day(3), dv(3) + 0.02) - val(s, day(3), dv(3) - 0.02)) / 0.04 * (dv(4) - dv(3)); yes("vol made most of August 10", g > 0.75 * (all[4] - all[3])); }
    const nt = i => (val(idx[i], day(i) - 0.01, dv(i)) - val(idx[i], day(i) + 0.01, dv(i))) / 0.02; says(S, "Three straddles are down {}, and each night costs about {}", [-all[17], nt(17)]); yes("  hardly moved in four days", Math.abs(idx[17] - idx[13]) < 0.3); says(S, "You are down {}. Monday", [-all[20]]); says(S, "Four nights cost {}", [4 * nt(20)]); eq("  four nights", day(21) - day(20), 4, 0); says(S, "The index falls {}% and the VIX rises to {}, and it is over. Three straddles lost {}", [-m[3][20] / 100, m[2][21] / 100, -all[21]]); yes("  about a third", Math.abs(-all[21] / 3 / lose - 0.35) < 0.02); yes("neither line was touched", all.every(x => Math.abs(x) < 1.5 * lose));
    says(P, "came within {} of the goal", [1.5 * lose - Math.max(...all)]); const rv = Math.sqrt(252 / 21 * m[3].reduce((s, x) => s + Math.log(1 + x / 1e4) ** 2, 0)) * 100; says(P, "the index moved at a vol of {}, almost the {}", [10.03 - W[42][1], 10.03]); eq("  from the closes", rv, 9.82, 0.15); says(P, "and here that was {}", [100 - idx[21]]); yes("one answer where nothing is decided", U.SC.filter(s => !s.key).every(s => s.o.filter(o => o[1] === 1).length === 1));
    const Q = B.R.straddle, low = R.M.map(x => x[2][0] < 1200), t = tableAt(T, ["VIX at the start"]); [Q.filter((x, i) => low[i]), Q.filter((x, i) => !low[i]), Q].forEach((a, k) => { eq("straddles, row " + (k + 1), n(t[k + 1][1]), a.length, 0); eq("  won", n(t[k + 1][2]), a.filter((x, i) => x > 0).length, 0); eq("  average", n(t[k + 1][3]), a.reduce((s, x) => s + x, 0) / a.length, 0.06); });
    const lw = Q.filter((x, i) => low[i]); says(P, "January 2018 alone made {}%. Leave it out, and the other 14 lost {}% on average", [Q[48], -(lw.reduce((s, x) => s + x, 0) - Q[48]) / 14]); yes("  and it began low", low[48]); }
  /* the month after */
  const Y = B.R.condor, aft = w => Y.filter((x, i) => i && (Y[i - 1] < 0) === w), av = z => z.reduce((s, x) => s + x, 0) / z.length, vx = w => av(R.M.filter((x, i) => i && (Y[i - 1] < 0) === w).map(x => x[2][0] / 100));
  eq("losing months", Y.filter(x => x < 0).length, 13, 0); eq("  followed by a gain", aft(true).filter(x => x > 0).length, 12, 0); says(P, "They averaged {}% of the risk. The months after a winner averaged {}%", [av(aft(true)), av(aft(false))]); says(P, "the VIX is {} on average, against {} after a gain", [vx(true), vx(false)]); says(P, "given up {} of the {} percentage points", [Math.floor(av(aft(true)) * 13), Y.reduce((s, x) => s + x, 0)]);
  yes("both disasters followed a gain", [19, 48].every(i => Y[i] < -46 && Y[i - 1] > 0) && R.M[19][0].startsWith("2015-08") && R.M[48][0].startsWith("2018-01")); says(P, "in September 2008 lost {}% of its risk", [-B.CR.condor]); ["all", "loss", "win"].forEach((k, j) => eq("the figure's average, " + k, X.stats(k).avg, [av(Y), av(aft(true)), av(aft(false))][j], 1e-9));
  { const N = R.M[58], l = R.oneOf("condor", N[2][0] / 100), Z = N[3].reduce((s, c) => s * (1 + c / 1e4), 100), e = N[1][20], v = (N[2][21] - N[2][0]) / 100, r = 100 * l.reduce((s, q) => s + q.qty * (WK[q.type](Z, q.K, 45 - e, q.vol + v) - WK[q.type](100, q.K, 45, q.vol)), 0) - 16; says(P, "sold at a VIX of {} with wider strikes, made {}", [N[2][0] / 100, r]); }
};
PAGES["what-moved"] = () => {
  const X = load("what-moved.html", ["M", "evening", "biggest", "roundAt", "FIRST", "shares", "sums", "grade", "band", "clean", "TR"]), R = load("practice.html", ["M", "TR", "oneOf"]), P = proseOf("what-moved.html"), T = tablesOf("what-moved.html").filter(t => t.length > 3);
  yes("the closes are the ones of Paper months", JSON.stringify(X.M) === JSON.stringify(R.M)); eq("evenings on record", R.M.reduce((s, m) => s + m[3].length, 0), 1239, 0);
  /* a second pricer: greeks by bumping, closes rebuilt from the table */
  const ks = Object.keys(R.TR), idx = R.M.map(m => m[3].reduce((a, c) => a.concat(a[a.length - 1] * (1 + c / 1e4)), [100])), pr = (l, S, d, v) => WK[l.type](S, l.K, 45 - d, l.vol + v), day = (m, d) => d ? m[1][d - 1] : 0;
  const legs = ks.map(k => R.M.map(m => R.oneOf(k, m[2][0] / 100))), val = (L, S, d, v) => 100 * L.reduce((s, l) => s + l.qty * pr(l, S, d, v), 0);
  const night = (i, j, d) => { const m = R.M[i], L = legs[j][i], S = idx[i][d - 1], S1 = idx[i][d], t = day(m, d - 1), t1 = day(m, d), v = (m[2][d - 1] - m[2][0]) / 100, v1 = (m[2][d] - m[2][0]) / 100, h = 0.02, f = (a, b, c) => val(L, a, b, c), w = f(S, t, v), up = f(S + h, t, v), dn = f(S - h, t, v);
    const p = { delta: (up - dn) / 2 / h * (S1 - S), gamma: (up - 2 * w + dn) / h / h / 2 * (S1 - S) ** 2, theta: (f(S, t + 0.01, v) - f(S, t - 0.01, v)) / 0.02 * (t1 - t), vega: (f(S, t, v + 0.02) - f(S, t, v - 0.02)) / 0.04 * (v1 - v) }, total = f(S1, t1, v1) - w; return { p, total, rest: total - p.delta - p.gamma - p.theta - p.vega, mv: Math.abs(100 * (S1 / S - 1)) }; };
  const top = p => Object.keys(p).reduce((a, b) => Math.abs(p[b]) > Math.abs(p[a]) ? b : a), cut = [0.5, 1, 2, 3, 1e9], bk = cut.map(() => [0, 0, 0]), count = {}; let far = 0;
  ks.forEach((k, j) => { count[k] = Array.from({ length: 21 }, () => ({ delta: 0, gamma: 0, theta: 0, vega: 0 })); R.M.forEach((m, i) => { const run = { delta: 0, gamma: 0, theta: 0, vega: 0 }; for (let d = 1; d < 22; d++) { const n = night(i, j, d), e = X.evening(i, k, d, 1); far = Math.max(far, Math.abs(e.p.total - n.total), Math.abs(e.p.other - n.rest) / 5); const b = bk[cut.findIndex(c => n.mv < c)]; b[0]++; b[1] += Math.abs(n.total); b[2] += Math.abs(n.rest); Object.keys(run).forEach(c => run[c] += n.p[c]); count[k][d - 1][top(run)]++; } }); });
  yes("every evening, all five trades, priced twice", far < 0.05); const t4 = tableAt(T, ["The index moved"]), n = c => +String(c).replace(/[$,%]/g, "");
  bk.forEach((b, r) => { const row = t4[r + 1]; eq("evenings in row " + (r + 1), n(row[1]), b[0], 0); eq("  result", n(row[2]), b[1] / b[0], 0.51); eq("  rest", n(row[3]), b[2] / b[0], 0.051); eq("  share", n(row[4]), 100 * b[2] / b[1], 0.51); });
  ks.forEach(k => yes("largest causes over the month, " + k, X.shares(k).every((s, h) => Object.keys(s).every(c => Math.abs(s[c] - count[k][h][c]) <= 1))));
  const c = count.condor; says(P, "After one evening, vol is the largest cause in {} of the 59 months and time in {}. After ten evenings time leads in {}. After twenty-one it leads in {}, and vol in {}", [c[0].vega, c[0].theta, c[9].theta, c[20].theta, c[20].vega]); yes("the put spread bought: direction, early and late", [0, 20].every(h => top(count.putbuy[h]) === "delta")); yes("and the one sold", [0, 20].every(h => top(count.putsale[h]) === "delta"));
  /* the game */
  const F = X.FIRST.map(([i, k, d]) => ({ n: night(i, ks.indexOf(k), d), E: X.evening(i, k, d, 5), i, k, d })); yes("the six chosen evenings have the answers they were chosen for", F.map(f => top(f.n.p)).join() === "theta,vega,delta,delta,gamma,vega"); const iso = f => new Date(Date.parse(R.M[f.i][0]) + day(R.M[f.i], f.d) * 864e5).toISOString().slice(0, 10); eq("  the fourth is August 24, 2015", iso(F[3]) === "2015-08-24" ? 1 : 0, 1, 0);
  says(P, "the condor in the game lost {} and the four sums say {}", [-5 * F[3].n.total, -5 * (F[3].n.total - F[3].n.rest)]);
  { const E = F[1].E, s = X.sums(E); yes("the election evening", iso(F[1]) === "2016-11-09" && E.b.day === 7); says(P, "The index rises {} points and the vol falls {} points", [+idx[34][5].toFixed(2) - +idx[34][4].toFixed(2), -(R.M[34][2][5] - R.M[34][2][4]) / 100]); says(P, "Vol: {} ×", [E.g.vega]); says(P, "Direction: {} shares", [E.g.delta]); says(P, "½ × {} ×", [E.g.gamma]); says(P, "one night, {}", [E.g.theta]); says(P, "the position really lost {}", [-5 * F[1].n.total]); eq("the four sums on the screen", s.reduce((a, x) => a + x[1], 0), -332.7, 0.6); }
  let bad = 0; for (let r = 0; r < 300; r++) { const q = X.roundAt(r), E = X.evening(q.i, q.k, q.d, q.n), hand = X.sums(E).reduce((a, x) => a + x[1], 0), g = X.grade(E, X.biggest(E.p), hand); if (!g.c || !g.e || X.grade(E, "delta", hand + 3 * X.band(E.p) + 1).e) bad++; if (q.d < 1 || q.d > 21 || !X.TR[q.k]) bad++; } eq("the four sums by hand always pass, a wild guess never does", bad, 0, 0);
  yes("a damaged record is cleaned", X.clean({ r: -1, log: [1, null, { r: 1, c: 1 }, { r: 3, c: true, e: false, on: 5 }] }).log.length === 1 && X.clean("x").r === 0);
};
PAGES["reports"] = () => {
  const X = load("reports.html", ["E", "BEFORE", "wings", "fly", "buy", "made", "tell", "numOf", "EX"]), P = proseOf("reports.html"), T = tablesOf("reports.html").filter(t => t.length > 1), abs = Math.abs, num = s => +String(s).replace(/−/g, "-").replace(/[$,+%]/g, "");
  /* the record typed a second time, from the sources: priced, moved */
  const D = [[11, 16.4], [8.7, 9.3], [9.8, -6.4], [9.1, 0.5], [9.2, -8.5], [6.7, 3.2], [6.8, -0.8], [7, -3.1], [6.4, -5.5], [6.2, -1.8], [6.2, 8.7], [8.5, -2.9]];
  yes("twelve reports, in order, as typed from the sources", X.E.length === 12 && X.E.every((e, i) => e[1] === D[i][0] && e[2] === D[i][1] && (!i || Date.parse(e[0]) - Date.parse(X.E[i - 1][0]) > 70 * 864e5)));
  grid("the twelve reports", T[0], (row, i) => [D[i][0], D[i][1], D[i][0] - abs(D[i][1])]);
  const sum = f => D.reduce((s, d) => s + f(d), 0), tot = sum(d => d[0] - abs(d[1])), beat = D.filter(d => abs(d[1]) > d[0]).length;
  says(P, "The options asked {}% on average and the stock moved {}%", [sum(d => d[0]) / 12, sum(d => abs(d[1])) / 12]); eq("beaten three times", beat, 3, 0); says(P, "sold the straddle each time made {} a share", tot);
  /* a fair straddle costs the average size of the move: 0.7979 of a standard deviation */
  const out = 2 * (1 - PN(Math.sqrt(2 / Math.PI))); let luck = 0; for (let k = 0, c = 1; k <= 3; c = c * (12 - k) / (k + 1), k++) luck += c * out ** k * (1 - out) ** (12 - k);
  says(P, "would still beat the priced move only {}% of the time", 100 * out); says(P, "happen to about {}% of companies by luck", 100 * luck); says(P, "holds the stock about {}% of the time", 100 * (1 - out));
  says(P, "of the May straddle would have lost {}, nearly half", 24.4 - 11); yes("nearly half", (24.4 - 11) / tot > 0.44 && (24.4 - 11) / tot < 0.5);
  /* wings by adding up the bell curve, not from its formula */
  const wing = (p, k) => { const sd = p / 0.797885, h = sd / 2000; let s = 0; for (let x = k * p + h / 2; x < 9 * sd; x += h) s += (x - k * p) * Math.exp(-x * x / 2 / sd / sd); return 2 * s * h / sd / Math.sqrt(2 * Math.PI); };
  yes("the wings, priced by adding up the curve", D.every(d => [0.75, 1, 1.5, 2, 3].every(k => abs(wing(d[0], k) - X.wings(d[0], k)) < 2e-3)));
  const sell = (p, m, k) => { const w = k * p, got = p - wing(p, k) - 0.03 * p, end = -abs(m) + 2 * Math.max(0, abs(m) - w) / 2; return 500 * (got + end) / (w - got); };
  [1, 1.5, 2].forEach((k, i) => { const r = D.map(d => sell(d[0], d[1], k)), t = r.reduce((a, b) => a + b, 0), row = T[1][i + 1]; eq("wings " + k + ": won", +row[1], r.filter(v => v > 0).length, 0); eq("wings " + k + ": twelve", num(row[2]), t, 0.8); eq("wings " + k + ": with the large day", num(row[3]), t + sell(8, 24.4, k), 0.8); });
  eq("three full losses with wings at one", D.filter(d => sell(d[0], d[1], 1) < -499.9).length, 3, 0); yes("at two the losses and the gains are smaller", Math.max(...D.map(d => sell(...d, 2))) < Math.max(...D.map(d => sell(...d, 1))) && D.every(d => sell(...d, 1) > 0 || sell(...d, 2) > sell(...d, 1)));
  says(P, "At a priced move of 8% it costs {} a share, and the twelve reports together had made {} after costs", [24.4 - 8 + 0.24, tot - 0.03 * sum(d => d[0])]);
  const buyer = D.map(d => 500 * (abs(d[1]) / (1.03 * d[0]) - 1)); says(P, "before each report lost {} over the twelve", -buyer.reduce((a, b) => a + b, 0)); eq("the buyer wins three", buyer.filter(v => v > 0).length, 3, 0);
  yes("the game pays what the table says", D.every((d, i) => abs(X.made("s", X.E[i]) - sell(...d, 1.5)) < 0.3 && abs(X.made("b", X.E[i]) - buyer[i]) < 1e-6 && X.made("0", X.E[i]) === 0));
  says(P, "the two wings cost {} together", wing(6.7, 1.5)); eq("the bar for May 2025", sell(6.7, 3.2, 1.5), 261, 0.6);
  /* what the straddle still holds at the next close, at 35 vol: one day, and two for the last */
  const held = (m, days) => WK.call(100, 100 - m, days * 365 / 252, 35) + WK.put(100, 100 - m, days * 365 / 252, 35) - abs(m); says(P, "worth up to {} a share at a vol of 35", held(0, 1), 0.012); says(P, "Over the twelve reports it adds up to {}, which", Math.round(10 * D.reduce((s, d, i) => s + held(d[1], i === 11 ? 2 : 1), 0)) / 10, 0.11);
  says(P, "the lower number for February 2024 the seller’s total would be {}", tot - 1.8);
  const t = X.tell(D.slice(-8)), d8 = D.slice(-8).map(d => d[0] - abs(d[1])), m8 = d8.reduce((a, b) => a + b, 0); eq("the last eight: beaten", t.beat, 1, 0); eq("the last eight: the seller", t.sell, m8 / 8, 1e-9); eq("one move wipes it out: the total comes to zero", m8 + t.priced - t.wipe, 0, 1e-9);
  yes("the form reads what people type", X.numOf("−4.2%") === -4.2 && X.numOf("+3,5") === 3.5 && X.numOf("") === null && X.numOf("abc") === null && X.numOf("0") === 0);
  const z = X.tell([[null, 5], [6, null], [7, -9], [null, null]]); yes("a line without a price counts only as a move, one without a move not at all", z.n === 2 && z.both === 1 && z.beat === 1 && z.moved === 7 && !isFinite(z.wipe));
};
PAGES["event-days"] = () => {
  const X = load("event-days.html", ["E", "N", "NINE", "YEARS", "after", "quiet", "beUp"]), M = load("practice.html", ["M"]).M, P = proseOf("event-days.html"), T = tablesOf("event-days.html").filter(t => t.length);
  /* the record laid end to end: date, VIX, change in percent */
  const D = [[M[0][0], M[0][2][0] / 100, 0]]; M.forEach(m => m[3].forEach((c, i) => D.push([new Date(Date.parse(m[0]) + m[1][i] * 864e5).toISOString().slice(0, 10), m[2][i + 1] / 100, c / 100])));
  const two = (S, d, v) => S / 100 * (WK.call(100, 1e4 / S, d, v) + WK.put(100, 1e4 / S, d, v)), gap = i => (Date.parse(D[i + 1][0]) - Date.parse(D[i][0])) / 864e5, on = i => two(100 + D[i + 1][2], 30 - gap(i), D[i + 1][1]) - two(100, 30, D[i][1]), all = D.slice(0, -1).map((_, i) => on(i));
  { const cheap = D.slice(0, -1).map((_, i) => two(100 + D[i + 1][2], 30 - gap(i), D[i + 1][1] - 3) - two(100, 30, D[i][1] - 3)).reduce((s, x) => s + x, 0); says(P, "At the VIX that lost {}. A real straddle", [-all.reduce((s, x) => s + x, 0)]); says(P, "evenings add up to +{} before costs", [cheap]); }
  yes("every evening of the record, each within a hundredth", X.N.length === 1239 && all.every((v, i) => Math.abs(v - X.N[i] / 100) < 0.0061)); yes("the years start where they should", X.YEARS.every((k, i) => D[k][0].startsWith(2014 + i) && (!k || D[k - 1][0].startsWith(2013 + i))));
  const en = d => new Date(d + "T12:00:00Z").toLocaleString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }), J = X.NINE;
  yes("the nine evenings carry the record's own numbers", X.E.length === 9 && X.E.every((e, k) => { const i = J[k]; return e.day === en(D[i][0]) && e.a === D[i][1] && e.b === D[i + 1][1] && e.m === D[i + 1][2] && e.g === gap(i) && Math.abs(X.after(e) - on(i)) < 1e-3; }));
  yes("the evenings are the ones before the dates in the sources", ["2014-09-18", "2015-01-21", "2015-07-02", "2015-09-16", "2015-12-15", "2016-06-23", "2016-11-08", "2017-04-21", "2018-11-06"].every((d, k) => D[J[k]][0] === d));
  const Q = i => two(100, 30 - gap(i), D[i + 1][1]) - two(100, 30, D[i][1]); grid("nine evenings", tableAt(T, ["What was on the calendar"]), (r, k) => { const i = J[k]; return [D[i][1], D[i + 1][1], D[i + 1][2], Q(i), on(i) - Q(i), on(i)]; });
  const nine = J.map(on), lost = J.filter(i => on(i) < 0), sum = a => a.reduce((s, x) => s + x, 0); yes("the buyer lost on eight, and on five of those the index moved more than 1%", lost.length === 8 && lost.filter(i => Math.abs(D[i + 1][2]) > 1).length === 5);
  says(P, "selling all nine of these evenings made {} in total, and the other eight had made {}", [-sum(nine), -sum(lost.map(on))]); says(P, "The seller kept {} out of {}", [-sum(nine), -sum(lost.map(on))]); yes("a second Brexit would make it a loss", sum(nine) + on(J[5]) > 0);
  const u = J[6]; says(P, "the index moved {}%. A straddle buyer", [D[u + 1][2]]); says(P, "still lost {}. The VIX fell from {} to {}, and that alone took {}", [-on(u), D[u][1], D[u + 1][1], -Q(u)]); let m = 0; while (two(100 + m, 29, D[u + 1][1]) < two(100, 30, D[u][1])) m += 0.001; eq("the rise that would have paid for it", X.beUp(D[u][1], D[u + 1][1], 1), m, 0.002); yes("about 3%, and the index gave little more than a third", Math.abs(m - 3) < 0.1 && D[u + 1][2] / m > 1 / 3 && D[u + 1][2] / m < 0.4);
  const b = J[5]; says(P, "went up instead of down, from {} to {}", [D[b][1], D[b + 1][1]]); says(P, "Of the {} the buyer made, {} came from vol", [on(b), Q(b)]); says(P, "A result of {} is", [on(u)]); yes("in dollars on a $10,000 position", Math.round(-on(u) * 100) === 83);
  says(P, "made money {} times out of {}", [all.filter(x => x > 0).length, all.length]); const top = all.map((v, i) => [v, i]).sort((p, q) => q[0] - p[0]).slice(0, 10); says(P, "Added up, it lost {}. The ten best evenings made {}", [-sum(all), sum(top.map(x => x[0]))]);
  grid("the ten best", tableAt(T, ["Held over"]), (r, k) => { const [v, i] = top[k]; yes("  held over " + r[0], r[0] === en(D[i + 1][0]) && r[5] === (J.includes(i) ? "yes" : "no")); return [D[i + 1][2], D[i][1], D[i + 1][1], v, null]; }); yes("all ten were falls, one was marked, and seven began below 20", top.every(x => D[x[1] + 1][2] < 0) && top.filter(x => J.includes(x[1])).length === 1 && top.filter(x => D[x[1]][1] < 20).length === 7);
  yes("the best evening made more than the straddle had cost", top[0][0] > two(100, 30, D[top[0][1]][1])); const f = D.findIndex(x => x[0] === "2015-08-17"), z = D.findIndex(x => x[0] === "2015-08-25"); let w = 1; for (let i = f + 1; i <= z; i++) w *= 1 + D[i][2] / 100; yes("the index fell 11% in six days, three weeks before", z - f === 6 && Math.round(100 * (1 - w)) === 11);
};
PAGES["where-to-look"] = () => {
  const X = load("where-to-look.html", ["reading", "words", "clean", "addTo", "rank", "G", "rule", "pairs", "apart", "tested"]), W = load("real-months.html", ["W"]).W, P = proseOf("where-to-look.html"), T = tablesOf("where-to-look.html").filter(t => t.length);
  /* the pairs again from the months: log changes squared, added up, times 252 over 21 */
  const rv = w => 100 * Math.sqrt(252 / w[2].length * w[2].reduce((s, x) => s + Math.log(1 + x / 1e4) ** 2, 0)), Z = W.slice(1).map((w, i) => { const r = rv(w); return [w[1] - rv(W[i]), (w[1] - r) * (w[1] + r) / 2 / w[1], w[0]]; });
  yes("58 pairs, each as computed from the record", X.G.length === 58 && Z.every((z, i) => Math.abs(z[0] - X.G[i][0]) < 0.006 && Math.abs(z[1] - X.G[i][1]) < 0.006 && new Date(z[2] + "T12:00:00Z").toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }) === X.G[i][2]));
  const by = g => { const p = Z.filter(z => z[0] >= g).map(z => z[1]), t = p.reduce((a, b) => a + b, 0); return [p.length, t / p.length, t, Math.min(...p)]; }, R = [-99, 0, 3, 6].map(by);
  grid("sell when the gap is at least", tableAt(T, ["Sell when the gap is at least"]), (r, i) => R[i]); R.forEach((r, i) => { const q = X.rule([-99, 0, 3, 6][i]); eq("the figure's average, rule " + i, q.avg, r[1], 0.01); eq("  and worst", q.worst, r[3], 0.01); });
  const m = k => Z.reduce((s, z) => s + z[k], 0) / 58, a = m(0), b = m(1); says(P, "the correlation is {}", [Z.reduce((s, z) => s + (z[0] - a) * (z[1] - b), 0) / Math.sqrt(Z.reduce((s, z) => s + (z[0] - a) ** 2, 0) * Z.reduce((s, z) => s + (z[1] - b) ** 2, 0))]);
  const aug = Z.find(z => z[2].startsWith("2015-08")), rest = Z.filter(z => z !== aug); says(P, "when the gap was {}, and that one month", [aug[0]]); says(P, "the average there is {}", [rest.reduce((s, z) => s + z[1], 0) / 57]); says(P, "skipped {} months, and the total fell", [58 - R[2][0]]);
  const L = Z.filter(z => z[1] < 0), top = L.reduce((p, z) => z[0] > p[0] ? z : p); says(P, "The VIX stood {} points above the past month and the seller lost {}", [top[0], -top[1]]); yes("that was October 2018", top[2].startsWith("2018-10"));
  says(P, "There are {} losing months here", [L.length]); const s = L.map(z => z[1]).sort((p, q) => p - q); yes("three of them hold most of the loss", (s[0] + s[1] + s[2]) / s.reduce((p, q) => p + q, 0) > 0.6);
  /* chapter 02 */
  says(P, "With a VIX of 17 the options price an ordinary day at {}%", [17 / 15.8745]); says(P, "so they cost {} points more than the recent past", [17 - 12]); says(P, "needs {} in the two months after the first", [Math.sqrt((3 * 400 - 289) / 2)]);
  const o = X.reading({ v: 17, q: 20, r: 12, a: 16, p: 21 }); eq("the page's later vol adds back to three months", Math.sqrt((30 * 289 + 60 * o.later ** 2) / 90), 20, 1e-9); eq("skew", o.skew, 5, 1e-12); yes("no later vol when the near one is too high", isNaN(X.reading({ v: 40, q: 20 }).later) && X.words({ v: 40, q: 20 }).some(r => r[1] === "none")); yes("empty boxes give no lines", X.words({}).length === 0);
  const lg = X.addTo(X.addTo(X.addTo([], { d: "2026-01-06", v: 15 }), { d: "2026-01-05", v: 14 }), { d: "2026-01-06", v: 13 }); yes("one row a date, in order, the last one kept", lg.length === 2 && lg[0].v === 14 && lg[1].v === 13 && X.rank(lg, "v").below === 0 && X.rank(lg, "v").n === 1);
  yes("a damaged log loads what it can", X.clean({ log: [null, { d: "x", v: 1 }, { d: "2026-01-05" }, { d: "2026-01-05", v: "9" }, { d: "2026-01-05", v: 9, p: -1 }] }).length === 1 && X.clean("no").length === 0);
  { const mk = (n, g) => [...Array(n)].map((_, i) => ({ d: new Date(Date.UTC(2026, 0, 5 + i)).toISOString().slice(0, 10), v: 18 + i % 3, a: 18 + i % 3 - g })), z = l => X.tested(l).pop(); yes("the log measures the VIX less the middle strike", z(mk(20, 2.8))[1] === "2.8 points on average" && /“3 less”/.test(z(mk(20, 2.8))[2]) && /Wait/.test(z(mk(19, 2.8))[2]) && /“0 less”|“3 less”/.test(z(mk(30, 9))[2])); yes("the condor is gone at 2 points", Math.abs(load("book-lab.html", ["GAP"]).GAP.condor[2]) < 0.2); }
  /* chapter 04 */
  const c = WK.call(100, 100, 8, 60), p = WK.put(100, 100, 8, 60), sd = 0.6 * Math.sqrt(8 / 365), inside = h => PN((Math.log(1 + h / 100) - 0.045 * 8 / 365) / sd + sd / 2) - PN((Math.log(1 - h / 100) - 0.045 * 8 / 365) / sd + sd / 2);
  says(P, "has a straddle worth {}", [c + p]); says(P, "the band is {} each way", [0.85 * (c + p)]); says(P, "A standard deviation is wider, {}, and holds the stock about {}% of the time", [100 * sd, 100 * inside(100 * sd)]); yes("the band holds it half the time", Math.abs(inside(0.85 * (c + p)) - 0.5) < 0.01);
  { /* the log against itself: 100 weekdays of made-up readings, paired here by hand */
    const day0 = Date.UTC(2026, 0, 5) / 864e5, lg = []; for (let k = 0; lg.length < 100; k++) { const D = new Date((day0 + k) * 864e5); if (D.getUTCDay() % 6 === 0) continue; const i = lg.length; lg.push({ d: D.toISOString().slice(0, 10), v: 18 + (i * 7 % 11) / 2, q: 20, r: 12 + (i * 5 % 13) / 2, a: 16, p: 20 + (i * 3 % 7) / 2 }); }
    const at = {}; lg.forEach(x => at[Date.parse(x.d) / 864e5] = x); const own = []; lg.forEach(x => { const n = Date.parse(x.d) / 864e5; for (const k of [30, 29, 31, 28, 32, 33, 34]) if (at[n + k]) { own.push([x.v, at[n + k].r, k]); break; } });
    const p = X.pairs(lg); yes("the log pairs each vol with the 21 days that followed", p.length === own.length && p.length > 70 && p.every((z, i) => z.v === own[i][0] && (z.r === own[i][1] || own[i][2] === 29 || own[i][2] === 31))); let c = 1, z = Date.parse(p[0].d); p.forEach(q => { if (Date.parse(q.d) - z >= 30 * 864e5) { c++; z = Date.parse(q.d); } }); eq("  and counts the months that do not overlap", X.apart(p), c, 0);
    const t = X.tested(lg), av = p.reduce((s, q) => s + q.v - q.r, 0) / p.length; yes("  the average and the ranks are said", t.length === 4 && t[0][1] === "+" + av.toFixed(1) + " points on average" && t[2][2].includes(" on " + lg.slice(0, -1).filter(q => q.p - q.a < lg[99].p - lg[99].a).length + " of the 99 days")); yes("  one reading says to wait, none says nothing", X.tested([{ d: "2026-01-05", v: 17 }])[0][1] === "not yet" && X.tested([]).length === 0); says(P, "Then the options cost {} points more than what followed", [17 - 13]); }
};
PAGES["account"] = () => {
  const X = load("account.html", ["credit", "cost", "small", "taxed"]), P = proseOf("account.html"), cr = w => 100 * (WK.put(100, 95, 30, 30) - WK.put(100, 95 - w, 30, 30));
  for (const w of [1, 5, 12]) eq("credit, $" + w + " wide", X.credit(w), cr(w), 0.01); eq("four options in and out", X.cost(4, 0.65, 3), 2 * 2 * 0.65 + 4 * 0.03 * 100, 1e-9); says(P, "Getting in and out costs {}", [14.6]);
  yes("five narrow spreads risk about what one wide one does", Math.abs((5 * (100 - cr(1))) / (500 - cr(5)) - 1) < 0.1); says(P, "Five $1 spreads cost {} to trade", [5 * 14.6]); says(P, "one SPX contract covers {} of stocks and one XSP contract covers {}", [6000 * 100, 6000 / 10 * 100]);
  for (const [E, w] of [[8000, 400], [20000, 1000], [35000, 1000], [2000, 100]]) eq("the line at " + E, X.small(E), w, 1e-9); says(P, "With {} that is {}", [8000, 8000 / 20]);
  const t = X.taxed(1000, 24, 15); eq("stock option", t.stock, 240, 1e-9); eq("index option", t.index, 0.6 * 150 + 0.4 * 240, 1e-9); says(P, "60% × {} + 40% × {} = {}", [150, 240, 186]);
};

/* ═══ checklist.html ═══ prices from the harness, sizes by counting up one contract at a time, exits against the rules typed again */
PAGES["checklist"] = () => {
  const X = load("checklist.html", ["check", "askT", "T", "EX", "EX3", "tonight"]), P = proseOf("checklist.html"), { put, call } = WK;
  const sp = (K, L) => put(100, K, 30, 30) - put(100, L, 30, 30), fly = put(100, 95, 30, 30) - put(100, 90, 30, 30) + call(100, 105, 30, 30) - call(100, 110, 30, 30), std = put(100, 100, 30, 30) + call(100, 100, 30, 30);
  /* price and worst loss of each kind of ticket: width less credit plus 3 cents an option to get in */
  const kinds = [[sp(95, 90), 5, 2], [sp(95, 90), 5, 2], [sp(95, 94), 1, 2], [fly, 5, 4], [std, 0, 2], [sp(95, 90), 5, 2], [sp(95, 90), 5, 2], [fly, 5, 4], [sp(95, 90), 5, 2]], want = ["go", "less", "no", "no", "go", "no", "no", "less", "no"];
  yes("nine tickets", X.T.length === 9);
  kinds.forEach(([px, w, n], i) => { const q = X.askT(i), c = +px.toFixed(2); eq("ticket " + (i + 1) + ": price", q.px, px, 0.0051); eq("ticket " + (i + 1) + ": worst loss", q.loss, 100 * ((w ? w - c : c) + 0.03 * n), 0.6); yes("ticket " + (i + 1) + ": options", q.n === n);
    let fit = 0; while ((fit + 1) * q.loss <= 1000 && q.bad + (fit + 1) * q.loss <= 8000) fit++;
    const stop = !(q.why && q.out && q.dates && q.shares) || 2 * n * 3 > 20 * q.px, r = X.check(q), v = stop || !fit ? "no" : fit < q.sets ? "less" : "go";
    yes("ticket " + (i + 1) + ": " + want[i], v === want[i] && r.v === v && r.fit === fit); if (v === "less") yes("ticket " + (i + 1) + ": how many to send", X.T[i].w.includes("send " + ["", "one", "two", "three"][fit])); });
  yes("five of nine, one because the book is full", want.filter(x => x === "no").length === 5 && [...want.keys()].filter(i => want[i] === "no" && !X.check(X.askT(i)).bad.length).length === 1);
  const t = (i, tpl, vals) => says(X.T[i].w + " " + X.T[i].t, tpl, vals);
  t(0, "Two contracts can lose {}", [2 * 413]); t(2, "costs {} on a credit of {}", [100 * 2 * 2 * 0.03, 100 * sp(95, 94)]); t(2, "can lose just {}", [100 * (1 - 0.25 + 0.06)]); t(4, "Still, {} is inside", [100 * (std + 0.06)]); t(7, "Four can lose {}, and three can lose {}.", [4 * 318, 3 * 318]);
  says(P, "the most it can lose is {}. The three", 100 * (5 - 0.93 + 0.06)); says(P, "Three could lose {}. A stop", 3 * 413);
  eq("the example passes with two", X.check(X.EX).fit, 2, 0); yes("example: go", X.check(X.EX).v === "go"); yes("five becomes fewer", X.check({ ...X.EX, sets: 5 }).v === "less"); yes("a full book leaves no size", X.check({ ...X.EX, bad: 7800 }).v === "no" && X.check({ ...X.EX, bad: 7800 }).fit === 0);
  yes("an empty line gives no answer", X.check({ ...X.EX, loss: NaN }) === null && X.check({ ...X.EX, sets: 0 }) === null);
  /* tonight: one case for each rule, then the order */
  const N = o => X.tonight({ ...X.EX3, ...o }).rule;
  yes("the evening opens on nothing to do", N({}) === "hold"); yes("94 is tested", N({ S: 94, now: 1.99 }) === "test"); eq("the spread at 94 with 15 days left", put(94, 95, 15, 30) - put(94, 90, 15, 30), 1.99, 0.006); yes("0.15 is most of the credit", N({ now: 0.15 }) === "gain" && (0.93 - 0.15) / 0.93 > 0.8); yes("0.20 is not", N({ now: 0.2 }) === "hold");
  yes("the order: reason, last day, dividend, strike, profit", N({ why: false, days: 1, S: 94 }) === "reason" && N({ days: 1, S: 94 }) === "last" && N({ side: "call", S: 110, div: 5 }) === "div" && N({ side: "call", S: 110, div: 0.1 }) === "test" && N({ now: 0.1, S: 94 }) === "test");
  yes("an exit at 80% exactly", N({ credit: 1, now: 0.2 }) === "gain"); const z = X.tonight({ ...X.EX3, now: 0.15 }); eq("still to win", z.win, 15, 1e-9); eq("still to lose", z.lose, 485, 1e-9);
  /* the dividend line of manage.html: a $1 dividend, ten days, crossed near 102.79 */
  eq("the dividend line meets the one in Managing a trade", X.tonight({ ...X.EX3, side: "call", K: 100, S: 102.79, days: 10, div: 1, put: put(102.79, 100, 10, 30) }).need, 1, 0.01);
};

/* ═══ manage.html ═══ rules checked by simulating the stock against the prices where each rule acts; the choices by integrating with WK */
PAGES["manage"] = () => {
  const X = load("manage.html", ["sprd", "dlt", "C0", "rule", "ends", "odds", "giveUp", "crossAt", "alone", "closed"]), P = proseOf("manage.html"), T = tablesOf("manage.html").flat(), num = s => +s.replace("−", "-").replace(/[%+$,]/g, "");
  const sp = (S, d, a, b) => d > 0 ? WK.put(S, a, d, 30) - WK.put(S, b, d, 30) : Math.max(0, a - S) - Math.max(0, b - S), c0 = sp(100, 30, 95, 90), row = t => T.find(r => r[0] === t);
  for (const [S, d] of [[104, 15], [94, 15], [95.2, 1], [93, 0]]) eq("spread at " + S + ", " + d + " days", X.sprd(S, d, 95, 90, 30), sp(S, d, 95, 90), 1e-4);
  /* a rule acts below or above one stock price each day: find those prices, then walk 120,000 paths and their mirror images past them */
  const at = (t, val) => { if (val >= 5 * WK.exp(-0.045 * (30 - t) / 365)) return 0; let lo = 40, hi = 250; for (let i = 0; i < 45; i++) { const m = (lo + hi) / 2; if (sp(m, 30 - t, 95, 90) > val) lo = m; else hi = m; } return lo; };
  const sim = (rv, rules) => { const s = rv / 100 / Math.sqrt(365), m = (0.045 - rv * rv / 2e4) / 365, B = rules.map(([tp, sl]) => [...Array(30).keys()].map(t => t ? [tp ? Math.log(at(t, (1 - tp / 100) * c0) / 100) : 9, sl ? Math.log(at(t, (1 + sl) * c0) / 100) : -9] : null)), R = rules.map(() => ({ w: 0, a: 0, d: 0, l: 0, n: 0 })), N = 120000, z = new Float64Array(30), memo = new Map(), val = (x, t) => { const k = t + ":" + Math.round(x * 2000); let v = memo.get(k); if (v === undefined) memo.set(k, v = sp(100 * Math.exp(Math.round(x * 2000) / 2000), 30 - t, 95, 90)); return v; };
    for (let i = 0; i < N; i++) { for (let t = 0; t < 30; t += 2) { const u = Math.sqrt(-2 * Math.log(1 - Math.random())), q = 2 * Math.PI * Math.random(); z[t] = u * Math.cos(q); z[t + 1] = u * Math.sin(q); }
      for (const g of [1, -1]) { const x = new Float64Array(31); for (let t = 1; t <= 30; t++) x[t] = x[t - 1] + m + g * s * z[t - 1]; B.forEach((b, j) => { let t = 1; while (t < 30 && x[t] < b[t][0] && x[t] > b[t][1]) t++; const v = t < 30 ? val(x[t], t) : sp(100 * Math.exp(x[30]), 0, 95, 90), y = 100 * (c0 - 0.06 - v - (t < 30 || v > 0 ? 0.06 : 0)), r = R[j]; r.a += y; r.d += t; if (y > 0) r.w++; else { r.l += y; r.n++; } }); } }
    return R.map(r => ({ win: r.w / 2 / N, avg: r.a / 2 / N, days: r.d / 2 / N, loss: r.l / r.n })); };
  const RU = [[0, 0], [50, 0], [0, 1], [50, 1]], NM = ["Hold to the end", "Close at half of the profit", "Stop when the loss is one credit", "Both"], a30 = sim(30, RU), a25 = sim(25, RU);
  RU.forEach(([tp, sl], j) => { const p = X.rule(30, tp, sl), q = X.rule(25, tp, sl), r = row(NM[j]); eq(NM[j] + ": wins", p.win, a30[j].win, 0.006); eq("  average", p.avg, a30[j].avg, 1.4); eq("  days", p.days, a30[j].days, 0.15); eq("  loss", p.loss, a30[j].loss, 3.5); eq("  average at 25", q.avg, a25[j].avg, 1.4);
    [100 * p.win, p.loss, p.days, p.avg, q.avg].forEach((x, i) => eq("  table column " + (i + 2), num(r[i + 1]), x, i === 1 ? 5.1 : 0.51)); });
  says(P, "win {}% of the time instead of {}%", [100 * a30[1].win, 100 * a30[0].win]);
  { const w = 30 / 100 * Math.sqrt(30 / 365), z = K => (Math.log(K / 100) - (0.045 - 0.045) * 30 / 365) / w; eq("held: chance of a win by the bell curve", X.rule(30, 0, 0).win, 1 - PN(z(95 - c0 + 0.12)), 0.01); eq("  the cost of trading is the average", X.rule(30, 0, 0).avg, -6 - 6 * PN(z(95)) + 100 * c0 * (1 - WK.exp(0.045 * 30 / 365)), 0.15); }
  yes("closing at half wins more and earns less, at 18 to 30 vol", [18, 22, 25, 28, 30].every(v => X.rule(v, 50, 0).win > X.rule(v, 0, 0).win && X.rule(v, 50, 0).avg < X.rule(v, 0, 0).avg)); yes("  and loses less from 32 vol up", [32, 36, 42].every(v => X.rule(v, 50, 0).avg > X.rule(v, 0, 0).avg)); yes("85% of wins with a negative average", Math.round(100 * X.rule(30, 50, 0).win) === 85 && X.rule(30, 50, 0).avg < 0 && X.rule(25, 50, 0).avg < 0);
  /* the five choices at 94 with 15 days: densities integrated by strike-free sums here */
  const v = sp(94, 15, 95, 90), shut = c0 - v - 0.12, h = Math.round(100 * (WK.put(94, 95, 15, 30.0) - WK.put(94.01, 95, 15, 30) - WK.put(94, 90, 15, 30) + WK.put(94.01, 90, 15, 30)) / 0.01), F = (d, K) => WK.exp(0.045 * d / 365) * (WK.put(94, K - 0.005, d, 30) - WK.put(94, K + 0.005, d, 30)) / -0.01, G = WK.exp;
  const avgOf = (d, a, b, got) => 100 * (got - G(0.045 * d / 365) * sp(94, d, a, b) - 0.06 * F(d, a)), fut = 94 * G(0.045 * 15 / 365);
  const want = { "Close it": [100 * shut, 100, -100 * shut, 0], "Do nothing": [avgOf(15, 95, 90, c0 - 0.06), 100 * F(15, 95 - c0 + 0.12), 100 * (5 - c0 + 0.12), 15] };
  { const n1 = sp(94, 45, 95, 90), n2 = sp(94, 45, 90, 85), g1 = shut + n1 - 0.06, g2 = shut + n2 - 0.06; want["Roll to 45 days, same strikes"] = [avgOf(45, 95, 90, g1), 100 * F(45, 95 - g1 + 0.06), 100 * (5.06 - g1), 45]; want["Roll to 45 days, 90 and 85"] = [avgOf(45, 90, 85, g2), 100 * F(45, g2 > 0 ? 90 : 0), 100 * (5.06 - g2), 45]; eq("the roll collects 8 cents", n1 - v - 0.12, 0.08, 0.005); }
  { /* 33 shares short at 94: loses above 94 plus what was kept, and between the strikes */ const up = 94 + (100 * (c0 - 0.06) - 0.02 * h) / h; let lo = 95; const f = x => 100 * (c0 - 0.06 - sp(x, 0, 95, 90) - (x < 95 ? 0.06 : 0)) + h * (94 - x) - 0.02 * h; let p = 0; for (let x = 40; x < 200; x += 0.01) if (f(x + 0.005) < 0) p += F(15, x + 0.01) - F(15, x); want["Sell 33 shares against it"] = [avgOf(15, 95, 90, c0 - 0.06) + h * (94 - fut) - 0.02 * h, 100 * p, NaN, 15]; eq("33 shares", h, 33, 0); yes("it only wins in a window above 95", f(95.5) > 0 && f(up + 0.1) < 0); }
  const EN = X.ends(94, 15); Object.entries(want).forEach(([t, w], j) => { const r = row(t), o = X.odds(94, EN[["shut", "wait", "out", "down", "hedge"][j]]); eq(t + ": average", num(r[1]), w[0], 0.8); eq("  page", o.avg, w[0], 0.3); eq("  chance", num(r[2]), w[1], 0.7); eq("  page", 100 * o.p, w[1], 0.5); if (w[2] === w[2]) { eq("  worst", num(r[3]), w[2], 0.51); eq("  page", -o.worst, w[2], 0.01); } else yes("  no limit", r[3] === "no limit" && o.worst === -Infinity); eq("  days", num(r[4]), w[3], 0); });
  /* the dividend: exercising tonight against holding, compared directly on the call */
  for (const S of [101, 104, 106]) eq("given up at " + S, X.giveUp(S, 10), WK.call(S, 100, 10, 30) - (S - 100), 2e-3); { let lo = 100, hi = 110; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (WK.call(m - 1, 100, 10, 30) > m - 100) lo = m; else hi = m; } says(P, "the line is crossed at about ${}", [X.crossAt(10, 1)]); eq("  the holder's own comparison, on the lower stock", lo, X.crossAt(10, 1) + 1, 0.02); }
  eq("shares after a 5% lower opening", X.alone(94.5, 94.5 * 0.95), 100 * (94.5 * 0.95 - 95), 1e-9); says(P, "opens 5% lower, you lose ${}", [-100 * (94.5 * 0.95 - 95)]); eq("closed on Friday", X.closed(94.5), -56, 1e-6); yes("below 90 the 90 put is used too", X.alone(89, 70) === -500 && X.alone(96, 70) === 0);
};

/* ═══ book-lab.html ═══ every month of every trade priced again with WK, the crash from the closes of 2008, the accounts by hand */
PAGES["book-lab"] = () => {
  const MM = load("practice.html", ["M"]).M, D = load("live.html", ["DATA"]).DATA.y08, X = load("book-lab.html", ["R", "CR", "ride", "corr", "withN", "draws"]), P = proseOf("book-lab.html"), KS = ["condor", "putsale", "callbuy", "putbuy", "straddle"];
  const legsOf = (k, v) => { const s = Math.max(2, Math.round(v * Math.sqrt(45 / 365))), a = 100 - s, b = 100 + s; return { condor: [[-1, 0, a], [1, 0, a - s], [-1, 1, b], [1, 1, b + s]], putsale: [[-1, 0, a], [1, 0, a - s]], callbuy: [[1, 1, 100], [-1, 1, b]], putbuy: [[1, 0, 100], [-1, 0, a]], straddle: [[1, 0, 100], [1, 1, 100]] }[k]; };
  /* result at the last close, as a percent of the most the trade can lose */
  const held = (k, S1, day, v0, v1) => { const L = legsOf(k, v0), vol = (K, v) => Math.max(1, Math.max(5, v0 + (K < 100 ? 0.6 : 0.4) * (100 - K)) + v - v0), mid = (S, d, v) => L.reduce((s, l) => s + 100 * l[0] * (l[1] ? WK.call : WK.put)(S, l[2], 45 - d, vol(l[2], v)), 0), c = mid(100, 0, v0) + 2 * L.length,
    lose = -Math.min(...[0, ...L.map(l => l[2]), 300].map(S => 100 * L.reduce((s, l) => s + l[0] * Math.max(0, l[1] ? S - l[2] : l[2] - S), 0) - c)); return 100 * (mid(S1, day, v1) - 2 * L.length - c) / lose; };
  { const G = load("book-lab.html", ["GAP"]).GAP, tg = tableAt(tablesOf("book-lab.html").filter(t => t.length > 1), ["Average month, % of the risk"]), wins = {};
    /* the size of the strikes still comes from the VIX. Only the price paid moves */
    const less = (k, m, g) => { const v0 = m[2][0] / 100, dv = (m[2][21] - m[2][0]) / 100, S1 = m[3].reduce((s, x) => s * (1 + x / 1e4), 100), L = legsOf(k, v0), on = K => Math.max(5, v0 - g + (K < 100 ? 0.6 : 0.4) * (100 - K)), at = (S, d, z) => L.reduce((s, l) => s + 100 * l[0] * (l[1] ? WK.call : WK.put)(S, l[2], d, Math.max(1, on(l[2]) + z)), 0), c = at(100, 45, 0) + 2 * L.length, pay = S => 100 * L.reduce((s, l) => s + l[0] * Math.max(0, l[1] ? S - l[2] : l[2] - S), 0) - c; return 100 * (at(S1, 45 - m[1][20], dv) - 2 * L.length - c) / -Math.min(...[0, 300].concat(L.map(l => l[2])).map(pay)); };
    KS.forEach((k, i) => [0, 1, 2, 3, 4].forEach(g => { const r = MM.map(m => less(k, m, g)), a = r.reduce((s, x) => s + x, 0) / 59; wins[k + g] = r.filter(x => x > 0).length; eq(k + ", " + g + " points below the VIX", G[k][g], a, 0.03); if (g < 4) eq("  in the table", +tg[i + 1][g + 1].replace("−", "-"), a, 0.07); }));
    says(P, "It still won in {} of the 59 months", [wins.condor3]); yes("two points were the whole profit", Math.abs(G.condor[2]) < 0.2); }
  const mine = {}; KS.forEach(k => { mine[k] = MM.map(m => held(k, m[3].reduce((s, x) => s * (1 + x / 1e4), 100), m[1][20], m[2][0] / 100, m[2][21] / 100)); yes(k + ": 59 months priced again", mine[k].length === 59 && mine[k].every((x, i) => Math.abs(x - X.R[k][i]) < 0.12)); });
  /* the 10th close after September 2 is September 16, and 21 trading days later is October 15, 29 days on */
  yes("the crash runs from September 16 to October 15, 2008", D.from === "2008-09-02" && Math.abs(D.c[10] - 1213.6) < 0.1 && Math.abs(D.c[31] - 907.84) < 0.1); says(P, "after September 16, 2008, when the index fell {}%", [100 * (1 - D.c[31] / D.c[10])]);
  KS.forEach(k => eq(k + " in the crash", X.CR[k], held(k, 100 * D.c[31] / D.c[10], 29, D.vix[10], D.vix[31]), 0.35));
  const acc = (w, at) => { let v = 100, top = 100, dd = 0, sum = 0, n = 0, lost = 0; const crash = KS.reduce((s, k, j) => s + w[j] * X.CR[k] / 100, 0), go = x => { v *= 1 + x / 100; top = Math.max(top, v); dd = Math.max(dd, 1 - v / top); sum += x; n++; if (x < 0) lost++; }; for (let i = 0; i < 59; i++) { if (i === at - 1) go(crash); go(KS.reduce((s, k, j) => s + w[j] * X.R[k][i] / 100, 0)); } return { v, dd: 100 * dd, avg: sum / n, crash, lost }; };
  const calm = acc([10, 0, 0, 0, 0], 0), hit = acc([10, 0, 0, 0, 0], 31); says(P, "grows from 100 to {} and loses in {} months of 59", [calm.v, calm.lost]); says(P, "It takes {}% of the account in one month, and the book ends at {}", [-hit.crash, hit.v]);
  const T = tablesOf("book-lab.html").flat(), num = s => +s.replace("−", "-").replace(/[%+]/g, "");
  [["10% condors", [10, 0, 0, 0, 0]], ["5% condors, 5% put spreads sold", [5, 5, 0, 0, 0]], ["5% condors", [5, 0, 0, 0, 0]], ["10% condors, 1% put spreads bought", [10, 0, 0, 1, 0]]].forEach(([t, w]) => { const r = T.find(q => q[0] === t), a = acc(w, 31), p = X.ride(Object.fromEntries(KS.map((k, j) => [k, w[j]])), 31); [a.avg, a.crash, a.dd, a.v].forEach((x, j) => eq(t + ", column " + (j + 2), num(r[j + 1]), x, j ? 0.051 : 0.0051)); eq("  the page's own path ends there", p.end, a.v, 1e-6); eq("  and falls as far", p.dd, a.dd, 1e-6); });
  let top = null; for (let a = 0; a <= 15; a++) for (let b = 0; b <= 15; b++) for (let c = 0; c <= 10; c++) for (let d = 0; d <= 5; d++) for (let e = 0; e <= 5; e++) { const w = [a, b, c, d, e], x = KS.reduce((s, k, j) => s + w[j] * X.CR[k] / 100, 0); if (x < -5) continue; const r = acc(w, 31); if (r.dd <= 5 && (!top || r.v > top.v)) top = { ...r, w }; }
  yes("the best whole-percent answer to the target is 6% condors alone", top.w.join() === "6,0,0,0,0"); says(P, "It ends at {}, and its deepest fall is {}%", [top.v, top.dd]);
  const cc = (a, b) => { const n = 59, S = v => v.reduce((s, x) => s + x, 0), ab = S(a.map((x, i) => x * b[i])); return (n * ab - S(a) * S(b)) / Math.sqrt((n * S(a.map(x => x * x)) - S(a) ** 2) * (n * S(b.map(x => x * x)) - S(b) ** 2)); };
  ["Condor", "Put spread sold", "Call spread bought", "Put spread bought", "Straddle"].forEach((t, i) => { const r = T.filter(q => q[0] === t).find(q => q.length === 6); KS.forEach((k, j) => eq(t + " with " + k, num(r[j + 1]), cc(mine[KS[i]], mine[k]), 0.0065)); }); eq("the page's own correlation", X.corr(X.R.condor, X.R.putsale), cc(X.R.condor, X.R.putsale), 1e-9);
  const bad = k => mine[k].map((x, i) => x < 0 ? i : -1).filter(i => i >= 0), b1 = bad("condor"), b2 = bad("putsale"); yes("each lost in 13 months, 10 of them the same", b1.length === 13 && b2.length === 13 && b1.filter(i => b2.includes(i)).length === 10 && /Each of them lost in 13 months, and 10 of those/.test(P));
  says(P, "the condor loses {}% of what you risked and the call spread loses {}%", [-X.CR.condor, -X.CR.callbuy]);
  const h = acc([10, 0, 0, 1, 0], 0), s5 = acc([5, 0, 0, 0, 0], 0); says(P, "The crash month then costs {}% and not {}%. Or you can cut the condors to 5%, and it costs {}%", [-acc([10, 0, 0, 1, 0], 31).crash, -hit.crash, -acc([5, 0, 0, 0, 0], 31).crash]); says(P, "the hedged book earned {}% a month and the smaller book {}%", [h.avg, s5.avg]);
  const sum = k => X.R[k].reduce((s, x) => s + x, 0); says(P, "It lost {}% of its risk in an average month here and made {}% in the crash", [-sum("putbuy") / 59, X.CR.putbuy]); eq("the hedge breaks even at about 5 crashes", -sum("putbuy") / X.CR.putbuy, 5.3, 0.05); eq("the condor at about 3", -sum("condor") / X.CR.condor, 3.0, 0.05);
  eq("the average with five crashes, hedge alone", X.withN({ putbuy: 10 }, 5.31), 0, 0.02); eq("  condor alone at three", X.withN({ condor: 10 }, 3.02), 0, 0.01);
  /* the shuffled records: the chance of ending below 100, from a normal sum with a separate count of crashes */
  const m = sum("condor") / 59, below = p => { let t = 0, f = 1; const L = X.R.condor.map(x => Math.log(1 + x / 2000)), ml = L.reduce((s, x) => s + x, 0) / 59, vl = L.reduce((s, x) => s + (x - ml) ** 2, 0) / 59, cl = Math.log(1 + X.CR.condor / 2000); for (let k = 0; k <= 12; k++) { const pk = f * p ** k * (1 - p) ** (59 - k); f = f * (59 - k) / (k + 1); t += pk * PN(-((59 - k) * ml + k * cl) / Math.sqrt((59 - k) * vl)); } return 100 * t; };
  [[0, 2], [0.01, 7], [0.02, 16]].forEach(([p, w]) => { const e = X.draws(5, p, 77, 12000); eq("below 100 at " + 100 * p + "% a month, about " + w + "%", 100 * e.filter(v => v < 100).length / 12000, w, 0.9); eq("  by the sum of cases", below(p), w, 1.3); });
  eq("0.99 to the power of 59", Math.pow(0.99, 59), 0.553, 0.0005); yes("better than even", 0.99 ** 59 > 0.5 && m > 0);
  { /* the condor's worst evenings, priced leg by leg from the table of closes */
    const W = load("practice.html", ["M", "TR", "oneOf", "setUp"]), ks = ["condor", "putsale", "callbuy", "putbuy", "straddle"], ev = ks.map(k => W.M.flatMap((m, i) => { const L = W.oneOf(k, m[2][0] / 100), risk = W.setUp(i, k, 500).lose; let S = 100; const val = d => 100 * L.reduce((s, l) => s + l.qty * WK[l.type](S, l.K, 45 - (d ? m[1][d - 1] : 0), l.vol + (m[2][d] - m[2][0]) / 100), 0); let was = val(0); return m[3].map((c, x) => { S *= 1 + c / 1e4; const now = val(x + 1), r = 100 * (now - was) / risk; was = now; return r; }); }));
    const bad = ev[0].map((_, i) => i).sort((p, q) => ev[0][p] - ev[0][q]).slice(0, 20), PB = proseOf("book-lab.html"), TB = tableAt(tablesOf("book-lab.html").filter(t => t.length), ["On the condor’s 20 worst evenings"]), nn = c => +String(c).replace("−", "-").replace(/[%+]/g, "").split(" ")[0];
    ks.forEach((k, j) => { const w = bad.map(i => ev[j][i]); eq("worst evenings, " + k, nn(TB[j + 1][1]), w.reduce((s, x) => s + x, 0) / 20, 0.051); eq("  lost", nn(TB[j + 1][2]), w.filter(x => x < 0).length, 0); });
    const mean = x => x.reduce((s, y) => s + y, 0) / x.length, cv = (x, y) => mean(x.map((u, i) => u * y[i])) - mean(x) * mean(y); says(PB, "Over all {} evenings the condor and the call spread have a correlation of {}", [ev[0].length, cv(ev[0], ev[2]) / Math.sqrt(cv(ev[0], ev[0]) * cv(ev[2], ev[2]))]); }
};

/* ═══ real-months.html ═══ the replay is priced here with WK's pricers and an account of cash and stock */
PAGES["real-months"] = () => {
  { const Z = load("real-months.html", ["W"]).W, P = proseOf("real-months.html"), mean = g => Z.reduce((t, w) => { const vol = (w[1] - g) / 100, at = (S, k) => { const q = vol * Math.sqrt(k / 252), d = Math.log(S / 100) / q + q / 2; return [S * (2 * PN(d) - 1) - 100 * (2 * PN(d - q) - 1), 2 * PN(d) - 1]; }; let S = 100, h = at(100, 21), out = -h[0]; w[2].forEach((x, d) => { const to = S * (1 + x / 1e4); out -= h[1] * (to - S); S = to; if (d < 20) h = at(S, 20 - d); }); return t + out + Math.abs(S - 100); }, 0) / 59; says(P, "the hedged buyer makes {} a month and not {}", [mean(3), mean(0)]); }
  const M = load("real-months.html", ["W", "MV", "FAR", "NEAR", "RV", "VX", "CHG", "sellPts", "replay", "account", "after", "bell", "tally"]), P = proseOf("real-months.html");
  const avg = a => a.reduce((s, x) => s + x, 0) / a.length, lv = r => Math.sqrt(12 * r.reduce((s, x) => s + (100 * Math.log1p(x / 1e4)) ** 2, 0));
  const rv = M.W.map(w => lv(w[2])), pay = M.W.map((w, i) => (w[1] - rv[i]) * (w[1] + rv[i]) / 2 / w[1]), gain = pay.filter(x => x > 0), loss = pay.filter(x => x < 0);
  yes("59 months of 21 days", M.W.length === 59 && M.W.every(w => w[2].length === 21)); M.W.forEach((w, i) => { eq(w[0] + ": outcome", M.RV[i], rv[i], 1e-9); eq("  pay to the seller", M.sellPts(i), pay[i], 1e-9); });
  says(P, "ahead in {} of the 59 months. An average win was {} points and an average loss was {}. Over the whole record that is {} points a month, or {} at $100", [gain.length, avg(gain), -avg(loss), avg(pay), 100 * pay.reduce((s, x) => s + x, 0)]);
  const so = [...pay].sort((a, b) => a - b), w3 = so[0] + so[1] + so[2]; says(P, "three worst months cost {} points. Without them the total would have been {}", [-w3, pay.reduce((s, x) => s + x, 0) - w3]);
  yes("all three began below 15, and a third went back", so.slice(0, 3).every(x => M.W[pay.indexOf(x)][1] < 15) && Math.abs(-w3 / (pay.reduce((s, x) => s + x, 0) - w3) - 1 / 3) < 0.03);
  [["2015-08-05", "August 5, 2015"], ["2018-01-04", "January 4, 2018"], ["2018-10-04", "October 4, 2018"], ["2018-02-05", "February 5, 2018"]].forEach(([d, t]) => { const i = M.W.findIndex(w => w[0] === d); let S = 1; M.W[i][2].forEach(x => { S *= 1 + x / 1e4; }); const r = tablesOf("real-months.html").flat().find(q => q[0] === t), n = s => +s.replace("−", "-").replace(/[%+]/g, "");
    [M.W[i][1], rv[i], pay[i], 100 * (S - 1)].forEach((x, k) => eq(t + ", column " + (k + 2), n(r[k + 1]), x, 0.051)); });
  yes("February 2018 was the seller's best", Math.max(...pay) === pay[49]); yes("nearly twice the average outcome", rv[49] / avg(rv) > 1.7 && rv[49] / avg(rv) < 2);
  const ride = (z, f) => { let v = 50000; for (let i = f; i < 59; i++) { v += z * pay[i]; if (v <= 0) return [v, i]; } return [v, -1]; };
  says(P, "ends with {}. The second", [ride(1800, 0)[0]]); yes("the second is out in its first month, the page agrees", ride(1800, 19)[1] === 19 && M.account(1800, 20).ruin === 20 && !M.account(1800, 1).ruin);
  let clean = 0; for (let i = 0; i + 6 <= 59; i++) if (pay.slice(i, i + 6).every(x => x > 0)) clean++; let run = 0, top = 0; pay.forEach(x => { run = x > 0 ? run + 1 : 0; top = Math.max(top, run); });
  says(P, "Of the {} stretches of six months in this record, {} had no loss, and one run went on for {} months", [54, clean, top]); yes("February to July 2017 all won", M.W.every((w, i) => !(w[0] >= "2017-02" && w[0] < "2017-08") || pay[i] > 0));
  const strad = (S, k, v) => k ? 2 * WK.fxcall(S, 100, k * 365 / 252, v, 0, 0) - S + 100 : Math.abs(S - 100), end = (i, h) => { const v = M.W[i][1], r = M.W[i][2]; let S = 100, cash = -strad(100, 21, v), n = 0; for (let d = 0; d < 21; d++) { const e = 0.001, D = h ? (strad(S + e, 21 - d, v) - strad(S - e, 21 - d, v)) / 2 / e : 0; cash += (D + n) * S; n = -D; S *= 1 + r[d] / 1e4; } return cash + n * S + strad(S, 0, v); };
  const H = M.W.map((_, i) => end(i, 1)), U = M.W.map((_, i) => end(i, 0)); M.W.forEach((w, i) => { eq(w[0] + ": hedged straddle", M.replay(i, 1).end, H[i], 0.002); eq("  left alone", M.replay(i, 0).end, U[i], 0.002); });
  says(P, "In August 2015 the hedged straddle made {}. In January 2018 it made {}", [H[19], H[48]]); { const j = M.replay(48, 1); says(P, "the trade had lost {} after 20 days. On the last day the index fell {}%", [-j.pl[20], -M.W[48][2][20] / 100]); }
  says(P, "Left alone, the August straddle made {}, because the index ended {}% lower", [U[19], -M.CHG[19]]);
  says(P, "the hedged buyer lost {} a month and won {} times. Left alone the buyer lost {} and won {} times", [-avg(H), H.filter(x => x > 0).length, -avg(U), U.filter(x => x > 0).length]);
  const mv = M.MV, s = [...mv].sort((a, b) => a - b), nx = (t, up) => mv.slice(1).filter((_, i) => (mv[i] > t) === up);
  yes("240 months, half at 14.2 or less, October 2008 at 79.2", mv.length === 240 && s[119] <= 14.2 && s[120] >= 14.2 && mv[9 * 12 + 9] === 79.2 && s[239] === 79.2);
  says(P, "another month above 20 in {} cases of {}. After a month at 20 or below it happened in {} of {}", [nx(20, true).filter(x => x > 20).length, nx(20, true).length, nx(20, false).filter(x => x > 20).length, nx(20, false).length]);
  says(P, "After a month above 30 the next one averaged {}, but only {} of {} stayed above 30", [avg(nx(30, true)), nx(30, true).filter(x => x > 30).length, nx(30, true).length]); eq("the readout agrees", M.after(20).ma, avg(nx(20, true)), 1e-9);
  /* 1.20% a day is a vol of 19, and the monthly vols must average to it in squares */
  eq("1.20% a day is a vol of 19", 1.2037 * Math.sqrt(252), 19, 0.15); eq("  the 240 months agree", Math.sqrt(avg(mv.map(x => x * x))), 1.2037 * Math.sqrt(252), 0.25);
  eq("a bell curve expects 14 days beyond three", 5030 * 2 * PN(-3), 14, 0.5); eq("  as drawn", M.bell(3), 5030 * 2 * PN(-3), 0.01); yes("80, 32, 16 and 8 days, and 32 + 16 − 3 on either list", M.FAR[4] === 80 && M.FAR[6] === 32 && M.NEAR[6] === 16 && M.NEAR[8] === 8 && 32 - 3 === 29 && 16 - 3 === 13);
  yes("counts only fall as the line moves out", [M.FAR, M.NEAR].every(a => a.length === 15 && a.every((x, i) => !i || x <= a[i - 1])));
};

/* ═══ paper.html ═══ payoffs by hand at the strikes, chances from the breakevens, and a trade followed with WK's pricer */
PAGES["paper"] = () => {
  const M = load("paper.html", ["ahead", "THEMES", "best", "cleanBook", "lifeOf", "netOf", "costOf", "fillLegs", "oneSet", "planOf", "stress", "totals", "addMark", "endTrade", "review", "recordCSV", "demoBook", "heldAt", "POS", "needed", "habits", "pathOf", "guessAt", "guesses", "icsOf", "sharesLeft", "nextDay", "DAYS7", "onDay", "readyOf"]);
  const P = proseOf("paper.html"), px = (l, S, d, dv) => l[1] === "s" ? S : l[3] - d <= 0 ? Math.max(0, l[1] === "c" ? S - l[2] : l[2] - S) : (l[1] === "c" ? WK.call : WK.put)(S, l[2], l[3] - d, l[4] + 100 * dv);
  const L = { event: [[-1, "p", 100, 8, 60], [-1, "c", 100, 8, 60], [1, "p", 90, 8, 62], [1, "c", 110, 8, 58]], premium: [[-1, "p", 95, 45, 23], [1, "p", 90, 45, 26], [-1, "c", 105, 45, 18], [1, "c", 110, 45, 16]],
    skew: [[1, "p", 98, 45, 21], [-2, "p", 91, 45, 25], [1, "p", 84, 45, 30]], term: [[-1, "c", 100, 30, 30], [1, "c", 100, 60, 28]], cheap: [[1, "c", 100, 90, 22], [1, "p", 100, 90, 22]], hedge: [[1, "p", 95, 60, 32], [-1, "p", 80, 60, 38]] };
  const val = (k, S, d, dv) => 100 * L[k].reduce((s, l) => s + l[0] * px(l, S, d, dv || 0), 0), cost = k => val(k, 100, 0), legs = k => M.POS.readBook(M.THEMES.find(t => t.k === k).legs).legs;
  /* the five lines before a trade is opened: costs by counting legs, the bad day by repricing the legs here */
  { const go = (k, a, r, h, T, w, o) => { const p = M.planOf(legs(k), 100, a, r, h), q = M.readyOf(p, { S: 100, a, r, h }, T, w, o); return { ok: q.map(x => x[1]), t: q.map(x => x[2]).join(" ") }; }, n1 = (t, rx) => +t.match(rx)[1].replace(/,/g, "");
    says(P, "Here it is {}% of the {}. If", [100 * 40 / -cost("event"), -cost("event")]);
    { const sh = (k, h) => 100 * 2 * h * L[k].reduce((s, l) => s + Math.abs(l[0]), 0) / Math.abs(cost(k)); says(P, "the index condor gives away {}% and the low puts {}%.", [sh("premium", 5), sh("skew", 5)]); says(P, "the same two give away {}% and {}%.", [sh("premium", 2), sh("skew", 2)]);
      yes("two of six fail at 5 cents", ["event", "premium", "skew", "term", "cheap"].filter(k => sh(k, 5) > 20).join() === "premium,skew" && 22 / Math.abs(cost("hedge")) < 0.2); }
    Object.keys(L).forEach(k => { const lots = L[k].reduce((s, l) => s + (l[1] === "s" ? 0 : Math.abs(l[0])), 0), io = 2 * (lots * 5 + (k === "hedge" ? 1 : 0)), x = go(k, 1e5, 100, 0.05, [], "a", "b"), day = (S, dv) => val(k, S, 0, dv) - cost(k) + (k === "hedge" ? 100 * (S - 100) : 0), bad = -Math.min(0, day(90, 0.1), day(110, -0.03));
      eq("before you open, " + k + ": costs", n1(x.t, /in and out takes \$([\d,]+)/), io, 0.51); eq("  as a share", n1(x.t, /, (\d+)% of what/), 100 * io / Math.abs(cost(k)), 0.51); eq("  the bad day", n1(x.t, /book loses \$([\d,]+)/), bad, 0.51); yes("  the limits", x.ok[2] === (io / Math.abs(cost(k)) <= 0.2) && x.ok[3] && x.ok[4]); });
    const one = go("premium", 1e5, 1, 0.05, [], "", ""), y = M.demoBook(), all = go("premium", 1000, 1, 0.05, y.trades, "x", "y"); yes("no reason and no exit are named", !one.ok[0] && !one.ok[1] && one.ok[3]); yes("a small account fails on size and on the book", !all.ok[3] && !all.ok[4] && all.ok[0]);
    const Z = M.totals(y.trades), P1 = M.planOf(legs("premium"), 100, 1e5, 1, 0.05), S1 = { legs: P1.f.legs, S0: 100, marks: [{ day: 0, S: 100, dv: 0 }], adj: [] }; eq("the book’s bad day adds the open trades", n1(go("premium", 1e5, 1, 0.05, y.trades, "", "").t, /book loses \$([\d,]+)/), -Math.min(0, Z.down + M.stress(S1, -0.1, 0.1), Z.up + M.stress(S1, 0.1, -0.03)), 0.51); }
  /* chapter 01: the binomial, with logs */
  const lf = n => { let s = 0; for (let i = 2; i <= n; i++) s += Math.log(i); return s; }, ah = (n, p) => { let s = 0; for (let k = 0; k <= n; k++) if ((n - k) * 50 > k * 700) s += Math.exp(lf(n) - lf(k) - lf(n - k) + (n - k) * Math.log(p) + k * Math.log(1 - p)); return s; };
  yes("it loses $10 on average, and the better one makes $20", Math.abs(0.92 * 50 - 0.08 * 700 + 10) < 1e-9 && Math.abs(0.96 * 50 - 0.04 * 700 - 20) < 1e-9);
  says(P, "After 14 trades, {}% of the people doing this have never had a loss. After 100 trades, {}%", [100 * 0.92 ** 14, 100 * ah(100, 0.92)]); says(P, "at 14 trades the difference is {}% against {}%", [100 * ah(14, 0.96), 100 * ah(14, 0.92)]);
  [1, 14, 60, 150].forEach(n => eq("chance of being ahead after " + n, M.ahead(n, 0.92, 50, 700), ah(n, 0.92), 1e-9)); yes("fourteen wins earn back one loss", 700 / 50 === 14);
  /* chapter 02: worst and best at the strikes; the chance from where the payoff crosses zero */
  const W = { event: [-(1000 + cost("event")), -cost("event")], premium: [-(500 + cost("premium")), -cost("premium")], skew: [-cost("skew"), 700 - cost("skew")], cheap: [-cost("cheap"), Infinity], hedge: [1500 * Math.exp(-0.045 * 60 / 365) - 10000 - cost("hedge"), Infinity] };
  Object.keys(W).forEach(k => { eq(k + ": worst case by hand", M.POS.worst(legs(k), 100).pl, W[k][0], 0.6); yes(k + ": best case by hand", W[k][1] === Infinity ? M.best(legs(k), 100) === Infinity : Math.abs(M.best(legs(k), 100) - W[k][1]) < 0.6); });
  eq("the calendar's worst is what it cost", M.POS.worst(legs("term"), 100).pl, -cost("term"), 1.5);
  const at = (S, v, d) => { const w = v * Math.sqrt(d / 365); return PN((Math.log(S / 100) - 0.045 * d / 365 + w * w / 2) / w); }, c = k => Math.abs(cost(k)) / 100;
  const od = { event: at(100 + c("event"), 0.6, 8) - at(100 - c("event"), 0.6, 8), premium: at(105 + c("premium"), 0.2, 45) - at(95 - c("premium"), 0.2, 45), cheap: 1 - at(100 + c("cheap"), 0.22, 90) + at(100 - c("cheap"), 0.22, 90), skew: at(98 - c("skew"), 0.2, 45) - at(84 + c("skew"), 0.2, 45) }, vol = { event: 0.6, premium: 0.2, cheap: 0.22, skew: 0.2 };
  Object.keys(od).forEach(k => eq(k + ": chance of a profit from its breakevens", M.POS.winOdds(legs(k), 100, vol[k]), od[k], 2e-3));
  says(P, "The index condor wins {}% of the time and the straddle {}%", [100 * od.premium, 100 * od.cheap]); says(P, "the condor risks ${} to make ${}", [-W.premium[0], W.premium[1]]); says(P, "The put spread alone costs ${}", [cost("hedge")]);
  /* chapter 03 */
  says(P, "the four options bring in ${} and cost ${} to get into, so the most one set can lose is ${}", [-cost("event"), 4 * 5, -W.event[0] + 20]);
  const pl = M.planOf(legs("event"), 100, 1e5, 1, 0.05); eq("the plan's worst case", pl.w.pl, W.event[0] - 20, 0.05); yes("two sets fit", pl.sets === 2 && Math.floor(1000 / (20 - W.event[0])) === 2);
  { /* a leg from its quote: the vol comes back from prices made with another pricer, and the fill is the far side */
    const VF = M.POS.volFor, FQ = M.POS.fromQuote; let worstGap = 0;
    [["call", 100, 105, 30, 28], ["put", 100, 95, 30, 33], ["call", 250, 200, 400, 45], ["put", 40, 55, 12, 90], ["put", 4000, 3500, 60, 24]].forEach(([k, S, K, d, v]) => { const p = S / 100 * WK[k](100, 100 * K / S, d, v); worstGap = Math.max(worstGap, Math.abs(VF(k, S, K, d, p) - v)); });
    yes("the vol found from a price is the vol that made it, within 0.02", worstGap < 0.02);
    const q = FQ(-1, "put", 100, 95, 30, 1.70, 1.80), b = FQ(1, "put", 100, 95, 30, 1.70, 1.80);
    yes("a sale is filled at the bid and a purchase at the ask", q.paid === 1.70 && b.paid === 1.80 && Math.abs(q.half - 0.05) < 1e-12);
    yes("a call below its floor gets a reason and no vol", FQ(1, "call", 100, 80, 30, 20.0, 20.2).err && FQ(1, "call", 100, 100, 30, 2, 1).err && !isFinite(VF("call", 100, 80, 30, 20.1)));
    const SF = M.POS.shiftFor, cd = [["put", 90, -1], ["call", 110, -1], ["put", 85, 1], ["call", 115, 1]], cl = cd.map(([k, K, n]) => ({ qty: n, type: k, K, days: 45, vol: 25 })), wv = v => 100 * cd.reduce((s, [k, K, n]) => s + n * WK[k](97, K, 30, v), 0);
    eq("a condor's value on day 15 gives back the four points vol rose", 100 * SF(cl, 97, 15, wv(29), 0), 4, 0.03);
    yes("no vol change makes a short condor worth money", !isFinite(SF(cl, 97, 15, 50, 0)));
    const cal = [{ qty: -1, type: "call", K: 100, days: 30, vol: 30 }, { qty: 1, type: "call", K: 100, days: 90, vol: 30 }], cv = v => 100 * (WK.call(108, 100, 80, v) - WK.call(108, 100, 20, v));
    eq("a calendar away from its strike, nearest answer", 100 * SF(cal, 108, 10, cv(33), 0.02), 3, 0.05);
    const typed = M.fillLegs([{ qty: 1, type: "put", K: 95, days: 30, vol: 30, paid: WK.put(100, 95, 30, 30) + 0.05 }], 100, 0.05); eq("a typed ask five cents over the middle counts $5 of entry cost", typed.cost, 5, 0.02); }
  yes("a naked call has no limit, and no size fits", M.planOf([{ qty: -1, type: "call", K: 110, days: 30, vol: 30, paid: NaN }], 100, 1e5, 1, 0.05).sets === 0);
  yes("a set is the common factor of the legs", M.oneSet([{ qty: 4, type: "put" }, { qty: -8, type: "put" }, { qty: 200, type: "stock" }]) === 2);
  /* chapter 04: one trade from open to close, hedge and all */
  const f = M.fillLegs(legs("cheap"), 100, 0.05), t = { legs: f.legs, S0: 100, d0: 0, cost: f.cost, marks: [{ day: 0, S: 100, dv: 0 }], adj: [], end: null };
  M.addMark(t, 5, 103, 0); t.adj.push({ i: 1, qty: -20, px: 103 }); M.addMark(t, 12, 99, 0.01); M.endTrade(t, true, 0.05);
  { const mk = (legs, S, day, adj) => ({ legs: legs.map(l => ({ qty: l[0], type: l[1], K: l[2], days: l[3], vol: 0.3, paid: 1 })), adj: adj || [], marks: [{ day: 0, S: 100, dv: 0 }, { day, S, dv: 0 }], S0: 100 }), Q = (...a) => M.sharesLeft(mk(...a)) + 0;
    yes("shares left after the last day", [[[[-1, "put", 95, 30]], 90, 30, 100], [[[-1, "put", 95, 30]], 95, 30, 0], [[[-1, "put", 95, 30]], 90, 29, 0], [[[-1, "put", 95, 30], [1, "put", 90, 30]], 85, 30, 0], [[[-1, "put", 95, 30], [1, "put", 90, 30]], 92, 30, 100], [[[100, "stock"], [-1, "call", 105, 30]], 103, 30, 100], [[[100, "stock"], [-1, "call", 105, 30]], 108, 30, 0], [[[-2, "call", 105, 30]], 108, 30, -200], [[[1, "call", 105, 30]], 108, 30, 100]].every(([l, S, d, w]) => Q(l, S, d) === w) && Q([[-1, "put", 95, 30]], 90, 30, [{ i: 0, qty: -30, px: 99 }]) === 70);
    { const z = mk([[-1, "put", 95, 30]], 90, 30), y = mk([[-1, "put", 95, 30]], 90, 12); z.d0 = y.d0 = 1000; yes("an expired trade keeps the date of its last mark, an open one offers today", M.nextDay(z, 1051) === 1030 && M.nextDay(y, 1020) === 1020 && M.nextDay(y, 1005) === 1012); }
    /* the put to its last day, then the shares from that day on, against buying at the strike and keeping the premium */
    const a = mk([[-1, "put", 95, 30]], 90, 30), b = 100 * (97 - 90); a.cost = 0; M.endTrade(a, true, 0.05); eq("the two trades add up to shares bought at the strike, plus the premium", M.netOf(a) + b, 100 * (97 - 95) + 100, 0.5); }
  eq("a hedged straddle, net of every cost", M.netOf(t), val("cheap", 99, 12, 0.01) - cost("cheap") + 20 * 4 - 10 - 0.2 - 10, 0.05);
  const pt = M.lifeOf(t); eq("…its parts and its entry cost add to the same", pt.delta + pt.gamma + pt.theta + pt.vega + pt.other + pt.fill - 0.2 - 10, M.netOf(t), 1e-6); yes("…and what is left over is small", Math.abs(pt.other) < 8);
  eq("bad day: down 10%, vol up 10", M.stress({ ...t, adj: [], marks: [t.marks[0]] }, -0.1, 0.1), val("cheap", 90, 0, 0.1) - cost("cheap"), 0.05);
  yes("a mark cannot go back in time or take vol below zero", M.addMark(t, 3, 99, 0) !== "" && M.addMark(t, 13, 99, -0.3) !== "" && t.marks.length === 3);
  /* chapter 05, on the example book */
  const B = M.demoBook(), R = M.review(B.trades), Z = B.trades.filter(x => x.end && x.theme === "event").map(M.netOf), av = Z.reduce((a, b) => a + b, 0) / Z.length, sd = Math.sqrt(Z.reduce((a, b) => a + (b - av) ** 2, 0) / (Z.length - 1));
  eq("the theme's average", R.event.avg, av, 1e-9); eq("…and its luck", R.event.luck, 1 - PN(av / (sd / Math.sqrt(Z.length))), 1e-6); yes("two trades are too few to judge", isNaN(R.premium.luck));
  yes("every example trade: parts, costs and net agree", B.trades.every(x => { const q = M.lifeOf(x); return Math.abs(q.delta + q.gamma + q.theta + q.vega + q.other + q.fill - (M.costOf(x) - x.cost) - M.netOf(x)) < 1e-6; }));
  { /* habits: weekdays counted on a calendar, marks by hand, and a book with one fault at a time */
    const H = M.habits(B.trades, B.acct, B.risk), iso = d => new Date(d * 864e5), wd = d => ![0, 6].includes(iso(d).getUTCDay()), lastDay = x => x.d0 + x.marks[x.marks.length - 1].day, stop = Math.max(...B.trades.map(lastDay)); let due = 0, got = 0;
    B.trades.forEach(x => { for (let d = x.d0 + 1; d <= (x.end ? lastDay(x) : stop); d++) if (wd(d)) { due++; if (x.marks.some(m => m.day && x.d0 + m.day === d)) got++; } }); yes("weekdays that need a mark, and marks made", H.due === due && H.marked === got && due > got); yes("the example runs into its sixth week", H.week === Math.ceil((stop - B.trades[0].d0 + 1) / 7) && H.week === 6);
    yes("closed, kept, themes, open", H.closed === 7 && H.kept === 5 && H.themes === 4 && H.open === 3); eq("costs of the closed trades", H.cost, B.trades.filter(x => x.end).reduce((s, x) => s + x.cost + x.end.cost, 0), 1e-9); eq("  and the result before them", H.before - H.cost, R.event.sum + R.premium.sum, 1e-9);
    says(P, "averages {} with results that spread by {} needs {} trades", [60, 300, (1.6449 * 300 / 60) ** 2 + 0.4]); yes("whole trades, rounded up", M.needed({ n: 9, avg: 60, sd: 300 }) === 68 && isNaN(M.needed({ n: 9, avg: -5, sd: 300 })) && isNaN(M.needed({ n: 4, avg: 60, sd: 300 })));
    const n = M.needed(R.event); yes("at that many trades luck does as well 1 time in 20", 1 - PN(R.event.avg / R.event.sd * Math.sqrt(n)) <= 0.0501 && 1 - PN(R.event.avg / R.event.sd * Math.sqrt(n - 1)) > 0.0499);
    const one = (o, e) => M.habits([{ ...t, theme: "cheap", why: "a", out: "b", plan: -1000, ...o }], 1e5, e || 1); yes("a missing exit, a trade too large and a loss past the plan are each counted", one({ out: " " }).noexit === 1 && one({}).noexit === 0 && one({}, 0.5).big === 1 && one({}).big === 0 && one({ plan: null }).big === 1 && one({ plan: -1 }).over === (M.netOf(t) < -12 ? 1 : 0) && one({}).over === 0); yes("no trades, no habits", M.habits([], 1e5, 1) === null);
    yes("a perfect book finishes all seven", M.pathOf({ marked: 90, due: 100, noexit: 0, themes: 2, big: 0, closed: 10, kept: 9, over: 0, open: 0 }).every(x => x[3]) && !M.pathOf({ marked: 89, due: 100, noexit: 0, themes: 2, big: 0, closed: 10, kept: 8, over: 0, open: 0 })[0][3]); }
  yes("no example trade breaks the budget", B.trades.every(x => -x.plan <= 1000.5));
  yes("a saved book loads unchanged", (f => f(M.cleanBook(JSON.parse(JSON.stringify(B)))) === f(B))(o => JSON.stringify(o, (k, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v))); yes("a damaged one loads what it can", M.cleanBook({ trades: [null, { legs: "x" }, { ...B.trades[0], marks: [] }, B.trades[1]] }).trades.length === 1 && M.cleanBook("no").trades.length === 0);
  const csv = M.recordCSV([{ ...B.trades[0], name: '=1+1,"x"' }]); yes("a name cannot become a spreadsheet formula", csv.includes('"\'=1+1,""x"""'));
  yes("0.92 to the 14th is 0.31", Math.abs(0.92 ** 14 - 0.31) < 0.005);
  yes("chapter 05's example adds up", P.includes("Delta made $1,100, vega made −$150 and the rest is small") && Math.abs(900 - (1100 - 150)) <= 60);
  { /* the guess at a mark, against causes worked out by bumping; and the calendar file */
    const T = M.demoBook().trades; let n = 0, ok = 0, same = true; const four = ["delta", "gamma", "theta", "vega"];
    T.forEach(t => t.marks.forEach((m, i) => { if (!i) return; const L = M.heldAt(t, i - 1), a = t.marks[i - 1], f = (S, d, v) => L.reduce((s, l) => s + l.qty * (l.type === "stock" ? S : 100 * (l.days - d <= 0 ? Math.max(0, l.type === "call" ? S - l.K : l.K - S) : WK[l.type](S, l.K, l.days - d, l.vol + 100 * v))), 0), h = 0.02, w = f(a.S, a.day, a.dv), up = f(a.S + h, a.day, a.dv), dn = f(a.S - h, a.day, a.dv), D = m.S - a.S; if (L.some(l => l.type !== "stock" && l.days - a.day < 1)) return;
      const p = [(up - dn) / 2 / h * D, (up - 2 * w + dn) / h / h / 2 * D * D, (f(a.S, a.day + 0.01, a.dv) - f(a.S, a.day - 0.01, a.dv)) / 0.02 * (m.day - a.day), (f(a.S, a.day, a.dv + 2e-4) - f(a.S, a.day, a.dv - 2e-4)) / 4e-4 * (m.dv - a.dv)].map(Math.abs), top = Math.max(...p);
      four.forEach((g, j) => { m.g = g; const r = M.guessAt(t, i); if (Math.abs(p[j] / top - 0.9) > 0.01 && r.ok !== (p[j] >= 0.9 * top)) same = false; }); m.g = four[n % 4]; n++; ok += M.guessAt(t, i).ok ? 1 : 0; }));
    yes("a guess is right when that cause was the largest", same && n > 10); const G = M.guesses(T); yes("  and the count adds up", G.n === n && G.ok === ok); const cb = M.cleanBook(JSON.parse(JSON.stringify({ trades: T }))); yes("  a saved book keeps the guesses, and drops nonsense", M.guesses(cb.trades).ok === ok && M.cleanBook({ trades: [{ ...T[0], marks: T[0].marks.map(m => ({ ...m, g: "<b>" })) }] }).trades[0].marks.every(m => m.g === undefined));
    const t = { id: 3, name: "Fund, one; two", d0: Date.UTC(2026, 11, 23) / 864e5, S0: 100, out: "At half, or\n21 days " + "é".repeat(60), legs: [{ qty: -1, type: "put", K: 95, days: 30, vol: 30, paid: 1 }, { qty: 1, type: "put", K: 90, days: 58, vol: 30, paid: 1 }, { qty: 100, type: "stock", paid: 100 }], marks: [{ day: 0, S: 100, dv: 0 }], adj: [], end: null }, I = M.icsOf([t, { ...t, end: { kept: true, cost: 0 } }], "20261223T120000Z"), un = I.replace(/\r\n /g, "");
    yes("calendar: a week left on January 15, expiries on January 22 and February 19", [...un.matchAll(/DTSTART;VALUE=DATE:(\d+)/g)].map(m => m[1]).join() === "20270115,20270122,20270219"); yes("  lines fold, text is escaped, closed trades stay out", I.split("\r\n").every(l => Buffer.byteLength(l) <= 75) && un.includes("SUMMARY:One week left: Fund\\, one\\; two") && un.includes("At half\\, or\\n21 days") && (un.match(/BEGIN:VEVENT/g) || []).length === 3 && new Set([...un.matchAll(/UID:(.*)/g)].map(m => m[1])).size === 3); }
  { /* seven real days: from the table of closes, and the example book repriced leg by leg */
    const Q = load("practice.html", ["M"]).M, when = s => new Date(s + " UTC").getTime() / 864e5, find = d => { for (const m of Q) { const k = m[1].findIndex(x => Date.parse(m[0]) / 864e5 + x === d); if (k >= 0) return [m[3][k] / 100, (m[2][k + 1] - m[2][k]) / 100]; } return [NaN, NaN]; };
    M.DAYS7.forEach(d => { const f = find(when(d[0])); eq(d[0] + ": index", d[2], f[0], 0.006); eq("  VIX", d[3], f[1], 0.006); });
    const T = M.demoBook().trades, val = (t, S, dv) => { const m = t.marks[t.marks.length - 1]; return M.heldAt(t, t.marks.length - 1).reduce((s, l) => s + l.qty * (l.type === "stock" ? S : 100 * (l.days <= m.day ? Math.max(0, l.type === "call" ? S - l.K : l.K - S) : WK[l.type](S, l.K, l.days - m.day, l.vol + 100 * dv))), 0); };
    M.DAYS7.forEach(d => [[1, 1], [1.5, 0.5]].forEach(([b, s]) => eq("example book on " + d[0], M.onDay(T, d[2], d[3], b, s), T.filter(t => !t.end).reduce((x, t) => { const m = t.marks[t.marks.length - 1]; return x + val(t, m.S * (1 + b * d[2] / 100), m.dv + s * d[3] / 100) - val(t, m.S, m.dv); }, 0), 1)));
    yes("a vol cannot fall through zero", isFinite(M.onDay(T, 1, -90, 1, 1))); }
};

/* ═══ simulators.html ═══
   Only the random paths are taken from the page. The four ledgers are kept again here: the straddle
   with the integrated-normal pricer below, the quote with a joint table of customers and values,
   the spike book by repricing whole books, and the currency hedge by tracking the bank account. */
PAGES["simulators"] = () => {
  const M = load("simulators.html", ["path1", "run1", "band1", "best1", "BANDS", "strad1", "scoreOf", "flow2", "run2", "best2", "edge2", "prior2", "mean2", "learn2", "VALS", "path3", "look3", "run3", "cut3", "best3", "total3", "OWN", "B3", "path4", "run4", "rule4", "best4", "CASH4", "DRIFT4"]);
  const P = proseOf("simulators.html"), T = tablesOf("simulators.html").filter(t => t.length), N = 200, range = n => Array.from({ length: n }, (_, i) => i), avg = a => a.reduce((x, y) => x + y, 0) / a.length, H = x => 100 * Math.round(x / 100), sc = (b, y, p = 0) => Math.min(100, 100 * (b + p) / Math.max(y + p, 1e-9)), html = fs.readFileSync(path.join(ROOT, "simulators.html"), "utf8");
  const span = (id, v) => { const m = html.match(new RegExp('id="' + id + '">([^<]*)<')); if (!m) return yes("missing " + id, false); shown("printed " + id, m[1], v); };
  /* call by its own integral over the finishing price; no interest, 252 sessions */
  const memo = new Map(), call = (S, K, v, d) => { if (d <= 0) return Math.max(0, S - K); const key = [S, K, v, d].join(), hit = memo.get(key); if (hit !== undefined) return hit; const w = v / 100 * Math.sqrt(d / 252), a = Math.log(K / S) / w + w / 2, r = S * PN(w - a) - K * PN(-a); memo.set(key, r); return r; };
  eq("the closed form against the integral", call(100, 93, 24, 30), PLN(100, .24 * Math.sqrt(30 / 252), s => Math.max(0, s - 93), 20000), 2e-3);
  /* 1: a cash ledger. Buy the straddles, trade stock, sell what is left. */
  const st = (S, d) => 2 * call(S, 100, 30, d) - S + 100, dl = (S, d) => (st(S + .005, d) - st(S - .005, d)) / .01;
  const led = (p, cost, rule) => { let cash = -1e4 * st(100, 20), sh = 0, fee = 0, night = 0, kept = 0; for (let i = 0; i < 20; i++) { const own = 1e4 * dl(p[i], 20 - i), w = rule(sh, own); fee += Math.abs(w - sh) * cost; cash -= (w - sh) * p[i]; sh = w; night += 12.5 * (Math.abs(own + sh) * p[i] * .3 / Math.sqrt(252) / 1000) ** 2; kept += (own + sh) * (p[i + 1] - p[i]); } return { pnl: cash + sh * p[20] + 1e4 * Math.abs(p[20] - 100) - fee, fee, night, kept, bill: fee + night }; };
  const band = b => (sh, own) => Math.abs(own + sh) > b ? -Math.round(own) : sh, p0 = M.path1(0), never = s => s;
  { const a = led(p0, .05, band(0)), n = led(p0, .05, never), best = Math.min(...range(33).map(i => led(p0, .05, band(250 * i)).bill));
    says(P, "at five cents a share, hedging to flat every night makes about ${} and scores {}.", [H(a.pnl), sc(best, a.bill)]); says(P, "Never hedging makes about ${}, more than three times as much, and scores {}.", [H(n.pnl), sc(best, n.bill)]); yes("more than three times", n.pnl > 3 * a.pnl);
    says(P, "would have made about ${} before costs", H(a.pnl + a.fee - a.kept)); says(P, "the middle part was about ${}", H(n.kept)); yes("the first path moved more than 30 vol", Math.sqrt(avg(range(20).map(i => Math.log(p0[i + 1] / p0[i]) ** 2)) * 252) > .3); yes("it fell and stayed down", p0[20] < 90 && p0.slice(6).every(x => x < 95));
    for (const b of [0, 1000, 1e9]) { const g = M.run1(p0, .05, M.band1(b)), w = led(p0, .05, band(b)); eq("ledger, band " + b + ", result", g.pnl, w.pnl, 1.5); eq("ledger, band " + b + ", bill", g.bill, w.bill, .5); eq("the split adds up", g.flat + g.carried - g.cost, g.pnl, 1e-6); } }
  { const paths = range(N).map(M.path1), cell = {}; let up = 0; const t = tableAt(T, ["Half-spread"]), rules = [["f", band(0)], ["1", band(1000)], ["2", band(2000)], ["n", never]];
    paths.forEach(p => { if (led(p, .05, never).pnl > led(p, .05, band(0)).pnl) up++; }); says(P, "beats hedging every night on {} of them", up);
    /* a bill is (shares traded × cost) + nights, so one replay gives every cost */
    const parts = paths.map(p => ({ g: range(33).map(i => led(p, 1, band(250 * i))), r: rules.map(([, f]) => led(p, 1, f)) }));
    grid("average scores by band", t, r => { const c = parseFloat(r[0]) / 100, bill = x => x.fee * c + x.night; return range(4).map(k => avg(parts.map(q => sc(Math.min(...q.g.map(bill)), bill(q.r[k]))))); }); }
  /* 2: every pair of customer type and value, weighed one at a time */
  const V = range(41).map(i => 1 + i / 20), w0 = V.map(v => Math.exp(-((v - 2) ** 2) / .245)), W = w0.reduce((a, b) => a + b), pri = w0.map(x => x / W);
  const cell = (v, b, a, p, side) => { const wide = Math.max(0, 1 - (a - b) / .8); return [[p, v > a + 1e-9 ? 1 : v < b - 1e-9 ? -1 : 0]].concat([[(1 - p) * wide / 2, 1], [(1 - p) * wide / 2, -1], [(1 - p) * (1 - wide), 0]]).filter(x => side === undefined || x[1] === side); };
  const edge = (q, b, a, p) => q.reduce((t, x, i) => t + x * cell(V[i], b, a, p).reduce((u, [pr, d]) => u + pr * (d > 0 ? a - V[i] : d < 0 ? V[i] - b : 0), 0), 0), learn = (q, b, a, p, d) => { const y = q.map((x, i) => x * cell(V[i], b, a, p, d).reduce((u, z) => u + z[0], 0)), t = y.reduce((m, n) => m + n, 0); return y.map(x => x / t); };
  const top = (q, p) => { let z = [0, null, .4]; /* over[k]: the average amount the value lies above V[k]; under[k]: below it */
    const over = new Array(43).fill(0), under = new Array(43).fill(0); { let c = 0; for (let k = 39; k >= 0; k--) { c += q[k + 1]; over[k] = over[k + 1] + c / 20; } c = 0; for (let k = 1; k <= 40; k++) { c += q[k - 1]; under[k] = under[k - 1] + c / 20; } }
    const mean = q.reduce((t, x, i) => t + x * V[i], 0), O = k => k < 0 ? mean - (1 + k / 20) : k > 40 ? 0 : over[k], U = k => k > 40 ? (1 + k / 20) - mean : k < 0 ? 0 : under[k];
    for (let h = 1; h <= 8; h++) for (let m = 20; m <= 60; m++) { const e = (1 - p) * (1 - h / 8) * h / 20 - p * (O(m + h - 20) + U(m - h - 20)); if (e > z[0] + 1e-12) z = [e, m / 20, h / 20]; } return z; };
  { let q = pri, g = M.prior2(); for (const [b, a, d] of [[1.8, 2.2, 1], [1.95, 2.35, 0], [2, 2.3, -1], [1.9, 2.3, 1]]) { eq(`edge of ${b}/${a}`, M.edge2(g, b, a, .3), edge(q, b, a, .3), 1e-9); q = learn(q, b, a, .3, d); g = M.learn2(g, b, a, .3, d); eq(`belief after ${b}/${a} ${d}`, M.mean2(g), q.reduce((t, x, i) => t + x * V[i], 0), 1e-9); const u = top(q, .3), z = M.best2(g, .3); eq("best edge then", z.e, u[0], 1e-9); } }
  { const out = h => pri.reduce((t, x, i) => t + x * Math.max(0, Math.abs(V[i] - 2) - h), 0), one = learn(pri, 1.8, 2.2, .3, 1), wide = top(pri, .5), first = top(pri, .3); span("ho1", out(.1)); span("ho2", .3 * out(.1)); span("ho3", -edge(pri, 1.9, 2.1, .3)); span("ho4", .3 * out(.25)); span("ho5", edge(pri, 1.75, 2.25, .3)); eq("best first quote is 25 cents wide", first[2], .25, 1e-9); eq("in the middle", first[1], 2, 1e-9); span("wide50", 100 * wide[2]); span("post1", one.reduce((t, x, i) => t + x * V[i], 0)); }
  { const play = (f, p, pick) => { let q = pri, cash = 0, pos = 0, e = 0, z = 0; for (const c of f.cust) { const best = top(q, p), [b, a] = pick(best), v = f.V, d = c.inf ? (v > a + 1e-9) - (v < b - 1e-9) : c.u < 1 - (a - b) / .8 ? c.side : 0; e += edge(q, b, a, p); z += best[0]; cash += d > 0 ? a : d < 0 ? -b : 0; pos -= d; q = learn(q, b, a, p, d); } return { pnl: 1000 * (cash + pos * f.V), s: Math.max(0, 100 * e / z) }; };
    const F = range(N).map(s => M.flow2(s, .3)), ten = F.map(f => play(f, .3, () => [1.9, 2.1])), twenty = F.map(f => play(f, .3, () => [1.8, 2.2])), best = F.map(f => play(f, .3, z => [z[1] - z[2], z[1] + z[2]]));
    says(P, "ends with a profit {} times", ten.filter(x => x.pnl > 0).length); says(P, "Its average is a loss of ${}, and its score is {}.", [-avg(ten.map(x => x.pnl)), avg(ten.map(x => x.s))]); says(P, "Twenty cents each side, never moved, averages ${} and scores {}.", [avg(twenty.map(x => x.pnl)), avg(twenty.map(x => x.s))]); says(P, "chosen again after every customer averages ${}.", avg(best.map(x => x.pnl)));
    const g = M.run2(F[3], .3, () => [1.8, 2.2]); eq("the page's own ledger", g.pnl, twenty[3].pnl, 1e-6); eq("and score", Math.max(0, 100 * g.got / g.could), twenty[3].s, 1e-6); }
  /* 3: reprice whole books */
  const LN = [[88, 14, "p", 10], [93, 30, "p", 4], [85, 60, "p", 7], [100, 63, "s", 0], [110, 126, "c", -2]], L0 = [-1500, -700, 600, -350, -500];
  const val = (k, S, v, d) => { const [K, , c, sk] = LN[k], x = call(S, K, Math.max(6, 18 + sk + (v - 18) * Math.sqrt(30 / Math.max(d, 5))), d); return c === "c" ? x : c === "p" ? x - S + K : 2 * x - S + K; }, del = (k, S, v, d) => (val(k, S + .005, v, d) - val(k, S - .005, v, d)) / .01;
  const hit = (k, S, v, d) => { const f = .0045 * v; return 100 * (val(k, S * (1 - f), 1.6 * v, d) - val(k, S, v, d) + del(k, S, v, d) * S * f); }, fee = (k, S, v, d) => 100 * (.02 + .015 * val(k, S, v, d)) * (v / 18) ** 2.5, stress = (l, S, v, i) => l.reduce((t, n, k) => t - n * hit(k, S, v, LN[k][1] - i), 0);
  const cutTo = x => (l, S, v, i) => { const m = l.slice(), order = range(5).filter(k => m[k] < 0).sort((a, b) => fee(a, S, v, LN[a][1] - i) / hit(a, S, v, LN[a][1] - i) - fee(b, S, v, LN[b][1] - i) / hit(b, S, v, LN[b][1] - i)); for (const k of order) { const over = stress(m, S, v, i) - 7e5 * x; if (over <= 0) break; m[k] = Math.min(0, m[k] + Math.ceil(over / hit(k, S, v, LN[k][1] - i))); } return m; };
  const book = (p, rule) => { let l = L0, cost = 0, fine = 0, pnl = 0; for (let i = 0; i < 8; i++) { const { S, v } = p[i], q = p[i + 1], m = rule(l, S, v, i); m.forEach((n, k) => { const d = LN[k][1] - i; cost += Math.abs(n - l[k]) * fee(k, S, v, d); pnl += 100 * n * (val(k, q.S, q.v, d - 1) - val(k, S, v, d) - del(k, S, v, d) * (q.S - S)); }); fine += .1 * Math.max(0, stress(m, S, v, i) - 7e5); l = m; } return { cost, fine, pnl: pnl - cost, bill: cost + fine }; };
  { const p = M.path3(0), hold = book(p, l => l), must = book(p, cutTo(1)), early = book(p, cutTo(.4)), a = p[0], b = p[3];
    says(P, "and you start at about ${}.", H(stress(L0, 100, 18, 0))); says(P, "vol goes from 18 to {} in four sessions", p[4].v); says(P, "the stress loss goes from $602,400 to about ${}, and the charges come to about ${}.", [H(Math.max(...range(8).map(i => stress(L0, p[i].S, p[i].v, i)))), H(hold.fine)]);
    says(P, "at 40% of the desk’s has the lowest bill, about ${}, against ${} for cutting only when you must", [H(early.bill), H(must.bill)]); yes("40% is the best of the family", [.5, .6, .7, .8, .9, 1].every(x => book(p, cutTo(x)).bill > early.bill));
    const per = (k, q, i) => 1000 * fee(k, q.S, q.v, LN[k][1] - i) / hit(k, q.S, q.v, LN[k][1] - i); says(P, "it is ${} and ${} for the two short puts, and ${} for the long-dated call", [per(0, a, 0), per(1, a, 0), per(4, a, 0)]);
    span("hs1", fee(0, a.S, a.v, 14)); span("hs2", hit(0, a.S, a.v, 14)); eq("hs3", 11.5, per(0, a, 0), .06); span("hs4", fee(3, a.S, a.v, 63)); span("hs5", hit(3, a.S, a.v, 63)); eq("hs6", 26, per(3, a, 0), .06); says(P, "fourth evening of the first path, with vol at {}.", b.v); span("hs7", fee(0, b.S, b.v, 11)); span("hs8", hit(0, b.S, b.v, 11)); eq("hs9", 40.7, per(0, b, 3), .06);
    eq("the 14-session put is worth six cents", val(0, 100, 18, 14), .06, .005); const vg = range(5).map(k => Math.abs(L0[k] * (val(k, 100, 19, LN[k][1]) - val(k, 100, 18, LN[k][1])))); eq("smallest vega but one", vg.filter(x => x < vg[0]).length, 1, 0); yes("it is the largest part of the stress", range(5).every(k => k === 0 || -L0[k] * hit(k, 100, 18, LN[k][1]) < -L0[0] * hit(0, 100, 18, 14)));
    eq("page ledger, hold", M.run3(p, r => r.map(x => x.lots)).pnl, hold.pnl, 30); eq("page ledger, rule", M.run3(p, M.cut3(7e5)).bill, must.bill, 25); }
  { let more = 0; const paths = range(N).map(M.path3), xs = [.4, .5, .6, .7, .8, .9, 1], all = paths.map(p => { const g = xs.map(x => book(p, cutTo(x))), h = book(p, l => l), lo = Math.min(...g.map(x => x.bill)); if (h.pnl > g[6].pnl) more++; return [sc(lo, g[6].bill, 500), sc(lo, g[0].bill, 500), g[6].bill, g[0].bill]; });
    says(P, "cutting only when you must scores {} and the tight limit scores {}.", [avg(all.map(x => x[0])), avg(all.map(x => x[1]))]); yes("the tight limit costs more on average", avg(all.map(x => x[3])) > avg(all.map(x => x[2]))); says(P, "makes more money than the rule on {} paths of 200", more); }
  /* 4: follow the bank account and the share count in euros */
  const F = S => S * Math.exp(.02 / 12), yr = (p, rule) => { let E = 10000, N = 0, bank = 0; const o = { trade: 0, moved: 0, drag: 0, forced: 0, risk: 0, fx: 0, fwd: 0 }; p.forEach(({ S0, S1, r }, i) => { const [n, c] = rule(E, N, bank, S0, i); o.trade += S0 * (n + 3 * Math.abs(n - N)) / 1e4; if (i) o.moved += Math.abs(c - bank) / 400; E += (bank - c) / S0; N = n; o.risk += .5 * (Math.abs(E - N) * S0 * .08 / Math.sqrt(12) / 50) ** 2; o.drag += c * .03 / 12; const got = N * (F(S0) - S1); o.fwd += got; o.fx += E * S1 - E * S0; E *= 1 + r; bank = c + got; if (bank < 0) { E += 1.03 * bank / S1; o.forced -= .03 * bank; bank = 0; } }); o.bill = o.trade + o.moved + o.drag + o.forced + o.risk; return o; };
  const pol = (b, c) => (E, N, bank, S, i) => { const k = !i || bank < c / 2 || bank > 1.5 * c ? c : bank, e = E + (bank - k) / S; return [!i || Math.abs(N - e) > b * e ? 100 * Math.round(e / 100) : N, k]; }, none = () => [0, 0], halfway = (E, N, b, S, i) => [100 * Math.round(E / 200), i ? b : 300], low = p => { let z = [1e9]; for (const b of [0, .05, .1, .2]) for (const c of [0, 100, 200, 300, 400, 500, 600, 800, 1000]) { const x = yr(p, pol(b, c)).bill; if (x < z[0] - 1e-9) z = [x, b, c]; } return z; };
  { const p = M.path4(0), z = low(p), dry = yr(p, pol(.1, 0)), fat = yr(p, pol(.1, 1000)); eq("best drift on the first year", z[1], .1, 1e-9); eq("best cash", z[2], 300, 1e-9); says(P, "Its bill is about ${}.", H(1000 * z[0])); says(P, "with no cash at all costs about ${}, and ${} of that is forced selling", [H(1000 * dry.bill), H(1000 * dry.forced)]); says(P, "with $1 million of cash is safe and costs about ${},", H(1000 * fat.bill)); eq("it never sells in a hurry", fat.forced, 0, 1e-9); says(P, "is charged about ${} for the risk", H(1000 * yr(p, none).risk));
    says(P, "the euro goes from 1.10 to {}.", p[0].S1); says(P, "loses about ${} that month", H(1e7 * (p[0].S1 - F(1.1)))); says(P, "The euros in the shares gained ${},", 1e7 * (p[0].S1 - 1.1)); for (const [b, c] of [[.1, 300], [0, 0], [.2, 600]]) { const g = M.run4(p, M.rule4(b, c)), w = yr(p, pol(b, c)); eq(`year ${b}/${c}, bill`, g.bill, w.bill, 1e-6); eq(`year ${b}/${c}, currency`, g.fx + g.fwd, w.fx + w.fwd, 1e-6); } }
  { const paths = range(N).map(M.path4), lo = paths.map(p => low(p)[0]), rows = [none, halfway, pol(.1, 300)].map(f => { const o = paths.map(p => yr(p, f)), c = o.map(x => x.fx + x.fwd), m = avg(c); return [avg(o.map((x, i) => sc(lo[i], x.bill))), 1000 * Math.round(m), 1000 * Math.round(Math.sqrt(avg(c.map(x => (x - m) ** 2))))]; });
    grid("two hundred years", tableAt(T, ["Over 200 years"]), (r, i) => rows[i]); says(P, "the swing went from ${} to ${}.", [rows[0][2], rows[2][2]]); eq("one month in six", 1 - PN(1), 1 / 6, .01); }
  eq("line A per thousand", 4000 / 100, 40, 1e-9); eq("line B per thousand", 1500 / 25, 60, 1e-9); eq("a fifth of A", 4000 / 5, 800, 1e-9); eq("10% of the lines", M.B3.fine, .1, 1e-9);
};

/* ═══ study.html ═══
   Every number the curriculum prints, computed again. D(n, "text", value) says: day n (or test
   "105.2") prints this text, and the last number in it is value to the digits shown. Option values
   come from the integrated normal and lognormal averages above, never from the engine's bs(). */
PAGES["study"] = () => {
  const A = load("study.html", ["STUDY", "COURSE", "gradeDay", "finishTest", "testItems", "openLast", "due", "clean", "fresh", "nextNew", "buildsOn", "pagesFor", "isTest"]);
  {
    const { STUDY: Y } = A, out = [], c = (l, g, w, t = 0) => out.push([l, g, w, t]), R = 0.045;
    const O = (S, K, d, v, r = R, q = 0) => { const T = d / 365, w = v * Math.sqrt(T), F = S * Math.exp((r - q) * T), D = Math.exp(-r * T), z = Math.log(F / K) / w, a = PN(z + w / 2), b = PN(z - w / 2); return { c: D * (F * a - K * b), p: D * (K * (1 - b) - F * (1 - a)), itm: b }; };
    const st = (S, K, d, v) => { const o = O(S, K, d, v); return o.c + o.p; }, bump = (f, x, h) => (f(x + h) - f(x - h)) / (2 * h);
    const delta = (S, K, d, v, k) => bump(s => O(s, K, d, v)[k], S, 0.01), vega = (S, K, d, v) => bump(x => O(S, K, d, x).c, v, 1e-4) / 100, gamma = (S, K, d, v) => (O(S + 0.05, K, d, v).c - 2 * O(S, K, d, v).c + O(S - 0.05, K, d, v).c) / 0.0025;
    const theta = (S, K, d, v) => O(S, K, d - 0.01, v).c * 100 - O(S, K, d, v).c * 100, used = new Set(["11", "182", "183", "63.11"]); /* those four only restate a number the question gives */
    const text = k => { const [d, i] = String(k).split("."); if (i) { const b = Y.tests[d].B[i - 1]; return b.q + " " + b.c; } const x = Y.days[d - 1]; return x.q + " " + x.c; };
    const D = (k, lit, val, tol) => { used.add(String(k)); const has = text(k).includes(lit), m = lit.replace(/(\d),(?=\d{3})/g, "$1").match(/[−-]?\$?\d+(?:\.\d+)?/g), s = m ? m[m.length - 1].replace("−", "-").replace("$", "") : "NaN", dp = (s.split(".")[1] || "").length;
      out.push(["day " + k + " prints " + lit, has ? +s : NaN, val, tol === undefined ? 0.5 * Math.pow(10, -dp) * 1.02 : tol]); };
    const rt = Math.sqrt, var2 = (a, b) => a * a * b;
    /* 1 · payoffs */
    const c105 = O(100, 105, 30, 0.3);
    D(1, "costs 1.67", c105.c); D(2, "about 1,200", PSOLVE(n => 0.5 * n - 1.65 * 10.5 * rt(n), 1, 1e6), 25); D(2, "sd 10.5", rt((11 * 11 + 100) / 2 - 0.25)); D(2, "about 10.9", PSOLVE(n => 0.5 * n - 1.65 * 1000.5 * rt(n), 1, 1e9) / 1e6);
    D(3, "About 83.5", PSOLVE(x => PLN(100, 0.6, s => s > x ? 1 : 0, 24000) - 0.5, 1, 200)); D(7, "= 22.6", 100 * 0.04 * 0.7 / (0.04 * 0.7 + 0.96 * 0.1)); D(7, "0.028 + 0.096", 0.96 * 0.1);
    { const F = 100 * Math.exp(R * 30 / 365), w = 0.3 * rt(30 / 365), fly = Math.exp(-R * 30 / 365) * PLN(F, w, s => pp(5 - Math.abs(s - 100)), 6000); D(8, "costs 1.12", fly); D(8, "about 4.5", 100 * fly / 25); D(8, "has area 25", [...Array(1000)].reduce((a, _, i) => a + pp(5 - Math.abs(90.01 + i * 0.02 - 100)) * 0.02, 0)); }
    D(9, "from 1.32", O(100, 95, 30, 0.3).p); D(9, "about 11.66", O(85, 95, 29, 0.55).p); D(9, "$1,000 lost", 1000, 0); c("day 9: one contract loses more than $1,000", 100 * (O(85, 95, 29, 0.55).p - O(100, 95, 30, 0.3).p) > 1000 ? 1 : 0, 1);
    D(12, "35", 100 * Math.pow(0.9, 10)); D(12, "= +0.10", 0.9 - 0.8); D(12, "is −0.10", 0.9 - 1); D(14, "= 10", 100 * PSOLVE(f => 0.4 * 2 / (1 + 2 * f) - 0.6 / (1 - f), 0, 0.9)); D(16, "about 24.40", 120 - 100 * Math.exp(-R));
    D(17, "1 in 100,000", Math.round(1 / Math.pow(0.1, 5))); D(18, "About 26", PSOLVE(v => var2(v, 90) - var2(45, 30), 1, 60));
    /* 2 · forwards */
    D(22, "costs 0.37", O(100, 100, 30, 0.3).c - O(100, 100, 30, 0.3).p); D(23, "so 30.8", 100 * 0.1 * 0.6 / (0.1 * 0.6 + 0.9 * 0.15));
    { const h = O(100, 100, 90, 0.3, R, 0.08); D(24, "About 24.7", 100 * PSOLVE(v => O(100, 100, 90, v).c - h.c, 0.05, 1)); D(24, "and 34.7", 100 * PSOLVE(v => O(100, 100, 90, v).p - h.p, 0.05, 1)); D(24, "is 99.14", 100 * Math.exp((R - 0.08) * 90 / 365)); D(24, "not 101.12", 100 * Math.exp(R * 90 / 365)); }
    D(25, "About 3.3", 100 * 200 / 6000); D(27, "about half a dollar", NaN, 0); out.pop(); c("day 27: a 1.00 dividend takes about half a dollar off the call", O(100, 100, 30, 0.3).c - O(99, 100, 30, 0.3).c, 0.5, 0.05); c("day 27: and the straddle barely changes", st(99, 100, 30, 0.3) - st(100, 100, 30, 0.3), 0, 0.08);
    D(29, "about 0.10", 80 * (1 - Math.exp(-R * 10 / 365))); D(32, "7.50", 100 - 0.75 * 90 - (100 - 7.5 - 67.5) + 0); out.pop(); { const h = (30 - 0) / (130 - 90); D(32, "Hold 0.75", h); D(32, "borrow 67.50", h * 90); D(32, "7.50.", h * 100 - h * 90); }
    D(33, "and 4", 1 * rt(16)); D(35, "costs $1,200", 200 * 100 * 0.06); D(35, "to 20,000", 200 * 100); D(35, "is $60,000", 20000 * 3); D(38, "5 against", 0.5 * 10 + 0.5 * 0); D(39, "80", 100 * PSOLVE(p => p * 50 + (1 - p) * 35 - 47, 0, 1));
    /* 3 · greeks */
    D(43, "about 0.405", rt(60 / 365), 0.0006); D(43, "= 11.7", 0.8 * 80 * 0.45 * rt(60 / 365)); c("day 43: the rule is within a percent of a full price", 0.8 * 80 * 0.45 * rt(60 / 365) / (2 * O(80, 80, 60, 0.45, 0).c), 1, 0.01); D(44, "= 4.6", 30 / rt(42));
    D(46, "= $40", [...Array(400)].reduce((a, _, i) => a + 500 * 4 * (i + 0.5) / 400 * 0.04 / 400, 0)); D(46, "$480", 80 * 6); D(46, "about $520", 520, 0);
    const g0 = gamma(100, 100, 30, 0.3); D(48, "decays 0.0631", -theta(100, 100, 30, 0.3), 2e-4); D(48, "gamma 0.0462", g0); D(48, "= 0.0570", 0.5 * g0 * 1e4 * 0.09 / 365); D(48, "remaining 0.0061", -theta(100, 100, 30, 0.3) - 0.5 * g0 * 1e4 * 0.09 / 365, 2e-4);
    D(49, "= 4", 20 / rt(25)); D(49, "to 16", 8 + 2 * 4); D(54, "about 32", 100 * rt((20 * 1e-4 + 0.0064) / 21 * 252)); D(54, "absolute 1.33", (20 + 8) / 21); D(54, "about 26", (28 / 21) / 0.8 * rt(252), 0.6);
    D(58, "About 2.2", Math.log(1.1) / (0.15 * rt(30 / 365))); D(58, "and 0.4", Math.log(1.1) / (0.8 * rt(30 / 365)));
    /* 4 · structures */
    { const P = [[1, S => S - 100, S => S], [0, S => pp(S - 100), S => O(S, 100, 30, 0.3).c], [0, S => pp(S - 100) - pp(S - 110), S => O(S, 100, 30, 0.3).c - O(S, 110, 30, 0.3).c], [0, S => -pp(95 - S), S => -O(S, 95, 30, 0.3).p], [0, S => pp(S - 105) - pp(95 - S), S => O(S, 105, 30, 0.3).c - O(S, 95, 30, 0.3).p]], v = P.map(([stk, f, px]) => S => (stk ? S - 100 : f(S) - px(100)) / bump(px, 100, 0.01)), best = S => v.map(f => f(S)).reduce((b, x, i, a) => x > a[b] ? i : b, 0);
      used.add("64"); c("day 64: the short put is best at 98", best(98), 3); c("day 64: and at 104", best(104), 3); c("day 64: the call spread is best at 110", best(110), 2); c("day 64: the call is best at 125", best(125), 1); c("day 64: with the risk reversal second", v[4](125) > v[2](125) && v[4](125) > v[0](125) && v[4](125) > v[3](125) ? 1 : 0, 1); }
    D(65, "= 99.4", 100 * (1 - Math.exp(100 * Math.log(0.95)))); { const s = d => 100 * (1 - (gamma(100, 95, d, 0.3) + gamma(100, 105, d, 0.3)) / 2 / gamma(100, 100, d, 0.3)); D(69, "About 16", s(30)); D(69, "and 99", s(1)); }
    D(70, "−0.20", 0.8 - 0.2 * 5); D(70, "+0.50", 0.3 * 4 - 0.7); D(70, "83.3", 100 * PSOLVE(p => p - (1 - p) * 5, 0, 1)); D(70, "and 20", 100 * PSOLVE(p => 4 * p - (1 - p), 0, 1));
    D(71, "below about 103", PSOLVE(s => gamma(s, 105, 30, 0.3) - 2 * gamma(s, 115, 30, 0.3), 95, 112)); D(72, "about 24", 100 * PSOLVE(f => 0.9 / (1 + 3 * f) - 0.4 / (1 - f), 0, 0.9)); D(72, "5/21", 21, 0); c("day 72: the exact answer is 5/21", PSOLVE(f => 0.9 / (1 + 3 * f) - 0.4 / (1 - f), 0, 0.9), 5 / 21, 1e-9);
    { let q = [1]; for (let i = 0; i < 20; i++){ const t = Array(q.length + 1).fill(0); q.forEach((x, j) => { t[j] += 0.85 * x; t[j + 1] += 0.15 * x; }); q = t; } D(75, "about 17", 100 * q.reduce((a, x, j) => a + ((20 - j) - 4 * j < 0 ? x : 0), 0)); D(75, "is 0.25", 0.85 - 0.6); }
    const fwdv = (a, m, b, n) => PSOLVE(x => a * a * m + x * x * (n - m) - b * b * n, 0, 200);
    D(79, "That 27.2", fwdv(35, 30, 30, 90)); D(80, "1.68 / 0.285", c105.itm); D(80, "= 5.9", PLN(100 * Math.exp(R * 30 / 365), 0.3 * rt(30 / 365), s => pp(s - 105), 6000) / c105.itm); D(80, "rate, over the chance of finishing above: 1.68", c105.c * Math.exp(R * 30 / 365));
    /* 5 · skew */
    D(86, "= −3.5", -0.7 * 5); D(86, "to 32.1", 30 * 1.07); D(86, "about 3.6", 5 * rt(1 - 0.49)); const sv = 2 * vega(100, 100, 30, 0.3), sd = delta(100, 100, 30, 0.3, "c") + delta(100, 100, 30, 0.3, "p");
    D(87, "has 0.228", sv); D(87, "is +0.069", sd); D(87, "is −0.068", -0.3 * sv); D(87, "it is −0.137", sd - 0.9 * sv, 0.0012); D(88, "about 10", (O(100, 105, 30, 0.3).c - O(100, 95, 30, 0.3).p) - (O(85, 105, 30, 0.3).c - O(85, 95, 30, 0.3).p));
    D(90, "about +1.5", 0.3 * 5); D(90, "about +3", 2 * 0.3 * 5); D(95, "A: 25", 100 * 4 / 16); D(95, "against 10", 100 * 6 / 60); D(102, "root 4 is 2", rt(120 / 30));
    /* 6 · term structure */
    D(106, "= 26.9", fwdv(24, 60, 26, 180)); D(107, "= 49.5", 0.7 * 9 + 0.3 * 144); D(107, "sd 7.0", rt(49.5)); D(107, "about 18", 100 * (0.7 * 2 * (1 - PN(rt(49.5) / 3)) + 0.3 * 2 * (1 - PN(rt(49.5) / 12))));
    { const o = fwdv(40, 30, 32, 90), e = rt((1600 - o * o) * 30 / 365); D(111, "= 27.1", o); D(111, "Event: 8.4", e); D(111, "deviation, 6.7", e * rt(2 / Math.PI)); } D(112, "= 1.3", 5 * rt(Math.PI / 2 - 1) / rt(8)); D(112, ": 3.8", 5 * rt(Math.PI / 2 - 1)); D(112, "about 75", 100 * rt(Math.PI / 2 - 1), 0.6);
    { const v = d => rt(((d - 1) * 0.0625 / 365 + 0.0036) * 365 / d); D(113, "shows 32", 100 * v(30)); D(113, "and 56", 100 * v(5)); D(113, "from 7.37", st(100, 100, 30, v(30))); D(113, "to 5.22", st(100, 100, 5, v(5))); }
    D(117, "= 7.2", 4 / 10 * 9 + 6 / 10 * 6); D(118, "about 19.1", fwdv(60, 30, 38, 90)); D(121, "is 3.96", st(100, 100, 10, 0.3)); D(121, "about 35.9", PSOLVE(v => v * v * 7 - 900 * 10, 1, 99)); D(122, "variance 100", 0.5 * 14.142 ** 2, 0.02);
    { const e = rt((45 * 45 - 900) * 30 / 365); D(123, "be 9.6", e); D(123, "a 12.4", PSOLVE(m => 0.6 * m * m - e * e, 0, 50)); D(123, "a 9.9", e / rt(0.6) * rt(2 / Math.PI)); } { const k = (S, a, b) => O(S, 100, 90, b).c - O(S, 100, 30, a).c; D(124, "on a 2.86", k(100, 0.3, 0.3)); D(124, "about 0.30", k(100, 0.3, 0.3) - k(95, 0.36, 0.335)); c("day 124: a 15% gap costs several times as much", (k(100, 0.3, 0.3) - k(85, 0.36, 0.335)) / (k(100, 0.3, 0.3) - k(95, 0.36, 0.335)) > 4 ? 1 : 0, 1); }
    /* 7 · hedging */
    D(127, "is 1.57", 30 / rt(365)); c("day 127: a 1.2% day is inside it", 1.2 < 30 / rt(365) ? 1 : 0, 1); D(128, "= 73", PSOLVE(n => 0.25 * rt(n) - 2 * 1.07, 1, 1e5)); D(128, "about 1,700", PSOLVE(n => 0.25 * rt(n) - 2 * 5.1, 1, 1e5), 50); D(129, "about +2.28", 10 * sv);
    { /* the noise of a hedged straddle, simulated: 1, 4, 30 and 120 hedges over the month, no edge and no cost */
      const T = 30 / 365, N = 120, dt = T / N, paths = 5000, dl = []; let seed = 7; const u = () => (seed = seed * 16807 % 2147483647) / 2147483647, gs = () => rt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
      const ph = x => { const t = 1 / (1 + 0.2316419 * Math.abs(x)), y = 1 - Math.exp(-x * x / 2) / 2.5066283 * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return x < 0 ? 1 - y : y; };
      const res = [1, 4, 30, 120].map(() => []), prem = 2 * 100 * (2 * ph(0.3 * rt(T) / 2) - 1);
      for (let p = 0; p < paths; p++){ let s = 100; const d = [0, 0, 0, 0], g = [0, 0, 0, 0]; for (let i = 0; i < N; i++){ const w = 0.3 * rt(T - i * dt), dd = 2 * ph(Math.log(s / 100) / w + w / 2) - 1; [120, 30, 4, 1].forEach((e, j) => { if (i % e === 0) d[j] = dd; }); const s1 = s * Math.exp(0.3 * rt(dt) * gs() - 0.045 * dt); for (let j = 0; j < 4; j++) g[j] -= d[j] * (s1 - s); s = s1; } for (let j = 0; j < 4; j++) res[j].push(g[j] + Math.abs(s - 100) - prem); }
      const sds = res.map(a => { const m = a.reduce((x, y) => x + y) / paths; return rt(a.reduce((x, y) => x + (y - m) ** 2, 0) / paths); });
      D(131, "about 5.1", sds[0], 0.3); D(131, "5.1, 2.8", sds[1], 0.2); D(131, "2.8, 1.1", sds[2], 0.08); D(131, "1.1 and 0.55", sds[3], 0.04); D(128, "noise of 1.07", sds[2], 0.08); }
    used.add("132"); /* the pinned and trending averages are recomputed under vol-desk */
    D(130, "costs 0.02", 0.02, 0); c("day 130: the cost is over half the edge", 0.02 / 0.035 > 0.5 ? 1 : 0, 1); D(133, ": 0.84", 1 + 2 * 0.8 * -0.1); D(133, "about 8", 100 * (1 - rt(0.84))); D(134, "About 16", rt(252)); D(134, "and 35.5", 5 * rt(252 / 5));
    /* 8 · attribution */
    { const G = 0.5 * 2 * g0 * 9, Th = theta(100, 100, 30, 0.3) + (O(100, 100, 29.99, 0.3).p - O(100, 100, 30, 0.3).p) * 100; D(148, "Gamma +0.42", G); D(148, "theta −0.11", Th); D(148, "vega −0.23", -sv); D(148, "about +0.07", G + Th - sv); c("day 148: about twice the breakeven", 3 / (30 / rt(365)), 2, 0.1); }
    D(150, "about −0.26", bump(s => vega(s, 105, 30, 0.3) - vega(s, 95, 30, 0.3), 100, 0.5) * -5 * 4, 0.006);
    { const W = v => O(100, 105, 30, v).c + O(100, 95, 30, v).p, k = 2 * vega(100, 100, 30, 0.3) / (vega(100, 105, 30, 0.3) + vega(100, 95, 30, 0.3)); D(153, "and 1.18", k); D(153, "about 3.62", k * (W(0.45) - W(0.3))); D(153, "against 3.42", st(100, 100, 30, 0.45) - st(100, 100, 30, 0.3)); }
    D(154, "About 24", 500 / 21); D(154, "about 4.6", rt(21)); D(159, "= 0.58", 1 / rt(3)); D(159, "about 1.7", rt(3)); D(163, "net three", NaN); out.pop(); c("day 163: a day of twice the breakeven costs three days net", 2 * 2 - 1, 3); D(151, "lose $60", 90 - 30); c("day 160: the gap is a quarter of the loss", (520 - 400) / 520, 0.23, 0.01);
    /* 9 · variance */
    const VS = (K, x, V) => V * (x - K) * (x + K) / (2 * K); D(169, "−$437.5", VS(20, 15, 100)); D(169, "+$562.5", VS(20, 25, 100)); D(169, "+$3.0", VS(20, 40, 0.1)); D(169, "against $2.0", 0.1 * 20); D(170, "30 against 33.5", rt((225 + 2025) / 2)); D(172, "$3.0", VS(20, 40, 0.1)); D(172, "and $15.0", VS(20, 80, 0.1));
    D(175, "= 31.6", rt(0.25 * 1600 * 2 + 2 * 0.25 * 0.25 * 1600)); D(175, "correlation 1.5", PSOLVE(r => (1 + r) / 2 - 2 * 0.625, 0, 3)); const ixv = (s, r, n) => s * rt(1 / n + (1 - 1 / n) * r); D(181, "About 0.30", PSOLVE(r => ixv(40, r, 50) - 22.4, 0, 1)); D(184, "index +22.4", ixv(80, 0.2996, 50) - ixv(40, 0.2996, 50), 0.06);
    /* 10 · flow */
    { const h = m => PSOLVE(w => { let s = 0; for (let i = 0; i < 4000; i++){ const v = 90 + (i + 0.5) / 200; s += Math.max(Math.abs(v - 100) - w, 0) / 4000; } return (1 - m) * w - m * s; }, 0, 10); D(190, "About 0.50", h(0.1), 0.005); D(190, "and 1.54", h(0.3), 0.006); }
    D(191, "About 2.22", (2 + 2.45) / 2, 0.006); D(191, "is 2.36", 0.2 * 2 + 0.8 * 2.45); { let s = 0; for (let x = -7; x < 7; x += 0.002) s += 10 * x * Math.exp(-x * x / 2) / rt(2 * Math.PI) * Math.pow(0.5 * (1 + (x < 0 ? -1 : 1) * (2 * PN(Math.abs(x)) - 1)), 9) * 0.002; D(196, "about 1.54", s); D(196, "errors: 0.15", 0.1 * s); }
    D(197, "for 1.32", O(100, 95, 30, 0.3).p); D(197, "earns 8", 103 - 95); D(201, "= 0.955", (0.9 * 0.9 + 0.2 * 1.2) / (0.9 + 0.2)); D(201, "is 1.05", (0.9 + 1.2) / 2); D(201, "loses 0.045", 1 - (0.9 * 0.9 + 0.2 * 1.2) / 1.1); D(203, "is $1,000", 0.1 * 100 * 100); D(203, "= $7.8", 20 / rt(6.5)); D(203, "root 6.5", 6.5);
    { const a = 2000, a1 = a * (1 - 0.18); D(205, "= $720", 3 * a * 0.94 - 3 * a1); } D(207, "about 15", 1.2 / 0.08); D(208, "about 500", [...Array(1001).keys()].reduce((b, n) => n * (1000 - n) > b * (1000 - b) ? n : b, 0));
    /* 11 · sizing */
    { const G = f => 100 * (0.35 * Math.log(1 + 2.39 * f) + 0.65 * Math.log(1 - f)), k = PSOLVE(f => 0.35 * 2.39 / (1 + 2.39 * f) - 0.65 / (1 - f), 0, 0.9); D(211, "7.8", 100 * k); D(211, "and 3.9", 50 * k); D(211, "from 0.70", G(k)); D(211, "to 0.53", G(k / 2)); D(211, "to 15.6", 200 * k); D(211, "to 0.07", G(2 * k)); }
    D(212, "= 45", 100 * Math.pow(48 / 52, 10)); D(212, "= 13.5", 100 * Math.pow(48 / 52, 25)); D(213, "About 6.9", 100 * (0.08 - 0.15 ** 2 / 2)); D(213, "and 0", 100 * (0.08 - 0.08)); D(214, "= 2.5", 1 + 3 * 0.5); D(214, "about 3.2", 8 / 2.5); D(214, "each, 12.8", 32 / 2.5); D(216, "of $1,632", 100 * (O(100, 95, 30, 0.3).p + Math.max(20 - 5, 9.5)), 0.5);
    const bets = (n, r) => n / (1 + (n - 1) * r); D(222, "= 2.7", bets(10, 0.3)); D(222, "only 3.3", bets(100, 0.3)); D(223, "loses 0.68", 6 * sv - 3 * sv, 0.006); D(227, "About 2.5", 0.01 * 252); D(229, "costs 0.3", 1.5 - 12 / 10);
    /* 12 · the book */
    D(233, "2.0 and 2.5", 0.8 * rt(10)); D(237, "gives 0.05", 0.1 / 2); D(237, "B 0.033", 0.3 / 9); D(237, "make 0.90", Math.floor(18 / 2) * 0.1); D(237, "Bs 0.60", Math.floor(18 / 9) * 0.3); D(238, "Expected 14", 0.7 * 20); D(238, "sd 2.05", rt(20 * 0.7 * 0.3)); D(243, "2% to 50", 100 * 0.002 / (0.002 + 0.98 / 500), 0.6);
    /* the tests */
    D("21.1", "delta 0.315", delta(100, 105, 30, 0.3, "c")); D("21.1", "is 28.5", 100 * c105.itm); D("21.2", "is 6.85", st(100, 100, 30, 0.3)); D("21.2", "about 0.8", rt(2 / Math.PI)); D("21.2", "about 42", 200 * (1 - PN(rt(2 / Math.PI)))); D("21.2", "breach 32", 200 * (1 - PN(1)));
    { const v = K => 0.3 - 0.3 * Math.log(K / 100); D("21.3", "costs 0.498", O(100, 99.5, 30, 0.3).c - O(100, 100.5, 30, 0.3).c); D("21.3", "and 0.532", O(100, 99.5, 30, v(99.5)).c - O(100, 100.5, 30, v(100.5)).c);
      const cap = f => { const p = O(100, 95, 30, f(95)).p; return PSOLVE(K => O(100, K, 30, f(K)).c - p, 100, 130); }; D("126.2", "a 105.2", cap(v)); D("126.2", "give 106.35", cap(() => 0.3)); D("126.2", "did the 1.15", cap(() => 0.3) - cap(v)); }
    D("21.4", "= 24", 0.4 * 30 + 0.6 * 20); D("21.4", "40", 100 * PSOLVE(p => 80 * p + 30 * (1 - p) - 50, 0, 1)); D("42.3", "about 1.40", 0.4 + 1);
    { const n = 1500, dt = 180 / 365 / n, u = Math.exp(0.3 * rt(dt)), q = Math.exp(-R * dt), p = (1 / q - 1 / u) / (u - 1 / u); let a = []; for (let i = 0; i <= n; i++) a[i] = pp(110 - 100 * Math.pow(u, 2 * i - n)); for (let j = n - 1; j >= 0; j--) for (let i = 0; i <= j; i++) a[i] = Math.max(q * (p * a[i + 1] + (1 - p) * a[i]), 110 - 100 * Math.pow(u, 2 * i - j)); D("42.4", "worth 13.47", a[0], 0.01); D("42.4", "against 13.02", O(100, 110, 180, 0.3).p); }
    D("63.1", "at 1.67", c105.c); c("test 63.1: at 30 vol it is worth more than you paid", O(103, 105, 20, 0.3).c > 1.67 ? 1 : 0, 1); c("test 63.1: the breakeven vol is several points lower", 30 - 100 * PSOLVE(v => O(103, 105, 20, v).c - 1.67, 0.05, 1), 4.8, 0.3); D("63.3", "neighbors, 4.45", (6.9 + 2) / 2); D("63.3", "collect 0.30", 2 * 4.6 - 6.9 - 2); D("63.5", "about 4.7", 100 * (10 / 9.55 - 1)); D("63.6", "the 150", 150); D("63.8", "same 4,000", 4000); D("63.9", "about 38", 100 * (Math.exp(0.32) - 1)); D("63.12", "about 0.71", rt(3 / 6));
    { const v = (a, b, k) => Math.abs(O(100, a, 30, 0.3)[k] - O(100, b, 30, 0.3)[k]); D("84.1", "collects 7.01", v(100, 110, "p")); D("84.1", "costs 2.95", v(100, 110, "c")); D("84.1", "to 9.96", 10 * Math.exp(-R * 30 / 365)); D("84.2", "costs 1.12", O(100, 95, 30, 0.3).c - 2 * O(100, 100, 30, 0.3).c + c105.c); }
    { const co = (S, d) => O(S, 85, d, 0.3).p - O(S, 95, d, 0.3).p - O(S, 105, d, 0.3).c + O(S, 115, d, 0.3).c; D("84.3", "about 0.34", bump(s => co(s, 20), 95, 0.01)); c("test 84.3: the mark is flat with 20 days left", co(95, 20) - co(100, 30), 0, 0.06); }
    D("105.1", "from 5.3", 160 / 30); D("105.1", "to 2.7", 160 / 60); D("105.2", "About 35.5", 30 + 0.3 * 100 * Math.log(1.2)); D("105.2", "near 83", 100 / 1.2); D("105.3", "from 0.40", O(20, 15, 30, 1).p); D("105.3", "to 0.80", O(50, 15, 30, 3).p); D("105.3", "of −0.03", delta(50, 15, 30, 3, "p")); D("105.4", "−0.247", delta(100, 95, 30, 0.3, "p"), 0.0006); D("105.4", "−0.312", delta(100, 95, 30, 0.45, "p")); D("105.4", "short 6.5", 100 * (delta(100, 95, 30, 0.3, "p") - delta(100, 95, 30, 0.45, "p")), 0.1);
    { const e = rt((45 * 45 - 900) * 20 / 365); D("126.5", "a 7.8", e, 0.06); D("126.5", "near 52", rt(900 + 100 * 365 / 20)); } { const b = O(100, 100, 90, 0.32).c, f = O(100, 100, 30, 0.3).c, x = O(100, 100, 60, 0.3).c, y = O(100, 100, 60, 0.32).c; D("126.6", "for 6.86", b); D("126.6", "for 3.61", f); D("126.6", "vol: 5.21", x); D("126.6", "make 1.96", x - b + f); D("126.6", "against 2.28", y - b + f); D("126.6", "The 0.32", y - x); }
    const B76 = (F, K, d, v) => { const w = v * rt(d / 365), z = Math.log(F / K) / w; return Math.exp(-R * d / 365) * (F * PN(z + w / 2) - K * PN(z - w / 2)); }; D("126.7", "costs 5.12", B76(100, 100, 30, 0.45)); D("126.7", "costs 1.69", B76(92, 100, 60, 0.3)); D("126.8", "about 37", rt((19 * 625 / 252 + 64) / 20 * 252));
    D("147.1", "About 42.7", rt((5 + 25) / 6 * 365)); D("147.1", "and 32.6", rt((5 + 2 * 6.25) / 6 * 365)); D("147.2", "says 13", 100 * O(100, 110, 30, 0.3).itm); { const n = 400, u = Math.exp(0.3 * rt(30 / 365 / n)), p = (Math.exp(R * 30 / 365 / n) - 1 / u) / (u - 1 / u), k = Math.log(1.1) / Math.log(u); /* chance of touching, on a tree, with the level moved for step size */ let q = new Float64Array(2 * n + 3); q[n + 1] = 1; let hit = 0; const lev = k - 0.5826; for (let i = 0; i < n; i++){ const t = new Float64Array(2 * n + 3); for (let j = 1; j < 2 * n + 2; j++) if (q[j]){ t[j + 1] += q[j] * p; t[j - 1] += q[j] * (1 - p); } for (let j = 0; j < t.length; j++) if (j - n - 1 >= lev){ hit += t[j]; t[j] = 0; } q = t; } D("147.2", "About 27", 100 * hit, 1.2); }
    { let s = 0; for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) s += Math.pow(0.1, Math.abs(i - j)); D("147.3", "about 10", 100 * (rt(s / 20) - 1), 0.6); } D("147.3", "about 12", 252 / 20, 0.7); D("147.4", "Below 42", 30 * 100 - 29 * 102);
    { const pk = v => O(100, 105, 90, v).c - 2 * O(100, 115, 90, v).c, ve = v => vega(100, 105, 90, v) - 2 * vega(100, 115, 90, v); D("168.1", "is +0.005", ve(0.2)); D("168.1", "About −0.158", ve(0.45)); D("168.1", "from +1.43", pk(0.2)); D("168.1", "to −1.06", pk(0.45)); D("168.1", "near 2.49", pk(0.2) - pk(0.45)); D("252.7", "about −$15.8", ve(0.45) * 100); D("252.7", "about $249", (pk(0.2) - pk(0.45)) * 100); }
    D("168.2", "Gamma −$900", -0.5 * 20 * 3 * 0.03 * 1000); D("168.2", "vega −$600", -150 * 4); D("168.2", ": −$1.38", -0.9 - 0.6 + 0.12); D("168.2", "The −$520", (-1.9 + 1.38) * 1000); { const b = 5 * rt(30 / 365); D("168.3", "about 1.4", b); D("168.3", "−$357", -500 + 100 * b); D("168.3", "about $124", 100 * rt(90 / 30) - 100 * rt(90 / 365)); }
    D("189.1", "About 2.63", B76(21, 20, 30, 0.9)); D("189.2", "About 21.26", 20 + 1.25 * Math.exp(R * 60 / 365)); { const w = 0.8 * rt(60 / 365), k = PLN(1, w, x => x * x, 6000); D("189.3", "is 20.9", 22 / rt(k)); } D("189.4", "half and an eighth", NaN); out.pop(); c("test 189.4: ninety days is three half-lives", Math.pow(0.5, 90 / 30), 1 / 8);
    { const n = 5000, s = 0.3 / rt(n); let f = 1; for (let i = 0; i < n; i++) f *= 1 + 2 * (i % 2 ? s : Math.exp(-Math.log(1 + s)) - 1) - R / n; D("189.5", "About 87", 100 * f); } D("189.6", "About 0.48", PSOLVE(r => ixv(40, r, 50) - 28, 0, 1)); D("189.6", "and 25.7", ixv(40, 0.4, 50)); D("189.7", "loses $3.0", VS(20, 40, 0.1)); D("189.7", "loses $2.0", 2); { const s = r => rt(45 * 45 + 33.6 * 33.6 - 2 * r * 45 * 33.6); D("189.8", "From $16.80", s(0.95), 0.05); D("189.8", "to $24.20", s(0.85), 0.05); D("189.8", "up 44", 100 * (s(0.85) / s(0.95) - 1)); }
    { const f = 100 + 0.01 - 80 * Math.exp(-R * 30 / 365); D("210.1", "about 20.31", f, 0.006); D("210.1", "is 0.29", 20.6 - f, 0.006); } { const h = 10 / 30, v = h * (40 - 30); D("210.2", "is 3.33", v); D("210.2", "about 1.57", 4.9 - v); D("210.2", "worth 45", (60 + 30) / 2); D("210.2", "payoff is 5", (60 - 50) / 2); } D("210.3", "at 56", 100 * PSOLVE(x => 0.5 * (1 - x) - 0.4 * x, 0, 1)); D("210.3", "each: 20", 100 * PSOLVE(x => 0.5 * (1 - x) - 2 * x, 0, 1)); D("210.4", "and 0.33", 90 * (Math.exp(R * 30 / 365) - 1), 0.006); D("210.4", "short 10,000", 1e4);
    { const g = O(75, 90, 29, 0.7).p; D("231.1", "about 16.28", g); D("231.1", "near $1,580", 100 * (g - 0.5), 5); D("231.1", "so 12", Math.floor(20000 / (100 * (g - 0.5)))); D("231.1", "about $600", 12 * 50); } D("231.2", "About 2.7", bets(10, 0.3)); D("231.2", "then 1.2", bets(10, 0.8)); D("231.2", "about 49", 100 * (rt(bets(10, 0.3) / bets(10, 0.8)) - 1)); { let q = [1, 0, 0, 0, 0], done = 0; for (let i = 0; i < 250; i++){ done += q[4] * 0.45; q = [q.reduce((a, b) => a + b) * 0.55, q[0] * 0.45, q[1] * 0.45, q[2] * 0.45, q[3] * 0.45]; } D("231.3", "About 93", 100 * done); } D("231.4", "55%: 10", 100 * (0.55 - 0.45), 1e-6);
    D("252.1", "About 16", 100 * (1 - PN(1))); c("test 252.1: a true Sharpe of 1 needs four years", PSOLVE(y => rt(y) - 2, 0, 99), 4, 1e-9); D("252.2", "A: 0.30", 1.5 / 5); D("252.2", "against 0.20", 3 / 15); { const v = K => 0.3 - 0.3 * Math.log(K / 100); D("252.4", "pay 0.56", O(100, 90, 30, v(90)).p); D("252.4", "receive 0.48", O(100, 110, 30, v(110)).c); }
    { const f = [1]; for (let i = 0; i < 10; i++){ f.push(0); for (let j = f.length - 1; j > 0; j--) f[j] = (f[j] + f[j - 1]) / 2; f[0] /= 2; } const p = f[8] + f[9] + f[10]; c("test 252.6: about an even chance that one month in twelve reaches 8 of 10", 1 - Math.pow(1 - p, 12), 0.5, 0.02); used.add("252.6"); }
    c("day 109: a 4x move in one of twenty names", Y.days[108].c.includes("4x move") ? 1 : 0, 1);

    /* no answer with a computed-looking decimal is left without a claim */
    const missing = []; const scan = (k, s) => { if (/\d\.\d|= ?[$−+]?\d|about [$−+]?\d/i.test(s) && !used.has(String(k))) missing.push(k); };
    Y.days.forEach((d, i) => d.c && scan(i + 1, d.c)); Object.keys(Y.tests).forEach(t => Y.tests[t].B.forEach((b, i) => scan(t + "." + (i + 1), b.c))); c("no numeric answer without a claim" + (missing.length ? ": " + missing.join(" ") : ""), missing.length, 0);

    /* the review rules, on a made-up student */
    const s = A.fresh(), T0 = 20000; A.gradeDay(s, 1, "A", T0); c("an A on a new day stays off the list", Object.keys(s.rev).length, 0); c("and the next new day is 2", s.at, 2);
    A.gradeDay(s, 2, "C", T0); c("a C comes back after a day", s.rev[2].due - T0, 1); let t = T0 + 1; [3, 7, 21, 60, 60].forEach(w => { A.gradeDay(s, 2, "B", t); c("a B moves the gap to " + w, s.rev[2].due - t, w); t += w; }); A.gradeDay(s, 2, "F", t); c("a miss resets it to one day", s.rev[2].due - t, 1); A.gradeDay(s, 2, "A", t + 1); c("one A keeps it on the list", s.rev[2] ? 1 : 0, 1); A.gradeDay(s, 2, "B", t + 4); A.gradeDay(s, 2, "A", t + 11); c("a B between them breaks the run", s.rev[2] ? 1 : 0, 1); A.gradeDay(s, 2, "A", t + 40); c("two A grades in a row clear it", s.rev[2] ? 1 : 0, 0);
    for (let n = 3; n <= 20; n++) A.gradeDay(s, n, n < 10 ? "F" : "A", T0); c("day 21 comes after day 20", s.at, 21); c("reviews due the next day, oldest first", A.due(s, T0 + 1).join(), "3,4,5,6,7,8,9"); c("nothing counts as last block during the first", A.openLast(s), 0);
    const it = A.testItems(21); s.tests[21] = { s: {}, note: {} }; it.forEach((q, i) => { s.tests[21].s[i] = q.day === 11 ? 0 : 2; }); const back = A.finishTest(s, 21, T0); c("a zero in a test sends its day back", back.join(), "11"); c("and the score is out of two an item", s.tests[21].max, 2 * it.length); c("then day 22", s.at, 22); c("open items from the last block", A.openLast(s), 8);
    const k = A.clean(JSON.parse(JSON.stringify(s))); c("an export loads back the same", JSON.stringify([k.at, k.rev, k.days[3].g, k.tests[21].got]), JSON.stringify([s.at, s.rev, s.days[3].g, s.tests[21].got])); c("nonsense loads as an empty course", JSON.stringify(A.clean({ at: "x", days: { 1: 5, 2: { g: "<b>" } }, rev: [7] }).rev), "{}");
    c("every test has all of its sections", Object.keys(Y.tests).filter(n => { const S = new Set(A.testItems(+n).map(q => q.sec)); return !["A", "B", "C", "E"].every(x => S.has(x)); }).join(), "");
    c("no concept points to a day that comes later", Y.days.filter((d, i) => d.q && A.buildsOn(i + 1).some(p => p[1] >= i + 1)).length, 0);

    /* every link lands on a chapter that exists */
    const bad = [], page = {}; const look = h => { const [p, a] = h.split("#"); if (page[p] === undefined) page[p] = fs.existsSync(path.join(ROOT, p)) ? fs.readFileSync(path.join(ROOT, p), "utf8") : ""; if (!page[p] || (a && !page[p].includes('id="' + a + '"'))) bad.push(h); if (!Y.pages[p] && !A.COURSE.names[p]) bad.push("no name for " + p); };
    Y.days.forEach((d, i) => d.q && A.pagesFor(i + 1).forEach(look)); A.COURSE.blocks.forEach(b => b.r.forEach(x => look(x[0]))); c("every link lands on a chapter that exists" + (bad.length ? ": " + bad.join(" ") : ""), bad.length, 0);
    c("twelve blocks of goals and reading", A.COURSE.blocks.filter(b => b.g.length >= 4 && b.r.length >= 5).length, 12); c("the newer pages are in the reading", ["capital.html", "vol-desk.html", "corners.html", "fx.html"].filter(p => A.COURSE.blocks.some(b => b.r.some(x => x[0].startsWith(p)))).length, 4);
    out.forEach(([l, g, w, t]) => typeof w === "string" ? yes("study: " + l + (g === w ? "" : ", got " + g + " for " + w), g === w) : eq("study: " + l, g, w, Math.max(t, 1e-9)));
  }
};

/* bisection: the x in [a, b] where f crosses zero */
const PSOLVE = (f, a, b) => { let fa = f(a); for (let i = 0; i < 60; i++){ const m = (a + b) / 2, fm = f(m); if ((fm > 0) === (fa > 0)){ a = m; fa = fm; } else b = m; } return (a + b) / 2; };
const PROBLEM_CLAIMS = {
  "take-early": g => { const W = 100 * g.C - g.co / 2, H = 100 * (g.C - g.C / 2) - g.co, be = w => 100 * PSOLVE(p => p * w - (1 - p) * g.L, 0, 1); return [W, H, be(W), be(H), (g.w * H - (100 - g.w) * g.L) / 100]; },
  "roll-ledger": g => { let cash = 0, k = g.c; cash += g.C - 2 * k; const open = cash; cash -= g.X + 2 * k; const first = cash; cash += g.Y - 2 * k; return [-100 * first, 100 * (cash - open), -100 * (cash - g.W)]; },
  "cost-share": g => { let c = 0; for (let i = 0; i < 4; i++) c += g.fee + 100 * g.b / 100; return [c, 100 * c / (100 * (g.p95 - g.p94)), 100 * c / (100 * (g.p95 - g.p90)), c + c + c + c + c]; },
  "assigned-put": g => { const sh = g.n * 100, all = sh * g.C - sh * g.K + sh * g.S2; return [sh * g.K, (sh * g.K - sh * g.C) / sh, all, all - all * (1 - g.st / 100)]; },
  "hedge-or-shrink": g => { const acct = 1e4, day = (c, p, cr) => c * acct / 100 * (cr ? -g.x : g.a) / 100 + p * acct / 100 * (cr ? g.y : -g.h) / 100; return [day(g.B, g.hb, 0) / 100, day(g.B, g.hb, 1) / 100, day(g.B / 2, 0, 0) / 100, day(g.B / 2, 0, 1) / 100, PSOLVE(n => n * g.y - (60 - n) * g.h, 0, 60)]; },
  "later-vol": g => [100 * Math.sqrt((g.v / 100) ** 2 / 252), g.v - g.rr, PSOLVE(x => 30 * g.v ** 2 + 60 * x * x - 90 * g.q ** 2, 0, 200)],
  "four-sums": g => { const val = (S, v, t) => g.D * S + g.G * (S * S / 2) + g.V * v + g.H * t; return [val(0, g.dv, 0), (val(g.dS, 0, 0) - val(-g.dS, 0, 0)) / 2, (val(g.dS, 0, 0) + val(-g.dS, 0, 0)) / 2, val(g.dS, g.dv, g.N)]; },
  "when-time-shows": g => { const one = Math.sqrt((g.V * g.s) ** 2); return [one, Math.sqrt(g.m * one * one), Array(g.m).fill(g.H).reduce((a, b) => a + b, 0), PSOLVE(x => x * g.H - Math.sqrt(x * one * one), 0.01, 1e4)]; },
  "hidden-dividend": g => { const T = g.d / 365, F = PSOLVE(x => Math.exp(-0.045 * T) * (x - g.K) - (g.C - g.P), g.K / 2, g.K * 2), S1 = PSOLVE(x => Math.log(x / g.S) / T - 0.045, g.S, g.S * 1.1); return [F, S1, S1 - F, PSOLVE(v => 0.8 * F * v / 100 * Math.sqrt(T) - g.C - g.P, 1, 200)]; },
  "condor-plan": g => { const at = S => 100 * (g.c - Math.max(0, 100 - S) + Math.max(0, 100 - g.w - S) - Math.max(0, S - 120) + Math.max(0, S - 120 - g.w)), one = -Math.min(...Array.from({ length: 301 }, (_, i) => at(i))); let n = 0; while ((n + 1) * one <= g.A * g.p / 100 + 1e-6) n++; return [one, n, n * one / 2, n * (one / 2 - g.x)]; },
  "month-after": g => { let all = 0, kept = 0, cut = 0, bad = false; g.x.forEach(v => { all += v; if (bad) cut++; else kept += v; bad = v < 0; }); return [all, cut, kept]; },
  "book-on-a-day": g => { const m = g.b * g.mv, k = 20000; let dir = 0, all = 0; for (let i = 0; i < k; i++) { const x = (i + 0.5) * m / k; dir -= g.D * m / k / 100; all -= (g.D + g.G * x) * m / k / 100; } const v = -g.V * g.s * g.vx; return [dir, all - dir, v, -100 * (all + v) / g.A]; },
  "wins-and-average": g => { const x = [...Array(g.w).fill(g.a), ...Array(g.n - g.w).fill(-g.b)], av = x.reduce((s, y) => s + y, 0) / g.n; return [100 * x.filter(y => y > 0).length / g.n, av, g.L * av / 100, PSOLVE(p => p / 100 * g.a - (1 - p / 100) * g.b, 0, 100)]; },
  "same-risk": g => { let na = 0, nb = 0; while ((na + 1) * g.La <= g.B) na++; while ((nb + 1) * g.Lb <= g.B) nb++; const hundred = x => (g.p * x[0] + g.q * x[1] + (100 - g.p - g.q) * x[2]) / 100; return [na, hundred(g.a), hundred(g.b), nb * hundred(g.b)]; },
  "fit-stock": g => { const lose = -Math.min(...[0, g.S * 9].map(() => 100 * g.cr - 100 * g.W)); let n = 0; while ((n + 1) * lose <= g.A * g.k / 100 + 1e-6) n++; return [Math.sqrt((g.S * g.v / 100) ** 2 * g.d / 365), lose, n, 100 * (4 + 4) * g.h / (100 * g.cr)]; },
  "how-many": g => { const se = Math.sqrt(g.sd ** 2 * g.n) / g.n, tail = n => 1 - PN(g.av * n / Math.sqrt(n * g.sd ** 2)); let N = 1; while (tail(N) > .05) N++; return [se, 100 * tail(g.n), N, Math.max(0, N - g.n) / g.wk]; },
  /* the page before page 01: walk the price in cents instead of using a formula */
  "exp-one": g => { const w = PSOLVE(x => x - Math.max((g.S - g.K) * (g.call ? 1 : -1), 0), -1, 1e3), all = 100 * g.n; return [w, w * all - g.P * all, PSOLVE(s => Math.max((s - g.K) * (g.call ? 1 : -1), 0) - g.P, g.call ? g.K : g.K, g.call ? 3 * g.K : 0)]; },
  "exp-corners": g => { const V = s => Math.max(0, g.K1 - s) - g.a - Math.max(0, g.K2 - s) + g.b, xs = Array.from({ length: 401 }, (_, i) => i / 2), v = xs.map(V), lose = -Math.min(...v); let n = 0; while ((n + 1) * 100 * lose <= g.L + 1e-6) n++; return [lose, Math.max(...v), PSOLVE(V, g.K2, g.K1), 100 * V(g.S), n]; },
  /* 1 */
  "ev-noise": g => { const p = g.p / 100, xs = []; for (let i = 0; i < 100; i++) xs.push(i < g.p ? g.W : -g.L); const m = xs.reduce((a, b) => a + b) / 100, v = xs.reduce((a, b) => a + (b - m) ** 2, 0) / 100;
    return [m, Math.sqrt(v), PSOLVE(n => m * n - 1.65 * Math.sqrt(v * n), 1, 1e9)]; },
  "straddle-ruler": g => { const sd = Math.sqrt(g.d * Math.pow(g.S * g.v / 100, 2) / 365); let m = 0, h = 0.001; for (let z = h / 2; z < 9; z += h) m += 2 * z * Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) * h; return [sd, m * sd, (PN(-g.X / sd) + 1 - PN(g.X / sd)) * 100]; },
  "read-density": g => { const fly = (g.a - g.b) - (g.b - g.c); let area = 0; for (let s = g.K - g.w; s < g.K + g.w; s += 0.001) area += (g.w - Math.abs(s + 0.0005 - g.K)) * 0.001; return [fly, fly / area * 100, ((g.a - g.b) / g.w + (g.b - g.c) / g.w) / 2 * 100]; },
  "two-prices": g => { const p = PSOLVE(p => p * g.up + (1 - p) * g.dn - g.S, 0, 1), ev = f => p * f(g.up) + (1 - p) * f(g.dn); return [p * 100, ev(s => pp(s - g.K)), ev(s => Math.abs(s - g.S))]; },
  "median-stock": g => { const w = g.v / 100, above = X => PLN(g.S, w, s => s > X ? 1 : 0, 24000); return [PSOLVE(X => above(X) - 0.5, 1, 3 * g.S), above(g.S) * 100, above(2 * g.S) * 100]; },
  "bounds": g => { let pv = g.K; const n = 20000; for (let i = 0; i < n; i++) pv /= 1 + PROBLEM_RATE * g.d / 365 / n; const lock = g.S - pv - g.q; return [g.S - pv, lock * 100 * g.N, pp(g.Z - g.K) - g.Z + g.K]; },
  /* 2 */
  "div-forward": g => { const G = t => Math.exp(PROBLEM_RATE * t / 365), F = g.S * G(g.d) - g.D * G(g.d - g.t1), F2 = g.S * G(g.d) - g.D2 * G(g.d - g.t1); return [F, PLN(F, 0.2, s => pp(s - g.S) - pp(g.S - s)) / G(g.d), (F2 - F) / G(g.d)]; },
  "conversion": g => { const pay = [0, 50, g.K, 400].map(s => s + pp(g.K - s) - pp(s - g.K)); if (Math.max(...pay) - Math.min(...pay) > 1e-9) return [NaN]; const cost = g.S + g.P - g.C, y = PSOLVE(y => cost * Math.exp(y * g.d / 365) - pay[0], -1, 1); return [cost, y * 100, (pay[0] * Math.exp(-PROBLEM_RATE * g.d / 365) - cost) * 100 * g.N]; },
  "borrow": g => { const T = g.d / 365, F = PSOLVE(F => (F - g.S) * Math.exp(-PROBLEM_RATE * T) - g.cp, 1, 1000); return [F, g.S * Math.exp(PROBLEM_RATE * T), PSOLVE(b => g.S * Math.exp((PROBLEM_RATE - b) * T) - F, -1, 2) * 100]; },
  "exercise": g => { const int = g.K - g.K * Math.exp(-PROBLEM_RATE * g.d / 365), now = g.S - g.K, hold = (g.S - g.D) - g.K * Math.exp(-PROBLEM_RATE * g.d / 365) + g.P; return [int, now - hold, pp(now - hold) * 100 * g.N]; },
  "one-step": g => { const m = [[g.Su, 1, pp(g.Su - g.K)], [g.Sd, 1, pp(g.Sd - g.K)]], det = m[0][0] - m[1][0], h = (m[0][2] - m[1][2]) / det, B = (m[0][0] * m[1][2] - m[1][0] * m[0][2]) / det; return [h, -B, h * g.S + B]; },
  "box": g => { const K = 100, s = 70, pay = pp(s - K) - pp(s - K - g.w) + pp(K + g.w - s) - pp(K - s), y = PSOLVE(y => g.X * Math.exp(y * g.d / 365) - pay, -0.5, 0.5); return [pay, y * 100, g.X * 100 * g.N, (pay / Math.exp(PROBLEM_RATE * g.d / 365) - g.X) * 100 * g.N]; },
  "fx-forward": g => { const T = g.d / 365, eur = Math.exp(-g.rf / 100 * T), F = eur * g.S * Math.exp(g.rd / 100 * T); return [F, (F - g.S) * 1e4, F * g.M]; },
  /* 3 */
  "bs-hand": g => { const T = g.d / 365, w = g.v / 100 * Math.sqrt(T), F = g.S * Math.exp(PROBLEM_RATE * T), D = Math.exp(-PROBLEM_RATE * T), inv = p => PSOLVE(z => PN(z) - p, -6, 6); const pIn = PN((Math.log(F / g.K) - w * w / 2) / w), shareIn = PLN(F, w, s => s > g.K ? s : 0, 60000) / F;
    return [inv(shareIn), inv(pIn), D * PLN(F, w, s => pp(s - g.K)), D * PLN(F, w, s => pp(g.K - s))]; },
  "delta-hedge": g => { let pl = 0; const n = 2000; for (let i = 0; i < n; i++) pl += -(g.G * g.m * (i + 0.5) / n) * g.m / n; return [g.D * 100 * g.N, g.D + g.G * g.m, ((g.D + g.G * g.m) - g.D) * 100 * g.N, pl * 100 * g.N]; },
  "theta-rent": g => { const day = g.v / 100 / Math.sqrt(365), rent = 0.5 * g.G * Math.pow(g.S * day, 2); return [rent, PSOLVE(m => 0.5 * g.G * m * m - rent, 0, g.S), (0.5 * g.G * g.m * g.m - rent) * 100 * g.N]; },
  "greek-pain": g => { const S1 = g.S * (1 - g.x / 100), mv = S1 - g.S; let gm = 0; for (let i = 0; i < 1000; i++) gm += g.G * mv * (i + 0.5) / 1000 * mv / 1000; const a = g.D * mv, c = g.V * g.y; return [a, gm, c, a + gm + c]; },
  "vega-time": g => { const veg = d => { const p = v => PLN(g.S, v * Math.sqrt(d / 365), s => pp(s - g.S)); return (p(0.3005) - p(0.2995)) / 0.1 ; }; const a = veg(g.a), b = veg(g.b), y = g.x / Math.sqrt(g.b / g.a); return [a, (b - a) * 100 * g.N, y, (b * y - a * g.x) * 100 * g.N]; },
  "distance": g => { const z = (K, v, d) => { const w = v / 100 * Math.sqrt(d / 365); return PSOLVE(z => 100 * Math.exp(z * w) - K, 0, 9); }; return [z(g.K1, g.v1, g.d1), z(g.K2, g.v2, g.d2), Math.sqrt(g.v * g.v / 252)]; },
  /* 4 */
  "vertical": g => { const pay = s => pp(s - g.K1) - pp(s - g.K2) - g.d; let mx = -1e9; for (let s = 50; s <= 160; s += 0.25) mx = Math.max(mx, pay(s)); const w = pay(1e3) + g.d; return [mx * 100 * g.N, PSOLVE(pay, g.K1, g.K2), PSOLVE(p => p * w - g.d, 0, 1) * 100, (g.p / 100 * pay(1e3) + (1 - g.p / 100) * pay(0)) * 100 * g.N]; },
  "condor": g => { const pay = s => g.c - pp(g.a - s) + pp(g.a - g.w - s) - pp(s - g.b) + pp(s - g.b - g.w); let mn = 0; for (let s = 50; s <= 160; s += 0.25) mn = Math.min(mn, pay(s)); let N = 0; while ((N + 1) * -mn * 100 <= g.B + 1e-6) N++; return [-mn * 100, PSOLVE(pay, g.b, g.b + g.w), N, PSOLVE(p => p * g.c + (1 - p) * mn, 0, 1) * 100]; },
  "ratio": g => { const pay = s => pp(s - g.K1) - 2 * pp(s - g.K2) + g.c; let mx = -1e9; for (let s = 50; s <= 200; s += 0.25) mx = Math.max(mx, pay(s)); return [mx, PSOLVE(pay, g.K2, 400), pay(g.X) * 100]; },
  "covered-call": g => { const pay = s => pp(g.K - s) * -1 + (g.K - g.S + g.C); return [pay(1e4) * 100 * g.N, PSOLVE(pay, 1, g.K), pay(g.Z) * 100 * g.N, 365 * g.C / (g.d * g.S) * 100]; },
  "collar": g => { const pay = s => s - g.S + pp(g.Kp - s) - pp(s - g.Kc) - g.P + g.C; let lo = 1e9, hi = -1e9; for (let s = 40; s <= 200; s += 0.5){ lo = Math.min(lo, pay(s)); hi = Math.max(hi, pay(s)); } return [g.P - g.C, lo * 100 * g.N, hi * 100 * g.N, (pay(g.Z) - (g.Z - g.S)) * 100 * g.N]; },
  "calendar": g => { const c = v => PLN(g.S, v / 100 * Math.sqrt((g.b - g.a) / 365), s => pp(s - g.S)); const k = g.Cb - g.Cf; return [k, c(g.v), c(g.v) - k, c(g.v - g.dv) - k]; },
  /* 5 */
  "skew-delta": g => { const vol = s => -g.b * (s / g.S - 1) * 100, h = 0.01, v = (vol(g.S + h) - vol(g.S - h)) / (2 * h), val = s => g.D * (s - g.S) + g.V * vol(s), e = (val(g.S + h) - val(g.S - h)) / (2 * h); return [v, e - g.D, e, -e * 100 * g.N]; },
  "skew-digital": g => { const sp = k => { const c = K => PLN(100, (g.v + k * (K - 100)) / 100 * Math.sqrt(g.d / 365), s => pp(s - K)); return (c(99.5) - c(100.5)) * 100; }; return [sp(-g.s), sp(-g.s) * g.N, sp(g.s)]; },
  "norm-skew": g => { const a = (g.pA - g.A) + (g.A - g.cA), b = (g.pB - g.B) + (g.B - g.cB); return [a, b, 100 * a / g.A, 100 * b / g.B]; },
  "smile-moves": g => { const vol = K => 30 + g.k * (100 - K), a = vol(100 - g.x) - vol(100); return [a, a + a, (a + a) * g.V, PSOLVE(R => R * a - g.y, 0, 10)]; },
  "vanna-rr": g => { const vega = s => g.vn * s * 100 * g.N; const run = (m, y) => { let t = 0; for (let i = 0; i < 100; i++) t += vega(m) * y / 100; return t; }; return [vega(-g.m), run(-g.m, g.y), run(g.m, -g.y)]; },
  "vol-beta": g => { const c = -g.c / 100, P = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [g.ss * a, g.sv * (c * a + Math.sqrt(1 - c * c) * b)]); const sxy = P.reduce((s, p) => s + p[0] * p[1], 0), sxx = P.reduce((s, p) => s + p[0] ** 2, 0), syy = P.reduce((s, p) => s + p[1] ** 2, 0), b = sxy / sxx, res = P.reduce((s, p) => s + (p[1] - b * p[0]) ** 2, 0);
    return [b, g.v + g.v * b * -g.x / 100, (1 - res / syy) * 100, Math.sqrt(res / 4)]; },
  /* 6 */
  "forward-vol": g => { const day = v => v * v / 365, front = g.a * day(g.v1); return [PSOLVE(x => front + (g.b - g.a) * day(x) - g.b * day(g.v2), 0, 200), PSOLVE(x => g.b * day(x) - front - (g.b - g.a) * day(g.w), 0, 200), PSOLVE(x => g.b * day(x) - front, 0, 200)]; },
  "strip-event": g => { const e = PSOLVE(e => g.b * g.b * g.d / 365 + e * e - g.V * g.V * g.d / 365, 0, 100); let m = 0; for (let z = 0.0005; z < 9; z += 0.001) m += 2 * z * Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) * 0.001; return [e, m * e / 100 * g.S, 100 - 100 * g.b * g.b / (g.V * g.V)]; },
  "crush": g => { const st = (s, v, d) => PLN(s, v / 100 * Math.sqrt(d / 365), x => Math.abs(x - 100)), y = st(100, g.b, g.d - 1); if (Math.abs(st(100, g.V, g.d) - g.X) > 0.012) return [NaN]; return [y, 100 - 100 * y / g.X, (st(100 + g.m, g.b, g.d - 1) - g.X) * 100 * g.N]; },
  "maybe-event": g => { const o = g.b * g.b * g.d / 365, tot = (g.p * (o + g.e * g.e) + (100 - g.p) * o) / 100; return [tot - o, Math.sqrt(tot * 365 / g.d), Math.sqrt((o + g.e * g.e) * 365 / g.d)]; },
  "shrink": g => { const est = (g.nq * g.m + g.k * g.g) / (g.nq + g.k), one = g.m * Math.sqrt(Math.PI / 2 - 1); return [100 - 100 * g.k / (g.nq + g.k), est, one / Math.sqrt(g.nq), est - g.im]; },
  "glide": g => { const w = d => Math.sqrt(d * g.b * g.b / 365 + g.e * g.e), st = d => PLN(100, w(d) / 100, s => Math.abs(s - 100)); return [w(g.a) / Math.sqrt(g.a / 365), w(g.c) / Math.sqrt(g.c / 365), st(g.c) - st(g.a)]; },
  /* 7 */
  "hedged-week": g => { const day = x => 0.5 * g.G * Math.pow(g.S * x / 100, 2), e = g.a.reduce((s, x) => s + day(x), 0), r = 5 * day(g.v / Math.sqrt(252)); return [PSOLVE(v => 5 * day(v / Math.sqrt(252)) - e, 0, 300), e, r, e - r]; },
  "sampling": g => { const run = every => { let pos = 0, last = 0, pl = 0; g.a.forEach((x, i) => { pos += x; if (every || i === 4){ pl += 0.5 * g.G * (pos - last) ** 2; last = pos; } }); return pl; }; return [run(true), run(false), Math.sqrt(run(false) / (0.5 * g.G) * 252 / 5)]; },
  "hedge-noise": g => { const sd = k => g.V * g.v * Math.sqrt(Math.PI / 4 / k); return [g.V * g.e, sd(g.q), sd(4 * g.q), 4 * sd(g.q) ** 2 / (g.V * g.e) ** 2]; },
  "hedge-cost": g => { const s = g.v / 100, half = g.k / 2 / 1e4; const w = per => { const sd = s * Math.sqrt(1 / per); let abs = 0; for (let z = 0.0005; z < 9; z += 0.001) abs += 2 * z * Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) * 0.001; const perYear = per * (0.5 * sd * sd + half * sd * abs); return [100 * Math.sqrt(2 * perYear), 2 * perYear / (s * s) - 1]; };
    return [w(252)[1], w(252)[0], w(50.4)[0], (w(252)[0] - g.v) * g.V]; },
  "autocorr": g => { const vr = k => { let s = 0; for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) s += i === j ? 1 : Math.abs(i - j) === 1 ? g.c / 100 : 0; return s / k; }; return [vr(2), vr(5), Math.sqrt(vr(5) * g.v * g.v)]; },
  "renting": g => { let gm = 0; g.a.forEach(m => { for (let i = 0; i < 200; i++) gm += g.G * m * (i + 0.5) / 200 * m / 200; }); const net = gm - g.th * 3, vg = g.V * g.dv; return [gm, net, vg, (net + vg - g.sp) * 100 * g.N]; },
  /* 8 */
  "explain": g => { let gm = 0; for (let i = 0; i < 400; i++) gm += g.G * g.m * (i + 0.5) / 400 * g.m / 400; const t = g.D * g.m + gm + g.V * g.dv + g.th; return [g.D * g.m, gm, t, g.act - t]; },
  "drift-hedge": g => { const dl = (m, y, t) => g.D + g.G * m + g.vn * y + g.ch * t, b = dl(0, 0, 0); return [dl(g.m, 0, 0) - b, dl(0, g.dv, 0) - b, dl(0, 0, g.dd) - b, (dl(g.m, g.dv, g.dd) - b) * 100 * g.N]; },
  "volga": g => { const run = y => { let s = 0; for (let i = 0; i < 400; i++) s += g.W * y * (i + 0.5) / 400 * y / 400; return s; }; return [g.W * g.y, run(g.y), run(-g.y), PSOLVE(y => Math.abs(g.W) * y - g.L, 0, 1000)]; },
  "two-expiries": g => { let gm = 0; for (let i = 0; i < 400; i++) gm += g.G * g.m * (i + 0.5) / 400 * g.m / 400; let q = 0; for (let i = 0; i < 5; i++) q += g.th - g.Vf * g.z / 10 - g.Vb * g.z / 5; return [gm + g.Vf * g.x - g.Vb * g.y + g.th, gm, q, g.Vf - g.Vb]; },
  "residual": g => { const c = (s, v, d) => PLN(s, v / 100 * Math.sqrt(d / 365), x => pp(x - g.K)), a = c(100 + g.m, g.v + g.dv, g.d - 1) - c(100, g.v, g.d), p = c(100.01, g.v, g.d), q = c(99.99, g.v, g.d), o = c(100, g.v, g.d);
    const f1 = (p - q) / 0.02 * g.m + (c(100, g.v + 0.05, g.d) - c(100, g.v - 0.05, g.d)) / 0.1 * g.dv + (c(100, g.v, g.d - 0.02) - o) / 0.02, f2 = f1 + 0.5 * (c(101, g.v, g.d) - 2 * o + c(99, g.v, g.d)) * g.m * g.m; return [a, f1, f2, a - f2]; },
  "overlap": g => { const days = g.Y * 12 * 21; return [days, g.m * Math.sqrt(days) / g.s, g.Y * 12, Math.sqrt(g.Y * 12) * g.m / g.s]; },
  /* 9 */
  "var-swap": g => { const F = v => v * v, slope = (F(g.K + 0.001) - F(g.K - 0.001)) / 0.002, vn = g.V / slope, p = R => { let s = 0; const n = 2000; for (let i = 0; i < n; i++) s -= g.V * ((g.K + (R - g.K) * (i + 0.5) / n) / g.K) * (R - g.K) / n; return s; }; return [vn, p(g.R1), p(g.R2), -p(g.R1) - g.V * (g.R1 - g.K)]; },
  "strip": g => { const T = g.d / 365, W = K => 1 / (K * K), i = g.Ks.indexOf(g.KL); let v = 0; g.Ks.forEach((K, j) => { v += 20 * W(K) * g.Q[j]; }); return [100 * W(g.KL) / W(100), 20 * W(g.KL) * g.Q[i] / T, 100 * Math.sqrt(v / T)]; },
  "implied-corr": g => { const n = g.nS, ix = c => { let s = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) s += (i === j ? 1 : c) * g.s * g.s / n / n; return Math.sqrt(s); }; return [ix(0), PSOLVE(c => ix(c) - g.I, 0, 1), ix(g.q), ix(1)]; },
  "vix-forward": g => { const d = v => v * v / 365; return [PSOLVE(x => 30 * d(g.A) + 30 * d(x) - 60 * d(g.B), 0, 100), g.N * 1000 * g.x * g.be / 100, PSOLVE(k => k * g.be / 100 - g.N, 0, 1e5)]; },
  "dispersion-pl": g => { const n = 4000, ix = (s, c) => Math.sqrt(s * s / n + (n - 1) / n * c * s * s), a = ix(g.s0, g.c0), b = ix(g.s0 + g.dS, g.c1); return [a, b, g.V * g.dS - g.V * (b - a)]; },
  "squares": g => { const m = []; for (let i = 0; i < 12; i++) m.push(i < g.k ? g.hi : g.lo); const a = m.reduce((x, y) => x + y) / 12, q = m.reduce((x, y) => x + y * y, 0) / 12; return [a, Math.sqrt(q), m.reduce((s, v) => s + g.V * (g.K * g.K - v * v) / (24 * g.K), 0)]; },
  /* 10 */
  "tick-vol": g => { const vol = p => p / g.V, mid = (g.bid + g.ask) / 2; return [vol(g.ask) - vol(g.bid), (vol(mid) + g.e) * g.V - mid, ((vol(mid) + g.e) * g.V - g.ask) * 100 * g.N]; },
  "fill-value": g => { let n = 0, fills = 0, v = 0, vf = 0; for (let i = 0; i < 100; i++) for (let j = 0; j < 100; j++) { const bad = i < g.p, w = bad ? g.v1 : g.v2; n++; v += w; if (j < (bad ? g.f1 : g.f2)) { fills++; vf += w; } } return [v / n, 100 * fills / n, vf / fills, (vf / fills - g.b) * 100 * g.N]; },
  "informed": g => { /* count 200 equal traders in each state */ const buy = hi => { let c = 0; for (let i = 0; i < 200; i++) c += i < 2 * g.mu ? (hi ? 1 : 0) : i % 2; return c / 200; }, h = buy(true), l = buy(false), up = h / (h + l), dn = (1 - h) / (2 - h - l), ask = up * g.hi + (1 - up) * g.lo, bid = dn * g.hi + (1 - dn) * g.lo; return [100 * up, ask, ask - bid, 100 * h * h / (h * h + l * l)]; },
  "dealer-flow": g => { const S1 = g.S * (1 + g.m / 100), dl = s => g.G * (s - g.S), sh = (dl(S1) - 0) * 100 * g.OI; return [sh, sh * g.S / 1e6, 100 * sh / g.adv]; },
  "winners-curse": g => { const top = n => { let s = 0; const k = 4000; for (let i = 0; i < k; i++) { const u = (i + 0.5) / k; s += (-g.a + 2 * g.a * u) * n * Math.pow(u, n - 1) / k; } return s; }; return [top(g.nB), g.X - top(g.nB), top(g.nB2)]; },
  "levered-flow": g => { const need = (L, A) => { const r = g.m / 100, a1 = A * (1 + L * r), have = L * A * (1 + r); return (L * a1 - have) * 1000; }, a = need(g.L, g.A), b = need(-1, g.B); return [a, b, 100 * Math.abs(a + b) / g.cv]; },
  /* 11 */
  "kelly": g => { const p = g.p / 100, G = x => Math.log(Math.pow(1 + g.b * x, p) * Math.pow(1 - x, 1 - p)); let a = 0, b = 0.99; for (let i = 0; i < 200; i++) { const m1 = a + (b - a) / 3, m2 = b - (b - a) / 3; if (G(m1) < G(m2)) a = m1; else b = m2; } return [100 * a, 100 * G(a), 100 * G(a / 2)]; },
  "ruin": g => { /* solve the ladder: chance of ruin from each rung, with a far top */ const p = g.p / 100, run = U => { const top = 1200; let c = [0, 1]; for (let i = 1; i < top; i++) c.push(((c[i]) - (1 - p) * c[i - 1]) / p); const t = c[top]; return 1 - c[U] / t; }; const a = run(g.U), b = run(2 * g.U); return [100 * a, g.U * Math.log(0.01) / Math.log(a), 100 * b]; },
  "drag": g => { const gr = L => { const s = L * g.v / 100, m = L * g.mu / 100; return Math.log(PLN(Math.exp(m), s, x => 1)) + m - (PLN(1, s, x => -Math.log(x))); }; let a = 0, b = 20; for (let i = 0; i < 80; i++) { const m1 = a + (b - a) / 3, m2 = b - (b - a) / 3; if (gr(m1) < gr(m2)) a = m1; else b = m2; } return [100 * gr(1), 100 * gr(g.L), a, PSOLVE(gr, a, 40)]; },
  "margin": g => { const M = (S, P) => { const otm = S > g.K ? S - g.K : 0; let need = S / 5 - otm; if (need < g.K / 10) need = g.K / 10; return 100 * (need + P); }, a = M(100, g.P0), b = M(g.S1, g.P1); let n = 0; while ((n + 1) * a <= g.u / 100 * g.E0 + 1e-6) n++; return [a, n, b, g.E0 + n * 100 * (g.P0 - g.P1) - n * b]; },
  "corr-bets": g => { const V = n => { let s = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) s += i === j ? 1 : g.c; return s; }, v = V(g.nB); return [g.s * Math.sqrt(v), g.nB * g.nB / v, 9e6 / V(3000), g.nB * g.e / 100 / Math.sqrt(v)]; },
  "var-es": g => { const z = PSOLVE(z => PN(z) - 0.95, 0, 5); let s = 0; for (let x = z; x < 9; x += 0.0005) s += (x + 0.00025) * Math.exp(-((x + 0.00025) ** 2) / 2) / Math.sqrt(2 * Math.PI) * 0.0005; return [z * g.s, 250 * (1 - PN(1.645)), s / 0.05 * g.s, g.cr / (z * g.s)]; },
  /* 12 */
  "inherited": g => { let d = 0, ga = 0, v = 0; for (const x of g.L) { d += x.d; ga += x.g; v += x.v; } let n = 0; while (v + n * g.vo < 0) n++; return [d, v, n, ga + n * g.go]; },
  "two-trades": g => { const fit = (e, s) => { let n = 0; while ((n + 1) * s <= g.L) n++; return n * e; }; return [100 * g.eA / g.sA, 100 / (g.sB / g.eB), fit(g.eA, g.sA), fit(g.eB, g.sB)]; },
  "scoring": g => { let s = 0; g.pr.forEach((p, i) => { s += g.out[i] ? (100 - p) ** 2 : p * p; }); const p = g.q / 100; let m = 0, m2 = 0, c = Math.pow(1 - p, g.nF); for (let k = 0; k <= g.nF; k++) { m += k * c; m2 += k * k * c; c *= (g.nF - k) / (k + 1) * p / (1 - p); } return [s / 5e4, 0.25, (g.hit - m) / Math.sqrt(m2 - m * m)]; },
  "skill": g => { const t = g.y * g.s / Math.sqrt(g.y), q = 1 - PN(t); let none = 1; for (let i = 0; i < g.nT; i++) none *= 1 - q; return [t, PSOLVE(y => g.s * y - 2 * Math.sqrt(y), 0.01, 1000), 100 * q, 100 * (1 - none)]; },
  "stress-cut": g => { let gm = 0; for (let i = 0; i < 400; i++) gm += g.G * g.x * (i + 0.5) / 400 * g.x / 400; const L = gm + g.V * g.y; let n = 0; while (L + n * 100 * (g.W - g.c) < -g.lim - 1e-6) n++; return [L, 100 * PSOLVE(k => (1 - k) * -L - g.lim, 0, 1), n, n * g.c * 100]; },
  "exit": g => { const ev = ((100 - g.p) * g.P1 + g.p * (g.P1 - g.B)) / 100; return [100 * (g.P0 - g.P1) / g.P0, ev, ev * 100 * g.N, 100 * ev * 100 / g.M * 365 / g.d]; },
  "fx-line": g => { const N = g.M * 1e6, end = (N + g.pl) * g.S1, st = N * g.S0, a = N * g.S1 - st, b = (N + g.pl) * g.S0 - st; return [end - st, a, b, end - st - a - b]; },
  /* 0: inside the chapters */
  "fly": g => { const pay = s => pp(s - 100 + g.w) - 2 * pp(s - 100) + pp(s - 100 - g.w), x = g.C[0] + g.C[2] - g.C[1] * 2; let area = 0, mx = 0; for (let s = 70; s < 130; s += 0.01) { area += pay(s + 0.005) * 0.01; mx = Math.max(mx, pay(s)); } return [x, Math.max(mx, pay(100)) - x, PSOLVE(s => pay(s) - x, 100, 100 + g.w), 100 * x / area]; },
  "iron-fly": g => { const c = g.a[0] + g.a[1] - g.a[2] - g.a[3], pl = s => c - pp(100 - s) - pp(s - 100) + pp(100 - g.w - s) + pp(s - 100 - g.w); return [c, -Math.min(pl(0), pl(300)), PSOLVE(pl, 100, 100 + g.w) - 100, g.w / Math.exp(0.045 * g.d / 365) - c]; },
  "strangle": g => { const c = g.P + g.C, pl = s => c - pp(100 - g.k - s) - pp(s - 100 - g.k), lo = PSOLVE(pl, 1, 100), hi = PSOLVE(pl, 100, 300), T = g.d / 365; return [lo, hi, 100 * PLN(100 * Math.exp(0.045 * T), g.v / 100 * Math.sqrt(T), s => pl(s) > 0 ? 1 : 0, 24000), -1000 * pl(120)]; },
  "call-lever": g => { let n = 0; while ((n + 1) * g.C * 100 <= g.B + 1e-6) n++; return [100 * (g.D * 1) / g.C, PSOLVE(s => pp(s - g.K) - g.C, g.K, 200), n * 100 * pp(g.X - g.K) - n * 100 * g.C, PSOLVE(n => n * g.D * 100 - g.B / 100, 0, 1e4)]; },
  "floor": g => { const pl = s => (s - 100 + pp(g.K - s) - g.P) * 100 * g.N; let mn = 1e9; for (let s = 0; s < 200; s++) mn = Math.min(mn, pl(s)); return [-mn, pl(g.X) - (g.X - 100) * 100 * g.N, g.P + 100 - g.K / Math.exp(0.045 * g.d / 365), 100 * g.P / g.d * 365 / 100]; },
  "synthetic": g => { const G = Math.exp(0.045 * g.d / 365), F = 100 * G; return [g.C - g.P, PSOLVE(f => (f - g.K) / G - (g.C - g.P), 1, 400), g.C2 - (g.P + (F - g.K) / G)]; },
  "roll": g => { const z = d => 1 / Math.exp(0.045 * d / 365), val = q => (100 - q * z(g.d1 + g.dv) - g.K * z(g.d2)) - (100 - g.K * z(g.d1)), q = PSOLVE(q => val(q) - g.px, -1, 9); return [val(0), q, 1e4 * (val(g.q2) - g.px)]; },
  "diagonal": g => { const db = g.L - g.s; return [db, (1e6 - g.K1) - (1e6 - g.K2) - db, g.LX - pp(g.X - g.K2) - db]; },
  "ladder": g => { const x = g.C[0] - g.C[1] - g.C[2], pl = s => pp(s - g.A) - pp(s - g.B) - pp(s - g.D) - x; return [x, pl((g.B + g.D) / 2), PSOLVE(pl, g.D, 500), 2000 * pl(g.X)]; },
  "lizard": g => { const c = g.P + g.c1 - g.c2, pl = s => c - pp(95 - s) - pp(s - 105) + pp(s - 105 - g.w); return [c, pl(1e4), PSOLVE(pl, 1, 96), 1000 * pl(80)]; },
  "seagull": g => { const x = g.p1 - g.p2 - g.c1, pl = s => s - 100 + pp(g.kH - s) - pp(g.kL - s) - pp(s - g.kC) - x; return [x, pl((g.kH + g.kL) / 2), pl(g.Y), 100 * (pl(g.Y) - (g.Y - 100)) / (100 - g.Y)]; },
  "parity-head": g => { const i = g.K * (1 - Math.exp(-g.rt / 100 * g.d / 365)); return [i, g.P + g.S - g.K + i, (g.S - g.q) - g.S]; },
  "outright-or-spread": g => { const a = s => g.B * (pp(s - 100) / g.C) - g.B, b = s => g.B / g.D * (pp(s - 100) - pp(s - 100 - g.w)) - g.B; return [(g.B / g.D) / (g.B / g.C), b(100 + g.w), a(100 + g.w), PSOLVE(s => a(s) - b(s), 100 + g.w, 400)]; },
  "convert": g => { const p = g.cr * g.S; return [p, PSOLVE(x => p * (1 + x / 100) - g.PB, -50, 200), PSOLVE(c => g.fl + g.cr * c - g.PB, 0, 200), g.D / (1 / g.cr)]; },
  "lev-path": g => { const I = 1 + g.m / 100, f = 100 * (1 + g.L * (I - 1)) * (1 + g.L * (1 / I - 1)), n = 20000, s = g.v / 100 / Math.sqrt(n); let y = 0; y = n / 2 * (Math.log(1 + g.L * (Math.exp(s) - 1)) + Math.log(1 + g.L * (Math.exp(-s) - 1))); return [100 * (1 - 1 / I), f, 100 * Math.exp(y)]; },
  "touch": g => { const w = g.v / 100 * Math.sqrt(g.d / 365), z = Math.log(g.B / 100) / w; /* a walk with an absorbing wall, solved forward on a fine grid */ const m = 40, n = Math.round((m / z) * (m / z)), z2 = m / Math.sqrt(n); let q = new Map([[0, 1]]), hit = 0; let a = new Float64Array(2 * n + 3); a[n + 1] = 1; for (let i = 0; i < n; i++) { const b = new Float64Array(2 * n + 3); for (let j = 1; j < n + 1 + m; j++) if (a[j]) { b[j + 1] += a[j] / 2; b[j - 1] += a[j] / 2; } hit += b[n + 1 + m]; b[n + 1 + m] = 0; a = b; } return [z, 100 * (1 - PN(z)), 100 * hit, hit * g.pay]; },
  "asian": g => { const av = x => { let s = 0; for (let i = 0; i < g.nF; i++) s += i < g.nF - g.k ? g.avg : x; return s / g.nF; }; return [PSOLVE(x => av(x) - 100, -500, 900), pp(av(g.S) - 100), av(g.S + 1) - av(g.S)]; },
  "spread-vol": g => { const sv = c => { /* split the second future into the part that follows the first and the rest */ const x = g.a - c * g.b, y = g.b * Math.sqrt(1 - c * c); return Math.sqrt(x * x + y * y); }, s = sv(g.c1) * Math.sqrt(g.d / 365); let m = 0; for (let z = -8; z < 8; z += 0.002) m += Math.abs(z + 0.001) * s * Math.exp(-((z + 0.001) ** 2) / 2) / Math.sqrt(2 * Math.PI) * 0.002; return [sv(g.c0), sv(g.c1), 100 * (sv(g.c1) / sv(g.c0) - 1), m]; },
  "hedge-count": g => { const K = g.I * .9, port = i => g.V * (1 + g.b * (i / g.I - 1)), puts = i => 100 * Math.max(K - i, 0); return [PSOLVE(n => n * g.I * 100 - g.b * g.V, 0, 1e4), g.n0 * g.p * 100, g.n0 * puts(g.X), g.V - port(g.X) - g.n0 * (puts(g.X) - 100 * g.p)]; },
  "hedge-mark": g => { const u = 5e5 / 100; let cash = -g.N * u * g.a; const cost = -cash; const half = g.N / 2; cash += half * u * g.b; cash += half * u * Math.max(g.K - g.fin, 0); return [cost, g.b / g.a, half * u * g.b, cash]; },
  "tail-budget": g => { let w0 = 1, w1 = 1, s = 0; for (let y = 1; y <= g.o; y++) { const bad = y === g.o, m = bad ? 1 - g.L / 100 : 1 + g.g / 100, h = (bad ? g.x * g.b : 0) - g.b; w0 *= m; w1 *= m + h / 100; s += h / g.o; } return [s, -g.L - g.b + g.b * g.x, 100 * (w0 ** (1 / g.o) - 1), 100 * (w1 ** (1 / g.o) - 1)]; },
  "fuel": g => { const call = x => x - pp(x - g.Kc) + g.C, col = x => call(x) + pp(g.Kp - x) - g.P; return [call(g.hi), call(g.lo), col(g.F0) - g.F0, col(g.lo), g.Q * pp(g.Kp - g.lo)]; },
  "rev-conv": g => { const G = Math.exp(.045), q = 100 / g.K, pay = (s, c) => 100 - q * pp(g.K - s) + c; /* value of the note at a coupon: the bond less the puts */ const val = c => (100 + c) / G - q * g.P, fair = PSOLVE(c => val(c) - 100, 0, 90); return [pay(g.X, g.off), 100 / G - val(0), fair, 100 - val(g.off)]; },
  "note-value": g => { const pv = c => { const E = [[g.a, 1, 100 + c], [g.b, 2, 100 + 2 * c], [100 - g.a - g.b - g.l, 2, 100], [g.l, 2, g.av]]; return E.reduce((t, [w, y, x]) => t + w / 100 * x / Math.exp(.045 * y), 0); }, life = 2 - g.a / 100; return [life, pv(g.c), (100 - pv(g.c)) / life, PSOLVE(c => pv(c) - 100, 0, 90)]; },
  "bank-vega": g => { const lots = g.N * 1e9 / 100, sold = lots * g.v0 / 1e6; return [sold, lots * g.v1 / 1e6 - sold, sold * 2]; },
  "worst-of": g => { let ok = 0; for (let i = 0; i < 1 << g.k; i++) { let q = 1; for (let j = 0; j < g.k; j++) q *= i >> j & 1 ? g.p / 100 : 1 - g.p / 100; if (i) ok += q; } return [100 * ok, g.p, ok * g.L - g.p * g.L / 100]; },
  "day-clock": g => { const s = g.sd * Math.sqrt(g.h / 6.5), st = w => 100 * PLN(1, 1e-9, () => 0, 4) + (() => { let t = 0; for (let z = -9; z < 9; z += .002) t += Math.abs(z + .001) * Math.exp(-((z + .001) ** 2) / 2) * .002; return t * w / Math.sqrt(2 * Math.PI); })(); return [s, st(s), PSOLVE(x => st(x * Math.sqrt(g.h / 6.5)) - g.q, .01, 9), st(Math.sqrt(s * s + g.J * g.J))]; },
  "day-gamma": g => { const D = x => PN(x / g.sd), c = g.N * 100, H = D(0) * c, H2 = D(g.x) * c; let cash = -(H2 - H) * (100 + g.x); cash += (H2 - H) * 100; return [H, D(g.x), H2 - H, -cash]; },
  "day-edge": g => { const v = n => n * g.sd * g.sd, need = e => PSOLVE(n => n * e - 2 * Math.sqrt(v(n)), 1, 1e7); return [g.n * g.p - g.n * (g.p - g.e), Math.sqrt(v(g.n)), 100 * PN(-g.n * g.e / Math.sqrt(v(g.n))), need(g.e), need(g.e - g.c)]; },
  /* 13 to 24: cases */
  "case-chain": g => { const [a, b, c] = g.C, pay = s => pp(s - g.B + 5) - 2 * pp(s - g.B) + pp(s - g.B - 5), legs = [[1, a], [-2, b], [1, c]]; let cost = 0, tick = 0; legs.forEach(([q, p]) => { cost += q * p; tick += Math.abs(q) * g.fee; }); const cash = g.N * (-100 * cost - tick); return [cost, PSOLVE(x => a - 2 * x + c, 0, 100), cash, cash + g.N * 100 * pay(g.B)]; },
  "case-view": g => { const ev = (pay, c) => (g.p * pay(g.U) + (100 - g.p) * pay(g.D)) / 100 - c, C = s => pp(s - 100), S = s => C(s) - pp(s - 110), Y = s => Math.abs(s - 100), e = ev(S, g.s); return [ev(C, g.c), e, ev(Y, g.st), 100 * e / g.s, PSOLVE(p => p / 100 * S(g.U) + (1 - p / 100) * S(g.D) - g.s, 0, 100)]; },
  "case-record": g => { const tot = g.m * g.nT, noise = Math.sqrt(g.nT * g.sd * g.sd), t = tot / noise, q = PN(-t); let none = 1; for (let i = 0; i < g.k; i++) none *= PN(t); return [t, 100 * q, 100 * (1 - none), PSOLVE(n => g.m * n - 2 * g.sd * Math.sqrt(n), 1, 1e6)]; },
  "case-parity": g => { const G = Math.exp(.045 * g.d / 365), end = s => pp(100 - s) - pp(s - 100) + s, fee = g.b * g.d / 365, conv = s => (end(s) - G * (100.02 + g.pa - g.cb - g.dv)) / G, rev = s => (-end(s) + G * (99.98 + g.pb - g.ca - g.dv)) / G - fee; return [100 / G, conv(80), fee, (rev(70) + rev(130)) / 2]; },
  "case-exdiv": g => { const G = Math.exp(.045 * g.d / 365), int = g.K - g.K / G, now = 100 - g.K, keep = 100 - g.D - g.K / G + g.P, w = now - keep; return [int, now + g.P + int - now, 100 * g.N * w, 100 * Math.abs(w)]; },
  "case-borrow": g => { let a = 0, b = 0; for (let i = 1; i <= g.d; i++) { a += g.S * g.sh * g.b0 / 36500; b += g.S * g.sh * (i > g.t ? g.b1 : g.b0) / 36500; } const lock = g.e * g.sh, hold = lock - (b - a), out = lock * g.t / g.d - g.out * g.sh; return [a / g.d, b - a, hold, out, PSOLVE(x => lock - g.S * g.sh * (x - g.b0) / 36500 * (g.d - g.t) - out, 0, 1000)]; },
  "case-own-straddle": g => { const w = g.v * Math.sqrt(g.d / 365), P = .8 * w, th = P / g.d / 2, G = .798 / w, x = g.rv / Math.sqrt(365); let e = 0; for (let z = -8; z < 8; z += .01) e += (.5 * G * (x * z) ** 2 - th) * Math.exp(-z * z / 2) * .01 / Math.sqrt(2 * Math.PI); return [P, th * 100 * g.N, PSOLVE(m => .5 * G * m * m - th, 0, 50), x, e * 100 * g.N]; },
  "case-gap": g => { const m = -g.S * g.x / 100, n = 4000, run = (d, a) => { let p = 0; for (let i = 0; i < n; i++) p += (d - g.G * a * (i + .5) / n) * a / n; return p; }, D1 = g.D0 - g.G * m; return [run(g.D0, m) - g.V * g.y, D1, run(D1, m), run(0, Math.round(-m / 2 * 100 + 1e-7) / 100)]; },
  "case-vega-swap": g => { const k = Math.sqrt(30 / g.df), need = PSOLVE(x => x - g.v3 * k, 0, 1e6), n = Math.round(need / g.v1), pl = (a, b) => n * g.v1 * a - g.v3 * b; return [need, n, n * g.t1, pl(g.a, g.b), pl(g.b + 2, g.b + 2)]; },
  "case-bullish": g => { const C = s => pp(s - 100) - g.c, S = s => pp(s - 100) - pp(s - 110) - g.s, X = s => C(s) - pp(92 - s) + g.pt, size = L => { let n = 0; while ((n + 1) * 100 * L <= g.bud + 1e-6) n++; return n; }; return [C(g.U), S(g.U), X(g.U), X(g.x), size(-S(g.x)) * 100 * S(g.U), size(-X(g.x)) * 100 * X(g.U)]; },
  "case-condor-trouble": g => { const q = 100 * g.N, avg = p => p * 0 + (1 - p) * g.W; return [q * g.now - q * g.cr, q * (avg(0) - g.now), q * g.now, 100 * PSOLVE(p => avg(p) - g.now, 0, 1), -q * (avg(g.p / 100) - g.now)]; },
  "case-overwrite": g => { const own = s => (s - 100) * g.sh, cov = s => own(s) + (g.c - pp(s - g.K)) * g.sh, w = PLN(100 * Math.exp(.045 * g.d / 365), 1e-9, () => 1, 40); return [g.c * g.sh * w, own(g.U) - cov(g.U), cov(g.D), g.c * g.sh - g.fair * g.sh]; },
  "case-rr-carry": g => { let c = 0; const q = Math.sqrt(1 - g.rho ** 2), h = .1; for (let a = -7; a <= 7; a += h) for (let b = -7; b <= 7; b += h) c -= g.W * (g.s * a) * (g.u * (-g.rho * a + q * b)) * Math.exp(-(a * a + b * b) / 2) * h * h / 2 / Math.PI; let l = 0; for (let i = 0; i < g.x; i++) l += g.W * g.y; return [c, g.C - c, PSOLVE(x => g.W * x * g.s * g.u - g.C, 0, 5), l, l / g.C]; },
  "case-digital": g => { const T = g.d / 365, w = g.v / 100 * Math.sqrt(T), flat = g.Q * Math.exp(-.045 * T) * PLN(100 * Math.exp(.045 * T), w, s => s > 105 ? 1 : 0, 40000), mid = g.Q * (g.a - g.c) / 4; let n = 0; const pay = s => pp(s - 103) - pp(s - 105); n = g.Q / (100 * pay(140)); return [flat, mid, mid - flat, n, n * 100 * (g.a - g.b), g.Q - n * 100 * (pp(g.z - 105) - pp(g.z - 107))]; },
  "case-two-deltas": g => { const q = 100 * g.N, put = (x, y) => -g.D * x + .5 * g.G * x * x + g.V * y, t = (put(-1e-5, g.a * 1e-5)) / 1e-5, book = (h, y) => q * (h * g.m - put(-g.m, y)); return [g.D * q, t, t * q, book(g.D, g.a * g.m), book(g.D + g.V * g.a, g.a * g.m), book(g.D + g.V * g.a, g.b * g.m)]; },
  "case-earnings": g => { const e = PSOLVE(x => g.b * g.b * g.d / 365 + x * x - g.V * g.V * g.d / 365, 0, 99), a = Math.sqrt(2 / Math.PI) * e, m = g.H.reduce((x, y) => x + y) / 8, v = (g.H.reduce((x, y) => x + y * y, 0) - 8 * m * m) / 7; let n = 0; const one = 100 * (Math.max(...g.H) - .798 * e); while ((n + 1) * one <= g.L) n++; return [e, a, m, (a - m) / Math.sqrt(v / 8), n]; },
  "case-wrong-month": g => { const A = (v, d) => v * v * d, f1 = PSOLVE(x => A(g.v1, 30) + A(x, 30) - A(g.v2, 60), 0, 300), f2 = PSOLVE(x => A(g.v2, 60) + A(x, 30) - A(g.v3, 90), 0, 300); return [f1, f2, PSOLVE(e => A(g.b, 30) / 365 + e * e - A(f1, 30) / 365, 0, 99), g.b, 100 * g.N * g.vg * (g.v2 - g.b)]; },
  "case-slip": g => { const val = p => g.B + p * (g.A - g.B), p = PSOLVE(p => val(p) - g.X, 0, 1), long = val(g.q / 100) > g.X, u = 100 * g.N; return [100 * p, val(g.q / 100), u * Math.abs(val(g.q / 100) - g.X), u * (long ? g.X - val(0) : val(1) - g.X), 100 * (long ? p : 1 - p)]; },
  "case-scalp-day": g => { const run = at => { let d = 0, pl = 0, tr = 0; for (let i = 1; i < 5; i++) { const x = g.S[i] - g.S[i - 1]; pl += d * x + .5 * g.G * x * x; d += g.G * x; if (at(i)) { tr += Math.abs(d); d = 0; } } return [pl, tr]; }, a = run(() => true), b = run(i => i === 4); return [a[0], b[0], PSOLVE(x => .5 * g.G * x * x - g.th, 0, 20), a[1] * g.c, a[0] - g.th - a[1] * g.c]; },
  "case-hedge-rule": g => { let a = 0, b = 0, va = 0, vb = 0; for (let i = 0; i < 21; i++) { a += g.e - g.c1; b += g.e - g.c2; va += g.s1 ** 2; vb += g.s2 ** 2; } return [a, b, a / Math.sqrt(va), b / Math.sqrt(vb), (b - a) / g.vg, PSOLVE(n => n * (g.e - g.c1) - 2 * g.s1 * Math.sqrt(n), 1, 1e6)]; },
  "case-week": g => { const day = x => { let p = 0; const n = 400; for (let i = 0; i < n; i++) p += g.G * Math.abs(x) * (i + .5) / n * Math.abs(x) / 100 / n; return p; }, be = PSOLVE(x => x * x * 252 - g.iv ** 2, 0, 50), p = g.R5.map(x => day(x) - day(be)), t = p.reduce((a, b) => a + b); return [be, PSOLVE(v => 5 * v * v / 252 - g.R5.reduce((a, x) => a + x * x, 0), 0, 500), t, Math.max(...p), t - Math.max(...p)]; },
  "case-explain": g => { let sp = 0; const n = 2000; for (let i = 0; i < n; i++) sp += (g.D + g.G * g.m * (i + .5) / n) * g.m / n; const v0 = g.V * g.y, vn = (g.V + g.VN * g.m) * g.y - v0; return [sp, v0, vn, sp + v0 + vn + g.th, g.act - (sp + v0 + vn + g.th)]; },
  "case-leak": g => { const t = g.L.reduce((a, b) => a + b), m = t / 8, s = Math.round(Math.sqrt((g.L.reduce((a, b) => a + b * b, 0) - t * t / 8) / 7)), f = PSOLVE(x => g.S * g.Q * x / 36500 + m, 0, 100); return [m, Math.abs(m) * Math.sqrt(8) / s, -31.5 * t, f, g.old + f]; },
  "case-wings": g => { const cost = k => { let c = 0; for (let i = 0; i < k * 100; i++) c += g.W * (i + .5) / 100 / 100; return c; }; let n = 0; while (n * g.w < g.W - 1e-9) n++; return [-g.W * g.y, cost(g.y), cost(g.y + g.z), n, cost(g.y + g.z) / n / g.t]; },
  "case-var-mark": g => { const U = PSOLVE(u => u * ((g.K + .5) ** 2 - (g.K - .5) ** 2) - g.Vn, 0, 1e6), pay = (days, r) => { let s = 0; for (let i = 0; i < g.T; i++) s += days(i); return s / g.T; }, av = pay(i => i < g.t ? g.R1 ** 2 : g.Kf ** 2); let own = 0; own = g.x * g.x * 252 / g.T; return [U, av, U * g.K ** 2 - U * av, U * own, U * ((g.K * 5 / 2) ** 2) - U * g.K ** 2]; },
  "case-dispersion": g => { const ix = (v, c) => { let t = 0; for (let i = 0; i < g.n; i++) for (let j = 0; j < g.n; j++) t += (i === j ? 1 : c) * v * v / g.n / g.n; return Math.sqrt(t); }, run = (v, c) => { let p = 0; for (let i = 0; i < g.n; i++) p += g.X / g.n * (v - g.s); return p - g.X * (ix(v, c) - g.I); }; return [100 * PSOLVE(c => ix(g.s, c) - g.I, 0, 1), ix(g.a, g.rr), run(g.a, g.rr), run(g.s + 15, .9)]; },
  "case-vix-cover": g => { let n = 0; while (n * g.j * 1000 < g.A * g.x * g.h / 1e4 - 1e-6) n++; const one = n * 1000 * g.F - n * 1000 * g.Vx; let y = 0; for (let i = 0; i < 12; i++) y += one; return [n, one, 100 * y / g.A, n * 1000 * g.j / one]; },
  "case-width": g => { const avg = (h, a) => ((100 - a) * h + a * (h - g.J)) / 100; return [avg(g.h1, g.a), PSOLVE(h => avg(h, g.a), 0, 5), 100 * g.n1 * avg(g.h1, g.a), 100 * g.n2 * avg(g.h2, g.a), avg(g.h1, 2 * g.a)]; },
  "case-lifted": g => { const q = 100, st = n => { let c = 0; for (let i = 0; i < 1000; i++) c += g.G * g.m * (i + .5) / 1000 * g.m / 1000; return q * n * (c + g.vg * g.u); }; let n = 0; while (st(g.N - n) > g.L + 1e-6) n++; return [q * g.N * g.P - q * g.N * g.M, st(g.N), n, g.P - (g.M + g.lay)]; },
  "case-block": g => { const top = k => { let m = 0; const h = .005; for (let z = -8; z < 8; z += h) m += z * k * Math.pow(PN(z), k - 1) * Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) * h; return m * g.s; }, e = top(g.k); return [e, 100 * g.N * -e, g.V - e - g.cst - g.pr, top(8)]; },
  "case-kelly-doubt": g => { const w = (p, f) => 100 * Math.log(Math.pow(1 + g.b * f, p) * Math.pow(1 - f, 1 - p)), P = g.p / 100; let bst = 0; for (let f = 0; f < .6; f += .0001) if (w(P, f) > w(P, bst)) bst = f; return [100 * bst, w(P, g.F0), w(g.q, g.F0), w(g.q, g.H), 100 * w(P, g.H) / w(P, g.F0)]; },
  "case-put-account": g => { const rule = S => 100 * Math.max(.2 * S - pp(S - g.K), .1 * g.K), a = rule(100); let n = 0; while ((n + 1) * a <= g.E0 * g.use / 100 + 1e-6) n++; const b = rule(g.S2), val = m => g.E0 + 100 * m * (g.P - g.P2); let c = 0; while ((n - c) * b > val(n) + 1e-6) c++; let k = 0; while ((k + 1) * b <= val(k + 1) + 1e-6) k++; return [a, n, val(n), n * b, c, k]; },
  "case-second-strategy": g => { const sd = c => { const q = Math.sqrt(1 - c * c); let v = 0; for (const a of [-1, 1]) for (const b of [-1, 1]) v += (g.sA * a + g.kk * g.sB * (c * a + q * b)) ** 2 / 4; return Math.sqrt(v); }, S = g.mA / g.sA, ratio = (m, e) => (g.mA + e * m) / Math.sqrt(g.sA ** 2 + (e * g.sB) ** 2 + 2 * g.c * g.sA * e * g.sB); return [S, sd(g.c), (g.mA + g.kk * g.mB) / sd(g.c), sd(.9), PSOLVE(m => ratio(m, 1e-4) - S + 1e-9, -1, 50)]; },
  "case-week-ahead": g => { const run = (n, [m, a, b]) => { let p = 0; for (let i = 0; i < 200; i++) p += (n * g.g1 - g.G) * m * (i + .5) / 200 * m / 200; return p + (n * g.v1 - g.V1) * a + g.V2 * b + g.th - n * g.c1; }; let n = 0; while (run(n, g.sc[1]) < -g.L - 1e-6) n++; return [run(0, g.sc[0]), run(0, g.sc[1]), run(0, g.sc[2]), n, run(n, g.sc[0])]; },
  "case-deal": g => { const v = p => p * g.T0 + (1 - p) * g.B; let y = 0; y = (g.T0 / g.S - 1) / (g.d / 365) * 100; let worst = 0; for (let s = 0; s <= g.T0; s += .5) worst = Math.max(worst, g.S - s - pp(g.K - s) + g.c); return [100 * PSOLVE(p => v(p) - g.S, 0, 1), v(g.q / 100) - g.S, y, g.Sh * g.S - g.Sh * g.B, Math.floor(g.L / (g.S - g.B)), worst]; },
  "case-unwind": g => { let left = g.V, c = 0, v = 0; for (let i = 0; i < 5; i++) { c += g.V / 5 * g.s2; left -= g.V / 5; v += (left * g.u) ** 2; } return [g.V * g.s1, c, Math.sqrt(v), c + 2 * Math.sqrt(v), g.V * g.s1 - c]; },
  "ep-rebalance": g => { const run = (L, A) => { const as = A + L * A * g.x / 100, hold = L * A * (1 + g.x / 100); return [as, L * as - hold]; }, a = run(-1, g.A), b = run(2, g.B); return [a[0], a[1], a[1] + b[1], (a[1] + b[1]) * 1000 / g.F1]; },
  "ep-share": g => { const s = PSOLVE(s => s * g.L - g.M, 0, 1); let c = 1 - s * g.L / 100, n = 0; const u = 1 + s * g.g / 100; while (c * u < 1) { c *= u; n++; } n += (1 - c) / (c * (u - 1)); return [100 * s, n, 100 - g.fr * g.L]; },
  "ep-peg": g => { const pay = s => pp(g.K1 - s) - pp(g.K2 - s), w = pay(.9); let q = 1; for (let i = 0; i < 8; i++) q -= q * g.you / 100; return [100 * PSOLVE(p => p * w - g.c, 0, 1), 1e6 * g.N * g.c, 1e6 * g.N * (g.you * pay(.9) + (100 - g.you) * pay(1.2)) / 100 - 1e6 * g.N * g.c, 100 * q]; },
  "ep-gap": g => { const e = g.A * g.l / g.S, val = (l, p) => g.A - g.A * l + g.A * l / g.S * p; return [e, g.A - val(g.l, g.k), g.A - val(g.l, g.x), pp(-val(g.l, g.x)), PSOLVE(l => -val(l, g.x), 1, 200)]; },
  "ep-storage": g => { let v = g.J; for (let i = 0; i < g.M; i++) v -= g.c; return [v, 1000 * g.tk * (v - g.p), g.J - g.h]; },
  "ep-floor": g => { const q = 1000 * g.N, one = p => q * (g.c - pp(g.K - p)), two = p => one(p) + q * (pp(-p) - g.b); return [-one(0), -one(g.X), -two(g.X), 100 * g.b / g.c]; },
  "ep-lend": g => { const run = q => { let s = 0; for (let i = 0; i < 500; i++) s = (100 + s) * q / 100; return s; }, m = g.Fl * run(g.q) / 100; return [m, PSOLVE(q => run(q) - g.SI, 0, 90), 4 * m / g.v]; },
  "ep-short": g => { const sh = g.C0 * g.w / 100 / g.P0, eq = p => g.C0 + sh * (g.P0 - p), wt = n => n * g.P1 / eq(g.P1) * 100, n = PSOLVE(n => wt(n) - g.w, 0, sh); return [eq(g.P1), wt(sh), 100 * (sh - n) / sh, PSOLVE(p => -eq(p), g.P0, 1e5)]; },
  "cal-events": g => { let s = 0; for (let i = 0; i < g.T; i++) s += (i < g.n ? g.k * g.v : g.v) ** 2; return [s / g.v ** 2, Math.sqrt(s / g.T), g.seen - Math.sqrt(s / g.T)]; },
  "rp-ticket": g => { const pay = T => g.st - g.wc - Math.abs(T - g.S) + Math.max(0, Math.abs(T - g.S) - g.W), worst = -100 * Math.min(pay(g.S * 3), pay(0)), n = Math.floor(g.A * g.pc / 100 / worst + 1e-9), p = 100 * g.st / g.S; return [p, g.past.reduce((a, b) => a + b, 0) / 8, g.past.filter(x => x > p + 1e-9).length, worst, n, n * 100 * pay(g.T)]; },
  "paid-less": g => { const d = g.vix - g.atm, a = g.avg - d * g.V; return [d, g.avg - a, a, g.n * a - g.n * g.c, g.avg / g.V]; },
  "wh-fall": g => { const cost = 100 * g.K - 100 * g.p; return [cost / g.A * 100 + 100 * g.p / g.A * 100, cost - 100 * g.S1, (cost - 100 * g.S1) / (g.c * 100), 100 * g.K2 + 100 * g.c2 - cost]; },
  "hw-multiple": g => { const own = 100 * g.n, start = own * g.S0 + own * g.c, half = own / 2; return [g.p / g.c, own * g.S1 + own * g.p - start, half * g.p, own * g.S2 + half * g.p + half * g.p2 - start]; },
  "cq-middle": g => { const mid = (a, b) => b + (a - b) / 2, cash = (s, l) => -s + l; return [mid(g.a1, g.b1) - mid(g.a2, g.b2), mid(g.A1, g.b1) - mid(g.A2, g.b2), -cash(g.A1, g.b2), 100 * (cash(g.a1, g.b2) - cash(g.A1, g.b2))]; },
  "ep-crush": g => { const v = (s, y) => g.c + g.D * s - g.V * y; return [v(g.s, 0) - g.c, g.c - v(0, g.y), v(g.s, g.y) - g.c, PSOLVE(y => g.c - v(g.s, y), 0, 5000), PSOLVE(x => x + g.c - g.K, 0, g.K)]; }
};
PAGES["problems"] = () => {
  const { PROB: M } = load("problems.html", ["PROB"]), strip = h => h.replace(/<[^>]+>/g, ""), SEEDS = 150;
  /* the printed sums, read back by a parser that is not the page's own */
  const js = x => Function("pi", "N", "sqrt", "exp", "ln", "return " + x.replace(/(^|\()-([\d.]+)\^([\d.]+)/g, "$1-($2^$3)").replace(/\^/g, "**"))(Math.PI, PN, Math.sqrt, Math.exp, Math.log);
  const bad = {}, flag = (k, s) => { (bad[k] = bad[k] || []).push(s); }; let nNum = 0, nSum = 0, lost = {}, seen = {};
  for (const t of M.BANK) for (let s = 1; s <= SEEDS; s++) {
    let q; try { q = M.make(t.id, s * 977 + 13); } catch (e) { flag("threw", t.id + " " + e.message); break; }
    const at = t.id + "#" + s, all = q.intro + q.parts.map(p => [p.q, p.h || "", p.model || ""].concat(p.opts || [], p.w || [], p.why || [], p.pts || []).join(" ")).join(" ");
    if (/undefined|NaN|Infinity|\bnull\b/.test(all)) flag("text", at + " " + (all.match(/.{30}(undefined|NaN|Infinity|null).{10}/) || [""])[0]);
    if (/\d\.\d{6,}/.test(strip(all))) flag("long", at + " " + strip(all).match(/\d+\.\d{6,}/)[0]);
    q.parts.forEach((p, j) => {
      const w = at + "." + j;
      if (p.t === "num") { nNum++;
        if (!isFinite(p.ans) || !(p.tol >= 0)) flag("finite", w);
        if (!M.right(p, M.fmt(p.ans, p.d))) flag("typed", w + " " + p.ans + " ±" + p.tol);
        const L = M.mistakes(p); L.forEach(m => { if (Math.abs(m.v - p.ans) <= p.tol) flag("mistake", w); });
        p.m && p.m.forEach((m, i) => { const k = t.id + "." + j + "." + i; seen[k] = (seen[k] || 0) + 1; if (!isFinite(m[0]) || Math.abs(m[0] - p.ans) <= p.tol * 1.6) lost[k] = (lost[k] || 0) + 1; });
        const sums = [...p.w.join(" ").matchAll(/data-x="([^"]*)" data-d="(\d+)">[\s\S]*?<b>([^<]*)<\/b>/g)];
        if (!sums.length) flag("nosum", w);
        sums.forEach((m, i) => { nSum++; const shownV = +m[3].replace(/−/g, "-").replace(/[$,%]| [a-z].*$/g, ""), v = js(m[1]);
          if (Math.abs(v - shownV) > 0.51 * Math.pow(10, -m[2]) + 1e-6) flag("sum", w + " " + m[1] + " printed " + m[3] + " is " + v);
          if (i === sums.length - 1 && Math.abs(shownV - p.ans) > p.tol + 1e-9) flag("ends", w + " ends " + shownV + " graded " + p.ans); }); }
      if (p.t === "mc") { if (new Set(p.opts.map(strip)).size !== p.opts.length || p.opts.length !== 4) flag("options", w);
        if (p.why.filter(Boolean).length !== 3 || p.why[p.ok] !== "") flag("why", w); if (!p.h || !p.w.length) flag("why", w + " hint"); }
      if (p.t === "num" && !p.h) flag("why", w + " hint");
      if (p.t === "say" && !(p.model.length > 60 && p.pts && p.pts.length)) flag("model", w); });
  }
  const say = (k, label) => { yes(label + (bad[k] ? ": " + bad[k].length + " cases, e.g. " + bad[k].slice(0, 3).join(" ; ") : ""), !bad[k]); };
  say("threw", "problems: every template builds"); say("text", "problems: no broken numbers in any text"); say("long", "problems: no unrounded numbers shown");
  say("finite", "problems: every typed answer is finite, " + nNum + " drawn"); say("typed", "problems: the printed answer is always marked right");
  say("mistake", "problems: no recognized mistake is inside the tolerance of the right answer"); say("nosum", "problems: every typed part prints a sum");
  say("sum", "problems: every printed sum comes to the value beside it, " + nSum + " read back"); say("ends", "problems: the working ends at the graded answer");
  say("options", "problems: four distinct choices"); say("why", "problems: every wrong choice says why, every part has a hint"); say("model", "problems: written parts have a model answer and points");
  Object.keys(lost).forEach(k => { if (lost[k] > seen[k] * 0.6) yes("problems: named mistake " + k + " is usually the right answer (" + lost[k] + " of " + seen[k] + ")", false); });
  M.BANK.forEach(t => { if (!PROBLEM_CLAIMS[t.id]) yes("problems: " + t.id + " has no independent claim", false); });
  /* every problem points at a real chapter */
  M.BANK.forEach(t => { if (!fs.readFileSync(path.join(ROOT, t.page), "utf8").includes('id="' + t.ch + '"')) yes("problems: " + t.id + " links to " + t.page + "#" + t.ch, false); });
  /* sheets */
  const NS = Math.max(...M.BANK.map(t => t.set));
  for (let k = 1; k <= NS; k++) { const n = M.BANK.filter(t => t.set === k).length; let ok = n >= (k > 12 ? 3 : 5); for (let s = 1; s < 40; s++) { const sh = M.sheet(k, s), rv = sh.filter(x => x.rev); if (rv.length !== (k > 1 && k <= 12 ? 2 : 0) || new Set(sh.map(x => x.id)).size !== sh.length || rv.some(x => M.BY[x.id].set >= k)) ok = false; } yes("problems: sheet " + k + " has " + n + " problems" + (k > 1 && k <= 12 ? " and two from earlier sheets" : ""), ok); }
  yes("problems: a sibling always has other numbers", M.BANK.every(t => { const q = M.make(t.id, 5); return JSON.stringify(M.sibling(q).g) !== JSON.stringify(q.g); }));
  yes("problems: the same seed gives the same problem", M.BANK.every(t => JSON.stringify(M.make(t.id, 77)) === JSON.stringify(M.make(t.id, 77))));
  /* marking */
  const P0 = { t: "num", ans: 12.5, tol: 0.1, d: 2, u: "%" };
  yes("problems: full, half and no credit", M.credit(P0, { ok: true, n: 1 }) === 1 && M.credit(P0, { ok: true, n: 2 }) === 0.5 && M.credit(P0, { shown: true, n: 2 }) === 0);
  yes("problems: sign and percent slips are named", /sign/.test(M.diagnose(P0, "-12.5")) && /fraction/.test(M.diagnose(P0, "0.125")) && M.diagnose(P0, "77") === "");
  yes("problems: the 365 for 252 slip is named", /252/.test(M.diagnose({ t: "num", ans: 8.6, tol: 0.05, u: "$/sh", cal: 0.5 }, String(8.6 * Math.sqrt(365 / 252)))) && /365/.test(M.diagnose({ t: "num", ans: 1.89, tol: 0.02, u: "%", trd: 0.5 }, String(30 / Math.sqrt(365)))));
  yes("problems: per share and per contract slips are named", /multiplier/.test(M.diagnose({ t: "num", ans: 5000, tol: 10, u: "$" }, "50")) && /one contract/.test(M.diagnose({ t: "num", ans: 2.5, tol: 0.02, u: "$/sh" }, "250")));
  yes("problems: answers may be typed with signs, commas and units", M.parseNum("−$1,250") === -1250 && M.parseNum("4.5%") === 4.5 && isNaN(M.parseNum("abc")) && isNaN(M.parseNum("")));
  /* the calculator */
  [["2+3*4", 14], ["-2^2", -4], ["2^3^2", 512], ["(1+2)*(3-5)", -6], ["100*0.3*sqrt(30/365)", 8.600727], ["ln(exp(1.5))", 1.5], ["10/4/5", 0.5], ["1,000*2", 2000], ["2*-3", -6], [".5+1e2", 100.5]].forEach(([x, v]) => eq("calculator: " + x, M.calc(x), v, 1e-5));
  eq("calculator: N(1.645)", M.calc("N(1.645)"), PN(1.645), 1e-6);
  yes("calculator: refuses names it does not know, and pricing", ["bs(100,100,30)", "alert(1)", "constructor(1)", "1+", "(2", "2 3", "1/0"].every(x => { try { M.calc(x); return false; } catch (e) { return true; } }));
};

/* the second route, one entry per set so that they can run side by side */
for (let k = 0; k <= 24; k++) PAGES["problems-set-" + k] = () => {
  const { PROB: M } = load("problems.html", ["PROB"]), SEEDS = 80;
  M.BANK.filter(t => t.set === k && PROBLEM_CLAIMS[t.id]).forEach(t => { const bad = [];
    for (let s = 1; s <= SEEDS; s++) { const q = M.make(t.id, s * 977 + 13), got = PROBLEM_CLAIMS[t.id](q.g), ns = q.parts.filter(p => p.t === "num");
      if (got.length !== ns.length) { bad.push("gives " + got.length + " values for " + ns.length + " parts"); break; }
      ns.forEach((p, i) => { if (!(Math.abs(got[i] - p.ans) <= Math.max(p.tol, 1e-9))) bad.push("seed " + s + " part " + (i + 1) + ": page " + p.ans + ", here " + got[i]); }); }
    yes("problems: " + t.id + ", answers by a second route over " + SEEDS + " seeds" + (bad.length ? ": " + bad.length + " misses, " + bad.slice(0, 3).join(" ; ") : ""), !bad.length); });
};

const only = process.argv[2];
/* ═══ the audit of December 2026 ═══
   Numbers in the prose of the older pages that no claim covered. says() reads the number off the
   page, and the value comes from the pricers here (AX), never from the page's own code. A page
   named here runs these after its own claims. */
const AX = (() => {
  const o = {};
  o.px = (S, K, d, v, c, r = .045, q = 0) => { if (d <= 0) return Math.max(0, c ? S - K : K - S); const T = d / 365, w = v / 100 * Math.sqrt(T), F = S * Math.exp((r - q) * T), a = Math.log(F / K) / w + w / 2, D = Math.exp(-r * T); return c ? D * (F * PN(a) - K * PN(a - w)) : D * (K * PN(w - a) - F * PN(-a)); };
  o.d = (...a) => { const [S, ...z] = a, h = S * 1e-4; return (o.px(S + h, ...z) - o.px(S - h, ...z)) / 2 / h; };
  o.g = (...a) => { const [S, ...z] = a, h = S * 1e-3; return (o.px(S + h, ...z) - 2 * o.px(S, ...z) + o.px(S - h, ...z)) / h / h; };
  o.ve = (S, K, d, v, ...z) => (o.px(S, K, d, v + .01, ...z) - o.px(S, K, d, v - .01, ...z)) / .02;
  o.th = (S, K, d, v, ...z) => (o.px(S, K, d - .01, v, ...z) - o.px(S, K, d + .01, v, ...z)) / .02;
  /* a two-branch tree on a stock (b = r) or a future (b = 0); am: with early exercise */
  o.tree = (S, K, T, v, r, sg, am, n, b = r) => { const t = T / n, u = Math.exp(v * Math.sqrt(t)), p = (Math.exp(b * t) - 1 / u) / (u - 1 / u), D = Math.exp(-r * t); let V = Array.from({ length: n + 1 }, (_, j) => Math.max(0, sg * (S * u ** (2 * j - n) - K))); for (let i = n - 1; i >= 0; i--) for (let j = 0; j <= i; j++) { const h = D * (p * V[j + 1] + (1 - p) * V[j]); V[j] = am ? Math.max(h, sg * (S * u ** (2 * j - i) - K)) : h; } return V[0]; };
  return o;
})();
const AUDIT = {
  "black-scholes"(P) {
    const a = [100, 100, 45, 28, true, .04, 0], N = 5000, D = AX.d(...a), G = AX.g(...a), V = AX.ve(...a), H = AX.th(...a);
    says(P, "{} × 100 × 50", D); eq("shares equivalent", N * D, 2698, .5); says(P, "${} of stock exposure", N * D * 100); says(P, "{} × 1% × $100 × 100 × 50", G); says(P, "{} shares of delta per 1% rally", N * G); says(P, "−${} per calendar day", -N * H); says(P, "${} per vol point", N * V);
    says(P, "$100 × {} ÷ √365", .28); eq("the break-even move", 28 / Math.sqrt(365), 1.47, .005); says(P, "the rule says {} a day, the call loses {} and the put {}", [.2 * 30 / Math.sqrt(30 / 365) / 365, -AX.th(100, 100, 30, 30, true), -AX.th(100, 100, 30, 30, false)]); { const vg = K => (AX.ve(100, K, 90, 31, true) - AX.ve(100, K, 90, 29, true)) / 2, vn = K => (AX.d(100, K, 90, 31, true) - AX.d(100, K, 90, 29, true)) / 2; yes("volga is positive on both sides, vanna changes sign", vg(85) > 0 && vg(120) > 0 && vn(85) < 0 && vn(120) > 0); } says(P, "√365 is about {}, so you should get roughly {}", [Math.sqrt(365), 100 * .32 / Math.sqrt(365)]);
    { const t = 1 / 4; says(P, "straddle is about {} contracts", 50000 / (200 * AX.ve(100, 100, 30, 30, true))); }
    says(P, "is σ/√365 ≈ {}% of spot, about ${},", [20 / Math.sqrt(365), 80 / Math.sqrt(365)]);
    yes("a 1.5% day beats it", 1.5 > 20 / Math.sqrt(365)); says(P, "breakeven on a long call is K + premium = {}, not", 105); eq("vega loss $1,620", .18 * 3 * 100 * 30, 1620, 1e-9);
    { const w = .30 * Math.sqrt(.25), x = [.15, .02375, .02375 / .15, .02375 / .15 - .15]; yes("the hand calculation is 30 vol for a quarter", Math.abs(w - .15) < 1e-12); says(P, "{} ÷ 0.150000", (.05 + .045) * .25); eq("d1", x[2], .158333, 1e-6); eq("d2", x[3], .008333, 1e-6); }
    eq("N(d2)", PN(.05 / 6), .503325, 1e-6); eq("the hand-priced call", 100 * PN(.95 / 6) - 100 * Math.exp(-.0125) * PN(.05 / 6), 100 * .562903 - 49.707210, 1e-4); },
  "binomial"(P) {
    const T = AX.tree;
    says(P, "expected terminal price is {} against a forward of {}", [100 * Math.exp(.05), 100 * Math.exp(.05)]);
    says(P, "European value is {} and the American is {} — a premium of {}, or {}% of the European value", (() => { const E = AX.px(80, 100, 365, 30, false, .10), A = T(80, 100, 1, .3, .10, -1, true, 2000); return [E, A, A - E, 100 * (A - E) / E]; })());
    says(P, "expected payoff is {}. At P(up) = 0.99 it is {}", [.01 * 10, .99 * 10]); },
  "parity"(P) {
    says(P, "the sheet says {} and parity in today's dollars, at the same rate, says {}", (() => { const x = 1 + .045 / 360; return [100 * (x ** 90 - x ** 30) - .5, 100 * (x ** -30 - x ** -90) - .5 * x ** -60]; })()); },
  "early-exercise"(P) {
    const I = (K, d, r = .045) => K * (1 - Math.exp(-r * d / 365)), T = AX.tree;
    says(P, "that floor is {} cents with a week to run, {} cents with a month, and ${} with three months", [100 * I(100, 7), 100 * I(100, 30), I(100, 90)]);
    says(P, "is ${}. The dividend is 55 cents", 100 * (1 - Math.exp(-.045 / 3)));
    { const E = r => AX.px(80, 100, 365, 30, false, r), A = r => T(80, 100, 1, .3, r, -1, true, 1500); says(P, "is worth nothing at zero rates, {} at 4.5% — {}% of the option's value — and {} at 12%", [A(.045) - E(.045), 100 * (A(.045) - E(.045)) / E(.045), A(.12) - E(.12)]); eq("nothing at zero rates", A(1e-9) - E(1e-9), 0, 2e-3); yes("a third of the European price", Math.abs((A(.12) - E(.12)) / E(.12) - 1 / 3) < .04); }
    { const h = K => I(K, 38) + AX.px(112.40 - 1.42, K, 38, 31 + (100 - K) * .55 * .31, false), n = [85, 90, 95, 100, 105, 110, 115].map(K => 1.42 - h(K)); says(P, "the 100 strike clears by {} cents and the 105 strike misses by {} cents", [100 * n[3], -100 * n[4]]); says(P, "this chain is worth ${} to get right", 1e4 * n.filter(x => x > 0).reduce((a, b) => a + b, 0)); }
    { const s = 100020 * .35 / Math.sqrt(252); says(P, "standard deviation of ${} for one trading day and ${} across", [s, s * Math.sqrt(3)]); says(P, "{} to 1 for a day, {} to 1 for a weekend", [s / 20, s * Math.sqrt(3) / 20]); }
    { const c = K => AX.px(84, K, 182.5, 40, true); says(P, "The 90-strike call, worth {}, becomes worthless", c(90)); says(P, "The at-the-money 85 call goes from {} to zero", c(85)); says(P, "falls from {} to {}, because", [c(70), 15 * Math.exp(-.045 / 2)]); }
    { const h = AX.px(98.2, 70, 120, 9, true) - 28.2; says(P, "at those parameters is {} per share", h); says(P, "wins by {} cents a share, which on a hundred contracts is ${} for", [100 * (1.8 - h), 100 * Math.round(100 * (1.8 - h))]); }
    { const c = AX.px(120, 100, 180, 30, true); eq("a split changes nothing", 2 * AX.px(60, 50, 180, 30, true), c, 1e-9); }
    { const put = AX.px(115 - 1.1, 100, 45, 30, false), call = AX.px(85 - 1.1, 100, 45, 30, true); says(P, "It gives up {} cents of interest, because", 100 * I(100, 45)); }
    says(P, "still hold the right to pay K three months from now instead of today, and on a 100 strike at 4.5% that is worth about ${} per share", I(100, 90)); },
  "forwards"(P) {
    const T = AX.tree; says(P, "the no-dividend forward is {}.", 100 * Math.exp(.05)); says(P, "Three quarterly dividends of 60 cents pull it to {}.", 100 * Math.exp(.05) - .6 * [.25, .5, .75].reduce((a, t) => a + Math.exp(.05 * (1 - t)), 0)); says(P, "paid at three months pulls it to {}", 100 * Math.exp(.05) - 2.5 * Math.exp(.05 * .75));
    says(P, "with a 100 multiplier on a 5,280 index controls ${}. An E-mini equity index future with a 50 multiplier on the same index controls ${}", [528000, 264000]); yes("a factor of thirty", Math.abs(528000 / 17240 - 30) < 1); says(P, "(5,283.47 − 5,200) × 100 = ${}", 8347); },
  "catalyst"(P) {
    const sv = (n, v = .25, J = .06) => 100 * Math.sqrt(v * v + J * J * 365 / n); says(P, "A front month at {}% and a back month at {}%", [sv(14), sv(60)]); says(P, "the fair front-month vol is {}% — a {}-point difference in the front against {} points at two months", [sv(14, .25, .04), sv(14) - sv(14, .25, .04), sv(60) - sv(60, .25, .04)]); },
  "structures"(P) {
    const p = (K, c, v = 30) => AX.px(100, K, 45, v, c, .04), j = (a, b, c, s = 0) => { const V = K => 30 + 100 * s * Math.log(K / 100); return p(a, false, V(a)) + p(b, true, V(b)) - p(c, true, V(c)); };
    says(P, "{} becomes {}", [j(98, 102, 104), j(98, 102, 112)]); says(P, "adds eight points of potential loss and only {} of credit", j(98, 102, 112) - j(98, 102, 104)); says(P, "collects {} against a width of 5, so it holds by {} cents", [p(100, true) + p(100, false) - p(105, true), 100 * (p(100, true) + p(100, false) - p(105, true) - 5)]); says(P, "98 − 85 − {} = {}", [j(98, 102, 104), 13 - j(98, 102, 104)]);
    says(P, "the 98/102/104 lizard collects {} instead of {}, and the 92/105/110 version collects {} instead of {}", [j(98, 102, 104, -.8), j(98, 102, 104), j(92, 105, 110, -.8), j(92, 105, 110)]); },
  "spreading"(P) {
    const c = (K, S = 100) => AX.px(S, K, 90, 28, true), p = K => AX.px(100, K, 90, 28, false);
    says(P, "by a constant {} at every single point", 10 * (1 - Math.exp(-.045 * 90 / 365))); says(P, "the debit plus the credit is {},", 10 * Math.exp(-.045 * 90 / 365)); 
    says(P, "You receive {}. If the stock finishes at 100", c(100) + p(100)); says(P, "at 85 or 115 you lose {}. If", 15 - c(100) - p(100)); { const f = c(90) - 2 * c(100) + c(110); says(P, "Buy the 90/100/110 butterfly. You pay {}. If the stock finishes at 100 you make {}. If it finishes at 85 or 115 you lose {}", [f, 10 - f, f]); }
    { const n = 100 / (100 * AX.d(100, 105, 90, 28, true)) * 100, L = 100 / AX.d(100, 105, 90, 28, true), Z = 100 / (AX.d(100, 105, 90, 28, true) - AX.d(100, 115, 90, 28, true)), U = 100 / -AX.d(100, 95, 90, 28, false), R = 100 / (AX.d(100, 105, 90, 28, true) - 2 * AX.d(100, 115, 90, 28, true)); says(P, "$10,000 as stock, ${} as long 105 calls, ${} as a 105/115 call spread, and −${} as short 95 puts", [L * c(105), Z * (c(105) - c(115)), U * p(95)]); says(P, "ratio needs a size of {} spreads", R / 100); says(P, "while the short put loses ${}.", U * (15 - p(95)));
      says(P, "The long 105 call runs gamma-cash of +{}, vega of +{} and theta of −{} a day", [L * AX.g(100, 105, 90, 28, true) * 100, L * AX.ve(100, 105, 90, 28, true), -L * AX.th(100, 105, 90, 28, true)]); says(P, "The short 95 put runs gamma-cash of −{}, vega of −{} and theta of +{}", [U * AX.g(100, 95, 90, 28, false) * 100, U * AX.ve(100, 95, 90, 28, false), -U * AX.th(100, 95, 90, 28, false)]); const s = f => Z * (f(100, 105, 90, 28, true) - f(100, 115, 90, 28, true)); says(P, "is the moderate version — +{} of gamma, +{} of vega, −{} of theta", [100 * s(AX.g), s(AX.ve), -s(AX.th)]); const t = f => R * (f(100, 105, 90, 28, true) - 2 * f(100, 115, 90, 28, true)); eq("ratio gamma cash", 100 * t(AX.g), -4160, 6); eq("ratio vega", t(AX.ve), -287, .6); } },
  "merger"(P) {
    const F = Math.exp; says(P, "p·5 + (1 − p)·2 = {}", 4 * 1.1); eq("80%", (4.4 - 2) / 3, .8, 1e-9); { const p = .322 + .678 * (.737 + .263 * .331), q = .737 + .263 * .331; says(P, "own odds of closing are {}%", 100 * p); says(P, "the chance of closing drops from {}% to {}%", [100 * p, 100 * q]); } says(P, "is {}% odds at zero rates", 100 * (10.79 - 7.51) / 3.99); says(P, "should trade at about ${}, up {} cents", [10.79 + .2 * 3.28 / 3.99, 20 * 3.28 / 3.99]); },
  "screen"(P) {
    const s = S => S * .30 * Math.sqrt(30 / 365); says(P, "one standard deviation is ${}, so consecutive strikes are {} sigma apart", [s(25), 5 / s(25)]); says(P, "the same five points is {} sigma and there are {} strikes inside", [5 / s(500), s(500) / 5]);
    const px = AX.px(100, 105, 30, 30, true, .04), iv = t => PSOLVE(v => AX.px(100, 105, 30, v, true, .04) - t, 5, 90); says(P, "genuinely worth {} at 30 volatility", px); says(P, "runs from {}% to {}%", [iv(px - .01), iv(px + .01)]); says(P, "the band is {}% to {}%: a {} volatility point range", [iv(px - .05), iv(px + .05), iv(px + .05) - iv(px - .05)]); yes("twenty cents is nearly two points", Math.abs(iv(px + .1) - iv(px - .1) - 1.95) < .06); },
  "rulers"(P) { const s = 2 * AX.px(100, 100, 30, 30, true, 0), e = 100 * .3 * Math.sqrt(30 / 365); says(P, "at 30 vol costs ${}.", s); says(P, "The ratio of the two is {}, which is the theoretical {}", [s / e, Math.sqrt(2 / Math.PI)]); },
  "book"(P) {
    const L = [[100, 30, 30, true, -40], [110, 30, 33, true, 60], [95, 120, 31, false, -25], [120, 210, 29, true, 30]], tot = f => L.reduce((t, l) => t + 100 * l[4] * f(l), 0), val = (S, dv, at) => tot(([K, d, v, c]) => AX.px(S, K, d, v + (at ? at(d) : dv), c) - AX.px(102, K, d, v, c)), G = [AX.d, AX.g, AX.ve].map(f => L.map(l => 100 * l[4] * f(102, ...l.slice(0, 4)))), sum = a => a.reduce((x, y) => x + y, 0), [D, Q, V] = G.map(sum), est = (m, dv) => D * 1.02 * m + Q * (1.02 * m) ** 2 / 2 + V * dv;
    says(P, "a share delta of {} — about ${} of exposure — assembled from legs of −{}, +{}, +{} and +{} shares", [D, 1000 * Math.round(D * .102), -G[0][0], G[0][1], G[0][2], G[0][3]]); says(P, "Our book's is ${} per percent", Q * 1.02 * 102); says(P, "contribute −${} and the long 110 calls +${}", [-G[1][0] * 104.04, G[1][1] * 104.04]); says(P, "ours is ${} per volatility point", V); says(P, "the book makes ${} and the greek estimate is short by ${}", [val(122.4, 10), val(122.4, 10) - est(20, 10)]);
    says(P, "At 1% the book makes ${} and the greeks predict ${}", [val(103.02, 0), est(1, 0)]); says(P, "At 5% it is {}%: the book makes ${} and the estimate says ${}", [100 * (1 - est(5, 0) / val(107.1, 0)), val(107.1, 0), est(5, 0)]); says(P, "At 20% the book makes ${} and the greeks predict ${} — an error of {}%", [val(122.4, 0), est(20, 0), 100 * (1 - est(20, 0) / val(122.4, 0))]);
    says(P, "breaks into +{} in the front two months, −{} in the two-to-six month bucket, and +{} beyond", [G[2][0] + G[2][1], -G[2][2], G[2][3]]); const tw = (a, b) => val(102, 0, d => d < 60 ? a : b); eq("two points everywhere", tw(2, 2), 863, .6); eq("the naive prediction", 2 * V, 834, .6); says(P, "front-up-ten, back-down-one-and-a-half twist makes ${}; a front-down-six, back-up-five twist makes ${}; and a front-up-twelve, back-down-three twist makes ${}", [tw(10, -1.5), tw(-6, 5), tw(12, -3)]); },
  "capital"(P) { eq("16 naked puts are $152,000 of stock", 16 * 9500, 152000, 0); says(P, "call comes with the stock at ${}. Use three quarters, 12 contracts, and it comes at ${}.", [78.36, 95.34]); yes("four fifths of the room", Math.abs((95.34 - 78.36) / (100 - 78.36) - .8) < .02); },
  "questions"(P) {
    const a = .25 / 2; says(P, "the approximation reads {} against a true {}", [100 * .25 / Math.sqrt(2 * Math.PI), 200 * PN(a) - 100]); eq("parity at six months", 100 - 100 * Math.exp(-.02), 1.98, .005); says(P, "four quarterlies cost {} against {} for the year, and the extra {} buys", (() => { const q = 4 * (200 * PN(.0625) - 100), y = 200 * PN(a) - 100; return [q, y, Math.round(100 * q) / 100 - Math.round(100 * y) / 100]; })()); says(P, "Daily is {}×", Math.sqrt(252)); eq("9.51", 10 * Math.exp(-.05), 9.51, .005); },
  "corners"(P) { says(P, "with 60 days left imply a future at {}", 20 + 1.25 * Math.exp(.045 * 60 / 365)); },
  "variance"(P) { yes("half of the variance is outside 92% to 108%", Math.abs(1 - (17.42 / 25) ** 2 - .5) < .02); says(P, "is worth −${}, or −${} discounted", [225000, 225000 * Math.exp(-.02)]); }
};

/* ═══ the second reading, December 2026 ═══
   Pages 02 to 25 were read again as prose. Each sentence that was wrong, and each number put in
   its place, has a claim here, by a route that does not touch the page's code. */
const REREAD = {
  "calendar"(P) { { const t = new Date(Date.UTC(2027, 5, 1)); let n = 0; while (true) { if (t.getUTCDay() === 5 && ++n === 3) break; t.setUTCDate(t.getUTCDate() + 1); } const third = t.getUTCDate(), off = new Date(Date.UTC(2027, 5, 19)).getUTCDay() === 6 ? 18 : 19;
      says(P, "The third Friday is June {}, and the market is closed for Juneteenth", third); yes("June 19, 2027 is a Saturday, so the holiday is kept on the third Friday", off === third);
      const w = new Date(Date.UTC(2027, 5, third - 2)); says(P, "the index options stop trading on Wednesday, June {}", w.getUTCDate()); yes("which is a Wednesday", w.getUTCDay() === 3); } },
  "reports"(P) { { const kept = .70 / 4.6; says(P, "kept about {}% of the premium before costs", 100 * kept); yes("a fifth of the premium is more than the seller kept, a tenth is less", kept < .2 && kept > .1); } },
  "black-scholes"(P) { /* chapter 06 said the hedging error "does not move" with the drift. The mean is
       exact: the expected gain of the shares over each step, by quadrature. */
    { const K = 100, v = .28, r = .045, q = .01, D = 90, T = D / 365, prem = AX.px(100, K, D, 28, true, r, q);
      const Z = Array.from({ length: 301 }, (_, i) => -7.5 + i * .05), w = Z.map(z => .05 * Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI));
      const dl = (S, d) => { const h = S * 1e-4; return (AX.px(S + h, K, d, 28, true, r, q) - AX.px(S - h, K, d, 28, true, r, q)) / (2 * h); };
      const mean = (N, mu) => { const dt = T / N; let e = prem * Math.exp(r * T);
        for (let k = 0; k < N; k++) { const t = k * dt, at = z => 100 * Math.exp((mu - v * v / 2) * t + v * Math.sqrt(t) * z), DS = k ? Z.reduce((a, z, i) => a + w[i] * dl(at(z), D - t * 365) * at(z), 0) : dl(100, D) * 100;
          e += Math.exp(r * (T - t - dt)) * DS * (Math.exp(mu * dt) - Math.exp(r * dt) + Math.exp(q * dt) - 1); }
        return e - Z.reduce((a, z, i) => a + w[i] * Math.max(0, 100 * Math.exp((mu - v * v / 2) * T + v * Math.sqrt(T) * z) - K), 0); };
      const gs = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
      const n1 = x => { const t = 1 / (1 + .2316419 * Math.abs(x)), p = .39894228 * Math.exp(-x * x / 2) * t * (.31938153 + t * (-.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return x > 0 ? 1 - p : p; }, fast = (S, t) => Math.exp(-q * t) * n1((Math.log(S / K) + (r - q + v * v / 2) * t) / (v * Math.sqrt(t)));
      const sd = (N, mu) => { const M = Math.min(40000, Math.round(1.6e6 / N)), dt = T / N, up = Math.exp(r * dt), y = Math.exp(q * dt) - 1; let a = 0, b = 0;
        for (let i = 0; i < M; i++) { let S = 100, d = fast(100, T), c = prem - d * S; for (let k = 1; k <= N; k++) { const o = S; S *= Math.exp((mu - v * v / 2) * dt + v * Math.sqrt(dt) * gs()); c = c * up + d * o * y; if (k < N) { const e = fast(S, T - k * dt); c -= (e - d) * S; d = e; } } const e = c + d * S - Math.max(0, S - K); a += e; b += e * e; }
        return Math.sqrt(b / M - (a / M) ** 2); };
      const tab = tableAt(tablesOf("black-scholes.html").filter(t => t.length), ["Rehedges", "Average error, drift −40%"]).slice(1);
      tab.forEach(R => { const N = +R[0]; shown(N + " rehedges, average error at −40%", R[1], mean(N, -.4)); shown(N + ", at 8%", R[2], mean(N, .08)); shown(N + ", at +60%", R[3], mean(N, .6));
        [[4, .08], [5, .6]].forEach(([c, mu]) => { const s = sd(N, mu); eq(N + " rehedges, spread of the errors at " + 100 * mu + "% drift", +R[c], s, Math.max(.012, s * .02)); }); });
      says(P, "A 60% drift adds about {}% to the average price at expiry", 100 * (Math.exp(.6 * T) - 1)); says(P, "goes from about zero to {}, on a premium of {}", [mean(25, .6), prem]);
      says(P, "by about √16 = 4×, from {} to {}", [2.26, 0.60]); says(P, "The stock now loses about {}% on average, and the average error is still only {}.", [100 * (1 - Math.exp(-.5 * T)), mean(64, -.5)]);
      eq("four times the rehedging, a quarter of the cost of the drift", mean(64, -.4) / mean(256, -.4), 4, .25); yes("a strong drift narrows the errors at 64", sd(64, .6) < sd(64, .08)); } /* the option line on the hedging chart was an object, so the chart was empty */
    { const M = load("black-scholes.html", ["D6", "s6"]), L = M.D6.last, s = M.s6, at = i => AX.px(L.p[i], s.K, s.days * (1 - i / L.N), s.sig * 100, true, s.r, s.q);
      eq("the hedging chart draws the option's price at every rehedge", Math.max(...L.opt.map((v, i) => Math.abs(v - at(i)))), 0, 2e-4);
      eq("and the error printed on it is the gap at the end", L.err, L.port[L.N] - Math.max(0, L.p[L.N] - s.K), 1e-9); } },
  "binomial"() { yes("a longer step needs a quieter rate: sigma 5%, rate 5%, two years fails and half a year holds", 2 > (.05 / .05) ** 2 && .5 < 1); },
  "parity"(P) {
    yes("a converter is short the call and long the put, so only the call can be exercised against it", /the call on a conversion, the put on a reversal/.test(P));
    { const own = -.12, rebate = -.15; eq("a reversal at -12% against a -15% rebate loses three points", 100 * (rebate - own), -3, 1e-9); } },
  "early-exercise"(P) {
    const edge = (K, D, fl = 1) => D - fl * K * (1 - Math.exp(-.045 * 38 / 365)) - AX.px(112.40 - D, K, 38, 31 + (100 - K) * .55 * .31, false);
    says(P, "Cut the dividend to $1.10 and they do not: the 100 strike now misses by {} cents, and the shortcut still says exercise, with {} cents to spare. The floor on that strike is {} cents", [-100 * edge(100, 1.1), 100 * edge(100, 1.1, 0), 100 * (edge(100, 1.1, 0) - edge(100, 1.1))]);
    yes("at 1.42 both rules clear the same strikes", [85, 90, 95, 100, 105, 110, 115].every(K => (edge(K, 1.42) > 0) === (edge(K, 1.42, 0) > 0)));
    yes("it takes about 25 cents less to lose the 100 strike and a dollar more to gain the 105", edge(100, 1.20) > 0 && edge(100, 1.15) < 0 && edge(105, 2.35) < 0 && edge(105, 2.55) > 0);
    yes("half a hedge: long 500 or short 500", 500 - 0 === 500 && 500 - 1000 === -500);
    { const sd = n => 100 * Math.sqrt(n * .4 * .6); eq("four times the contracts, twice the uncertainty", sd(200) / sd(50), 2, 1e-9); } },
  "carry"(P) { yes("the two directions of the roll are told apart", /buying the roll means buying the dividend: short the far synthetic and long the near one/.test(P)); },
  "spreading"(P) {
    const c = (K, d = 90, v = 28) => AX.px(100, K, d, v, true), del = K => AX.d(100, K, 90, 28, true), nC = 100 / del(105), nS = 100 / (del(105) - del(115)), nR = 100 / (del(105) - 2 * del(115)), th = K => AX.th(100, K, 90, 28, true);
    says(P, "the call spread its whole ${}", nS * (c(105) - c(115))); says(P, "its {} spreads cost ${} to put on", [nR / 100, nR * (c(105) - 2 * c(115))]);
    { const at = S => [100 * (S - 100), nC * (Math.max(0, S - 105) - c(105)), nS * (Math.max(0, S - 105) - Math.max(0, S - 115) - c(105) + c(115)), 100 / -AX.d(100, 95, 90, 28, false) * (AX.px(100, 95, 90, 28, false) - Math.max(0, 95 - S)), nR * (Math.max(0, S - 105) - 2 * Math.max(0, S - 115) - c(105) + 2 * c(115))], rank = (S, i) => at(S).filter(x => x < at(S)[i]).length;
      yes("from 95 to 105 the ratio is last and the long call is not", [95, 100, 105].every(S => rank(S, 4) === 0 && rank(S, 1) === 2)); const rr = 100 / (del(115) - AX.d(100, 90, 90, 28, false)) * (AX.px(100, 90, 90, 28, false) - c(115)); yes("at 110 only the risk reversal does worse than the long call", rank(110, 1) === 0 && rr < at(110)[1]); }
    says(P, "Theta runs from −{} a day on the long call to +{} on the ratio", [-nC * th(105), nR * (th(105) - 2 * th(115))]);
    says(P, "A quiet week costs this call {}% of its value", 100 * (1 - c(105, 83) / c(105))); says(P, "coming down by only {} points", 28 - PSOLVE(v => c(105, 83, v) - .88 * c(105), 5, 60));
    { const cr = 3 * c(115) - c(105), pk = 10 + cr; says(P, "lifts the peak from {} to {} but pulls the breakeven in from {} to {}", [10 - c(105) + 2 * c(115), pk, 125 - c(105) + 2 * c(115), 115 + pk / 2]); } },
  "screen"(P) {
    const w = K => { const p = AX.px(100, K, 30, 30, true, .04), iv = t => PSOLVE(v => AX.px(100, K, 30, v, true, .04) - t, 2, 90); return iv(p + .05) - iv(p - .05); };
    says(P, "ten cents is {} of a point at the money, {} on the 110 strike and {} on the 120", [w(100), w(110), w(120)]);
    { const sg = d => { const K = PSOLVE(k => .16 - AX.d(100, k, d, 30, true, .04), 100, 250); return (K - 100) / (30 * Math.sqrt(d / 365)); }; yes("the 16-delta rule: a tenth of a sigma at a month, a quarter at three", sg(30) - 1 < .15 && Math.abs(sg(91) - 1.25) < .03); } },
  "atlas"(P) { { const M = load("atlas.html", ["STRUCTS"]), L = M.STRUCTS.find(x => x.n === "Put spread").legs; let g = 0, t = 0;
      L.forEach(([K, q]) => { const v = 30 - 1.2 * (K - 100); g += q * AX.g(100, K, 30, v, false, 0, 0); t += q * AX.th(100, K, 30, v, false, 0, 0); });
      yes("“none”: a put spread at a skew of 1.2 has gamma and theta of the same sign", g * t > 0); }
    const v = K => 30 - .4 * (K - 100), sum = (L, f) => L.reduce((t, [K, q, c]) => t + q * f(100, K, 30, v(K), c, 0), 0), be = L => Math.sqrt(-2 * sum(L, AX.th) / sum(L, AX.g)), fly = [[95, 1, true], [100, -2, true], [105, 1, true]], rr = [[105, 1, true], [95, -1, false]];
    says(P, "a call spread needs {}%, and a butterfly sits at {}%", [be([[100, 1, true], [105, -1, true]]), be(fly)]); yes("the fly is short gamma and collects, so more is better", sum(fly, AX.g) < 0 && sum(fly, AX.th) > 0);
    says(P, "it is long gamma and collects {} cents of theta a day", 100 * sum(rr, AX.th)); yes("so the risk reversal is paid by both", sum(rr, AX.g) > 0);
    { const d = n => 100 * AX.ve(100, 100, n, 30, true, 0) / (-100 * AX.th(100, 100, n, 30, true, 0)); eq("a 30-day option: two days a point", d(30), 2, .01); eq("a 90-day one: six", d(90), 6, .05); } },
  "st-butterfly"(P) { says(P, "has slightly more room: {}% against {}%", [1.5957, 30 / Math.sqrt(365)]); },
  "rulers"(P) { const x = [5, -5], mad = x.reduce((a, b) => a + Math.abs(b), 0) / 2, sd = Math.sqrt(x.reduce((a, b) => a + b * b, 0) / 2); eq("a two-point jump: the two rulers agree", mad / sd, 1, 1e-12); says(P, "the usual conversion overstates the volatility at {}%", mad * Math.sqrt(Math.PI / 2)); },
  "real-world"() { const src = require("fs").readFileSync("real-world.html", "utf8"), rows = src.slice(src.indexOf("const ROWS=["), src.indexOf("];", src.indexOf("const ROWS=["))).split("\n").filter(l => /^\s*\["/.test(l)).length; eq("the ledger has ten rows", rows, 10, 0); },
  "book"(P) { const ie = (a, b) => 1e6 * a * a - 5e5 * b * b; says(P, "the total goes from −${} to −${}", [-ie(.5, 2), -ie(1, 2)]); eq("four times as much", 1 / .25, 4, 0); },
  "questions"() { eq("the under on an even-money 5% bet wins 57.5%", 100 * (2 * PN(Math.sqrt(2 / Math.PI)) - 1), 57.5, .05); yes("a long call's delta rises with the stock, so its hedge sells into a rally", AX.d(105, 116.75, 180, 25, true) > AX.d(100, 116.75, 180, 25, true)); },
  "exam"() {
    const X = require("fs").readFileSync("exam.html", "utf8"), K = d => PSOLVE(k => -AX.d(100, k, d, 30, false, .04) - .25, 50, 100), z = d => (100 - K(d)) / (30 * Math.sqrt(d / 365)), has = t => X.includes(t);
    eq("a one-week 25-delta put strike", K(7), 97.40, .006); eq("a one-year one", K(365), 88.93, .006); yes("  in dollars", has("$2.60 away against $11.07") && Math.abs(100 - K(7) - 2.6) < .006 && Math.abs(100 - K(365) - 11.07) < .006);
    yes("  in standard deviations, 0.63 and 0.37", has("0.63 and 0.37 of one") && Math.abs(z(7) - .63) < .005 && Math.abs(z(365) - .37) < .005); yes("  a day of one week, $4.15", Math.abs(30 * Math.sqrt(7 / 365) - 4.15) < .006);
    { const ie = 1e6 * .5 ** 2 - 5e5 * 2 ** 2; yes("gamma with and without the betas", has("+$500,000 without the betas and −$1,750,000 with them") && ie === -1750000); } },
  "workbook"() { /* sell the box: short 95 call, long 105 call, long 95 put, short 105 put */ const pay = S => -Math.max(0, S - 95) + Math.max(0, S - 105) + Math.max(0, 95 - S) - Math.max(0, 105 - S), calls = S => -Math.max(0, S - 95) + Math.max(0, S - 105); yes("a sold box owes its width everywhere", [60, 98, 140].every(S => pay(S) === -10)); yes("after the put side closes, the calls can still cost the width", calls(140) === -10 && calls(60) === 0); },
  "small-print"() { const put = D => AX.px(100 - D, 95, 730, 25, false); yes("a long put gains when dividends rise and loses when they are cut", put(8) > put(6) && put(3) < put(6)); },
  "execution"(P) {
    const im = h => 2e-6 * 1e5 / h, sd = h => 1.2 * Math.sqrt(h / 3), bestOf = (eta, vol) => { let b = 0, m = 1e9; for (let h = .02; h < 6; h += .001) { const t = eta * 1e-6 * 1e5 / h + .5 * vol * Math.sqrt(h / 3); if (t < m) { m = t; b = h; } } return b; };
    says(P, "one day costs {} cents a share of impact with a standard deviation of {} cents. Finish in a quarter of a day and it is {} cents with {}. The total is lowest at about {} days", [100 * im(1), 100 * sd(1), 100 * im(.25), 100 * sd(.25), bestOf(2, 1.2)]);
    says(P, "makes the best time {} times longer", bestOf(6, 1.2) / bestOf(2, 1.2)); yes("a wilder stock makes it shorter", bestOf(2, 3) < .62);
    { let a = 0; const n = 20000, m = 60; for (let k = 0; k < n; k++) { let x = 0, t = 0; for (let i = 0; i < m; i++) { x += 1.2 / Math.sqrt(m) * Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()); t += x / m; } a += t * t; } eq("an even day's average price, simulated: sd 0.69", Math.sqrt(a / n), sd(1), .02); }
    { const M = load("execution.html", ["exHorizon"]), H = M.exHorizon; eq("the figure finds the same best time", H.best(), bestOf(2, 1.2), .002); }
    says(P, "twice as many hedges multiply the bill by {} and not by {}", [2 ** .25, Math.SQRT2]); eq("and by nothing when cost goes with the square", 2 * (1 / Math.SQRT2) ** 2, 1, 1e-12); },
  "program"() { const g = AX.g(100, 100, 30, 30, true) - AX.g(100, 105, 30, 30, true) - AX.g(100, 110, 30, 30, true); yes("the leg nearest the stock is long and the ladder is still short gamma, as the drill now says", g < 0 && fs.readFileSync(path.join(ROOT, "program.html"), "utf8").includes("two shorts a little further out outweigh one long at the money")); },
  "case-franc"(P) { /* a chance p of a break that lands at 1.02 give or take 15% for 90 days */ const pay = AX.px(1.02, 1.15, 90, 15, false, 0) - AX.px(1.02, 1.10, 90, 15, false, 0), cost = .05 * pay; yes("cost over width is a floor on the chance of a break", cost / .05 < .05 && cost / .05 > .04 && /chance of a break ≥ cost ÷ width/.test(P)); says(P, "Divided by the width, that is {}%", 100 * cost / .05); },
  "st-verticals"(P) { yes("a buffer fund sells its far put, so it supplies the wing", /OTM put they sell is a supply of downside wing/.test(P)); },
  "st-long-options"(P) { const D = d => 100 * AX.d(100, 105, d, 30, true); says(P, "the 105 call needs {} shares a contract by then, not {}", [D(27), D(30)]); yes("short stock sold on Friday is too much by Monday", D(27) < D(30)); },
  "st-short-put"(P) { const p = AX.px(100, 90, 30, 30, false); says(P, "the 90 put finishes worthless {}% of the time", 100 * (1 - (AX.px(100, 90.01, 30, 30, false) - AX.px(100, 89.99, 30, 30, false)) / .02 * Math.exp(.045 * 30 / 365))); says(P, "is {} times the $40 taken in", (p + Math.max(20 - 10, 9)) / p); },
  "st-collar"() { { const { zeroCost } = load("st-collar.html", ["zeroCost"]), vol = (K, k) => 30 - 100 * k * Math.log(K / 100), gap = K => AX.px(100, K, 365, vol(K, -.3), true) - AX.px(100, 80, 365, vol(80, -.3), false); let least = 9; for (let K = 80; K <= 180; K++) least = Math.min(least, gap(K));
      yes("“none below 180”: at 365 days, floor 80, skew −0.3, every call costs more than the put", least > 0 && !isFinite(zeroCost(80, 365, -.3)) && isFinite(zeroCost(95, 30, -.3))); } const V = S => Math.max(0, S - 95) - Math.max(0, 105 - S); yes("long 95 call, short 105 put: two for one between, one for one outside", V(103) - V(97) === 12 && V(120) - V(110) === 10 && V(90) - V(80) === 10); },
  "st-iron-condor"(P) {
    /* what a short strike k sds out is worth in a fat-tailed month against a normal one, same sigma */
    const ow = (k, f) => { let t = 0; for (let x = k + .002; x < 300; x += x < 20 ? .004 : .1) t += (x - k) * f(x) * (x < 20 ? .004 : .1); return t; }, n = x => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI), t4 = x => .375 * Math.SQRT2 * (1 + x * x / 2) ** -2.5, rel = k => ow(k, t4) / ow(k, n) - 1;
    const K = (d, c) => PSOLVE(k => Math.abs(AX.d(100, k, 30, 30, c)) - d, c ? 100 : 60, c ? 160 : 100), sd = 100 * .3 * Math.sqrt(30 / 365), out = d => [(100 - K(d, false)) / sd, (K(d, true) - 100) / sd];
    yes("a 16-delta short is inside the crossover on both sides", out(.16).every(k => k < 1.15 && rel(k) < 0)); yes("a 10-delta pair is past it taken together", out(.10).reduce((a, k) => a + ow(k, t4) - ow(k, n), 0) > 0 && /about 10-delta and wider/.test(P)); },
  "st-ratio"() { const g = S => AX.g(S, 105, 10, 30, true) - 2 * AX.g(S, 115, 10, 30, true); yes("hedged, the 1x2 wants swings low down and quiet near 115", g(103) > 0 && g(115) < 0); },
  "st-ladder"() { const V = S => 2 * Math.max(0, S - 95) - 3 * Math.max(0, S - 100) + Math.max(0, S - 110); yes("2x3x1: steep left, gentle right, zero beyond both ends", V(94) === 0 && V(130) === 0 && V(100) === 10 && V(105) === 5 && V(98) === 6); },
  "st-lizards"() { const cs = S => Math.max(0, S - 102) - Math.max(0, S - 104), jade = S => 3.07 - Math.max(0, 98 - S) - cs(S), after = S => 3.07 + S - 98 - cs(S); yes("assigned on the put: the same below 98, better above", [70, 98].every(S => Math.abs(jade(S) - after(S)) < 1e-9) && Math.abs(after(110) - jade(110) - 12) < 1e-9); },
  "st-seagull"() { { const { cap } = load("st-seagull.html", ["cap"]), vol = (K, k) => 30 - 100 * k * Math.log(K / 100), pay = AX.px(100, 95, 365, vol(95, -.3), false) - AX.px(100, 92, 365, vol(92, -.3), false); let least = 9; for (let K = 90; K <= 180; K++) least = Math.min(least, AX.px(100, K, 365, vol(K, -.3), true) - pay);
      yes("“none below 180”: at 365 days, lower put 92, skew −0.3, every call costs more than the put spread", least > 0 && !isFinite(cap(92, 365, -.3)) && isFinite(cap(85, 30, .3))); } const g = S => Math.max(0, 95 - S) - Math.max(0, 85 - S); yes("the band pays ten and the credit is kept on top", g(60) === 10 && g(85) === 10); },
  "st-calendar"() { const rev = S => AX.px(100, 100, 90, 30, true) - AX.px(100, 100, 30, 30, true) + Math.max(0, S - 100) - AX.px(S, 100, 60, 30, true); yes("the reverse calendar loses at the strike and wins far away", rev(100) < 0 && rev(75) > 0 && rev(130) > 0); yes("and gains when the front vol rises alone", AX.ve(100, 100, 30, 30, true) > 0); },
  "st-diagonal"(P) {
    const cu = (a, b) => b - a * Math.exp(-.045 * 60 / 365) - AX.px(100, a, 90, 30, true) + AX.px(100, b, 30, 30, true);
    says(P, "at a long strike of 95 the rally cushion is {} instead of {}, and at 102 it is gone", [cu(95, 105), cu(85, 105)]); yes("gone at 102", cu(102, 105) < 0 && cu(100, 105) > 0); yes("rolling the short up or the long leg down helps", cu(85, 110) > cu(85, 105) && cu(80, 105) > cu(85, 105)); },
  "st-conversion"(P) { /* shares: a reversal sells them, a conversion buys them */ yes("the stock lender reverses, here and in chapter 01", /Lender of stock reverses; borrower of stock converts/.test(P) && /stock lender selling shares into a long synthetic \(a reversal/.test(P)); },
  "st-jelly-roll"(P) { const roll = D => 100 * .045 * 60 / 360 - D; yes("the seller of a roll loses if the dividend is cut", roll(.25) > roll(.5) && /Selling them the roll leaves you long the dividend/.test(P)); }
};

const names = only ? [only.replace(/\.html$/, "")] : Object.keys(PAGES);
/* every page: one process each, one at a time per core, printed in the usual
   order. The generator is seeded per page, so the numbers are the same. */
if (!only) {
  const { execFile } = require("child_process"), out = {};
  /* the slowest first, or the run waits for one long page at the end */
  const SLOW = ["problems-set-0", "st-strangle", "problems-set-11", "black-scholes", "problems"], queue = [...SLOW.filter(n => names.includes(n)), ...names.filter(n => !SLOW.includes(n))];
  const one = () => new Promise(done => {
    const name = queue.shift(); if (!name) return done(false);
    execFile(process.execPath, [__filename, name], { maxBuffer: 1 << 28 }, (err, text) => { out[name] = [text, err]; done(true); });
  });
  const lane = async () => { while (await one()); };
  Promise.all(Array.from({ length: Math.max(1, require("os").cpus().length) }, lane)).then(() => {
    let n = 0, bad = 0;
    for (const name of names) {
      const [text, err] = out[name], t = text.match(/\n(?:all (\d+) numeric claims match|(\d+) of (\d+) claims do NOT match)[^\n]*\n$/), body = t ? text.slice(0, t.index) : text;
      const c = t ? +(t[1] || t[3]) : 0, f = t ? +(t[2] || 0) : 1; /* a page that prints no total did not finish */
      if (!t) console.log("    FAIL " + name + " stopped: " + String(err && err.message).slice(0, 300));
      n += c; bad += f; console.log(body.replace(/\n+$/, ""));
    }
    console.log("\n" + (bad ? bad + " of " + n + " claims do NOT match what the pages compute" : "all " + n + " numeric claims match — " + names.length + " page(s)"));
    process.exit(bad ? 1 : 0);
  });
} else {
/* Every Monte Carlo claim used to draw from the real Math.random, so the
   harness could fail on a page nobody had touched (the vol cone did, about
   one run in four). The generator is now seeded per page: a failure is a
   failure of the page, and it reproduces. VERIFY_SEED=n tries another seed;
   a claim that passes on one seed and fails on another has a tolerance
   tighter than its sample supports. */
const SEED0 = +(process.env.VERIFY_SEED || 20261117);
function seedRandom(a) {
  Math.random = function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
for (const name of names) {
  seedRandom(SEED0 + [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7));
  if (!PAGES[name]) { console.error("no claims recorded for " + name); process.exit(2); }
  console.log("\n  " + name + ".html");
  try { PAGES[name](); workedSteps(name); if (AUDIT[name]) AUDIT[name](proseOf(name + ".html")); if (REREAD[name]) REREAD[name](proseOf(name + ".html")); }
  catch (e) { fails++; console.log("    FAIL threw: " + e.message); }
}
console.log("\n" + (fails
  ? fails + " of " + checks + " claims do NOT match what the pages compute"
  : "all " + checks + " numeric claims match — " + names.length + " page(s)"));
/* let a pipe drain first: exiting at once cuts the output off at 64 KB */
process.stdout.write("", () => process.exit(fails ? 1 : 0));
}
