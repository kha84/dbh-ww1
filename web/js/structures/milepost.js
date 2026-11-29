// Verst posts along the road: the road runs through the years, so the "kilometre" on a post is the year
// (loot.js yearAt). A striped black-and-white post (the old Russian verst post) beside the road with the number on
// plates facing both ways. Planned once (milepostPlan), streamed by distance (world.update).
import * as THREE from 'three';
import { START_YEAR, END_YEAR, Z_PER_TIER, HARD_Z, yearAt, zOfYear } from '../loot.js';

const POST_H = 2.3, POST_W = 0.22;
const MIN_GAP = 160, MAX_GAP = 650;

// the year a post at z shows: past the newest tank the years still run on (one per Z_PER_TIER)
export function postYear(z) {
  return z > HARD_Z ? END_YEAR + Math.floor((z - HARD_Z) / Z_PER_TIER) : Math.floor(yearAt(z) + 1e-6);
}

// where the posts stand along the road (sorted z): at the start, where each year begins (not closer than MIN_GAP),
// and again every so often while the year stays the same (a long year of many new tanks)
let PLAN = null;
export function milepostPlan() {
  if (PLAN) return PLAN;
  const zs = [0];
  for (let y = START_YEAR + 1; y <= END_YEAR; y++) {
    const z = zOfYear(y);
    if (z - zs[zs.length - 1] >= MIN_GAP) zs.push(z);
  }
  const out = [];
  for (let i = 0; i < zs.length; i++) {
    out.push(zs[i]);
    const next = i + 1 < zs.length ? zs[i + 1] : HARD_Z;
    for (let z = zs[i] + MAX_GAP; z < next - MIN_GAP; z += MAX_GAP) out.push(z);
  }
  PLAN = out.map(z => ({ z, year: postYear(z) }));
  return PLAN;
}
// the post with index i (past the plan: one every Z_PER_TIER beyond the newest tank)
export function milepostAt(i) {
  const P = milepostPlan();
  if (i < P.length) return P[i];
  const z = HARD_Z + (i - P.length + 1) * Z_PER_TIER;
  return { z, year: postYear(z) };
}
// index of the last post at or before z
export function milepostIndex(z) {
  const P = milepostPlan();
  if (z >= HARD_Z) return P.length - 1 + Math.floor((z - HARD_Z) / Z_PER_TIER);
  let lo = 0, hi = P.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (P[m].z <= z) lo = m; else hi = m - 1; }
  return lo;
}

// --------------------------------------------------------------- the model
let stripeTex = null;
function stripes() {
  if (stripeTex) return stripeTex;
  const c = document.createElement('canvas');
  c.width = 32; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#e8e4da'; g.fillRect(0, 0, 32, 128);
  g.fillStyle = '#1c1b19';
  // slanted bands
  for (let k = -2; k < 8; k++) {
    g.beginPath();
    g.moveTo(0, k * 32); g.lineTo(32, k * 32 + 12); g.lineTo(32, k * 32 + 28); g.lineTo(0, k * 32 + 16);
    g.closePath(); g.fill();
  }
  stripeTex = new THREE.CanvasTexture(c);
  stripeTex.colorSpace = THREE.SRGBColorSpace;
  stripeTex.wrapT = THREE.RepeatWrapping;
  stripeTex.repeat.set(1, 2);
  return stripeTex;
}
let postMat = null, postGeo = null, capGeo = null, capMat = null;

function plateTexture(year) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#f2efe6'; g.fillRect(0, 0, 128, 64);
  g.strokeStyle = '#222'; g.lineWidth = 4; g.strokeRect(3, 3, 122, 58);
  g.fillStyle = '#151515';
  g.font = 'bold 40px serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(year), 64, 35);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// a post on the right side of the road (looking along +Z), its plates facing along the road both ways
export function buildMilepost(world, post, ROAD_HALF) {
  if (!postMat) {
    postMat = new THREE.MeshStandardMaterial({ map: stripes(), roughness: 0.8 });
    postGeo = new THREE.BoxGeometry(POST_W, POST_H, POST_W);
    postGeo.translate(0, POST_H / 2, 0);
    capGeo = new THREE.ConeGeometry(POST_W * 0.8, 0.22, 4);
    capGeo.rotateY(Math.PI / 4);
    capMat = new THREE.MeshStandardMaterial({ color: 0x1c1b19, roughness: 0.8 });
  }
  // shift it a little off settlements, bridges and water
  let z = post.z;
  for (let k = 0; k < 6; k++) {
    const x = world.roadX(z) - ROAD_HALF - 1.6;
    if (!world.settlementNear(x, z, 20) && world.heightAt(x, z) > world.WATER_LEVEL + 0.4 && !world.bridgeAt(x, z)) break;
    z += 25;
  }
  const x = world.roadX(z) - ROAD_HALF - 1.6;
  const y = world.heightAt(x, z) - 0.15;
  const heading = world.roadHeading ? world.roadHeading(z) : 0;
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = heading;
  const p = new THREE.Mesh(postGeo, postMat);
  p.castShadow = true;
  group.add(p);
  const cap = new THREE.Mesh(capGeo, capMat);
  cap.position.y = POST_H + 0.11;
  group.add(cap);
  const tex = plateTexture(post.year);
  const plateMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
  const plateGeo = new THREE.PlaneGeometry(0.62, 0.31);
  for (const s of [-1, 1]) {
    const pl = new THREE.Mesh(plateGeo, plateMat);
    pl.position.set(0, POST_H - 0.35, s * (POST_W / 2 + 0.006));
    if (s < 0) pl.rotation.y = Math.PI;
    group.add(pl);
  }
  world.scene.add(group);
  return {
    z, year: post.year,
    dispose() {
      world.scene.remove(group);
      tex.dispose(); plateMat.dispose(); plateGeo.dispose();
    },
  };
}
