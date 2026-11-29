// Enemy tanks: encounter spawner along the road (patrols and dug-in ambushes) + simple AI
import * as THREE from 'three';
import { hash, rng } from './noise.js';
import { Tank, sandbagMesh } from './tanks.js';
import { HULLS, RARE_TANKS, AA_TANKS, TANK_YEAR } from './parts.js';
import { makeWeapon } from './weapons.js';
import { pickTarget } from './infantry.js';
import { difficultyAt, yearAt, zOfYear, pickTankKey, pickApcKey, pickCarKey, pickMotoKey, soldierKit, lootRoll } from './loot.js';
import { buildCaponier, caponierFit } from './structures/caponier.js';

export { buildCaponier };

const _aa = new THREE.Vector3();
const ENC_LEN = 450;          // road stretch per potential encounter
const dbg = new URLSearchParams(location.search);

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// ------------------------------------------------------------------ AI brain
export class TankAI {
  constructor(tank, mode, world, opts) {
    this.tank = tank;
    this.mode = mode;                  // 'patrol' | 'ambush' | 'hunt' (duel: seeks the player out)
    this.world = world;
    this.z0 = opts.z0; this.z1 = opts.z1;
    this.dir = opts.dir || 1;
    this.lane = opts.lane || 2.5;
    this.watchZ = opts.watchZ;
    this.leash = opts.leash || 0;      // hunt: goes after targets only this close (0 = anywhere)
    this.alert = false;
    this.lastSeen = -1e9;
    this.lastPos = new THREE.Vector3();
    this.losT = 0;
    this.los = false;
    this.fireDelay = 0;
    this.err = new THREE.Vector3();
    this.shots = 0;
    this.idle = 0;
    this.stuck = 0;
    this.reverse = 0;
    this.scan = Math.random() * 10;
    this.mgBurst = 0;
    this.mgPause = 1 + Math.random();
    this.newError(200);
  }

  // a self-propelled AA gun: a plane in reach - stop, lead it and fire bursts (returns false: nothing to fire at)
  antiAir(dt, air, combat) {
    const t = this.tank, p = t.root.position;
    let best = null, bd = 1900;
    for (const a of air) {
      const d = a.pos.distanceTo(p);
      if (d < bd) { bd = d; best = a; }
    }
    if (!best) return false;
    const c = t.controls;
    c.throttle = 0; c.steer = 0; c.brake = 1;
    // lead: where the plane will be when the shells get there (two passes)
    let tof = bd / t.def.shellSpeed;
    const aim = _aa.copy(best.pos).addScaledVector(best.vel, tof);
    tof = aim.distanceTo(p) / t.def.shellSpeed;
    aim.copy(best.pos).addScaledVector(best.vel, tof * 1.05);
    this.burst = (this.burst ?? 0) - dt;
    if (this.burst < -1.6) {
      this.burst = 1.2 + Math.random() * 1.2;                              // fire 1-2 s, pause ~1.5 s
      // each burst laid a little off: the error grows with the range
      const e = bd * 0.02;
      this.aaErr = new THREE.Vector3((Math.random() - 0.5) * 2 * e, (Math.random() - 0.5) * e, (Math.random() - 0.5) * 2 * e);
    }
    if (this.aaErr) aim.add(this.aaErr);
    t.aimPoint = aim.clone();
    t.mgTarget = null;
    if (this.burst > 0 && bd < 1700 && t.canFire && (t.aimError ?? 1) < 0.03) combat.fireFrom(t);
    return true;
  }

  newError(dist) {
    const e = Math.max(0.6, dist * 0.028 * Math.max(0.3, 1 - this.shots * 0.2));
    this.err.set((Math.random() - 0.5) * 2 * e, (Math.random() - 0.5) * e, (Math.random() - 0.5) * 2 * e);
  }

  driveTo(x, z, frac) {
    const t = this.tank;
    const p = t.root.position;
    const want = Math.atan2(x - p.x, z - p.z);
    const diff = wrap(want - t.heading);
    t.controls.steer = THREE.MathUtils.clamp(diff * 2.5, -1, 1);
    const target = frac * t.maxSpeedEff * (Math.abs(diff) > 1.0 ? 0.2 : 1);
    t.controls.throttle = t.speed < target ? 1 : 0;
    t.controls.brake = t.speed > target + 1 ? 1 : 0;
  }

  update(dt, now, target, combat, guns, air = null) {
    const t = this.tank;
    const c = t.controls;
    if (!t.crew || t.wrecked) { t.aimPoint = null; t.mgTarget = null; return; }
    if (t.def.aa && air && air.length && this.antiAir(dt, air, combat)) return;
    c.throttle = 0; c.steer = 0; c.brake = 0;
    const p = t.root.position;

    // ---- perception
    let dist = Infinity;
    if (target) {
      dist = p.distanceTo(target.pos);
      const range = target.isTank ? (this.mode === 'ambush' ? 280 : 330) : 90;
      this.losT -= dt;
      if (this.losT <= 0) {
        this.losT = 0.4 + Math.random() * 0.2;
        const eye = t.turret.localToWorld(new THREE.Vector3(0, 1.2, 0));
        const tp = target.pos.clone(); tp.y += target.isTank ? 1.6 : 1.2;
        this.los = dist < range && this.world.lineOfSight(eye, tp, 5);
      }
      const recentlyHit = now - t.lastHitT < 6;
      if (this.los || (recentlyHit && dist < 600)) {
        if (!this.alert) this.fireDelay = 2 + Math.random() * 2;
        this.alert = true;
        this.lastSeen = now;
        this.lastPos.copy(target.pos);
      }
    }
    if (this.alert && now - this.lastSeen > 12) { this.alert = false; this.shots = 0; }

    // ---- engaged
    if (this.alert && target) {
      const tof = dist / t.def.shellSpeed;
      const aim = target.pos.clone().addScaledVector(target.vel, tof * 0.9);
      aim.y += target.isTank ? 1.3 : 0.9;
      aim.add(this.err);
      t.aimPoint = this.los ? aim : this.lastPos.clone().setY(this.lastPos.y + 1.5);

      if (this.mode === 'hunt') {
        // duel: fire from where it stands, now and then shift position sideways, close in when too far
        this.shiftT = (this.shiftT ?? 6 + Math.random() * 6) - dt;
        if (this.shiftT <= 0) {
          this.shiftT = 7 + Math.random() * 8;
          const a = Math.atan2(target.pos.x - p.x, target.pos.z - p.z) + (Math.random() < 0.5 ? 1.2 : -1.2);
          this.shiftTo = new THREE.Vector3(p.x + Math.sin(a) * 25, 0, p.z + Math.cos(a) * 25);
        }
        if (!this.los || dist > 260) this.driveTo(this.lastPos.x, this.lastPos.z, 0.7);
        else if (this.shiftTo && Math.hypot(this.shiftTo.x - p.x, this.shiftTo.z - p.z) > 4) this.driveTo(this.shiftTo.x, this.shiftTo.z, 0.45);
        else {
          this.shiftTo = null;
          const hullNeedsTurn = t.def.turretArc &&
            Math.abs(wrap(Math.atan2(target.pos.x - p.x, target.pos.z - p.z) - t.heading)) > t.def.turretArc * 0.8;
          if (hullNeedsTurn) this.driveTo(target.pos.x, target.pos.z, 0.02); else c.brake = 1;
        }
      }
      if (t.apc) {
        // personnel carrier: stops to put its infantry out, then keeps its distance from tanks and supports the
        // infantry with the machine gun against men on foot
        if (t.troops.length && (dist < 260 || now - t.lastHitT < 5)) {
          c.brake = 1;
          if (Math.abs(t.speed) < 1.2) this.wantDismount = true;
        } else if (target.isTank && dist < 200) {
          const ax = p.x - (target.pos.x - p.x), az = p.z - (target.pos.z - p.z);
          this.driveTo(ax, az, 0.6);
        } else if (!this.los || dist > (target.isTank ? 320 : 150)) this.driveTo(this.lastPos.x, this.lastPos.z, 0.5);
        else c.brake = 1;
      } else if (this.mode === 'patrol') {
        const hullNeedsTurn = t.def.turretArc &&
          Math.abs(wrap(Math.atan2(target.pos.x - p.x, target.pos.z - p.z) - t.heading)) > t.def.turretArc * 0.8;
        if (!this.los || dist > 200) this.driveTo(this.lastPos.x, this.lastPos.z, 0.55);
        else if (hullNeedsTurn) this.driveTo(target.pos.x, target.pos.z, 0.02);
        else c.brake = 1;
      }

      // machine gun against a man on foot
      t.mgTarget = null;
      if ((!target.isTank || (t.apc && dist < 260)) && t.mg && t.mgAmmo > 0 && this.los && dist < 320 && guns) {
        t.mgTarget = target.pos.clone().setY(target.pos.y + 0.9).addScaledVector(this.err, 0.4);
        if (this.mgPause > 0) this.mgPause -= dt;
        else if ((t.mgAimErr ?? 1) < 0.06) {
          for (let k = 0; k < 3 && this.mgPause <= 0; k++) {
            const sh = t.fireMG(1 + dist / 160);
            if (!sh) break;
            guns.fire(sh.origin, sh.dir, sh.W, { tank: t }, sh.origin, Math.random() < 0.5);
            if (--this.mgBurst <= 0) { this.mgBurst = 4 + Math.floor(Math.random() * 9); this.mgPause = 0.7 + Math.random() * 1.6; }
          }
        }
      }

      this.fireDelay -= dt;
      const gunOk = target.isTank || dist < 90 || !t.mg;
      if (gunOk && this.los && this.fireDelay <= 0 && t.canFire && (t.aimError ?? 1) < 0.012) {
        if (combat.fireFrom(t)) {
          this.shots++;
          this.newError(dist);
          this.fireDelay = 0.5 + Math.random() * 1.5;
        }
      }
      this.handleStuck(dt);
      return;
    }

    // ---- idle behaviour
    t.mgTarget = null;
    this.scan += dt;
    if (this.mode === 'hunt') {
      // knows roughly where the enemy is: advance towards it (a leashed crew only when it is close)
      if (target && (!this.leash || dist < this.leash)) {
        this.driveTo(target.pos.x + Math.sin(this.scan * 0.05) * 40 * Math.min(1, dist / 150), target.pos.z, 0.55);
        t.aimPoint = target.pos.clone().setY(target.pos.y + 1.5);
      } else {
        c.brake = 1;
        t.aimPoint = p.clone().add(new THREE.Vector3(Math.sin(this.scan * 0.3) * 40, 2, Math.cos(this.scan * 0.3) * 40));
        return;
      }
      this.handleStuck(dt);
      return;
    }
    if (this.mode === 'ambush') {
      const wz = this.watchZ + Math.sin(this.scan * 0.15) * 60;
      t.aimPoint = new THREE.Vector3(this.world.roadX(wz), this.world.roadH(wz) + 2, wz);
      return;
    }
    // patrol: wander along the road between z0 and z1, sometimes pausing
    if (this.idle > 0) {
      this.idle -= dt;
      c.brake = 1;
      t.aimPoint = p.clone().add(new THREE.Vector3(Math.sin(this.scan * 0.3) * 40, 2, Math.cos(this.scan * 0.3) * 40));
      return;
    }
    if (p.z > this.z1) this.dir = -1;
    if (p.z < this.z0) this.dir = 1;
    if (Math.random() < dt / 40) this.idle = 4 + Math.random() * 8;
    if (Math.random() < dt / 90) this.dir *= -1;
    const az = p.z + this.dir * 25;
    const ax = this.world.roadX(az) + this.lane * this.dir;
    this.driveTo(ax, az, 0.45);
    t.aimPoint = new THREE.Vector3(ax, this.world.roadH(az) + 2.5, p.z + this.dir * 80);
    this.handleStuck(dt);
  }

  handleStuck(dt) {
    const t = this.tank;
    if (this.reverse > 0) {
      this.reverse -= dt;
      t.controls.throttle = -1;
      t.controls.steer = 0.6;
      return;
    }
    if (t.controls.throttle > 0 && Math.abs(t.speed) < 0.3 && t.maxSpeedEff > 0) {
      this.stuck += dt;
      if (this.stuck > 3) { this.stuck = 0; this.reverse = 2; }
    } else this.stuck = 0;
  }
}

// ------------------------------------------------------------------ director
export class EnemyDirector {
  constructor(world, scene, seed, infantry) {
    this.world = world;
    this.scene = scene;
    this.seed = seed;
    this.infantry = infantry;
    this.guns = null;
    this.spawned = new Set();
    this.ais = [];
    this.caponiers = [];
    this.walls = [];                // sandbag walls of the infantry posts (their bags are pickups)
    this.items = null;              // set by the game
    /** @type {(...a: any[]) => void} */
    this.onLoot = () => {};         // (id, type, x, z, data): loot lying on the ground
    this.disabled = dbg.get('notanks') === '1' || dbg.get('noenemies') === '1';
    // rare machines (KV-6, Maus, Sturmtiger): each has its stretch of road some way past its year; one of them is
    // always there (chosen by the seed), the others only now and then. encounter index -> tank type
    this.rare = new Map();
    const g = Math.floor(hash(seed, 5, 505) * RARE_TANKS.length);
    RARE_TANKS.forEach((k, i) => {
      if (i !== g && hash(seed, i, 506) > 0.45) return;
      let j = Math.floor((zOfYear(TANK_YEAR[k]) + 300 + hash(seed, i, 507) * 1500) / ENC_LEN);
      while (this.rare.has(j)) j++;
      this.rare.set(j, k);
    });
    this.noInfantry = dbg.get('noinfantry') === '1' || dbg.get('noenemies') === '1';
  }

  // tank type by how far down the road we are
  pickType(r, z) { return pickTankKey(r, difficultyAt(z)); }

  // loot stowed inside a tank (captured / knocked out ones can be emptied)
  stowLoot(cargo, r, d, n) {
    let kits = 0;
    for (const it of lootRoll(r, d, n)) {
      if (it.type === 'weapon') { if (cargo.weapons.length < 5) cargo.weapons.push(makeWeapon(it.key, it.mag)); }
      else if (it.type === 'ammo') cargo.ammo[it.cal] = (cargo.ammo[it.cal] || 0) + it.n;
      else if (it.type === 'grenade') cargo.grenades[it.key] = (cargo.grenades[it.key] || 0) + it.n;
      else kits++;
    }
    return kits;
  }

  makeTank(key, pos, heading, r, opts = {}) {
    const t = new Tank(this.scene, key, pos, heading, {
      team: 'enemy', crew: true, kits: r() < 0.55 ? 1 + (r() < 0.3 ? 1 : 0) : 0,
      torches: Math.random() < 0.2 ? 1 : 0, plates: Math.random() < 0.3 ? 1 : 0, cans: Math.random() < 0.3 ? [20] : [],
      bags: r() < 0.25 ? 1 + Math.floor(r() * 4) : 0, ...opts,
    });
    t.loot.repair_kit += this.stowLoot(t.cargo, r, difficultyAt(pos.z), r() < 0.5 ? 1 : 2);
    return t;
  }

  squad(x, z, n, r, d, heading, o = {}) {
    if (this.noInfantry || !this.infantry) return [];
    const kits = [];
    for (let i = 0; i < n; i++) kits.push(soldierKit(r, d));
    return this.infantry.spawnSquad(x, z, kits, heading, r, o);
  }

  // roadside post: a sandbag wall with a squad behind it and a couple of spare bags. Every bag of the wall is
  // a pickup (it can be carried off to a tank); the wall is an obstacle (cover) that shrinks as bags are taken.
  spawnPost(j, zc, r, d) {
    const z = zc + (r() - 0.5) * 260;
    if (this.world.settlementNear(this.world.roadX(z), z, 40)) return;
    const side = r() < 0.5 ? -1 : 1;
    const hd = this.world.roadHeading(z);
    const sx = Math.cos(hd), sz = -Math.sin(hd);
    const off = side * (9 + r() * 6);
    const x = this.world.roadX(z) + sx * off, zz = z + sz * off;
    if (this.world.heightAt(x, zz) < this.world.WATER_LEVEL + 0.8) return;
    const face = side > 0 ? hd - Math.PI / 2 : hd + Math.PI / 2;      // facing the road
    const wall = { id: `p${j}`, cols: [], z: zz, x };
    const spots = [];
    for (let i = -2; i <= 2; i++) {
      const px = x - sx * side * 1.2 + Math.sin(hd) * i * 0.75, pz = zz - sz * side * 1.2 + Math.cos(hd) * i * 0.75;
      const gy = this.world.heightAt(px, pz);
      const col = { x: px, z: pz, gy, ids: [], obstacle: null };
      for (let k = 0; k < 2; k++) {
        const id = `${wall.id}:w${i + 2}${k}`;
        col.ids.push(id);
        this.onLoot(id, 'sandbag', px, pz, { place: { y: gy + k * 0.33, rot: hd + (k ? 0.3 : 0) }, wall, col });
      }
      col.obstacle = this.world.addObstacle({ x: px, z: pz, hx: 0.36, hz: 0.28, rot: hd, y0: gy - 0.5, y1: gy + 0.7, wall: true });
      wall.cols.push(col);
      spots.push({ x: px + sx * side * 0.9, z: pz + sz * side * 0.9, dir: face });   // behind the wall, looking at the road
    }
    this.walls.push(wall);
    this.squad(x + sx * side * 1.5, zz + sz * side * 1.5, 3 + Math.floor(r() * 3 + d * 2), r, d, face,
      { spots, guardDir: face, patrol: [{ x: x + Math.sin(hd) * 8, z: zz + Math.cos(hd) * 8 }, { x: x - Math.sin(hd) * 8, z: zz - Math.cos(hd) * 8 }] });
    const nb = 1 + (r() < 0.5 ? 1 : 0);
    for (let i = 0; i < nb; i++) this.onLoot(`p${j}:${i}`, 'sandbag', x + sx * side * 2.5 + i * 1.2, zz + sz * side * 2.5);
    if (r() < 0.5) this.onLoot(`p${j}:a`, 'ammo', x + sx * side * 2.2 - 1.5, zz + sz * side * 2.2, lootRoll(r, d, 1).find(l => l.type === 'ammo') || null);
  }

  // a bag of a post wall was picked up: the one above it drops down, the wall gets lower / opens up
  bagTaken(p) {
    const col = p.data && p.data.col;
    if (!col) return;
    col.ids = col.ids.filter(id => id !== p.id);
    const rest = col.ids.map(id => this.items && this.items.pickups.get(id)).filter(Boolean);
    rest.forEach((q, k) => { q.mesh.position.y = col.gy + k * 0.33; q.data.place.y = q.mesh.position.y; });
    if (!rest.length) { this.world.removeObstacle(col.obstacle); col.obstacle = null; }
    else col.obstacle.y1 = col.gy + 0.35 * rest.length;
  }

  // knocked-out vehicles by the road: partly broken, some burnt out; they hold loot
  spawnWreck(j, zc, r, d, created) {
    const z = zc + (r() - 0.5) * 300;
    if (this.world.settlementNear(this.world.roadX(z), z, 30)) return;
    const side = r() < 0.5 ? -1 : 1;
    const hd = this.world.roadHeading(z);
    const n = r() < 0.3 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const zz = z + i * 14;
      const off = side * (7 + r() * 14);
      const x = this.world.roadX(zz) + Math.cos(hd) * off, z2 = zz - Math.sin(hd) * off;
      if (this.world.heightAt(x, z2) < this.world.WATER_LEVEL + 0.6) continue;
      const key = this.pickType(r, zz);
      const heading = hd + (r() - 0.5) * 1.4 + (r() < 0.4 ? Math.PI : 0);
      const burnt = r() < 0.35;
      const t = new Tank(this.scene, key, new THREE.Vector3(x, 0, z2), heading, {
        team: 'neutral', crew: false, kits: r() < 0.4 ? 1 : 0, fuelFrac: r() * 0.35,
        mg: r() < 0.65 ? undefined : null, mgAmmo: Math.floor(r() * 250), ammo: Math.floor(HULLS[key].ammoMax * r() * 0.5),
        plates: r() < 0.25 ? 1 : 0, torches: r() < 0.12 ? 1 : 0,
        cans: Math.random() < 0.25 ? [Math.round(5 + Math.random() * 15)] : [],
      });
      t.derelict = true;
      // battle damage
      t.hp.engine = r() < 0.45 ? 0 : 15 + r() * 55;
      t.hp.transmission = r() < 0.35 ? 0 : 25 + r() * 60;
      t.hp.hull = 20 + r() * 55;
      if (t.parts.gun) t.hp.gun = r() < 0.25 ? 0 : 35 + r() * 65;
      if (t.parts.drive) t.hp.turret = 30 + r() * 70;
      if (t.parts.fuel) t.hp.fuel = 30 + r() * 70;
      t.hp.ammo = 30 + r() * 70;
      if (r() < 0.2) t.setPart('engine', null);
      else if (r() < 0.15 && t.parts.gun) t.setPart('gun', null);
      const b = t.vis.hullBox;
      const nm = 2 + Math.floor(r() * 4);
      for (let k = 0; k < nm; k++) {
        const sx = r() < 0.5 ? -1 : 1;
        const lp = new THREE.Vector3(sx * b.max.x, b.min.y + (b.max.y - b.min.y) * (0.35 + r() * 0.5), b.min.z + (b.max.z - b.min.z) * r());
        const dir = new THREE.Vector3(-sx, 0, 0).applyQuaternion(t.root.quaternion);
        t.addMark(t.root.localToWorld(lp), dir, r() < 0.7 ? 'hole' : 'dent');
      }
      t.turretYaw = (r() - 0.5) * 2;
      if (burnt) {
        t.makeWreck();
        lootRoll(r, d, 2 + Math.floor(r() * 3)).forEach((it, k) => {
          const a = r() * Math.PI * 2, rr = 4 + r() * 3;
          this.onLoot(`w${j}:${i}:${k}`, it.type, x + Math.sin(a) * rr, z2 + Math.cos(a) * rr, it);
        });
      } else {
        t.loot.repair_kit += this.stowLoot(t.cargo, r, d, 2 + Math.floor(r() * 3));
      }
      if (r() < 0.4) this.onLoot(`w${j}:${i}:c`, 'canister', x + Math.cos(hd) * side * 4, z2 - Math.sin(hd) * side * 4, { fuel: 20 });
      created.push(t);
    }
    // sometimes the wreck is watched
    if (r() < 0.35) this.squad(this.world.roadX(z) + Math.cos(hd) * side * 22, z - Math.sin(hd) * side * 22, 2 + Math.floor(r() * 2), r, d, hd);
  }

  // personnel carrier of the era, full of infantry (they dismount when the enemy is met)
  spawnApc(zc, r, d, created, i = 0) {
    const z = zc + (r() - 0.5) * 200 + i * 22;
    const dir = r() < 0.5 ? 1 : -1;
    const x = this.world.roadX(z) + 2.5 * dir;
    if (this.world.settlementNear(x, z, 30)) return null;
    const key = pickApcKey(r, d);
    const seats = (HULLS[key].troops || []).length;
    const troops = [];
    if (!this.noInfantry) for (let k = 0; k < Math.min(seats, 3 + Math.floor(r() * 4 + d * 2)); k++) troops.push(soldierKit(r, d));
    const heading = dir > 0 ? this.world.roadHeading(z) : this.world.roadHeading(z) + Math.PI;
    const t = this.makeTank(key, new THREE.Vector3(x, 0, z), heading, r, { troops, bags: 0 });
    this.ais.push(new TankAI(t, 'patrol', this.world, { z0: zc - 280, z1: zc + 280, dir, lane: 2.5 }));
    created.push(t);
    return t;
  }

  // a motorcycle patrol (one to three machines riding together along the road) or a staff car (sometimes with a
  // motorcycle escort): the men on them get off and fight when the enemy is met
  spawnRiders(zc, r, d, created, car) {
    const z0 = zc + (r() - 0.5) * 220;
    const dir = r() < 0.5 ? 1 : -1;
    if (this.world.settlementNear(this.world.roadX(z0), z0, 30)) return;
    const n = car ? 1 + (r() < 0.35 ? 1 : 0) : 1 + Math.floor(r() * (2 + d * 1.5));
    for (let i = 0; i < n; i++) {
      const key = car && i === 0 ? pickCarKey(r, d) : pickMotoKey(r, d);
      const z = z0 - dir * i * 9;
      const x = this.world.roadX(z) + 2.2 * dir;
      const seats = (HULLS[key].troops || []).length;
      const troops = [];
      if (!this.noInfantry) for (let k = 0; k < seats; k++) if (k === 0 || r() < 0.7) troops.push(soldierKit(r, d));
      const heading = dir > 0 ? this.world.roadHeading(z) : this.world.roadHeading(z) + Math.PI;
      const t = this.makeTank(key, new THREE.Vector3(x, 0, z), heading, r, { troops, bags: 0, plates: 0, fuelFrac: 0.4 + r() * 0.5 });
      this.ais.push(new TankAI(t, 'patrol', this.world, { z0: zc - 380, z1: zc + 380, dir, lane: 2.2 }));
      created.push(t);
    }
  }

  // a car / motorcycle knocked out by the road (shot up or burnt out): something left in it
  spawnCarWreck(j, zc, r, d, created) {
    const z = zc + (r() - 0.5) * 300;
    if (this.world.settlementNear(this.world.roadX(z), z, 30)) return;
    const side = r() < 0.5 ? -1 : 1;
    const hd = this.world.roadHeading(z);
    const off = side * (6 + r() * 10);
    const x = this.world.roadX(z) + Math.cos(hd) * off, z2 = z - Math.sin(hd) * off;
    if (this.world.heightAt(x, z2) < this.world.WATER_LEVEL + 0.6) return;
    const key = r() < 0.6 ? pickCarKey(r, d) : pickMotoKey(r, d);
    const t = new Tank(this.scene, key, new THREE.Vector3(x, 0, z2), hd + (r() - 0.5) * 2.5, {
      team: 'neutral', crew: false, fuelFrac: r() * 0.4, mgAmmo: Math.floor(r() * 200), kits: r() < 0.3 ? 1 : 0,
    });
    t.derelict = true;
    t.hp.engine = r() < 0.4 ? 0 : 20 + r() * 60;
    t.hp.hull = 15 + r() * 50;
    if (r() < 0.4) {
      t.makeWreck();
      lootRoll(r, d, 1 + Math.floor(r() * 2)).forEach((it, k) => {
        const a = r() * Math.PI * 2;
        this.onLoot(`cw${j}:${k}`, it.type, x + Math.sin(a) * 3, z2 + Math.cos(a) * 3, it);
      });
    } else t.loot.repair_kit += this.stowLoot(t.cargo, r, d, 1 + Math.floor(r() * 2));
    created.push(t);
  }

  // a rare tank patrolling its stretch of the road with a bigger crew of loot inside
  spawnRare(key, j, zc, created) {
    const r = rng(Math.floor(hash(this.seed, j, 508) * 4294967296));
    const z = zc + (r() - 0.5) * 150;
    const dir = r() < 0.5 ? 1 : -1;
    const pos = new THREE.Vector3(this.world.roadX(z) + 2.5 * dir, 0, z);
    const t = this.makeTank(key, pos, dir > 0 ? this.world.roadHeading(z) : this.world.roadHeading(z) + Math.PI, r, { kits: 2, plates: 2 });
    t.rare = true;
    t.loot.repair_kit += this.stowLoot(t.cargo, r, difficultyAt(z), 3);
    this.ais.push(new TankAI(t, 'patrol', this.world, { z0: zc - 300, z1: zc + 300, dir, lane: 2.5 }));
    created.push(t);
  }

  // the infantry climbs out of the back of a personnel carrier and joins the fight
  dismount(t) {
    const kits = t.troops;
    t.troops = [];
    if (!kits.length || !this.infantry) return [];
    const b = t.vis.hullBox;
    const back = new THREE.Vector3(0, 0, b.min.z - 2).applyAxisAngle(new THREE.Vector3(0, 1, 0), t.heading).add(t.root.position);
    const sq = this.infantry.spawnSquad(back.x, back.z, kits, t.heading + Math.PI, Math.random);
    for (const s of sq) { s.alertReq = true; s.state = 'combat'; }
    return sq;
  }

  // spawn encounters ahead/around the player; returns newly created tanks
  update(playerPos, tanks) {
    const created = [];
    if (this.disabled) return created;
    const j0 = Math.floor(playerPos.z / ENC_LEN);
    for (let j = j0 - 1; j <= j0 + 2; j++) {
      if (j < 1 || this.spawned.has(j)) continue;
      const zc = (j + 0.5) * ENC_LEN;
      if (Math.abs(zc - playerPos.z) > 650) continue;
      this.spawned.add(j);
      const r = rng(Math.floor(hash(this.seed, j, 77) * 4294967296));
      const difficulty = Math.min(1, j / 25);
      const d = difficultyAt(zc);
      // independent of the tank encounter: knocked-out vehicles and infantry posts
      const r2 = rng(Math.floor(hash(this.seed, j, 313) * 4294967296));
      if (r2() < 0.4) this.spawnWreck(j, zc, r2, d, created);
      if (r2() < 0.28 + d * 0.25) this.spawnPost(j, zc, r2, d);
      // cars and motorcycles: patrols, staff cars, wrecks (their own numbers: the rest stays as it was)
      const r3 = rng(Math.floor(hash(this.seed, j, 919) * 4294967296));
      const x3 = r3();
      if (x3 < 0.26) this.spawnRiders(zc, r3, d, created, false);
      else if (x3 < 0.38) this.spawnRiders(zc, r3, d, created, true);
      if (r3() < 0.14) this.spawnCarWreck(j, zc, r3, d, created);
      // a rare machine on its stretch: alone on the road, patrolling it (its own numbers: the rest stays as it was)
      if (this.rare.has(j)) this.spawnRare(this.rare.get(j), j, zc, created);
      const roll = r();
      if (roll < 0.42 - difficulty * 0.12) {                    // quiet stretch, now and then a lone carrier with infantry
        if (r() < 0.3) this.spawnApc(zc, r, d, created);
        continue;
      }
      if (roll < 0.74) {
        // a self-propelled AA gun with the column (when there is one by this year)
        const ra = rng(Math.floor(hash(this.seed, j, 611) * 4294967296));
        const aaKeys = AA_TANKS.filter(k => TANK_YEAR[k] <= yearAt(zc));
        if (aaKeys.length && ra() < 0.35) {
          const key = aaKeys[aaKeys.length - 1 - (aaKeys.length > 1 && ra() < 0.3 ? 1 : 0)];
          const z = zc + (ra() - 0.5) * 160, dir = ra() < 0.5 ? 1 : -1;
          const t = this.makeTank(key, new THREE.Vector3(this.world.roadX(z) - 2.5 * dir, 0, z),
            dir > 0 ? this.world.roadHeading(z) : this.world.roadHeading(z) + Math.PI, ra);
          this.ais.push(new TankAI(t, 'patrol', this.world, { z0: zc - 250, z1: zc + 250, dir, lane: -2.5 }));
          created.push(t);
        }
        // patrol
        const n = r() < 0.25 + difficulty * 0.3 ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const z = zc + (r() - 0.5) * 200 + i * 20;
          const dir = r() < 0.5 ? 1 : -1;
          const lane = 2.5;
          const x = this.world.roadX(z) + lane * dir + i * 6;
          const pos = new THREE.Vector3(x, 0, z);
          const t = this.makeTank(this.pickType(r, z), pos, dir > 0 ? this.world.roadHeading(z) : this.world.roadHeading(z) + Math.PI, r);
          this.ais.push(new TankAI(t, 'patrol', this.world, { z0: zc - 280, z1: zc + 280, dir, lane }));
          created.push(t);
        }
        if (r() < 0.45) this.squad(this.world.roadX(zc) + (r() < 0.5 ? -12 : 12), zc + (r() - 0.5) * 100, 2 + Math.floor(r() * 3), r, d, 0);
        // a personnel carrier with infantry riding along with the tanks
        if (r() < 0.5 + d * 0.15) this.spawnApc(zc, r, d, created, n);
      } else {
        // ambush in caponiers facing the road
        const n = r() < 0.3 + difficulty * 0.3 ? 2 : 1;
        const side = r() < 0.5 ? -1 : 1;
        for (let i = 0; i < n; i++) {
          const z = zc + (r() - 0.5) * 120 + i * 45;
          if (this.world.settlementNear(this.world.roadX(z), z, 40)) continue;
          const off = side * (38 + r() * 25);
          const rx = this.world.roadX(z);
          const x = rx + off;
          if (this.world.heightAt(x, z) < this.world.WATER_LEVEL + 1) continue;
          const watchZ = z - 70;
          const heading = Math.atan2(this.world.roadX(watchZ) - x, watchZ - z);
          const t = this.makeTank(this.pickType(r, z), new THREE.Vector3(x, 0, z), heading, r, { sink: 1.1 });
          // dug in as deep as lets its gun clear the parapet
          const fit = caponierFit(t);
          t.sink = fit.sink;
          const cap = buildCaponier(this.world, x, z, heading, { h: fit.h });
          t.caponier = cap;
          this.caponiers.push(cap);
          this.ais.push(new TankAI(t, 'ambush', this.world, { watchZ }));
          created.push(t);
          if (r() < 0.4) this.squad(x - Math.sin(heading) * 7, z - Math.cos(heading) * 7, 2, r, d, heading);
        }
      }
    }
    return created;
  }

  // targets: the player (and the other player in network play)
  think(dt, now, targets, combat, air = null) {
    for (const ai of this.ais) {
      ai.update(dt, now, pickTarget(ai, targets, now), combat, this.guns, air);
      if (ai.wantDismount) { ai.wantDismount = false; this.dismount(ai.tank); }
    }
  }

  // remove scenery far behind / ahead
  prune(anchor) {
    this.walls = this.walls.filter(w => {
      if (Math.abs(w.z - anchor.z) < 1600) return true;
      for (const c of w.cols) {
        if (c.obstacle) this.world.removeObstacle(c.obstacle);
        for (const id of c.ids) if (this.items) this.items.remove(id, false);
      }
      return false;
    });
  }

  // forget AI for tanks that were removed / captured
  release(tank) {
    this.ais = this.ais.filter(a => a.tank !== tank);
    if (tank.caponier && !tank.root.parent) { tank.caponier.dispose(); tank.caponier = null; }
  }

  isEnemyActive(tank) { return this.ais.some(a => a.tank === tank && a.alert); }
}
