// Ragdoll: 16 czastek (verlet) + wiezy, zderzenia z ziemia, scianami i autami; wynik wraca na szkielet
import { THREE, clamp } from './util.js'; import { ground, Col, SEA } from './world.js'; import { Cars } from './vehicles.js';
const V = THREE.Vector3, Q = THREE.Quaternion, M = new THREE.Matrix4(), a = new V(), b = new V(), c = new V(), d = new V(), q0 = new Q(), q1 = new Q(), gi = new Q();
// czastki: 0 miednica 1 klatka 2 szyja 3 czubek glowy 4/5 barki 6/7 lokcie 8/9 dlonie 10/11 biodra 12/13 kolana 14/15 kostki
const BI = [0, 3, 4, 5, 7, 11, 8, 12, 9, 13, 14, 17, 15, 18, 16, 19], RAD = [.13, .14, .08, .11, .08, .08, .05, .05, .045, .045, .10, .10, .06, .06, .05, .05];
const STIFF = [[0, 1], [1, 2], [0, 2], [2, 4], [2, 5], [4, 5], [1, 4], [1, 5], [0, 10], [0, 11], [10, 11], [1, 10], [1, 11], [4, 11], [5, 10], [4, 10], [5, 11], [2, 3], [4, 6], [6, 8], [5, 7], [7, 9], [10, 12], [12, 14], [11, 13], [13, 15]];
const PART = { body: [1, 2, 4, 5, 0], head: [3, 3, 2, 1], legs: [12, 13, 14, 15, 10, 11], all: [0, 1, 2, 3, 4, 5, 10, 11] };
export class Ragdoll {
  static n = 0;
  constructor(rig, v, imp) {
    const R = rig.R, s = this.s = rig.g.scale.x; this.R = R; rig.g.updateMatrixWorld(true); this.p = BI.map(i => rig.b[i].getWorldPosition(new V())); const top = new V(0, .2 * s, 0).applyQuaternion(rig.b[5].getWorldQuaternion(new Q()).multiply(q0.copy(R.bw[5]).invert())); this.p[3].add(top);
    const rp = this.rp = BI.map(i => R.bp[i].clone()); rp[3].y += .2; this.v = this.p.map(() => new V(v.x, v.y, v.z)); this.len = STIFF.map(([i, j]) => rp[i].distanceTo(rp[j]) * s); this.min = [[3, 4, .8], [3, 5, .8], [3, 1, .86], [4, 8, .42], [5, 9, .42], [10, 14, .5], [11, 15, .5]].map(([i, j, k]) => { const u = { 4: 6, 5: 7, 10: 12, 11: 13 }[i]; const L = u ? rp[i].distanceTo(rp[u]) + rp[u].distanceTo(rp[j]) : rp[i].distanceTo(rp[j]); return [i, j, L * k * s]; }); this.min.push([12, 13, .15 * s], [14, 15, .14 * s], [8, 1, .2 * s], [9, 1, .2 * s], [6, 0, .2 * s], [7, 0, .2 * s]);
    this.t = 0; this.still = 0; this.fp = this.frame(rp[10], rp[11], rp[0], rp[2], new Q()).invert(); this.fc = this.frame(rp[4], rp[5], rp[0], rp[2], new Q()).invert(); if (imp) this.kick(imp);
  }
  frame(l, r, lo, hi, o) { a.subVectors(l, r); b.subVectors(hi, lo).normalize(); c.crossVectors(a, b).normalize(); a.crossVectors(b, c); return o.setFromRotationMatrix(M.makeBasis(a, b, c)); }
  /** uderzenie: kierunek, sila (m/s), unoszenie, czesc ciala */
  kick(i) { const f = i.f || 3, up = (i.up ?? .2) * f, L = PART[i.part] || PART.body, k = Math.random() * .6 - .3; for (const j of L) { this.v[j].x += (i.dx + i.dz * k) * f; this.v[j].z += (i.dz - i.dx * k) * f; this.v[j].y += up; } for (const w of this.v) { w.x += i.dx * f * .28; w.z += i.dz * f * .28; } this.still = 0; this.sleep = 0; }
  step(dt) {
    if (this.sleep) return; this.t += dt; const n = Math.max(2, Math.ceil(dt / .011)), h = dt / n, P = this.p, V_ = this.v, old = this.o = this.o || P.map(() => new V()); const cars = Cars.list.filter(k => Math.abs(k.x - P[0].x) < 8 && Math.abs(k.z - P[0].z) < 8 && k.y > -3);
    for (let s = 0; s < n; s++) {
      for (let i = 0; i < 16; i++) { const v = V_[i], p = P[i]; old[i].copy(p); const wet = p.y < SEA && ground(p.x, p.z, p.y) < SEA; v.y -= (wet ? -4 : 15) * h; const k = Math.exp(-(wet ? 4 : .35) * h); v.multiplyScalar(k); const l = v.length(); if (l > 22) v.multiplyScalar(22 / l); p.addScaledVector(v, h); }
      for (let it = 0; it < 7; it++) { for (let e = 0; e < STIFF.length; e++) this.link(P[STIFF[e][0]], P[STIFF[e][1]], this.len[e], 0); for (const [i, j, l] of this.min) this.link(P[i], P[j], l, 1); this.bend(P); }
      for (let i = 0; i < 16; i++) { const p = P[i], r = RAD[i], g = ground(p.x, p.z, p.y + .35) + r; if (p.y < g && g - p.y < 1.2) { p.y = g; const o = old[i]; p.x += (o.x - p.x) * .42; p.z += (o.z - p.z) * .42; } if (s === n - 1 || i < 4) { const w = Col.push(p.x, p.z, r, p.y - .3); if (w && w.dp < .9) { p.x = w.x; p.z = w.z; } } for (const k of cars) { const C = Math.cos(k.yaw), N = -Math.sin(k.yaw), dx = p.x - k.x, dz = p.z - k.z, f = dx * C + dz * N, q = -dx * N + dz * C, hl = k.S.L / 2 + r, hw = k.S.W / 2 + r, top = k.y + k.S.H * (Math.abs(f) > k.S.L * .24 ? .62 : 1) + r; if (Math.abs(f) < hl && Math.abs(q) < hw && p.y < top && p.y > k.y - .3) { const e1 = hl - Math.abs(f), e2 = hw - Math.abs(q), e3 = top - p.y; if (e3 < e1 && e3 < e2) { p.y = top; old[i].x += k.vx * h * .5; old[i].z += k.vz * h * .5; } else if (e1 < e2) { const m = Math.sign(f) * hl; p.x = k.x + C * m - N * q; p.z = k.z + N * m + C * q; } else { const m = Math.sign(q) * hw; p.x = k.x + C * f - N * m; p.z = k.z + N * f + C * m; } } } }
      for (let i = 0; i < 16; i++) V_[i].subVectors(P[i], old[i]).divideScalar(h);
    }
    let e = 0; for (const v of V_) e = Math.max(e, v.lengthSq()); this.e = e; this.still = e < .5 ? this.still + dt : 0;
  }
  link(p, q, L, min) { d.subVectors(q, p); const l = d.length() || 1e-4; if (min && l > L) return; d.multiplyScalar((l - L) / l * .5); p.add(d); q.sub(d); }
  /** kolana zginaja sie do przodu, lokcie do tylu */
  bend(P) { a.subVectors(P[10], P[11]); b.subVectors(P[2], P[0]); c.crossVectors(a, b).normalize(); for (const [u, m, w, s] of [[10, 12, 14, 1], [11, 13, 15, 1], [4, 6, 8, -1], [5, 7, 9, -1]]) { d.addVectors(P[u], P[w]).multiplyScalar(.5).sub(P[m]); const k = -d.dot(c) * s; if (k < .012) { P[m].addScaledVector(c, (.012 - k) * .35 * s); P[w].addScaledVector(c, -(.012 - k) * .18 * s); } } }
  /** pozycja postaci na podstawie ciala */
  place(A) { const p = this.p[0]; A.x = p.x; A.z = p.z; const g = ground(p.x, p.z, p.y + .5); A.y = Math.max(g < SEA ? SEA - .6 : g, p.y - .45); }
  yaw() { const P = this.p; a.subVectors(P[10], P[11]); b.subVectors(P[2], P[0]); c.crossVectors(a, b); const up = c.y > 0; return Math.atan2(b.x, b.z) + (up ? Math.PI : 0); }
  /** zapis na kosci rig; g = biezaca transformacja grupy */
  write(rig) {
    const R = this.R, P = this.p, rp = this.rp, W = this.W = this.W || Array.from({ length: 20 }, () => new Q()); this.frame(P[10], P[11], P[0], P[2], W[0]).multiply(this.fp); this.frame(P[4], P[5], P[0], P[2], W[3]).multiply(this.fc); W[1].slerpQuaternions(W[0], W[3], .33); W[2].slerpQuaternions(W[0], W[3], .66); const sw = (par, i, j, o) => { a.subVectors(rp[j], rp[i]).normalize().applyQuaternion(par); b.subVectors(P[j], P[i]).normalize(); o.setFromUnitVectors(a, b).multiply(par); }; sw(W[3], 2, 3, W[5]); W[4].slerpQuaternions(W[3], W[5], .5); W[6].copy(W[3]); W[10].copy(W[3]); sw(W[3], 4, 6, W[7]); sw(W[7], 6, 8, W[8]); W[9].copy(W[8]); sw(W[3], 5, 7, W[11]); sw(W[11], 7, 9, W[12]); W[13].copy(W[12]); sw(W[0], 10, 12, W[14]); sw(W[14], 12, 14, W[15]); W[16].copy(W[15]); sw(W[0], 11, 13, W[17]); sw(W[17], 13, 15, W[18]); W[19].copy(W[18]);
    gi.copy(rig.g.quaternion).invert(); for (let i = 0; i < 20; i++) { const p = R.pi[i]; q1.copy(W[i]).multiply(R.bw[i]); if (p < 0) rig.b[i].quaternion.copy(R.pinv).multiply(q0.copy(gi).multiply(q1)); else rig.b[i].quaternion.copy(q0.copy(W[p]).multiply(R.bw[p]).invert()).multiply(q1); }
    a.subVectors(P[0], rig.g.position).applyQuaternion(gi).divideScalar(this.s).sub(R.bp[0]).applyQuaternion(R.pinv); rig.b[0].position.copy(R.pel).add(a);
  }
}
