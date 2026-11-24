// Vamoz — moteur commun : hasard reproductible, charges, physiologie, matériel.
import { w as wFmt, t, num, getUnits, kgOf, lbOf } from "./i18n.js";

// ---------- Hasard reproductible (mulberry32) ----------
export function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const r = {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    shuffle: (arr) => {
      const b = arr.slice();
      for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
      return b;
    },
    weighted: (items, wfn) => {
      const ws = items.map((x) => Math.max(0, wfn(x)));
      const tot = ws.reduce((s, w) => s + w, 0);
      if (tot <= 0) return items[Math.floor(next() * items.length)];
      let x = next() * tot;
      for (let i = 0; i < items.length; i++) { x -= ws[i]; if (x <= 0) return items[i]; }
      return items[items.length - 1];
    },
  };
  return r;
}

export const newSeed = () => (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const r15 = (s) => Math.max(15, Math.round(s / 15) * 15);

// ---------- Profil ----------
export function ageOf(p, now = new Date()) {
  if (!p || !p.birthYear) return null;
  return now.getFullYear() - p.birthYear;
}
export function weightOf(p) {
  if (p && p.weight > 0) return p.weight;
  return p && p.sex === "f" ? 62 : p && p.sex === "m" ? 76 : 70;
}
export const levelOf = (p) => clamp(Math.round((p && p.level) || 1), 1, 3);
export const sexIdx = (p) => (p && p.sex === "f" ? 1 : p && p.sex === "m" ? 0 : 0.5);

// FC max : valeur mesurée si connue, sinon formule de Tanaka (208 − 0,7 × âge).
export function hrMaxOf(p) {
  if (p && p.hrMax > 100) return { v: Math.round(p.hrMax), est: false };
  const a = ageOf(p);
  if (!a) return null;
  return { v: Math.round(208 - 0.7 * a), est: true };
}

// FTP : valeur saisie, sinon estimation prudente en W/kg selon niveau et sexe.
export function ftpOf(p) {
  if (p && p.ftp > 30) return { v: Math.round(p.ftp), est: false };
  const wkg = [1.9, 2.6, 3.3][levelOf(p) - 1] * (p && p.sex === "f" ? 0.86 : 1);
  return { v: Math.round((weightOf(p) * wkg) / 5) * 5, est: true };
}

// ---------- Charges ----------
// Formule d'Epley : 1RM = charge × (1 + reps / 30). Avec RIR : reps effectives = reps + réserve.
export const e1rm = (w, r) => (r <= 1 ? w : w * (1 + r / 30));
export const loadFor = (one, reps, rir = 0) => one / (1 + (reps + rir) / 30);
export const repsFor = (one, w, rir = 0) => Math.floor(30 * (one / w - 1) - rir);

// Ratios au poids de corps pour estimer un 1RM de départ quand rien n'est saisi [débutant, inter, confirmé].
const STD = {
  m: { squat: [0.8, 1.2, 1.6], deadlift: [1.0, 1.5, 2.0], bench: [0.6, 0.9, 1.25], ohp: [0.4, 0.6, 0.8], row: [0.5, 0.75, 1.0] },
  f: { squat: [0.5, 0.85, 1.2], deadlift: [0.7, 1.1, 1.5], bench: [0.35, 0.55, 0.8], ohp: [0.25, 0.4, 0.55], row: [0.35, 0.55, 0.75] },
};

export function refE1rm(p, lift) {
  const L = p && p.lifts && p.lifts[lift];
  if (L && L.e > 0) return { v: L.e, est: false, src: L.src || "manual" };
  if (L && L.w > 0 && L.r > 0) return { v: e1rm(L.w, L.r), est: false, src: "manual" };
  const lv = levelOf(p) - 1;
  const bw = weightOf(p);
  const s = p && p.sex === "f" ? STD.f : p && p.sex === "m" ? STD.m : null;
  const ratio = s ? s[lift][lv] : (STD.m[lift][lv] + STD.f[lift][lv]) / 2;
  return { v: bw * ratio, est: true, src: "estimation" };
}

// Capacités max au poids du corps par famille [débutant, inter, confirmé] (homme / femme).
const BW_CAP = {
  pushup: { m: [8, 25, 40], f: [3, 12, 25] },
  cpush: { m: [6, 18, 30], f: [2, 8, 18] },
  vpull: { m: [1, 6, 12], f: [0.4, 2, 6] },
  hrow: { m: [10, 15, 22], f: [7, 12, 18] },
  dip: { m: [3, 10, 20], f: [1, 4, 10] },
  vpush: { m: [6, 12, 20], f: [3, 8, 14] },
  hang: { m: [6, 12, 18], f: [4, 9, 14] },
  squat_bw: { m: [30, 45, 60], f: [25, 40, 55] },
  lunge_bw: { m: [14, 22, 30], f: [12, 20, 28] },
  bridge: { m: [20, 30, 40], f: [20, 30, 40] },
  calf: { m: [20, 30, 40], f: [20, 30, 40] },
  hinge_bw: { m: [12, 18, 25], f: [12, 18, 25] },
  ghd_ext: { m: [10, 15, 20], f: [10, 15, 20] },
};
export function bwCap(p, fam) {
  if (fam === "pushup" && p && p.pushupMax > 0) return p.pushupMax;
  if (fam === "cpush" && p && p.pushupMax > 0) return p.pushupMax * 0.75;
  if (fam === "vpull" && p && p.pullupMax >= 0 && p.pullupMax !== null && p.pullupMax !== undefined && p.pullupMax !== "") return Math.max(0.4, +p.pullupMax);
  if (fam === "hang" && p && p.pullupMax > 0) return Math.max(6, p.pullupMax * 1.3);
  const t = BW_CAP[fam];
  if (!t) return 15;
  const lv = levelOf(p) - 1;
  const s = p && p.sex === "f" ? t.f : p && p.sex === "m" ? t.m : null;
  return s ? s[lv] : (t.m[lv] + t.f[lv]) / 2;
}

// ---------- Matériel ----------
export function eqOn(place, k) {
  if (!k) return true;
  if (k === "bench" && place && place.eq && place.eq.bench_inc && place.eq.bench_inc.on) return true; // un banc inclinable sert aussi de banc plat
  const e = place && place.eq && place.eq[k];
  return !!(e && e.on);
}
export function eqQty(place, k) {
  const e = place && place.eq && place.eq[k];
  if (!e || !e.on) return 0;
  if (k === "bb") return Math.max(1, e.count || 1);
  return Math.max(1, e.qty || 1);
}
// alternatives : [[a,b],[c]] => (a ET b) OU c. Liste vide = rien de requis.
export function eqOk(place, alternatives) {
  if (!alternatives || alternatives.length === 0) return true;
  return alternatives.some((alt) => alt.every((k) => eqOn(place, k)));
}

export function dbList(place) {
  const e = place && place.eq && place.eq.db;
  if (!e || !e.on) return [];
  if (e.mode === "adjustable") {
    const out = [];
    const step = e.step > 0 ? e.step : 2;
    for (let x = e.min || step; x <= (e.max || 20) + 1e-3; x += step) out.push(Math.round(x * 100) / 100);
    return out;
  }
  return (e.list || []).slice().sort((a, b) => a - b);
}
export function kbList(place) {
  const e = place && place.eq && place.eq.kb;
  return e && e.on ? (e.list || []).slice().sort((a, b) => a - b) : [];
}
export function wbList(place) {
  const e = place && place.eq && place.eq.wallball;
  return e && e.on ? (e.list || []).slice().sort((a, b) => a - b) : [];
}

// Toutes les charges réalisables à la barre, avec la répartition des disques par côté.
const bbCache = new Map();
export function barbellOptions(place) {
  const e = place && place.eq && place.eq.bb;
  if (!e || !e.on) return [];
  const bar = e.bar > 0 ? e.bar : 20;
  const pl = e.plates || {};
  // Disques en kilos (les disques en livres sont stockés convertis en kilos).
  const sizes = Object.keys(pl).map(Number).filter((x) => x > 0 && pl[x] > 0).sort((a, b) => b - a);
  const key = bar + "|" + sizes.map((x) => x + ":" + pl[x]).join(",");
  if (bbCache.has(key)) return bbCache.get(key);
  // Sommes par côté en grammes.
  let states = new Map([[0, []]]);
  for (const s of sizes) {
    const n = Math.max(0, Math.floor(pl[s] || 0)); // nombre de paires
    if (!n) continue;
    const u = Math.round(s * 1000);
    const nextS = new Map(states);
    for (const [sum, combo] of states) {
      for (let k = 1; k <= n; k++) {
        const ns = sum + u * k;
        if (!nextS.has(ns)) nextS.set(ns, combo.concat(Array(k).fill(s)));
      }
    }
    states = nextS;
  }
  const out = [...states.entries()]
    .map(([u, combo]) => ({ kg: bar + (u / 1000) * 2, side: combo }))
    .sort((a, b) => a.kg - b.kg);
  bbCache.set(key, out);
  return out;
}

const fmtKg = (x) => num(x);
export { fmtKg };

// Arrondit une charge cible au matériel réellement disponible.
// Retourne { kg, label, low (trop léger dispo), high (trop lourd), plates }.
export function roundLoad(target, lt, place) {
  if (!(target > 0)) target = 0;
  if (lt === "bb") {
    const opts = barbellOptions(place);
    if (!opts.length) return null;
    let best = opts[0];
    for (const o of opts) { if (o.kg <= target * 1.02 + 0.01) best = o; }
    const res = { kg: best.kg, label: wFmt(best.kg), plates: best.side };
    if (best.kg > target * 1.12) res.high = true;
    if (opts[opts.length - 1].kg < target * 0.85) res.low = true;
    return res;
  }
  let list = [];
  if (lt === "db" || lt === "db1") list = dbList(place);
  else if (lt === "kb" || lt === "kb1") list = kbList(place);
  else if (lt === "wb") list = wbList(place);
  else if (lt === "cable" || lt === "mach") {
    const kg = getUnits() === "lb" ? Math.max(kgOf(5), kgOf(Math.round(target / kgOf(5)) * 5)) : Math.max(2.5, Math.round(target / 2.5) * 2.5);
    return { kg, label: wFmt(kg), approx: true };
  } else return null;
  if (!list.length) return null;
  let best = list[0];
  for (const x of list) { if (x <= target * 1.05 + 0.01) best = x; }
  const res = { kg: best, label: wFmt(best, lt === "db" || lt === "kb") };
  if (best > target * 1.15) res.high = true;
  if (list[list.length - 1] < target * 0.85) res.low = true;
  return res;
}

// Les disques sont indiqués dans leur unité d'origine (un disque de 45 lb reste « 45 », un de 20 kg reste « 20 »).
const nativePlate = (s) => (Math.abs(s * 4 - Math.round(s * 4)) > 0.004 ? lbOf(s) : s);
export function platesText(side) {
  if (!side || !side.length) return t("barre seule");
  const counts = {};
  for (const s of side) counts[s] = (counts[s] || 0) + 1;
  return Object.keys(counts).map(Number).sort((a, b) => b - a)
    .map((s) => (counts[s] > 1 ? counts[s] + " × " : "") + num(nativePlate(s))).join(" + ") + " " + t("par côté");
}

// ---------- Dépense énergétique (estimation) ----------
// kcal = MET × 3,5 × poids (kg) / 200 × minutes (méthode du Compendium of Physical Activities).
export const kcalOf = (p, met, minutes) => Math.round((met * 3.5 * weightOf(p)) / 200 * minutes);

// ---------- Formats ----------
export function fmtDur(sec) {
  sec = Math.max(0, Math.round(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return m + ":" + String(s).padStart(2, "0");
}
export function fmtMin(sec) {
  const m = Math.round(sec / 60);
  if (m < 60) return t("{n} min", { n: m });
  return t("{h} h {m}", { h: Math.floor(m / 60), m: String(m % 60).padStart(2, "0") });
}
export const nice = (x, list = [3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 35, 40, 50, 60, 75, 100]) => {
  let best = list[0];
  for (const v of list) if (Math.abs(v - x) < Math.abs(best - x)) best = v;
  return best;
};

// Membres : niveau minimal, articulations à ménager, exclusions.
export function groupCtx(members) {
  const limits = new Set(), excluded = new Set(), favorites = new Set(), recentForce = new Set(), recentWod = new Set();
  let minLevel = 3;
  let lead = members[0];
  for (const p of members) {
    minLevel = Math.min(minLevel, levelOf(p));
    if (levelOf(p) > levelOf(lead)) lead = p;
    (p.limits || []).forEach((x) => limits.add(x));
    (p.excluded || []).forEach((x) => excluded.add(x));
    (p.favorites || []).forEach((x) => favorites.add(x));
    ((p.recent && p.recent.force) || []).forEach((x) => recentForce.add(x));
    ((p.recent && p.recent.wod) || []).forEach((x) => recentWod.add(x));
  }
  return { minLevel, lead, limits, excluded, favorites, recentForce, recentWod };
}

export const autoOf = (p, mod) => clamp((p && p.auto && p.auto[mod]) || 1, 0.8, 1.2);
