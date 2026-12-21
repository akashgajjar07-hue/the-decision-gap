# Interview preparation: The Decision Gap

## Three-minute explanation (about 420 words)

> "My eighth portfolio project is called The Decision Gap. It asks one question: when a supply chain system gives a poor answer, what would actually change it?
>
> People's first instinct is a smarter model. I wanted to test whether the problem is often somewhere else: in a missing fact, in how a fact is read, or in the goal.
>
> The first experiment is called The Order That Never Came. Most ordering systems count every open purchase order as stock on its way. If a shipment is lost, the system keeps waiting for it and stops ordering. I built 3,000 simulated problems in the style of a published inventory benchmark, where some deliveries never arrive. Changing how an overdue order is read, writing it off once it is more than one period late, lifted the benchmark score from 0.19 to 0.47 and demand met from 22% to 64%. No new model, but not free either: that cut-off works because it matches how this simulated supplier behaves.
>
> But I didn't stop there, because in that set of problems an overdue order can only be lost; the rule can't be wrong. So I ran a second set where late orders do arrive, three to eight periods late. Now the same rule created duplicate stock. Where a missed sale cost the same as holding a unit, it clearly hurt; where a sale was worth nineteen times the holding cost, it helped. Overdue is not the same as lost, and the right answer depends on the supplier's record and on what a missed sale costs.
>
> The second experiment, One Phone Call, reuses the port-disruption model from my fourth project. Should a planner call a ship line to ask whether it will accept a diversion before deciding? In the main case, one true answer was worth about AED 5,000 in expected cost. But if the planner trusts an answer that is only 60% reliable as if it were 90% reliable, asking costs about AED 2,900 instead. The reliability needed to make trust pay ranged from 51% to 96% across settings, so there is no universal rule.
>
> I tied this together with a six-question checklist based on Decision Quality: facts, interpretation, method, objective, options, and accountability. And I connected my seven earlier projects to it: in each one the real lever was a different part of the decision.
>
> Everything is reproducible. The experiments were rerun byte-for-byte, checked with a separate program, and every number on the site is tested against its source file. I used AI tools heavily for coding, research and testing, and I directed the questions, the standards and the corrections.
>
> For a planning role, the lesson is practical: before escalating to a new system, check which part of the decision is failing."

## Thirty-second version

> "I tested whether bad planning answers need smarter models or better information. In simulations, reading an overdue order as lost, with a cut-off that matched the supplier, fixed most of the damage, until late orders did arrive, when the same rule created duplicate stock. A second experiment priced the value of one phone call to a ship line. The lesson: find what would change the answer before buying a new tool."

## Likely questions and good answers

**What did you personally do, and what did AI do?**
I set the research question, chose the two experiments, set the quality standards, reviewed the research and results with ChatGPT, and required nine methodological corrections before approving. AI tools wrote much of the simulation and website code, ran the literature search and the reruns, and drafted text under my direction. I can explain every result and its limits.

**Why simulated data and not real company data?**
I don't have access to a company's purchase orders, and a simulation lets me control the truth: I know which orders were lost and which were late, so I can measure exactly what each rule did. The cost is that the results show mechanisms, not what a specific company would save.

**What is the benchmark score?**
Profit earned divided by an idealised reference: the profit if every unit of demand were sold with no holding cost. That 1 is not necessarily reachable. Losses are floored to zero, and I report the unfloored score where losses occur. Unitless. It's from the InventoryBench benchmark, whose ten published scores I reproduced from the authors' stored results.

**Isn't writing off overdue orders obvious?**
The failure itself was noticed by the benchmark's authors. What I added is the counter-case: when the same rule meets late-but-not-lost orders, it can do real harm, and the direction depends on the cost of a missed sale. That's the practical question a planner faces. And I would never recommend writing off overdue orders automatically: it depends on the supplier's record, the cost of a duplicate and who has the authority to decide.

**How confident are you?**
The intervals are tight because there are thousands of paired problems, but they describe simulation uncertainty, not real-world uncertainty. The main results were stated before the data were generated; the split by cost ratio was exploratory and is labelled that way.

**What is value of information, in plain terms?**
How much better your expected outcome is if you learn something before deciding. If the answer wouldn't change your decision, it's worth nothing.

**Can information ever hurt?**
Not for a decision-maker who weighs it correctly. It hurts when you trust a source more than it deserves, which is what the AED 2,940 shows.

**Why didn't you compare against AI agents?**
I did reproduce the published AI-agent scores. But published comparisons use different scoring set-ups, so I only report like-for-like cells and I don't claim my rules beat AI.

**What would you do next in a real job?**
Start with an exceptions report: every open PO past its promised date, with the supplier's history of late versus lost. Then decide per supplier whether to write off, verify or wait, and track the result.

**How does this apply to SAP or another ERP?**
Most ERPs treat open POs as on-order quantity in MRP. The practical step is an exception rule or report for overdue POs, plus a supplier-confirmation field, so planners see which "on order" stock is doubtful before the next run. (Conceptual; I haven't built it in SAP.)

**What was the hardest correction?**
The severe-delay result. An early version said the rule "reduced profit"; a later one said "reward rose 18%, so profit didn't fall". Both were wrong in different ways: the 18% summed rewards on scales about thirty times apart. The honest answer is per cost ratio.

## Technical walkthrough (for a technical reviewer)

1. **Design.** 1,000 demand paths × 3 delivery patterns × 3 profit-to-holding ratios = 9,000 problems; seeds fixed; protocol frozen before generation (SHA-256 recorded). Robustness: 400 paths × 8 delay scenarios × 3 ratios.
2. **Policies.** Order-up-to with a capped base stock, varying: open-order treatment (retain, overdue write-off, supplier confirmation, probability weighting), demand window (all vs last 8), stock projection.
3. **Inference.** Paired differences, cluster bootstrap by demand path (4,000 draws), Holm adjustment over seven hypotheses; equivalence margin ±0.01 for the supplier-confirmation test.
4. **Verification.** Rerun byte-identical (16 of 16 outputs); separate C implementation matched 147,600 results; independent re-analysis with a different seed matched to three decimals.
5. **Experiment 2.** Project 04 engine at a pinned commit; solver replaced by exhaustive search over route patterns and air-freight grid; 4,000 training draws, 10 × 2,000 scoring draws; t(9) intervals.
6. **Site.** Vite + TypeScript; one data file generated from the approved CSVs; tests recompute every number typed in the page; Playwright QA at six widths.
