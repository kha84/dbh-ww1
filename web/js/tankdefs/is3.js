// ИС-3 (1945): Soviet heavy tank, the "pike nose" glacis and a low flattened cast dome, 122 mm D-25T
import * as THREE from 'three';
import { PI, U, mats, add, hullProfile, prism, runningGear, returnRollers, engineDeck, hullResult, breech, cupola, ENGINE_TYPES } from '../modelkit.js';

// the upper hull in plan: wide over the tracks, the front drawn to a point (the pike)
const UPPER = [[1.62, -3.35], [1.62, 1.55], [0.55, 2.9], [0, 3.38], [-0.55, 2.9], [-1.62, 1.55], [-1.62, -3.35]];

export default {
  key: 'is3', name: 'ИС-3', year: 1945,
  palette: { main: 0x55613a, dark: 0x3d4829, engine: 0x5a6250 },
  mg: 'dt',
  hull: {
    name: 'ИС-3', weight: 33, speedCap: 11, eff: 1.0, turn: 0.8, radius: 3.4, ammoMax: 28,
    armor: { front: 215, side: 95, rear: 60, top: 30 },
    modules: [
      { id: 'engine', u: [-0.7, 0.7], v: [0.15, 0.8], w: [-0.8, -0.3] },
      { id: 'transmission', u: [-0.8, 0.8], v: [0.1, 0.55], w: [-1.0, -0.8] },
      { id: 'ammo', u: [0.3, 0.9], v: [0.15, 0.6], w: [0.15, 0.7] },
    ],
    crew: [
      { u: [-0.3, 0.3], v: [0.2, 0.8], w: [0.55, 0.9] },
      { u: [-0.6, 0.6], v: [0.2, 1.0], w: [-0.3, 0.4] },
    ],
    seats: { driver: { pos: [0, 0.64, 1.95], eye: [0, 1.34, 2.25] } },
    interior: {
      theme: 'soviet', seatStyle: 'pan', controls: 'levers', dials: 5, ammoStyle: 'charges', ammoCal: 0.06,
      x: 1.0, floor: 0.55, roof: 1.6, z: [-1.1, 2.5],
      slits: [{ x: [-0.3, 0.3], y: [1.28, 1.4] }],
      walk: [{ x: [-0.85, 0.85], z: [-0.95, 1.35] }, { x: [-0.35, 0.35], z: [1.35, 2.05] }],
      ammo: { x: [0.45, 0.95], z: [1.3, 2.2] },
      props: [
        { type: 'rack', style: 'horizontal', x: [-0.95, -0.5], z: [-1.05, 0.2], y0: 0.57, h: 0.42, cal: 0.06, rows: 2 },
        { type: 'fuelcell', box: [-0.98, 0.55, 1.35, -0.6, 1.3, 2.3] },
        { type: 'fuelcell', box: [0.72, 0.55, -0.6, 0.98, 1.2, 0.6] },
        { type: 'battery', at: [0.4, 0.67, -0.95] },
        { type: 'extinguisher', at: [0.95, 0.95, 0.9], back: 0.07 },
        { type: 'floorhatch', at: [0.3, 1.0], r: 0.24 },
        { type: 'watercan', at: [-0.3, 0.72, -0.98] },
        { type: 'periscope', at: [0, 1.5, 2.2] },
        { type: 'pipe', pts: [[0.97, 1.44, 2.2], [0.97, 1.44, -1.05]], r: 0.014, mat: 'cable' },
      ],
    },
  },
  turret: {
    name: 'Башня ИС-3', weight: 11, elevMin: -0.05, elevMax: 0.35,
    armor: { front: 230, side: 130, rear: 90, top: 30 },
    modules: [
      { id: 'turret', u: [-0.6, 0.6], v: [0.0, 0.25], w: [-0.6, 0.5] },
      { id: 'gun', u: [-0.3, 0.3], v: [0.25, 0.75], w: [-0.3, 0.95] },
      { id: 'ammo', u: [-0.7, 0.7], v: [0.1, 0.55], w: [-1.0, -0.65] },
    ],
    crew: [{ u: [-0.85, 0.85], v: [0.0, 0.85], w: [-0.7, 0.3] }],
    seats: {
      gunner: { pos: [0.45, -0.32, 0.3], eye: [0.45, 0.48, 0.52] },
      commander: { pos: [0.5, 0.02, -0.45], eye: [0.5, 0.86, -0.42] },
    },
  },
  gun: { name: 'Д-25Т', caliber: '122 мм', weight: 2.8, reload: 12, shellSpeed: 490, pen: 180, dmg: 1.4, disp: 0.004, elevSpeed: 0.18 },
  engine: { name: 'В-11-ИС-3', power: 520, weight: 1.0, fuelUse: 0.28 },
  fuel: { name: 'кормовые баки 2×90 л', cap: 180, weight: 0.25 },
  drive: { name: 'поворотный механизм ИС-3', speed: 0.35, weight: 0.35 },

  models: {
    hull() {
      const P = mats('is3');
      const root = new THREE.Group();
      // lower hull (between the tracks) with the lower nose plate
      add(root, hullProfile([[-3.3, 0.45], [2.85, 0.45], [3.38, 0.98], [3.3, 1.04], [-3.3, 1.04], [-3.42, 0.8]], 2.1), P.main);
      // upper hull: the pike - two glacis plates meeting in a ridge, the top drawn in (sloped walls)
      add(root, prism(UPPER, 0.6, 0.86, -0.22), P.main, 0, 1.02, 0);
      add(root, U.box, P.dark, 0, 1.36, 2.15, 0.06, 0.06, 1.2, -0.48, 0, 0);                        // weld seam along the ridge
      for (const sx of [-1, 1]) {
        add(root, U.box, P.dark, sx * 1.58, 1.02, -0.2, 0.18, 0.05, 6.4);                            // fender lip
        add(root, U.box, P.dark, sx * 1.25, 1.66, -1.0, 0.36, 0.08, 1.6);                            // stowage on the deck edge
      }
      const wheels = runningGear(root, P, {
        x: 1.32, w: 0.62, wheels: [2.35, 1.45, 0.55, -0.35, -1.25, -2.15], wr: 0.38, wy: 0.42,
        idler: [3.0, 0.66, 0.3], sprocket: [-3.1, 0.72, 0.35],
      });
      returnRollers(root, P, 1.32, [1.9, 0.1, -1.7], 0.95, 0.08);
      add(root, U.box, P.metal, 0, 1.6, 1.95, 0.55, 0.05, 0.5);                                       // driver hatch (in the roof)
      add(root, U.box, P.glass, 0, 1.64, 2.15, 0.14, 0.06, 0.08);                                     // driver periscope
      for (const x of [-0.85, 0.85]) add(root, U.cyl, P.glass, x, 1.32, 2.45, 0.09, 0.09, 0.09, PI / 2 - 0.7, 0, 0);
      add(root, U.box, P.grille, 0, 1.63, -2.6, 1.5, 0.03, 0.4);
      for (const sx of [-1, 1]) add(root, U.cylZ, P.rust, sx * 0.7, 1.35, -3.35, 0.1, 0.1, 0.3);       // exhausts
      add(root, U.cylX, P.wood, 0, 1.32, -3.45, 2.4, 0.12, 0.12);                                    // unditching log
      const bay = engineDeck(root, P, new THREE.Vector3(0, 1.62, -1.85), 1.6, 1.4);
      bay.engineTop = 1.72;
      return hullResult(root, P, {
        wheels, wheelR: 0.38, bay, ring: { pos: new THREE.Vector3(0, 1.62, 0.3), r: 1.06 }, holeR: 1.04,
        box: new THREE.Box3(new THREE.Vector3(-1.66, 0.1, -3.75), new THREE.Vector3(1.66, 1.68, 3.42)),
        fuelAt: new THREE.Vector3(0, 1.0, -3.7),
      });
    },
    turret() {
      const P = mats('is3');
      const g = new THREE.Group();
      // the low "turtle" dome: wide, long, flat
      const dome = new THREE.SphereGeometry(1, 32, 12, 0, PI * 2, 0, PI / 2);
      dome.scale(1.28, 0.78, 1.42);
      add(g, new THREE.CylinderGeometry(1.08, 1.12, 0.1, 30), P.dark, 0, 0.02, 0);
      add(g, dome, P.main, 0, 0.04, -0.12);
      cupola(g, P, 0.52, -0.42, 0.3, 0.6, [0.72, 0.82], 0.9);
      add(g, U.cyl, P.main, -0.5, 0.66, -0.42, 0.3, 0.06, 0.3);                                       // loader hatch
      add(g, U.cyl, P.dark, -0.15, 0.76, 0.1, 0.08, 0.1, 0.08);                                       // vent
      add(g, U.cyl, P.metal, 0.62, 0.62, 0.55, 0.05, 0.14, 0.05);                                     // gunner sight
      for (const sx of [-1, 1]) add(g, U.box, P.metal, sx * 1.12, 0.3, -0.55, 0.05, 0.05, 0.5);       // grab rails
      return {
        group: g, gunPos: new THREE.Vector3(0, 0.36, 1.22), sightY: 0.95, mgPos: new THREE.Vector3(-0.5, 0.7, -0.42),
        box: new THREE.Box3(new THREE.Vector3(-1.28, 0, -1.55), new THREE.Vector3(1.28, 0.9, 1.3)),
      };
    },
    gun() {
      const P = mats('is3');
      const g = new THREE.Group();
      const mantlet = new THREE.SphereGeometry(0.4, 14, 10, 0, PI * 2, 0, PI);
      mantlet.scale(1.15, 0.85, 0.7);
      add(g, mantlet, P.main, 0, 0, 0.0);
      add(g, U.cylZ, P.main, 0, 0, 0.42, 0.24, 0.24, 0.4);
      add(g, new THREE.CylinderGeometry(0.075, 0.09, 4.3, 14).rotateX(PI / 2), P.main, 0, 0, 2.6);
      add(g, U.box, P.main, 0, 0, 4.77, 0.3, 0.2, 0.38);                    // muzzle brake
      for (const sx of [-1, 1]) add(g, U.box, P.black, sx * 0.151, 0, 4.77, 0.01, 0.12, 0.26);
      breech(g, P, 0.42, 0.42, 1.0);
      return { group: g, muzzleLen: 4.97 };
    },
    engine: ENGINE_TYPES.v12diesel,
    fuel(g, P) {
      for (const x of [-0.55, 0.55]) {
        add(g, U.cylX, P.main, x, 0, 0, 0.9, 0.26, 0.26);
        for (const dx of [-0.3, 0.3]) add(g, U.cylX, P.dark, x + dx, 0, 0, 0.04, 0.27, 0.27);
        add(g, U.cyl, P.metal, x + 0.35, 0.26, 0, 0.05, 0.04, 0.05);
      }
      add(g, U.box, P.dark, 0, -0.24, 0.1, 2.1, 0.04, 0.08);
      return 0.27;
    },
    driveR: 1.0,
    turretInterior: {
      gunnerStyle: 'wheels',
      props: [
        { type: 'ready', at: [0.75, 0.05, -0.3], ry: PI / 2, n: 4, cal: 0.06, len: 0.9 },
        { type: 'ready', at: [-0.75, 0.0, -0.3], ry: -PI / 2, n: 4, cal: 0.06, len: 0.6, style: 'vertical' },
        { type: 'coax', at: [-0.28, 0.36, 0.95], feed: 'right' },
        { type: 'radio', at: [0.45, 0.25, -0.85], ry: 0.5, w: 0.42, h: 0.26, lead: 0.2 },
      ], dome: { r: 1.16, sy: 0.62, sz: 1.12 }, cupola: { x: 0.52, z: -0.42, r: 0.27, y0: 0.6, band: [0.72, 0.82], top: 0.88 } },
  },
};
