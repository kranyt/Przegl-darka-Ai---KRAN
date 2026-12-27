// Male narzedzia + wspolny stan gry (G)
import * as THREE from 'three';
export const G = { u: {}, time: 0, dt: 0, hour: 17.6, q: null, tick: [] };
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const angd = (a, b) => { let d = (b - a) % 6.283185307; if (d > Math.PI) d -= 6.283185307; if (d < -Math.PI) d += 6.283185307; return d; };
export const dampA = (a, b, k, dt) => a + angd(a, b) * (1 - Math.exp(-k * dt));
export function rng(seed) { let s = seed >>> 0; const f = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.r = (a, b) => a + (b - a) * f(); f.i = n => Math.floor(f() * n); f.pick = a => a[Math.floor(f() * a.length)]; return f; }
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const d2 = (a, b, c, d) => Math.hypot(a - c, b - d);
export { THREE };
