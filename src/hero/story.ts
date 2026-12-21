// The hero's research link: the open order in the gap between the two minds. Pure DOM, so it works with or without
// WebGL (poster mode, reduced motion, old browsers). The 3D scene listens to it and animates each state.
// Every number here is the illustrative teaching model (on hand 20, open order 200, target 220), never a result.

export type HeroState = 'unknown' | 'lost' | 'arrived';
export type StoryEvent = 'investigate' | 'state' | 'close';
export interface Story {
  readonly state: HeroState;
  readonly investigated: boolean;
  on(fn: (e: StoryEvent, s: HeroState) => void): void;
  investigate(): void;
}

const ON_HAND = 20, OPEN = 200, TARGET = 220;

const COPY: Record<HeroState, { gap: string; k: string; eq: string; bar: string; out: string; outIdle?: string; b: string; seg: [string, string] }> = {
  unknown: {
    k: 'The missing information',
    gap: `Open order · ${OPEN} units · overdue · status unknown`,
    eq: `<span class="l"><span class="e-k">${ON_HAND}</span> on hand + <span class="e-a">${OPEN}</span> counted as coming</span><span class="l">= <b>${ON_HAND + OPEN}</b> = target <span class="e-arrow" aria-hidden="true">→</span> <b class="e-act">order 0</b></span>`,
    bar: `Stock the formula counts: ${ON_HAND} on hand plus ${OPEN} on an overdue order, ${ON_HAND + OPEN} in total, exactly the target of ${TARGET}.`,
    outIdle: `The formula counts the overdue ${OPEN} as if they will arrive. Nobody has checked whether they will.`,
    out: `Still unknown. With nothing new to act on, the answer stays: order 0. So does the risk: if the ${OPEN} never arrive, the shelf runs short.`,
    b: '',
    seg: [`${OPEN} counted as coming`, ''],
  },
  lost: {
    k: 'Now known',
    gap: `Open order · ${OPEN} units · confirmed lost`,
    eq: `<span class="l"><span class="e-k">${ON_HAND}</span> on hand + <s>${OPEN}</s> <span class="e-l">0</span> counted</span><span class="l">= <b>${ON_HAND}</b> <span class="e-arrow" aria-hidden="true">→</span> <b class="e-act">order ${TARGET - ON_HAND}</b> to reach ${TARGET}</span>`,
    bar: `The plan stops counting the lost ${OPEN}. Position ${ON_HAND}; a new order of ${TARGET - ON_HAND} brings it back to the target of ${TARGET}.`,
    out: `Confirmed lost. The plan stops counting the ${OPEN}, so the position is ${ON_HAND} and the answer changes: order ${TARGET - ON_HAND} to get back to ${TARGET}.`,
    b: `New order · ${TARGET - ON_HAND} units`,
    seg: [`${OPEN} lost`, `New order ${TARGET - ON_HAND}`],
  },
  arrived: {
    k: 'Now known',
    gap: `Open order · ${OPEN} units · arriving, just late`,
    eq: `<span class="l"><span class="e-k">${ON_HAND}</span> on hand + <span class="e-c">${OPEN}</span> arriving late</span><span class="l">= <b>${ON_HAND + OPEN}</b> = target <span class="e-arrow" aria-hidden="true">→</span> <b class="e-act">order 0</b></span><span class="l e-why">Reorder anyway: ${ON_HAND} + ${OPEN} + ${OPEN} = <b class="e-x">${ON_HAND + 2 * OPEN}</b> → <b class="e-x">${ON_HAND + 2 * OPEN - TARGET} excess</b></span>`,
    bar: `The ${OPEN} are confirmed on the way: ${ON_HAND} plus ${OPEN} meets the target of ${TARGET}. A replacement order of ${OPEN} would take stock to ${ON_HAND + 2 * OPEN}, ${ON_HAND + 2 * OPEN - TARGET} above target.`,
    out: `Confirmed arriving, just late. The plan should still order 0. A replacement order of ${OPEN} would leave ${ON_HAND + 2 * OPEN} units against a target of ${TARGET}: ${ON_HAND + 2 * OPEN - TARGET} units of excess stock.`,
    b: `If reordered: +${OPEN} excess`,
    seg: [`${OPEN} arriving late`, `+${OPEN} excess`],
  },
};

export function initStory(): Story {
  const q = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
  const root = q('#top'), panel = q('#panel'), node = q<HTMLButtonElement>('#tGap'), inv = q<HTMLButtonElement>('#invBtn');
  const segOpen = q('#rbOpen'), segNew = q('#rbNew');
  const eq = q('#readEq'), bar = q('#readBar'), out = q('#out'), gapTxt = q('#gapTxt'), gapK = q('#gapK'), gapCta = q('#gapCta'), tB = q('#tB');
  const choices = Array.from(panel.querySelectorAll<HTMLButtonElement>('button[data-s]'));
  let state: HeroState = 'unknown', investigated = false;
  let opener: HTMLButtonElement = node;
  const fns: ((e: StoryEvent, s: HeroState) => void)[] = [];
  const emit = (e: StoryEvent) => fns.forEach(f => { try { f(e, state); } catch (err) { console.error('hero story', err); } });

  function render() {
    const c = COPY[state];
    root.dataset.state = state;
    root.classList.toggle('investigated', investigated);
    gapK.textContent = c.k;
    gapTxt.textContent = c.gap;
    gapCta.textContent = investigated ? 'Trace it again' : 'Investigate';
    eq.innerHTML = c.eq;
    bar.setAttribute('aria-label', c.bar);
    out.textContent = investigated || state !== 'unknown' ? c.out : c.outIdle!;
    tB.textContent = c.b;
    segOpen.textContent = c.seg[0]; segNew.textContent = c.seg[1];
    choices.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === state)));
  }
  function open(focus: boolean) {
    panel.hidden = false;
    node.setAttribute('aria-expanded', 'true'); inv.setAttribute('aria-expanded', 'true');
    if (focus) (choices.find(b => b.getAttribute('aria-pressed') === 'true') ?? choices[0]).focus({ preventScroll: true });
  }
  function investigate(trigger: HTMLButtonElement = node) {
    opener = trigger;
    investigated = true;
    open(true);
    render();
    emit('investigate');
  }
  function close() {
    if (panel.hidden) return;
    panel.hidden = true;
    node.setAttribute('aria-expanded', 'false'); inv.setAttribute('aria-expanded', 'false');
    const visible = opener.getClientRects().length > 0 && getComputedStyle(opener).visibility !== 'hidden';
    (visible ? opener : inv).focus({ preventScroll: true });
    emit('close');
  }
  node.addEventListener('click', () => investigate(node));
  inv.addEventListener('click', () => investigate(inv));
  choices.forEach(b => b.addEventListener('click', () => {
    // Safari may not focus a button on mouse click. Keep focus in the panel.
    b.focus({ preventScroll: true });
    const s = b.dataset.s as HeroState;
    investigated = true;
    if (s !== state) { state = s; render(); emit('state'); } else render();
  }));
  // arrow keys move between the three answers, as in a radio group
  panel.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const i = choices.indexOf(document.activeElement as HTMLButtonElement); if (i < 0) return;
    e.preventDefault();
    const n = choices[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : choices.length - 1)) % choices.length];
    n.focus(); n.click();
  });
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { e.preventDefault(); e.stopPropagation(); close(); } });
  render();
  return {
    get state() { return state; },
    get investigated() { return investigated; },
    on(fn) { fns.push(fn); },
    investigate,
  };
}
