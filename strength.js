// Vamoz — module Hyperset : séances de musculation personnalisées, adaptées à chaque personne présente.
import { EXERCISES, MOBILITY } from "./data.js";
import { t, w as wFmt, plural } from "./i18n.js";
import {
  rng, clamp, eqOk, eqOn, refE1rm, loadFor, repsFor, roundLoad, platesText, bwCap,
  levelOf, groupCtx, autoOf, fmtKg,
} from "./engine.js";
import { dpPrescribe } from "./progress.js";
import { postureActive, correctiveGroup, pullFirst, balance, addCues, postureWarm, postureCool, pullPush, postureMembers } from "./posture.js";
import { PRESETS, zonesOf, typePlan, pairUp, typeOf, itemType, TYPE_PAT, focusLabel, spreadBlocks, bestCoverage, zoneOfType } from "./zones.js";

export const FORCE_TYPES = [
  { k: "force", n: "Force", d: "Lourd, peu de répétitions, repos longs" },
  { k: "hypertrophie", n: "Muscle", d: "8 à 12 répétitions, repos modérés" },
  { k: "hyperset", n: "Hypersets", d: "Exercices antagonistes enchaînés par deux" },
  { k: "circuit", n: "Circuit", d: "Enchaînement continu, peu de repos" },
  { k: "endurance", n: "Endurance", d: "Séries longues, repos courts" },
];

// Zones travaillées : raccourcis communs avec le Super Set (voir zones.js), plus le choix libre de plusieurs zones.
export const FOCI = PRESETS;

export const READINESS = [
  { k: "bas", n: "Fatigué" },
  { k: "normal", n: "Normal" },
  { k: "haut", n: "En forme" },
];

// Schémas de secours quand le matériel ou les zones à ménager bloquent presque tout.
const ALL_SLOTS = [["squat", "lunge"], ["push_h", "push_v"], ["hinge", "glutes"], ["pull_h", "pull_v"], ["core"], ["core_rot", "carry"], ["shoulders"], ["calves"], ["arms_bi", "arms_tri"]];

export const ACC = new Set(["shoulders", "traps", "arms_bi", "arms_tri", "calves", "core", "core_rot", "carry"]);
export const LOADED = new Set(["bb", "db", "db1", "kb", "kb1", "cable", "mach"]);
const SPR = 3.2; // secondes par répétition (tempo contrôlé)
const FAM_MIN = { vpull: 3, vpush: 3, dip: 3, hang: 5 };
const FAM_HI = { squat_bw: 25, lunge_bw: 20, bridge: 25, calf: 25, hinge_bw: 15, ghd_ext: 20 };
export const FRAC = { force: 0.5, hypertrophie: 0.6, hyperset: 0.6, circuit: 0.55, endurance: 0.75 };

export const exById = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
const FAMILIES = {};
for (const e of EXERCISES) if (e.fam) (FAMILIES[e.fam] = FAMILIES[e.fam] || []).push(e);

export function typeSpec(type, level, isAcc, readiness, short = false) {
  let s;
  switch (type) {
    case "force":
      s = isAcc ? { reps: [8, 12], sets: 3, rir: 2, rest: 75 }
        : level === 1 ? { reps: [6, 8], sets: 3, rir: 3, rest: 120 } : { reps: [3, 6], sets: 4, rir: 2, rest: 150 };
      break;
    case "hypertrophie":
      s = isAcc ? { reps: [10, 15], sets: 3, rir: 2, rest: 60 } : { reps: [8, 12], sets: 3, rir: level === 3 ? 1 : 2, rest: 90 };
      break;
    case "hyperset":
      s = isAcc ? { reps: [10, 15], sets: 3, rir: 2, rest: 60 } : { reps: [8, 12], sets: 3, rir: 2, rest: 75 };
      break;
    case "circuit":
      s = { reps: [10, 15], sets: 1, rir: 3, rest: 15 };
      break;
    default:
      s = { reps: [15, 20], sets: 2, rir: 2, rest: 40 };
  }
  s = { ...s, reps: s.reps.slice() };
  if (short && type !== "circuit") s.rest = Math.min(s.rest, type === "force" ? 75 : 45);
  if (readiness === "bas") { s.rir += 1; if (type !== "circuit") s.sets = Math.max(2, s.sets - 1); }
  return s;
}

const loadFactor = (readiness) => (readiness === "bas" ? 0.94 : 1);

// ---------- Choix des exercices ----------
function familyVariants(fam, p, place) {
  const lv = levelOf(p);
  const lim = new Set(p.limits || []);
  const exc = new Set(p.excluded || []);
  return (FAMILIES[fam] || []).filter((e) => e.lvl <= lv && eqOk(place, e.eq) && !e.j.some((j) => lim.has(j)) && !exc.has(e.id));
}

export function fitsFor(e, p, place) {
  if (e.lvl > levelOf(p)) return false;
  if (!eqOk(place, e.eq)) return false;
  if (e.j.some((j) => (p.limits || []).includes(j))) return false;
  if ((p.excluded || []).includes(e.id)) return false;
  return true;
}

// Variante pour une personne qui ne peut pas faire l'exercice choisi (niveau, zone à ménager, exclusion).
function heavyFor(x, p, place, spec) {
  if (!spec || !x.ref || !LOADED.has(x.lt) || x.lt === "cable" || x.lt === "mach") return false;
  const one = refE1rm(p, x.ref[0]).v * x.ref[1];
  const r = roundLoad(loadFor(one, spec.reps[0], spec.rir), x.lt, place);
  return !!(r && r.high && repsFor(one, r.kg, spec.rir) < spec.reps[0]);
}

function substituteFor(e, p, place, used, spec) {
  let pool = EXERCISES.filter((x) => x.p === e.p && !x.fam && x.id !== e.id && fitsFor(x, p, place));
  const light = pool.filter((x) => !heavyFor(x, p, place, spec));
  if (light.length) pool = light;
  else if (spec) {
    const fam0 = Object.keys(FAMILIES).find((f) => FAMILIES[f][0].p === e.p && familyVariants(f, p, place).length);
    if (fam0) return { kind: "fam", fam: fam0 };
  }
  if (pool.length) {
    const score = (x) => (x.lt === e.lt ? 3 : 0) + (LOADED.has(x.lt) ? 1 : 0) + (x.ref && e.ref && x.ref[0] === e.ref[0] ? 2 : 0) - (used && used.has(x.id) ? 2 : 0);
    return { kind: "ex", ex: pool.slice().sort((a, b) => score(b) - score(a))[0] };
  }
  const fam = Object.keys(FAMILIES).find((f) => FAMILIES[f][0].p === e.p && familyVariants(f, p, place).length);
  if (fam) return { kind: "fam", fam };
  const safe = ["dead_bug", "bird_dog", "glute_bridge", "plank", "side_plank"].map((id) => exById[id]).find((x) => fitsFor(x, p, place));
  return { kind: "ex", ex: safe || exById.dead_bug };
}

export function candidates(patterns, members, place, g, used) {
  const out = [];
  const famSeen = new Set();
  for (const e of EXERCISES) {
    if (!patterns.includes(e.p)) continue;
    if (e.fam) {
      if (famSeen.has(e.fam) || used.has("fam:" + e.fam)) continue;
      famSeen.add(e.fam);
      // Chaque membre doit avoir au moins une variante faisable.
      if (members.every((p) => familyVariants(e.fam, p, place).length > 0)) {
        const rep = FAMILIES[e.fam].find((x) => x.mult === 1) || FAMILIES[e.fam][0];
        out.push({ kind: "fam", fam: e.fam, id: "fam:" + e.fam, p: rep.p, rep });
      }
      continue;
    }
    if (used.has(e.id)) continue;
    // En groupe, l'exercice est choisi pour la personne la plus avancée ; les autres reçoivent une variante adaptée.
    if (!fitsFor(e, g.lead, place)) continue;
    out.push({ kind: "ex", id: e.id, ex: e, p: e.p });
  }
  return out;
}

const SS_BW_KEEP = new Set(["vpull", "dip"]);
function unitWeight(u, ctx, slotIdx) {
  const { type, g, members, place } = ctx;
  let w = 1;
  const lt = u.kind === "ex" ? u.ex.lt : "bw";
  const loadedAvail = ctx.loadedAvail;
  if (u.kind === "ex") {
    if (type === "force" && slotIdx < 3 && !ACC.has(u.p)) {
      if (lt === "bb" && levelOf(g.lead) >= 2) w += 4;
      else if (LOADED.has(lt)) w += 1.5;
    }
    if ((type === "hypertrophie" || type === "hyperset") && LOADED.has(lt)) w += 1.2;
    if (lt === "band" && loadedAvail) w *= 0.35;
    if (lt === "bw" && loadedAvail && (type === "force" || type === "hypertrophie")) w *= 0.6;
    if (g.favorites.has(u.id)) w += 3;
    // Charge disponible très insuffisante pour la personne principale : on évite.
    if (LOADED.has(lt) && u.ex.ref && lt !== "cable" && lt !== "mach") {
      const p = g.lead;
      const one = refE1rm(p, u.ex.ref[0]).v * u.ex.ref[1];
      const tgt = loadFor(one, 8, 2);
      const r = roundLoad(tgt, lt, place);
      if (!r) w *= 0.05;
      else if (r.low && r.kg < tgt * 0.55) w *= 0.15;
    }
  } else {
    if (loadedAvail && (type === "force" || type === "hypertrophie")) w *= 0.7;
    if (members.some((p) => familyVariants(u.fam, p, place).some((e) => g.favorites.has(e.id)))) w += 2;
  }
  // Module Super Set avec charges disponibles : exercices principaux chargés ; au poids du corps, seulement
  // tractions et dips (variante adaptée à chacun). Pas de gainage statique ni d'élastique en exercice principal.
  if (ctx.ss && loadedAvail && !ACC.has(u.p)) {
    if (u.kind === "fam") { if (!SS_BW_KEEP.has(u.fam)) w *= 0.15; }
    else if (lt === "band") w *= 0.3;
    else if (lt === "bw") w *= 0.15;
    if (u.kind === "ex" && u.ex.u === "sec") w *= 0.01;
  }
  // Variété : on évite ce qui a été fait récemment.
  const recentHit = u.kind === "ex" ? g.recentForce.has(u.id) : FAMILIES[u.fam].some((e) => g.recentForce.has(e.id));
  if (recentHit) w *= 0.12;
  return w;
}

export function pickUnit(patterns, ctx, used, slotIdx, exclude, filter) {
  let c = candidates(patterns, ctx.members, ctx.place, ctx.g, used);
  if (exclude) c = c.filter((u) => u.id !== exclude);
  if (filter) c = c.filter(filter);
  if (!c.length) return null;
  // On privilégie l'ordre des schémas demandés (le premier est prioritaire).
  const first = c.filter((u) => u.p === patterns[0]);
  const pool = first.length && ctx.R.chance(0.75) ? first : c;
  return ctx.R.weighted(pool, (u) => unitWeight(u, ctx, slotIdx));
}

// Un exercice d'un type de mouvement précis (voir zones.js).
export const typeCands = (ty, ctx, used) => candidates([TYPE_PAT[ty]], ctx.members, ctx.place, ctx.g, used).filter((u) => typeOf(u) === ty);
export const pickType = (ty, ctx, used, slotIdx) => pickUnit([TYPE_PAT[ty]], ctx, used, slotIdx, null, (u) => typeOf(u) === ty);
// Construit l'exercice d'un type et note son type (pour ne jamais le répéter dans la séance).
export function buildTyped(unit, ty, spec, ctx) {
  const it = buildItem(unit, spec, [TYPE_PAT[ty]], ctx);
  it.ty = ty;
  return it;
}

// ---------- Prescription par personne ----------
function secFor(ex, type, lv, isAcc) {
  if (ex.p === "carry") return [30, 40, 45][lv - 1];
  if (ex.id === "hollow_hold") return [20, 30, 40][lv - 1];
  if (ex.id === "mountain_climber") return type === "endurance" ? 45 : 30;
  let s = [30, 40, 50][lv - 1];
  if (type === "endurance") s += 15;
  if (type === "circuit") s = Math.min(s, 40);
  return s;
}

export function prescribeEx(ex, spec, reps, p, place, ctx) {
  const lv = levelOf(p);
  const out = { ex: ex.id };
  if (ex.u === "sec") out.sec = secFor(ex, ctx.type, lv, ACC.has(ex.p));
  // Fourchette de répétitions de référence (séance refaite : celle de la séance d'origine).
  const rng = ctx.rng || [spec.reps[0], spec.reps[1]];
  if (ex.u !== "sec") { out.reps = reps; out.rng = [rng[0], rng[1]]; }
  // Double progression : si cet exercice a été fait récemment dans la même fourchette, on part de ce qui a été réussi.
  const dp = LOADED.has(ex.lt) && ex.u !== "sec" && ctx.dp !== false ? dpPrescribe(p, ex, { ...spec, reps: rng }, place, ctx.readiness) : null;
  if (dp) {
    out.kg = dp.kg; out.lt = ex.lt; out.reps = dp.reps;
    if (dp.side) out.side = dp.side;
    if (dp.approx) out.info = "Réglage le plus proche sur la machine";
    if (dp.move) out.prog = { m: dp.move, d: dp.delta, r: dp.dReps };
    return out;
  }
  if (LOADED.has(ex.lt) && ex.ref) {
    const ref = refE1rm(p, ex.ref[0]);
    // Mode prudence : une répétition de plus en réserve et 5 % de charge en moins.
    const one = ref.v * ex.ref[1] * autoOf(p, "force") * loadFactor(ctx.readiness) * (p.caution ? 0.95 : 1);
    const effReps = ex.u === "sec" ? 10 : reps;
    const tgt = loadFor(one, effReps, spec.rir + (p.caution ? 1 : 0));
    const r = roundLoad(tgt, ex.lt, place);
    if (r) {
      out.kg = r.kg; out.lt = ex.lt; if (r.plates) out.side = r.plates;
      if (r.approx) out.info = "Réglage le plus proche sur la machine";
      if (ex.u !== "sec") {
        if (r.low && r.kg < tgt * 0.9) {
          const nr = clamp(repsFor(one, r.kg, spec.rir), reps, ctx.short ? spec.reps[1] : Math.min(25, spec.reps[1] + 8));
          if (nr > reps) { out.reps = nr; out.note = "Charge max disponible : plus de répétitions"; }
        } else if (r.high) {
          const nr = clamp(repsFor(one, r.kg, spec.rir), 3, reps);
          if (nr < reps) { out.reps = nr; out.note = "Charge la plus légère disponible"; }
          if (nr < spec.reps[0]) out.tooHeavy = true;
        }
      }
      if (ref.est) out.est = true;
    }
  } else if (ex.lt === "band") {
    out.note = spec.rir > 1 ? ["Élastique qui laisse {n} répétitions en réserve", { n: spec.rir }] : "Élastique qui laisse 1 répétition en réserve";
  }
  return out;
}

function prescribeFam(fam, spec, p, place, ctx) {
  const vars = familyVariants(fam, p, place);
  const cap = bwCap(p, fam);
  const frac = (FRAC[ctx.type] || 0.6) * (p.caution ? 0.85 : 1);
  const lo = FAM_MIN[fam] || spec.reps[0];
  const hi = Math.max(spec.reps[1], FAM_HI[fam] || 0);
  const scored = vars.map((e) => ({ e, pred: cap * e.mult * frac }));
  // Variante dont les répétitions prévues tombent le plus près de la fourchette visée ;
  // à égalité, la plus difficile (progression). Sous le minimum absolu, seulement en dernier recours.
  const lo2 = spec.reps[0], hi2 = spec.reps[1];
  const dist = (x) => (x < lo2 ? (lo2 - x) / lo2 : x > hi ? (x - hi) / hi : 0);
  // Règle de coach : la variante la plus exigeante qui permet encore un nombre de répétitions correct.
  const floor = Math.max(lo, Math.round(lo2 * 0.6));
  const hard = scored.filter((s) => s.pred >= floor).sort((a, b) => a.pred - b.pred);
  const ok = scored.filter((s) => s.pred >= lo);
  let choice = hard.length ? hard[0]
    : ok.length ? ok.sort((a, b) => dist(a.pred) - dist(b.pred) || a.pred - b.pred)[0]
      : scored.sort((a, b) => b.pred - a.pred)[0];
  const ex = choice.e;
  const out = { ex: ex.id, n: ex.n };
  if (ex.u === "sec") out.sec = secFor(ex, ctx.type, levelOf(p), false);
  else {
    const raw = Math.round(choice.pred);
    out.reps = clamp(raw, Math.min(lo, Math.max(1, raw)), hi);
    if (raw < lo) out.note = "Fais ce que tu peux proprement, même 1 ou 2";
  }
  return out;
}

export function buildItem(unit, spec, slot, ctx) {
  const { members, place, R } = ctx;
  // fixedReps : séance refaite, mêmes répétitions de base qu'à l'origine (durée identique).
  const reps = ctx.fixedReps || (ctx.short ? spec.reps[0] : R.int(spec.reps[0], spec.reps[1]));
  const item = { slot, acc: slot.every((p) => ACC.has(p)), sets: spec.sets, rir: spec.rir, rest: spec.rest, per: {}, r0: reps };
  if (unit.kind === "fam") {
    item.fam = unit.fam;
    item.ex = unit.rep.id;
    for (const p of members) item.per[p.id] = prescribeFam(unit.fam, spec, p, place, ctx);
    // Nom affiché : variante de la première personne.
    item.ex = item.per[members[0].id].ex;
  } else {
    item.ex = unit.id;
    for (const p of members) {
      let per = fitsFor(unit.ex, p, place) ? prescribeEx(unit.ex, spec, reps, p, place, ctx) : null;
      if (!per || per.tooHeavy) {
        // Exercice impossible ou charge minimale trop lourde : on cherche une variante adaptée à cette personne.
        const sub = substituteFor(unit.ex, p, place, ctx.used, spec);
        const alt = sub.kind === "fam" ? prescribeFam(sub.fam, spec, p, place, ctx) : prescribeEx(sub.ex, spec, reps, p, place, ctx);
        if (!per || !alt.tooHeavy) { per = alt; per.sub = true; }
      }
      delete per.tooHeavy;
      item.per[p.id] = per;
    }
  }
  const ex = exById[item.ex];
  item.uni = !!ex.uni;
  item.unit = ex.u || "reps";
  item.reps = item.per[members[0].id].reps || null;
  item.sec = item.per[members[0].id].sec || null;
  return item;
}

export function addRamp(item, members, place, type) {
  const ex = exById[item.ex];
  if (!ex || !LOADED.has(ex.lt) || ex.lt === "cable" || ex.lt === "mach" || item.acc) return;
  if (!(type === "force" || type === "hypertrophie" || type === "hyperset")) return;
  const steps = type === "force" ? [{ p: 0.4, r: 8 }, { p: 0.6, r: 5 }, { p: 0.8, r: 2 }] : [{ p: 0.5, r: 10 }, { p: 0.75, r: 5 }];
  item.ramp = steps.map((s) => ({ r: s.r, pct: s.p }));
  for (const p of members) {
    const per = item.per[p.id];
    if (!per.kg || per.kg < 20) continue; // charges légères : pas besoin de séries d'approche
    const pex = exById[per.ex] || ex;
    const seen = new Set();
    per.ramp = steps.map((s) => {
      const r = roundLoad(per.kg * s.p, pex.lt, place);
      return r ? { r: s.r, kg: r.kg, lt: pex.lt } : null;
    }).filter((x) => x && x.kg < per.kg && !seen.has(x.kg) && seen.add(x.kg));
    if (!per.ramp.length) delete per.ramp;
  }
}

// ---------- Temps ----------
function workSec(item) {
  const per = item.unit === "sec" ? (item.sec || 30) : (item.reps || 10) * SPR;
  return per * (item.uni ? 2 : 1) + 10;
}
const rampSec = (item) => (item.ramp ? item.ramp.reduce((s, x) => s + x.r * 2.5 + 50, 0) : 0);

export function groupSec(gr) {
  if (gr.kind === "circuit") {
    const round = gr.items.reduce((s, it) => s + workSec(it) + gr.restEx, 0);
    return gr.rounds * round + (gr.rounds - 1) * gr.restRound + 45;
  }
  if (gr.kind === "superset") {
    const [a, b] = gr.items;
    return gr.sets * (workSec(a) + workSec(b) + 15 + gr.rest) - gr.rest + 60 + rampSec(a);
  }
  const it = gr.items[0];
  return it.sets * (workSec(it) + it.rest) - it.rest + 60 + rampSec(it);
}

// ---------- Échauffement et retour au calme ----------
const CARDIO_ORDER = [["bike", "Vélo"], ["rower", "Rameur"], ["skierg", "SkiErg"], ["airbike", "Air bike"], ["treadmill", "Tapis de course"], ["rope", "Corde à sauter"], ["run", "Footing"]];
export function cardioWarm(place) {
  for (const [k, n] of CARDIO_ORDER) if (eqOn(place, k)) return n + ", effort léger"; // ex. « Vélo, effort léger » : clé de traduction
  return "Jumping jacks et montées de genoux";
}

export function warmup(place, patterns, minutes, R) {
  const total = Math.round(minutes * 60);
  const cardio = Math.round(total * 0.45 / 15) * 15;
  const items = [{ n: cardioWarm(place), sec: Math.max(60, cardio) }];
  let left = total - items[0].sec;
  const pool = R.shuffle(MOBILITY.filter((m) => m.t === "w" && (m.z.includes("*") || m.z.some((z) => patterns.includes(z)))));
  pool.sort((a, b) => (b.z.some((z) => patterns.includes(z)) ? 1 : 0) - (a.z.some((z) => patterns.includes(z)) ? 1 : 0));
  for (const m of pool) {
    if (left < 25) break;
    items.push({ n: m.n, sec: m.sec });
    left -= m.sec;
  }
  return items;
}

export function cooldown(patterns, minutes, R) {
  let left = Math.round(minutes * 60);
  const pool = MOBILITY.filter((m) => m.t === "s" && (m.z.includes("*") || m.z.some((z) => patterns.includes(z))));
  const specific = R.shuffle(pool.filter((m) => m.z.some((z) => patterns.includes(z))));
  const generic = pool.filter((m) => !m.z.some((z) => patterns.includes(z)));
  const items = [];
  for (const m of specific.concat(generic)) {
    if (left < 30) break;
    let sec = m.uni ? m.sec * 2 : m.sec;
    if (sec > left + 15) {
      if (items.length) continue;
      sec = Math.max(30, Math.round(left / 15) * 15);
    }
    items.push({ n: m.n, side: !!m.uni, sec });
    left -= sec;
  }
  return items;
}

// ---------- Génération ----------
// Réordonne les blocs pour éviter les mêmes muscles deux blocs de suite (le premier bloc ne bouge pas).
export function reorder(groups) {
  if (groups.length < 3) return;
  const blocks = groups.map((gr) => gr.items.map((it) => it.ty || itemType(it, exById)));
  const order = spreadBlocks(blocks.map((b, i) => Object.assign(b.slice(), { i })));
  const copy = groups.slice();
  order.forEach((b, k) => (groups[k] = copy[b.i]));
}

export const genStrength = (args) => bestCoverage(genStrengthCore, args, exById);
// cap : nombre de séries maximum au départ (0 = sans limite), pour laisser de la place à toutes les zones.
function genStrengthCore({ members, place, params, seed }, cap) {
  const R = rng(seed);
  const capSets = (n) => (cap ? Math.min(n, cap) : n);
  const type = params.type || "hypertrophie";
  const focus = params.focus || "full";
  const readiness = params.readiness || "normal";
  const D = clamp(Math.round(params.duration || 45), 10, 120);
  const g = groupCtx(members);
  const loadedAvail = ["bb", "db", "kb", "cable", "machines"].some((k) => eqOn(place, k));
  const ctx = { R, type, focus, readiness, members, place, g, loadedAvail, short: D <= 15 };
  const post = postureActive(members, params);
  const { zones } = zonesOf(params);
  const wuMin = D <= 15 ? 3 : D <= 30 ? 5 : D <= 60 ? 7 : 8;
  const cdMin = D <= 15 ? 1.5 : D <= 30 ? 3 : D <= 60 ? 4 : 5;
  let budget = D * 60 - wuMin * 60 - cdMin * 60;
  const used = new Set();
  // Option posture : le bloc correctif est réservé d'abord, le reste de la séance se construit dans le temps qui reste.
  const corr = post && D > 20 ? correctiveGroup(ctx, used, { sets: D >= 45 ? 3 : 2, lowerDone: zones.includes("fessiers") }) : null;
  const corrSec = corr ? groupSec(corr) : 0;
  budget -= corrSec;
  const groups = [];
  let spent = 0;
  const maxSets = type === "force" ? 6 : 5;
  const ramp = D >= 30;
  const mark = (unit) => { used.add(unit.id); };
  // Types de mouvements à couvrir : zones choisies, un type de chaque zone à tour de rôle, jamais deux fois le même.
  const corrTypes = corr ? corr.items.map((it) => itemType(it, exById)) : [];
  const avail = typePlan(params, corrTypes, { posture: post }).filter((ty) => typeCands(ty, ctx, used).length);
  const done = new Set(); // types déjà dans la séance

  // Exercices isolés, un par type, tant qu'il reste du temps.
  const singles = (types, minLeft = 120) => {
    let i = 0;
    for (const ty of types) {
      if (spent >= budget - minLeft) break;
      if (done.has(ty)) continue;
      const unit = pickType(ty, ctx, used, i++);
      if (!unit) continue;
      const isAcc = ACC.has(TYPE_PAT[ty]);
      const spec = typeSpec(type === "hyperset" ? "hypertrophie" : type, g.minLevel, isAcc, readiness, ctx.short);
      const item = buildTyped(unit, ty, spec, ctx);
      if (readiness === "haut" && groups.length < 2 && !isAcc) item.sets = Math.min(maxSets, item.sets + 1);
      item.sets = capSets(item.sets);
      const gr = { kind: "single", items: [item] };
      if (groups.length === 0 && ramp) addRamp(item, members, place, type);
      let t = groupSec(gr);
      while (t > budget - spent + 45 && item.sets > 2) { item.sets--; t = groupSec(gr); }
      if (t > budget - spent + 45 && groups.length > 0) continue;
      mark(unit);
      done.add(ty);
      groups.push(gr);
      spent += t;
    }
  };

  // Secours : exercices choisis par schéma moteur, sans répéter un type.
  const singlesBySlots = (slots) => {
    for (const slot of slots) {
      if (spent >= budget - 120) break;
      const unit = pickUnit(slot, ctx, used, groups.length, null, (u) => !done.has(typeOf(u)));
      if (!unit) continue;
      const ty = typeOf(unit);
      const spec = typeSpec(type === "hyperset" || type === "circuit" ? "hypertrophie" : type, g.minLevel, ACC.has(unit.p), readiness, ctx.short);
      const item = buildTyped(unit, ty, spec, ctx);
      const gr = { kind: "single", items: [item] };
      let t = groupSec(gr);
      while (t > budget - spent + 45 && item.sets > 2) { item.sets--; t = groupSec(gr); }
      if (t > budget - spent + 45 && groups.length > 0) continue;
      mark(unit); done.add(ty); groups.push(gr); spent += t;
    }
  };

  // Construit un circuit qui tient dans le temps donné (types tous différents).
  const circuit = (types, tBudget) => {
    const restRound = (tBudget < 600 ? 45 : 90) + (readiness === "bas" ? 30 : 0);
    const items = [];
    for (const ty of types) {
      if (items.length >= 6) break;
      if (done.has(ty)) continue;
      const unit = pickType(ty, ctx, used, items.length);
      if (!unit) continue;
      mark(unit);
      items.push(buildTyped(unit, ty, typeSpec(type, g.minLevel, false, readiness), ctx));
    }
    if (!items.length) return null;
    let best = null;
    // Zones couvertes par les exercices retenus : un circuit plus court qui laisse une zone de côté est pénalisé.
    const allZ = new Set(items.map((it) => zoneOfType[it.ty]));
    for (let n = Math.min(2, items.length); n <= items.length; n++) {
      const sub = items.slice(0, n);
      const missing = allZ.size - new Set(sub.map((it) => zoneOfType[it.ty])).size;
      const round = sub.reduce((s, it) => s + workSec(it) + 15, 0);
      for (let rounds = 1; rounds <= 6; rounds++) {
        const t = rounds * round + (rounds - 1) * restRound + 45;
        const pen = Math.abs(tBudget - t) + (n < 3 ? 90 : 0) + (rounds < 2 ? 240 : 0) + (rounds > 5 ? 30 : 0) + (t > tBudget + 30 ? 120 : missing * 60);
        if (!best || pen < best.pen) best = { n, rounds, pen };
      }
    }
    items.slice(best.n).forEach((it) => used.delete(it.fam ? "fam:" + it.fam : it.ex));
    const kept = items.slice(0, best.n);
    kept.forEach((it) => done.add(it.ty));
    return { kind: "circuit", items: kept, restEx: 15, restRound, rounds: best.rounds };
  };

  if (type === "circuit") {
    const two = budget > 2400 && avail.length >= 6;
    const A = circuit(avail, two ? budget / 2 : budget);
    if (A) { groups.push(A); spent += groupSec(A); }
    if (two) {
      const Bc = circuit(avail.filter((ty) => !done.has(ty)), budget - spent);
      if (Bc && Bc.items.length >= 2) { groups.push(Bc); spent += groupSec(Bc); }
      else if (Bc) { Bc.items.forEach((it) => { used.delete(it.fam ? "fam:" + it.fam : it.ex); done.delete(it.ty); }); }
    }
  } else if (type === "hyperset") {
    // Paires complémentaires : antagonistes, ou un exercice du haut et un du bas.
    let i = 0;
    for (const pr of pairUp(avail)) {
      if (spent >= budget - 150) break;
      const units = pr.map((ty) => pickType(ty, ctx, used, i++));
      if (units.some((u) => !u)) continue;
      units.forEach(mark);
      const specs = pr.map((ty) => typeSpec(type, g.minLevel, ACC.has(TYPE_PAT[ty]), readiness, ctx.short));
      const items = pr.map((ty, k) => buildTyped(units[k], ty, specs[k], ctx));
      items.forEach((x) => (x.sets = capSets(items[0].sets)));
      const gr = items.length === 2 ? { kind: "superset", items, sets: items[0].sets, rest: specs[0].rest } : { kind: "single", items };
      if (groups.length === 0 && ramp) addRamp(items[0], members, place, type);
      const setsOf = () => (gr.kind === "superset" ? gr.sets : items[0].sets);
      const setTo = (n) => { if (gr.kind === "superset") gr.sets = n; items.forEach((x) => (x.sets = n)); };
      let t = groupSec(gr);
      while (t > budget - spent + 45 && setsOf() > 2) { setTo(setsOf() - 1); t = groupSec(gr); }
      if (t > budget - spent + 45 && groups.length > 0) { units.forEach((u) => used.delete(u.id)); continue; }
      pr.forEach((ty) => done.add(ty));
      groups.push(gr);
      spent += t;
    }
  } else {
    singles(avail);
  }
  // Groupe très contraint (matériel, zones à ménager) : on élargit à tous les schémas.
  if (!groups.length) {
    if (type === "circuit") {
      const A = circuit(typePlan({ focus: "full" }).filter((ty) => typeCands(ty, ctx, used).length), budget);
      if (A) { groups.push(A); spent += groupSec(A); }
    } else singles(typePlan({ focus: "full" }));
    if (!groups.length) singlesBySlots(ALL_SLOTS);
  }
  // Blocs réordonnés pour ne pas solliciter les mêmes muscles deux blocs de suite (le premier reste en tête).
  reorder(groups);

  if (corr) { budget += corrSec; groups.push(corr); spent += corrSec; }
  // Temps restant : on ajoute des séries (ou des tours) là où c'est utile (tirage d'abord avec l'option posture).
  if (type !== "circuit") {
    let changed = true;
    while (budget - spent > 100 && changed) {
      changed = false;
      for (const gr of post ? pullFirst(groups) : groups) {
        const cur = gr.kind === "superset" ? gr.sets : gr.items[0].sets;
        if (cur >= maxSets) continue;
        const before = groupSec(gr);
        if (gr.kind === "superset") { gr.sets++; gr.items.forEach((x) => (x.sets = gr.sets)); } else gr.items[0].sets++;
        const dt = groupSec(gr) - before;
        if (dt > budget - spent + 30) {
          if (gr.kind === "superset") { gr.sets--; gr.items.forEach((x) => (x.sets = gr.sets)); } else gr.items[0].sets--;
          continue;
        }
        spent += dt; changed = true;
        if (budget - spent <= 100) break;
      }
    }
  }
  // Toutes les zones choisies sont couvertes et il reste du temps : on ne répète pas un type, la séance est plus courte.
  const zonesShort = budget - spent > 300 && avail.every((ty) => done.has(ty));
  if (corr) {
    // Le bloc posture reste en fin de partie principale ; on vise environ 3 séries de tirage pour 2 de poussée.
    groups.splice(groups.indexOf(corr), 1);
    groups.push(corr);
    spent += balance(groups, maxSets, Math.max(0, budget - spent + 30));
  }
  if (post) addCues(groups);

  const patterns = [...new Set(groups.flatMap((gr) => gr.items.map((it) => exById[it.ex].p)))];
  // Le temps non utilisé par le bloc principal revient au retour au calme.
  // Circuit qui déborde de plus d'une minute : un tour de moins (au moins un tour).
  if (type === "circuit") for (const gr of groups) {
    while (gr.kind === "circuit" && gr.rounds > 1 && spent + (wuMin + cdMin) * 60 > D * 60 + 60) { const b = groupSec(gr); gr.rounds--; spent += groupSec(gr) - b; }
  }
  // Séance courte dont le bloc principal déborde : échauffement et retour au calme raccourcis (2 min et 1 min au moins).
  let wuUse = wuMin, cdUse = cdMin;
  const over = (spent + wuMin * 60 + cdMin * 60 - D * 60) / 60;
  if (over > 0.5 && D <= 20) {
    wuUse = Math.max(2, wuMin - Math.ceil(over));
    cdUse = Math.max(1, cdMin - Math.max(0, over - (wuMin - wuUse)));
  }
  const cdSec = Math.max(cdUse * 60, Math.min(cdUse * 60 + 240, D * 60 - wuUse * 60 - spent));
  const warm = post ? postureWarm(place, patterns, wuUse, R) : warmup(place, patterns, wuUse, R);
  const cool = post ? postureCool(patterns, cdSec / 60, R) : cooldown(patterns, cdSec / 60, R);
  const est = warm.reduce((s, x) => s + x.sec, 0) + spent + cool.reduce((s, x) => s + x.sec, 0);
  const typeName = FORCE_TYPES.find((t) => t.k === type).n;
  return {
    short: est < D * 60 * 0.85, shortZones: zonesShort && est < D * 60 * 0.85,
    module: "force", seed, params: { ...params, duration: D }, title: typeName + " · " + focusLabel(params),
    members: members.map((p) => p.id), placeId: place.id, est,
    warm, groups, cool, posture: post ? { who: postureMembers(members).map((p) => p.id), ...pullPush(groups) } : undefined,
  };
}

// Un exercice de renforcement isolé (utilisé par le module WOD pour sa partie « renfo »).
export function strengthItem(patterns, type, members, place, R, avoid = [], readiness = "normal", custom = null) {
  const g = groupCtx(members);
  const loadedAvail = ["bb", "db", "kb", "cable", "machines"].some((k) => eqOn(place, k));
  const ctx = { R, type, readiness, members, place, g, loadedAvail };
  const used = new Set(avoid);
  const unit = custom && custom.unitFilter
    ? (() => { const c = candidates(patterns, members, place, g, used).filter(custom.unitFilter); return c.length ? R.weighted(c, (u) => unitWeight(u, ctx, 0)) : null; })()
    : pickUnit(patterns, ctx, used, 0);
  if (!unit) return null;
  const spec = { ...typeSpec(type, g.minLevel, false, readiness), ...(custom && custom.spec ? custom.spec : {}) };
  const item = buildItem(unit, spec, patterns, ctx);
  if (!custom || custom.ramp !== false) addRamp(item, members, place, type);
  return item;
}
export const isLoadedEx = (id) => { const e = exById[id]; return !!e && ["bb", "db", "db1", "kb", "kb1"].includes(e.lt); };

// Refait un exercice déjà prescrit (séance favorite) pour les personnes présentes : même exercice, mêmes séries,
// répétitions et repos ; charges recalculées d'après les repères actuels de chacun.
// short : séance courte (mêmes règles qu'à la génération, sinon les répétitions changent à la séance refaite).
export function replayItem(it, members, place, R, type, readiness = "normal", short = false) {
  const ex = exById[it.ex];
  const g = groupCtx(members);
  const loadedAvail = ["bb", "db", "kb", "cable", "machines"].some((k) => eqOn(place, k));
  const ctx = { R, type, readiness, members, place, g, loadedAvail, used: new Set(), short };
  const first = it.per ? Object.values(it.per)[0] : null;
  const reps = it.reps || (first && first.reps) || 10;
  // Double progression : la séance refaite garde la fourchette d'origine pour suivre la progression de chacun.
  const orig = it.per && Object.values(it.per).find((x) => x && x.rng);
  // Fourchette d'origine (et non les répétitions déjà ajustées), sinon une charge trop légère fait grimper les
  // répétitions à chaque séance refaite.
  const spec = { reps: orig && !it.manual ? orig.rng.slice() : [reps, reps], rir: it.rir ?? 2, sets: it.sets, rest: it.rest };
  if (orig) ctx.rng = orig.rng;
  if (orig && it.r0 && !it.manual) ctx.fixedReps = it.r0;
  // Famille au poids du corps : seulement si chacun a une variante faisable ici ; sinon exercice + remplacements.
  const famOk = it.fam && members.every((p) => familyVariants(it.fam, p, place).length > 0);
  const unit = famOk ? { kind: "fam", fam: it.fam, rep: ex, id: "fam:" + it.fam } : { kind: "ex", id: ex.id, ex, p: ex.p };
  const fresh = buildItem(unit, spec, it.slot || [ex.p], ctx);
  fresh.sets = it.sets; fresh.rest = it.rest; fresh.rir = spec.rir;
  if (it.ty) fresh.ty = it.ty;
  if (it.emom) fresh.emom = it.emom;
  if (it.sec) for (const per of Object.values(fresh.per)) if (per.sec) per.sec = it.sec;
  if (famOk) {
    // Même variante qu'avant pour les personnes qui avaient fait la séance (si elle reste faisable ici).
    for (const p of members) {
      const old = it.per && it.per[p.id];
      if (old && familyVariants(it.fam, p, place).some((e) => e.id === old.ex)) fresh.per[p.id] = { ...old };
    }
    fresh.ex = fresh.per[members[0].id].ex;
    fresh.reps = fresh.per[members[0].id].reps || null;
    fresh.sec = fresh.per[members[0].id].sec || null;
  }
  if (it.manual) {
    fresh.manual = true;
    // Charges fixées à la main : conservées pour les personnes qui les avaient.
    for (const p of members) {
      const old = it.per && it.per[p.id], cur = fresh.per[p.id];
      if (old && old.ex === cur.ex) { if (old.kg) { cur.kg = old.kg; cur.side = old.side; delete cur.info; } if (old.reps) cur.reps = old.reps; }
    }
  }
  if (it.ramp) addRamp(fresh, members, place, type);
  return fresh;
}

// Remplace un exercice par un autre du même schéma, compatible avec le lieu et les personnes.
export function swapItem(plan, gi, ii, members, place) {
  const gr = plan.groups[gi];
  const item = gr.items[ii];
  const R = rng((plan.seed + 7919 * (gi + 1) + 104729 * (ii + 1) + Date.now()) >>> 0);
  const g = groupCtx(members);
  const loadedAvail = ["bb", "db", "kb", "cable", "machines"].some((k) => eqOn(place, k));
  const ctx = { R, type: plan.params.type, readiness: plan.params.readiness, members, place, g, loadedAvail };
  const used = new Set();
  for (const G of plan.groups) for (const it of G.items) used.add(it.fam ? "fam:" + it.fam : it.ex);
  const currentId = item.fam ? "fam:" + item.fam : item.ex;
  // Même type de mouvement d'abord (un incliné reste un incliné) ; sinon un type absent de la séance, jamais un doublon.
  const ty = itemType(item, exById);
  const taken = new Set(plan.groups.flatMap((G) => G.items.map((x) => itemType(x, exById))));
  const unit = pickUnit(item.slot, ctx, used, 5, currentId, (u) => typeOf(u) === ty)
    || pickUnit(item.slot, ctx, used, 5, currentId, (u) => !taken.has(typeOf(u)));
  if (!unit) return false;
  const spec = { reps: [item.reps || 10, item.reps || 10], sets: item.sets, rir: item.rir, rest: item.rest };
  const isAcc = item.slot.every((p) => ACC.has(p));
  const base = typeSpec(plan.params.type, g.minLevel, isAcc, plan.params.readiness);
  // Séance définie à la main : on garde les répétitions et le repos choisis.
  if (!item.manual) spec.reps = base.reps;
  const fresh = buildItem(unit, spec, item.slot, ctx);
  fresh.ty = typeOf(unit);
  fresh.sets = item.sets;
  if (item.manual) { fresh.manual = true; fresh.rest = item.rest; }
  if (item.ramp) addRamp(fresh, members, place, plan.params.type);
  gr.items[ii] = fresh;
  return true;
}

// Texte de prescription pour une personne (traduit, dans l'unité choisie).
export function perText(item, per) {
  const ex = exById[per.ex] || exById[item.ex];
  let out = "";
  if (per.sec) out = t("{n} s", { n: per.sec });
  else if (per.reps) out = t("{n} rép.", { n: per.reps });
  if (ex && ex.uni) out += " " + t("par côté");
  const lt = per.lt || (ex && ex.lt);
  if (per.kg !== undefined && per.kg !== null) out += " · " + wFmt(per.kg, lt === "db" || lt === "kb");
  else if (per.label) out += " · " + per.label;
  return out;
}

// Titre d'une séance de force dans la langue courante.
export function forceTitle(params) {
  const ty = FORCE_TYPES.find((x) => x.k === params.type) || FORCE_TYPES[1];
  return t(ty.n) + " · " + focusLabel(params);
}

export { fmtKg };
