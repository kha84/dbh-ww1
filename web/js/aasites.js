// Stationary AA guns of the enemy: batteries beside the road (some stretches) and two guns at every airfield. A gun
// on a pedestal in a ring of sandbags, its gunner (a soldier riding the mount: Soldier.ride = { aa }) lays it on the
// player's plane with a lead and fires bursts: the type by the year on the road - a twin Maxim (bullets), the 37 mm
// 61-K or the twin 23 mm ЗУ-23-2 (proximity-fused `flak` shells, combat.js). A shell into the gun (or the ring)
// knocks it out, a dead gunner silences it.
import * as THREE from 'three';
import { hash, rng } from './noise.js';
import { yearAt, difficultyAt, soldierKit } from './loot.js';
import { WEAPONS } from './weapons.js';

const ENC_LEN = 450;
const BUILD_R = 900, DROP_R = 1300;
const TYPES = {
  mg:   { name: 'Зенитная установка «Максим»', range: 900, slew: 1.6, rpm: 1100, cal: 'mg', barrels: 2, len: 1.1, r: 0.04 },
  c37:  { name: '37-мм зенитная пушка 61-К', range: 2200, slew: 0.9, rpm: 160, speed: 880, dmg: 0.42, pen: 45, barrels: 1, len: 2.6, r: 0.055 },
  zu23: { name: 'Зенитная установка ЗУ-23-2', range: 2000, slew: 1.3, rpm: 800, speed: 970, dmg: 0.26, pen: 35, barrels: 2, len: 2.0, r: 0.04 },
};
const typeFor = y => y < 1932 ? 'mg' : y < 1957 ? 'c37' : 'zu23';

const MATS = {
  bag: new THREE.MeshStandardMaterial({ color: 0x9a8a62, roughness: 1 }),
  gun: new THREE.MeshStandardMaterial({ color: 0x4d5534, roughness: 0.7, metalness: 0.3 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x2c2f26, roughness: 0.6, metalness: 0.5 }),
  dead: new THREE.MeshStandardMaterial({ color: 0x1c1b19, roughness: 0.9 }),
};
const G = {
  bag: new THREE.BoxGeometry(0.9, 0.38, 0.5),
  ped: new THREE.CylinderGeometry(0.28, 0.42, 0.8, 12),
  box: new THREE.BoxGeometry(1, 1, 1),
  tube: new THREE.CylinderGeometry(1, 1, 1, 10).rotateX(Math.PI / 2),
};
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

export class AASites {
  constructor(world, scene, seed, infantry) {
    this.world = world;
    this.scene = scene;
    this.seed = seed;
    this.infantry = infantry;
    this.sites = new Map();          // id -> site
    this.dead = new Set();           // ids of guns knocked out (not set up again)
    this.combat = null;              // set by the game
    this.guns = null;
    this.disabled = world.opts.arena || new URLSearchParams(location.search).get('noenemies') === '1';
    this.owner = { team: 'enemy', aa: true };
    this.passive = false;            // network guest: the guns stand there (the host's fire), no crew, no shooting
    /** @type {((site: any) => void) | null} */
    this.onKnockedOut = null;        // the game tells the player
  }

  // where the guns stand around z: [{ id, x, z, ry }]
  plansNear(z) {
    const res = [];
    const j0 = Math.floor((z - BUILD_R) / ENC_LEN), j1 = Math.floor((z + BUILD_R) / ENC_LEN);
    for (let j = Math.max(3, j0); j <= j1; j++) {
      if (hash(this.seed, j, 717) > 0.14) continue;                     // a roadside battery on some stretches
      const r = rng(Math.floor(hash(this.seed, j, 718) * 4294967296));
      const zc = (j + 0.5) * ENC_LEN + (r() - 0.5) * 200;
      const side = r() < 0.5 ? -1 : 1, off = side * (45 + r() * 35);
      const n = r() < 0.5 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const zz = zc + i * 22;
        const x = this.world.roadX(zz) + off + i * side * 4;
        if (this.world.settlementNear(x, zz, 25) || this.world.heightAt(x, zz) < this.world.WATER_LEVEL + 0.8) continue;
        res.push({ id: `r${j}:${i}`, x, z: zz, ry: r() * 6.28 });
      }
    }
    // airfields: a gun beyond each end of the runway
    for (const a of this.world.airfieldsNear(z, BUILD_R)) {
      const dx = a.bx - a.ax, dz = a.bz - a.az, L = Math.hypot(dx, dz);
      const ux = dx / L, uz = dz / L;
      res.push({ id: `a${a.plan.k}:0`, x: a.ax - ux * 35 + uz * 30, z: a.az - uz * 35 - ux * 30, ry: 0 });
      res.push({ id: `a${a.plan.k}:1`, x: a.bx + ux * 35 - uz * 30, z: a.bz + uz * 35 + ux * 30, ry: 0 });
    }
    return res;
  }

  build(pl) {
    const y = this.world.heightAt(pl.x, pl.z);
    const year = yearAt(pl.z), type = typeFor(year), T = TYPES[type];
    const group = new THREE.Group();
    group.position.set(pl.x, y, pl.z);
    // the ring of sandbags (a gap at the back)
    for (let i = 0; i < 11; i++) {
      const a = i / 12 * Math.PI * 2;
      for (let k = 0; k < 2; k++) {
        const m = new THREE.Mesh(G.bag, MATS.bag);
        m.position.set(Math.sin(a) * 2.3, 0.19 + k * 0.36, Math.cos(a) * 2.3);
        m.rotation.y = a + Math.PI / 2 + (k ? 0.15 : 0);
        m.castShadow = true;
        group.add(m);
      }
    }
    const ped = new THREE.Mesh(G.ped, MATS.gun);
    ped.position.y = 0.4;
    group.add(ped);
    const mount = new THREE.Group();                 // turns (yaw)
    mount.position.y = 0.85;
    group.add(mount);
    const plat = new THREE.Mesh(G.box, MATS.gun);
    plat.scale.set(1.2, 0.12, 1.2);
    mount.add(plat);
    const seat = new THREE.Mesh(G.box, MATS.dark);
    seat.scale.set(0.35, 0.06, 0.3);
    seat.position.set(-0.55, 0.35, -0.45);
    mount.add(seat);
    const cradle = new THREE.Group();                // elevates (pitch: rotation.x negative = up)
    cradle.position.set(0, 0.55, 0.1);
    mount.add(cradle);
    const body = new THREE.Mesh(G.box, MATS.gun);
    body.scale.set(0.5 + T.barrels * 0.15, 0.4, 1.0);
    cradle.add(body);
    if (type !== 'mg') {
      const shield = new THREE.Mesh(G.box, MATS.gun);
      shield.scale.set(1.3, 0.7, 0.04);
      shield.position.set(0, 0.15, 0.55);
      cradle.add(shield);
    }
    const muzzles = [];
    for (let b = 0; b < T.barrels; b++) {
      const x = T.barrels > 1 ? (b ? 0.18 : -0.18) : 0;
      const tube = new THREE.Mesh(G.tube, MATS.dark);
      tube.scale.set(T.r, T.r, T.len);
      tube.position.set(x, 0.05, 0.4 + T.len / 2);
      cradle.add(tube);
      muzzles.push(new THREE.Vector3(x, 0.05, 0.4 + T.len));
      if (type === 'c37') {
        const clip = new THREE.Mesh(G.box, MATS.dark);
        clip.scale.set(0.12, 0.35, 0.3);
        clip.position.set(0, 0.35, 0.1);
        cradle.add(clip);
      }
    }
    this.scene.add(group);
    const site = { id: pl.id, type, T, group, mount, cradle, muzzles, x: pl.x, z: pl.z, y, yaw: pl.ry, pitch: 0.4,
                   hp: 100, alive: true, crew: null, cool: 0, burst: 0, mi: 0, obstacle: null };
    // the gun and its ring stop shells (and men); a hit knocks it out
    site.obstacle = this.world.addObstacle({
      x: pl.x, z: pl.z, rot: 0, hx: 0.7, hz: 0.7, y0: y, y1: y + 1.9,
      hit: (_p, _d, s) => this.damage(site, (s && s.dmg ? s.dmg : 0.5) * 90),
    });
    // the gunner
    if (this.infantry && !this.disabled && !this.passive && !this.dead.has(pl.id)) {
      const s = this.infantry.spawnRider(this.seatPos(site, new THREE.Vector3()), { ...soldierKit(Math.random, difficultyAt(pl.z), true), heading: pl.ry });
      if (s) { s.ride = { aa: site }; s.rideStance = 'crouch'; site.crew = s; }
    }
    if (this.dead.has(pl.id)) this.knockOut(site, true);
    this.sites.set(pl.id, site);
    this.applyPose(site);
    return site;
  }

  seatPos(site, out) {
    return out.set(-0.55, 0.85, -0.6).applyAxisAngle(_w.set(0, 1, 0), site.yaw).add(_v.set(site.x, site.y, site.z));
  }
  applyPose(site) {
    site.mount.rotation.y = site.yaw;
    site.cradle.rotation.x = -site.pitch;
  }

  damage(site, dmg) {
    if (!site.alive) return;
    site.hp -= dmg;
    if (site.hp <= 0) this.knockOut(site);
  }
  // knocked out: the barrels droop, black; the gunner dies with it
  knockOut(site, quiet = false) {
    site.alive = false;
    this.dead.add(site.id);
    site.pitch = -0.25;
    site.yaw += 0.4;
    this.applyPose(site);
    site.cradle.traverse(o => { if (o.isMesh) o.material = MATS.dead; });
    if (site.crew && site.crew.alive) site.crew.hit(500, null, null);
    if (this.onKnockedOut && !quiet) this.onKnockedOut(site);
  }

  dispose(site) {
    this.scene.remove(site.group);
    this.world.removeObstacle(site.obstacle);
    if (site.crew) site.crew.ride = null;          // the infantry prunes him when the player is far
    this.sites.delete(site.id);
  }

  // anchor: the player (the other player's anchor too); air: [{ pos, vel }] the planes to fire at
  update(dt, anchors, air) {
    if (this.disabled) return;
    const a0 = anchors[0];
    const want = new Map();
    for (const a of anchors) for (const pl of this.plansNear(a.z)) if (Math.hypot(pl.x - a.x, pl.z - a.z) < BUILD_R) want.set(pl.id, pl);
    for (const [id, pl] of want) if (!this.sites.has(id)) this.build(pl);
    for (const site of [...this.sites.values()]) {
      const far = anchors.every(a => Math.hypot(site.x - a.x, site.z - a.z) > DROP_R);
      if (far) { this.dispose(site); continue; }
      // the gunner stays on his seat; dead - the gun is silent
      if (site.crew) {
        if (site.crew.ride) { this.seatPos(site, site.crew.pos); site.crew.guardDir = site.yaw; }
        if (!site.crew.alive) site.crewDead = true;
      }
      if (this.passive || !site.alive || !site.crew || site.crewDead) continue;
      this.aim(dt, site, air, a0);
    }
  }

  aim(dt, site, air, a0) {
    const T = site.T;
    const muzzleY = site.y + 1.4;
    let best = null, bd = T.range;
    for (const a of air) {
      const d = Math.hypot(a.pos.x - site.x, a.pos.y - muzzleY, a.pos.z - site.z);
      if (d < bd) { bd = d; best = a; }
    }
    if (!best) { site.burst = 0; return; }
    // lead the plane: where it will be when the rounds get there
    const speed = T.speed || 800;
    let tof = bd / speed;
    const aim = _v.copy(best.pos).addScaledVector(best.vel, tof);
    tof = Math.hypot(aim.x - site.x, aim.y - muzzleY, aim.z - site.z) / speed;
    aim.copy(best.pos).addScaledVector(best.vel, tof);
    aim.y += 0.5 * 9.81 * tof * tof * (T.speed ? 1 : 0.3);              // the drop of the shell
    const dx = aim.x - site.x, dz = aim.z - site.z, dy = aim.y - muzzleY;
    const wantYaw = Math.atan2(dx, dz), wantPitch = Math.atan2(dy, Math.hypot(dx, dz));
    let e = wantYaw - site.yaw;
    e = Math.atan2(Math.sin(e), Math.cos(e));
    const r = T.slew * dt;
    site.yaw += THREE.MathUtils.clamp(e, -r, r);
    site.pitch += THREE.MathUtils.clamp(THREE.MathUtils.clamp(wantPitch, -0.05, 1.45) - site.pitch, -r, r);
    this.applyPose(site);
    // fire in bursts when it is on the target
    site.burst -= dt;
    if (site.burst < -1.8) {
      site.burst = 1 + Math.random() * 1.5;
      // each burst is laid a little off (the gunner's error: more at long range, less as he gets the range)
      const e = 0.012 + 0.03 * bd / T.range;
      site.err = [(Math.random() - 0.5) * 2 * e, (Math.random() - 0.5) * 2 * e];
    }
    site.cool = Math.max(-0.1, site.cool - dt);
    if (Math.abs(e) > 0.06 || Math.abs(wantPitch - site.pitch) > 0.06 || site.burst <= 0) return;
    site.group.updateMatrixWorld(true);
    while (site.cool <= 0) {
      site.cool += 60 / T.rpm;
      const m = site.cradle.localToWorld(_w.copy(site.muzzles[site.mi++ % site.muzzles.length]));
      const ey = site.err ? site.err[0] : 0, ep = site.err ? site.err[1] : 0;
      const dir = new THREE.Vector3(Math.sin(site.yaw + ey) * Math.cos(site.pitch + ep), Math.sin(site.pitch + ep), Math.cos(site.yaw + ey) * Math.cos(site.pitch + ep));
      const sp = 0.008;
      dir.x += (Math.random() - 0.5) * sp; dir.y += (Math.random() - 0.5) * sp; dir.z += (Math.random() - 0.5) * sp;
      dir.normalize();
      if (site.type === 'mg') {
        if (this.guns) this.guns.fire(m.clone(), dir, WEAPONS.vickers, this.owner, m.clone(), site.mi % 3 === 0);
      } else if (this.combat) {
        this.combat.launch({ pos: m.clone(), vel: dir.multiplyScalar(T.speed), pen: T.pen, dmg: T.dmg, owner: this.owner,
                             light: true, flak: true, crater: 0, life: 6 });
      }
    }
    if (this.infantry) this.infantry.noise && this.infantry.noise(_v.set(site.x, site.y, site.z), 300);
  }
}
