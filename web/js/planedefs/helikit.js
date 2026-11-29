// Shared pieces of the early helicopters: rotors (a propeller laid flat on its mast: the spin group turns about the
// vertical), the tail rotor, skid / wheel gear
import * as THREE from 'three';
import { PI, U, add } from '../modelkit.js';
import { propeller, wheel, strut } from './kit.js';

// a main rotor at `at` (the hub), radius r, n blades; dir: the way it turns (+1 / -1); tilt: the mast leans
// outwards across (rad, intermeshing / side-by-side rotors)
export function rotor(P, at, r, n = 3, dir = 1, tilt = 0) {
  const g = propeller(P, { at, r, chord: 0.22, blades: n, wood: true });
  g.rotation.set(-PI / 2, tilt, 0);
  g.userData.dir = dir;
  // the blades are long thin boards (the propeller builder twists them like a prop: flatten them a little)
  g.userData.blades.scale.set(1, 1, 0.5);
  // the blur disc of a big rotor: a little darker than a propeller's, with the tip path ring
  const disc = g.userData.disc;
  disc.material = disc.material.clone();
  disc.material.opacity = 0.3;
  const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.96, r, 40), new THREE.MeshBasicMaterial({ color: 0x1a1814, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }));
  disc.add(ring);
  return g;
}
// a tail rotor on the side of the boom at `at`, turning about the X axis
export function tailRotor(P, at, r) {
  const g = propeller(P, { at, r, chord: 0.12, blades: 2, wood: true });
  g.rotation.set(0, PI / 2, 0);
  g.userData.dir = 1;
  return g;
}
// a mast from the cabin roof up to a hub
export function mast(g, P, x, y0, y1, z, r = 0.06) {
  add(g, U.cyl, P.metal, x, (y0 + y1) / 2, z, r, y1 - y0, r);
  add(g, U.cyl, P.dark, x, y1 - 0.05, z, r * 2.2, 0.12, r * 2.2);
}
// fixed wheels on struts: pairs at x ±w, wheel bottoms at y, along z
export function wheels(g, P, w, y, zs, r = 0.25, top = 0) {
  for (const z of zs) {
    for (const sx of (w > 0.01 ? [-1, 1] : [0])) {
      wheel(g, P, sx * w, y + r, z, r, 0.12);
      strut(g, P.dark, [sx * w, y + r, z], [sx * w * 0.4, top, z], 0.05);
    }
  }
}
