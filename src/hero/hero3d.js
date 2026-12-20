// The Two Minds: a living intelligence network (real-time hero, three.js r170).
// Two procedurally generated heads face each other across a gap: a human mind of copper and gold particles, fibres and a
// folded brain, and a machine mind of faceted glass, blue edges, data and a bright core. Curved connections carry
// packets between them. In the gap sits the open order from the illustrative teaching model (200 units, overdue, status
// unknown); investigating it sends information through both networks, and each confirmed answer changes the scene.
// The two styles are symbolic. Nothing here is a research result: the numbers belong to the teaching example.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import * as S from './glsl.js';

const OPEN_MS = 5200;       // the opening sequence
const STILL_T = 14.2;       // the moment shown when motion is off (packets spread along their paths)
const SEP = 1.42, TURN = 0.24;

function pickTier() {
  const q = new URLSearchParams(location.search).get('tier');
  if (q === 'high' || q === 'mid' || q === 'low') return q;
  const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
  const coarse = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
  if (mem <= 2 || cores <= 2) return 'low';
  if (coarse || cores <= 4) return 'mid';
  return 'high';
}

async function getData(tier) {
  try {
    const w = new Worker(new URL('./build.worker.js', import.meta.url), { type: 'module' });
    return await new Promise((res, rej) => {
      const to = setTimeout(() => { w.terminate(); rej(new Error('worker timeout')); }, 20000);
      w.onmessage = e => { clearTimeout(to); w.terminate(); res(e.data); };
      w.onerror = e => { clearTimeout(to); w.terminate(); rej(e); };
      w.postMessage({ tier });
    });
  } catch {
    const m = await import('./build.js');
    return m.buildAll(tier);
  }
}

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const col = h => new THREE.Color(h);
const ease = k => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
const win = (t, a, d) => Math.min(1, Math.max(0, (t - a) / d));

export async function initHero(story) {
  const $ = s => document.querySelector(s);
  const hero = $('#top'), box = $('#box'), canvas = $('#gl'), copy = $('#copy'), read = $('#heroRead');
  const tagGap = $('#tGap'), tagB = $('#tB'), tagH = $('#tHuman'), tagM = $('#tMachine'), pauseBtn = $('#pause');
  const reduceQ = matchMedia('(prefers-reduced-motion: reduce)');
  const clean = location.hash === '#clean';

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: clean });
  } catch { return false; }
  if (!renderer.capabilities.isWebGL2) { renderer.dispose(); return false; }

  const tier = pickTier();
  const data = await getData(tier);
  const maxDpr = clean ? 2 : tier === 'high' ? 1.75 : 1.5;
  let dpr = Math.min(devicePixelRatio || 1, maxDpr);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
  const target = v3(0, 0.33, 0);

  // ---------- shared uniforms: time, cursor, pulses, pixel scale ----------
  const U = {
    uTime: { value: 0 }, uMouse: { value: v3(0, 0, 0) }, uMouseAmt: { value: 0 }, uPx: { value: 400 },
    uPulse: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, -99)) },
    uPulseCol: { value: Array.from({ length: 4 }, () => new THREE.Vector4(1, 1, 1, 1)) },
  };
  const mat = (vert, frag, extra = {}, opts = {}) => new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag, uniforms: { ...U, ...extra },
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, ...opts,
  });
  const geo = attrs => { const g = new THREE.BufferGeometry(); for (const [k, [a, n]] of Object.entries(attrs)) g.setAttribute(k, new THREE.BufferAttribute(a, n)); return g; };
  const seeds = (n, seed) => { const a = new Float32Array(n); let s = seed; for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; a[i] = s / 2147483647; } return a; };
  const layers = []; // objects whose draw range can shrink on slow devices

  // ---------- atmosphere ----------
  const bgU = { uRes: { value: new THREE.Vector2(1, 1) }, uGap: { value: new THREE.Vector2(0.6, 0.55) }, uLight: { value: 1 } };
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: S.BG_VERT, fragmentShader: S.BG_FRAG, uniforms: bgU, depthTest: false, depthWrite: false }));
  bg.frustumCulled = false; bg.renderOrder = -10; scene.add(bg);
  {
    const n = tier === 'low' ? 380 : 800, p = new Float32Array(n * 3), r = seeds(n * 3, 5);
    for (let i = 0; i < n; i++) { p[i * 3] = (r[i * 3] - 0.5) * 13; p[i * 3 + 1] = (r[i * 3 + 1] - 0.5) * 7.5; p[i * 3 + 2] = -6 + r[i * 3 + 2] * 9; }
    const dust = new THREE.Points(geo({ position: [p, 3], aSeed: [seeds(n, 9), 1] }), mat(S.DUST_VERT, S.POINT_FRAG, { uLight: { value: 1 }, uSize: { value: 0.03 } }));
    dust.frustumCulled = false; dust.renderOrder = -5; scene.add(dust);
  }

  // ---------- the two heads ----------
  const human = new THREE.Group(); human.position.set(-SEP, 0, 0); human.rotation.y = -TURN; scene.add(human);
  const ai = new THREE.Group(); ai.position.set(SEP, 0, 0); ai.scale.x = -1; ai.rotation.y = TURN; scene.add(ai);
  human.updateMatrixWorld(); ai.updateMatrixWorld();

  // human: skin
  const nSkin = data.hs.pos.length / 3;
  const skinU = { uReveal: { value: 0 }, uSize: { value: 0.0118 }, uLight: { value: 1 }, uColA: { value: col('#b4532a') }, uColB: { value: col('#f0a85a') }, uColC: { value: col('#ffd9a0') }, uBack: { value: -1 } };
  const skin = new THREE.Points(geo({ position: [data.hs.pos, 3], aNormal: [data.hs.nor, 3], aSeed: [seeds(nSkin, 3), 1] }), mat(S.SKIN_VERT, S.POINT_FRAG, skinU));
  skin.frustumCulled = false; human.add(skin); layers.push(skin);
  // human: brain
  const nBrain = data.brain.pos.length / 3;
  const brainU = { uReveal: { value: 0 }, uSize: { value: 0.011 }, uLight: { value: 1 }, uFlash: { value: 0 } };
  const brain = new THREE.Points(geo({ position: [data.brain.pos, 3], aAux: [data.brain.aux, 1], aSeed: [seeds(nBrain, 4), 1] }), mat(S.BRAIN_VERT, S.POINT_FRAG, brainU));
  brain.frustumCulled = false; human.add(brain); layers.push(brain);
  // human: fibres and trailing strands (lines), and packets along them
  const { tex, rows, L, kinds } = data.strands;
  const pathTex = new THREE.DataTexture(tex, L, rows, THREE.RGBAFormat, THREE.FloatType); pathTex.needsUpdate = true;
  const strandU = { uReveal: { value: 0 }, uLight: { value: 1 } };
  {
    const segs = rows * (L - 1), p = new Float32Array(segs * 6), t = new Float32Array(segs * 2), id = new Float32Array(segs * 2), kd = new Float32Array(segs * 2);
    let o = 0;
    for (let r = 0; r < rows; r++) for (let k = 0; k < L - 1; k++) {
      for (let e = 0; e < 2; e++) {
        const src = (r * L + k + e) * 4;
        p[o * 3] = tex[src]; p[o * 3 + 1] = tex[src + 1]; p[o * 3 + 2] = tex[src + 2];
        t[o] = (k + e) / (L - 1); id[o] = r / rows; kd[o] = kinds[r]; o++;
      }
    }
    const lines = new THREE.LineSegments(geo({ position: [p, 3], aT: [t, 1], aId: [id, 1], aKind: [kd, 1] }), mat(S.STRAND_VERT, S.LINE_FRAG, strandU));
    lines.frustumCulled = false; human.add(lines);
  }
  const pktU = { uPath: { value: pathTex }, uL: { value: L }, uReveal: { value: 0 }, uSize: { value: 0.03 }, uLight: { value: 1 }, uCol: { value: col('#ffc77a') } };
  {
    const n = rows * 2, row = new Float32Array(n), ph = seeds(n, 6), sp = seeds(n, 7), pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { row[i] = i % rows; sp[i] = 0.05 + sp[i] * 0.08; }
    const pk = new THREE.Points(geo({ position: [pos, 3], aRow: [row, 1], aPhase: [ph, 1], aSpeed: [sp, 1] }), mat(S.PATH_PACKET_VERT, S.POINT_FRAG, pktU));
    pk.frustumCulled = false; human.add(pk);
  }

  // machine: faceted glass
  const fv = data.face.verts, ft = data.face.tris, fe = data.face.edges, fn = data.face.fn;
  const core = data.lat.core;
  const glassU = { uTime: U.uTime, uLight: { value: 0 }, uMouse: U.uMouse, uMouseAmt: U.uMouseAmt, uKey: { value: v3(-0.4, 0.8, 0.6) } };
  {
    const nt = ft.length / 3, p = new Float32Array(nt * 9), nn = new Float32Array(nt * 9), f = new Float32Array(nt * 3), r = seeds(nt, 8);
    for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) {
      const v = ft[t * 3 + k];
      p.set([fv[v * 3], fv[v * 3 + 1], fv[v * 3 + 2]], (t * 3 + k) * 3);
      nn.set([fn[t * 3], fn[t * 3 + 1], fn[t * 3 + 2]], (t * 3 + k) * 3);
      f[t * 3 + k] = r[t] * 100;
    }
    const glass = new THREE.Mesh(geo({ position: [p, 3], normal: [nn, 3], aFace: [f, 1] }), new THREE.ShaderMaterial({ vertexShader: S.GLASS_VERT, fragmentShader: S.GLASS_FRAG, uniforms: glassU, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    glass.frustumCulled = false; ai.add(glass);
  }
  // machine: edges (facets + interior lattice + spokes to the core)
  const edgeU = { uReveal: { value: 0 }, uLight: { value: 1 } };
  const vNorm = i => { const x = fv[i * 3] - core[0], y = fv[i * 3 + 1] - core[1], z = fv[i * 3 + 2] - core[2]; const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
  const ln = data.lat.nodes, le = data.lat.edges;
  const spokes = []; { const r = seeds(40, 12); for (let i = 0; i < 40; i++) spokes.push((r[i] * (fv.length / 3)) | 0); }
  let aiDataU;
  {
    const list = [];
    for (let i = 0; i < fe.length; i += 2) list.push([fv.subarray(fe[i] * 3, fe[i] * 3 + 3), fv.subarray(fe[i + 1] * 3, fe[i + 1] * 3 + 3)]);
    for (let i = 0; i < le.length; i += 2) list.push([ln.subarray(le[i] * 3, le[i] * 3 + 3), ln.subarray(le[i + 1] * 3, le[i + 1] * 3 + 3)]);
    for (const s of spokes) list.push([new Float32Array(core), fv.subarray(s * 3, s * 3 + 3)]);
    const n = list.length, p = new Float32Array(n * 6), t = new Float32Array(n * 2), e = new Float32Array(n * 2), d = new Float32Array(n * 2), r = seeds(n, 13);
    list.forEach(([A, B], i) => {
      p.set(A, i * 6); p.set(B, i * 6 + 3); t[i * 2] = 0; t[i * 2 + 1] = 1; e[i * 2] = e[i * 2 + 1] = r[i];
      const mx = (A[0] + B[0]) / 2 - core[0], my = (A[1] + B[1]) / 2 - core[1], mz = (A[2] + B[2]) / 2 - core[2];
      d[i * 2] = d[i * 2 + 1] = Math.min(1, Math.hypot(mx, my, mz) / 1.7);
    });
    const edges = new THREE.LineSegments(geo({ position: [p, 3], aT: [t, 1], aE: [e, 1], aD: [d, 1] }), mat(S.EDGE_VERT, S.LINE_FRAG, edgeU));
    edges.frustumCulled = false; ai.add(edges);
    // packets travelling along edges (both directions)
    const m = Math.round(n * 1.4), pp = new Float32Array(m * 3), pb = new Float32Array(m * 3), ps = seeds(m, 14), psp = seeds(m, 15), pn = new Float32Array(m * 3);
    for (let i = 0; i < m; i++) {
      const [A, B] = list[i % n]; const flip = psp[i] > 0.5;
      pp.set(flip ? B : A, i * 3); pb.set(flip ? A : B, i * 3); psp[i] = 0.18 + psp[i] * 0.45; pn.set([0, 1, 0], i * 3);
    }
    aiDataU = { uReveal: { value: 0 }, uSize: { value: 0.022 }, uLight: { value: 1 }, uMode: { value: 1 }, uColA: { value: col('#7fe8ff') }, uColB: { value: col('#e6fbff') } };
    const pk = new THREE.Points(geo({ position: [pp, 3], aB: [pb, 3], aSeed: [ps, 1], aSpeed: [psp, 1], aNormal: [pn, 3] }), mat(S.AIPOINT_VERT, S.POINT_FRAG, aiDataU));
    pk.frustumCulled = false; ai.add(pk); layers.push(pk);
  }
  // machine: nodes at facet corners and lattice joints, and fine data dust on the facets
  const nodeU = { uReveal: { value: 0 }, uSize: { value: 0.026 }, uLight: { value: 1 }, uMode: { value: 0 }, uColA: { value: col('#6de3f9') }, uColB: { value: col('#ffffff') } };
  {
    const nv = fv.length / 3, nl = ln.length / 3, n = nv + nl, p = new Float32Array(n * 3), nn = new Float32Array(n * 3);
    p.set(fv); p.set(ln, nv * 3);
    for (let i = 0; i < nv; i++) nn.set(vNorm(i), i * 3);
    for (let i = nv; i < n; i++) nn.set([0, 0, 1], i * 3);
    const pts = new THREE.Points(geo({ position: [p, 3], aB: [new Float32Array(n * 3), 3], aSeed: [seeds(n, 16), 1], aSpeed: [new Float32Array(n), 1], aNormal: [nn, 3] }), mat(S.AIPOINT_VERT, S.POINT_FRAG, nodeU));
    pts.frustumCulled = false; ai.add(pts);
  }
  const dustU = { uReveal: { value: 0 }, uSize: { value: 0.0105 }, uLight: { value: 1 }, uMode: { value: 0 }, uColA: { value: col('#2f6bff') }, uColB: { value: col('#5fd2ff') } };
  {
    const n = data.dust.pos.length / 3;
    const d = new THREE.Points(geo({ position: [data.dust.pos, 3], aB: [new Float32Array(n * 3), 3], aSeed: [seeds(n, 17), 1], aSpeed: [new Float32Array(n), 1], aNormal: [data.dust.nor, 3] }), mat(S.AIPOINT_VERT, S.POINT_FRAG, dustU));
    d.frustumCulled = false; ai.add(d); layers.push(d);
  }
  // machine: the bright core
  const coreW = v3(...core).applyMatrix4(ai.matrixWorld);
  const glow = (pos, c, size, a, hot) => {
    const u = { uPos: { value: pos }, uSize: { value: size }, uPx: U.uPx, uCol: { value: col(c) }, uA: { value: a }, uHot: { value: hot } };
    const g = new THREE.Points(geo({ position: [new Float32Array(3), 3] }), new THREE.ShaderMaterial({ vertexShader: S.GLOW_VERT, fragmentShader: S.GLOW_FRAG, uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    g.frustumCulled = false; scene.add(g); return u;
  };
  const coreU = glow(coreW, '#78d8ff', 1.1, 0, 1.4);

  // ---------- the gap: the open order, and the connections that cross it ----------
  const hBrow = v3(0.86, 0.32, 0).applyMatrix4(human.matrixWorld), aBrow = v3(0.86, 0.32, 0).applyMatrix4(ai.matrixWorld);
  const nodeW = hBrow.clone().add(aBrow).multiplyScalar(0.5).add(v3(0, 0.02, 0.06));
  const brainW = v3(-0.12, 0.45, 0).applyMatrix4(human.matrixWorld);
  const anchorsH = [], anchorsA = [];
  for (let i = 0; i < data.anchors.length; i += 3) {
    const a = data.anchors.subarray(i, i + 3);
    anchorsH.push(v3(...a).applyMatrix4(human.matrixWorld)); anchorsA.push(v3(...a).applyMatrix4(ai.matrixWorld));
  }
  const NL = tier === 'low' ? 14 : 22, NODE_LINKS = 5, LS = 64;
  const curves = [];
  {
    const r = seeds(NL * 6, 31);
    for (let i = 0; i < NL; i++) {
      const A = anchorsH[(r[i * 6] * anchorsH.length) | 0], B = anchorsA[(r[i * 6 + 1] * anchorsA.length) | 0];
      if (i < NODE_LINKS) {
        const m1 = A.clone().lerp(nodeW, 0.5).add(v3(0, (r[i * 6 + 2] - 0.5) * 0.25, 0.05));
        const m2 = B.clone().lerp(nodeW, 0.5).add(v3(0, (r[i * 6 + 3] - 0.5) * 0.25, 0.05));
        curves.push({ c: new THREE.CatmullRomCurve3([A, m1, nodeW.clone(), m2, B], false, 'centripetal'), kind: 1 });
      } else {
        const arc = (r[i * 6 + 2] - 0.42) * 1.5, zo = (r[i * 6 + 3] - 0.3) * 0.7;
        curves.push({ c: new THREE.CubicBezierCurve3(A, A.clone().add(v3(0.55, arc, zo)), B.clone().add(v3(-0.55, arc, zo)), B), kind: 0 });
      }
    }
    // the two routes the investigation travels: from the open order into each mind
    curves.push({ c: new THREE.QuadraticBezierCurve3(nodeW.clone(), nodeW.clone().lerp(brainW, 0.5).add(v3(0, 0.55, 0.25)), brainW), kind: 2 });
    curves.push({ c: new THREE.QuadraticBezierCurve3(nodeW.clone(), nodeW.clone().lerp(coreW, 0.5).add(v3(0, 0.55, 0.25)), coreW.clone()), kind: 2 });
  }
  const NC = curves.length, ctex = new Float32Array(NC * LS * 4);
  curves.forEach((cv, r) => { for (let k = 0; k < LS; k++) { const p = cv.c.getPoint(k / (LS - 1)); ctex.set([p.x, p.y, p.z, cv.kind], (r * LS + k) * 4); } });
  const curveTex = new THREE.DataTexture(ctex, LS, NC, THREE.RGBAFormat, THREE.FloatType); curveTex.needsUpdate = true;
  const linkU = { uLink: { value: 0 }, uLight: { value: 1 }, uInv: { value: 0 }, uNodeCol: { value: col('#ffb347') } };
  {
    const segs = NC * (LS - 1), p = new Float32Array(segs * 6), t = new Float32Array(segs * 2), rw = new Float32Array(segs * 2), kd = new Float32Array(segs * 2);
    let o = 0;
    for (let r = 0; r < NC; r++) for (let k = 0; k < LS - 1; k++) for (let e = 0; e < 2; e++) {
      const src = (r * LS + k + e) * 4; p.set([ctex[src], ctex[src + 1], ctex[src + 2]], o * 3); t[o] = (k + e) / (LS - 1); rw[o] = r; kd[o] = curves[r].kind; o++;
    }
    const lines = new THREE.LineSegments(geo({ position: [p, 3], aT: [t, 1], aRow: [rw, 1], aKind: [kd, 1] }), mat(S.LINK_VERT, S.LINE_FRAG, linkU));
    lines.frustumCulled = false; scene.add(lines);
  }
  const lpU = { uPath: { value: curveTex }, uL: { value: LS }, uLink: { value: 0 }, uSize: { value: 0.034 }, uLight: { value: 1 }, uInvP: { value: 0 }, uInvA: { value: 0 }, uNodeCol: linkU.uNodeCol };
  {
    // three packets per connection (one travelling back), and for each investigation route a bright packet with a trail
    const per = 3, TRAIL = 7, n = (NC - 2) * per + 2 * TRAIL, row = new Float32Array(n), ph = seeds(n, 41), sp = seeds(n, 42);
    let o = 0;
    for (let r = 0; r < NC - 2; r++) for (let k = 0; k < per; k++) { row[o] = r; sp[o] = (0.06 + sp[o] * 0.1) * (k === 1 ? -1 : 1); o++; }
    for (const r of [NC - 2, NC - 1]) for (let k = 0; k < TRAIL; k++) { row[o] = r; sp[o] = 0; ph[o] = k / TRAIL; o++; }
    const pk = new THREE.Points(geo({ position: [new Float32Array(n * 3), 3], aRow: [row, 1], aPhase: [ph, 1], aSpeed: [sp, 1] }), mat(S.LINK_PACKET_VERT, S.POINT_FRAG, lpU));
    pk.frustumCulled = false; scene.add(pk);
  }
  // the open order: 200 points, one per unit; a second cluster of 200 for a replacement order
  const nodeGU = {
    uAPos: { value: nodeW.clone() }, uBPos: { value: nodeW.clone() }, uSize: { value: 0.027 },
    uAScale: { value: 0 }, uAAlpha: { value: 0 }, uAScatter: { value: 0 }, uAJitter: { value: 1 }, uACol: { value: col('#ffb347') },
    uBScale: { value: 0.3 }, uBAlpha: { value: 0 }, uBSpill: { value: 0 }, uBCol: { value: col('#5b7cff') },
  };
  {
    const n = 400, p = new Float32Array(n * 3), w = new Float32Array(n), r = seeds(n, 51), ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) {
      const j = i % 200, y = 1 - (j / 199) * 2, rr = Math.sqrt(1 - y * y), th = ga * j, rad = 0.13 * (0.55 + 0.45 * Math.cbrt(r[i]));
      p.set([Math.cos(th) * rr * rad, y * rad, Math.sin(th) * rr * rad], i * 3); w[i] = i < 200 ? 0 : 1;
    }
    const pts = new THREE.Points(geo({ position: [new Float32Array(n * 3), 3], aP: [p, 3], aSeed: [seeds(n, 52), 1], aWhich: [w, 1] }), mat(S.NODE_VERT, S.POINT_FRAG, nodeGU));
    pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  }
  const ringU = { uPos: { value: nodeW.clone() }, uR: { value: 0.21 }, uTime: U.uTime, uDash: { value: 1 }, uCol: { value: col('#ffb347') }, uA: { value: 0 } };
  {
    // three close loops drawn as segments read as one slightly thicker ring
    const n = 192, a = new Float32Array(n * 6), rr = new Float32Array(n * 6);
    for (let l = 0; l < 3; l++) for (let i = 0; i < n; i++) { const o = (l * n + i) * 2; a[o] = i / n * Math.PI * 2; a[o + 1] = (i + 1) / n * Math.PI * 2; rr[o] = rr[o + 1] = 1 + l * 0.012; }
    const ring = new THREE.LineSegments(geo({ position: [new Float32Array(n * 18), 3], aAng: [a, 1], aRad: [rr, 1] }), new THREE.ShaderMaterial({ vertexShader: S.RING_VERT, fragmentShader: S.RING_FRAG, uniforms: ringU, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    ring.frustumCulled = false; scene.add(ring);
  }
  const nodeGlowU = glow(nodeW.clone(), '#ffb347', 0.8, 0, 0.12);
  const bGlowU = glow(nodeW.clone(), '#5b7cff', 0.8, 0, 0.3);

  // ---------- post: controlled bloom ----------
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.4, 0.32);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  bloom.enabled = tier !== 'low';

  // ---------- framing: fit both heads into the free part of the stage ----------
  let dist = 10, W = 1, H = 1;
  const desk = () => innerWidth > 860;
  function layout() {
    W = Math.max(1, box.clientWidth); H = Math.max(1, box.clientHeight);
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    composer.setPixelRatio(dpr); composer.setSize(W, H);
    let x0, x1, y0, y1, sw, sh;
    if (desk()) {
      // the readout keeps its top fixed and reserves room for its open state, so opening it never covers the heads
      const panel = $('#panel'), was = panel.hidden; panel.hidden = false;
      const hr = read.offsetHeight; panel.hidden = was;
      const top = H - 20 - hr;
      read.style.top = top + 'px'; read.style.bottom = 'auto';
      const cr = copy.getBoundingClientRect(), br = box.getBoundingClientRect();
      x0 = cr.right - br.left - W * 0.03; x1 = W - W * 0.01; y0 = 80; y1 = Math.min(H - 20, top + 16);
      if (W < 1200) { x0 = cr.right - br.left - W * 0.02; }
      sw = 5.15; sh = 2.95;
    } else { x0 = 4; x1 = W - 4; y0 = H * 0.02; y1 = H * 0.99; sw = W / H > 1.15 ? 5.3 : 4.3; sh = 3.0; }
    const s = Math.min((x1 - x0) / sw, (y1 - y0) / sh);
    const f = Math.tan(camera.fov * Math.PI / 360);
    dist = H / s / (2 * f);
    camera.aspect = W / H;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    camera.updateProjectionMatrix();
    U.uPx.value = H * dpr / (2 * f);
    bgU.uRes.value.set(W * dpr, H * dpr);
    bgU.uGap.value.set(cx / W, 1 - cy / H);
    if (desk()) {
      const cw = read.offsetWidth, cr = copy.getBoundingClientRect(), br = box.getBoundingClientRect();
      const g = parseFloat(getComputedStyle(copy).left) || 16;
      read.style.left = (W < 1200 ? g : Math.max(cr.right - br.left + 16, Math.min(W - cw - g, cx - cw / 2))) + 'px';
    } else { read.style.left = ''; read.style.top = ''; read.style.bottom = ''; }
  }

  // ---------- state: tweened parameters for the open order ----------
  const C = { amber: col('#ffb347'), cyan: col('#6de3f9'), coral: col('#ff8a80'), cobalt: col('#5b7cff'), dim: col('#c27a62') };
  const TGT = {
    unknown: { aS: 1, aA: 0.8, aSc: 0, aJ: 1, aC: C.amber, rA: 1, rD: 1, rC: C.amber, bA: 0, bS: 0.25, bSp: 0, bC: C.cobalt, bOff: v3(0, 0, 0), nC: C.amber, gA: 0.2, gC: C.amber, bgA: 0 },
    lost: { aS: 1, aA: 0.75, aSc: 1, aJ: 0, aC: C.dim, rA: 0.55, rD: 1, rC: C.coral, bA: 1, bS: 0.9, bSp: 0, bC: C.cobalt, bOff: v3(0, 0, 0), nC: C.cobalt, gA: 0.18, gC: C.coral, bgA: 0.4 },
    arrived: { aS: 1, aA: 1, aSc: 0, aJ: 0, aC: C.cyan, rA: 0.85, rD: 0, rC: C.cyan, bA: 0.8, bS: 0.82, bSp: 1, bC: C.coral, bOff: v3(0, -0.6, 0.05), nC: C.cyan, gA: 0.35, gC: C.cyan, bgA: 0.25 },
  };
  const cur = { aS: 0, aA: 0, aSc: 0, aJ: 1, aC: C.amber.clone(), rA: 0, rD: 1, rC: C.amber.clone(), bA: 0, bS: 0.25, bSp: 0, bC: C.cobalt.clone(), bOff: v3(), nC: C.amber.clone(), gA: 0, gC: C.amber.clone(), bgA: 0 };
  let tgt = TGT[story.state];
  function stepState(dt, snap) {
    const k = snap ? 1 : 1 - Math.exp(-dt * 3.2);
    for (const key of Object.keys(cur)) {
      const c = cur[key], t = tgt[key];
      if (c.isColor || c.isVector3) c.lerp(t, k); else cur[key] = c + (t - c) * k;
    }
  }
  const pulseAt = (p, c, speed) => {
    const arr = U.uPulse.value; let i = 0;
    for (let j = 1; j < arr.length; j++) if (arr[j].w < arr[i].w) i = j;
    arr[i].set(p.x, p.y, p.z, U.uTime.value);
    U.uPulseCol.value[i].set(c.r, c.g, c.b, speed);
  };
  let inv = { t0: -99, active: false, arrived: false };

  // ---------- clocks and playback ----------
  const reduce = reduceQ.matches || clean;
  let userPaused = reduce, visible = !document.hidden, onscreen = true;
  let time = reduce ? STILL_T : 0, tOpen = reduce ? OPEN_MS : 0, skip = false;
  let raf = 0, last = 0;

  // pointer: world position on the plane between the heads, parallax target, and how strongly it acts
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(v3(0, 0, 1), 0), hit = v3();
  const mouseTgt = v3(), par = { x: 0, y: 0, tx: 0, ty: 0 };
  let amtTgt = 0, touchUntil = 0;
  function toWorld(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(plane, hit) ? hit : null;
  }
  box.addEventListener('pointermove', e => {
    if (userPaused || e.target !== canvas) return;
    const p = toWorld(e); if (!p) return;
    mouseTgt.copy(p); amtTgt = 1;
    if (e.pointerType === 'mouse') { par.tx = ndc.x; par.ty = ndc.y; }
    kick();
  });
  box.addEventListener('pointerleave', e => { if (e.pointerType === 'touch' && touchUntil) return; amtTgt = 0; par.tx = 0; par.ty = 0; });
  canvas.addEventListener('pointerdown', e => {
    const r = canvas.getBoundingClientRect();
    const np = nodeW.clone().project(camera), nx = (np.x + 1) / 2 * r.width, ny = (1 - np.y) / 2 * r.height;
    if (Math.hypot(e.clientX - r.left - nx, e.clientY - r.top - ny) < 44) { story.investigate(); return; }
    if (tOpen < OPEN_MS) { skip = true; return; }
    if (userPaused) return;
    const p = toWorld(e); if (!p) return;
    mouseTgt.copy(p);
    if (e.pointerType !== 'mouse') { amtTgt = 1; touchUntil = time + 1.6; U.uMouse.value.copy(p); U.uMouseAmt.value = Math.max(U.uMouseAmt.value, 0.8); }
    pulseAt(p, p.x < 0 ? col('#ffc27a') : col('#7fe8ff'), 1.7);
    kick();
  });

  story.on((e, s) => {
    tgt = TGT[s];
    if (userPaused) {
      if (e === 'investigate') linkU.uInv.value = 0.5;
      stepState(0, true); update(0); render(); return;
    }
    if (e === 'investigate') { inv = { t0: time, active: true, arrived: false }; pulseAt(nodeW, C.amber, 1.3); tOpen = Math.max(tOpen, OPEN_MS - 1); }
    if (e === 'state') pulseAt(nodeW, tgt.nC, 1.5);
    kick();
  });

  function setPaused(p) {
    userPaused = p;
    pauseBtn.setAttribute('aria-pressed', String(p));
    pauseBtn.textContent = p ? 'Play motion' : 'Pause motion';
    hero.classList.toggle('still', p);
    if (p) { tOpen = OPEN_MS; amtTgt = 0; U.uMouseAmt.value = 0; par.tx = par.ty = 0; par.x = par.y = 0; inv.active = false; lpU.uInvA.value = 0; stepState(0, true); update(0); render(); }
    else kick();
  }
  pauseBtn.addEventListener('click', () => setPaused(!userPaused));
  pauseBtn.setAttribute('aria-pressed', String(userPaused));
  pauseBtn.textContent = userPaused ? 'Play motion' : 'Pause motion';
  hero.classList.toggle('still', userPaused);
  reduceQ.addEventListener?.('change', e => { if (e.matches) setPaused(true); });
  const skipOpening = () => { if (tOpen < OPEN_MS) { skip = true; kick(); } };
  addEventListener('keydown', e => { if (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ') skipOpening(); });
  addEventListener('wheel', skipOpening, { passive: true });
  addEventListener('touchstart', skipOpening, { passive: true });
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) kick(); });
  new IntersectionObserver(es => { onscreen = es[0].isIntersecting; if (onscreen) kick(); }, { threshold: 0 }).observe(hero);
  let rz = 0;
  new ResizeObserver(() => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { layout(); update(0); render(); }); }).observe(box);

  // ---------- per-frame update ----------
  const proj = v3(), tmp = v3();
  function place(el, p) {
    proj.copy(p).project(camera);
    const x = (proj.x + 1) / 2 * W, y = (1 - proj.y) / 2 * H;
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    return { x, y };
  }
  function update(dt) {
    const T = time, O = tOpen;
    U.uTime.value = T;
    // the opening: assemble the minds, establish the connections, then light the missing information
    skinU.uReveal.value = win(O, 0, 3000) * 1.02;
    brainU.uReveal.value = win(O, 700, 2600) * 1.02;
    dustU.uReveal.value = nodeU.uReveal.value = aiDataU.uReveal.value = win(O, 300, 3000) * 1.02;
    edgeU.uReveal.value = win(O, 500, 2600);
    glassU.uLight.value = ease(win(O, 1500, 1800)) * 0.9;
    strandU.uReveal.value = win(O, 1500, 2200);
    pktU.uReveal.value = ease(win(O, 3000, 1200));
    linkU.uLink.value = lpU.uLink.value = win(O, 2500, 2100) * 1.35;
    const nodeIn = win(O, 3900, 900);
    coreU.uA.value = ease(win(O, 1200, 1500)) * (0.55 + 0.1 * Math.sin(T * 0.9));
    // the open order's state, eased
    stepState(dt, dt === 0);
    const pop = nodeIn < 1 ? ease(nodeIn) * (1 + 0.25 * Math.sin(nodeIn * Math.PI)) : 1;
    nodeGU.uAScale.value = cur.aS * pop * (1 + 0.035 * Math.sin(T * 1.6) * cur.aJ);
    nodeGU.uAAlpha.value = cur.aA * Math.min(1, nodeIn * 1.5);
    nodeGU.uAScatter.value = cur.aSc; nodeGU.uAJitter.value = cur.aJ; nodeGU.uACol.value.copy(cur.aC);
    nodeGU.uBAlpha.value = cur.bA; nodeGU.uBScale.value = cur.bS; nodeGU.uBSpill.value = cur.bSp; nodeGU.uBCol.value.copy(cur.bC);
    nodeGU.uBPos.value.copy(nodeW).add(cur.bOff);
    ringU.uA.value = cur.rA * nodeIn; ringU.uDash.value = cur.rD; ringU.uCol.value.copy(cur.rC);
    ringU.uR.value = 0.21 * (1 + 0.04 * Math.sin(T * 1.2));
    nodeGlowU.uA.value = cur.gA * nodeIn * (0.85 + 0.15 * Math.sin(T * 1.6)); nodeGlowU.uCol.value.copy(cur.gC);
    bGlowU.uA.value = cur.bgA * cur.bA; bGlowU.uCol.value.copy(cur.bC); bGlowU.uPos.value.copy(nodeGU.uBPos.value);
    linkU.uNodeCol.value.copy(cur.nC);
    // investigation: a packet leaves the open order for each mind; when they arrive both minds light up
    if (inv.active) {
      const k = (T - inv.t0) / 1.5;
      lpU.uInvP.value = k < 1 ? (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2) : 1;
      lpU.uInvA.value = k < 1 ? Math.min(1, k * 6) : Math.max(0, 1 - (k - 1) * 4);
      linkU.uInv.value = k < 1 ? Math.min(1, k * 4) : Math.max(0, 1 - (k - 1) * 0.8);
      if (k >= 1 && !inv.arrived) { inv.arrived = true; brainU.uFlash.value = 1; coreU.uHot.value = 2.4; pulseAt(brainW, col('#ffc27a'), 1.2); pulseAt(coreW, col('#8feaff'), 1.2); }
      if (k > 2.4) inv.active = false;
    } else if (dt > 0) { linkU.uInv.value = Math.max(0, linkU.uInv.value - dt); lpU.uInvA.value = 0; }
    brainU.uFlash.value = Math.max(0, brainU.uFlash.value - dt * 0.9);
    coreU.uHot.value = Math.max(1.4, coreU.uHot.value - dt * 2.5);
    // cursor: eased toward the pointer, and back to rest when it leaves (a touch fades by itself)
    if (touchUntil && T > touchUntil) { amtTgt = 0; touchUntil = 0; }
    if (dt > 0) {
      U.uMouse.value.lerp(mouseTgt, 1 - Math.exp(-dt * 5));
      U.uMouseAmt.value += (amtTgt - U.uMouseAmt.value) * (1 - Math.exp(-dt * (amtTgt > U.uMouseAmt.value ? 4 : 1.6)));
      const kp = 1 - Math.exp(-dt * 2.2);
      par.x += (par.tx - par.x) * kp; par.y += (par.ty - par.y) * kp;
    }
    // camera: a slow dolly in during the opening, gentle drift, and parallax that settles back when the pointer leaves
    const e = ease(win(O, 0, OPEN_MS));
    const drift = userPaused ? 0 : 1;
    const yaw = 0.02 + par.x * 0.11 + Math.sin(T * 0.07) * 0.035 * drift + (1 - e) * -0.16;
    const pitch = 0.07 + par.y * 0.06 + Math.sin(T * 0.05 + 1) * 0.015 * drift + (1 - e) * 0.05;
    const d = dist * (1 + (1 - e) * 0.22);
    camera.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * d, target.y + Math.sin(pitch) * d, target.z + Math.cos(yaw) * Math.cos(pitch) * d);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    // labels that follow the scene
    hero.classList.toggle('tags-on', O > 4300);
    const lp = place(tagGap, tmp.set(nodeW.x, 1.16, nodeW.z));
    proj.copy(nodeW).project(camera);
    tagGap.style.setProperty('--lead', Math.max(0, (1 - proj.y) / 2 * H - lp.y - 30).toFixed(0) + 'px');
    // the replacement-order label sits at chin height in the gap, kept clear of the readout card
    proj.copy(nodeW).add(cur.bOff).project(camera);
    const by = (1 - proj.y) / 2 * H;
    let ly = (1 - tmp.set(nodeW.x, -0.62, nodeW.z + 0.1).project(camera).y) / 2 * H;
    if (desk()) ly = Math.min(ly, read.offsetTop - 44);
    ly = Math.max(ly, by + 30);
    tagB.style.transform = `translate3d(${((tmp.x + 1) / 2 * W).toFixed(1)}px, ${ly.toFixed(1)}px, 0)`;
    tagB.style.setProperty('--lead', Math.max(0, ly - by - 22).toFixed(0) + 'px');
    // the two captions: above the heads on desktop, under the chins on phones; always kept inside the stage
    const ty = desk() ? 1.42 : -1.12;
    const copyR = desk() ? copy.getBoundingClientRect().right - box.getBoundingClientRect().left + 12 : 0;
    for (const [el, g] of [[tagH, human], [tagM, ai]]) {
      proj.copy(tmp.set(desk() && W >= 1200 ? -0.4 : 0.1, ty, 0).applyMatrix4(g.matrixWorld)).project(camera);
      const hw = el.offsetWidth / 2 + 8;
      // narrow desktops have no room beside the title: the captions sit just above the readout instead
      const low = !desk() || W < 1200;
      const x = Math.min(W - hw, Math.max(hw + (low ? 0 : copyR), (proj.x + 1) / 2 * W)), y = !desk() ? H - 12 : low ? read.offsetTop - 10 : (1 - proj.y) / 2 * H;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }
  }
  function render() { composer.render(); }

  // ---------- adaptive quality: watch frame time after the opening and step down if the device struggles ----------
  const frameTimes = []; let level = 0, fpsAvg = 60;
  function monitor(dt) {
    if (tOpen < OPEN_MS || dt <= 0) return;
    frameTimes.push(dt); fpsAvg = fpsAvg * 0.95 + (1 / dt) * 0.05;
    if (frameTimes.length < 90) return;
    const med = frameTimes.sort((a, b) => a - b)[45]; frameTimes.length = 0;
    if (med > 0.027 && level < 3 && !window.__dg.lockQuality) {
      level++;
      if (level === 1) { dpr = Math.min(dpr, 1); layout(); }
      if (level === 2) bloom.enabled = false;
      if (level === 3) for (const o of layers) o.geometry.setDrawRange(0, Math.floor(o.geometry.attributes.position.count * 0.55));
    }
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    const play = !userPaused;
    if (play) { time += dt; if (tOpen < OPEN_MS) tOpen = Math.min(OPEN_MS, tOpen + dt * 1000 * (skip ? 5 : 1)); }
    update(play ? dt : 0);
    render();
    monitor(dt);
    window.__dg.frames++;
    if (play && visible && onscreen) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && visible && onscreen) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  window.__dg = {
    ready: false, tier, frames: 0, build: data.ms, lockQuality: false,
    get level() { return level; }, get fps() { return Math.round(fpsAvg); },
    get running() { return raf !== 0; }, get mouse() { return U.uMouseAmt.value; }, get pulses() { return U.uPulse.value.filter(p => U.uTime.value - p.w < 3.4 && U.uTime.value >= p.w).length; },
    get state() { return story.state; }, get invAt() { return inv.t0; }, get assembled() { return tOpen >= OPEN_MS; }, get paused() { return userPaused; },
    // QA helpers: show a given moment of the opening (ms) at a given ambient time (s) as a still frame
    tags() { const g = el => { const m = /translate3d\(([-\d.]+)px, ([-\d.]+)px/.exec(el.style.transform); return m ? [+m[1], +m[2]] : null; }; return { gap: g(tagGap), lead: parseFloat(tagGap.style.getPropertyValue('--lead')), human: g(tagH), machine: g(tagM), b: g(tagB), W, H }; },
    at(ms, t) { userPaused = true; hero.classList.add('still'); tOpen = ms; time = t ?? ms / 1000; U.uMouseAmt.value = amtTgt = 0; stepState(0, true); update(0); render(); },
    play() { setPaused(false); },
  };
  layout();
  update(0); render();
  window.__dg.ready = true;
  if (!userPaused) kick();
  return true;
}
