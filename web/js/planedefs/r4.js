// Sikorsky R-4 «Hoverfly» (1942): the first helicopter in mass production (VS-300's heir) - a fabric-covered cabin
// for two side by side with a glazed nose, one three-bladed main rotor, the tail rotor on a long boom, fixed
// wheels. It flew the first helicopter rescues of the war; no guns.
import * as THREE from 'three';
import { PI, U, add } from '../modelkit.js';
import { fuselage, strut, roundel } from './kit.js';
import { rotor, tailRotor, wheels, mast } from './helikit.js';

export default {
  key: 'r4', name: 'Sikorsky R-4 «Hoverfly»', year: 1942, nation: 'us', heli: true,
  palette: { main: 0x5f6340, under: 0x5f6340, dark: 0x2e3022, accent: 0x5f6340, engine: 0x4a4a46 },
  mass: 1150, power: 185, vmax: 33, vstall: 8, roll: 1.2, fuel: 115, fuelUse: 0.035, hp: 85, liftK: 1.8,
  guns: [],
  gear: { main: [1.0, -1.3, 0.2], tail: [0, -1.3, -4.6] },
  span: 3, len: 10.3, seat: [0.35, 0.6, 1.0],
  boxes: [[[-0.75, -0.8, -1.4], [0.75, 1.0, 1.8]], [[-0.25, 0.0, -6.6], [0.25, 0.7, -1.4]]],

  model(P) {
    const root = new THREE.Group();
    fuselage(root, P.main, [{ z: 1.85, w: 0.6, h: 0.6, y: -0.05 }, { z: 1.4, w: 1.35, h: 1.5, sq: 0.6 }, { z: 0.0, w: 1.4, h: 1.65, sq: 0.8, y: 0.05 },
      { z: -1.3, w: 1.1, h: 1.2, sq: 0.8, y: 0.15 }, { z: -1.9, w: 0.35, h: 0.4, y: 0.35 }, { z: -6.4, w: 0.16, h: 0.2, y: 0.45 }]);
    // the glazed nose
    add(root, U.box, P.glass, 0, 0.25, 1.45, 1.2, 0.9, 0.04, -0.35, 0, 0);
    for (const sx of [-1, 1]) add(root, U.box, P.glass, sx * 0.7, 0.3, 0.9, 0.04, 0.75, 0.9);
    add(root, U.box, P.leather, 0, -0.1, 0.85, 1.0, 0.08, 0.45);
    mast(root, P, 0, 0.85, 1.75, 0.0);
    const main = rotor(P, [0, 1.85, 0.0], 5.75, 3, 1);
    const tail = tailRotor(P, [0.2, 0.75, -6.25], 0.62);
    root.add(main);
    root.add(tail);
    // the tail skid / the end of the boom
    strut(root, P.dark, [0, 0.4, -6.0], [0, -0.1, -6.2], 0.04);
    roundel(root, [[P.blue, 1], [P.white, 0.55]], 0.72, 0.1, -0.3, 0.32, 'left');
    roundel(root, [[P.blue, 1], [P.white, 0.55]], -0.72, 0.1, -0.3, 0.32, 'right');
    wheels(root, P, 1.0, -1.3, [0.2], 0.3, -0.6);
    wheels(root, P, 0, -1.3, [-4.6], 0.15, 0.35);
    return { root, prop: main, props: [main, tail], gear: null, bombs: [] };
  },
};
