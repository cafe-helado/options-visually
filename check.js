#!/usr/bin/env node
/*
 * check.js — pre-flight for every page in the series.
 *
 *   node check.js              check every *.html in the repo root
 *   node check.js surface.html check one page
 *
 * There is no build step, so nothing else catches these mistakes.
 * Run it before every commit.
 *
 * Checks performed per page:
 *   1. the page script parses together with assets/lab.js
 *   2. every getElementById target exists in the markup
 *   3. no duplicate element ids (silently breaks widgets)
 *   4. every internal href/src resolves to a real file
 *   5. every <div class="mline"> equation has a <p class="mread"> reading
 *      and nothing but text sits in <title> or a meta content attribute
 *   6. every .check block has exactly one data-ok answer
 *      and every chapter ends with a p.todo ("What to do")
 *   7. every data-preset names a registered slider group
 *   8b. every slider is moved to both ends, alone and against the rest,
 *      and nothing prints or draws a value that is not a number
 *   8. the page executes end to end under a stubbed DOM, and every
 *      draw function in drawAll() runs without throwing
 */
const fs = require("fs"), path = require("path");
const ROOT = __dirname;
const ENGINE = fs.readFileSync(path.join(ROOT, "assets/lab.js"), "utf8");
const POSN = fs.readFileSync(path.join(ROOT, "assets/position.js"), "utf8");
const DATESJS = fs.readFileSync(path.join(ROOT, "assets/dates.js"), "utf8");
const STRUCT = fs.readFileSync(path.join(ROOT, "assets/structures.js"), "utf8");
const STUDY = ["study.js", "course.js"].map(f => fs.readFileSync(path.join(ROOT, "assets", f), "utf8")).join("\n");
const PROBS = fs.readFileSync(path.join(ROOT, "assets/problems.js"), "utf8") + "\n" + fs.readFileSync(path.join(ROOT, "assets/problem-sets.js"), "utf8");

function stubDom() {
  const mk = () => ({
    innerHTML: "", textContent: "", value: "0", style: {}, disabled: false,
    classList: { add() {}, remove() {}, contains() { return false; } },
    addEventListener() {}, setAttribute() {},
    querySelectorAll() { return []; }, querySelector() { return null; },
    getContext() { return new Proxy({}, { get: () => () => {} }); },
    clientWidth: 800, clientHeight: 400, width: 800, height: 400,
    scrollIntoView() {}, focus() {}, appendChild() {}, insertBefore() {},
    getBoundingClientRect() { return { top: 0, left: 0, right: 800, bottom: 400, width: 800, height: 400 }; },
    parentNode: null, parentElement: null, dataset: {}
  });
  const stub = mk();
  global.window = global;
  global.devicePixelRatio = 1; global.innerWidth = 1200;
  global.scrollX = 0; global.scrollY = 0;
  global.matchMedia = () => ({ matches: false });
  global.addEventListener = () => {};
  global.document = {
    documentElement: { scrollTop: 0, scrollHeight: 1000, clientHeight: 800 },
    body: stub, getElementById: () => stub,
    querySelectorAll: () => [], querySelector: () => null,
    createElement: () => mk(), addEventListener() {}, fonts: null
  };
  global.getComputedStyle = () => ({ getPropertyValue: () => "#000000" });
  global.requestAnimationFrame = () => 0;
  global.cancelAnimationFrame = () => {};
  global.MutationObserver = class { observe() {} };
}

/* 8b. Every slider goes to both of its ends, and so does the whole group at
   once. A reader can do that, and nothing here used to: five pages printed
   "NaN" or "$Infinity" at an end and one threw. The page runs with a DOM that
   reports what is written to it and a canvas that reports a coordinate that is
   not a number (a browser drops that point without a word). */
const NOTNUM = /\bNaN\b|\bInfinity\b|\$undefined|>undefined</;
function sweep(LAB, js, html) {
  stubDom();
  let at = "group, as the page opens";
  const presets = [...html.matchAll(/data-preset="([^"]+)"\s+data-patch='([^']+)'/g)].map(m => ({ key: m[1], patch: m[2].replace(/&quot;/g, '"') }));
  const bad = new Map(), note = x => { if (at && !bad.has(at)) bad.set(at, x); };
  const seen = v => { v = String(v); const m = v.match(NOTNUM); if (m) note("prints " + v.slice(Math.max(0, m.index - 50), m.index + 12).replace(/<[^>]*>/g, " ").trim()); };
  const el = document.getElementById("x");
  for (const k of ["innerHTML", "textContent"]) { let t = ""; Object.defineProperty(el, k, { get: () => t, set: v => { t = v; seen(v); } }); }
  const canvas = new Proxy({}, { get: (o, k) => (...a) => {
    if (typeof a[0] === "string") seen(a[0]);
    if (a.some(x => typeof x === "number" && !isFinite(x))) note("draws a point that is not a number (" + String(k) + ")");
    return k === "measureText" ? { width: 40 } : canvas; } });
  el.getContext = () => canvas;
  /* every curve has a point on its own chart: padding an axis with min*1.1
     moves it the wrong way when all the values share a sign */
  globalThis.__line = (o, xs, ys) => {
    if (!at || !xs || !ys || ys.every(y => y === 0)) return;
    const f = [...xs.keys()].filter(i => isFinite(ys[i]) && xs[i] >= o.x0 && xs[i] <= o.x1), e = Math.abs(o.y1 - o.y0) * .01;
    if (o.y1 < o.y0) note("draws an axis upside down");
    if (f.length && !f.some(i => ys[i] >= o.y0 - e && ys[i] <= o.y1 + e)) note(`a curve is off its chart (${(+ys[f[0]]).toPrecision(3)} on an axis from ${(+o.y0).toPrecision(3)} to ${(+o.y1).toPrecision(3)})`);
  };
  const LINE = "function line(o,xs,ys,";
  if (!LAB.includes(LINE)) throw new Error("line() in lab.js has a new signature: update sweep()");
  LAB = LAB.replace(LINE, "function line(o,xs,ys,...z){__line(o,xs,ys);return line0(o,xs,ys,...z);}\nfunction line0(o,xs,ys,");
  const err = console.error; console.error = (...a) => note("fails: " + a.join(" "));
  try {
    new Function(LAB + "\n" + js + "\n;globalThis.__groups=typeof SYNC===\"undefined\"?{}:SYNC;")();
    at = null;
    for (const [key, g] of Object.entries(globalThis.__groups)) {
      const t0 = Date.now();
      const start = { ...g.state }, specs = (g.specs || []).filter(s => typeof g.state[s.k] === "number");
      const go = (label, patch) => { at = label; Object.assign(g.state, patch); try { g.sync(); g.run(); } catch (e) { note("throws: " + e.message); } at = null; Object.assign(g.state, start); };
      for (const s of specs) for (const v of [+s.min, +s.max]) go(`${key}, ${s.name} at ${v}`, { [s.k]: v });
      for (const e of ["min", "max"]) go(`${key}, every slider at its ${e}imum`, Object.fromEntries(specs.map(s => [s.k, +s[e]])));
      if (specs.length > 1) for (const s of specs) for (const [one, rest] of [["min", "max"], ["max", "min"]])
        go(`${key}, ${s.name} at its ${one}imum and the rest at their ${rest}imum`, Object.fromEntries(specs.map(x => [x.k, +x[x === s ? one : rest]])));
      /* and every "Try this" button is pressed */
      for (const p of presets.filter(p => p.key === key)) {
        const patch = JSON.parse(p.patch), lost = Object.keys(patch).filter(k => !(k in start));
        at = `${key}, preset ${p.patch}`; if (lost.length) note("sets something the figure does not have: " + lost.join(", "));
        go(at, patch);
      }
      g.sync(); g.run();
      if (process.env.SWEEP_TIMES) console.log(`   ${key} ${Date.now() - t0}ms`);
    }
  } finally { console.error = err; }
  return [...bad].map(([k, v]) => `slider ${k}: ${v}`);
}

function check(file) {
  const problems = [];
  const h = fs.readFileSync(path.join(ROOT, file), "utf8");
  const m = h.match(/<script>\n([\s\S]*?)<\/script>\s*<\/body>/);
  const js = m ? m[1] : "";
  /* the 09.xx pages load a second engine after lab.js */
  const LAB = ENGINE + (h.includes('src="assets/position.js"') ? "\n" + POSN : "") + (h.includes('src="assets/dates.js"') ? "\n" + DATESJS : "") + (h.includes('src="assets/structures.js"') ? "\n" + STRUCT : "") + (h.includes('src="assets/study.js"') ? "\n" + STUDY : "") + (h.includes('src="assets/problems.js"') ? "\n" + PROBS : "");

  // 1. parses with the engine
  if (js) {
    try { new Function(LAB + "\n" + js); }
    catch (e) { problems.push("does not parse: " + e.message); return problems; }
  }

  // 2 + 3. element ids
  const all = [...h.matchAll(/id="([^"]+)"/g)].map(x => x[1]);
  const ids = new Set(all);
  const dup = [...new Set(all.filter((v, i) => all.indexOf(v) !== i))];
  /* lab.js moves the progress bar on every scroll and stops working without it */
  if (/src="assets\/lab\.js"/.test(h) && !ids.has("prog")) problems.push("no progress bar: copy the header, #prog and #chapnav from another page");
  if (dup.length) problems.push("duplicate ids: " + dup.join(", "));
  const refs = [...new Set([...js.matchAll(/getElementById\("([^"]+)"\)/g)].map(x => x[1]))];
  const missing = refs.filter(i => !ids.has(i));
  if (missing.length) problems.push("getElementById targets missing from markup: " + missing.join(", "));

  // 3b. "page 08" inside a link must be the page the link opens (the pages were renumbered once)
  { const ROUTE = ["black-scholes", "binomial", "parity", "early-exercise", "forwards", "carry", "surface", "catalyst", "structures", "spreading", "variance", "dispersion", "execution", "microstructure", "merger", "playbook", "screen", "rulers", "atlas", "real-world", "dynamics", "converts", "book", "capital", "questions"];
    for (const m of h.matchAll(/<a href="([a-z-]+)\.html[^"]*"[^>]*>(?:<[^>]+>)*[Pp]age (\d\d)\b(?!\.)/g)) { const n = ROUTE.indexOf(m[1]) + 1; if ((n || m[1] === "index") && n !== +m[2]) problems.push("link says page " + m[2] + " and opens page " + n); } }
  // 4. internal links
  [...h.matchAll(/(?:href|src)="(?!http|data:|#|mailto:)([^"]+)"/g)].forEach(x => {
    const t = x[1].split("#")[0];
    if (t && !fs.existsSync(path.join(ROOT, t))) problems.push("broken link: " + t);
  });

  // 4b. nothing but text belongs in the head. A term gloss applied by a
  //     search-and-replace over the whole file lands inside <title> or a
  //     meta content= attribute, where the browser renders the raw markup as
  //     the tab label. It happened twice, silently, and shipped.
  const headEnd = h.indexOf("</head>");
  if (headEnd > 0) {
    const head = h.slice(0, headEnd);
    const title = head.match(/<title>([\s\S]*?)<\/title>/);
    if (title && /<[a-z/]/i.test(title[1]))
      problems.push("markup inside <title> — it renders as raw text in the browser tab: "
        + title[1].trim().slice(0, 60));
    [...head.matchAll(/content="([^"]*)"/g)].forEach(m => {
      if (/<[a-z/]/i.test(m[1]))
        problems.push("markup inside a meta content attribute: " + m[1].slice(0, 50));
    });
  }

  // 5. every equation explained
  const eq = (h.match(/class="mline"/g) || []).length;
  const rd = (h.match(/class="mread"/g) || []).length;
  const chaps = [...h.matchAll(/<section class="chapter[^"]*" id="(c\d+)">([\s\S]*?)<\/section>/g)], done = c => /<p class="todo"><b>What to do<\/b>[^<]{40,}<\/p>\s*$/.test(c[2]);
  chaps.filter(c => !done(c)).forEach(c => problems.push(`chapter ${c[1]} does not end with a "What to do" line`));
  if (eq !== rd) problems.push(`${eq} equations but ${rd} plain-English readings — every .mline needs a .mread`);

  // 6. self-marking questions
  h.split('class="check"').slice(1).forEach((block, i) => {
    const opts = block.split("</div>")[0] + block.slice(0, 2000);
    const n = (opts.match(/data-ok/g) || []).length;
    if (n === 0) problems.push(`check block ${i + 1} has no correct answer`);
  });

  // 7. presets point at registered slider groups
  const keys = new Set([...js.matchAll(/,"(\w+)"\);/g)].map(x => x[1]));
  [...h.matchAll(/data-preset="([^"]+)"/g)].forEach(x => {
    if (keys.size && !keys.has(x[1])) problems.push("data-preset names an unregistered group: " + x[1]);
  });

  // 8. executes end to end
  if (js) {
    stubDom();
    let drawErr = null;
    const orig = console.error;
    console.error = (...a) => { drawErr = a.join(" "); };
    try { new Function(LAB + "\n" + js)(); }
    catch (e) { console.error = orig; problems.push("threw at runtime: " + e.message); return problems; }
    console.error = orig;
    if (drawErr) problems.push("a draw function failed: " + drawErr);
    problems.push(...sweep(LAB, js, h));
  }

  // 4b2. line() takes ARRAYS (o, xs, ys, col, w). Handing it a function is a
  //      silent no-op: xs.length is undefined, the loop never runs, and the
  //      curve simply does not appear. Nothing else catches this — check.js
  //      executes the page happily, verify.js only re-derives numbers, and the
  //      figure still draws its axes, so it looks finished. It cost two curves
  //      on page 09 and three on page 08 before a pixel sample found them.
  //      Use the local curve(o, f, col, w) helper for a sampled function.
  //
  //      The reliable signal is positional rather than syntactic: in a correct
  //      call the third argument is the y-values and the fourth is the color,
  //      so a C("--token") sitting in the third slot means an argument is
  //      missing. Matching the arrow-function form alone is not enough — the
  //      first version of this guard missed `line(o, gA, C("--blue"), 2)`,
  //      where the function arrives as a plain variable.
  {
    const args = (src, from) => {           // split one call's arguments
      let d = 0, cur = "", out = [], i = from;
      for (; i < src.length; i++) {
        const ch = src[i];
        if (ch === "(" || ch === "[" || ch === "{") d++;
        else if (ch === ")" || ch === "]" || ch === "}") {
          if (ch === ")" && d === 0) break;
          d--;
        }
        if (ch === "," && d === 0) { out.push(cur.trim()); cur = ""; continue; }
        cur += ch;
      }
      out.push(cur.trim());
      return out;
    };
    const re = /(?<![\w$.])line\s*\(/g;
    let m;
    while ((m = re.exec(js)) !== null) {
      const a = args(js, m.index + m[0].length);
      if (a.length < 3) continue;
      const isFn = t => /^(?:[A-Za-z_$][\w$]*|\([^)]*\))\s*=>/.test(t) || /^function\b/.test(t);
      const isCol = t => /^C\s*\(/.test(t);
      if (isFn(a[1]) || isCol(a[2]))
        problems.push("line() wants (o, xs, ys, col) and got a function or a " +
          "color in the y-values slot — it draws nothing: line(" +
          a.slice(0, 3).join(", ").replace(/\s+/g, " ").slice(0, 52) + "…)");
    }
  }

  return problems;
}

const args = process.argv.slice(2);
const files = args.length ? args
  : fs.readdirSync(ROOT).filter(f => f.endsWith(".html") && f !== "template.html");

/* One process per core. A page is checked alone, so nothing is shared, and the
   slowest pages (the simulations) are spread out rather than queued. */
const { spawn } = require("child_process");
if (process.env.CHECK_WORKER) {
  process.on("message", f => { let p; try { p = check(f); } catch (e) { p = ["check.js itself failed: " + e.message]; } process.send([f, p]); });
} else main();

async function main() {
let total = 0;
const found = {}, queue = files.slice().sort((a, b) => cost(b) - cost(a));
await Promise.all(Array.from({ length: Math.min(files.length, Math.max(1, require("os").cpus().length)) }, () => new Promise((done, fail) => {
  const w = spawn(process.execPath, [__filename], { env: { ...process.env, CHECK_WORKER: "1" }, stdio: ["ignore", "inherit", "inherit", "ipc"] });
  const next = () => queue.length ? w.send(queue.shift()) : (w.disconnect(), done());
  w.on("message", ([f, p]) => { found[f] = p; next(); });
  w.on("exit", code => { if (code) fail(new Error("a check worker died")); });
  next();
})));
files.forEach(f => {
  const p = found[f] || ["was not checked"];
  total += p.length;
  if (p.length) { console.log("\n✗ " + f); p.forEach(x => console.log("    " + x)); }
  else console.log("✓ " + f);
});
/* ── the tutor: two whole-repo checks ──────────────────────────────────
   1. Nothing that looks like an API key, anywhere. The site is public on
      GitHub Pages; the tutor is bring-your-own-key and the repo must never
      hold one, not even in a test file.
   2. Every tutor pack matches the page it was built from. Packs are built
      by mktutor.js and committed; a page edited without rebuilding would
      have the tutor quoting the old text. */
if (!args.length) {
  const tp = [];
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => {
    if ([".git", "node_modules", "dist"].includes(e.name)) return;
    const p = path.join(d, e.name);
    if (e.isDirectory()) return walk(p);
    if (!/\.(html|js|mjs|json|md|css|py|txt|webmanifest|yml|yaml)$/.test(e.name)) return;
    const s = fs.readFileSync(p, "utf8");
    const m = s.match(/sk-ant-[A-Za-z0-9_-]{20,}/);
    if (m) tp.push(path.relative(ROOT, p) + ": contains something shaped like an Anthropic API key (" + m[0].slice(0, 12) + "…)");
  });
  walk(ROOT);
  const crypto = require("crypto"), TD = path.join(ROOT, "tutor");
  const pagesWithChapters = files.filter(f => /<section class="chapter/.test(fs.readFileSync(path.join(ROOT, f), "utf8")));
  for (const f of pagesWithChapters) {
    const pj = path.join(TD, f.replace(/\.html$/, ".json"));
    if (!fs.existsSync(pj)) { tp.push("tutor pack missing for " + f + " — run node mktutor.js"); continue; }
    const src = crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, f), "utf8")).digest("hex").slice(0, 16);
    if (JSON.parse(fs.readFileSync(pj, "utf8")).src !== src) tp.push("tutor pack for " + f + " is out of date — run node mktutor.js");
  }
  if (tp.length) { console.log("\n✗ tutor"); tp.forEach(x => console.log("    " + x)); }
  else console.log("✓ tutor (no keys in the repo, " + pagesWithChapters.length + " packs current)");
  total += tp.length;
}
console.log("\n" + (total ? total + " problem(s) found" : "all pages pass"));
process.exit(total ? 1 : 0);
}
/* pages that draw thousands of random paths go first */
function cost(f) { const s = fs.readFileSync(path.join(ROOT, f), "utf8"); return (/gauss\(|gbm\(/.test(s) ? 1e9 : 0) + s.length; }
