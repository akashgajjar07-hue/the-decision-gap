// Builds every buffer the Two Minds scene needs, in head-local space. Runs in a worker when it can (build.worker.js),
// so the page never stalls while the anatomy is generated; falls back to the main thread otherwise.
import { sampleSurface, sampleBrain, growStrands, facetHead, lattice, rng } from './anatomy.js';

export const TIERS = {
  high: { surf: 34000, brain: 15000, fib: 300, trail: 64, len: 42, dust: 14000, facet: 1 },
  mid: { surf: 21000, brain: 9500, fib: 190, trail: 40, len: 38, dust: 9000, facet: 0.85 },
  low: { surf: 12000, brain: 6000, fib: 120, trail: 26, len: 34, dust: 5500, facet: 0.7 },
};

export function buildAll(tierName) {
  const T = TIERS[tierName] || TIERS.high;
  const t0 = performance.now();
  const hs = sampleSurface(T.surf, 11);
  const brain = sampleBrain(T.brain, 12);
  const paths = growStrands(T.fib, T.trail, T.len, 13);
  // strands packed into one float texture: one row per strand, xyz + kind
  const L = T.len, rows = paths.length, tex = new Float32Array(rows * L * 4);
  paths.forEach((s, r) => s.pts.forEach((p, k) => { const o = (r * L + k) * 4; tex[o] = p[0]; tex[o + 1] = p[1]; tex[o + 2] = p[2]; tex[o + 3] = s.kind; }));
  const kinds = new Float32Array(paths.map(s => s.kind));

  const F = facetHead(21, T.facet);
  const verts = new Float32Array(F.verts.flat()), tris = new Uint32Array(F.tris.flat()), edges = new Uint32Array(F.edges.flat());
  // fine data dust on the machine's facets, area-weighted, with the facet normal
  const r = rng(22), nt = F.tris.length, cum = new Float64Array(nt), fn = new Float32Array(nt * 3);
  let acc = 0;
  for (let t = 0; t < nt; t++) {
    const [a, b, c] = F.tris[t], A = F.verts[a], B = F.verts[b], C = F.verts[c];
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
    // orient outward (away from the head's centre)
    const mx = (A[0] + B[0] + C[0]) / 3 + 0.15, my = (A[1] + B[1] + C[1]) / 3 - 0.1, mz = (A[2] + B[2] + C[2]) / 3;
    const s = Math.sign(nx * mx + ny * my + nz * mz) || 1;
    fn[t * 3] = nx / l * s; fn[t * 3 + 1] = ny / l * s; fn[t * 3 + 2] = nz / l * s;
    acc += l / 2; cum[t] = acc;
  }
  const dpos = new Float32Array(T.dust * 3), dnor = new Float32Array(T.dust * 3);
  for (let i = 0; i < T.dust; i++) {
    const x = r() * acc; let lo = 0, hi = nt - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < x) lo = m + 1; else hi = m; }
    let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const [a, b, c] = F.tris[lo], A = F.verts[a], B = F.verts[b], C = F.verts[c], w = 1 - u - v, inset = -r() * 0.03;
    for (let k = 0; k < 3; k++) { dpos[i * 3 + k] = A[k] * w + B[k] * u + C[k] * v + fn[lo * 3 + k] * inset; dnor[i * 3 + k] = fn[lo * 3 + k]; }
  }
  const core = [-0.12, 0.4, 0];
  const lat = lattice(tierName === 'low' ? 46 : 72, 23, core);
  // anchor points on the front of the head (forehead, brow, temple, cheek) where connections leave and arrive
  const anchors = [];
  for (let i = 0; i < hs.count && anchors.length < 240; i += 5) {
    const x = hs.pos[i * 3], y = hs.pos[i * 3 + 1], z = hs.pos[i * 3 + 2];
    if (x > 0.62 && y > -0.62 && y < 0.95 && Math.abs(z) < 0.5) anchors.push(x, y, z);
  }
  return {
    ms: Math.round(performance.now() - t0),
    hs: { pos: hs.pos, nor: hs.nor },
    brain: { pos: brain.pos, aux: brain.aux },
    strands: { tex, rows, L, kinds },
    face: { verts, tris, edges, fn },
    dust: { pos: dpos, nor: dnor },
    lat: { nodes: new Float32Array(lat.nodes.flat()), edges: new Uint32Array(lat.edges.flat()), core },
    anchors: new Float32Array(anchors),
  };
}

export function transferables(o) {
  return [o.hs.pos, o.hs.nor, o.brain.pos, o.brain.aux, o.strands.tex, o.strands.kinds, o.face.verts, o.face.tris, o.face.edges, o.face.fn, o.dust.pos, o.dust.nor, o.lat.nodes, o.lat.edges, o.anchors].map(a => a.buffer);
}
