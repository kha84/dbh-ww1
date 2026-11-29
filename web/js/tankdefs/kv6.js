// КВ-6 «Бегемот» (1941): the legend of a Leningrad monster built from two stretched КВ hulls - the main КВ-1
// turret with the 76 mm Ф-32, two 45 mm turrets (front and rear) and a machine-gun turret beside the driver, all on
// one very long hull on eight road wheels a side. A rare machine of the road (`rare`). The small turrets are hull
// auxiliaries (hull `aux`, like the Т-35's).
import * as THREE from 'three';
import { PI, U, mats, add, hullProfile, sizedBox, runningGear, returnRollers, engineDeck, hullResult, breech, barrel, prism, scalePlan, keep, bake, ENGINE_TYPES, FUEL_TYPES } from '../modelkit.js';
import { mgTurret } from './t28.js';

// the welded КВ-1 turret: flat sides, sloped front and rear
const PLAN = [[0.55, 1.05], [0.98, 0.7], [1.0, -0.6], [0.85, -1.05], [-0.85, -1.05], [-1.0, -0.6], [-0.98, 0.7], [-0.55, 1.05]];
const DECK = 1.62;
const PLATFORM = 1.95;          // raised platform of the main turret

// 45 mm turret on a low collar
function smallGunTurret(P) {
  const g = keep(new THREE.Group());
  add(g, new THREE.CylinderGeometry(0.62, 0.64, 0.06, 20), P.dark, 0, 0.03, 0);
  add(g, prism([[0.35, 0.55], [0.6, 0.25], [0.6, -0.45], [-0.6, -0.45], [-0.6, 0.25], [-0.35, 0.55]], 0.52, 0.86), P.main, 0, 0.04, 0);
  add(g, U.cyl, P.dark, -0.2, 0.6, -0.15, 0.2, 0.04, 0.2);
  add(g, U.box, P.main, 0, 0.3, 0.6, 0.42, 0.3, 0.14);
  barrel(g, P.main, 0.65, 1.5, 0.042, 0.035, 0.3);
  bake(g);
  g.userData.markHost = true;
  return g;
}

export default {
  key: 'kv6', name: 'КВ-6 «Бегемот»', year: 1941, rare: true,
  palette: { main: 0x4f5c35, dark: 0x3a4427, engine: 0x585e4c },
  mg: 'dt',
  hull: {
    name: 'КВ-6 «Бегемот»', weight: 74, speedCap: 7.5, eff: 0.95, turn: 0.45, radius: 5.4, ammoMax: 140,
    armor: { front: 75, side: 75, rear: 60, top: 30 },
    modules: [
      { id: 'engine', u: [-0.6, 0.6], v: [0.15, 0.8], w: [-0.9, -0.55] },
      { id: 'engine', u: [-0.6, 0.6], v: [0.15, 0.8], w: [-0.2, 0.1] },
      { id: 'transmission', u: [-0.7, 0.7], v: [0.1, 0.5], w: [-1.0, -0.9] },
      { id: 'ammo', u: [-0.9, -0.35], v: [0.15, 0.6], w: [0.2, 0.6] },
      { id: 'ammo', u: [0.35, 0.9], v: [0.15, 0.6], w: [-0.5, -0.2] },
    ],
    crew: [
      { u: [-0.3, 0.3], v: [0.1, 0.9], w: [0.65, 0.92] },
      { u: [-0.9, 0.9], v: [0.3, 1.0], w: [0.3, 0.65] },
      { u: [-0.9, 0.9], v: [0.3, 1.0], w: [-0.55, -0.25] },
    ],
    seats: { driver: { pos: [0, 0.62, 4.55], eye: [0, 1.36, 4.9] } },
    interior: {
      theme: 'soviet', seatStyle: 'pan', controls: 'levers', ammoStyle: 'horizontal', ammoCal: 0.04, dials: 6,
      x: 1.05, floor: 0.55, roof: 1.58, z: [-1.5, 5.2],
      slits: [{ x: [-0.25, 0.25], y: [1.3, 1.42] }],
      walk: [{ x: [-0.9, 0.9], z: [-1.3, 4.0] }, { x: [-0.3, 0.3], z: [4.0, 4.6] }],
      ammo: { x: [-1.0, -0.55], z: [1.0, 3.0] },
      props: [
        { type: 'rack', style: 'horizontal', x: [0.55, 1.0], z: [-1.3, 0.2], y0: 0.57, h: 0.42, cal: 0.04, rows: 2 },
        { type: 'rack', style: 'drums', x: [1.02, 1.02], z: [2.0, 3.8], y0: 1.2 },
        { type: 'fuelcell', box: [-1.0, 0.55, -1.45, -0.6, 1.3, -0.4] },
        { type: 'radio', at: [0.95, 1.15, 3.2], ry: -PI / 2, w: 0.5, h: 0.3, box2: true },
        { type: 'battery', at: [0.3, 0.67, -1.35] },
        { type: 'extinguisher', at: [1.0, 1.05, 0.5], back: 0.07 },
        { type: 'extinguisher', at: [-1.0, 1.05, 4.0], back: -0.07 },
        { type: 'shaft', z: [-1.5, 0.0], x: 0.0, w: 0.28, h: 0.2 },
        { type: 'lamp', at: [0, 1.52, 1.5] },
      ],
    },
  },
  turret: {
    name: 'Башня КВ-1 (КВ-6)', weight: 7, elevMin: -0.09, elevMax: 0.4,
    armor: { front: 90, side: 75, rear: 75, top: 30 },
    modules: [
      { id: 'turret', u: [-0.6, 0.6], v: [0.0, 0.25], w: [-0.5, 0.5] },
      { id: 'gun', u: [-0.3, 0.3], v: [0.25, 0.8], w: [-0.1, 0.95] },
      { id: 'ammo', u: [-0.8, 0.8], v: [0.15, 0.6], w: [-1.0, -0.6] },
    ],
    crew: [{ u: [-0.85, 0.85], v: [0.0, 0.85], w: [-0.6, 0.4] }],
    seats: {
      gunner: { pos: [0.4, -0.3, 0.3], eye: [0.4, 0.5, 0.55] },
      commander: { pos: [-0.4, -0.25, -0.2], eye: [-0.4, 0.68, 0.0] },
    },
  },
  gun: { name: 'Ф-32', caliber: '76 мм', weight: 1.0, reload: 6, shellSpeed: 612, pen: 75, dmg: 1.0, disp: 0.004, elevSpeed: 0.24 },
  engine: { name: '2×В-2К', power: 1200, weight: 2.0, fuelUse: 0.6 },
  fuel: { name: 'кормовые баки 2×300 л', cap: 600, weight: 0.6 },
  drive: { name: 'поворотный механизм КВ-1', speed: 0.42, weight: 0.3 },

  models: {
    hull() {
      const P = mats('kv6');
      const root = new THREE.Group();
      add(root, hullProfile([[-5.3, 0.48], [4.65, 0.48], [5.2, 0.95], [5.15, 1.15], [4.45, DECK], [-5.2, DECK], [-5.4, 1.2]], 1.95), P.main);
      add(root, sizedBox(3.05, 0.5, 9.8), P.main, 0, DECK - 0.25, -0.3);                             // hull over the tracks
      add(root, sizedBox(2.0, PLATFORM - DECK, 2.0), P.main, 0, (DECK + PLATFORM) / 2, 0.9);         // main turret platform
      add(root, U.box, P.metal, 0, DECK - 0.05, -0.3, 3.08, 0.04, 0.06);                             // the weld seam of the two hulls
      add(root, U.box, P.dark, 0, 1.45, 5.0, 0.55, 0.12, 0.2, -0.8, 0, 0);                            // driver's visor
      add(root, U.box, P.glass, 0, 1.47, 5.08, 0.3, 0.04, 0.02, -0.8, 0, 0);
      for (const sx of [-1, 1]) {
        add(root, U.box, P.dark, sx * 1.45, 1.12, -0.3, 0.5, 0.05, 10.4);                            // fenders
        for (const z of [3.6, 1.0, -1.6, -4.0]) add(root, U.box, P.dark, sx * 1.45, 1.26, z, 0.4, 0.22, 0.8);   // bins
      }
      const wheels = runningGear(root, P, {
        x: 1.38, w: 0.62, wheels: [3.9, 2.9, 1.9, 0.9, -0.6, -1.6, -2.6, -3.6, -4.5], wr: 0.36, wy: 0.4,
        idler: [4.95, 0.66, 0.3], sprocket: [-5.05, 0.72, 0.36],
      });
      returnRollers(root, P, 1.38, [3.4, 1.4, -0.6, -2.6, -4.2], 0.95, 0.08);
      add(root, U.box, P.grille, 0, DECK + 0.01, -4.3, 1.6, 0.02, 0.6);
      add(root, U.box, P.grille, 0, DECK + 0.01, -1.6, 1.6, 0.02, 0.6);
      for (const sx of [-1, 1]) add(root, U.cylZ, P.rust, sx * 0.7, 1.38, -5.35, 0.1, 0.1, 0.3);    // exhausts
      const bay = engineDeck(root, P, new THREE.Vector3(0, DECK, -3.6), 1.5, 1.5);
      bay.engineTop = DECK + 0.08;
      // auxiliary turrets (+X = left): 45 mm in front of the main turret and at the rear, a machine gun beside
      // the driver
      const aux = [];
      const put = (g, x, z, arc, box) => {
        g.position.set(x, DECK, z);
        root.add(g);
        aux.push({ group: g, arc, speed: 1.0, box });
      };
      const gunBox = new THREE.Box3(new THREE.Vector3(-0.62, 0, -0.5), new THREE.Vector3(0.62, 0.58, 0.62));
      const mgBox = new THREE.Box3(new THREE.Vector3(-0.38, 0, -0.38), new THREE.Vector3(0.38, 0.6, 0.4));
      put(smallGunTurret(P), 0, 3.15, [-2.4, 2.4], gunBox);
      put(mgTurret(P), 0.75, 4.2, [-0.5, 2.6], mgBox);
      put(smallGunTurret(P), 0, -2.2, [0.6, 5.68], gunBox);
      return hullResult(root, P, {
        wheels, wheelR: 0.36, bay, ring: { pos: new THREE.Vector3(0, PLATFORM, 0.9), r: 0.92 }, holeR: 0.9,
        box: new THREE.Box3(new THREE.Vector3(-1.72, 0.1, -5.45), new THREE.Vector3(1.72, DECK + 0.08, 5.25)),
        fuelAt: new THREE.Vector3(0, 1.25, -5.75),
        extra: { aux, mgAt: new THREE.Vector3(0.5, 0.02, -0.3) },
      });
    },
    turret() {
      const P = mats('kv6');
      const g = new THREE.Group();
      add(g, new THREE.CylinderGeometry(0.92, 0.95, 0.08, 28), P.dark, 0, 0.02, 0);
      add(g, prism(PLAN, 0.78, 0.86), P.main, 0, 0.02, 0);
      add(g, U.cyl, P.dark, -0.35, 0.82, -0.3, 0.3, 0.05, 0.3);                                     // hatch
      add(g, U.cyl, P.dark, 0.4, 0.86, 0.2, 0.08, 0.12, 0.08);                                      // periscope
      add(g, U.sph, P.dark, 0, 0.4, -1.08, 0.09, 0.09, 0.09);                                       // rear MG ball
      for (const sx of [-1, 1]) add(g, U.box, P.metal, sx * 0.98, 0.5, -0.3, 0.05, 0.05, 0.7);
      return {
        group: g, gunPos: new THREE.Vector3(0, 0.4, 1.05), sightY: 0.95, mgPos: new THREE.Vector3(-0.35, 0.82, -0.3),
        box: new THREE.Box3(new THREE.Vector3(-1.0, 0, -1.08), new THREE.Vector3(1.0, 0.82, 1.06)),
      };
    },
    gun() {
      const P = mats('kv6');
      const g = new THREE.Group();
      add(g, sizedBox(0.75, 0.5, 0.2), P.main, 0, 0, 0.06);
      add(g, U.cylZ, P.main, 0, 0, 0.3, 0.16, 0.16, 0.35);
      barrel(g, P.main, 0.45, 2.55, 0.06, 0.05);
      add(g, U.cylZ, P.metal, 0.22, 0.02, 0.2, 0.025, 0.025, 0.2);
      breech(g, P, 0.32, 0.32, 0.75);
      return { group: g, muzzleLen: 3.0 };
    },
    engine: ENGINE_TYPES.v12diesel,
    fuel: (g, P) => FUEL_TYPES.boxes(g, P, { xs: [-0.6, 0.6], w: 1.05, h: 0.55, d: 0.4, straps: true }),
    driveR: 0.85,
    turretInterior: {
      gunnerStyle: 'wheels',
      props: [
        { type: 'radio', at: [0.1, 0.32, -0.95], ry: 0, w: 0.6, h: 0.3, lead: 0.25 },
        { type: 'ready', at: [-0.75, 0.2, -0.2], ry: -PI / 2, n: 6, cal: 0.04, len: 0.6 },
        { type: 'coax', at: [0.22, 0.4, 0.9], feed: 'left' },
        { type: 'sidemg', at: [0, 0.4, -0.95], ry: PI },
      ], poly: scalePlan(PLAN, 0.88), h: 0.74 },
  },
};
