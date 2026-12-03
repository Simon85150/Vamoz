// Vamoz — affichage d'une séance générée, avant de la démarrer.
import { A, MODULES } from "./ctx.js";
import * as S from "./store.js";
import { h, icon, avatar, toast, sheet, put, dateFr } from "./ui.js";
import { exById, swapItem, perText, forceTitle } from "./strength.js";
import { ZONES, PACES, zoneMinutes, resShort, blockTargets, cueText, terrainName } from "./cycling.js";
import { wmById, rerollWod, rerollRenfo, wodRepsText, wodName, renfoName, warmItemName, wodBriefing, wodPacing } from "./wod.js";
import { fmtDur, fmtMin, platesText } from "./engine.js";
import { t, tx, plural, w as wFmt } from "./i18n.js";
import { ssGoalName, rpeOf } from "./superset.js";
import { focusLabel } from "./zones.js";
import { progLong } from "./progress.js";
import { guideBlock, guideName } from "./guideui.js";

export const ZCOL = ["", "var(--z1)", "var(--z2)", "var(--z3)", "var(--z4)", "var(--z5)", "var(--z6)"];

// ---------- Titres (toujours recalculés dans la langue courante) ----------
export function planTitle(plan) {
  if (plan.custom) return plan.custom.name || t("Sur mesure");
  if (plan.module === "force") return forceTitle(plan.params);
  if (plan.module === "superset") return ssTitle(plan.params);
  if (plan.module === "velo") return terrainName(plan.params.terrain);
  if (plan.module === "wod" && plan.wod) return wodName(plan.wod);
  if (plan.module === "mobilite") return t("Mobilité posture");
  return plan.title || "";
}
export const ssTitle = (params) => t(ssGoalName(params.goal)) + " · " + focusLabel(params);
export const isStrength = (m) => m === "force" || m === "superset";
export const modName = (k) => t(MODULES[k].n);
// Nom de l'espace d'une séance : module ou « Sur mesure ».
export const planModName = (plan) => (plan.custom || (plan.params && plan.params.custom) ? t("Sur mesure") : modName(plan.module));
// Titre d'une séance de l'historique : « Hyperset · Force · Corps entier ».
export function recTitle(r) {
  if (r.params && r.params.custom) return t("Sur mesure") + " · " + (r.params.customName || (r.plan && r.plan.custom && r.plan.custom.name) || "");
  let sub;
  if (r.module === "force" && r.params && r.params.type) sub = forceTitle(r.params);
  else if (r.module === "superset" && r.params) sub = ssTitle(r.params);
  else if (r.module === "velo" && r.params && r.params.terrain) sub = terrainName(r.params.terrain);
  else if (r.module === "wod" && r.wspec) sub = wodName(r.wspec);
  else if (r.module === "mobilite") sub = t("Mobilité posture");
  else sub = String(r.title || "").replace(/^(Vélo|WOD) · /, "");
  return modName(r.module) + " · " + sub;
}

// Personnes en mode prudence parmi les participants.
export const cautious = (members) => members.filter((m) => m.caution);
// Séance intense : force lourde ou circuit, WOD, ou vélo qui monte en zone 4 et plus.
export function isIntense(plan) {
  if (plan.custom && plan.custom.mode === "manual") return true;
  if (plan.module === "wod" || plan.module === "superset") return true;
  if (plan.module === "velo") return plan.blocks.some((b) => b.z >= 4);
  return !!plan.params && (plan.params.type === "force" || plan.params.type === "circuit");
}

export function cautionBox(members) {
  const c = cautious(members);
  if (!c.length) return null;
  const names = c.map((m) => m.name).join(", ");
  return h("div", { class: "caution-box", role: "note" },
    icon("heart", 18),
    h("div", null,
      h("strong", null, members.length > 1 ? t("Mode prudence : {names}", { names }) : t("Mode prudence activé")),
      h("p", { class: "small" }, t("Charges et intensité réduites, pas de sprint ni d’effort maximal. Arrête-toi en cas de douleur dans la poitrine, d’essoufflement inhabituel, de vertige ou de malaise."))));
}

// Rappel avant une séance intense pour les personnes en mode prudence. Promesse : true = démarrer.
export function cautionReminder(plan, members) {
  const c = cautious(members);
  if (!c.length || !isIntense(plan)) return Promise.resolve(true);
  return new Promise((resolve) => {
    let done = false;
    sheet({
      title: t("Avant de commencer"),
      body: h("div", { class: "stack" },
        h("p", null, t("Cette séance contient des efforts soutenus. Pour {names}, Vamoz a déjà réduit les charges et l’intensité.", { names: c.map((m) => m.name).join(", ") })),
        h("ul", { class: "bullets small" },
          h("li", null, t("Avis médical recommandé avant de reprendre une activité intense, si ce n’est pas déjà fait.")),
          h("li", null, t("Échauffe-toi complètement et garde une respiration qui te permet de parler par phrases courtes.")),
          h("li", null, t("Arrête immédiatement en cas de douleur dans la poitrine, de vertige, de palpitations ou d’essoufflement inhabituel.")))),
      actions: [
        { label: t("Annuler"), kind: "ghost", onClick: () => { done = true; resolve(false); } },
        { label: t("Compris, démarrer"), kind: "primary", onClick: () => { done = true; resolve(true); } },
      ],
      onClose: () => { if (!done) resolve(false); },
    });
  });
}

export function viewPlan() {
  const st = A.st;
  const plan = st.active.plan;
  const M = MODULES[plan.module];
  const members = plan.members.map(S.profileById).filter(Boolean);
  const place = S.placeById(plan.placeId) || S.selectedPlace();
  const page = h("main", { class: "page plan", style: { "--mod": M.color } });
  page.appendChild(A.pageHead(planModName(plan), { onBack: () => { A.st.active = null; S.save(); A.go("home"); } }));

  page.appendChild(h("div", { class: "plan-hero" },
    h("h1", { class: "plan-title" }, planTitle(plan)),
    h("div", { class: "plan-meta" },
      h("span", null, icon("timer", 16), fmtMin(plan.est)),
      h("span", null, icon("pin", 16), place ? place.name : ""),
      h("span", { class: "avatars" }, members.map((m) => avatar(m, 22))))));

  const regen = () => { A.generate(plan.module, plan.params); };
  const actions = h("div", { class: "row gap wrap plan-actions" },
    plan.custom && plan.custom.mode === "manual" ? null : h("button", { class: "btn ghost small", onclick: regen }, icon("refresh", 16), plan.custom ? t("Recalculer") : t("Autre séance")),
    plan.custom ? h("button", { class: "btn ghost small", onclick: () => { A.st.active = null; S.save(); A.go("customEdit", { id: plan.custom.id }); } }, icon("edit", 16), t("Modifier la séance")) : null);
  if (plan.module === "wod") {
    put(actions, 
      h("button", { class: "btn ghost small", onclick: () => { rerollWod(plan, members, place); S.save(); A.render(); toast(t("Nouveau WOD")); } }, icon("swap", 16), t("Changer le WOD")),
      plan.renfo ? h("button", { class: "btn ghost small", onclick: () => { rerollRenfo(plan, members, place); S.save(); A.render(); toast(t("Nouveau renfo")); } }, icon("swap", 16), t("Changer le renfo")) : null);
  }
  page.appendChild(actions);
  if (plan.replayOf) page.appendChild(h("p", { class: "note-info small" }, icon("star", 14), " " + t("Même séance que le {d}, charges recalculées pour aujourd’hui.", { d: dateFr(plan.replayOf.date, false) })));
  if (plan.custom && plan.custom.fit === "over") page.appendChild(h("p", { class: "warn-box small" }, t("Trop d’exercices pour {d} min : séries réduites au minimum. Retire un exercice ou allonge la durée.", { d: Math.round(plan.custom.target / 60) })));
  if (plan.custom && plan.custom.fit === "under") page.appendChild(h("p", { class: "note small" }, t("Avec ces exercices, la séance remplit environ {n} min sur {d} : ajoute des exercices pour aller jusqu’au bout.", { n: Math.round(plan.est / 60), d: Math.round(plan.custom.target / 60) })));
  const cb = cautionBox(members);
  if (cb) page.appendChild(cb);

  if (isStrength(plan.module)) page.appendChild(forceBody(plan, members, place));
  else if (plan.module === "mobilite") page.appendChild(mobilityBody(plan));
  else if (plan.module === "velo") page.appendChild(veloBody(plan, members, place));
  else page.appendChild(wodBody(plan, members, place));

  page.appendChild(h("div", { class: "sticky-cta" }, h("button", {
    class: "btn primary big", onclick: async () => {
      if (!(await cautionReminder(plan, members))) return;
      st.active.stage = "player";
      st.active.startedAt = new Date().toISOString();
      st.active.prog = { step: 0 };
      S.save();
      A.go("player");
    },
  }, icon("play", 20), t("Démarrer la séance"))));
  return page;
}

// ---------- Listes simples (échauffement, retour au calme) ----------
export function listCard(title, items, cls = "") {
  const total = items.reduce((s, x) => s + x.sec, 0);
  return h("section", { class: "card list-card " + cls },
    h("div", { class: "card-head" }, h("h2", null, title), h("span", { class: "muted small" }, fmtMin(total))),
    h("ol", { class: "drills" }, items.map((x) => h("li", null, x.prep ? h("span", null, warmItemName(x)) : guideName(warmItemName(x), x.n), h("span", { class: "muted tnum" }, fmtDur(x.sec))))));
}

// ---------- Force ----------
export function memberLines(item, members, opts = {}) {
  const box = h("div", { class: "per" });
  const single = members.length === 1;
  for (const m of members) {
    const per = item.per[m.id];
    if (!per) continue;
    const ex = exById[per.ex];
    const diff = per.ex !== item.ex;
    box.appendChild(h("div", { class: "per-line" + (single ? " solo" : "") },
      single ? null : avatar(m, 24),
      h("div", { class: "per-txt" },
        h("div", null, single ? null : h("strong", null, m.name + " "), diff && !single ? h("span", { class: "variant" }, t(ex.n) + " · ") : null, h("span", { class: "per-main" }, opts.text ? opts.text(per) : perText(item, per))),
        per.side ? h("div", { class: "muted small" }, t("Disques : {p}", { p: platesText(per.side) })) : null,
        per.ramp && opts.ramp !== false ? h("div", { class: "muted small" }, t("Montée en charge : {list}", { list: per.ramp.map((r) => r.r + " × " + wFmt(r.kg)).join(", ") })) : null,
        per.note ? h("div", { class: "note small" }, tx(per.note)) : null,
        per.info ? h("div", { class: "muted small" }, tx(per.info)) : null,
        per.prog && progLong(per.prog) ? h("div", { class: "prog-line small" }, progLong(per.prog)) : null,
        per.est && opts.est !== false ? h("div", { class: "muted small" }, t("Charge estimée : ajuste si besoin, Vamoz apprendra de ta séance.")) : null)));
  }
  return box;
}

function exInfo(ex, members) {
  const lead = members[0];
  return h("div", { class: "ex-info" },
    guideBlock(ex.id, { desc: ex.c }),
    h("button", {
      class: "link small", onclick: (e) => {
        lead.excluded = [...new Set([...(lead.excluded || []), ex.id])];
        S.save();
        e.currentTarget.textContent = t("Ne sera plus proposé à {name}", { name: lead.name });
        e.currentTarget.disabled = true;
      },
    }, t("Ne plus me proposer cet exercice")));
}

export function restTxt(sec) { return sec >= 60 ? (sec % 60 ? fmtDur(sec) : t("{n} min", { n: sec / 60 })) : t("{n} s", { n: sec }); }

export function groupHead(gr, letter, module) {
  if (gr.posture) return gr.kind === "superset" ? t("Bloc posture · {n} tours · repos {r} après la paire", { n: gr.sets, r: restTxt(gr.rest) }) : t("Bloc posture · {n} séries · repos {r}", { n: gr.items[0].sets, r: restTxt(gr.items[0].rest) });
  if (gr.kind === "superset" && module === "superset") return t("Superset {l} · {n} tours · RPE {rpe} · repos {r} après la paire", { l: letter, n: gr.sets, rpe: rpeOf(gr.items[0]), r: restTxt(gr.rest) });
  if (gr.kind === "superset") return t("Hyperset {l} · {n} tours · repos {r} après la paire", { l: letter, n: gr.sets, r: restTxt(gr.rest) });
  if (gr.kind === "circuit") return t("Circuit {l}", { l: letter }) + " · " + plural(gr.rounds, "{n} tour", "{n} tours") + " · " + t("15 s entre exercices · {r} entre tours", { r: restTxt(gr.restRound) });
  return letter + " · " + plural(gr.items[0].sets, "{n} série", "{n} séries") + " · " + t("repos {r}", { r: restTxt(gr.items[0].rest) });
}

// Mode d'emploi du Super Set : enchaînement, RPE visé, progression.
function supersetNote(plan) {
  const rpe = plan.groups.length ? rpeOf(plan.groups[0].items[0]) : 8;
  return h("section", { class: "card coach-note" },
    h("h2", { class: "small-h" }, t("Mode d’emploi")),
    h("ul", { class: "small" },
      h("li", null, t("Enchaîne A1 puis A2 sans pause, repos seulement après A2.")),
      h("li", null, t("RPE {r} : à la fin de la série, tu pourrais encore faire {n} répétitions propres.", { r: rpe, n: 10 - rpe })),
      h("li", null, t("Charge trop facile ou trop dure ? Corrige-la avec « Ajuster » pendant la séance et indique ton ressenti à la fin : Vamoz recalcule tes charges pour la suivante."))),
    plan.short ? h("p", { class: "note small" }, plan.shortZones ? t(SHORT_ZONES) : t("Peu d’exercices possibles avec le matériel de ce lieu : la séance est plus courte que prévu.")) : null);
}

// Option posture : ce que l'option change dans la séance.
function postureNote(plan, members) {
  const pi = plan.posture;
  const names = members.filter((m) => pi.who.includes(m.id)).map((m) => m.name).join(", ");
  return h("section", { class: "card coach-note posture-note" },
    h("h2", { class: "small-h" }, t("Option posture") + (names ? " · " + names : "")),
    h("ul", { class: "small" },
      h("li", null, t("Échauffement postural : ouverture du haut du dos, activation du gainage et des fessiers.")),
      plan.groups.some((g) => g.posture) ? h("li", null, t("Bloc posture en fin de séance : haut du dos, puis gainage ou fessiers.")) : null,
      pi.push ? h("li", null, t("Tirage : {a} séries · poussée : {b} séries (repère : 3 pour 2).", { a: pi.pull, b: pi.push })) : null,
      h("li", null, t("Retour au calme : étirement des pectoraux et des fléchisseurs de hanche."))));
}

// Séance « Mobilité posture ».
function mobilityBody(plan) {
  const box = h("div", { class: "plan-body" });
  box.appendChild(h("section", { class: "card coach-note" },
    h("h2", { class: "small-h" }, t("Mode d’emploi")),
    h("ul", { class: "small" },
      h("li", null, t("Pour les jours sans entraînement : 10 min suffisent, la régularité compte plus que l’intensité.")),
      h("li", null, t("Mouvements lents, respiration calme, jamais de douleur. Touche un exercice pour voir les consignes.")),
      h("li", null, t("Sans matériel : une serviette roulée remplace le rouleau.")))));
  box.appendChild(listCard(t("Mobilité posture"), plan.items));
  return box;
}

const SHORT_ZONES = "Toutes les zones choisies sont couvertes sans répéter un type de mouvement : la séance est plus courte que prévu. Ajoute une zone pour la remplir.";
function forceBody(plan, members, place) {
  const box = h("div", { class: "plan-body" });
  if (plan.module === "force" && !plan.custom && plan.short) box.appendChild(h("p", { class: "note small" }, plan.shortZones ? t(SHORT_ZONES) : t("Peu d’exercices possibles avec le matériel de ce lieu : la séance est plus courte que prévu.")));
  if (plan.module === "superset") box.appendChild(supersetNote(plan));
  if (plan.posture) box.appendChild(postureNote(plan, members));
  if (plan.warm.length) box.appendChild(listCard(t("Échauffement"), plan.warm));
  plan.groups.forEach((gr, gi) => {
    const letter = String.fromCharCode(65 + gi);
    const card = h("section", { class: "card ex-card" });
    card.appendChild(h("div", { class: "eyebrow" }, groupHead(gr, letter, plan.module)));
    gr.items.forEach((it, ii) => {
      const ex = exById[it.per[members[0].id] ? it.per[members[0].id].ex : it.ex] || exById[it.ex];
      const info = h("div", { class: "ex-info-wrap", hidden: true }, exInfo(ex, members));
      const tag = gr.kind === "superset" ? letter + (ii + 1) : gr.kind === "circuit" ? String(ii + 1) : null;
      card.appendChild(h("div", { class: "ex" },
        h("div", { class: "ex-head" },
          tag ? h("span", { class: "tag" }, tag) : null,
          h("h3", null, t(ex.n)),
          h("button", { class: "icon-btn small", "aria-label": t("Voir le geste : {ex}", { ex: t(ex.n) }), "aria-expanded": "false", onclick: (e) => { info.hidden = !info.hidden; e.currentTarget.setAttribute("aria-expanded", info.hidden ? "false" : "true"); } }, icon("info", 20)),
          h("button", {
            class: "icon-btn small", "aria-label": t("Remplacer {ex}", { ex: t(ex.n) }), onclick: () => {
              if (swapItem(plan, gi, ii, members, place)) { S.save(); A.render(); toast(t("Exercice remplacé")); }
              else toast(t("Pas d’alternative avec ce matériel"));
            },
          }, icon("swap", 20))),
        memberLines(it, members),
        it.pc ? h("p", { class: "posture-cue small" }, t(it.pc)) : null,
        info));
    });
    box.appendChild(card);
  });
  if (plan.cool.length) box.appendChild(listCard(t("Retour au calme"), plan.cool));
  return box;
}

// ---------- Vélo ----------
export function veloChart(plan, cur = -1) {
  const W = 340, H = 92, total = plan.blocks.reduce((s, b) => s + b.t, 0);
  let x = 0;
  const rects = plan.blocks.map((b, i) => {
    const bw = (b.t / total) * W, hh = (b.z / 6) * (H - 18);
    const r = `<rect x="${x.toFixed(2)}" y="${(H - 16 - hh).toFixed(2)}" width="${Math.max(0.8, bw - 0.6).toFixed(2)}" height="${hh.toFixed(2)}" fill="${ZCOL[b.z]}" opacity="${cur >= 0 && i !== cur ? 0.55 : 1}"/>`;
    x += bw;
    return r;
  }).join("");
  const mid = Math.round(total / 120);
  const labels = `<text x="0" y="${H - 2}" class="ax">0</text><text x="${W / 2}" y="${H - 2}" class="ax" text-anchor="middle">${t("{n} min", { n: mid })}</text><text x="${W}" y="${H - 2}" class="ax" text-anchor="end">${t("{n} min", { n: Math.round(total / 60) })}</text>`;
  const s = h("div", { class: "chart", role: "img", "aria-label": t("Profil de la séance par zones d’effort") });
  s.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" width="100%" height="${H}"><line x1="0" y1="${H - 16}" x2="${W}" y2="${H - 16}" class="base"/>${rects}${labels}</svg>`;
  return s;
}

function veloBody(plan, members, place) {
  const box = h("div", { class: "plan-body" });
  const mins = zoneMinutes(plan);
  box.appendChild(h("section", { class: "card" },
    veloChart(plan),
    h("div", { class: "zone-legend" }, mins.map((m, z) => (z && m >= 0.25 ? h("span", { class: "zl" }, h("i", { style: { background: ZCOL[z] } }), ZONES[z].n + " " + t(ZONES[z].label) + " · " + t("{n} min", { n: Math.round(m) })) : null))),
    h("p", { class: "muted small" }, t("Allure = vitesse des jambes. Résistance = dureté du pédalage. Les deux se lisent ensemble : en montagne, « lent » avec une résistance lourde est l’effort le plus dur."))));
  // Repères personnels
  const tgt = h("section", { class: "card" }, h("div", { class: "card-head" }, h("h2", null, t("Tes repères par zone"))));
  const tbl = h("div", { class: "ztable" });
  for (let z = 1; z <= 6; z++) {
    if (mins[z] < 0.25) continue;
    tbl.appendChild(h("div", { class: "zrow" },
      h("span", { class: "zchip", style: { background: ZCOL[z] } }, ZONES[z].n),
      h("span", { class: "grow" }, t(ZONES[z].label), h("span", { class: "muted small" }, " · " + t("effort {r}/10", { r: ZONES[z].rpe }) + " · " + t(ZONES[z].talk))),
      h("span", { class: "zper" }, members.map((m) => { const bt = blockTargets({ z }, m, place); const v = [bt.hr, bt.w].filter(Boolean).join(" · "); return v ? h("span", { class: "small" }, members.length > 1 ? m.name + " " : "", v) : null; }))));
  }
  tgt.appendChild(tbl);
  if (members.some((m) => !m.birthYear && !m.hrMax)) tgt.appendChild(h("p", { class: "muted small" }, t("Ajoute ton année de naissance dans ton profil pour afficher tes zones de fréquence cardiaque.")));
  if (place && place.eq.bike && place.eq.bike.type === "watts" && members.some((m) => !m.ftp)) tgt.appendChild(h("p", { class: "muted small" }, t("* Watts estimés sans FTP saisie : à affiner dans ton profil.")));
  box.appendChild(tgt);
  // Déroulé
  const list = h("ol", { class: "blocks" });
  let at = 0;
  for (const b of plan.blocks) {
    list.appendChild(h("li", { class: "blk" },
      h("span", { class: "blk-t tnum" }, fmtDur(at)),
      h("span", { class: "zchip", style: { background: ZCOL[b.z] } }, ZONES[b.z].n),
      h("span", { class: "grow" }, h("strong", null, t(PACES[b.pace].n)), " · " + resShort(b.res, place) + (b.pos === "danseuse" ? " · " + t("danseuse") : ""), h("span", { class: "muted small block" }, cueText(b))),
      h("span", { class: "muted tnum" }, fmtDur(b.t))));
    at += b.t;
  }
  box.appendChild(h("section", { class: "card" }, h("div", { class: "card-head" }, h("h2", null, t("Déroulé")), h("span", { class: "muted small" }, plural(plan.blocks.length, "{n} bloc", "{n} blocs"))), list));
  return box;
}

// ---------- WOD ----------
// Charge d'un mouvement de WOD pour une personne (« 43 kg », « 22,5 kg par main »).
export const wodLoad = (per) => (per.kg !== undefined && per.kg !== null ? wFmt(per.kg, per.lt === "db" || per.lt === "kb") : "");

export function wodMoves(w, members, opts = {}) {
  const box = h("div", { class: "moves" });
  const ordered = w.fmt === "emom" || w.fmt === "tabata";
  for (const [k, it] of w.items.entries()) {
    const m = wmById[it.m];
    const lead = it.per[members[0].id];
    const tag = ordered ? h("span", { class: "tag" }, String(k + 1)) : null;
    const same = members.every((p) => it.per[p.id].n === lead.n && wodRepsText(it, it.per[p.id], w) === wodRepsText(it, lead, w) && wodLoad(it.per[p.id]) === wodLoad(lead));
    const row = h("div", { class: "move" + (opts.active === it ? " active" : "") },
      members.length > 1 && !same
        ? h("div", { class: "move-main" }, tag, guideName(t(m.lv[2].n), m.lv[2].n, "move-n"))
        : h("div", { class: "move-main" }, tag, w.fmt === "tabata" ? null : h("span", { class: "move-reps tnum" }, wodRepsText(it, lead, w)), guideName(t(lead.n), lead.n, "move-n"), wodLoad(lead) ? h("span", { class: "move-kg" }, wodLoad(lead)) : null));
    if (members.length > 1 && !same) {
      row.appendChild(h("div", { class: "per" }, members.map((p) => {
        const per = it.per[p.id];
        const ld = wodLoad(per);
        return h("div", { class: "per-line" }, avatar(p, 20), h("div", { class: "per-txt small" }, h("strong", null, p.name + " "), w.fmt === "tabata" ? "" : wodRepsText(it, per, w) + " ", guideName(t(per.n), per.n), ld ? " · " + ld : "", per.note ? h("span", { class: "note" }, " · " + tx(per.note)) : null));
      })));
    } else if (lead.note) row.appendChild(h("div", { class: "note small" }, tx(lead.note)));
    box.appendChild(row);
  }
  return box;
}

export function wodHeadline(w) {
  if (w.fmt === "amrap") return t("Un maximum de tours en {n} min", { n: w.dur });
  if (w.fmt === "fortime" || w.fmt === "chipper") {
    const what = w.rft ? plural(w.rft, "{n} tour", "{n} tours") + ", " : w.scheme ? t("{s} répétitions", { s: w.scheme.join("-") }) + ", " : "";
    return what + t("le plus vite possible · limite {n} min", { n: w.cap });
  }
  if (w.fmt === "emom") return t("Au début de chaque minute, la station suivante · {n} min", { n: w.dur });
  if (w.fmt === "intervals") return t("{r} blocs de {m} min, 1 min de repos entre les blocs", { r: w.rounds, m: w.work / 60 });
  if (w.fmt === "tabata") return t("Par mouvement : 8 × (20 s d’effort, 10 s de repos), 1 min entre les mouvements");
  return "";
}

// Briefing du coach : le déroulé du WOD, puis le rythme et les coupures, expliqués avant de lancer le chrono.
export function briefingBox(w, members, opts = {}) {
  const rules = wodBriefing(w);
  const pace = wodPacing(w, members);
  if (!rules.length && !pace.length) return null;
  const ul = (lines) => h("ul", { class: "briefing-list" }, lines.map((x) => h("li", null, x)));
  const inner = [
    rules.length ? ul(rules) : null,
    pace.length ? h("div", { class: "briefing-sub" }, t("Rythme et coupures")) : null,
    pace.length ? ul(pace) : null,
  ];
  if (opts.fold) return h("details", { class: "briefing small", open: !!opts.open }, h("summary", null, t("Briefing du coach")), inner);
  return h("div", { class: "briefing small" }, h("div", { class: "briefing-h" }, t("Briefing du coach")), inner);
}

function wodBody(plan, members, place) {
  const box = h("div", { class: "plan-body board-body" });
  if (plan.long) box.appendChild(h("p", { class: "warn-box small" }, t("Ce WOD demande plus de temps que la durée choisie : prévois environ {n} min.", { n: Math.round(plan.est / 60) })));
  box.appendChild(listCard(t("Échauffement"), plan.warm));
  if (plan.renfo) {
    const it = plan.renfo.item;
    const ex = exById[it.ex];
    const txt = plan.renfo.kind === "emom" ? (per) => t("chaque minute : {p}", { p: perText(it, per) }) : (per) => perText(it, per);
    box.appendChild(h("section", { class: "card board" },
      h("div", { class: "board-tag" }, t("Renfo") + " · " + renfoName(plan.renfo) + (plan.renfo.kind === "sets" ? " · " + t("repos {r}", { r: restTxt(it.rest) }) : "")),
      h("h3", { class: "board-title" }, t(ex.n)),
      memberLines(it, members, { text: txt, est: false }),
      h("details", { class: "small" }, h("summary", null, t("Voir le geste et les consignes")), guideBlock(ex.id, { desc: ex.c }))));
  }
  const w = plan.wod;
  box.appendChild(h("section", { class: "card board main" },
    h("div", { class: "board-tag" }, "WOD"),
    h("h3", { class: "board-title big" }, wodName(w)),
    h("p", { class: "board-sub" }, wodHeadline(w)),
    w.teamNote ? h("p", { class: "note small" }, t(w.teamNote)) : null,
    briefingBox(w, members),
    wodMoves(w, members)));
  if (plan.finisher) {
    const f = plan.finisher;
    box.appendChild(h("section", { class: "card board" },
      h("div", { class: "board-tag" }, t("Finisher") + " · " + plural(f.rounds, "{n} tour", "{n} tours") + " · " + t("environ {n} min", { n: f.minutes })),
      f.items.map((it) => h("div", { class: "ex" }, h("h3", null, guideName(t(exById[it.ex].n), exById[it.ex].n)), memberLines(it, members, { ramp: false, est: false })))));
  }
  box.appendChild(listCard(t("Retour au calme"), plan.cool));
  return box;
}
