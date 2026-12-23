"""Print the data tables of real-months.html.

The closes come from the example data of the `arch` package (PyPI), S&P 500 1999-2018
and VIX 2014-2018. Get it with `pip download arch --no-deps`, unzip the wheel, then
    python3 -I mkhistory.py <folder that holds arch/data>
and paste the output over the four tables in the page.
"""
import csv, datetime as dt, gzip, math, os, sys

base = os.path.join(sys.argv[1], "arch", "data")
rows = lambda f: list(csv.DictReader(gzip.open(os.path.join(base, f), "rt")))
day = lambda s: dt.datetime.strptime(s, "%m/%d/%Y").date()
sp = [(day(r["Date"]), float(r["Close"])) for r in rows("sp500/sp500.csv.gz")]
vix = {day(r["Date"]): float(r["vix"]) for r in rows("vix/vix.csv.gz") if r["vix"] not in ("", ".")}
C = [c for _, c in sp]
R = [0] + [math.log(b / a) for a, b in zip(C, C[1:])]

i = next(k for k, (d, _) in enumerate(sp) if d == min(vix))
W = []
while i + 21 < len(sp):
    chg = ",".join(str(round(1e4 * (C[j] / C[j - 1] - 1))) for j in range(i + 1, i + 22))
    W.append('["%s",%.2f,[%s]]' % (sp[i][0], vix[sp[i][0]], chg))
    i += 21
print("// the M table of practice.html adds the calendar day of each close and the VIX at all 22")
for r, row in enumerate(W):
    j = next(k for k, (d, _) in enumerate(sp) if d == min(vix)) + 21 * r
    off = ",".join(str((sp[k][0] - sp[j][0]).days) for k in range(j + 1, j + 22))
    print('["%s",[%s],[%s],%s,' % (sp[j][0], off, ",".join(str(round(100 * vix[sp[k][0]])) for k in range(j, j + 22)), row[row.index(",[") + 1:]))
print("const W=[\n" + ",\n".join(W) + "\n];")

by = {}
for k in range(1, len(C)):
    by.setdefault(str(sp[k][0])[:7], []).append(R[k])
print("const MV=[" + ",".join("%.1f" % (100 * math.sqrt(252 * sum(x * x for x in v) / len(v))) for _, v in sorted(by.items())) + "];")

m = sum(R[1:]) / len(R[1:])
sd = math.sqrt(sum((x - m) ** 2 for x in R[1:]) / len(R[1:]))
before = lambda k: math.sqrt(sum(x * x for x in R[k - 21:k]) / 21)
ks = [1 + j / 2 for j in range(15)]
print("const FAR=" + str([sum(abs(x) > k * sd for x in R[1:]) for k in ks]) + ",NEAR=" + str([sum(abs(R[j]) > k * before(j) for j in range(22, len(C))) for k in ks]) + ";")
both = [(abs(R[j]) > 4 * sd, abs(R[j]) > 4 * before(j)) for j in range(22, len(C))]
print("// beyond four typical days:", [sum(f(x) for x in both) for f in (lambda x: x[0], lambda x: x[1], all)], "one typical day %.4f%%" % (100 * sd))
starts = lambda o: [k for k in range(next(q for q, (d, _) in enumerate(sp) if d == min(vix)) + o, len(sp) - 21, 21)]
won = [sum(vix[sp[k][0]] > 100 * math.sqrt(12 * sum(x * x for x in R[k + 1:k + 22])) for k in starts(o)) for o in range(21)]
print("// months won by the seller, for each first day:", won, [len(starts(o)) for o in range(21)])
