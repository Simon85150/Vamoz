// Vamoz — écrans des séances sur mesure : liste, éditeur (mode auto ou manuel), choix des exercices par zone.
import { A } from "./ctx.js";
import * as S from "./store.js";
import { h, icon, chips, stepper, toggle, field, numInput, toast, confirmSheet } from "./ui.js";
import { exById, FORCE_TYPES } from "./strength.js";
import { EXERCISES } from "./data.js";
import { eqOk, fmtMin } from "./engine.js";
import {
  WORK_ZONES, CUSTOM_MODES, exercisesFor, newTemplate, defaultEntry, genCustom, genCustomManual, toManual, isLoadable, perHand,
} from "./custom.js";
import { restTxt } from "./plan.js";
import { t, tOpts, plural, num, toDisp, fromDisp, unitLabel } from "./i18n.js";

const MOD = { "--mod": "var(--force)" };
const clone = (x) => JSON.parse(JSON.stringify(x));
let draft = null;
let pickZone = "all";

const templates = () => (A.st.custom = A.st.custom || []);
const missingAt = (tpl, place) => tpl.items.filter((x) => exById[x.ex] && !eqOk(place, exById[x.ex].eq)).length;
const fold = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function summary(tpl, members, place) {
  const n = plural(tpl.items.length, "{n} exercice", "{n} exercices");
  if (tpl.mode === "manual") {
    let dur = "";
    if (tpl.items.length && members.length && place) dur = " · ≈ " + fmtMin(genCustom(tpl, members, place, 1).est);
    return t("Définie par toi") + " · " + n + dur;
  }
  return t("Construite par Vamoz") + " · " + n + " · " + t("{n} min", { n: tpl.duration });
}

// ---------- Liste ----------
export function viewCustomList() {
  const list = templates();
  const members = S.selectedMembers();
  const place = S.selectedPlace();
  const page = h("main", { class: "page custom", style: MOD });
  page.appendChild(A.pageHead(t("Sur mesure"), { onBack: () => A.go("home") }));
  page.appendChild(h("p", { class: "muted" }, t("Crée tes propres séances et relance-les quand tu veux. Elles restent adaptées à chaque personne présente.")));

  if (list.length) {
    const box = h("div", { class: "list" });
    for (const tpl of list) {
      const miss = place ? missingAt(tpl, place) : 0;
      box.appendChild(h("article", { class: "card ctpl" },
        h("button", { class: "ctpl-head", onclick: () => edit(tpl.id) },
          h("span", { class: "grow" }, h("strong", { class: "ctpl-name" }, tpl.name), h("span", { class: "muted small block" }, summary(tpl, members, place))),
          icon("edit", 20)),
        miss ? h("p", { class: "note small" }, plural(miss, "{n} exercice sans matériel à « {place} » : remplacé au lancement", "{n} exercices sans matériel à « {place} » : remplacés au lancement", { place: place.name })) : null,
        h("button", { class: "btn primary wide", onclick: () => launch(tpl.id) }, icon("play", 18), t("Lancer"))));
    }
    page.appendChild(h("section", { class: "block" }, h("div", { class: "block-head" }, h("h2", null, t("Mes séances"))), box));
  }

  page.appendChild(h("section", { class: "block" },
    h("div", { class: "block-head" }, h("h2", null, t("Créer une séance"))),
    h("div", { class: "list" }, CUSTOM_MODES.map((m) => h("button", { class: "list-item card cmode", onclick: () => { draft = null; A.go("customEdit", { id: null, mode: m.k }); } },
      h("span", { class: "tile-ic" }, icon(m.k === "auto" ? "bolt" : "edit", 24)),
      h("span", { class: "grow" }, h("strong", null, t(m.n)), h("span", { class: "muted small block" }, t(m.d))),
      icon("chevron", 18))))));
  return page;
}

function edit(id) { draft = null; A.go("customEdit", { id }); }
function launch(id) { A.generate("force", { custom: id }); }

// ---------- Éditeur ----------
export function viewCustomEdit(route) {
  const list = templates();
  const existing = route.id ? list.find((x) => x.id === route.id) : null;
  const key = route.id || "new";
  if (!draft || draft._for !== key) draft = { ...clone(existing || newTemplate(route.mode || "auto")), _for: key };
  const d = draft;
  const members = S.selectedMembers();
  const place = S.selectedPlace();
  const page = h("main", { class: "page editor custom-edit", style: MOD });
  page.appendChild(A.pageHead(existing ? existing.name : t("Nouvelle séance"), { onBack: () => { draft = null; A.go("custom"); } }));

  const name = h("input", { id: "ct-name", type: "text", maxlength: "40", value: d.name || "", placeholder: t("Ex. Haut du corps du lundi") });
  name.addEventListener("input", () => { d.name = name.value; });
  const est = h("div", { class: "cest", role: "status", "aria-live": "polite" });
  const updEst = () => {
    est.textContent = "";
    if (!d.items.length) { est.appendChild(h("p", { class: "muted small" }, t("Ajoute des exercices pour voir la durée estimée."))); return; }
    const plan = genCustom(d, members, place, 1);
    est.appendChild(h("p", null, h("strong", null, t("Durée estimée : ≈ {d}", { d: fmtMin(plan.est) }))));
    const fit = plan.custom.fit;
    if (fit === "over") est.appendChild(h("p", { class: "warn-box small" }, t("Trop d’exercices pour {d} min : séries réduites au minimum. Retire un exercice ou allonge la durée.", { d: d.duration })));
    if (fit === "under") est.appendChild(h("p", { class: "note small" }, t("Avec ces exercices, la séance remplit environ {n} min sur {d} : ajoute des exercices pour aller jusqu’au bout.", { n: Math.round(plan.est / 60), d: d.duration })));
  };

  const form = h("div", { class: "form" },
    field(t("Nom de la séance"), name, null, "ct-name"),
    field(t("Mode"), chips({ options: tOpts(CUSTOM_MODES), value: d.mode, label: t("Mode"), onChange: (v) => {
      if (v === d.mode) return;
      if (v === "manual") d.items = toManual(d, members, place);
      d.mode = v;
      A.render();
    } }), t((CUSTOM_MODES.find((m) => m.k === d.mode) || CUSTOM_MODES[0]).d)));
  if (d.mode !== "manual") {
    form.append(
      field(t("Durée"), h("div", { class: "row gap wrap" },
        stepper({ value: d.duration, min: 10, max: 120, step: 5, format: (v) => t("{n} min", { n: v }), label: t("Durée"), onChange: (v) => { d.duration = v; updEst(); } }),
        chips({ small: true, options: [20, 30, 45, 60].map((x) => ({ k: x, n: String(x) })), value: d.duration, label: t("Durées rapides"), onChange: (v) => { d.duration = v; A.render(); } }))),
      field(t("Type de séance"), chips({ options: tOpts(FORCE_TYPES), value: d.type, onChange: (v) => { d.type = v; A.render(); } }), t((FORCE_TYPES.find((x) => x.k === d.type) || FORCE_TYPES[1]).d)));
  }
  form.append(h("div", { class: "toggles" },
    h("div", { class: "toggle-row" }, h("label", { for: "ct-warm" }, h("strong", null, t("Échauffement")), h("span", { class: "muted small" }, t("Cardio léger et mobilité adaptés aux exercices choisis"))), toggle({ id: "ct-warm", value: d.warm !== false, label: t("Échauffement"), onChange: (v) => { d.warm = v; updEst(); } })),
    h("div", { class: "toggle-row" }, h("label", { for: "ct-cool" }, h("strong", null, t("Retour au calme")), h("span", { class: "muted small" }, t("Étirements des muscles travaillés"))), toggle({ id: "ct-cool", value: d.cool !== false, label: t("Retour au calme"), onChange: (v) => { d.cool = v; updEst(); } }))));
  page.appendChild(form);

  // Exercices
  page.appendChild(h("h2", { class: "sec-h" }, t("Exercices") + (d.items.length ? " (" + d.items.length + ")" : "")));
  if (!d.items.length) page.appendChild(h("p", { class: "muted" }, d.mode === "manual" ? t("Ajoute tes exercices, puis règle séries, répétitions, charges et repos.") : t("Choisis les exercices à faire : Vamoz calcule le reste selon la durée et le type de séance.")));
  // Charges proposées par Vamoz (affichées comme suggestion quand la charge est fixée à la main).
  const sugg = d.mode === "manual" && d.items.some((x) => x.load === "fixed")
    ? genCustomManual({ ...d, items: d.items.map((x) => ({ ...x, load: "auto" })) }, members, place, 1).groups.flatMap((g) => g.items)
    : null;
  d.items.forEach((entry, i) => page.appendChild(d.mode === "manual" ? manualCard(d, entry, i, members, place, sugg && sugg[i], updEst) : autoRow(d, entry, i, place)));
  page.appendChild(h("button", { class: "btn ghost wide", onclick: () => A.go("customPick") }, icon("plus", 18), t("Ajouter des exercices")));
  page.appendChild(est);
  updEst();

  if (existing) {
    page.appendChild(h("button", { class: "btn ghost wide danger-txt", onclick: async () => {
      if (await confirmSheet(t("Supprimer « {name} » ?", { name: existing.name }), t("La séance enregistrée est supprimée. L’historique des séances déjà faites est conservé."), t("Supprimer"), true)) {
        A.st.custom = list.filter((x) => x.id !== existing.id);
        draft = null; S.save(); A.go("custom"); toast(t("Séance supprimée"));
      }
    } }, icon("trash", 18), t("Supprimer cette séance")));
  }
  const save = () => {
    if (!d.items.length) { toast(t("Ajoute au moins un exercice.")); return null; }
    const clean = { ...clone(d), name: (d.name || "").trim() || t("Séance sur mesure {n}", { n: list.length + (existing ? 0 : 1) }), updatedAt: new Date().toISOString() };
    delete clean._for;
    if (existing) Object.assign(existing, clean); else list.unshift(clean);
    draft = null;
    S.save();
    return clean.id;
  };
  page.appendChild(h("div", { class: "sticky-cta" },
    h("button", { class: "btn ghost", onclick: () => { if (save()) { A.go("custom"); toast(t("Séance enregistrée")); } } }, t("Enregistrer")),
    h("button", { class: "btn primary big", onclick: () => { const id = save(); if (id) launch(id); } }, icon("play", 20), t("Enregistrer et lancer"))));
  return page;
}

function moveBtns(d, i) {
  const move = (dir) => { const j = i + dir; if (j < 0 || j >= d.items.length) return; [d.items[i], d.items[j]] = [d.items[j], d.items[i]]; A.render(); };
  const ex = exById[d.items[i].ex];
  return [
    h("button", { class: "icon-btn small", "aria-label": t("Monter {ex}", { ex: t(ex.n) }), disabled: i === 0, onclick: () => move(-1) }, icon("chevron", 18, "rot-up")),
    h("button", { class: "icon-btn small", "aria-label": t("Descendre {ex}", { ex: t(ex.n) }), disabled: i === d.items.length - 1, onclick: () => move(1) }, icon("chevron", 18, "rot-down")),
    h("button", { class: "icon-btn small", "aria-label": t("Retirer {ex}", { ex: t(ex.n) }), onclick: () => { d.items.splice(i, 1); A.render(); } }, icon("close", 18)),
  ];
}

function autoRow(d, entry, i, place) {
  const ex = exById[entry.ex];
  return h("div", { class: "card citem compact" },
    h("div", { class: "citem-head" },
      h("span", { class: "tag" }, String(i + 1)),
      h("span", { class: "grow" }, h("strong", null, t(ex.n)), h("span", { class: "muted small block" }, t(ex.m))),
      moveBtns(d, i)),
    place && !eqOk(place, ex.eq) ? h("p", { class: "note small" }, t("Matériel absent à « {place} » : remplacé au lancement", { place: place.name })) : null);
}

const crow = (label, control) => h("div", { class: "crow" }, h("span", { class: "field-label" }, label), control);

function manualCard(d, entry, i, members, place, sugg, updEst) {
  const ex = exById[entry.ex];
  const isSec = ex.u === "sec";
  const prevLinked = i > 0 && d.items[i - 1].link;
  const card = h("div", { class: "card citem" + (entry.link ? " linked" : "") },
    h("div", { class: "citem-head" },
      h("span", { class: "tag" }, String(i + 1)),
      h("span", { class: "grow" }, h("strong", null, t(ex.n)), h("span", { class: "muted small block" }, t(ex.m))),
      moveBtns(d, i)),
    place && !eqOk(place, ex.eq) ? h("p", { class: "note small" }, t("Matériel absent à « {place} » : remplacé au lancement", { place: place.name })) : null,
    h("div", { class: "crows" },
      crow(t("Séries"), stepper({ value: entry.sets || 3, min: 1, max: 12, label: t("Séries"), onChange: (v) => { entry.sets = v; updEst(); } })),
      isSec
        ? crow(t("Durée"), stepper({ value: entry.sec || 30, min: 5, max: 300, step: 5, format: (v) => t("{n} s", { n: v }), label: t("Durée"), onChange: (v) => { entry.sec = v; updEst(); } }))
        : crow(t("Répétitions"), stepper({ value: entry.reps || 10, min: 1, max: 50, label: t("Répétitions"), onChange: (v) => { entry.reps = v; updEst(); } })),
      crow(t("Repos"), stepper({ value: entry.rest ?? 60, min: 0, max: 600, step: 15, format: (v) => (v ? restTxt(v) : t("aucun")), label: t("Repos"), onChange: (v) => { entry.rest = v; updEst(); } }))));
  if (ex.uni) card.appendChild(h("p", { class: "muted small" }, isSec ? t("Durée par côté.") : t("Répétitions par côté.")));
  if (isLoadable(ex)) {
    card.appendChild(field(t("Charge"), chips({ small: true, options: [{ k: "auto", n: t("Calculée par Vamoz") }, { k: "fixed", n: t("Je la fixe") }], value: entry.load === "fixed" ? "fixed" : "auto", label: t("Charge"), onChange: (v) => { entry.load = v; entry.kg = entry.kg || {}; A.render(); } }),
      entry.load === "fixed" ? null : t("Vamoz calcule la charge de chacun pour ces répétitions, en gardant 2 répétitions en réserve.")));
    if (entry.load === "fixed") {
      const grid = h("div", { class: "grid2" });
      for (const p of members) {
        const s = sugg && sugg.per[p.id] && sugg.per[p.id].kg;
        const lab = (members.length > 1 ? p.name : t("Charge")) + (perHand(ex) ? " · " + t("par main") : "");
        grid.appendChild(field(lab, numInput({ id: "kg-" + i + "-" + p.id, value: entry.kg[p.id] ? toDisp(entry.kg[p.id]) : null, placeholder: s ? num(toDisp(s), 1) : "", suffix: unitLabel(), onChange: (v) => { if (v && v > 0) entry.kg[p.id] = fromDisp(v); else delete entry.kg[p.id]; } }), s ? t("Vamoz propose {w}", { w: num(toDisp(s), 1) + " " + unitLabel() }) : null, "kg-" + i + "-" + p.id));
      }
      card.appendChild(grid);
      card.appendChild(h("p", { class: "muted small" }, t("Sans valeur, la charge de la personne est calculée par Vamoz.")));
    }
  }
  if (i < d.items.length - 1) {
    card.appendChild(h("div", { class: "toggle-row" },
      h("label", { for: "lk-" + i }, h("strong", null, t("Enchaîner avec le suivant")), h("span", { class: "muted small" }, t("Sans repos entre les deux : superset à 2 exercices, circuit à partir de 3."))),
      toggle({ id: "lk-" + i, value: !!entry.link, label: t("Enchaîner avec le suivant"), onChange: (v) => { entry.link = v; A.render(); } })));
  }
  if (prevLinked || entry.link) card.appendChild(h("p", { class: "hint" }, t("Dans un enchaînement, le nombre de séries est celui du premier exercice et le repos se prend après le dernier.")));
  return card;
}

// ---------- Choix des exercices ----------
export function viewCustomPick() {
  if (!draft) { A.route = { name: "custom" }; return viewCustomList(); }
  const d = draft;
  const place = S.selectedPlace();
  const members = S.selectedMembers();
  const back = () => A.go("customEdit", { id: d._for === "new" ? null : d._for });
  const page = h("main", { class: "page custom-pick", style: MOD });
  page.appendChild(A.pageHead(t("Ajouter des exercices"), { onBack: back }));
  const all = exercisesFor(place);
  page.appendChild(h("p", { class: "muted small" }, t("Exercices faisables avec le matériel de « {place} ».", { place: place ? place.name : "" })));
  const search = h("input", { type: "search", id: "ct-search", placeholder: t("Rechercher un exercice"), "aria-label": t("Rechercher un exercice"), autocomplete: "off" });
  page.appendChild(search);
  const zones = h("div", { class: "pick-zones" });
  const listBox = h("div", { class: "pick-list" });
  const cta = h("button", { class: "btn primary big", onclick: back });
  const updCta = () => { cta.textContent = ""; cta.append(icon("check", 20), t("Valider") + " (" + d.items.length + ")"); };
  const limitsOf = (ex) => members.filter((p) => (ex.j || []).some((j) => (p.limits || []).includes(j)));

  const drawList = () => {
    listBox.textContent = "";
    const rows = exercisesFor(place, pickZone).map((e) => ({ e, name: t(e.n) })).sort((a, b) => a.name.localeCompare(b.name));
    for (const { e, name } of rows) {
      const on = d.items.some((x) => x.ex === e.id);
      const lim = limitsOf(e);
      const row = h("button", { class: "pick-row" + (on ? " on" : ""), "aria-pressed": on ? "true" : "false", dataset: { q: fold(name + " " + t(e.m)) },
        onclick: () => {
          const idx = d.items.findIndex((x) => x.ex === e.id);
          if (idx >= 0) d.items.splice(idx, 1); else d.items.push(defaultEntry(e.id));
          const now = idx < 0;
          row.classList.toggle("on", now);
          row.setAttribute("aria-pressed", now ? "true" : "false");
          updCta();
        } },
        h("span", { class: "pick-check" }, icon("check", 16)),
        h("span", { class: "grow" }, h("strong", null, name), h("span", { class: "muted small block" }, t(e.m))),
        lim.length ? h("span", { class: "pill warn" }, members.length > 1 ? t("Zone à ménager : {names}", { names: lim.map((p) => p.name).join(", ") }) : t("Zone à ménager")) : null);
      listBox.appendChild(row);
    }
    filter();
  };
  const filter = () => {
    const q = fold(search.value.trim());
    for (const r of listBox.children) r.hidden = !!q && !r.dataset.q.includes(q);
  };
  search.addEventListener("input", filter);
  zones.appendChild(chips({ small: true, options: tOpts(WORK_ZONES), value: pickZone, label: t("Zone travaillée"), onChange: (v) => { pickZone = v; drawList(); } }));
  page.append(zones, listBox);
  const hiddenN = EXERCISES.length - all.length;
  if (hiddenN > 0) page.appendChild(h("p", { class: "muted small" }, plural(hiddenN, "{n} exercice masqué : matériel absent de ce lieu.", "{n} exercices masqués : matériel absent de ce lieu.")));
  drawList();
  updCta();
  page.appendChild(h("div", { class: "sticky-cta" }, cta));
  return page;
}
