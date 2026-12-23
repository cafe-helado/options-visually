"""Build the practice spreadsheets in sheets/. Needs openpyxl.

    python3 mksheets.py            write the nine files
    python3 mksheets.py --solved D write copies with every yellow cell filled in, to test the checks

The files hold formulas and no values until something calculates them, so run each one through
LibreOffice or Excel once before committing (sheets.html claims in verify.js read the values).
The real months come from the W table in real-months.html.
"""
import datetime as dt, json, math, os, re, sys
from openpyxl import Workbook
from openpyxl.chart import ScatterChart, Reference, Series
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = os.path.dirname(os.path.abspath(__file__))
SOLVED = "--solved" in sys.argv
OUT = sys.argv[sys.argv.index("--solved") + 1] if SOLVED else os.path.join(ROOT, "sheets")
os.makedirs(OUT, exist_ok=True)

F = "Arial"
INK, GREY, BLUE = "141A1E", "5E6A70", "0000FF"
YELLOW, PALE = PatternFill("solid", fgColor="FFF6BF"), PatternFill("solid", fgColor="EEF1EE")
THIN = Side(style="thin", color="C9D0CC")


def put(ws, at, v, fmt=None, bold=False, color=INK, fill=None, wrap=False, size=11, italic=False, right=False):
    c = ws[at]
    c.value = v
    c.font = Font(name=F, size=size, bold=bold, color=color, italic=italic)
    if fmt: c.number_format = fmt
    if fill: c.fill = fill
    if isinstance(v, str) and v[:1] != "=" and at[0] != "A" and not wrap: c.alignment = Alignment(indent=1)
    if wrap or right: c.alignment = Alignment(wrap_text=wrap, vertical="top", horizontal="right" if right else None)
    return c


def head(ws, title, lines, widths):
    ws.sheet_view.showGridLines = False
    put(ws, "A1", title, bold=True, size=16)
    for i, t in enumerate(lines): put(ws, f"A{i + 2}", t, color=GREY)
    for k, w in widths.items(): ws.column_dimensions[k].width = w


def heads(ws, row, names, first="A"):
    for i, n in enumerate(names):
        c = put(ws, f"{chr(ord(first) + i)}{row}", n, bold=True, fill=PALE, wrap=True)
        c.border = Border(bottom=THIN)


def ask(ws, at, answer, fmt, note, tol):
    """a yellow cell to fill in, and beside it a check that knows the answer"""
    put(ws, at, "=" + answer if SOLVED else None, fmt, fill=YELLOW)
    put(ws, note, f'=IF(ISBLANK({at}),"",IF(ISNUMBER({at}),IF(ABS({at}-({answer}))<={tol},"Right","Not yet"),"Type a number"))', color=GREY)


def finish(wb, name):
    for ws in wb:
        ws.page_setup.orientation = "landscape"; ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 0
        ws.sheet_properties.pageSetUpPr.fitToPage = True
    wb.save(os.path.join(OUT, name))


# ─────────────────────────── 1. price an option ───────────────────────────
wb = Workbook(); ws = wb.active; ws.title = "Price it"
head(ws, "Price one option by hand", ["Fill the yellow cells with formulas, from the top. The last column says Right when the number is right.", "Blue numbers are inputs. Change them at the end and watch your formulas follow."], {"A": 34, "B": 14, "C": 62, "D": 14})
heads(ws, 5, ["Input", "Value", "What it is"])
for r, (n, v, f, t) in enumerate([("Stock", 100, "$0.00", "The price now"), ("Strike", 100, "$0.00", "The price you may buy at"), ("Days", 30, "0", "Calendar days to the last day"), ("Vol", 0.30, "0.0%", "Implied vol, a year"), ("Rate", 0.045, "0.0%", "Interest, a year, continuous")], 6):
    put(ws, f"A{r}", n); put(ws, f"B{r}", v, f, color=BLUE); put(ws, f"C{r}", t, color=GREY)
heads(ws, 12, ["Step", "Your formula", "How", "Check"])
STEPS = [
    ("Time in years", "B8/365", "0.0000", "Days divided by 365", 0.00005),
    ("Typical move, as a share", "B9*SQRT(B13)", "0.0000", "Vol times the square root of time", 0.00005),
    ("Forward price", "B6*EXP(B10*B13)", "$0.000", "Stock times EXP(rate × time)", 0.0006),
    ("How far the strike is, in typical moves", "LN(B15/B7)/B14", "0.0000", "LN(forward ÷ strike) ÷ typical move", 0.0002),
    ("d1", "B16+B14/2", "0.0000", "The distance plus half a typical move", 0.0002),
    ("d2", "B16-B14/2", "0.0000", "The distance less half a typical move", 0.0002),
    ("Delta of the call", "NORMSDIST(B17)", "0.0000", "NORMSDIST(d1)", 0.0002),
    ("Chance it ends above the strike", "NORMSDIST(B18)", "0.0000", "NORMSDIST(d2). This is the pricing chance, not a forecast", 0.0002),
    ("Value today of $1 on the last day", "EXP(-B10*B13)", "0.0000", "EXP(−rate × time)", 0.00005),
    ("Call", "B21*(B15*B19-B7*B20)", "$0.00", "Discount × (forward × delta − strike × chance)", 0.005),
    ("Put", "B22-B6+B7*B21", "$0.00", "Call − stock + strike × discount: parity", 0.005),
    ("Vega, for one vol point", "B6*SQRT(B13)*EXP(-(B17^2)/2)/SQRT(2*PI())/100", "$0.000", "Stock × √time × EXP(−(d1²)÷2) ÷ √(2π) ÷ 100. Keep those brackets", 0.0006),
    ("Straddle, in your head", "0.8*B6*B14", "$0.00", "0.8 × stock × typical move. Compare it with call plus put", 0.005),
]
for r, (n, a, f, h, tol) in enumerate(STEPS, 13):
    put(ws, f"A{r}", n); put(ws, f"C{r}", h, color=GREY); ask(ws, f"B{r}", a, f, f"D{r}", tol)
put(ws, "A27", "Steps right"); put(ws, "B27", '=COUNTIF(D13:D25,"Right")&" of 13"', bold=True, right=True)
put(ws, "A29", "When all are right: set the vol to 31% and see that the call rises by your vega. Then set the days to 7 and look at delta.", color=GREY)

ws = wb.create_sheet("The last day")
head(ws, "What it makes on the last day", ["Enter up to four legs. Quantity below zero means sold. The chart follows."], {k: 13 for k in "ABCDEFGH"})
heads(ws, 4, ["Leg", "Contracts", "Type", "Strike", "Price paid"])
for r, (q, t, k, p) in enumerate([(1, "call", 100, 3.61), (-1, "call", 105, 1.67), (None, None, None, None), (None, None, None, None)], 5):
    put(ws, f"A{r}", r - 4)
    for c, v, f in (("B", q, "0"), ("C", t, None), ("D", k, "0.00"), ("E", p, "0.00")): put(ws, f"{c}{r}", v, f, color=BLUE, fill=YELLOW)
dv = DataValidation(type="list", formula1='"call,put,stock"', allow_blank=True); ws.add_data_validation(dv); dv.add("C5:C8")
heads(ws, 11, ["Stock at the end", "Profit, dollars"])
for i in range(41):
    r = 12 + i
    put(ws, f"A{r}", 80 if i == 0 else f"=A{r - 1}+1", "0", color=BLUE if i == 0 else INK)
    leg = lambda k: f'IF($C${k}="call",MAX(A{r}-$D${k},0),IF($C${k}="put",MAX($D${k}-A{r},0),IF($C${k}="stock",A{r},0)))-$E${k}'
    put(ws, f"B{r}", "=100*(" + "+".join(f"$B${k}*({leg(k)})" for k in range(5, 9)) + ")", "#,##0;-#,##0;0")
put(ws, "D11", "Best on this grid", color=GREY); put(ws, "F11", "=MAX(B12:B52)", "#,##0;-#,##0;0", bold=True)
put(ws, "D12", "Worst on this grid", color=GREY); put(ws, "F12", "=MIN(B12:B52)", "#,##0;-#,##0;0", bold=True)
put(ws, "D13", "Contracts that are open above", color=GREY); put(ws, "G13", '=SUMIF(C5:C8,"call",B5:B8)+SUMIF(C5:C8,"stock",B5:B8)', "0", bold=True)
put(ws, "D14", "Below zero there means the loss has no end if the stock rises, whatever this grid shows.", color=GREY)
ch = ScatterChart(); ch.style = 2; ch.height, ch.width = 8.5, 17; ch.legend = None; ch.roundedCorners = False
ch.title = "Profit on the last day, dollars"; ch.title.overlay = False; ch.x_axis.delete = ch.y_axis.delete = False; ch.x_axis.scaling.min, ch.x_axis.scaling.max = 80, 120
ch.x_axis.title = "Stock"; ch.x_axis.title.overlay = False; ch.x_axis.tickLblPos = "low"
se = Series(Reference(ws, min_col=2, min_row=12, max_row=52), Reference(ws, min_col=1, min_row=12, max_row=52)); se.graphicalProperties.line.solidFill = "1F4CE8"; se.graphicalProperties.line.width = 24000; se.marker.symbol = "none"; se.smooth = False
ch.series.append(se); ws.add_chart(ch, "D16")
finish(wb, "1-price-an-option.xlsx")

# ─────────────────────────── the real months ───────────────────────────
src = open(os.path.join(ROOT, "real-months.html"), encoding="utf8").read()
W = json.loads("[" + re.search(r"const W=\[\n(.*?)\n\];", src, re.S).group(1) + "]")


def data_sheet(wb):
    ws = wb.create_sheet("Months")
    head(ws, "59 real months of the S&P 500", ["First day, the VIX at that close, and the 21 daily changes that follow, in percent.", "From public records. The source is described on the Real months page, chapter 06."], {"A": 8, "B": 12, "C": 9})
    heads(ws, 5, ["Month", "First day", "VIX"])
    for d in range(21):
        c = ws.cell(5, 4 + d, d + 1); c.font = Font(name=F, size=11, bold=True); c.fill = PALE; c.border = Border(bottom=THIN)
    for i, (day, vix, ch) in enumerate(W):
        r = 6 + i
        put(ws, f"A{r}", i + 1); put(ws, f"B{r}", day); put(ws, f"C{r}", vix, "0.00", color=BLUE)
        for d, x in enumerate(ch):
            c = ws.cell(r, 4 + d, round(x / 100, 2)); c.font = Font(name=F, size=11, color=BLUE); c.number_format = "0.00"
    ws.freeze_panes = "D6"
    return ws


# ─────────────────────────── 2. hedge a real month ───────────────────────────
wb = Workbook(); ws = wb.active; ws.title = "Hedge it"
head(ws, "Hedge a straddle through a real month", ["You own one straddle on a $100 index, bought at the VIX. At every close you trade the index so that your delta is zero.", "Fill the yellow columns with formulas. Write the first row, check it, then copy it down."], {"A": 6, "B": 11, "C": 11, "D": 11, "E": 11, "F": 13, "G": 13, "H": 13, "I": 13, "J": 13, "K": 13})
put(ws, "A5", "Month, 1 to 59"); put(ws, "D5", 49, "0", color=BLUE, fill=YELLOW)
put(ws, "E5", "=INDEX(Months!B6:B64,D5)", bold=True); put(ws, "F5", "Try 20 (August 2015) and 50 (February 2018) when you are done.", color=GREY)
put(ws, "A6", "VIX, the price"); put(ws, "D6", "=INDEX(Months!C6:C64,D5)", "0.00")
put(ws, "A7", "Strike"); put(ws, "D7", 100, "0.00")
heads(ws, 9, ["Day", "Change, %", "Index", "Straddle value", "Straddle delta", "Index you hold after hedging", "Made on the hedge today", "Made on the straddle today", "Total so far", "Check hedge", "Check total"])
ws.row_dimensions[9].height = 46
for d in range(22):
    r = 10 + d; T = f"((21-A{r})/252)"; sd = f"($D$6/100*SQRT({T}))"; d1 = f"(LN(C{r}/$D$7)/{sd}+{sd}/2)"
    put(ws, f"A{r}", d, "0")
    if d: put(ws, f"B{r}", f"=INDEX(Months!$D$6:$X$64,$D$5,A{r})", "0.00")
    put(ws, f"C{r}", 100 if not d else f"=C{r - 1}*(1+B{r}/100)", "0.00")
    if d < 21:
        put(ws, f"D{r}", f"=C{r}*(2*NORMSDIST({d1})-1)-$D$7*(2*NORMSDIST({d1}-{sd})-1)", "0.000"); put(ws, f"E{r}", f"=2*NORMSDIST({d1})-1", "0.000")
        ask(ws, f"F{r}", f"-E{r}", "0.000", f"J{r}", 0.0006)
    else: put(ws, f"D{r}", f"=ABS(C{r}-$D$7)", "0.000")
    if d:
        for c, a in (("G", f"F{r - 1}*(C{r}-C{r - 1})"), ("H", f"D{r}-D{r - 1}")): put(ws, f"{c}{r}", "=" + a if SOLVED else None, "0.000", fill=YELLOW)
        ans = f"D{r}-$D$10-SUMPRODUCT(E$10:E{r - 1},C$11:C{r}-C$10:C{r - 1})"
        ask(ws, f"I{r}", ans, "0.000", f"K{r}", 0.002)
put(ws, "E6", "F is minus the straddle’s delta. G is yesterday’s F times the change in the index.", color=GREY)
put(ws, "E7", "H is the change in D. I is the running sum of G and H.", color=GREY)
put(ws, "A33", "No interest, dividends or costs, and the vol stays at the VIX of the first day. The Real months page replays the same trade.", color=GREY)
ws.freeze_panes = "B10"
data_sheet(wb); finish(wb, "2-hedge-a-real-month.xlsx")

# ─────────────────────────── 3. price against outcome ───────────────────────────
wb = Workbook(); ws = wb.active; ws.title = "Price and outcome"
head(ws, "What options charged, and what happened", ["Fill the yellow cells. Columns D and E want one formula each, copied down all 59 rows."], {"A": 8, "B": 12, "C": 9, "D": 15, "E": 17, "F": 14, "G": 14, "H": 3, "I": 46, "J": 14, "K": 14})
heads(ws, 4, ["Month", "First day", "VIX", "What happened, vol", "Seller’s result, points", "Check vol", "Check result"]); ws.row_dimensions[4].height = 32
for i in range(59):
    r = 5 + i; m = 6 + i
    put(ws, f"A{r}", i + 1); put(ws, f"B{r}", f"=Months!B{m}"); put(ws, f"C{r}", f"=Months!C{m}", "0.00")
    rv = f"SQRT(12*SUMPRODUCT(LN(1+Months!D{m}:X{m}/100)^2))*100"
    ask(ws, f"D{r}", rv, "0.0", f"F{r}", 0.06); ask(ws, f"E{r}", f"(C{r}^2-({rv})^2)/(2*C{r})", "0.0", f"G{r}", 0.06)
heads(ws, 4, ["Then answer", "Your formula", "Check"], "I")
for r, (q, a, f, chk) in enumerate([
    ("Months the seller won", 'COUNTIF(E5:E63,">0")', "0", 48), ("Average result, points", "AVERAGE(E5:E63)", "0.00", 2.00), ("Average win", 'SUMIF(E5:E63,">0")/COUNTIF(E5:E63,">0")', "0.00", 4.21),
    ("Average loss", 'SUMIF(E5:E63,"<0")/COUNTIF(E5:E63,"<0")', "0.00", -7.66), ("Worst month", "MIN(E5:E63)", "0.0", -27.8), ("The three worst together", "SMALL(E5:E63,1)+SMALL(E5:E63,2)+SMALL(E5:E63,3)", "0.0", -54.5),
    ("Dollars a point if the worst may cost $1,000", "-1000/MIN(E5:E63)", "0", 36)], 5):
    put(ws, f"I{r}", q, wrap=True); ask(ws, f"J{r}", a, f, f"K{r}", {"0": 0.5, "0.0": 0.06, "0.00": 0.006}[f])
    ws[f"K{r}"].value = ws[f"K{r}"].value.replace(f"({a})", f"({chk})")
for r, t in enumerate(["Outcome: SQRT(12*SUMPRODUCT(LN(1+range/100)^2))*100 on the 21 changes in the Months tab.", "There are 12 months of 21 days in 252 trading days, and that is where the 12 comes from.", "Result: (price² − outcome²) ÷ (2 × price).", "The last answer is the size at which a month like August 2015 costs you $1,000. A worse month will come."], 14): put(ws, f"I{2 * r - 14}", t, color=GREY, wrap=True); ws.merge_cells(f"I{2 * r - 14}:K{2 * r - 13}")
ws.freeze_panes = "A5"; data_sheet(wb); finish(wb, "3-price-and-outcome.xlsx")

# ─────────────────────────── 4. size a trade and keep the record ───────────────────────────
wb = Workbook(); ws = wb.active; ws.title = "Size it"
head(ws, "Size a trade before you place it", ["Blue numbers are yours to change. Fill the yellow cells with formulas."], {"A": 44, "B": 14, "C": 58, "D": 14})
heads(ws, 4, ["Input", "Value", "What it is"])
for r, (n, v, f, t) in enumerate([("Account", 25000, "$#,##0", "What you trade with"), ("Risk on one trade", 0.02, "0.0%", "The share you accept to lose if it goes as badly as it can"), ("Credit for one iron condor", 1.10, "$0.00", "What you receive a share"), ("Width of each spread", 5, "$0.00", "Distance between the strikes"), ("Bid-ask cost a leg, a share", 0.02, "$0.00", "Half the spread, paid on each of the four legs"), ("Chance it ends at the full loss", 0.18, "0%", "Your guess"), ("Chance it ends at the full win", 0.64, "0%", "Your guess"), ("Average result in between, a share", 0, "$0.00", "Your guess for the rest")], 5):
    put(ws, f"A{r}", n); put(ws, f"B{r}", v, f, color=BLUE); put(ws, f"C{r}", t, color=GREY)
heads(ws, 14, ["Work out", "Your formula", "How", "Check"])
for r, (n, a, f, h, tol) in enumerate([
    ("Cost to get in, one contract", "4*B9*100", "$0.00", "Four legs × the cost of a leg × 100 shares", 0.005), ("Most you can make, one contract", "B7*100-B15", "$0.00", "Credit × 100, less the cost", 0.005),
    ("Most you can lose, one contract", "(B8-B7)*100+B15", "$0.00", "(Width − credit) × 100, plus the cost", 0.005), ("Dollars you accept to lose", "B5*B6", "$#,##0", "Account × risk", 0.5),
    ("Contracts", "INT(B18/B17)", "0", "Round down with INT. Zero is an answer", 0.001), ("Average result, one contract", "B11*B16-B10*B17+(1-B10-B11)*B12*100", "$0.00;-$0.00", "Chance × result, over the three endings", 0.005),
    ("Chance of a win you need to break even", "(B10*B17-(1-B10-B11)*B12*100)/B16", "0.0%", "Solve the line above for the chance of the full win", 0.0006), ("Full losses in a row to lose 20% of the account", "0.2*B5/(B19*B17)", "0.0", "0.2 × account ÷ (contracts × loss)", 0.06)], 15):
    put(ws, f"A{r}", n); put(ws, f"C{r}", h, color=GREY); ask(ws, f"B{r}", a, f, f"D{r}", tol)
put(ws, "A24", "The average result here is a small loss with chances that look good. Find the credit that turns it positive, by trying.", color=GREY)

ws = wb.create_sheet("Record")
head(ws, "The record", ["One row a trade. Fill the yellow columns by hand; the others compute. Rows 7 and 8 are examples, so type over them.", "Net result is after costs. Planned loss is the most you accepted to lose, written down before the trade."], {"A": 13, "B": 22, "C": 16, "D": 13, "E": 13, "F": 13, "G": 12, "H": 14, "I": 34, "J": 3, "K": 34, "L": 14})
heads(ws, 6, ["Opened", "Trade", "Theme", "Planned loss, $", "Net result, $", "Closed", "Result ÷ planned loss", "Account change so far", "One line: what I would do again, or not"]); ws.row_dimensions[6].height = 46
ex = [(dt.date(2026, 1, 5), "Index condor, 45 days", "premium", 412, 84, dt.date(2026, 1, 26), "Closed at half the credit, as planned"), (dt.date(2026, 1, 12), "Stock put spread", "hedge", 190, -190, dt.date(2026, 2, 20), "Right size. The stock never fell")]
for i in range(60):
    r = 7 + i; e = ex[i] if i < 2 else (None,) * 7
    for c, v, f in (("A", e[0], "yyyy-mm-dd"), ("B", e[1], None), ("C", e[2], None), ("D", e[3], "#,##0"), ("E", e[4], "#,##0;-#,##0;0"), ("F", e[5], "yyyy-mm-dd"), ("I", e[6], None)): put(ws, f"{c}{r}", v, f, fill=YELLOW, color=BLUE)
    put(ws, f"G{r}", f'=IF(AND(ISNUMBER(D{r}),ISNUMBER(E{r}),N(D{r})>0),E{r}/D{r},"")', "0.00;-0.00;0.00"); put(ws, f"H{r}", f'=IF(ISNUMBER(E{r}),SUM(E$7:E{r}),"")', "#,##0;-#,##0;0")
dv = DataValidation(type="list", formula1='"event,premium,skew,term,cheap,hedge,other"', allow_blank=True); ws.add_data_validation(dv); dv.add("C7:C66")
heads(ws, 6, ["What the record says", "Value"], "K")
for r, (n, a, f) in enumerate([("Trades closed", "COUNT(E7:E66)", "0"), ("Won", 'COUNTIF(E7:E66,">0")', "0"), ("Average win, $", 'IF(L8=0,0,SUMIF(E7:E66,">0")/L8)', "#,##0"), ("Average loss, $", 'IF(COUNTIF(E7:E66,"<0")=0,0,SUMIF(E7:E66,"<0")/COUNTIF(E7:E66,"<0"))', "#,##0;-#,##0;0"),
    ("Net, $", "SUM(E7:E66)", "#,##0;-#,##0;0"), ("Average result ÷ planned loss", "IF(COUNT(G7:G66)=0,0,AVERAGE(G7:G66))", "0.00;-0.00;0.00"), ("Spread of that number", "IF(COUNT(G7:G66)<2,0,STDEV(G7:G66))", "0.00"),
    ("Chance that luck alone did as well", 'IF(L13=0,"needs two trades",1-NORMSDIST(L12/(L13/SQRT(L7))))', "0%"), ("Losses larger than planned", "SUMPRODUCT((E7:E66<0)*(-E7:E66>D7:D66*1.001))", "0"), ("Biggest planned loss, $", "MAX(D7:D66)", "#,##0")], 7):
    put(ws, f"K{r}", n); put(ws, f"L{r}", "=" + a, f, bold=True, right=True)
put(ws, "K18", "The chance is a rough guide below 30 trades. A trade that wins often and loses big needs many more.", color=GREY, wrap=True); ws.merge_cells("K18:L20")
ws.freeze_panes = "C7"; finish(wb, "4-size-and-record.xlsx")
# ─────────────────────────── 5. explain a book, day by day ───────────────────────────
src = open(os.path.join(ROOT, "practice.html"), encoding="utf8").read()
MD = json.loads("[" + re.search(r"const M=\[\n(.*?)\n?\];", src, re.S).group(1) + "]")
wb = Workbook(); ws = wb.active; ws.title = "Explain it"
head(ws, "Where did the money come from?", ["A small book held through a real month. The value and the greeks are given. You split each day’s result into its causes.", "Fill the yellow columns with formulas. Write the first row, check it, then copy it down."],
     {"A": 8, "B": 12, "C": 10, "D": 11, "E": 12, "F": 11, "G": 11, "H": 11, "I": 12, "J": 12, "K": 12, "L": 12, "M": 12, "N": 14, "O": 11, "P": 11, "Q": 3, "R": 68, "S": 13, "T": 11})
put(ws, "A5", "Month, 1 to 59"); put(ws, "D5", 49, "0", color=BLUE, fill=YELLOW); put(ws, "E5", '=INDEX(Changes!B6:B64,D5)', bold=True); put(ws, "G5", "Try 20 (August 2015) and 50 (February 2018) when you are done.", color=GREY)
heads(ws, 7, ["Leg", "Contracts", "Type", "Strike"])
for r, (q, t, k) in enumerate([(-2, "put", 97), (2, "put", 93), (-2, "call", 103), (2, "call", 107)], 8):
    put(ws, f"A{r}", r - 7); put(ws, f"B{r}", q, "0", color=BLUE); put(ws, f"C{r}", t, color=BLUE); put(ws, f"D{r}", k, "0", color=BLUE)
put(ws, "A12", "Shares held"); put(ws, "B12", None); put(ws, "D12", 0, "0", color=BLUE)
dv = DataValidation(type="list", formula1='"call,put"', allow_blank=False); ws.add_data_validation(dv); dv.add("C8:C11")
for r, t in enumerate(["Delta: yesterday’s delta × the change in the index.", "Gamma: half × yesterday’s gamma × the change in the index, squared.", "Time: yesterday’s time figure × the calendar days that passed.", "Vol: yesterday’s vega × the change in vol, in points.", "Unexplained: the change in the book’s value less those four."], 8): put(ws, f"F{r}", t, color=GREY)
heads(ws, 14, ["Close", "Calendar day", "Index", "Vol", "Value, $", "Delta, shares", "Gamma, shares", "Time, $ a day", "Vega, $ a point", "From delta", "From gamma", "From time", "From vol", "Unexplained", "Check causes", "Check rest"]); ws.row_dimensions[14].height = 46
for d in range(22):
    r = 15 + d; g = 5 + d
    put(ws, f"A{r}", d, "0"); put(ws, f"B{r}", 0 if not d else f"=INDEX(Days!$C$6:$W$64,$D$5,A{r})", "0"); put(ws, f"C{r}", 100 if not d else f"=C{r - 1}*(1+INDEX(Changes!$D$6:$X$64,$D$5,A{r})/100)", "0.00")
    put(ws, f"D{r}", f"=INDEX(Vix!$C$6:$X$64,$D$5,A{r}+1)", "0.00")
    for c, k in zip("EFGHI", range(5)):
        cols = [chr(ord("E") + 5 * j + k) if 5 * j + k < 22 else "A" + chr(ord("A") + 5 * j + k - 22) for j in range(4)]
        put(ws, f"{c}{r}", "=" + "+".join(f"100*$B${8 + j}*Legs!{cols[j]}{g}" for j in range(4)) + (f"+$D$12*C{r}" if k == 0 else "+$D$12" if k == 1 else ""), "#,##0;-#,##0;0" if k == 0 else "0.0")
    if d:
        p = r - 1; an = [f"F{p}*(C{r}-C{p})", f"0.5*G{p}*(C{r}-C{p})^2", f"H{p}*(B{r}-B{p})", f"I{p}*(D{r}-D{p})"]
        for c, a in zip("JKLM", an): put(ws, f"{c}{r}", "=" + a if SOLVED else None, "0.0", fill=YELLOW)
        rest = f"E{r}-E{p}-" + "-".join(an); put(ws, f"N{r}", "=" + rest if SOLVED else None, "0.0", fill=YELLOW)
        put(ws, f"O{r}", f'=IF(COUNT(J{r}:M{r})<4,"",IF(ABS(J{r}-({an[0]}))+ABS(K{r}-({an[1]}))+ABS(L{r}-({an[2]}))+ABS(M{r}-({an[3]}))<=0.2,"Right","Not yet"))', color=GREY)
        put(ws, f"P{r}", f'=IF(ISBLANK(N{r}),"",IF(ISNUMBER(N{r}),IF(ABS(N{r}-({rest}))<=0.06,"Right","Not yet"),"Type a number"))', color=GREY)
heads(ws, 14, ["Then answer", "Your formula", "Check"], "R")
sp = lambda a, b, c: f"SUMPRODUCT({a}15:{a}35,{b}16:{b}36-{b}15:{b}35){c}"
D, G, H, V = sp("F", "C", ""), "SUMPRODUCT(0.5*G15:G35*(C16:C36-C15:C35)^2)", sp("H", "B", ""), sp("I", "D", "")
for r, (q, a, chk, f, tol) in enumerate([
    ("Made by delta over the month, $", "SUM(J16:J36)", D, "0.0", .3), ("Made by gamma", "SUM(K16:K36)", G, "0.0", .3), ("Made by time", "SUM(L16:L36)", H, "0.0", .3), ("Made by vol", "SUM(M16:M36)", V, "0.0", .3),
    ("Left unexplained", "SUM(N16:N36)", f"E36-E15-({D})-({G})-({H})-({V})", "0.0", .3), ("The month, $: the change in value from close 0 to close 21", "E36-E15", "E36-E15", "0.0", .06),
    ("The worst day, $", "SUMPRODUCT(MIN(E16:E36-E15:E35))", "SUMPRODUCT(MIN(E16:E36-E15:E35))", "0.0", .06),
    ("The month without that day", "S20-S21", "E36-E15-SUMPRODUCT(MIN(E16:E36-E15:E35))", "0.0", .3),
    ("About what you would have made with the delta hedged at every close", "S20-S15", f"E36-E15-({D})", "0.0", .3)], 15):
    put(ws, f"R{r}", q, wrap=True); put(ws, f"S{r}", "=" + a if SOLVED else None, f, fill=YELLOW)
    put(ws, f"T{r}", f'=IF(ISBLANK(S{r}),"",IF(ISNUMBER(S{r}),IF(ABS(S{r}-({chk}))<={tol},"Right","Not yet"),"Type a number"))', color=GREY)
put(ws, "R25", "Right so far"); put(ws, "S25", '=COUNTIF(O16:P36,"Right")+COUNTIF(T15:T23,"Right")&" of 51"', bold=True, right=True)
put(ws, "R27", "For the worst day: the daily change is the difference of two cells in column E. Add a helper column anywhere to the right, then take its MIN.", color=GREY, wrap=True); ws.merge_cells("R27:T29")
put(ws, "A38", "Every option starts with 45 days, is priced at that close’s VIX whatever its strike, and pays 4.5% interest. No dividends and no costs.", color=GREY)
ws.freeze_panes = "B15"

lg = wb.create_sheet("Legs")
head(lg, "One contract share of each leg, at every close", ["Given, so that you can look inside. Nothing to fill in here."], {"A": 7, "B": 9, "C": 9, "D": 9})
put(lg, "A3", "Leg 1 is in columns E to I, leg 2 in J to N, leg 3 in O to S, leg 4 in T to X. For each: value, delta, gamma, time a day, vega a point.", color=GREY)
heads(lg, 4, ["Close", "Years left", "Vol", "Discount"])
name = lambda i: chr(ord("A") + i) if i < 26 else "A" + chr(ord("A") + i - 26)
for j in range(4):
    for k, t in enumerate(["Value", "Delta", "Gamma", "Time", "Vega"]):
        c = lg.cell(4, 5 + 5 * j + k, f"{t} {j + 1}"); c.font = Font(name=F, size=11, bold=True); c.fill = PALE; c.border = Border(bottom=THIN)
for d in range(22):
    r = 5 + d; m = 15 + d; X = "'Explain it'!"
    put(lg, f"A{r}", d, "0"); put(lg, f"B{r}", f"=(45-{X}B{m})/365", "0.0000"); put(lg, f"C{r}", f"={X}D{m}/100", "0.0000"); put(lg, f"D{r}", f"=EXP(-0.045*B{r})", "0.0000")
    for j in range(4):
        S, K, sd = f"{X}$C{m}", f"{X}$D${8 + j}", f"($C{r}*SQRT($B{r}))"; d1 = f"((LN({S}/{K})+0.045*$B{r})/{sd}+{sd}/2)"; ph = f'IF({X}$C${8 + j}="put",1,0)'; n1 = f"(EXP(-({d1}^2)/2)/SQRT(2*PI()))"
        c = [name(4 + 5 * j + k) for k in range(5)]
        for k, (a, f) in enumerate([(f"{S}*({c[1]}{r})-{K}*$D{r}*(NORMSDIST({d1}-{sd})-{ph})", "0.0000"), (f"NORMSDIST({d1})-{ph}", "0.0000"), (f"{n1}/({S}*{sd})", "0.0000"),
                                    (f"(-{S}*{n1}*$C{r}/(2*SQRT($B{r}))-0.045*{K}*$D{r}*(NORMSDIST({d1}-{sd})-{ph}))/365", "0.0000"), (f"{S}*{n1}*SQRT($B{r})/100", "0.0000")]): put(lg, f"{c[k]}{r}", "=" + a, f)
lg.freeze_panes = "B5"
data_sheet(wb); wb["Months"].title = "Changes"
for ttl, name1, k, first in (("Vix", "The VIX at each close, day 0 to day 21", 2, 0), ("Days", "Calendar days since the first close, day 1 to day 21", 1, 1)):
    w2 = wb.create_sheet(ttl); head(w2, name1, ["The same 59 months, from the same public records."], {"A": 8, "B": 12}); heads(w2, 5, ["Month", "First day"])
    for i, m in enumerate(MD):
        put(w2, f"A{6 + i}", i + 1); put(w2, f"B{6 + i}", m[0])
        for d, x in enumerate(m[k]):
            c = w2.cell(6 + i, 3 + d, x / 100 if k == 2 else x); c.font = Font(name=F, size=11, color=BLUE); c.number_format = "0.00" if k == 2 else "0"
            if not i: h = w2.cell(5, 3 + d, d + first); h.font = Font(name=F, size=11, bold=True); h.fill = PALE
    w2.freeze_panes = "C6"
finish(wb, "5-explain-a-book.xlsx")
# ─────────────────────────── 6. your open book ───────────────────────────
from statistics import NormalDist
def bsp(S, K, d, v, call):
    sd = v / 100 * (d / 365) ** 0.5; N = NormalDist().cdf; d1 = (math.log(S / K) + 0.045 * d / 365) / sd + sd / 2; c = S * N(d1) - K * math.exp(-0.045 * d / 365) * N(d1 - sd)
    return c if call else c - S + K * math.exp(-0.045 * d / 365)
wb = Workbook(); ws = wb.active; ws.title = "Book"; NT, NL = 20, 60
head(ws, "Your open book", ["Type in the yellow cells of all three tabs. Everything else computes. The trades you see are made up, so type over them.",
     "Each evening: today’s date here, then the stock and the vol change on the Trades tab. Two minutes for each trade."], {"A": 50, "B": 14, "C": 16, "D": 14, "E": 14, "F": 14, "G": 16, "H": 16})
heads(ws, 5, ["Set once", "Value"])
for r, (n, v, f) in enumerate([("Today", dt.date(2026, 1, 20), "yyyy-mm-dd"), ("Account", 100000, "$#,##0"), ("Most one trade may lose, share of the account", 0.01, "0.0%"), ("Most a bad day may cost, share of the account", 0.08, "0.0%"), ("Interest rate", 0.045, "0.0%")], 6):
    put(ws, f"A{r}", n); put(ws, f"B{r}", v, f, color=BLUE, fill=YELLOW)
put(ws, "C6", "Or type =TODAY()", color=GREY)
heads(ws, 13, ["Theme", "Trades", "Result now, $", "Time, $ a day", "Vega, $ a point", "Move of 1%, $", "Bad day, $", "Opposite day, $"]); ws.row_dimensions[13].height = 34
THEMES = ["event", "premium", "skew", "term", "cheap", "hedge", "other"]
rng = lambda c: f"Trades!${c}$7:${c}${6 + NT}"
for r, t in enumerate(THEMES, 14):
    put(ws, f"A{r}", t); put(ws, f"B{r}", f'=COUNTIF({rng("C")},A{r})', "0")
    for c, src in zip("CDEFGH", "JMNKOP"): put(ws, f"{c}{r}", f'=SUMIF({rng("C")},$A{r},{rng(src)})', "#,##0;-#,##0;0")
put(ws, "A21", "The whole book", bold=True)
for c in "BCDEFGH": put(ws, f"{c}21", f"=SUM({c}14:{c}20)", "#,##0;-#,##0;0", bold=True); ws[f"{c}21"].border = Border(top=THIN)
heads(ws, 24, ["Before you go home", "Now", "Limit", "Verdict"])
for r, (n, a, l, f) in enumerate([("What the worse of the two days would cost, $", "MAX(0,-MIN(G21,H21))", "B7*B9", "#,##0"), ("Largest loss you planned for on one trade, $", f'MAX({rng("H")})', "B7*B8", "#,##0"),
                                  ("Trades past the loss you planned for", f'COUNTIF({rng("Q")},"past the plan")', "0", "0"), ("Trades with an option that ends within 7 days", f'COUNTIF({rng("R")},"<=7")', "0", "0")], 25):
    put(ws, f"A{r}", n); put(ws, f"B{r}", "=" + a, f, right=True); put(ws, f"C{r}", "=" + l, f, right=True); put(ws, f"D{r}", f'=IF(B{r}<=C{r},"fine","look at it")', bold=True)
put(ws, "A30", "Bad day: every stock 10% lower, every vol 10 points higher. Opposite day: 10% higher, 3 points lower. A stock can do worse than either.", color=GREY)
put(ws, "A31", "Move of 1%: what the book makes if every stock rises 1%, from delta alone. Vega: what it makes if every vol rises one point.", color=GREY)

tr = wb.create_sheet("Trades")
head(tr, "One row a trade", ["When you close one, copy its result to the Record tab of workbook 4 and clear the row here and its legs.", "Vol change: how many points the trade’s options have moved since you opened it. Read the vol of one of them on your screen."],
     {"A": 7, "B": 20, "C": 11, "D": 12, "E": 11, "F": 11, "G": 11, "H": 12, "I": 34, "J": 11, "K": 11, "L": 12, "M": 11, "N": 11, "O": 11, "P": 11, "Q": 16, "R": 11})
heads(tr, 6, ["No.", "Name", "Theme", "Opened", "Stock when opened", "Stock now", "Vol change, points", "Most I accept to lose, $", "When I get out", "Result now, $", "Move of 1%, $", "Extra from a 1% move, $", "Time, $ a day", "Vega, $ a point", "Bad day, $", "Opposite day, $", "Against the plan", "Next expiry, days"]); tr.row_dimensions[6].height = 50
o1, o2, o3 = dt.date(2026, 1, 5), dt.date(2026, 1, 12), dt.date(2026, 1, 14)
exT = [(1, "Index fund condor", "premium", o1, 600, 588, 2.5, 560, "Half the credit, or 21 days left"), (2, "Chip maker calendar", "term", o2, 180, 184, -1, 350, "At the near expiry, or a move of 8%"), (3, "Retailer puts", "hedge", o3, 52, 50.5, 3, 370, "When the reason is gone")]
A2, B2 = dt.date(2026, 2, 20), dt.date(2026, 3, 20)
exL = [(1, 1, "put", 550, A2, 21), (1, -1, "put", 557, A2, 20), (1, -1, "call", 633, A2, 14), (1, 1, "call", 640, A2, 13.5), (2, -1, "call", 180, dt.date(2026, 2, 13), 38), (2, 1, "call", 180, B2, 36), (3, 2, "put", 50, B2, 33)]
S0 = {t[0]: (t[4], t[3]) for t in exT}
for i in range(NT):
    r = 7 + i; e = exT[i] if i < len(exT) else (None,) * 9
    for c, v, f in zip("ABCDEFGHI", e, ("0", None, None, "yyyy-mm-dd", "0.00", "0.00", "0.0;-0.0;0.0", "#,##0", None)): put(tr, f"{c}{r}", v, f, fill=YELLOW, color=BLUE)
    s = lambda c: f"SUMIF(Legs!$A$7:$A${6 + NL},$A{r},Legs!${c}$7:${c}${6 + NL})"
    for c, a, f in [("J", s("M"), 0), ("K", s("N") + f"*F{r}/100", 0), ("L", f"0.5*{s('O')}*(F{r}/100)^2", 1), ("M", s("P"), 1), ("N", s("Q"), 1), ("O", s("S"), 0), ("P", s("U"), 0)]:
        put(tr, f"{c}{r}", f'=IF($A{r}="","",{a})', "#,##0;-#,##0;0" if not f else "#,##0.0;-#,##0.0;0.0")
    put(tr, f"Q{r}", f'=IF(OR(A{r}="",N(H{r})<=0),"",IF(J{r}<-H{r},"past the plan",IF(J{r}<=-H{r}/2,"half of it is gone","inside")))')
    put(tr, f"R{r}", f'=IF($A{r}="","",IF(COUNTIFS(Legs!$A$7:$A${6 + NL},$A{r},Legs!$C$7:$C${6 + NL},"<>stock")=0,"none",SUMPRODUCT(MIN((Legs!$A$7:$A${6 + NL}<>$A{r})*100000+(Legs!$C$7:$C${6 + NL}="stock")*100000+Legs!$V$7:$V${6 + NL}))))', "0", right=True)
dv = DataValidation(type="list", formula1='"' + ",".join(THEMES) + '"', allow_blank=True); tr.add_data_validation(dv); dv.add(f"C7:C{6 + NT}"); tr.freeze_panes = "C7"

lg = wb.create_sheet("Legs")
head(lg, "One row an option, or a stock position", ["Contracts: minus if you sold. For stock write the shares, choose stock as the type, and leave strike, date and vol empty.", "Paid is the price a share you really got, as a positive number. The rest is computed with Black–Scholes and no dividends."],
     {"A": 8, "B": 11, "C": 9, "D": 10, "E": 12, "F": 11, "G": 10, "H": 10, "I": 9, "J": 9, "K": 9, "L": 11, "M": 11, "N": 11, "O": 11, "P": 11, "Q": 11, "R": 12, "S": 11, "T": 12, "U": 11, "V": 9})
heads(lg, 6, ["Trade no.", "Contracts, or shares", "Type", "Strike", "Expires", "Vol when opened", "Paid", "Stock now", "Days left", "Vol now", "d1", "Worth a share", "Result, $", "Delta, shares", "Gamma, shares", "Time, $ a day", "Vega, $ a point", "Worth on the bad day", "Change, $", "Worth on the opposite day", "Change, $", "Days, for sorting"]); lg.row_dimensions[6].height = 50
for i in range(NL):
    r = 7 + i; e = None
    if i < len(exL):
        n, q, t, K, x, v = exL[i]; S, o = S0[n]; mid = bsp(S, K, (x - o).days, v, t == "call"); e = (n, q, t, K, x, v, round(mid + (0.05 if q > 0 else -0.05), 2))
    for c, v, f in zip("ABCDEFG", e or (None,) * 7, ("0", "0;-0", None, "0.00", "yyyy-mm-dd", "0.0", "0.00")): put(lg, f"{c}{r}", v, f, fill=YELLOW, color=BLUE)
    look = lambda c: f"INDEX(Trades!${c}$7:${c}${6 + NT},MATCH($A{r},Trades!$A$7:$A${6 + NT},0))"
    st, ph, R = f'$C{r}="stock"', f'IF($C{r}="put",1,0)', "Book!$B$10"
    def worth(S, V):
        sd = f"({V}/100*SQRT($I{r}/365))"; d1 = f"((LN({S}/$D{r})+{R}*$I{r}/365)/{sd}+{sd}/2)"
        return f'IF({st},{S},IF($I{r}<=0,MAX(0,IF($C{r}="put",-1,1)*({S}-$D{r})),{S}*(NORMSDIST({d1})-{ph})-$D{r}*EXP(-{R}*$I{r}/365)*(NORMSDIST({d1}-{sd})-{ph})))'
    m, sd = f'(IF({st},1,100)*$B{r})', f"($J{r}/100*SQRT($I{r}/365))"; nd = f"(EXP(-($K{r}^2)/2)/SQRT(2*PI()))"; dead = f"OR({st},$I{r}<=0)"
    put(lg, f"H{r}", f'=IF($A{r}="","",IF(ISNA(MATCH($A{r},Trades!$A$7:$A${6 + NT},0)),"no such trade",IF(COUNT($B{r},$G{r})+IF({st},3,COUNT($D{r}:$F{r}))<5,"row not finished",IF(N({look("F")})<=0,"no stock price",{look("F")}))))', "0.00", right=True)
    for c, a, f in [("I", f"IF({st},0,MAX(0,$E{r}-Book!$B$6))", "0"), ("J", f"IF({st},0,MAX(1,$F{r}+{look('G')}))", "0.0"), ("K", f"IF({dead},0,(LN($H{r}/$D{r})+{R}*$I{r}/365)/{sd}+{sd}/2)", "0.00;-0.00;0.00"), ("L", worth(f"$H{r}", f"$J{r}"), "0.00"),
                    ("M", f"{m}*(L{r}-G{r})", "#,##0;-#,##0;0"), ("N", f'{m}*IF({st},1,IF($I{r}<=0,IF({ph}=1,-($H{r}<$D{r}),1*($H{r}>$D{r})),NORMSDIST($K{r})-{ph}))', "#,##0.0;-#,##0.0;0.0"), ("O", f"{m}*IF({dead},0,{nd}/($H{r}*{sd}))", "0.00;-0.00;0.00"),
                    ("P", f"{m}*IF({dead},0,(-$H{r}*{nd}*$J{r}/100/(2*SQRT($I{r}/365))-{R}*$D{r}*EXP(-{R}*$I{r}/365)*(NORMSDIST($K{r}-{sd})-{ph}))/365)", "#,##0.0;-#,##0.0;0.0"), ("Q", f"{m}*IF({dead},0,$H{r}*{nd}*SQRT($I{r}/365)/100)", "#,##0.0;-#,##0.0;0.0"),
                    ("R", worth(f"($H{r}*0.9)", f"($J{r}+10)"), "0.00"), ("S", f"{m}*(R{r}-L{r})", "#,##0;-#,##0;0"), ("T", worth(f"($H{r}*1.1)", f"MAX(1,$J{r}-3)"), "0.00"), ("U", f"{m}*(T{r}-L{r})", "#,##0;-#,##0;0")]: put(lg, f"{c}{r}", f'=IF(ISNUMBER($H{r}),{a},"")', f)
    put(lg, f"V{r}", f'=IF(ISNUMBER(I{r}),I{r},100000)', "0", color=GREY)
lg.column_dimensions["V"].hidden = True
dv = DataValidation(type="list", formula1='"call,put,stock"', allow_blank=True); lg.add_data_validation(dv); dv.add(f"C7:C{6 + NL}"); lg.freeze_panes = "E7"

dy = wb.create_sheet("Diary")
head(dy, "One line a day", ["Copy the whole book’s result from the Book tab by typing it. Write the reason before you look up the news.", "A formula would change yesterday’s line when today’s prices go in, so this tab takes typed numbers only."], {"A": 13, "B": 16, "C": 16, "D": 60})
heads(dy, 6, ["Date", "Whole book, $", "Change, $", "What moved it, in one line"])
exD = [(dt.date(2026, 1, 16), -60, "Quiet. Time paid"), (dt.date(2026, 1, 20), None, None)]
for i in range(130):
    r = 7 + i; e = exD[i] if i < 1 else (None,) * 3
    for c, v, f in (("A", e[0], "yyyy-mm-dd"), ("B", e[1], "#,##0;-#,##0;0"), ("D", e[2], None)): put(dy, f"{c}{r}", v, f, fill=YELLOW, color=BLUE)
    if i: put(dy, f"C{r}", f'=IF(AND(ISNUMBER(B{r}),ISNUMBER(B{r - 1})),B{r}-B{r - 1},"")', "#,##0;-#,##0;0")
dy.freeze_panes = "A7"
finish(wb, "6-your-open-book.xlsx")

# ─────────────────────────── 7. read a chain ───────────────────────────
wb = Workbook(); ws = wb.active; ws.title = "Chain"; N7, T0 = 25, 13; T1 = T0 + N7 - 1; col = lambda c, s="": f"{s}${c}${T0}:${c}${T1}"
head(ws, "Read a chain", ["Type one expiry from your broker’s screen into the yellow cells: strike, bid and ask of the call, bid and ask of the put. Leave spare rows empty.",
     "The numbers you see are Screen 1 of the page “From the screen to a ticket”, with its old quote still in."], {"A": 25, **{c: 11 for c in "BCDEFGHIJKLM"}, "K": 20})
heads(ws, 4, ["Set once", "Value"])
for r, (n, v, f) in enumerate([("Stock", 99.03, "0.00"), ("Days left", 31, "0"), ("Interest rate", 0.045, "0.0%"), ("Account, $", 80000, "#,##0"), ("Risk on one trade", 0.01, "0.0%")], 5):
    put(ws, f"A{r}", n); put(ws, f"B{r}", v, f, color=BLUE, fill=YELLOW)
put(ws, "D4", "What the options say", bold=True)
for r, (n, a, f) in enumerate([("Forward: the middle one of all rows", f"MEDIAN({col('I')})", "0.00"), ("Forward with interest and no dividend", "B5*EXP(B7*B6/365)", "0.00"), ("Dividend the options expect", "H6-H5", "0.00;-0.00;0.00"), ("Rows to look at", f'COUNTIF({col("K")},"look*")', "0")], 5):
    put(ws, f"D{r}", n); put(ws, f"H{r}", "=" + a, f, bold=True)
heads(ws, 12, ["Strike", "Call bid", "Call ask", "Put bid", "Put ask", "Call, middle", "Put, middle", "Call less put", "Forward from this row", "Off the middle one", "Check", "Call vol, %", "Put vol, %"]); ws.row_dimensions[12].height = 48
SCREEN1 = [(80, 18.35, 18.85, 0, 0.15), (85, 13.6, 14.05, 0.2, 0.35), (90, 9.25, 9.55, 0.75, 0.9), (95, 9.25, 9.5, 2, 2.15), (100, 2.8, 2.95, 4.15, 4.35), (105, 1.15, 1.25, 7.45, 7.7), (110, 0.35, 0.45, 11.55, 11.95), (115, 0.05, 0.15, 16.2, 16.65)]
wk = wb.create_sheet("Working"); head(wk, "How the vols are found", ["There is no formula for the vol of a price, so each row starts with a guess and corrects it ten times (Newton’s method). Nothing to type here.",
     "A put is first turned into the call at the same strike, with the forward from the Chain tab. Calls are above, puts below."], {"A": 12, "B": 14, **{c: 9 for c in "CDEFGHIJKLM"}})
for i in range(N7):
    r = T0 + i; e = SCREEN1[i] if i < len(SCREEN1) else (None,) * 5
    for c, v in zip("ABCDE", e): put(ws, f"{c}{r}", v, "0.00" if c != "A" else "0.0#", fill=YELLOW, color=BLUE)
    full = f"COUNT($A{r}:$E{r})=5"
    for c, a, f in [("F", f"(B{r}+C{r})/2", "0.000"), ("G", f"(D{r}+E{r})/2", "0.000"), ("H", f"F{r}-G{r}", "0.000;-0.000;0.000"), ("I", f"A{r}+H{r}*EXP($B$7*$B$6/365)", "0.00"), ("J", f"I{r}-$H$5", "0.00;-0.00;0.00")]:
        put(ws, f"{c}{r}", f'=IF({full},{a},"")', f)
    put(ws, f"K{r}", f'=IF({full},IF(ABS(J{r})>(C{r}-B{r}+E{r}-D{r})/2+0.05,IF(ABS(N(L{r})-$H$9)>ABS(N(M{r})-$H$9),"look at the call","look at the put"),"fine"),"")', right=True)
    for k, (c, base) in enumerate((("L", 5), ("M", 34))):
        q = base + 1 + i; put(ws, f"{c}{r}", f'=IF(ISNUMBER(Working!M{q}),100*Working!M{q},"")', "0.0")
        put(wk, f"A{q}", f'=IF(COUNT(Chain!$A{r}:$E{r})=5,Chain!A{r},"")', "0.0#")
        c0 = f"Chain!{'F' if not k else 'G'}{r}*EXP(Chain!$B$7*Chain!$B$6/365)" + (f"+Chain!$H$5-A{q}" if k else "")
        put(wk, f"B{q}", f'=IF(ISNUMBER(A{q}),IF(AND({c0}>MAX(0,Chain!$H$5-A{q})+0.0001,{c0}<Chain!$H$5),{c0},"no vol"),"")', "0.000", right=True)
        put(wk, f"C{q}", f'=IF(ISNUMBER(B{q}),MAX(0.15,SQRT(2*ABS(LN(Chain!$H$5/A{q}))/(Chain!$B$6/365))),"")', "0.000")
        for a, b in zip("CDEFGHIJKL", "DEFGHIJKLM"):
            sd = f"({a}{q}*SQRT(Chain!$B$6/365))"; d1 = f"(LN(Chain!$H$5/$A{q})/{sd}+{sd}/2)"
            put(wk, f"{b}{q}", f'=IF(ISNUMBER({a}{q}),MAX(0.01,MIN(5,{a}{q}-(Chain!$H$5*NORMSDIST({d1})-$A{q}*NORMSDIST({d1}-{sd})-$B{q})/MAX(0.0000001,Chain!$H$5*SQRT(Chain!$B$6/365)*EXP(-({d1}^2)/2)/SQRT(2*PI())))),"")', "0.000")
for base in (5, 34): heads(wk, base, ["Strike", "Call price on the last day", "Guess"] + [f"Step {k}" for k in range(1, 11)]); wk.row_dimensions[base].height = 34
put(ws, "D9", "The middle one of all the vols, %"); put(ws, "H9", f'=MEDIAN({col("L")},{col("M")})', "0.0", bold=True)
ws.freeze_panes = "B13"
ch = ScatterChart(); ch.style = 2; ch.height, ch.width = 8.5, 15; ch.roundedCorners = False; ch.title = "Vol of every quote, %"; ch.title.overlay = False; ch.legend.overlay = False; ch.legend.position = "b"; ch.x_axis.delete = ch.y_axis.delete = False; ch.x_axis.title = "Strike"; ch.x_axis.title.overlay = False
for c, name, colr in ((12, "Calls", "1D4ED8"), (13, "Puts", "B7791F")):
    s = Series(Reference(ws, min_col=c, min_row=T0, max_row=T1), Reference(ws, min_col=1, min_row=T0, max_row=T1), title=name); s.marker.symbol = "circle"; s.marker.size = 7; s.marker.graphicalProperties.solidFill = colr; s.marker.graphicalProperties.line.solidFill = colr; s.graphicalProperties.line.noFill = True; ch.series.append(s)
ws.add_chart(ch, "O4")

tk = wb.create_sheet("Ticket")
head(tk, "Sell a put spread from this chain", ["The sheet picks the strikes in the way the page does. To choose your own, type over the two yellow cells.", "Fix or delete a row that the Chain tab tells you to look at before you believe anything here."], {"A": 46, "B": 14, "C": 70})
heads(tk, 5, ["Step", "Value", "How"])
at = lambda k, c: f"SUMIF({col('A', 'Chain!')},{k},{col(c, 'Chain!')})"; A7 = col("A", "Chain!")
near = f"SUMPRODUCT(MIN(ABS({A7}-Chain!$H$5)+({A7}=\"\")*1000000))"
for r, (n, a, f, t, y) in enumerate([
    ("Strike nearest the forward", f"SUMPRODUCT(MAX((ABS({A7}-Chain!$H$5)<={near}+0.000001)*{A7}))", "0.0#", "The strike where call and put cost nearly the same", 0),
    ("Vol there, %", f"AVERAGE(SUMIF({A7},B6,{col('L', 'Chain!')}),SUMIF({A7},B6,{col('M', 'Chain!')}))", "0.0", "The average of the call’s and the put’s", 0),
    ("One normal move by the last day, $", "Chain!H5*B7/100*SQRT(Chain!B6/365)", "0.00", "Forward × vol × √years", 0),
    ("Sell this put", f"SUMPRODUCT(MAX(({A7}<=Chain!$H$5-B8/2)*{A7}))", "0.0#", "The first strike at least half a normal move below the forward", 1),
    ("Buy this put", f"SUMPRODUCT(MAX(({A7}<B9)*{A7}))", "0.0#", "The next strike down", 1),
    ("You receive, $ a share", at("B9", "D") + "-" + at("B10", "E"), "0.00;-0.00;0.00", "Sell at the bid, buy at the ask", 0),
    ("One spread can lose, $", "100*(B9-B10-B11)", "#,##0", "100 × (distance between the strikes − what you receive)", 0),
    ("Spreads you may sell", "IF(B12>0,INT(Chain!B8*Chain!B9/B12+0.000001),0)", "0", "Account × risk ÷ the loss, rounded down. Zero means pass", 0),
    ("In and out costs, share of the credit", f"IF({at('B9', 'G')}>{at('B10', 'G')},({at('B9', 'E')}-{at('B9', 'D')}+{at('B10', 'E')}-{at('B10', 'D')})/({at('B9', 'G')}-{at('B10', 'G')}),0)", "0%", "Both bid-asks ÷ the credit at the middle", 0)], 6):
    put(tk, f"A{r}", n); put(tk, f"B{r}", "=" + a, f, fill=YELLOW if y else None, bold=True); put(tk, f"C{r}", t, color=GREY)
put(tk, "A16", "Options on single stocks can be exercised early. Far from the stock price their calls and puts then differ a little, and the check may say “look” with nothing wrong.", color=GREY)
put(tk, "A17", "The sheet does not know why these options should cost more than the stock will move. That part is yours.", color=GREY)
finish(wb, "7-read-a-chain.xlsx")

# ─────────────────────────── 8. the hedge that worked ───────────────────────────
wb = Workbook(); ws = wb.active; ws.title = "The week"
head(ws, "Price a hedge through the first days of April 2025", ["You own 200 shares of the index, at a tenth of its size, and two puts bought on April 2. The closes and the VIX are real.", "Fill the yellow columns with formulas. Write the first row, check it, then copy it down."], {"A": 11, "B": 11, "C": 9, "D": 10, "E": 8, "F": 11, "G": 11, "H": 9, "I": 10, "J": 12, "K": 12, "L": 12, "M": 9, "N": 11, "O": 11})
for r, (n, v, f) in enumerate([("Shares", 200, "0"), ("Puts", 2, "0"), ("Strike", 540, "0"), ("Rate", 0.045, "0.0%")], 5): put(ws, f"A{r}", n); put(ws, f"B{r}", v, f, color=BLUE)
for r, t in enumerate(["F: the VIX as a share, plus 0.006 for each 1% the strike is below the index, less 0.004 for each 1% above.", "G: vol × SQRT(days ÷ 365).  H: LN(index ÷ strike × EXP(rate × days ÷ 365)) ÷ G + G ÷ 2.", "I: strike × EXP(−rate × days ÷ 365) × NORMSDIST(G − H) − index × NORMSDIST(−H).", "J and K: change since April 2, in dollars. One put covers 100 shares. L adds them. M: put ÷ its cost."], 5): put(ws, f"D{r}", t, color=GREY)
heads(ws, 10, ["Close of", "S&P 500", "VIX", "Index, a tenth", "Days left", "Vol of the put", "One normal move", "d1", "Put, $", "Shares, $", "Puts, $", "Together, $", "Times its cost", "Check put", "Check total"]); ws.row_dimensions[10].height = 48
WEEK = [("April 2", 5670.97, 21.51, 30), ("April 3", 5396.52, 30.02, 29), ("April 4", 5074.08, 45.31, 28), ("April 7", 5062.25, 46.98, 25), ("April 8", 4982.77, 52.33, 24), ("April 9", 5456.90, 33.62, 23)]


def vol8(S, K, x): return f"({x}/100+IF({K}<{S},0.6,0.4)*(1-{K}/{S}))"


def put8(S, K, d, x, r):
    sd = f"({vol8(S, K, x)}*SQRT({d}/365))"; d1 = f"(LN({S}/{K}*EXP({r}*{d}/365))/{sd}+{sd}/2)"
    return f"({K}*EXP(-{r}*{d}/365)*NORMSDIST({sd}-{d1})-{S}*NORMSDIST(-{d1}))"


for r, (day, c, x, d) in enumerate(WEEK, 11):
    put(ws, f"A{r}", day); put(ws, f"B{r}", c, "#,##0.00", color=BLUE); put(ws, f"C{r}", x, "0.00", color=BLUE); put(ws, f"D{r}", f"=B{r}/10", "0.00"); put(ws, f"E{r}", d, "0", color=BLUE)
    P8 = lambda q: put8(f"$D${q}" if q == 11 else f"D{q}", "$B$7", f"$E${q}" if q == 11 else f"E{q}", f"$C${q}" if q == 11 else f"C{q}", "$B$8")
    for col8, a, f in (("F", vol8(f"D{r}", "$B$7", f"C{r}"), "0.0%"), ("G", f"F{r}*SQRT(E{r}/365)", "0.0000"), ("H", f"LN(D{r}/$B$7*EXP($B$8*E{r}/365))/G{r}+G{r}/2", "0.000"), ("J", f"$B$5*(D{r}-$D$11)", "#,##0;-#,##0;0"), ("K", f"$B$6*100*(I{r}-$I$11)", "#,##0;-#,##0;0"), ("M", f"I{r}/$I$11", "0.0")): put(ws, f"{col8}{r}", "=" + a if SOLVED else None, f, fill=YELLOW)
    ask(ws, f"I{r}", P8(r), "0.00", f"N{r}", 0.006); ask(ws, f"L{r}", f"$B$5*(D{r}-$D$11)+$B$6*100*({P8(r)}-{P8(11)})", "#,##0;-#,##0;0", f"O{r}", 2)
put(ws, "A18", "Before you go on: on which evening was a put worth five times its cost for the first time, and what would you have done?", bold=True)
put(ws, "A19", "The prices are ours: one fixed rule turns the VIX into the vol of the put. No spreads or fees. The story is on page 24.07.", color=GREY)
ws.freeze_panes = "B11"

w2 = wb.create_sheet("Another Wednesday")
head(w2, "Four rules, and an April 9 of your own", ["Everybody acted on Friday, April 4. Fill the four yellow results. Then change the move in B5 and see who is right.", "B5 opens on what happened: a rise of 9.5%."], {"A": 40, "B": 13, "C": 12, "D": 4, "E": 13, "F": 12, "G": 12, "H": 12, "I": 13})
for r, (n, a, f, inp) in enumerate([("The index on April 9, change in %", 9.5154, "0.0", 1), ("VIX points for each 1% the other way", "=('The week'!C15-'The week'!C16)/(100*('The week'!B16/'The week'!B15-1))", "0.00", 0), ("Index on April 9, a tenth", "='The week'!D15*(1+B5/100)", "0.00", 0), ("VIX on April 9", "=MAX(5,'The week'!C15-B6*B5)", "0.00", 0),
    ("Cost of the 540 put, April 2", "=" + put8("'The week'!D11", 540, 30, "'The week'!C11", 0.045), "0.00", 0), ("The 540 put on April 4", "=" + put8("'The week'!D13", 540, 28, "'The week'!C13", 0.045), "0.00", 0), ("The 480 put on April 4", "=" + put8("'The week'!D13", 480, 28, "'The week'!C13", 0.045), "0.00", 0), ("The 540 put on April 9", "=" + put8("B7", 540, 23, "B8", 0.045), "0.00", 0), ("The 480 put on April 9", "=" + put8("B7", 480, 23, "B8", 0.045), "0.00", 0), ("The 200 shares since April 2, $", "=200*(B7-'The week'!D11)", "#,##0;-#,##0;0", 0)], 5):
    put(w2, f"A{r}", n); put(w2, f"B{r}", a, f, color=BLUE if inp else INK, fill=YELLOW if inp else None)
heads(w2, 16, ["Rule", "Your result, $", "Check"])
RULE8 = [("Kept both 540 puts", "{sh}+200*({q}-{c})"), ("Sold one on April 4", "{sh}+100*({f}-{c})+100*({q}-{c})"), ("Sold both on April 4", "{sh}+200*({f}-{c})"), ("Rolled both down to 480 on April 4", "{sh}+200*({f}-{c})+200*({z}-{y})")]
for r, (n, a) in enumerate(RULE8, 17): put(w2, f"A{r}", n); ask(w2, f"B{r}", a.format(sh="B14", c="B9", f="B10", y="B11", q="B12", z="B13"), "#,##0;-#,##0;0", f"C{r}", 1)
heads(w2, 5, ["April 9, %", "Kept both", "Sold one", "Sold both", "Rolled down"], "E")
for i in range(21):
    r = 6 + i; put(w2, f"E{r}", i - 10, "0"); S9, V9 = f"('The week'!$D$15*(1+$E{r}/100))", f"('The week'!$C$15-$B$6*$E{r})"
    for (n, a), c in zip(RULE8, "FGHI"): put(w2, f"{c}{r}", "=" + a.format(sh=f"200*({S9}-'The week'!$D$11)", c="$B$9", f="$B$10", y="$B$11", q=put8(S9, 540, 23, V9, 0.045), z=put8(S9, 480, 23, V9, 0.045)), "#,##0;-#,##0;0")
ch = ScatterChart(); ch.style = 2; ch.height, ch.width = 9, 17; ch.roundedCorners = False; ch.title = "The whole trade since April 2, dollars"; ch.title.overlay = False; ch.legend.overlay = False; ch.legend.position = "b"; ch.x_axis.delete = ch.y_axis.delete = False; ch.x_axis.scaling.min, ch.x_axis.scaling.max = -10, 10; ch.x_axis.title = "Index on April 9, %"; ch.x_axis.title.overlay = False; ch.x_axis.tickLblPos = "low"; ch.y_axis.number_format = "#,##0"
for c, colr in ((6, "1F4CE8"), (7, "B7791F"), (8, "D9432F"), (9, "12805C")):
    s = Series(Reference(w2, min_col=c, min_row=6, max_row=26), Reference(w2, min_col=5, min_row=6, max_row=26), title=RULE8[c - 6][0].split(" on ")[0].replace(" 540 puts", "").replace(" to 480", "")); s.graphicalProperties.line.solidFill = colr; s.graphicalProperties.line.width = 22000; s.marker.symbol = "none"; s.smooth = False; ch.series.append(s)
ch.y_axis.tickLblPos = "low"; w2.add_chart(ch, "A29")
finish(wb, "8-a-hedge-that-worked.xlsx")
print("written to", OUT)

# ─────────────────────────── 9. before the report ───────────────────────────
wb = Workbook(); ws = wb.active; ws.title = "Twelve reports"
head(ws, "Sell twelve reports, with a limit", ["Twelve Nvidia earnings reports in a row. Priced is what the call and the put cost together. Moved is the next close. Both are in percent of the stock.", "Fill the yellow columns with formulas. Write the first row, check it, then copy it down. Read a percent as dollars on a $100 stock."], {"A": 20, "B": 10, "C": 10, "D": 11, "E": 13, "F": 12, "G": 12, "H": 12, "I": 12, "J": 13, "K": 11, "L": 11})
for r, (n, v, f) in enumerate([("Wings, in priced moves", 1.5, "0.00"), ("Costs, share of priced", 0.03, "0%"), ("At risk each time, $", 500, "#,##0")], 5): put(ws, f"A{r}", n); put(ws, f"B{r}", v, f, color=BLUE)
for r, t in enumerate(["D: ABS of moved.  E: priced less D. That is the seller without wings, before costs.", "F: one standard deviation, priced × SQRT(PI() ÷ 2).  G: both wings, 2 × F × (NORMDIST(z,0,1,FALSE) − z × NORMSDIST(−z)), with z = B5 × priced ÷ F.", "H: the most you can lose, B5 × priced − priced + G + costs.  Costs are B6 × priced.", "I: priced − G − costs − the smaller of D and B5 × priced.  J: B7 × I ÷ H."], 5): put(ws, f"D{r}", t, color=GREY)
heads(ws, 10, ["Report", "Priced, %", "Moved, %", "Size of the move", "Seller, no wings", "One standard deviation", "Both wings cost", "Most you can lose", "Result a share", "Result for B7 dollars", "Check wings", "Check result"]); ws.row_dimensions[10].height = 48
REPORTS = [(d, float(p), float(m)) for d, p, m in re.findall(r'\["([A-Z][a-z]+ \d+, \d{4})",([\d.]+),(-?[\d.]+)\]', open(os.path.join(ROOT, "reports.html"), encoding="utf-8").read())]
assert len(REPORTS) >= 12


def wing9(p, k): return f"(2*{p}*SQRT(PI()/2)*(NORMDIST({k}/SQRT(PI()/2),0,1,FALSE)-{k}/SQRT(PI()/2)*NORMSDIST(-{k}/SQRT(PI()/2))))"


def fly9(p, m, k, c): return f"({p}*(1-{c})-{wing9(p, k)}-MIN(ABS({m}),{k}*{p}))/({k}*{p}-{p}*(1-{c})+{wing9(p, k)})"


for r, (d, p, m) in enumerate(REPORTS, 11):
    put(ws, f"A{r}", d); put(ws, f"B{r}", p, "0.0", color=BLUE); put(ws, f"C{r}", m, "0.0;-0.0", color=BLUE)
    for col9, a, f in (("D", f"ABS(C{r})", "0.0"), ("E", f"B{r}-D{r}", "0.0;-0.0;0.0"), ("F", f"B{r}*SQRT(PI()/2)", "0.00"), ("H", f"$B$5*B{r}-B{r}+G{r}+$B$6*B{r}", "0.00"), ("I", f"B{r}-G{r}-$B$6*B{r}-MIN(D{r},$B$5*B{r})", "0.00;-0.00;0.00")): put(ws, f"{col9}{r}", "=" + a if SOLVED else None, f, fill=YELLOW)
    ask(ws, f"G{r}", wing9(f"B{r}", "$B$5"), "0.00", f"K{r}", 0.006); ask(ws, f"J{r}", "$B$7*" + fly9(f"B{r}", f"C{r}", "$B$5", "$B$6"), "#,##0;-#,##0;0", f"L{r}", 1)
e9 = 10 + len(REPORTS); t9 = e9 + 2
put(ws, f"A{t9}", "All of them", bold=True); put(ws, f"E{t9}", f"=SUM(E11:E{e9})", "0.0;-0.0;0.0", bold=True); put(ws, f"J{t9}", f"=SUM(J11:J{e9})", "#,##0;-#,##0;0", bold=True)
put(ws, f"A{t9 + 1}", "Won"); put(ws, f"E{t9 + 1}", f'=COUNTIF(E11:E{e9},">0")', "0"); put(ws, f"J{t9 + 1}", f'=COUNTIF(J11:J{e9},">0")', "0")
put(ws, f"A{t9 + 3}", "Before you change anything: write down how many percent of the straddle you could pay in costs before the twelve reports make nothing.", bold=True)
put(ws, f"A{t9 + 4}", "The wings are priced with a bell curve, and real ones cost more. Sources for every number: Before the report, chapter 05.", color=GREY)
ws.freeze_panes = "B11"

w2 = wb.create_sheet("Your company")
head(w2, "Your company, and tonight’s ticket", ["Type into the yellow cells. The first report is an example: write over it. A row without a priced move counts only as a move.", "The rest is worked out. B5 is the name, and the ticket at the right needs prices from your screen."], {"A": 16, "B": 11, "C": 11, "D": 13, "E": 13, "F": 4, "G": 40, "H": 13, "I": 60})
put(w2, "A5", "Company"); put(w2, "B5", "ACME", fill=YELLOW)
heads(w2, 7, ["Report", "Priced, %", "Moved, %", "Seller, no wings", "Moved more?"]); w2.row_dimensions[7].height = 32
for r in range(8, 20):
    for c, v, f in (("A", "Example" if r == 8 else None, None), ("B", 6.0 if r == 8 else None, "0.0"), ("C", -4.5 if r == 8 else None, "0.0;-0.0")): put(w2, f"{c}{r}", v, f, fill=YELLOW, color=BLUE)
    put(w2, f"D{r}", f'=IF(OR(ISBLANK(B{r}),ISBLANK(C{r})),"",B{r}-ABS(C{r}))', "0.0;-0.0;0.0"); put(w2, f"E{r}", f'=IF(D{r}="","",IF(D{r}<0,"yes","no"))')
for r, (n, a, f) in enumerate([("Reports with a move", "COUNT(C8:C19)", "0"), ("Average move, %", 'IF(COUNT(C8:C19)=0,"",SUMPRODUCT(ABS(C8:C19))/COUNT(C8:C19))', "0.0"), ("Largest move, %", 'IF(COUNT(C8:C19)=0,"",MAX(MAX(C8:C19),-MIN(C8:C19)))', "0.0"), ("Moved more than priced", 'COUNTIF(E8:E19,"yes")&" of "&COUNT(D8:D19)', None), ("Seller, no wings, average", 'IF(COUNT(D8:D19)=0,"",AVERAGE(D8:D19))', "0.0;-0.0;0.0"), ("One more move that takes it all back, %", 'IF(COUNT(D8:D19)=0,"",IF(SUM(D8:D19)>0,SUM(D8:D19)+SUMIF(E8:E19,"?*",B8:B19)/COUNT(D8:D19),"it lost"))', "0.0")], 21):
    put(w2, f"A{r}", n); put(w2, f"D{r}", "=" + a, f, bold=True)
put(w2, "G5", "Tonight’s ticket", bold=True, size=13)
for r, (n, v, f, t, y) in enumerate([("Stock", 100, "0.00", "Just before the close", 1), ("Call and put at that strike, together", 6.0, "0.00", "The middle prices, first expiry after the report", 1), ("Distance to the wings, $", 9, "0.00", "About one and a half priced moves", 1), ("The two wings, together", 0.9, "0.00", "The middle prices", 1), ("Costs, $ a share, in and out", 0.2, "0.00", "Half the spread of every leg, twice", 1), ("Account, $", 25000, "#,##0", "", 1), ("Share of it you risk on one report", 0.02, "0.0%", "", 1),
    ("Priced move, %", "=100*H9/H8", "0.0", "Compare it with the average move at the left", 0), ("One contract can lose, $", "=100*(H10-H9+H11+H12)", "#,##0", "The distance, less what you keep, plus costs", 0), ("Contracts you may sell", "=IF(H16>0,INT(H13*H14/H16+0.000001),0)", "0", "Rounded down. Zero means pass", 0), ("You make money if the stock moves less than, %", "=100*(H9-H11-H12)/H8", "0.0", "Up or down", 0), ("Reports at the left that moved more than that", '=SUMPRODUCT((ABS(C8:C19)>H18)*1)&" of "&COUNT(C8:C19)', None, "", 0)], 8):
    put(w2, f"G{r}", n); put(w2, f"H{r}", v, f, fill=YELLOW if y else None, color=BLUE if y else INK, bold=not y); put(w2, f"I{r}", t, color=GREY)
finish(wb, "9-before-the-report.xlsx")
