// Vamoz — application : démarrage, navigation, accueil, préparation de séance, premiers pas.
import { A, MODULES } from "./ctx.js";
import * as S from "./store.js";
import { h, icon, chips, stepper, toggle, field, numInput, avatar, toast, unlockAudio, setSound, ago, keepAwake } from "./ui.js";
import { GOALS, LEVELS, JOINTS, PLACE_PRESETS, BENCHMARKS } from "./data.js";
import { newSeed, ageOf, hrMaxOf, e1rm, fmtMin } from "./engine.js";
import { genStrength, FORCE_TYPES, FOCI, READINESS } from "./strength.js";
import { genSuperset, SS_FOCI, SS_GOALS } from "./superset.js";
import { ZONES, PRESETS, zonesOf, focusLabel } from "./zones.js";
import { genCycling, TERRAINS, hasBike } from "./cycling.js";
import { genWod, WOD_FORMATS } from "./wod.js";
import { genMobility, postureMembers, MOBILITY_MIN } from "./posture.js";
import { suggest, weekStats, streakWeeks, benchmarkBests } from "./coach.js";
import { viewPlan, recTitle } from "./plan.js";
import { viewPlayer, viewFinish } from "./player.js";
import { viewHistory, viewFoyer, viewProfile, viewPlace, viewSettings } from "./manage.js";
import { viewCustomList, viewCustomEdit, viewCustomPick } from "./customui.js";
import { genCustom } from "./custom.js";
import { replan } from "./replay.js";
import { showFavorites } from "./manage.js";
import {
  t, tOpts, plural, num, w as wFmt, setLang, setUnits, detectLang, detectUnits, getUnits, toDisp, fromDisp, unitLabel, locale, loadLang,
} from "./i18n.js";

const app = document.getElementById("app");
const TABS = [
  { k: "home", n: "Accueil", icon: "home" },
  { k: "history", n: "Historique", icon: "history" },
  { k: "foyer", n: "Foyer", icon: "people" },
  { k: "reglages", n: "Réglages", icon: "sliders" },
];
const HASH = { home: "accueil", history: "historique", foyer: "foyer", reglages: "reglages" };
const FROM_HASH = Object.fromEntries(Object.entries(HASH).map(([k, v]) => [v, k]));

// ---------- Démarrage ----------
A.st = S.load();
document.addEventListener("pointerdown", unlockAudio, { passive: true });

// Asynchrone : la langue choisie est chargée avant d'être appliquée.
export async function applySettings() {
  const st = A.st;
  const lang = !st.settings.lang || st.settings.lang === "auto" ? detectLang() : st.settings.lang;
  await loadLang(lang);
  const root = document.documentElement;
  root.setAttribute("data-theme", "dark"); // v1.6 : identité « Nuit électrique », thème sombre unique
  root.classList.toggle("text-large", st.settings.text === "large");
  setSound(st.settings.sound !== false);
  setLang(lang);
  setUnits(!st.settings.units || st.settings.units === "auto" ? detectUnits() : st.settings.units);
}
A.applySettings = applySettings;
A.profileFields = (...a) => profileFields(...a);
A.perfFields = (...a) => perfFields(...a);

A.go = (name, args = {}) => {
  A.route = { name, ...args };
  if (HASH[name] && location.hash !== "#" + HASH[name]) {
    try { history.replaceState(null, "", "#" + HASH[name]); } catch (e) { /* cadre restreint */ }
  }
  A.render();
  window.scrollTo(0, 0);
};

A.render = () => {
  const st = A.st;
  (A.cleanups || []).splice(0).forEach((f) => { try { f(); } catch (e) { /* rien */ } });
  if (A.route.name !== "player") keepAwake(false);
  let view;
  if (!st.settings.onboarded) view = viewOnboarding();
  else {
    switch (A.route.name) {
      case "setup": view = viewSetup(A.route); break;
      case "plan": view = st.active ? viewPlan() : viewHome(); break;
      case "player": view = st.active ? viewPlayer() : viewHome(); break;
      case "finish": view = st.active ? viewFinish() : viewHome(); break;
      case "history": view = viewHistory(); break;
      case "foyer": view = viewFoyer(); break;
      case "profile": view = viewProfile(A.route.id); break;
      case "place": view = viewPlace(A.route.id); break;
      case "reglages": view = viewSettings(); break;
      case "custom": view = viewCustomList(); break;
      case "customEdit": view = viewCustomEdit(A.route); break;
      case "customPick": view = viewCustomPick(); break;
      default: view = viewHome();
    }
  }
  app.textContent = "";
  app.appendChild(view);
  const tab = TABS.find((x) => x.k === A.route.name);
  if (tab && st.settings.onboarded) app.appendChild(tabBar(tab.k));
  document.body.classList.toggle("has-tabs", !!(tab && st.settings.onboarded));
};

function tabBar(cur) {
  return h("nav", { class: "tabbar", "aria-label": t("Navigation principale") },
    TABS.map((x) => h("button", { class: "tab" + (x.k === cur ? " on" : ""), "aria-current": x.k === cur ? "page" : null, onclick: () => A.go(x.k) }, icon(x.icon, 24), h("span", null, t(x.n)))));
}

// ---------- Génération ----------
A.generate = (module, params) => {
  const st = A.st;
  const members = S.selectedMembers();
  const place = S.selectedPlace();
  if (!members.length || !place) { toast(t("Ajoute d’abord une personne et un lieu.")); A.go("foyer"); return; }
  const seed = newSeed();
  const args = { members, place, params, seed };
  let plan;
  if (params && params.custom) {
    // Séance sur mesure enregistrée.
    const tpl = (st.custom || []).find((x) => x.id === params.custom);
    if (!tpl) { toast(t("Cette séance sur mesure n’existe plus.")); return; }
    if (!tpl.items.length) { toast(t("Ajoute au moins un exercice.")); A.go("customEdit", { id: tpl.id }); return; }
    plan = genCustom(tpl, members, place, seed);
  } else {
    plan = module === "force" ? genStrength(args) : module === "superset" ? genSuperset(args) : module === "velo" ? genCycling(args) : module === "mobilite" ? genMobility(args) : genWod(args);
    st.last[module] = { ...params };
  }
  st.active = { plan, stage: "plan", createdAt: new Date().toISOString() };
  S.save();
  A.go("plan");
};

// Refaire une séance de l'historique (favori) : mêmes exercices, prescriptions recalculées pour aujourd'hui.
A.replay = (recId) => {
  const st = A.st;
  const rec = st.history.find((r) => r.id === recId);
  const members = S.selectedMembers();
  const place = S.selectedPlace();
  if (!members.length || !place) { toast(t("Ajoute d’abord une personne et un lieu.")); A.go("foyer"); return; }
  if (!rec || !rec.plan) { toast(t("Le détail de cette séance n’est plus disponible.")); return; }
  const plan = replan(rec.plan, members, place, newSeed());
  plan.replayOf = { id: rec.id, date: rec.date };
  st.active = { plan, stage: "plan", createdAt: new Date().toISOString() };
  S.save();
  A.go("plan");
};

export function pageHead(title, opts = {}) {
  return h("header", { class: "subhead" },
    h("button", { class: "icon-btn", "aria-label": t("Retour"), onclick: opts.onBack || (() => A.go(opts.back || "home")) }, icon("back")),
    h("h1", null, title),
    opts.right || h("span", { class: "spacer" }));
}
A.pageHead = pageHead;

function section(title, body, extra) {
  return h("section", { class: "block" }, h("div", { class: "block-head" }, h("h2", null, title), extra || null), body);
}

// ---------- Accueil ----------
const HOME_ICONS = {
  force: '<path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/>',
  superset: '<path d="M5 8h13l-3-3M19 16H6l3 3"/>',
  velo: '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-8h5l3 8M10 8l3 8"/>',
  wod: '<circle cx="12" cy="13" r="7"/><path d="M12 13V9M10 3h4"/>',
  custom: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  fav: '<path d="M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5L12 16.3 7 19l1.1-5.5L4 9.7l5.6-.7z"/>',
};
function homeIcon(k) {
  const s = document.createElement("span");
  s.className = "mod-ic";
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${HOME_ICONS[k]}</svg>`;
  return s;
}

function viewHome() {
  const st = A.st;
  const members = S.selectedMembers();
  const place = S.selectedPlace();
  const lead = members[0];
  const page = h("main", { class: "page home" });

  // En-tête : marque, date, salutation, accès au foyer.
  const dateTxt = new Date().toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" });
  const greet = members.length > 1 ? t("Séance à {n}", { n: members.length }) : lead ? t("Salut {name}", { name: lead.name }) : t("Salut");
  page.appendChild(h("header", { class: "home-top" },
    h("div", { class: "home-brand" }, logo(30), wordmark()),
    h("button", { class: "me", "aria-label": t("Foyer"), onclick: () => A.go("foyer") }, lead ? (lead.name || "?").trim().charAt(0).toUpperCase() : icon("people", 20))));
  page.appendChild(h("div", { class: "hello" }, h("span", { class: "hello-date" }, dateTxt), h("h1", { class: "hello-name" }, greet)));

  // Semaine : objectif de séances, jours faits.
  if (lead) page.appendChild(weekStrip(lead));

  // Rappel : questionnaire de sécurité non rempli (profils créés avant le mode prudence).
  const unchecked = members.filter((m) => m.caution === null || m.caution === undefined);
  if (unchecked.length) {
    page.appendChild(h("button", { class: "caution-box action", onclick: () => A.go("profile", { id: unchecked[0].id, back: "home" }) },
      icon("heart", 18),
      h("span", { class: "grow" }, h("strong", null, t("Questionnaire de sécurité à remplir")), h("span", { class: "small block" }, t("{names} : 5 questions pour adapter l’intensité des séances.", { names: unchecked.map((m) => m.name).join(", ") }))),
      icon("chevron", 18)));
  }

  // Séance du jour (conseil du coach)
  if (lead && place) {
    const sg = suggest(st.history, members, place);
    const M = MODULES[sg.module];
    const deco = h("span", { class: "hero-deco", "aria-hidden": "true", html: '<svg width="220" height="220" viewBox="0 0 220 220" fill="none" stroke="currentColor" stroke-width="18"><path d="M20 200L200 20M70 230L230 70M-30 150L150 -30"/></svg>' });
    const tags = [sg.params && sg.params.duration ? t("{n} min", { n: sg.params.duration }) : null, t(M.n), place.name].filter(Boolean);
    page.appendChild(h("section", { class: "hero", style: { "--mod": M.color }, "aria-label": t("Séance du jour") },
      deco,
      h("span", { class: "hero-eyebrow" }, t("Séance du jour")),
      h("h2", { class: "hero-title" }, sg.title),
      h("p", { class: "hero-why" }, sg.why),
      h("div", { class: "hero-tags" }, tags.map((x) => h("span", null, x))),
      h("div", { class: "hero-actions" },
        h("button", { class: "hero-go", onclick: () => A.generate(sg.module, sg.params) }, icon("play", 18), t("Démarrer")),
        h("button", { class: "hero-adj", onclick: () => A.go("setup", { module: sg.module, params: sg.params }) }, t("Ajuster")))));
  }

  // Option posture : séance de mobilité courte pour les jours sans entraînement.
  const postureWho = postureMembers(members);
  if (postureWho.length && place) {
    page.appendChild(h("button", { class: "relaunch card mob-card", style: { "--mod": "var(--accent)" }, onclick: () => A.generate("mobilite", { duration: MOBILITY_MIN }) },
      icon("heart", 20),
      h("span", { class: "grow" }, h("strong", null, t("Jour sans entraînement ? Mobilité posture · {n} min", { n: MOBILITY_MIN })), h("span", { class: "muted small" }, t("Ouvre le haut du dos, gaine et étire les hanches. Sans matériel."))),
      icon("chevron", 18)));
  }

  // Qui et où
  const who = h("div", { class: "who" });
  for (const p of st.profiles) {
    const on = members.some((m) => m.id === p.id);
    who.appendChild(h("button", {
      class: "person" + (on ? " on" : ""), "aria-pressed": on ? "true" : "false",
      onclick: () => {
        let ids = members.map((m) => m.id);
        if (on) { if (ids.length === 1) { toast(t("Au moins une personne doit s’entraîner.")); return; } ids = ids.filter((x) => x !== p.id); }
        else ids.push(p.id);
        st.sel.profiles = ids; S.save(); A.render();
      },
    }, avatar(p, 36), h("span", null, p.name)));
  }
  who.appendChild(h("button", { class: "person add", onclick: () => A.go("profile", { id: null, back: "home" }) }, h("span", { class: "avatar add" }, icon("plus", 18)), h("span", null, t("Ajouter"))));
  page.appendChild(h("section", { class: "ctx-card", "aria-label": t("Qui s’entraîne ?") },
    h("div", { class: "block-head" }, h("h2", null, t("Qui s’entraîne ?"))), who,
    h("div", { class: "block-head" }, h("h2", null, t("Où ?")), h("button", { class: "link small", onclick: () => A.go("place", { id: place && place.id, back: "home" }) }, t("Matériel"))),
    chips({ small: true, options: st.places.map((p) => ({ k: p.id, n: p.name })), value: place && place.id, label: t("Lieu"), onChange: (k) => { st.sel.place = k; S.save(); A.render(); } })));

  // Autre séance : modules, sur mesure, favoris
  const favs = st.history.filter((r) => r.fav && r.plan);
  const grid = h("div", { class: "mod-grid" });
  for (const M of Object.values(MODULES)) {
    if (M.hidden) continue;
    const noBike = M.k === "velo" && place && !hasBike(place);
    grid.appendChild(h("button", { class: "mod" + (noBike ? " off" : ""), style: { "--mod": M.color }, onclick: () => A.go("setup", { module: M.k }) },
      homeIcon(M.k), h("span", { class: "mod-n" }, t(M.n)), noBike ? h("span", { class: "mod-m" }, t("Pas de vélo ici")) : null));
  }
  const nC = (st.custom || []).length;
  grid.appendChild(h("button", { class: "mod", style: { "--mod": "var(--accent)" }, onclick: () => A.go("custom") },
    homeIcon("custom"), h("span", { class: "mod-n" }, t("Sur mesure")), nC ? h("span", { class: "mod-m" }, String(nC)) : null));
  grid.appendChild(h("button", { class: "mod", style: { "--mod": "var(--accent)" }, onclick: () => { if (!favs.length) { toast(t("Pas encore de favori : touche l’étoile en fin de séance.")); return; } showFavorites(); A.go("history"); } },
    homeIcon("fav"), h("span", { class: "mod-n" }, t("Favoris")), favs.length ? h("span", { class: "mod-m" }, String(favs.length)) : null));
  page.appendChild(section(t("Autre séance"), grid));

  // Favoris : les trois plus récents, à refaire d'un geste.
  if (favs.length) {
    const box = h("div", { class: "favs" });
    for (const r of favs.slice().sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 3)) {
      box.appendChild(h("div", { class: "card fav-card", style: { "--mod": MODULES[r.module].color } },
        icon("star", 20, "fav-ic"),
        h("span", { class: "grow" }, h("strong", null, recTitle(r)), h("span", { class: "muted small block" }, t("Faite {when}", { when: ago(r.date) }) + " · " + fmtMin(r.actualSec || r.durSec))),
        h("button", { class: "btn primary small", onclick: () => A.replay(r.id) }, icon("play", 16), t("Refaire"))));
    }
    page.appendChild(section(t("Favoris"), box, favs.length > 3 ? h("button", { class: "link small", onclick: () => { showFavorites(); A.go("history"); } }, t("Tout voir ({n})", { n: favs.length })) : null));
  }

  // Relancer la dernière
  const lastRec = lead && st.history.find((r) => r.members.includes(lead.id));
  if (lastRec && lastRec.params) {
    page.appendChild(h("button", { class: "relaunch card", onclick: () => A.generate(lastRec.module, lastRec.params) },
      icon("refresh", 20), h("span", { class: "grow" }, h("strong", null, t("Même réglage que la dernière fois")), h("span", { class: "muted small" }, recTitle(lastRec) + " · " + t("{n} min", { n: lastRec.params.duration }))), icon("chevron", 18)));
  }
  if (!S.persistent) page.appendChild(h("p", { class: "warn-box" }, t("Le stockage de ce navigateur est bloqué : tes données ne seront pas conservées après fermeture.")));
  return page;
}

// Initiales des jours de la semaine (lundi en premier) dans la langue courante.
function dayLetters() {
  // Le 1er janvier 2024 était un lundi.
  return Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(locale(), { weekday: "narrow" }));
}

function weekStrip(p) {
  const st = A.st;
  const w = weekStats(st.history, p.id);
  const streak = streakWeeks(st.history, p.id);
  const days = dayLetters();
  const today = (new Date().getDay() + 6) % 7;
  const goal = p.perWeek || 3;
  const check = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>';
  const extra = [w.minutes ? t("{n} min", { n: w.minutes }) : null, w.kcal ? t("≈ {n} kcal", { n: num(w.kcal) }) : null, streak > 1 ? plural(streak, "{n} semaine d’affilée", "{n} semaines d’affilée") : null].filter(Boolean);
  return h("button", { class: "week-strip", onclick: () => A.go("history"), "aria-label": t("Cette semaine") + " : " + t("{n} / {g} séances", { n: w.count, g: goal }) },
    h("div", { class: "ws-head" },
      h("span", { class: "ws-label" }, t("Cette semaine") + (st.profiles.length > 1 ? " · " + p.name : "")),
      h("span", { class: "ws-count" }, h("b", null, String(w.count)), " / " + t("{n} séances", { n: goal }))),
    h("div", { class: "ws-days", "aria-label": t("Jours avec séance cette semaine") }, days.map((d, i) => h("span", { class: "ws-day" + (w.days[i] ? " done" : "") + (i === today ? " today" : "") },
      h("span", { class: "ws-l" }, d), h("span", { class: "ws-dot", html: w.days[i] ? check : "" })))),
    extra.length ? h("div", { class: "ws-extra" }, extra.join(" · ")) : null);
}

// Logo : V italique vert-jaune sur carré sombre.
export function logo(size = 40) {
  const s = document.createElement("span");
  s.className = "logo";
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 48 48"><rect width="48" height="48" rx="12" fill="var(--accent)"/><path d="M10.5 12.5h8l6 16.5 6-16.5h8l-10 24h-8z" fill="#0B0D10" transform="skewX(-9) translate(3.6 0)"/></svg>`;
  return s;
}
A.logo = logo;
export function wordmark(cls = "") {
  return h("span", { class: "wordmark " + cls }, "VAMO", h("span", null, "Z"));
}

// ---------- Préparer une séance ----------
// Zones travaillées : un raccourci (Haut du corps = pectoraux, dos et trapèzes, épaules, bras), ou plusieurs zones au choix.
const samePreset = (zones) => PRESETS.find((p) => !p.only && p.zones.length === zones.length && p.zones.every((z) => zones.includes(z)));
function zonePicker(params, draw) {
  const custom = Array.isArray(params.zones) && params.zones.length;
  const preset = custom ? null : PRESETS.find((p) => p.k === params.focus) || PRESETS[0];
  const box = h("div", { class: "zone-pick" },
    chips({ options: tOpts(PRESETS), value: preset ? preset.k : "", label: t("Zones travaillées"), onChange: (v) => { params.focus = v; delete params.zones; draw(); } }),
    h("p", { class: "muted small zone-or" }, t("Ou choisis une ou plusieurs zones :")),
    chips({ multi: true, small: true, label: t("Zones"), options: ZONES.map((z) => ({ k: z.k, n: t(z.n) })), value: zonesOf(params).zones, onChange: (v) => {
      const p = v.length ? samePreset(v) : PRESETS[0];
      if (p) { params.focus = p.k; delete params.zones; } else { params.focus = "custom"; params.zones = v; }
      draw();
    } }));
  const hint = preset && preset.d ? t(preset.d) : custom ? t("Séance construite sur : {z}. Chaque type de mouvement n’apparaît qu’une fois.", { z: focusLabel(params) }) : null;
  return field(t("Zones travaillées"), box, hint);
}

function defaultsFor(module, lead) {
  const dur = (lead && lead.duration) || 45;
  if (module === "force") return { duration: dur, type: lead && lead.goal === "force" ? "force" : "hypertrophie", focus: "full", readiness: "normal" };
  if (module === "velo") return { duration: Math.max(20, dur), terrain: "plaine", readiness: "normal" };
  if (module === "superset") return { duration: dur, focus: "full", goal: lead && lead.goal === "force" ? "force" : "muscle", warm: true, cool: true, readiness: "normal" };
  return { duration: Math.max(30, dur), format: "auto", renfo: true, team: false, readiness: "normal" };
}

function viewSetup(route) {
  const st = A.st;
  const module = route.module;
  const M = MODULES[module];
  const members = S.selectedMembers();
  const place = S.selectedPlace();
  const lead = members[0];
  const params = { ...defaultsFor(module, lead), ...(st.last[module] || {}), ...(route.params || {}) };
  const page = h("main", { class: "page setup", style: { "--mod": M.color } });
  page.appendChild(pageHead(t(M.n)));
  const body = h("div", { class: "setup-body" });
  page.appendChild(body);
  const careful = members.filter((m) => m.caution);

  const draw = () => {
    body.textContent = "";
    body.appendChild(h("p", { class: "context muted" }, members.map((m) => m.name).join(", ") + " · " + (place ? place.name : t("aucun lieu"))));
    if (careful.length) body.appendChild(h("p", { class: "caution-line small" }, icon("heart", 14), t("Mode prudence pour {names} : intensité adaptée automatiquement.", { names: careful.map((m) => m.name).join(", ") })));
    const durMin = module === "force" ? 10 : module === "velo" || module === "superset" ? 15 : 20;
    const durMax = module === "wod" ? 90 : 120;
    body.appendChild(field(t("Durée"), h("div", { class: "row gap wrap" },
      stepper({ value: params.duration, min: durMin, max: durMax, step: 5, format: (v) => t("{n} min", { n: v }), label: t("Durée"), id: "dur", onChange: (v) => { params.duration = v; } }),
      chips({ small: true, options: [20, 30, 45, 60].filter((x) => x >= durMin).map((x) => ({ k: x, n: String(x) })), value: params.duration, label: t("Durées rapides"), onChange: (v) => { params.duration = v; draw(); } }))));

    // Option posture (profil) : appliquée à la musculation et au Super Set, désactivable pour cette séance.
    const pw = postureMembers(members);
    if (pw.length && (module === "force" || module === "superset")) {
      body.appendChild(h("div", { class: "toggles" }, h("div", { class: "toggle-row" },
        h("label", { for: "t-posture" }, h("strong", null, t("Option posture")), h("span", { class: "muted small" }, t("Pour {names} : échauffement postural, bloc posture en fin de séance, plus de tirage que de poussée.", { names: pw.map((m) => m.name).join(", ") }))),
        toggle({ id: "t-posture", value: params.posture !== false, label: t("Option posture"), onChange: (v) => { params.posture = v; } }))));
    }
    if (module === "force") {
      body.appendChild(field(t("Type de séance"), chips({ options: tOpts(FORCE_TYPES), value: params.type, onChange: (v) => { params.type = v; draw(); } }), t(FORCE_TYPES.find((x) => x.k === params.type).d)));
      body.appendChild(zonePicker(params, draw));
    } else if (module === "superset") {
      body.appendChild(h("p", { class: "note-info small" }, t("Chaque bloc enchaîne deux exercices antagonistes sans pause (A1 puis A2) ; le repos se prend après la paire. Pendant que l’un travaille, l’autre récupère.")));
      body.appendChild(field(t("Objectif"), chips({ options: tOpts(SS_GOALS), value: params.goal, onChange: (v) => { params.goal = v; draw(); } }), t(SS_GOALS.find((x) => x.k === params.goal).d)));
      body.appendChild(zonePicker(params, draw));
      body.appendChild(h("div", { class: "toggles" },
        h("div", { class: "toggle-row" }, h("label", { for: "t-warm" }, h("strong", null, t("Échauffement")), h("span", { class: "muted small" }, t("Compris dans la durée"))), toggle({ id: "t-warm", value: params.warm !== false, label: t("Échauffement"), onChange: (v) => { params.warm = v; } })),
        h("div", { class: "toggle-row" }, h("label", { for: "t-cool" }, h("strong", null, t("Retour au calme")), h("span", { class: "muted small" }, t("Compris dans la durée"))), toggle({ id: "t-cool", value: params.cool !== false, label: t("Retour au calme"), onChange: (v) => { params.cool = v; } }))));
    } else if (module === "velo") {
      if (place && !hasBike(place)) body.appendChild(h("div", { class: "warn-box" }, t("Ce lieu n’a pas de vélo ni d’air bike.") + " ", h("button", { class: "link", onclick: () => A.go("place", { id: place.id, back: "home" }) }, t("Ajouter un vélo"))));
      body.appendChild(field(t("Parcours"), chips({ options: tOpts(TERRAINS), value: params.terrain, onChange: (v) => { params.terrain = v; draw(); } }), t(TERRAINS.find((x) => x.k === params.terrain).d)));
    } else {
      body.appendChild(field(t("Format du WOD"), chips({ options: tOpts(WOD_FORMATS), value: params.format, onChange: (v) => { params.format = v; draw(); } }), t(WOD_FORMATS.find((x) => x.k === params.format).d)));
      if (params.format === "benchmark") {
        const bests = lead ? benchmarkBests(st.history, lead.id) : {};
        body.appendChild(field(t("Benchmark"), chips({ options: [{ k: "", n: t("Au hasard") }, ...BENCHMARKS.map((b) => ({ k: b.id, n: b.n + (bests[b.id] ? " · " + bests[b.id].raw : "") }))], value: params.benchmark || "", onChange: (v) => { params.benchmark = v; } }), t("À côté du nom : ton meilleur score enregistré.")));
        if (careful.length) body.appendChild(h("p", { class: "hint" }, t("Mode prudence : le benchmark sera fait en version allégée, sans chercher l’effort maximal.")));
      }
      body.appendChild(h("div", { class: "toggles" },
        h("div", { class: "toggle-row" }, h("label", { for: "t-renfo" }, h("strong", null, t("Partie renfo")), h("span", { class: "muted small" }, t("Un mouvement de force avant le WOD (à partir de 35 min)"))), toggle({ id: "t-renfo", value: params.renfo !== false, label: t("Partie renfo"), onChange: (v) => { params.renfo = v; } })),
        members.length > 1 ? h("div", { class: "toggle-row" }, h("label", { for: "t-team" }, h("strong", null, t("En équipe")), h("span", { class: "muted small" }, t("Un seul score, les répétitions sont partagées"))), toggle({ id: "t-team", value: !!params.team, label: t("En équipe"), onChange: (v) => { params.team = v; } })) : null));
    }
    body.appendChild(field(t("Forme du jour"), chips({ options: tOpts(READINESS), value: params.readiness, onChange: (v) => { params.readiness = v; } }), t("Fatigué : une série de moins et des charges un peu plus légères.")));
  };
  draw();
  page.appendChild(h("div", { class: "sticky-cta" }, h("button", { class: "btn primary big", onclick: () => A.generate(module, params) }, icon("bolt", 20), t("Générer ma séance"))));
  return page;
}

// ---------- Questionnaire de sécurité ----------
// Inspiré du questionnaire d'aptitude à l'activité physique. Seul le résultat (oui / non) est conservé.
const HEALTH_Q = [
  "Un médecin t’a-t-il déjà parlé d’un problème cardiaque ou d’une tension artérielle élevée ?",
  "Ressens-tu des douleurs dans la poitrine, au repos ou à l’effort ?",
  "T’arrive-t-il d’avoir des vertiges au point de perdre l’équilibre, ou de perdre connaissance ?",
  "As-tu une maladie chronique, une blessure ou une opération récente qui limite ton activité ?",
  "Es-tu enceinte ou as-tu accouché il y a moins de 6 mois ?",
];
A.healthDone = (flags) => HEALTH_Q.every((_, i) => flags[i] === true || flags[i] === false);
A.healthAny = (flags) => HEALTH_Q.some((_, i) => flags[i] === true);
A.healthBlock = (flags, onChange) => {
  const anyYes = A.healthAny(flags);
  return h("div", { class: "health-wrap" },
    h("div", { class: "health" }, HEALTH_Q.map((q, i) => h("div", { class: "hq" },
      h("p", null, t(q)),
      chips({ small: true, label: t(q), options: [{ k: "non", n: t("Non") }, { k: "oui", n: t("Oui") }], value: flags[i] === true ? "oui" : flags[i] === false ? "non" : null, onChange: (v) => { flags[i] = v === "oui"; onChange(); } })))),
    anyYes ? h("div", { class: "warn-box" },
      h("strong", null, t("Mode prudence activé.")), " ",
      t("Demande l’avis d’un médecin avant de démarrer un programme d’exercice, surtout à intensité élevée. En attendant, Vamoz réduit les charges et l’intensité, évite les sprints et les efforts maximaux, et te le rappelle avant les séances intenses. Tu pourras le désactiver dans le profil.")) : null);
};

// ---------- Premiers pas ----------
const ob = { step: 0, flags: {}, ack: false, profile: null, presets: new Set(["maison_vide"]) };

function viewOnboarding() {
  if (!ob.profile) ob.profile = S.newProfile({ name: "" });
  const p = ob.profile;
  const page = h("main", { class: "page onboarding" });
  const dots = h("div", { class: "ob-dots", "aria-hidden": "true" }, [0, 1, 2, 3, 4].map((i) => h("span", { class: i === ob.step ? "on" : i < ob.step ? "done" : "" })));
  const next = (n = ob.step + 1) => { ob.step = n; A.render(); window.scrollTo(0, 0); };
  const nav = (canNext, label = t("Continuer"), onNext) => h("div", { class: "sticky-cta" },
    ob.step > 0 ? h("button", { class: "btn ghost", onclick: () => next(ob.step - 1) }, t("Retour")) : null,
    h("button", { class: "btn primary big grow", disabled: !canNext, onclick: () => (onNext ? onNext() : next()) }, label));

  if (ob.step === 0) {
    page.append(
      h("div", { class: "ob-hero" }, logo(76), h("h1", { class: "ob-title" }, wordmark("big")), h("p", { class: "ob-lead" }, t("Ta séance sur mesure en trois gestes, seul ou en groupe."))),
      h("ul", { class: "ob-points" },
        h("li", null, icon("dumbbell"), h("span", null, h("strong", null, t("Musculation")), " : " + t("musculation avec tes charges, ton matériel, tes zones à ménager."))),
        h("li", null, icon("bike"), h("span", null, h("strong", null, t("Vélo")), " : " + t("vélo d’intérieur guidé, zones de fréquence cardiaque et watts."))),
        h("li", null, icon("board"), h("span", null, h("strong", null, "WOD"), " : " + t("WOD de groupe, chaque mouvement adapté à chaque personne.")))),
      h("p", { class: "muted small center" }, t("Tes données restent sur ce téléphone. Aucun compte n’est nécessaire.")),
      nav(true, t("Commencer")));
  } else if (ob.step === 1) {
    page.append(dots, h("h1", { class: "ob-h" }, t("Avant de commencer")),
      h("p", { class: "muted" }, t("Quelques questions de sécurité. Le détail de tes réponses n’est pas enregistré : seul le résultat (mode prudence oui ou non) est gardé sur ce téléphone pour adapter tes séances.")),
      A.healthBlock(ob.flags, () => A.render()),
      h("label", { class: "ack" }, h("input", { type: "checkbox", id: "ack", checked: ob.ack ? true : null, onchange: (e) => { ob.ack = e.target.checked; A.render(); } }),
        h("span", null, t("J’ai compris : Vamoz propose des séances générales et ne remplace pas l’avis d’un professionnel de santé. J’adapte ou j’arrête en cas de douleur."))),
      nav(ob.ack && A.healthDone(ob.flags)));
  } else if (ob.step === 2) {
    page.append(dots, h("h1", { class: "ob-h" }, t("Ton profil")), h("p", { class: "muted" }, t("Il sert à calculer tes charges et tes zones d’effort. Seul le prénom est obligatoire.")),
      profileFields(p, { compact: true }),
      nav((p.name || "").trim().length > 0));
  } else if (ob.step === 3) {
    const grid = h("div", { class: "preset-grid" }, PLACE_PRESETS.map((pr) => h("button", {
      class: "preset" + (ob.presets.has(pr.k) ? " on" : ""), "aria-pressed": ob.presets.has(pr.k) ? "true" : "false",
      onclick: () => { ob.presets.has(pr.k) ? ob.presets.delete(pr.k) : ob.presets.add(pr.k); A.render(); },
    }, h("strong", null, t(pr.n)), h("span", { class: "muted small" }, presetSummary(pr)))));
    page.append(dots, h("h1", { class: "ob-h" }, t("Où t’entraînes-tu ?")), h("p", { class: "muted" }, t("Choisis un ou plusieurs lieux. Tu pourras détailler le matériel exact ensuite (poids des haltères, disques, crans du vélo…).")), grid, nav(ob.presets.size > 0));
  } else {
    page.append(dots, h("h1", { class: "ob-h" }, t("Tes repères")), h("p", { class: "muted" }, t("Facultatif. Sans repère, Vamoz part d’une estimation prudente et l’ajuste après chaque séance.")),
      perfFields(p),
      nav(true, t("C’est parti"), () => finishOnboarding()));
  }
  return page;
}

function presetSummary(pr) {
  const n = Object.keys(pr.eq).filter((k) => pr.eq[k].on).length;
  return n <= 1 ? t("Poids du corps") : plural(n, "{n} équipement", "{n} équipements");
}

function finishOnboarding() {
  const st = A.st;
  const p = ob.profile;
  p.name = p.name.trim();
  p.caution = A.healthAny(ob.flags);
  st.profiles.push(p);
  for (const k of ob.presets) st.places.push(S.newPlace(k, null, getUnits()));
  st.sel = { profiles: [p.id], place: st.places[0].id };
  st.settings.onboarded = true;
  st.settings.safetyAck = true;
  S.saveNow();
  ob.step = 0; ob.profile = null; ob.flags = {}; ob.ack = false;
  A.go("home");
  toast(p.caution ? t("Tout est prêt. Mode prudence activé.") : t("Tout est prêt. Bonne séance !"));
}

// Champs du profil (réutilisés par l'éditeur de profil). Poids stocké en kilos, taille en centimètres.
export function profileFields(p, { compact = false } = {}) {
  const box = h("div", { class: "form" });
  const lb = getUnits() === "lb";
  box.append(
    field(t("Prénom"), (() => { const i = h("input", { id: "pf-name", type: "text", autocomplete: "given-name", value: p.name || "", maxlength: "24", placeholder: t("Ton prénom") }); i.addEventListener("input", () => { p.name = i.value; const btn = document.querySelector(".onboarding .sticky-cta .btn.primary"); if (btn) btn.disabled = !i.value.trim(); }); return i; })(), null, "pf-name"),
    field(t("Sexe"), chips({ small: true, options: [{ k: "f", n: t("Femme") }, { k: "m", n: t("Homme") }, { k: "x", n: t("Non précisé") }], value: p.sex, onChange: (v) => { p.sex = v; } }), t("Sert aux charges de départ et aux standards des WOD.")),
    h("div", { class: "grid3" },
      field(t("Naissance"), numInput({ id: "pf-birth", value: p.birthYear, placeholder: "1990", onChange: (v) => { p.birthYear = v && v > 1900 && v < 2100 ? Math.round(v) : null; } }), null, "pf-birth"),
      field(t("Poids"), numInput({ id: "pf-w", value: p.weight ? toDisp(p.weight) : null, placeholder: lb ? "165" : "75", suffix: unitLabel(), onChange: (v) => { const kg = fromDisp(v); p.weight = kg && kg > 25 && kg < 300 ? kg : null; } }), null, "pf-w"),
      lb
        ? field(t("Taille"), numInput({ id: "pf-h", value: p.height ? Math.round(p.height / 2.54) : null, placeholder: "69", suffix: "in", onChange: (v) => { const cm = v ? v * 2.54 : null; p.height = cm && cm > 100 && cm < 250 ? Math.round(cm) : null; } }), null, "pf-h")
        : field(t("Taille"), numInput({ id: "pf-h", value: p.height, placeholder: "175", suffix: "cm", onChange: (v) => { p.height = v && v > 100 && v < 250 ? v : null; } }), null, "pf-h")),
    field(t("Niveau"), h("div", { class: "level-list" }, LEVELS.map((l) => h("button", { type: "button", class: "level" + (p.level === l.k ? " on" : ""), "aria-pressed": p.level === l.k ? "true" : "false", onclick: (e) => { p.level = l.k; e.currentTarget.parentNode.querySelectorAll(".level").forEach((b) => { b.classList.remove("on"); b.setAttribute("aria-pressed", "false"); }); e.currentTarget.classList.add("on"); e.currentTarget.setAttribute("aria-pressed", "true"); } }, h("strong", null, t(l.n)), h("span", { class: "muted small" }, t(l.d)))))),
    field(t("Objectif principal"), chips({ options: tOpts(GOALS), value: p.goal, onChange: (v) => { p.goal = v; } })),
    field(t("Zones à ménager"), chips({ small: true, multi: true, options: tOpts(JOINTS), value: p.limits, onChange: (v) => { p.limits = v; } }), t("Les exercices qui sollicitent ces articulations sont écartés ou allégés.")),
  );
  if (!compact) {
    box.append(
      h("div", { class: "grid2" },
        field(t("Durée habituelle"), stepper({ value: p.duration || 45, min: 15, max: 120, step: 5, format: (v) => t("{n} min", { n: v }), label: t("Durée habituelle"), onChange: (v) => { p.duration = v; } })),
        field(t("Séances par semaine"), stepper({ value: p.perWeek || 3, min: 1, max: 7, step: 1, label: t("Séances par semaine"), onChange: (v) => { p.perWeek = v; } }))),
    );
  }
  return box;
}

// Repères de force et de cardio. Les charges sont saisies dans l'unité choisie et stockées en kilos.
export function perfFields(p) {
  const box = h("div", { class: "form" });
  const lb = getUnits() === "lb";
  const liftRow = (k, n) => {
    const L = (p.lifts && p.lifts[k]) || {};
    const est = h("span", { class: "muted small" });
    const upd = () => {
      const cur = p.lifts[k] || {};
      if (cur.w > 0 && cur.r > 0) est.textContent = t("1RM estimé : {w}", { w: wFmt(e1rm(cur.w, cur.r)) });
      else if (cur.e > 0) est.textContent = t("1RM actuel : {w}", { w: wFmt(cur.e) }) + (cur.src === "auto" ? " " + t("(calculé d’après tes séances)") : "");
      else est.textContent = "";
    };
    p.lifts = p.lifts || {};
    const setV = (key, v) => { const cur = { ...(p.lifts[k] || {}) }; cur[key] = v; delete cur.e; cur.src = "manual"; if (!cur.w && !cur.r) delete p.lifts[k]; else p.lifts[k] = cur; upd(); };
    const row = h("div", { class: "lift-row" },
      h("span", { class: "lift-n" }, n),
      numInput({ id: "lf-" + k + "-w", value: L.w ? toDisp(L.w) : null, placeholder: lb ? "135" : "60", suffix: unitLabel(), onChange: (v) => setV("w", v ? fromDisp(v) : null) }),
      h("span", { class: "x" }, "×"),
      numInput({ id: "lf-" + k + "-r", value: L.r || null, placeholder: "5", suffix: t("rép."), onChange: (v) => setV("r", v && v > 0 && v <= 20 ? Math.round(v) : null) }));
    upd();
    return h("div", null, row, est);
  };
  box.append(
    h("h3", { class: "form-h" }, t("Force")),
    h("p", { class: "hint" }, t("Une charge que tu soulèves proprement, et le nombre de répétitions. Exemple : {ex}.", { ex: (lb ? "135 lb" : "60 kg") + " × 5" })),
    liftRow("squat", t("Squat")), liftRow("deadlift", t("Soulevé de terre")), liftRow("bench", t("Développé couché")), liftRow("ohp", t("Développé militaire")), liftRow("row", t("Rowing barre")),
    h("div", { class: "grid2" },
      field(t("Pompes max d’affilée"), numInput({ id: "pf-push", value: p.pushupMax, placeholder: t("ex. 20"), onChange: (v) => { p.pushupMax = v === null ? null : Math.max(0, Math.round(v)); } }), null, "pf-push"),
      field(t("Tractions max d’affilée"), numInput({ id: "pf-pull", value: p.pullupMax, placeholder: t("ex. 5"), onChange: (v) => { p.pullupMax = v === null ? null : Math.max(0, Math.round(v)); } }), null, "pf-pull")),
    h("h3", { class: "form-h" }, t("Cardio")),
    h("div", { class: "grid2" },
      field(t("FC max"), numInput({ id: "pf-hr", value: p.hrMax, placeholder: hrMaxOf(p) ? String(hrMaxOf(p).v) : "bpm", suffix: "bpm", onChange: (v) => { p.hrMax = v && v > 100 && v < 230 ? Math.round(v) : null; } }), t("Laisse vide : estimation 208 − 0,7 × âge."), "pf-hr"),
      field(t("FTP vélo"), numInput({ id: "pf-ftp", value: p.ftp, placeholder: t("watts"), suffix: "W", onChange: (v) => { p.ftp = v && v > 30 && v < 600 ? Math.round(v) : null; } }), t("Utile avec un home trainer connecté."), "pf-ftp")),
  );
  return box;
}

// ---------- Hash : onglets ----------
window.addEventListener("hashchange", () => {
  const k = FROM_HASH[location.hash.slice(1)];
  if (k && k !== A.route.name) A.go(k);
});

// Reprise d'une séance en cours après rechargement.
const startK = FROM_HASH[location.hash.slice(1)];
if (A.st.active && A.st.active.stage === "player") A.route = { name: "player" };
else if (A.st.active && A.st.active.stage === "finish") A.route = { name: "finish" };
else if (startK) A.route = { name: startK };
applySettings().then(() => A.render());

// Mode hors ligne (uniquement hors aperçu).
if ("serviceWorker" in navigator && /^(https:|http:\/\/localhost)/.test(location.href) && !/claude|artifact/.test(location.hostname)) {
  window.addEventListener("load", () => { navigator.serviceWorker.register("./sw.js").catch(() => {}); });
}
