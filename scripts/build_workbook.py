"""Build the Excel decision toolkit (public/downloads/the-decision-gap-toolkit.xlsx).

Formula-driven, no macros. Blue cells are inputs; black cells are formulas. Example inputs are
either the teaching example or labelled illustrative values; the "Results" sheet copies the
approved numbers with their evidence labels. Run: python3 -I scripts/build_workbook.py
Then: python3 -I scripts/check_workbook.py (recalculates with LibreOffice and compares with Python).
"""
import csv
import os
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "downloads", "the-decision-gap-toolkit.xlsx")

INPUT = Font(name="Arial", color="0000FF", size=11)
FORM = Font(name="Arial", color="000000", size=11)
BOLD = Font(name="Arial", bold=True, size=11)
H1 = Font(name="Arial", bold=True, size=16, color="0E1424")
H2 = Font(name="Arial", bold=True, size=12, color="0E1424")
NOTE = Font(name="Arial", italic=True, size=10, color="465169")
INFILL = PatternFill("solid", fgColor="EAF1FF")
KEYFILL = PatternFill("solid", fgColor="FFF4DE")
HEAD = PatternFill("solid", fgColor="E3EBF4")
thin = Side(style="thin", color="C9D2E3")
BOX = Border(left=thin, right=thin, top=thin, bottom=thin)
WRAP = Alignment(wrap_text=True, vertical="top")


def setw(ws, widths):
    for col, w in widths.items():
        ws.column_dimensions[col].width = w


def title(ws, text, sub):
    ws["A1"] = text; ws["A1"].font = H1
    ws["A2"] = sub; ws["A2"].font = NOTE
    ws.sheet_view.showGridLines = False


def inp(c, v, fmt=None):
    c.value = v; c.font = INPUT; c.fill = INFILL; c.border = BOX
    if fmt: c.number_format = fmt


def frm(c, f, fmt=None, key=False):
    c.value = f; c.font = BOLD if key else FORM; c.border = BOX
    if key: c.fill = KEYFILL
    if fmt: c.number_format = fmt


def label(c, t, bold=False):
    c.value = t; c.font = BOLD if bold else FORM; c.alignment = WRAP


def build():
    wb = Workbook()

    # ---------------- Read Me ----------------
    ws = wb.active; ws.title = "Read Me"
    title(ws, "The Decision Gap · decision toolkit", "Project 08 of The Intelligent Chain · Akash Gajjar · What would change the answer?")
    rows = [
        ("What this is", "A small, formula-driven companion to the website. It turns the two experiments into tools you can use on your own numbers. No macros; every result is a visible formula."),
        ("Colour key", "Blue text on a light blue fill = an input you can change. Black text = a formula. Amber fill = the answer to read."),
        ("Sheets", "Open Orders · Worth Asking · Reliability Tipping Point · Forecast Value Added · Decision Record · Results · Sources & Limits"),
        ("Example values", "Open Orders uses the site's teaching example. Worth Asking and Reliability Tipping Point use illustrative costs, labelled as such. Results copies the approved, validated numbers with their evidence labels."),
        ("What it is not", "Not the experiments' simulator, not a forecast of any real company's results, and not advice. Normalized benchmark scores are unitless (0 to 1), not percentages of profit."),
        ("Deferred", "The planned 'Hidden Cushion' sheet on human forecasting adjustments is not included: the participant data could not be obtained and checked."),
        ("Checked", "Every formula was recalculated with LibreOffice and compared with an independent Python calculation (scripts/check_workbook.py in the site repository)."),
        ("AI assistance", "Built with AI assistance (Claude) under Akash Gajjar's direction."),
    ]
    for i, (a, b) in enumerate(rows, start=4):
        label(ws.cell(i, 1), a, True); label(ws.cell(i, 2), b)
        ws.row_dimensions[i].height = 48
    setw(ws, {"A": 22, "B": 110})

    # ---------------- Open Orders ----------------
    ws = wb.create_sheet("Open Orders")
    title(ws, "Open orders: late, or lost?", "Inventory position under two readings of overdue orders. Teaching example pre-filled; replace with your own orders.")
    label(ws["A4"], "Settings", True)
    label(ws["A5"], "Current period"); inp(ws["B5"], 4, "0")
    label(ws["A6"], "On hand (units)"); inp(ws["B6"], 20, "#,##0")
    label(ws["A7"], "Already promised to customers (units)"); inp(ws["B7"], 0, "#,##0")
    label(ws["A8"], "Target inventory position (units)"); inp(ws["B8"], 220, "#,##0")
    label(ws["A9"], "Write off when more than this many periods overdue"); inp(ws["B9"], 1, "0")
    ws["C9"] = "1 = the experiment's rule: write off once more than 1 period overdue. It only suits a supplier whose late orders almost never still arrive"; ws["C9"].font = NOTE
    hdr = ["Order", "Quantity", "Promised period", "Status", "Periods overdue", "Counted: keep counting", "Counted: overdue rule"]
    for j, t in enumerate(hdr, start=1):
        c = ws.cell(11, j, t); c.font = BOLD; c.fill = HEAD; c.border = BOX; c.alignment = WRAP
    orders = [("PO-1", 200, 2, "Unconfirmed"), ("PO-2", 0, 4, "Confirmed"), ("PO-3", 0, 4, "Confirmed"), ("PO-4", 0, 4, "Confirmed"), ("PO-5", 0, 4, "Confirmed")]
    dv = DataValidation(type="list", formula1='"Confirmed,Unconfirmed,Lost,Received"', allow_blank=True)
    ws.add_data_validation(dv)
    for i, (o, q, pp, stt) in enumerate(orders, start=12):
        inp(ws.cell(i, 1), o); inp(ws.cell(i, 2), q, "#,##0"); inp(ws.cell(i, 3), pp, "0"); inp(ws.cell(i, 4), stt); dv.add(ws.cell(i, 4))
        frm(ws.cell(i, 5), f"=MAX(0,$B$5-C{i})", "0")
        frm(ws.cell(i, 6), f'=IF(OR(D{i}="Lost",D{i}="Received"),0,B{i})', "#,##0")
        frm(ws.cell(i, 7), f'=IF(OR(D{i}="Lost",D{i}="Received"),0,IF(AND(D{i}<>"Confirmed",E{i}>$B$9),0,B{i}))', "#,##0")
    label(ws["A18"], "Totals", True)
    frm(ws["F18"], "=SUM(F12:F16)", "#,##0"); frm(ws["G18"], "=SUM(G12:G16)", "#,##0")
    label(ws["A20"], "Inventory position (on hand + counted − promised)", True)
    frm(ws["F20"], "=$B$6+F18-$B$7", "#,##0", key=True); frm(ws["G20"], "=$B$6+G18-$B$7", "#,##0", key=True)
    label(ws["A21"], "Order now to reach the target", True)
    frm(ws["F21"], "=MAX(0,$B$8-F20)", "#,##0", key=True); frm(ws["G21"], "=MAX(0,$B$8-G20)", "#,##0", key=True)
    label(ws["A22"], "Units counted that are overdue and unconfirmed (the gap)", True)
    frm(ws["F22"], '=SUMPRODUCT((D12:D16="Unconfirmed")*(E12:E16>0)*B12:B16)', "#,##0", key=True)
    ws["A24"] = ("How to read it: the two columns differ only in how an overdue, unconfirmed order is read. If such orders are usually lost, "
                 "the overdue rule is closer to reality. If they usually arrive late, it creates duplicate stock. In the experiment the rule "
                 "gained +0.274 score points where orders could be lost, and lost 0.185 where late orders arrived and profit equalled holding cost.")
    ws["A24"].font = NOTE; ws["A24"].alignment = WRAP; ws.merge_cells("A24:G26"); ws.row_dimensions[24].height = 30
    setw(ws, {"A": 52, "B": 12, "C": 16, "D": 15, "E": 15, "F": 20, "G": 20})

    # ---------------- Worth Asking ----------------
    ws = wb.create_sheet("Worth Asking")
    title(ws, "Is it worth asking? Value of one answer", "Two actions, two possible states. Illustrative costs, not the One Phone Call model.")
    label(ws["A4"], "Chance the ship line refuses a diversion"); inp(ws["B4"], 0.3, "0%")
    label(ws["A6"], "Cost table (AED)", True)
    for j, t in enumerate(["", "Ship accepts", "Ship refuses"], start=1):
        c = ws.cell(7, j, t); c.font = BOLD; c.fill = HEAD; c.border = BOX
    label(ws["A8"], "Divert to Khor Fakkan"); inp(ws["B8"], 60000, "#,##0"); inp(ws["C8"], 110000, "#,##0")
    label(ws["A9"], "Wait for the home port"); inp(ws["B9"], 90000, "#,##0"); inp(ws["C9"], 90000, "#,##0")
    label(ws["A11"], "Expected cost: divert"); frm(ws["B11"], "=(1-$B$4)*B8+$B$4*C8", "#,##0")
    label(ws["A12"], "Expected cost: wait"); frm(ws["B12"], "=(1-$B$4)*B9+$B$4*C9", "#,##0")
    label(ws["A13"], "Best without asking", True); frm(ws["B13"], "=MIN(B11,B12)", "#,##0", key=True); frm(ws["C13"], '=IF(B11<=B12,"Divert","Wait")')
    label(ws["A14"], "Expected cost with a true answer"); frm(ws["B14"], "=(1-$B$4)*MIN(B8,B9)+$B$4*MIN(C8,C9)", "#,##0")
    label(ws["A15"], "Value of a true answer (gross)", True); frm(ws["B15"], "=B13-B14", "#,##0", key=True)
    label(ws["A17"], "Cost of asking (AED)"); inp(ws["B17"], 500, "#,##0")
    label(ws["A18"], "Chance of losing the slot while you wait for the answer"); inp(ws["B18"], 0.05, "0%")
    label(ws["A19"], "Extra cost if the slot is lost (AED)"); inp(ws["B19"], 20000, "#,##0")
    label(ws["A20"], "Net value of asking", True); frm(ws["B20"], "=B15-B17-B18*B19", "#,##0", key=True)
    label(ws["A21"], "Decision", True); frm(ws["B21"], '=IF(B20>0,"Ask first","Decide without asking")', None, key=True)
    ws["A23"] = ("In the validated One Phone Call experiment (Case B, 30% refusal), one true answer from ship line N1 was worth AED 5,080 "
                 "(5,015 to 5,144), before the cost of asking. The answer is worth nothing if it would not change what you do.")
    ws["A23"].font = NOTE; ws["A23"].alignment = WRAP; ws.merge_cells("A23:D25")
    setw(ws, {"A": 56, "B": 16, "C": 16, "D": 16})

    # ---------------- Reliability Tipping Point ----------------
    ws = wb.create_sheet("Reliability Tipping Point")
    title(ws, "When does trusting an answer stop paying?", "Uses the cost table on 'Worth Asking'. The planner acts on the answer as if it had the believed reliability.")
    label(ws["A4"], "Believed reliability of the answer"); inp(ws["B4"], 0.9, "0%")
    label(ws["A5"], "True reliability of the answer"); inp(ws["B5"], 0.6, "0%")
    label(ws["A6"], "Prior chance the ship accepts"); frm(ws["B6"], "=1-'Worth Asking'!B4", "0%")
    # planner's belief after hearing "accepts" and "refuses"
    label(ws["A8"], "Planner's belief it accepts, after hearing 'accepts'"); frm(ws["B8"], "=B6*B4/(B6*B4+(1-B6)*(1-B4))", "0.0%")
    label(ws["A9"], "Planner's belief it accepts, after hearing 'refuses'"); frm(ws["B9"], "=B6*(1-B4)/(B6*(1-B4)+(1-B6)*B4)", "0.0%")
    W = "'Worth Asking'!"
    label(ws["A10"], "Action after 'accepts' (1 = divert)"); frm(ws["B10"], f"=IF(B8*{W}B8+(1-B8)*{W}C8<=B8*{W}B9+(1-B8)*{W}C9,1,0)", "0")
    label(ws["A11"], "Action after 'refuses' (1 = divert)"); frm(ws["B11"], f"=IF(B9*{W}B8+(1-B9)*{W}C8<=B9*{W}B9+(1-B9)*{W}C9,1,0)", "0")
    # true expected cost of following the answer
    label(ws["A13"], "True expected cost when acting on the answer"); frm(ws["B13"],
        f"=B6*(B5*IF(B10=1,{W}B8,{W}B9)+(1-B5)*IF(B11=1,{W}B8,{W}B9))+(1-B6)*(B5*IF(B11=1,{W}C8,{W}C9)+(1-B5)*IF(B10=1,{W}C8,{W}C9))", "#,##0")
    label(ws["A14"], "Best expected cost without asking"); frm(ws["B14"], f"={W}B13", "#,##0")
    label(ws["A15"], "Value of asking and believing (negative = it costs you)", True); frm(ws["B15"], "=B14-B13", "#,##0", key=True)
    label(ws["A17"], "Scan of true reliability (believed reliability fixed above)", True)
    for j, t in enumerate(["True reliability", "Value of asking (AED)"], start=1):
        c = ws.cell(18, j, t); c.font = BOLD; c.fill = HEAD; c.border = BOX
    for k, r in enumerate([1.0, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6, 0.55, 0.5]):
        i = 19 + k
        inp(ws.cell(i, 1), r, "0%")
        frm(ws.cell(i, 2), f"=$B$14-($B$6*(A{i}*IF($B$10=1,{W}$B$8,{W}$B$9)+(1-A{i})*IF($B$11=1,{W}$B$8,{W}$B$9))+(1-$B$6)*(A{i}*IF($B$11=1,{W}$C$8,{W}$C$9)+(1-A{i})*IF($B$10=1,{W}$C$8,{W}$C$9)))", "#,##0")
    ws["A31"] = ("In theory, a planner who weighs the answer by its true reliability, and is free to ignore it, should not lose on average before the cost of asking. "
                 "That only holds if the model is right and there are no hidden costs of asking or waiting. "
                 "The losses here come from believing the source more than it deserves. In the validated experiment the break-even reliability "
                 "ranged from 51% to 96% across 18 settings: there is no universal threshold.")
    ws["A31"].font = NOTE; ws["A31"].alignment = WRAP; ws.merge_cells("A31:D33")
    setw(ws, {"A": 58, "B": 20, "C": 14, "D": 14})

    # ---------------- Forecast Value Added ----------------
    ws = wb.create_sheet("Forecast Value Added")
    title(ws, "Forecast value added", "Did the forecast beat a simple method? Illustrative numbers: paste your own actuals and forecasts.")
    for j, t in enumerate(["Period", "Actual", "Simple forecast", "Model forecast", "Simple abs error", "Model abs error"], start=1):
        c = ws.cell(4, j, t); c.font = BOLD; c.fill = HEAD; c.border = BOX
    actual = [120, 135, 128, 150, 142, 160, 155, 149, 170, 165, 158, 172]
    simple = [118, 120, 135, 128, 150, 142, 160, 155, 149, 170, 165, 158]
    model = [122, 131, 133, 146, 145, 156, 158, 151, 166, 167, 160, 169]
    for k in range(12):
        i = 5 + k
        inp(ws.cell(i, 1), k + 1, "0"); inp(ws.cell(i, 2), actual[k], "#,##0"); inp(ws.cell(i, 3), simple[k], "#,##0"); inp(ws.cell(i, 4), model[k], "#,##0")
        frm(ws.cell(i, 5), f"=ABS(B{i}-C{i})", "#,##0"); frm(ws.cell(i, 6), f"=ABS(B{i}-D{i})", "#,##0")
    label(ws["A18"], "Weighted error, simple (WAPE)"); frm(ws["B18"], "=SUM(E5:E16)/SUM(B5:B16)", "0.0%")
    label(ws["A19"], "Weighted error, model (WAPE)"); frm(ws["B19"], "=SUM(F5:F16)/SUM(B5:B16)", "0.0%")
    label(ws["A20"], "Forecast value added (points of error removed)", True); frm(ws["B20"], "=B18-B19", "0.0%", key=True)
    ws["A22"] = ("A lower error is not the same as a better decision. In Project 02 a more accurate forecast did not reliably reduce leftover stock "
                 "at equal service (exploratory re-analysis). Check what the order would have been, not only the error.")
    ws["A22"].font = NOTE; ws["A22"].alignment = WRAP; ws.merge_cells("A22:F24")
    setw(ws, {"A": 44, "B": 14, "C": 16, "D": 16, "E": 16, "F": 16})

    # ---------------- Decision Record ----------------
    ws = wb.create_sheet("Decision Record")
    title(ws, "Decision record", "Six questions, not a magic score. Fill one record per important decision; print or keep it with the order.")
    fields = [("Decision", "What is being decided, by when?"), ("Goal", "Which outcome matters most this time: availability, waste, cost, downtime?"),
              ("Model recommendation", "What the formula or system recommends, and what it assumes."),
              ("Facts: known", "Confirmed by a trusted source."), ("Facts: assumed", "Treated as true without checking."), ("Facts: unknown", "Missing, and could change the answer."),
              ("Interpretation", "Is the system reading the facts correctly? (overdue ≠ lost)"), ("Method", "Is the rule or algorithm fit for this situation?"),
              ("Options and constraints", "What is feasible, safe and permitted?"), ("Worth checking?", "Would an answer change the action? Is it reliable enough? Is it worth the cost and delay?"),
              ("Decision and reason", "What was decided, and why."), ("Owner", "Who signs off and is accountable."), ("Review", "When to revisit, and what would change the answer.")]
    for i, (a, b) in enumerate(fields, start=4):
        label(ws.cell(i, 1), a, True); label(ws.cell(i, 2), b); ws.cell(i, 2).font = NOTE
        c = ws.cell(i, 3); c.fill = INFILL; c.border = BOX; c.font = INPUT; c.alignment = WRAP
        ws.row_dimensions[i].height = 40
    setw(ws, {"A": 24, "B": 52, "C": 70})
    ws.print_options.gridLines = False
    ws.page_setup.orientation = "landscape"; ws.page_setup.fitToWidth = 1

    # ---------------- Results ----------------
    ws = wb.create_sheet("Results")
    title(ws, "Validated results", "Copied from approved_numbers.csv with the final-review wording corrections. Values are text exactly as approved; see the evidence label and the note beside each.")
    hdr = ["ID", "What", "Value", "Unit", "95% interval", "Evidence", "Read it with"]
    for j, t in enumerate(hdr, start=1):
        c = ws.cell(4, j, t); c.font = BOLD; c.fill = HEAD; c.border = BOX
    with open(os.path.join(ROOT, "public", "downloads", "approved_numbers.csv"), newline="", encoding="utf-8") as f:
        for i, r in enumerate(csv.DictReader(f), start=5):
            for j, k in enumerate(["id", "plain_label", "value", "unit", "uncertainty_95", "evidence_label", "must_show_with"], start=1):
                c = ws.cell(i, j, r[k]); c.font = FORM; c.alignment = WRAP; c.border = BOX
    setw(ws, {"A": 8, "B": 50, "C": 30, "D": 22, "E": 22, "F": 24, "G": 70})

    # ---------------- Sources & Limits ----------------
    ws = wb.create_sheet("Sources & Limits")
    title(ws, "Sources and limits", "Where the numbers come from and what they do not show.")
    lines = [
        ("Experiment 1", "Synthetic InventoryBench-style problems (Round 4, seed 20261220 and 20261221). Rerun byte-identical; separate C check; independent re-analysis."),
        ("Experiment 2", "Project 04 engine (against-the-current, commit dd92913), fresh scoring draws. Intervals reflect simulation noise only."),
        ("Benchmark", "InventoryBench (commit 62b1f11). Scores only; H&M-derived demand rows are not redistributed."),
        ("Not shown", "No human participants; no real company's orders; no live AI system. Modelled costs are not cash savings."),
        ("Website", "The Decision Gap website, Evidence Room: methods, claim register, corrections and source ledger."),
    ]
    for i, (a, b) in enumerate(lines, start=4):
        label(ws.cell(i, 1), a, True); label(ws.cell(i, 2), b); ws.row_dimensions[i].height = 34
    setw(ws, {"A": 20, "B": 110})

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    wb.save(OUT)
    print("wrote", OUT)


if __name__ == "__main__":
    build()
