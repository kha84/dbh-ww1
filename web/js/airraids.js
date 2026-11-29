// Air raids: now and then a patrol of 1-3 enemy planes of the era (the year on the road, airfield.js pickPlaneKey)
// comes in, finds the player (or the other player) and attacks: dives on ground targets with its guns and bombs,
// fights a plane in the air; when the ammunition is spent (or after a few passes) it flies away. The planes are
// ordinary Planes (planes.js) with team 'enemy' and a pilot of this module setting their controls.
import * as THREE from 'three';
import { difficultyAt } from './loot.js';
import { pickPlaneKey } from './structures/airfield.js';

const FIRST = 140, GAP = [170, 360];        // s: the first raid, the time between raids
const _v = new THREE.Vector3(), _d = new THREE.Vector3(), _f = new THREE.Vector3();
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class AirRaids {
  // ctx: { world, planes, spawnPlane(key, x, z, heading, opts), removePlane(p), combat, guns, msg }
  constructor(ctx) {
    this.ctx = ctx;
    this.list = [];                    // [{ p, st, t, passes, target }]
    this.next = FIRST + Math.random() * 60;
    this.n = 0;
    const q = new URLSearchParams(location.search);
    this.disabled = ctx.world.opts.arena || q.get('noenemies') === '1' || q.get('noplanes') === '1';
    if (q.has('raid')) this.next = parseFloat(q.get('raid')) || 5;          // ?raid=S: the first raid after S seconds
  }

  // a raid comes in from ahead or from behind, high up, flying at the anchor
  spawnRaid(anchor) {
    const W = this.ctx.world;
    const d = difficultyAt(anchor.z);
    const r = Math.random;
    const key = pickPlaneKey(r, d);
    const n = 1 + (r() < 0.5 ? 1 : 0) + (r() < 0.2 ? 1 : 0);
    const from = r() < 0.6 ? 1 : -1;
    const z0 = anchor.z + from * (2600 + r() * 600), x0 = W.roadX(z0) + (r() - 0.5) * 800;
    const heading = Math.atan2(anchor.x - x0, anchor.z - z0);
    for (let i = 0; i < n; i++) {
      // a loose vic: the wingmen behind and to the sides
      const side = i === 0 ? 0 : i === 1 ? 1 : -1;
      const back = i === 0 ? 0 : 45;
      const x = x0 + Math.cos(heading) * side * 40 - Math.sin(heading) * back;
      const z = z0 - Math.sin(heading) * side * 40 - Math.cos(heading) * back;
      const y = Math.max(W.heightAt(x, z), W.WATER_LEVEL) + 380 + r() * 120;
      const p = this.ctx.spawnPlane(key, x, z, heading, { id: `raid${++this.n}`, air: true, team: 'enemy', pos: [x, y, z] });
      if (!p) continue;
      p.q.setFromEuler(new THREE.Euler(0, heading, 0, 'YXZ'));
      p.vel.set(Math.sin(heading), 0, Math.cos(heading)).multiplyScalar(p.def.vmax * 0.8);
      p.ctl.throttle = 0.9; p.ctl.brake = 0;
      p.root.updateMatrixWorld();
      this.list.push({ p, st: 'cruise', t: 0, passes: 0, target: null, maxPasses: 3 + Math.floor(r() * 3) });
    }
    this.ctx.msg(`Воздух! Самолёты противника: ${this.list.length ? this.list[this.list.length - 1].p.def.name : ''}`, '#ff8a6a');
  }

  // anchors: where the players are; targets: [{ pos, vel, air?, plane? }] what the raid hunts
  update(dt, anchors, targets) {
    if (this.disabled) return;
    if (!this.list.length) {
      this.next -= dt;
      if (this.next <= 0 && anchors.length) {
        this.next = GAP[0] + Math.random() * (GAP[1] - GAP[0]);
        this.spawnRaid(anchors[0]);
      }
    }
    for (const a of [...this.list]) {
      const p = a.p;
      a.t += dt;
      // gone: wrecked a while ago, or flown away far from everybody
      const far = anchors.every(an => Math.hypot(p.root.position.x - an.x, p.root.position.z - an.z) > 4500);
      if ((p.wrecked && a.t > (a.wreckT ?? (a.wreckT = a.t)) + 120) || far || !this.ctx.planes.includes(p)) {
        this.list.splice(this.list.indexOf(a), 1);
        if (this.ctx.planes.includes(p) && (far || p.wrecked)) this.ctx.removePlane(p);
        continue;
      }
      if (p.wrecked) continue;
      if (p.broken) { if (!a.toldDown) { a.toldDown = true; this.ctx.msg(`Сбит ${p.def.name}!`, '#9fe07f'); } continue; }
      this.fly(dt, a, targets);
    }
  }

  // the pilot: picks the nearest target, flies to it, attacks in passes, climbs away, comes round again
  fly(dt, a, targets) {
    const p = a.p, W = this.ctx.world, pos = p.root.position;
    const ground = Math.max(W.heightAt(pos.x, pos.z), W.WATER_LEVEL);
    const alt = pos.y - ground;
    const out = p.roundsLeft + p.shellsLeft <= 0 && p.bombs <= 0;
    if (a.st !== 'leave' && (out || a.passes >= a.maxPasses)) a.st = 'leave';
    // target: the nearest one (a plane in the air first: it is the danger)
    let tgt = null, td = Infinity;
    for (const t of targets) {
      const d = t.pos.distanceTo(pos) * (t.air ? 0.6 : 1);
      if (d < td) { td = d; tgt = t; }
    }
    a.target = tgt;
    const dir = _d;
    let throttle = 0.9;
    if (a.st === 'leave' || !tgt) {
      // away from the players, climbing
      const hd = a.leaveH ?? (a.leaveH = p.heading);
      dir.set(Math.sin(hd), alt < 400 ? 0.25 : 0, Math.cos(hd));
      throttle = 1;
    } else {
      const tp = tgt.pos;
      const hdist = Math.hypot(tp.x - pos.x, tp.z - pos.z);
      if (a.st === 'cruise') {
        // to the target at a good height; close enough - attack
        dir.set(tp.x - pos.x, 0, tp.z - pos.z).normalize();
        const wantAlt = tgt.air ? Math.max(200, tp.y - ground + 60) : 350;
        dir.y = THREE.MathUtils.clamp((wantAlt - alt) / 300, -0.25, 0.35);
        // (only with the target ahead: else it turns round to it first)
        const ahead = Math.abs(wrap(Math.atan2(tp.x - pos.x, tp.z - pos.z) - p.heading)) < 0.45;
        if (hdist < (tgt.air ? 1100 : 1500) && ahead) { a.st = 'attack'; a.t = 0; a.bombed = false; }
      } else if (a.st === 'attack') {
        // lead the target with the bullets (~800 m/s), aim a little above it on the ground
        const d = pos.distanceTo(tp);
        const tof = d / 800;
        const aim = _v.copy(tp).addScaledVector(tgt.vel || _f.set(0, 0, 0), tof);
        if (!tgt.air) aim.y += 1.2;
        dir.copy(aim).sub(pos).normalize();
        const fwd = _f.set(0, 0, 1).applyQuaternion(p.q);
        const off = Math.acos(THREE.MathUtils.clamp(fwd.dot(dir), -1, 1));
        // guns: on the target and in range
        if (d < 850 && off < 0.1 && alt > 25) p.fire(dt, this.ctx.guns, this.ctx.combat, a.owner || (a.owner = { plane: p, team: 'enemy' }));
        // bombs: let go when the fall would bring them onto the target (a dive bomber: steep and close)
        if (!tgt.air && p.bombs > 0 && !a.bombed) {
          const fall = Math.sqrt(2 * Math.max(5, alt) / 9.81);
          const ix = pos.x + p.vel.x * fall, iz = pos.z + p.vel.z * fall;
          if (Math.hypot(ix - tp.x, iz - tp.z) < 22 + alt * 0.04) {
            p.dropBomb(this.ctx.combat, a.owner || (a.owner = { plane: p, team: 'enemy' }));
            if (p.bombs <= 0 || Math.random() < 0.5) a.bombed = true;
          }
        }
        // pull out: too low, too close, or it overshot
        const minAlt = p.bombs > 0 && !tgt.air ? 110 : 55;
        const behind = fwd.x * (tp.x - pos.x) + fwd.z * (tp.z - pos.z) < 0;
        if (alt < minAlt || d < 90 || (behind && hdist > 80) || a.t > 25) { a.st = 'pull'; a.t = 0; a.passes++; }
      } else if (a.st === 'pull') {
        // climb away straight on, then turn back for another pass
        const fwd = _f.set(0, 0, 1).applyQuaternion(p.q);
        dir.set(fwd.x, 0, fwd.z).normalize();
        dir.y = alt < 300 ? 0.45 : 0.1;
        throttle = 1;
        if (a.t > 7 && (hdist > 700 || alt > 320)) a.st = 'cruise';
      }
    }
    this.steer(p, dir, alt, throttle);
  }

  // stick and throttle to fly along dir: bank into the turn, pitch for the climb angle, never into the ground
  steer(p, dir, alt, throttle) {
    const c = p.ctl;
    const v = Math.max(1, p.speed);
    const e = wrap(Math.atan2(dir.x, dir.z) - p.heading);
    const bankWant = THREE.MathUtils.clamp(e * 1.8, -1.15, 1.15);
    c.sx = THREE.MathUtils.clamp(-bankWant / 1.35, -0.9, 0.9);          // (bank > 0: the left wing up - a turn to the right)
    const gamWant = Math.asin(THREE.MathUtils.clamp(dir.y / Math.max(1e-3, dir.length()), -0.85, 0.85));
    const gam = Math.asin(THREE.MathUtils.clamp(p.vel.y / v, -1, 1));
    c.sy = THREE.MathUtils.clamp((gamWant - gam) * 2.4 + Math.abs(p.bank) * 0.45, -0.8, 1);
    // the ground comes up: wings level and pull
    if (alt + p.vel.y * 3 < 45) { c.sx = 0; c.sy = 1; throttle = 1; }
    // slow: nose down a little (no stall)
    if (v < p.def.vstall * 1.25) c.sy = Math.min(c.sy, 0.1);
    c.rud = 0;
    c.throttle = throttle;
    c.brake = 0;
  }
}
