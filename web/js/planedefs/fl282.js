// Flettner Fl 282 «Kolibri» (1941): the first helicopter built in series - two intermeshing two-bladed rotors on
// masts leaning apart over the open cockpit, the Bramo radial behind the pilot, a tail boom with a fin, fixed
// tricycle wheels. Used by the German navy for spotting; no guns.
import * as THREE from 'three';
import { PI, U, add } from '../modelkit.js';
import { fuselage, tailplane, fin, strut, radial, cross } from './kit.js';
import { rotor, wheels, mast } from './helikit.js';

export default {
  key: 'fl282', name: 'Flettner Fl 282 «Kolibri»', year: 1941, nation: 'de', heli: true,
  palette: { main: 0x5a6a4a, under: 0x9fb2c0, dark: 0x2e3328, accent: 0x5a6a4a, engine: 0x4a4a46 },
  mass: 1000, power: 160, vmax: 42, vstall: 9, roll: 1.4, fuel: 105, fuelUse: 0.03, hp: 85, liftK: 1.8,
  guns: [],
  gear: { main: [0.9, -1.18, 1.3], tail: [0, -1.18, -0.6] },          // (level on its wheels: the nose wheel as the 'main')
  span: 3, len: 6.6, seat: [0, 0.55, 1.0],
  boxes: [[[-0.6, -0.7, -4.6], [0.6, 1.1, 1.9]]],

  model(P) {
    const root = new THREE.Group();
    // the cockpit in front, open, with a curved screen; the engine bay behind, the boom to the tail
    fuselage(root, P.main, [{ z: 1.9, w: 0.5, h: 0.6, y: -0.1 }, { z: 1.4, w: 0.95, h: 1.05, sq: 0.5 }, { z: 0.0, w: 1.1, h: 1.35, sq: 0.7, y: 0.1 },
      { z: -1.2, w: 0.9, h: 1.0, sq: 0.7, y: 0.15 }, { z: -2.2, w: 0.3, h: 0.32, y: 0.3 }, { z: -4.5, w: 0.18, h: 0.2, y: 0.35 }]);
    add(root, U.box, P.black, 0, 0.42, 1.0, 0.6, 0.04, 0.7);
    add(root, U.box, P.leather, 0, 0.1, 0.9, 0.45, 0.06, 0.45);
    add(root, U.box, P.glass, 0, 0.62, 1.45, 0.6, 0.35, 0.02, -0.3, 0, 0);
    radial(root, P, -0.5, 0.48, 7);
    // the two masts leaning apart, the rotors meshing above
    const props = [];
    for (const sx of [-1, 1]) {
      mast(root, P, sx * 0.25, 0.7, 1.75, 0.05);
      strut(root, P.dark, [sx * 0.5, 0.75, 0.4], [sx * 0.25, 1.55, 0.05], 0.04);
      props.push(rotor(P, [sx * 0.28, 1.85, 0.05], 5.95, 2, sx, sx * 0.21));
    }
    for (const r of props) root.add(r);
    tailplane(root, P.main, { root: 0, span: 1.3, chord: [0.7, 0.5], le: -3.9, y: 0.4 });
    fin(root, P.main, { y0: 0.4, h: 0.9, chord: [0.75, 0.45], le: -4.0 });
    fin(root, P.main, { y0: -0.4, h: 0.8, chord: [0.6, 0.45], le: -4.05 });
    cross(root, P, 0.12, 0.3, -1.0, 0.25, 'left');
    cross(root, P, -0.12, 0.3, -1.0, 0.25, 'right');
    wheels(root, P, 0.9, -1.18, [-0.6], 0.26, -0.3);
    wheels(root, P, 0, -1.18, [1.3], 0.2, -0.4);
    return { root, prop: props[0], props, gear: null, bombs: [] };
  },
};
