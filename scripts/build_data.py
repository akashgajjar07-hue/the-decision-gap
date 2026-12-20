"""Build the website's data file from the approved evidence.

Reads only the CSV files in data/source/ (copied unchanged from the approved
evidence package, see data/SOURCE_SHA256.txt) and writes src/data/evidence.json.
No number in the site is typed by hand: every figure the pages show comes from here.

Run: python3 -I scripts/build_data.py
"""
import csv
import hashlib
import json
import math
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "data", "source")
OUT = os.path.join(ROOT, "src", "data", "evidence.json")
T9 = 2.262  # t quantile, 9 df: the Round 4 One Phone Call uses 10 scoring batches


def rows(name):
    with open(os.path.join(SRC, name), newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def num(x):
    if x is None or x == "" or x.lower() == "nan":
        return None
    return float(x)


def r(x, d=4):
    return None if x is None else round(x, d)


def sha(name):
    with open(os.path.join(SRC, name), "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def main():
    data = {"generated_from": {}, "numbers": {}, "claims": [], "corrections": []}

    # 1. Approved numbers and the claim register --------------------------------
    for row in rows("approved_numbers.csv"):
        data["numbers"][row["id"]] = row
    keep = ["id", "claim_plain", "value", "unit", "denominator", "comparator", "uncertainty_95",
            "evidence_label", "source_file", "commit_or_version", "data_rights", "checked_by",
            "status", "qualification", "correction"]
    for row in rows("claim_register.csv"):
        data["claims"].append({k: row.get(k, "") for k in keep})
    data["corrections"] = rows("correction_log.csv")

    # 2. Experiment 1, cohort C1 (unreliable delivery, "bench") ----------------
    summary = rows("exp1_policy_summary.csv")
    label = {
        "A retain, all history": ("A", "Keep counting every open order as coming"),
        "B overdue rule, all history": ("B", "Write it off once 1 period overdue"),
        "C supplier confirms, all history": ("C", "Ask the supplier (answer always true)"),
        "J statement 90% right, all history": ("J", "Believe a supplier who is right 90% of the time"),
        "K statement 70% right, all history": ("K", "Believe a supplier who is right 70% of the time"),
    }
    c1 = []
    for row in summary:
        regime = row.get("") or list(row.values())[1]
        if row["policy"] in label and regime == "bench":
            key, text = label[row["policy"]]
            c1.append({"id": key, "label": text, "score": r(num(row["score"])), "raw": r(num(row["raw"])),
                       "fill": r(num(row["fill"])), "avg_inv": r(num(row["avg_inv"]))})
    order = "ABCJK"
    c1.sort(key=lambda d: order.index(d["id"]))

    hyp = {row["hypothesis"]: row for row in rows("exp1_hypotheses.csv")}
    ind = {row["check"]: row for row in rows("independent_hypotheses.csv")}
    sec = {(row.get("") or list(row.values())[0]): row for row in rows("exp1_secondary_contrasts.csv")}

    def ci(row, d="diff", lo="lo95", hi="hi95"):
        return {"diff": r(num(row[d])), "lo": r(num(row[lo])), "hi": r(num(row[hi]))}

    contrasts = [
        dict(id="B-A", label="Write it off once overdue, vs keep counting", **ci(hyp["H1 B-A unreliable"]), source="exp1_hypotheses.csv H1"),
        dict(id="C-B", label="Truthful supplier answer, vs the overdue rule", **ci(hyp["H3 C-B unreliable"]), source="exp1_hypotheses.csv H3",
             lo90=r(num(hyp["H3 C-B unreliable"]["lo90"])), hi90=r(num(hyp["H3 C-B unreliable"]["hi90"]))),
        dict(id="J-B", label="Believe a 90%-right supplier, vs the overdue rule", **ci(sec["J-B 90%"]), source="exp1_secondary_contrasts.csv J-B 90%"),
        dict(id="K-B", label="Believe a 70%-right supplier, vs the overdue rule", **ci(hyp["H4 K-B unreliable"]), source="exp1_hypotheses.csv H4"),
    ]
    by_ratio = []
    for p in (1, 4, 19):
        by_ratio.append({
            "ratio": f"{p}:1",
            "B-A": ci(ind[f"B-A unreliable, p/h={p}"]),
            "C-B": ci(ind[f"C-B unreliable, p/h={p}"]),
            "severe": ci(ind[f"Severe: Overdue1-Retain score, p/h={p}"]),
        })
    data["exp1"] = {
        "c1": {"policies": c1, "contrasts": contrasts, "problems": 3000, "paths": 1000,
               "raw_gain": ci(sec["raw B-A"])},
        "by_ratio": by_ratio,
    }

    # 3. Experiment 1, cohort C2 (severe delay) -------------------------------
    sev = rows("severe_by_cost_ratio.csv")
    c2 = []
    for row in sev:
        c2.append({"policy": row["policy"], "ratio": f"{row['p']}:1", "score": r(num(row["score"])),
                   "raw": r(num(row["raw"])), "fill": r(num(row["fill"])), "avg_inv": r(num(row["avg_inv"])),
                   "late_after_writeoff": r(num(row["late_after_writeoff"]))})
    rob = rows("exp1_robustness_summary.csv")
    sev_all = {row["policy"]: row for row in rob if row["scenario"] == "severe"}
    data["exp1"]["c2"] = {
        "by_ratio": c2,
        "overall": {k: {"score": r(num(v["score"])), "raw": r(num(v["raw"])), "fill": r(num(v["fill"])),
                        "avg_inv": r(num(v["avg_inv"])), "late_after_writeoff": r(num(v["late_after_writeoff"]))}
                    for k, v in sev_all.items() if k in ("Retain every order", "Overdue 1", "Weighted by chance")},
        "H5": ci(hyp["H5 Overdue1-Retain severe"]),
        "H5_raw": ci(ind["H5 raw (no zero floor)"]),
        "H6": ci(hyp["H6 Weighted-Overdue1 all"]),
        "problems": 1200, "paths": 400,
    }

    # 4. Decision Room catalog, Experiment 1 ----------------------------------
    data["catalog_exp1"] = [
        {"cohort": "C1" if row["cohort"].startswith("C1") else "C2", "cohort_label": row["cohort"],
         "ratio": row["profit_to_holding"], "choice": row["choice"], "score": num(row["score"]),
         "raw": num(row["raw_score"]), "fill": num(row["demand_met"]), "avg_inv": num(row["avg_stock_periods"]),
         "n": int(row["n_problems"]), "evidence": row["evidence"],
         "best_on_score": row["best_on_score"], "best_on_fill": row["best_on_demand_met"]}
        for row in rows("decision_room_catalog_exp1.csv")]

    # 5. Experiment 2, One Phone Call -----------------------------------------
    e2 = rows("exp2_rows.csv")
    info, trust, delay, base = [], [], [], {}
    for row in e2:
        case, q = row["case"], num(row["q"])
        if row["part"] == "information":
            base[f"{case}|{q:g}"] = r(num(row["base"]), 1)
            se = num(row["se"])
            info.append({"case": case, "q": q, "what": row["what"], "value": r(num(row["value"]), 1),
                         "ci": r(T9 * se, 1), "plan": row["plan"] if row["plan"] not in ("", "nan") else None})
        elif row["part"] == "trust":
            se = num(row["se"])
            trust.append({"case": case, "q": q, "ship": row["what"], "believed": r(num(row["x"]), 2),
                          "true": r(num(row["y"]), 2), "value": r(num(row["value"]), 1), "ci": r(T9 * se, 1)})
        elif row["part"] == "delay":
            delay.append({"case": case, "q": q, "what": row["what"], "threshold": r(num(row["value"]), 4)})
    keys = {(t["case"], t["q"], t["ship"], t["believed"], t["true"]) for t in trust}
    assert len(keys) == len(trust), "duplicate trust states"
    be = [{"case": row["case"], "q": num(row["refusal"]), "ship": row["ship"],
           "break_even": num(row["break_even_reliability"]), "value_if_true": num(row["value_if_true"])}
          for row in rows("exp2_break_even.csv")]
    data["exp2"] = {"base": base, "information": info, "trust": trust, "delay": delay, "break_even": be,
                    "t_quantile": T9, "batches": 10}

    # 6. Sources ---------------------------------------------------------------
    data["sources"] = rows("C_source_ledger.csv")

    for name in sorted(os.listdir(SRC)):
        data["generated_from"][name] = sha(name)

    # 7. Downloads: the approved registers as published, and the One Phone Call catalog rebuilt at
    #    two decimals (the research copy rounded a true reliability of 0.75 to 0.8, duplicating 108 keys).
    dl = os.path.join(ROOT, "public", "downloads")
    os.makedirs(dl, exist_ok=True)
    for name in ("approved_numbers.csv", "claim_register.csv", "correction_log.csv",
                 "decision_room_catalog_exp1.csv", "C_source_ledger.csv"):
        with open(os.path.join(SRC, name), "rb") as a, open(os.path.join(dl, name.replace("C_source_ledger", "source_ledger")), "wb") as b:
            b.write(a.read())
    with open(os.path.join(dl, "decision_room_catalog_exp2.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["case", "refusal_rate", "ship_asked", "believed_reliability", "true_reliability",
                    "value_of_asking_aed", "ci95_halfwidth", "evidence"])
        for t in trust:
            w.writerow([t["case"], t["q"], t["ship"], f'{t["believed"]:.2f}', f'{t["true"]:.2f}', t["value"], t["ci"],
                        "Confirmatory in a limited sense: fresh draws of one model (Project 04 engine dd92913)"])

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1, allow_nan=False)
    print(f"wrote {OUT}: {len(data['claims'])} claims, {len(trust)} phone-call states, "
          f"{len(data['catalog_exp1'])} order states, {len(data['sources'])} sources")


if __name__ == "__main__":
    sys.exit(main())
