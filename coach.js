// Vamoz — coach : bilan de la semaine, conseil du jour, prise en compte des résultats.
import { e1rm, clamp, kcalOf, eqOn, levelOf, fmtKg } from "./engine.js";
import { exById, FOCI, FORCE_TYPES } from "./strength.js";
import { veloMet, TERRAINS } from "./cycling.js";
import { wmById, wodRepsText, wodName, renfoName } from "./wod.js";
import { LIFTS } from "./data.js";
import { SS_FOCI } from "./superset.js";
import { nextState } from "./progress.js";
const STRENGTH = new Set(["force", "superset"]);
import { t, plural, w as wFmt } from "./i18n.js";

const DAY = 86400000;
export function startOfWeek(d = new Date()) {
  const x = new Date(d); x.setHours(0, 0, 0, 0);
  const wd = (x.getDay() + 6) % 7; // lundi = 0
  return new Date(x.getTime() - wd * DAY);
}
// La séance « Mobilité posture » reste dans l'historique mais ne compte pas comme une séance d'entraînement.
const forPid = (history, pid) => history.filter((h) => h.members && h.members.includes(pid) && h.module !== "mobilite");

export function weekStats(history, pid, now = new Date()) {
  const from = startOfWeek(now);
  const list = forPid(history, pid).filter((h) => new Date(h.date) >= from);
  const days = [0, 0, 0, 0, 0, 0, 0];
  const byModule = { force: 0, velo: 0, wod: 0 };
  let minutes = 0, kcal = 0;
  for (const h of list) {
    const wd = (new Date(h.date).getDay() + 6) % 7;
    days[wd] += 1;
    byModule[h.module] = (byModule[h.module] || 0) + 1;
    minutes += (h.actualSec || h.durSec || 0) / 60;
    kcal += (h.kcal && h.kcal[pid]) || 0;
  }
  return { count: list.length, minutes: Math.round(minutes), kcal: Math.round(kcal), byModule, days };
}

export function streakWeeks(history, pid, now = new Date()) {
  const mine = forPid(history, pid);
  let n = 0;
  let from = startOfWeek(now);
  // La semaine en cours compte si elle a déjà une séance ; sinon on part de la semaine précédente.
  const has = (a, b) => mine.some((h) => { const t = new Date(h.date); return t >= a && t < b; });
  let to = new Date(from.getTime() + 7 * DAY);
  if (!has(from, to)) { to = from; from = new Date(from.getTime() - 7 * DAY); }
  while (has(from, to) && n < 520) { n++; to = from; from = new Date(from.getTime() - 7 * DAY); }
  return n;
}

export function minutesByWeek(history, pid, weeks = 8, now = new Date()) {
  const start = startOfWeek(now);
  const out = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const a = new Date(start.getTime() - i * 7 * DAY), b = new Date(a.getTime() + 7 * DAY);
    const mins = forPid(history, pid).filter((h) => { const t = new Date(h.date); return t >= a && t < b; })
      .reduce((s, h) => s + (h.actualSec || h.durSec || 0) / 60, 0);
    out.push({ start: a, minutes: Math.round(mins) });
  }
  return out;
}

// ---------- Conseil du jour ----------
// Repères : au moins 2 séances de renforcement et 150 min d'activité aérobie modérée par semaine (recommandations OMS 2020).
export function suggest(history, members, place, now = new Date()) {
  const p = members[0];
  const mine = forPid(history, p.id).slice().sort((a, b) => new Date(b.date) - new Date(a.date));
  const weekAgo = new Date(now.getTime() - 7 * DAY);
  const last7 = mine.filter((h) => new Date(h.date) >= weekAgo);
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const doneToday = mine.some((h) => new Date(h.date) >= today);
  const forceN = last7.filter((h) => STRENGTH.has(h.module) || h.module === "wod").length;
  const cardioMin = last7.reduce((s, h) => s + (h.module === "velo" ? (h.actualSec || h.durSec) / 60 : h.module === "wod" ? ((h.actualSec || h.durSec) / 60) * 0.4 : 0), 0);
  const hard = mine.slice(0, 2).filter((h) => h.fb && h.fb[p.id] === 1).length === 2;
  const dur = clamp(Math.round((p.duration || 45) / 5) * 5, 15, 90);
  const bike = eqOn(place, "bike") || eqOn(place, "airbike");
  const goal = p.goal || "forme";
  const forceTarget = goal === "force" || goal === "masse" ? 3 : 2;
  const cardioTarget = goal === "endurance" || goal === "perte" ? 150 : 90;
  const lastForce = mine.find((h) => STRENGTH.has(h.module));
  const nextFocus = { haut: "bas", bas: "haut", full: "haut", pousse: "tirage", tirage: "bas", tronc: "full" }[lastForce ? lastForce.params.focus : "bas"] || "full";
  const typeFor = { force: "force", masse: mine.filter((h) => h.module === "force").length % 2 ? "hyperset" : "hypertrophie", endurance: "endurance", perte: "circuit", forme: "hyperset" }[goal] || "hypertrophie";
  const lastVelo = mine.find((h) => h.module === "velo");
  const rot = goal === "endurance" ? ["clm", "plaine", "montagne", "fractionne"] : goal === "perte" ? ["plaine", "collines", "fractionne", "criterium"] : ["plaine", "collines", "montagne", "criterium", "clm", "fractionne"];
  const terrain = rot[(rot.indexOf(lastVelo ? lastVelo.params.terrain : "") + 1) % rot.length];
  const tName = (k) => t(TERRAINS.find((x) => x.k === k).n);
  const fName = (k) => t(FOCI.find((f) => f.k === k).n);

  if (doneToday) {
    if (bike) return { module: "velo", params: { duration: 20, terrain: "recup", readiness: "normal" }, title: t("Récupération active · {n} min", { n: 20 }), why: t("Tu as déjà fait une séance aujourd’hui. Un pédalage souple aide à récupérer.") };
    return { module: "force", params: { duration: 15, type: "endurance", focus: "tronc", readiness: "bas" }, title: t("Gainage doux · {n} min", { n: 15 }), why: t("Tu as déjà fait une séance aujourd’hui. Une séance courte et légère suffit.") };
  }
  if (hard) {
    if (bike) return { module: "velo", params: { duration: 30, terrain: "recup", readiness: "bas" }, title: t("Récupération · {n} min", { n: 30 }), why: t("Tes deux dernières séances étaient trop dures. Place à une séance facile.") };
    return { module: "force", params: { duration: 25, type: "endurance", focus: "tronc", readiness: "bas" }, title: t("Séance légère · {n} min", { n: 25 }), why: t("Tes deux dernières séances étaient trop dures. On lève le pied aujourd’hui.") };
  }
  if (members.length >= 2) {
    return { module: "wod", params: { duration: Math.max(40, dur), format: "auto", renfo: true, team: false, readiness: "normal" }, title: t("WOD de groupe · {n} min", { n: Math.max(40, dur) }), why: t("{n} personnes : un WOD avec une partie renfo, adapté au niveau de chacun.", { n: members.length }) };
  }
  if (!mine.length) {
    return { module: "force", params: { duration: dur, type: goal === "force" ? "force" : "hypertrophie", focus: "full", readiness: "normal" }, title: t("Première séance · corps entier"), why: t("Pour démarrer, une séance complète permet de caler tes charges sur tous les grands mouvements.") };
  }
  // Format en paires antagonistes : proposé dans le module Super Set.
  const ssFocus = { haut: "haut", bas: "bas", full: "full", pousse: "haut", tirage: "haut", tronc: "full" }[nextFocus] || "full";
  const ssSuggest = (why) => ({ module: "superset", params: { duration: dur, focus: ssFocus, goal: "muscle", warm: true, cool: true, readiness: "normal" }, title: t("Super Set") + " · " + t(SS_FOCI.find((x) => x.k === ssFocus).n), why });
  if (forceN < forceTarget) {
    if (typeFor === "hyperset") return ssSuggest(plural(forceN, "{n} séance de renforcement sur 7 jours, l’objectif est d’au moins {g}.", "{n} séances de renforcement sur 7 jours, l’objectif est d’au moins {g}.", { g: forceTarget }));
    const tn = t(FORCE_TYPES.find((x) => x.k === typeFor).n);
    return { module: "force", params: { duration: dur, type: typeFor, focus: nextFocus, readiness: "normal" }, title: tn + " · " + fName(nextFocus), why: plural(forceN, "{n} séance de renforcement sur 7 jours, l’objectif est d’au moins {g}.", "{n} séances de renforcement sur 7 jours, l’objectif est d’au moins {g}.", { g: forceTarget }) };
  }
  if (bike && cardioMin < cardioTarget) {
    return { module: "velo", params: { duration: Math.max(30, dur), terrain, readiness: "normal" }, title: t("Vélo · {x}", { x: tName(terrain) }), why: t("{n} min de cardio sur 7 jours, l’objectif est d’environ {g} min.", { n: Math.round(cardioMin), g: cardioTarget }) };
  }
  if (typeFor === "hyperset") return ssSuggest(t("Ta semaine est équilibrée. On continue à progresser."));
  const tn = t(FORCE_TYPES.find((x) => x.k === typeFor).n);
  return { module: "force", params: { duration: dur, type: typeFor, focus: nextFocus, readiness: "normal" }, title: tn + " · " + fName(nextFocus), why: t("Ta semaine est équilibrée. On continue à progresser.") };
}

// ---------- Résumés lisibles (dans la langue courante) ----------
const loadTxt = (per) => (per.kg !== undefined && per.kg !== null ? wFmt(per.kg, per.lt === "db" || per.lt === "kb") : per.label || "");
export function summaryLines(plan, pid) {
  const out = [];
  if (STRENGTH.has(plan.module)) {
    for (const gr of plan.groups) for (const it of gr.items) {
      const per = it.per[pid] || it.per[Object.keys(it.per)[0]];
      const ex = exById[per.ex] || exById[it.ex];
      const sets = gr.kind === "circuit" ? plural(gr.rounds, "{n} tour", "{n} tours") : (gr.kind === "superset" ? gr.sets : it.sets) + " ×";
      const amount = per.sec ? t("{n} s", { n: per.sec }) : per.reps ? String(per.reps) : "";
      const ld = loadTxt(per);
      out.push(t(ex.n) + " · " + sets + " " + amount + (ld ? " · " + ld : ""));
    }
  } else if (plan.module === "velo") {
    const z = [0, 0, 0, 0, 0, 0, 0];
    for (const b of plan.blocks) z[b.z] += b.t;
    out.push(z.map((s, i) => (i && s ? "Z" + i + " " + t("{n} min", { n: Math.round(s / 60) }) : "")).filter(Boolean).join(" · "));
  } else if (plan.module === "wod") {
    if (plan.renfo) {
      const it = plan.renfo.item; const per = it.per[pid] || Object.values(it.per)[0];
      const ld = loadTxt(per);
      out.push(t("Renfo : {ex}", { ex: t((exById[per.ex] || exById[it.ex]).n) }) + " · " + renfoName(plan.renfo) + (ld ? " · " + ld : ""));
    }
    out.push(wodName(plan.wod));
    for (const it of plan.wod.items) {
      const per = it.per[pid] || Object.values(it.per)[0];
      const ld = loadTxt(per);
      out.push(wodRepsText(it, per, plan.wod) + " " + t(per.n) + (ld ? " · " + ld : ""));
    }
  }
  return out;
}

// ---------- Résultats d'une séance ----------
// rec : { module, plan, members, fb:{pid:-1|0|1}, logs:{pid:{key:[{kg,reps,done}]}}, actualSec }
export function applyResults(profiles, rec) {
  const byId = Object.fromEntries(profiles.map((p) => [p.id, p]));
  for (const pid of rec.members) {
    const p = byId[pid];
    if (!p) continue;
    p.auto = p.auto || {};
    p.recent = p.recent || { force: [], wod: [] };
    if (rec.module === "mobilite") continue;
    const fb = rec.fb ? rec.fb[pid] : 0;
    const mod = rec.module === "superset" ? "force" : rec.module; // charges de musculation partagées
    const cur = p.auto[mod] || 1;
    if (fb === -1) p.auto[mod] = clamp(cur + 0.05, 0.8, 1.2);
    else if (fb === 1) p.auto[mod] = clamp(cur - 0.07, 0.8, 1.2);

    const plan = rec.plan;
    const exIds = [];
    if (STRENGTH.has(plan.module)) for (const gr of plan.groups) for (const it of gr.items) exIds.push((it.per[pid] || {}).ex || it.ex);
    if (plan.module === "wod" && plan.renfo) exIds.push((plan.renfo.item.per[pid] || {}).ex || plan.renfo.item.ex);
    if (exIds.length) p.recent.force = [...exIds, ...(p.recent.force || []).filter((x) => !exIds.includes(x))].slice(0, 14);
    if (plan.module === "wod") {
      const ids = plan.wod.items.map((it) => it.m);
      p.recent.wod = [...ids, ...(p.recent.wod || []).filter((x) => !ids.includes(x))].slice(0, 10);
    }

    // Recalage des 1RM à partir des séries réellement faites.
    const logs = rec.logs && rec.logs[pid];
    if (logs) {
      const best = {};
      for (const key of Object.keys(logs)) {
        const sets = logs[key] || [];
        const exId = key.split("|")[0];
        const ex = exById[exId];
        const rir = +key.split("|")[1] || 2;
        if (!ex || !ex.ref || ex.u === "sec") continue;
        for (const s of sets) {
          if (!s.done || !(s.kg > 0) || !(s.reps > 0) || s.reps > 15) continue;
          // Ressenti de la série s'il a été donné, sinon celui de la séance.
          const sfb = s.fb === -1 || s.fb === 0 || s.fb === 1 ? s.fb : fb;
          const one = e1rm(s.kg, s.reps + (sfb === 1 ? Math.max(0, rir - 1) : sfb === -1 ? rir + 1 : rir)) / ex.ref[1];
          const lift = ex.ref[0];
          if (!best[lift] || one > best[lift]) best[lift] = one;
        }
      }
      // Double progression : état suivant de chaque exercice chargé.
      p.dp = p.dp || {};
      for (const key of Object.keys(logs)) {
        const exId = key.split("|")[0];
        const ex = exById[exId];
        const sets = (logs[key] || []).filter((s) => s && s.lo && s.kg > 0);
        if (!ex || ex.u === "sec" || !sets.length) continue;
        const ns = nextState(p.dp[exId], sets, ex.lt, rec.date);
        if (ns) p.dp[exId] = ns;
      }
      p.lifts = p.lifts || {};
      p.liftHist = p.liftHist || {};
      for (const lift of Object.keys(best)) {
        const old = p.lifts[lift];
        const oldV = old ? (old.e || (old.w && old.r ? e1rm(old.w, old.r) : 0)) : 0;
        const nv = best[lift];
        const v = oldV ? (nv > oldV ? oldV * 0.3 + nv * 0.7 : oldV * 0.75 + nv * 0.25) : nv;
        p.lifts[lift] = { e: Math.round(v * 10) / 10, src: "auto", at: rec.date };
        const h = (p.liftHist[lift] = p.liftHist[lift] || []);
        h.push({ d: rec.date, e: Math.round(v * 10) / 10 });
        if (h.length > 40) h.splice(0, h.length - 40);
      }
    }
  }
}

export function sessionKcal(plan, p, minutes) {
  let met = 5;
  if (plan.module === "force") met = plan.params.type === "circuit" ? 8 : plan.params.type === "endurance" ? 6 : 5;
  else if (plan.module === "superset") met = plan.params.goal === "densite" ? 8 : plan.params.goal === "force" ? 5.5 : 6.5;
  else if (plan.module === "velo") met = veloMet(plan);
  else if (plan.module === "wod") met = 8;
  else if (plan.module === "mobilite") met = 2.5;
  return kcalOf(p, met, minutes);
}

// Meilleur score par benchmark et personne (temps le plus court ou tours le plus élevé).
export function benchmarkBests(history, pid) {
  const out = {};
  for (const h of forPid(history, pid)) {
    const b = h.bench;
    const s = h.score && h.score[pid];
    if (!b || !s) continue;
    const v = parseScore(s, h.scoreType);
    if (v == null) continue;
    const better = !out[b] || (h.scoreType === "time" ? v < out[b].v : v > out[b].v);
    if (better) out[b] = { v, raw: s, date: h.date };
  }
  return out;
}

export function parseScore(s, type) {
  if (!s) return null;
  s = String(s).trim();
  if (type === "time") {
    const m = s.match(/^(\d{1,3})[:'h ](\d{1,2})/);
    if (m) return +m[1] * 60 + +m[2];
    const n = parseFloat(s.replace(",", "."));
    return isFinite(n) ? n * 60 : null;
  }
  // « 8 tours + 12 », « 8 rounds + 12 », « 8+12 » ou « 8 ».
  const m = s.match(/^(\d+)(?:[^\d+]*\+\s*(\d+))?/);
  if (m) return +m[1] * 1000 + (+m[2] || 0);
  return null;
}

export const LIFT_NAMES = Object.fromEntries(LIFTS.map((l) => [l.k, l.n]));
export const liftName = (k) => t(LIFT_NAMES[k] || k);
export { fmtKg, levelOf, wmById };
