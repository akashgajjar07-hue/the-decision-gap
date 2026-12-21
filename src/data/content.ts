// Narrative content: the six lenses, the seven earlier projects and the published studies.
// Every number here is checked by qa/check-numbers.mjs against the evidence file or the
// research audit of each repository (work/A_seven_projects.md), and every project figure
// names its pinned commit.

export interface Lens { id: string; name: string; q: string; change: string; example: string; dq: string; projects: string[] }
export const LENSES: Lens[] = [
  { id: 'objective', name: 'Objective', q: 'What are we actually trying to achieve?', change: 'A different goal or trade-off.',
    example: 'Under severe delay the overdue rule met more demand with almost three times the stock. Better or worse depends on what a missed sale costs.', dq: 'Clear values and trade-offs', projects: ['06', '03'] },
  { id: 'facts', name: 'Information', q: 'What do we know, what are we assuming, and what remains uncertain?', change: 'A missing or unconfirmed fact.',
    example: 'Will ship line N1 accept a diversion? One true answer was worth AED 5,080 in the modelled case.', dq: 'Relevant and reliable information', projects: ['01', '04'] },
  { id: 'interp', name: 'Interpretation', q: 'Are the available facts being represented appropriately?', change: 'The same fact, read differently.',
    example: 'An overdue order may be late, or lost. Reading it as lost repaired most of the damage, until late stock did arrive.', dq: 'Sound reasoning', projects: ['02'] },
  { id: 'method', name: 'Method', q: 'Is the current analytical technique appropriate for the problem?', change: 'A different way of calculating.',
    example: 'Using recent demand and projecting stock forward helped when deliveries took four periods, but only as a bundle with removing the order cap.', dq: 'Sound reasoning', projects: ['01', '03'] },
  { id: 'options', name: 'Options and constraints', q: 'Which alternatives are operationally feasible?', change: 'An option that appears, disappears or is forbidden.',
    example: 'Some containers cannot divert at all; a ship line can refuse. A drone that cannot fly in the weather is not an option.', dq: 'Creative, doable alternatives', projects: ['05', '07', '03'] },
  { id: 'judge', name: 'Judgement and accountability', q: 'Who is responsible for the final decision?', change: 'A person who knows something the system does not, and signs for it.',
    example: 'Nobody in our simulations is accountable; that is the point. A real planner confirms the source, records the exception and owns the trade-off.', dq: 'Commitment to action', projects: ['05'] },
];

export interface Project { id: string; title: string; slug: string; commit: string; icon: string; lever: string[]; problem: string; insight: string; figure: string; figureCheck?: string; evidence: string; evClass: string; limit: string; question: string; live: string; repo: string }
const GH = 'https://github.com/akashgajjar07-hue/', IO = 'https://akashgajjar07-hue.github.io/';
export const PROJECTS: Project[] = [
  { id: '01', title: 'Retail Floor → Planning Desk', slug: 'retail-floor-to-planning-desk', commit: '6bdd87f', icon: 'shelf', lever: ['facts', 'method'],
    problem: 'Four fictional Abu Dhabi fashion stores: replenish, transfer, mark down or hold?',
    insight: 'Sales are not demand, and the engine has a supplier delay that “nobody is told” about. A reorder point that allows for delivery variability beat a once-a-year min/max rule.',
    figure: 'Fill rate 82.4% → 89.9%; net contribution +AED 265,592 (+6.1%) against the min/max benchmark.', figureCheck: 'P01-01',
    evidence: 'Reproduced from the repository', evClass: 'rep', limit: 'Synthetic stores. The policy raises 43% more order lines; the gain disappears if each extra line costs about AED 96.',
    question: 'When should planners challenge inventory recommendations?', live: IO + 'retail-floor-to-planning-desk/', repo: GH + 'retail-floor-to-planning-desk' },
  { id: '02', title: 'Forecast vs Instinct', slug: 'forecast-vs-instinct', commit: '223c906', icon: 'wave', lever: ['interp', 'objective'],
    problem: 'Which 14-day store forecasts can a planner accept, and which need review?',
    insight: 'A machine-learning forecast was more accurate. In a re-analysis it did not reliably reduce leftover stock at equal service: accuracy is not the same as business value.',
    figure: 'Daily error 14.7% vs 17.0%; leftover stock change −15% to +11% across 95–99% service targets, every interval crossing zero.', figureCheck: 'P02-01',
    evidence: 'Exploratory re-analysis', evClass: 'expl', limit: 'Six holdout periods; real Ecuadorian store data, not UAE. The forecast did not reliably cut leftover stock; this does not mean accuracy does not matter.',
    question: 'Does a more accurate forecast always lead to a better operational decision?', live: IO + 'forecast-vs-instinct/', repo: GH + 'forecast-vs-instinct' },
  { id: '03', title: 'Grounded No More', slug: 'grounded-no-more', commit: 'b64d163', icon: 'aircraft', lever: ['options', 'objective', 'method'],
    problem: 'Which aircraft spares to hold, where, and how to respond when an aircraft is grounded?',
    insight: 'A pooled network plan cut grounded hours sharply against a deliberately naive rulebook. A hard rule still overrides the optimiser where some spares cannot be changed at outstations.',
    figure: 'Aircraft-on-ground hours 1,690 vs 210 over 20 paired histories, against a deliberately naive reference plan.', figureCheck: 'P03-01',
    evidence: 'Reproduced from stored results', evClass: 'rep', limit: 'Fictional airline. Removing about AED 0.98m of brake stock showed no detectable effect (+7.5 hours, −8.9 to +23.9), which is not proof of no effect.',
    question: 'How should planners balance availability, operational risk and inventory investment?', live: IO + 'grounded-no-more/', repo: GH + 'grounded-no-more' },
  { id: '04', title: 'Against the Current', slug: 'against-the-current', commit: 'dd92913', icon: 'ship', lever: ['facts', 'options'],
    problem: 'A fictional importer during a Hormuz disruption: wait, or divert containers to Khor Fakkan?',
    insight: 'No optimiser passed every test the project fixed in advance. Its edge depended on a fact nobody measured: how often, and how together, ship lines refuse. That fact became One Phone Call.',
    figure: 'With refusals that move together by vessel, the optimiser stayed about 6–12% cheaper than the best rule; with independent refusals of 20–40% it was no longer materially better.',
    evidence: 'Reported in the repository', evClass: 'rep', limit: 'Costs, penalties and refusal behaviour are assumed. Modelled cost is not a cash saving.',
    question: 'What happens when a mathematical plan encounters operational restrictions?', live: IO + 'against-the-current/', repo: GH + 'against-the-current' },
  { id: '05', title: 'The Last Dose', slug: 'the-last-dose', commit: '041464e', icon: 'capsule', lever: ['options', 'judge', 'facts'],
    problem: 'How a fictional Abu Dhabi hospital network keeps medicines available without stock expiring.',
    insight: 'Extra stock upstream absorbed most disruptions, but the advice reversed when the supplier lead time changed. A regulatory floor bounds what any optimiser may recommend.',
    figure: 'Extra warehouse stock cut unmet demand by about 48.5% in the base scenario; at a 30-day agent lead time the same move added shortages.',
    evidence: 'Reproduced from the repository', evClass: 'rep', limit: 'Educational simulation; fictional network. Not clinical, procurement or regulatory advice.',
    question: 'Where should analytical recommendations inform critical decisions, and what boundaries should remain?', live: IO + 'the-last-dose/', repo: GH + 'the-last-dose' },
  { id: '06', title: 'Before It Spoils', slug: 'before-it-spoils', commit: 'b9dc47b', icon: 'leaf', lever: ['objective'],
    problem: 'How much fresh food should a store order a day or two ahead?',
    insight: 'The goal mattered more than the method. Aiming lower for bread earned more, because a quarter of the bread was being thrown away.',
    figure: 'Bread at a 90% service target earned 33.8% more modelled profit than at 95% on held-out runs (AED 14,716 vs 10,997).', figureCheck: 'P06-02',
    evidence: 'Reproduced from the repository', evClass: 'rep', limit: 'Fictional stores and prices. The better “method” in that project was not compared at equal service, so goal and method are not separate levers.',
    question: 'How should planners balance availability, waste and profitability?', live: IO + 'before-it-spoils/', repo: GH + 'before-it-spoils' },
  { id: '07', title: 'Atmosphere: The Case for Flight', slug: 'the-case-for-flight', commit: 'd11e97c', icon: 'drone', lever: ['options', 'objective'],
    problem: 'Should an Abu Dhabi business deliver parcels by drone, or keep its vans?',
    insight: 'Vans won almost everywhere. Where drones were not ruled out, the honest verdict was “insufficient evidence”, naming the facts a business would need first.',
    figure: 'Compact city lane: 0 of 243 tested combinations favoured drones. Spread-out industrial lane: 6 of 243 (cautious weather limit), 15 of 243 (permissive).', figureCheck: 'P07-01',
    evidence: 'Reproduced from the repository', evClass: 'rep', limit: 'Costs and drone performance are assumptions; permission to operate unknown; safety not assessed.',
    question: 'When does new technology genuinely improve a supply chain decision?', live: IO + 'the-case-for-flight/', repo: GH + 'the-case-for-flight' },
];

export interface Study { who: string; year: string; title: string; venue: string; url: string; finding: string; population: string; useHere: string }
export const STUDIES: Study[] = [
  { who: 'Vaccaro, Almaatouq & Malone', year: '2024', title: 'When combinations of humans and AI are useful: a systematic review and meta-analysis', venue: 'Nature Human Behaviour 8(12)', url: 'https://doi.org/10.1038/s41562-024-02024-1',
    finding: 'On average, human–AI teams did worse than the better of the two working alone (effect size −0.23), most clearly in decision tasks and where the AI alone was stronger.', population: '106 experiments, 370 effect sizes, mostly lab and online studies.',
    useHere: 'Why we never assume that adding a human, or an AI, improves a decision by default.' },
  { who: 'Hemmer, Schemmer, Kühl, Vössing & Satzger', year: '2025', title: 'Complementarity in human–AI collaboration: concept, sources, and evidence', venue: 'European Journal of Information Systems 34(6)', url: 'https://doi.org/10.1080/0960085X.2025.2475962',
    finding: 'Teams gain when people hold information the AI lacks; giving people a photo the model could not see raised the complementarity effect several-fold.', population: 'Conceptual review plus a behavioural experiment.',
    useHere: 'Supports the idea behind One Phone Call: value comes from information the model does not have.' },
  { who: 'Kesavan & Kushwaha', year: '2020', title: 'Field experiment on the profit implications of merchants’ discretionary power to override data-driven decision-making tools', venue: 'Management Science (2020)', url: 'https://doi.org/10.1287/mnsc.2020.3743',
    finding: 'Merchants’ overrides of a replenishment tool lowered profit by about 5.8% on average; overrides helped only for products in their growth stage.', population: 'Field experiment with a retailer’s merchants. We read the abstract only.',
    useHere: 'Human judgement is not automatically an improvement; it helps where people know something the tool does not.' },
  { who: 'Kesavan, Kushwaha & Steele', year: '2026', title: 'Profit implications of judgmental adjustments to forecast inputs: evidence from a large-scale field experiment', venue: 'Management Science 72(1)', url: 'https://doi.org/10.1287/mnsc.2024.06321',
    finding: 'Letting merchants adjust the forecast inputs to an inventory algorithm raised profitability by 4.92% on average compared with fully automated forecasting; the benefit depended on product margin, lifecycle stage and supplier size, and better forecasts did not necessarily mean better profit.', population: 'Large-scale field experiment at a spare-parts retail chain. Two of the same authors as the 2020 study. We read the abstract only.',
    useHere: 'Read with the 2020 study: overriding the tool’s output hurt there, adjusting its inputs helped here. Where the human intervenes matters as much as whether they do.' },
  { who: 'Fildes, Goodwin, Lawrence & Nikolopoulos', year: '2009', title: 'Effective forecasting and judgmental adjustments', venue: 'International Journal of Forecasting 25(1)', url: 'https://doi.org/10.1016/j.ijforecast.2008.11.010',
    finding: 'Large and downward adjustments to statistical forecasts tended to improve accuracy; small and upward ones often made it worse.', population: 'Over 60,000 forecasts from four supply chain companies. We read the abstract and an earlier full working paper.',
    useHere: 'Planners add value when they act on real information, not habit.' },
  { who: 'Sterman', year: '1989', title: 'Modeling managerial behavior: misperceptions of feedback in a dynamic decision making experiment', venue: 'Management Science 35(3)', url: 'https://doi.org/10.1287/mnsc.35.3.321',
    finding: 'People playing a supply chain game under-weighted stock already on order, so they over-ordered and created swings.', population: 'Players of the Beer Distribution Game; average weight on stock already ordered was about a third.',
    useHere: 'Our formula makes the mirror-image mistake: it over-trusts stock on order when that stock is lost.' },
];
