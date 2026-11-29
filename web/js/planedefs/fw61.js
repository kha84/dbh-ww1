// Focke-Wulf Fw 61 (1936): the first truly controllable helicopter - the fuselage of the Fw 44 trainer without its
// wings, two three-bladed rotors on outrigger pylons either side (turning against each other), the Bramo radial in
// the nose (its little propeller only cools it), an open cockpit. No guns.
import * as THREE from 'three';
import { PI, U, add } from '../modelkit.js';
import { fuselage, tailplane, fin, strut, propeller, radial, cross } from './kit.js';
import { rotor, wheels } from './helikit.js';

export default {
  key: 'fw61', name: 'Focke-Wulf Fw 61', year: 1936, nation: 'de', heli: true,
  palette: { main: 0xb8b6a6, under: 0xb8b6a6, dark: 0x3a3a34, accent: 0x9a2a22, engine: 0x4a4a46 },
  mass: 950, power: 160, vmax: 34, vstall: 9, roll: 1.2, fuel: 105, fuelUse: 0.03, hp: 80, liftK: 1.8,
  guns: [],
  gear: { main: [1.1, -1.32, 0.6], tail: [0, -1.32, -4.6] },
  span: 3, len: 7.3, seat: [0, 0.75, -0.2],
  boxes: [[[-0.45, -0.6, -5.0], [0.45, 0.75, 2.0]], [[-4.3, 0.6, -0.3], [4.3, 1.3, 0.6]]],

  model(P) {
    const root = new THREE.Group();
    radial(root, P, 1.85, 0.45, 7);
    fuselage(root, P.main, [{ z: 1.85, w: 0.85, h: 0.85 }, { z: 1.2, w: 0.82, h: 0.95, sq: 0.6 }, { z: -0.6, w: 0.76, h: 0.95, sq: 0.85 },
      { z: -3.0, w: 0.4, h: 0.55, sq: 0.85, y: 0.08 }, { z: -4.95, w: 0.1, h: 0.2, sq: 0.8, y: 0.2 }]);
    add(root, U.box, P.leather, 0, 0.48, -0.2, 0.5, 0.04, 0.62);
    add(root, U.box, P.black, 0, 0.485, -0.2, 0.42, 0.04, 0.52);
    add(root, U.box, P.glass, 0, 0.62, 0.2, 0.42, 0.2, 0.02, -0.4, 0, 0);
    // the outrigger pylons with the rotors
    const props = [];
    for (const sx of [-1, 1]) {
      strut(root, P.dark, [sx * 0.35, 0.4, 0.5], [sx * 3.9, 1.35, 0.15], 0.07);
      strut(root, P.dark, [sx * 0.35, 0.4, -0.3], [sx * 3.9, 1.35, 0.15], 0.07);
      strut(root, P.dark, [sx * 0.4, -0.35, 0.1], [sx * 3.9, 1.35, 0.15], 0.06);
      add(root, U.cyl, P.dark, sx * 3.9, 1.45, 0.15, 0.1, 0.3, 0.1);
      props.push(rotor(P, [sx * 3.9, 1.65, 0.15], 3.5, 3, sx, -sx * 0.08));
    }
    tailplane(root, P.main, { root: 0, span: 1.6, chord: [0.95, 0.65], le: -3.8, y: 0.75 });
    fin(root, P.main, { y0: 0.2, h: 0.9, chord: [0.9, 0.5], le: -4.1, round: true });
    cross(root, P, 0, 0.9, -4.5, 0.25, 'left');
    wheels(root, P, 1.1, -1.32, [0.6], 0.28, -0.3);
    wheels(root, P, 0, -1.32, [-4.6], 0.12, 0);
    const prop = propeller(P, { at: [0, 0, 2.2], r: 0.55, chord: 0.12, wood: true });
    root.add(prop);
    props.push(prop);
    for (const r of props.slice(0, 2)) root.add(r);
    return { root, prop: props[0], props, gear: null, bombs: [] };
  },
};
