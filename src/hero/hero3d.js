// Real-time 3D hero. Ported from the approved creative prototype creative/prototypes/hero-3d.html
// (second pass, Dec 20; three.js r170). Original scene code; all geometry, outlines and textures are made in code.
// To take a newer prototype: copy its module script here, change the import paths and the WebGL catch, keep the wrapper,
// and re-apply the site edits marked 'site:' (ledger words, panel wording for a late order, Replay button).
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';

export function initHero() {
const $ = s => document.querySelector(s);
const canvas = $('#gl'), box = $('#box');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const narrowQ = matchMedia('(max-width: 860px)');

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { box.classList.add('no-gl'); return false; }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04070F');
scene.fog = new THREE.FogExp2('#050a1a', 0.042);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;

const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 1200);

// ---------- palette ----------
const COL = { cyan: new THREE.Color('#6DE3F9'), amber: new THREE.Color('#FFB347'), cobalt: new THREE.Color('#315DE8'), ti: new THREE.Color('#E3EBF4') };

// ---------- lights: a cool key from above, the table's own glow, blue rims from the window ----------
scene.add(new THREE.HemisphereLight('#2a4c9c', '#02040a', 0.3));
const key = new THREE.SpotLight('#cfe2ff', 26, 30, Math.PI / 7, 0.8, 1.6);
key.position.set(-1.5, 9, 2); key.target.position.set(0, 1, 0); scene.add(key, key.target);
const rimL = new THREE.DirectionalLight('#4f7bff', 1.1); rimL.position.set(-6, 4, -9); scene.add(rimL);
const rimR = new THREE.DirectionalLight('#7fdcff', 0.7); rimR.position.set(7, 3, -6); scene.add(rimR);
const up = new THREE.PointLight('#6DE3F9', 1.4, 5, 1.8); up.position.set(0, 1.3, 0); scene.add(up);
const gapLight = new THREE.PointLight('#FFB347', 2, 1.6, 2); gapLight.position.set(0.1, 1.55, 0.05); scene.add(gapLight);

// ---------- the world outside: an operations room high above a port at night ----------
const world = new THREE.Group(); scene.add(world);
{
  // sky: deep midnight above, a cobalt haze on the horizon
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#010309') }, mid: { value: new THREE.Color('#040b22') }, hor: { value: new THREE.Color('#10285e') } },
    vertexShader: 'varying vec3 vW; void main(){ vW = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top,mid,hor; varying vec3 vW; void main(){ float y = vW.y; vec3 c = mix(mid, top, smoothstep(0.02, 0.35, y)); c = mix(hor, c, smoothstep(-0.02, 0.06, abs(y + 0.0))); c = mix(c, vec3(0.004,0.008,0.02), smoothstep(-0.02,-0.25,y)); gl_FragColor = vec4(c,1.); }'
  }));
  world.add(sky);

  // the port below: container yards, quays, roads and the city beyond, as several thousand lights
  const pts = [], cols = [];
  const warm = new THREE.Color('#ffc98a'), white = new THREE.Color('#dfe9ff'), cyan = new THREE.Color('#7fe3ff'), cob = new THREE.Color('#5f86ff');
  const Y = -26, rnd = (a, b) => a + Math.random() * (b - a);
  const add = (x, z, c, b) => { const d = Math.hypot(x, z + 10); const k = b * Math.max(0.12, Math.min(1, 140 / d)); pts.push(x, Y, z); cols.push(c.r * k, c.g * k, c.b * k); };
  // container yards: tight blocks of lamps in rows
  for (let yard = 0; yard < 26; yard++) {
    const cx = rnd(-140, 140), cz = rnd(-230, -45), w = rnd(14, 34), d = rnd(6, 14);
    for (let i = 0; i < w; i += 1.6) for (let j = 0; j < d; j += 2.2) if (Math.random() < 0.8) add(cx + i, cz + j, Math.random() < 0.7 ? warm : white, rnd(0.5, 1));
  }
  // quay line along the water, with crane lamps
  for (let x = -170; x < 170; x += 1.2) { add(x, -60 + Math.sin(x * 0.02) * 4, white, 0.9); if (Math.random() < 0.05) for (let h = 0; h < 3; h++) add(x + h * 0.6, -61.5, cyan, 1); }
  // roads: long dotted lines into the distance
  for (let r = 0; r < 7; r++) { const x0 = rnd(-130, 130), a = rnd(-0.22, 0.22); for (let z = -40; z > -330; z -= 2.4) add(x0 + (z + 40) * a, z, warm, 0.3); }
  // the city beyond: sparse, cooler, thinning toward the horizon
  for (let i = 0; i < 5200; i++) { const z = -rnd(150, 380), x = rnd(-380, 380); add(x, z, Math.random() < 0.3 ? cob : (Math.random() < 0.5 ? white : warm), rnd(0.25, 0.7)); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const city = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.55, vertexColors: true, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  world.add(city);
  // ships at anchor: brighter single lights on the dark water
  const sg = new THREE.BufferGeometry(), sp = [];
  for (let i = 0; i < 24; i++) sp.push(rnd(-160, 160), Y, rnd(-58, -20));
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  world.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#bfefff', size: 0.9, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })));
  // a soft band of light hanging over the far city
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(900, 60), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec2 vU; void main(){ float a = exp(-pow((vU.y-0.35)*5.,2.)) * (1.-pow(abs(vU.x-0.5)*2.,3.)); gl_FragColor = vec4(vec3(0.16,0.32,0.75)*a*0.3, 1.); }'
  }));
  haze.position.set(0, -14, -330); world.add(haze);
}

// the room: a mirror-dark floor and a wall of glass with thin frames
const room = new THREE.Group(); scene.add(room);
{
  // phones get a plain dark floor instead of a live reflection, to save battery
  const plain = new THREE.Mesh(new THREE.PlaneGeometry(44, 30), new THREE.MeshStandardMaterial({ color: '#03060d', metalness: 0.6, roughness: 0.35 }));
  plain.rotation.x = -Math.PI / 2; plain.position.set(0, -0.002, 6); room.add(plain);
  if (!narrowQ.matches) {
    const mirror = new Reflector(new THREE.PlaneGeometry(44, 30), { textureWidth: 1024, textureHeight: 1024, color: '#3a4252', clipBias: 0.003 });
    mirror.rotation.x = -Math.PI / 2; mirror.position.set(0, 0, 6); room.add(mirror);
  }
  // a dim, slightly rough skin over the mirror so the reflection reads as polished stone, not water
  const skin = new THREE.Mesh(new THREE.PlaneGeometry(44, 30), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vU; void main(){ vU = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec2 vU; void main(){ float r = length(vU - vec2(0., 6.))/14.; gl_FragColor = vec4(0.008,0.014,0.03, mix(0.45, 0.97, smoothstep(0.2, 1.1, r))); }'
  }));
  skin.rotation.x = -Math.PI / 2; skin.position.set(0, 0.004, 6); room.add(skin);
  const frameMat = new THREE.MeshStandardMaterial({ color: '#0a0f1c', metalness: 0.8, roughness: 0.4 });
  for (let x = -20; x <= 20; x += 5) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 16, 0.05), frameMat); m.position.set(x, 8, -9); room.add(m); }
  const sill = new THREE.Mesh(new THREE.BoxGeometry(44, 0.08, 0.3), frameMat); sill.position.set(0, 0.04, -9); room.add(sill);
  const sillGlow = new THREE.Mesh(new THREE.BoxGeometry(44, 0.012, 0.012), new THREE.MeshBasicMaterial({ color: '#2b55d8' })); sillGlow.position.set(0, 0.09, -8.84); room.add(sillGlow);
  // faint reflections on the glass, so the window reads as glass
  const glassRef = new THREE.Mesh(new THREE.PlaneGeometry(44, 16), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec2 vU; void main(){ float s = smoothstep(0.0,0.02,fract(vU.x*6.+vU.y*0.9)) * (1.-smoothstep(0.02,0.06,fract(vU.x*6.+vU.y*0.9))); float a = 0.03 + s*0.05; a *= smoothstep(0.0,0.4,vU.y); gl_FragColor = vec4(vec3(0.35,0.55,1.)*a,1.); }'
  }));
  glassRef.position.set(0, 8, -9.05); room.add(glassRef);
}

// outside: quay cranes on the waterfront with warning lights, and light strips in the ceiling that the floor reflects
const blinkers = [];
{
  const dark = new THREE.MeshBasicMaterial({ color: '#070c1a', fog: false });
  for (let i = 0; i < 7; i++) {
    const c = new THREE.Group(), x = -60 + i * 19 + (i % 2) * 4, z = -62 - (i % 3) * 3;
    for (const dz of [-2, 2]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.6, 16, 0.6), dark); leg.position.set(0, 8, dz); c.add(leg); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 30), dark); beam.position.set(0, 16, 6); c.add(beam);
    const red = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: '#b8463c', fog: false, transparent: true })); red.position.set(0, 16.8, 20); c.add(red); blinkers.push(red.material);
    c.position.set(x, -26, z); c.rotation.y = 0.05 * (i - 3); world.add(c);
  }
  for (const x of [-6, 0, 6]) { const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 18), new THREE.MeshBasicMaterial({ color: '#9fc3ff' })); strip.position.set(x, 9.5, 2); room.add(strip); }
}

// light falling on the table from above, made visible by the haze in the room
const shafts = new THREE.Group(); scene.add(shafts);
{
  const mk = (r0, r1, h, col, op) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 48, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { c: { value: new THREE.Color(col) }, o: { value: op } },
    vertexShader: 'varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ vU = uv; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 c; uniform float o; varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ float edge = pow(abs(dot(vN,vV)), 1.6); float a = o * edge * smoothstep(0.0, 0.55, vU.y) * (1.-smoothstep(0.75,1.,vU.y)); gl_FragColor = vec4(c*a, 1.); }'
  }));
  const s1 = mk(0.25, 2.6, 8, '#7fb4ff', 0.1); s1.position.set(-0.3, 5.0, 0); s1.rotation.z = 0.08; shafts.add(s1);
  const s2 = mk(0.15, 1.1, 8, '#9fe9ff', 0.07); s2.position.set(1.2, 5.0, -0.6); s2.rotation.z = -0.12; shafts.add(s2);
}

// dust in the light
const dust = (() => {
  const n = 240, p = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 3.4; p.set([Math.cos(a) * r, 1.05 + Math.random() * 3.8, Math.sin(a) * r], i * 3); seed[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } },
    vertexShader: 'attribute float seed; uniform float t; varying float vA; void main(){ vec3 p = position; p.y += mod(t*0.04 + seed*4., 3.8) - seed*0.0; p.y = 1.05 + mod(p.y - 1.05, 3.8); p.x += sin(t*0.3 + seed*20.)*0.08; vec4 mv = modelViewMatrix*vec4(p,1.); vA = (0.35 + 0.65*fract(seed*7.)) * smoothstep(1.05,1.5,p.y) * (1.-smoothstep(3.8,4.8,p.y)); gl_PointSize = (2.0 + 3.0*fract(seed*13.)) * (6.0 / -mv.z); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,d)*vA; gl_FragColor = vec4(vec3(0.75,0.88,1.)*a*0.7, 1.); }'
  });
  const pts = new THREE.Points(g, m); pts.layers.set(1); scene.add(pts); return m;
})();


// ---------- the table ----------
const TABLE_Y = 1.0, TR = 2.5;
const table = new THREE.Group(); scene.add(table);
{
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(TR, TR, 0.08, 128), new THREE.MeshPhysicalMaterial({ color: '#0c2252', metalness: 0.1, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.92 }));
  glass.position.y = TABLE_Y - 0.04; table.add(glass);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(TR, 0.018, 12, 256), new THREE.MeshBasicMaterial({ color: '#9ff0ff' }));
  rim.rotation.x = Math.PI / 2; rim.position.y = TABLE_Y; table.add(rim);
  const rim2 = rim.clone(); rim2.material = new THREE.MeshBasicMaterial({ color: '#2f6cff' }); rim2.position.y = TABLE_Y - 0.08; table.add(rim2);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.75, TABLE_Y - 0.08, 48), new THREE.MeshStandardMaterial({ color: '#1a2236', metalness: 0.9, roughness: 0.28 }));
  ped.position.y = (TABLE_Y - 0.08) / 2; table.add(ped);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.04, 48), new THREE.MeshStandardMaterial({ color: '#b8855e', metalness: 1, roughness: 0.3 }));
  band.position.y = 0.55; table.add(band);
  // the map: concentric rings, a fine grid and soft abstract land, drawn into a texture
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024);
  x.strokeStyle = 'rgba(109,227,249,0.22)'; x.lineWidth = 1.2;
  for (let i = 1; i <= 6; i++) { x.beginPath(); x.arc(512, 512, i * 80, 0, 7); x.stroke(); }
  x.strokeStyle = 'rgba(109,227,249,0.08)';
  for (let i = 0; i <= 1024; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 1024); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(1024, i); x.stroke(); }
  // abstract landmasses as stippled dots (not real geography)
  const blobs = [[300, 330, 170], [700, 300, 150], [620, 690, 190], [300, 720, 120]];
  for (let k = 0; k < 9000; k++) {
    const px = Math.random() * 1024, py = Math.random() * 1024;
    let inside = false; for (const [bx, by, br] of blobs) { const d = Math.hypot(px - bx, py - by) / br; if (d < 1 - 0.18 * Math.sin(px * 0.02 + py * 0.015)) inside = true; }
    if (inside && Math.hypot(px - 512, py - 512) < 500) { x.fillStyle = 'rgba(120,180,255,0.55)'; x.fillRect(px, py, 2, 2); }
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const map = new THREE.Mesh(new THREE.CircleGeometry(TR * 0.98, 128), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  map.rotation.x = -Math.PI / 2; map.position.y = TABLE_Y + 0.002; table.add(map);
}
const tableBase = new Set(table.children);
table.children[0].layers.set(1); // the glass top's highlights would show as hot spots in the floor

// ---------- network on the table ----------
const P = (u, v, h = 0) => new THREE.Vector3(u * TR, TABLE_Y + h, v * TR);
const NODES = {
  supplier: P(-0.62, -0.42), hub: P(-0.7, 0.22), air: P(0.08, -0.72), dc: P(0.62, -0.22), port: P(-0.22, 0.6), store: P(0.58, 0.48)
};
const pads = new THREE.Group(); table.add(pads);
// buildings drawn as light: a faint glass volume, bright edges and a lit roof line
const holoFill = new THREE.MeshBasicMaterial({ color: '#2f6cff', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false });
const holoEdge = new THREE.LineBasicMaterial({ color: '#8eeeff', transparent: true, opacity: 0.9 });
const holoFloor = new THREE.LineBasicMaterial({ color: '#4f8cff', transparent: true, opacity: 0.35 });
function holoBox(w, h, d) {
  const g = new THREE.Group(), geo = new THREE.BoxGeometry(w, h, d);
  const fill = new THREE.Mesh(geo, holoFill); fill.position.y = h / 2; g.add(fill);
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), holoEdge); e.position.y = h / 2; g.add(e);
  // floor lines, like levels inside a building
  const pts = []; for (let y = 0.03; y < h; y += 0.035) { pts.push(-w / 2, y, d / 2, w / 2, y, d / 2, w / 2, y, d / 2, w / 2, y, -d / 2); }
  if (pts.length) { const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.add(new THREE.LineSegments(lg, holoFloor)); }
  return g;
}
function warehouse(s = 1) {
  const g = new THREE.Group();
  const a = holoBox(0.36 * s, 0.13 * s, 0.24 * s); g.add(a);
  const b = holoBox(0.14 * s, 0.24 * s, 0.14 * s); b.position.set(-0.1 * s, 0, -0.02 * s); g.add(b);
  const c = holoBox(0.08 * s, 0.34 * s, 0.08 * s); c.position.set(0.12 * s, 0, 0.06 * s); g.add(c);
  return g;
}

const padMat = new THREE.MeshBasicMaterial({ color: '#6DE3F9' });
for (const [k, v] of Object.entries(NODES)) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.008, 8, 64), padMat); ring.rotation.x = Math.PI / 2; ring.position.copy(v).add(new THREE.Vector3(0, 0.004, 0)); pads.add(ring);
  if (k !== 'port') { const w = warehouse(k === 'hub' || k === 'dc' ? 1 : 0.8); w.position.copy(v); w.rotation.y = Math.random() * 0.6; pads.add(w); }
}

// routes: tubes along lifted curves; dash pattern through a repeating alpha texture
const dashTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 4; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 34, 4); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
const routes = [];
function route(a, b, lift, kind) {
  const A = NODES[a], B = NODES[b], M = A.clone().lerp(B, 0.5); M.y += lift;
  const curve = new THREE.QuadraticBezierCurve3(A.clone().setY(A.y + 0.02), M, B.clone().setY(B.y + 0.02));
  const len = curve.getLength();
  const col = kind === 'unknown' ? COL.amber : COL.cyan;
  const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 1, depthWrite: false });
  if (kind !== 'known') { const t = dashTex.clone(); t.needsUpdate = true; t.repeat.set(len * (kind === 'assumed' ? 9 : 6), 1); mat.alphaMap = t; }
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 96, kind === 'unknown' ? 0.014 : 0.01, 8, false), mat);
  table.add(mesh);
  const r = { a, b, kind, curve, mesh, mat, len, pulses: [] };
  if (kind === 'known') for (let i = 0; i < 2; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 12), new THREE.MeshBasicMaterial({ color: '#d8fbff' })); table.add(p); r.pulses.push({ m: p, o: i / 2 }); }
  routes.push(r); return r;
}
route('hub', 'port', 0.12, 'known'); route('port', 'store', 0.1, 'known'); route('air', 'dc', 0.35, 'known'); route('dc', 'store', 0.16, 'known');
route('supplier', 'hub', 0.18, 'assumed'); route('hub', 'air', 1.1, 'assumed');
const orderRoute = route('supplier', 'dc', 0.08, 'unknown');

// container ship on the sea lane between port and store
const ship = new THREE.Group(); table.add(ship);
{
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.12), new THREE.MeshStandardMaterial({ color: '#0d1630', metalness: 0.5, roughness: 0.4 })); hull.position.y = 0.03; ship.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), hull.material); bow.rotation.z = -Math.PI / 2; bow.rotation.x = Math.PI / 4; bow.scale.set(1, 1, 0.9); bow.position.set(0.31, 0.03, 0); ship.add(bow);
  const cols = ['#d8e6ff', '#9fbdf2', '#6f93dc'];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.05), new THREE.MeshStandardMaterial({ color: cols[(i + j + k) % 3], roughness: 0.5 })); b.position.set(-0.18 + i * 0.065, 0.08 + j * 0.042, -0.027 + k * 0.054); ship.add(b); }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.1), new THREE.MeshStandardMaterial({ color: '#e3ebf4' })); bridge.position.set(0.2, 0.11, 0); ship.add(bridge);
  ship.scale.setScalar(1.1);
}
const seaCurve = routes[1].curve;

// aircraft on the high flight arc
const plane = new THREE.Group(); table.add(plane);
{
  const m = new THREE.MeshPhysicalMaterial({ color: '#f2f6fb', roughness: 0.25, clearcoat: 1 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.26, 8, 16), m); body.rotation.z = Math.PI / 2; plane.add(body);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.006, 0.34), m); wing.position.x = 0.01; plane.add(wing);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.006), m); tail.position.set(-0.14, 0.04, 0); plane.add(tail);
  const stab = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.005, 0.12), m); stab.position.set(-0.14, 0.01, 0); plane.add(stab);
  plane.scale.setScalar(1.3);
}
const flightCurve = routes[5].curve;

// drone over the store
const drone = new THREE.Group(); table.add(drone);
{
  const m = new THREE.MeshStandardMaterial({ color: '#e3ebf4', roughness: 0.3, metalness: 0.4 });
  drone.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.08), m));
  for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.008, 0.01), m); a.position.set(dx * 0.05, 0, dz * 0.05); a.rotation.y = Math.atan2(dz, dx); drone.add(a); const r = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.003, 24), new THREE.MeshBasicMaterial({ color: '#9fdcff', transparent: true, opacity: 0.5 })); r.position.set(dx * 0.08, 0.012, dz * 0.08); drone.add(r); }
  const parcel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.05), new THREE.MeshStandardMaterial({ color: '#c9935a', roughness: 0.8 })); parcel.position.y = -0.05; drone.add(parcel);
  drone.position.copy(NODES.store).add(new THREE.Vector3(0.12, 0.75, 0.05));
}

// ---------- the living digital twin: traffic, port, stock levels and a scanning sweep ----------
const twin = { trucks: [], extra: [] };
{
  // port: two quay cranes and stacked containers, in the same light-drawn style as the buildings
  const port = NODES.port;
  for (const [dx, h] of [[-0.12, 0.3], [0.06, 0.26]]) {
    const c = new THREE.Group();
    const leg = holoBox(0.015, h, 0.015); const leg2 = leg.clone(); leg.position.set(0, 0, -0.05); leg2.position.set(0, 0, 0.05); c.add(leg, leg2);
    const boom = holoBox(0.02, 0.018, 0.3); boom.position.set(0, h, 0.06); c.add(boom);
    c.position.copy(port).add(new THREE.Vector3(dx, 0, -0.05)); pads.add(c);
  }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 1 + ((i + j) % 3); k++) {
    const b = holoBox(0.055, 0.03, 0.025); b.position.copy(port).add(new THREE.Vector3(-0.1 + i * 0.06, k * 0.032, 0.1 + j * 0.03)); pads.add(b);
  }
  // stock on hand at each site: a column whose style says how sure we are
  const stock = { supplier: [0.18, 'assumed'], hub: [0.26, 'known'], dc: [0.3, 'known'], store: [0.08, 'known'], air: [0.12, 'assumed'] };
  for (const [k, [h, kind]] of Object.entries(stock)) {
    const g = new THREE.CylinderGeometry(0.018, 0.018, h, 16, 1, true);
    const m = new THREE.MeshBasicMaterial({ color: '#6DE3F9', transparent: true, opacity: kind === 'known' ? 0.75 : 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const col = new THREE.Mesh(g, m); col.position.copy(NODES[k]).add(new THREE.Vector3(0.2, h / 2, 0.12)); pads.add(col);
    const cap = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.004, 6, 24), new THREE.MeshBasicMaterial({ color: '#cff6ff' })); cap.rotation.x = Math.PI / 2; cap.position.copy(col.position).add(new THREE.Vector3(0, h / 2, 0)); pads.add(cap);
  }
  // a slow scanning sweep across the map
  const sweep = new THREE.Mesh(new THREE.CircleGeometry(TR * 0.97, 96), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform float a; varying vec2 vP; void main(){ float t = atan(vP.y, vP.x); float d = mod(a - t, 6.2831853); float s = exp(-d * 3.2) * 0.22; float r = length(vP) / ' + (TR * 0.97).toFixed(3) + '; s *= smoothstep(1.0, 0.85, r) * smoothstep(0.0, 0.2, r); gl_FragColor = vec4(vec3(0.35, 0.8, 1.0) * s, 1.); }'
  }));
  sweep.rotation.x = -Math.PI / 2; sweep.position.y = TABLE_Y + 0.004; table.add(sweep); twin.sweep = sweep;
  // trucks on the road legs: a light-drawn box with two headlights each
  const hl = new THREE.MeshBasicMaterial({ color: '#fff3d6' });
  for (const [ri, n] of [[0, 3], [3, 3], [4, 2]]) for (let i = 0; i < n; i++) {
    const t = new THREE.Group(); const body = holoBox(0.07, 0.035, 0.032); body.position.y = -0.005; t.add(body);
    for (const z of [-0.01, 0.01]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), hl); l.position.set(0.037, 0.01, z); t.add(l); }
    table.add(t); twin.trucks.push({ t, r: routes[ri], o: i / n, dir: i % 2 ? -1 : 1 });
  }
  // a second ship heading the other way, and a second aircraft on the air leg
  const ship2 = ship.clone(); ship2.scale.setScalar(0.85); table.add(ship2); twin.ship2 = ship2;
  const plane2 = plane.clone(); plane2.scale.setScalar(1.0); table.add(plane2); twin.plane2 = plane2;
}

// the open order: an amber container over the order's route, a beam, and markers for plan and last scan
const gap = new THREE.Group(); table.add(gap);
const GAP_POS = orderRoute.curve.getPoint(0.55).clone();
{
  const geo = new THREE.BoxGeometry(0.42, 0.2, 0.2);
  const fill = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#FFB347', transparent: true, opacity: 0.14, depthWrite: false }));
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: '#FFB347' }));
  const crate = new THREE.Group(); crate.add(fill, edges);
  for (let i = 1; i < 8; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.19, 0.205), new THREE.MeshBasicMaterial({ color: '#FFB347', transparent: true, opacity: 0.5 })); l.position.x = -0.21 + i * 0.0525; crate.add(l); }
  crate.position.copy(GAP_POS).add(new THREE.Vector3(0, 0.55, 0)); crate.name = 'crate'; gap.add(crate);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.05, 0.5, 32, 1, true), new THREE.MeshBasicMaterial({ color: '#FFB347', transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
  beam.position.copy(GAP_POS).add(new THREE.Vector3(0, 0.25, 0)); beam.name = 'beam'; gap.add(beam);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 8, 64), new THREE.MeshBasicMaterial({ color: '#FFB347' })); ring.rotation.x = Math.PI / 2; ring.position.copy(GAP_POS).setY(TABLE_Y + 0.01); ring.name = 'ring'; gap.add(ring);
  const wave = ring.clone(); wave.material = new THREE.MeshBasicMaterial({ color: '#FFB347', transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }); wave.name = 'wave'; gap.add(wave);
}
const planMarker = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.07), new THREE.MeshBasicMaterial({ color: '#6DE3F9', wireframe: true }));
const seenMarker = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.06), new THREE.MeshStandardMaterial({ color: '#e3ebf4', emissive: '#6DE3F9', emissiveIntensity: 0.2 }));
table.add(planMarker, seenMarker);

// ---------- the two of them: painted-light figures in profile, facing each other across the table ----------
// Each figure is a flat layer drawn from a hand-made outline and lit in the shader as if it were rounded
// (ellipsoid "impostors"), so it takes the room's light like a sculpted form. A generated character plate
// can later replace each layer in the same slot without changing the scene.
const FIG = {
  analyst: {
    body: 'M330 470 C300 430 268 360 278 290 C286 200 340 132 420 114 C472 102 532 110 562 140 C584 160 580 186 566 202 C576 230 580 252 584 272 C590 284 592 292 588 300 C585 308 590 318 600 336 C612 356 628 378 634 392 C637 401 626 407 612 405 C601 404 598 410 600 417 C606 424 606 432 600 438 C604 444 603 452 596 458 C600 474 600 494 588 509 C575 524 550 528 530 524 C510 520 492 530 486 546 C482 570 490 600 502 624 L520 640 C562 660 604 702 640 760 C670 812 690 880 700 1000 L706 3000 L54 3000 L60 1000 C72 880 110 760 176 690 C228 640 288 602 318 562 C334 532 340 500 330 470 Z',
    hair: 'M278 292 C286 200 340 132 420 114 C472 102 532 110 562 140 C584 160 580 186 566 202 C548 186 520 178 492 184 C468 190 452 204 444 226 C436 248 432 268 428 290 C406 296 392 312 388 334 C360 346 330 372 306 404 C288 374 276 336 278 292 Z',
    lens: 'M584 298 C596 296 606 302 607 312 L607 326 C605 335 596 339 587 336 C580 331 579 305 584 298 Z',
    arm: 'M444 302 L584 300 L584 307 L446 310 Z',
    ear: 'M430 296 C452 290 466 306 464 330 C462 352 448 364 432 360 C424 340 424 316 430 296 Z',
    blazerLine: 'M520 640 C540 700 560 760 572 860', // lapel edge catching light
    collar: 'M484 598 C494 612 508 628 522 642 L512 660 C498 646 488 628 482 610 Z',
    ell: [[438, 318, 170, 210], [470, 560, 120, 200], [380, 1600, 330, 1150]],
    base: '#3a2418', base2: '#0c1428', split: 625, tex: 0.22, stub: [548, 478, 70, 62], key: '#9fe6ff', keyI: 0.95, rim: '#5b86ff', rimI: 1.7, spec: 0.12, amb: 0.2
  },
  robot: {
    body: 'M400 470 C330 450 290 390 288 320 C286 210 360 128 470 122 C570 118 630 180 644 250 L650 284 C648 290 644 292 642 296 C654 304 660 322 656 338 C652 346 646 350 640 352 C642 372 640 392 634 410 C628 430 616 446 600 456 L540 474 C530 476 524 480 522 488 L520 570 C560 580 620 610 660 660 C700 720 712 860 716 1000 L720 3000 L66 3000 L70 1000 C76 880 100 780 150 720 C190 672 250 640 300 626 C340 616 380 600 412 578 L418 500 C416 488 410 478 400 470 Z',
    eye: 'M642 300 C653 307 658 321 655 336 L648 336 C650 323 647 311 639 304 Z',
    seams: ['M598 152 C626 228 630 320 606 452', 'M300 400 C360 420 440 430 520 420'],
    ear: [440, 330, 46],
    neck: [505, 527, 549],
    chest: 'M604 690 C640 740 660 800 666 880',
    shell: 'M196 760 C214 668 300 616 420 606 C540 598 634 640 676 716 C690 744 694 770 690 790 C640 760 560 744 470 746 C380 748 290 770 214 820 C200 806 194 784 196 760 Z',
    ell: [[468, 300, 188, 186], [470, 530, 60, 120], [392, 1600, 330, 1120]],
    base: '#c9d4e1', base2: '#39414f', split: 640, tex: 0.08, key: '#d9f6ff', keyI: 0.95, rim: '#6da2ff', rimI: 0.8, spec: 0.85, amb: 0.2
  }
};
const svgShapes = d => new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`).paths.flatMap(p => SVGLoader.createShapes(p));
const strokeGeo = (d, w) => { const g = []; for (const p of new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`).paths) for (const sp of p.subPaths) { const s = SVGLoader.pointsToStroke(sp.getPoints(48), SVGLoader.getStrokeStyle(w, '#fff', 'round', 'round')); if (s) g.push(s); } return g; };
function figMaterial(f, override = {}) {
  const o = Object.assign({}, f, override);
  const e = o.ell.map(a => new THREE.Vector4(...a)); while (e.length < 4) e.push(new THREE.Vector4(0, 0, 1, 1));
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
    uniforms: {
      uE: { value: e }, nE: { value: o.ell.length }, uBase: { value: new THREE.Color(o.base) }, uBase2: { value: new THREE.Color(o.base2) }, uSplit: { value: o.split },
      uKey: { value: new THREE.Color(o.key).multiplyScalar(o.keyI) }, uRim: { value: new THREE.Color(o.rim).multiplyScalar(o.rimI) }, uSpec: { value: o.spec }, uAmb: { value: o.amb },
      uGap: { value: new THREE.Color('#FFB347') }, uGapI: { value: 0 }, uFade: { value: 1 }, uTex: { value: o.tex ?? 0.18 }, uStrand: { value: o.strand ?? 0 }, uStub: { value: new THREE.Vector4(...(o.stub || [0, 0, 1, 1])) }
    },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `
      uniform vec4 uE[4]; uniform int nE; uniform vec3 uBase, uBase2, uKey, uRim, uGap; uniform float uSplit, uSpec, uAmb, uGapI, uFade, uTex, uStrand; uniform vec4 uStub;
      varying vec2 vP;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }
      void main(){
        float best = 1e9; vec2 bd = vec2(0.);
        for (int i = 0; i < 4; i++) { if (i >= nE) break; vec2 d = (vP - uE[i].xy) / uE[i].zw; float q = dot(d,d); if (q < best) { best = q; bd = d; } }
        vec3 n = best < 1. ? vec3(bd.x, -bd.y, sqrt(1. - best)) : normalize(vec3(bd.x, -bd.y, 0.06));
        n = normalize(n);
        vec3 base = mix(uBase, uBase2, smoothstep(uSplit - 30., uSplit + 30., vP.y));
        vec3 L = normalize(vec3(0.78, -0.18, 0.6));          // the table's glow, in front of and below the face
        vec3 B = normalize(vec3(-0.85, 0.35, 0.25));         // window light from behind
        float dif = max(dot(n, L), 0.);
        float rim = pow(1. - n.z, 2.2) * max(dot(normalize(n.xy + 1e-4), normalize(B.xy)), 0.);
        float fr = pow(1. - n.z, 2.6) * max(dot(normalize(n.xy + 1e-4), normalize(L.xy)), 0.);
        vec3 H = normalize(L + vec3(0.,0.,1.)); float sp = pow(max(dot(n, H), 0.), 38.) * uSpec;
        float tx = vn(vP * 0.045) * 0.6 + vn(vP * 0.16) * 0.3 + vn(vP * 0.6) * 0.1;
        base *= 1. + (tx - 0.5) * uTex * 2.;
        { vec2 sd = (vP - uStub.xy) / uStub.zw; float sm = (1. - smoothstep(0.6, 1., length(sd))) * step(0.5, uStub.z); base *= 1. - sm * (0.35 + 0.4 * step(0.55, hh(floor(vP * 0.9)))); }
        if (uStrand > 0.) { float st = vn(vec2(vP.x * 0.35 + vP.y * 0.12, vP.y * 0.02)); base *= 0.55 + uStrand * 1.4 * st; sp *= 0.4 + st; }
        vec3 c = base * (uAmb + dif * uKey) + uRim * rim + uKey * fr * 0.55 + uKey * sp + uGap * uGapI * dif * 0.35;
        float fade = pow(1. - smoothstep(860., 1180., vP.y), 1.6);   // the body falls away into the dark below the table line
        gl_FragColor = vec4(c * mix(0.25, 1., fade), uFade * fade);
      }`
  });
}
const figures = {};
function buildFigure(name) {
  const f = FIG[name], g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.ShapeGeometry(svgShapes(f.body), 24), figMaterial(f)); g.add(body);
  const glowMat = new THREE.MeshBasicMaterial({ color: '#8eeeff', side: THREE.DoubleSide, transparent: true });
  if (name === 'analyst') {
    const hair = new THREE.Mesh(new THREE.ShapeGeometry(svgShapes(f.hair), 24), figMaterial(f, { base: '#0b0c11', base2: '#0b0c11', spec: 0.5, rim: '#6f8fff', rimI: 1.1, key: '#9fe6ff', keyI: 0.5, strand: 0.9 })); hair.position.z = 0.5; g.add(hair);
    const ear = new THREE.Mesh(new THREE.ShapeGeometry(svgShapes(f.ear), 16), figMaterial(f, { ell: [[448, 328, 30, 40]], keyI: 0.6 })); ear.position.z = 0.8; g.add(ear);
    const lens = new THREE.Mesh(new THREE.ShapeGeometry(svgShapes(f.lens), 12), new THREE.MeshBasicMaterial({ color: '#7fdcff', transparent: true, opacity: 0.55, side: THREE.DoubleSide })); lens.position.z = 1.2; g.add(lens);
    const arm = new THREE.Mesh(new THREE.ShapeGeometry(svgShapes(f.arm), 4), new THREE.MeshBasicMaterial({ color: '#141821', side: THREE.DoubleSide })); arm.position.z = 1.1; g.add(arm);
    for (const s of strokeGeo(f.lens, 3)) { const m = new THREE.Mesh(s, new THREE.MeshBasicMaterial({ color: '#cff6ff', side: THREE.DoubleSide })); m.position.z = 1.3; g.add(m); }
    const collar = new THREE.Mesh(new THREE.ShapeGeometry(svgShapes(f.collar), 8), figMaterial(f, { base: '#c8d2e0', base2: '#c8d2e0', ell: [[520, 640, 60, 60]], keyI: 0.7 })); collar.position.z = 0.9; g.add(collar);
    for (const s of strokeGeo(f.blazerLine, 2.5)) { const m = new THREE.Mesh(s, new THREE.MeshBasicMaterial({ color: '#3d5fae', side: THREE.DoubleSide, transparent: true, opacity: 0.8 })); m.position.z = 1; g.add(m); }
  } else {
    const eye = new THREE.Mesh(new THREE.ShapeGeometry(svgShapes(f.eye), 12), glowMat); eye.position.z = 1.2; g.add(eye); g.userData.eye = glowMat;
    const ring = new THREE.Mesh(new THREE.RingGeometry(f.ear[2] - 7, f.ear[2], 64), glowMat); ring.position.set(f.ear[0], f.ear[1], 1.2); g.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(f.ear[2] - 7, 64), figMaterial(f, { ell: [[f.ear[0], f.ear[1], 60, 60]], base: '#8794a6', spec: 1 })); disc.position.set(0, 0, 1.0); disc.geometry.translate(f.ear[0], f.ear[1], 0); g.add(disc);
    const shell = new THREE.Mesh(new THREE.ShapeGeometry(svgShapes(f.shell), 24), figMaterial(f, { base: '#dfe7f0', base2: '#dfe7f0', ell: [[440, 760, 260, 170]], spec: 1 })); shell.position.z = 0.8; g.add(shell);
    for (const s of strokeGeo(f.shell, 2)) { const m = new THREE.Mesh(s, new THREE.MeshBasicMaterial({ color: '#7d8ca1', side: THREE.DoubleSide })); m.position.z = 0.85; g.add(m); }
    for (const y of f.neck) { const l = new THREE.Mesh(new THREE.PlaneGeometry(100, 3.5), glowMat); l.position.set(469, y, 1.2); g.add(l); }
    for (const s of strokeGeo(f.chest, 5)) { const m = new THREE.Mesh(s, glowMat); m.position.z = 1.2; g.add(m); }
    for (const d of f.seams) for (const s of strokeGeo(d, 2.2)) { const m = new THREE.Mesh(s, new THREE.MeshBasicMaterial({ color: '#56657a', side: THREE.DoubleSide, transparent: true, opacity: 0.85 })); m.position.z = 1.1; g.add(m); }
  }
  g.userData.body = body;
  const holder = new THREE.Group(); holder.add(g); scene.add(holder);
  figures[name] = { holder, g, f };
  return holder;
}
buildFigure('analyst'); buildFigure('robot');
// the figures stay out of the floor's reflection, so their bodies can fade into the dark cleanly
for (const k of ['analyst', 'robot']) figures[k].holder.traverse(o => { o.layers.set(1); o.renderOrder = 5; });
// ATLAS character plates (original AI-generated art, see docs/ASSET_LICENCES.md) replace the coded figures
// once they load. ?coded keeps the coded figures, for comparison. (Second creative handoff, hero-plates/INTEGRATE.md.)
const plates = {}, PLATE_H = 3.6;
const PLATE_POS = { analyst: new THREE.Vector3(-2.55, 3.48, -0.35), robot: new THREE.Vector3(2.55, 3.48, -0.35) };
if (!location.search.includes('coded')) {
  const tl = new THREE.TextureLoader();
  for (const k of ['analyst', 'robot']) {
    tl.load(import.meta.env.BASE_URL + 'plates/' + k + '_plate.png', tex => {
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      const H = PLATE_H, plate = new THREE.Mesh(new THREE.PlaneGeometry(H, H), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.004, depthWrite: false, toneMapped: false, color: k === 'analyst' ? new THREE.Color(1.08, 1.08, 1.1) : new THREE.Color(0.92, 0.95, 1) }));
      plate.position.set((k === 'analyst' ? -0.1 : 0.1) * H, -0.42 * H, 0); plate.layers.set(1); plate.renderOrder = 5;
      figures[k].g.visible = false; figures[k].holder.add(plate); plates[k] = plate; frame();
    }, undefined, () => {});
  }
}
// what stands on the table is seen from above only; the floor reflects the table itself
for (const c of table.children) if (!tableBase.has(c)) c.traverse(o => o.layers.set(1));
camera.layers.enable(1);
const FIG_SCALE = 0.0026; // figure units to metres in this scene: the table reads as a large planning table
figures.analyst.g.scale.set(FIG_SCALE, -FIG_SCALE, FIG_SCALE);
figures.robot.g.scale.set(-FIG_SCALE, -FIG_SCALE, FIG_SCALE);
// anchor each figure by the top of its head so placement is in scene terms
figures.analyst.g.position.set(-0.47 * 1000 * FIG_SCALE, 0.114 * 1000 * FIG_SCALE, 0);
figures.robot.g.position.set(0.47 * 1000 * FIG_SCALE, 0.122 * 1000 * FIG_SCALE, 0);
const figHead = { analyst: new THREE.Vector3(-0.03, -0.22, 0), robot: new THREE.Vector3(0.0, -0.19, 0) }; // head centre relative to anchor


// ---------- post-processing: bloom for the light, tone-mapped output ----------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.55, 0.94);
composer.addPass(bloom);
composer.addPass(new OutputPass());
// film grain and a soft vignette, applied after tone mapping, so flat colour areas read as photographed light
const grain = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, t: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform float t; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + t) * 43758.5453); } void main(){ vec4 c = texture2D(tDiffuse, vUv); float n = h(vUv * 1000.) - 0.5; c.rgb += n * 0.035; float v = smoothstep(1.15, 0.35, length((vUv - 0.5) * vec2(1.25, 1.))); c.rgb *= mix(0.72, 1., v); gl_FragColor = c; }'
});
composer.addPass(grain);

// ---------- framing: the copy sits left on desktop, so the table sits right of centre ----------
const camBase = new THREE.Vector3(), lookAt = new THREE.Vector3();
const FIGPOS = { analyst: new THREE.Vector3(-2.85, 3.4, -1.0), robot: new THREE.Vector3(2.9, 3.45, -1.25) };
const VIEW_DIR = new THREE.Vector3(0.8, 4.4, 15.5).normalize();
const deckLeftQ = matchMedia('(min-width: 1101px)');
function frame() {
  const w = box.clientWidth, h = box.clientHeight, narrow = narrowQ.matches;
  renderer.setSize(w, h, false); composer.setSize(w, h);
  camera.aspect = w / h;
  // fit the two figures and the table into the part of the screen the words leave free
  const ui = narrow ? 0 : Math.min(w * 0.33, 470) + Math.max(w * 0.03, 16) + 48;
  camera.fov = narrow ? 34 : 26;
  const hf = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
  // site: a little wider on phones and wide screens so neither figure is cut at the edge
  const wide = plates.analyst || plates.robot, span = narrow ? (wide ? 5.3 : 7.4) : deckLeftQ.matches ? (wide ? 8.3 : 7.6) : (wide ? 8.6 : 6.9), D = span / (((w - ui) / w) * 2 * Math.tan(hf));
  lookAt.set(0, narrow ? 1.75 : 1.6, 0);
  camBase.copy(lookAt).addScaledVector(VIEW_DIR, D);
  camera.setViewOffset(w, h, -ui / 2, h * (narrow ? (wide ? -0.1 : 0.04) : deckLeftQ.matches ? -0.06 : 0.09), w, h);
  camera.updateProjectionMatrix();
  for (const k of ['analyst', 'robot']) { figures[k].holder.position.copy(plates[k] ? PLATE_POS[k] : FIGPOS[k]); if (plates[k] && narrow) figures[k].holder.position.x *= 0.84; }
  for (const t of tags) if (t.wide) t.el.classList.toggle('gone', narrow);
  draw(true);
}

// ---------- state: lens, day, order status ----------
const caps = {
  // site: describe the demonstrated ordering rule, not models in general
  all: '<b>The ordering rule here counts all three the same way.</b> An unconfirmed order goes into its sum exactly like stock on the shelf. That is the decision gap.',
  known: '<b>Known:</b> counted, confirmed or seen. Stock on the shelf, deliveries that arrived.',
  assumed: '<b>Assumed:</b> taken as true without checking. Fixed lead times, schedules, and that “inbound” means “arriving”.',
  unknown: '<b>Unknown:</b> the 200-unit order is overdue and nobody has confirmed it. Is it late, or lost?'
};
let lens = 'all', day = 1, status = 'unknown';
$('#cap').innerHTML = caps.all;
document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => {
  lens = b.dataset.l; document.querySelectorAll('.seg button').forEach(x => x.setAttribute('aria-pressed', x === b));
  $('#cap').innerHTML = caps[lens]; document.querySelectorAll('.pin').forEach(x => x.setAttribute('aria-pressed', 'false')); applyState();
}));
// decision points on the table: each one says what kind of knowledge it is and whether checking it would change the answer
const PINS = {
  shelf: { k: 'known', at: () => NODES.store, cap: '<b>Shelf count · Known.</b> 20 units were counted on the shelf this morning. Checking again would not change the answer.' },
  lead: { k: 'assumed', at: () => routes[4].curve.getPoint(0.5), cap: '<b>Supplier lead time · Assumed.</b> The plan uses the same lead time every time. If it is really longer, the order is late, not lost, and a new order would double the stock.' },
  berth: { k: 'assumed', at: () => NODES.port, cap: '<b>Port berth · Assumed.</b> The schedule says the ship docks on time. One phone call to the port would confirm it.' }
};
document.querySelectorAll('.pin').forEach(b => {
  const d = PINS[b.dataset.p]; b.dataset.k = d.k;
  b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    document.querySelectorAll('.pin').forEach(x => x.setAttribute('aria-pressed', x === b && on));
    lens = on ? d.k : 'all';
    document.querySelectorAll('.seg button').forEach(x => x.setAttribute('aria-pressed', x.dataset.l === lens));
    $('#cap').innerHTML = on ? d.cap : caps.all; applyState();
  });
});
const DUE = 6, LAST = 3;
function applyState() {
  for (const r of routes) {
    const on = lens === 'all' || lens === r.kind;
    let col = r.kind === 'unknown' ? (day > DUE ? COL.amber : COL.cyan) : COL.cyan;
    if (r === orderRoute && status === 'arrived') col = COL.cyan;
    r.mat.color.copy(col); r.mat.opacity = on ? (r === orderRoute && status === 'lost' ? 0.25 : 1) : 0.12;
    r.pulses.forEach(p => p.m.visible = on);
  }
  const overdue = day > DUE && status === 'unknown';
  const crate = gap.getObjectByName('crate'), beam = gap.getObjectByName('beam'), ring = gap.getObjectByName('ring'), wave = gap.getObjectByName('wave');
  const gapOn = lens === 'all' || lens === 'unknown';
  crate.visible = beam.visible = (day > DUE) && status !== 'lost' && gapOn;
  const colr = status === 'arrived' ? COL.cyan : COL.amber;
  crate.children.forEach(c => c.material.color && c.material.color.copy(colr)); beam.material.color.copy(colr); ring.material.color.copy(day > DUE ? colr : COL.cyan); wave.visible = overdue && gapOn;
  gapLight.intensity = overdue ? 2 : 0;
  // plan keeps moving to the warehouse; the last confirmed scan stays at day 3
  const tPlan = Math.min(1, (day - 1) / (DUE - 1)), tSeen = Math.min(tPlan, (LAST - 1) / (DUE - 1));
  planMarker.position.copy(orderRoute.curve.getPoint(tPlan)).add(new THREE.Vector3(0, 0.06, 0));
  seenMarker.position.copy(orderRoute.curve.getPoint(tSeen)).add(new THREE.Vector3(0, 0.05, 0));
  planMarker.visible = day > LAST && status === 'unknown';
  planMarker.material.color.copy(day > DUE ? COL.amber : COL.cyan);
  // words
  const late = day - DUE;
  $('#dayOut').textContent = day; $('#day').value = day; $('#day').setAttribute('aria-valuetext', 'Day ' + day);
  $('#real').classList.toggle('late', day > DUE);
  $('#realB').textContent = day <= LAST ? 'On its way' : day < DUE ? 'No news since day 3' : day === DUE ? 'Due today' : late + ' day' + (late > 1 ? 's' : '') + ' overdue';
  $('#gapTxt').textContent = day <= LAST ? 'On its way · due day 6' : day < DUE ? 'No scan since day 3' : day === DUE ? 'Due today · nothing yet' : 'Overdue. Status unconfirmed.';
  $('#tAnalyst').classList.toggle('off', day <= DUE);
  $('#recTxt').textContent = status === 'lost' ? 'Order 200 units.' : 'Order 0 units.';
  // site: the ledger names what the formula recommends, what is confirmed and what is still missing
  const sysB = $('#sysB'); if (sysB) sysB.textContent = status === 'lost' ? 'Order 200' : 'Order 0';
  const miss = $('#missB'); if (miss) miss.textContent = status !== 'unknown' ? (status === 'lost' ? 'Nothing (if lost)' : 'Nothing (if late)') : day <= LAST ? 'Nothing yet' : day <= DUE ? 'A scan since day 3' : 'Late, or lost?';
  draw(true);
}

// ---------- open order panel ----------
const panel = $('#panel'), out = $('#out'), tGap = $('#tGap');
const results = {
  // site: a late order shows why writing it off would create duplicate stock
  arrived: ['Order 0: counting it was right', 'If it is only late, the 200 still come. Writing it off and reordering 200 would take stock to 420 against a target of 220: duplicate stock.'],
  lost: ['Order 200', 'The 200 will never come. Only 20 are real, so, with the same target of 220, top up by 200.'],
  unknown: ['Don’t assume either', 'Counting it risks running out. Reordering risks duplicate stock if it is only late. Check first.']
};
function setStatus(s) { status = s; panel.querySelectorAll('.st button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === s)); out.innerHTML = '<b>' + results[s][0] + '</b><p>' + results[s][1] + '</p>'; applyState(); }
panel.querySelectorAll('.st button').forEach(b => b.addEventListener('click', () => setStatus(b.dataset.s)));
function openPanel() { box.closest('.hero').classList.add('panel-open'); panel.hidden = false; tGap.setAttribute('aria-expanded', 'true'); tGap.querySelector('.open').textContent = 'Close the order'; $('#copy').classList.add('dim'); if (day <= DUE) { day = 9; stopPlay(); } setStatus('unknown'); panel.querySelector('.st [aria-pressed=true]').focus(); }
function closePanel() { box.closest('.hero').classList.remove('panel-open'); panel.hidden = true; tGap.setAttribute('aria-expanded', 'false'); tGap.querySelector('.open').textContent = 'Open the order'; $('#copy').classList.remove('dim'); setStatus('unknown'); tGap.focus(); }
tGap.addEventListener('click', () => panel.hidden ? openPanel() : closePanel());
$('#close').addEventListener('click', closePanel);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) closePanel(); });

// ---------- timeline ----------
let timer = 0;
const playBtn = $('#play'), pi = $('#pi');
function stopPlay() { clearInterval(timer); timer = 0; pi.setAttribute('d', 'M3 2 L14 8 L3 14 Z'); playBtn.setAttribute('aria-label', 'Play the 14 days'); }
function play(to = 14) {
  if (timer) return stopPlay();
  if (day >= to) day = 1;
  pi.setAttribute('d', 'M3 2 H6 V14 H3 Z M10 2 H13 V14 H10 Z'); playBtn.setAttribute('aria-label', 'Pause');
  applyState();
  timer = setInterval(() => { day++; applyState(); if (day >= to) stopPlay(); }, 650);
}
playBtn.addEventListener('click', () => play(14));
// site: a labelled replay that always starts again from day 1
const replayBtn = $('#replay'); if (replayBtn) replayBtn.addEventListener('click', () => { stopPlay(); day = 1; applyState(); play(14); });
$('#day').addEventListener('input', e => { stopPlay(); day = +e.target.value; applyState(); });

// ---------- labels pinned to 3D points ----------
const tags = [
  { wide: true, el: $('#tRobot'), obj: () => figures.robot.holder.localToWorld(figHead.robot.clone().add(new THREE.Vector3(0, 0.36, 0))), dx: -0.5 },
  { el: tGap, obj: () => gap.getObjectByName('crate').getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.32, 0)), dx: -0.5 },
  { wide: true, el: $('#tAnalyst'), obj: () => figures.analyst.holder.localToWorld(figHead.analyst.clone().add(new THREE.Vector3(0, 0.36, 0))), dx: -0.5 }
];
document.querySelectorAll('.pin').forEach(el => tags.push({ el, obj: () => table.localToWorld(PINS[el.dataset.p].at().clone().add(new THREE.Vector3(0, 0.16, 0))), dx: -0.5, below: true }));
const v = new THREE.Vector3();
function placeTags() {
  const w = box.clientWidth, h = box.clientHeight;
  for (const t of tags) {
    v.copy(t.obj()).project(camera);
    const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
    const ew = t.el.offsetWidth, eh = t.el.offsetHeight;
    t.el.style.transform = `translate(${Math.max(8, Math.min(w - ew - 8, x + t.dx * ew)).toFixed(1)}px,${Math.max(narrowQ.matches ? 8 : 74, Math.min(h - eh - 8, y - eh)).toFixed(1)}px)`;
  }
}

// ---------- motion ----------
let paused = false, tx = 0, ty = 0, cx = 0, cy = 0, last = performance.now(), running = false, needs = true;
box.addEventListener('pointermove', e => {
  if (reduce.matches || paused || narrowQ.matches) return;
  const r = box.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - 0.5); ty = ((e.clientY - r.top) / r.height - 0.5);
  kick();
});
box.addEventListener('pointerleave', () => { tx = ty = 0; kick(); });
$('#pause').addEventListener('click', () => { paused = !paused; $('#pause').setAttribute('aria-pressed', paused); $('#pause').textContent = paused ? 'Play motion' : 'Pause motion'; kick(); });
const tmp = new THREE.Vector3();
function draw(force) {
  if (force) needs = true;
  if (!running) { step(performance.now(), true); }
}
function step(t, once) {
  const dt = Math.min(50, t - last) / 1000; last = t;
  const moving = !(reduce.matches || paused);
  cx += (tx - cx) * 0.06; cy += (ty - cy) * 0.06;
  camera.position.copy(camBase).add(tmp.set(cx * 0.8, -cy * 0.35, 0));
  camera.lookAt(lookAt);
  const s = t / 1000;
  if (moving) {
    for (const r of routes) {
      if (r.mat.alphaMap) r.mat.alphaMap.offset.x -= dt * (r.kind === 'assumed' ? 0.6 : 0.35);
      for (const p of r.pulses) { const k = (s * 0.18 + p.o) % 1; p.m.position.copy(r.curve.getPoint(k)); }
    }
    ship.position.copy(seaCurve.getPoint(0.35 + 0.05 * Math.sin(s * 0.25)));
    plane.position.copy(flightCurve.getPoint((s * 0.05) % 1)); plane.lookAt(flightCurve.getPoint(((s * 0.05) % 1) + 0.01 > 1 ? 1 : (s * 0.05) % 1 + 0.01)); plane.rotateY(-Math.PI / 2);
    drone.position.y = TABLE_Y + 0.75 + Math.sin(s * 1.3) * 0.03;
    blinkers.forEach((m, i) => m.opacity = 0.35 + 0.65 * (Math.sin(s * 2.2 + i * 1.7) > 0.6 ? 1 : 0));
    twin.sweep.material.uniforms.a.value = (s * 0.35) % 6.2831853;
    for (const tr of twin.trucks) {
      let k = (s * 0.035 + tr.o) % 1; if (tr.dir < 0) k = 1 - k;
      const p = tr.r.curve.getPoint(k), q = tr.r.curve.getPoint(Math.min(0.999, Math.max(0.001, k + 0.01 * tr.dir)));
      tr.t.position.copy(p).add(new THREE.Vector3(0, 0.025, 0)); tr.t.lookAt(q.x, p.y + 0.025, q.z); tr.t.rotateY(-Math.PI / 2);
    }
    twin.ship2.position.copy(seaCurve.getPoint(0.72 - 0.04 * Math.sin(s * 0.2))); twin.ship2.lookAt(seaCurve.getPoint(0.6)); twin.ship2.rotateY(-Math.PI / 2);
    { const c = routes[2].curve, k = (s * 0.07) % 1; twin.plane2.position.copy(c.getPoint(k)); twin.plane2.lookAt(c.getPoint(Math.min(1, k + 0.01))); twin.plane2.rotateY(-Math.PI / 2); }
    const wave = gap.getObjectByName('wave'); const k = (s * 0.5) % 1; wave.scale.setScalar(1 + k * 1.6); wave.material.opacity = 0.6 * (1 - k);
    gap.getObjectByName('crate').position.y = GAP_POS.y + 0.55 + Math.sin(s * 1.1) * 0.025;
    figures.robot.g.userData.eye.opacity = 0.75 + 0.25 * Math.sin(s * 1.6);
    figures.analyst.holder.position.y = (plates.analyst ? PLATE_POS : FIGPOS).analyst.y + Math.sin(s * 0.5) * 0.006;
    figures.robot.holder.position.y = (plates.robot ? PLATE_POS : FIGPOS).robot.y + Math.sin(s * 0.42 + 1.3) * 0.005;
  } else {
    ship.position.copy(seaCurve.getPoint(0.35)); plane.position.copy(flightCurve.getPoint(0.6));
    for (const r of routes) r.pulses.forEach((p, i) => p.m.position.copy(r.curve.getPoint(0.25 + i * 0.5)));
    for (const tr of twin.trucks) { tr.t.position.copy(tr.r.curve.getPoint(tr.o)).add(new THREE.Vector3(0, 0.025, 0)); }
    twin.ship2.position.copy(seaCurve.getPoint(0.72)); twin.plane2.position.copy(routes[2].curve.getPoint(0.4));
  }
  ship.lookAt(seaCurve.getPoint(0.36)); ship.rotateY(-Math.PI / 2);
  dust.uniforms.t.value = moving ? s : 12;
  grain.uniforms.t.value = moving ? (s % 10) : 1;
  figures.analyst.holder.quaternion.copy(camera.quaternion); figures.robot.holder.quaternion.copy(camera.quaternion);
  composer.render();
  placeTags();
  needs = false;
}
function loop(t) { if (!running) return; step(t); requestAnimationFrame(loop); }
function start() { if (running) return; running = true; last = performance.now(); requestAnimationFrame(loop); }
function stop() { running = false; }
function kick() { if (!reduce.matches && !paused && visible) start(); else draw(true); }
let visible = true;
new IntersectionObserver(es => es.forEach(e => { visible = e.isIntersecting; if (visible && !paused && !reduce.matches) start(); else stop(); })).observe(box);
reduce.addEventListener('change', () => { if (reduce.matches) stop(); else kick(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else kick(); });
const ro = new ResizeObserver(frame); ro.observe(box);
narrowQ.addEventListener('change', frame); deckLeftQ.addEventListener('change', frame);

// first visit: the days run once so the order slips from due to overdue; reduced motion opens on day 9
frame();
applyState();
if (reduce.matches) { day = 9; applyState(); } else { setTimeout(() => play(9), 1200); start(); }
window.__dg = { ready: true, scene, shafts, room, world, plates, gap };
if (location.hash === '#clean') document.body.classList.add('clean');
return true;
}
