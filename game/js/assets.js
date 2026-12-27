import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';
import { tex, cityArrays } from './gfx.js'; import { Moves } from './moves.js';
const L = new GLTFLoader(), glb = async f => { const r = await fetch(f); if (!r.ok) throw new Error('Brak pliku ' + f); return new Promise((ok, no) => r.arrayBuffer().then(b => L.parse(b, '', ok, no), no)); };
const geos = g => { const o = {}; g.scene.updateMatrixWorld(true); g.scene.traverse(m => { if (m.isMesh) { const n = m.name; o[n] = m.geometry; if (!m.matrixWorld.equals(new THREE.Matrix4())) o[n].applyMatrix4(m.matrixWorld); } }); return o; };
export const CARS = ['sport', 'muscle', 'sedan', 'suv', 'pickup', 'hatch', 'van', 'bus'], CHARS = ['hero_f', 'hero_m', 'cop', 'm_suit', 'm_tour', 'm_street', 'm_work', 'f_city', 'f_jog', 'f_beach', 'f_town', 'm_old', 'f_old', 'm_jacket', 'f_run'];
export async function loadAll(q, prog) {
  let n = 0; const A = { cars: {}, chars: {} }, T = 10 + CARS.length + CHARS.length, w = async p => { const r = await p; prog(++n / T); return r; };
  const jobs = [w(Moves.load().catch(e => console.warn('Brak animacji mocap', e))), w(cityArrays(q)).then(r => A.city = r), w(tex('assets/tex/clouds.webp', { aniso: 2 })).then(t => A.clouds = t), w(tex('assets/tex/water_n.webp', { aniso: 4 })).then(t => A.waterN = t), w(tex('assets/props/veg.webp', { srgb: true, wrap: false })).then(t => { t.flipY = false; A.vegTex = t; }),
    w(Promise.all([glb('assets/props/props.glb'), glb('assets/props/weapons.glb')])).then(([g, h]) => A.props = { ...geos(g), ...geos(h) }), w(glb('assets/props/veg.glb')).then(g => A.veg = geos(g)), w(glb('assets/cars/wheels.glb')).then(g => A.wheels = geos(g)),
    ...CARS.map(c => w(Promise.all([glb(`assets/cars/${c}.glb`), glb(`assets/cars/${c}_lod.glb`), tex(`assets/cars/${c}.webp`, { srgb: true, wrap: false }), tex(`assets/cars/${c}_m.webp`, { wrap: false }), tex(`assets/cars/${c}_n.webp`, { wrap: false })])).then(([a, b, t, m, k]) => { t.flipY = m.flipY = k.flipY = false; A.cars[c] = { geo: Object.values(geos(a))[0], lod: Object.values(geos(b))[0], map: t, mask: m, nrm: k }; })),
    ...CHARS.map(c => w(Promise.all([glb(`assets/chars/${c}.glb`), tex(`assets/chars/${c}.webp`, { srgb: true, wrap: false, size: c.startsWith('hero') ? 0 : q.npc }), tex(`assets/chars/${c}_n.webp`, { wrap: false, aniso: 1, size: q.npc < 768 ? 256 : 0 }), glb(`assets/chars/${c}_lod.glb`)])).then(([g, t, m, l]) => { t.flipY = m.flipY = false; A.chars[c] = { gltf: g, map: t, nmap: m, lod: l }; }))];
  await Promise.all(jobs); return A;
}
