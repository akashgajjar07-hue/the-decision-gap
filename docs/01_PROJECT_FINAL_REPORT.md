# 01 · Project final report

> **Written before publication (21 December 2026).** Current status: published. Website: https://akashgajjar07-hue.github.io/the-decision-gap/ · Repository: https://github.com/akashgajjar07-hue/the-decision-gap

**Project 08 — The Decision Gap.** *What would change the answer?*
Part of *The Intelligent Chain*, an independent supply chain portfolio by Akash Gajjar. Version 1.0.0-rc.1, 21 December 2026.

## 1. Purpose

Planning tools give recommendations. Whether a recommendation is right depends on what the tool knows, what it assumes and what nobody has checked. The project asks one practical question of a supply chain decision: before buying a smarter model, which part of the decision is failing — the facts, how they are read, the method, or the goal?

It answers with two new simulated experiments, a re-reading of seven earlier portfolio projects, a six-question checklist built on Decision Quality, and an interactive website that lets a visitor see each mechanism before the statistics.

## 2. Business questions

1. **The Order That Never Came.** When a purchase order is overdue, should the plan keep counting it as stock on its way?
2. **One Phone Call.** Is it worth paying, or waiting, to confirm one piece of information before committing a plan?
3. **Seven investigations.** In Akash's seven earlier projects, what was the real lever: a missing fact, the goal, a constraint, or the method?

## 3. Methods (plain language)

- **Experiment one** (confirmatory synthetic, protocol frozen 20 Dec 2026 11:25 UTC before results were seen). Thousands of small inventory problems in the style of the published InventoryBench benchmark. A standard order-up-to formula orders up to a target *inventory position* (shelf stock + open orders − commitments). Unreliable-delivery cohort: orders take 1, 2 or 3 periods or never arrive, against a promise of 2. 1,000 demand paths (40 demand-pattern variants × 25 draws) × 3 profit-to-holding-cost ratios (1:1, 4:1, 19:1) = 3,000 problems, 50 periods each. Five policies compared on the same problems; 95% bootstrap intervals over the 1,000 paths. A second cohort (1,200 problems) has *severe delays and no losses*: 40% of orders take 5 to 10 periods (3 to 8 periods overdue).
- **Score.** Profit divided by an idealised reference (all demand sold, no holding cost) = 1; not necessarily reachable; losses floored at 0 (unfloored values are kept in the tables).
- **Experiment two** (confirmatory synthetic in a limited sense: fresh draws of one model). The planning engine from Project 04, *Against the Current* (a fictional UAE importer, five containers K1–K5 on three ship lines during a Strait of Hormuz disruption: wait for the home port or divert to Khor Fakkan; ship lines may refuse a diversion). Expected costs from 10 batches × 2,000 scoring draws per setting. Value of a truthful answer = expected cost without asking − expected cost with the answer. 756 believed-versus-true reliability states. Case A: 3 Khor Fakkan truck slots for the five decisions; Case B adds two fixed boxes (K6, K7), leaving 2.
- **Benchmark reproduction.** All ten published InventoryBench scores rebuilt from the authors' stored orders (pinned commit 62b1f11).
- **Seven projects** re-checked against their committed outputs at pinned commits.
- No human participants were studied and no AI system was run in any experiment.

## 4. Findings

| Finding | Result | Evidence |
|---|---|---|
| Reading an overdue order as lost (written off once **more than one period overdue**) | Mean demand served **22.4% → 64.2%** (+41.8 percentage points; not a 41.8% rise, not a profit figure). Score 0.192 → 0.466, **+0.274** (95% 0.267 to 0.281); positive in all 40 demand-pattern variants | Confirmatory synthetic |
| Why it worked | The cut-off matches what was known about this simulated supplier: a late order is at most one period late, so the rule cannot write off an order that later arrives (a perfect lost-order detector by construction) | Stated limitation |
| Truthful supplier answer on top of the rule | **+0.009** (0.007 to 0.011): real but small; equivalence within ±0.01 not established | Confirmatory synthetic |
| Believing a fallible supplier as certain | 90% right: −0.019; 70% right: −0.089 versus the rule alone | Confirmatory synthetic |
| Same rule when late orders do arrive | Average −0.027; by economics: **−0.185 at 1:1** (harms), +0.008 at 4:1 (unclear, −0.000 to +0.016), **+0.097 at 19:1** (helps). Demand met 57% → 71% but stock 0.28 → 0.80 periods of demand (about 2.9×) | Exploratory split of a confirmatory test |
| Weighting each order by its learned chance of arriving | +0.004 versus the hard rule on average over 8 scenarios (+0.039 in severe delay alone); best in only 8 of 24 settings | Confirmatory synthetic |
| One true answer from ship line N1 (Case B, 30% refusal) | **AED 5,080** gross expected value (5,015 to 5,144) against AED 84,985 without asking; about AED 79,905 implied (derived); before the cost and delay of asking. S2 AED 1,659; S1 AED 1,200 | Confirmatory, one model |
| Acting on a 60%-reliable answer as if 90% reliable | About **AED 2,940** extra expected cost | Confirmatory, one model |
| Where trust stops paying | Break-even reliability for an answer acted on as certain ranged **51% to 96%** across 18 settings: no universal threshold | Confirmatory, one model |
| Waiting has a cost | Asking stops paying if the chance of losing the booking while waiting exceeds about 16% (Case B) or 6% (Case A) | Confirmatory, one model |
| Published benchmark | Accounting alone moves the standard formula from 0.445 to 0.521 inside the authors' own scoring script; most of the published 0.09 gap to the best hybrid AI agent (0.538) is accounting, not ordering | Reproduced + our re-analysis |
| Seven projects | The lever was more often a missing fact, the goal or a constraint than the method itself. Illustrative; the projects do not independently validate the framework | Reproduced from the repositories |

## 5. Limitations

- Every experiment number is simulated. No real company's orders, no human participants, no AI system tested.
- Experiment one's cut-off encodes knowledge of the simulated supplier; it is not a general rule. Experiment two uses one fictional importer, assumed costs, penalties and refusal behaviour; expected cost is not a cash saving.
- The split by cost setting in the severe-delay cohort was not in the frozen protocol (exploratory).
- Experiment 3 (an external dataset on Zenodo) was **blocked**: the files could not be obtained and checked.
- Several published sources were read as abstracts only; the Evidence Room shows each source's access level.

## 6. Conclusions

1. How a system *reads* one fact (an overdue order) mattered far more in these problems than any change of method.
2. The same reading can help or harm depending on supplier behaviour and business economics; the cut-off is a business decision that someone should own.
3. Information has value only when it could change the plan, arrives in time and is trusted no more than it deserves.
4. A practical checklist — objective, information, interpretation, method, options, judgement and accountability — finds these failures before money is spent on a smarter model.

## 7. Credits

Akash Gajjar directed the project, chose its questions and approved each stage. AI tools (ChatGPT and Claude) carried out much of the research, simulation code, re-analysis, writing, website code and testing under his direction. All site visuals are original and made in code.
