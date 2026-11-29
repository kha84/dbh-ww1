// What is met where: the road runs through the years ("verst posts" show the year as the kilometre): every
// Z_PER_TIER metres the next tank type of TANK_TIERS comes into service; tank types, vehicles, weapons and loot are
// picked from what exists by then (the newest the most often), never from the future.
import { TANK_TIERS, APC_TIERS, CAR_TIERS, MOTO_TIERS, TANK_YEAR } from './parts.js';
import { WEAPONS, GRENADES, CALIBERS, SMALL_CATS } from './weapons.js';

export const Z_PER_TIER = 600;                               // metres of road per tank type
const NT = TANK_TIERS.length;
const TY = TANK_TIERS.map(k => TANK_YEAR[k]);
export const HARD_Z = Z_PER_TIER * (NT - 1);                 // the newest tank type comes into service here
export const START_YEAR = TY[0], END_YEAR = TY[NT - 1];

// 0 at the start of the road .. 1 where the newest tank comes into service (linear in road distance = tank tiers)
export function difficultyAt(z) { return Math.max(0, Math.min(1, z / HARD_Z)); }
// the year at difficulty d: between the years of the tank types coming into service one after another
export function yearOfD(d) {
  const c = Math.max(0, Math.min(1, d)) * (NT - 1), i = Math.floor(c);
  if (i >= NT - 1) return TY[NT - 1];
  return TY[i] + (TY[i + 1] - TY[i]) * (c - i);
}
// the year on the road at z (the verst posts show Math.floor of it)
export function yearAt(z) { return yearOfD(difficultyAt(z)); }
// where the road reaches a year (the first z with yearAt(z) >= y)
export function zOfYear(y) {
  if (y <= TY[0]) return 0;
  for (let i = 0; i < NT - 1; i++) {
    if (y <= TY[i + 1]) return (i + (TY[i + 1] > TY[i] ? (y - TY[i]) / (TY[i + 1] - TY[i]) : 1)) * Z_PER_TIER;
  }
  return HARD_Z;
}

// newest-first weights: the type that came last is the most common, the older ones are still around
const NEWEST_W = [1, 0.55, 0.28, 0.12];
function pickWeighted(r, keys, weights) {
  let sum = 0;
  for (const w of weights) sum += w;
  let x = r() * sum;
  for (let i = 0; i < keys.length; i++) if ((x -= weights[i]) <= 0) return keys[i];
  return keys[keys.length - 1];
}

// tank type for difficulty d: the tiers already in service (index up to d * (NT - 1)), the newest ones the most often;
// no jumps forward
export function pickTankKey(r, d) {
  const top = Math.min(NT - 1, Math.floor(Math.max(0, Math.min(1, d)) * (NT - 1) + 1e-6));
  const keys = [], ws = [];
  for (let k = 0; k < NEWEST_W.length && top - k >= 0; k++) { keys.push(TANK_TIERS[top - k]); ws.push(NEWEST_W[k]); }
  return pickWeighted(r, keys, ws);
}

// vehicle type of a list ordered by year for a year: the ones that exist by then, newest the most often, older ones
// still in use now and then (the first type when none exists yet)
export function pickByYear(tiers, r, year, yearOf = k => TANK_YEAR[k]) {
  let top = 0;
  for (let i = 0; i < tiers.length; i++) if (yearOf(tiers[i]) <= year) top = i;
  const keys = [], ws = [];
  for (let k = 0; top - k >= 0; k++) { keys.push(tiers[top - k]); ws.push(NEWEST_W[k] ?? 0.06); }
  return pickWeighted(r, keys, ws);
}

// personnel carrier / car / motorcycle for difficulty d: by the year
export const pickApcKey = (r, d) => pickByYear(APC_TIERS, r, yearOfD(d));
export const pickCarKey = (r, d) => pickByYear(CAR_TIERS, r, yearOfD(d));
export const pickMotoKey = (r, d) => pickByYear(MOTO_TIERS, r, yearOfD(d));

// era weights by the year: WW1 arms (era 1) early, WW2 ones (2) from the late twenties, post-war ones (3) only after
// 1946
function eraWeights(d) {
  const y = yearOfD(d);
  return {
    1: Math.max(0.04, Math.min(1, (1936 - y) / 14)),
    2: y < 1924 ? 0 : Math.max(0.1, Math.min(1, 1 - Math.abs(y - 1942) / 16)),
    3: y < 1946 ? 0 : Math.max(0.1, Math.min(1, (y - 1946) / 14)),
  };
}
function pickByEra(r, keys, eraOf, d) {
  const w = eraWeights(d);
  let sum = 0;
  for (const k of keys) sum += w[eraOf(k)];
  if (sum <= 0) {
    // nothing of this kind exists yet: the oldest there is
    const lo = Math.min(...keys.map(eraOf));
    keys = keys.filter(k => eraOf(k) === lo);
    return keys[Math.floor(r() * keys.length)];
  }
  let x = r() * sum;
  for (const k of keys) { if ((x -= w[eraOf(k)]) <= 0) return k; }
  return keys[keys.length - 1];
}

const KEYS = Object.keys(WEAPONS);
// cats: array of allowed categories
export function pickWeaponKey(r, d, cats) {
  const keys = KEYS.filter(k => cats.includes(WEAPONS[k].cat) && !WEAPONS[k].mount);
  return pickByEra(r, keys, k => WEAPONS[k].era, d);
}
export function pickGrenadeKey(r, d, at = false) {
  const keys = Object.keys(GRENADES).filter(k => !!GRENADES[k].pen === at && !GRENADES[k].craft);
  return pickByEra(r, keys, k => GRENADES[k].era, d);
}

// a soldier's kit: primary weapon (rifle / automatic / MG, officers carry pistols / SMGs)
export function soldierKit(r, d, crew = false) {
  let key;
  if (crew) key = pickWeaponKey(r, d, r() < 0.6 ? ['pistol', 'revolver'] : ['smg', 'auto']);
  else {
    const x = r();
    key = pickWeaponKey(r, d, x < 0.5 ? ['rifle'] : x < 0.82 ? ['auto'] : x < 0.92 ? ['mg'] : ['pistol', 'smg', 'revolver']);
  }
  const grenades = {};
  if (r() < 0.4 + d * 0.2) grenades[pickGrenadeKey(r, d)] = 1 + (r() < 0.45 ? 1 : 0) + (r() < 0.1 ? 1 : 0);
  if (!crew && r() < 0.1 + d * 0.15) grenades[pickGrenadeKey(r, d, true)] = 1;
  return { key, grenades };
}

// random loot heap: [{ type, ...data }] for settlements / wrecks
export function lootRoll(r, d, n) {
  const res = [];
  for (let i = 0; i < n; i++) {
    const x = r();
    if (x < 0.3) {
      const key = pickWeaponKey(r, d, r() < 0.45 ? SMALL_CATS : ['rifle', 'auto', 'mg']);
      res.push({ type: 'weapon', key, mag: Math.floor(WEAPONS[key].mag * (0.3 + r() * 0.7)) });
    } else if (x < 0.7) {
      // ammo for something that is around at this difficulty
      const key = pickWeaponKey(r, d, r() < 0.4 ? SMALL_CATS : ['rifle', 'auto', 'mg']);
      const cal = WEAPONS[key].cal;
      res.push({ type: 'ammo', cal, n: Math.round(CALIBERS[cal] * (0.5 + r() * 0.8)) });
    } else if (x < 0.85) {
      res.push({ type: 'grenade', key: pickGrenadeKey(r, d, r() < 0.2), n: 1 + (r() < 0.4 ? 1 : 0) });
    } else res.push({ type: 'repair_kit' });
  }
  return res;
}
