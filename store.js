// Vamoz — stockage local versionné (aucune donnée ne quitte l'appareil).
import { PLACE_PRESETS, PRESETS_LB } from "./data.js";
import { uid } from "./engine.js";
import { t, kgOf } from "./i18n.js";

// Clé conservée depuis la version « Vif » : les données déjà enregistrées sur le téléphone restent lisibles.
const KEY = "vif.v1";
export const VERSION = "1.8.0";
const COLORS = ["#D4FF3A", "#3AE0FF", "#FF6A3D", "#B69CFF", "#FFB020", "#4DFFA6", "#FF7AC6", "#7AA8FF"];
// Couleurs des versions précédentes → équivalents lumineux (lisibles avec une initiale sombre).
const OLD_COLORS = { "#2F6BFF": "#7AA8FF", "#E5484D": "#FF6A3D", "#12A150": "#4DFFA6", "#F5A524": "#FFB020", "#8E4EC6": "#B69CFF", "#0EA5B7": "#3AE0FF", "#D6409F": "#FF7AC6", "#6E56CF": "#B69CFF" };

export let persistent = true;
let state = null;

export function defaults() {
  return {
    v: 1,
    settings: { theme: "system", text: "normal", sound: true, wake: true, onboarded: false, safetyAck: false, lang: "auto", units: "auto" },
    profiles: [],
    places: [],
    sel: { profiles: [], place: null },
    last: {},
    history: [],
    custom: [], // séances sur mesure enregistrées
    active: null,
  };
}

function migrate(s) {
  const d = defaults();
  const out = { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) }, sel: { ...d.sel, ...(s.sel || {}) } };
  out.profiles = (out.profiles || []).map((p) => ({ ...newProfile(), ...p }));
  out.profiles.forEach((p) => { if (OLD_COLORS[p.color]) p.color = OLD_COLORS[p.color]; });
  // v1.5 : « Box » et « Salle » ne font plus qu'un type de lieu ; le matériel coché de chaque lieu est conservé.
  out.places = (out.places || []).map((pl) => (pl && pl.kind === "box" ? { ...pl, kind: "salle" } : pl));
  out.history = out.history || [];
  out.custom = out.custom || [];
  return out;
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = migrate(JSON.parse(raw));
    localStorage.setItem(KEY + ".probe", "1");
    localStorage.removeItem(KEY + ".probe");
  } catch (e) {
    persistent = false;
  }
  if (!state) state = defaults();
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* facultatif */ }
  return state;
}

export const get = () => state;

let timer = null;
export function save() {
  clearTimeout(timer);
  timer = setTimeout(saveNow, 120);
}
export function saveNow() {
  if (!persistent) return false;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    // Quota dépassé : on allège l'historique ancien puis on réessaie.
    compact(15);
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch (e2) { return false; }
  }
}

// Garde le détail complet des séances récentes, un résumé pour les plus anciennes.
export function compact(keepFull = 40) {
  const h = state.history.sort((a, b) => new Date(b.date) - new Date(a.date));
  // Les séances favorites gardent leur détail pour pouvoir être refaites.
  h.forEach((rec, i) => { if (i >= keepFull && rec.plan && !rec.fav) delete rec.plan; });
  if (h.length > 600) h.length = 600;
}

export function newProfile(over = {}) {
  const n = state ? state.profiles.length : 0;
  return {
    id: uid(), name: "", color: COLORS[n % COLORS.length], sex: "x", birthYear: null, weight: null, height: null,
    level: 1, goal: "forme", duration: 45, perWeek: 3,
    limits: [], excluded: [], favorites: [], lifts: {}, liftHist: {}, dp: {},
    pushupMax: null, pullupMax: null, hrMax: null, ftp: null,
    caution: null, // mode prudence : true / false, null tant que le questionnaire n'a pas été rempli
    posture: false, // option posture : séances de musculation et Super Set (jamais les WOD), séance Mobilité les jours off

    auto: { force: 1, velo: 1, wod: 1 }, recent: { force: [], wod: [] },
    ...over,
  };
}

// Matériel exprimé en livres → kilos (unité de stockage).
export function eqToKg(eq) {
  const out = JSON.parse(JSON.stringify(eq));
  for (const c of Object.values(out)) {
    if (c.bar) c.bar = kgOf(c.bar);
    if (c.plates) c.plates = Object.fromEntries(Object.entries(c.plates).map(([s, n]) => [kgOf(+s), n]));
    for (const k of ["min", "max", "step"]) if (c[k]) c[k] = kgOf(c[k]);
    if (c.list) c.list = c.list.map(kgOf);
  }
  return out;
}

export function newPlace(presetKey = "maison_vide", name, units = "kg") {
  if (presetKey === "box_crossfit") presetKey = "salle"; // ancien modèle, fusionné avec la salle en v1.5
  const pr = PLACE_PRESETS.find((p) => p.k === presetKey) || PLACE_PRESETS[0];
  const eq = JSON.parse(JSON.stringify(pr.eq));
  if (units === "lb" && PRESETS_LB[pr.k]) {
    const lb = eqToKg(PRESETS_LB[pr.k]);
    for (const k of Object.keys(lb)) eq[k] = { ...eq[k], ...lb[k] };
  }
  return { id: uid(), name: name || t(pr.n), kind: pr.kind, units, eq };
}

export const profileById = (id) => state.profiles.find((p) => p.id === id);
export const placeById = (id) => state.places.find((p) => p.id === id);

export function selectedMembers() {
  const ids = (state.sel.profiles || []).filter((id) => profileById(id));
  if (!ids.length && state.profiles.length) ids.push(state.profiles[0].id);
  return ids.map(profileById);
}
export function selectedPlace() {
  return placeById(state.sel.place) || state.places[0] || null;
}

export function exportJSON() {
  return JSON.stringify({ app: "vamoz", version: VERSION, exportedAt: new Date().toISOString(), data: state }, null, 1);
}

export function importJSON(text) {
  let obj;
  try { obj = JSON.parse(text); } catch (e) { return { ok: false, msg: t("Ce texte n’est pas une sauvegarde valide (format JSON illisible).") }; }
  const data = obj && (obj.app === "vamoz" || obj.app === "vif") ? obj.data : obj; // anciennes sauvegardes « Vif » acceptées
  if (!data || !Array.isArray(data.profiles) || !Array.isArray(data.places)) return { ok: false, msg: t("Sauvegarde incomplète : personnes ou lieux manquants.") };
  state = migrate(data);
  saveNow();
  return { ok: true, msg: t("Sauvegarde restaurée : {p} personne(s), {l} lieu(x), {h} séance(s).", { p: data.profiles.length, l: data.places.length, h: (data.history || []).length }) };
}

export function reset() {
  state = defaults();
  try { localStorage.removeItem(KEY); } catch (e) { /* rien */ }
  return state;
}
