// Vamoz — zones travaillées et types de mouvements (musculation et Super Set).
// Une séance couvre les zones choisies avec des types de mouvements tous différents : jamais deux fois le même type
// (par exemple un seul développé « à plat », un seul tirage vertical). Les blocs s'enchaînent en alternant les zones,
// et les paires associent des muscles qui ne se gênent pas (antagonistes, ou haut et bas du corps).
import { t } from "./i18n.js";

// Zones proposées à l'écran de réglage (plusieurs choix possibles). L'ordre des types = priorité dans la zone.
export const ZONES = [
  { k: "pecs", n: "Pectoraux", s: "Pecs", types: ["pecs_flat", "pecs_incline", "pecs_dips"] },
  { k: "dos", n: "Dos et trapèzes", s: "Dos", types: ["pull_h", "pull_v", "traps"] },
  { k: "epaules", n: "Épaules", s: "Épaules", types: ["push_v", "delt_lat", "delt_rear"] },
  { k: "bras", n: "Bras", s: "Bras", types: ["bi_curl", "tri_ext", "bi_hammer", "tri_oh", "tri_press"] },
  { k: "cuisses", n: "Cuisses", s: "Cuisses", types: ["squat", "lunge"] },
  { k: "fessiers", n: "Fessiers et ischios", s: "Fessiers", types: ["hinge", "glutes"] },
  { k: "mollets", n: "Mollets", s: "Mollets", types: ["calves"] },
  { k: "abdos", n: "Abdos et gainage", s: "Abdos", types: ["core_anti", "core_rot", "core_flex", "carry"] },
];
const zoneByK = Object.fromEntries(ZONES.map((z) => [z.k, z]));
// Zone d'un type de mouvement.
export const zoneOfType = Object.fromEntries(ZONES.flatMap((z) => z.types.map((ty) => [ty, z.k])));
// Ordre d'alternance : un type de chaque zone à tour de rôle, des gros groupes musculaires vers les petits.
const ROUND_ORDER = ["cuisses", "pecs", "dos", "fessiers", "epaules", "bras", "abdos", "mollets"];

// Raccourcis (même liste pour la musculation et le Super Set). « Haut du corps » couvre tout le haut : pectoraux, dos,
// trapèzes, épaules et bras. only : types gardés pour Poussée et Tirage.
const PUSH_T = ["pecs_flat", "pecs_incline", "pecs_dips", "push_v", "delt_lat", "tri_ext", "tri_oh", "tri_press"];
const PULL_T = ["pull_h", "pull_v", "traps", "delt_rear", "bi_curl", "bi_hammer", "hinge"];
export const PRESETS = [
  { k: "full", n: "Corps entier", zones: ["cuisses", "pecs", "dos", "fessiers", "epaules", "bras", "abdos"] },
  { k: "haut", n: "Haut du corps", zones: ["pecs", "dos", "epaules", "bras"], d: "Pectoraux, dos et trapèzes, épaules et bras." },
  { k: "bas", n: "Bas du corps", zones: ["cuisses", "fessiers", "mollets", "abdos"], d: "Cuisses, fessiers et ischios, mollets, gainage." },
  { k: "pousse", n: "Poussée", zones: ["pecs", "epaules", "bras"], only: PUSH_T, d: "Pectoraux, épaules et triceps." },
  { k: "tirage", n: "Tirage", zones: ["dos", "epaules", "bras", "fessiers"], only: PULL_T, d: "Dos et trapèzes, arrière d’épaules, biceps, ischios." },
  { k: "tronc", n: "Gainage", zones: ["abdos"] },
];
// Anciennes zones (séances enregistrées avant la 1.8) : toujours reconnues.
const LEGACY = { hautbas: "full", bras: null };
const LEGACY_ZONES = { bras: ["epaules", "bras"] };
const presetByK = Object.fromEntries(PRESETS.map((p) => [p.k, p]));

// Zones et filtre d'une séance à partir de ses réglages.
export function zonesOf(params) {
  if (params && Array.isArray(params.zones) && params.zones.length) return { zones: params.zones.filter((z) => zoneByK[z]), only: null };
  const f = params && params.focus;
  if (f && LEGACY_ZONES[f]) return { zones: LEGACY_ZONES[f], only: null };
  const p = presetByK[f] || presetByK[LEGACY[f]] || presetByK.full;
  return { zones: p.zones, only: p.only || null };
}
// Libellé (traduit) de la zone travaillée : nom du raccourci, ou zones choisies.
export function focusLabel(params) {
  if (params && Array.isArray(params.zones) && params.zones.length) {
    // Toutes les zones du haut, ou du bas, choisies une à une : on reprend le nom du raccourci.
    for (const k of ["haut", "full"]) {
      const z = presetByK[k].zones;
      if (z.length === params.zones.length && z.every((x) => params.zones.includes(x))) return t(presetByK[k].n);
    }
    return params.zones.filter((z) => zoneByK[z]).map((z) => t(zoneByK[z].s)).join(" + ");
  }
  const f = params && params.focus;
  if (f === "bras") return t("Bras et épaules");
  const p = presetByK[f] || presetByK[LEGACY[f]] || presetByK.full;
  return t(p.n);
}

// ---------- Types de mouvements ----------
// Schéma moteur (catalogue d'exercices) dans lequel chaque type est choisi.
export const TYPE_PAT = {
  pecs_flat: "push_h", pecs_incline: "push_h", pecs_dips: "push_h", pull_h: "pull_h", pull_v: "pull_v", traps: "traps",
  push_v: "push_v", delt_lat: "shoulders", delt_rear: "shoulders", bi_curl: "arms_bi", bi_hammer: "arms_bi",
  tri_ext: "arms_tri", tri_oh: "arms_tri", tri_press: "arms_tri", squat: "squat", lunge: "lunge", hinge: "hinge",
  glutes: "glutes", calves: "calves", core_anti: "core", core_rot: "core_rot", core_flex: "core", carry: "carry",
};
// Type par défaut d'un schéma, puis exceptions par exercice et par famille au poids du corps.
const PAT_TYPE = {
  push_h: "pecs_flat", pull_h: "pull_h", pull_v: "pull_v", traps: "traps", push_v: "push_v", shoulders: "delt_rear",
  arms_bi: "bi_curl", arms_tri: "tri_ext", squat: "squat", lunge: "lunge", hinge: "hinge", glutes: "glutes", calves: "calves",
  core: "core_anti", core_rot: "core_rot", carry: "carry",
};
const ID_TYPE = {
  db_incline: "pecs_incline", incline_bench_bb: "pecs_incline", dips: "pecs_dips", bench_dip: "pecs_dips",
  lateral_raise: "delt_lat", hammer_curl: "bi_hammer", db_oh_ext: "tri_oh", close_pushup: "tri_press",
  situp: "core_flex", v_up: "core_flex", hanging_knee_raise: "core_flex", toes_to_bar: "core_flex",
};
const FAM_TYPE = { dip: "pecs_dips", cpush: "tri_press", hang: "core_flex", pushup: "pecs_flat", vpull: "pull_v", vpush: "push_v", hrow: "pull_h" };

// Type d'une unité de choix (exercice ou famille) telle que renvoyée par candidates().
export function typeOf(u) {
  if (!u) return null;
  if (u.kind === "fam") return FAM_TYPE[u.fam] || PAT_TYPE[u.p] || u.p;
  return ID_TYPE[u.id] || PAT_TYPE[u.p] || u.p;
}
// Type d'un exercice déjà prescrit dans une séance.
export function itemType(it, exById) {
  if (it.ty) return it.ty;
  if (it.fam && FAM_TYPE[it.fam]) return FAM_TYPE[it.fam];
  const e = exById[it.ex];
  return (e && (ID_TYPE[e.id] || PAT_TYPE[e.p])) || null;
}

// Muscles principaux par type : deux types qui partagent un muscle ne vont pas dans la même paire.
const MUS = {
  pecs_flat: ["pec", "tri"], pecs_incline: ["pec", "tri", "fdelt"], pecs_dips: ["pec", "tri"], push_v: ["fdelt", "delt", "tri"],
  delt_lat: ["delt"], delt_rear: ["rdelt", "ubk", "trap"], pull_h: ["ubk", "lat", "bi", "trap"], pull_v: ["lat", "bi"], traps: ["trap"],
  bi_curl: ["bi"], bi_hammer: ["bi", "fore"], tri_ext: ["tri"], tri_oh: ["tri"], tri_press: ["tri", "pec"],
  squat: ["quad"], lunge: ["quad", "glu"], hinge: ["ham", "lbk"], glutes: ["glu"], calves: ["calf"],
  core_anti: ["abs"], core_rot: ["obl"], core_flex: ["abs", "hipf"], carry: ["fore", "trap", "obl"],
};
const LOWER = new Set(["squat", "lunge", "hinge", "glutes", "calves"]);
const TRUNK = new Set(["core_anti", "core_rot", "core_flex", "carry"]);
const PUSH = new Set(["pecs_flat", "pecs_incline", "pecs_dips"]);
// Paires antagonistes classiques (score de 5 : la meilleure association).
const ANTAG = [
  [PUSH, new Set(["pull_h"]), 5], [new Set(["push_v"]), new Set(["pull_v"]), 5], [PUSH, new Set(["pull_v"]), 4.5], [new Set(["push_v"]), new Set(["pull_h"]), 4.5],
  [new Set(["bi_curl", "bi_hammer"]), new Set(["tri_ext", "tri_oh", "tri_press"]), 5], [new Set(["squat"]), new Set(["hinge"]), 3.5],
  [new Set(["lunge"]), new Set(["hinge"]), 3.5], [new Set(["squat"]), new Set(["glutes"]), 3], [new Set(["delt_lat"]), new Set(["delt_rear"]), 1.5],
];
// Compatibilité de deux types dans une même paire (0 : à éviter).
export function pairScore(a, b) {
  if (a === b) return 0;
  if (MUS[a].some((m) => MUS[b].includes(m))) return 0;
  for (const [x, y, s] of ANTAG) if ((x.has(a) && y.has(b)) || (x.has(b) && y.has(a))) return s;
  if (LOWER.has(a) !== LOWER.has(b) && !TRUNK.has(a) && !TRUNK.has(b)) return 4; // un exercice du haut, un du bas
  if (TRUNK.has(a) || TRUNK.has(b)) return 2.5;
  return 1.5;
}
// Les mêmes muscles reviennent-ils d'un bloc au suivant ?
export const overlap = (ta, tb) => !!(ta && tb && MUS[ta] && MUS[tb] && MUS[ta].some((m) => MUS[tb].includes(m)));

// Liste ordonnée des types à couvrir : un type par zone à tour de rôle, sans doublon.
// posture : deux types de poussée au plus (développé à plat et développé épaules), pour garder plus de tirage que de
// poussée sans répéter un type ; pectoraux et épaules restent travaillés.
const PUSH_RATIO = new Set(["pecs_flat", "pecs_incline", "pecs_dips", "push_v"]);
const PULL_RATIO = new Set(["pull_h", "pull_v"]);
export function typePlan(params, exclude = [], opts = {}) {
  const { zones, only } = zonesOf(params);
  const zs = ROUND_ORDER.filter((k) => zones.includes(k));
  const ex = new Set(exclude);
  const lists = zs.map((k) => zoneByK[k].types.filter((ty) => (!only || only.includes(ty)) && !ex.has(ty)));
  const out = [];
  for (let r = 0; lists.some((l) => l.length > r); r++) for (const l of lists) if (l[r] && !out.includes(l[r])) out.push(l[r]);
  if (opts.posture) {
    let push = 0;
    const kept = out.filter((ty) => !PUSH_RATIO.has(ty) || ++push <= 2);
    // Chaque poussée est suivie d'un tirage (le temps manque parfois pour la fin de la liste).
    const pulls = kept.filter((ty) => PULL_RATIO.has(ty));
    const res = [];
    for (const ty of kept) {
      if (PULL_RATIO.has(ty)) { if (pulls.includes(ty)) { res.push(ty); pulls.splice(pulls.indexOf(ty), 1); } continue; }
      res.push(ty);
      if (PUSH_RATIO.has(ty) && pulls.length) res.push(pulls.shift());
    }
    return res;
  }
  return out;
}

// Associe les types deux à deux : le premier type libre avec le partenaire le plus compatible, en restant proche
// de l'ordre de priorité. Un type sans partenaire possible reste seul.
export function pairUp(types) {
  const left = types.slice();
  const pairs = [];
  while (left.length) {
    const a = left.shift();
    let best = -1, bestS = 0;
    left.forEach((b, j) => {
      const s = pairScore(a, b);
      if (s <= 0) return;
      const v = s - 0.15 * j;
      if (best < 0 || v > bestS) { best = j; bestS = v; }
    });
    if (best >= 0) pairs.push([a, left.splice(best, 1)[0]]);
    else pairs.push([a]);
  }
  return pairs;
}

// Réordonne des blocs (listes de types) pour éviter de solliciter les mêmes muscles deux blocs de suite, sans
// toucher au premier bloc.
export function spreadBlocks(blocks) {
  const out = blocks.slice(0, 1);
  const rest = blocks.slice(1);
  while (rest.length) {
    const prev = out[out.length - 1];
    let j = rest.findIndex((b) => !b.some((x) => prev.some((y) => overlap(x, y))));
    if (j < 0) j = 0;
    out.push(rest.splice(j, 1)[0]);
  }
  return out;
}

// Nombre de zones choisies réellement travaillées par une séance (le bloc posture ne compte pas).
export function coverage(plan, params, exById) {
  const { zones } = zonesOf(params);
  const zt = Object.fromEntries(ZONES.flatMap((z) => z.types.map((ty) => [ty, z.k])));
  const got = new Set();
  for (const gr of plan.groups || []) if (!gr.posture) for (const it of gr.items) got.add(zt[itemType(it, exById)]);
  return zones.filter((z) => got.has(z)).length;
}
// Garde la séance qui couvre le plus de zones choisies : si une zone manque faute de temps, on retente avec moins
// de séries par bloc (3 puis 2) pour faire de la place, plutôt que de laisser une zone de côté.
export function bestCoverage(gen, args, exById) {
  let best = gen(args, 0);
  const want = zonesOf(args.params).zones.length;
  let cov = coverage(best, args.params, exById);
  for (const cap of [3, 2]) {
    if (cov >= want) break;
    const p = gen(args, cap);
    const c = coverage(p, args.params, exById);
    if (c > cov) { best = p; cov = c; }
  }
  return best;
}
