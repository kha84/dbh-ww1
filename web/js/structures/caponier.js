// Caponier: the pit of an ambush tank dug in by the road - earth berms (front parapet, two sides) that are obstacles;
// the tank sinks into the ground only inside it (Tank.sinkAt). The parapet is as high as the dug-in tank lets it be
// (its gun clears the top: `h`), shells knock the berms down (obstacle.hit), a berm shot flat is no cover any more.
import * as THREE from 'three';

const earthMat = new THREE.MeshStandardMaterial({ color: 0x6d5a3c, roughness: 1 });
const bermGeo = (() => {
  // trapezoid cross-section (x across, y up) extruded along z, 1 m long, centred
  const s = new THREE.Shape();
  s.moveTo(-1.6, -1); s.lineTo(1.6, -1); s.lineTo(0.5, 1); s.lineTo(-0.5, 1); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
  g.translate(0, 0, -0.5);
  g.computeVertexNormals();
  return g;
})();

const FLAT = 0.35;          // a berm knocked down to this height is a low heap of earth, no obstacle

// the dug-in depth and the parapet height for a tank: the hull hides, the gun at level clears the parapet
export function caponierFit(tank) {
  tank.root.updateMatrixWorld(true);
  const gy = tank.root.worldToLocal(tank.gun.getWorldPosition(new THREE.Vector3())).y;
  const hullTop = tank.vis.hullBox.max.y;
  const sink = THREE.MathUtils.clamp(hullTop * 0.5, 0.4, 1.2);
  return { sink, h: THREE.MathUtils.clamp(gy - sink - 0.3, 0.7, 2.2) };
}

// opts: h = parapet height (sides 0.86 of it), heights = the berms' current heights (a saved, shot-up caponier)
export function buildCaponier(world, x, z, heading, opts = {}) {
  const group = new THREE.Group();
  const obstacles = [];
  const berms = [];
  const H = opts.h ?? 2.2;
  const c = Math.cos(heading), s = Math.sin(heading);
  const place = (lx, lz, len, rotLocal, h0) => {
    const wx = x + lx * c + lz * s, wz = z - lx * s + lz * c;
    const gy = world.heightAt(wx, wz);
    const m = new THREE.Mesh(bermGeo, earthMat);
    m.rotation.y = heading + rotLocal;
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    const along = Math.abs(Math.sin(rotLocal)) > 0.5;
    const b = { mesh: m, gy, len, h0, h: h0, ob: null, hp: 0 };
    const ob = {
      x: wx, z: wz, rot: heading, hx: along ? len / 2 : 1.2, hz: along ? 1.2 : len / 2, y0: gy - 1, y1: gy + h0 - 0.3,
      // a shell bursting in the berm throws earth off it: lower, and flat after a few hits
      hit: (_p, _d, sh) => {
        const k = sh && sh.dmg ? sh.dmg : 0.5;
        setH(b, b.h - (0.25 + 0.5 * Math.min(k, 2)) * (sh && sh.bomb ? 3 : 1));
      },
    };
    b.ob = ob;
    berms.push(b);
    setH(b, h0);
  };
  const setH = (b, h) => {
    b.h = Math.max(0.15, Math.min(b.h0, h));
    const m = b.mesh;
    m.position.set(b.ob.x, b.gy + b.h / 2 - 0.2, b.ob.z);
    // a shot-down berm spreads wider at its foot
    m.scale.set(1 + (1 - b.h / b.h0) * 0.35, b.h / 2, b.len);
    b.ob.y1 = b.gy + b.h - 0.3;
    const on = b.h > FLAT;
    if (on && !obstacles.includes(b.ob)) { obstacles.push(world.addObstacle(b.ob)); }
    else if (!on && obstacles.includes(b.ob)) { world.removeObstacle(b.ob); obstacles.splice(obstacles.indexOf(b.ob), 1); }
  };
  place(0, 5.2, 8.5, Math.PI / 2, H);           // front parapet
  place(3.9, 0.6, 8, 0, H * 0.86);              // left
  place(-3.9, 0.6, 8, 0, H * 0.86);             // right
  if (opts.heights) opts.heights.forEach((h, i) => berms[i] && setH(berms[i], h));
  world.scene.add(group);
  return {
    group, obstacles, berms, x, z, heading, h: H,    // pit centre: the tank is dug in only while inside it
    heights() { return berms.map(b => +b.h.toFixed(2)); },
    setHeights(hs) { if (hs) hs.forEach((h, i) => berms[i] && Math.abs(berms[i].h - h) > 0.01 && setH(berms[i], h)); },
    dispose() {
      world.scene.remove(group);
      for (const o of obstacles) world.removeObstacle(o);
      obstacles.length = 0;
    },
  };
}
