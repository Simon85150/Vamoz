// Vamoz — double progression autorégulée par le ressenti, exercice par exercice.
// Principe : on reste à la même charge tant que le haut de la fourchette de répétitions n'est pas atteint
// sur toutes les séries ; on ajoute alors une petite charge et on repart du bas de la fourchette.
// Ressenti « Dur » : on garde charge et objectif. Objectif manqué deux fois de suite : charge allégée.
import { roundLoad } from "./engine.js";
import { t, w as wFmt, plural } from "./i18n.js";

const DAY = 86400000;
export const DP_MAX_DAYS = 42; // au-delà, l'historique est trop ancien : retour au calcul par le 1RM estimé

// Plus petite hausse de charge raisonnable selon le matériel (en kilos).
export function stepUp(lt, kg) {
  if (lt === "bb") return kg >= 100 ? 5 : 2.5;
  if (lt === "db" || lt === "db1") return 2;
  if (lt === "kb" || lt === "kb1") return 4;
  if (lt === "wb") return 2;
  return Math.max(2.5, Math.round((kg * 0.05) / 2.5) * 2.5); // poulie, machine
}

// État suivant à partir des séries d'une séance.
// sets : entrées du journal { kg, reps, tg (objectif prévu), lo, hi (fourchette), fb (-1 facile, 0 correct, 1 dur) }.
export function nextState(prev, sets, lt, date) {
  const ok = (sets || []).filter((s) => s && s.done !== false && s.kg > 0 && s.reps > 0 && s.lo && s.hi);
  if (!ok.length) return prev || null;
  const { lo, hi } = ok[0];
  const tg = ok[0].tg || lo;
  const K = ok[ok.length - 1].kg; // charge finale (un ajustement vaut pour les séries suivantes)
  const atK = ok.filter((s) => Math.abs(s.kg - K) < 0.01);
  const minR = Math.min(...atK.map((s) => s.reps));
  const half = Math.ceil(ok.length / 2);
  const hard = ok.filter((s) => s.fb === 1).length;
  const easy = ok.filter((s) => s.fb === -1).length;
  const base = { lo, hi, base: K, done: minR, at: date, lt, fails: 0 };
  if (minR < tg) {
    const fails = (prev && Math.abs((prev.base || 0) - K) < 0.01 ? prev.fails || 0 : 0) + 1;
    if (fails >= 2 || minR < lo - 2) return { ...base, kg: Math.round(K * 0.9 * 100) / 100, reps: lo, move: "down" };
    return { ...base, kg: K, reps: tg, move: "retry", fails };
  }
  if (hard >= half) return { ...base, kg: K, reps: tg, move: "same" };
  if (minR >= hi) return { ...base, kg: K + stepUp(lt, K), reps: lo, move: "up" };
  return { ...base, kg: K, reps: Math.min(hi, minR + (easy >= half ? 2 : 1)), move: "reps" };
}

// Prescription issue de la double progression, ou null (pas d'historique utilisable, autre fourchette, matériel trop différent).
export function dpPrescribe(p, ex, spec, place, readiness, now = Date.now()) {
  const d = p && p.dp && p.dp[ex.id];
  if (!d || !(d.kg > 0) || d.lo !== spec.reps[0] || d.hi !== spec.reps[1]) return null;
  if (now - new Date(d.at).getTime() > DP_MAX_DAYS * DAY) return null;
  const lt = ex.lt;
  let target = d.kg;
  let r = roundLoad(target, lt, place);
  if (!r) return null;
  let move = d.move;
  let reps = d.reps;
  if (move === "up" && r.kg <= d.base + 0.01) {
    // Pas de petite charge intermédiaire dans ce lieu : on tente la suivante, sinon on reste en haut de fourchette.
    const r2 = roundLoad(d.base + 2 * stepUp(lt, d.base), lt, place);
    if (r2 && r2.kg > d.base + 0.01 && r2.kg <= d.base * 1.12 + 0.01) { r = r2; target = r2.kg; }
    else { r = roundLoad(d.base, lt, place); target = d.base; move = "hold"; reps = d.hi; }
  }
  if (!r || r.kg < target * 0.88 || r.kg > target * 1.12 + 0.01) return null;
  if (move === "down" && r.kg >= d.base - 0.01) move = null; // pas de charge plus légère disponible : on garde, au bas de la fourchette
  if (readiness === "bas") {
    // Jour de fatigue : 6 % de charge en moins et une répétition de moins, sans annonce de progression.
    const rb = roundLoad(Math.min(r.kg, d.base || r.kg) * 0.94, lt, place);
    if (rb && rb.kg <= r.kg) r = rb;
    reps = Math.max(Math.min(d.lo, reps), reps - 1);
    move = null;
  }
  return { kg: r.kg, side: r.plates, approx: r.approx, reps, move, delta: Math.round((r.kg - d.base) * 100) / 100, dReps: reps - (d.done || reps) };
}

// Textes affichés (per.prog = { m, d, r }).
export function progShort(pg) {
  if (!pg || !pg.m) return "";
  if (pg.m === "up" && pg.d > 0) return "+" + wFmt(pg.d);
  if (pg.m === "reps" && pg.r > 0) return t("+{n} rép.", { n: pg.r });
  if (pg.m === "down") return t("Charge allégée");
  return "";
}
export function progLong(pg) {
  if (!pg || !pg.m) return "";
  switch (pg.m) {
    case "up": return pg.d > 0 ? t("Progression : +{w} depuis la dernière séance", { w: wFmt(pg.d) }) : "";
    case "reps": return pg.r > 0 ? plural(pg.r, "Progression : {n} répétition de plus que la dernière fois", "Progression : {n} répétitions de plus que la dernière fois") : "";
    case "same": return t("Même charge et même objectif : tes séries étaient dures la dernière fois");
    case "retry": return t("Même objectif que la dernière fois : on retente");
    case "down": return t("Charge allégée après deux séances incomplètes : on repart sur de bonnes bases");
    case "hold": return t("Haut de fourchette atteint, mais pas de charge intermédiaire ici");
    default: return "";
  }
}
