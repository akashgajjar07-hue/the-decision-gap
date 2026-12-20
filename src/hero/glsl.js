// GLSL for the Two Minds. All motion happens on the GPU: ambient drift, the assembly morph, cursor attraction and
// repulsion, localised illumination, click pulses, flowing packets and the open-order cluster's states.

export const COMMON = /* glsl */`
uniform float uTime;
uniform vec3 uMouse;
uniform float uMouseAmt;
uniform vec4 uPulse[4];
uniform vec4 uPulseCol[4];
uniform float uPx;
float h11(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
vec3 h31(float n){ return vec3(h11(n), h11(n + 17.13), h11(n + 41.7)); }
vec3 pulses(vec3 p, out float amt){
  vec3 c = vec3(0.0); amt = 0.0;
  for (int i = 0; i < 4; i++) {
    float age = uTime - uPulse[i].w;
    if (age < 0.0 || age > 3.4) continue;
    float r = age * uPulseCol[i].w;
    float d = distance(p, uPulse[i].xyz);
    float a = exp(-pow((d - r) * 10.0, 2.0)) * (1.0 - age / 3.4) / (1.0 + r * 0.8);
    c += uPulseCol[i].rgb * a; amt += a;
  }
  return c;
}
float mouseAt(vec3 p){ vec2 d = p.xy - uMouse.xy; return uMouseAmt * exp(-dot(d, d) / 0.09); }
float ease3(float k){ k = clamp(k, 0.0, 1.0); return 1.0 - pow(1.0 - k, 3.0); }
`;

export const POINT_FRAG = /* glsl */`
varying vec3 vCol; varying float vA;
void main(){
  vec2 q = gl_PointCoord - 0.5; float r2 = dot(q, q) * 4.0;
  if (r2 > 1.0) discard;
  float a = exp(-r2 * 3.2);
  gl_FragColor = vec4(vCol, vA * a);
}`;

export const LINE_FRAG = /* glsl */`
varying vec3 vCol; varying float vA; varying float vT; varying float vGrow;
void main(){
  if (vT > vGrow) discard;
  gl_FragColor = vec4(vCol, vA);
}`;

// ---- the human mind: surface particles (skin), copper to gold, strongest at the silhouette ----
export const SKIN_VERT = COMMON + /* glsl */`
attribute vec3 aNormal; attribute float aSeed;
uniform float uReveal, uSize, uLight;
uniform vec3 uColA, uColB, uColC;
uniform float uBack;
varying vec3 vCol; varying float vA;
void main(){
  float s = aSeed;
  vec3 p = position + aNormal * sin(uTime * 0.7 + s * 50.0) * 0.006;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vec3 n = normalize(mat3(modelMatrix) * aNormal);
  // assembly: each particle arrives from a scattered nebula, on its own delay
  float k = clamp((uReveal - s * 0.5) / 0.5, 0.0, 1.0); float ke = ease3(k);
  vec3 off = (h31(s * 311.0) - 0.5) * vec3(3.4, 2.6, 2.4) + vec3(uBack * 0.8, 0.0, 0.0);
  w.xyz += off * (1.0 - ke);
  // cursor: gentle repulsion and a local glow; pulses: a ring of light that lifts the skin as it passes
  float mi = mouseAt(w.xyz);
  vec2 md = w.xy - uMouse.xy;
  w.xy += normalize(md + 1e-4) * mi * 0.11;
  w.xyz += n * mi * 0.04;
  float pa; vec3 pc = pulses(w.xyz, pa);
  w.xyz += n * pa * 0.05;
  vec4 mv = viewMatrix * w;
  gl_Position = projectionMatrix * mv;
  vec3 V = normalize(cameraPosition - w.xyz);
  float ndv = dot(n, V);
  float rim = pow(1.0 - abs(ndv), 2.6);
  float front = smoothstep(-0.3, 0.3, ndv);
  float neck = smoothstep(-1.72, -0.95, position.y);
  vec3 col = mix(uColA, uColB, smoothstep(0.15, 0.95, h11(s * 91.0)));
  col = mix(col, uColC, rim * 0.7);
  float a = (0.03 + rim * 0.72) * mix(0.16, 1.0, front) * neck * uLight;
  a *= smoothstep(0.0, 0.25, k);
  vCol = mix(col, vec3(1.0, 0.86, 0.62), clamp(mi * 0.5 + pa * 0.5, 0.0, 0.8)) + pc * 0.12;
  vA = a * (1.0 + mi * 0.9 + pa * 0.8);
  gl_PointSize = uSize * (0.65 + 0.7 * h11(s * 13.0)) * uPx / -mv.z * (1.0 + pa * 0.7 + mi * 0.5);
}`;

// ---- the human brain: points on winding folds, with slow travelling waves of activity ----
export const BRAIN_VERT = COMMON + /* glsl */`
attribute float aAux; attribute float aSeed;
uniform float uReveal, uSize, uLight, uFlash;
varying vec3 vCol; varying float vA;
void main(){
  float s = aSeed;
  vec3 p = position;
  vec4 w = modelMatrix * vec4(p, 1.0);
  float k = clamp((uReveal - s * 0.6) / 0.4, 0.0, 1.0); float ke = ease3(k);
  vec3 c0 = (modelMatrix * vec4(-0.12, 0.42, 0.0, 1.0)).xyz;
  w.xyz = mix(c0 + (w.xyz - c0) * 0.15, w.xyz, ke);
  float wave = 0.5 + 0.5 * sin(dot(position, vec3(4.6, 2.9, 1.7)) - uTime * 1.1 + s * 1.5);
  float fire = pow(wave, 7.0);
  float mi = mouseAt(w.xyz);
  float pa; vec3 pc = pulses(w.xyz, pa);
  vec4 mv = viewMatrix * w;
  gl_Position = projectionMatrix * mv;
  vec3 gold = vec3(1.0, 0.62, 0.26), hot = vec3(1.0, 0.86, 0.6);
  vCol = mix(mix(gold, hot, fire), vec3(1.0, 0.9, 0.7), clamp(mi * 0.4 + uFlash * 0.5, 0.0, 0.7)) + pc * 0.1;
  vA = (0.08 + 0.26 * aAux) * (0.5 + fire * 1.3) * uLight * (1.0 + mi * 1.2 + pa * 0.9 + uFlash * 1.1) * k;
  gl_PointSize = uSize * (0.7 + 0.6 * h11(s * 7.0)) * uPx / -mv.z * (1.0 + fire * 0.5 + uFlash * 0.4);
}`;

// ---- fibres on the skin and strands trailing behind: lines that grow during the opening, with light flowing along ----
export const STRAND_VERT = COMMON + /* glsl */`
attribute float aT; attribute float aId; attribute float aKind;
uniform float uReveal, uLight;
varying vec3 vCol; varying float vA; varying float vT; varying float vGrow;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  float mi = mouseAt(w.xyz);
  float pa; vec3 pc = pulses(w.xyz, pa);
  vec4 mv = viewMatrix * w;
  gl_Position = projectionMatrix * mv;
  float flow = pow(fract(aT * 1.4 - uTime * 0.11 + aId * 7.3), 9.0);
  float env = aKind > 0.5 ? pow(1.0 - aT, 1.6) : sin(3.14159 * aT);
  float neck = smoothstep(-1.75, -1.0, position.y);
  float base = aKind > 0.5 ? 0.12 : 0.11;
  vA = (base + flow * 0.9) * env * neck * uLight * (1.0 + mi * 2.5 + pa * 1.6);
  vec3 cop = vec3(0.86, 0.42, 0.18), gold = vec3(1.0, 0.76, 0.4);
  vCol = mix(mix(cop, gold, flow), vec3(1.0, 0.85, 0.6), clamp(mi * 0.6 + pa * 0.6, 0.0, 0.8)) + pc * 0.1;
  vT = aT; vGrow = clamp(uReveal * 1.6 - h11(aId * 5.1) * 0.6, 0.0, 1.0);
}`;

// packets travelling along fibres and strands (positions read from a float texture of the paths)
export const PATH_PACKET_VERT = COMMON + /* glsl */`
attribute float aRow; attribute float aPhase; attribute float aSpeed;
uniform sampler2D uPath; uniform float uL;
uniform float uReveal, uSize, uLight;
uniform vec3 uCol;
varying vec3 vCol; varying float vA;
vec3 pathAt(float row, float t){
  float fi = clamp(t, 0.0, 1.0) * (uL - 1.0); float i0 = floor(fi);
  vec4 a = texelFetch(uPath, ivec2(int(i0), int(row)), 0);
  vec4 b = texelFetch(uPath, ivec2(int(min(i0 + 1.0, uL - 1.0)), int(row)), 0);
  return mix(a.xyz, b.xyz, fi - i0);
}
void main(){
  float t = fract(aPhase + uTime * aSpeed);
  vec3 p = pathAt(aRow, t);
  vec4 w = modelMatrix * vec4(p, 1.0);
  float mi = mouseAt(w.xyz);
  float pa; vec3 pc = pulses(w.xyz, pa);
  vec4 mv = viewMatrix * w;
  gl_Position = projectionMatrix * mv;
  float env = sin(3.14159 * t);
  float neck = smoothstep(-1.75, -1.0, p.y);
  vCol = uCol + pc * 0.1;
  vA = 0.75 * uLight * (1.0 + mi * 0.8 + pa * 0.8) * env * neck * uReveal;
  gl_PointSize = uSize * uPx / -mv.z * (1.0 + mi * 0.6);
}`;

// ---- the machine mind: faceted glass ----
export const GLASS_VERT = /* glsl */`
attribute float aFace;
varying vec3 vN; varying vec3 vW; varying float vF; varying float vY;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vF = aFace; vY = position.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const GLASS_FRAG = /* glsl */`
uniform float uTime, uLight, uMouseAmt; uniform vec3 uMouse; uniform vec3 uKey;
varying vec3 vN; varying vec3 vW; varying float vF; varying float vY;
float h11(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
void main(){
  vec3 V = normalize(cameraPosition - vW);
  vec3 N = normalize(vN); if (dot(N, V) < 0.0) N = -N;
  float ndv = max(dot(N, V), 0.0);
  float fr = pow(1.0 - ndv, 2.6);
  float glint = pow(max(dot(reflect(-V, N), normalize(uKey)), 0.0), 28.0);
  float tw = pow(h11(vF * 3.7 + floor(uTime * 0.35 + h11(vF) * 9.0)), 24.0);
  vec2 md = vW.xy - uMouse.xy; float mi = uMouseAmt * exp(-dot(md, md) / 0.09);
  vec3 deep = vec3(0.04, 0.14, 0.5), cy = vec3(0.35, 0.85, 1.0);
  vec3 col = mix(deep, cy, fr) * (0.012 + fr * 0.22) + vec3(0.75, 0.92, 1.0) * (glint * 0.3 + tw * 0.12) + cy * mi * 0.04;
  col *= 0.75 + 0.5 * h11(vF * 1.31);
  float neck = smoothstep(-1.72, -0.95, vY);
  gl_FragColor = vec4(col * uLight * neck, 1.0);
}`;

// edges of the facets: drawn outward from the core during the opening, then carrying travelling signals
export const EDGE_VERT = COMMON + /* glsl */`
attribute float aT; attribute float aE; attribute float aD;
uniform float uReveal, uLight;
varying vec3 vCol; varying float vA; varying float vT; varying float vGrow;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  float mi = mouseAt(w.xyz);
  float pa; vec3 pc = pulses(w.xyz, pa);
  gl_Position = projectionMatrix * viewMatrix * w;
  float sig = pow(max(0.0, sin(aD * 11.0 - uTime * 1.8 + aE * 6.283)), 22.0);
  float neck = smoothstep(-1.72, -0.95, position.y);
  vec3 blue = vec3(0.18, 0.42, 1.0), cy = vec3(0.43, 0.89, 0.98);
  vCol = mix(mix(blue, cy, 0.35 + sig * 0.65), vec3(0.8, 0.97, 1.0), clamp(mi * 0.6 + pa * 0.6, 0.0, 0.8)) + pc * 0.08;
  vA = (0.2 + sig * 1.0) * uLight * (1.0 + mi * 2.2 + pa * 1.3) * neck;
  vT = aT; vGrow = clamp((uReveal * 1.5 - aD) * 5.0, 0.0, 1.0);
}`;

// machine points: facet nodes, fine data dust, and data packets travelling along edges (attracted to the cursor)
export const AIPOINT_VERT = COMMON + /* glsl */`
attribute vec3 aB; attribute float aSeed; attribute float aSpeed; attribute vec3 aNormal;
uniform float uReveal, uSize, uLight, uMode;
uniform vec3 uColA, uColB;
varying vec3 vCol; varying float vA;
void main(){
  float s = aSeed;
  // uMode 0: static point (nodes, dust); 1: packet moving from position to aB
  float t = fract(s * 7.0 + uTime * aSpeed);
  vec3 p = uMode > 0.5 ? mix(position, aB, t) : position + aNormal * sin(uTime * 0.9 + s * 40.0) * 0.004;
  vec4 w = modelMatrix * vec4(p, 1.0);
  float k = clamp((uReveal - s * 0.5) / 0.5, 0.0, 1.0); float ke = ease3(k);
  vec3 c0 = (modelMatrix * vec4(-0.12, 0.4, 0.0, 1.0)).xyz;
  vec3 off = (h31(s * 211.0) - 0.5) * vec3(4.0, 3.2, 3.0);
  w.xyz = mix(c0 + off, w.xyz, ke);
  float mi = mouseAt(w.xyz);
  vec2 md = w.xy - uMouse.xy;
  w.xy -= normalize(md + 1e-4) * mi * (uMode > 0.5 ? 0.09 : 0.05);   // data is drawn toward the cursor
  float pa; vec3 pc = pulses(w.xyz, pa);
  vec4 mv = viewMatrix * w;
  gl_Position = projectionMatrix * mv;
  vec3 n = normalize(mat3(modelMatrix) * aNormal);
  vec3 V = normalize(cameraPosition - w.xyz);
  float ndv = dot(n, V);
  float rim = uMode > 0.5 ? 1.0 : 0.1 + pow(1.0 - abs(ndv), 2.2) * 0.75;
  float neck = smoothstep(-1.72, -0.95, p.y);
  float tw = 0.6 + 0.4 * sin(uTime * 2.0 + s * 60.0);
  vCol = mix(mix(uColA, uColB, h11(s * 5.0)), vec3(0.85, 0.97, 1.0), clamp(mi * 0.5 + pa * 0.5, 0.0, 0.8)) + pc * 0.1;
  float env = uMode > 0.5 ? sin(3.14159 * t) : tw;
  vA = rim * env * uLight * (1.0 + (mi * 1.4 + pa * 0.9) * (uMode > 0.5 ? 1.5 : 0.6)) * neck * smoothstep(0.0, 0.3, k);
  gl_PointSize = uSize * (0.7 + 0.6 * h11(s * 3.0)) * uPx / -mv.z * (1.0 + mi * 0.6 + pa * 0.6);
}`;

// ---- connections across the gap: curves sampled into a float texture, drawn from both ends until they meet ----
export const LINK_VERT = COMMON + /* glsl */`
attribute float aT; attribute float aRow; attribute float aKind;
uniform float uLink, uLight, uInv;
uniform vec3 uNodeCol;
varying vec3 vCol; varying float vA; varying float vT; varying float vGrow;
void main(){
  vec4 w = vec4(position, 1.0);
  float mi = mouseAt(w.xyz);
  float pa; vec3 pc = pulses(w.xyz, pa);
  gl_Position = projectionMatrix * viewMatrix * w;
  float d = h11(aRow * 3.3) * 0.55;
  float g = clamp((uLink - d) * 2.4, 0.0, 1.0);
  // grow from both ends toward the middle: express as a distance from the nearest end
  vT = min(aT, 1.0 - aT) * 2.0; vGrow = g;
  float flowA = pow(fract(aT - uTime * 0.16 + h11(aRow) ), 14.0);
  float flowB = pow(fract(1.0 - aT - uTime * 0.13 + h11(aRow + 4.0)), 14.0);
  float flow = h11(aRow * 9.1) > 0.5 ? flowA : flowB;
  vec3 warm = vec3(1.0, 0.6, 0.28), cool = vec3(0.4, 0.86, 1.0);
  vec3 col = mix(warm, cool, smoothstep(0.15, 0.85, aT));
  float nearNode = aKind > 0.5 ? exp(-pow((aT - 0.5) * 7.0, 2.0)) : 0.0;
  col = mix(col, uNodeCol, nearNode);
  if (aKind > 1.5) col = vec3(1.0, 0.82, 0.5);
  float base = aKind > 1.5 ? 0.0 : 0.13 + nearNode * 0.25;
  float special = aKind > 1.5 ? uInv : 0.0;
  vCol = col + pc * 0.2 + vec3(1.0) * flow * 0.3;
  vA = (base + flow * 0.8 * (aKind > 1.5 ? 0.0 : 1.0)) * uLight * (1.0 + mi * 2.0 + pa * 2.0) + special * 0.9;
}`;

export const LINK_PACKET_VERT = COMMON + /* glsl */`
attribute float aRow; attribute float aPhase; attribute float aSpeed;
uniform sampler2D uPath; uniform float uL;
uniform float uLink, uSize, uLight;
uniform float uInvP, uInvA;
uniform vec3 uNodeCol;
varying vec3 vCol; varying float vA;
vec3 pathAt(float row, float t){
  float fi = clamp(t, 0.0, 1.0) * (uL - 1.0); float i0 = floor(fi);
  vec4 a = texelFetch(uPath, ivec2(int(i0), int(row)), 0);
  vec4 b = texelFetch(uPath, ivec2(int(min(i0 + 1.0, uL - 1.0)), int(row)), 0);
  return mix(a.xyz, b.xyz, fi - i0);
}
void main(){
  // aSpeed 0 marks the investigation packets: they follow uInvP instead of time
  bool inv = aSpeed == 0.0;
  float t = inv ? clamp(uInvP - aPhase * 0.09, 0.0, 1.0) : fract(aPhase + uTime * aSpeed);
  if (aSpeed < 0.0) t = 1.0 - fract(aPhase - uTime * aSpeed);
  vec3 p = pathAt(aRow, t);
  float mi = mouseAt(p);
  float pa; vec3 pc = pulses(p, pa);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = h11(aRow * 3.3) * 0.55;
  float live = smoothstep(0.85, 1.0, clamp((uLink - d) * 2.4, 0.0, 1.0));
  vec3 warm = vec3(1.0, 0.72, 0.42), cool = vec3(0.55, 0.92, 1.0);
  vCol = inv ? mix(vec3(1.0, 0.85, 0.55), vec3(1.0), 0.3) : mix(warm, cool, t) + pc * 0.5;
  float env = sin(3.14159 * t);
  vA = inv ? uInvA * (1.0 - aPhase) : 0.85 * env * uLight * (1.0 + mi * 0.8) * live;
  gl_PointSize = (inv ? uSize * (4.2 - aPhase * 3.2) : uSize) * uPx / -mv.z * (1.0 + mi * 0.5);
}`;

// ---- the open order in the gap: 200 points (one per unit), and a second cluster of 200 for the replacement order ----
export const NODE_VERT = COMMON + /* glsl */`
attribute vec3 aP; attribute float aSeed; attribute float aWhich;
uniform vec3 uAPos, uBPos;
uniform float uAScale, uAAlpha, uAScatter, uAJitter, uBScale, uBAlpha, uBSpill, uSize;
uniform vec3 uACol, uBCol;
varying vec3 vCol; varying float vA;
void main(){
  float s = aSeed;
  bool b = aWhich > 0.5;
  vec3 c = b ? uBPos : uAPos;
  float sc = b ? uBScale : uAScale;
  // slow rotation so the cluster reads as a solid
  float ang = uTime * 0.25 + (b ? 1.3 : 0.0);
  vec3 q = aP; q.xz = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * q.xz;
  vec3 p = c + q * sc;
  if (!b) {
    // uncertainty: points shiver; a confirmed loss scatters them away and they stop counting
    p += (h31(s * 99.0 + floor(uTime * 6.0)) - 0.5) * uAJitter * 0.04;
    vec3 dir = normalize(aP + 1e-4);
    p += dir * uAScatter * (0.35 + h11(s * 5.0) * 0.9) + vec3(0.0, -0.35, 0.0) * uAScatter * uAScatter;
  } else {
    // a duplicate order overflows the target: part of the cluster keeps spilling downward
    float sp = step(0.55, h11(s * 17.0)) * uBSpill;
    float f = fract(uTime * 0.28 + h11(s * 31.0));
    p += vec3((h11(s * 3.0) - 0.5) * 0.5 * f, -f * 0.75, (h11(s * 8.0) - 0.5) * 0.2 * f) * sp;
  }
  float pa; vec3 pc = pulses(p, pa);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float al = b ? uBAlpha : uAAlpha;
  if (b) { float sp = step(0.55, h11(s * 17.0)) * uBSpill; al *= 1.0 - sp * fract(uTime * 0.28 + h11(s * 31.0)); }
  else al *= 1.0 - uAScatter * 0.5;
  vCol = (b ? uBCol : uACol) * (0.85 + 0.3 * h11(s * 2.0)) + pc * 0.4;
  vA = al;
  gl_PointSize = uSize * (0.8 + 0.5 * h11(s * 11.0)) * uPx / -mv.z;
}`;

// a ring around the open order, always facing the camera; dashed while its status is uncertain
export const RING_VERT = /* glsl */`
attribute float aAng; attribute float aRad;
uniform vec3 uPos; uniform float uR, uTime, uDash;
varying float vAng;
void main(){
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 p = uPos + (right * cos(aAng) + up * sin(aAng)) * uR * aRad;
  vAng = aAng;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
export const RING_FRAG = /* glsl */`
uniform vec3 uCol; uniform float uA, uTime, uDash;
varying float vAng;
void main(){
  float dash = step(0.5, fract(vAng / 6.28318 * 28.0 - uTime * 0.12));
  float a = uA * mix(1.0, dash, uDash) * 0.9;
  if (a < 0.01) discard;
  gl_FragColor = vec4(uCol, a);
}`;

// soft glow sprites (the machine's core, the open order's halo)
export const GLOW_VERT = /* glsl */`
uniform vec3 uPos; uniform float uSize, uPx;
void main(){ vec4 mv = viewMatrix * vec4(uPos, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uSize * uPx / -mv.z; }`;
export const GLOW_FRAG = /* glsl */`
uniform vec3 uCol; uniform float uA, uHot;
void main(){
  vec2 q = gl_PointCoord - 0.5; float r = length(q) * 2.0; if (r > 1.0) discard;
  float g = exp(-r * r * 5.0) * 0.8 + exp(-r * r * 60.0) * uHot;
  gl_FragColor = vec4(uCol, g * uA);
}`;

// ---- atmosphere: graded background with warm and cool haze, and slow bokeh dust in depth ----
export const BG_VERT = /* glsl */`void main(){ gl_Position = vec4(position.xy, 0.9999, 1.0); }`;
export const BG_FRAG = /* glsl */`
uniform vec2 uRes; uniform vec2 uGap; uniform float uLight;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; float asp = uRes.x / uRes.y;
  vec2 d = (uv - uGap) * vec2(asp, 1.0);
  vec3 col = mix(vec3(0.012, 0.018, 0.045), vec3(0.006, 0.009, 0.022), smoothstep(0.0, 1.2, length(d)));
  col += vec3(0.32, 0.14, 0.05) * exp(-dot(d + vec2(0.55, 0.05), d + vec2(0.55, 0.05)) * 3.2) * 0.07 * uLight;
  col += vec3(0.04, 0.14, 0.36) * exp(-dot(d - vec2(0.55, -0.05), d - vec2(0.55, -0.05)) * 3.2) * 0.09 * uLight;
  col += vec3(0.3, 0.22, 0.14) * exp(-dot(d, d) * 26.0) * 0.06 * uLight;
  col *= 1.0 - smoothstep(0.55, 1.5, length((uv - 0.5) * vec2(asp, 1.0))) * 0.6;
  col += (h(gl_FragCoord.xy) - 0.5) / 255.0 * 1.5;
  gl_FragColor = vec4(col, 1.0);
}`;

export const DUST_VERT = COMMON + /* glsl */`
attribute float aSeed;
uniform float uLight, uSize;
varying vec3 vCol; varying float vA;
void main(){
  float s = aSeed;
  vec3 p = position + vec3(sin(uTime * 0.05 + s * 30.0) * 0.25, sin(uTime * 0.04 + s * 17.0) * 0.18, 0.0);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float depth = -mv.z;
  float near = smoothstep(9.0, 3.0, depth);
  vCol = mix(vec3(1.0, 0.68, 0.38), vec3(0.45, 0.75, 1.0), smoothstep(-2.0, 2.0, p.x));
  vA = (0.05 + 0.1 * h11(s * 3.0)) * uLight * (1.0 - near * 0.7);
  gl_PointSize = uSize * (0.5 + 2.5 * near + h11(s) * 0.6) * uPx / depth;
}`;
