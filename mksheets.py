"""Build the practice spreadsheets in sheets/. Needs openpyxl.

    python3 mksheets.py            write the five files
    python3 mksheets.py --solved D write copies with every yellow cell filled in, to test the checks

The files hold formulas and no values until something calculates them, so run each one through
LibreOffice or Excel once before committing (sheets.html claims in verify.js read the values).
The real months come from the W table in real-months.html.
"""
import datetime as dt, json, os, re, sys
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
print("written to", OUT)
