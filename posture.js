// Vamoz — option Posture (haut du dos voûté, bas du dos creusé) : appliquée aux séances de musculation et Super Set,
// jamais aux WOD. Repères du comité d'experts (27/11/2026) : échauffement postural, bloc correctif (haut du dos + gainage
// ou fessiers), environ 3 séries de tirage pour 2 de poussée, pectoraux et épaules conservés avec étirement des pectoraux,
// séance « Mobilité posture » d'environ 10 min les jours sans entraînement.
import { MOBILITY } from "./data.js";
import { rng, eqOn } from "./engine.js";
import { candidates, buildItem, groupSec, cooldown, cardioWarm, exById } from "./strength.js";
import { typeOf } from "./zones.js";

const mob = Object.fromEntries(MOBILITY.map((m) => [m.id, m]));

// Personnes du groupe qui ont activé l'option.
export const postureMembers = (members) => members.filter((p) => p && p.posture);
// L'option s'applique si au moins une personne l'a activée, sauf si elle est coupée pour cette séance.
export const postureActive = (members, params) => !(params && params.posture === false) && postureMembers(members).length > 0;

// Exercices correctifs : haut du dos (rétraction des omoplates, arrière d'épaules) et bas du dos (gainage antérieur, fessiers).
export const BACK_IDS = ["face_pull", "band_pull_apart", "rear_delt_fly", "ytw"];
const CORE_IDS = ["dead_bug", "bird_dog"];
const GLUTE_IDS = ["hip_thrust_db", "hip_thrust_bb"];
const PULL = new Set(["pull_h", "pull_v"]);
const PUSH = new Set(["push_h", "push_v"]);

function pickFrom(ids, ctx, used) {
  const pats = [...new Set(ids.map((id) => (id === "fam:bridge" ? "glutes" : exById[id].p)))];
  const pool = candidates(pats, ctx.members, ctx.place, ctx.g, used).filter((u) => ids.includes(u.id));
  if (!pool.length) return null;
  // Ordre de préférence de la liste, avec un peu de variété et en évitant ce qui a été fait récemment.
  return ctx.R.weighted(pool, (u) => (ids.length - ids.indexOf(u.id)) * (ctx.g.recentForce.has(u.kind === "ex" ? u.id : "") ? 0.3 : 1));
}

// Bloc posture : un exercice du haut du dos enchaîné avec du gainage ou des fessiers (une seule paire, 2 à 3 tours).
export function correctiveGroup(ctx, used, opts = {}) {
  const spec = { reps: [10, 12], sets: opts.sets || 2, rir: 3, rest: 30 };
  if (ctx.readiness === "bas") spec.sets = 2;
  const back = pickFrom(BACK_IDS, ctx, used);
  if (!back) return null;
  used.add(back.id);
  const A = buildItem(back, spec, ["shoulders"], ctx);
  A.sets = spec.sets;
  A.ty = typeOf(back);
  if (opts.short) return { kind: "single", items: [A], posture: true };
  // Fessiers seulement avec une charge (hip thrust) ; sinon gainage antérieur (dead bug, bird dog), plus court.
  const second = (!opts.lowerDone && ctx.R.chance(0.5) && pickFrom(GLUTE_IDS, ctx, used)) || pickFrom(CORE_IDS, ctx, used);
  if (!second) return { kind: "single", items: [A], posture: true };
  used.add(second.id);
  const B = buildItem(second, spec, [second.id === "fam:bridge" ? "glutes" : exById[second.id].p], ctx);
  B.sets = spec.sets;
  B.ty = typeOf(second);
  return { kind: "superset", items: [A, B], sets: spec.sets, rest: spec.rest, posture: true };
}

// Séries de tirage et de poussée d'une séance (le bloc posture compte comme du tirage pour le haut du dos).
export function pullPush(groups) {
  let pull = 0, push = 0;
  for (const gr of groups) {
    const sets = gr.kind === "circuit" ? gr.rounds : gr.kind === "superset" ? gr.sets : null;
    for (const it of gr.items) {
      const p = exById[it.ex] ? exById[it.ex].p : null;
      const n = sets != null ? sets : it.sets;
      if (PULL.has(p) || BACK_IDS.includes(it.ex)) pull += n;
      else if (PUSH.has(p)) push += n;
    }
  }
  return { pull, push };
}
const hasPull = (gr) => gr.items.some((it) => PULL.has(exById[it.ex].p) || BACK_IDS.includes(it.ex));
const pushOnly = (gr) => gr.kind === "single" && PUSH.has(exById[gr.items[0].ex].p);
// Ordre de remplissage du temps restant : d'abord les groupes avec du tirage.
export const pullFirst = (groups) => groups.slice().sort((a, b) => (hasPull(b) ? 1 : 0) - (hasPull(a) ? 1 : 0));

// Viser au moins 3 séries de tirage pour 2 de poussée, sans descendre sous 3 séries par exercice de poussée,
// dans la limite du temps disponible (allow, en secondes). Renvoie le temps ajouté.
const setsOf = (gr) => (gr.kind === "superset" ? gr.sets : gr.items[0].sets);
function bump(gr, d) { if (gr.kind === "superset") { gr.sets += d; gr.items.forEach((x) => (x.sets = gr.sets)); } else gr.items[0].sets += d; }
export function balance(groups, maxSets, allow) {
  let added = 0;
  for (let i = 0; i < 8; i++) {
    const { pull, push } = pullPush(groups);
    if (!push || pull * 2 >= push * 3) break;
    const up = groups.find((gr) => gr.kind !== "circuit" && hasPull(gr) && (gr.posture || gr.kind === "single") && setsOf(gr) < (gr.posture ? 4 : maxSets));
    const down = groups.find((gr) => pushOnly(gr) && gr.items[0].sets > 3);
    if (!up && !down) break;
    const before = groups.reduce((s, gr) => s + groupSec(gr), 0);
    if (up) bump(up, 1);
    if (down) bump(down, -1);
    const dt = groups.reduce((s, gr) => s + groupSec(gr), 0) - before;
    if (added + dt > allow) { if (up) bump(up, -1); if (down) bump(down, 1); break; }
    added += dt;
  }
  return added;
}

// Consignes de posture sur les exercices à risque (affichées dans la séance).
export const CUES = {
  push_h: "Posture : omoplates serrées et basses, épaules loin des oreilles. Entre les séries, étire les pectoraux 20 s contre un mur.",
  push_v: "Posture : côtes basses et fessiers serrés pour ne pas cambrer, omoplates basses.",
  brace: "Posture : gaine avant chaque répétition (inspire, serre le ventre), dos neutre, sans creuser le bas du dos.",
};
const LOADED_LOWER = new Set(["squat", "hinge", "lunge"]);
export function addCues(groups) {
  for (const gr of groups) {
    if (gr.posture) continue;
    for (const it of gr.items) {
      const e = exById[it.ex];
      if (!e) continue;
      if (e.p === "push_h") it.pc = CUES.push_h;
      else if (e.p === "push_v") it.pc = CUES.push_v;
      else if (LOADED_LOWER.has(e.p) && ["bb", "db", "kb", "kb1", "db1"].includes(e.lt)) it.pc = CUES.brace;
    }
  }
}

// ---------- Échauffement et retour au calme ----------
const dr = (id, sec) => ({ n: mob[id].n, sec, side: false });
const both = (id, perSide) => ({ n: mob[id].n, sec: perSide * 2, side: true });

// Échauffement postural (environ 5 min) : un peu de cardio, puis ouverture du haut du dos et activation du gainage et des fessiers.
export function postureWarm(place, patterns, minutes, R) {
  const total = Math.round(minutes * 60);
  const drills = [
    dr("thor_ext", 60), dr("wall_slide", 45),
    eqOn(place, "band") ? dr("band_apart_warm", 40) : dr("ytw_warm", 45),
    dr("glute_act", 45), dr("pelvic_tilt", 40), dr("chin_tuck", 30),
  ];
  let left = total - 45;
  const chosen = [];
  for (const d of drills) if (d.sec <= left) { chosen.push(d); left -= d.sec; }
  let cardio = 45 + left;
  const extra = [];
  if (cardio > 90) {
    let more = cardio - 90;
    cardio = 90;
    const pool = R.shuffle(MOBILITY.filter((m) => m.t === "w" && !m.z.includes("*") && m.z.some((z) => patterns.includes(z)) && m.id !== "cat_cow"));
    for (const m of pool) { if (more < 25) break; if (m.sec <= more + 10) { extra.push({ n: m.n, sec: m.sec }); more -= m.sec; } }
    cardio += Math.max(0, more);
  }
  return [{ n: cardioWarm(place), sec: Math.round(cardio / 15) * 15 || 45 }, ...chosen, ...extra];
}

// Retour au calme : étirement des pectoraux et des fléchisseurs de hanche en premier, puis le reste selon la séance.
export function postureCool(patterns, minutes, R) {
  const total = Math.round(minutes * 60);
  const per = total >= 240 ? 45 : 30;
  const first = [both("pec_wall", per), both("hip_flexor", per)];
  const used = first.reduce((s, x) => s + x.sec, 0);
  const rest = total - used >= 45 ? cooldown(patterns, (total - used) / 60, R).filter((x) => x.n !== mob.pec_wall.n && x.n !== mob.hip_flexor.n) : [];
  return [...first, ...rest];
}

// ---------- Séance « Mobilité posture » (jours sans entraînement) ----------
export const MOBILITY_MIN = 10;
export function genMobility({ members, place, params, seed }) {
  const R = rng(seed);
  const items = [
    dr("cat_cow", 40), dr("thor_ext", 60), both("open_book", 40), dr("wall_slide", 45), dr("chin_tuck", 30),
    dr("breath_9090", 60), dr("deadbug_slow", 45), dr("glute_act", 45), both("hip_flexor", 45), both("pec_wall", 45), dr("child_pose", 30),
  ];
  // Un peu de variété d'une fois sur l'autre : livre ouvert ou rotations à quatre pattes, Y-T-W ou glissements au mur.
  if (R.chance(0.5)) items[2] = both("thoracic_rot", 30);
  if (R.chance(0.5)) items[3] = dr("ytw_warm", 45);
  const est = items.reduce((s, x) => s + x.sec, 0);
  return {
    module: "mobilite", seed, params: { ...(params || {}), duration: MOBILITY_MIN }, title: "Mobilité posture",
    members: members.map((p) => p.id), placeId: place.id, est, items, warm: [], cool: [],
  };
}
