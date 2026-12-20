"""Recalculate the toolkit with LibreOffice and compare every key cell with an independent Python calculation.
Run: python3 -I scripts/check_workbook.py   (needs `soffice` on PATH)"""
import os
import subprocess
import sys
import tempfile
from openpyxl import load_workbook

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "public", "downloads", "the-decision-gap-toolkit.xlsx")


LAST = {}


def recalc(path):
    out = tempfile.mkdtemp()
    subprocess.run(["soffice", "--headless", "--calc", "--convert-to", "xlsx", "--outdir", out, path],
                   check=True, capture_output=True, timeout=180)
    LAST["path"] = os.path.join(out, os.path.basename(path))
    return load_workbook(LAST["path"], data_only=True)


def expected():
    e = {}
    # Open Orders: teaching example, current period 3, one 200-unit order promised for period 2, unconfirmed
    onhand, promised, target, cur = 20, 0, 220, 4
    keep = 200; rule = 0  # 2 periods overdue > threshold 1 → written off (the experiment's rule)
    e[("Open Orders", "F20")] = onhand + keep - promised
    e[("Open Orders", "G20")] = onhand + rule - promised
    e[("Open Orders", "F21")] = max(0, target - (onhand + keep - promised))
    e[("Open Orders", "G21")] = max(0, target - (onhand + rule - promised))
    e[("Open Orders", "F22")] = 200
    # Worth Asking
    q = 0.3; d = (60000, 110000); w = (90000, 90000)
    ed = (1 - q) * d[0] + q * d[1]; ew = (1 - q) * w[0] + q * w[1]
    best = min(ed, ew); perfect = (1 - q) * min(d[0], w[0]) + q * min(d[1], w[1])
    e[("Worth Asking", "B13")] = best
    e[("Worth Asking", "B15")] = best - perfect
    e[("Worth Asking", "B20")] = best - perfect - 500 - 0.05 * 20000
    # Reliability tipping point: believed 0.9, true 0.6
    p = 1 - q
    def value(rb, rt):
        pa = p * rb / (p * rb + (1 - p) * (1 - rb)); pr = p * (1 - rb) / (p * (1 - rb) + (1 - p) * rb)
        a1 = pa * d[0] + (1 - pa) * d[1] <= pa * w[0] + (1 - pa) * w[1]
        a2 = pr * d[0] + (1 - pr) * d[1] <= pr * w[0] + (1 - pr) * w[1]
        cA = lambda div: d[0] if div else w[0]
        cR = lambda div: d[1] if div else w[1]
        cost = p * (rt * cA(a1) + (1 - rt) * cA(a2)) + (1 - p) * (rt * cR(a2) + (1 - rt) * cR(a1))
        return best - cost
    e[("Reliability Tipping Point", "B15")] = value(0.9, 0.6)
    for k, r in enumerate([1.0, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6, 0.55, 0.5]):
        e[("Reliability Tipping Point", f"B{19 + k}")] = value(0.9, r)
    # Forecast value added
    actual = [120, 135, 128, 150, 142, 160, 155, 149, 170, 165, 158, 172]
    simple = [118, 120, 135, 128, 150, 142, 160, 155, 149, 170, 165, 158]
    model = [122, 131, 133, 146, 145, 156, 158, 151, 166, 167, 160, 169]
    ws_ = sum(abs(a - b) for a, b in zip(actual, simple)) / sum(actual)
    wm = sum(abs(a - b) for a, b in zip(actual, model)) / sum(actual)
    e[("Forecast Value Added", "B18")] = ws_; e[("Forecast Value Added", "B19")] = wm; e[("Forecast Value Added", "B20")] = ws_ - wm
    return e


def main():
    wb = recalc(SRC)
    bad = 0
    for (sheet, cell), want in expected().items():
        got = wb[sheet][cell].value
        ok = got is not None and abs(float(got) - want) < 1e-6 * max(1, abs(want))
        bad += not ok
        print(f"{'OK  ' if ok else 'FAIL'} {sheet}!{cell}: workbook {got} · python {want:.6g}")
    errs = [(ws.title, c.coordinate, c.value) for ws in wb for row in ws.iter_rows() for c in row if isinstance(c.value, str) and c.value.startswith("#")]
    print("formula errors:", errs or "none")
    if bad or errs:
        return 1
    if "--write" in sys.argv:  # ship the recalculated copy so previews show values, formulas intact
        import shutil
        f = load_workbook(LAST["path"])
        assert f["Open Orders"]["F20"].value.startswith("="), "formulas lost in recalculation"
        shutil.copyfile(LAST["path"], SRC)
        print("saved recalculated workbook with cached values")
    return 0


if __name__ == "__main__":
    sys.exit(main())
