// Vamoz — module Super Set : chaque bloc associe deux exercices antagonistes enchaînés (A1 puis A2 sans pause,
// repos après la paire). Plus de travail en moins de temps, les muscles d'une paire récupérant pendant que l'autre travaille.
import { rng, clamp, eqOn, groupCtx, levelOf } from "./engine.js";
import { pickUnit, buildItem, addRamp, groupSec, warmup, cooldown, exById, ACC } from "./strength.js";
import { postureActive, correctiveGroup, balance, addCues, postureWarm, postureCool, pullPush, postureMembers } from "./posture.js";

export const SS_FOCI = [
  { k: "full", n: "Corps entier" },
  { k: "haut", n: "Haut du corps" },
  { k: "bas", n: "Bas du corps" },
  { k: "hautbas", n: "Haut et bas alternés", d: "Chaque paire associe un exercice du haut et un du bas : aucun muscle ne travaille deux fois de suite." },
  { k: "bras", n: "Bras et épaules" },
];
export const SS_GOALS = [
  { k: "force", n: "Force", d: "4 à 6 répétitions lourdes, 2 min de repos après chaque paire" },
  { k: "muscle", n: "Muscle", d: "8 à 12 répétitions, 75 s de repos après chaque paire" },
  { k: "densite", n: "Densité", d: "12 à 15 répétitions, 45 s de repos après chaque paire : un maximum de travail en peu de temps" },
];

// Paires antagonistes par zone (schémas moteurs). Les premières sont prioritaires.
const PAIRS = {
  full: [[["push_h"], ["pull_h"]], [["squat"], ["hinge", "glutes"]], [["push_v"], ["pull_v", "pull_h"]], [["lunge"], ["glutes", "hinge"]], [["push_h", "push_v"], ["pull_v", "pull_h"]], [["squat", "lunge"], ["hinge", "glutes"]]],
  haut: [[["push_h"], ["pull_h"]], [["push_v"], ["pull_v"]], [["push_h", "push_v"], ["pull_v", "pull_h"]], [["push_v", "push_h"], ["pull_h", "pull_v"]]],
  bas: [[["squat"], ["hinge"]], [["lunge"], ["glutes", "hinge"]], [["squat", "lunge"], ["hinge", "glutes"]], [["lunge", "squat"], ["glutes"]]],
  hautbas: [[["squat"], ["pull_v", "pull_h"]], [["hinge", "glutes"], ["push_v", "push_h"]], [["lunge"], ["push_h", "push_v"]], [["glutes", "hinge"], ["pull_h", "pull_v"]], [["squat", "lunge"], ["push_v", "push_h"]]],
  bras: [[["push_v"], ["pull_v", "pull_h"]], [["arms_bi"], ["arms_tri"]], [["shoulders"], ["pull_h", "pull_v"]], [["arms_tri"], ["arms_bi"]], [["push_h"], ["shoulders"]]],
};
// Paires d'accessoires pour finir quand il reste du temps.
const ACC_PAIRS = {
  full: [[["arms_bi"], ["arms_tri"]], [["core"], ["core_rot", "carry"]], [["shoulders"], ["core"]], [["calves"], ["core_rot"]]],
  haut: [[["arms_bi"], ["arms_tri"]], [["shoulders"], ["core"]], [["arms_tri"], ["arms_bi"]], [["core"], ["core_rot"]]],
  bas: [[["calves"], ["core"]], [["core_rot"], ["core"]], [["calves"], ["carry", "core_rot"]]],
  hautbas: [[["arms_bi"], ["calves"]], [["arms_tri"], ["core"]], [["shoulders"], ["core_rot"]]],
  bras: [[["arms_bi"], ["arms_tri"]], [["shoulders"], ["core"]], [["arms_bi"], ["arms_tri"]]],
};
const FALLBACK = [[["push_h", "push_v"], ["pull_h", "pull_v"]], [["squat", "lunge"], ["hinge", "glutes"]], [["core"], ["core_rot", "carry"]], [["arms_bi"], ["arms_tri"]], [["shoulders"], ["calves"]]];

// Prescription par objectif. rir : répétitions gardées en réserve (RPE = 10 − rir).
function spec(goal, isAcc, level, readiness) {
  let s;
  if (goal === "force") s = isAcc ? { reps: [8, 10], sets: 3, rir: 2, rest: 75 } : { reps: level === 1 ? [6, 8] : [4, 6], sets: 4, rir: 2, rest: 120 };
  else if (goal === "densite") s = isAcc ? { reps: [15, 20], sets: 3, rir: 3, rest: 30 } : { reps: [12, 15], sets: 3, rir: 3, rest: 45 };
  else s = isAcc ? { reps: [10, 15], sets: 3, rir: 2, rest: 60 } : { reps: [8, 12], sets: 3, rir: 2, rest: 75 };
  s = { ...s, reps: s.reps.slice() };
  if (readiness === "bas") { s.rir += 1; s.sets = Math.max(2, s.sets - 1); }
  return s;
}

export const rpeOf = (item) => 10 - (item.rir ?? 2);

export function genSuperset({ members, place, params, seed }) {
  const R = rng(seed);
  const goal = params.goal || "muscle";
  const focus = PAIRS[params.focus] ? params.focus : "full";
  const readiness = params.readiness || "normal";
  const D = clamp(Math.round(params.duration || 45), 15, 90);
  const warmOn = params.warm !== false, coolOn = params.cool !== false;
  const g = groupCtx(members);
  const loadedAvail = ["bb", "db", "kb", "cable", "machines"].some((k) => eqOn(place, k));
  const type = goal === "force" ? "force" : "hyperset";
  const ctx = { R, type, readiness, members, place, g, loadedAvail, short: D <= 20, ss: true };
  const post = postureActive(members, params);
  const wuMin = warmOn ? (D <= 20 ? 4 : D <= 30 ? 5 : 7) : 0;
  const cdMin = coolOn ? (D <= 30 ? 2 : 3) : 0;
  let budget = D * 60 - wuMin * 60 - cdMin * 60;
  const used = new Set();
  // Option posture : bloc correctif réservé d'abord (paire haut du dos + gainage ou fessiers).
  const corr = post && D > 20 ? correctiveGroup(ctx, used, { sets: D >= 45 ? 3 : 2, lowerDone: focus === "bas" }) : null;
  const corrSec = corr ? groupSec(corr) : 0;
  budget -= corrSec;
  const groups = [];
  let spent = 0;
  const maxSets = goal === "force" ? 5 : 4;

  const addPairs = (list, isAccList, minLeft) => {
    for (let i = 0; i < list.length * 2 && spent < budget - minLeft; i++) {
      const [sa, sb] = list[i % list.length];
      const ua = pickUnit(sa, ctx, used, groups.length * 2);
      if (!ua) continue;
      used.add(ua.id);
      const ub = pickUnit(sb, ctx, used, groups.length * 2 + 1);
      if (!ub) { used.delete(ua.id); continue; }
      used.add(ub.id);
      const accA = isAccList || sa.every((p) => ACC.has(p)), accB = isAccList || sb.every((p) => ACC.has(p));
      const sA = spec(goal, accA, g.minLevel, readiness), sB = spec(goal, accB, g.minLevel, readiness);
      const A = buildItem(ua, sA, sa, ctx), B = buildItem(ub, sB, sb, ctx);
      // La paire suit le rythme de l'exercice principal : même nombre de tours, repos le plus long des deux.
      const gr = { kind: "superset", items: [A, B], sets: Math.min(sA.sets, sB.sets), rest: Math.max(sA.rest, sB.rest) };
      if (readiness === "haut" && groups.length < 2 && !isAccList) gr.sets = Math.min(maxSets, gr.sets + 1);
      A.sets = B.sets = gr.sets;
      if (!groups.length && D >= 30 && goal !== "densite") addRamp(A, members, place, type);
      let t = groupSec(gr);
      while (t > budget - spent + 45 && gr.sets > 2) { gr.sets--; A.sets = B.sets = gr.sets; t = groupSec(gr); }
      if (t > budget - spent + 45 && groups.length) { used.delete(ua.id); used.delete(ub.id); continue; }
      groups.push(gr);
      spent += t;
    }
  };

  addPairs(PAIRS[focus], false, 150);
  if (!groups.length) addPairs(FALLBACK, false, 150); // matériel ou zones à ménager très contraignants
  // Temps restant : un tour de plus aux paires principales, dans l'ordre.
  let changed = true;
  while (budget - spent > 100 && changed) {
    changed = false;
    for (const gr of groups) {
      if (gr.sets >= maxSets) continue;
      const before = groupSec(gr);
      gr.sets++; gr.items.forEach((x) => (x.sets = gr.sets));
      const dt = groupSec(gr) - before;
      if (dt > budget - spent + 30) { gr.sets--; gr.items.forEach((x) => (x.sets = gr.sets)); continue; }
      spent += dt; changed = true;
      if (budget - spent <= 100) break;
    }
  }
  // Encore du temps : une paire d'accessoires (bras, gainage, mollets).
  if (budget - spent > 240) addPairs(ACC_PAIRS[focus], true, 200);
  if (corr) {
    budget += corrSec; groups.push(corr); spent += corrSec;
    spent += balance(groups, maxSets, Math.max(0, budget - spent + 30));
  }
  if (post) addCues(groups);

  const patterns = [...new Set(groups.flatMap((gr) => gr.items.map((it) => exById[it.ex].p)))];
  const warm = warmOn ? (post ? postureWarm(place, patterns, wuMin, R) : warmup(place, patterns, wuMin, R)) : [];
  const leftover = D * 60 - wuMin * 60 - spent;
  const coolMin = Math.max(cdMin * 60, Math.min(cdMin * 60 + 180, leftover)) / 60;
  const cool = coolOn ? (post ? postureCool(patterns, coolMin, R) : cooldown(patterns, coolMin, R)) : [];
  const est = warm.reduce((s, x) => s + x.sec, 0) + spent + cool.reduce((s, x) => s + x.sec, 0);
  return {
    // short : le matériel du lieu ne permet pas de remplir la durée demandée.
    short: est < D * 60 * 0.85,
    module: "superset", seed, params: { ...params, duration: D, focus, goal, type, warm: warmOn, cool: coolOn },
    title: "Super Set", members: members.map((p) => p.id), placeId: place.id, est, warm, groups, cool,
    posture: post ? { who: postureMembers(members).map((p) => p.id), ...pullPush(groups) } : undefined,
  };
}

export const ssFocusName = (k) => (SS_FOCI.find((x) => x.k === k) || SS_FOCI[0]).n;
export const ssGoalName = (k) => (SS_GOALS.find((x) => x.k === k) || SS_GOALS[1]).n;
