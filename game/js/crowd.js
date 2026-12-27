// Tlum: animacje wypalone do tekstury macierzy kosci, 1 wywolanie rysowania na typ postaci.
// Najblizsze osoby dostaja pelny szkielet (Rig), reszta lekki zapis (Lite) o tym samym interfejsie.
import { THREE, G, clamp } from './util.js'; import { Rig, charMat } from './rig.js';
import { Moves } from './moves.js';
const CL = { idle: [12, 1], walk: [20, 0], jog: [16, 0], run: [16, 0], phone: [6, 1], talk: [16, 1], dance: [20, 0], sit: [8, 1], lie: [1, 0], cower: [1, 0], hands: [1, 0], fall: [1, 0] }, OFF = {}, MV = {}; let ROWS = 0;
/** warianty mocap dla tlumu: nazwa -> [animacja, liczba klatek] */
function layout() { ROWS = 0; if (Moves.ok) { const P = Moves.P, add = (k, L, n, N) => { for (let i = 0; i < n; i++) { const m = L[Math.floor((i + .5) / n * L.length)], q = N || Math.min(44, m.len); MV[k + i] = m; CL[k + i] = [q, 0]; } }; add('w', P.walk, 6, 20); add('o', P.old, 2, 20); add('u', P.odd, 2, 20); add('r', P.run, 2, 16); add('i', P.idle, 3); add('t', P.talk, 5); add('d', P.dance, 5); add('e', P.ex, 3); } for (const k in CL) { OFF[k] = ROWS; ROWS += CL[k][0]; } }
const noop = () => { };
/** udaje Rig, ale tylko pamieta klip i faze */
export class Lite {
  constructor(name) { this.name = name; this.g = new THREE.Group(); this.ph = Math.random(); this.c = 'idle'; this.f = Math.random(); this.k = 11; this.lite = 1; const old = name.endsWith('_old'), R = Math.random; this.vw = old ? 'o' + (R() * 2 | 0) : R() < .2 ? 'u' + (R() * 2 | 0) : 'w' + (R() * 6 | 0); this.vr = 'r' + (R() * 2 | 0); this.vi = 'i' + (R() * 3 | 0); this.vt = 't' + (R() * 5 | 0); this.vd = 'd' + (R() * 5 | 0); this.ve = 'e' + (R() * 3 | 0); }
  gait(sp, dt) { const run = clamp((sp - 2.6) / 2.2); this.ph = (this.ph + dt * sp / ((1.45 + 1.55 * run) * 1.02)) % 1; if (Moves.ok) { this.c = sp > 2.7 ? this.vr : this.vw; const m = MV[this.c]; this.mp = ((this.mp || Math.random()) + dt * Moves.fps / m.len * clamp(sp / (m.sp * .84), .55, 1.9)) % 1; this.f = this.mp; } else { this.c = sp > 4 ? 'run' : sp > 2.4 ? 'jog' : 'walk'; this.f = this.ph; } }
  clip(c, t) { const m = MV[c]; this.c = c; this.f = (t * Moves.fps / m.len) % 1; }
  idle(t) { if (Moves.ok) return this.clip(this.vi, t); this.c = 'idle'; this.f = t * .16 % 1; } phone() { this.c = 'phone'; } talk(t) { if (Moves.ok) return this.clip(this.vt, t); this.c = 'talk'; this.f = t * .3 % 1; } exer(t) { if (Moves.ok) this.clip(this.ve, t); else this.idle(t); } dance(t) { if (Moves.ok) return this.clip(this.vd, t); this.c = 'dance'; this.f = t / 2.0944 % 1; } sit(t = 0) { this.c = 'sit'; this.f = t * .1 % 1; } lie() { this.c = 'lie'; } cower() { this.c = 'cower'; } hands() { this.c = 'hands'; } set(b) { if (b === 'spine_02') this.c = 'fall'; }
}
for (const m of ['add', 'emote', 'flinch', 'rise', 'aim', 'punch', 'air', 'swim', 'apply', 'hold']) Lite.prototype[m] = noop;
const free = {}; // pula pelnych szkieletow
export function getRig(name, v) { const L = free[name]; const r = L && L.length ? L.pop() : new Rig(G.A, name); r.variant(v); r.em = r.want = r.rag = r.fl = null; r.rb = 0; r.ms = null; r.mvs = Moves.person(name); r.o.visible = true; r.g.visible = true; G.gfx.scene.add(r.g); return r; }
export function putRig(r) { r.hold(null); G.gfx.scene.remove(r.g); (free[r.name] = free[r.name] || []).push(r); }
export const VARS = [[0, 1], [.7, 1.05], [1.5, .9], [2.5, 1], [3.5, .85], [4.6, 1.1], [0, .62], [5.4, 1]];
export const Crowd = {
  t: {}, init(A, scene, max) { layout();
    for (const n in A.chars) {
      if (n.startsWith('hero') || n === 'cop') continue; const g = A.chars[n].lod.scene; let sm; g.updateMatrixWorld(true); g.traverse(o => { if (o.isSkinnedMesh) sm = o; }); const bones = sm.skeleton.bones, inv = sm.skeleton.boneInverses, NB = bones.length, W = NB * 3, d = new Uint16Array(W * ROWS * 4), hf = THREE.DataUtils.toHalfFloat, r = new Rig(A, n), by = {}; r.o.traverse(b => { if (b.isBone) by[b.name] = b; }); r.k = 1e9; const m = new THREE.Matrix4();
      for (const c in CL) { const N = CL[c][0]; for (let i = 0; i < N; i++) { const f = i / N, u = CL[c][1] ? i / Math.max(1, N - 1) : f; if (MV[c]) { r.fix(MV[c], f * MV[c].len); r.auto = 1; } else { r.fix(null); r.ms = null; r.pose(c, u, f); r.want = null; } r.y = 1e3; for (let q = 0; q < 2; q++) r.apply(1); r.g.updateMatrixWorld(true); for (let b = 0; b < NB; b++) { m.multiplyMatrices(by[bones[b].name].matrixWorld, inv[b]).multiply(sm.bindMatrix); const e = m.elements, o = ((OFF[c] + i) * W + b * 3) * 4; for (let k = 0; k < 3; k++) { d[o + k * 4] = hf(e[k]); d[o + k * 4 + 1] = hf(e[4 + k]); d[o + k * 4 + 2] = hf(e[8 + k]); d[o + k * 4 + 3] = hf(e[12 + k]); } } } }
      const tx = new THREE.DataTexture(d, W, ROWS, THREE.RGBAFormat, THREE.HalfFloatType); tx.needsUpdate = true; const geo = sm.geometry.clone(), ac = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); ac.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aC', ac); const im = new THREE.InstancedMesh(geo, charMat(A, n, null, tx), max); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; im.count = 0; scene.add(im); this.t[n] = { im, ac, n: 0 }; r.fix(null); r.ms = null; putRig(r);
    }
    const sg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.bl = new THREE.InstancedMesh(sg, G.cars.blob.material, 130); this.bl.frustumCulled = false; this.bl.renderOrder = 1; this.bl.count = 0; scene.add(this.bl); this.s = new THREE.Sphere(new THREE.Vector3(), 1.4);
  },
  draw(peds, fr) {
    for (const n in this.t) this.t[n].n = 0; let b = 0; const M = new THREE.Matrix4(), cam = G.cam.position; for (const p of peds) { const d = Math.hypot(p.x - cam.x, p.z - cam.z); if (p.sy === undefined && d < 70 && b < 130 && !p.air) { const f = p.fall > .5; M.makeScale(f ? 1.5 : .85, 1, f ? 1.5 : .85).setPosition(p.x, p.y + .03, p.z); M.toArray(this.bl.instanceMatrix.array, 16 * b++); } if (!p.rig.lite) continue; const T = this.t[p.name]; if (!T || T.n >= T.ac.count) continue; this.s.center.set(p.x, p.y + 1, p.z); if (!fr.intersectsSphere(this.s)) continue; const r = p.rig, N = CL[r.c][0], u = CL[r.c][1] ? 1 - Math.abs(2 * r.f - 1) : r.f, i = T.n++; r.g.updateMatrix(); r.g.matrix.toArray(T.im.instanceMatrix.array, i * 16); const v = VARS[p.va]; T.ac.array[i * 3] = OFF[r.c] + Math.min(N - 1, Math.floor(u * N)); T.ac.array[i * 3 + 1] = v[0]; T.ac.array[i * 3 + 2] = v[1]; }
    for (const n in this.t) { const T = this.t[n]; T.im.count = T.n; T.im.visible = T.n > 0; if (T.n) { T.im.instanceMatrix.needsUpdate = true; T.ac.needsUpdate = true; } } this.bl.count = b; this.bl.visible = b > 0; this.bl.instanceMatrix.needsUpdate = true;
  }
};
