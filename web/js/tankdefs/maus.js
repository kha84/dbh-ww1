// Pz.Kpfw. VIII Maus (1944): the German super-heavy tank, 188 t. Two prototypes were built; a rare machine of the
// road (`rare`: never picked by the tiers, met once in a while - ai.js rare encounters). 128 mm KwK 44 with a 75 mm
// gun beside it in a huge rounded turret, a diesel-electric drive, armoured skirts over very wide tracks.
import * as THREE from 'three';
import { PI, U, mats, add, hullProfile, sizedBox, runningGear, engineDeck, hullResult, breech, barrel, cupola, ovalPlan, planBox, prism, scalePlan, ENGINE_TYPES, FUEL_TYPES } from '../modelkit.js';

const PLAN = ovalPlan(1.55, 1.45, 2.05, 20);
const DECK = 2.05;

export default {
  key: 'maus', name: 'Maus', year: 1944, rare: true,
  palette: { main: 0x8a8158, dark: 0x6a6343, engine: 0x55524a },
  mg: 'mg34',
  hull: {
    name: 'Maus', weight: 128, speedCap: 5.6, eff: 0.9, turn: 0.38, radius: 5.0, ammoMax: 32,
    armor: { front: 200, side: 180, rear: 160, top: 50 },
    modules: [
      { id: 'engine', u: [-0.6, 0.6], v: [0.15, 0.75], w: [-0.2, 0.3] },
      { id: 'transmission', u: [-0.7, 0.7], v: [0.1, 0.5], w: [-1.0, -0.75] },
      { id: 'ammo', u: [-0.95, -0.55], v: [0.15, 0.6], w: [-0.6, 0.1] },
      { id: 'ammo', u: [0.55, 0.95], v: [0.15, 0.6], w: [-0.6, 0.1] },
    ],
    crew: [
      { u: [-0.6, 0.6], v: [0.2, 0.85], w: [0.65, 0.95] },
      { u: [-0.6, 0.6], v: [0.2, 1.0], w: [-0.55, -0.2] },
    ],
    seats: { driver: { pos: [0.45, 0.72, 3.55], eye: [0.45, 1.5, 3.9] } },
    interior: {
      theme: 'german', seatStyle: 'pan', controls: 'levers', dials: 6, ammoStyle: 'horizontal', ammoCal: 0.064,
      x: 1.2, floor: 0.6, roof: 1.95, z: [-1.2, 4.3],
      slits: [{ x: [0.25, 0.65], y: [1.48, 1.6] }],
      walk: [{ x: [-1.0, 1.0], z: [-1.0, 3.3] }],
      ammo: { x: [-1.15, -0.7], z: [-1.0, 1.0] },
      props: [
        { type: 'rack', style: 'horizontal', x: [0.7, 1.15], z: [-1.0, 1.0], y0: 0.62, h: 0.5, cal: 0.064, rows: 3 },
        { type: 'radio', at: [-0.7, 1.15, 3.6], ry: PI / 2, w: 0.5, h: 0.3, box2: true },
        { type: 'fuelcell', box: [-1.15, 0.6, 1.4, -0.7, 1.5, 2.8] },
        { type: 'battery', at: [0.6, 0.72, -1.05] },
        { type: 'extinguisher', at: [1.15, 1.05, 2.0], back: 0.07 },
        { type: 'gearbox', at: [0, 0.8, 4.0], w: 1.2, h: 0.45, d: 0.3 },
        { type: 'lamp', at: [0, 1.88, 1.0] },
      ],
    },
  },
  turret: {
    name: 'Башня Maus', weight: 50, elevMin: -0.12, elevMax: 0.3,
    armor: { front: 240, side: 200, rear: 200, top: 60 },
    modules: [
      { id: 'turret', u: [-0.6, 0.6], v: [0.0, 0.25], w: [-0.6, 0.5] },
      { id: 'gun', u: [-0.35, 0.35], v: [0.25, 0.8], w: [-0.2, 0.95] },
      { id: 'ammo', u: [-0.7, 0.7], v: [0.1, 0.55], w: [-1.0, -0.6] },
    ],
    crew: [{ u: [-0.85, 0.85], v: [0.0, 0.85], w: [-0.7, 0.3] }],
    seats: {
      gunner: { pos: [0.55, -0.3, 0.5], eye: [0.55, 0.62, 0.75] },
      commander: { pos: [0.6, 0.1, -0.6], eye: [0.6, 1.12, -0.55] },
    },
  },
  gun: { name: '12,8 cm KwK 44', caliber: '128 мм', weight: 5.0, reload: 15, shellSpeed: 920, pen: 230, dmg: 1.7, disp: 0.0028, elevSpeed: 0.12 },
  engine: { name: 'MB 517 (дизель-электрический)', power: 1200, weight: 2.4, fuelUse: 0.9 },
  fuel: { name: 'кормовые баки 2×500 л', cap: 1000, weight: 1.1 },
  drive: { name: 'электропривод башни Maus', speed: 0.18, weight: 0.6 },

  models: {
    hull() {
      const P = mats('maus');
      const root = new THREE.Group();
      add(root, hullProfile([[-4.45, 0.55], [3.9, 0.55], [4.5, 1.1], [4.45, 1.3], [3.6, DECK], [-4.35, DECK], [-4.55, 1.3]], 2.3), P.main);
      for (const sx of [-1, 1]) {
        add(root, sizedBox(0.72, 0.95, 8.9), P.main, sx * 1.48, DECK - 0.48, -0.15);                // hull sides over the tracks
        add(root, sizedBox(0.12, 1.15, 9.2), P.main, sx * 1.86, 1.0, -0.15);                         // armoured skirts
        add(root, U.box, P.dark, sx * 1.86, 0.48, -0.15, 0.13, 0.06, 9.2);
        for (const z of [3.2, 1.2, -0.8, -2.8]) add(root, U.box, P.dark, sx * 1.93, 1.25, z, 0.02, 0.5, 0.06);
      }
      const wheels = runningGear(root, P, {
        x: 1.5, w: 0.95, wheels: [3.4, 2.6, 1.8, 1.0, 0.2, -0.6, -1.4, -2.2, -3.0, -3.7], wr: 0.3, wy: 0.34,
        idler: [4.15, 0.78, 0.36], sprocket: [-4.3, 0.75, 0.4], spokes: false,
      });
      add(root, U.box, P.dark, 0.45, DECK + 0.03, 3.65, 0.45, 0.06, 0.35);                          // driver's hatch
      add(root, U.box, P.glass, 0.45, DECK - 0.12, 3.9, 0.28, 0.06, 0.03, -0.9, 0, 0);
      add(root, U.box, P.dark, -0.45, DECK + 0.03, 3.65, 0.45, 0.06, 0.35);                         // radio operator's hatch
      for (const sx of [-1, 1]) {
        add(root, U.cylZ, P.rust, sx * 0.45, DECK - 0.15, -4.5, 0.11, 0.11, 0.3);                   // exhausts
        add(root, U.box, P.grille, sx * 0.85, DECK + 0.01, -2.9, 0.8, 0.02, 1.4);
      }
      add(root, U.box, P.dark, 0, 1.35, 4.38, 0.9, 0.18, 0.1);                                      // towing bracket
      const bay = engineDeck(root, P, new THREE.Vector3(0, DECK, 0.6), 1.5, 1.4);
      bay.engineTop = DECK + 0.05;
      return hullResult(root, P, {
        wheels, wheelR: 0.3, bay, ring: { pos: new THREE.Vector3(0, DECK, -0.85), r: 1.5 }, holeR: 1.48,
        box: new THREE.Box3(new THREE.Vector3(-1.93, 0.1, -4.6), new THREE.Vector3(1.93, DECK + 0.08, 4.55)),
        fuelAt: new THREE.Vector3(0, 1.45, -4.85),
      });
    },
    turret() {
      const P = mats('maus');
      const g = new THREE.Group();
      add(g, new THREE.CylinderGeometry(1.5, 1.54, 0.1, 30), P.dark, 0, 0.03, 0);
      add(g, prism(PLAN, 1.3, 0.88, -0.1), P.main, 0, 0.03, 0);
      add(g, U.cylZ, P.main, 0, 0.62, 1.3, 1.05, 0.62, 0.5, 0, 0, 0);                                // rounded front
      cupola(g, P, 0.6, -0.6, 0.33, 1.3, [1.38, 1.5], 1.58);
      add(g, U.cyl, P.dark, -0.6, 1.36, -0.5, 0.32, 0.06, 0.32);                                    // loader hatch
      add(g, U.box, P.dark, 0.95, 1.36, 0.6, 0.2, 0.18, 0.2);                                       // rangefinder heads
      add(g, U.box, P.dark, -0.95, 1.36, 0.6, 0.2, 0.18, 0.2);
      add(g, U.cylX, P.dark, 0, 1.3, 0.6, 2.0, 0.07, 0.07);
      for (const sx of [-1, 1]) add(g, U.box, P.metal, sx * 1.42, 0.8, -0.5, 0.05, 0.05, 0.9);
      return {
        group: g, gunPos: new THREE.Vector3(0.15, 0.62, 1.7), sightY: 1.45, mgPos: new THREE.Vector3(-0.6, 1.36, -0.5),
        box: planBox(PLAN, 1.38),
      };
    },
    gun() {
      const P = mats('maus');
      const g = new THREE.Group();
      add(g, U.cylZ, P.main, 0, 0, 0.12, 0.42, 0.42, 0.4);                  // mantlet (the "Saukopf")
      add(g, U.cylZ, P.main, 0, 0, 0.45, 0.24, 0.24, 0.35);
      barrel(g, P.main, 0.6, 6.4, 0.115, 0.085);
      add(g, U.cylZ, P.main, 0, 0, 7.05, 0.12, 0.12, 0.25);
      barrel(g, P.main, 0.5, 2.6, 0.06, 0.05, 0, -0.42);                    // 7.5 cm KwK 44 beside it
      breech(g, P, 0.5, 0.48, 1.25);
      return { group: g, muzzleLen: 7.2 };
    },
    engine: ENGINE_TYPES.multifuel,
    fuel: (g, P) => FUEL_TYPES.drums(g, P, { xs: [-0.62, 0.62], r: 0.36, len: 1.1 }),
    driveR: 1.3,
    turretInterior: {
      gunnerStyle: 'wheels',
      props: [
        { type: 'ready', at: [0.9, 0.1, -0.5], ry: PI / 2, n: 4, cal: 0.064, len: 1.1 },
        { type: 'ready', at: [-0.9, 0.1, -0.5], ry: -PI / 2, n: 6, cal: 0.04, len: 0.7 },
        { type: 'coax', at: [-0.35, 0.62, 1.4], feed: 'right' },
        { type: 'radio', at: [0.4, 0.35, -1.4], ry: 0.3, w: 0.5, h: 0.3, lead: 0.2 },
      ], poly: scalePlan(PLAN, 0.8), h: 1.25, cupola: { x: 0.6, z: -0.6, r: 0.28, y0: 1.3, band: [1.38, 1.5], top: 1.55 } },
  },
};
