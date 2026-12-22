/* ═══════════════════════════════════════════════════════════════════════
   structures.js — shared engine for the 09.xx structure pages.

   Load it after assets/lab.js. A page describes its structure as a list of
   legs and mounts the figures it needs; anything particular to one structure
   lives in that page's own script, usually through ST.fig().

   A leg:  {k:"C"|"P"|"S"|"B", K, q, d}
           call, put, stock, or a bond paying K at expiry; q is the signed
           quantity, d the days to expiry (default 30).
   Market: S 100, 30% vol, 30 calendar days, r 4.5% continuous, q 0,
           European Black–Scholes. Units: per share; vega and vanna per vol
           point; volga per vol point squared; theta and charm per calendar day.
   Skew:   sigma(K) = v − s·ln(K/100). `rule` says what a fixed strike's vol does
           when spot moves: 0 leaves it alone (sticky strike), 1 moves it by
           −s·ln(S/100), the local-vol-like rule.
   ═══════════════════════════════════════════════════════════════════════ */
"use strict";
const ST = (function () {
  const MKT = { S: 100, v: 0.30, r: 0.045, days: 30 };
  const G = ["price", "delta", "gamma", "vega", "theta", "vanna", "volga", "charm"];
  const UNIT = { price: 1, delta: 1, gamma: 1, vega: 100, vanna: 100, volga: 1e4, theta: 365, charm: 365 };
  const sg = (x, d) => { const t = Math.abs(x).toFixed(d); return (+t === 0 ? "" : x > 0 ? "+" : "−") + t; };
  const num = (x, d) => (x < 0 && +Math.abs(x).toFixed(d) !== 0 ? "−" : "") + Math.abs(x).toFixed(d);

  /* ── pricing ── */
  function vol(K, S, o) {
    o = o || {};
    const s = o.skew || 0;
    return Math.max(0.01, (o.v === undefined ? MKT.v : o.v) - s * Math.log(K / MKT.S) - (o.rule || 0) * s * Math.log(S / MKT.S));
  }
  /* one leg, gone days after the trade */
  function leg(l, S, gone, o) {
    o = o || {};
    const r = o.r === undefined ? MKT.r : o.r, left = (l.d === undefined ? MKT.days : l.d) - (gone || 0), T = left / 365;
    const z = { price: 0, delta: 0, gamma: 0, vega: 0, theta: 0, vanna: 0, volga: 0, charm: 0 };
    if (l.k === "S") { z.price = S; z.delta = 1; return z; }
    if (l.k === "B") { z.price = l.K * Math.exp(-r * Math.max(0, T)); z.theta = T > 0 ? r * z.price / 365 : 0; return z; }
    const cp = l.k === "C";
    if (T <= 1e-9) {
      z.price = Math.max(0, cp ? S - l.K : l.K - S);
      z.delta = cp ? (S > l.K ? 1 : 0) : (S < l.K ? -1 : 0);
      return z;
    }
    const x = bs(S, l.K, T, l.v === undefined ? vol(l.K, S, o) : l.v, r, o.q || 0, cp);
    G.forEach(g => { z[g] = x[g] / UNIT[g]; });
    return z;
  }
  /* the whole structure, plus the hidden delta the spot–vol rule adds */
  function at(legs, S, gone, o) {
    const t = { skewD: 0 };
    G.forEach(g => { t[g] = 0; });
    legs.forEach(l => {
      const x = leg(l, S, gone, o);
      G.forEach(g => { t[g] += l.q * x[g]; });
      if (o && o.rule && o.skew) t.skewD += l.q * x.vega * 100 * (-o.rule * o.skew / S);
    });
    t.carried = t.delta + t.skewD;
    return t;
  }
  const px = (legs, S, gone, o) => at(legs, S, gone, o).price;
  const first = legs => Math.min(...legs.filter(l => l.k !== "S").map(l => l.d === undefined ? MKT.days : l.d));
  const legC = (K, q, d) => ({ k: "C", K, q, d }), legP = (K, q, d) => ({ k: "P", K, q, d }),
    stock = q => ({ k: "S", q }), bond = (K, q, d) => ({ k: "B", K, q, d });
  /* American option on a CRR tree: {price, boundary}. The boundary is the spot,
     today, at which exercising a put first beats holding it. */
  function crr(S, K, T, v, r, cp, n, q) {
    n = n || 500; q = q || 0;
    const dt = T / n, u = Math.exp(v * Math.sqrt(dt)), d = 1 / u, p = (Math.exp((r - q) * dt) - d) / (u - d), df = Math.exp(-r * dt);
    const V = new Float64Array(n + 1), pay = s => Math.max(0, cp ? s - K : K - s);
    for (let i = 0; i <= n; i++) V[i] = pay(S * Math.pow(u, 2 * i - n));
    for (let j = n - 1; j >= 0; j--) for (let i = 0; i <= j; i++)
      V[i] = Math.max(df * (p * V[i + 1] + (1 - p) * V[i]), pay(S * Math.pow(u, 2 * i - j)));
    return V[0];
  }
  function putBoundary(K, T, v, r, n) {
    let lo = K * 0.4, hi = K;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (crr(m, K, T, v, r, false, n) - (K - m) > 1e-7) hi = m; else lo = m; }
    return (lo + hi) / 2;
  }
  const root = (f, a, b) => {
    let fa = f(a); if (fa * f(b) > 0) return NaN;
    for (let i = 0; i < 100; i++) { const m = (a + b) / 2, fm = f(m); if (fa * fm <= 0) b = m; else { a = m; fa = fm; } }
    return (a + b) / 2;
  };
  /* every sign change of f on a grid, refined */
  function zeros(f, a, b, n) {
    const out = []; n = n || 200;
    for (let i = 0; i < n; i++) {
      const x = a + (b - a) * i / n, y = a + (b - a) * (i + 1) / n;
      if (f(x) * f(y) < 0) out.push(root(f, x, y));
    }
    return out;
  }

  /* ── figure plumbing ── */
  const el = id => document.getElementById(id), DRAW = [];
  const curve = (o, f, col, w, dash) => {
    const xs = [], ys = [], n = 200;
    for (let i = 0; i <= n; i++) { const x = o.x0 + (o.x1 - o.x0) * i / n; xs.push(x); ys.push(f(x)); }
    line(o, xs, ys, col, w, dash);
  };
  const span = (fs, a, b) => {
    let lo = 0, hi = 0;
    fs.forEach(f => { for (let i = 0; i <= 80; i++) { const y = f(a + (b - a) * i / 80); if (isFinite(y)) { lo = Math.min(lo, y); hi = Math.max(hi, y); } } });
    const m = (hi - lo) * 0.08 || 0.1; return [lo - m, hi + m];
  };
  const kv = (id, rows) => { el("kv_" + id).innerHTML = kvHTML(rows); };
  /* a row of toggle buttons driving state[k] */
  function seg(id, names, state, k, redraw) {
    const host = el("seg_" + id);
    host.innerHTML = names.map((n, i) => `<button type="button" aria-pressed="${i === (state[k] || 0)}">${n}</button>`).join("");
    const bs_ = [...host.querySelectorAll("button")];
    const sync = () => bs_.forEach((b, i) => b.setAttribute("aria-pressed", i === state[k]));
    bs_.forEach((b, i) => b.addEventListener("click", () => { state[k] = i; sync(); redraw(); }));
    return sync;
  }
  /* The general figure: sliders in #ctl_<id>, optional toggle in #seg_<id>,
     readout in #kv_<id>, and draw(state) returning the readout rows. */
  function fig(id, c, key) {
    const state = c.state;
    let sync = null;
    const redraw = () => { if (sync) sync(); const rows = c.draw(state); if (rows) kv(id, rows); };
    if (c.seg) sync = seg(id, c.seg, state, c.segKey || "set", redraw);
    sliders(el("ctl_" + id), (c.sliders || []).map((s, i) => Object.assign({ id: id + "_" + i, lbl: "" }, s)), state, redraw, key || id);
    DRAW.push(redraw);
    return state;
  }
  /* a figure that is only curves of the sliders:
     curves(s) -> [[f, "--colour", width, dash], …], at(s) -> [x, label], read(s) -> rows */
  function plot(id, c, key) {
    return fig(id, Object.assign({}, c, { draw(s) {
      const fs = c.curves(s), [x0, x1] = c.x, [y0, y1] = (typeof c.y === "function" ? c.y(s) : c.y) || span(fs.map(f => f[0]), x0, x1), o = Fig(el("cv_" + id), { h: c.h || 290, x0, x1, y0, y1, pad: { l: c.l || 54 } });
      axes(o, c.xf || F.usd, c.yf || F.usd, 5, 5);
      clip(o, () => fs.forEach(([f, col, w, dash]) => curve(o, f, C(col), w || 3, dash)));
      if (c.at) { const [x, t] = c.at(s); vline(o, x, C("--ochre"), t); }
      return c.read(s);
    } }), key);
  }
  const F = {
    days: v => v.toFixed(0) + "d", usd: v => v.toFixed(0), usd1: v => v.toFixed(1), usd2: v => v.toFixed(2),
    pct: v => (v * 100).toFixed(0) + "%", s2: v => sg(v, 2)
  };

  /* ── value or P&L across spot, with a days-left slider ──
     sets: [{n, legs, ref, refName}]; pnl: subtract the opening price */
  function value(id, c, key) {
    const lo = c.lo || 80, hi = c.hi || 120, D = c.days || 30, snaps = c.snaps || [30, 14, 7], pnl = c.pnl !== false;
    return fig(id, {
      state: { days: c.open === undefined ? Math.round(D / 2) : c.open, S: 100, set: 0 },
      seg: c.sets.length > 1 ? c.sets.map(s => s.n) : null,
      sliders: [
        { k: "days", name: c.daysName || "Days left", min: 0, max: D, step: 1, fmt: F.days },
        { k: "S", name: "Read at stock price", min: lo, max: hi, step: 0.5, fmt: F.usd1 }
      ],
      draw(s) {
        const z = c.sets[s.set], base = pnl ? px(z.legs, 100, 0) : 0, f = d => x => px(z.legs, x, D - d) - base;
        const fs = snaps.concat([0]).map(f).concat(z.ref ? [z.ref] : []), [y0, y1] = span(fs, lo, hi);
        const o = Fig(el("cv_" + id), { h: c.h || 300, x0: lo, x1: hi, y0, y1, pad: { l: 54 } });
        axes(o, F.usd, v => num(v, y1 - y0 < 4 ? 1 : 0), 5, 5);
        clip(o, () => {
          if (z.ref) curve(o, z.ref, C("--ochre"), 1.4, [2, 3]);
          snaps.forEach(d => curve(o, f(d), C("--grey"), 1.1, [4, 3]));
          curve(o, f(0), C("--ink"), 1.6);
          curve(o, f(s.days), C("--blue"), 3);
        });
        vline(o, s.S, C("--ochre"), "stock " + s.S.toFixed(0));
        const x = at(z.legs, s.S, D - s.days);
        return [["Days left", s.days.toFixed(0)], ["Value", num(x.price, 2)], ["P&L since opening", sg(x.price - px(z.legs, 100, 0), 2)],
          ["P&L if held to expiry here", sg(px(z.legs, s.S, D) - px(z.legs, 100, 0), 2)],
          ["Delta", sg(x.delta, 3)], ["Gamma", sg(x.gamma, 4)], ["Vega / pt", sg(x.vega, 3)], ["Theta / day", sg(x.theta, 3)]];
      }
    }, key);
  }

  /* ── one greek across spot, at a chosen number of days left ── */
  const GN = ["Delta", "Gamma", "Vega", "Theta", "Vanna"], GK = ["delta", "gamma", "vega", "theta", "vanna"];
  function greeks(id, c, key) {
    const lo = c.lo || 80, hi = c.hi || 120, D = c.days || 30;
    return fig(id, {
      state: { set: c.greek === undefined ? 1 : c.greek, days: c.open || D, S: 100 },
      seg: GN,
      sliders: [
        { k: "days", name: c.daysName || "Days left", min: 1, max: c.maxDays || D, step: 1, fmt: F.days },
        { k: "S", name: "Read at stock price", min: lo, max: hi, step: 0.5, fmt: F.usd1 }
      ],
      draw(s) {
        /* beyond the opening tenor the slider lengthens every leg */
        const legsAt = d => c.legs.map(l => l.k === "S" ? l : Object.assign({}, l, { d: (l.d === undefined ? MKT.days : l.d) - D + d }));
        const g = GK[s.set], f = d => { const L = legsAt(d); return x => at(L, x, 0)[g]; };
        const [y0, y1] = span([f(D), f(s.days)], lo, hi);
        const o = Fig(el("cv_" + id), { h: c.h || 290, x0: lo, x1: hi, y0, y1, pad: { l: 58 } });
        const dp = y1 - y0 < 0.02 ? 4 : y1 - y0 < 0.2 ? 3 : 2;
        axes(o, F.usd, v => num(v, dp), 5, 5);
        clip(o, () => { curve(o, f(D), C("--grey"), 1.4, [5, 4]); curve(o, f(s.days), C("--blue"), 3); });
        vline(o, s.S, C("--ochre"), "stock " + s.S.toFixed(0));
        const x = at(legsAt(s.days), s.S, 0);
        return [["Days left", s.days.toFixed(0)], ["Value", num(x.price, 2)], ["Delta", sg(x.delta, 3)], ["Gamma", sg(x.gamma, 4)],
          ["Vega / pt", sg(x.vega, 3)], ["Theta / day", sg(x.theta, 4)], ["Vanna / pt", sg(x.vanna, 4)], ["Volga / pt", sg(x.volga, 4)], ["Charm / day", sg(x.charm, 4)]];
      }
    }, key);
  }

  /* ── skew and the hidden delta ──
     The delta-hedged P&L of an instant move, under sticky strike and under the
     reader's rule; the readout prices the structure on the skew. */
  function skew(id, c, key) {
    const lo = c.lo || 92, hi = c.hi || 108;
    return fig(id, {
      state: { skew: 0.3, rule: 1, set: 0 }, seg: c.sets.length > 1 ? c.sets.map(s => s.n) : null,
      sliders: [
        { k: "skew", name: "Skew slope (vol pts per 1% of strike)", min: -0.6, max: 0.6, step: 0.05, fmt: v => sg(v, 2) },
        { k: "rule", name: "Sticky strike (0) to local vol (1)", min: 0, max: 1, step: 0.05, fmt: v => v.toFixed(2) }
      ],
      draw(s) {
        const L = c.sets[s.set].legs, w = { skew: s.skew, rule: s.rule }, k = { skew: s.skew, rule: 0 };
        const a = at(L, 100, 0, w), h = u => x => px(L, x, 0, u) - a.price - a.delta * (x - 100);
        const [y0, y1] = (([a, b]) => b - a < 0.01 ? [-0.1, 0.1] : [a, b])(span([h(k), h(w)], lo, hi));
        const o = Fig(el("cv_" + id), { h: c.h || 280, x0: lo, x1: hi, y0, y1, pad: { l: 58 } });
        axes(o, F.usd, v => num(v, 2), 5, 5);
        clip(o, () => { curve(o, h(k), C("--grey"), 1.8, [6, 4]); curve(o, h(w), C("--blue"), 3); });
        vline(o, 100, C("--ochre"), "spot");
        return [["Price at flat 30", num(px(L, 100, 0), 2)], ["Price on this skew", num(a.price, 2)],
          ["Vega / pt", sg(a.vega, 3)], ["Screen delta", sg(a.delta, 3)], ["Hidden delta", sg(a.skewD, 3)], ["Delta carried", sg(a.carried, 3)],
          ["Shares to hedge, screen", sg(-a.delta * 100, 0)], ["Shares to hedge, your rule", sg(-a.carried * 100, 0)]];
      }
    }, key);
  }

  /* ── a hedged month, one day at a time ──
     Lognormal closes at the realized vol; every close the structure is repriced
     at 30 implied and re-hedged, and cash is financed at r. */
  function hedgeRun(legs, seed, rv, n) {
    n = n || first(legs);
    return withSeed(seed, () => {
      const dt = 1 / 365, out = []; let S = 100, cum = 0, cg = 0, ct = 0;
      for (let i = 0; i < n; i++) {
        const x = at(legs, S, i), S1 = S * Math.exp((MKT.r - 0.5 * rv * rv) * dt + rv * Math.sqrt(dt) * gauss());
        const pnl = px(legs, S1, i + 1) - x.price - x.delta * (S1 - S) - MKT.r * (x.price - x.delta * S) * dt;
        /* rent: theta with the financing of the hedged book taken out */
        const gam = 0.5 * x.gamma * (S1 - S) * (S1 - S), th = x.theta - MKT.r * (x.price - x.delta * S) * dt;
        cum += pnl; cg += gam; ct += th;
        out.push({ day: i + 1, S0: S, S1, move: S1 / S - 1, pnl, gam, th, cum, cg, ct });
        S = S1;
      }
      return out;
    });
  }
  /* the vega estimate of a month's hedged P&L: gamma held at its opening value */
  const vegaEst = (legs, rv) => { const x = at(legs, 100, 0); return 0.5 * x.gamma * 1e4 * (rv * rv - MKT.v * MKT.v) * first(legs) / 365; };
  function hedge(id, c, key) {
    const n = c.n || first(c.legs), st = { rv: c.rv || 40, seed: c.seed || 1, day: 0 }, be = MKT.v / Math.sqrt(365);
    let run = hedgeRun(c.legs, st.seed, st.rv / 100, n);
    const again = () => { run = hedgeRun(c.legs, st.seed, st.rv / 100, n); };
    let lastRv = st.rv;
    fig(id, {
      state: st,
      sliders: [{ k: "rv", lbl: "", name: "Realized vol of the path", min: 10, max: 70, step: 1, fmt: v => v.toFixed(0) + "%" }],
      draw(s) {
        if (s.rv !== lastRv) { lastRv = s.rv; again(); }
        const d = s.day, sh = run.slice(0, d), xs = [0].concat(sh.map(r => r.day)), col = k => [0].concat(sh.map(r => r[k]));
        const all = run.flatMap(r => [r.cum, r.cg, r.ct]).concat(0), lo = Math.min(...all), hi = Math.max(...all), m = (hi - lo) * 0.08;
        const o = Fig(el("cv_" + id), { h: 250, x0: 0, x1: n, y0: lo - m, y1: hi + m, pad: { l: 54 } });
        axes(o, v => "d" + v.toFixed(0), v => num(v, hi - lo < 3 ? 1 : 0), 6, 4);
        if (d) clip(o, () => { line(o, xs, col("cg"), C("--moss"), 1.8); line(o, xs, col("ct"), C("--verm"), 1.8); line(o, xs, col("cum"), C("--blue"), 3); });
        const o2 = Fig(el("cv_" + id + "b"), { h: 150, x0: 0, x1: n, y0: 0, y1: Math.max(2, ...run.map(r => Math.abs(r.move) * 100)) * 1.1, pad: { l: 54 } });
        axes(o2, v => "d" + v.toFixed(0), v => v.toFixed(0) + "%", 6, 3);
        const w = o2.pw / n;
        sh.forEach(r => {
          const y = Math.abs(r.move) * 100;
          o2.g.fillStyle = C(r.pnl >= 0 ? "--moss" : "--verm");
          o2.g.fillRect(o2.X(r.day - 0.5) - w * 0.3, o2.Y(y), w * 0.6, o2.Y(0) - o2.Y(y));
        });
        clip(o2, () => line(o2, [0, n], [be * 100, be * 100], C("--ochre"), 1.6, [5, 4]));
        const L = sh[d - 1];
        el("msg_" + id).textContent = d ? "Day " + d + ": stock " + sg(L.move * 100, 2) + "% to " + L.S1.toFixed(2) + ". Gamma " + sg(L.gam, 3) +
          ", theta " + sg(L.th, 3) + ", day " + sg(L.pnl, 3) + "." : (c.intro || "Day 0: the position is on and hedged. Press Next day.");
        const rv = d ? Math.sqrt(sh.reduce((a, r) => a + Math.log(1 + r.move) ** 2, 0) / d * 365) : NaN;
        return [["Day", d + " / " + n], ["Stock", (d ? L.S1 : 100).toFixed(2)], ["Hedged P&L", d ? sg(L.cum, 2) : "0.00"],
          ["  from gamma", d ? sg(L.cg, 2) : "0.00"], ["  from theta", d ? sg(L.ct, 2) : "0.00"],
          ["Realized so far", d ? (rv * 100).toFixed(1) + "%" : "—"], ["Estimate for the month", sg(vegaEst(c.legs, s.rv / 100), 2)]];
      }
    }, key);
    const redraw = DRAW[DRAW.length - 1], on = (b, f) => el(b + "_" + id).addEventListener("click", () => { f(); redraw(); });
    on("next", () => { st.day = Math.min(n, st.day + 1); });
    on("rest", () => { st.day = n; });
    on("new", () => { st.seed++; st.day = 0; again(); });
    return st;
  }

  /* ── the morning after an event ── */
  function crushCase(legs, pre, post) {
    const n = first(legs), T0 = n / 365, T1 = (n - 1) / 365, p0 = px(legs, 100, 0, { v: pre });
    const pnl = x => px(legs, 100 * (1 + x), 1, { v: post }) - p0;
    const J2 = pre * pre * T0 - post * post * T1, J = J2 > 0 ? Math.sqrt(J2) : 0;
    return { p0, pnl, J, mad: J * Math.sqrt(2 / Math.PI), be: zeros(pnl, -0.4, 0.4, 400), flat: pnl(0) };
  }
  function crush(id, c, key) {
    return fig(id, {
      state: { pre: 0.40, post: 0.25, x: c.x || 0 },
      sliders: [
        { k: "pre", name: "30-day vol before the event", min: 0.25, max: 0.9, step: 0.01, fmt: F.pct },
        { k: "post", name: "29-day vol the morning after", min: 0.1, max: 0.6, step: 0.01, fmt: F.pct },
        { k: "x", name: "Overnight move", min: -0.15, max: 0.15, step: 0.005, fmt: v => sg(v * 100, 1) + "%" }
      ],
      draw(s) {
        const e = crushCase(c.legs, s.pre, s.post), f = x => e.pnl(x / 100), [y0, y1] = span([f], -16, 16);
        const o = Fig(el("cv_" + id), { h: c.h || 290, x0: -16, x1: 16, y0, y1, pad: { l: 54 } });
        axes(o, v => sg(v, 0) + "%", v => num(v, y1 - y0 < 5 ? 1 : 0), 6, 5);
        clip(o, () => {
          if (e.J > 0) curve(o, x => y0 + npdf(x / 100 / e.J) / 0.4 * (y1 - y0) * 0.5, C("--grey"), 1.3);
          curve(o, f, C("--blue"), 3);
        });
        e.be.filter(b => Math.abs(b) < 0.16).forEach(b => vline(o, b * 100, C("--ochre"), "BE " + sg(b * 100, 1) + "%"));
        return [["Price before", num(e.p0, 2)], ["Event sd", e.J ? (e.J * 100).toFixed(1) + "%" : "none priced"],
          ["Expected absolute move", e.J ? (e.mad * 100).toFixed(1) + "%" : "—"],
          ["Breakeven", e.be.length ? e.be.map(b => sg(b * 100, 1) + "%").join(" / ") : "none"],
          ["No move", sg(e.flat, 2)], ["At your move", sg(e.pnl(s.x), 2)]];
      }
    }, key);
  }

  /* ── two rulers: E[payoff] of a structure when the month is normal or t(4) ── */
  const t4pdf = t => 0.375 * Math.pow(1 + t * t / 4, -2.5), t4cdf = t => 0.5 + t * (t * t + 6) / (2 * Math.pow(t * t + 4, 1.5));

  /* the month's arithmetic move X under one of three shapes:
     0 normal, 1 t(4) with the same sigma, 2 t(4) with the same mean absolute
     move. E|t(4)| is exactly 1, so its scale is its MAD. */
  const SHAPES = ["Normal", "Fat tails, same σ", "Fat tails, same MAD"];
  function shape(kind, sig) {
    const k = kind ? (kind === 1 ? sig / Math.SQRT2 : sig * Math.sqrt(2 / Math.PI)) : sig;
    return { sd: kind === 2 ? k * Math.SQRT2 : sig, mad: kind ? k : sig * Math.sqrt(2 / Math.PI), pdf: x => (kind ? t4pdf(x / k) : npdf(x / k)) / k, cdf: x => kind ? t4cdf(x / k) : ncdf(x / k) };
  }
  /* E[f(S_T)] with S_T = 100(1 + X); the stock cannot go below zero */
  function expect(f, d) {
    const lo = -1, hi = 4, n = 10000, h = (hi - lo) / n; let s = f(0) * d.cdf(-1);
    for (let i = 0; i <= n; i++) { const x = lo + i * h; s += f(100 * (1 + x)) * d.pdf(x) * h * (i === 0 || i === n ? 0.5 : 1); }
    return s;
  }
  function rulers(id, c, key) {
    const n = first(c.legs), sig = 0.3 * Math.sqrt(n / 365), cost = px(c.legs, 100, 0), pay = S => px(c.legs, S, n);
    return fig(id, {
      state: { kind: 1, v: 0.3 }, seg: SHAPES, segKey: "kind",
      sliders: [{ k: "v", name: "True vol over the month", min: 0.15, max: 0.5, step: 0.01, fmt: F.pct }],
      draw(s) {
        const w = s.v * Math.sqrt(n / 365), d = shape(s.kind, w), nd = shape(0, sig), top = Math.max(d.pdf(0), nd.pdf(0)) * 1.1, o = Fig(el("cv_" + id), { h: c.h || 290, x0: -25, x1: 25, y0: 0, y1: top, pad: { l: 40 } });
        axes(o, v => sg(v, 0) + "%", () => "", 10, 4);
        const P = [], q = x => pay(100 + x) - cost; for (let x = -25; x <= 25; x += 0.25) P.push(q(x)); const a = Math.min(...P), b = Math.max(...P);
        clip(o, () => {
          curve(o, x => (q(x) - a) / (b - a) * top * 0.9, C("--ochre"), 1.8, [6, 4]);
          curve(o, x => nd.pdf(x / 100), C("--grey"), 1.6); curve(o, x => d.pdf(x / 100), C("--blue"), 3);
        });
        const held = expect(pay, d) - cost; let win = 0; for (let x = -1; x < 3; x += 0.0005) if (pay(100 * (1 + x)) > cost) win += d.pdf(x) * 0.0005;
        return [["σ of the month", (d.sd * 100).toFixed(2) + "%"], ["Average absolute move", (d.mad * 100).toFixed(2) + "%"], ["Finishes in profit", (win * 100).toFixed(1) + "%"], ["Held to expiry, on average", sg(held, 2)], ["Delta-hedged, about", sg(vegaEst(c.legs, d.sd / Math.sqrt(n / 365)), 2)]];
      }
    }, key);
  }

  /* The same question for a structure with an open tail: log moves cut off at
     ±150% and the average stock price pinned to the forward. A t(4) log move
     has no finite average price without the cut. Returns the average P&L at
     expiry (cost carried) and the chance of a profit. */
  function land(legs, kind) {
    const n = first(legs), d = shape(kind, MKT.v * Math.sqrt(n / 365)), h = 0.001, up = Math.exp(MKT.r * n / 365), cost = px(legs, 100, 0) * up, w = [];
    let m = 0, q = 0, a = 0, win = 0, u;
    for (let i = -1500; i <= 1500; i++) { const p = d.pdf(i * h) * h; w.push(p); m += p; q += p * Math.exp(i * h); }
    const s = 100 * up * m / q, all = d.cdf(1.5) - d.cdf(-1.5);
    w.forEach((p, j) => {
      const x = (j - 1500) * h, v = px(legs, s * Math.exp(x), n) - cost; a += p * v / m;
      if (j) { const z = u * v < 0 ? x - h * v / (v - u) : x, A = d.cdf(z) - d.cdf(x - h), B = d.cdf(x) - d.cdf(z); win += (u > 0 ? A : 0) + (v > 0 ? B : 0); }
      u = v;
    });
    return { avg: a, win: win / all, sd: d.sd };
  }
  /* sets: [{n, legs}]; which structure is a slider, the shape is the toggle */
  function tails(id, c, key) {
    const lo = c.lo || 70, hi = c.hi || 135, R = c.sets.map(z => [0, 1, 2].map(k => land(z.legs, k))), sig = MKT.v * Math.sqrt(first(c.sets[0].legs) / 365), nd = shape(0, sig);
    return fig(id, {
      state: { kind: 1, side: 0 }, seg: SHAPES, segKey: "kind",
      sliders: [{ k: "side", name: c.name || "Which structure", min: 0, max: c.sets.length - 1, step: 1, fmt: v => c.sets[v].n }],
      draw(s) {
        const z = c.sets[s.side].legs, d = shape(s.kind, sig), top = Math.max(d.pdf(0), nd.pdf(0)) * 1.1, g = S => px(z, S, first(z)), P = [];
        for (let S = lo; S <= hi; S += 0.5) P.push(g(S)); const a = Math.max(Math.min(...P), Math.max(...P) - 25), b = Math.max(...P);
        const o = Fig(el("cv_" + id), { h: c.h || 280, x0: lo, x1: hi, y0: 0, y1: top, pad: { l: 40 } });
        axes(o, F.usd, () => "", 6, 4);
        clip(o, () => {
          curve(o, S => (g(S) - a) / (b - a) * top * 0.9, C("--ochre"), 1.8, [6, 4]);
          curve(o, S => nd.pdf(Math.log(S / 100)), C("--grey"), 1.6); curve(o, S => d.pdf(Math.log(S / 100)), C("--blue"), 3);
        });
        const r = R[s.side][s.kind]; return [["Structure", c.sets[s.side].n], ["σ of the month", (r.sd * 100).toFixed(1) + "%"], ["Average P&L at expiry", sg(r.avg, 2)], ["Finishes in profit", (r.win * 100).toFixed(1) + "%"], ["Price", num(px(z, 100, 0), 2)]];
      }
    }, key);
  }

  /* ── the hero: value curves draining toward the expiry payoff ── */
  function hero(legs, c) {
    c = c || {};
    const cv = el("heroCv"), D = first(legs), lo = c.lo || 75, hi = c.hi || 125; let w, h, g, raf, t0, y0, y1;
    const f = left => x => px(legs, x, D - left);
    const nar = () => w < 700;
    const X = s => nar() ? w * (0.04 + 0.92 * (s - lo) / (hi - lo)) : w * (0.40 + 0.58 * (s - lo) / (hi - lo));
    const Y = v => { const u = (v - y0) / (y1 - y0); return nar() ? h * (0.97 - 0.2 * u) : h * (0.92 - 0.6 * u); };
    const path = left => { const k = f(left); g.beginPath(); for (let i = 0; i <= 120; i++) { const s = lo + (hi - lo) * i / 120; i ? g.lineTo(X(s), Y(k(s))) : g.moveTo(X(s), Y(k(s))); } g.stroke(); };
    function draw(ph) {
      g.clearRect(0, 0, w, h);
      g.lineWidth = 1; g.strokeStyle = C("--grey"); g.globalAlpha = 0.22; [1, 0.6, 0.35, 0.18, 0.07].forEach(k => path(D * k));
      g.globalAlpha = 0.4; g.strokeStyle = C("--ink"); g.lineWidth = 1.2; path(0);
      g.globalAlpha = 0.6; g.strokeStyle = C("--blue"); g.lineWidth = 2.4; path(D * (0.03 + 0.97 * (0.5 + 0.5 * Math.cos(ph * 0.4))));
      g.globalAlpha = 1;
    }
    const tick = t => { if (!t0) t0 = t; draw((t - t0) / 1000); raf = requestAnimationFrame(tick); };
    return function () {
      const dpr = window.devicePixelRatio || 1;
      w = cv.clientWidth; h = cv.clientHeight; cv.width = w * dpr; cv.height = h * dpr;
      g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const s = span([f(D), f(0)], lo, hi); y0 = s[0]; y1 = s[1];
      if (c.offset) { const a = [f(D), f(0)].flatMap(k => [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => k(lo + (hi - lo) * i / 8))); y0 = Math.min(...a); y1 = Math.max(...a); }
      draw(0); if (RM) return;
      if (raf) cancelAnimationFrame(raf); t0 = 0; raf = requestAnimationFrame(tick);
    };
  }
  const drawAll = () => DRAW.forEach(f => f());

  return { MKT, F, sg, num, vol, leg, at, px, first, legC, legP, stock, bond, crr, putBoundary, root, zeros,
    el, curve, span, kv, fig, plot, value, greeks, skew, hedge, hedgeRun, vegaEst, crush, crushCase, t4pdf, t4cdf, shape, expect, rulers, land, tails, hero, drawAll };
})();
