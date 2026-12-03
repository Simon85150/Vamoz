// Vamoz — module Super Set : chaque bloc associe deux exercices antagonistes enchaînés (A1 puis A2 sans pause,
// repos après la paire). Plus de travail en moins de temps, les muscles d'une paire récupérant pendant que l'autre travaille.
import { rng, clamp, eqOn, groupCtx, levelOf } from "./engine.js";
import { pickType, typeCands, buildTyped, addRamp, groupSec, warmup, cooldown, exById, ACC, reorder } from "./strength.js";
import { PRESETS, zonesOf, typePlan, pairUp, itemType, TYPE_PAT, focusLabel, bestCoverage } from "./zones.js";
import { postureActive, correctiveGroup, balance, addCues, postureWarm, postureCool, pullPush, postureMembers } from "./posture.js";

// Zones travaillées : mêmes raccourcis que la musculation (voir zones.js), plus le choix libre de plusieurs zones.
export const SS_FOCI = PRESETS;
export const SS_GOALS = [
  { k: "force", n: "Force", d: "4 à 6 répétitions lourdes, 2 min de repos après chaque paire" },
  { k: "muscle", n: "Muscle", d: "8 à 12 répétitions, 75 s de repos après chaque paire" },
  { k: "densite", n: "Densité", d: "12 à 15 répétitions, 45 s de repos après chaque paire : un maximum de travail en peu de temps" },
];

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

export const genSuperset = (args) => bestCoverage(genSupersetCore, args, exById);
// cap : nombre de tours maximum au départ (0 = sans limite), pour laisser de la place à toutes les zones.
function genSupersetCore({ members, place, params, seed }, cap) {
  const R = rng(seed);
  const goal = params.goal || "muscle";
  const focus = params.focus || "full";
  const { zones } = zonesOf(params);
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
  const corr = post && D > 20 ? correctiveGroup(ctx, used, { sets: D >= 45 ? 3 : 2, lowerDone: zones.includes("fessiers") }) : null;
  const corrSec = corr ? groupSec(corr) : 0;
  budget -= corrSec;
  const groups = [];
  let spent = 0;
  const maxSets = goal === "force" ? 5 : 4;

  // Types de mouvements à couvrir (zones choisies), associés en paires complémentaires, jamais deux fois le même type.
  const corrTypes = corr ? corr.items.map((it) => itemType(it, exById)) : [];
  const done = new Set();
  const addBlocks = (types) => {
    for (const pr of pairUp(types.filter((ty) => !done.has(ty) && typeCands(ty, ctx, used).length))) {
      if (spent >= budget - 150) break;
      const units = pr.map((ty, k) => pickType(ty, ctx, used, groups.length * 2 + k));
      if (units.some((u) => !u)) continue;
      units.forEach((u) => used.add(u.id));
      const specs = pr.map((ty) => spec(goal, ACC.has(TYPE_PAT[ty]), g.minLevel, readiness));
      const items = pr.map((ty, k) => buildTyped(units[k], ty, specs[k], ctx));
      // La paire suit le rythme de l'exercice principal : même nombre de tours, repos le plus long des deux.
      const sets0 = cap ? Math.min(cap, ...specs.map((x) => x.sets)) : Math.min(...specs.map((x) => x.sets));
      const gr = items.length === 2
        ? { kind: "superset", items, sets: sets0, rest: Math.max(...specs.map((x) => x.rest)) }
        : { kind: "single", items };
      const setTo = (n) => { if (gr.kind === "superset") gr.sets = n; items.forEach((x) => (x.sets = n)); };
      const setsOf = () => items[0].sets;
      setTo(sets0);
      if (readiness === "haut" && groups.length < 2 && !items.every((x) => x.acc)) setTo(Math.min(maxSets, sets0 + 1));
      if (!groups.length && D >= 30 && goal !== "densite") addRamp(items[0], members, place, type);
      let t = groupSec(gr);
      while (t > budget - spent + 45 && setsOf() > 2) { setTo(setsOf() - 1); t = groupSec(gr); }
      if (t > budget - spent + 45 && groups.length) { units.forEach((u) => used.delete(u.id)); continue; }
      pr.forEach((ty) => done.add(ty));
      groups.push(gr);
      spent += t;
    }
  };
  const avail = typePlan(params, corrTypes, { posture: post });
  addBlocks(avail);
  if (!groups.length) addBlocks(typePlan({ focus: "full" }, corrTypes)); // matériel ou zones à ménager très contraignants
  reorder(groups);
  // Temps restant : un tour de plus aux blocs, dans l'ordre.
  let changed = true;
  while (budget - spent > 100 && changed) {
    changed = false;
    for (const gr of groups) {
      const cur = gr.items[0].sets;
      if (cur >= maxSets) continue;
      const before = groupSec(gr);
      const setTo = (n) => { if (gr.kind === "superset") gr.sets = n; gr.items.forEach((x) => (x.sets = n)); };
      setTo(cur + 1);
      const dt = groupSec(gr) - before;
      if (dt > budget - spent + 30) { setTo(cur); continue; }
      spent += dt; changed = true;
      if (budget - spent <= 100) break;
    }
  }
  // Toutes les zones choisies sont couvertes et il reste du temps : on ne répète pas un type, la séance est plus courte.
  const zonesShort = budget - spent > 300 && avail.filter((ty) => typeCands(ty, ctx, new Set()).length).every((ty) => done.has(ty));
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
    short: est < D * 60 * 0.85, shortZones: zonesShort && est < D * 60 * 0.85,
    module: "superset", seed, params: { ...params, duration: D, focus, goal, type, warm: warmOn, cool: coolOn },
    title: "Super Set", members: members.map((p) => p.id), placeId: place.id, est, warm, groups, cool,
    posture: post ? { who: postureMembers(members).map((p) => p.id), ...pullPush(groups) } : undefined,
  };
}

export const ssFocusName = (k) => (SS_FOCI.find((x) => x.k === k) || SS_FOCI[0]).n; // ancien nom, gardé pour compatibilité
export const ssFocusLabel = (params) => focusLabel(params);
export const ssGoalName = (k) => (SS_GOALS.find((x) => x.k === k) || SS_GOALS[1]).n;
