# The Decision Gap: a plain-English learning guide

For Akash. Read this once end to end; after that you should be able to explain every chart on the site without notes.

## 1. The idea in one sentence

When a planning system gives a bad answer, the fix is often not a smarter model but a better fact, a better reading of a fact, or a clearer goal; the skill is knowing which.

## 2. Inventory position, the number everything hangs on

Ordering systems decide how much to buy from the **inventory position**:

> stock on the shelf + orders on their way − stock already promised

If the position is below a target, they order the difference. This is the **order-up-to** rule. It is everywhere because it is simple and usually right.

The weak spot is "orders on their way". The system only sees an open purchase order. It cannot see whether the goods are on a truck, stuck in customs, or lost. As long as the order is open, it counts as stock.

**Teaching example (on the site):** 20 on the shelf + 200 recorded as coming = 220, which meets the target of 220, so order 0. If the 200 are lost, the right order is 200. If they are only late, ordering 200 creates duplicate stock. The data cannot tell you which.

## 3. Experiment 1: The Order That Never Came

**Set-up.** Thousands of small simulated inventory problems in the style of a published benchmark (InventoryBench). Each has a demand history, a supplier that promises delivery in 2 periods, and a profit and holding cost. The same formula orders in each one. We change one thing at a time and score every version on the same problems.

**The score.** Profit earned ÷ an idealised reference: the profit if every unit of demand were sold with no holding cost. So 0 = no profit (a loss is also shown as 0; the unfloored score is reported where losses occur), and 1 = the idealised reference, which no policy may reach. It is unitless. Never call 0.466 "46.6% profit".

**Result 1 (lost orders possible).** In 3,000 problems where some orders never arrive:

| Reading of the open order | Score | Demand met |
|---|---|---|
| Keep counting it as coming | 0.192 | 22% |
| Write it off once more than 1 period overdue | 0.466 | 64% |
| Ask the supplier, answer always true | 0.475 | 67% |
| Believe a supplier right 90% of the time | 0.447 | 60% |
| Believe a supplier right 70% of the time | 0.377 | 48% |

What to say: *"Changing how the system reads an overdue order recovered most of the damage, because the cut-off matched how this supplier behaves. A truthful supplier answer added a little more, +0.009. Trusting a fallible supplier as if it were always right did worse than the simple rule."*

**The honest catch.** In these problems an order takes at most 3 periods or never arrives, against a promise of 2. So an order more than one period overdue can only be lost. The rule is a perfect lost-order detector *by construction*. That is why we ran a second set.

**Result 2 (late but never lost).** 1,200 problems where 40% of orders take 5 to 10 periods against a promise of 2, so they arrive 3 to 8 periods overdue, and none is lost. Now the rule writes off orders that are still coming and reorders:

| Profit : holding cost | Change in score from the rule | Reading |
|---|---|---|
| 1 : 1 | −0.185 (−0.197 to −0.174) | harms |
| 4 : 1 | +0.008 (−0.000 to +0.016) | unclear |
| 19 : 1 | +0.097 (+0.092 to +0.102) | helps |

Demand met rose from 57% to 71%, but average stock nearly tripled (0.28 → 0.80 periods of demand). Whether that is better depends on the objective. What to say: *"Overdue is not the same as lost. The same rule that fixed one world damaged another. The answer depended on the supplier's delivery record and on what a missed sale costs."*

**Why the average hides it.** Averaged over all three cost settings the rule lowered the score by 0.027. That average mixes a large harm and a solid gain. Always look at the split.

## 4. Experiment 2: One Phone Call

**Set-up.** The planning engine from Project 04: a fictional UAE importer with five containers at sea during a disruption. For each container: wait for the home port, or divert to Khor Fakkan (which a ship line may refuse). The planner can also fly some stock in.

**Value of information.** Compare the expected cost of the best plan *without* an answer with the expected cost of the best plan *after* learning one ship line's answer. The difference is what the answer is worth. If the answer would not change the plan, it is worth zero.

**Result.** Case B, 30% refusal: planning without asking costs AED 84,985 in expectation. A true answer from N1 saves AED 5,080 (5,015 to 5,144) before the cost of the call. Knowing only the general refusal rate was worth about AED 786: the specific answer was worth about six times more.

**Wrong answers.** If N1's desk is really right 60% of the time but you act as if it were 90% right, asking costs you AED 2,940 more than not asking. The break-even point (below which trusting the answer loses money) ranged from 51% to 96% across 18 tested settings. An earlier draft said "75% is enough"; that was one cell and was withdrawn.

**Important nuance.** In theory, a planner who weighs a source by its *true* reliability, and is free to ignore it, should not lose on average before the cost of asking. That holds only if the model is right, the answer is used well and there are no hidden costs of asking or waiting. In this experiment the loss comes from **misjudging the source**.

## 5. The six questions

A practical checklist built on Decision Quality (Spetzler, Winter and Meyer, 2016). For any decision, ask "what would change the answer?" of each:

1. **Facts.** What do we know, and what is uncertain?
2. **Interpretation.** Does the model read the facts correctly? (overdue ≠ lost)
3. **Method.** Is the rule or algorithm fit for this situation?
4. **Objective.** What are we trying to improve? (service or stock?)
5. **Options and constraints.** What is feasible, safe and permitted?
6. **Judgement and accountability.** Who checks the assumptions and signs for the decision?

Say clearly that this is a synthesis of established ideas, not a new scientific model.

## 6. What the project does *not* show

- No human participants. Nothing here measures how people decide.
- No real company's orders, no live AI system. Modelled costs are not cash savings.
- The 95% intervals are simulation uncertainty, not a forecast for a real business.
- A planned third experiment on human forecasters ("Hidden Cushion") is deferred: its data could not be obtained and checked.

## 7. Published research you can cite

- Vaccaro, Almaatouq & Malone (2024): on average human–AI teams did worse than the better of the two alone; gains are not automatic.
- Hemmer et al. (2025): teams gain when people hold information the AI lacks (the logic behind One Phone Call).
- Kesavan & Kushwaha (2020): merchants' overrides of a replenishment tool lowered profit on average; they helped only for growth-stage products.
- Fildes et al. (2009): large and downward forecast adjustments tended to help; small and upward ones often hurt.
- Sterman (1989): people under-weight stock already on order. Our formula makes the mirror-image mistake.

## 8. How the website keeps the numbers honest

Every number comes from the approved CSV files through one script; every number typed into the page text is re-checked by an automated test; every chart has a table view and a source line; every figure carries an evidence label. If someone asks "where does this number come from?", open the Evidence Room, find the claim ID, and show the source file and how it was checked.
