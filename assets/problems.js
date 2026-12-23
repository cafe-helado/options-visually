/* ═══════════════════════════════════════════════════════════════
   problems.js — the problem engine
   Problems that build themselves from a seed, mark themselves, name
   the likely mistake, and show their working. The bank itself is in
   problem-sets.js, which must load after this file and lab.js.

   Used by problems.html (whole sheets), study.html (a block's sheet
   mark) and any page with <div data-prob="id"></div> in a chapter.
   ═══════════════════════════════════════════════════════════════ */
window.PROB = (function(){
"use strict";

/* ── a private seeded generator per problem, so a seed always replays ── */
function rng(seed){
  let a = seed | 0;
  const u = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = xs => xs[Math.floor(u() * xs.length)];
  /* a number on a grid: from lo to hi in steps, both ends possible */
  const step = (lo, hi, st) => +(lo + st * Math.floor(u() * (Math.round((hi - lo) / st) + 1))).toFixed(8);
  const shuffle = xs => { xs = xs.slice(); for (let i = xs.length - 1; i > 0; i--){ const j = Math.floor(u() * (i + 1)); const t = xs[i]; xs[i] = xs[j]; xs[j] = t; } return xs; };
  return { u, pick, step, shuffle };
}
function hash(s){ let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h | 0; }

/* ── numbers as printed ──────────────────────────────────────────────── */
const grp = s => s.replace(/^(\d+)/, m => m.replace(/\B(?=(\d{3})+$)/g, ","));
function fmt(x, d){ const s = grp(Math.abs(x).toFixed(d)); return (x < 0 && /[1-9]/.test(s) ? "−" : "") + s; }
const UNIT = { "$": ["$", ""], "usd": ["$", ""], "$/sh": ["$", " a share"], "%": ["", "%"], "vol": ["", " vol points"], "x": ["", ""], "sd": ["", " sd"], "sh": ["", " shares"], "ct": ["", " contracts"] };
function withUnit(x, d, u){ const s = fmt(x, d), U = UNIT[u] || ["", u ? " " + u : ""]; return (s[0] === "−" ? "−" : "") + U[0] + s.replace("−", "") + U[1]; }
/* "$" is a position in options, "usd" is money with no contract multiplier in it */
const LABEL = { "$": "$", "usd": "$", "$/sh": "$ a share", "%": "%", "vol": "vol points", "x": "", "sd": "standard deviations", "sh": "shares", "ct": "contracts" };
const unitLabel = u => LABEL[u] !== undefined ? LABEL[u] : u;

/* ── the scratch calculator: its own parser, never eval ─────────────────
   It knows + − × ÷ ^ and brackets, N(), sqrt, exp and ln. There is no
   option-pricing function on purpose: the sheet is the pricing. */
function calc(src, ans){
  src = String(src).trim(); const toks = [], re = /\s*(\d+\.?\d*(?:e[-+]?\d+)?|\.\d+(?:e[-+]?\d+)?|[A-Za-z]+|[-+*/^()×÷−√])/gy; let m, pos = 0;
  if (!src) throw new Error("type something first");
  src = src.replace(/(\d),(?=\d{3}(?!\d))/g, "$1").replace(/\$/g, "").replace(/√/g, "sqrt").replace(/π/g, "pi");
  while (pos < src.length){ re.lastIndex = pos; m = re.exec(src); if (!m) throw new Error("cannot read “" + src.slice(pos, pos + 6) + "”"); toks.push(m[1]); pos = re.lastIndex; }
  let i = 0; const eat = t => { if (toks[i] !== t) throw new Error(toks[i] === undefined ? "a bracket is not closed" : "expected " + t + " before “" + toks[i] + "”"); i++; };
  const FN = { sqrt: Math.sqrt, exp: Math.exp, ln: Math.log, N: ncdf };
  const plus = () => { let v = times(); while (toks[i] === "+" || toks[i] === "-" || toks[i] === "−"){ const o = toks[i++], w = times(); v = o === "+" ? v + w : v - w; } return v; };
  const times = () => { let v = sign(); while (toks[i] === "*" || toks[i] === "/" || toks[i] === "×" || toks[i] === "÷"){ const o = toks[i++], w = sign(); v = (o === "*" || o === "×") ? v * w : v / w; } return v; };
  const sign = () => { if (toks[i] === "-" || toks[i] === "−"){ i++; return -sign(); } if (toks[i] === "+"){ i++; return sign(); } return pow(); };
  const pow = () => { const b = atom(); if (toks[i] === "^"){ i++; return Math.pow(b, sign()); } return b; };
  const atom = () => { const t = toks[i++];
    if (t === undefined) throw new Error("the sum is unfinished");
    if (t === "("){ const v = plus(); eat(")"); return v; }
    if (/^[\d.]/.test(t)) return parseFloat(t);
    if (Object.prototype.hasOwnProperty.call(FN, t)){ eat("("); const v = plus(); eat(")"); return FN[t](v); }
    if (t === "ans") return ans || 0;
    if (t === "pi") return Math.PI;
    throw new Error("“" + t + "” is not something this calculator knows"); };
  const v = plus(); if (i < toks.length) throw new Error("unexpected “" + toks[i] + "”");
  if (!isFinite(v)) throw new Error("that is not a number");
  return v;
}

/* ── building blocks the bank is written with ───────────────────────────
   E("100*0.3*sqrt(30/365)", 2) prints a line of working. The value is what
   the printed line comes to, so a student who retypes it gets the same. */
const pretty = s => s.replace(/sqrt\(/g, "√(").replace(/\bpi\b/g, "π").replace(/\*/g, " × ").replace(/\//g, " ÷ ").replace(/([\d).])\s*\+\s*/g, "$1 + ").replace(/([\d).])\s*-\s*/g, "$1 − ").replace(/(^|[(×÷+−^]\s?)-/g, "$1−");
function E(expr, d, u){ const v = calc(expr); return '<span class="pm" data-x="' + expr + '" data-d="' + d + '">' + (/^[\d.]+$/.test(expr) ? "" : pretty(expr) + " = ") + "<b>" + withUnit(v, d, u) + "</b></span>"; }
const num = (q, ans, o) => Object.assign({ t: "num", q, ans, d: 2, u: "x", w: [] }, o, { tol: o.tol !== undefined ? o.tol : Math.max(0.6 * Math.pow(10, -(o.d === undefined ? 2 : o.d)), Math.abs(ans) * 0.01) });
/* the first option is the right one; the engine shuffles. why[i] answers wrong option i+1 */
const mc = (q, opts, o) => Object.assign({ t: "mc", q, opts, ok: 0, w: [], why: [] }, o);
const say = (q, model, pts) => ({ t: "say", q, model, pts });

/* ── the likely mistake ──────────────────────────────────────────────────
   Named mistakes from the template come first, then the ones anybody makes.
   A mistake that lands on the right answer cannot be recognized, so it is
   dropped; verify.js counts how often that happens to a named one. */
function mistakes(p){
  const a = p.ans, L = [], add = (v, why, named) => { if (isFinite(v) && Math.abs(v - a) > p.tol * 1.6) L.push({ v, why, named: !!named }); };
  (p.m || []).forEach(x => add(x[0], x[1], true));
  if (a !== 0) add(-a, "The size is right and the sign is wrong. Say out loud who pays whom, or which way the hedge goes, then try again.");
  if (p.u === "%" || p.u === "vol") add(a / 100, "That is the answer as a fraction. This box wants it in " + (p.u === "%" ? "percent" : "vol points") + ", so 0.05 is typed as 5.");
  if (p.u === "%" || p.u === "vol") add(a * 100, "That is a hundred times too big. A percent was turned into a percent twice.");
  if (p.u === "$/sh") add(a * 100, "That is the figure for one contract of 100 shares. The box asks for dollars a share.");
  if (p.u === "$"){ add(a / 100, "That looks like the figure before the contract multiplier. One contract covers 100 shares."); add(a * 100, "That is a hundred times too big. Check whether the contract multiplier went in twice, or a percent was used as a whole number."); }
  if (p.u === "sh"){ add(a / 100, "That is a hundred times too small. One contract covers 100 shares."); }
  if (p.u === "ct"){ add(a * 100, "That is a count of shares. The box asks for contracts, and each covers 100 shares."); }
  /* cal, trd: the power of the year length in the answer, 0.5 for a square root */
  if (p.cal) add(a * Math.pow(365 / 252, p.cal), "That is the answer on a 252-day year. The days in this problem are calendar days, so the year has 365.");
  if (p.trd) add(a * Math.pow(252 / 365, p.trd), "That is the answer on a 365-day year. This problem counts trading days, so the year has 252.");
  return L;
}
function parseNum(s){
  const t = String(s === null || s === undefined ? "" : s).trim().replace(/[−–]/g, "-").replace(/[$,%\s]/g, "");
  return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t) ? parseFloat(t) : NaN;
}
function right(p, a){ if (p.t === "mc") return a === p.ok; const x = parseNum(a); return isFinite(x) && Math.abs(x - p.ans) <= p.tol + 1e-9; }
function diagnose(p, a){
  if (p.t === "mc") return p.why[a] || "";
  const x = parseNum(a); if (!isFinite(x)) return "";
  const hit = mistakes(p).find(m => Math.abs(x - m.v) <= Math.max(p.tol * 0.8 * Math.min(1, Math.abs(m.v / (p.ans || 1))), Math.abs(m.v) * 0.004, 1e-6));
  if (hit) return hit.why;
  if (Math.abs(x - p.ans) <= p.tol * 4) return "Close, but outside the tolerance. Carry one more decimal through the working.";
  return "";
}

/* ── the bank ────────────────────────────────────────────────────────── */
const BANK = [], BY = {};
/* add(set, id, title, page, chapter, make) — make(r) returns {in, g, parts, fig?} */
function add(set, id, title, page, ch, make){ const t = { set, id, title, page, ch, make }; BANK.push(t); BY[id] = t; }
function make(id, seed){
  const t = BY[id]; if (!t) throw new Error("no problem called " + id);
  const r = rng(Math.imul(seed | 0, 48271) ^ hash(id)), x = t.make(r);
  const parts = x.parts.map(p => {
    if (p.t !== "mc") return p;
    const ord = r.shuffle(p.opts.map((_, i) => i));
    return Object.assign({}, p, { opts: ord.map(i => p.opts[i]), ok: ord.indexOf(0), why: ord.map(i => i ? (p.why[i - 1] || "") : "") });
  });
  return { id, seed: seed | 0, set: t.set, title: t.title, page: t.page, ch: t.ch, intro: x.in, g: x.g, parts, fig: x.fig || null };
}
/* a sibling: the same problem with different numbers */
function sibling(q){ for (let k = 1; k < 60; k++){ const s = make(q.id, (q.seed + 7919 * k) | 0); if (JSON.stringify(s.g) !== JSON.stringify(q.g)) return s; } return make(q.id, q.seed + 1); }
/* a sheet: the set's own problems, then two from earlier sets picked by the seed */
function sheet(set, seed){
  const own = BANK.filter(t => t.set === set).map(t => ({ id: t.id, seed: (seed + hash(t.id)) | 0, rev: false }));
  if (set > 12) return own;                       /* the case sheets, 13 to 24, stand alone */
  const old = rng(Math.imul(seed | 0, 31) ^ (set * 7919)).shuffle(BANK.filter(t => t.set && t.set < set)), rev = [];
  for (const t of old){ if (rev.length === 2) break; if (!rev.some(q => BY[q.id].set === t.set) || set === 2) rev.push({ id: t.id, seed: (seed + hash("rev" + t.id)) | 0, rev: true }); }
  return own.concat(rev);
}

/* ── marks: full credit first try, half on the second, none once shown ── */
const PTS = { "1": 1, "2": 0.5 };
function credit(p, st){
  if (!st) return 0;
  if (p.t === "say") return st.self || 0;
  return st.ok ? (PTS[st.n] || 0) : 0;
}
const isDone = (p, st) => !!st && (p.t === "say" ? st.self !== undefined && st.self !== null : !!(st.ok || st.shown));

/* ── storage ─────────────────────────────────────────────────────────── */
const KEY = "ov-problems-v1";
const clean = o => ({ sheets: (o && typeof o.sheets === "object" && o.sheets) || {}, marks: (o && typeof o.marks === "object" && o.marks) || {}, solo: (o && typeof o.solo === "object" && o.solo) || {} });
let S = clean(null);
function store(){ try { if (typeof localStorage !== "undefined") localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
function restore(){ try { if (typeof localStorage !== "undefined"){ const s = localStorage.getItem(KEY); if (s) S = clean(JSON.parse(s)); } } catch (e) {} return S; }
/* a finished graded sheet goes in the gradebook: the latest and the best */
function record(set, got, max, seed, provisional){
  const b = S.marks[set] || (S.marks[set] = { n: 0, last: null, best: null }), m = { got, max, seed, day: new Date().toISOString().slice(0, 10), open: !!provisional };
  if (!b.last || b.last.seed !== seed) b.n++;
  /* a written answer marked after hand-in updates the same sitting */
  if (b.best && b.best.seed === seed) b.best = m;
  b.last = m;
  if (!b.best || got / max >= b.best.got / b.best.max) b.best = m;
  store(); return b;
}

/* ── rendering ───────────────────────────────────────────────────────── */
const esc = s => String(s === null || s === undefined ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const LET = "abcdefghij";
function working(p){
  if (p.t === "say") return '<div class="pwork"><p class="plab">Model answer</p><p>' + p.model + "</p>" + (p.pts ? "<p class=\"plab\">Give yourself credit for</p><ul>" + p.pts.map(x => "<li>" + x + "</li>").join("") + "</ul>" : "") + "</div>";
  const shown = p.t === "num" ? withUnit(p.ans, p.d, p.u) : "", last = p.w.length ? (p.w[p.w.length - 1].match(/<b>([^<]*)<\/b><\/span>[^<]*$/) || [])[1] : "";
  /* the working prints rounded inputs, so its last figure can sit a hair from the unrounded answer: say so */
  const num1 = t => parseFloat(String(t).replace("−", "-").replace(/[^\d.\-]/g, "")), near = last && last !== shown && num1(last) !== num1(shown);
  const end = p.t === "num" ? "<p>Answer: <b>" + shown + "</b>" + (near ? ". The line above uses rounded figures" : "") + "</p>" : "<p>Answer: <b>" + p.opts[p.ok] + "</b></p>";
  return '<div class="pwork"><p class="plab">Working</p>' + p.w.map(x => "<p>" + x + "</p>").join("") + end + "</div>";
}
/* one part. o.graded: no feedback until o.handed. */
function partHTML(q, i, j, st, o){
  const p = q.parts[j], id = o.ns + "_" + i + "_" + j; st = st || {};
  const lock = st.ok || st.shown || o.handed || (p.t === "say" && st.open);
  let h = '<div class="pq"><span class="pl">' + LET[j] + '</span><div class="pbody"><p class="pt" id="' + id + 't">' + p.q + "</p>";
  if (p.t === "num") h += '<div class="prow"><input id="' + id + '" type="text" inputmode="text" autocomplete="off" aria-labeledby="' + id + 't" data-in value="' + esc(st.a) + '"' + (lock ? " disabled" : "") + ">" + '<span class="punit">' + unitLabel(p.u) + "</span>" +
      (!o.graded && !lock ? '<button class="act" data-pa="check">Check</button>' : "") + "</div>";
  else if (p.t === "mc") h += '<div class="popts" role="group" aria-labeledby="' + id + 't">' + p.opts.map((t, k) => { const c = lock && (o.handed || st.ok || st.shown) && k === p.ok ? " right" : (st.tried || []).indexOf(k) >= 0 || (o.handed && st.a === k && k !== p.ok) ? " wrong" : "";
      return '<button class="' + (c + (o.graded && st.a === k ? " sel" : "")).trim() + '" data-pa="pick" data-k="' + k + '"' + (o.graded ? ' aria-pressed="' + (st.a === k) + '"' : "") + (lock || (st.tried || []).indexOf(k) >= 0 ? " disabled" : "") + ">" + t + "</button>"; }).join("") + "</div>";
  else h += '<textarea data-in rows="3" aria-labeledby="' + id + 't" placeholder="Write it as you would say it"' + (lock ? " disabled" : "") + ">" + esc(st.a) + "</textarea>" + (!o.graded && !st.open ? '<div class="btnrow"><button class="act ghost" data-pa="model">Compare with a model answer</button></div>' : "");
  h += '<div class="pfb" aria-live="polite">' + feedback(p, st, o) + "</div></div></div>";
  return h;
}
function feedback(p, st, o){
  if (p.t === "say"){
    if (!(st.open || o.handed)) return "";
    const B = [[1, "Got it"], [0.5, "Partly"], [0, "Missed it"]];
    return working(p) + '<div class="pself"><span>Mark yourself:</span>' + B.map(b => '<button data-pa="self" data-k="' + b[0] + '" aria-pressed="' + (st.self === b[0]) + '">' + b[1] + "</button>").join("") + "</div>";
  }
  if (o.graded){
    if (!o.handed) return "";
    const blank = st.a === undefined || st.a === null || st.a === "", ok = !blank && right(p, st.a);
    const why = ok || blank ? "" : diagnose(p, st.a);
    return '<p class="pv ' + (ok ? "ok" : "no") + '">' + (ok ? "Right. 1 mark." : blank ? "Left blank. 0 marks." : "Not right. 0 marks.") + "</p>" + (why ? "<p>" + why + "</p>" : "") + working(p);
  }
  let h = "";
  if (st.bad) return '<p class="pv no">That is not a number this box can read. Type digits, with a minus sign if it needs one.</p>';
  if (st.ok) return '<p class="pv ok">' + (st.n === 1 ? "Right, first try. Full credit." : "Right, second try. Half credit.") + "</p>" + working(p);
  if (st.shown) return '<p class="pv no">' + (st.n >= 2 ? "Not this time. No credit, and here is how it goes." : "Working shown. No credit for this part.") + "</p>" + (st.why ? "<p>" + st.why + "</p>" : "") + working(p);
  if (st.n) h += '<p class="pv no">Not yet. One more try for half credit.</p>' + (st.why ? "<p>" + st.why + "</p>" : "") + (p.h ? '<p><b>Hint.</b> ' + p.h + "</p>" : "");
  return h + '<button class="plink" data-pa="show">Show the working (no credit)</button>';
}
function headHTML(q, tag){
  return '<div class="phead"><span class="plab">' + (tag || "Problem") + "</span><h3>" + q.title + '</h3><a class="pteach" data-h="' + q.page + "#" + q.ch + '">Taught here &rarr;</a></div><p class="pin">' + q.intro + "</p>" + (q.fig ? '<canvas class="pfig" height="200" aria-label="' + esc(q.fig.alt) + '"></canvas>' : "");
}
/* a sibling solved from start to finish */
function solvedHTML(q){ return '<div class="psolved"><p class="plab">One worked, with other numbers</p><p class="pin">' + q.intro + "</p>" + (q.fig ? '<canvas class="pfig" height="200" aria-label="' + esc(q.fig.alt) + '"></canvas>' : "") +
  q.parts.map((p, j) => '<div class="pq"><span class="pl">' + LET[j] + '</span><div class="pbody"><p class="pt">' + p.q + "</p>" + working(p) + "</div></div>").join("") + "</div>"; }
function links(host){ host.querySelectorAll("[data-h]").forEach(a => { a.setAttribute("href", a.getAttribute("data-h")); }); }
function drawFig(cv, f){
  if (!cv || !cv.clientWidth) return;
  const xs = []; for (let i = 0; i <= 240; i++) xs.push(f.x0 + (f.x1 - f.x0) * i / 240);
  const ys = f.fs.map(z => xs.map(z.f)); let lo = 0, hi = 0; ys.forEach(y => y.forEach(v => { lo = Math.min(lo, v); hi = Math.max(hi, v); }));
  const pad = (hi - lo) * 0.12 || 1, o = Fig(cv, { h: 200, x0: f.x0, x1: f.x1, y0: lo - pad, y1: hi + pad });
  axes(o, v => v.toFixed(0), v => fmt(v, hi - lo < 10 ? 1 : 0), 6, 4);
  ys.forEach((y, i) => line(o, xs, y, C(f.fs[i].c || "--blue"), 2));
  (f.marks || []).forEach(m => vline(o, m[0], C("--ochre"), m[1]));
}
function figs(host, q){ if (q.fig) host.querySelectorAll("canvas.pfig").forEach(cv => { try { drawFig(cv, cv.__f || q.fig); } catch (e) {} }); }

/* ── a card: one problem, live. save(st) is called after every change ── */
function card(host, item, o){
  let q = make(item.id, item.seed), st = item.st || (item.st = []);
  const opt = () => ({ ns: o.ns, graded: !!o.graded, handed: !!(o.handed && o.handed()) });
  const paintPart = j => { const el = host.querySelector('[data-j="' + j + '"]'); if (el) el.innerHTML = partHTML(q, o.i, j, st[j], opt()); };
  const tally = () => { const el = host.querySelector(".ptally"); if (!el || o.graded) return; const got = q.parts.reduce((s, p, j) => s + credit(p, st[j]), 0), d = q.parts.filter((p, j) => isDone(p, st[j])).length;
    el.textContent = d ? fmt(got, got % 1 ? 1 : 0) + " of " + q.parts.length + (d < q.parts.length ? " so far" : " for this one") : q.parts.length + " parts"; };
  function paint(){
    host.innerHTML = '<div class="prob">' + headHTML(q, o.tag) + q.parts.map((p, j) => '<div data-j="' + j + '">' + partHTML(q, o.i, j, st[j], opt()) + "</div>").join("") +
      (o.graded ? "" : '<div class="pfoot"><span class="ptally"></span><button class="act ghost" data-pa="again">Try another</button><button class="act ghost" data-pa="worked">Show me one worked</button></div><div class="pwk"></div>') + "</div>";
    links(host); figs(host, q); tally();
  }
  const changed = () => { tally(); if (o.save) o.save(); };
  host.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-pa]"); if (!b || b.disabled) return;
    const a = b.dataset.pa, box = b.closest("[data-j]"), j = box ? +box.dataset.j : -1, p = q.parts[j];
    if (a === "again"){ q = sibling(q); item.seed = q.seed; st = item.st = []; paint(); if (o.save) o.save(); host.scrollIntoView({ behavior: RM ? "auto" : "smooth", block: "start" }); return; }
    if (a === "worked"){ const w = host.querySelector(".pwk"), s = sibling(sibling(q)); w.innerHTML = w.innerHTML ? "" : solvedHTML(s); b.textContent = w.innerHTML ? "Hide the worked one" : "Show me one worked";
      w.querySelectorAll("canvas").forEach(cv => { cv.__f = s.fig; try { drawFig(cv, s.fig); } catch (x) {} }); return; }
    const s = st[j] || (st[j] = {});
    if (a === "check" || (a === "pick" && !o.graded)){
      const v = a === "pick" ? +b.dataset.k : host.querySelector('[data-j="' + j + '"] [data-in]').value;
      s.a = v; s.bad = false;
      if (p.t === "num" && !isFinite(parseNum(v))) s.bad = true;
      else { s.n = (s.n || 0) + 1; if (right(p, v)){ s.ok = true; } else { s.why = diagnose(p, v); if (p.t === "mc") (s.tried || (s.tried = [])).push(v); if (s.n >= 2) s.shown = true; } }
    }
    else if (a === "pick") s.a = +b.dataset.k;
    else if (a === "show") s.shown = true;
    else if (a === "model"){ s.a = host.querySelector('[data-j="' + j + '"] [data-in]').value; s.open = true; }
    else if (a === "self") s.self = +b.dataset.k;
    paintPart(j); changed();
    const f = host.querySelector('[data-j="' + j + '"] ' + (s.ok || s.shown ? ".pfb" : "[data-in], .pfb")); if (f && a !== "self" && !o.graded){ if (!f.matches("[data-in]")) f.setAttribute("tabindex", "-1"); f.focus({ preventScroll: true }); }
  });
  host.addEventListener("input", e => { if (!e.target.matches || !e.target.matches("[data-in]")) return; const j = +e.target.closest("[data-j]").dataset.j; (st[j] || (st[j] = {})).a = e.target.value; if (o.save) o.save(); });
  host.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches && e.target.matches("input[data-in]") && !o.graded){ const b = e.target.closest("[data-j]").querySelector('[data-pa="check"]'); if (b) b.click(); } });
  paint();
  return { paint, q: () => q, redraw: () => figs(host, q), score: () => ({ got: q.parts.reduce((s, p, j) => s + credit(p, st[j]), 0), max: q.parts.length }) };
}
/* a graded sheet's mark: one try each, written parts marked by the student */
function gradeSheet(items){
  let got = 0, max = 0, blank = 0, open = 0;
  items.forEach(it => { const q = make(it.id, it.seed); q.parts.forEach((p, j) => { const s = (it.st || [])[j] || {}; max++;
    const empty = s.a === undefined || s.a === null || s.a === ""; if (empty) blank++;
    if (p.t === "say"){ if (s.self === undefined || s.self === null) open++; else got += s.self; } else if (!empty && right(p, s.a)) got++; }); });
  return { got, max, blank, open };
}

/* ── the calculator panel ────────────────────────────────────────────── */
function calcPanel(host){
  let last = 0; const log = [];
  host.innerHTML = '<div class="pcalc"><label class="plab" for="pcalcIn">Scratch calculator</label><div class="prow"><input id="pcalcIn" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="100*0.3*sqrt(30/365)"><button class="act" data-c>=</button></div><div class="pclog" aria-live="polite"></div><p class="quiet">Knows + − * / ^ and brackets, N(), sqrt(), exp(), ln(), pi and ans. It will not price an option for you.</p></div>';
  const inp = host.querySelector("input"), out = host.querySelector(".pclog"); if (!inp || !out) return;
  const go = () => { let s; try { last = calc(inp.value, last); s = "<b>" + esc(String(+last.toPrecision(8))).replace("-", "−") + "</b>"; } catch (e) { s = '<i>' + esc(e.message) + "</i>"; } log.unshift("<div>" + esc(inp.value) + " = " + s + "</div>"); log.length = Math.min(log.length, 6); out.innerHTML = log.join(""); inp.select(); };
  host.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-c]")) go(); });
  inp.addEventListener("keydown", e => { if (e.key === "Enter"){ e.preventDefault(); go(); } });
}

/* ── problems inside chapters ────────────────────────────────────────── */
function embed(){
  restore();
  const cards = [];
  document.querySelectorAll("[data-prob]").forEach((el, i) => {
    const id = el.getAttribute("data-prob"); if (!BY[id]) return;
    const it = S.solo[id] && typeof S.solo[id].seed === "number" ? S.solo[id] : { id, seed: 1 + i, st: [] }; it.id = id; if (!Array.isArray(it.st)) it.st = [];
    cards.push(card(el, it, { ns: "emb" + i, i, tag: "Work one yourself", save(){ S.solo[id] = { id, seed: it.seed, st: it.st }; store(); } }));
  });
  if (cards.length){ let t; window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => cards.forEach(c => c.redraw()), 180); }); }
}

return { drawFig, unitLabel, rng, hash, fmt, withUnit, calc, E, num, mc, say, mistakes, parseNum, right, diagnose, BANK, BY, add, make, sibling, sheet, credit, isDone, KEY, clean, get S(){ return S; }, set S(v){ S = clean(v); }, store, restore, record, working, partHTML, solvedHTML, links, card, gradeSheet, calcPanel, embed, esc };
})();
