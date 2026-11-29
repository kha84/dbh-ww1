// ЗСУ-23-4 «Шилка» (1965): Soviet self-propelled AA gun - four 23 mm АЗП-23 cannons and the «Тобол» radar in a big
// box turret on a light tracked hull (six road wheels a side). `aa`: not in the tank tiers, rides with the enemy's
// columns (ai.js) and fires proximity-fused `flak` shells at the player's plane (at ground targets too).
import * as THREE from 'three';
import { PI, U, mats, add, hullProfile, sizedBox, runningGear, engineDeck, hullResult, breech, barrel, prism, scalePlan, ENGINE_TYPES, FUEL_TYPES } from '../modelkit.js';

const PLAN = [[0.95, 1.05], [1.15, 0.6], [1.15, -1.25], [-1.15, -1.25], [-1.15, 0.6], [-0.95, 1.05]];
const DECK = 1.42;

export default {
  key: 'shilka', name: 'ЗСУ-23-4 «Шилка»', year: 1965, aa: true,
  palette: { main: 0x51603a, dark: 0x3c4729, engine: 0x585e4c },
  mg: null,
  hull: {
    name: 'ЗСУ-23-4 «Шилка»', weight: 12.5, speedCap: 13.9, eff: 1.0, turn: 1.0, radius: 3.2, ammoMax: 2000, aa: true,
    armor: { front: 15, side: 10, rear: 9, top: 8 },
    modules: [
      { id: 'engine', u: [-0.6, 0.6], v: [0.15, 0.8], w: [-0.95, -0.45] },
      { id: 'transmission', u: [-0.7, 0.7], v: [0.1, 0.5], w: [-1.0, -0.85] },
      { id: 'ammo', u: [-0.9, -0.4], v: [0.15, 0.6], w: [-0.2, 0.4] },
    ],
    crew: [
      { u: [-0.8, -0.2], v: [0.1, 0.8], w: [0.55, 0.9] },
      { u: [-0.6, 0.6], v: [0.15, 1.0], w: [-0.35, 0.45] },
    ],
    seats: { driver: { pos: [-0.5, 0.62, 2.35], eye: [-0.5, 1.35, 2.6] } },
    interior: {
      theme: 'soviet2', seatStyle: 'pan', controls: 'levers', dials: 6,
      x: 1.0, floor: 0.55, roof: 1.38, z: [-0.6, 2.9],
      slits: [{ x: [-0.75, -0.25], y: [1.18, 1.3] }],
      walk: [{ x: [-0.85, 0.85], z: [-0.4, 2.0] }],
      ammo: { x: [0.45, 0.95], z: [-0.4, 1.0] },
      props: [
        { type: 'rack', style: 'drums', x: [0.98, 0.98], z: [-0.4, 1.4], y0: 0.8 },
        { type: 'radio', at: [0.6, 1.0, 2.4], ry: PI, w: 0.5, h: 0.3, box2: true },
        { type: 'display', at: [0.2, 1.05, 2.6], ry: PI },
        { type: 'extinguisher', at: [-0.95, 1.0, 1.0], back: -0.07 },
      ],
    },
  },
  turret: {
    name: 'Башня ЗСУ-23-4', weight: 6.5, elevMin: -0.07, elevMax: 1.48,
    armor: { front: 15, side: 9, rear: 9, top: 8 },
    modules: [
      { id: 'turret', u: [-0.6, 0.6], v: [0.0, 0.25], w: [-0.5, 0.5] },
      { id: 'gun', u: [-0.4, 0.4], v: [0.25, 0.9], w: [0.2, 1.0] },
      { id: 'ammo', u: [-0.8, 0.8], v: [0.1, 0.55], w: [-0.4, 0.2] },
    ],
    crew: [{ u: [-0.85, 0.85], v: [0.0, 0.9], w: [-0.9, 0.3] }],
    seats: {
      gunner: { pos: [0.5, -0.25, -0.2], eye: [0.5, 0.65, 0.0] },
      commander: { pos: [-0.5, -0.2, -0.6], eye: [-0.5, 0.95, -0.55] },
    },
  },
  gun: { name: '4×АЗП-23 «Амур»', caliber: '23 мм', weight: 1.8, reload: 0.09, shellSpeed: 970, pen: 35, dmg: 0.24, disp: 0.005, elevSpeed: 1.0, flak: true },
  engine: { name: 'В-6Р', power: 280, weight: 0.8, fuelUse: 0.18 },
  fuel: { name: 'кормовые баки 2×110 л', cap: 220, weight: 0.25 },
  drive: { name: 'гидропривод башни ЗСУ-23-4', speed: 1.3, weight: 0.3 },

  models: {
    hull() {
      const P = mats('shilka');
      const root = new THREE.Group();
      add(root, hullProfile([[-3.1, 0.42], [2.6, 0.42], [3.15, 0.85], [3.0, 1.1], [2.4, DECK], [-3.0, DECK], [-3.2, 1.0]], 2.0), P.main);
      for (const sx of [-1, 1]) {
        add(root, sizedBox(0.55, 0.4, 5.6), P.main, sx * 1.27, DECK - 0.2, -0.2);
        add(root, U.box, P.dark, sx * 1.42, 1.04, -0.2, 0.42, 0.04, 6.1);                            // fenders
        add(root, U.box, P.dark, sx * 1.42, 1.15, -2.0, 0.36, 0.2, 1.1);                             // stowage boxes
      }
      const wheels = runningGear(root, P, {
        x: 1.28, w: 0.42, wheels: [2.0, 1.15, 0.3, -0.55, -1.4, -2.25], wr: 0.36, wy: 0.4,
        idler: [2.7, 0.62, 0.28], sprocket: [-2.95, 0.68, 0.3], spokes: false,
      });
      add(root, U.box, P.dark, -0.5, DECK + 0.02, 2.25, 0.5, 0.05, 0.45);                           // driver's hatch
      add(root, U.box, P.glass, -0.5, 1.3, 2.62, 0.3, 0.06, 0.02, -0.6, 0, 0);
      add(root, U.box, P.grille, 0, DECK + 0.01, -2.4, 1.6, 0.02, 0.8);
      for (const sx of [-1, 1]) add(root, U.cylZ, P.rust, sx * 0.7, 1.15, -3.15, 0.08, 0.08, 0.25);
      const bay = engineDeck(root, P, new THREE.Vector3(0, DECK, -1.9), 1.4, 1.2);
      bay.engineTop = DECK + 0.05;
      return hullResult(root, P, {
        wheels, wheelR: 0.36, bay, ring: { pos: new THREE.Vector3(0, DECK, 0.45), r: 1.0 }, holeR: 0.98,
        box: new THREE.Box3(new THREE.Vector3(-1.64, 0.1, -3.25), new THREE.Vector3(1.64, DECK + 0.08, 3.15)),
        fuelAt: new THREE.Vector3(0, 1.1, -3.4),
      });
    },
    turret() {
      const P = mats('shilka');
      const g = new THREE.Group();
      add(g, new THREE.CylinderGeometry(1.0, 1.04, 0.08, 28), P.dark, 0, 0.02, 0);
      add(g, prism(PLAN, 0.95, 0.94), P.main, 0, 0.02, 0);
      // the «Тобол» radar dish on its mast at the back
      const radar = new THREE.Group();
      radar.position.set(0, 1.0, -1.05);
      add(radar, U.cyl, P.dark, 0, 0.12, 0, 0.08, 0.25, 0.08);
      add(radar, new THREE.CylinderGeometry(0.55, 0.45, 0.12, 20).rotateX(PI / 2 - 0.3), P.metal, 0, 0.55, 0.1);
      g.add(radar);
      add(g, U.cyl, P.dark, 0.6, 1.0, -0.2, 0.25, 0.05, 0.25);                                      // hatches
      add(g, U.cyl, P.dark, -0.6, 1.0, -0.2, 0.25, 0.05, 0.25);
      for (const sx of [-1, 1]) add(g, U.box, P.dark, sx * 1.2, 0.55, -0.4, 0.12, 0.5, 1.2);        // side bins
      return {
        group: g, gunPos: new THREE.Vector3(0, 0.6, 1.0), sightY: 1.05, mgPos: new THREE.Vector3(0.6, 1.0, -0.2),
        box: new THREE.Box3(new THREE.Vector3(-1.25, 0, -1.26), new THREE.Vector3(1.25, 1.0, 1.06)),
      };
    },
    gun() {
      const P = mats('shilka');
      const g = new THREE.Group();
      add(g, U.box, P.main, 0, 0, 0.1, 1.35, 0.5, 0.3);                     // the front of the cradle
      for (const [x, y] of [[-0.5, 0.12], [0.5, 0.12], [-0.5, -0.12], [0.5, -0.12]]) {
        barrel(g, P.metal, 0.2, 1.7, 0.04, 0.035, y, x);
        add(g, U.cylZ, P.dark, x, y, 1.95, 0.05, 0.05, 0.12);
        add(g, U.cylZ, P.dark, x, y, 0.55, 0.06, 0.06, 0.25);               // water jackets
      }
      breech(g, P, 0.9, 0.35, 0.5);
      return { group: g, muzzleLen: 2.0 };
    },
    engine: ENGINE_TYPES.v12diesel,
    fuel: (g, P) => FUEL_TYPES.boxes(g, P, { xs: [-0.55, 0.55], w: 0.95, h: 0.45, d: 0.3 }),
    driveR: 0.9,
    turretInterior: {
      gunnerStyle: 'wheels',
      props: [
        { type: 'display', at: [0.5, 0.45, 0.6], ry: 0 },
        { type: 'radio', at: [-0.5, 0.35, -1.0], ry: 0, w: 0.5, h: 0.3, lead: 0.2 },
        { type: 'ready', at: [0.95, 0.2, -0.3], ry: PI / 2, n: 6, cal: 0.023, len: 0.5 },
      ], poly: scalePlan(PLAN, 0.88), h: 0.9 },
  },
};
