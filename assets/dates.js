/* The dates of 2027 that an options book in the US runs into. Loaded by calendar.html and today.html.
   Checked in December 2026: Federal Reserve (November 12, 2026 revision), BLS release schedule, NYSE holidays.
   Expiries are computed: the third Friday, or the last open day before it. */
const DATES = (() => {
  const RAW = {
    fed: ["2027-01-27", "2027-03-17", "2027-04-28", "2027-06-09", "2027-07-28", "2027-09-15", "2027-11-17", "2028-01-26"],
    cpi: ["2027-01-13", "2027-02-11", "2027-03-10", "2027-04-13", "2027-05-12", "2027-06-10", "2027-07-14", "2027-08-11", "2027-09-14", "2027-10-14", "2027-11-10", "2027-12-10"],
    jobs: ["2027-01-08", "2027-02-05", "2027-03-05", "2027-04-02", "2027-05-07", "2027-06-04", "2027-07-02", "2027-08-06", "2027-09-03", "2027-10-08", "2027-11-05", "2027-12-03"]
  };
  const SHUT = { "2026-12-25": "Christmas", "2027-01-01": "New Year’s Day", "2027-01-18": "Martin Luther King Jr. Day", "2027-02-15": "Washington’s Birthday", "2027-03-26": "Good Friday", "2027-05-31": "Memorial Day", "2027-06-18": "Juneteenth", "2027-07-05": "Independence Day", "2027-09-06": "Labor Day", "2027-11-25": "Thanksgiving", "2027-12-24": "Christmas" };
  const EARLY = { "2026-12-24": "Early close, 1 p.m.", "2027-11-26": "Early close, 1 p.m." };
  const NAME = { fed: "Fed decision", cpi: "Inflation report", jobs: "Jobs report", exp: "Monthly expiry", shut: "Closed", early: "Short day" };
  const AT = { fed: "14:00", cpi: "08:30", jobs: "08:30" };
  const n = iso => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 864e5), iso = d => new Date(d * 864e5).toISOString().slice(0, 10), wd = d => new Date(d * 864e5).getUTCDay();
  const open = d => { const w = wd(d); return w > 0 && w < 6 && !SHUT[iso(d)]; };
  const back = d => { while (!open(d)) d--; return d; }, fwd = d => { while (!open(d)) d++; return d; };
  const third = (y, m) => { const a = Math.round(Date.UTC(y, m, 1) / 864e5); return back(a + (5 - wd(a) + 7) % 7 + 14); };
  const MONTHLY = []; for (let i = 0; i < 13; i++) MONTHLY.push(third(2027 + Math.floor(i / 12), i % 12));
  /* trading days after a, up to and including b */
  const tdays = (a, b) => { let k = 0; for (let d = a + 1; d <= b; d++) if (open(d)) k++; return k; };
  const EV = []; ["fed", "cpi", "jobs"].forEach(k => RAW[k].forEach(s => EV.push({ d: n(s), k, name: NAME[k], at: AT[k] })));
  MONTHLY.forEach(d => EV.push({ d, k: "exp", name: NAME.exp })); Object.keys(SHUT).forEach(s => EV.push({ d: n(s), k: "shut", name: "Closed: " + SHUT[s] })); Object.keys(EARLY).forEach(s => EV.push({ d: n(s), k: "early", name: EARLY[s] }));
  EV.sort((a, b) => a.d - b.d || a.k.localeCompare(b.k));
  const between = (a, b, kinds) => EV.filter(e => e.d > a && e.d <= b && (!kinds || kinds.includes(e.k)));
  /* the expiry nearest to a wanted number of days; every Friday when weekly */
  const expiry = (from, want, weekly) => { let L = MONTHLY; if (weekly) { L = []; for (let d = from + 1; d < from + 100; d++) if (wd(d) === 5) L.push(back(d)); } L = L.filter(d => d > from); return L.reduce((b, d) => Math.abs(d - from - want) < Math.abs(b - from - want) ? d : b, L[0]); };
  const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const say = (d, w) => { const s = iso(d); return (w ? (w === 2 ? DAY[wd(d)] : DAY[wd(d)].slice(0, 3)) + ", " : "") + (w === 1 ? MON[+s.slice(5, 7) - 1].slice(0, 3) : MON[+s.slice(5, 7) - 1]) + " " + +s.slice(8, 10); };
  return { EV, MONTHLY, NAME, n, iso, wd, open, back, fwd, tdays, between, expiry, say, LAST: n("2027-12-17") };
})();
