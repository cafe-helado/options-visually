#!/usr/bin/env python3
"""Build assets/study.js (the data behind study.html) from the handbook folder.

    python mkstudy.py "<path to handbook-handoff>"

Reads study/concept-map.json, and docs/study-252-tests.md for the parts of the
tests the map leaves out. Run it again whenever the curriculum changes, then
node verify.js study: the answers' numbers are recomputed there.
"""
import json, re, io, os, sys
H = sys.argv[1]; ROOT = os.path.dirname(os.path.abspath(__file__))
rd = lambda *p: open(os.path.join(H, *p), encoding="utf-8").read()
m = json.loads(rd("study", "concept-map.json")); tt = rd("docs", "study-252-tests.md")

# handbook chapter -> the page it became
PG = {"special-products": ("corners.html", "Awkward corners"), "vol-desk-companion": ("vol-desk.html", "The vol desk"), "drill-bank": ("program.html", "The program"), "greeks-field-manual": ("atlas.html", "The Greek atlas"),
      "collar-and-risk-reversal": ("st-collar.html", "Collar and risk reversal"), "conversion-reversal": ("st-conversion.html", "Conversion and reversal"),
      "long-call-and-long-put": ("st-long-options.html", "Long call and long put"), "iron-condor-and-condor": ("st-iron-condor.html", "Iron condor"),
      "synthetic-long-short": ("st-synthetic.html", "Synthetics"), "ratio-and-backspread": ("st-ratio.html", "Ratios and backspreads"),
      "diagonal-and-pmcc": ("st-diagonal.html", "Diagonal"), "ladder-christmas-tree": ("st-ladder.html", "Ladder")}
for k in "straddle calendar verticals short-put strangle butterfly protective-put covered-call jelly-roll box iron-butterfly lizards seagull".split():
    PG[k] = ("st-%s.html" % k, k.replace("-", " ").capitalize())

# answers that did not survive the recomputation: (day or "test.question", printed, right)
FIX = [("129", "+2.66", "+2.28"), ("222", "only 3.2.", "only 3.3."), ("132", "-0.04 against -2.61", "-0.07 against -2.63"), ("132", "-0.50 against +1.03", "-0.57 against +1.04"),
       ("q79", "Front vol is 35 and back is 30,", "30-day vol is 35 and 90-day vol is 30,")]
US = dict(p.split(":") for p in "annualised:annualized Maximise:Maximize maximises:maximizes sceptical:skeptical Sceptical:Skeptical centred:centered neighbours:neighbors defence:defense summarises:summarizes subsidised:subsidized judgement:judgment".split())  # the series is in American spelling

def nice(s):
    for a, b in US.items(): s = s.replace(a, b)
    s = re.sub(r"(?<=\S) x (?=\S)", " × ", s); s = re.sub(r"(^|[\s(])-(?=[$\d])", r"\1−", s)
    s = re.sub(r"(?<=[\d)%A-Za-z]) - (?=[\d(A-Za-z])", " − ", s)
    s = re.sub(r"(?<=\w)'(?=\w)|(?<=s)'(?=\s)", "’", s); return re.sub(r'"([^"]*)"', r"“\1”", s)
def fixed(key, s):
    for k, a, b in FIX:
        if k == key:
            if a in s: s = s.replace(a, b)
            elif b not in s: print("note: the fix for %s no longer applies (%s)" % (key, a))
    return s
tags = lambda s: [x.strip() for x in s.split(",")]

KIND = {"Theory": "T", "Probability & statistics": "P", "Sizing & risk": "R", "Project + quiz": "J", "Block test": "X", "Exam": "X"}
days = []
for i, d in enumerate(m["days"]):
    n = str(d["day"]); assert d["day"] == i + 1
    e = {"k": KIND[d["kind"]], "t": nice(d["title"])}
    if d["q"]: e.update(q=nice(fixed("q" + n, d["q"])), c=nice(fixed(n, d["check"])), a=nice(d["ask"]), p=PG[d["chapter"]][0], g=tags(d["tags"]))
    if n in m["quizzes"]: e["z"] = m["quizzes"][n]
    days.append(e)
blocks = [{"t": b["title"], "s": nice(b["line"]), "r": b["sources"]} for _, b in sorted(m["blocks"].items(), key=lambda x: int(x[0]))]
tests = {}
for sec in re.split(r'\n<a id="day-', tt)[1:]:
    n = sec.split('"')[0]; t = m["tests"][n]
    early = re.search(r"\*\*D\.[^\n]*?[Dd]ays ([\d, ]+)\.", sec); oral = re.search(r"\*\*E\.[^*]*\*\* (.*?)\n", sec)
    tests[n] = {"m": 120 if t["exam"] else 75, "A": t["recall"], "C": t["risk"], "D": [int(x) for x in early[1].split(",")] if early else [], "E": nice(oral[1]) if oral else "", "F": int(t["exam"]),
                "B": [{"t": nice(x["title"]), "q": nice(x["q"]), "c": nice(fixed("%s.%d" % (n, i), x["check"])), "a": nice(x.get("ask", "")), "p": PG[x["chapter"]][0]} for i, x in enumerate(t["new"], 1)]}
assert len(days) == 252 and len(blocks) == 12 and len(tests) == 12
con = {k: [v["days"], v["learn_before"]] for k, v in m["concepts"].items()}
j = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
rows = lambda xs: ",\n".join(xs)
out = "/* study.js — the 252-day curriculum, built by mkstudy.py. Do not edit by hand.\n   k: T theory, P probability, R risk, J project, X test. A day's number is its index + 1. */\n\"use strict\";\nwindow.STUDY = {\n"
out += '"pages": %s,\n"blocks": [\n%s\n],\n"days": [\n%s\n],\n"tests": {\n%s\n},\n"concepts": {\n%s\n}\n};\n' % (
    j({a: b for a, b in PG.values()}), rows(map(j, blocks)), rows(map(j, days)), rows('"%s": %s' % (k, j(v)) for k, v in tests.items()), rows(j(k) + ": " + j(v) for k, v in con.items()))
io.open(os.path.join(ROOT, "assets", "study.js"), "w", encoding="utf-8", newline="\n").write(out)
print("study.js: %d days, %d tests, %d concepts, %d KB" % (len(days), len(tests), len(con), len(out) // 1024))
