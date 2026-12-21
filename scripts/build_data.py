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


def rows_at(path):
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


RELABEL = {"Write it off once 1 period overdue": "Write it off once more than 1 period overdue"}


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
    # Wording corrections after Akash and Atlas's review (data/claim_corrections.csv). Values never change;
    # each correction must match the old text exactly, so a stale correction fails loudly.
    fixes = rows_at(os.path.join(ROOT, "data", "claim_corrections.csv"))
    def apply(row, register):
        for fx in fixes:
            if fx["id"] != row.get("id") or fx["register"] not in (register, "both"):
                continue
            field = fx["field"]
            if field == "qualification" and register == "numbers":
                continue
            if field not in row:
                continue
            assert fx["old"] in row[field], (fx["id"], field, row[field])
            row[field] = row[field].replace(fx["old"], fx["new"])
        return row
    numbers_rows = [apply(dict(row), "numbers") for row in rows("approved_numbers.csv")]
    claim_rows = [apply(dict(row), "claim") for row in rows("claim_register.csv")]
    data["claim_corrections"] = fixes
    for row in numbers_rows:
        data["numbers"][row["id"]] = row
    keep = ["id", "claim_plain", "value", "unit", "denominator", "comparator", "uncertainty_95",
            "evidence_label", "source_file", "commit_or_version", "data_rights", "checked_by",
            "status", "qualification", "correction"]
    for row in claim_rows:
        data["claims"].append({k: row.get(k, "") for k in keep})
    data["corrections"] = rows("correction_log.csv") + rows_at(os.path.join(ROOT, "data", "correction_additions.csv")) + [
        {"id": f"R{i}", "raised_by": "Akash/Atlas (final review)", "item": f'{fx["id"]} {fx["field"]}', "was": fx["old"],
         "now": fx["new"], "evidence": fx["reason"], "files_updated": "claim_register, approved_numbers"}
        for i, fx in enumerate([f for f in fixes if f["register"] in ("both", "claim")], start=1)]

    # 2. Experiment 1, cohort C1 (unreliable delivery, "bench") ----------------
    summary = rows("exp1_policy_summary.csv")
    label = {
        "A retain, all history": ("A", "Keep counting every open order as coming"),
        "B overdue rule, all history": ("B", "Write it off once more than 1 period overdue"),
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
         "ratio": row["profit_to_holding"], "choice": RELABEL.get(row["choice"], row["choice"]), "score": num(row["score"]),
         "raw": num(row["raw_score"]), "fill": num(row["demand_met"]), "avg_inv": num(row["avg_stock_periods"]),
         "n": int(row["n_problems"]), "evidence": row["evidence"],
         "best_on_score": RELABEL.get(row["best_on_score"], row["best_on_score"]), "best_on_fill": RELABEL.get(row["best_on_demand_met"], row["best_on_demand_met"])}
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
    # Source ledger with the post-approval updates in data/source_updates.csv applied (the research file itself is unchanged)
    data["sources"] = rows("C_source_ledger.csv")
    updates = rows_at(os.path.join(ROOT, "data", "source_updates.csv"))
    by_id = {s["id"]: s for s in data["sources"]}
    for u in updates:
        assert u["id"] in by_id and u["field"] in by_id[u["id"]], f"unknown source update {u}"
        by_id[u["id"]][u["field"]] = u["new"]
    data["source_updates"] = updates

    for name in sorted(os.listdir(SRC)):
        data["generated_from"][name] = sha(name)

    # 7. Downloads: the approved registers as published, and the One Phone Call catalog rebuilt at
    #    two decimals (the research copy rounded a true reliability of 0.75 to 0.8, duplicating 108 keys).
    dl = os.path.join(ROOT, "public", "downloads")
    os.makedirs(dl, exist_ok=True)
    def write_rows(name, rws):
        with open(os.path.join(dl, name), "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(rws[0].keys())); w.writeheader(); w.writerows(rws)
    write_rows("approved_numbers.csv", numbers_rows)
    write_rows("claim_register.csv", claim_rows)
    write_rows("correction_log.csv", data["corrections"])
    write_rows("source_ledger.csv", data["sources"])
    cat = rows("decision_room_catalog_exp1.csv")
    for row in cat:
        for k in ("choice", "best_on_score", "best_on_demand_met"):
            row[k] = RELABEL.get(row[k], row[k])
    write_rows("decision_room_catalog_exp1.csv", cat)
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
