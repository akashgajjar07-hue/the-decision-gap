// Decision Room scenes: three lit, isometric operational environments drawn in code.
// They illustrate the situation and the visitor's hypothetical choice. Result numbers are
// passed in from room.ts (read from evidence.json) and only appear once the outcome is shown.

export type Pt = [number, number];
interface Iso { s: number; ox: number; oy: number }
const COS = Math.cos(Math.PI / 6), SIN = 0.5;
const P = (o: Iso, x: number, y: number, z: number): Pt => [o.ox + (x - y) * o.s * COS, o.oy + (x + y) * o.s * SIN - z * o.s];
const pts = (a: Pt[]) => a.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');

// colour mixing for lit faces
const hex = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');

export interface Faces { top: string; fr: string; fl: string; stroke?: string; sw?: number; op?: number; dash?: string; cls?: string; edge?: string }

// A vertical prism over a convex footprint (x, y). Visible sides face the viewer (+x, +y).
export function prism(o: Iso, foot: Pt[], z0: number, z1: number, f: Faces) {
  const n = foot.length; const cx = foot.reduce((s, p) => s + p[0], 0) / n, cy = foot.reduce((s, p) => s + p[1], 0) / n;
  const attrs = (fill: string) => `fill="${fill}"${f.op !== undefined ? ` fill-opacity="${f.op}"` : ''}${f.stroke ? ` stroke="${f.stroke}" stroke-width="${f.sw ?? 1}" stroke-linejoin="round"` : ''}${f.dash ? ` stroke-dasharray="${f.dash}"` : ''}`;
  let out = '';
  for (let i = 0; i < n; i++) {
    const a = foot[i], b = foot[(i + 1) % n];
    let nx = b[1] - a[1], ny = -(b[0] - a[0]);
    const mx = (a[0] + b[0]) / 2 - cx, my = (a[1] + b[1]) / 2 - cy;
    if (nx * mx + ny * my < 0) { nx = -nx; ny = -ny; }
    if (nx + ny <= 1e-6) continue;
    const L = Math.hypot(nx, ny); const px = Math.max(0, nx / L), py = Math.max(0, ny / L);
    const col = mix(f.fr, f.fl, py / (px + py || 1));
    out += `<polygon points="${pts([P(o, a[0], a[1], z0), P(o, b[0], b[1], z0), P(o, b[0], b[1], z1), P(o, a[0], a[1], z1)])}" ${attrs(col)}/>`;
  }
  out += `<polygon points="${pts(foot.map(p => P(o, p[0], p[1], z1)))}" ${attrs(f.top)}/>`;
  if (f.edge) { // a lit top edge on the two front sides
    const t = foot.map(p => P(o, p[0], p[1], z1));
    out += `<polyline points="${pts(t)}" fill="none" stroke="${f.edge}" stroke-width="1.2" stroke-opacity=".8"/>`;
  }
  return f.cls ? `<g class="${f.cls}">${out}</g>` : out;
}
export const box = (o: Iso, x: number, y: number, z: number, w: number, d: number, h: number, f: Faces) =>
  prism(o, [[x, y], [x + w, y], [x + w, y + d], [x, y + d]], z, z + h, f);
const flat = (o: Iso, foot: Pt[], z: number, attrs: string) => `<polygon points="${pts(foot.map(p => P(o, p[0], p[1], z)))}" ${attrs}/>`;

// palettes
const STEEL: Faces = { top: '#b8c7e2', fr: '#7086b0', fl: '#46587e' };
const CARTON: Faces = { top: '#9cf0fb', fr: '#2fb8cf', fl: '#1b7f96', edge: '#d9fbff' };
const GHOST: Faces = { top: '#FFB347', fr: '#FFB347', fl: '#FFB347', op: 0.1, stroke: '#FFB347', sw: 1.4, dash: '5 4' };
const GONE: Faces = { top: '#7D8BA6', fr: '#7D8BA6', fl: '#7D8BA6', op: 0.04, stroke: '#7D8BA6', sw: 1.1, dash: '3 5' };
const NEW: Faces = { top: '#4A73F0', fr: '#4A73F0', fl: '#4A73F0', op: 0.16, stroke: '#8FA8FF', sw: 1.4, dash: '6 3' };

function defs() {
  return `<defs>
    <radialGradient id="rmSpot" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#8FB4FF" stop-opacity=".22"/><stop offset="1" stop-color="#8FB4FF" stop-opacity="0"/></radialGradient>
    <linearGradient id="rmFloor" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#26397a"/><stop offset="1" stop-color="#121d47"/></linearGradient>
    <linearGradient id="rmRoad" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a2450" stop-opacity="0"/><stop offset=".45" stop-color="#1a2450"/><stop offset="1" stop-color="#202c5c"/></linearGradient>
    <linearGradient id="rmSea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1a44"/><stop offset="1" stop-color="#0d2a66"/></linearGradient>
    <linearGradient id="rmBeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe0ff" stop-opacity=".22"/><stop offset="1" stop-color="#cfe0ff" stop-opacity="0"/></linearGradient>
    <filter id="rmBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
    <filter id="rmGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <pattern id="rmHatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><rect width="10" height="10" fill="none"/><line x1="0" y1="0" x2="0" y2="10" stroke="#E3EBF4" stroke-opacity=".22" stroke-width="3"/></pattern>
  </defs>`;
}

// labels: direct text when wide, numbered pins when narrow (the HTML key below repeats them)
export interface Label { n: number; at: Pt; text: string[]; tx: number; ty: number; lx?: number; ly?: number; anchor?: 'start' | 'end' | 'middle'; tone: 'known' | 'amber' | 'harm' | 'action' | 'plain' }
function labels(ls: Label[], compact: boolean) {
  return ls.map(l => {
    if (compact) return `<g class="rm-pin t-${l.tone}" data-k="pin${l.n}-${l.text[0]}"><circle cx="${l.at[0].toFixed(1)}" cy="${l.at[1].toFixed(1)}" r="23"/><text x="${l.at[0].toFixed(1)}" y="${(l.at[1] + 10).toFixed(1)}" text-anchor="middle" font-size="28">${l.n}</text></g>`;
    const a = l.anchor ?? 'start';
    return `<g class="rm-lab t-${l.tone}" data-k="lab${l.n}-${l.text[0]}"><path d="M${l.at[0].toFixed(1)},${l.at[1].toFixed(1)} L${l.lx ?? (a === 'end' ? l.tx + 4 : l.tx - 4)},${l.ly ?? l.ty - 5}" class="lead"/><circle cx="${l.at[0].toFixed(1)}" cy="${l.at[1].toFixed(1)}" r="3.5" class="dot"/>
      ${l.text.map((s, i) => `<text x="${l.tx}" y="${l.ty + i * 19 + (i ? 2 : 0)}" text-anchor="${a}" font-size="${i ? 14 : 16}" class="${i ? 'ls' : 'lm'}">${s}</text>`).join('')}</g>`;
  }).join('');
}

// small iso truck heading +y (towards the dock)
function truck(o: Iso, x: number, y: number, z: number, mode: 'amber' | 'lost' | 'late' | 'plain' | 'cobalt') {
  const trailer: Faces = mode === 'lost' ? { top: '#FF8A80', fr: '#FF8A80', fl: '#FF8A80', op: 0.06, stroke: '#FF8A80', sw: 1.5, dash: '5 4' }
    : mode === 'cobalt' ? NEW
    : mode === 'plain' ? { top: '#d5def0', fr: '#9aa9c6', fl: '#6c7b9a', edge: '#ffffff' }
    : { top: '#ffd08a', fr: '#e7a24a', fl: '#a86d22', edge: '#fff0d6' };
  const cab: Faces = mode === 'lost' ? { ...trailer } : mode === 'cobalt' ? NEW : { top: '#eef3fb', fr: '#b4c2dc', fl: '#7d8eb0', edge: '#ffffff' };
  const sh = mode === 'lost' || mode === 'cobalt' ? '' : `<ellipse cx="${P(o, x + 0.75, y + 1.9, z)[0]}" cy="${P(o, x + 0.75, y + 1.9, z)[1] + 6}" rx="${o.s * 2.2}" ry="${o.s * 0.75}" fill="#000" opacity=".45" filter="url(#rmBlur)"/>`;
  const wheel = (wx: number, wy: number) => { const c = P(o, wx, wy, z + 0.22); return mode === 'lost' || mode === 'cobalt' ? '' : `<ellipse cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" rx="${(o.s * 0.2).toFixed(1)}" ry="${(o.s * 0.26).toFixed(1)}" fill="#0a0f1f" stroke="#2b3658"/>`; };
  return sh + wheel(x + 1.5, y + 0.5) + wheel(x + 1.5, y + 2.4) +
    box(o, x, y, z + 0.32, 1.5, 3, 1.35, trailer) +
    box(o, x + 0.05, y + 3.12, z + 0.3, 1.4, 0.95, 1.05, cab) +
    (mode === 'lost' || mode === 'cobalt' ? '' : box(o, x + 0.1, y + 3.95, z + 0.75, 1.3, 0.14, 0.5, { top: '#cfe8ff', fr: '#6fb8e8', fl: '#3c7fb5' })) + wheel(x + 1.5, y + 3.7);
}

// a customer token (cylinder-ish pawn) for the service scene
function pawn(o: Iso, x: number, y: number, tone: 'plain' | 'served' | 'missed') {
  const b = P(o, x, y, 0), hd = P(o, x, y, 0.95);
  const fill = tone === 'served' ? '#6DE3F9' : tone === 'missed' ? 'none' : '#8C9AB8';
  const stroke = tone === 'missed' ? '#FF8A80' : 'none';
  const r = o.s * 0.26;
  return `<g class="pawn ${tone}"><ellipse cx="${b[0].toFixed(1)}" cy="${(b[1] + 2).toFixed(1)}" rx="${r * 1.5}" ry="${r * 0.7}" fill="#000" opacity=".35"/>
    <path d="M${(b[0] - r).toFixed(1)},${b[1].toFixed(1)} L${(b[0] - r * 0.6).toFixed(1)},${(hd[1] + r * 1.1).toFixed(1)} L${(b[0] + r * 0.6).toFixed(1)},${(hd[1] + r * 1.1).toFixed(1)} L${(b[0] + r).toFixed(1)},${b[1].toFixed(1)} Z" fill="${fill}" fill-opacity="${tone === 'missed' ? 0 : 0.85}" stroke="${stroke}" stroke-width="1.6" ${tone === 'missed' ? 'stroke-dasharray="3 3"' : ''}/>
    <circle cx="${hd[0].toFixed(1)}" cy="${hd[1].toFixed(1)}" r="${(r * 0.75).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.6" ${tone === 'missed' ? 'stroke-dasharray="3 3"' : ''}/></g>`;
}

// racking with 4 bays x 3 levels along y; slot contents decided by the caller
type Slot = 'full' | 'ghost' | 'gone' | 'new' | 'empty';
function rack(o: Iso, x0: number, y0: number, slots: Slot[], depth = 1.3) {
  const bay = 1.25, lv = [0.12, 1.12, 2.12], top = 3.12;
  let out = '';
  // back uprights and decks
  for (let b = 0; b <= 4; b++) out += box(o, x0, y0 + b * bay - 0.06, 0, 0.12, 0.12, top, STEEL);
  for (const z of lv) out += box(o, x0, y0, z - 0.06, depth, 4 * bay, 0.06, { top: '#2c3c6a', fr: '#3b4d80', fl: '#26345c' });
  // cartons, back bay first, bottom level first
  for (let b = 0; b < 4; b++) for (let l = 0; l < 3; l++) {
    const k = slots[b * 3 + l]; if (k === 'empty') continue;
    const f = k === 'full' ? CARTON : k === 'ghost' ? GHOST : k === 'gone' ? GONE : NEW;
    out += `<g class="slot s-${k}" data-k="slot${b}${l}${k}">` + box(o, x0 + 0.14, y0 + b * bay + 0.12, lv[l], depth - 0.26, bay - 0.24, 0.78, f);
    if (k === 'full') { // tape line on the front face
      const a = P(o, x0 + depth - 0.12, y0 + b * bay + 0.12, lv[l] + 0.62), c = P(o, x0 + depth - 0.12, y0 + b * bay + bay - 0.12, lv[l] + 0.62);
      out += `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${c[0].toFixed(1)}" y2="${c[1].toFixed(1)}" stroke="#d9fbff" stroke-opacity=".7" stroke-width="2"/>`;
    }
    out += '</g>';
  }
  // front uprights and beams over the cartons
  for (let b = 0; b <= 4; b++) out += box(o, x0 + depth - 0.12, y0 + b * bay - 0.06, 0, 0.12, 0.12, top, { ...STEEL, edge: '#dfe8ff' });
  for (const z of lv) out += box(o, x0 + depth - 0.1, y0, z - 0.12, 0.08, 4 * bay, 0.12, { top: '#4A73F0', fr: '#3a5fd8', fl: '#2a46a8' });
  return out;
}
const slotCentre = (o: Iso, x0: number, y0: number, b: number, l: number, depth = 1.3) => P(o, x0 + depth - 0.12, y0 + b * 1.25 + 0.62, [0.12, 1.12, 2.12][l] + 0.4);

function floor(o: Iso, x1: number, y1: number, glowAt: Pt) {
  const g = P(o, glowAt[0], glowAt[1], 0);
  return `<ellipse cx="${g[0]}" cy="${g[1]}" rx="${o.s * 9}" ry="${o.s * 5}" fill="url(#rmSpot)"/>` +
    box(o, 0, 0, -0.45, x1, y1, 0.45, { top: 'url(#rmFloor)', fr: '#0d1838', fl: '#080f27' }) +
    // floor seams and a cyan light strip along the front edges
    Array.from({ length: Math.floor(x1) - 1 }, (_, i) => { const a = P(o, i + 1, 0, 0), b = P(o, i + 1, y1, 0); return `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#8FB4FF" stroke-opacity=".07"/>`; }).join('') +
    `<polyline points="${pts([P(o, x1, 0, 0), P(o, x1, y1, 0), P(o, 0, y1, 0)])}" fill="none" stroke="#6DE3F9" stroke-opacity=".55" stroke-width="1.5" filter="url(#rmGlow)"/>`;
}

export interface SceneIn {
  id: 'late' | 'call' | 'goal'; step: number; choice?: string; goal?: string;
  p: Record<string, string>; opened: Set<string>; compact: boolean;
  result?: { fill?: number; inv?: number; value?: number };
}
export interface SceneOut { svg: string; label: string; key: { n: number; text: string; tone: string; glyph: string }[]; legend: { g: string; text: string }[] }

// ---------------- 1. Late, or lost? ----------------
function sceneLate(i: SceneIn): SceneOut {
  const o: Iso = { s: 30, ox: 200, oy: 138 };
  const record = i.opened.has('sup') ? i.p.world : '';
  const ch = i.choice;
  const slots: Slot[] = [];
  // bays 0..3 x levels 0..2; 1 slot of physical stock (20), 10 counted-as-coming (200), 1 empty
  for (let b = 0; b < 4; b++) for (let l = 0; l < 3; l++) {
    const idx = b * 3 + l;
    slots.push(idx === 9 ? 'full' : idx === 2 ? 'empty' : ch === 'write' ? 'gone' : 'ghost');
  }
  let s = defs() + floor(o, 9, 6.4, [4.5, 3]);
  // receiving zone and dock gate
  s += flat(o, [[4.9, 0.3], [8.6, 0.3], [8.6, 2.9], [4.9, 2.9]], 0.001, 'fill="url(#rmHatch)" stroke="#E3EBF4" stroke-opacity=".4" stroke-dasharray="6 5"');
  // road leaving the gate, fading into the distance
  s += flat(o, [[5.8, 0], [8.2, 0], [8.2, -12], [5.8, -12]], -0.45, 'fill="url(#rmRoad)"');
  for (let k = 0; k < 6; k++) { const a = P(o, 7, -1 - k * 1.8, -0.44), b = P(o, 7, -1.9 - k * 1.8, -0.44); s += `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#E3EBF4" stroke-opacity="${(0.4 - k * 0.06).toFixed(2)}" stroke-width="2"/>`; }
  s += box(o, 5.5, -0.15, 0, 0.25, 0.25, 2.8, STEEL) + box(o, 8.3, -0.15, 0, 0.25, 0.25, 2.8, STEEL) + box(o, 5.5, -0.15, 2.6, 3.05, 0.25, 0.3, { ...STEEL, edge: '#dfe8ff' });
  const lamp = P(o, 7, 0, 2.55); s += `<polygon points="${pts([P(o, 5.8, 0.1, 2.55), P(o, 8.2, 0.1, 2.55), P(o, 8.4, 2.6, 0), P(o, 5.6, 2.6, 0)])}" fill="url(#rmBeam)"/><circle cx="${lamp[0]}" cy="${lamp[1]}" r="4" fill="#cfe0ff" filter="url(#rmGlow)"/>`;
  // the overdue truck far up the road
  const tmode = record === 'C1' ? 'lost' : record === 'C2' ? 'late' : 'amber';
  s += `<g data-k="truck-${tmode}" class="rm-truck">${truck(o, 6.25, -9.4, -0.45, tmode)}</g>`;
  const beacon = P(o, 7, -7.9, 2.3);
  s += `<g data-k="beacon-${tmode}" aria-hidden="true" class="rm-beacon t-${record === 'C1' ? 'harm' : 'amber'}"><circle cx="${beacon[0].toFixed(1)}" cy="${beacon[1].toFixed(1)}" r="15"/><text x="${beacon[0].toFixed(1)}" y="${(beacon[1] + 6).toFixed(1)}" text-anchor="middle" font-size="18">${record === 'C1' ? '✕' : record === 'C2' ? '⏱' : '?'}</text></g>`;
  // decision overlays
  if (ch === 'write') s += `<g data-k="reorder" class="rm-new">${truck(o, 6.25, -4.2, -0.45, 'cobalt')}</g>`;
  if (ch === 'ask') { const a = P(o, 7, 1.4, 1.2), b = P(o, 7, -6.4, 1.8); s += `<g data-k="call" class="rm-call" aria-hidden="true"><path d="M${a[0].toFixed(1)},${a[1].toFixed(1)} Q${((a[0] + b[0]) / 2 + 60).toFixed(1)},${((a[1] + b[1]) / 2).toFixed(1)} ${b[0].toFixed(1)},${b[1].toFixed(1)}"/><circle cx="${a[0].toFixed(1)}" cy="${a[1].toFixed(1)}" r="13"/><text x="${a[0].toFixed(1)}" y="${(a[1] + 5).toFixed(1)}" text-anchor="middle" font-size="15">☎</text></g>`; }
  s += rack(o, 0.3, 0.6, slots);
  // labels
  const L: Label[] = [
    { n: 1, at: slotCentre(o, 0.3, 0.6, 3, 0), text: ['On the shelf: 20', 'solid = physically here'], tx: 26, ty: 352, tone: 'known' },
    ch === 'write'
      ? { n: 2, at: slotCentre(o, 0.3, 0.6, 1, 2), text: ['200 no longer counted', 'removed from the count, not destroyed'], tx: 26, ty: 26, tone: 'plain' }
      : { n: 2, at: slotCentre(o, 0.3, 0.6, 1, 2), text: ['Counted as coming: 200', 'dashed = expected, not here'], tx: 26, ty: 26, tone: 'amber' },
    { n: 3, at: [beacon[0] + 4, beacon[1] + 16], text: record === 'C1' ? ['Overdue order: likely lost', 'this record: never this late'] : record === 'C2' ? ['Overdue order: late', 'this record: late, still coming'] : ['Overdue order', 'no scan since it left'], tx: 744, ty: 222, lx: 660, ly: 204, anchor: 'end', tone: record === 'C1' ? 'harm' : 'amber' },
    { n: 4, at: P(o, 6.8, 1.6, 0), text: ['Receiving dock: empty'], tx: 400, ty: 360, lx: 420, ly: 344, tone: 'plain' },
  ];
  if (ch === 'write') L.push({ n: 5, at: P(o, 7.6, -1.4, 1.2), text: ['New order: 200', 'a replacement, on its way'], tx: 744, ty: 300, lx: 660, ly: 282, anchor: 'end', tone: 'action' });
  if (ch === 'ask') L.push({ n: 5, at: P(o, 7, 1.4, 1.5), text: ['Calling the supplier'], tx: 744, ty: 300, lx: 650, ly: 284, anchor: 'end', tone: 'action' });
  s += labels(L, i.compact);
  const key = L.map(l => ({ n: l.n, text: l.text.join(': ').replace(': solid', '. Solid').replace(': dashed', '. Dashed').replace(': excluded', '. Excluded').replace(': this record', '. This record').replace(': no scan', '. No scan').replace(': replacement', '. Replacement'), tone: l.tone, glyph: '' }));
  const label = `Warehouse scene. The rack holds one carton of physical stock (20 units) and ten dashed cartons the system ${ch === 'write' ? 'no longer counts after the write-off' : 'counts as coming (200 units)'}. The receiving dock is empty. The overdue truck is far up the road${record === 'C1' ? ' and, with this delivery record, is most likely lost' : record === 'C2' ? ' and, with this delivery record, is late but still coming' : ''}.${ch === 'write' ? ' A replacement order of 200 is on its way.' : ch === 'ask' ? ' You are calling the supplier.' : ''}`;
  return { svg: `<svg viewBox="${i.compact ? '20 36 720 330' : '0 0 760 400'}" role="img" aria-label="${label}" class="rm-svg">${s}</svg>`, label, key, legend: [
    { g: 'solid', text: 'Solid carton: stock physically on the shelf' },
    ch === 'write' ? { g: 'gone', text: 'Faint outline: written off, no longer counted (not destroyed)' } : { g: 'dashed', text: 'Dashed carton: counted as coming, not here' },
    { g: record === 'C1' ? 'harm' : 'amber', text: record === 'C1' ? 'Coral: the order is most likely lost' : 'Amber: overdue, uncertain' },
    ...(ch === 'write' || ch === 'ask' ? [{ g: 'action', text: 'Cobalt: your hypothetical action' }] : []),
  ] };
}

// ---------------- 2. Is the answer worth acting on? ----------------
function ship(o: Iso, x: number, y: number, len: number, hl: boolean, small = false) {
  const w = small ? 0.9 : 1.3, h0 = -0.25, h1 = small ? 0.35 : 0.5;
  const hull: Pt[] = [[x, y], [x + len * 0.82, y], [x + len, y + w / 2], [x + len * 0.82, y + w], [x, y + w]];
  let out = `<ellipse cx="${P(o, x + len / 2, y + w / 2, 0)[0].toFixed(1)}" cy="${(P(o, x + len / 2, y + w / 2, 0)[1] + 4).toFixed(1)}" rx="${(o.s * len * 0.55).toFixed(1)}" ry="${(o.s * 0.7).toFixed(1)}" fill="#000" opacity=".35" filter="url(#rmBlur)"/>`;
  // wake
  const wk = P(o, x - 0.2, y + w / 2, 0), wk2 = P(o, x - 2.4, y + w / 2, 0);
  out += `<path d="M${wk[0].toFixed(1)},${wk[1].toFixed(1)} L${wk2[0].toFixed(1)},${(wk2[1] - 8).toFixed(1)} M${wk[0].toFixed(1)},${wk[1].toFixed(1)} L${wk2[0].toFixed(1)},${(wk2[1] + 8).toFixed(1)}" stroke="#cfe8ff" stroke-opacity=".25" stroke-width="2" fill="none"/>`;
  out += prism(o, hull, h0, h1, hl ? { top: '#3a4c80', fr: '#e3ebf4', fl: '#9fb0cf', edge: '#ffffff' } : { top: '#2c3a63', fr: '#8a99b8', fl: '#5d6b8c' });
  // bridge at the stern
  out += box(o, x + 0.1, y + 0.15, h1, small ? 0.45 : 0.6, w - 0.3, small ? 0.8 : 1.25, hl ? { top: '#ffffff', fr: '#dfe7f5', fl: '#a9b8d4', edge: '#ffffff' } : { top: '#b7c3d9', fr: '#8a99b8', fl: '#5d6b8c' });
  // containers on deck: rows along x, two lanes along y
  const cols = ['#3855D9', '#1FA9CC', '#8097FF', '#FFA891', '#B4A2F4', '#2fb8cf'];
  const n = Math.floor((len * 0.82 - (small ? 0.8 : 1.0)) / 0.62);
  for (let k = 0; k < n; k++) for (let lane = 0; lane < 2; lane++) {
    const tiers = small ? 1 : 1 + ((k + lane) % 2);
    for (let t = 0; t < tiers; t++) {
      const c = cols[(k * 2 + lane + t) % cols.length];
      out += box(o, x + (small ? 0.8 : 1.0) + k * 0.62, y + 0.12 + lane * (w - 0.24) / 2, h1 + t * 0.42, 0.56, (w - 0.3) / 2, 0.4, { top: mix(c, '#ffffff', 0.35), fr: c, fl: mix(c, '#000000', 0.35) });
    }
  }
  return out;
}
function crane(o: Iso, x: number, y: number) {
  const st: Faces = { top: '#e3ebf4', fr: '#a9b6cc', fl: '#6f7d9c', edge: '#ffffff' };
  return box(o, x, y, 0.4, 0.14, 0.14, 3.2, st) + box(o, x + 1.1, y, 0.4, 0.14, 0.14, 3.2, st) +
    box(o, x, y + 1.0, 0.4, 0.14, 0.14, 3.2, st) + box(o, x + 1.1, y + 1.0, 0.4, 0.14, 0.14, 3.2, st) +
    box(o, x - 2.6, y + 0.4, 3.5, 4.6, 0.3, 0.22, { top: '#4A73F0', fr: '#3a5fd8', fl: '#2a46a8', edge: '#a8bcff' }) +
    box(o, x - 0.1, y - 0.05, 3.3, 1.4, 1.25, 0.25, st);
}
function sceneCall(i: SceneIn): SceneOut {
  const o: Iso = { s: 28, ox: 380, oy: 40 };
  // place things by screen position: inverse of the projection at z = 0
  const inv = (X: number, Y: number): Pt => { const a = (X - o.ox) / (o.s * COS), b = (Y - o.oy) / (o.s * SIN); return [(a + b) / 2, (b - a) / 2]; };
  const asked = i.choice === 'ask', truthKnown = i.opened.has('real');
  let s = defs() + `<rect x="0" y="0" width="760" height="380" fill="url(#rmSea)"/>`;
  for (let k = 0; k < 30; k++) { const x = (k * 137) % 740 + 10, y = (k * 71) % 300 + 70; s += `<path d="M${x},${y} q10,-4 20,0 t20,0" stroke="#9fc4ff" stroke-opacity=".13" stroke-width="1.5" fill="none"/>`; }
  s += `<ellipse cx="330" cy="240" rx="330" ry="140" fill="url(#rmSpot)"/>`;
  // coast at the back with the closed strait between two headlands
  const land: Faces = { top: '#2d4274', fr: '#1a2850', fl: '#121d40', edge: '#6f86c0' };
  s += prism(o, [inv(-60, -40), inv(305, -40), inv(305, 52), inv(-60, 150)], -0.3, 0.5, land);
  s += prism(o, [inv(372, -40), inv(820, -40), inv(820, 150), inv(372, 52)], -0.3, 0.5, land);
  s += `<line x1="306" y1="44" x2="372" y2="44" stroke="#FFB347" stroke-width="3.5" stroke-dasharray="7 5"/>`;
  // ships waiting at anchor in front of the strait
  const w1 = inv(215, 96), w2 = inv(410, 92);
  s += ship(o, w1[0], w1[1], 2.6, false, true) + ship(o, w2[0], w2[1], 2.6, false, true);
  // Khor Fakkan terminal (right), berth on its front-left face
  s += box(o, 11, -1, -0.3, 4, 5, 0.7, { top: '#5b6b92', fr: '#3c4a70', fl: '#2a3557', edge: '#a9b6cc' });
  const cols = ['#3855D9', '#1FA9CC', '#8097FF', '#FFA891', '#B4A2F4'];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
    const tiers = 1 + ((r + c) % 3); for (let t = 0; t < tiers; t++) { const col = cols[(r * 2 + c + t) % cols.length]; s += box(o, 11.6 + r * 1.05, -0.6 + c * 1.55, 0.4 + t * 0.42, 0.9, 1.35, 0.4, { top: mix(col, '#ffffff', 0.35), fr: col, fl: mix(col, '#000000', 0.35) }); }
  }
  const crn = (x: number) => { const st: Faces = { top: '#e3ebf4', fr: '#a9b6cc', fl: '#6f7d9c', edge: '#ffffff' };
    return box(o, x, 2.6, 0.4, 0.14, 0.14, 2.8, st) + box(o, x + 0.9, 2.6, 0.4, 0.14, 0.14, 2.8, st) + box(o, x, 3.6, 0.4, 0.14, 0.14, 2.8, st) + box(o, x + 0.9, 3.6, 0.4, 0.14, 0.14, 2.8, st) +
      box(o, x - 0.05, 2.5, 3.1, 1.15, 1.3, 0.3, st) + box(o, x + 0.35, 2.2, 3.4, 0.3, 4.2, 0.22, { top: '#7d98ff', fr: '#4A73F0', fl: '#2a46a8', edge: '#c4d2ff' }); };
  s += crn(11.3) + crn(13.4);
  // routes from N1: wait (up to the strait) and divert (to the berth)
  const n1 = inv(120, 214), bow = P(o, n1[0] + 4.6, n1[1] + 0.65, 0), mid = P(o, n1[0] + 1.6, n1[1], 0), kf = P(o, 11.4, 5.3, 0);
  s += `<g class="rm-route wait" data-k="r-wait"><path d="M${mid[0].toFixed(1)},${mid[1].toFixed(1)} C${(mid[0] + 20).toFixed(1)},${(mid[1] - 80).toFixed(1)} 330,140 338,58"/></g>`;
  s += `<g class="rm-route divert" data-k="r-div"><path d="M${bow[0].toFixed(1)},${bow[1].toFixed(1)} C${(bow[0] + 80).toFixed(1)},${(bow[1] + 20).toFixed(1)} ${(kf[0] - 90).toFixed(1)},${(kf[1] + 10).toFixed(1)} ${kf[0].toFixed(1)},${kf[1].toFixed(1)}"/>
    <g aria-hidden="true" transform="translate(${((bow[0] + kf[0]) / 2).toFixed(1)},${((bow[1] + kf[1]) / 2 + 10).toFixed(1)})"><circle r="14" fill="#04070F" stroke="#FFB347" stroke-width="2"/><text y="6" text-anchor="middle" font-size="17" fill="#FFB347">?</text></g></g>`;
  // N1, highlighted
  const hc = P(o, n1[0] + 2.3, n1[1] + 0.65, 0);
  s += `<ellipse cx="${hc[0].toFixed(1)}" cy="${(hc[1] - 6).toFixed(1)}" rx="120" ry="50" fill="none" stroke="#6DE3F9" stroke-opacity=".4" stroke-width="1.5" stroke-dasharray="2 6"/>`;
  s += ship(o, n1[0], n1[1], 4.6, true);
  const bridge = P(o, n1[0] + 0.4, n1[1] + 0.65, 2.1);
  if (asked) s += `<g data-k="call" class="rm-call" aria-hidden="true"><path d="M74,338 Q40,${(bridge[1] + 60).toFixed(1)} ${bridge[0].toFixed(1)},${bridge[1].toFixed(1)}"/><circle cx="74" cy="338" r="16"/><text x="74" y="345" text-anchor="middle" font-size="18">☎</text></g>`;
  const L: Label[] = [
    { n: 1, at: bridge, text: ['Ship line N1', 'your five containers'], tx: 22, ty: 148, lx: 70, ly: 160, tone: 'known' },
    { n: 2, at: [338, 44], text: ['Strait closed: wait'], tx: 338, ty: 24, anchor: 'middle', lx: 338, ly: 30, tone: 'amber' },
    { n: 3, at: P(o, 13, 1, 1.4), text: ['Khor Fakkan', 'divert: about 30% refused'], tx: 744, ty: 338, anchor: 'end', lx: 690, ly: 322, tone: 'amber' },
  ];
  if (asked) L.push({ n: 4, at: [74, 338], text: [truthKnown ? `N1 is really ${Math.round(+i.p.truth * 100)}% right` : 'You ask N1', truthKnown ? 'you act as if 90%' : 'and act on its answer'], tx: 104, ty: 338, lx: 92, ly: 334, tone: 'action' });
  s += labels(L, i.compact);
  const key = L.map(l => ({ n: l.n, text: l.text.join(': '), tone: l.tone, glyph: '' }));
  const label = `Illustrative sea scene, not a map. Ship line N1 carries your five containers. Behind it, the strait is closed and ships wait at anchor. On the right, the Khor Fakkan terminal: diverting there avoids the wait, but about 30% of diversion requests are refused.${asked ? ' You are calling N1 and will act on its answer.' : ''}`;
  return { svg: `<svg viewBox="${i.compact ? '10 20 740 350' : '0 0 760 380'}" role="img" aria-label="${label}" class="rm-svg">${s}</svg>`, label, key, legend: [
    { g: 'route', text: 'Cyan dashes: divert to Khor Fakkan' },
    { g: 'wait', text: 'Grey dashes: wait for the strait' },
    { g: 'amber', text: 'Amber: uncertain (closed strait, diversion may be refused)' },
    ...(asked ? [{ g: 'action', text: 'Cobalt: your hypothetical call' }] : []),
  ] };
}

// ---------------- 3. Service, or stock? ----------------
function sceneGoal(i: SceneIn): SceneOut {
  const o: Iso = { s: 30, ox: 214, oy: 108 };
  const ch = i.choice, done = i.step >= 4 && i.result;
  // stock on the shelf: before the outcome, an unknown amount; after, 1 carton = 0.1 period of average demand
  const cartons = done ? Math.round((i.result!.inv ?? 0) * 10) : -1;
  const slots: Slot[] = [];
  for (let b = 0; b < 4; b++) for (let l = 0; l < 3; l++) { const idx = (3 - b) * 3 + l; slots.push(cartons < 0 ? (idx < 4 ? 'full' : 'empty') : idx < cartons ? 'full' : 'empty'); }
  let s = defs() + floor(o, 9, 6.4, [4.5, 3]);
  // road at the back with two late trucks still arriving
  s += flat(o, [[5.8, 0], [8.2, 0], [8.2, -12], [5.8, -12]], -0.45, 'fill="url(#rmRoad)"');
  s += box(o, 5.5, -0.15, 0, 0.25, 0.25, 2.8, STEEL) + box(o, 8.3, -0.15, 0, 0.25, 0.25, 2.8, STEEL) + box(o, 5.5, -0.15, 2.6, 3.05, 0.25, 0.3, { ...STEEL, edge: '#dfe8ff' });
  const tm = ch === 'write' ? 'late' : 'late';
  s += `<g data-k="t1">${truck(o, 6.25, -12.2, -0.45, tm)}</g><g data-k="t2">${truck(o, 6.25, -7.6, -0.45, tm)}</g>`;
  // how the plan counts the late trucks (hypothetical choice)
  const cnt = ch === 'write' ? 'excluded' : ch === 'weight' ? 'part' : ch === 'keep' ? 'counted' : '';
  if (ch === 'write') s += `<g data-k="reorder" class="rm-new">${truck(o, 6.25, -3.4, -0.45, 'cobalt')}</g>`;
  s += rack(o, 0.3, 0.6, slots);
  // customers at the counter: served (solid cyan) or missed (dashed coral) out of 10, only after the outcome
  const served = done ? Math.round((i.result!.fill ?? 0) * 10) : -1;
  const spots: Pt[] = [[3.4, 4.2], [4.2, 4.6], [5.0, 5.0], [5.8, 5.4], [6.6, 5.8], [3.4, 5.4], [4.2, 5.8], [5.0, 6.2], [7.4, 6.2], [8.2, 5.6]];
  s += `<g data-k="pawns-${served}">` + spots.map((p, k) => pawn(o, p[0], p[1], served < 0 ? 'plain' : k < served ? 'served' : 'missed')).join('') + '</g>';
  const L: Label[] = [
    { n: 1, at: slotCentre(o, 0.3, 0.6, 3, 0), text: done ? [`Stock held: ${(i.result!.inv ?? 0).toFixed(2)} periods`, '1 carton ≈ 0.1 period of demand'] : ['Stock held: ?', 'depends on your plan'], tx: 30, ty: 30, tone: 'known' },
    { n: 2, at: P(o, 5.0, 5.0, 1.0), text: done ? [`Demand met: ${Math.round((i.result!.fill ?? 0) * 100)}%`, 'solid = served, dashed = missed'] : ['Customers: demand met?', 'depends on your plan'], tx: 30, ty: 330, tone: done ? 'known' : 'plain' },
    { n: 3, at: P(o, 7.8, -6.2, 1.4), text: [cnt === 'excluded' ? 'Late orders: written off' : cnt === 'part' ? 'Late orders: counted by chance' : cnt === 'counted' ? 'Late orders: still counted' : 'Late orders, still coming', '40% arrive 3 to 8 periods late'], tx: 744, ty: 300, lx: 650, ly: 284, anchor: 'end', tone: 'amber' },
  ];
  if (ch === 'write') L.push({ n: 4, at: P(o, 7.6, -1.6, 1.2), text: ['Replacement orders', 'the late ones arrive too'], tx: 744, ty: 352, lx: 650, ly: 336, anchor: 'end', tone: 'action' });
  s += labels(L, i.compact);
  const key = L.map(l => ({ n: l.n, text: l.text.join(': '), tone: l.tone, glyph: '' }));
  const label = `Store scene. Two late trucks are still coming up the road; this supplier is often late but rarely loses an order.${ch ? ` Your plan: ${cnt === 'excluded' ? 'write late orders off and reorder' : cnt === 'part' ? 'count each late order by its chance of arriving' : 'keep counting late orders'}.` : ''}${done ? ` Simulation result for your final call: ${Math.round((i.result!.fill ?? 0) * 100)}% of demand met, ${(i.result!.inv ?? 0).toFixed(2)} periods of average demand held in stock.` : ' The shelf and the customers show the result once you finish.'}`;
  return { svg: `<svg viewBox="${i.compact ? '20 30 720 340' : '0 0 760 380'}" role="img" aria-label="${label}" class="rm-svg">${s}</svg>`, label, key, legend: [
    { g: 'solid', text: done ? 'Solid: stock on the shelf, customers served' : 'Solid carton: stock physically on the shelf' },
    ...(done ? [{ g: 'harm', text: 'Coral dashes: demand missed' }] : []),
    { g: 'amber', text: 'Amber trucks: late orders, still coming' },
    ...(ch === 'write' ? [{ g: 'action', text: 'Cobalt: replacement orders from writing off' }] : []),
  ] };
}

export function scene(i: SceneIn): SceneOut {
  return i.id === 'late' ? sceneLate(i) : i.id === 'call' ? sceneCall(i) : sceneGoal(i);
}

// tiny pictograms for the dilemma tabs
export const ICONS: Record<string, string> = {
  late: `<svg viewBox="0 0 64 40" aria-hidden="true"><rect x="4" y="10" width="30" height="20" rx="2" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3"/><rect x="34" y="16" width="14" height="14" rx="2" fill="currentColor" opacity=".8"/><circle cx="14" cy="32" r="4" fill="currentColor"/><circle cx="40" cy="32" r="4" fill="currentColor"/><circle cx="54" cy="10" r="8" fill="none" stroke="#FFB347" stroke-width="2"/><text x="54" y="14" text-anchor="middle" font-size="11" fill="#FFB347">?</text></svg>`,
  call: `<svg viewBox="0 0 64 40" aria-hidden="true"><path d="M4 24 L48 24 L56 30 L48 36 L4 36 Z" fill="currentColor" opacity=".85"/><rect x="10" y="16" width="8" height="8" fill="currentColor" opacity=".6"/><rect x="20" y="16" width="8" height="8" fill="currentColor" opacity=".6"/><rect x="30" y="16" width="8" height="8" fill="currentColor" opacity=".6"/><circle cx="54" cy="10" r="8" fill="none" stroke="#FFB347" stroke-width="2"/><text x="54" y="14" text-anchor="middle" font-size="10" fill="#FFB347">☎</text></svg>`,
  goal: `<svg viewBox="0 0 64 40" aria-hidden="true"><rect x="4" y="6" width="26" height="30" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="8" y="24" width="8" height="8" fill="currentColor"/><rect x="18" y="24" width="8" height="8" fill="currentColor"/><rect x="8" y="12" width="8" height="8" fill="currentColor" opacity=".5"/><path d="M38 32 A12 12 0 0 1 62 32" fill="none" stroke="currentColor" stroke-width="2"/><path d="M50 32 L57 24" stroke="#FFB347" stroke-width="2.5"/></svg>`,
};
