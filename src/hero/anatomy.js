// The Two Minds: procedural anatomy. Everything here is generated in code at load time, from one signed-distance
// head (cranium, brow, eyes, nose, lips, chin, jaw, cheeks, ears, neck). The human mind samples it as fine particles,
// surface-following fibres, trailing strands and a folded brain layer; the machine mind is a Voronoi-faceted version of
// the same head (marching tetrahedra, clustered on blue-noise samples) with an inner lattice and a bright core.
// No image, scan or reference is traced. Units: one unit is roughly a tenth of a head's height times two.

// ---------- seeded random ----------
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- 3D gradient noise (Perlin) ----------
const P = new Uint8Array(512);
{ const r = rng(7); const p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
const grad = (h, x, y, z) => { const u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z); return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
export function noise(x, y, z) {
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
  x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
  const u = fade(x), v = fade(y), w = fade(z);
  const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
  const L = (a, b, t) => a + t * (b - a);
  return L(L(L(grad(P[AA] & 15, x, y, z), grad(P[BA] & 15, x - 1, y, z), u), L(grad(P[AB] & 15, x, y - 1, z), grad(P[BB] & 15, x - 1, y - 1, z), u), v),
    L(L(grad(P[AA + 1] & 15, x, y, z - 1), grad(P[BA + 1] & 15, x - 1, y, z - 1), u), L(grad(P[AB + 1] & 15, x, y - 1, z - 1), grad(P[BB + 1] & 15, x - 1, y - 1, z - 1), u), v), w);
}

// ---------- the head: a signed-distance field in local space (x = facing direction, y = up, z = across) ----------
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
function ell(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
  const k0 = Math.sqrt(px * px + py * py + pz * pz);
  const qx = px / rx, qy = py / ry, qz = pz / rz;
  const k1 = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1e-6;
  return k0 * (k0 - 1) / k1;
}
function cap(x, y, z, ax, ay, az, bx, by, bz, r1, r2) {
  const pax = x - ax, pay = y - ay, paz = z - az, bax = bx - ax, bay = by - ay, baz = bz - az;
  const h = Math.min(1, Math.max(0, (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz)));
  const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - (r1 + (r2 - r1) * h);
}
const sph = (x, y, z, cx, cy, cz, r) => Math.hypot(x - cx, y - cy, z - cz) - r;

export function headSDF(x, y, z) {
  const az = Math.abs(z); // bilateral symmetry
  let d = ell(x, y, z, -0.15, 0.32, 0, 0.98, 0.9, 0.78);                          // cranium
  d = smin(d, ell(x, y, z, 0.4, -0.34, 0, 0.48, 0.62, 0.5), 0.22);                 // face and lower face
  d = smin(d, cap(x, y, z * 1.02, -0.13, -0.35, 0, -0.42, -2.3, 0, 0.37, 0.44), 0.3); // neck
  if (d > 0.45) return d;                                                          // far away: the small features cannot matter
  d = smin(d, ell(x, y, az, 0.56, -0.1, 0.34, 0.24, 0.17, 0.17), 0.14);            // cheekbones
  d = smin(d, cap(x, y, az, 0.8, 0.35, 0.05, 0.74, 0.36, 0.33, 0.085, 0.07), 0.09); // brow ridge
  d = smax(d, -sph(x, y, az, 0.93, 0.17, 0.25, 0.13), 0.06);                         // eye sockets
  d = smin(d, sph(x, y, az, 0.78, 0.165, 0.25, 0.105), 0.03);                        // eyes and lids
  d = smin(d, cap(x, y, z, 0.86, 0.25, 0, 1.07, -0.16, 0, 0.045, 0.07), 0.05);       // nose bridge to tip
  d = smin(d, sph(x, y, z, 0.99, -0.23, 0, 0.07), 0.05);                             // nose base
  d = smin(d, sph(x, y, az, 0.93, -0.25, 0.085, 0.06), 0.04);                        // nostril wings
  d = smin(d, ell(x, y, z, 0.885, -0.455, 0, 0.07, 0.055, 0.19), 0.045);             // upper lip
  d = smax(d, -ell(x, y, z, 0.95, -0.522, 0, 0.09, 0.012, 0.15), 0.012);             // mouth line
  d = smin(d, ell(x, y, z, 0.86, -0.585, 0, 0.07, 0.055, 0.17), 0.04);               // lower lip
  d = smin(d, ell(x, y, z, 0.77, -0.82, 0, 0.15, 0.14, 0.22), 0.1);                  // chin
  d = smin(d, cap(x, y, az, 0.7, -0.86, 0.14, 0.02, -0.6, 0.45, 0.1, 0.12), 0.16);   // jaw
  d = smin(d, ell(x, y, az, -0.17, 0.08, 0.74, 0.17, 0.28, 0.07), 0.06);            // ears
  return d;
}

export function headGrad(x, y, z, e = 0.004) {
  // tetrahedral gradient: four evaluations
  const a = headSDF(x + e, y - e, z - e), b = headSDF(x - e, y - e, z + e), c = headSDF(x - e, y + e, z - e), d = headSDF(x + e, y + e, z + e);
  const gx = a - b - c + d, gy = -a - b + c + d, gz = -a + b - c + d;
  const l = Math.hypot(gx, gy, gz) || 1;
  return [gx / l, gy / l, gz / l];
}
function project(p, steps = 4) {
  for (let i = 0; i < steps; i++) {
    const d = headSDF(p[0], p[1], p[2]);
    if (Math.abs(d) < 1e-4) break;
    const g = headGrad(p[0], p[1], p[2]);
    p[0] -= g[0] * d; p[1] -= g[1] * d; p[2] -= g[2] * d;
  }
  return p;
}

// bounding box of the head (with the neck cut where it fades out)
export const BOX = { x0: -1.2, x1: 1.16, y0: -1.75, y1: 1.28, z0: -0.86, z1: 0.86 };

// A fine marching-tetrahedra mesh of the head, built once; surface sampling is area-weighted over its triangles,
// which is far cheaper than rejection sampling and projecting every point.
let MESH = null;
function headMesh() {
  if (MESH) return MESH;
  const { verts, tris } = marchingTets(0.05);
  const nv = verts.length, V = new Float32Array(nv * 3), N = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) { const v = verts[i]; V[i * 3] = v[0]; V[i * 3 + 1] = v[1]; V[i * 3 + 2] = v[2]; const g = headGrad(v[0], v[1], v[2]); N[i * 3] = g[0]; N[i * 3 + 1] = g[1]; N[i * 3 + 2] = g[2]; }
  const T = new Uint32Array(tris.length * 3), cum = new Float64Array(tris.length);
  let acc = 0;
  for (let t = 0; t < tris.length; t++) {
    const [a, b, c] = tris[t]; T[t * 3] = a; T[t * 3 + 1] = b; T[t * 3 + 2] = c;
    const ux = V[b * 3] - V[a * 3], uy = V[b * 3 + 1] - V[a * 3 + 1], uz = V[b * 3 + 2] - V[a * 3 + 2];
    const vx = V[c * 3] - V[a * 3], vy = V[c * 3 + 1] - V[a * 3 + 1], vz = V[c * 3 + 2] - V[a * 3 + 2];
    let area = 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    const cx = (V[a * 3] + V[b * 3] + V[c * 3]) / 3, cy = (V[a * 3 + 1] + V[b * 3 + 1] + V[c * 3 + 1]) / 3;
    if (cx > 0.45 && cy > -1.0) area *= FACE_BOOST;        // the face gets more particles so the profile reads
    acc += area; cum[t] = acc;
  }
  MESH = { V, N, T, cum, total: acc };
  return MESH;
}
const FACE_BOOST = 2;

// uniform-ish surface samples with normals (more on the face)
export function sampleSurface(n, seed) {
  const r = rng(seed), M = headMesh(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  const { V, N, T, cum, total } = M;
  for (let i = 0; i < n; i++) {
    const x = r() * total;
    let lo = 0, hi = cum.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < x) lo = mid + 1; else hi = mid; }
    let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = 1 - u - v, a = T[lo * 3], b = T[lo * 3 + 1], c = T[lo * 3 + 2];
    for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] = V[a * 3 + k] * w + V[b * 3 + k] * u + V[c * 3 + k] * v;
      nor[i * 3 + k] = N[a * 3 + k] * w + N[b * 3 + k] * u + N[c * 3 + k] * v;
    }
    const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1;
    nor[i * 3] /= l; nor[i * 3 + 1] /= l; nor[i * 3 + 2] /= l;
  }
  return { pos, nor, count: n };
}

// the folded brain inside the cranium: points on winding ridges of a noise field (gyri and sulci), plus cerebellum folia
export function sampleBrain(n, seed) {
  const r = rng(seed), pos = new Float32Array(n * 3), aux = new Float32Array(n);
  let i = 0, guard = 0;
  const C = [-0.13, 0.42, 0], R = [0.82, 0.62, 0.62];
  while (i < n && guard++ < n * 400) {
    // a direction on the ellipsoid, a shell depth for thickness
    const u = r() * 2 - 1, th = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    let dx = s * Math.cos(th), dy = u, dz = s * Math.sin(th);
    if (dy < -0.55) continue;                                      // flattened base
    const shell = 0.9 + r() * 0.1;
    let x = C[0] + dx * R[0] * shell, y = C[1] + dy * R[1] * shell, z = C[2] + dz * R[2] * shell;
    if (Math.abs(z) < 0.035) continue;                             // the fissure between the hemispheres
    const nn = noise(x * 5.2 + 3.1, y * 5.2, z * 5.2 - 1.7) + 0.35 * noise(x * 10.4, y * 10.4 + 5.2, z * 10.4);
    const ridge = Math.abs(nn);
    if (ridge > 0.04) continue;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; aux[i] = 1 - ridge / 0.04; i++;
  }
  // cerebellum: fine horizontal folia
  const m = Math.floor(n * 0.08); let j = 0; guard = 0;
  const extra = new Float32Array(m * 3), extraAux = new Float32Array(m);
  while (j < m && guard++ < m * 200) {
    const u = r() * 2 - 1, th = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    const x = -0.62 + s * Math.cos(th) * 0.3, y = -0.08 + u * 0.19, z = s * Math.sin(th) * 0.48;
    const rr = Math.hypot(x + 0.42, y - 0.12); if ((rr * 34) % 1 > 0.32 || Math.abs(z) < 0.03) continue;
    extra[j * 3] = x; extra[j * 3 + 1] = y; extra[j * 3 + 2] = z; extraAux[j] = 0.6; j++;
  }
  const out = new Float32Array((i + j) * 3); out.set(pos.subarray(0, i * 3)); out.set(extra.subarray(0, j * 3), i * 3);
  const a = new Float32Array(i + j); a.set(aux.subarray(0, i)); a.set(extraAux.subarray(0, j), i);
  return { pos: out, aux: a, count: i + j };
}

// fibres that follow the skin (projected flow field), lifted slightly off it in layers; and strands trailing behind the head
export function growStrands(nSurface, nTrail, len, seed) {
  const r = rng(seed), paths = [];
  const field = (x, y, z) => [
    noise(x * 1.25 + 11, y * 1.25, z * 1.25) * 1.2 + 0.28,
    noise(x * 1.25, y * 1.25 + 23, z * 1.25) * 1.2 - 0.3,
    noise(x * 1.25, y * 1.25, z * 1.25 + 37) * 1.2,
  ];
  const surf = sampleSurface(nSurface * 2, seed + 1);
  for (let s = 0; s < nSurface; s++) {
    const p = [surf.pos[s * 3], surf.pos[s * 3 + 1], surf.pos[s * 3 + 2]];
    if (p[1] < -1.5) continue;
    const lift = 0.012 + r() * r() * 0.07, step = 0.034 + r() * 0.01;
    const pts = [];
    if (p[1] < -0.62 && p[0] > 0.0) continue;                 // no fibres start in the crease under the chin
    for (let k = 0; k < len; k++) {
      const g = headGrad(p[0], p[1], p[2]);
      // a fibre that reaches the crease under the chin stays where it is, so fibres never pile up there
      if (p[1] < -0.72 && p[0] > 0.05 && pts.length) { pts.push(pts[pts.length - 1].slice()); continue; }
      pts.push([p[0] + g[0] * lift, p[1] + g[1] * lift, p[2] + g[2] * lift]);
      const f = field(p[0], p[1], p[2]);
      const dn = f[0] * g[0] + f[1] * g[1] + f[2] * g[2];
      let tx = f[0] - g[0] * dn, ty = f[1] - g[1] * dn, tz = f[2] - g[2] * dn;
      const tl = Math.hypot(tx, ty, tz) || 1;
      p[0] += tx / tl * step; p[1] += ty / tl * step; p[2] += tz / tl * step;
      project(p, 2);
    }
    paths.push({ pts, kind: 0 });
  }
  // trailing strands: leave the back of the skull and neck and drift away behind, like loose fibre or cable
  for (let s = 0; s < nTrail; s++) {
    let p;
    for (let g = 0; g < 50; g++) {
      const k = (r() * surf.count) | 0; p = [surf.pos[k * 3], surf.pos[k * 3 + 1], surf.pos[k * 3 + 2]];
      if (p[0] < -0.35 && p[1] > -1.4) break;
    }
    const pts = [], step = 0.055 + r() * 0.03, curl = r() * 0.8 + 0.4, drop = 0.25 + r() * 0.5;
    let dir = headGrad(p[0], p[1], p[2]);
    for (let k = 0; k < len; k++) {
      pts.push([p[0], p[1], p[2]]);
      const nx = noise(p[0] * curl + 5, p[1] * curl, p[2] * curl), ny = noise(p[0] * curl, p[1] * curl + 9, p[2] * curl), nz = noise(p[0] * curl, p[1] * curl, p[2] * curl + 13);
      dir = [dir[0] * 0.82 + (-1 + nx) * 0.18, dir[1] * 0.82 + (-drop + ny) * 0.18, dir[2] * 0.82 + nz * 0.25 * 0.18];
      const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1; dir = dir.map(v => v / dl);
      p = [p[0] + dir[0] * step, p[1] + dir[1] * step, p[2] + dir[2] * step];
    }
    paths.push({ pts, kind: 1 });
  }
  return paths;
}

// ---------- the machine mind: marching tetrahedra on a grid, then Voronoi clustering on blue-noise surface samples ----------
function marchingTets(step) {
  const { x0, x1, y0, y1, z0, z1 } = BOX;
  const nx = Math.ceil((x1 - x0) / step) + 1, ny = Math.ceil((y1 - y0) / step) + 1, nz = Math.ceil((z1 - z0) / step) + 1;
  const val = new Float32Array(nx * ny * nz);
  const id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[id(i, j, k)] = headSDF(x0 + i * step, y0 + j * step, z0 + k * step);
  const verts = [], tris = [];
  const edgeCache = new Map();
  const pt = (i, j, k) => [x0 + i * step, y0 + j * step, z0 + k * step];
  const corner = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
  const TETS = [[0, 5, 1, 6], [0, 1, 2, 6], [0, 2, 3, 6], [0, 3, 7, 6], [0, 7, 4, 6], [0, 4, 5, 6]];
  const vtx = (ga, gb) => {
    const key = ga < gb ? ga * 1e7 + gb : gb * 1e7 + ga;
    let v = edgeCache.get(key);
    if (v !== undefined) return v;
    const ia = ga % nx, ja = ((ga / nx) | 0) % ny, ka = (ga / (nx * ny)) | 0, ib = gb % nx, jb = ((gb / nx) | 0) % ny, kb = (gb / (nx * ny)) | 0;
    const da = val[ga], db = val[gb], t = da / (da - db);
    const A = pt(ia, ja, ka), B = pt(ib, jb, kb);
    v = verts.length; verts.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
    edgeCache.set(key, v); return v;
  };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const g = corner.map(c => id(i + c[0], j + c[1], k + c[2]));
    let any = 0; for (const q of g) any |= val[q] < 0 ? 1 : 2;
    if (any !== 3) continue;
    for (const T of TETS) {
      const q = T.map(t => g[t]);
      const ins = q.filter(v => val[v] < 0), out = q.filter(v => val[v] >= 0);
      if (ins.length === 0 || ins.length === 4) continue;
      if (ins.length === 1) tris.push([vtx(ins[0], out[0]), vtx(ins[0], out[1]), vtx(ins[0], out[2])]);
      else if (ins.length === 3) tris.push([vtx(out[0], ins[0]), vtx(out[0], ins[1]), vtx(out[0], ins[2])]);
      else { const a = vtx(ins[0], out[0]), b = vtx(ins[0], out[1]), c = vtx(ins[1], out[0]), d = vtx(ins[1], out[1]); tris.push([a, b, d], [a, d, c]); }
    }
  }
  return { verts, tris };
}

export function facetHead(seed, detail = 1) {
  const r = rng(seed);
  const mt = marchingTets(0.075);
  // blue-noise seeds: smaller spacing on the face so the profile keeps its nose, lips and chin
  const cand = sampleSurface(Math.round(9000 * detail), seed + 3);
  const seeds = [], cell = 0.09, grid = new Map();
  const key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  const spacing = (x, y) => (x > 0.5 && y > -1.0 ? 0.085 : x > 0.1 && y > -1.05 ? 0.12 : 0.16) / Math.sqrt(detail);
  for (let i = 0; i < cand.count; i++) {
    const x = cand.pos[i * 3], y = cand.pos[i * 3 + 1], z = cand.pos[i * 3 + 2], s = spacing(x, y);
    let ok = true;
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
    outer: for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = -2; c <= 2; c++) {
      const l = grid.get(`${cx + a},${cy + b},${cz + c}`); if (!l) continue;
      for (const q of l) { const p = seeds[q]; if (Math.hypot(p[0] - x, p[1] - y, p[2] - z) < Math.min(s, p[3])) { ok = false; break outer; } }
    }
    if (!ok) continue;
    const k = key(x, y, z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(seeds.length);
    seeds.push([x, y, z, s]);
  }
  // nearest seed for every marching-tet vertex
  const near = mt.verts.map(v => {
    let best = -1, bd = 1e9;
    const cx = Math.floor(v[0] / cell), cy = Math.floor(v[1] / cell), cz = Math.floor(v[2] / cell);
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = -2; c <= 2; c++) {
      const l = grid.get(`${cx + a},${cy + b},${cz + c}`); if (!l) continue;
      for (const q of l) { const p = seeds[q]; const d = (p[0] - v[0]) ** 2 + (p[1] - v[1]) ** 2 + (p[2] - v[2]) ** 2; if (d < bd) { bd = d; best = q; } }
    }
    return best;
  });
  const triSet = new Set(), tris = [];
  for (const t of mt.tris) {
    const a = near[t[0]], b = near[t[1]], c = near[t[2]];
    if (a < 0 || b < 0 || c < 0 || a === b || b === c || a === c) continue;
    const k = [a, b, c].sort((m, n) => m - n).join(',');
    if (triSet.has(k)) continue; triSet.add(k); tris.push([a, b, c]);
  }
  // a little crystalline jitter along the normal so facets catch light differently
  const verts = seeds.map(s => { const g = headGrad(s[0], s[1], s[2]); const j = (r() - 0.35) * 0.018; return [s[0] + g[0] * j, s[1] + g[1] * j, s[2] + g[2] * j]; });
  const edgeSet = new Set(), edges = [];
  for (const t of tris) for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
    const k = a < b ? a * 100000 + b : b * 100000 + a; if (edgeSet.has(k)) continue; edgeSet.add(k); edges.push(a < b ? [a, b] : [b, a]);
  }
  return { verts, tris, edges };
}

// the machine's interior: a lattice of nodes in the cranium, each linked to its nearest neighbours, and spokes to the core
export function lattice(n, seed, core) {
  const r = rng(seed), nodes = [];
  while (nodes.length < n) {
    const x = (r() * 2 - 1), y = (r() * 2 - 1), z = (r() * 2 - 1);
    if (x * x + y * y + z * z > 1) continue;
    nodes.push([core[0] + x * 0.66, core[1] + y * 0.5, core[2] + z * 0.5]);
  }
  const edges = [], set = new Set();
  nodes.forEach((p, i) => {
    const d = nodes.map((q, j) => [j, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])]).filter(e => e[0] !== i).sort((a, b) => a[1] - b[1]);
    for (let k = 0; k < 3; k++) { const j = d[k][0]; const key = i < j ? i * 1000 + j : j * 1000 + i; if (!set.has(key)) { set.add(key); edges.push([i, j]); } }
  });
  return { nodes, edges };
}
