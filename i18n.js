// Vamoz — langues et unités. Le français est la langue source : chaque texte sert de clé de traduction.
const DICTS = {};
let lang = "fr";
let units = "kg";
export const missing = new Set();
export const LB = 0.45359237;

// Langues disponibles (nom affiché dans la langue elle-même). Chaque dictionnaire est un fichier lang-xx.js,
// chargé seulement quand la langue est utilisée.
export const LANGS = [
  { k: "fr", n: "Français" },
  { k: "en", n: "English" },
  { k: "es", n: "Español" },
  { k: "de", n: "Deutsch" },
  { k: "it", n: "Italiano" },
  { k: "pt", n: "Português" },
];
const AVAILABLE = new Set(LANGS.map((l) => l.k));

export function registerLang(code, dict) { DICTS[code] = dict; }
// Charge le dictionnaire d'une langue (sans effet pour le français ou une langue déjà chargée).
export async function loadLang(code) {
  if (code === "fr" || DICTS[code] || !AVAILABLE.has(code)) return;
  try { await import("./lang-" + code + ".js"); } catch (e) { /* hors ligne sans le fichier : on reste en français */ }
}

const nav = () => (typeof navigator !== "undefined" ? navigator : { language: "fr-FR", languages: ["fr-FR"] });

export function detectLang() {
  const list = (nav().languages && nav().languages.length ? nav().languages : [nav().language || "fr"]).map((x) => String(x).toLowerCase());
  for (const l of list) {
    const base = l.split("-")[0];
    if (AVAILABLE.has(base)) return base;
  }
  return "en";
}
// Pays qui utilisent les livres au quotidien en salle : États-Unis, Liberia, Myanmar.
export function detectUnits() {
  const loc = String(nav().language || "");
  return /-(US|LR|MM)$/i.test(loc) ? "lb" : "kg";
}

export function setLang(l) {
  lang = l === "fr" || DICTS[l] ? l : "fr";
  if (typeof document !== "undefined") document.documentElement.lang = lang;
}
export const getLang = () => lang;
export function locale() {
  if (lang === "fr") return "fr-FR";
  const n = String(nav().language || "");
  return n.toLowerCase().startsWith(lang) ? n : lang;
}

export function setUnits(u) { units = u === "lb" ? "lb" : "kg"; }
export const getUnits = () => units;

// Traduction : t("Texte français {n}", { n: 3 }).
export function t(s, vars) {
  if (s === null || s === undefined) return "";
  let out = String(s);
  if (lang !== "fr") {
    const d = DICTS[lang];
    const hit = d && d[out];
    if (hit !== undefined) out = hit;
    else if (/[A-Za-zÀ-ÿ]/.test(out)) missing.add(out);
  }
  // Les nombres sont formatés selon la langue (1,5 en français, 1.5 en anglais).
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined ? m : typeof vars[k] === "number" ? num(vars[k]) : vars[k]));
  return out;
}
// Texte simple ou couple [texte, variables] (notes stockées dans les séances).
export const tx = (x) => (Array.isArray(x) ? t(x[0], x[1]) : t(x));

// Listes d'options (n = nom, d = description) traduites pour l'affichage.
export const tOpts = (list) => list.map((o) => ({ ...o, n: t(o.n), d: o.d ? t(o.d) : o.d }));

// Pluriel selon les règles de la langue (en français, 0 et 1 sont au singulier).
export function plural(n, one, many, vars) {
  const rule = new Intl.PluralRules(locale()).select(n);
  return t(rule === "one" ? one : many, { n, ...(vars || {}) });
}

export function num(x, max = 2) {
  return new Intl.NumberFormat(locale(), { maximumFractionDigits: max }).format(x);
}

// ---------- Poids ----------
export const lbOf = (kg) => Math.round((kg / LB) * 2) / 2;
export const kgOf = (lb) => lb * LB;
export const toDisp = (kg) => (units === "lb" ? lbOf(kg) : Math.round(kg * 100) / 100);
export const fromDisp = (v) => (v === null || v === undefined ? v : units === "lb" ? kgOf(v) : v);
export const unitLabel = () => (units === "lb" ? "lb" : "kg");
// « 22,5 kg », « 50 lb », avec « par main » si besoin (une décimale au plus : les charges réelles sont des multiples de 0,5).
export function w(kg, perHand = false) {
  return num(toDisp(kg), 1) + " " + unitLabel() + (perHand ? t(" par main") : "");
}

// Dates et durées
export function dateFmt(iso, withDay = true) {
  const dt = new Date(iso);
  return dt.toLocaleDateString(locale(), withDay ? { weekday: "short", day: "numeric", month: "short" } : { day: "numeric", month: "short" });
}
