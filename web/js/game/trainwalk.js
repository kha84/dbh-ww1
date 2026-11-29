// Walking about a train: E beside a car (a coach, a goods wagon, a flat) climbs aboard; then the player walks inside
// it in the car's own axes (state.onTrain { v, x, z }: across / along, on the floor) and is carried with the train
// wherever it goes, through the gangways from car to car; at the front of the first car E takes the driver's place
// (if the cab is free), elsewhere E gets off beside the car (on the move: a jump that hurts). From the cab Q walks
// back into the train - the train keeps going on its regulator (Train.cruise).
import * as THREE from 'three';
import { isSmall } from '../weapons.js';

const _v = new THREE.Vector3();
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export function createTrainWalk(ctx) {
  const { state, player, playerVel, camera, keys, items, msg, world, trains, BASE_FOV } = ctx;

  const walkable = v => !!v && v.def.kind === 'car' && !v.flip;
  // the floor of a car (its riders stand on it), in the car's axes
  const floorY = v => v.def.floor ?? (v.def.riders && v.def.riders[0] ? v.def.riders[0].pos[1] : 1.3);
  // the point p in the axes of car v
  function toLocal(v, p) {
    const o = v.root.position, dx = p.x - o.x, dz = p.z - o.z, c = Math.cos(v.heading), s = Math.sin(v.heading);
    return { x: dx * c - dz * s, z: dx * s + dz * c, y: p.y - o.y };
  }

  // a car beside the player that can be climbed into: { v, x, z }
  function nearCar(pos) {
    let best = null, bd = 1e9;
    for (const t of trains.list) {
      if (t.removed) continue;
      for (const v of t.vehicles) {
        if (!walkable(v)) continue;
        const l = toLocal(v, pos);
        const ex = Math.abs(l.x) - v.hw, ez = Math.abs(l.z) - v.len / 2;
        if (ex > 1.8 || ez > 0.4 || l.y < -3 || l.y > 3) continue;
        const d = Math.max(0, ex) + Math.max(0, ez);
        if (d < bd) { bd = d; best = { v, x: l.x, z: l.z }; }
      }
    }
    return best;
  }

  function board(c) {
    const v = c.v, T = v.train;
    if (Math.abs(T.speed) > 5) { msg('Поезд идёт слишком быстро — не запрыгнуть'); return false; }
    state.onTrain = { v, x: THREE.MathUtils.clamp(c.x, -(v.hw - 0.4), v.hw - 0.4), z: THREE.MathUtils.clamp(c.z, -(v.len / 2 - 0.5), v.len / 2 - 0.5), hd: v.heading };
    state.velY = 0;
    msg(`${v.def.name}: WASD — ходить по составу, E у края вагона — сойти` + (T.crewAlive ? '' : ', в голове первого вагона — E: в кабину'), '#c9b48a');
    return true;
  }

  // off the car beside it (on the side the player is nearer)
  function leave() {
    const ot = state.onTrain;
    if (!ot) return;
    const v = ot.v, T = v.train;
    const side = ot.x >= 0 ? 1 : -1;
    const p = T.local(v, side * (v.hw + 1.2), 0, ot.z, _v);
    p.y = world.groundAt(p.x, p.z);
    player.position.copy(p);
    state.onTrain = null;
    state.velY = 0;
    const sp = Math.abs(T.speed);
    if (sp > 3) { ctx.damagePlayer(6 + sp * 2.5); msg('Спрыгнули на ходу!', '#ff9a7a'); }
  }

  // E on the train: the cab from the front of the first car, else off
  function pressE() {
    const ot = state.onTrain;
    const v = ot.v, T = v.train, i = T.vehicles.indexOf(v);
    const ahead = T.vehicles[i - 1];
    if (ahead && !walkable(ahead) && ot.z > v.len / 2 - 1.5 && ctx.enterCab) {
      state.onTrain = null;
      if (ctx.enterCab({ train: T, v: T.loco, side: ot.x >= 0 ? 1 : -1 })) return;
      state.onTrain = ot;
    }
    leave();
  }

  // from the cab into the first car (the train runs on as it was set)
  function fromCab(T) {
    const car = T.vehicles.find(walkable);
    if (!car) { msg('В составе нет вагонов'); return false; }
    state.onTrain = { v: car, x: 0, z: car.len / 2 - 0.6, hd: car.heading };
    return true;
  }

  function prompt() {
    if (state.mode !== 'walk' || state.para) return null;
    const ot = state.onTrain;
    if (ot) {
      const T = ot.v.train, i = T.vehicles.indexOf(ot.v), ahead = T.vehicles[i - 1];
      if (ahead && !walkable(ahead) && ot.z > ot.v.len / 2 - 1.5) return '<b>E</b> — в кабину машиниста';
      return `${ot.v.def.name} · <b>E</b> — сойти` + (Math.abs(T.speed) > 3 ? ' (на ходу!)' : '');
    }
    if (items.hands) return null;
    const c = nearCar(player.position);
    return c ? `<b>E</b> — забраться: ${c.v.def.name}` : null;
  }

  function update(dt) {
    const ot = state.onTrain;
    let v = ot.v;
    const T = v.train;
    if (T.removed || state.mode !== 'walk') { state.onTrain = null; return; }
    // the view turns with the car
    state.yaw += wrap(v.heading - ot.hd);
    ot.hd = v.heading;
    const run = (keys.ShiftLeft || keys.ShiftRight) && !items.hands;
    let speed = (state.crouch ? 0.5 : run ? 1.9 : 1) * 2.4 * items.carrySpeed();
    let f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
    let s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    if (state.repairOpen || state.crane || state.dead) f = s = 0;
    const len = Math.hypot(f, s);
    if (len > 0) { f /= len; s /= len; }
    const wx = f * Math.sin(state.yaw) - s * Math.cos(state.yaw);
    const wz = f * Math.cos(state.yaw) + s * Math.sin(state.yaw);
    // world direction -> the car's axes
    const c = Math.cos(v.heading), sn = Math.sin(v.heading);
    ot.x += (wx * c - wz * sn) * speed * dt;
    ot.z += (wx * sn + wz * c) * speed * dt;
    ot.x = THREE.MathUtils.clamp(ot.x, -(v.hw - 0.4), v.hw - 0.4);
    // through the gangway into the next car
    const L = v.len / 2 - 0.35;
    if (Math.abs(ot.z) > L) {
      const e = ot.z > 0 ? 1 : -1, i = T.vehicles.indexOf(v), nb = T.vehicles[i - e];
      if (walkable(nb)) {
        ot.z -= e * (v.len / 2 + 0.15 + nb.len / 2);
        ot.z = THREE.MathUtils.clamp(ot.z, -(nb.len / 2 - 0.4), nb.len / 2 - 0.4);
        state.yaw += wrap(nb.heading - v.heading);
        ot.v = v = nb;
        ot.hd = v.heading;
      } else ot.z = e * L;
    }
    const p = player.position;
    T.local(v, ot.x, floorY(v), ot.z, p);
    playerVel.copy(T.velocity);
    state.onGround = true;
    state.velY = 0;
    items.refY = p.y;
    const dw = items.drawnWeapon();
    const zoom = dw && !items.hands ? (dw.W.m.scope ? 24 : isSmall(dw.w.key) ? 60 : 52) : BASE_FOV;
    const fov = BASE_FOV + (zoom - BASE_FOV) * state.aimK;
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    camera.position.set(p.x, p.y + (state.crouch ? 1.1 : 1.7), p.z);
    const dir = _v.set(Math.sin(state.yaw) * Math.cos(state.pitch), Math.sin(state.pitch), Math.cos(state.yaw) * Math.cos(state.pitch));
    camera.lookAt(camera.position.clone().add(dir));
  }

  return { nearCar, board, leave, pressE, fromCab, prompt, update };
}
