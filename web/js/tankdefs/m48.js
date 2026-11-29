// M48 Patton (1953): US medium tank, boat-shaped cast hull, big elliptical cast turret with rangefinder bulges and
// the commander's M1 cupola carrying a .50 Browning, 90 mm M41 with a T-shaped blast deflector
import * as THREE from 'three';
import { PI, U, mats, add, hullProfile, prism, runningGear, returnRollers, engineDeck, hullResult, breech, ovalPlan, scalePlan, sizedBox, ENGINE_TYPES, FUEL_TYPES } from '../modelkit.js';

const PLAN = ovalPlan(1.4, 1.42, 1.3, 24);
// the upper hull in plan: straight sides, the cast nose rounded
const UPPER = (() => {
  const pts = [[1.42, -3.2]];
  for (let i = 0; i <= 10; i++) {
    const a = i / 10 * PI;
    pts.push([1.42 * Math.cos(a), 1.55 + 1.8 * Math.sin(a)]);
  }
  pts.push([-1.42, -3.2]);
  return pts;
})();

export default {
  key: 'm48', name: 'M48 Patton', year: 1953,
  palette: { main: 0x4f5536, dark: 0x3a3f27, engine: 0x5d5f52 },
  mg: 'm2hb',
  hull: {
    name: 'M48 Patton', weight: 30, speedCap: 13.4, eff: 1.0, turn: 0.95, radius: 3.5, ammoMax: 60,
    armor: { front: 200, side: 75, rear: 40, top: 25 },
    modules: [
      { id: 'engine', u: [-0.7, 0.7], v: [0.15, 0.85], w: [-0.85, -0.35] },
      { id: 'transmission', u: [-0.8, 0.8], v: [0.1, 0.6], w: [-1.0, -0.85] },
      { id: 'ammo', u: [-0.95, -0.4], v: [0.15, 0.6], w: [0.4, 0.85] },
    ],
    crew: [
      { u: [-0.3, 0.3], v: [0.2, 0.8], w: [0.6, 0.95] },
      { u: [-0.6, 0.6], v: [0.2, 1.0], w: [-0.3, 0.4] },
    ],
    seats: { driver: { pos: [0, 0.66, 2.2], eye: [0, 1.42, 2.5] } },
    interior: {
      theme: 'us', seatStyle: 'pan', controls: 'wheel', dials: 6, ammoStyle: 'vertical', ammoCal: 0.045,
      x: 1.1, floor: 0.58, roof: 1.6, z: [-0.95, 2.85],
      slits: [{ x: [-0.35, 0.35], y: [1.34, 1.46] }],
      walk: [{ x: [-0.95, 0.95], z: [-0.8, 1.4] }, { x: [-0.35, 0.35], z: [1.4, 2.4] }],
      ammo: { x: [-1.05, -0.5], z: [1.5, 2.6] },
      props: [
        { type: 'rack', style: 'vertical', x: [0.6, 1.05], z: [1.4, 2.6], y0: 0.6, h: 0.6, cal: 0.045 },
        { type: 'radio', at: [0.7, 0.75, -0.8], ry: 0.4, w: 0.45, h: 0.26 },
        { type: 'extinguisher', at: [1.05, 0.95, 0.5], back: 0.07 },
        { type: 'battery', at: [-0.6, 0.7, -0.85] },
        { type: 'firstaid', at: [-1.07, 1.3, 0.4], ry: PI / 2 },
        { type: 'floorhatch', at: [0.4, 1.1], r: 0.25 },
        { type: 'pipe', pts: [[1.07, 1.46, 2.6], [1.07, 1.46, -0.9]], r: 0.014, mat: 'cable' },
      ],
    },
  },
  turret: {
    name: 'Башня M48', weight: 12, elevMin: -0.16, elevMax: 0.35,
    armor: { front: 180, side: 100, rear: 50, top: 30 },
    modules: [
      { id: 'turret', u: [-0.6, 0.6], v: [0.0, 0.25], w: [-0.6, 0.5] },
      { id: 'gun', u: [-0.3, 0.3], v: [0.25, 0.75], w: [-0.3, 0.95] },
      { id: 'ammo', u: [-0.6, 0.6], v: [0.1, 0.55], w: [-1.0, -0.7] },
    ],
    crew: [{ u: [-0.85, 0.85], v: [0.0, 0.85], w: [-0.7, 0.3] }],
    seats: {
      gunner: { pos: [-0.5, -0.3, 0.35], eye: [-0.5, 0.52, 0.55] },
      commander: { pos: [-0.55, 0.12, -0.35], eye: [-0.55, 1.08, -0.3] },
    },
  },
  gun: { name: 'M41 90 мм', caliber: '90 мм', weight: 1.6, reload: 5.5, shellSpeed: 560, pen: 240, dmg: 0.95, disp: 0.003, elevSpeed: 0.28 },
  engine: { name: 'Continental AV-1790', power: 810, weight: 2.2, fuelUse: 0.45 },
  fuel: { name: 'кормовые баки 2×200 л', cap: 400, weight: 0.4 },
  drive: { name: 'гидропривод M48', speed: 0.6, weight: 0.3 },

  models: {
    hull() {
      const P = mats('m48');
      const root = new THREE.Group();
      // lower hull between the tracks: the rounded cast nose under the glacis
      add(root, hullProfile([[-3.25, 0.5], [2.55, 0.5], [3.05, 0.68], [3.3, 0.88], [3.38, 1.06], [-3.25, 1.06], [-3.38, 0.82]], 2.3), P.main);
      // upper hull over the tracks, its walls sloped in
      add(root, prism(UPPER, 0.58, 0.9, -0.18), P.main, 0, 1.04, 0);
      for (const sx of [-1, 1]) {
        add(root, U.box, P.dark, sx * 1.55, 1.07, -0.1, 0.62, 0.05, 6.3);                            // fenders
        add(root, sizedBox(0.5, 0.36, 1.1), P.main, sx * 1.58, 1.28, -1.4);                          // fender stowage boxes
        add(root, sizedBox(0.5, 0.36, 0.8), P.main, sx * 1.58, 1.28, 0.2);
        add(root, U.cyl, P.glass, sx * 1.15, 1.42, 2.75, 0.1, 0.06, 0.1, PI / 2 - 0.3, 0, 0);       // headlights in guards
        add(root, U.box, P.dark, sx * 1.15, 1.42, 2.66, 0.3, 0.22, 0.1);
      }
      const wheels = runningGear(root, P, {
        x: 1.52, w: 0.66, wheels: [2.3, 1.42, 0.55, -0.32, -1.2, -2.08], wr: 0.34, wy: 0.38,
        idler: [2.95, 0.62, 0.3], sprocket: [-2.95, 0.7, 0.34],
      });
      returnRollers(root, P, 1.52, [2.0, 1.0, 0.0, -1.0, -2.0], 0.9, 0.08);
      add(root, U.box, P.metal, 0, 1.62, 2.2, 0.55, 0.05, 0.5);                                       // driver hatch
      for (const x of [-0.18, 0, 0.18]) add(root, U.box, P.glass, x, 1.66, 2.48, 0.12, 0.05, 0.06);   // driver periscopes
      add(root, U.box, P.grille, 0, 1.63, -2.55, 2.2, 0.03, 0.9);                                     // engine deck grilles
      add(root, U.box, P.grille, 0, 1.3, -3.36, 2.0, 0.4, 0.04);                                      // rear grille / exhaust
      const bay = engineDeck(root, P, new THREE.Vector3(0, 1.62, -1.8), 1.8, 1.3);
      bay.engineTop = 1.72;
      return hullResult(root, P, {
        wheels, wheelR: 0.34, bay, ring: { pos: new THREE.Vector3(0, 1.62, 0.35), r: 1.1 }, holeR: 1.08,
        box: new THREE.Box3(new THREE.Vector3(-1.86, 0.1, -3.55), new THREE.Vector3(1.86, 1.66, 3.4)),
        fuelAt: new THREE.Vector3(0, 1.1, -3.62),
      });
    },
    turret() {
      const P = mats('m48');
      const g = new THREE.Group();
      add(g, new THREE.CylinderGeometry(1.1, 1.14, 0.1, 30), P.dark, 0, 0.02, 0);
      add(g, prism(PLAN, 0.82, 0.74, -0.05), P.main, 0, 0.02, 0);
      add(g, sizedBox(1.7, 0.5, 0.55), P.main, 0, 0.35, -1.45);                                       // bustle
      add(g, U.box, P.dark, 0, 0.62, -1.75, 2.0, 0.06, 0.4);                                          // stowage rack
      for (const sx of [-1, 1]) {
        const bulge = new THREE.SphereGeometry(0.16, 12, 8);
        add(g, bulge, P.main, sx * 1.22, 0.58, 0.35, 0.9, 1, 1);                                     // rangefinder ends
      }
      // the commander's M1 cupola (right side = -X), the .50 rides on it
      add(g, U.cyl, P.main, -0.55, 0.95, -0.3, 0.44, 0.28, 0.44);
      add(g, U.cyl, P.glass, -0.55, 1.12, -0.3, 0.42, 0.07, 0.42);
      add(g, U.cyl, P.main, -0.55, 1.2, -0.3, 0.44, 0.1, 0.44);
      add(g, U.cyl, P.main, 0.5, 0.86, -0.35, 0.3, 0.06, 0.3);                                        // loader hatch
      add(g, U.cyl, P.metal, -0.65, 0.88, 0.5, 0.05, 0.14, 0.05);                                     // gunner periscope
      return {
        group: g, gunPos: new THREE.Vector3(0, 0.4, 1.22), sightY: 1.05, mgPos: new THREE.Vector3(-0.55, 1.28, -0.2),
        box: new THREE.Box3(new THREE.Vector3(-1.4, 0, -1.95), new THREE.Vector3(1.4, 1.25, 1.42)),
      };
    },
    gun() {
      const P = mats('m48');
      const g = new THREE.Group();
      add(g, sizedBox(0.95, 0.5, 0.3), P.main, 0, 0, 0.12);                  // mantlet
      add(g, U.cylZ, P.main, 0, 0, 0.35, 0.2, 0.2, 0.3);
      add(g, new THREE.CylinderGeometry(0.062, 0.075, 4.3, 14).rotateX(PI / 2), P.main, 0, 0, 2.6);
      add(g, U.cylZ, P.main, 0, 0, 3.2, 0.11, 0.11, 0.45);                  // bore evacuator
      add(g, U.cylZ, P.dark, 0, 0, 4.82, 0.08, 0.08, 0.14);                 // T-shaped blast deflector
      add(g, U.box, P.dark, 0, 0, 4.85, 0.38, 0.11, 0.14);
      add(g, U.cylZ, P.metal, 0.28, 0, 0.4, 0.035, 0.035, 0.35);            // coax MG
      breech(g, P, 0.36, 0.36, 0.95);
      return { group: g, muzzleLen: 4.92 };
    },
    engine: ENGINE_TYPES.v12diesel,
    fuel: (g, P) => FUEL_TYPES.boxes(g, P, { w: 0.85, h: 0.48, d: 0.34, xs: [-0.5, 0.5], straps: true }),
    driveR: 1.04,
    turretInterior: {
      gunnerStyle: 'wheels', theme: 'us',
      props: [
        { type: 'radio', at: [0, 0.3, -1.2], ry: 0, w: 0.75, h: 0.32, box2: true },
        { type: 'coax', at: [0.28, 0.4, 0.95], feed: 'left' },
        { type: 'ready', at: [0.85, 0.15, -0.3], ry: PI / 2, n: 5, cal: 0.045, len: 0.85 },
        { type: 'fan', at: [0.4, 0.66, -0.8], ry: 0.4 },
        { type: 'basket', y: -1.0, r: 0.95 },
      ], poly: scalePlan(PLAN, 0.78), h: 0.78, cupola: { x: -0.55, z: -0.3, r: 0.4, y0: 0.8, band: [1.08, 1.16], top: 1.24 } },
  },
};
