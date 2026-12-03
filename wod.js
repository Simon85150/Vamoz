// Vamoz — module Tableau blanc : séances CrossFit de groupe, chaque mouvement adapté à chaque personne.
import { WMOVES, BENCHMARKS } from "./data.js";
import {
  rng, clamp, eqOk, eqOn, eqQty, refE1rm, roundLoad, levelOf, sexIdx, autoOf, groupCtx, nice, fmtDur,
} from "./engine.js";
import { t, plural } from "./i18n.js";
import { strengthItem, warmup, cooldown, exById } from "./strength.js";

export const WOD_FORMATS = [
  { k: "auto", n: "Au choix du coach", d: "Le format le plus adapté au temps disponible" },
  { k: "amrap", n: "AMRAP", d: "Un maximum de tours en temps limité" },
  { k: "fortime", n: "For time", d: "Le plus vite possible, avec un temps limite" },
  { k: "emom", n: "EMOM", d: "Au début de chaque minute, un travail à faire" },
  { k: "intervals", n: "Intervalles", d: "Blocs de travail entrecoupés de repos" },
  { k: "tabata", n: "Tabata", d: "20 s d’effort, 10 s de repos, 8 fois par mouvement" },
  { k: "chipper", n: "Chipper", d: "Une longue liste à terminer une seule fois" },
  { k: "benchmark", n: "Benchmark", d: "Un WOD de référence pour mesurer tes progrès" },
];

export const wmById = Object.fromEntries(WMOVES.map((m) => [m.id, m]));
const MACHINES = new Set(["rower", "skierg", "airbike", "bike", "treadmill"]);
const SLOW = [1.45, 1.2, 1]; // rythme relatif par niveau
const PAT_TO_STRENGTH = { squat: ["squat"], hinge: ["hinge"], push: ["push_h", "push_v"], pull: ["pull_v", "pull_h"], core: ["core"], full: ["hinge", "squat", "push_v"], jump: ["calves", "squat"], mono: ["hinge", "squat"] };

function machineNeed(m, n, fmt, team, stations) {
  if (team) return 1;
  if (fmt === "emom" || fmt === "intervals") return Math.ceil(n / Math.max(1, stations));
  return n;
}

function moveAvail(m, place, n, fmt, team, stations) {
  if (!eqOk(place, m.eq)) return false;
  if (m.cat === "M" && MACHINES.has(m.machine)) {
    if (m.id === "run_w" && eqOn(place, "run")) return true;
    return eqQty(place, m.machine) >= machineNeed(m, n, fmt, team, stations);
  }
  // Mouvements à la barre : une barre par personne (sauf équipe).
  if (m.eq.some((alt) => alt.includes("bb")) && !team && eqQty(place, "bb") < n) {
    // Possible seulement si chaque personne peut basculer sur la variante sans barre.
    return m.lv.some((d) => d.lt && d.lt !== "bb" && eqOk(place, d.eq || []));
  }
  return true;
}

function nm(m, lvlIdx) { return m.lv[lvlIdx].n; }

// Variante d'un mouvement pour une personne (niveau, zones à ménager, matériel).
function descFor(m, p, place, nBars, n, team) {
  let idx = levelOf(p) - 1;
  if (m.lvl && levelOf(p) < m.lvl) idx = Math.min(idx, levelOf(p) - 1);
  const lim = new Set(p.limits || []);
  let note = null;
  if (m.j && m.j.some((j) => lim.has(j))) { idx = 0; note = "Version allégée (zone à ménager)"; }
  // Mode prudence : jamais la version RX (la plus exigeante).
  if (p.caution && idx > 1) {
    // La note n'apparaît que si la variante change vraiment (pas pour « Air bike » identique à tous les niveaux).
    if (!note && m.lv[1].n !== m.lv[idx].n) note = "Version intermédiaire (mode prudence)";
    idx = 1;
  }
  const okDesc = (d) => eqOk(place, d.eq || m.eq) && !(d.lt === "bb" && !team && nBars < n);
  let d = m.lv[idx];
  if (!okDesc(d)) {
    const order = [idx - 1, idx + 1, idx - 2, idx + 2].filter((i) => i >= 0 && i < m.lv.length);
    for (const i of order) if (okDesc(m.lv[i])) { d = m.lv[i]; idx = i; break; }
  }
  return { d, idx, note };
}

function memberLine(m, item, p, place, ctx) {
  const { d, idx, note } = descFor(m, p, place, ctx.nBars, ctx.n, ctx.team);
  const out = { n: d.n };
  if (d.lt) out.lt = d.lt;
  if (note) out.note = note;
  const lv = levelOf(p);
  const rx = item.rx || d.rx;
  if (rx && d.lt) {
    const si = sexIdx(p);
    let kg = (si === 0.5 ? (rx[0] + rx[1]) / 2 : rx[si]) * (item.rx ? 1 : d.f || 1);
    if (item.rx && idx < 2) kg *= idx === 0 ? 0.55 : 0.75;
    kg *= autoOf(p, "wod") * (ctx.readiness === "bas" ? 0.92 : 1) * (p.caution ? 0.85 : 1);
    if (d.lt === "bb" && m.cap) {
      const cap = refE1rm(p, m.cap[0]).v * m.cap[1];
      if (kg > cap) kg = cap;
    }
    const r = roundLoad(kg, d.lt, place);
    if (r) { out.kg = r.kg; if (r.plates) out.side = r.plates; }
  }
  // Volume : calories adaptées au sexe et au niveau ; répétitions réduites en « for time » pour les niveaux 1–2.
  const base = item.reps;
  const unit = item.unitOverride || m.u;
  if (Array.isArray(base)) {
    out.scheme = base.map((x) => scaleReps(unit, x, lv, p, ctx.fmt, d));
  } else if (base != null) {
    out.reps = scaleReps(unit, base, lv, p, ctx.fmt, d);
  }
  return out;
}

function scaleReps(unit, x, lv, p, fmt, d) {
  if (unit === "cal") {
    const f = (p.sex === "f" ? 0.8 : p.sex === "m" ? 1 : 0.9) * [0.75, 0.9, 1][lv - 1] * (p.caution ? 0.9 : 1);
    return Math.max(3, Math.round(x * f));
  }
  if (unit === "m") return x;
  let r = x * (d && d.rm ? d.rm : 1);
  if (fmt === "fortime" || fmt === "chipper" || fmt === "emom") r *= [0.7, 0.85, 1][lv - 1];
  return Math.max(1, Math.round(r));
}

// ---------- Choix des mouvements ----------
function pickMoves(k, ctx, opts = {}) {
  const { R, place, n, fmt, team, g } = ctx;
  const cats = opts.cats || ({ 1: ["W"], 2: R.pick([["W", "G"], ["W", "M"], ["G", "M"], ["W", "G"]]), 3: ["W", "G", "M"], 4: ["W", "G", "M", "G"], 5: ["W", "G", "M", "W", "G"], 6: ["W", "G", "M", "W", "G", "G"] })[k];
  const stations = opts.stations || k;
  const avail = WMOVES.filter((m) => moveAvail(m, place, n, fmt, team, stations) && !(opts.light && m.cat === "W" && !["kb_swing_w", "goblet_w", "wall_ball", "slam", "db_snatch"].includes(m.id)));
  const chosen = [];
  const pats = new Set();
  let jumps = 0, monos = 0;
  for (const want of R.shuffle(cats)) {
    let pool = avail.filter((m) => m.cat === want);
    if (!pool.length) pool = avail.filter((m) => m.cat === "G");
    pool = pool.filter((m) => !chosen.includes(m) && !(pats.has(m.pat) && m.pat !== "mono") && !(m.pat === "jump" && jumps >= 1) && !(m.cat === "M" && monos >= (opts.maxMono || 1)));
    if (opts.noRun) pool = pool.filter((m) => m.id !== "run_w");
    if (!pool.length) continue;
    const m = R.weighted(pool, (x) => (g.recentWod.has(x.id) ? 0.15 : 1) * (x.lvl && x.lvl > g.minLevel ? 0.5 : 1));
    chosen.push(m);
    pats.add(m.pat);
    if (m.pat === "jump") jumps++;
    if (m.cat === "M") monos++;
  }
  // Ordre logique : charge, gymnastique, cardio.
  const order = { W: 0, G: 1, M: 2 };
  return chosen.sort((a, b) => order[a.cat] - order[b.cat]);
}

function amrapReps(m, perSec) {
  if (m.u === "cal") return nice(perSec / m.spr, [6, 8, 10, 12, 15, 20]);
  if (m.u === "m") return perSec < 50 ? 200 : 400;
  return nice(perSec / m.spr);
}

const estSec = (moves, repsArr, lv) => moves.reduce((s, m, i) => {
  const r = repsArr[i];
  const unit = m.u === "m" ? r / 100 : r;
  return s + unit * m.spr * SLOW[lv - 1] + 8;
}, 0);

// ---------- Construction du WOD ----------
function buildWod(fmt, minutes, ctx) {
  const { R, members, place } = ctx;
  const lvSlow = ctx.g.minLevel;
  let w = { fmt, items: [] };
  if (fmt === "amrap") {
    const k = minutes <= 8 ? 2 : minutes <= 14 ? R.pick([2, 3]) : R.pick([3, 3, 4]);
    const moves = pickMoves(k, ctx);
    const per = k === 2 ? 40 : k === 3 ? 35 : 30;
    w.items = moves.map((m) => ({ m: m.id, reps: amrapReps(m, per) }));
    w.dur = minutes;
    w.name = "AMRAP " + minutes + " min";
    w.score = "rounds";
  } else if (fmt === "fortime") {
    const k = R.pick([2, 3, 3]);
    const moves = pickMoves(k, ctx);
    const target = minutes * 60 * 0.78;
    const options = [];
    if (moves.length === 2) {
      for (const sch of [[21, 15, 9], [15, 12, 9], [12, 9, 6], [10, 8, 6, 4, 2], [30, 20, 10]]) {
        const reps = moves.map((m) => sch.reduce((s, x) => s + (m.u === "cal" ? Math.round(x * 0.6) : m.u === "m" ? 0 : x), 0));
        if (moves.some((m) => m.u === "m")) continue;
        options.push({ sch, est: estSec(moves, reps, lvSlow) });
      }
    }
    const base = moves.map((m) => amrapReps(m, 35));
    for (let rft = 2; rft <= 7; rft++) options.push({ rft, est: estSec(moves, base, lvSlow) * rft });
    let best = options[0];
    for (const o of options) if (Math.abs(o.est - target) < Math.abs(best.est - target)) best = o;
    if (best.sch) {
      w.scheme = best.sch;
      w.items = moves.map((m) => ({ m: m.id, reps: m.u === "cal" ? best.sch.map((x) => Math.round(x * 0.6)) : best.sch.slice() }));
      w.name = best.sch.join("-") + " pour le temps";
    } else {
      w.rft = best.rft;
      w.items = moves.map((m, i) => ({ m: m.id, reps: base[i] }));
      w.name = best.rft + " tours pour le temps";
    }
    w.cap = minutes;
    w.score = "time";
  } else if (fmt === "emom") {
    const k = minutes >= 16 ? R.pick([3, 4]) : minutes >= 10 ? R.pick([2, 3]) : 2;
    const mins = Math.max(k * 2, Math.floor(minutes / k) * k);
    const moves = pickMoves(k, ctx, { stations: k, noRun: true });
    w.items = moves.map((m) => ({ m: m.id, reps: m.u === "cal" ? nice(40 / m.spr, [6, 8, 10, 12, 15]) : nice(38 / m.spr) }));
    w.dur = mins;
    w.every = 60;
    w.stations = moves.length;
    w.name = "EMOM " + mins + " min";
    w.score = "reps";
  } else if (fmt === "intervals") {
    const work = minutes >= 18 ? 4 : 3;
    const rounds = clamp(Math.floor((minutes + 1) / (work + 1)), 2, 6);
    const moves = pickMoves(R.pick([2, 3]), ctx, { stations: 2 });
    const per = moves.length === 2 ? 35 : 30;
    w.items = moves.map((m) => ({ m: m.id, reps: amrapReps(m, per) }));
    w.work = work * 60; w.rest = 60; w.rounds = rounds;
    w.dur = rounds * work + (rounds - 1);
    w.name = rounds + " × " + work + " min AMRAP, 1 min de repos";
    w.score = "rounds";
  } else if (fmt === "tabata") {
    const k = clamp(Math.floor((minutes + 1) / 5), 2, 6);
    const moves = pickMoves(k, ctx, { light: true, cats: ["G", "M", "G", "W", "G", "M"].slice(0, k), noRun: true, maxMono: 2 });
    w.items = moves.map((m) => ({ m: m.id, reps: null }));
    w.work = 20; w.rest = 10; w.rounds = 8; w.between = 60;
    w.dur = moves.length * 4 + (moves.length - 1);
    w.name = "Tabata · " + moves.length + " mouvements";
    w.score = "reps";
  } else if (fmt === "chipper") {
    const k = minutes >= 20 ? 6 : 5;
    const moves = pickMoves(k, ctx, { maxMono: 2 });
    const per = (minutes * 60 * 0.78) / Math.max(1, moves.length) / SLOW[lvSlow - 1];
    w.items = moves.map((m) => ({ m: m.id, reps: m.u === "m" ? (per > 150 ? 800 : 400) : m.u === "cal" ? nice(per / m.spr, [10, 12, 15, 20, 25, 30, 40, 50]) : nice(per / m.spr, [10, 12, 15, 20, 25, 30, 40, 50, 60, 75, 100]) }));
    w.cap = minutes;
    w.name = "Chipper pour le temps";
    w.score = "time";
  }
  return w;
}

// room : minutes disponibles pour le WOD ; au hasard, on prend un benchmark qui tient dans ce temps.
const benchMinutes = (b, ctx) => (b.fmt === "amrap" ? b.dur : Math.round(b.capMin * [1.3, 1.15, 1][ctx.g.minLevel - 1]));
function buildBenchmark(id, ctx, room) {
  const avail = BENCHMARKS.filter((b) => b.items.every((it) => moveAvail(wmById[it.m], ctx.place, ctx.n, b.fmt, ctx.team, 1)));
  const fit = room ? avail.filter((b) => benchMinutes(b, ctx) <= room) : avail;
  const b = (id && avail.find((x) => x.id === id)) || (fit.length ? ctx.R.pick(fit) : avail.length ? ctx.R.pick(avail) : null);
  if (!b) return null;
  const w = { fmt: b.fmt, bench: b.id, items: [] };
  for (const it of b.items) {
    const reps = b.rounds ? b.rounds.slice() : it.r;
    w.items.push({ m: it.m, reps, rx: it.rx, unitOverride: it.unit });
  }
  if (b.rounds) w.scheme = b.rounds;
  if (b.rft) w.rft = b.rft;
  if (b.fmt === "amrap") { w.dur = b.dur; w.score = "rounds"; w.name = b.n + " · AMRAP " + b.dur + " min"; }
  else {
    // Temps limite adapté au niveau le plus lent du groupe.
    w.cap = Math.round(b.capMin * [1.3, 1.15, 1][ctx.g.minLevel - 1]);
    w.score = "time";
    w.name = b.n + " · pour le temps";
  }
  return w;
}

export function wodMinutes(w) {
  if (w.fmt === "fortime" || w.fmt === "chipper") return w.cap;
  return w.dur;
}

export function finalize(w, ctx) {
  const { members, place } = ctx;
  for (const it of w.items) {
    const m = wmById[it.m];
    it.unit = it.unitOverride || m.u;
    it.per = {};
    for (const p of members) it.per[p.id] = memberLine(m, it, p, place, { ...ctx, fmt: w.fmt });
  }
  if (ctx.team && (w.fmt === "fortime" || w.fmt === "chipper")) {
    for (const it of w.items) {
      const mult = members.length;
      it.reps = Array.isArray(it.reps) ? it.reps.map((x) => x * mult) : it.reps * mult;
      for (const p of members) {
        const per = it.per[p.id];
        if (per.scheme) per.scheme = per.scheme.map((x) => x * mult);
        if (per.reps) per.reps *= mult;
      }
    }
    w.team = true;
    w.teamNote = "En équipe : le total est partagé, une seule personne travaille à la fois, relais libre.";
  } else if (ctx.team && (w.fmt === "amrap" || w.fmt === "intervals")) {
    w.team = true;
    w.teamNote = "En équipe : une seule personne travaille à la fois, relais quand vous voulez. Le score est commun.";
  }
  return w;
}

export function genWod({ members, place, params, seed }) {
  const R = rng(seed);
  const D = clamp(Math.round(params.duration || 50), 20, 90);
  const readiness = params.readiness || "normal";
  const n = members.length;
  const team = !!params.team && n >= 2;
  const g = groupCtx(members);
  const ctx = { R, members, place, n, team, g, readiness, nBars: eqQty(place, "bb") };
  const warmMin = D <= 30 ? 6 : 8;
  let coolMin = D <= 30 ? 3 : 4;
  let renfoOn = params.renfo !== false && D >= 35;
  let renfoMin = renfoOn ? clamp(Math.round((D - warmMin - coolMin) * 0.35), 10, 20) : 0;
  let wodMin = D - warmMin - coolMin - renfoMin - (renfoOn ? 2 : 1);
  if (wodMin > 30) { const extra = wodMin - 30; wodMin = 30; if (renfoOn) { const add = Math.min(25 - renfoMin, extra); renfoMin += add; coolMin += Math.min(6, extra - add); } else coolMin += Math.min(6, extra); }

  let fmt = params.format || "auto";
  let w = null;
  if (fmt === "benchmark") {
    w = buildBenchmark(params.benchmark, { ...ctx, fmt: "fortime" }, D - warmMin - coolMin - 1);
    if (w) {
      const need = wodMinutes(w);
      if (need > wodMin && renfoOn) { const cut = Math.min(renfoMin - 8, need - wodMin); renfoMin -= Math.max(0, cut); }
      wodMin = need;
    } else fmt = "auto";
  }
  if (!w) {
    if (fmt === "auto" || fmt === "benchmark") {
      const opts = wodMin <= 10 ? ["amrap", "fortime", "emom", "tabata"] : wodMin <= 20 ? ["amrap", "fortime", "emom", "intervals", "chipper", "tabata"] : ["amrap", "emom", "intervals", "chipper", "fortime"];
      fmt = R.pick(opts.filter((f) => !(f === "tabata" && wodMin < 9) && !(f === "chipper" && wodMin < 12)));
    }
    if (fmt === "tabata" && wodMin < 9) fmt = "amrap";
    if (fmt === "chipper" && wodMin < 12) fmt = "fortime";
    w = buildWod(fmt, wodMin, { ...ctx, fmt });
  }
  finalize(w, ctx);
  // Le renfo et le retour au calme absorbent l'écart entre le temps prévu et la durée réelle du WOD.
  const wodActual = wodMinutes(w);
  // Pas assez de place pour un renfo d'au moins 8 min (benchmark long) : on le retire plutôt que de dépasser.
  if (renfoOn && D - warmMin - coolMin - wodActual - 2 < 8) renfoOn = false;
  if (renfoOn) renfoMin = clamp(D - warmMin - coolMin - wodActual - 2, 8, 25);
  // WOD plus long que la séance (benchmark choisi à la main) : retour au calme raccourci au minimum.
  if (!renfoOn && warmMin + coolMin + wodActual + 1 > D) coolMin = Math.max(2, D - warmMin - wodActual - 1);

  // Partie renfo : un mouvement de force qui ne double pas le WOD.
  let renfo = null;
  if (renfoOn) {
    const wodPats = new Set(w.items.map((it) => wmById[it.m].pat));
    const clash = (ps) => (wodPats.has("squat") && ps[0] === "squat") || (wodPats.has("hinge") && ps[0] === "hinge")
      || (wodPats.has("push") && ps[0].startsWith("push")) || (wodPats.has("pull") && ps[0].startsWith("pull"));
    const pool = [["squat"], ["hinge"], ["push_v"], ["push_h"], ["pull_v", "pull_h"]].filter((ps) => !clash(ps));
    const loadsHere = ["bb", "db", "kb"].some((k) => eqOn(place, k));
    const order = R.shuffle(pool.length ? pool : [["squat"], ["hinge"]]);
    const emom = renfoMin <= 11;
    const lv = g.minLevel;
    // EMOM : peu de répétitions à charge modérée. Séries : 5 × 5 (8 pour les débutants).
    const spec = emom ? { reps: lv === 1 ? [6, 6] : [3, 3], rir: 4, rest: 0 } : { reps: lv === 1 ? [8, 8] : [5, 5], rir: 2, rest: renfoMin >= 16 ? 120 : 90 };
    let item = null;
    const bars = eqOn(place, "bb");
    for (const ps of order) {
      if (bars) item = strengthItem(ps, "force", members, place, R, [], readiness, { spec, ramp: !emom, unitFilter: (u) => u.kind === "ex" && u.ex.lt === "bb" });
      if (!item) item = strengthItem(ps, "force", members, place, R, [], readiness, { spec, ramp: !emom, unitFilter: loadsHere ? (u) => u.kind === "ex" && ["bb", "db", "db1", "kb", "kb1"].includes(u.ex.lt) : null });
      if (item) break;
    }
    if (!item) item = strengthItem(order[0], "force", members, place, R, [], readiness, { spec, ramp: false });
    if (item) {
      if (emom) {
        item.emom = Math.min(renfoMin - 1, 12);
        item.sets = item.emom;
        item.rest = 0;
        renfo = { kind: "emom", minutes: item.emom, item, name: "EMOM " + item.emom + " min" };
      } else {
        item.sets = renfoMin >= 16 ? 5 : 4;
        renfo = { kind: "sets", minutes: renfoMin, item, name: item.sets + " séries" };
      }
    }
  }

  // Temps encore libre : un finisher de gainage, sinon un retour au calme plus long.
  let finisher = null;
  let free = D - warmMin - coolMin - wodActual - (renfo ? renfo.minutes + 2 : 1);
  if (free >= 5) {
    const its = [];
    const avoid = [];
    for (const ps of [["core"], ["core_rot"], ["carry", "core"]]) {
      const it = strengthItem(ps, "circuit", members, place, R, avoid, readiness);
      if (it) { its.push(it); avoid.push(it.fam ? "fam:" + it.fam : it.ex); }
    }
    if (its.length) {
      const mins = Math.min(free - 1, renfo ? 10 : 15);
      const roundSec = its.reduce((s, it) => s + (it.sec || (it.reps || 12) * 3) * (it.uni ? 2 : 1) + 20, 0) + 45;
      finisher = { minutes: mins, rounds: Math.max(1, Math.floor((mins * 60) / roundSec)), items: its };
      free -= mins + 1;
    }
  }
  if (free > 0) coolMin += Math.min(5, free);

  const patterns = [...new Set(w.items.flatMap((it) => PAT_TO_STRENGTH[wmById[it.m].pat] || []))];
  if (renfo) patterns.push(exById[renfo.item.ex].p);
  const warm = warmup(place, patterns, warmMin - 2, R);
  warm.push({ n: "Préparation spécifique : 2 tours légers du WOD", prep: w.items.map((it) => it.per[members[0].id].n), sec: 120 });
  const cool = cooldown(patterns, coolMin, R);
  const est = (warmMin + coolMin + wodActual + (renfo ? renfo.minutes + 2 : 1) + (finisher ? finisher.minutes + 1 : 0)) * 60;
  return {
    module: "wod", seed, params: { ...params, duration: D, format: params.format || "auto" }, title: "WOD · " + w.name,
    members: members.map((p) => p.id), placeId: place.id, est,
    warm, renfo, wod: w, finisher, cool, caution: members.some((p) => p.caution), long: est > D * 60 + 60,
  };
}

// Relance uniquement le WOD (garde l'échauffement et le renfo).
export function rerollWod(plan, members, place) {
  const fresh = genWod({ members, place, params: plan.params, seed: (plan.seed * 31 + Date.now()) >>> 0 });
  plan.wod = fresh.wod;
  plan.finisher = fresh.finisher;
  plan.cool = fresh.cool;
  plan.title = fresh.title;
  plan.warm[plan.warm.length - 1] = fresh.warm[fresh.warm.length - 1];
  // Le renfo garde son exercice, mais prend la durée calculée pour le nouveau WOD (sinon la séance déborde).
  if (!fresh.renfo) plan.renfo = null;
  else if (!plan.renfo || plan.renfo.kind !== fresh.renfo.kind) plan.renfo = fresh.renfo;
  else {
    plan.renfo.minutes = fresh.renfo.minutes;
    plan.renfo.name = fresh.renfo.name;
    plan.renfo.item.sets = fresh.renfo.item.sets;
    plan.renfo.item.rest = fresh.renfo.item.rest;
    if (plan.renfo.kind === "emom") plan.renfo.item.emom = fresh.renfo.item.emom;
  }
  plan.est = fresh.est;
  plan.long = fresh.long;
  return plan;
}

export function rerollRenfo(plan, members, place) {
  if (!plan.renfo) return plan;
  const R = rng((plan.seed * 17 + Date.now()) >>> 0);
  const cur = plan.renfo.item.ex;
  for (let i = 0; i < 6; i++) {
    const pats = R.pick([["squat"], ["hinge"], ["push_v"], ["push_h"], ["pull_v", "pull_h"]]);
    const old = plan.renfo.item;
    const emom = plan.renfo.kind === "emom";
    const spec = { reps: [old.reps || 5, old.reps || 5], rir: emom ? 4 : 2, rest: old.rest };
    const loadsHere = ["bb", "db", "kb"].some((k) => eqOn(place, k));
    const item = strengthItem(pats, "force", members, place, R, [cur], plan.params.readiness, { spec, ramp: !emom, unitFilter: loadsHere ? (u) => u.kind === "ex" && ["bb", "db", "db1", "kb", "kb1"].includes(u.ex.lt) : null });
    if (item && item.ex !== cur) {
      item.sets = old.sets; item.rest = old.rest;
      if (plan.renfo.kind === "emom") item.emom = plan.renfo.item.emom;
      plan.renfo.item = item;
      return plan;
    }
  }
  return plan;
}

export function benchmarkName(id) { const b = BENCHMARKS.find((x) => x.id === id); return b ? b.n : ""; }

// Texte « répétitions » d'un item pour une personne.
export function wodRepsText(it, per, w) {
  const u = it.unit === "cal" ? " cal" : it.unit === "m" ? " m" : "";
  if (w.fmt === "tabata") return t("max en 20 s");
  if (per.scheme) return per.scheme.join("-") + u;
  if (per.reps != null) return per.reps + u;
  return "";
}

// ---------- Libellés dans la langue courante (calculés à l'affichage, jamais stockés) ----------
export function wodName(w) {
  if (!w) return "";
  if (w.bench) {
    const b = benchmarkName(w.bench);
    return w.fmt === "amrap" ? t("{b} · AMRAP {n} min", { b, n: w.dur }) : t("{b} · pour le temps", { b });
  }
  switch (w.fmt) {
    case "amrap": return t("AMRAP {n} min", { n: w.dur });
    case "fortime": return w.scheme ? t("{s} pour le temps", { s: w.scheme.join("-") }) : plural(w.rft, "{n} tour pour le temps", "{n} tours pour le temps");
    case "emom": return t("EMOM {n} min", { n: w.dur });
    case "intervals": return t("{r} × {m} min AMRAP, 1 min de repos", { r: w.rounds, m: w.work / 60 });
    case "tabata": return plural(w.items ? w.items.length : w.n, "Tabata · {n} mouvement", "Tabata · {n} mouvements");
    case "chipper": return t("Chipper pour le temps");
    default: return w.name || "";
  }
}
// Briefing du coach : comment se déroule le WOD (ordre, fractionnement, enchaînement, fin).
// Calculé à l'affichage dans la langue courante, jamais stocké.
export function wodBriefing(w) {
  if (!w || !w.items) return [];
  const out = [];
  const single = w.items.length === 1;
  const ORDER = "Les mouvements se font dans l’ordre affiché : termine toutes les répétitions d’un mouvement avant de passer au suivant, sans alterner.";
  const SPLIT = "Tu peux fractionner chaque mouvement comme tu veux et souffler quand tu veux : le chrono, lui, continue.";
  if (w.fmt === "fortime" || w.fmt === "chipper") {
    if (single) out.push(t("Un seul mouvement : toutes les répétitions, fractionnées comme tu veux."));
    else {
      if (w.fmt === "chipper") out.push(t("Chipper : une seule fois, de haut en bas. Un mouvement terminé est terminé, pas de retour en arrière."));
      else if (w.scheme) out.push(t("Les nombres indiquent les répétitions de chaque tour : tu fais le premier pour chaque mouvement, dans l’ordre, puis le deuxième, et ainsi de suite."));
      else if (w.rft) out.push(plural(w.rft, "{n} tour à faire.", "{n} tours : après le dernier mouvement, tu repars au premier."));
      out.push(t(ORDER));
      out.push(t(SPLIT));
    }
    out.push(t("Appuie sur « {b} » à la dernière répétition. Si la limite de {n} min tombe avant, tu t’arrêtes : le travail fait compte.", { b: t("J’ai fini"), n: w.cap }));
  } else if (w.fmt === "amrap" || w.fmt === "intervals") {
    if (w.fmt === "intervals") out.push(t("Chaque bloc est un AMRAP. Pendant la minute de repos, tu souffles ; au bloc suivant, tu repars du premier mouvement."));
    out.push(t(single ? "Un tour = les répétitions du mouvement ; tu recommences jusqu’au bip." : "Un tour = tous les mouvements dans l’ordre, puis tu recommences au premier, jusqu’au bip."));
    if (!single) out.push(t(ORDER));
    out.push(t(SPLIT));
    out.push(t("Appuie sur « {b} » à chaque tour bouclé. Au bip final, retiens aussi les répétitions du tour entamé.", { b: t("+1 tour") }));
  } else if (w.fmt === "emom") {
    out.push(t("Chaque minute a sa station : minute 1, le premier mouvement ; minute 2, le suivant ; puis la rotation recommence."));
    out.push(t("Fais tes répétitions dès le bip : le reste de la minute, c’est ton repos. Si tu n’as presque plus de repos, baisse les répétitions plutôt que de prendre du retard."));
  } else if (w.fmt === "tabata") {
    out.push(t("Un mouvement à la fois : 8 efforts de 20 s à fond, 10 s de repos entre chaque, puis 1 min pour passer au mouvement suivant."));
  }
  return out;
}

// ---------- Rythme et coupures ----------
// Taille de bloc confortable par mouvement, selon le niveau [débutant, intermédiaire, confirmé] (repères de coach).
const CHUNK = {
  thruster: [6, 7, 10], power_clean: [5, 5, 8], deadlift_w: [8, 10, 12], front_squat_w: [8, 8, 10], push_press_w: [6, 8, 10],
  ohs: [5, 6, 8], sdhp: [10, 12, 15], hang_snatch: [5, 5, 8], clean_jerk: [3, 3, 5], kb_swing_w: [15, 20, 25], goblet_w: [10, 12, 15],
  db_snatch: [10, 10, 15], db_thruster: [6, 8, 10], devil_press: [3, 5, 5], wall_ball: [10, 15, 20], slam: [10, 12, 15],
  pullup_w: [5, 7, 10], t2b: [5, 7, 10], pushup_w: [8, 10, 15], hspu_w: [3, 5, 7], air_squat_w: [15, 20, 25], situp_w: [15, 20, 25],
  lunge_w: [10, 15, 20], ring_dip: [4, 6, 8], v_up_w: [10, 12, 15], double_under: [20, 30, 50],
};
// Mouvements qui se gèrent au rythme plutôt qu'en blocs.
const STEADY = new Set(["burpee", "box_jump"]);

// Découpe de r répétitions en blocs d'au plus c : « 4 × 25 », « 6 × 7 + 3 × 6 », ou d'un bloc.
export function splitReps(r, c) {
  if (!(r > 0) || !(c > 0)) return null;
  if (r <= c) return t("d’un bloc");
  for (let size = c; size >= Math.max(2, Math.ceil(c * 0.8)); size--) if (r % size === 0) return (r / size) + " × " + size;
  const n = Math.ceil(r / c), base = Math.floor(r / n), extra = r - base * n;
  const part = (k, size) => (k === 1 ? String(size) : k + " × " + size);
  return extra ? part(extra, base + 1) + " + " + part(n - extra, base) : part(n, base);
}

// Conseils d'allure et coupures concrètes, calculés pour la première personne du groupe.
export function wodPacing(w, members) {
  if (!w || !w.items || !members || !members.length) return [];
  const lead = members[0];
  const lv = levelOf(lead);
  const out = [];
  const timed = w.fmt === "fortime" || w.fmt === "chipper";
  if (timed) {
    out.push(t("Pars à environ 80 % : le premier tiers doit te sembler facile. Tu accéléreras sur la fin."));
    if (w.rft && w.cap) out.push(t("Pour finir dans la limite : moins de {d} par tour.", { d: fmtDur((w.cap * 60) / w.rft) }));
  } else if (w.fmt === "amrap") {
    const est = w.items.reduce((s, it) => {
      const m = wmById[it.m], per = it.per[lead.id] || {};
      const r = per.reps || 0;
      return s + (m.u === "m" ? r / 100 : r) * m.spr * SLOW[lv - 1] + 8;
    }, 0);
    if (est > 0 && w.dur) out.push(t("Repère : environ {n} tours, soit un tour toutes les {d}. Garde le même rythme du premier au dernier tour.", { n: Math.max(1, Math.round((w.dur * 60) / est)), d: fmtDur(est) }));
  } else if (w.fmt === "intervals") {
    out.push(t("Garde la même allure sur chaque bloc : si le dernier est bien moins bon que le premier, tu es parti trop vite."));
  } else if (w.fmt === "emom") {
    out.push(t("Vise à finir le travail en 40 s au plus pour garder au moins 20 s de repos."));
    return out;
  } else if (w.fmt === "tabata") {
    out.push(t("Ne pars pas à fond sur le premier effort : vise le même nombre de répétitions sur les 8."));
    return out;
  }
  if (w.team) { out.push(t("En équipe : relayez-vous par blocs courts, avant d’être à bout.")); return out; }
  // Coupures par mouvement.
  const lines = [];
  let anySplit = false;
  for (const it of w.items) {
    const m = wmById[it.m], per = it.per[lead.id];
    if (!per) continue;
    const label = wodRepsText(it, per, w) + " " + t(per.n);
    if (m.cat === "M" || it.unit === "cal" || it.unit === "m") { if (timed) lines.push(t("{m} : allure régulière, sans t’arrêter. Profites-en pour récupérer ton souffle.", { m: label })); continue; }
    if (STEADY.has(m.id)) {
      lines.push(m.id === "box_jump" ? t("{m} : rythme régulier ; redescends en marchant plutôt qu’en sautant.", { m: label }) : t("{m} : rythme régulier, sans t’arrêter.", { m: label }));
      continue;
    }
    const c = (CHUNK[m.id] || [8, 10, 12])[lv - 1];
    const vals = per.scheme ? per.scheme : per.reps != null ? [per.reps] : [];
    if (!vals.length) continue;
    const big = vals.some((v) => v > c);
    if (big) anySplit = true;
    if (!big && !timed) continue;
    const sp = per.scheme ? vals.map((v) => v + " = " + splitReps(v, c)).join(" · ") : splitReps(vals[0], c);
    lines.push(t("{m} : {s}", { m: label, s: sp }));
  }
  if (!anySplit && (w.fmt === "amrap" || w.fmt === "intervals")) lines.push(t("Au début, enchaîne chaque mouvement d’un bloc ; coupe seulement quand ça devient dur."));
  out.push(...lines);
  if (anySplit) out.push(t("Entre deux blocs : 3 à 5 respirations, pas plus. Coupe avant d’être à l’échec, pas après."));
  if (members.length > 1 && w.items.some((it) => members.some((p) => it.per[p.id] && wodRepsText(it, it.per[p.id], w) !== wodRepsText(it, it.per[lead.id], w)))) {
    out.push(t("Coupures calculées pour {name}. Les autres : même nombre de blocs, avec leurs répétitions.", { name: lead.name }));
  }
  return out;
}

// Résumé compact d'un WOD, gardé dans l'historique pour réafficher son nom dans n'importe quelle langue.
export const wodSpec = (w) => ({ fmt: w.fmt, dur: w.dur, scheme: w.scheme, rft: w.rft, rounds: w.rounds, work: w.work, n: w.items.length, bench: w.bench });
export function renfoName(r) {
  if (!r) return "";
  return r.kind === "emom" ? t("EMOM {n} min", { n: r.minutes }) : plural(r.item.sets, "{n} série", "{n} séries");
}
// Nom d'un élément d'échauffement ou de retour au calme.
export function warmItemName(x) {
  if (x.prep) return t("Préparation spécifique : 2 tours légers du WOD ({list})", { list: x.prep.map((n) => t(n).toLowerCase()).join(", ") });
  return t(x.n) + (x.side ? t(" (chaque côté)") : "");
}
