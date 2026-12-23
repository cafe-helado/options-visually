# Options, visually — working notes

An interactive series on options theory. Static HTML, no framework, no build step,
no dependencies. Twenty-five numbered pages with sub-pages under 09, 18, 19, 21 and 24, plus
companions: the course, the problem sheets, the program, the workbook, the exam, the paper book and the toolkit.

## Before you change anything

**Run `node check.js`, then `node verify.js`.** There is no compiler and no test
framework, so these two are the whole safety net.

`check.js` is structural. It parses each page against the engine, verifies every
`getElementById` target exists, catches duplicate ids, resolves internal links, confirms
every equation has a plain-English reading, checks each self-marking question has an
answer, refuses markup inside `<title>` or a meta attribute, and executes every page end
to end under a stubbed DOM.

`verify.js` is numeric. It loads each page's shipped `<script>` under a stubbed DOM,
shadows `kvHTML` so every figure readout is captured, and re-derives the numbers the
prose asserts. `check.js` cannot tell you that a sentence claims 58% where the figure
beside it computes 42% — this can, and that is exactly what it caught. Adding a claim is
three lines. **If a number is in the prose and not in `verify.js`, it is not checked.**

Run both before every commit. Each spreads the pages over the processor cores, one process
per page, so together they take well under a minute.

**`check.js` also moves the sliders.** Every slider in every group goes to both ends, alone and
against the rest, and the run fails if a readout prints `NaN` or `Infinity`, a draw throws, or a
canvas is handed a point that is not a number, or a whole curve lies off its chart (use
`...room(ys)` for an axis; `min*1.1` moves the wrong way when all the values are positive). A browser drops such a point without a word: the
hedging chart in chapter 06 of page 01 was an empty box for a month because a line of prices held
the whole result of `bs()` instead of its `.price`. So a figure needs an answer for “no solution”
(“none below 180”), for a price of zero, and for a flat line (an axis with `y0 === y1`). One page
froze the browser: `nice(0)` was a step of 0, and a loop that adds 0 never ends (it is 1 now).

## The rule that produces everything else

**Never explain a thing before the reader has watched it happen.** Page 01 withholds
the Black–Scholes formula until chapter four because by then the reader has already
seen the price assemble itself from simulated payoffs. The formula arrives as a summary
of something witnessed, not a fact to accept.

When planning a page, the question is: *what is the simulation or interaction that makes
the conclusion obvious, and what is the minimum the reader needs to understand it?*
Order the chapters from that answer. A chapter whose figure could be replaced by a
sentence is prose, and should be folded into its neighbor.

## Verify the arithmetic before it reaches the prose

This is not optional and it has repeatedly paid for itself. Write a throwaway node
script, compute the numbers, then write the sentence. Doing this caught:

- a claim about vol-time equivalence wrong by a factor of nine (page 01)
- a sign convention backwards on charm — it is `+∂θ/∂S`, not minus (page 01)
- three wrong worked examples in a source document, where the spreadsheet it
  disagreed with was right (page 03)
- a jade lizard that was not a jade lizard, because the credit did not cover the
  spread width — which became a whole chapter (page 09)
- a benchmark demonstration where both algorithms agreed, defeating the point,
  until the case was re-derived (page 13)
- an interest floor quoted as $1.47 when it is $1.49, caught by a harness that
  recomputes every number in the prose from the code that ships
- an exceedance probability stated backwards on page 08 — the prose said the stock
  beats the straddle-implied move 58% of the time, the figure two inches away
  computed 42%, and 58% was the probability of staying *inside* it
- a benchmark number on page 13 quoted as 1.47 from a single random draw, on a
  figure that redraws its path every load and returns anywhere from 0.9 to 2.1 (page 04)
- a variance swap payoff coded in decimals when vega notional is dollars per
  volatility *point* — a clean 100x error that surfaced only because the prose
  carried independently computed numbers to check against (page 11)
- four stale figures on pages 07, 13 and 11 found when the thin pages got
  claims: a jump skew of 8.46 where the page computes 8.24, a variance strike of
  30.44 where it is 30.40, a "half-yearly" jump that gave the once-in-two-years
  number, and a post-fill drift quoted from one random draw
- a tick on page 14 quoted as 11.57 vol points on a "seven-day five-delta"; a
  five-delta weekly is 0.70 at any volatility, and 11.57 belongs to a 0.2-delta.
  It had stood since the page was written because the page had no claims
- a breach rate on page 18 quoted from a 400k-draw simulation when the page
  integrates it exactly; the simulation said 37.56% and the truth is 37.39%,
  and the same page's estimator figures were quoted from one run of a
  resampling chart until they were replaced with the closed-form limits

If a number appears in the text, it was computed first. Where a figure rests on an
assumption that cannot be measured — price impact, dealer positioning, spread
composition — put the parameter on a slider and label it as an assumption in the prose.

## Repo shape

```
index.html            series landing; entry list must match ROADMAP.md
<page>.html           one file per page, self-contained apart from assets/
assets/lab.css        design system: tokens, typography, every component
assets/mobile.css     phone corrections and touch targets
assets/lab.js         engine: Black–Scholes + greeks, plotting, sliders,
                      teaching layer, tooltips, scroll chrome, LAB.boot
assets/structures.js  second engine, for the 09.xx structure pages only
assets/problems.js    problem engine (PROB): seeds, grading, hints, worked solutions
assets/problem-sets.js the bank: sets 1-12 are the sheets, set 0 lives in chapters
assets/dates.js       the dates of 2027 (DATES): Fed, reports, holidays, expiries, and date helpers
assets/position.js    legs: parse, price, add up, and the form to enter them
assets/study.js       the 252-day curriculum, built by mkstudy.py
assets/course.js      hand-written goals, reading order and chapter links per day
assets/pwa.js         service-worker registration and its one toast
sw.js                 precaches the whole series; must list every page
manifest.webmanifest  install metadata
icons/                PWA icons, generated by mkicons.py — do not hand-edit
mkicons.py            draws them as PNG with zlib and no imaging library
template.html         copy this to start a page
mkhistory.py          prints the data tables of real-months.html from public records
mksheets.py           builds the nine workbooks in sheets/ (see its docstring)
mkpage.py             assembles a page from a body fragment + a script fragment
build.py              inlines assets into dist/ for standalone distribution
check.js              structural pre-flight; run before every commit
verify.js             numeric pre-flight: does the prose match what the pages compute
ROADMAP.md            every page, with its verified numbers
STYLE-GUIDE.md        design tokens, chapter anatomy, non-negotiables
README.md             publishing and how to add a page
```

## Adding a page

1. Read `STYLE-GUIDE.md` for the chapter anatomy, then `template.html`.
2. Check `ROADMAP.md` — the planned pages already have their spine, signature
   interaction and verified numbers written down.
3. Write `<name>_body.html` and `<name>_js.js`, then
   `python3 mkpage.py <name>_body.html <name>_js.js <name>.html "Title" "Description"`.
4. `node check.js <name>.html` until it passes, then add the page's numeric claims
   to `verify.js` and run `node verify.js <name>`.
5. Add the entry to `index.html` (copy a `.entry`, drop `planned`, set `st live`)
   and mark the page live in `ROADMAP.md`.
6. **Add the filename to `PRECACHE` in `sw.js` and bump `CACHE`.** A page that is
   not in that list is the one page that does not work on a train, and nothing
   will tell you — the site keeps working online. `mkpage.py` cannot do this for
   you because it does not know the page is going live.
7. `python3 build.py` to regenerate `dist/`.

Delete the `_body`/`_js` fragments once assembled — `<name>.html` is the source of
truth after that, and is edited directly.

## Two forms of every page, and the trap

**Split** (repo root) links to `assets/`. This is what gets hosted; the engine is
cached across the series so each page after the first costs ~40KB rather than ~230KB.

**Inlined** (`dist/`, via `build.py`) has everything embedded. Use this for anything
opened on its own — preview panes, email, sending someone a single file.

Opening a split page in isolation produces unstyled raw HTML, because the relative
asset paths resolve to nothing. That is expected, not a fault. It has caused confusion
twice; if a page ever looks like plain HTML, check which build it is before debugging.

## Engine API

`bs(S,K,T,v,r,q,isCall)` returns price and all greeks including vanna, volga and charm.
`callDelta(S,K,T,v,r,q)` is the delta alone, for loops over thousands of paths.
`gbm(S0,mu,sig,T,n)` a price path; `gauss()` one normal draw; `ncdf`/`npdf`.
`Fig(canvas,{h,x0,x1,y0,y1,pad})` → `{g,X(),Y(),P,pw,ph}`; then `axes`, `line`,
`vline`, `clip`, `kvHTML`. `sliders(host,specs,state,onChange,key)` — the fifth
argument registers the group so `data-preset` buttons can drive it. `preset(key,patch,focusId)`.
`C("--blue")` reads a design token. `NARROW()` is true on phones. `cvh(px)` scales a
canvas height — `Fig` applies it, so call it yourself only when sizing a canvas manually.
`LAB.boot(drawAll)` handles first paint, webfont reflow, resize, orientation change
and table wrapping.

Colors: `--blue` primary · `--verm` risk/counterpoint · `--moss` positive/proof ·
`--ochre` markers · `--grey` secondary · `--ink` text.

### What every figure gets for free (November 2026)

`Fig` records what a draw puts on the canvas (`o.series` from `line()`, `o.marks`
from `vline()`, the axis formatters), and the engine uses that record:

- **Hover readout.** A hairline at the pointer and every curve's value there, in
  its own color, formatted with the axis's own formatter. Draw curves with
  `line()` (not raw canvas paths) and they are readable.
- **Draggable markers.** A `vline()` drawn at *exactly* a slider's current value,
  inside the same `<figure>`, can be dragged along the axis and moves that
  slider. So draw spot, strike or the current expiry with
  `vline(o, state.S, …)` — the state value itself, not a rounded copy.
- **Coincident curves are dashed automatically.** A curve that lands on an
  earlier solid one is drawn dashed, so an identity shows both colors.
- **Edge tick labels are pulled inside the canvas; `vline` labels step down**
  until they clear each other.
- **Preset buttons glide** (`preset(key, patch, focus, true)`; the teaching layer
  passes it when nothing is clicked straight after). Slow redraws jump.

Two components: `aside.lens` ("Trader's lens": a paragraph on how a desk thinks
about the idea, three bullets, and a `p.rule` rule of thumb) and `p.simmsg`
(a one-line narration above a day-by-day simulation). Every number in a lens
or a simulation caption goes through `verify.js` like any other prose.

**The learning rule for figures.** Put the reader in a realistic seat — run the
account into a sell-off, hedge the book through a day, quote as a market
maker — so the conclusion falls out of what they do. Page 24's sell-off
simulator is the pattern: a path the reader cannot see ahead, one decision per
step, consequences that lock in, and a caption that quotes the verified
outcome at each setting.

### Every chapter ends with what to do

The last element of a chapter is `<p class="todo"><b>What to do</b>…</p>`: a pragmatic conclusion,
written as an instruction with its condition ("If the dividend is larger, buy the call back that day").
Not a summary, and no number that the chapter has not shown. `check.js` requires one in every
chapter of every page.

### Page order

Pages are numbered by the reading route on `index.html` (seven ideas, then
practice). The order was chosen so that a sentence like "page NN showed" points
back, never forward; check that when adding a page or a cross-reference.

**Sub-pages of page 09.** The 21 structure pages are numbered 09.01–09.21 and
named `st-<structure>.html` (the full list is in `ROADMAP.md`). They sit under
page 09 in the route, so they may point back to page 09 and anything before it;
treat a reference from one to a page after 09 as a forward reference. Page 09's
hub (`#hub` in `structures.html`) lists all 21. When one goes live, turn its
`<span class="t">` into `<a class="t" href="st-….html">`, drop its "page to
come" tag, and mark it live in `ROADMAP.md`; the usual PRECACHE, CACHE and
tutor steps still apply.

**Other sub-pages.** `smile-vega.html` is 18.01 (after page 18) and
`greeks-story.html` is 19.01 (after page 19). `vol-desk.html`, `corners.html`,
`fx.html`, `notes.html`, `last-day.html` and `small-print.html` are 21.01 to 21.06, and `hedging.html`
is 24.01. The case studies `case-vol.html`, `case-franc.html`, `case-oil.html`,
`case-squeeze.html`, `case-quotes.html` and `case-hedge.html` are 24.02 to 24.07 (the last puts its facts in chapter 02, after the reader has played the week): facts and sources in chapter 01 only, our own model after it. Each has its own entry on the
index and in the route. The story page sets only stock, vol, borrow and day per
step; every other number is computed, and `verify.js` checks each figure the
story text quotes against that step, so change a path and the text must follow.

The structure pages (all but the straddle, which came first) load a second
engine, `assets/structures.js`, after `lab.js`. It prices a list of legs and
mounts the figures they share: value across spot, a greek across spot, skew and
the hidden delta, the hedged month, the event crush. `ST.fig()` is the general
form for a figure that belongs to one page. Their claims read the numbers out of
the published tables and sentences (`grid`, `says`, `shown` in `verify.js`), so
a cell edited by hand is checked without touching the claim, and a numeric
column no claim covers is itself a failure.

## Offline, and installing to a phone

The series is a PWA. `sw.js` precaches all twenty-five pages, the three companions and the engine on
install — about 2MB — and serves everything from that cache afterwards, so the
whole thing works with no network. Three strategies, and the split is deliberate:

- **Navigations are network-first.** A deploy is picked up the moment there is
  signal; the cached copy answers instantly when there is not.
- **Same-origin assets are cache-first**, versioned by the cache name. Change
  `lab.js` and you must bump `CACHE`, or readers keep the old engine.
- **Google Fonts are stale-while-revalidate** in a separate cache that survives
  version bumps, because font files never change and re-downloading Fraunces on
  every deploy would be rude.

Two things learned building it, both the hard way:

**Precaching in parallel drops files silently.** Twenty-eight simultaneous
requests was enough to make the dev server reset connections, and two pages
went uncached while the worker activated happily and the reader was told the
series was saved. It now fetches in batches of four with a retry, and `pwa.js`
asks the worker to confirm every entry is present before it promises anything.
Later visits re-ask, so gaps left by a bad connection heal.

**The registration tag cannot sit between the page script and `</body>`.**
`check.js` and `verify.js` extract the page's JavaScript with a regex that ends
at the `</script>` abutting `</body>`; a second script tag in that window gets
swallowed into the extraction and every page stops parsing. It goes immediately
after `assets/lab.js` instead, which is also the correct load order.

`build.py` strips the whole PWA layer out of `dist/` — those files are opened
from disk, where there is no origin to register against.

## Mobile

`mobile.css` handles it, with two things to remember when writing a page: never set
grid columns with an inline `style=` (media queries cannot override without
`!important`), and give wide tables one of the wrappable classes — `rot`, `wtab`,
`blot`, `idtab`, `ntab` — so `lab.js` puts them in a horizontal scroller.

## What is left

All twenty-five pages are built, plus the program, the workbook and the toolkit. Every page now has verify claims. Simulated figures open on a seeded run via `withSeed(seed, fn)` in `lab.js` (a "new run" button passes the next seed), and their prose quotes that opening run. Page 09 now ends with a field guide of 23 structures (why traded, how it wins, pitfalls, how to actually win), data-driven from the `FG` array and repriced from chapter 01's market. The binomial, forwards, spreading and real-world pages (now 02, 05, 10 and 20) were added after mapping
the series against Natenberg's *Option Volatility and Pricing* table of contents,
which is a good source of gaps: it found the binomial model (his ch 5 and 19),
forwards and futures options (1, 2, 3, 22), spreading as a *decision* rather than a
catalogue (10-13), and models-versus-reality (23) all missing.

Page 25 is a different kind of page and worth understanding before adding another.
It teaches nothing new — it re-asks the other fifteen subjects in the shape a question
comes in, on a difficulty ladder, because recognizing gamma and *answering* "you are
long a 25-delta call and the stock rallies five percent, are you longer?" are
different skills. Its unit is the card: a question, four options where three are real
misconceptions, a reason, and a figure spec the shared renderer draws. Forty of
them now, in tiers of 12 / 13 / 15. Adding a card is a ~12-line object in the `CARDS`
array; the renderer takes `{x0,x1,f:[...],col,
dash,marks,extra}` and works out its own y-range. Keep the tiers honest — a warm-up
card must have exactly one right answer, and a hard card must have an answer that is
a *range*, because that is what separates the rungs.

Page 17 is the other kind of outlier: it is about a *screen* rather than a concept.
Strike distances converted into standard deviations, delta used as a moneyness ruler,
what a bid-offer does to the IV column, and a scan procedure. It is the most practical
page here and it was the most requested thing missing.

Expiration P&L from scratch (his ch 4) is `expiry.html`, No. 00: it comes before page 01, assumes
nothing, uses no interest, and is not one of the twenty-five the exam papers must cover. Hedging
from a portfolio seat (ch 17) is 24.01.

## The program page

`program.html` is the third companion and the only page that keeps state. One
script, in this order: a seedable generator (`seed`, `rnd`) so any drill can be
replayed; one function per drill returning `{html, choices, ks, numLabel,
ans:{c,k,n,tol,nothing,nAlways}, template, key, tag, sec}`; the `DRILLS`
registry (`name: [fn, station, label]`); grading (`isRight`, `gradeOf`); the
ledger (`L` in localStorage under `ov-program-v1`, Leitner boxes via `boxOf`
and `dueList`); the `STN` station array; rendering; one delegated click
handler keyed on `data-act`.

To add a drill: write the function, register it, add its button under "Every
drill, by station", and add a `verify.js` claim that re-derives its key by a
different route over a few hundred seeds — expose whatever inputs the claim
needs as extra fields (`q`) on the returned object. A drill whose key is only
checked by the formula that produced it is not checked.

Two things specific to this page. Links built in script are written as
`data-h` and given their `href` after rendering, for the reason given under
the November audit. And nothing may start a timer at load: `check.js` runs the
page under node, where a live `setInterval` keeps the process open.

## Page 19 and the yardstick trap

The atlas normalizes every structure against a one-lot ATM straddle. The
first version rebuilt that yardstick at whatever spot and expiry it was
called with, which is wrong in two different ways and only one of them is
obvious. Across spot it divides a profile by a moving denominator and quietly
reshapes it; across expiry it is worse, because the straddle then reads 1.00
at *every* expiry and chapter 04's entire subject — gamma exploding as 1/sqrt(T)
while vega drains — cancels out of the chart. `normalized()` now pins the
reference to spot 100 and takes an explicit `refT` so chapter 04 can hold it
at 30 days. verify.js caught this as a butterfly reading -0.021 at spot 92
where the prose said -0.0148.

Two smaller ones from the same page, both found by pixel-sampling rather than
by either pre-flight. A hero that only draws from inside its
requestAnimationFrame loop stays blank when rAF is throttled, because
`size()` clears the bitmap and nothing repaints it — every hero should paint
once synchronously before animating. And a zero-crossing reported off a
0.05 scan grid lands up to a step late, which is how the prose came to say
91.45 while the panel said 91.50; bisect inside the bracket instead.

## Page 21 and the claim that was almost true

`dynamics.html` runs on one dial, R: ATM vol moves R × skew per unit of
log-spot (0 sticky delta, 1 sticky strike, 2 local-vol-like). `volAt`,
`effDelta`, `hedgedMove`, `rr` and `breakevenSSR` are the whole model, and
every figure reprices with `bs()` instead of using a greek approximation.
The first draft said the skew break-even "stays close to 2 whatever you
move". verify.js failed it: at 40 realized against 25 implied it is 1.72,
because theta is fixed while the gamma and spot–vol terms scale with
movement. The sentence now says so. A claim of invariance needs a claim per
slider, not one.

## Page 06, and seeding the harness

`carry.html` is one model: `fwd(T,p)` is the stock less escrowed dividends,
grown at the rate and shrunk by a decaying borrow fee. Everything else
(`carryTo`, `carryBetween`, `impliedDiv`, `jelly`, `divShock`) is read off
that forward, and verify.js rebuilds it dividend by dividend as a check.

`verify.js` now replaces `Math.random` with a generator seeded per page, so
a failing claim reproduces. `VERIFY_SEED=n node verify.js` tries another
seed; a claim that passes on one and fails on another has a tolerance its
sample does not support. Thirteen seeds passed when this was added.

`check.js` finds slider groups with the regex `,"key");` — no space after
the comma. Written as `, "key")` the group is invisible and every preset
button for it is reported as unregistered.

## Page 22, and the P&L chapter on page 23

`converts.html` prices a convertible as `bondFloor(s)` plus `CB.cr` calls.
That decomposition is for seeing three behaviors, not for marking a book,
and the derivation box lists what it ignores. Prose there quotes dollars to
the dime; round to what the figure's readout shows or the claim fails by
four cents, as two did.

`early-exercise.html` chapter 10 (`exSide`) puts the call and put exercise
decisions on one ledger and adds the borrow fee, which chapters 01-04 never
mention. The ledger nets exactly to minus the option's time value by
parity; verify.js checks that identity.

`book.html` chapter 09 (`fields`) is a decoder for report columns such as
DollarGammaPct; every field carries a bump-and-reprice twin in `f.bump`.
Its default stock is $250 on purpose: at $100 the per-dollar and
per-percent gamma fields are equal and the page teaches nothing.

`book.html` chapter 08 (`pnlDay`) computes a day's P&L twice: by repricing
every leg, and greek by greek from the opening risk. verify.js reprices the
legs by hand as a third route. Insert new chapters with the `renum` helper
pattern (shift section ids, nav links and `cnum` from the highest down);
preset keys like `"c5"` are slider-group names, not section ids, and do not
move.

## The tutor

Every page with chapters has an "Ask the tutor" button and a small "ask" on
each figure (`tutorLauncher` in `lab.js`). Nothing loads until the first
click; then `assets/tutor.js` imports the vendored SDK
(`assets/vendor/anthropic-sdk-1.6.0.mjs`, see the README there) and opens a
panel that calls Claude from the reader's browser.

**Safe on a public host because nothing secret is in it.** The reader pastes
their own API key; it lives in sessionStorage (localStorage only if they
tick "remember") and goes only to api.anthropic.com. `check.js` refuses any
file in the repo containing a string shaped like a key. Model output is
escaped before a few markdown marks are re-applied, so it can never inject
HTML. The four tools run in the page and validate every input:
`compute_bs` (the engine's `bs()`), `read_chapter` and `search_series` (the
site's own packs), and `set_figure` (calls `preset()`, values clamped to the
slider's range and step).

**Context is built once, not per question.** `node mktutor.js` turns each
page into `tutor/<page>.json` — chapters as plain text, equations with their
readings, check questions with answers, glossary terms, figure titles, and
the page's `verify.js` claim labels as "verified figures" — plus
`tutor/index.json` for search. Commit the packs. `check.js` fails when a
page has changed since its pack was built, so **after editing a page, run
`node mktutor.js` before committing.**

**Cost.** Each request is: tools, the fixed `SYSTEM` prompt (identical on
every page), the page outline (chapter titles and deks, figure controls,
verified figures — a few thousand tokens), a cache breakpoint, then the
conversation with top-level auto-caching. Chapter text is fetched by the
model only when needed, 1,100 words at a time. Live state (chapter in view,
slider values, readouts) rides in the new user turn, after the cache. Low
effort, `max_tokens` 2048, at most four tool rounds, a fresh thread after
ten turns, a local cache of first-question answers, and a monthly cap the
reader sets. Every reply prints its cost. Keep anything that varies out of
`SYSTEM` and `outline()`, or every question pays full price.

**The glossary.** `GLOSS` in `lab.js` is one list: name, pattern, definition, link. The first plain mention of a
term on a page becomes a tooltip (`.term.auto`), unless the page defines that term with its own `.term`.

`window.LABAPI` exposes `SYNC`, `preset` and `bs` to the module; `SYNC`
entries now carry `specs` and `host` so the tutor can name and move figures.

## Checking a page at phone width

Headless Chrome will not size a window below about 485px. To test 375-390px,
load the page in an `<iframe style="width:390px">` with
`--allow-file-access-from-files` and measure inside it. Done that way, every
page shows 8px of overflow from `figure.bleed`, whose `50vw` includes a desktop
scrollbar; phones overlay their scrollbars, so it does not occur there.
Equations flagged past the edge sit inside `.mline`'s own scroller. A table
built in script for a phone needs `style="min-width:0"`, since `.tblwrap table`
sets 440px.

## The `line()` trap

`line(o, xs, ys, col, w, dash)` takes **arrays**. Handing it a function is a
*silent* no-op — `xs.length` is `undefined`, the loop never runs, and the curve
simply does not appear. Nothing catches it on its own: `check.js` executes the
page happily, `verify.js` only re-derives numbers, and the figure still draws
its axes so it looks finished. It cost five curves on the companion series
before a pixel sample found them. `check.js` now refuses a `line()` whose third
argument is a color or whose second is a function; pages that plot a sampled
function carry a local `curve(o, f, col, w)` helper instead.

## Two traps this repo has already fallen into twice

**`check.js` can pass vacuously.** It finds the page script with a regex that expects
an opening `<script>` followed by a bare LF, so a file written with CRLF line endings
extracts an empty string and
*every* JavaScript check silently skips — the page "passes" having been barely read.
`mkpage.py` now writes with `newline=""` to keep LF. If a page passes suspiciously
fast, confirm the extraction matched before believing it.

**Grid items blow out the layout on phones.** A `.split` column defaults to
`min-width:auto`, so a wide child — a `.tblwrap` holding a 440px table — widens the
column past the viewport. Because `body` sets `overflow-x:hidden`, the result is not
a sideways scroll but silent *clipping*: ~60px of the control rail became unreachable
on a 390px screen, on five of the seven pages, for months. `lab.css` now sets
`.split>*{min-width:0}`. When adding a figure, check `documentElement.scrollWidth`
against `clientWidth` at 360px before shipping.

## The November 2026 logic audit

Every page's prose was read against its own code and an independent
recomputation. Thirty-four errors were fixed; verify.js now carries a claim for
each corrected number, so a regression reintroduces a known mistake. The
pattern worth remembering is that the errors were rarely arithmetic — they were
*direction* errors that read fluently: steep skew making a collar cheaper
(it makes it dearer), recall risk on the conversion (it is the reversal's),
p > 1 described as the down move beating cash (it is cash beating the up move),
long-forward-short-stock described as long dividends (short), a dispersion long
leg sized on the diagonal so the "volatility-neutral" book was short vol, an
execution optimum quoted at a 2/3 power when the page's own cost model gives 1.
When writing a sentence with a sign in it, check the sign in node, not only
the magnitude.

Three traps found on the way:

- **The service worker serves stale pages in a browser that has visited the
  site before.** Testing a new page in the preview pane showed the previous
  build until the worker was unregistered. Unregister it (DevTools, or
  `navigator.serviceWorker.getRegistrations()`) before visually checking a
  change, and remember the CACHE bump.
- **`check.js` reads `href` out of template literals**, so a renderer that
  writes `href="${x}"` is reported as a broken link. The workbook sets links
  after rendering from a `data-h` attribute instead.
- **Detaching `o.X` from a Fig breaks it** — `X()` uses `this`. Wrap it:
  `const X = v => o.X(v)`.

## The course, the problem sheets and problems inside chapters

`study.html` draws the 252 days in `study.js` (generated from a private folder that
is not in this repo, so correct mistakes in `study.js` by hand) with the goals,
reading order and day-to-chapter links in `course.js`. State key `ov-study-v1`.
`problems.html` draws the twelve sheets. State key `ov-problems-v1`, read by the
course page too.

A template in `problem-sets.js` is `add(set, id, title, page, chapter, r => ({g, in,
fig, parts}))`. `r` is the seeded generator; `g` holds the inputs exactly as the
statement prints them. Round an input before you use it, because the reader only sees
the printed one. Parts are `num(...)` with named mistakes (`m`), a hint (`h`) and
working (`w`), where `E("expr", d, unit)` prints an expression with its value, and
`mc(...)`, first option right. Each template needs an entry in `PROBLEM_CLAIMS` in
`verify.js` that computes the numeric answers from `g` by another route.
`node verify.js problems-set-N` sweeps many seeds: answers finite, choices distinct,
no listed mistake inside the tolerance, working ending at the graded answer.

**The simulators** (`simulators.html`) are four pure functions, `run1` to `run4`, that replay a
list of actions on a seeded path. The buttons only push to that list. The score compares the
bill for the decisions with a simple rule’s bill, never the profit. State key `ov-sims-v1`.

**The paper book** (`paper.html`) keeps trades under `ov-paper-v1`: legs with the prices paid, marks, stock
hedges tied to a mark. `lifeOf` splits the P&L by greek and must always add up to `netOf` before later costs.
**Paper months** (`practice.html`) plays a themed trade through a real month. A round is `{i,k,risk,goal,stop,n,d,h}` under
`ov-practice-v1`; everything else is computed from it by `setUp`, `netAt` and `runRule`. Its `M` table must match `W` in `real-months.html`.

**The book lab** (`book-lab.html`) holds one number a month for each of the five trades (`R`, and `CR` for the crash), made by `ruleAll(k,0,0)`
on `practice.html`. If the trades or the months there change, make `R` again; `verify.js` prices all of them afresh.

**Account rules** (`account.html`) states US rules with a date and sources. They go stale: check them again each year, starting with
FINRA Notice 26-10, whose phase-in ends on October 20, 2027. `verify.js` can only check the sums.

**Where to look** (`where-to-look.html`) keeps a log of five vols a day under `ov-readings-v1`. Its `G` array is derived from `W` in
`real-months.html`, and `verify.js` rebuilds it. The outside links were found through a search, not opened, because the build machine could not reach the sites.

**The wheel** (`wheel.html`) prices at the VIX less 3 so that a seller of at-the-money puts comes out near Cboe’s PUT index for 2014 to 2018; at the VIX itself every
short-vol rule beats the market, which no real one did. `CH` and `VX` are the table `M` of `practice.html`, checked to be equal. It keeps no state.

**Pick two themes** (`themes.html`) copies two rows of `R` from `book-lab.html` and the legs of `THEMES` in `paper.html`, both checked to be equal.
The points in `Q` are a judgment. It keeps no state.

**The calendar** (`calendar.html`) and one line on `today.html` read `assets/dates.js`, which covers 2027 and nothing later. Each December, look up the
next year (Federal Reserve, BLS, NYSE), replace the lists and chapter 04, and change the year in the titles. Dates are day numbers in UTC, never `Date` objects. It keeps no state.

**Dates that mattered** (`event-days.html`) takes its closes and VIX from `M` in `practice.html`. `N` is the overnight result of a straddle on all
1,239 evenings, in hundredths. `verify.js` rebuilds both. The words about each event are typed by hand and no claim covers them.

**Before the report** (`reports.html`) holds twelve Nvidia reports in `E`: priced move and next close, each with its source in chapter 05. They were read in search
results, because the build machine could not open the sites. Add a row each quarter and the prose, the table and `D` in `verify.js` must follow. State key `ov-reports-v1`.

**Managing a trade** (`manage.html`) follows one 95/90 put spread. `rule(vol,profit,stop)` carries the density of the stock from close to
close, so its figures are exact and need no seed; `verify.js` checks it by simulation. Costs are 3 cents an option, each way.

**Go or no go** (`checklist.html`) repeats rules that other pages own: 1% a trade and 8% on the bad day (`paper.html`), a fifth for costs (`account.html`),
the five exits (`manage.html` chapter 06). Change a rule there and it must change here. It keeps no state.

**Live through it** (`live.html`) replays one position on real S&P 500 closes with a broker's requirement. `play(run,k,n,acts,upto)`
is pure, so undo, the fixed rules and the tables are all replays. The 2008 VIX is a fitted rule (`ruleVix`), because no daily
file was reachable; if one turns up, replace it and rerun the tables, which are typed into the HTML and checked by `verify.js`.

**The trade builder** (`builder.html`) turns a theme into three tickets with `SHAPES`, whose strikes are in normal moves. It keeps no state.
`planLink` puts a ticket after `#plan=` and `planFrom` on `paper.html` checks it and fills in the form; nothing opens by itself.

**From the screen to a ticket** (`first-ticket.html`) deals a made-up chain with one old quote. `screenAt(n)` is seeded and redeals until no answer
sits on an edge, so screen n is the same for everybody. `verify.js` solves 400 of them by hand. Its ticket goes to `paper.html` through `#plan=`, prices included.

**One month, start to finish** (`one-month.html`) plays two months, `OCT` (condors) and `AUG` (straddles), each eight steps (`SC`) in one `player`. Its closes and its 59 results are copies of `M` in `practice.html`
and `R` in `book-lab.html`, checked to be equal. It keeps no state.

**What moved it?** (`what-moved.html`) draws evenings from the same table as `practice.html` (`M`, checked to be equal), with its trades and
vols. Rounds are numbered, and round r is the same for everybody. State key `ov-moved-v1`.

**Today** (`today.html`) reads every other page's saved state and writes none, except when a backup is loaded.
`results()` keeps the latest result on each problem, exam question, drill and course day, and `weakList()` groups the
misses by page. A new state key goes in its `KEYS`, and a new drill needs a line in its `DR` (the harness checks both).
The exam stores one line a question (`by`) for it, and `program.html#drill-<name>` opens on that drill.

`assets/position.js` (`POS`) reads, prices and edits legs for this page and the toolkit; load it after `lab.js`.
`POS.editor` is the leg form. Its text box holds the same legs, so scripts set the text and call `load()`.

**Sets 13 to 24** are the cases: set 12 + k is the harder sheet of block k. They have
no review problems, and `nameOf()` in `problems.html` calls them “Cases k”.

**Set 0** is for chapters only. Put `<div data-prob="id"></div>` in the chapter, load
`problems.js` and `problem-sets.js` before the page script, and call `PROB.embed();`
before `LAB.boot(`. A set 0 problem never appears on a sheet.

**Worked steps.** `<details class="drop how">` holds an ordered list that takes one
result from the numbers to the answer. Any `<b>` or `<span>` with
`data-e="put(100,90,90,21)"` on any page is recomputed by `workedSteps()` in
`verify.js`, which has its own pricers (`WK`). Write the expression, not only the
number, and the claim comes free. A page still needs a `PAGES[...]` entry for its
figures' own functions and for any number typed without a `data-e`.

**`ST.plot(id, {...}, "key")`** in `structures.js` is the short form for a chart of
curves with sliders. It takes `state`, `x`, `y` (a pair, or a function of the state),
`xf`/`yf`, `sliders`, `curves: s => [[f, "--blue", width, dash]]`, `at: s => [x,
label]` for the marker and `read: s => [[name, text]]`. It finds `cv_ID`, `ctl_ID`,
`kv_ID` and, with `seg`, `seg_ID`. The segment's state key is `set` unless `segKey`
says otherwise. Use `ST.fig` when a chart is not a set of curves.

**Chapter 10 of the structure pages** is the trade as a desk meets it: one figure built
with `ST.plot`, a short table of two or three cases, and one lesson about sizing, stops
or what the trade is really for.

## The exam page

`exam.html` is the fourth companion: full forty-question papers. One script,
in this order: a seedable generator; `IDEA`, `PAGE` (keyed by file name, with
the page's route number) and `CH` (chapter titles for the "where this is
taught" links); the `BANK` of templates, added with `mc()`, `num()` and
`multi()`; `VERSIONS` (A, B, C, written out so they never change when the
bank grows) and `randomPlan(seed, n)`; `inst(id, seed)`, which makes one
question and shuffles its options from the seed; grading; storage under
`ov-exam-v1`; rendering; one delegated handler per event type.

To add a question: a multiple-choice one is one `mc()` call whose first
option is right and whose other three are real misconceptions. A numeric
one returns `{stem, ans, tol, unit, why, q}` with `ans` computed from the
numbers the stem shows, and needs a `chk()` claim in `PAGES["exam"]` that
re-derives it a different way. The harness fails if a numeric template has
none. Where a greek estimate and a full reprice differ (volga on short-dated
wings, for instance), set the band to cover both and say so in `why`. The
first run of verify.js caught exactly that on the tick and vega questions.

The fixed versions are balanced by hand: each follows `WEIGHTS`, covers all
twenty-five pages, shares no question with another, and has at least one
multi-step scenario. verify.js checks all of that. To change one, swap in a
question from the same page. The timer starts only on a click, never at
load, for the same reason as on the program page.

## The December 2026 audit

`AUDIT` in `verify.js` holds claims for prose numbers that the page claims had missed, by
page, computed with its own pricers (`AX`). To find such numbers again, log every value that
passes through `eq` and `shown`, then list the numbers in a page's text that match none of
them. What that cannot find is a wrong sentence with a right number, or a number that was
never computed because it looked too simple: "K + premium = 103" on a 100 strike and a
premium of 5 stood on page 01 for months. Read the answers to the self-checks as a reader.
Page numbers inside links are checked by `check.js` against the route.

`REREAD` holds the claims from the second reading, of the prose. Four ways a page was wrong with
every claim green, worth looking for again: a claim that asserted the mistake ("the butterfly is
the worse carry" was tested as `breakeven > implied`, without asking who wants a large breakeven);
an `abs()` that gave an answer where there is none (`breakeven()` on page 19 now returns NaN when
gamma and theta share a sign); a claim that the best structure leads, with none for which is worst;
and a mean of 400 draws quoted to a decimal when its error was three basis points. Where a mean is
known exactly, use each path twice, once upside down, as `exStats` on page 13 does.

A sentence that says “does not move”, “never” or “whatever you do” needs a claim at the extreme
settings of its own figure. Page 01 said that the drift does not touch the hedging error, which is
the theorem in the limit and wrong at the four rehedges its own button sets.
