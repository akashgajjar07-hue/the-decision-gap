// The warehouse teaching model (illustrative, not the experiment's simulator).
// Deliberately simple: demand 60 a period, target position 220, every new order takes 2 periods.
// The 200-unit order O1 is promised for period 2. "lost": never arrives. "late": arrives in period 7.
// "ontime": arrives in period 2, as promised.
export type Truth = 'ontime' | 'lost' | 'late';
export type Rule = 'keep' | 'writeoff';
export interface Ord { q: number; due: number; arr: number | null; id: string; placed: number }
export interface Step {
  t: number;
  /** on the shelf at the start of the period, after this period's deliveries were put away */
  start: number;
  served: number;
  /** on the shelf at the end of the period (after demand), when the plan decides */
  end: number;
  /** units the plan counts as on order when it decides (end of period, before ordering) */
  counted: number;
  /** inventory position before ordering = end + counted */
  pos: number;
  /** units ordered at the end of this period */
  order: number;
  /** demand not met, cumulative to the end of this period */
  missed: number;
  /** open orders when the plan decides, before this period's new order, with whether each is counted */
  pipe: (Ord & { counted: boolean })[];
  o1: 'transit' | 'overdue' | 'written' | 'arrived' | 'gone';
  // added for the redesigned illustration (all derived from the same simulation)
  /** on the shelf at the start of the period, before deliveries (= previous period's end) */
  opening: number;
  /** deliveries that arrived this period */
  arrivals: { id: string; q: number }[];
  inbound: number;
  demand: number;
  /** demand not met this period */
  unmet: number;
}
export const TEACH = { D: 60, TARGET: 220, LEAD: 2, N: 11, O1: 200, O1_DUE: 2, LATE_ARR: 7, START: 20 };

export function simulate(truth: Truth, rule: Rule): Step[] {
  const { D, TARGET, LEAD, N } = TEACH;
  let onhand = TEACH.START, missed = 0;
  const pipe: Ord[] = [{ q: TEACH.O1, due: TEACH.O1_DUE, arr: truth === 'lost' ? null : truth === 'late' ? TEACH.LATE_ARR : TEACH.O1_DUE, id: 'O1', placed: 0 }];
  const out: Step[] = [];
  let o1Arrived = false;
  for (let t = 0; t < N; t++) {
    const opening = onhand;
    const arrivals: { id: string; q: number }[] = [];
    for (const o of pipe.filter(o => o.arr === t)) { onhand += o.q; arrivals.push({ id: o.id, q: o.q }); pipe.splice(pipe.indexOf(o), 1); if (o.id === 'O1') o1Arrived = true; }
    const start = onhand;
    const served = Math.min(onhand, D); onhand -= served; missed += D - served;
    const isCounted = (o: Ord) => !(rule === 'writeoff' && t - o.due > 1); // the experiment's rule: more than one period overdue
    const counted = pipe.filter(isCounted).reduce((s, o) => s + o.q, 0);
    const pos = onhand + counted, order = Math.max(0, TARGET - pos);
    const snapshot = pipe.map(o => ({ ...o, counted: isCounted(o) }));
    if (order > 0) pipe.push({ q: order, due: t + LEAD, arr: t + LEAD, id: 'P' + t, placed: t });
    const o1 = pipe.find(o => o.id === 'O1');
    const state = o1Arrived ? 'arrived' : !o1 ? 'gone' : t <= TEACH.O1_DUE ? 'transit' : (rule === 'writeoff' && t - TEACH.O1_DUE > 1 ? 'written' : 'overdue');
    out.push({ t, start, served, end: onhand, counted, pos, order, missed, pipe: snapshot, o1: state as Step['o1'],
      opening, arrivals, inbound: start - opening, demand: D, unmet: D - served });
  }
  return out;
}
