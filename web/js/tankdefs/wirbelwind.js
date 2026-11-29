// Flakpanzer IV «Wirbelwind» (1944): a self-propelled AA gun on the Pz.IV hull - the 2 cm Flakvierling 38 (four
// barrels) in an open nine-sided turret. `aa`: not in the tank tiers, rides with the enemy's columns (ai.js) and
// fires at the player's plane (proximity-fused `flak` shells); it fires at ground targets too.
import * as THREE from 'three';
import { PI, U, mats, add, prism, breech, barrel, scalePlan } from '../modelkit.js';
import pz4 from './pz4.js';

const NONA = Array.from({ length: 9 }, (_, i) => {
  const a = i / 9 * PI * 2 + PI / 9;
  return [Math.sin(a) * 0.98, Math.cos(a) * 0.98];
});

export default {
  key: 'wirbelwind', name: 'Wirbelwind', year: 1944, aa: true,
  palette: { main: 0x8f8456, dark: 0x6b6340, engine: 0x5d5c55 },
  mg: null,
  hull: {
    ...pz4.hull, name: 'Flakpanzer IV «Wirbelwind»', weight: 17.6, ammoMax: 640, aa: true,
    armor: { front: 80, side: 30, rear: 20, top: 10 },
  },
  turret: {
    name: 'Башня Wirbelwind (открытая)', weight: 3.2, elevMin: -0.17, elevMax: 1.5,
    armor: { front: 16, side: 16, rear: 16, top: 0 },
    modules: [
      { id: 'turret', u: [-0.6, 0.6], v: [0.0, 0.25], w: [-0.5, 0.5] },
      { id: 'gun', u: [-0.4, 0.4], v: [0.2, 0.9], w: [-0.3, 0.6] },
      { id: 'ammo', u: [-0.9, -0.5], v: [0.1, 0.5], w: [-0.6, 0.3] },
    ],
    crew: [{ u: [-0.9, 0.9], v: [0.0, 0.95], w: [-0.9, 0.6] }],
    seats: {
      gunner: { pos: [0, -0.25, -0.15], eye: [0, 0.85, -0.05] },
      commander: { pos: [0.55, -0.2, -0.6], eye: [0.55, 0.95, -0.55] },
    },
  },
  gun: { name: '2 cm Flakvierling 38', caliber: '20 мм', weight: 1.5, reload: 0.14, shellSpeed: 900, pen: 32, dmg: 0.22, disp: 0.006, elevSpeed: 0.8, flak: true },
  engine: pz4.engine,
  fuel: pz4.fuel,
  drive: { name: 'привод башни Wirbelwind', speed: 1.1, weight: 0.2 },

  models: {
    hull: pz4.models.hull,
    turret() {
      const P = mats('wirbelwind');
      const g = new THREE.Group();
      add(g, new THREE.CylinderGeometry(0.92, 0.96, 0.08, 28), P.dark, 0, 0.02, 0);
      add(g, prism(NONA, 0.85, 0.9), P.main, 0, 0.02, 0);                   // the open nine-sided box (no roof)
      add(g, new THREE.CylinderGeometry(0.8, 0.8, 0.05, 9), P.dark, 0, 0.5, 0);
      add(g, U.box, P.dark, 0, 0.4, -0.75, 0.9, 0.3, 0.2);                   // ready magazines
      return {
        group: g, gunPos: new THREE.Vector3(0, 0.72, 0.1), sightY: 1.05, mgPos: new THREE.Vector3(0.5, 0.9, -0.5),
        box: new THREE.Box3(new THREE.Vector3(-1.0, 0, -1.0), new THREE.Vector3(1.0, 0.9, 1.0)),
      };
    },
    gun() {
      const P = mats('wirbelwind');
      const g = new THREE.Group();
      add(g, U.box, P.dark, 0, 0, 0.05, 0.9, 0.35, 0.5);                     // cradle
      add(g, U.box, P.main, 0, 0.3, -0.25, 0.9, 0.5, 0.06);                  // gun shield
      for (const [x, y] of [[-0.3, 0.12], [0.3, 0.12], [-0.3, -0.12], [0.3, -0.12]]) {
        barrel(g, P.metal, 0.25, 1.3, 0.035, 0.03, y, x);
        add(g, U.cylZ, P.dark, x, y, 1.6, 0.045, 0.045, 0.12);              // flash hider
        add(g, U.box, P.black, x + Math.sign(x) * 0.08, y, 0.05, 0.08, 0.18, 0.2);   // magazine
      }
      breech(g, P, 0.6, 0.3, 0.4);
      return { group: g, muzzleLen: 1.66 };
    },
    engine: pz4.models.engine,
    fuel: pz4.models.fuel,
    driveR: 0.86,
    turretInterior: {
      gunnerStyle: 'wheels',
      props: [
        { type: 'ready', at: [0.65, 0.2, -0.2], ry: PI / 2, n: 6, cal: 0.02, len: 0.5 },
        { type: 'ready', at: [-0.65, 0.2, -0.2], ry: -PI / 2, n: 6, cal: 0.02, len: 0.5 },
      ], poly: scalePlan(NONA, 0.9), h: 0.85 },
  },
};
