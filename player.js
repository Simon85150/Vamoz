// Vamoz — lecteur de séance (minuteurs, séries, repos) et écran de fin.
import { A, MODULES } from "./ctx.js";
import * as S from "./store.js";
import { h, icon, avatar, toast, sheet, stepper, chips, confirmSheet, keepAwake, beepTick, beepGo, beep, vibrate, fr, soundOn } from "./ui.js";
import { exById, perText } from "./strength.js";
import { ZONES, PACES, resLabel, resShort, blockTargets, cueText } from "./cycling.js";
import { wodName, renfoName, wodSpec, warmItemName } from "./wod.js";
import { fmtDur, fmtMin, roundLoad, platesText, uid } from "./engine.js";
import { applyResults, sessionKcal, summaryLines, benchmarkBests } from "./coach.js";
import { memberLines, veloChart, wodMoves, wodHeadline, briefingBox, ZCOL, planTitle, modName, planModName } from "./plan.js";
import { guideBlock, guideName, miniDemo, openGuide } from "./guideui.js";
import { progShort, progLong } from "./progress.js";
import { t, tx, plural, num, toDisp, fromDisp, unitLabel, getUnits, w as wFmt } from "./i18n.js";

// ---------- Horloge robuste (basée sur l'heure réelle, survit à la mise en veille) ----------
const now = () => Date.now();
export const clk = {
  el: (c) => (c ? c.accum + (c.running ? (now() - c.startAt) / 1000 : 0) : 0),
  start: (c) => { if (!c.running) { c.startAt = now(); c.running = true; } return c; },
  pause: (c) => { if (c.running) { c.accum = clk.el(c); c.running = false; } return c; },
  set: (c, sec) => { c.accum = Math.max(0, sec); if (c.running) c.startAt = now(); return c; },
  fresh: () => ({ accum: 0, running: false, startAt: 0 }),
};

let ticker = null;
let onTick = null;
function startTicker(fn) {
  onTick = fn;
  if (!ticker) ticker = setInterval(() => { try { onTick && onTick(); } catch (e) { /* le prochain rendu corrigera */ } }, 200);
  A.cleanups = A.cleanups || [];
  A.cleanups.push(() => { clearInterval(ticker); ticker = null; onTick = null; });
}
// Bips 3-2-1 : un seul par seconde.
const beepState = { last: -1 };
function countdownBeeps(remaining, key) {
  const s = Math.ceil(remaining);
  const k = key + ":" + s;
  if (s <= 3 && s >= 1 && remaining > 0 && beepState.last !== k) { beepState.last = k; beepTick(); }
}

const persist = () => S.save();

// ---------- Point d'entrée ----------
export function viewPlayer() {
  const st = A.st;
  const act = st.active;
  const plan = act.plan;
  const members = plan.members.map(S.profileById).filter(Boolean);
  const place = S.placeById(plan.placeId) || S.selectedPlace();
  act.prog = act.prog || { step: 0 };
  keepAwake(st.settings.wake !== false);
  if (plan.module === "velo") return veloPlayer(act, plan, members, place);
  return stepPlayer(act, plan, members, place);
}

function shell(act, plan, title, sub, body, opts = {}) {
  const M = MODULES[plan.module];
  const quit = async () => {
    const ok = await confirmSheet(t("Quitter la séance ?"), t("Tu peux enregistrer ce que tu as déjà fait ou abandonner sans rien garder."), t("Terminer maintenant"));
    if (ok) { act.stage = "finish"; persist(); A.go("finish"); }
  };
  // Durée écoulée depuis le début de la séance.
  const clockEl = h("span", { class: "p-clock tnum", title: t("Durée de la séance") }, "");
  const tickClock = () => { clockEl.textContent = act.startedAt ? fmtDur((Date.now() - new Date(act.startedAt).getTime()) / 1000) : ""; };
  tickClock();
  const iv = setInterval(tickClock, 1000);
  A.cleanups = A.cleanups || [];
  A.cleanups.push(() => clearInterval(iv));
  return h("main", { class: "player " + (opts.cls || ""), style: { "--mod": M.color, ...(opts.style || {}) } },
    h("header", { class: "player-top" },
      h("button", { class: "icon-btn", "aria-label": t("Quitter la séance"), onclick: quit }, icon("close")),
      h("div", { class: "player-title" }, h("strong", null, title), sub ? h("span", null, sub) : null),
      opts.right || clockEl),
    opts.progress || null,
    body);
}

// ---------- Étapes (force et WOD) ----------
function buildSteps(plan) {
  if (plan.module === "mobilite") return [{ k: "list", title: t("Mobilité posture"), items: plan.items, last: true }];
  const steps = plan.warm && plan.warm.length ? [{ k: "list", title: t("Échauffement"), items: plan.warm }] : [];
  if (plan.module === "force" || plan.module === "superset") plan.groups.forEach((gr, gi) => steps.push({ k: "group", gr, key: "g" + gi, title: grTitle(gr, gi, plan.module), letter: String.fromCharCode(65 + gi) }));
  else {
    if (plan.renfo) {
      if (plan.renfo.kind === "emom") steps.push({ k: "emom", title: t("Renfo") + " · " + renfoName(plan.renfo), item: plan.renfo.item, minutes: plan.renfo.minutes });
      else steps.push({ k: "group", gr: { kind: "single", items: [plan.renfo.item] }, key: "renfo", title: t("Renfo") + " · " + renfoName(plan.renfo) });
    }
    steps.push({ k: "wod", title: "WOD · " + wodName(plan.wod) });
    if (plan.finisher) steps.push({ k: "group", gr: { kind: "circuit", items: plan.finisher.items, rounds: plan.finisher.rounds, restEx: 15, restRound: 45 }, key: "fin", title: t("Finisher") });
  }
  if (plan.cool && plan.cool.length) steps.push({ k: "list", title: t("Retour au calme"), items: plan.cool, last: true });
  return steps;
}
function grTitle(gr, gi, module) {
  const L = String.fromCharCode(65 + gi);
  if (gr.posture) return t("Bloc posture");
  if (gr.kind === "superset" && module === "superset") return t("Superset {l}", { l: L }) + " · RPE " + (10 - (gr.items[0].rir ?? 2));
  return gr.kind === "superset" ? t("Hyperset {l}", { l: L }) : gr.kind === "circuit" ? t("Circuit {l}", { l: L }) : t("Exercice {l}", { l: L });
}

function stepPlayer(act, plan, members, place) {
  const steps = buildSteps(plan);
  const prog = act.prog;
  prog.step = Math.min(prog.step || 0, steps.length - 1);
  const step = steps[prog.step];
  const goStep = (i) => { prog.step = Math.max(0, Math.min(steps.length - 1, i)); persist(); A.render(); window.scrollTo(0, 0); };
  const finish = () => { act.stage = "finish"; persist(); A.go("finish"); };
  const next = () => (prog.step >= steps.length - 1 ? finish() : goStep(prog.step + 1));

  const bar = h("div", { class: "steps-bar", "aria-hidden": "true" }, steps.map((s, i) => h("span", { class: i < prog.step ? "done" : i === prog.step ? "on" : "" })));
  let body;
  const nextStep = steps[prog.step + 1] || null;
  if (step.k === "list") body = listStep(step, prog, next, nextStep, members, place);
  else if (step.k === "group") body = groupStep(step, prog, members, place, next, nextStep);
  else if (step.k === "emom") body = emomStep(step, prog, members, next);
  else body = wodStep(plan.wod, prog, members, next);

  const nav = h("div", { class: "player-nav" },
    h("button", { class: "btn ghost", disabled: prog.step === 0, onclick: () => goStep(prog.step - 1) }, icon("prev", 16), t("Précédent")),
    prog.step >= steps.length - 1
      ? h("button", { class: "btn primary", onclick: finish }, icon("check", 18), t("Terminer"))
      : h("button", { class: "btn ghost", onclick: next }, t("Suivant"), icon("next", 16)));
  return shell(act, plan, step.title, t("Étape {i} sur {n}", { i: prog.step + 1, n: steps.length }), h("div", { class: "player-body" }, body, nav), { progress: bar });
}

// Liste guidée (échauffement, retour au calme).
function listStep(step, prog, next, nextStep, members, place) {
  const key = "l" + prog.step;
  prog[key] = prog[key] || clk.fresh();
  const c = prog[key];
  const total = step.items.reduce((s, x) => s + x.sec, 0);
  const cum = []; let at = 0; for (const x of step.items) { cum.push(at); at += x.sec; }
  const lis = step.items.map((x) => h("li", null, x.prep ? h("span", null, warmItemName(x)) : guideName(warmItemName(x), x.n), h("span", { class: "muted tnum" }, fmtDur(x.sec))));
  // Démonstration de l'élément en cours pendant le minuteur guidé.
  const demoBox = h("div", { class: "now-demo" });
  const big = h("div", { class: "big-time tnum" }, fmtDur(total));
  const cur = h("div", { class: "now-doing" }, c.accum || c.running ? "" : t("Suis la liste à ton rythme, ou lance le minuteur guidé."));
  const btn = h("button", { class: "btn primary big", onclick: () => { c.running ? clk.pause(c) : clk.start(c); persist(); A.render(); } }, icon(c.running ? "pause" : "play", 20), c.running ? t("Pause") : c.accum ? t("Reprendre") : t("Lancer le minuteur guidé"));
  let lastIdx = -1;
  const upd = () => {
    const e = clk.el(c);
    if (e >= total) {
      if (c.running) { clk.pause(c); c.accum = total; beepGo(); persist(); }
      big.textContent = t("Terminé");
      cur.textContent = "";
      lis.forEach((li) => li.classList.add("done"));
      return;
    }
    let idx = cum.findIndex((s, i) => e >= s && e < s + step.items[i].sec);
    if (idx < 0) idx = 0;
    const rem = cum[idx] + step.items[idx].sec - e;
    big.textContent = fmtDur(rem);
    if (c.running || c.accum) cur.textContent = warmItemName(step.items[idx]);
    if (idx !== lastIdx) {
      lis.forEach((li, i) => { li.classList.toggle("on", i === idx); li.classList.toggle("done", i < idx); });
      demoBox.textContent = "";
      if (c.running || c.accum) { const d = miniDemo(step.items[idx].n); if (d) demoBox.appendChild(d); }
      if (lastIdx >= 0 && c.running) beepGo();
      lastIdx = idx;
    }
    if (c.running) countdownBeeps(rem, key + idx);
  };
  upd();
  startTicker(upd);
  return h("div", { class: "step" },
    h("div", { class: "timer-card" }, big, cur, demoBox, h("div", { class: "row gap center" }, btn)),
    h("ol", { class: "drills big" }, lis),
    !step.last && nextStep ? upNextStep(nextStep, prog, members, place) : null,
    h("button", { class: "btn ghost wide", onclick: next }, step.last ? t("J’ai terminé") : t("Passer à la suite"), icon("chevron", 16)));
}

// Ajustement des charges réellement utilisées. Clé propre à chaque exercice : dans un superset ou un circuit,
// ajuster A1 ne touche pas A2.
const ik = (key, gr, i) => (gr.kind === "single" ? key : key + "#" + i);
function adjFor(prog, key, pid, per) {
  prog.adj = prog.adj || {};
  const a = prog.adj[key + "|" + pid];
  return { kg: a && a.kg !== undefined ? a.kg : per.kg, reps: a && a.reps !== undefined ? a.reps : per.reps, sec: per.sec };
}
function openAdjust(prog, key, item, p, place) {
  const per = item.per[p.id];
  const ex = exById[per.ex];
  const cur = adjFor(prog, key, p.id, per);
  const v = { kg: cur.kg, reps: cur.reps };
  // Pas du réglage, dans l'unité affichée (kg ou lb).
  const isDb = ex.lt === "db" || ex.lt === "db1";
  const lb = getUnits() === "lb";
  const step = lb
    ? (isDb ? Math.max(2.5, toDisp((place.eq.db && place.eq.db.step) || 2.27)) : 5)
    : ex.lt === "bb" ? 2.5 : isDb ? (place.eq.db && place.eq.db.step) || 2 : ex.lt === "kb" || ex.lt === "kb1" ? 4 : 2.5;
  const body = h("div", { class: "form" },
    h("p", { class: "muted" }, t(ex.n)),
    per.kg !== undefined ? h("div", { class: "field" }, h("span", { class: "field-label" }, t("Charge")), stepper({ value: toDisp(v.kg), min: 0, max: lb ? 900 : 400, step, format: (x) => num(x) + " " + unitLabel(), label: t("Charge"), onChange: (x) => { v.kg = fromDisp(x); } })) : null,
    per.reps ? h("div", { class: "field" }, h("span", { class: "field-label" }, t("Répétitions")), stepper({ value: v.reps, min: 1, max: 50, step: 1, label: t("Répétitions"), onChange: (x) => { v.reps = x; } })) : null,
    h("p", { class: "hint" }, t("S’applique aux séries suivantes. Vamoz recalcule tes repères à la fin de la séance.")));
  sheet({ title: t("Ajuster pour {name}", { name: p.name }), body, actions: [{ label: t("Annuler"), kind: "ghost" }, { label: t("Valider"), kind: "primary", onClick: () => { prog.adj = prog.adj || {}; prog.adj[key + "|" + p.id] = { ...v }; persist(); A.render(); } }] });
}

// Journal des séries : charge, répétitions, objectif prévu et fourchette (double progression), ressenti ajouté pendant le repos.
function logSet(prog, item, members, key) {
  prog.logs = prog.logs || {};
  const out = [];
  for (const p of members) {
    const per = item.per[p.id];
    if (!per) continue;
    const a = adjFor(prog, key, p.id, per);
    const lk = per.ex + "|" + (item.rir || 2);
    prog.logs[p.id] = prog.logs[p.id] || {};
    const arr = (prog.logs[p.id][lk] = prog.logs[p.id][lk] || []);
    const e = { kg: a.kg || 0, reps: a.reps || 0, done: true };
    if (per.rng && per.reps) { e.tg = per.reps; e.lo = per.rng[0]; e.hi = per.rng[1]; }
    arr.push(e);
    out.push({ pid: p.id, lk, i: arr.length - 1 });
  }
  return out;
}

// ---------- Disques, prescriptions, « À suivre » ----------
// Couleurs et tailles des disques (code couleur olympique : 25 rouge, 20 bleu, 15 jaune, 10 vert, 5 blanc…).
const PLATE_STYLE = [[24, "#E5484D", 11], [19, "#2D6BE0", 10], [14, "#F2C200", 9], [9, "#2E9E4F", 8], [4.5, "#E9ECEF", 6], [2.4, "#E5484D", 5], [1.9, "#2D6BE0", 5], [1.4, "#F2C200", 4], [1.2, "#C9CED6", 4], [0.9, "#2E9E4F", 4], [0, "#E9ECEF", 3]];
const PLATE_H = [[9, 1], [4.5, 0.64], [2.4, 0.52], [1.9, 0.48], [1.2, 0.42], [0, 0.34]];
export function platesSvg(side, H = 44) {
  if (!side || !side.length) return null;
  let x = 12;
  let body = "";
  for (const kg of side.slice().sort((a, b) => b - a)) {
    const st = PLATE_STYLE.find((q) => kg >= q[0]);
    const hh = Math.round(H * PLATE_H.find((q) => kg >= q[0])[1]);
    body += `<rect x="${x}" y="${(H - hh) / 2}" width="${st[2]}" height="${hh}" rx="2" fill="${st[1]}"/>`;
    x += st[2] + 2;
  }
  const W = x + 14;
  const el = document.createElement("span");
  el.className = "plates-svg";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect x="0" y="${H / 2 - 2}" width="${W}" height="4" rx="2" fill="#6B7480"/><rect x="6" y="${H / 2 - 7}" width="4" height="14" rx="1" fill="#8A939E"/>${body}</svg>`;
  return el;
}

// Prescription d'une personne pour un élément, avec les ajustements faits pendant la séance.
function presc(prog, key, item, p, place) {
  const per = item.per[p.id];
  if (!per) return null;
  const a = adjFor(prog, key, p.id, per);
  const ex = exById[per.ex] || exById[item.ex];
  const side = per.side && a.kg === per.kg ? per.side : a.kg !== per.kg && ex && ex.lt === "bb" ? (roundLoad(a.kg, "bb", place) || {}).plates : null;
  return { per, a, ex, side, text: perText(item, { ...per, kg: a.kg, reps: a.reps }) };
}
function shortTxt(ps) {
  const { per, a, ex } = ps;
  const uni = ex && ex.uni ? " " + t("par côté") : "";
  if (per.sec) return t("{n} s", { n: per.sec }) + uni;
  const r = a.reps || per.reps;
  if (a.kg !== undefined && a.kg !== null) return r + " × " + wFmt(a.kg, ex && (ex.lt === "db" || ex.lt === "kb"));
  return t("{n} rép.", { n: r }) + uni;
}
const tagOf = (step, gr, i) => (gr.kind === "superset" ? (step.letter || "A") + (i + 1) : gr.kind === "circuit" ? String(i + 1) : step.letter || null);

// Carte « À suivre » : exercice, charge et disques à préparer, pour chaque personne.
function upNextCard(label, tag, item, prog, key, members, place) {
  const solo = members.length === 1;
  const ps0 = presc(prog, key, item, members[0], place) || {};
  const ex = ps0.ex || exById[item.ex];
  const card = h("section", { class: "upnext", "aria-label": t("À suivre") },
    h("div", { class: "un-head" }, h("span", { class: "un-label" }, t("À suivre") + (label ? " · " + label : "")), tag ? h("span", { class: "un-tag" }, tag) : null),
    h("div", { class: "un-main" }, h("span", { class: "un-name" }, t(ex.n)), solo && ps0.per ? h("span", { class: "un-load tnum" }, shortTxt(ps0)) : null));
  if (solo) {
    if (ps0.side && ps0.side.length) card.appendChild(h("div", { class: "un-plates" }, platesSvg(ps0.side), h("span", null, t("Charge la barre : {p}", { p: platesText(ps0.side) }))));
  } else {
    for (const p of members) {
      const ps = presc(prog, key, item, p, place);
      if (!ps) continue;
      card.appendChild(h("div", { class: "un-person" }, avatar(p, 24),
        h("span", { class: "grow" }, h("strong", null, p.name), ps.per.ex !== item.ex ? " · " + t(ps.ex.n) : "", h("span", { class: "block tnum" }, shortTxt(ps) + (ps.side && ps.side.length ? " · " + platesText(ps.side) : "")))));
    }
  }
  return card;
}
// Aperçu d'une étape à venir (premier exercice d'un bloc, ou titre de l'étape).
function upNextStep(st2, prog, members, place) {
  if (st2.k === "group") return upNextCard(st2.title, tagOf(st2, st2.gr, 0), st2.gr.items[0], prog, ik(st2.key, st2.gr, 0), members, place);
  return h("section", { class: "upnext" }, h("div", { class: "un-head" }, h("span", { class: "un-label" }, t("À suivre"))), h("div", { class: "un-main" }, h("span", { class: "un-name" }, st2.title)));
}
function stepTeaser(st2, members) {
  if (st2.k !== "group") return st2.title;
  const it = st2.gr.items[0];
  const e = exById[(it.per[members[0].id] || {}).ex || it.ex] || exById[it.ex];
  return st2.title + " : " + t(e.n);
}

// Ressenti de la série qui vient d'être faite (facile, correct, dur) : affine la progression.
function feelBlock(prog, g, members, q) {
  const ents = g.lastLog || [];
  if (!ents.length || !prog.logs) return null;
  const OPTS = [{ k: -1, n: t("Facile") }, { k: 0, n: t("Correct") }, { k: 1, n: t("Dur") }];
  const rows = [];
  for (const p of members) {
    const mine = ents.filter((e) => e.pid === p.id && prog.logs[p.id] && prog.logs[p.id][e.lk] && prog.logs[p.id][e.lk][e.i]);
    if (!mine.length) continue;
    const L0 = prog.logs[p.id][mine[0].lk][mine[0].i];
    let cur = L0.fb === -1 || L0.fb === 1 ? L0.fb : 0;
    const btns = OPTS.map((o) => h("button", { type: "button", class: "seg-b" + (o.k === cur ? " on" : ""), "aria-pressed": o.k === cur ? "true" : "false",
      onclick: () => {
        cur = o.k;
        for (const e of mine) prog.logs[p.id][e.lk][e.i].fb = o.k;
        btns.forEach((b, i) => { const on = OPTS[i].k === cur; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
        persist();
      } }, o.n));
    rows.push(h("div", { class: "feel-row" }, members.length > 1 ? avatar(p, 28) : null, h("div", { class: "seg", role: "group", "aria-label": members.length > 1 ? t("Ressenti de {name}", { name: p.name }) : t("Ressenti de la série") }, btns)));
  }
  if (!rows.length) return null;
  return h("section", { class: "feel" }, h("span", { class: "feel-q" }, q || t("Comment était cette série ?")), rows);
}

// Exercice, hyperset ou circuit.
function groupStep(step, prog, members, place, next, nextStep) {
  const gr = step.gr;
  const key = step.key;
  prog[key] = prog[key] || { set: 0, phase: 0, rampDone: false };
  const g = prog[key];
  const nSets = gr.kind === "circuit" ? gr.rounds : gr.kind === "superset" ? gr.sets : gr.items[0].sets;
  const idx = gr.kind === "single" ? 0 : g.phase;
  const item = gr.items[idx];
  const iKey = ik(key, gr, idx);
  const ex = exById[item.per[members[0].id] ? item.per[members[0].id].ex : item.ex] || exById[item.ex];
  const done = g.set >= nSets;
  const solo = members.length === 1;
  const box = h("div", { class: "step" });
  const restOf = () => (gr.kind === "single" ? item.rest : gr.kind === "superset" ? gr.rest : gr.restRound);

  // Repos en cours : minuteur, ressenti de la série, aperçu de la suite.
  if (g.rest && g.rest.end > now() && !done) {
    const nIdx = gr.kind === "single" ? 0 : g.phase;
    const nItem = gr.items[nIdx];
    const lab = gr.kind === "circuit" ? t("Tour {i} sur {n} · exercice {j} sur {m}", { i: g.set + 1, n: nSets, j: nIdx + 1, m: gr.items.length })
      : gr.kind === "superset" ? t("Tour {i} sur {n}", { i: g.set + 1, n: nSets }) : t("Série {i} sur {n}", { i: g.set + 1, n: nSets });
    box.appendChild(restPanel(g, () => { g.rest = null; g.t0 = now(); persist(); A.render(); }, {
      feel: gr.kind === "circuit" || g.rest.short ? null : feelBlock(prog, g, members, gr.kind === "superset" ? t("Comment était ce tour ?") : null),
      upnext: upNextCard(lab, tagOf(step, gr, nIdx), nItem, prog, ik(key, gr, nIdx), members, place),
    }));
    return box;
  }
  if (g.rest) { g.rest = null; g.t0 = g.t0 || now(); }

  // Récapitulatif du groupe (hyperset / circuit)
  if (gr.kind !== "single" && !done) {
    box.appendChild(h("div", { class: "seq" }, gr.items.map((it, i) => {
      const e2 = exById[it.per[members[0].id] ? it.per[members[0].id].ex : it.ex];
      return h("span", { class: "seq-i" + (i === idx ? " on" : "") }, tagOf(step, gr, i) + " · " + t(e2.n));
    })));
  }

  // Bloc terminé : ressenti de la dernière série et aperçu du bloc suivant.
  if (done) {
    box.appendChild(h("section", { class: "card done-card" }, icon("check", 28), h("h3", null, t("Bloc terminé"))));
    const fb = gr.kind === "circuit" ? null : feelBlock(prog, g, members, gr.kind === "superset" ? t("Comment était le dernier tour ?") : t("Comment était la dernière série ?"));
    if (fb) box.appendChild(fb);
    if (nextStep) box.appendChild(upNextStep(nextStep, prog, members, place));
    box.appendChild(h("button", { class: "btn primary huge wide", onclick: next }, t("Étape suivante"), icon("chevron", 18)));
    return box;
  }

  // En-tête : repère, série, fiche du geste
  const tag = tagOf(step, gr, idx);
  const label = gr.kind === "circuit" ? t("Tour {i} sur {n} · exercice {j} sur {m}", { i: g.set + 1, n: nSets, j: idx + 1, m: gr.items.length })
    : gr.kind === "superset" ? t("Tour {i} sur {n}", { i: g.set + 1, n: nSets })
      : t("Série {i} sur {n}", { i: g.set + 1, n: nSets });
  const loaded = members.some((p) => item.per[p.id] && item.per[p.id].kg !== undefined);
  box.appendChild(h("div", { class: "ex-top" },
    tag ? h("span", { class: "ex-tag" }, tag) : null,
    h("span", { class: "ex-meta" }, label + (loaded && item.unit !== "sec" ? " · RPE " + (10 - (item.rir ?? 2)) : "")),
    h("button", { class: "btn ghost small", onclick: () => openGuide(t(ex.n), ex.id, ex.c) }, icon("info", 16), t("Voir le geste"))));
  box.appendChild(h("h2", { class: "ex-title" }, t(ex.n)));
  if (item.pc) box.appendChild(h("p", { class: "posture-cue small" }, t(item.pc)));
  box.appendChild(h("div", { class: "set-dots", "aria-hidden": "true" }, Array.from({ length: nSets }, (_, i) => h("span", { class: i < g.set ? "done" : i === g.set ? "on" : "" }))));

  // Montée en charge
  const ramp = gr.kind === "single" && item.ramp && members.some((p) => item.per[p.id] && item.per[p.id].ramp);
  if (ramp && !g.rampDone && g.set === 0) {
    box.appendChild(h("section", { class: "card ramp" },
      h("h3", null, t("Montée en charge")),
      members.map((p) => item.per[p.id] && item.per[p.id].ramp ? h("p", null, members.length > 1 ? h("strong", null, p.name + " : ") : null, item.per[p.id].ramp.map((r) => r.r + " × " + wFmt(r.kg)).join(" → ")) : null),
      h("p", { class: "muted small" }, t("Séries légères pour préparer les articulations, repos libre.")),
      h("button", { class: "btn primary wide big", onclick: () => { g.rampDone = true; g.t0 = now(); persist(); A.render(); } }, icon("check", 18), t("Montée faite"))));
    return box;
  }

  // Objectif de la série
  if (solo) {
    const p = members[0];
    const ps = presc(prog, iKey, item, p, place);
    if (ps) {
      const { per, a } = ps;
      const isSec = !!per.sec;
      const big = isSec ? String(per.sec) : String(a.reps || per.reps || "–");
      const kgTile = a.kg !== undefined && a.kg !== null && !isSec;
      const db = ps.ex && (ps.ex.lt === "db" || ps.ex.lt === "kb");
      box.appendChild(h("div", { class: "goal" + (kgTile ? "" : " one") },
        h("div", { class: "goal-t acc" }, h("span", { class: "goal-v tnum" }, big), h("span", { class: "goal-l" }, isSec ? t("secondes") + (ps.ex.uni ? " · " + t("par côté") : "") : t("répétitions") + (ps.ex.uni ? " · " + t("par côté") : ""))),
        kgTile ? h("div", { class: "goal-t" }, h("span", { class: "goal-v tnum" }, num(toDisp(a.kg), 1)), h("span", { class: "goal-l" }, (getUnits() === "lb" ? t("livres") : t("kilos")) + (db ? " · " + t("par main") : ""))) : null));
      if (ps.side && ps.side.length) box.appendChild(h("div", { class: "plates-card" }, platesSvg(ps.side), h("div", null, h("span", { class: "pc-l" }, t("Disques par côté")), h("span", { class: "pc-v" }, platesText(ps.side).replace(" " + t("par côté"), "")))));
      const pl = progLong(per.prog);
      const notes = [per.note ? tx(per.note) : null, per.info ? tx(per.info) : null, ps.per.ex !== item.ex ? t(ps.ex.n) : null].filter(Boolean);
      if (pl || notes.length) box.appendChild(h("div", { class: "goal-notes" }, pl ? h("span", { class: "prog-chip" }, icon("bolt", 14), pl) : null, notes.map((n) => h("span", { class: "muted small" }, n))));
      if (per.kg !== undefined || per.reps) box.appendChild(h("button", { class: "link small adj-link", onclick: () => openAdjust(prog, iKey, item, p, place) }, icon("edit", 14), t("Ajuster charge ou répétitions")));
    }
  } else {
    const lines = h("div", { class: "per" });
    for (const p of members) {
      const ps = presc(prog, iKey, item, p, place);
      if (!ps) continue;
      const { per, a } = ps;
      const pg = progShort(per.prog);
      lines.appendChild(h("div", { class: "per-line big" },
        avatar(p, 30),
        h("div", { class: "per-txt" },
          h("strong", null, p.name + (per.ex !== item.ex ? " · " + t(ps.ex.n) : "")),
          h("div", { class: "per-main" }, ps.text, pg ? h("span", { class: "prog-mini" }, pg) : null),
          ps.side && ps.side.length ? h("div", { class: "muted small" }, t("Disques : {p}", { p: platesText(ps.side) })) : null,
          per.note ? h("div", { class: "note small" }, tx(per.note)) : null,
          per.info ? h("div", { class: "muted small" }, tx(per.info)) : null),
        per.kg !== undefined || per.reps ? h("button", { class: "btn ghost small", onclick: () => openAdjust(prog, iKey, item, p, place) }, icon("edit", 14), t("Ajuster")) : null));
    }
    box.appendChild(h("section", { class: "card" }, lines));
  }

  const complete = () => {
    const ents = logSet(prog, item, members, iKey);
    g.lastLog = gr.kind === "superset" && g.phase === 1 ? (g.lastLog || []).concat(ents) : ents;
    g.t0 = null;
    if (gr.kind === "single") {
      g.set++;
      if (g.set < nSets) g.rest = { end: now() + item.rest * 1000, total: item.rest };
    } else if (gr.kind === "superset") {
      if (g.phase === 0) { g.phase = 1; g.t0 = now(); }
      else { g.phase = 0; g.set++; if (g.set < nSets) g.rest = { end: now() + gr.rest * 1000, total: gr.rest }; }
    } else {
      if (g.phase < gr.items.length - 1) { g.phase++; g.rest = { end: now() + gr.restEx * 1000, total: gr.restEx, short: true }; }
      else { g.phase = 0; g.set++; if (g.set < nSets) g.rest = { end: now() + gr.restRound * 1000, total: gr.restRound }; }
    }
    beep(1000, 0.08, 0.15);
    persist();
    A.render();
    if (g.set >= nSets) toast(t("Bien joué !"));
  };

  // Ce qui vient après cette série
  const after = (() => {
    if (gr.kind === "superset" && g.phase === 0) { const it2 = gr.items[1]; const ps = presc(prog, ik(key, gr, 1), it2, members[0], place); return tagOf(step, gr, 1) + " · " + t(ps.ex.n) + (solo ? " · " + shortTxt(ps) : ""); }
    if (gr.kind === "circuit" && g.phase < gr.items.length - 1) { const it2 = gr.items[g.phase + 1]; const ps = presc(prog, ik(key, gr, g.phase + 1), it2, members[0], place); return t(ps.ex.n) + (solo ? " · " + shortTxt(ps) : ""); }
    if (g.set + 1 < nSets) return gr.kind === "single" ? t("Repos {d}, puis série {i} sur {n}", { d: fmtDur(restOf()), i: g.set + 2, n: nSets }) : t("Repos {d}, puis tour {i} sur {n}", { d: fmtDur(restOf()), i: g.set + 2, n: nSets });
    return nextStep ? stepTeaser(nextStep, members) : t("Fin de la séance");
  })();
  const afterRow = h("div", { class: "after" }, h("span", { class: "after-l" }, t("Ensuite")), h("span", { class: "after-v" }, after));

  if (item.unit === "sec") {
    const sec = (item.per[members[0].id] || {}).sec || item.sec || 30;
    const total = sec * (item.uni ? 2 : 1);
    g.hold = g.hold || null;
    const tm = h("div", { class: "big-time tnum" }, fmtDur(g.hold ? Math.max(0, g.hold.end - now()) / 1000 : total));
    const btn = h("button", { class: "btn primary huge wide", onclick: () => { g.hold = { end: now() + total * 1000 }; beepGo(); persist(); A.render(); } }, icon("play", 22), item.uni ? t("Démarrer {n} s par côté", { n: sec }) : t("Démarrer {n} s", { n: sec }));
    if (g.hold) {
      const upd = () => {
        const rem = (g.hold.end - now()) / 1000;
        if (rem <= 0) { g.hold = null; beepGo(); complete(); return; }
        if (item.uni && Math.abs(rem - sec) < 0.25) beep(660, 0.2, 0.25);
        tm.textContent = fmtDur(rem);
        countdownBeeps(rem, key + "hold");
      };
      startTicker(upd);
      box.append(h("div", { class: "timer-card" }, tm, item.uni ? h("div", { class: "now-doing" }, t("Change de côté à mi-temps")) : null, h("button", { class: "btn ghost", onclick: () => { g.hold = null; complete(); } }, t("Terminer maintenant"))), afterRow);
    } else box.append(h("div", { class: "timer-card" }, tm, btn, h("button", { class: "btn ghost", onclick: complete }, t("Fait sans minuteur"))), afterRow);
  } else {
    // Chrono de la série en cours (il démarre à la fin du repos ; toucher pour le remettre à zéro).
    if (!g.t0) g.t0 = now();
    const clockV = h("span", { class: "sc-v tnum" }, fmtDur((now() - g.t0) / 1000));
    const clock = h("button", { type: "button", class: "set-clock", "aria-label": t("Chrono de la série : toucher pour remettre à zéro"), onclick: () => { g.t0 = now(); persist(); clockV.textContent = "0:00"; } },
      h("span", { class: "sc-dot", "aria-hidden": "true" }), h("span", { class: "sc-l" }, t("Série en cours")), clockV);
    startTicker(() => { clockV.textContent = fmtDur((now() - g.t0) / 1000); });
    const what = gr.kind === "superset" ? (g.phase === 0 ? t("{a} fait, passe à {b}", { a: tagOf(step, gr, 0), b: tagOf(step, gr, 1) }) : t("{a} fait, repos", { a: tagOf(step, gr, 1) })) : gr.kind === "circuit" ? t("Fait, exercice suivant") : t("Série faite");
    box.append(clock, h("button", { class: "btn primary huge wide go-btn", onclick: complete }, icon("check", 24), what), afterRow);
  }
  return box;
}

// Repos : anneau lumineux, ressenti, aperçu de la suite, réglages du temps.
function restPanel(g, onEnd, extra = {}) {
  const R = 104;
  const C = 2 * Math.PI * R;
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 240 240");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `<circle cx="120" cy="120" r="${R}" fill="none" stroke="var(--chip)" stroke-width="14"/><circle class="ring-p" cx="120" cy="120" r="${R}" fill="none" stroke="var(--mod, var(--accent))" stroke-width="14" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="0" transform="rotate(-90 120 120)"/>`;
  const arc = svg.querySelector(".ring-p");
  const tm = h("span", { class: "ring-time tnum" }, fmtDur((g.rest.end - now()) / 1000));
  const upd = () => {
    const rem = (g.rest.end - now()) / 1000;
    if (rem <= 0) { beepGo(); onEnd(); return; }
    tm.textContent = fmtDur(rem);
    arc.setAttribute("stroke-dashoffset", String(C * (1 - Math.max(0, Math.min(1, rem / g.rest.total)))));
    countdownBeeps(rem, "rest" + g.rest.end);
  };
  upd();
  startTicker(upd);
  const add = (sec) => { g.rest.end += sec * 1000; g.rest.total = Math.max(g.rest.total, (g.rest.end - now()) / 1000); persist(); upd(); };
  return h("section", { class: "rest-v" + (g.rest.short ? " short" : ""), "aria-label": g.rest.short ? t("Transition") : t("Repos") },
    h("div", { class: "ring" }, svg, h("div", { class: "ring-in" },
      h("span", { class: "ring-l" }, g.rest.short ? t("Transition") : t("Repos")), tm,
      soundOn ? h("span", { class: "ring-s" }, t("bip 3 s avant la fin")) : null)),
    extra.feel || null,
    extra.upnext || null,
    h("div", { class: "rest-ctrl" },
      h("button", { class: "btn ghost", onclick: () => add(-15) }, "−15 s"),
      h("button", { class: "btn ghost", onclick: () => add(30) }, "+30 s"),
      h("button", { class: "btn primary", onclick: () => { onEnd(); } }, t("Passer"))));
}

// Renfo en EMOM.
function emomStep(step, prog, members, next) {
  const key = "emom";
  prog[key] = prog[key] || clk.fresh();
  const c = prog[key];
  const total = step.minutes * 60 + 10;
  const big = h("div", { class: "big-time tnum" }, "");
  const lab = h("div", { class: "now-doing" }, "");
  const upd = () => {
    const e = clk.el(c);
    if (e < 10) { big.textContent = fmtDur(10 - e); lab.textContent = c.running ? t("Prépare-toi") : t("Départ dans 10 s après le lancement"); if (c.running) countdownBeeps(10 - e, "emompre"); return; }
    if (e >= total) { if (c.running) { clk.pause(c); c.accum = total; beepGo(); persist(); } big.textContent = t("Terminé"); lab.textContent = ""; return; }
    const m = Math.floor((e - 10) / 60);
    const rem = 60 - ((e - 10) % 60);
    big.textContent = fmtDur(rem);
    lab.textContent = t("Minute {i} sur {n}", { i: m + 1, n: step.minutes });
    if (c.running) { countdownBeeps(rem, "emom" + m); if (rem > 59.75) beepGo(); }
  };
  upd();
  startTicker(upd);
  const it = step.item;
  return h("div", { class: "step" },
    h("section", { class: "card" }, h("h2", null, t(exById[it.ex].n)), memberLines(it, members, { text: (per) => t("chaque minute : {p}", { p: perText(it, per) }), est: false })),
    h("div", { class: "timer-card" }, big, lab,
      h("button", { class: "btn primary big", onclick: () => { c.running ? clk.pause(c) : clk.start(c); persist(); A.render(); } }, icon(c.running ? "pause" : "play", 20), c.running ? t("Pause") : c.accum ? t("Reprendre") : t("Lancer l’EMOM"))),
    h("button", { class: "btn ghost wide", onclick: next }, t("Passer au WOD"), icon("chevron", 16)));
}

// ---------- WOD ----------
export function wodPhases(w) {
  const ph = [];
  if (w.fmt === "amrap") ph.push({ kind: "work", sec: w.dur * 60, label: "AMRAP" });
  else if (w.fmt === "fortime" || w.fmt === "chipper") ph.push({ kind: "work", sec: w.cap * 60, label: t("Pour le temps"), up: true });
  else if (w.fmt === "emom") for (let i = 0; i < w.dur; i++) ph.push({ kind: "work", sec: 60, label: t("Minute {i} sur {n}", { i: i + 1, n: w.dur }), move: i % w.stations });
  else if (w.fmt === "intervals") for (let r = 0; r < w.rounds; r++) { ph.push({ kind: "work", sec: w.work, label: t("Bloc {i} sur {n}", { i: r + 1, n: w.rounds }) }); if (r < w.rounds - 1) ph.push({ kind: "rest", sec: w.rest, label: t("Repos") }); }
  else if (w.fmt === "tabata") w.items.forEach((it, mi) => {
    for (let r = 0; r < 8; r++) { ph.push({ kind: "work", sec: 20, label: t("Effort {i} sur 8", { i: r + 1 }), move: mi }); ph.push({ kind: "rest", sec: 10, label: t("Repos"), move: mi }); }
    if (mi < w.items.length - 1) ph.push({ kind: "rest", sec: 60, label: t("Changement de mouvement"), move: mi + 1 });
  });
  return ph;
}

function wodStep(w, prog, members, next) {
  prog.wodT = prog.wodT || clk.fresh();
  prog.rounds = prog.rounds || {};
  prog.times = prog.times || {};
  const c = prog.wodT;
  const PRE = 10;
  const ph = wodPhases(w);
  const starts = []; let acc = 0; for (const p of ph) { starts.push(acc); acc += p.sec; }
  const total = acc;
  const big = h("div", { class: "big-time huge tnum" }, "");
  const lab = h("div", { class: "now-doing" }, "");
  const card = h("div", { class: "timer-card wod-timer" }, big, lab);
  const movesBox = h("div");
  let lastMove = -2;
  const drawMoves = (mi) => {
    movesBox.textContent = "";
    movesBox.appendChild(wodMoves(w, members, { active: mi >= 0 ? w.items[mi] : null }));
  };
  const finished = () => clk.el(c) >= PRE + total || (w.fmt !== "amrap" && (w.fmt === "fortime" || w.fmt === "chipper") && members.every((p) => prog.times[p.id] != null));
  const upd = () => {
    const e = clk.el(c);
    if (e < PRE) {
      big.textContent = fmtDur(PRE - e);
      lab.textContent = c.running ? t("Prépare-toi") : t("Lance le chrono quand tout le monde est prêt");
      if (c.running) { countdownBeeps(PRE - e, "wodpre"); }
      if (lastMove !== -1) { drawMoves(-1); lastMove = -1; }
      return;
    }
    if (finished()) {
      if (c.running) { clk.pause(c); beepGo(); vibrate([300, 100, 300]); persist(); A.render(); return; }
      big.textContent = w.fmt === "fortime" || w.fmt === "chipper" ? fmtDur(Math.min(total, e - PRE)) : t("Terminé");
      lab.textContent = t("WOD terminé");
      return;
    }
    const te = e - PRE;
    let i = starts.findIndex((s, k) => te >= s && te < s + ph[k].sec);
    if (i < 0) i = ph.length - 1;
    const p = ph[i];
    const rem = starts[i] + p.sec - te;
    big.textContent = p.up ? fmtDur(te) : fmtDur(rem);
    lab.textContent = p.label + (p.up ? " · " + t("limite {d}", { d: fmtDur(total) }) : "");
    card.classList.toggle("resting", p.kind === "rest");
    const mi = p.move !== undefined ? p.move : -1;
    if (mi !== lastMove) { drawMoves(mi); lastMove = mi; }
    if (c.running) {
      if (!p.up) countdownBeeps(rem, "ph" + i);
      else if (total - te <= 3.2) countdownBeeps(total - te, "cap");
      if (te - starts[i] < 0.25 && te > 0.3) beepGo();
      if (te < 0.25) beepGo();
    }
  };

  // Compteurs par personne
  const counters = h("div", { class: "counters" });
  const isRounds = w.fmt === "amrap" || w.fmt === "intervals";
  const isTime = w.fmt === "fortime" || w.fmt === "chipper";
  for (const p of members) {
    if (isRounds) {
      const n = prog.rounds[p.id] || 0;
      counters.appendChild(h("div", { class: "counter" }, members.length > 1 ? avatar(p, 26) : null, h("span", { class: "grow" }, members.length > 1 ? p.name : t("Tours terminés")),
        h("button", { class: "icon-btn", "aria-label": t("Retirer un tour"), onclick: () => { prog.rounds[p.id] = Math.max(0, n - 1); persist(); A.render(); } }, icon("minus", 18)),
        h("span", { class: "counter-v tnum" }, String(n)),
        h("button", { class: "btn primary small", "aria-label": t("Ajouter un tour pour {name}", { name: p.name }), onclick: () => { prog.rounds[p.id] = n + 1; beep(1200, 0.06, 0.15); persist(); A.render(); } }, t("+1 tour"))));
    } else if (isTime) {
      const tm = prog.times[p.id];
      counters.appendChild(h("div", { class: "counter" }, members.length > 1 ? avatar(p, 26) : null, h("span", { class: "grow" }, members.length > 1 ? p.name : t("Mon temps")),
        tm != null ? h("span", { class: "counter-v tnum" }, fmtDur(tm)) : null,
        tm != null ? h("button", { class: "btn ghost small", onclick: () => { delete prog.times[p.id]; persist(); A.render(); } }, t("Annuler"))
          : h("button", { class: "btn primary small", disabled: !(c.running || c.accum > PRE), onclick: () => { prog.times[p.id] = Math.max(0, clk.el(c) - PRE); beepGo(); persist(); A.render(); } }, t("J’ai fini"))));
    }
  }

  upd();
  startTicker(upd);
  const done = finished();
  return h("div", { class: "step" },
    h("section", { class: "card board main" },
      h("h2", { class: "board-title big" }, wodName(w)),
      h("p", { class: "board-sub" }, wodHeadline(w)),
      w.teamNote ? h("p", { class: "note small" }, t(w.teamNote)) : null,
      briefingBox(w, members, { fold: true, open: !c.accum })),
    card,
    h("div", { class: "row gap center" },
      done ? null : h("button", { class: "btn primary big", onclick: () => { c.running ? clk.pause(c) : clk.start(c); persist(); A.render(); } }, icon(c.running ? "pause" : "play", 20), c.running ? t("Pause") : c.accum ? t("Reprendre") : t("Lancer le chrono")),
      c.accum && !c.running && !done ? h("button", { class: "btn ghost", onclick: async () => { if (await confirmSheet(t("Remettre à zéro ?"), t("Le chrono et les compteurs repartent de zéro."), t("Remettre à zéro"))) { prog.wodT = clk.fresh(); prog.rounds = {}; prog.times = {}; persist(); A.render(); } } }, t("Remettre à zéro")) : null),
    counters.childNodes.length ? h("section", { class: "card" }, counters) : null,
    movesBox,
    h("button", { class: "btn " + (done ? "primary" : "ghost") + " wide", onclick: () => { clk.pause(c); persist(); next(); } }, done ? t("Étape suivante") : t("Terminer le WOD"), icon("chevron", 16)));
}

// ---------- Vélo ----------
function veloPlayer(act, plan, members, place) {
  const prog = act.prog;
  prog.t = prog.t || clk.fresh();
  const c = prog.t;
  const blocks = plan.blocks;
  const starts = []; let acc = 0; for (const b of blocks) { starts.push(acc); acc += b.t; }
  const total = acc;
  const idxAt = (e) => { let i = starts.findIndex((s, k) => e >= s && e < s + blocks[k].t); return i < 0 ? blocks.length - 1 : i; };

  const el = {
    pace: h("div", { class: "v-pace" }), rpm: h("div", { class: "v-rpm tnum" }),
    res: h("div", { class: "v-res-big tnum" }), resSmall: h("div", { class: "v-res-small" }),
    pos: h("span", { class: "v-chip" }), zone: h("span", { class: "v-chip strong" }), rpe: h("div", { class: "v-rpe" }),
    cue: h("div", { class: "v-cue" }), left: h("div", { class: "v-left tnum" }), bar: h("div", { class: "v-bar" }, h("span")),
    total: h("span", { class: "tnum" }), next: h("div", { class: "v-next" }), targets: h("div", { class: "v-targets" }),
    chart: h("div", { class: "v-chart" }),
  };
  const playBtn = h("button", { class: "round-btn big", "aria-label": c.running ? t("Pause") : t("Démarrer"), onclick: () => { c.running ? clk.pause(c) : clk.start(c); persist(); A.render(); } }, icon(c.running ? "pause" : "play", 34));
  const jump = (d) => { const i = idxAt(clk.el(c)); const j = Math.max(0, Math.min(blocks.length - 1, i + d)); clk.set(c, starts[j]); persist(); paint(true); };
  const root = shell(act, plan, modName("velo") + " · " + planTitle(plan), null,
    h("div", { class: "velo" },
      h("div", { class: "v-top" }, el.zone, el.pos, h("span", { class: "grow" }), h("span", { class: "v-total" }, t("Reste") + " ", el.total)),
      el.chart,
      h("div", { class: "v-center" }, el.pace, el.rpm,
        h("div", { class: "v-res" }, el.res, el.resSmall)),
      el.rpe, el.cue,
      h("div", { class: "v-block" }, el.left, el.bar),
      el.targets,
      el.next,
      h("div", { class: "v-ctrl" },
        h("button", { class: "round-btn", "aria-label": t("Bloc précédent"), onclick: () => jump(-1) }, icon("prev", 24)),
        playBtn,
        h("button", { class: "round-btn", "aria-label": t("Bloc suivant"), onclick: () => jump(1) }, icon("next", 24)))),
    { cls: "velo-player" });

  let lastI = -1;
  const paint = (force) => {
    const e = clk.el(c);
    if (e >= total) {
      if (c.running) { clk.pause(c); c.accum = total; beepGo(); vibrate([300, 100, 300]); persist(); }
      act.stage = "finish"; persist(); A.go("finish"); return;
    }
    const i = idxAt(e);
    const b = blocks[i];
    const rem = starts[i] + b.t - e;
    if (i !== lastI || force) {
      const Z = ZONES[b.z];
      root.style.setProperty("--zone", ZCOL[b.z]);
      el.pace.textContent = t(PACES[b.pace].n);
      el.rpm.textContent = t("{a}–{b} tr/min", { a: PACES[b.pace].rpm[0], b: PACES[b.pace].rpm[1] });
      const r = resLabel(b.res, place);
      const watts = place && place.eq.bike && place.eq.bike.on && place.eq.bike.type === "watts" ? blockTargets(b, members[0], place).w : null;
      if (watts) {
        // Home trainer connecté : la puissance cible devient le repère principal.
        const nums = watts.match(/\d+/g).map(Number);
        el.res.textContent = String(Math.round((nums[0] + nums[1]) / 10) * 5);
        el.resSmall.textContent = (watts.includes("*") ? t("watts estimés") : t("watts")) + (members.length > 1 ? " (" + members[0].name + ")" : "");
      } else { el.res.textContent = r.big; el.resSmall.textContent = r.small; }
      el.pos.textContent = b.pos === "danseuse" ? t("Danseuse") : t("Assis");
      el.zone.textContent = Z.n + " · " + t(Z.label);
      el.rpe.textContent = t("Effort {r}/10", { r: Z.rpe }) + " · " + t(Z.talk);
      el.cue.textContent = cueText(b);
      el.targets.textContent = "";
      for (const p of members) {
        const tg = blockTargets(b, p, place);
        const v = [tg.hr, tg.w].filter(Boolean).join(" · ");
        if (v) el.targets.appendChild(h("span", null, members.length > 1 ? p.name + " " : "", v));
      }
      const nb = blocks[i + 1];
      el.next.textContent = nb ? t("Ensuite : {x}", { x: [t(PACES[nb.pace].n), ZONES[nb.z].n, resShort(nb.res, place), fmtDur(nb.t)].join(" · ") }) : t("Dernier bloc");
      el.chart.textContent = ""; el.chart.appendChild(veloChart(plan, i));
      if (lastI >= 0 && i !== lastI && c.running) beepGo();
      lastI = i;
    }
    el.left.textContent = fmtDur(rem);
    el.bar.firstChild.style.width = Math.max(0, Math.min(100, (1 - rem / b.t) * 100)) + "%";
    el.total.textContent = fmtDur(total - e);
    if (c.running) countdownBeeps(rem, "vb" + i);
  };
  paint(true);
  startTicker(() => paint(false));
  if (!c.running && !c.accum) el.cue.textContent = t("Appuie sur lecture pour démarrer. Garde le téléphone visible : l’écran reste allumé.");
  return root;
}

// ---------- Fin de séance ----------
export function viewFinish() {
  A.cleanups && A.cleanups.splice(0).forEach((f) => f());
  keepAwake(false);
  const st = A.st;
  const act = st.active;
  const plan = act.plan;
  const M = MODULES[plan.module];
  const members = plan.members.map(S.profileById).filter(Boolean);
  const started = act.startedAt ? new Date(act.startedAt).getTime() : Date.now();
  const actual = Math.round(Math.max(plan.est * 0.25, Math.min(plan.est * 1.6, (Date.now() - started) / 1000)));
  act.fin = act.fin || { fb: {}, score: {} };
  const fin = act.fin;
  const prog = act.prog || {};
  const w = plan.wod;
  const scoreType = w ? w.score : null;
  const bests = {};
  if (w && w.bench) for (const p of members) bests[p.id] = benchmarkBests(st.history, p.id)[w.bench];
  // Score proposé à partir du chrono.
  for (const p of members) {
    if (!w || fin.score[p.id] !== undefined) continue;
    if ((w.fmt === "amrap" || w.fmt === "intervals") && prog.rounds && prog.rounds[p.id]) fin.score[p.id] = plural(prog.rounds[p.id], "{n} tour", "{n} tours");
    if ((w.fmt === "fortime" || w.fmt === "chipper") && prog.times && prog.times[p.id] != null) fin.score[p.id] = fmtDur(prog.times[p.id]);
  }
  const page = h("main", { class: "page finish", style: { "--mod": M.color } });
  page.appendChild(h("div", { class: "finish-hero" }, icon("check", 40), h("h1", null, t("Séance terminée")), h("p", { class: "muted" }, planModName(plan) + " · " + planTitle(plan) + " · " + fmtMin(actual))));
  const FB = [{ k: -1, n: t("Trop facile") }, { k: 0, n: t("Juste bien") }, { k: 1, n: t("Trop dur") }];
  for (const p of members) {
    const kcal = sessionKcal(plan, p, actual / 60);
    const card = h("section", { class: "card" },
      h("div", { class: "card-head" }, h("div", { class: "row gap" }, avatar(p, 30), h("h2", null, p.name)), h("span", { class: "muted small" }, t("≈ {n} kcal", { n: kcal }))),
      h("p", { class: "field-label" }, t("Ressenti")),
      chips({ options: FB, value: fin.fb[p.id] ?? 0, onChange: (v) => { fin.fb[p.id] = v; persist(); } }));
    if (w) {
      const inp = h("input", { type: "text", id: "score-" + p.id, value: fin.score[p.id] || "", placeholder: scoreType === "time" ? t("ex. 7:45 (ou « cap »)") : scoreType === "rounds" ? t("ex. 8 tours + 12") : t("ex. 120 répétitions") });
      inp.addEventListener("input", () => { fin.score[p.id] = inp.value; persist(); });
      card.append(h("label", { class: "field-label", for: "score-" + p.id }, t("Score du WOD")), inp);
      if (bests[p.id]) card.appendChild(h("p", { class: "muted small" }, t("Meilleur score précédent : {s}", { s: bests[p.id].raw })));
    }
    page.appendChild(card);
  }
  page.appendChild(h("p", { class: "muted small" }, t("Ton ressenti ajuste les prochaines séances : charges, résistance et volume.")));
  // Favori : séance appréciée, à refaire plus tard telle quelle.
  const favT = h("button", { class: "fav-toggle" + (fin.fav ? " on" : ""), "aria-pressed": fin.fav ? "true" : "false",
    onclick: () => { fin.fav = !fin.fav; favT.classList.toggle("on", fin.fav); favT.setAttribute("aria-pressed", fin.fav ? "true" : "false"); persist(); } },
    icon("star", 24), h("span", { class: "grow" }, t("J’ai aimé cette séance"), h("span", { class: "muted small block" }, t("Ajoutée aux favoris pour la refaire plus tard"))));
  page.appendChild(favT);
  const save = () => {
    const pids = members.map((m) => m.id);
    const kcal = {}; for (const p of members) kcal[p.id] = sessionKcal(plan, p, actual / 60);
    const rec = {
      id: uid(), date: new Date().toISOString(), module: plan.module, title: plan.title, params: plan.params, members: pids, placeId: plan.placeId,
      durSec: plan.est, actualSec: actual, plan, wspec: w ? wodSpec(w) : undefined, fav: !!fin.fav, fb: { ...fin.fb }, logs: prog.logs || {}, score: { ...fin.score }, scoreType, bench: w && w.bench, kcal,
      lines: Object.fromEntries(pids.map((id) => [id, summaryLines(plan, id)])),
    };
    for (const id of pids) if (rec.fb[id] === undefined) rec.fb[id] = 0;
    applyResults(st.profiles, rec);
    st.history.unshift(rec);
    S.compact();
    st.active = null;
    S.saveNow();
    A.go("home");
    toast(t("Séance enregistrée"));
  };
  page.appendChild(h("div", { class: "sticky-cta" },
    h("button", { class: "btn ghost", onclick: async () => { if (await confirmSheet(t("Ne pas enregistrer ?"), t("Cette séance ne comptera pas dans ton historique et tes repères ne seront pas mis à jour."), t("Ne pas enregistrer"), true)) { st.active = null; S.save(); A.go("home"); } } }, t("Ne pas enregistrer")),
    h("button", { class: "btn primary big grow", onclick: save }, icon("check", 20), t("Enregistrer"))));
  return page;
}
