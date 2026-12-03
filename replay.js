// Vamoz — refaire une séance favorite : mêmes exercices et même structure, prescriptions recalculées
// pour les personnes présentes aujourd'hui (charges à jour, mode prudence, zones à ménager, lieu choisi).
import { rng, groupCtx, eqQty } from "./engine.js";
import { addCues } from "./posture.js";
import { replayItem, groupSec } from "./strength.js";
import { finalize } from "./wod.js";

const clone = (x) => JSON.parse(JSON.stringify(x));
const secOf = (list) => (list || []).reduce((s, x) => s + x.sec, 0);

function replayStrength(plan, members, place, R) {
  const p = clone(plan);
  const type = (plan.params && plan.params.type) || "hypertrophie";
  const readiness = (plan.params && plan.params.readiness) || "normal";
  const D = (plan.params && plan.params.duration) || 45;
  const short = plan.custom ? plan.custom.mode !== "manual" && D <= 15 : plan.module === "superset" ? D <= 20 : D <= 15;
  for (const gr of p.groups) {
    gr.items = gr.items.map((it) => replayItem(it, members, place, R, type, readiness, short));
    if (gr.kind === "superset") gr.items.forEach((x) => (x.sets = gr.sets));
  }
  p.est = secOf(p.warm) + p.groups.reduce((s, gr) => s + groupSec(gr), 0) + secOf(p.cool);
  return p;
}

function replayVelo(plan, members) {
  const p = clone(plan);
  // Mode prudence d'une personne présente : intensité plafonnée comme à la génération.
  if (members.some((m) => m.caution)) {
    for (const b of p.blocks) {
      b.res = Math.min(b.res, 7);
      if (b.z > 4) { b.z = 4; b.cue = "Effort soutenu mais contrôlé : mode prudence, pas de sprint"; }
      if (b.pace === "sprint") b.pace = "rapide";
    }
    p.caution = true;
  }
  return p;
}

function replayWod(plan, members, place, R) {
  const p = clone(plan);
  const w = p.wod;
  const oldN = Math.max(1, plan.members.length);
  // En équipe, les répétitions affichées sont multipliées par le nombre de personnes : on revient à la base.
  if (w.team && (w.fmt === "fortime" || w.fmt === "chipper")) for (const it of w.items) it.reps = Array.isArray(it.reps) ? it.reps.map((x) => Math.round(x / oldN)) : it.reps != null ? Math.round(it.reps / oldN) : it.reps;
  delete w.team; delete w.teamNote;
  const n = members.length;
  const readiness = (plan.params && plan.params.readiness) || "normal";
  finalize(w, { R, members, place, n, team: !!(plan.params && plan.params.team) && n >= 2, g: groupCtx(members), readiness, nBars: eqQty(place, "bb") });
  if (p.renfo) p.renfo.item = replayItem(p.renfo.item, members, place, R, "force", readiness);
  if (p.finisher) p.finisher.items = p.finisher.items.map((it) => replayItem(it, members, place, R, "circuit", readiness));
  const prep = p.warm.find((x) => x.prep);
  if (prep) prep.prep = w.items.map((it) => it.per[members[0].id].n);
  p.caution = members.some((m) => m.caution);
  return p;
}

export function replan(plan, members, place, seed) {
  const R = rng(seed);
  const p = plan.module === "mobilite" ? JSON.parse(JSON.stringify(plan)) : plan.module === "velo" ? replayVelo(plan, members) : plan.module === "wod" ? replayWod(plan, members, place, R) : replayStrength(plan, members, place, R);
  if (p.posture && p.groups) addCues(p.groups); // consignes de posture recalculées sur les exercices rejoués
  p.seed = seed;
  p.members = members.map((m) => m.id);
  p.placeId = place.id;
  return p;
}
