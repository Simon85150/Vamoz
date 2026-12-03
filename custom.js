// Vamoz — séances sur mesure : modèles enregistrés, construits par Vamoz à partir d'une liste d'exercices (mode « auto »)
// ou entièrement définis par l'utilisateur (mode « manuel » : séries, répétitions ou durée, charge, repos, enchaînements).
import { EXERCISES } from "./data.js";
import { rng, clamp, eqOk, roundLoad, groupCtx, bwCap, uid } from "./engine.js";
import {
  exById, groupSec, warmup, cooldown, typeSpec, buildItem, addRamp, prescribeEx, ACC, LOADED, FRAC, FORCE_TYPES,
} from "./strength.js";

// Zones de travail pour filtrer la liste d'exercices.
export const WORK_ZONES = [
  { k: "all", n: "Tout", p: null },
  { k: "legs", n: "Jambes", p: ["squat", "lunge", "calves"] },
  { k: "post", n: "Fessiers et ischios", p: ["hinge", "glutes"] },
  { k: "chest", n: "Pectoraux", p: ["push_h"] },
  { k: "back", n: "Dos", p: ["pull_h", "pull_v", "traps"] },
  { k: "shoulders", n: "Épaules", p: ["push_v", "shoulders"] },
  { k: "arms", n: "Bras", p: ["arms_bi", "arms_tri"] },
  { k: "core", n: "Abdos et gainage", p: ["core", "core_rot", "carry"] },
];

export const CUSTOM_MODES = [
  { k: "auto", n: "Vamoz construit la séance", d: "Tu choisis la durée et les exercices ; Vamoz calcule séries, répétitions, charges et repos pour chacun." },
  { k: "manual", n: "Je définis tout", d: "Tu fixes toi-même séries, répétitions ou durée, charges et temps de repos." },
];

// L'exercice peut-il recevoir une charge (barre, haltères, kettlebell, poulie, machine) ?
export const isLoadable = (ex) => !!ex && LOADED.has(ex.lt);
// Charge exprimée par main (paire d'haltères ou de kettlebells).
export const perHand = (ex) => !!ex && (ex.lt === "db" || ex.lt === "kb");

// Exercices faisables avec le matériel du lieu, éventuellement filtrés par zone.
export function exercisesFor(place, zone = "all") {
  const z = WORK_ZONES.find((x) => x.k === zone) || WORK_ZONES[0];
  return EXERCISES.filter((e) => eqOk(place, e.eq) && (!z.p || z.p.includes(e.p)));
}

export function newTemplate(mode = "auto") {
  return { id: uid(), name: "", mode, warm: true, cool: true, duration: 45, type: "hypertrophie", items: [], createdAt: new Date().toISOString() };
}

// Valeurs proposées quand on ajoute un exercice en mode manuel.
export function defaultEntry(exId) {
  const ex = exById[exId];
  const acc = ACC.has(ex.p);
  if (ex.u === "sec") return { ex: exId, sets: 3, sec: ex.p === "carry" ? 40 : 30, rest: 45, load: "auto", kg: {} };
  if (isLoadable(ex) && !acc) return { ex: exId, sets: 4, reps: 8, rest: 120, load: "auto", kg: {} };
  return { ex: exId, sets: 3, reps: 12, rest: 60, load: "auto", kg: {} };
}

const warmMinFor = (D) => (D <= 20 ? 4 : D <= 30 ? 5 : D <= 60 ? 7 : 8);
const coolMinFor = (D) => (D <= 20 ? 2 : D <= 30 ? 3 : D <= 60 ? 4 : 5);

// Répétitions réalistes au poids du corps pour un exercice choisi (capacité estimée de la personne).
function capReps(item, members, type) {
  for (const p of members) {
    const per = item.per[p.id];
    const ex = per && exById[per.ex];
    if (!ex || !ex.fam || per.sec) continue;
    const pred = bwCap(p, ex.fam) * (ex.mult || 1) * (FRAC[type] || 0.6) * (p.caution ? 0.85 : 1);
    if (pred < per.reps) {
      per.reps = Math.max(1, Math.round(pred));
      if (pred < 3) per.note = "Fais ce que tu peux proprement, même 1 ou 2";
    }
  }
}

function finish(tpl, members, place, groups, R, extra) {
  const patterns = [...new Set(groups.flatMap((gr) => gr.items.map((it) => exById[it.ex].p)))];
  const D = extra.duration;
  const warm = extra.warm || (tpl.warm ? warmup(place, patterns, warmMinFor(D), R) : []);
  const cool = extra.cool || (tpl.cool ? cooldown(patterns, coolMinFor(D), R) : []);
  const main = groups.reduce((s, gr) => s + groupSec(gr), 0);
  const est = warm.reduce((s, x) => s + x.sec, 0) + main + cool.reduce((s, x) => s + x.sec, 0);
  // Écart à la durée visée (mode auto) : la séance est jugée trop longue ou trop courte au-delà de ces marges.
  let fit = null;
  if (tpl.mode !== "manual") {
    const target = D * 60;
    fit = !groups.length ? "empty" : est > target + Math.max(180, target * 0.1) ? "over" : est < target - Math.max(240, target * 0.12) ? "under" : "ok";
  }
  return {
    module: "force", seed: extra.seed,
    params: { custom: tpl.id, customName: tpl.name, type: extra.type, duration: D, readiness: "normal" },
    custom: { id: tpl.id, name: tpl.name, mode: tpl.mode, target: tpl.mode === "manual" ? null : D * 60, fit },
    title: tpl.name, members: members.map((p) => p.id), placeId: place.id, est, warm, groups, cool,
  };
}

// ---------- Mode auto : Vamoz calcule à partir des exercices choisis ----------
export function genCustomAuto(tpl, members, place, seed) {
  const R = rng(seed);
  const type = tpl.type || "hypertrophie";
  const D = clamp(Math.round(tpl.duration || 45), 10, 120);
  const g = groupCtx(members);
  const ctx = { R, type, readiness: "normal", members, place, g, used: new Set(), short: D <= 15 };
  const exs = tpl.items.map((x) => exById[x.ex]).filter(Boolean);
  // Échauffement et retour au calme d'abord : le bloc principal reçoit exactement le temps restant.
  const patterns = [...new Set(exs.map((e) => e.p))];
  const warm = tpl.warm ? warmup(place, patterns, warmMinFor(D), R) : [];
  const cool = tpl.cool ? cooldown(patterns, coolMinFor(D), R) : [];
  const budget = D * 60 - warm.reduce((s, x) => s + x.sec, 0) - cool.reduce((s, x) => s + x.sec, 0);
  const mk = (ex, specType) => {
    const spec = typeSpec(specType, g.minLevel, ACC.has(ex.p), "normal", ctx.short);
    const item = buildItem({ kind: "ex", id: ex.id, ex, p: ex.p }, spec, [ex.p], ctx);
    capReps(item, members, type);
    if (!eqOk(place, ex.eq)) for (const p of members) item.per[p.id].note = "Matériel absent ici : exercice remplacé";
    return item;
  };
  const groups = [];
  if (type === "circuit") {
    // Un circuit (deux au-delà de 6 exercices), nombre de tours ajusté à la durée.
    const chunks = exs.length > 6 ? [exs.slice(0, Math.ceil(exs.length / 2)), exs.slice(Math.ceil(exs.length / 2))] : [exs];
    const restRound = budget < 900 ? 45 : 90;
    for (const ch of chunks) {
      if (ch.length === 1) groups.push({ kind: "single", items: [mk(ch[0], "endurance")] });
      else if (ch.length) groups.push({ kind: "circuit", items: ch.map((e) => mk(e, "circuit")), restEx: 15, restRound, rounds: 2 });
    }
    const per = budget / Math.max(1, groups.length);
    for (const gr of groups) {
      if (gr.kind === "single") { const it = gr.items[0]; for (let k = 2; k <= 6; k++) { it.sets = k; if (groupSec(gr) > per + 30) { it.sets = Math.max(2, k - 1); break; } } continue; }
      // Tours : la valeur la plus proche du temps disponible (au moins 1).
      let best = 1, bestD = Infinity;
      for (let r = 1; r <= 10; r++) { gr.rounds = r; const d = Math.abs(groupSec(gr) - per) + (groupSec(gr) > per + 60 ? 120 : 0); if (d < bestD) { bestD = d; best = r; } }
      gr.rounds = best;
    }
  } else {
    for (let i = 0; i < exs.length; i++) {
      if (type === "hyperset" && i + 1 < exs.length) {
        const A = mk(exs[i], "hyperset"), B = mk(exs[i + 1], "hyperset");
        const spec = typeSpec("hyperset", g.minLevel, ACC.has(exs[i].p), "normal", ctx.short);
        B.sets = A.sets;
        groups.push({ kind: "superset", items: [A, B], sets: A.sets, rest: spec.rest });
        i++;
      } else {
        groups.push({ kind: "single", items: [mk(exs[i], type === "hyperset" ? "hypertrophie" : type)] });
      }
    }
    // Séries d'approche sur le premier gros exercice chargé.
    if (D >= 30 && groups.length) addRamp(groups[0].items[0], members, place, type);
    // Ajustement au temps : on retire des séries aux accessoires d'abord, on en ajoute aux exercices principaux d'abord.
    const setsOf = (gr) => (gr.kind === "superset" ? gr.sets : gr.items[0].sets);
    const setSets = (gr, n) => { if (gr.kind === "superset") { gr.sets = n; gr.items.forEach((x) => (x.sets = n)); } else gr.items[0].sets = n; };
    const total = () => groups.reduce((s, gr) => s + groupSec(gr), 0);
    const maxSets = type === "force" ? 6 : 5;
    const accFirst = groups.slice().sort((a, b) => (b.items[0].acc ? 1 : 0) - (a.items[0].acc ? 1 : 0));
    for (let guard = 0; total() > budget + 30 && guard < 60; guard++) {
      const gr = accFirst.filter((x) => setsOf(x) > 2).sort((a, b) => setsOf(b) - setsOf(a))[0];
      if (!gr) break;
      setSets(gr, setsOf(gr) - 1);
    }
    const mainFirst = groups.slice().sort((a, b) => (a.items[0].acc ? 1 : 0) - (b.items[0].acc ? 1 : 0));
    let changed = true;
    while (changed) {
      changed = false;
      for (const gr of mainFirst) {
        if (setsOf(gr) >= maxSets) continue;
        const before = total();
        setSets(gr, setsOf(gr) + 1);
        if (total() > budget + 30) { setSets(gr, setsOf(gr) - 1); continue; }
        if (total() !== before) changed = true;
      }
    }
  }
  return finish(tpl, members, place, groups, R, { duration: D, type, seed, warm, cool });
}

// ---------- Mode manuel : séries, répétitions, charges et repos fixés par l'utilisateur ----------
function manualPer(entry, ex, p, place, ctx) {
  const reps = entry.reps || 10;
  let per;
  if (!eqOk(place, ex.eq)) {
    // Séance lancée dans un lieu sans le matériel : variante du même mouvement, mêmes séries et répétitions.
    const spec = { reps: [reps, reps], rir: 2, sets: entry.sets, rest: entry.rest };
    per = buildItem({ kind: "ex", id: ex.id, ex, p: ex.p }, spec, [ex.p], { ...ctx, members: [p] }).per[p.id];
    const alt = exById[per.ex];
    if (alt && alt.u === "sec") { per.sec = per.sec || entry.sec || 30; delete per.reps; } else if (!per.sec) per.reps = reps;
    per.note = "Matériel absent ici : exercice remplacé";
    return per;
  }
  if (isLoadable(ex) && entry.load === "fixed" && entry.kg && entry.kg[p.id] > 0) {
    const kg = entry.kg[p.id];
    per = { ex: ex.id, kg, lt: ex.lt };
    if (ex.lt === "bb") {
      const r = roundLoad(kg, "bb", place);
      if (r && Math.abs(r.kg - kg) < 0.01) per.side = r.plates;
      else per.info = "Charge non réalisable exactement avec les disques de ce lieu";
    }
  } else if (isLoadable(ex) && ex.ref) {
    // Charge calculée par Vamoz pour les répétitions demandées (2 répétitions gardées en réserve).
    per = prescribeEx(ex, { reps: [reps, reps], rir: 2, sets: entry.sets, rest: entry.rest }, reps, p, place, ctx);
    delete per.note; delete per.tooHeavy;
  } else {
    per = { ex: ex.id };
    if (ex.lt === "band") per.note = "Élastique qui laisse 2 répétitions en réserve";
  }
  if (ex.u === "sec") { per.sec = entry.sec || 30; delete per.reps; } else per.reps = reps;
  // Exercice choisi à la main : on le garde, mais on signale une zone à ménager.
  if ((ex.j || []).some((j) => (p.limits || []).includes(j))) per.note = "Sollicite une zone à ménager : adapte ou remplace";
  return per;
}

export function genCustomManual(tpl, members, place, seed) {
  const R = rng(seed);
  const g = groupCtx(members);
  const ctx = { R, type: "hypertrophie", readiness: "normal", members, place, g, used: new Set() };
  const entries = tpl.items.filter((x) => exById[x.ex]);
  const mkItem = (entry) => {
    const ex = exById[entry.ex];
    const item = { slot: [ex.p], acc: ACC.has(ex.p), sets: clamp(entry.sets || 3, 1, 12), rir: 2, rest: clamp(entry.rest ?? 60, 0, 900), per: {}, ex: ex.id, manual: true };
    for (const p of members) item.per[p.id] = manualPer(entry, ex, p, place, ctx);
    item.uni = !!ex.uni;
    item.unit = ex.u || "reps";
    item.reps = ex.u === "sec" ? null : entry.reps || 10;
    item.sec = ex.u === "sec" ? entry.sec || 30 : null;
    return item;
  };
  // Les exercices « enchaînés avec le suivant » forment un superset (2) ou un circuit (3 et plus).
  const groups = [];
  for (let i = 0; i < entries.length;) {
    let j = i;
    while (j < entries.length - 1 && entries[j].link) j++;
    const chain = entries.slice(i, j + 1);
    if (chain.length === 1) groups.push({ kind: "single", items: [mkItem(chain[0])] });
    else if (chain.length === 2) {
      const items = chain.map(mkItem);
      const sets = items[0].sets;
      items.forEach((x) => (x.sets = sets));
      groups.push({ kind: "superset", items, sets, rest: items[1].rest });
    } else {
      const items = chain.map(mkItem);
      groups.push({ kind: "circuit", items, rounds: items[0].sets, restEx: 15, restRound: items[items.length - 1].rest || 60 });
    }
    i = j + 1;
  }
  const main = groups.reduce((s, gr) => s + groupSec(gr), 0);
  const D = Math.max(10, Math.round(main / 60) + (tpl.warm ? 7 : 0) + (tpl.cool ? 4 : 0));
  return finish(tpl, members, place, groups, R, { duration: D, type: "manual", seed });
}

export function genCustom(tpl, members, place, seed) {
  return tpl.mode === "manual" ? genCustomManual(tpl, members, place, seed) : genCustomAuto(tpl, members, place, seed);
}

// Passage du mode auto au mode manuel : on part des valeurs calculées par Vamoz pour la première personne.
export function toManual(tpl, members, place) {
  if (!tpl.items.length || !members.length) return tpl.items.map((x) => ({ ...defaultEntry(x.ex), ...x }));
  const plan = genCustomAuto(tpl, members, place, 1);
  const lead = members[0].id;
  const byEx = new Map();
  for (const gr of plan.groups) {
    gr.items.forEach((it, k) => {
      const per = it.per[lead] || {};
      const sets = gr.kind === "superset" ? gr.sets : gr.kind === "circuit" ? gr.rounds : it.sets;
      const rest = gr.kind === "superset" ? (k === 1 ? gr.rest : 0) : gr.kind === "circuit" ? (k === gr.items.length - 1 ? gr.restRound : 15) : it.rest;
      byEx.set(it.ex, { sets, reps: per.reps || it.reps || undefined, sec: per.sec || it.sec || undefined, rest, link: gr.kind !== "single" && k < gr.items.length - 1 });
    });
  }
  return tpl.items.map((x) => ({ ...defaultEntry(x.ex), ...(byEx.get(x.ex) || {}), ex: x.ex, load: "auto", kg: {} }));
}

export const customTypeName = (k) => (FORCE_TYPES.find((x) => x.k === k) || FORCE_TYPES[1]).n;
