# Executive summary (for a supply chain analyst interview)

> **Release 1.0.0.** Current status: published. Website: https://akashgajjar07-hue.github.io/the-decision-gap/ · Repository: https://github.com/akashgajjar07-hue/the-decision-gap

**Project 08 — The Decision Gap.** Before buying a smarter planning model, find which part of the decision is failing.

**The problem (30 seconds).** A standard replenishment formula orders up to a target inventory position: stock on the shelf plus open orders. If a supplier's shipment is lost, the system still sees an open purchase order, counts it as stock on its way and orders nothing. The shelf runs empty while the plan looks healthy.

**What I tested.** In 3,000 simulated inventory problems with unreliable delivery, I compared five ways of reading an overdue order. Writing an order off once it was more than one period overdue raised the share of customer demand served from 22.4% to 64.2% — 41.8 percentage points — because the cut-off matched how this simulated supplier behaved. Then I tested where it fails: when late orders do arrive, the same rule creates duplicate stock. It harmed results when a sale earned about what a unit costs to hold for a period, and helped when a sale earned 19 times that. The rule is a business decision about service versus stock, and someone should own it.

**The second question.** Using a port-disruption planning model from an earlier project, one truthful answer from one ship line was worth about AED 5,080 of expected cost (AED 84,985 → about 79,905) before the cost of asking. But acting on a 60%-reliable answer as if it were 90% reliable added about AED 2,940 instead, and the reliability at which trust stops paying ranged from 51% to 96% across 18 settings. Information pays only if it could change the plan, arrives in time and is trusted no more than it deserves.

**What it shows about how I work.** Protocol frozen before results (recorded and hashed internally, not externally preregistered), paired comparisons with 95% intervals, an explicit comparator for every number, a claim register and correction log, and honest labels: confirmatory, exploratory, illustrative or blocked. Every number on the website is tested against its source file.

**Honest limits.** All results are simulated; no real company data, no human participants and no AI system were tested. The cut-off encodes knowledge of the simulated supplier.

**One line.** "Better decisions do not always require more intelligence. Sometimes they require a better question: what would change the answer?"
