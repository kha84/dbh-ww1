// Sturmtiger (1944): 38 cm RW 61 rocket mortar in a box casemate on the Tiger hull, 18 were built. A rare machine
// of the road (`rare`). Turretless: the mortar sits in a ball mount in the casemate front with a narrow arc (like the
// Mark V gun). Its 350 kg rocket shell is slow (it arcs), but a hit tears anything apart and leaves a deep crater.
import * as THREE from 'three';
import { PI, U, mats, add, hullProfile, sizedBox, runningGear, engineDeck, breech, ENGINE_TYPES, FUEL_TYPES } from '../modelkit.js';

const DECK = 1.82;

export default {
  key: 'sturmtiger', name: 'Sturmtiger', year: 1944, rare: true,
  palette: { main: 0x8c8055, dark: 0x6b6141, engine: 0x55524a },
  mg: 'mg34',
  hull: {
    name: 'Sturmtiger', weight: 56, speedCap: 11, eff: 0.92, turn: 0.6, radius: 3.6, ammoMax: 14,
    armor: { front: 150, side: 80, rear: 80, top: 40 },
    turretless: true, arc: 0.17, elevMin: -0.02, elevMax: 0.62,
    modules: [
      { id: 'engine', u: [-0.6, 0.6], v: [0.15, 0.75], w: [-0.95, -0.45] },
      { id: 'transmission', u: [-0.7, 0.7], v: [0.1, 0.5], w: [0.8, 1.0] },
      { id: 'ammo', u: [0.4, 0.95], v: [0.15, 0.85], w: [-0.3, 0.45] },
      { id: 'ammo', u: [-0.95, -0.4], v: [0.15, 0.85], w: [-0.3, 0.45] },
    ],
    crew: [
      { u: [-0.6, 0.6], v: [0.2, 0.85], w: [0.6, 0.9] },
      { u: [-0.6, 0.6], v: [0.2, 1.0], w: [-0.3, 0.6] },
    ],
    seats: {
      driver: { pos: [0.5, 0.65, 2.25], eye: [0.5, 1.55, 2.6] },
      gunner: { pos: [-0.35, 0.95, 1.3], eye: [-0.35, 1.95, 1.75] },
      commander: { pos: [0.3, 1.05, 0.5], eye: [0.3, 2.3, 0.55] },
    },
    interior: {
      theme: 'german', seatStyle: 'pan', controls: 'levers', dials: 5,
      x: 1.0, floor: 0.55, roof: 2.55, z: [-0.6, 2.75],
      slits: [{ x: [0.3, 0.7], y: [1.5, 1.62] }],
      walk: [{ x: [-0.25, 0.25], z: [-0.4, 1.6] }],
      ammo: { x: [0.55, 0.95], z: [-0.4, 1.4] },
      props: [
        // the big rockets lie in racks along both walls
        { type: 'rack', style: 'horizontal', x: [0.45, 0.98], z: [-0.5, 1.4], y0: 0.6, h: 1.1, cal: 0.19, rows: 3 },
        { type: 'rack', style: 'horizontal', x: [-0.98, -0.45], z: [-0.5, 1.4], y0: 0.6, h: 1.1, cal: 0.19, rows: 3 },
        { type: 'radio', at: [-0.7, 1.3, 2.3], ry: PI / 2, w: 0.5, h: 0.3, box2: true },
        { type: 'extinguisher', at: [0.95, 1.9, 2.0], back: 0.07 },
        { type: 'lamp', at: [0, 2.48, 0.6] },
      ],
    },
  },
  turret: null,
  gun: { name: '38 cm RW 61 (реактивный)', caliber: '380 мм', weight: 2.0, reload: 28, shellSpeed: 300, pen: 160, dmg: 4.5, disp: 0.007, elevSpeed: 0.1 },
  engine: { name: 'Maybach HL 230', power: 700, weight: 1.3, fuelUse: 0.45 },
  fuel: { name: 'кормовые баки 2×270 л', cap: 540, weight: 0.6 },
  drive: { name: 'механизм наводки RW 61', speed: 0.25, weight: 0.3, fixed: true },

  models: {
    hull() {
      const P = mats('sturmtiger');
      const root = new THREE.Group();
      // Tiger hull with the box casemate on its front half
      add(root, hullProfile([[-3.1, 0.5], [2.75, 0.5], [3.15, 0.95], [3.1, 1.2], [2.7, DECK], [-3.05, DECK], [-3.2, 1.3]], 1.85), P.main);
      for (const sx of [-1, 1]) {
        add(root, sizedBox(0.85, 0.75, 6.1), P.main, sx * 1.35, DECK - 0.38, -0.15);               // sponsons over the tracks
        add(root, U.box, P.dark, sx * 1.55, 1.08, -0.15, 0.55, 0.04, 6.3);                         // fenders
      }
      add(root, sizedBox(3.2, 1.0, 3.0), P.main, 0, DECK + 0.5, 1.35);                              // casemate
      add(root, sizedBox(3.2, 1.3, 0.35), P.main, 0, DECK + 0.38, 2.9, -0.35, 0, 0);                // sloped front
      add(root, U.box, P.dark, 0.35, DECK + 1.02, 1.2, 0.5, 0.05, 0.5);                             // commander hatch
      add(root, U.box, P.dark, -0.5, DECK + 1.02, 0.4, 0.9, 0.05, 0.75);                            // loading hatch
      add(root, U.cyl, P.dark, -1.2, DECK + 1.25, 0.05, 0.07, 0.5, 0.07);                           // loading crane
      add(root, U.box, P.dark, -1.2, DECK + 1.5, 0.45, 0.08, 0.08, 0.85);
      add(root, U.box, P.glass, 0.6, DECK + 0.4, 3.0, 0.3, 0.06, 0.02, -0.35, 0, 0);                 // driver's visor
      add(root, U.sph, P.dark, 0.9, DECK + 0.62, 2.95, 0.12, 0.12, 0.12);                           // ball MG
      add(root, U.cylZ, P.metal, 0.9, DECK + 0.62, 3.15, 0.025, 0.025, 0.35);
      const wheels = runningGear(root, P, {
        x: 1.32, w: 0.7, wheels: [2.15, 1.35, 0.55, -0.25, -1.05, -1.85], wr: 0.4, wy: 0.44,
        idler: [2.95, 0.7, 0.32], sprocket: [-2.95, 0.78, 0.36],
      });
      for (const sx of [-1, 1]) add(root, U.cylZ, P.rust, sx * 0.5, DECK + 0.25, -3.1, 0.1, 0.1, 0.35);   // exhausts
      add(root, U.box, P.grille, 0, DECK + 0.01, -2.2, 1.6, 0.02, 0.9);
      const bay = engineDeck(root, P, new THREE.Vector3(0, DECK, -1.75), 1.5, 1.4);
      bay.engineTop = DECK + 0.05;
      const mount = new THREE.Vector3(-0.3, DECK + 0.45, 3.05);
      return {
        root, wheels, wheelR: 0.4, ring: null, bay, mount,
        box: new THREE.Box3(new THREE.Vector3(-1.85, 0.1, -3.3), new THREE.Vector3(1.85, DECK + 1.05, 3.25)),
        fuelAt: new THREE.Vector3(0, 1.3, -3.45), fuelRot: 0,
        driveAt: new THREE.Vector3(-0.3, DECK + 0.4, 2.6),
        ringHole: null,
        mgAt: new THREE.Vector3(0.65, 0.6, -1.85),          // on the casemate roof, relative to the gun mount
      };
    },
    turret: null,
    gun() {
      const P = mats('sturmtiger');
      const g = new THREE.Group();
      add(g, U.sph, P.main, 0, 0, 0, 0.5, 0.5, 0.35);                       // ball mount
      add(g, U.cylZ, P.main, 0, 0, 0.45, 0.27, 0.27, 0.9);                  // the short fat tube
      add(g, U.cylZ, P.dark, 0, 0, 0.95, 0.29, 0.29, 0.12);
      for (let i = 0; i < 12; i++) {                                        // gas vents round the muzzle
        const a = i / 12 * PI * 2;
        add(g, U.cylZ, P.black, Math.sin(a) * 0.24, Math.cos(a) * 0.24, 0.98, 0.02, 0.02, 0.14);
      }
      add(g, U.box, P.metal, 0.35, 0.3, 0.6, 0.06, 0.06, 0.4);              // counterweight bar
      breech(g, P, 0.6, 0.6, 1.0);
      return { group: g, muzzleLen: 1.05 };
    },
    engine: ENGINE_TYPES.aeroV12,
    fuel: (g, P) => FUEL_TYPES.cans(g, P, { n: 6 }),
    drive(g, P) {
      add(g, U.box, P.engine, 0, 0.15, 0, 0.45, 0.3, 0.3);
      add(g, new THREE.TorusGeometry(0.18, 0.025, 6, 16), P.metal, 0.28, 0.2, 0, 1, 1, 1, 0, PI / 2, 0);
    },
  },
};
