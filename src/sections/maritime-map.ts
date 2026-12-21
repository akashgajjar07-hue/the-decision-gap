// One Phone Call: the Maritime Decision Observatory map.
// Real coastline (Natural Earth 1:10m, precomputed in maritime-coast.ts). Everything drawn on top of it is
// illustrative: the importer, the ships, their positions, the anchorage, the routes and the home port's
// position are invented for the scenario and are not tracking data. The map carries no result numbers
// except the air-freight quantities it is given from the plan (maritime.ts reads them from evidence.json).
// Labels are HTML laid over the SVG so they stay readable at every width.
import { COAST_W, COAST_H, LAND, BORDERS, project } from './maritime-coast';

export type Ship = 'VSL-N1' | 'VSL-S1' | 'VSL-S2';
export type Route = 'WAIT' | 'KF';
export const SHIPS: Ship[] = ['VSL-N1', 'VSL-S1', 'VSL-S2'];
// Which containers each ship line carries (scenario input; printed in exp2.log line 1)
export const SHIP_BOXES: Record<Ship, string[]> = { 'VSL-N1': ['K1', 'K5'], 'VSL-S1': ['K2', 'K3'], 'VSL-S2': ['K4'] };
export const short = (s: string) => s.replace('VSL-', '');

export interface MapState {
  route: Record<string, Route>;   // K1..K5 -> WAIT | KF (plan without asking)
  air: { drill: number; led: number };
  asked: Ship | null;             // the ship line whose truthful answer is known
  narrow: boolean;
}

type LL = [number, number];
const P = (ll: LL) => project(ll[0], ll[1]);
const f = (n: number) => +n.toFixed(1);

// ---------- illustrative scenario geography (lon, lat) ----------
const AT = {
  strait: [56.5, 26.6] as LL,
  kf: [56.352, 25.338] as LL,          // Khor Fakkan (real place)
  home: [55.27, 25.255] as LL,         // the home port: on the UAE Gulf coast, position illustrative
  anchorage: [56.7, 25.5] as LL,
  k6: [55.62, 25.98] as LL,
  plane: [55.05, 26.62] as LL,
  planeNarrow: [56.14, 26.66] as LL,
};
const SHIP_AT: Record<Ship, { ll: LL; rot: number; moving: boolean }> = {
  'VSL-N1': { ll: [56.6, 25.62], rot: -28, moving: false },
  'VSL-S2': { ll: [56.8, 25.42], rot: -12, moving: false },
  'VSL-S1': { ll: [57.86, 25.12], rot: 186, moving: true },
};
// lane to the home port once the strait reopens (all in open water)
const LANE: LL[] = [[56.72, 25.6], [56.8, 26.05], [56.68, 26.42], [56.48, 26.57], [56.15, 26.47], [55.85, 26.2], [55.55, 25.78], [55.33, 25.4], [55.27, 25.29]];
const DIVERT: Record<Ship, LL[]> = {
  'VSL-N1': [[56.585, 25.6], [56.5, 25.47], [56.4, 25.37]],
  'VSL-S2': [[56.77, 25.41], [56.58, 25.36], [56.4, 25.34]],
  'VSL-S1': [[57.82, 25.12], [57.3, 25.18], [56.8, 25.26], [56.4, 25.335]],
};
const APPROACH_S1: LL[] = [[57.82, 25.13], [57.35, 25.33], [56.88, 25.5]];
// where each ship line's route badge sits
const BADGE: Record<Ship, LL> = { 'VSL-N1': [56.56, 25.55], 'VSL-S2': [56.6, 25.36], 'VSL-S1': [57.56, 25.15] };
const ROAD: LL[] = [[56.34, 25.335], [56.2, 25.3], [56.02, 25.26], [55.8, 25.2], [55.6, 25.16]];

// smooth path through points (Catmull-Rom -> cubic)
function smooth(pts: [number, number][]) {
  if (pts.length < 3) return `M${pts.map(p => p.map(f).join(',')).join('L')}`;
  const at = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  let d = `M${f(pts[0][0])},${f(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])},${f(p2[1])}`;
  }
  return d;
}
const path = (lls: LL[]) => smooth(lls.map(P));

// ---------- vessel illustrations ----------
const BOXC = ['#6C7C9C', '#7E6E86', '#5E808B', '#8994AB', '#6E6F86', '#57708F', '#857A8E'];
// plan view (from above), bow pointing +x, centred on 0,0
function shipTop(id: string, moving: boolean) {
  let c = '';
  for (let b = 0; b < 8; b++) for (let r = 0; r < 2; r++) {
    const x = -27 + b * 7.2, y = r ? 0.7 : -6.4;
    c += `<rect x="${f(x)}" y="${y}" width="6.4" height="5.7" rx=".6" fill="${BOXC[(b * 3 + r * 5 + id.length) % BOXC.length]}"/>`;
  }
  const wake = moving ? `<g class="mo-wake" fill="none" stroke="rgba(227,235,244,.28)" stroke-linecap="round"><path d="M-46,-5 C-70,-9 -96,-14 -124,-20" stroke-width="2.2"/><path d="M-46,5 C-70,9 -96,14 -124,20" stroke-width="2.2"/><path d="M-48,0 L-110,0" stroke-width="5" stroke="rgba(227,235,244,.08)"/></g>` : '';
  return `${wake}<ellipse cx="2" cy="3" rx="50" ry="13" fill="rgba(1,4,14,.55)" filter="url(#moBlur)"/>
    <path d="M-44,-9 L28,-9 C38,-9 46,-4 49,0 C46,4 38,9 28,9 L-44,9 C-47,6 -47,-6 -44,-9Z" fill="url(#moHull)" stroke="rgba(227,235,244,.55)" stroke-width="1"/>
    <path d="M-41,-7.3 L27,-7.3 C35,-7.3 41,-3.5 43.5,0 C41,3.5 35,7.3 27,7.3 L-41,7.3Z" fill="#1A2440"/>
    ${c}
    <rect x="-41" y="-8" width="9.5" height="16" rx="1.5" fill="#E3EBF4"/><rect x="-39.6" y="-10.6" width="4.2" height="21.2" rx="1" fill="#C9D3E2"/>
    <rect x="-40" y="-5.5" width="7.5" height="11" rx="1" fill="#AEBBD0"/><circle cx="-36.5" cy="0" r="1.6" fill="#7D8BA6"/>
    <path d="M30,-4 L40,0 L30,4" fill="none" stroke="rgba(227,235,244,.35)" stroke-width="1"/>`;
}
// side profile, used in the ledger and the branch panel (viewBox 0 0 132 44)
export function shipSide(cls = '') {
  let c = '';
  const stacks = [3, 4, 4, 3, 4, 3, 4, 3];
  stacks.forEach((n, i) => { for (let j = 0; j < n; j++) c += `<rect x="${30 + i * 10.6}" y="${26 - (j + 1) * 5.2}" width="9.8" height="4.8" fill="${BOXC[(i * 2 + j * 3) % BOXC.length]}"/>`; });
  return `<svg class="mo-side ${cls}" viewBox="0 0 132 44" aria-hidden="true" focusable="false">
    <path d="M4,26 L124,26 L118,38 C116,40 114,40.5 111,40.5 L16,40.5 C12,40.5 9,39 7,36Z" fill="#2B3A5E"/>
    <path d="M6.5,34 L120.6,34 L118,38 C116,40 114,40.5 111,40.5 L16,40.5 C12,40.5 9,39 7,36Z" fill="#17203A"/>
    <path d="M4,26 L124,26" stroke="#E3EBF4" stroke-width="1.2" opacity=".55"/>
    ${c}
    <rect x="10" y="8" width="16" height="18" rx="1" fill="#E3EBF4"/><rect x="8" y="8" width="20" height="3.6" rx="1" fill="#C9D3E2"/>
    <rect x="12" y="13" width="12" height="2.4" fill="#4A5774"/><rect x="12" y="18" width="12" height="2.4" fill="#4A5774"/>
    <rect x="19" y="2" width="3" height="6" fill="#A9B6CC"/></svg>`;
}

// ---------- pins (HTML labels over the SVG) ----------
interface Pin { x: number; y: number; html: string; cls: string; place?: 'above' | 'below' | 'left' | 'right' | 'center'; ship?: Ship; group?: string; wide?: boolean; label?: string }

export interface Drawn { svg: string; pins: Pin[]; view: [number, number, number, number]; alt: string }

export function drawMap(st: MapState): Drawn {
  // crop: the whole region when wide, the strait and Khor Fakkan when narrow
  const view: [number, number, number, number] = st.narrow
    ? (() => { const [x0, y0] = project(56.02, 26.97), [x1, y1] = project(57.97, 25.0); return [f(x0), f(y0), f(x1 - x0), f(y1 - y0)]; })()
    : [0, 0, COAST_W, COAST_H];
  const g: string[] = [];
  const pins: Pin[] = [];
  const [sx, sy] = P(AT.strait), [kx, ky] = P(AT.kf), [hx, hy] = P(AT.home), [ax, ay] = P(AT.anchorage);

  // defs
  g.push(`<defs>
    <linearGradient id="moSea" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0F2A63"/><stop offset=".55" stop-color="#0B1F4D"/><stop offset="1" stop-color="#06122F"/></linearGradient>
    <radialGradient id="moDeep" cx=".78" cy=".72" r=".55"><stop offset="0" stop-color="#030A1E" stop-opacity=".85"/><stop offset="1" stop-color="#030A1E" stop-opacity="0"/></radialGradient>
    <radialGradient id="moShelf" cx=".3" cy=".45" r=".5"><stop offset="0" stop-color="#1B3E78" stop-opacity=".55"/><stop offset="1" stop-color="#1B3E78" stop-opacity="0"/></radialGradient>
    <linearGradient id="moLand" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#3B4867"/><stop offset=".6" stop-color="#2C3752"/><stop offset="1" stop-color="#222B43"/></linearGradient>
    <linearGradient id="moHull" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3A4B74"/><stop offset="1" stop-color="#1F2A48"/></linearGradient>
    <pattern id="moHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="rgba(255,138,128,.12)"/><rect width="3" height="8" fill="rgba(255,138,128,.42)"/></pattern>
    <filter id="moBlur" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="3"/></filter>
    <filter id="moGlow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
    <marker id="moArrC" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M1,1 L8,5 L1,9" fill="none" stroke="#6DE3F9" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></marker>
    <marker id="moArrA" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M1,1 L8,5 L1,9" fill="none" stroke="#FFB347" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></marker>
  </defs>`);
  // sea, depth, graticule
  g.push(`<rect x="-40" y="-40" width="${COAST_W + 80}" height="${COAST_H + 80}" fill="url(#moSea)"/><rect x="-40" y="-40" width="${COAST_W + 80}" height="${COAST_H + 80}" fill="url(#moShelf)"/><rect x="-40" y="-40" width="${COAST_W + 80}" height="${COAST_H + 80}" fill="url(#moDeep)"/>`);
  let gr = '';
  for (let lon = 55; lon <= 58; lon++) { const [x] = project(lon, 26); gr += `M${f(x)},-40V${COAST_H + 40}`; if (!st.narrow || (lon >= 56 && lon <= 57)) pins.push({ x: x + 4, y: view[1] + 6, html: `${lon}°E`, cls: 'grat', place: 'right' }); }
  for (let lat = 25; lat <= 26; lat++) { const [, y] = project(56, lat); gr += `M-40,${f(y)}H${COAST_W + 40}`; pins.push({ x: view[0] + view[2] - 6, y: y - 4, html: `${lat}°N`, cls: 'grat', place: 'left' }); }
  g.push(`<path d="${gr}" stroke="rgba(150,180,235,.10)" stroke-width="1" fill="none"/>`);
  // land: shallow-water glow, lit edge, body
  g.push(`<path d="${LAND}" fill="none" stroke="rgba(90,190,230,.22)" stroke-width="16" stroke-linejoin="round" filter="url(#moGlow)"/>`);
  g.push(`<path d="${LAND}" fill="url(#moLand)" stroke="rgba(205,225,255,.7)" stroke-width="1.2" stroke-linejoin="round"/>`);
  g.push(`<path d="${LAND}" fill="none" stroke="rgba(4,8,20,.5)" stroke-width="1" transform="translate(1.5,2)" clip-path="none" opacity=".6"/>`);
  g.push(`<path d="${BORDERS}" fill="none" stroke="rgba(169,182,204,.32)" stroke-width="1" stroke-dasharray="4 4"/>`);

  // disruption at the strait
  g.push(`<g class="mo-harm"><ellipse cx="${f(sx)}" cy="${f(sy)}" rx="46" ry="62" transform="rotate(-18 ${f(sx)} ${f(sy)})" fill="url(#moHatch)" stroke="#FF8A80" stroke-width="2" stroke-dasharray="7 5"/>
    <path d="M${f(sx - 22)},${f(sy - 22)} l44,44 M${f(sx + 22)},${f(sy - 22)} l-44,44" stroke="#FF8A80" stroke-width="5" stroke-linecap="round"/></g>`);
  pins.push({ x: sx + 52, y: sy + 16, html: '<b>Disruption</b><span>strait closed for now</span>', cls: 'harm', place: 'right' });

  // lane to the home port (after reopening) + home port
  g.push(`<path class="mo-lane" d="${path(LANE)}" fill="none" stroke="rgba(227,235,244,.42)" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/>`);
  g.push(`<g class="mo-port"><circle cx="${f(hx)}" cy="${f(hy)}" r="9" fill="#0B1430" stroke="#E3EBF4" stroke-width="2"/><circle cx="${f(hx)}" cy="${f(hy)}" r="3.5" fill="#E3EBF4"/></g>`);
  pins.push({ x: hx + 10, y: hy - 18, html: '<b>Home port</b><span>UAE Gulf coast, position illustrative</span>', cls: 'place slim', place: 'above', wide: true });
  if (st.narrow) { const [x, y] = P([56.03, 25.98]); pins.push({ x, y, html: '<b>← home port</b>', cls: 'place edge', place: 'right' }); }

  // Khor Fakkan terminal: quay, cranes, stacks; truck road inland
  g.push(`<path d="${path(ROAD)}" fill="none" stroke="rgba(227,235,244,.34)" stroke-width="3" stroke-linecap="round"/><path d="${path(ROAD)}" fill="none" stroke="#0B1430" stroke-width="1" stroke-dasharray="5 5"/>`);
  g.push(`<g class="mo-kf" transform="translate(${f(kx)},${f(ky)})">
    <rect x="-10" y="-16" width="13" height="30" rx="2" fill="#3A4766" stroke="rgba(227,235,244,.6)"/>
    ${[0, 1, 2].map(i => `<rect x="-8" y="${-13 + i * 9}" width="9" height="6.5" rx="1" fill="${BOXC[i + 2]}"/>`).join('')}
    ${[-12, 0, 12].map(dy => `<path d="M3,${dy} h12 M9,${dy - 3} v6" stroke="#E3EBF4" stroke-width="1.6" stroke-linecap="round"/>`).join('')}
  </g>`);
  pins.push(st.narrow ? { x: kx + 2, y: ky + 30, html: '<b>Khor Fakkan</b>', cls: 'place', place: 'below' } : { x: kx - 16, y: ky - 22, html: '<b>Khor Fakkan</b><span>terminal, then truck</span>', cls: 'place', place: 'left' });
  // K7 fixed: landed at Khor Fakkan by its carrier
  g.push(`<g class="mo-fixed" data-grp="fixed"><rect x="${f(kx - 34)}" y="${f(ky + 18)}" width="20" height="11" rx="1.5" fill="#46526E" stroke="#A9B6CC" stroke-dasharray="3 2"/></g>`);
  if (!st.narrow) pins.push({ x: kx - 34, y: ky + 58, html: '<b>K7 fixed</b><span>landed here by its carrier</span>', cls: 'fixed', place: 'left', group: 'fixed', label: 'K7' });
  // K6 fixed: already inside the Gulf
  { const [x, y] = P(AT.k6); g.push(`<g class="mo-fixed" data-grp="fixed" transform="translate(${f(x)},${f(y)}) rotate(-50) scale(.62)" opacity=".7">${shipTop('K6', false)}</g>`);
    pins.push({ x: x - 8, y: y - 26, html: '<b>K6 fixed</b><span>already inside the Gulf</span>', cls: 'fixed', place: 'above', group: 'fixed', label: 'K6' }); }

  // anchorage
  g.push(`<g class="mo-anch"><ellipse cx="${f(ax)}" cy="${f(ay)}" rx="84" ry="64" fill="rgba(109,227,249,.05)" stroke="rgba(227,235,244,.5)" stroke-width="1.5" stroke-dasharray="2 6" stroke-linecap="round"/></g>`);

  // routes per ship
  for (const sh of SHIPS) {
    const boxes = SHIP_BOXES[sh], div = boxes.filter(k => st.route[k] === 'KF');
    const known = st.asked === sh;
    if (sh === 'VSL-S1') g.push(`<path class="mo-r" data-ship="${sh}" d="${path(APPROACH_S1)}" fill="none" stroke="rgba(227,235,244,.45)" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/>`);
    if (div.length) {
      const d = path(DIVERT[sh]), [mx, my] = P(BADGE[sh]);
      g.push(known
        ? `<path class="mo-r conf" data-ship="${sh}" d="${d}" fill="none" stroke="#6DE3F9" stroke-width="3.6" stroke-linecap="round" marker-end="url(#moArrC)"/>`
        : `<path class="mo-r unc" data-ship="${sh}" d="${d}" fill="none" stroke="#FFB347" stroke-width="3.2" stroke-dasharray="9 7" stroke-linecap="round" marker-end="url(#moArrA)"/>`);
      pins.push({ x: mx, y: my, html: known ? `<b>✓</b><span>${div.join(', ')}: if ${short(sh)} says yes</span>` : `<b>?</b><span>${div.join(', ')}: ${short(sh)} may refuse</span>`, cls: known ? 'badge conf' : 'badge unc', place: 'center', ship: sh });
    }
  }
  // the ships themselves
  for (const sh of SHIPS) {
    const { ll, rot, moving } = SHIP_AT[sh]; const [x, y] = P(ll);
    g.push(`<g class="mo-ship${st.asked === sh ? ' is-asked' : ''}" data-ship="${sh}">
      <ellipse class="mo-ring" cx="${f(x)}" cy="${f(y)}" rx="62" ry="40" fill="rgba(109,227,249,.08)" stroke="#6DE3F9" stroke-width="2.2" transform="rotate(${rot} ${f(x)} ${f(y)})"/>
      <g transform="translate(${f(x)},${f(y)}) rotate(${rot}) scale(.95)">${shipTop(sh, moving && !st.narrow)}</g></g>`);
  }
  // ship label pins (buttons, keyboard reachable)
  const shipPin: Record<Ship, { dx: number; dy: number; place: Pin['place'] }> = {
    'VSL-N1': { dx: -36, dy: -40, place: 'left' },
    'VSL-S2': { dx: 0, dy: 28, place: 'below' },
    'VSL-S1': { dx: 0, dy: -26, place: 'above' },
  };
  for (const sh of SHIPS) {
    const [x, y] = P(SHIP_AT[sh].ll), o = shipPin[sh];
    const boxes = SHIP_BOXES[sh];
    const chips = boxes.map(k => `<em class="${st.route[k] === 'KF' ? (st.asked === sh ? 'c' : 'u') : 'w'}">${k}</em>`).join('');
    const where = sh === 'VSL-S1' ? 'on its way to the Gulf of Oman' : 'at anchor outside the strait';
    const sub = st.asked === sh ? `<span class="asked">asked · if no, ${boxes.join(' and ')} ${boxes.length > 1 ? 'wait' : 'waits'}</span>` : `<span>${where}</span>`;
    pins.push({ x: x + o.dx, y: y + o.dy, html: `<b>${short(sh)}</b>${chips}${sub}`, cls: 'ship' + (st.asked === sh ? ' is-asked' : ''), place: o.place, ship: sh,
      label: `Ship line ${short(sh)}, ${where}, carries ${boxes.join(' and ')}. ${st.asked === sh ? 'Asked. Press to go back to the plan without asking.' : `Show what asking ${short(sh)} changes.`}` });
  }
  // waiting marker at the anchorage
  const waitBoxes = (['K1', 'K2', 'K3', 'K4', 'K5'] as const).filter(k => st.route[k] === 'WAIT');
  pins.push({ x: ax + 92, y: ay - 64, html: `<i class="ic-clock" aria-hidden="true"></i><b>Waiting at anchor</b><span>${waitBoxes.join(', ')} wait for the home port</span>`, cls: 'wait', place: 'right', wide: true });

  // air freight: an arc and a plane, quantities from the plan
  const [px, py] = P(st.narrow ? AT.planeNarrow : AT.plane);
  g.push(`<g class="mo-air" data-grp="air"><path d="${st.narrow ? `M${f(px + 60)},${f(py - 90)} Q${f(px + 20)},${f(py - 30)} ${f(px)},${f(py)}` : `M${f(px - 70)},${f(py - 60)} Q${f(px + 10)},${f(py - 20)} ${f(hx - 6)},${f(hy - 22)}`}" fill="none" stroke="#B7C6FF" stroke-width="2" stroke-dasharray="2 6" stroke-linecap="round"/>
    <g transform="translate(${f(px)},${f(py)}) rotate(48) scale(1.7)"><path d="M-10,0 L-2,-1.2 L4,-9 L6.5,-9 L3,-1.2 L8,-1 L10,-3.6 L11.6,-3.6 L10.6,0 L11.6,3.6 L10,3.6 L8,1 L3,1.2 L6.5,9 L4,9 L-2,1.2Z" fill="#E3EBF4" stroke="#0B1430" stroke-width=".6" transform="rotate(180)"/></g></g>`);
  pins.push({ x: px + 22, y: py + (st.narrow ? 124 : 30), html: `<b>By air</b><span>${st.air.drill.toLocaleString('en-US')} drill kits · ${st.air.led.toLocaleString('en-US')} LED panels</span>`, cls: 'air', place: 'right', group: 'air' });

  // places and seas (real names, correct positions)
  const lab = (ll: LL, html: string, cls: string, place: Pin['place'] = 'center') => { const [x, y] = P(ll); pins.push({ x, y, html, cls, place }); };
  lab([56.72, 26.86], 'Strait of Hormuz', 'sea strong', 'right');
  lab([55.35, 26.28], 'The Gulf', 'sea');
  lab([57.5, 25.52], 'Gulf of Oman', 'sea');
  lab([57.9, 26.55], 'Iran', 'land');
  if (!st.narrow) { lab([56.15, 25.98], 'Musandam<br>(Oman)', 'land'); lab([55.62, 25.05], 'UAE', 'land'); }

  const view4 = view;
  const alt = '';
  return { svg: g.join(''), pins: pins.filter(p => p.x >= view4[0] - 4 && p.x <= view4[0] + view4[2] + 4 && p.y >= view4[1] - 4 && p.y <= view4[1] + view4[3] + 4), view, alt };
}
