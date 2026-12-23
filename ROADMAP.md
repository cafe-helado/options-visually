# Roadmap

_Pages are numbered by reading order since 22 November 2026; the sections below stay in the order they were built._

Twenty-five pages and three companions. Each needs a result that is hard to believe from a description and
obvious once you have watched it — if a page has no such moment, it is an article,
not a page in this series.

## Work queue (December 2026)

One line per item, updated with each commit, so a new session can resume from here.
Branch: `claude/pensive-einstein-39425k`, cut from `handbook-task7-field-manual`. Nothing merged to `main`.

1. Problem engine and `problems.html`: **done**.
2. Problem sheets, one per course block: **done**. Twelve sheets of six in `assets/problem-sets.js`, claims in `PROBLEM_CLAIMS` (`verify.js`).
3. `study.html`, the course page: **done**. Days in `assets/study.js`, goals, reading order and chapter links in `assets/course.js`.
4. Problems inside chapters: **done**. 46 pages carry `<div data-prob="id">` and call `PROB.embed()`; templates in set 0 live only inside chapters.
5. More teaching: **done**. Worked steps in chapters (`details.how`, checked by `workedSteps`), and three new pages: 21.04 Notes the public buys, 21.05 The last day, 24.01 Hedging a portfolio.
6. Finish: index start-here order, `CLAUDE.md`, `README.md`, this file: **done**.
7. A harder second sheet per block: **done**. Sets 13 to 24, three cases each, shown as “Cases 1” to “Cases 12”; they never appear as review.
8. Case studies on documented market events: **done** (24.02 to 24.05). Facts sit in chapter 01 with links; everything after is our own model.
9. Practice simulators: **done** (`simulators.html`): hedging a straddle, quoting against informed flow, a vol spike, a currency roll. Scored on the bill for the decisions, not on the result.
10. Specialist gaps: **done**. Autocallables and 0DTE (21.04, 21.05); index against ETF options, dividends that follow the stock, hard-to-borrow exercise, wing model error and vol swaps against variance swaps (21.06).
11. Audit of the older numbered pages: **done** for numbers, equations, self-checks and page references on 01 to 25. `AUDIT` in `verify.js` recomputes the numbers no claim covered; `check.js` now fails a link that says one page and opens another. Fixed: a call break-even given as 103 (105), an index-option answer that denied early exercise for American index calls, nine page references left over from the renumbering, and five misquoted values on pages 02, 03, 04, 09. The running prose was read again on 01, 05, 07, 08, 11, 12 and 14, which corrected the sign of volga, the theta rule for puts, and how much of a variance swap sits in the wings (half of the variance, a third of the strike). The rest, 02 to 25, was then read as prose, with a claim in `REREAD` (`verify.js`) for each correction. What was wrong:
    - **13**: the slicing figure charged the same impact at every slice count, so it never showed the trade-off its chapter describes. It is now "how long to take", with a closed-form best time. The even schedule's average of 1.9 bp was the luck of 400 draws; it is 7.5. Convex cost was said to mean "hedge less"; it cuts both ways.
    - **19**: the risk reversal was given a breakeven of 1.3277% while it is long gamma and collects theta, so it has none. The butterfly was called the worse carry on a skew; it is short gamma, so its larger breakeven is more room.
    - **10**: the long call was called the worst structure from 95 to 105. The 1x2 ratio loses four times as much there. Theta "from −8.30 to +7.57" left out the ratio's +43.92.
    - **04**: at a $1.42 dividend the no-interest shortcut changes no row, so the exercise now uses $1.10. "Close the stock so either outcome leaves you flat" cannot be done.
    - **03**: early exercise on a conversion is the call's, not the put's; the 12% against 15% example is a reversal's.
    - **17**: the 16-delta rule is good to a tenth of a sigma for a month, not three; ten cents at the money is 0.88 of a point, not a fifth.
    - **23**: a defensive beta rising toward one helps that book. **25**: a long-gamma hedge buys low and sells high. **18**: a binary event moves the two rulers the other way from fat tails. **15**: made-up deals no longer carry real company names.
    Pages 09, 16, 21, 22 and 24 were read and needed nothing.

    Then 21.01 to 21.06, 24.01, the workbook and every multiple-choice question in the exam were read the same way. Two exam questions marked a wrong answer as right: 25-delta strikes are *not* the same number of standard deviations away in every expiry, and gamma across names needs beta squared, not each stock's own 1%. Also: a protective put is long dividends (21.06), and a sold box's short put is the one that gets exercised (workbook). The self-checks and "what people say" tables of 09.01 to 09.21 were read too and needed nothing.

12. Prose reading of what had not been read since it was written: **done**. 09.01 to 09.21, 18.01, 19.01, 24.02 to 24.05, the simulators and one to three deals of every program drill. Fifteen pages had a wrong or garbled sentence; every one has a claim in `REREAD`:
    - Directions: long wings hedged on Friday are *over*-hedged on Monday (09.01); an iron-condor short at 16 delta is still inside the crossover where fat tails help, 10 delta is outside; a hedged 1×2 wants swings low down and quiet near 115, not chop there; a buffer fund *supplies* the wing (09.06); rolling a diagonal's long leg *up* breaks the rally condition, not down; the stock lender *reverses* and the borrower converts (09.19); the chance of a break is at *least* cost ÷ width (24.03).
    - Magnitudes: margin on the short 90 put is 26 times the premium, not ten, and that sale wins often rather than rarely.
    - After an early assignment on a jade lizard's put you own the rebound; the seagull's band is ten points plus the credit, not less it.
    - The sign drill told the reader to follow the leg nearest the stock, which gives the wrong gamma on its own ladder question.

13. Expiration profit and loss from scratch: **done**. `expiry.html`, No. 00, before page 01.

14. Toolkit: event calendar and position builder (CSV in and out): **done** (`tools.html` 06 and 07).
15. American English throughout, spelling and idiom: **done** (“expensive”, not “dear”; “bid-ask”, not “bid-offer”).
16. The paper book: **done** (`paper.html`). Themes, a planner that sizes from the worst loss, daily marks split by greek, limits, a review by theme.
17. Walk the course as a beginner from day 1: **done**. Every chapter in the reading order, in order. Found: a condor three blocks early, a wrong chapter number for the borrow risk, and two places that said costs grow with the number of hedges (they grow with its root).
18. **Done** (`today.html`, chapter 02). One list of weak spots from the sheets, the exam and the drills, with links to chapter and practice.
19. **Done** (sixteen more pages). More worked examples on the hardest topics: higher-order greeks, skew, variance, hedging P&L.
20. **Done** (`sheets.html`, files from `mksheets.py`). Spreadsheets to work through: live formulas, blanks to fill, a check column.
21. **Done** (`real-months.html`; its data tables come from `mkhistory.py`). Real history: what S&P 500 options charged against what happened, month by month, from public data.
22. **Done** (chapter 06 of `real-months.html`). A checked list of other sites: free chains, earnings dates, vol history, filings.

    The order from here puts trading your own account first: 20, 23, 18 with 24, 19, 25, 26, 17 again, 27.

23. **Done** (`practice.html`). Fast practice for the paper book: put on one of the six themed trades, run it through a real month from `real-months.html`, decide day by day (hold, hedge, close), and read the review at once. Twelve weeks of feedback in an evening.
24. **Done** (`today.html`). A “today” page: the course day, what is due for review, open paper trades that need a mark, and the weak spots from item 18. One page to open each morning.
25. **Done** (`live.html`). Live through it: a small book taken day by day through the real index moves of September to November 2008 and of August 2015, with the next day hidden.
26. **Done** (`today.html`, chapter 03). A weekly routine for the paper book on one printed page: before the week, at each close, on Friday.
27. Reread the pages that got new text this month: **done**.
28. **Done** (`POS.fromQuote`, `POS.shiftFor`). Enter an option by its price in the leg form: type the bid and the ask and the page finds the vol and says what crossing costs. Mark a trade by typing what it is worth.
29. **Done** (`manage.html`). Managing a trade: when it is going right, when it is tested, before a dividend, near expiry. Close, roll, hedge or leave, judged only on what comes next. With a decision to take each day.
30. **Done** (`book-lab.html`). The book lab: mix the themed trades over the same 59 real months and one crash. How they move together, the worst month of the mix, and a target to hit.
31. **Done** (`sheets/5-explain-a-book.xlsx`). A fifth workbook: keep the P&L of a small book by greek, with real moves and blanks to fill.
32. **Done** (`account.html`). The rules around a small account in the US, with sources: contract types, fees, settlement, assignment, margin and taxes.
33. **Done** (`paper.html`, chapter 06: `habits`, `pathOf`), as a progress table that reads the book. Twelve weeks of paper trading: one page that takes a reader from an empty paper book to three themes. Each week has one thing to add, one to watch and one to review, and `today.html` shows the current week.
34. **Done** (`where-to-look.html`), with a daily log and a test of the vol gap as a signal. Where to look: for each theme of the paper book, which free public page answers its question (vol level, term structure, skew, earnings dates, dividends), what to read there, and what to write down. Links checked.
35. **Done** (`paper.html`, chapter 05: `needed`). A review of the reader's own closed trades in `paper.html`: result by theme, plan kept or broken, the share taken by costs, losses larger than planned, and how much the number of trades can prove.
36. **Done**: seven problems inside `manage.html`, `account.html`, `book-lab.html`, `where-to-look.html` and `paper.html`, and eight exam questions (`own-…`). Practice for the newest pages: problem templates and exam questions on managing a trade, the mix of a book, and the account rules.
37. **Done**. Read `manage.html`, `book-lab.html`, `account.html` and chapter 05 of `sheets.html` again as a reader, and fix what is unclear.
38. **Done**. Dates that mattered (`event-days.html`): real days from 2014 to 2018, half of them on the calendar (votes, rate decisions) and half not. Decide the evening before, then see the next close, the VIX and what a one-month straddle did.
39. **Done** (`sheets/6-your-open-book.xlsx`). A sixth workbook: a tracker for the reader's own trades, with sizing, daily marks, the split by greek and a review by theme, for people who prefer a spreadsheet to `paper.html`.
40. **Done.** Read `practice.html`, `live.html`, `simulators.html` and `tools.html` again as somebody about to start a paper book, and fix what is unclear.
41. **Done.** A trade builder (`builder.html`): choose a theme, type the stock, the vol, the strike spacing and the budget, and get three tickets for it, priced, sized and compared, with a button that opens the chosen one in the paper book.
42. **Done.** Practice for the builder: two problems inside it and three exam questions.
43. **Done** as `what-moved.html`: explain a real evening before you see the split, and how that changes over a month.
44. **Done.** Reread `today.html`, `paper.html` and `builder.html` in one sitting, as a reader with an empty browser, and cut whatever a beginner does not need on the first evening.
45. **Done.** Problems and exam questions for `what-moved.html`: the four sums on new numbers, and what an evening can and cannot tell you.
46. **Done** as a table in `book-lab.html` chapter 02, which already had the monthly figure. Two trades at once: a figure that adds a second theme to an open book and shows whether the bad days fall on the same evenings, from the 59 real months.
47. **Done** as `practice.html` chapter 04, “Stay or go?”. The exit, practiced: real months stopped at the moment a rule fires, where the reader decides and then sees all the ways the month could have gone from days like it.
48. **Done**, nothing worth cutting, one link added. Read the six newest companions (`builder`, `what-moved`, `manage`, `book-lab`, `account`, `event-days`) in one sitting for repeated advice, and keep each piece in one place.
49. **Done.** In the paper book: guess the cause before each mark, with a running count, and a calendar file of the expiry dates.
50. **Done.** In the paper book: seven real market days run through the reader's own open trades.
51. **Done.** Practice for “Stay or go?”, the condor's worst evenings and the seven days: two problems and three exam questions.
52. **Done** in `where-to-look.html` chapter 02: the vol log scores the premium theme against what followed, and ranks today for the calendar and skew themes, which five vols cannot score.
53. **Done.** Read `paper.html` from top to bottom on a phone as somebody with three open trades, and cut or fold what gets in the way of the daily mark.
54. **Done** (`first-ticket.html`). An evening with a real chain: a worked page that takes one screen of quotes to a paper trade, finding the stale quote, the forward, the vol and the size on the way, with the reader typing each step.
55. **Done.** Two more structure drills for the program that use the themes of the paper book: name the greek a theme should earn from, and spot the trade that belongs to another theme.
56. **Done**: 110 trades, 255 readings and 1,500 drills open in under 0.2 seconds, nothing overflows, and a backup comes back the same in a second browser. Only the list of closed trades was too long, and it now folds. Read the seven companions with a log or a form (`paper`, `today`, `where-to-look`, `practice`, `what-moved`, `live`, `tools`) with a full year of made-up use in the browser: speed, long tables, and what a second device sees after a backup.
57. **Done.** Exam and problem practice for `first-ticket.html`, and a place for it in the twelve weeks of `paper.html`.
58. **Done** as `one-month.html`. A plan for one theme, start to finish: a worked month for selling index premium from the first reading of the log to the review, on real closes, with every page of the site used once in the order a trader would.
59. **Done**: the practice pages are split into “Test yourself” and “Your own account”, the second in the order of use. Read the text on the index as a visitor who has never seen the site: what to open first, whether the count of pages is right, and whether the entries say what a reader will do.
60. **Done** (`sheets/7-read-a-chain.xlsx`). A workbook for `first-ticket.html`: paste a chain, and the sheet finds the forward, the vols, the odd quote and the size.
61. **Done.** Problems, drills and exam questions for `one-month.html` and workbook 7: the plan’s numbers, the month after a loss, and when a condor has become a bet on direction.
62. **Done** as chapter 04 of `one-month.html` (August 2017). A second whole month with another theme: buying movement when it is cheap, through a calm month where the right decision is to lose slowly and stop on the date.
63. **Done**: on a phone the front page is less than half as long, and it opens with five starting points. Read `one-month.html` and the reordered front page as a first-time visitor on a phone, and cut what they do not need.
64. **Done**, one wrong tip on workbook 7 fixed. Reread chapters 01 to 04 of `one-month.html`, workbook 7 and the reordered front page for sentences with a sign or a comparison in them, and check each one in node.
65. **Done.** Let `today.html` suggest `one-month.html` and `first-ticket.html` to a reader who has a paper book planned but no trade in it.
66. **Done** as `case-quotes.html` (24.06): August 5, 2024, an index built from quotes, and what wide quotes do to a stop.
67. **Done** as `case-hedge.html` (24.07). April 2025 as a second recent case, if the closes can be sourced: a week with the largest one-day rise in years in the middle of a sell-off, and what a short call or a hedge did in it.
68. **Done** as `calendar.html`: the dates of 2027 laid over one trade, event vol by evening, twelve weeks on real dates with a calendar file, and one line on `today.html`.
69. **Done** as `themes.html`: two blind records, six questions that suggest two themes, the pair on four kinds of day, a plan to copy.
70. **Done** (`sheets/8-a-hedge-that-worked.xlsx`): the week of `case-hedge.html` in a spreadsheet, a formula at a time.
71. **Done** as `wheel.html`: the wheel on real months, 21 first days for one rule, the same trade twice, and the month after a fall, with prices set against Cboe’s own index.
72. **Done** as `book-lab.html` chapter 05: the 59-month record priced again at one to four points below the VIX, where the condor’s profit disappears, and a warning on each page that quotes the record.
73. **Done.** In the paper book: when the options of a trade have expired, close it and carry the shares into a new trade at the price of that day.
74. **Done.** `event-days.html` and `real-months.html` say what their straddles made at 3 points below the VIX.
75. **Done.** A drill on the program page, “What are you really paid?”: read the gap between the VIX and the option at the money from a chain, and say what it leaves of a test.
76. **Done.** Reread `manage.html`, `live.html` and `builder.html` for conclusions that rest on one price assumption. `manage.html` and `builder.html` take the vol from the reader. `live.html` now says what its quarters earn at 3 points less.
77. **Done** as `reports.html`: twelve Nvidia earnings reports in a row, priced move against real move, wings, two public studies on costs, and a form for eight reports of the reader’s own company.
78. **Done.** A problem at the end of `reports.html`: priced move, past moves, size and result, with numbers that change.
79. **Done** (`sheets/9-before-the-report.xlsx`): the twelve reports in a spreadsheet, and a ticket for the afternoon before a report of your own.
80. **Done**: every chapter on every page (645 of them) ends with a “What to do” line, and `check.js` requires it.
81. **Done** (`checklist.html`). Go or no go: seven questions before a trade, nine tickets to judge, five rules for each evening, and one card to print.
82. **Done**: reread `first-ticket.html` and `account.html` as a beginner, and fix what is unclear or wrong. The limit for costs is now a fifth of the credit on every page.
83. **Done** (`paper.html`, chapter 03). Five lines under the plan check a trade before it is opened: reason, exit, costs, size, and the book on its bad day with the trade in it.
84. **Done** (`program.html`, drill `ticket`). Go or no go as a timed drill with new tickets every time, which Today brings back after a miss.
85. **Done** (`sweep` in `check.js`). Every slider on every page to both ends, alone and against the rest. Found: the hedging chart in chapter 06 of page 01, empty since November; a freeze on the execution page with no costs and no risk aversion; a crash on the screen page; `NaN` or `Infinity` in readouts or curves on pages 01, 08, 19 and 20, the collar, the seagull and `manage.html`. Four simulations redraw faster, with the same numbers. Sixteen charts lost a curve off the edge at some settings, and one axis was upside down. Losses in readouts read −$58, not $-58. The tenth on `reports.html` and the fifth elsewhere are now explained together, and the June 2027 expiry says when index options stop.
86. **Done.** Every sentence on pages 01 to 25 that says something never changes, read against a measurement. Page 01, chapter 06 said the hedging error does not move with the drift. It does when hedges are few: at −40% drift the average is −0.37 at 4 rehedges and −0.02 at 64, falling as 1/N. New table, with exact averages in `REREAD`.
87. **Done.** The moving picture at the top of ten pages (02, 04, 05, 10, 11, 12, 17, 18, 23, 25) was blank until the first animation frame. Each now draws one still frame first.

---

Dependencies: 02 gates 03, 04 and 07. Everything else can be written in any order.

---

## 00 · The Last Day First  ✅ live (expiry.html)

For a reader who has never held an option. Six chapters, six live figures, two seeded problems.
One market: stock 100, 26.2 vol, 30 days, no interest, so the 100 call and put cost $3.00 each,
the 105 call $1.20 and the 95 put $1.10. The 100 call profits in 33% of months and ends
worthless in 52%; average win $5.32, average loss $2.66. 33 contracts in a $10,000 account
survive three months in a row 11% of the time. With 20 days left and the stock at 104 the call
sells for $4.99 against $4.00 from using it. verify.js adds up slices of the bell curve.

## 01 · The Price of Uncertainty — Black–Scholes  ✅ live

Random paths → distribution → price as a running average → the formula → greeks →
replication → gamma rent → desk drills.

Signature: the delta hedge lands on zero regardless of drift.

---

## 07 · The Surface — why one volatility isn't enough  ✅ live (surface.html)

**Spine:** Black–Scholes assumes one σ. The market quotes a different one for every
strike and expiry. The surface is not a failure of the model; it is the market telling
you what the model's distribution got wrong.

Signature as built: Breeden-Litzenberger. The recovered density reproduces the lognormal
to 0.04% under a flat surface, and a -0.35 skew moves P(finish below 70) from 5.0% to
8.6% while P(above 130) falls from 10.2% to 6.6%.

Second signature: two generators separated by term structure, not shape. Merton jump skew
runs 8.46 vol points at one month and 0.40 at three years; an uncorrelated stochastic-vol
mixture holds 0.56 to 0.33 across the same range. Indistinguishable at one expiry.

Third: sticky-strike vs sticky-delta differ by 0.0972 of delta on a 100-strike six-month
call at 30 vol with -0.35 skew — about 10 shares a contract from a choice of convention.

Chapters
- One vol per option — build the surface from quoted prices; implied vol as a price in
  different units
- Reading the smile as a distribution — Breeden–Litzenberger; the second derivative of
  price with respect to strike is the risk-neutral density
- Two generators — jumps and stochastic vol each produce a smile. Simulate both, show
  they are distinguishable by term structure behavior, not by shape at one expiry
- Term structure — why the front is jumpier; the roots of contango and backwardation
- Sticky strike vs sticky delta vs sticky moneyness — the same spot move gives three
  different mark-to-markets. Show the greek consequences
- Skew and the greeks — vanna as the bridge; why your delta is model-dependent
- Where it breaks — arbitrage constraints on a surface (calendar and butterfly), and
  what an inadmissible surface implies

---

## 08 · Catalyst and Noise — decomposing volatility  ✅ live (catalyst.html)

**Spine:** variance is additive.  σ²T = σ_diff²·T + Σ J².  One equation, whole page.

Verified: two-expiry strip recovers a 25% diffusive vol and a 6% event move exactly
from a 39.5% / 29.1% inverted term structure.

Signature as built: raw term structure (kinked, inverted) beside the event-stripped
curve (flat). A 39.54% front and 29.05% back recover sigma_d = 25.000% and J = 6.000%
exactly, from any pair of expiries.

Also built: the straddle-vs-one-sigma trap. Straddle = E|move| = 0.7979 S sigma sqrt(T),
so at 20 vol / 30 days it is 4.57 against a one-sigma 5.73 — a 25% gap in a number that
gets quoted to two decimals and reasoned about as though it were a standard deviation.

And: a fairly priced earnings straddle has mean ~0, median -0.93, win rate 33%. The gap
between mean and median is the whole behavioral problem with event vol.

Second signature: the straddle price *is* the expected absolute move.
straddle = E|S_T − S| = √(2/π)·S·σ√T, confirmed to three decimals across tenors.
The 0.8 in the rule of thumb is √(2/π) = 0.7979.

Chapters
- Two kinds of moves — diffusion vs jump; variance adds, volatility does not.
  Simulate a path with an event in it and watch quadratic variation step
- Not all days are equal — vol-day weighting. Editable grid: weekends ≈ 0.2, holidays
  low, earnings day ≈ 3–4 normal days. Fair term structure computed from the weights
- Stripping the event — the two-expiry solve. Drag either expiry, read σ_diff and J
- The implied move — J in dollars; straddle-derived move vs one-standard-deviation
  move, which are not the same number and get conflated constantly
- Through the print — simulate a long earnings straddle several thousand times. The
  P&L distribution is left-skewed: mostly small losses, occasional large wins. That
  shape is why the trade feels wrong when it is right
- Expressing it — calendars, because the front/back relationship is the trade
- Where it breaks — leakage into pre-event vol, multiple catalysts inside one expiry,
  guidance vs print, non-earnings catalysts (FDA, court, macro prints)

---

## 09 · The Structure Zoo — two lenses on the same instrument  ✅ live (structures.html)

**Spine:** an institution buys a *payoff*; a vol fund buys a *greek exposure*. The
same structure gets two orthogonal descriptions. Show both panels at once.

Signature as built: the exposure fingerprint — five bars (direction, realized, vol
level, skew, vol convexity) normalized against a one-lot ATM straddle. Collar and risk
reversal annihilate exactly: largest |sum| across all seven greeks is 0.00e+0.

Unexpected find that became chapter 05: the lizards are CONDITIONAL structures. A jade
lizard only removes upside risk when credit >= call-spread width. At 98 put / 102-104
spread the credit is 3.796 against width 2 and it holds at every vol from 25% to 70%.
At 92 put / 105-110 the credit is 2.357 against width 5 and it fails — that position is
a short strangle with a capped call side, not a jade lizard. Narrow spreads and high vol
make it hold; widening breaks it, which is the opposite of instinct.

Chapters
- What each side is solving for — worst case, budget, mandate, accounting treatment
  vs exposure, carry, convexity, cost to hedge
- The institutional shelf — covered calls and systematic overwriting, protective puts,
  zero-cost collars, cash-secured puts, put spread collars, tail hedges, capped calls
  against convertible issuance
- The vol fund shelf — straddles and strangles, calendars, diagonals, risk reversals,
  flies and condors, ratio spreads and backspreads, variance swaps, dispersion
- The fingerprint — the taxonomy figure; every structure mapped onto the surface axis
  it actually expresses
- The bridge — persistent institutional flow shapes the surface, and vol funds are
  largely the other side of it. The chapter that makes this more than a glossary
- One trade, two books — walk a single structure through both lenses end to end,
  including how each side hedges and what each considers a win

### 09.01–09.21 · The structure pages (the handbook, December 2026)

Page 09 is now also the hub for 21 structure pages, numbered under it so the
existing 25 keep their numbers. Each is built from an audited dossier (sections
0–10: who is on the other side, build and twins, bounds, value across spot and
time, greeks, surface, hedged P&L, desk mechanics, scenarios, traps, questions).
Market for all of them: S 100, ATM 30%, 30 days, r 4.5% continuous, q 0;
greeks per option, per share.

| No. | File | Structure | Status |
|---|---|---|---|
| 09.01 | st-long-options.html | Long call & long put | ✅ live |
| 09.02 | st-short-put.html | Short put | ✅ live |
| 09.03 | st-covered-call.html | Covered call | ✅ live |
| 09.04 | st-protective-put.html | Protective put | ✅ live |
| 09.05 | st-collar.html | Collar & risk reversal | ✅ live |
| 09.06 | st-verticals.html | Verticals | ✅ live |
| 09.07 | st-synthetic.html | Synthetic long / short | ✅ live |
| 09.08 | st-seagull.html | Seagull | ✅ live |
| 09.09 | st-straddle.html | Straddle (the pilot) | ✅ live |
| 09.10 | st-strangle.html | Strangle | ✅ live |
| 09.11 | st-butterfly.html | Butterfly | ✅ live |
| 09.12 | st-iron-butterfly.html | Iron butterfly | ✅ live |
| 09.13 | st-iron-condor.html | Iron condor & condor | ✅ live |
| 09.14 | st-calendar.html | Calendar | ✅ live |
| 09.15 | st-diagonal.html | Diagonal & PMCC | ✅ live |
| 09.16 | st-ratio.html | Ratio & backspread | ✅ live |
| 09.17 | st-ladder.html | Ladder / Christmas tree | ✅ live |
| 09.18 | st-lizards.html | Lizards | ✅ live |
| 09.19 | st-conversion.html | Conversion / reversal | ✅ live |
| 09.20 | st-box.html | Box | ✅ live |
| 09.21 | st-jelly-roll.html | Jelly roll | ✅ live |

---

## 14 · The Market, Not the Model — options microstructure  ✅ live (microstructure.html)

**Spine:** every price in pages 01, 07, 08 and 09 is a model output. A real option has a bid, an
ask, a queue, and a counterparty who may know something you don't.

Verified: one cent is 0.04 vol points on a 180d ATM option and **11.57 vol points on a
7d 5-delta**. A nickel-wide market is 0.2 vol wide in one case and 58 vol wide in the
other. Tick size is fixed in price and wildly variable in vol.

Verified: a toy dealer-hedging model reproduces pinning, but only above a price-impact
threshold. Long-gamma dealers pull spot to the strike (mean |S_T − K| = 1.50 vs 2.46
unhedged; 19.4% finish within 50c vs 12.2%). Short-gamma dealers push it away (4.41;
0.8% pinned). Below that threshold the effect vanishes into the noise entirely — which
is the honest version of a claim usually made without conditions.

Signature 1: the tick-in-vol table. Explains why far OTM short-dated markets look
absurd, and why market makers quote in vol while screens display price.

Signature 2: the pinning simulator with a price-impact slider, showing the effect
emerge from nothing — and disappear again when flow is small relative to volume.

Signature 3 as built: quote a market yourself. At a 0.20 vol-point half-width you get
filled on 321 of 400 arrivals and lose 31.3. At 3.50 wide you make 2.41 per fill and
trade six times. Interior optimum near 1.2. The informed SHARE of your fills rises as
you widen — informed traders are the last to be deterred, so widening manages the size
of adverse selection and never its composition.

Chapters
- Price quoting vs vol quoting — what a tick is worth, and why it varies by 300x
- What is actually inside a spread — hedge cost, inventory risk, adverse selection,
  fees, edge. Decomposed with sliders
- Where liquidity really sits — volume vs open interest; the ATM front-month
  concentration and what it means for anything outside it
- Legging risk and complex orders — why multi-leg trades are quoted as a package
- Auctions and price improvement — the mechanism, not the current rulebook
- Dealer positioning and hedging flow — the mechanism, the impact condition that makes
  it real, and the explicit caveat that positioning is inferred rather than observed
- Pinning and expiration — the simulator, plus what else pins a stock
- What a market maker's day optimizes — and why it is not "predicting the stock"

Two constraints on writing it
- **Plumbing rots.** Exchange counts, fee schedules and auction names change. Teach
  mechanisms; date anything venue-specific and expect to revise it
- **Do not overclaim dealer gamma.** The narrative is popular and usually stated
  without the flow-size condition. The page's value is including the condition

---

## 13 · Executing the Hedge — algos, dark pools, ETFs  ✅ live (execution.html)

**Spine:** page 01 proved replication works and never charged for it. Every rebalance
is an order that pays a spread and moves the market. Put the bill back in.

Verified: short one 90d ATM call at 28 vol, 5bp cost on traded notional. Hedging error
falls like 1/sqrt(N) (sd*sqrt(N) flat at 4.4-5.2). Transaction cost climbs. The
objective E[loss] + lambda*sd is a clean U with an interior minimum that moves with
risk aversion:

      N        8      32      64     128     256     512
   lam=0.5  0.887   0.566   0.475  *0.457*  0.478   0.548
   lam=2.0  3.289   1.840   1.392   1.109   0.967  *0.934*

Honest caveat: cost approaches sqrt(N) only asymptotically (ratio 1.76 vs predicted
2.0 between N=128 and 512). At low N the initial hedge and final unwind dominate.

Signature 1: the U-curve, with sliders for cost in bps and risk aversion. This is the
honest ending to page 01 chapter 06 — "hedge continuously" becomes a corner solution
that is wrong as soon as trading costs anything.

Signature 2 as built: one uniform execution buying into a rising market scores -0.00
against interval VWAP (exactly on benchmark) and +1.47 against arrival. Same fills. One
report says the algo did its job, the other says it cost a point and a half. VWAP
forgives trend and punishes deviation; arrival punishes delay.

Signature 3: dark pool adverse selection. Rest at the midpoint, get filled, and watch
what happens next. Fills cluster right before adverse moves. Same lesson as page 14's
market-making sim, taken from the other side of the trade.

Chapters
- The missing line item — costs added to page 01's replication; the U-curve
- Impact vs timing risk — trade fast and pay certain impact, trade slow and take
  uncertain drift. Why the optimal trajectory is neither instant nor uniform
- The algo menu — TWAP, VWAP, POV/participation, implementation shortfall, MOC/close,
  liquidity-seeking, pegged and midpoint, iceberg. Each mapped to what it optimizes,
  and when it is the wrong tool
- Benchmarks disagree — arrival vs interval VWAP vs close. The same fills, three
  verdicts. Pick the benchmark and you have picked the answer
- Dark venues — midpoint matching, no pre-trade transparency, block crossing, minimum
  quantity, information leakage, and why dark fills are adversely selected
- ETFs as the hedge — creation and redemption, authorised participants, the arbitrage
  band that holds price to NAV, why ETF liquidity is inherited from the basket rather
  than intrinsic, ETF options vs index options on settlement and exercise style, and
  beta-hedging a single name with residual basis risk
- Where it breaks — impact models are fitted rather than observed, slippage attribution
  is contentious, and the close is crowded

Interactive for the ETF chapter: price vs NAV with the creation/redemption band, where
raising creation cost visibly loosens tracking.

Relationship to 05: siblings. 05 is what happens when you are the one quoting; 06 is
what happens when you are the one taking. They could merge into one longer page if the
series needs to be shorter.

---

## 03 · Parity, Boxes and Rolls — arbitrage as construction  ✅ live

**Spine:** put–call parity is not an identity to memorize, it is a machine for
building one instrument out of others. Everything here is that machine applied twice.

Signature as built: the same few thousand paths run through three positions. Long stock
sd 14.39, delta-hedged short call sd 0.63, conversion sd **0.000000** — a vertical line,
not a narrow distribution. The middle panel is page 01's replication chapter replayed,
which makes the contrast the point: hedging is an approximation that improves with
effort, a conversion is an identity that needs none.

Second signature: switch on early assignment (exercise iff put value < dividend) and the
vertical line splits in two. At a $1.50 dividend, 33% of paths get assigned and the mean
falls to -0.40. The "riskless" trade has a second mode.

Chapters
- Parity as construction — synthetic stock, synthetic call, synthetic put
- The conversion and the reversal — what you are really long when you are "flat"
- The box — a loan wearing an options costume; solving for the implied financing rate
- The jelly roll — the calendar version, and where the dividend and rate assumptions
  actually enter
- Pin risk, exercise risk, and what goes wrong on expiration
- Where it breaks — borrow cost, hard-to-borrow names, early exercise on the American
  legs, and why the "arbitrage" has a funding desk attached

---

## 04 · A Decision Worth Exactly Nothing  ✅ live (early-exercise.html)

**Spine:** the American premium is the value of a decision, and most of the time that
value is zero. Knowing exactly when it is not is a real edge and is mostly arithmetic.

Signature as built: American and European priced in the *same* CRR tree, with a residual
panel underneath. Across 600 cases — spot 60 to 180, expiries one month to two years,
vol 15% to 60%, rates 0% to 10% — the worst gap is **1.85e-13**. The panel does not lift
off the axis for any slider. Switch the contract to a put and it lifts immediately.

The unifier that turned out to organize the whole page: **exercising early costs exactly
the option's time value**, and parity splits time value into two named pieces.

    time value  =  K(1 - e^-r.tau)  +  p(S)
                   interest floor     insurance

Checked live against the pricer; worst residual over 1,728 ITM cases is **4.42e-14**.
Every chapter is then the same subtraction with a different quantity on the left:
a dividend (03), the interest on the strike (04), a tender premium (09).

Second signature: the call rule is **exact** — after the ex-date there are no more
dividends, so the surviving call is European and parity prices it with no approximation.
The put rule is not, and the page shows the gap. The one-line European test overshoots
the tree's true boundary by **6.9 to 9.5 points of spot** at three to six months, in the
direction that over-exercises. Use it to rule out, never to rule in.

Verified numbers
- The interest floor is a hard filter needing no vol and no spot: on a 100 strike at
  4.5%, a dividend must clear 8.6c at a week, 36.9c at a month, $1.10 at three months.
  The breakeven dividend decays *to* the floor and never below it — at 45 days it is
  4.36 at S=104, 1.27 at S=112, 0.5541 at S=140 against a floor of 0.5533.
- Put early-exercise premium is made of rates: on a 1y 100-strike put at 30 vol, S=80,
  it is 0.000 at r=0, 1.439 at 4.5% (7.2% of the European), 5.090 at 12% (34%). At zero
  rates the boundary does not exist at any time remaining.
- Volatility moves the put boundary the opposite way to instinct: 87 at 15 vol, 42 at
  60 vol, nine months out at 4.5%.
- Assignment is binomial, not proportional. Short 50 contracts into a 40% exercise
  fraction: 2,000 shares expected, sd 346, and only a **33.5%** chance of landing within
  one contract of the mean.
- Pin risk quantified: settle at 100.02 short ten 100-strike calls and you collect $20
  of intrinsic against $2,205 of one-day and $3,820 of weekend risk — **191x**.
- Ratio adjustments preserve everything. A 2:1 split moves position value, dollar delta,
  gamma cash and vega with residual 0.00e+0 (3:2 gives -9.09e-13); only share delta
  scales. Black-Scholes is homogeneous of degree one, so a split is a change of units.
- A composition change does not. An all-cash deal at $85 on a stock at $84 sends the
  6-month 90 call from 7.80 to **zero** and the 85 call from 9.85 to zero, while the
  70 call falls 18.48 to 14.67 and vega goes to zero everywhere. The stock goes up and
  every call on it goes down.
- Tender offers are the third exercise trigger and reuse the same equation with the
  tender premium in the dividend's place. Deal vol collapses, so the insurance half of
  the hurdle vanishes and the floor is nearly the whole cost — which is why tenders
  produce early exercise so reliably.

Chapters as built
- The right to exercise early is worth zero — the residual panel, and the one-line proof
- Exercising early costs exactly the time value — the identity table, interest + insurance
- Only a dividend can pay for it — the boundary S*(tau), draggable, and the hard filter
- The put runs on interest instead — the tree boundary against the shortcut that overshoots
- The screen you run the night before — a live chain, sorted by edge, with dollars at stake
- Assignment is a lottery you are already in — the binomial and its dollar consequence
- Twenty dollars of intrinsic, two thousand of risk — pin risk and exercise by exception
- A ratio change survives; a composition change does not — corporate actions
- The third reason nobody writes down — tender offers and the net-long requirement
- Drills — interest floor, exercise edge, expected assignment, adjusted strikes

Constraint honoured throughout: the mathematics is checked numerically, the market
plumbing (auto-exercise thresholds, allocation method, tender rules) is labeled as
convention, dated, and taught as mechanism rather than rulebook.

---

## 11 · Only One of Them Is Tradeable  ✅ live (variance.html)

Signature as built: delta-hedge a log contract and plot each path's P&L against the
realized variance it delivered. It is a LINE, not a cloud — correlation 0.99998 at 10
vol and 0.99966 at 45, mean P&L matching mean realized variance to five decimals.
Constant dollar gamma is the whole trick, shown against an ordinary call's gamma hill.

Verified: the strip recovers a flat 25% to 2.1bp with $10 spacing (21 strikes) over
40–250% of forward, and to 0.1bp at $2.50. But hold spacing at $5 and pull the range
in — 75–140% gives 23.69%, 85–120% gives 20.81%, 92–108% gives 17.42%, low by 30.3%.
Contribution by bucket: 90–110% supplies 50.7%, 70–90% supplies 22.9%, below 70%
another 3.5%. A quarter of the contract lives below 90% strikes.

Also verified: convexity gap between var and vol swaps is 2.08 vol pts at nu=0.4 and
4.93 at nu=0.6. A -0.25 skew on a 25 ATM gives a 30.4 variance strike — the smile
averaged in mechanically, not a forecast. Jumps break the replication by 0.59 vol pts
at lambda=1/J=-20% and 1.10 at 0.5/-30%, always under-hedging a falling stock.

Caught in review: the payoff was coded in decimals when vega notional is dollars per
volatility POINT — a clean 100x error the prose numbers exposed.

## 11-superseded · Variance, Volatility, and the Log Contract

**Spine:** variance is replicable with a static strip of options; volatility is not.
That asymmetry is the whole subject.

Signature: build the replicating strip live, weight each option by 1/K², and watch the
payoff converge onto a log contract as you add strikes.

Chapters
- Variance vs volatility — why the square matters, and Jensen striking again
- The log contract — the payoff whose delta hedge accumulates realized variance
- The replicating strip — 1/K² weights; convergence as strikes are added
- Variance swaps — what they actually pay, and the convexity that makes var ≠ vol²
- VIX — the index as an implementation of the strip, and what its quirks are
- Where it breaks — discrete strikes, truncated wings, jumps, and why the wings matter
  far more than intuition suggests

---

## 12 · Correlation, Whether You Meant To or Not  ✅ live (dispersion.html)

Signature as built: index volatility against correlation with both hard bounds drawn.
Twenty names averaging 39.10% give an index of 9.05% at rho=0 and exactly 39.10% at
rho=1 — the weighted average is a ceiling, not an approximation. A live simulation of
twenty correlated paths lands at 24.21% against the formula's 24.25%.

Verified: implied correlation inverts steeply — index 20% -> 0.220, 25% -> 0.375,
28% -> 0.485, so three vol points move correlation by more than a tenth. An index
quoted at 39.5% against a 39.10% average implies rho = 1.0217, impossible, and makes
a one-line daily arbitrage check.

The stress number that sizes the trade: correlation 0.25 -> 0.90 with every
single-name vol untouched lifts index vol 16.14 points, 21.06% to 37.20%. Let vols
also go 1.8x and the index reaches 66.97%. The short index leg loses on 4,041
variance units while the long component leg gains 3,425 — the legs stop offsetting
precisely in the crash.

Control experiment worth keeping: scale every single-name vol by any factor and the
dispersion P&L barely moves. The position is insensitive to the thing everyone
discusses and fully exposed to the thing nobody quotes.

## 12-superseded · Dispersion and Correlation

**Spine:** index variance is a weighted sum of single-name variances plus a correlation
term. Trade the difference and you are trading correlation, whether you meant to or not.

Signature: a live dispersion basket — sell index vol, buy the components, and watch the
P&L decompose into the correlation term.

Chapters
- Index vol vs the sum of its parts — the algebra
- Implied correlation — extracting it, and what levels have historically meant
- The dispersion trade — how it is actually put on and what it costs to carry
- Why implied correlation is persistently rich — and what flow makes it so
- Where it breaks — correlation goes to one exactly when you need it not to

---

## 23 · The Sum of the Parts  ✅ live (book.html)

Signature as built: a spot x vol scenario matrix with three views on one grid — full
reprice, greek estimate, and the error between them. Four-position book; at +20% spot
/ +10 vol it makes $49,061 while the greeks predict $29,456 less.

Verified decay of the local approximation: delta+gamma error is 0.7% at a 1% move,
2.7% at 2%, 13.8% at 5%, 35.2% at 10%, 58.2% at 20%. Error grows roughly with the
cube of the move, so the knee is much closer in than people assume.

The bucketed-vega demonstration: net vega 417 = front 99, belly -495, back 813. Four
vol moves that all "look like two points" produce $863, $864, $1,238 and $743 — a 67%
spread that a single net number cannot distinguish.

Also: dollar delta adds ($56.8k from legs of -2,496/+1,430/+709/+914 shares), gamma
cash adds ($2,042 net from a -$18,002 and a +$20,033 leg — a small net over a large
gross), and vega adds arithmetically while meaning nothing.

## 23-superseded · The Book

**Spine:** everything so far has been one option. A book is a portfolio, and portfolio
risk is not the sum of the parts.

Signature: a full scenario matrix — spot × vol grid, P&L in every cell, with the
greek-predicted number beside the full reprice so the reader sees where local
approximations stop working.

Chapters
- Aggregating greeks — what adds, what doesn't
- The scenario matrix — the thing risk managers actually look at
- Bucketed vega — why one vega number across the term structure is a lie
- Limits, stops, and what a risk manager is really asking
- Hedging cost vs hedging error — the rebalancing frequency optimization, with costs
- Reading a real risk report end to end

---

## Notes on sequencing

- **02 first.** Both 03 and 04 need smile and term-structure vocabulary; 07 needs it too.
- **05 needs no other page but 01**, and is the one whose content sounds most like
  someone who has sat on a desk.
- **06 closes the loop on page 01.** Its U-curve is the honest ending to the
  replication chapter, so it reads as a sequel rather than a detour.
- **07 and 08** can be written from existing desk knowledge rather than research, and
  08 in particular has no good treatment anywhere online.
- **11 last.** It is the capstone and assumes everything.
- Reuse page 01's math primer by reference. Later pages should link back rather than
  re-explain, and add primer sections only for genuinely new machinery
  (Breeden–Litzenberger in 02, quadratic variation in 03, adverse selection in 05,
  impact and timing risk in 06, static replication in 09).

---

## 02 · The Price That Ignores the Odds  ✅ live (binomial.html)

Natenberg 5 and 19. Signature: one step, two outcomes, and a replicating portfolio
whose cost is the price. Slide the real-world P(up) from 1% to 99% and the expected
payoff moves 0.10 -> 9.90 while the replication cost sits at 5.000000.

Verified: convergence is first order (ratios 1.998 / 1.999 / 2.001 / 2.002 / 2.005
across N = 50..1600) and it is a SAWTOOTH — N=40 low by 0.0734, N=41 high by 0.0672,
N=42 low by 0.0699, N=43 high by 0.0640. Averaging N with N+1 takes a 25-step error
from +0.1103 to -0.0012, about 90x better. Tree E[S_T] on 200 steps is 105.12711
against a forward of 105.12711. American put premium at S=80/K=100/r=10% is 4.0267 on
16.2413. p leaves (0,1) when dt > (sigma/r)^2 — at 5% vol and 10% rates a one-year
single step gives p = 1.5388 and the tree returns a number rather than an error.

## 05 · The Forward Is the Real Underlying  ✅ live (forwards.html)

Natenberg 1, 2, 3 and 22. Signature: cash-and-carry P&L is 3.1e-14 across terminal
spots from 40 to 240, so the forward is built rather than forecast — it sits at
103.0455 while expected spot ranges 80.25 to 125.86 as drift moves.

The find: page 04's rule INVERTS on futures. Both American calls and puts exercise
early — at F=130 the call premium is 1.2166, at F=70 the put premium is 1.4492, at
the money both are 0.2205 exactly, against a stock call premium of 0.00e+0. The
mechanism is one discount factor: a stock call is floored at S - Ke^-rT (above
intrinsic), a futures call at e^-rT(F-K) (below it), so the European futures call
trades under its own intrinsic — 39.0630 against 40 at F=140.

Also: Black-76 equals the spot model to 1.2e-14; the futures delta is the spot delta
times exactly e^-rT, so you hedge with ~1.8 fewer contracts per hundred.

## 10 · Nobody Trades One Option  ✅ live (spreading.html)

Natenberg 10-13, the decision page 09 never made. Signature: five bullish structures
sized to identical 100-share deltas, and the lead changes hands FOUR times across five
regions — long call at 80, risk reversal at 90, short put 95-105, 1x2 ratio 110-120,
long call again at 130. The long call is simultaneously best if you are wrong, worst
if slightly right, and best again if extremely right.

Verified: a 100/110 call spread costs 3.6607 and the matching put spread pays 6.2290;
they sum to the discounted width 9.889654 and their P&L differs by a constant 0.110346
at every terminal price — exactly the interest on the width. Credit and debit spreads
are one trade. The five structures run gamma-cash +669 to -4,160 and vega +46 to -287
on the same delta. The 1x2 ratio peaks at 8.904 and crosses back through zero at
123.904.

Caught in review: the bull put spread had its legs inverted, and the lead changes four
times rather than five.

## 20 · Every Assumption, and What It Costs  ✅ live (real-world.html)

Natenberg 23. Signature: page 01's 1/sqrt(N) hedging law, broken. Under diffusion
sd*sqrt(N) is flat (8.4 -> 8.7) and 32x the hedging buys 5.50x, close to the sqrt(32)
= 5.66 the theory predicts. Add one jump a year averaging -12% and the diagnostic
climbs 9.9 -> 32.2 while the improvement falls to 1.73x. The error has a floor,
because a jump does not get smaller when you trade faster.

Verified: a mixture of 85% at 18 vol and 15% at 42 vol has the variance of a single
23.238% vol and smiles anyway — 25.27% at K=70, 21.60% at the money, 22.87% at 130.
Variance and shape are separate facts. Pricing a skewed chain at the ATM vol errs
-73.9% at K=75 and +213.3% at K=125 while being only -2.0% at the money, which is
why the practice survives: the model is right where it gets checked.

## 24.01 · Hedging a portfolio  ✅ live (hedging.html)

Eight chapters, seven live figures: the count of contracts (12 for $5m at a beta of
1.2), the risk an index hedge cannot remove, puts against owning less, put spread
and collar under skew, the value of a put in a fast fall, a tail budget and
long-run growth, and a company's fuel. Skew: 16 at the money, +0.5 a strike below,
−0.35 above, 90 days.

## 24.02 to 24.05 · Case studies  ✅ live (case-vol, case-franc, case-oil, case-squeeze)

One documented event each. Chapter 01 is the record with sources, read through search
summaries because the sites were blocked from the build machine: check the originals
before changing a figure. The rest is our own model, with every assumption on a slider.
- **24.02** funds must trade L(L−1) × assets × move; a 30% rise becomes 75% at 12% impact per $1bn; best share of capital 64% or 24%, depending on how rare the bad day is.
- **24.03** two worlds, 5% chance of a break to 1.02: the 1.10 put is worth 0.0043, an implied vol of 14.4 against 2 realized; 10 times leverage loses 126% at a fill of 1.05.
- **24.04** storage, Black against Bachelier with the same at-the-money price, and a short 5 put that loses 9.4 times its “maximum”.
- **24.07** (`case-hedge.html`) 200 shares and two 540 puts from April 2, 2025: by April 9 kept −$2,248, sold one +$534, sold both +$3,316, rolled +$937; on a further 10% fall −$5,739, −$10,936, −$16,132, −$9,131.
- **24.06** (`case-quotes.html`) our chain gives 22.1 on Friday, 35.6 on Monday, 40.3 with low puts quoted 80% wide on the ask side; a stop into 20% quotes costs $452 against $231 in normal ones; a straddle at the close of August 5 lost 28% by the next close.
- **24.05** short interest = q/(1−q); a 5% short is 31% of what is left at five times the price; a 300 put bought at 500 vol makes 7.61 on a 36% fall.

## 25 · The Questions They Ask You  ✅ live (questions.html)

Not from Natenberg's contents — from the gap between his contents and a desk. The
series could explain every subject and still leave a reader unable to answer a
question about one. Sixteen cards on three rungs (6 warm-up, 6 working, 4 hard) sharing
one quantity-versus-axis renderer, then six questions at full length in increasing
difficulty, then a randomized drill at the same three tiers (nine generators).

Verified, and four of these were wrong in the first draft:

- The 100/106 call spread at a spot of 130 is 5.3478 and its ceiling is 5.8812, not
  6.00. The shortfall splits exactly: 0.1188 of interest, 0.5334 of the 11.9% chance
  of finishing below 106. At a spot of 200 it is 5.8807 and stops.
- Four quarterly at-the-money options cost 19.9342 against 9.9477 for the year —
  2.0039x. Monthly 3.472x, weekly 7.230x, daily 15.916x, all tracking sqrt(n).
- A vega-neutral package of 3.3375 one-month options against one one-year has gamma
  0.16855 against the far option's 0.01532 — 11.00x — and is taken in for a credit of
  1.6805. The bill is theta: 0.157/day at the open, but it accelerates, and a month in
  which the stock never moves costs 9.58. Breakeven needs a 3.5% move. The first draft
  said "roughly 3.30 of decay", which treated theta as linear and was wrong by 3x.
- Parity off by 0.4801 on a 100 stock solves to a 0.9626% borrow — $48.13 on a hundred
  shares over six months, the whole gap.
- Twenty names at 40 vol with the index at 25 gives rho = 0.35855. One name halving to
  20 moves the index 25.000% -> 24.387%, six-tenths of a point; halving all twenty
  takes it to 12.500%.
- Sold at 30 implied, realized exactly 25.000% both times: +6.117 if the loud six-week
  window sits at the start, -2.605 if it sits at the end. A spread of 8.72 on an option
  sold for 11.92, and the textbook vega answer is 1.976. The first draft carried -3.91
  from a prototype whose path construction differed from the shipped one by half a step;
  the harness caught it.
- Card 1 quoted the 95 and 105 calls as 9.98 and 4.31. They are 10.79 and 5.78.

The check-16 harness runs 40 deterministic assertions plus a sweep that evaluates all
16 card figures across their own x-ranges for non-finite values, and 1200 generated
drill questions for a finite answer, prompt, working and tolerance.

## 18 · Two Rulers  ✅ live (rulers.html)

Standard deviation against mean absolute deviation. Page 08 established the
identity in one line — a straddle costs about 0.7979·S·σ√T — and this page is
about why that constant is what it is and what happens when it is not.

Verified numbers: √(2/π) = 0.797885 and √(π/2) = 1.253314; a 30-day 30-vol
straddle on $100 costs $6.8603 against the approximation's $6.8624, an error
of 0.030%, and the approximation is always high. Implied move 6.8603% against
a one-sigma move of 8.6007%, ratio 0.79764. Breach rate 42.49% against the
31.73% a one-sigma reading expects, a gap of 10.75 points.

The MAD-to-sigma ratio by distribution: uniform √3/2 = 0.8660, normal 0.7979,
t(6) exactly 3/4, t(4) exactly 1/√2, t(3) exactly 2/π. A 5% implied move
therefore implies 6.267% under a normal and 7.071% under t(4), higher by
12.84%. Breach rates fall as tails fatten: 41.95% at 30 df, 40.75% at 10,
39.38% at 6, 37.39% at 4, against the Laplace's exact e⁻¹ = 36.79%.

Estimators: relative efficiency of the absolute estimator is 87.6% under a
clean normal, needing 14.2% more data. With 6% of days at 4x vol the true
sigma is 1.3784; RMS reads it correctly with a spread of 0.155 while the
absolute estimator reads 85.6% of it with a spread of 0.080.

## 15 · A Deal Is a Price on Two Futures  ✅ live (merger.html)

Merger arbitrage, built from a desk primer and interview sheet. Spreads as a
rate (gross, annualized, net of funding); implied odds with the carry charged
in both outcomes — 80.0% where the primer's shortcut gives 76.9%; stock deals,
costless capital and basis risk (a full short is over-hedged by 1 − p); what a
100bp cut does to a 75/25 cash/stock book (+0.72% now, −0.81%/yr after);
the VZIO antitrust tree reproduced to the cent ($10.79 / $10.47 / $8.63 at 5%
with 6.3 and 5.6 month stages), with the second-request drop split into
23 cents of odds and 9 of time; special dividends worth p × q ($4.20, not
$4.30; VZIO +$0.16); and options on a binary outcome (10/5 put spread $0.19
on the market's failure price against $1.78 on a $5 view). Every number is
in verify.js.

## Companion · The Workbook  ✅ live (workbook.html)

Sixty-plus problems, three to four per page, with numeric answers computed by
the engine rather than typed, a reading list per page (topic or chapter title,
not chapter numbers, which change between editions), and build-it Python
exercises on the data-heavy pages. Printable with or without answers.

## Companion · The Toolkit  ✅ live (tools.html)

Seven tools: vol to moves with a printable cheat sheet; a realized-vol
cone from pasted closes; expected P&L of a delta-hedged option,
vega·(σr² − σi²)/2σi; Kelly sizing for option bets; volatility drag and
leveraged-ETF decay, −(L² − L)σ²/2; an event calendar (dates to a term structure,
and a quote back to an event move); a position builder with CSV save and load.

## Companion · The Paper Book  ✅ live (paper.html)

A trade journal that prices itself. 01: a trade that wins 92% and loses $10 on average has a
perfect record after 14 tries 31% of the time. 02: six themes, each with one defined-risk
example and the P&L parts it should earn from. 03: the planner. 04: marks, stock hedges, two
bad days against 8% of the account. 05: results by theme and by cause, with a luck figure.
State `ov-paper-v1`; anything loaded goes through `cleanBook`. Pricing and the leg form are in
`assets/position.js`, shared with the toolkit.

## Companion · The Program  ✅ live (program.html)

The series run as a trainee class, on the shape trading firms publish for
their own: theory first, then timed practice, then a desk. Seven stations
(payoff, parity, vol as a price, hedged P&L, the surface, edge after costs,
sizing), each naming pages to watch, drills to clear twice running, and one
real-screen task. Forty-five drills with computed keys (carry and exercise:
jelly roll, implied borrow, early exercise, assignment, pin risk, dividend
play; hedging behavior: Greek signs, hedge split, overnight bleed, vol moving
with spot, hidden delta, weighted vega; four trading games), plus a ten-rep head-math sprint. Eight are
"spot the mispricing" screens (one strike off parity, a hard-to-borrow chain
that is not an arbitrage, a gap inside the bid-offer, a box against funding,
a negative butterfly, falling total variance, a mock-pit pile of fills
that collapses to a butterfly, and a peer table with one name out of line), some of which have nothing on them. Grading
is A/B first try, C second try after the steps, F otherwise. A Leitner
ledger in localStorage (gaps of 1, 2, 4, 8, 16 days), a printable readiness
report, the edge map (nine families: signal, structure, other side, what
kills it) and a printable trade memo. Every key is re-derived in verify.js.

## Candidates

None open.

## 16 · The Playbook  ✅ live (playbook.html)

Strategies rather than structures: fifteen that people and institutions run,
each with why it pays, how it is run, how it loses and what it takes to win,
filterable by who runs it. Chapter 01's seeded 30-year simulation (seed 19,
VRP +25%, a −25% crash month about once a decade) gives put-writing a 93% win
rate, skewness −9.2 and a −19% worst month; the index 13.0% a year with a 26%
drawdown; the index plus rolled 15%-out puts 13.6% with a 19% drawdown. The
New-history button exists to show how path-dependent the tail-hedge result is.

## 21 · Surface Dynamics  ✅ live (dynamics.html)

What a hedge does when the surface moves. One dial, R (the skew-stickiness
ratio), runs through the page: ATM vol moves R × b points per 1% of spot.

1. One hedge, three outcomes — a 6m ATM call hedged at BS delta 0.542. A ±3%
   move makes ~$8 either way at R=1; +$37/−$21 at R=0; −$21/+$38 at R=2. Flat
   delta is 0.640 / 0.542 / 0.444. Hidden delta = −vega × σ × β ($1,000 vega,
   40 vol, β=1 → short $40,000).
2. Shadow gamma — 60d 90 put: sheet delta −16.8, gamma 2.16, predicts −27.5
   at $95; sticky strike needs −30.0, R=2 needs −35.9. Down-gamma 3.11,
   up-gamma 2.24.
3. Weighted vega — short $40k 3m, long $50k 1y: +$10k raw, −$15k root-time,
   flat at h=0.16. 3m straddle +1pt = $0.398; 1y straddle +0.5pt = $0.394.
4. Skew carry — vega-neutral 90/110 risk reversal, 3m, 100 lots: −$137/day at
   sticky strike (theta $68, gamma $68), +$135/day per unit of R, break-even
   R=2.0 when realized = ATM (1.7 at 40 realized). Vega +$1,250 at $92,
   −$1,270 at $108.
5. Sampling — φ=0.15: 16% daily is 18.0% weekly, 18.5% monthly; φ=−0.15
   weekly 14.2%. 1%/day = 16%, 5%/week = 35.5%, 22%/20 days = 78%.

Sources for the ideas: Taleb's Dynamic Hedging (shadow gamma, weighted vega),
Bergomi (the stickiness ratio and its break-even of 2), Bennett (skew theta),
Moontower (spot–vol beta in delta, sampling). All numbers recomputed here.
Still open from the same gap list: normalized skew and a chain order of
operations on screen.html, index-equivalent gamma on book.html, judgment
questions on questions.html.

## 06 · The Carry Curve  ✅ live (carry.html)

Implied dividends and the borrow term structure, from forwards lined up
across expiries. $100 stock, 4.5% rate, $0.60 a quarter, 1% borrow.

1. One number per expiry — carry(T) = r − ln(F/S)/T: 1.00% to 30 days, 4.64%
   to 60 (one dividend in a short window), 3.38% to a year. A squeeze from
   12% settling to 2% reads 10.5% at the front and 5.6% at two years.
2. Inside the roll — the dividend each pair of expiries implies, given a
   borrow. A cut to $0.30 in the fourth payment moves only the 273–365 bar;
   the 100-strike jelly roll goes $0.27 → $0.56. Read with 3% borrow instead
   of 1% and the 91–182 interval shows 10 cents, not 60.
3. A dividend surprise — halve the dividend with the stock unchanged: two-year
   ATM call +$138, put −$87, conversion −$225 at every strike ($2.30 of PV).
   500 one-year conversions lose about $58,000.

Still open from the same deep-cut list: capital and margin as the sizing
constraint, US listed market structure, dispersion weighting schemes,
variance-swap mark-to-market.

## 21.01 · The vol desk  ✅ live (vol-desk.html)

The handbook's companion chapter, kept as one page rather than split across 13,
19 and 21, because it reads as a single sitting and links back to them. Twelve
chapters, thirteen live figures. Hedge-vol results are exact averages over
Brownian bridges (shared with st-straddle.html), checked by simulation.

## 21.02 · Awkward corners  ✅ live (corners.html)

The handbook's special-products chapter. Fourteen chapters, eleven live figures.
The levered-fund formula is checked against a fund that resets step by step, the
touch probabilities against a lattice, and the Asian moment match by simulation.
The tax chapter is an outline of US rules for reading flow, not advice.

## 21.03 · Currency in the book  ✅ live (fx.html)

Requested by the owner; not in the handbook. Twelve chapters, eight live figures.
Four on currency options, then hedging a stock options book when the stock, the
payoff or the profit is foreign. Prices are checked against a second pricer that
integrates the payoff, the foreign book by marking every line at the new rate,
and the quanto forward by a two-factor integral under the dollar measure.

## 21.04 · Notes the public buys  ✅ live (notes.html)

Seven chapters, six live figures. A reverse convertible (85 strike, 30 vol) has a
fair coupon of 9.39%. The autocallable: two years, quarterly calls at 100 with 2% a
quarter, loss line 70 at the end, index vol 20, dividend 1.5%. It is worth 97.6,
lives nine months on average, ends in a loss 6% of the time and then pays 61. The
bank's vega per $100 is 0.35 at 100, 0.50 at 85 and about zero at 55. The page
works backward on a grid; verify.js carries the density forward, and also simulates.

## 21.05 · The last day  ✅ live (last-day.html)

Seven chapters, five live figures. One-day standard deviation 1%. The intraday
shares (30% first hour, 20% last), the cost of a stop and the one-sided share of
open interest are assumptions on sliders. A one-sd strangle is worth 0.167; a 10%
edge on it takes about seven years to tell from luck.

## 21.06 · The small print  ✅ live (small-print.html)

Five chapters: the exercise right in an ETF call ($125 at the 480 strike, $1.80 dividend two
days before a 30-day expiry), a conversion with 5,673 hidden shares per 1,000 when six of
eight dividends follow the stock, the exercise point of a call at a 50% fee (the hold-to-expiry
ledger turns at 112, the true one at 125, at 136 for a holder who gets half the fee), a one-year
50 put worth 0.03 to 0.45 by wing slope with a free butterfly on the flat wing, and the vol
straddle left by a variance hedge (break-even 14.5 and 27.5 for strikes of 20 and 21).

## 22 · Convertibles  ✅ live (converts.html)

Convertible arbitrage as a volatility trade. $1,000 face, 5 years, 2% coupon,
ten shares per bond, 4% risk-free; priced as bond floor + ten calls.

1. A bond with a call — at $80, 35 vol, 300bp: $1,023, floor $786, parity
   $800, 27.9% premium, delta 6.4 shares, $6.70 per vol point.
2. The vol trade — bought at 28% for $976, short 6.09 shares. Carry −$6.90
   (coupon 20, financing −48.80, short interest +24, borrow −2.40). Vol edge
   ½ΓS²(σr² − σi²) = $16.20 at 38% realized; year +$9.30; break-even 32.6%.
   At 6% borrow the break-even is 46.4%.
3. The floor is not a floor — spread fixed, −30% makes $19.90; widening 10bp
   per 1% fall loses $84.80; break-even 1.8bp per 1%.

book.html also gained chapter 08, the day's P&L by cause (mark-to-market,
greek attribution by bucket, carry, new-trade edge, fees, unexplained).

## 18.01 · Smile and vega  ✅ live (smile-vega.html)

Reading page from the handbook. Five illustrative smiles (flat, regular, index,
event, inverse) over four tenors, strikes read in standard deviations. Skew
scales with 1/√T by construction and the page says so. Regular skew at 30 days:
25-delta risk reversal −3.4. Spot −5% under local vol: ATM 30.0 → 33.1, the 100
strike → 31.5. ATM vega 0.114 at 30 days, 0.196 at 90; 25-delta keeps 80% of
ATM vega and 10-delta 44%.

## 19.01 · Greeks, as a story  ✅ live (greeks-story.html)

Reading page from the handbook. Six worked examples with made-up paths, fully
repriced each day in the page and split with that morning's greeks; the
residual is shown as "missed by the greeks". Totals: earnings straddle −$553,
short put −$1,200, gamma scalp +$108, calendar +$212, risk reversal +$10,
reversal −$6,585. verify.js checks every number each story's text quotes.

## 24 · Capital  ✅ live (capital.html)

Margin as the constraint. 30-day 95 put on a $100 stock at 30 vol: premium
$132; strategy-based requirement $1,632 (8.1%), risk-based $872 (15.2%),
95/90 spread max loss $407 (22.7%). $100,000 at 50% utilization is 57
contracts; a 5% fall with vol +5 costs $13,105, lifts the requirement from
$49,685 to $59,792, and the margin call is at −10.7% (−2.8% at 80%
utilization, −24.8% at 30%).

Built since as chapters: allocation rules (microstructure ch08), dispersion
sizing (dispersion ch06), variance-swap marking (variance ch08), surface
fitting (surface ch07).

## YR · The course  ✅ live (study.html)
252 days in twelve blocks, from `assets/study.js` (built by `mkstudy.py` from a private
folder; corrections go in its `FIX` and `US` tables and by hand in `study.js`).
`assets/course.js` is hand-written: goals, reading order, the chapter behind each day, and
the out-loud part of eight tests. State key `ov-study-v1`: `at` (next new day), `days`
(last grade, history, note), `rev` (step, due day, run of A grades), `tests`.
Schedule 1, 3, 7, 21, 60 days; C or F resets; two A grades in a row clear.
verify.js recomputes every printed answer without the engine (`PAGES["study"]`), runs a
made-up student through the schedule, and fails if a numeric answer has no claim.

## SM · The simulators  ✅ live (simulators.html)
Four seats in five chapters. Each run is a list of actions replayed through a pure function
(`run1` to `run4`) on a seeded path, so verify.js keeps the same ledger by another route.
- **Hedge** 100 straddles, 20 sessions, 5c a share: never hedging makes $96,800 on path 0 and scores 2; over 200 paths it beats a flat hedge 96 times. Best band about 1,000 shares at 5c, 2,000 at 15c.
- **Quote** 12 customers, 30% informed: 10c each side wins 118 of 200 and averages −$32; best first quote 25c.
- **Spike** limit $700,000 on a stress that grows with vol: cut the lowest cost per dollar of stress; rule at the limit scores 98, a 40% limit 62, yet 40% is best on path 0. Holding beats the rule on result in 137 of 200.
- **Roll** €10m for 12 months: 10% drift and $300,000 cash costs $30,400; no cash $47,100. Swing $909,000 unhedged, $44,000 hedged.
Scores in `ov-sims-v1`; a run finished by a rule or with the evidence shown is not saved.

## PS · Problem sheets  ✅ live (problems.html)

Twelve sheets, one per block of the course, built by `assets/problems.js` from
the templates in `assets/problem-sets.js`. Every problem draws its numbers from
a seed. Practice mode marks each part with the likely mistake, a hint and the
working (1, ½, 0); graded mode marks the whole sheet once it is handed in. From
sheet 2 on, two problems come back from earlier sheets.
