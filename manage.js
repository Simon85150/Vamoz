// Vamoz — historique, foyer (personnes et lieux), éditeurs, réglages.
import { A, MODULES } from "./ctx.js";
import * as S from "./store.js";
import { h, icon, chips, stepper, toggle, field, avatar, toast, sheet, confirmSheet, dateFr, put } from "./ui.js";
import {
  EQUIP, PLACE_PRESETS, PLATE_SIZES, PLATE_SIZES_LB, BAR_KG, BAR_LB, DB_OPTS_KG, DB_OPTS_LB, KB_OPTS_KG, KB_OPTS_LB,
  WB_OPTS_KG, WB_OPTS_LB, LIFTS, BENCHMARKS, LEVELS,
} from "./data.js";
import { fmtMin, e1rm } from "./engine.js";
import { exById } from "./strength.js";
import { summaryLines, minutesByWeek, weekStats, benchmarkBests, startOfWeek } from "./coach.js";
import { recTitle } from "./plan.js";
import { t, tOpts, plural, num, w as wFmt, locale, kgOf, lbOf, getUnits, LANGS } from "./i18n.js";

const tabHead = (title, right) => h("header", { class: "top" }, h("h1", { class: "page-title" }, title), right || null);
let histPid = null;
let histFav = false; // filtre « Favoris » de l'historique
export const showFavorites = () => { histFav = true; };
const openRec = new Set();

// ---------- Historique ----------
export function viewHistory() {
  const st = A.st;
  if (!histPid || !S.profileById(histPid)) histPid = (S.selectedMembers()[0] || st.profiles[0] || {}).id;
  const p = S.profileById(histPid);
  const page = h("main", { class: "page history" });
  page.appendChild(tabHead(t("Historique")));
  if (st.profiles.length > 1) page.appendChild(chips({ options: st.profiles.map((x) => ({ k: x.id, n: x.name, dot: x.color })), value: histPid, label: t("Personne"), onChange: (v) => { histPid = v; A.render(); } }));
  if (!p) return page;
  const mine = st.history.filter((r) => r.members.includes(p.id));

  // Volume par semaine
  const weeks = minutesByWeek(st.history, p.id, 8);
  const max = Math.max(30, ...weeks.map((w) => w.minutes));
  const W = 320, H = 110, bw = W / weeks.length;
  const bars = weeks.map((w, i) => {
    const hh = (w.minutes / max) * (H - 30);
    return `<rect x="${(i * bw + 6).toFixed(1)}" y="${(H - 18 - hh).toFixed(1)}" width="${(bw - 12).toFixed(1)}" height="${Math.max(hh, w.minutes ? 2 : 0).toFixed(1)}" rx="3" fill="var(--ink)" opacity="${i === weeks.length - 1 ? 1 : 0.55}"/>`
      + (w.minutes ? `<text x="${(i * bw + bw / 2).toFixed(1)}" y="${(H - 22 - hh).toFixed(1)}" text-anchor="middle" class="ax val">${w.minutes}</text>` : "")
      + `<text x="${(i * bw + bw / 2).toFixed(1)}" y="${H - 4}" text-anchor="middle" class="ax">${w.start.toLocaleDateString(locale(), { day: "numeric", month: "numeric" })}</text>`;
  }).join("");
  const chart = h("div", { class: "chart", role: "img", "aria-label": t("Minutes d’entraînement par semaine sur 8 semaines") });
  chart.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}"><line x1="0" y1="${H - 18}" x2="${W}" y2="${H - 18}" class="base"/>${bars}</svg>`;
  const ws = weekStats(st.history, p.id);
  page.appendChild(h("section", { class: "card" },
    h("div", { class: "card-head" }, h("h2", null, t("Minutes par semaine")), h("span", { class: "muted small" }, t("Semaine en cours : {n} min", { n: ws.minutes }))),
    chart));

  // Repères de force
  const liftRows = LIFTS.map((l) => {
    const L = p.lifts && p.lifts[l.k];
    if (!L) return null;
    const v = L.e || (L.w && L.r ? e1rm(L.w, L.r) : 0);
    if (!v) return null;
    const hist = (p.liftHist && p.liftHist[l.k]) || [];
    let spark = null;
    if (hist.length >= 2) {
      const vals = hist.map((x) => x.e);
      const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
      const pts = vals.map((x, i) => `${((i / (vals.length - 1)) * 80).toFixed(1)},${(22 - ((x - lo) / span) * 18).toFixed(1)}`).join(" ");
      spark = h("span", { class: "spark" });
      spark.innerHTML = `<svg viewBox="0 0 84 26" width="84" height="26"><polyline points="${pts}" fill="none" stroke="var(--force)" stroke-width="2"/><circle cx="80" cy="${pts.split(" ").pop().split(",")[1]}" r="2.6" fill="var(--force)"/></svg>`;
    }
    return h("div", { class: "rec-row" }, h("span", { class: "grow" }, t(l.n)), spark, h("strong", { class: "tnum" }, wFmt(v)));
  }).filter(Boolean);
  const bests = benchmarkBests(st.history, p.id);
  const benchRows = BENCHMARKS.filter((b) => bests[b.id]).map((b) => h("div", { class: "rec-row" }, h("span", { class: "grow" }, b.n), h("strong", { class: "tnum" }, bests[b.id].raw), h("span", { class: "muted small" }, dateFr(bests[b.id].date, false))));
  if (liftRows.length || benchRows.length) {
    page.appendChild(h("section", { class: "card" },
      h("div", { class: "card-head" }, h("h2", null, t("Records et repères"))),
      liftRows.length ? h("p", { class: "muted small" }, t("1RM estimé (charge maximale sur une répétition), recalculé après chaque séance.")) : null,
      liftRows, benchRows.length ? h("h3", { class: "form-h" }, t("Benchmarks")) : null, benchRows));
  }

  // Séances
  const favN = mine.filter((r) => r.fav).length;
  if (mine.length) page.appendChild(chips({ small: true, label: t("Filtre"), options: [{ k: "all", n: t("Toutes") }, { k: "fav", n: t("Favoris ({n})", { n: favN }) }], value: histFav ? "fav" : "all", onChange: (v) => { histFav = v === "fav"; A.render(); } }));
  const shown = histFav ? mine.filter((r) => r.fav) : mine;
  if (mine.length && !shown.length) page.appendChild(h("div", { class: "empty card" }, icon("star", 30), h("p", null, t("Aucune séance en favori. Touche l’étoile d’une séance que tu as aimée pour la retrouver ici et la refaire."))));
  if (!mine.length) {
    page.appendChild(h("div", { class: "empty card" }, icon("history", 30), h("p", null, t("Aucune séance enregistrée pour {name}.", { name: p.name })), h("button", { class: "btn primary", onclick: () => A.go("home") }, t("Choisir une séance"))));
    return page;
  }
  let curWeek = null;
  const list = h("div", { class: "sessions" });
  for (const r of shown) {
    const wk = startOfWeek(new Date(r.date)).getTime();
    if (wk !== curWeek) { curWeek = wk; list.appendChild(h("h3", { class: "week-h" }, t("Semaine du {d}", { d: dateFr(new Date(wk).toISOString(), false) }))); }
    const M = MODULES[r.module];
    const open = openRec.has(r.id);
    const fb = r.fb ? r.fb[p.id] : 0;
    // Résumé recalculé dans la langue courante quand le détail de la séance est encore conservé.
    const lines = open ? (r.plan ? summaryLines(r.plan, p.id) : (r.lines && r.lines[p.id]) || []) : [];
    const others = r.members.filter((id) => id !== p.id).map(S.profileById).filter(Boolean);
    list.appendChild(h("article", { class: "sess card" + (open ? " open" : ""), style: { "--mod": M.color } },
      h("div", { class: "sess-top" },
        h("button", { class: "sess-head", "aria-expanded": open ? "true" : "false", onclick: () => { open ? openRec.delete(r.id) : openRec.add(r.id); A.render(); } },
          h("span", { class: "sess-ic" }, icon(M.icon, 20)),
          h("span", { class: "grow" }, h("strong", null, recTitle(r)), h("span", { class: "muted small block" }, dateFr(r.date) + " · " + fmtMin(r.actualSec || r.durSec) + (others.length ? " · " + t("avec {names}", { names: others.map((o) => o.name).join(", ") }) : ""))),
          fb === 1 ? h("span", { class: "pill warn" }, t("Dur")) : fb === -1 ? h("span", { class: "pill" }, t("Facile")) : null,
          icon("chevron", 18, "rot")),
        favBtn(r)),
      open ? h("div", { class: "sess-body" },
        h("ul", { class: "lines" }, lines.map((l) => h("li", null, l))),
        r.score && r.score[p.id] ? h("p", null, h("strong", null, t("Score : ")), r.score[p.id]) : null,
        r.kcal && r.kcal[p.id] ? h("p", { class: "muted small" }, t("Dépense estimée : ≈ {n} kcal", { n: r.kcal[p.id] })) : null,
        h("div", { class: "row gap wrap" },
          r.plan ? h("button", { class: "btn primary small", onclick: () => { A.replay(r.id); } }, icon("play", 16), t("Refaire la même séance")) : null,
          r.params ? h("button", { class: "btn ghost small", onclick: () => { st.sel.profiles = r.members.filter((id) => S.profileById(id)); if (S.placeById(r.placeId)) st.sel.place = r.placeId; A.generate(r.module, r.params); } }, icon("refresh", 16), t("Nouvelle séance, mêmes réglages")) : null,
          h("button", { class: "btn ghost small danger-txt", onclick: async () => { if (await confirmSheet(t("Supprimer cette séance ?"), t("Elle disparaît de l’historique de toutes les personnes présentes. Les repères déjà recalculés ne changent pas."), t("Supprimer"), true)) { st.history = st.history.filter((x) => x.id !== r.id); S.save(); A.render(); toast(t("Séance supprimée")); } } }, icon("trash", 16), t("Supprimer")))) : null));
  }
  page.appendChild(list);
  return page;
}

// Étoile « favori » d'une séance de l'historique.
export function favBtn(r, onChange) {
  const b = h("button", { class: "fav-btn" + (r.fav ? " on" : ""), "aria-pressed": r.fav ? "true" : "false", "aria-label": r.fav ? t("Retirer des favoris") : t("Ajouter aux favoris"),
    onclick: () => {
      r.fav = !r.fav;
      S.save();
      toast(r.fav ? t("Ajoutée aux favoris") : t("Retirée des favoris"));
      if (onChange) onChange(); else A.render();
    } }, icon("star", 22));
  return b;
}

// ---------- Foyer ----------
const KINDS = [{ k: "maison", n: "Maison" }, { k: "salle", n: "Salle de sport" }, { k: "dehors", n: "Dehors" }, { k: "autre", n: "Autre" }];
const levelName = (k) => t((LEVELS.find((l) => l.k === k) || LEVELS[0]).n);

export function viewFoyer() {
  const st = A.st;
  const page = h("main", { class: "page foyer" });
  page.appendChild(tabHead(t("Foyer")));
  page.appendChild(h("p", { class: "muted" }, t("Chaque personne a ses réglages ; chaque lieu a son matériel. Les séances s’adaptent à ceux qui s’entraînent ensemble.")));
  page.appendChild(h("section", { class: "block" },
    h("div", { class: "block-head" }, h("h2", null, t("Personnes"))),
    h("div", { class: "list" }, st.profiles.map((p) => h("button", { class: "list-item card", onclick: () => A.go("profile", { id: p.id, back: "foyer" }) },
      avatar(p, 40),
      h("span", { class: "grow" }, h("strong", null, p.name), h("span", { class: "muted small block" }, [
        levelName(p.level),
        p.weight ? wFmt(p.weight) : null,
        (p.limits || []).length ? plural(p.limits.length, "{n} zone à ménager", "{n} zones à ménager") : null,
        p.caution ? t("mode prudence") : null,
        p.posture ? t("option posture") : null,
      ].filter(Boolean).join(" · "))),
      icon("chevron", 18)))),
    h("button", { class: "btn ghost wide", onclick: () => A.go("profile", { id: null, back: "foyer" }) }, icon("plus", 18), t("Ajouter une personne"))));
  page.appendChild(h("section", { class: "block" },
    h("div", { class: "block-head" }, h("h2", null, t("Lieux"))),
    h("div", { class: "list" }, st.places.map((pl) => {
      const n = Object.keys(pl.eq).filter((k) => pl.eq[k] && pl.eq[k].on).length;
      return h("button", { class: "list-item card", onclick: () => A.go("place", { id: pl.id, back: "foyer" }) },
        h("span", { class: "place-ic" }, icon("pin", 22)),
        h("span", { class: "grow" }, h("strong", null, pl.name), h("span", { class: "muted small block" }, t((KINDS.find((k) => k.k === pl.kind) || KINDS[KINDS.length - 1]).n) + " · " + (n ? plural(n, "{n} équipement", "{n} équipements") : t("poids du corps")))),
        icon("chevron", 18));
    })),
    h("button", { class: "btn ghost wide", onclick: () => addPlace() }, icon("plus", 18), t("Ajouter un lieu"))));
  return page;
}

function addPlace() {
  const body = h("div", { class: "preset-grid" }, PLACE_PRESETS.map((pr) => h("button", {
    class: "preset", onclick: () => { const pl = S.newPlace(pr.k, null, getUnits()); A.st.places.push(pl); S.save(); close(); A.go("place", { id: pl.id, back: "foyer" }); },
  }, h("strong", null, t(pr.n)), h("span", { class: "muted small" }, t("Modèle à ajuster")))));
  const close = sheet({ title: t("Nouveau lieu"), body });
}

// ---------- Éditeur de profil ----------
let draftP = null;
export function viewProfile(id) {
  const st = A.st;
  const existing = id ? S.profileById(id) : null;
  if (!draftP || draftP._for !== (id || "new")) draftP = { ...JSON.parse(JSON.stringify(existing || S.newProfile())), _for: id || "new", _hq: {} };
  const p = draftP;
  const back = A.route.back || "foyer";
  const page = h("main", { class: "page editor" });
  page.appendChild(A.pageHead(existing ? existing.name : t("Nouvelle personne"), { onBack: () => { draftP = null; A.go(back); } }));
  page.appendChild(A.profileFields(p));

  // Santé et sécurité : questionnaire pour une nouvelle personne, mode prudence modifiable ensuite.
  page.appendChild(h("h2", { class: "sec-h" }, t("Santé et sécurité")));
  if (!existing) {
    page.appendChild(h("p", { class: "muted small" }, t("Quelques questions de sécurité. Seul le résultat (mode prudence oui ou non) est gardé sur cet appareil.")));
    page.appendChild(A.healthBlock(p._hq, () => A.render()));
  } else {
    page.appendChild(cautionPanel(p, existing));
  }

  page.appendChild(h("h2", { class: "sec-h" }, t("Posture")));
  page.appendChild(h("section", { class: "card form" },
    h("div", { class: "toggle-row" },
      h("label", { for: "pf-posture" }, h("strong", null, t("Option posture")), h("span", { class: "muted small" }, t("Pour un haut du dos voûté ou un bas du dos creusé. Musculation et Super Set : échauffement postural, bloc posture (haut du dos, gainage ou fessiers), environ 3 séries de tirage pour 2 de poussée, pectoraux et épaules gardés avec étirements. Les WOD ne changent pas. Sur l’accueil : séance Mobilité posture de 10 min pour les jours off."))),
      toggle({ id: "pf-posture", value: !!p.posture, label: t("Option posture"), onChange: (v) => { p.posture = v; } })),
    h("p", { class: "muted small" }, t("Ne remplace pas l’avis d’un kiné ou d’un médecin. Arrête et consulte en cas de douleur qui descend dans les jambes, de fourmillements ou de douleur la nuit."))));

  page.appendChild(h("h2", { class: "sec-h" }, t("Repères")));
  page.appendChild(A.perfFields(p));
  if ((p.excluded || []).length) {
    page.appendChild(h("h2", { class: "sec-h" }, t("Exercices écartés")));
    page.appendChild(h("div", { class: "chips" }, p.excluded.map((x) => h("button", { class: "chip on", onclick: (e) => { p.excluded = p.excluded.filter((y) => y !== x); e.currentTarget.remove(); } }, (exById[x] ? t(exById[x].n) : x) + "  ×"))));
    page.appendChild(h("p", { class: "hint" }, t("Touche un exercice pour le proposer à nouveau.")));
  }
  if (existing && st.profiles.length > 1) {
    page.appendChild(h("button", { class: "btn ghost wide danger-txt", onclick: async () => {
      if (await confirmSheet(t("Supprimer {name} ?", { name: existing.name }), t("Son profil et ses repères sont supprimés. Les séances partagées restent dans l’historique des autres."), t("Supprimer"), true)) {
        st.profiles = st.profiles.filter((x) => x.id !== existing.id);
        st.sel.profiles = (st.sel.profiles || []).filter((x) => x !== existing.id);
        draftP = null; S.save(); A.go("foyer"); toast(t("Personne supprimée"));
      }
    } }, icon("trash", 18), t("Supprimer cette personne")));
  }
  page.appendChild(h("div", { class: "sticky-cta" }, h("button", { class: "btn primary big", onclick: () => {
    if (!(p.name || "").trim()) { toast(t("Indique un prénom.")); document.getElementById("pf-name").focus(); return; }
    if (!existing) {
      if (!A.healthDone(p._hq)) { toast(t("Réponds aux questions de sécurité.")); const q = document.querySelector(".health"); if (q) q.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
      p.caution = A.healthAny(p._hq);
    }
    const clean = { ...p, name: p.name.trim() };
    delete clean._for; delete clean._hq;
    if (existing) Object.assign(existing, clean); else { st.profiles.push(clean); st.sel.profiles = [...new Set([...(st.sel.profiles || []), clean.id])]; }
    draftP = null; S.save(); A.go(back); toast(clean.caution && !existing ? t("Enregistré. Mode prudence activé.") : t("Enregistré"));
  } }, icon("check", 20), t("Enregistrer"))));
  return page;
}

// Le mode prudence s'applique tout de suite (sans attendre « Enregistrer ») pour ne pas être perdu en quittant l'écran.
function setCaution(p, existing, v) { p.caution = v; existing.caution = v; S.save(); }
function cautionPanel(p, existing) {
  const box = h("section", { class: "card form" });
  const sw = toggle({
    id: "pf-caution", value: !!p.caution, label: t("Mode prudence"), onChange: async (v) => {
      if (!v) {
        const ok = await confirmSheet(t("Désactiver le mode prudence ?"), t("À faire seulement après un avis médical favorable, ou si tes réponses au questionnaire ont changé."), t("Désactiver"));
        if (!ok) { A.render(); return; }
      }
      setCaution(p, existing, v); A.render();
      toast(v ? t("Mode prudence activé") : t("Mode prudence désactivé"));
    },
  });
  put(box, 
    h("div", { class: "toggle-row" }, h("label", { for: "pf-caution" }, h("strong", null, t("Mode prudence")), h("span", { class: "muted small" }, t("Charges et intensité réduites, pas de sprint ni d’effort maximal, rappel avant les séances intenses."))), sw),
    p.caution === null || p.caution === undefined ? h("p", { class: "warn-box" }, t("Questionnaire de sécurité pas encore rempli pour cette personne.")) : null,
    h("button", { class: "btn ghost small", onclick: () => redoHealth(p, existing) }, icon("heart", 16), p.caution === null || p.caution === undefined ? t("Remplir le questionnaire") : t("Refaire le questionnaire")));
  return box;
}

function redoHealth(p, existing) {
  const hq = {};
  const body = h("div");
  const draw = () => { body.textContent = ""; body.appendChild(A.healthBlock(hq, draw)); };
  draw();
  sheet({
    title: t("Questionnaire de sécurité"), body,
    actions: [{ label: t("Annuler"), kind: "ghost" }, { label: t("Valider"), kind: "primary", onClick: () => {
      if (!A.healthDone(hq)) { toast(t("Réponds aux questions de sécurité.")); return false; }
      setCaution(p, existing, A.healthAny(hq));
      A.render();
      toast(p.caution ? t("Mode prudence activé") : t("Mode prudence désactivé"));
    } }],
  });
}

// ---------- Éditeur de lieu ----------
// Le matériel est stocké en kilos ; un lieu « en livres » propose des disques, barres et poids en lb.
const plateKeys = (u) => (u === "lb" ? PLATE_SIZES_LB.map(kgOf) : PLATE_SIZES);
const optsFor = (u, kgList, lbList) => (u === "lb" ? lbList.map(kgOf) : kgList);
const inU = (kg, u) => (u === "lb" ? lbOf(kg) : Math.round(kg * 100) / 100);
const fromU = (v, u) => (u === "lb" ? kgOf(v) : v);
const lab = (kg, u) => num(inU(kg, u)) + " " + u;
// Rapproche une liste de poids enregistrés des valeurs proposées (comparaison à 1 g près).
const sameKg = (a, b) => Math.abs(a - b) < 0.02;

let draftL = null;
export function viewPlace(id) {
  const st = A.st;
  const existing = id ? S.placeById(id) : null;
  if (!existing) { A.route = { name: "foyer" }; return viewFoyer(); }
  if (!draftL || draftL._for !== id) draftL = { ...JSON.parse(JSON.stringify(existing)), _for: id };
  const pl = draftL;
  pl.units = pl.units || "kg";
  const back = A.route.back || "foyer";
  const page = h("main", { class: "page editor" });
  page.appendChild(A.pageHead(existing.name, { onBack: () => { draftL = null; A.go(back); } }));
  const name = h("input", { id: "pl-name", type: "text", value: pl.name, maxlength: "30" });
  name.addEventListener("input", () => { pl.name = name.value; });
  page.appendChild(h("div", { class: "form" },
    field(t("Nom du lieu"), name, null, "pl-name"),
    field(t("Type"), chips({ small: true, options: tOpts(KINDS), value: pl.kind, onChange: (v) => { pl.kind = v; } })),
    field(t("Poids indiqués sur le matériel"), chips({ small: true, options: [{ k: "kg", n: t("Kilos (kg)") }, { k: "lb", n: t("Livres (lb)") }], value: pl.units, onChange: (v) => {
      if (v === pl.units) return;
      pl.units = v;
      // Les jeux de disques et de poids changent : on repart des valeurs par défaut de la nouvelle unité.
      for (const k of ["bb", "db", "kb", "wallball"]) if (pl.eq[k]) pl.eq[k] = { ...pl.eq[k], ...defaultsEq(k, v), on: pl.eq[k].on, count: pl.eq[k].count };
      draw();
      toast(t("Poids du matériel remis aux valeurs par défaut : vérifie-les."));
    } }), t("Les séances s’affichent dans l’unité choisie dans les réglages ; ici, choisis celle inscrite sur tes disques et haltères."))));
  const groups = [...new Set(EQUIP.map((e) => e.g))];
  const eqBox = h("div", { class: "eq-groups" });
  const draw = () => {
    eqBox.textContent = "";
    for (const g of groups) {
      const sec = h("section", { class: "card eq-group" }, h("h2", null, t(g)));
      for (const e of EQUIP.filter((x) => x.g === g)) {
        const cur = pl.eq[e.k] || { on: false };
        const row = h("div", { class: "eq-row" },
          h("label", { for: "eq-" + e.k, class: "grow" }, t(e.n)),
          toggle({ id: "eq-" + e.k, value: !!cur.on, label: t(e.n), onChange: (v) => { pl.eq[e.k] = { ...defaultsEq(e.k, pl.units), ...(pl.eq[e.k] || {}), on: v }; draw(); } }));
        sec.appendChild(row);
        if (cur.on) { const c = eqConfig(e, pl, draw); if (c) sec.appendChild(c); }
      }
      eqBox.appendChild(sec);
    }
  };
  draw();
  if (pl.kind === "salle") page.appendChild(h("p", { class: "muted small" }, t("Coche le matériel présent dans ta salle : rameur, SkiErg, air bike, anneaux, GHD, wall ball… Les séances n’utilisent que ce qui est coché.")));
  page.appendChild(eqBox);
  if (st.places.length > 1) {
    page.appendChild(h("button", { class: "btn ghost wide danger-txt", onclick: async () => {
      if (await confirmSheet(t("Supprimer « {name} » ?", { name: existing.name }), t("Le lieu et son matériel sont supprimés."), t("Supprimer"), true)) {
        st.places = st.places.filter((x) => x.id !== existing.id);
        if (st.sel.place === existing.id) st.sel.place = st.places[0].id;
        draftL = null; S.save(); A.go("foyer"); toast(t("Lieu supprimé"));
      }
    } }, icon("trash", 18), t("Supprimer ce lieu")));
  }
  page.appendChild(h("div", { class: "sticky-cta" }, h("button", { class: "btn primary big", onclick: () => {
    const clean = { ...pl, name: (pl.name || "").trim() || existing.name };
    delete clean._for;
    Object.assign(existing, clean);
    draftL = null; S.save(); A.go(back); toast(t("Matériel enregistré"));
  } }, icon("check", 20), t("Enregistrer"))));
  return page;
}

function defaultsEq(k, u = "kg") {
  const lb = u === "lb";
  if (k === "bb") return lb
    ? { bar: kgOf(45), count: 1, plates: Object.fromEntries(PLATE_SIZES_LB.map((s) => [kgOf(s), s >= 10 ? 2 : 1])) }
    : { bar: 20, count: 1, plates: Object.fromEntries(PLATE_SIZES.map((s) => [s, s >= 5 ? 2 : 1])) };
  if (k === "db") return lb ? { mode: "adjustable", min: kgOf(5), max: kgOf(50), step: kgOf(5), list: [] } : { mode: "adjustable", min: 2, max: 20, step: 2, list: [] };
  if (k === "kb") return { list: lb ? [kgOf(15), kgOf(25), kgOf(35)] : [8, 12, 16] };
  if (k === "wallball") return { list: lb ? [kgOf(14), kgOf(20)] : [6, 9] };
  if (k === "bike") return { qty: 1, type: "niveaux", max: 16 };
  return { qty: 1 };
}

// Chips multi-choix de poids : la valeur stockée est en kilos, l'affichage dans l'unité du lieu.
function weightChips(u, opts, cur, onChange) {
  const sel = opts.filter((o) => (cur || []).some((x) => sameKg(x, o)));
  return chips({ small: true, multi: true, options: opts.map((x) => ({ k: x, n: num(inU(x, u)) })), value: sel, onChange: (v) => onChange(v.slice().sort((a, b) => a - b)) });
}

function eqConfig(e, pl, redraw) {
  const c = pl.eq[e.k];
  const u = pl.units || "kg";
  const box = h("div", { class: "eq-cfg" });
  if (e.cfg === "barbell") {
    const bars = u === "lb" ? BAR_LB.map(kgOf) : BAR_KG;
    const curBar = bars.find((b) => sameKg(b, c.bar || bars[bars.length - 1])) || bars[bars.length - 1];
    const pk = plateKeys(u);
    put(box, 
      field(t("Poids de la barre"), chips({ small: true, options: bars.map((b) => ({ k: b, n: lab(b, u) })), value: curBar, onChange: (v) => { c.bar = v; } })),
      field(t("Nombre de barres"), stepper({ value: c.count || 1, min: 1, max: 30, label: t("Nombre de barres"), onChange: (v) => { c.count = v; } }), t("Utile en groupe : une barre par personne pendant un WOD.")),
      h("div", { class: "field" }, h("span", { class: "field-label" }, t("Disques (nombre de paires)")),
        h("div", { class: "plates" }, pk.map((s) => h("div", { class: "plate" }, h("span", null, lab(s, u)), stepper({ value: (c.plates || {})[s] || 0, min: 0, max: 10, label: t("Paires de {w}", { w: lab(s, u) }), onChange: (v) => { c.plates = { ...(c.plates || {}), [s]: v }; } }))))));
  } else if (e.cfg === "dumbbells") {
    const opts = optsFor(u, DB_OPTS_KG, DB_OPTS_LB);
    box.appendChild(field(t("Type"), chips({ small: true, options: [{ k: "fixed", n: t("Paires fixes") }, { k: "adjustable", n: t("Réglables") }], value: c.mode || "fixed", onChange: (v) => { c.mode = v; if (v === "fixed" && !(c.list || []).length) c.list = u === "lb" ? [10, 15, 20, 25].map(kgOf) : [5, 10, 15, 20]; redraw(); } })));
    if (c.mode === "adjustable") {
      const lb = u === "lb";
      const fmtU = (v) => num(v) + " " + u;
      box.appendChild(h("div", { class: "grid3" },
        field(t("De"), stepper({ value: inU(c.min || fromU(lb ? 5 : 2, u), u), min: lb ? 1 : 0.5, max: lb ? 130 : 60, step: lb ? 2.5 : 0.5, format: fmtU, label: t("Minimum"), onChange: (v) => { c.min = fromU(v, u); } })),
        field(t("À"), stepper({ value: inU(c.max || fromU(lb ? 50 : 20, u), u), min: lb ? 2.5 : 1, max: lb ? 180 : 80, step: lb ? 2.5 : 1, format: fmtU, label: t("Maximum"), onChange: (v) => { c.max = fromU(v, u); } })),
        field(t("Pas"), stepper({ value: inU(c.step || fromU(lb ? 5 : 2, u), u), min: lb ? 1 : 0.5, max: lb ? 10 : 5, step: lb ? 0.5 : 0.5, format: fmtU, label: t("Pas"), onChange: (v) => { c.step = fromU(v, u); } }))));
    } else box.appendChild(field(t("Poids disponibles (par haltère, en {u})", { u }), weightChips(u, opts, c.list, (v) => { c.list = v; })));
  } else if (e.cfg === "kettlebells") {
    box.appendChild(field(t("Poids disponibles (en {u})", { u }), weightChips(u, optsFor(u, KB_OPTS_KG, KB_OPTS_LB), c.list, (v) => { c.list = v; })));
  } else if (e.cfg === "wallballs") {
    box.appendChild(field(t("Poids disponibles (en {u})", { u }), weightChips(u, optsFor(u, WB_OPTS_KG, WB_OPTS_LB), c.list, (v) => { c.list = v; })));
  } else if (e.cfg === "bike") {
    put(box, 
      field(t("Réglage de la résistance"), chips({ small: true, options: [{ k: "niveaux", n: t("Molette à crans") }, { k: "watts", n: t("Home trainer connecté (watts)") }, { k: "libre", n: t("Sans graduation") }], value: c.type || "niveaux", onChange: (v) => { c.type = v; redraw(); } }),
        c.type === "watts" ? t("Les blocs affichent tes watts cibles d’après ta FTP.") : c.type === "libre" ? t("Les blocs affichent une résistance sur 10, à caler sur ton ressenti.") : t("Les blocs affichent le cran à utiliser sur ta molette.")),
      c.type === "niveaux" ? field(t("Nombre de crans"), stepper({ value: c.max || 16, min: 4, max: 40, label: t("Nombre de crans"), onChange: (v) => { c.max = v; } })) : null);
  }
  if (e.qty) box.appendChild(field(t("Quantité"), stepper({ value: c.qty || 1, min: 1, max: 30, label: t("Quantité"), onChange: (v) => { c.qty = v; } })));
  return box.childNodes.length ? box : null;
}

// ---------- Réglages ----------
export function viewSettings() {
  const st = A.st;
  const s = st.settings;
  const page = h("main", { class: "page settings" });
  page.appendChild(tabHead(t("Réglages")));
  const set = (k, v) => { s[k] = v; S.save(); A.applySettings(); };
  const setRender = (k, v) => { s[k] = v; S.save(); A.applySettings().then(() => A.render()); };
  page.appendChild(h("section", { class: "card form" },
    field(t("Langue"), chips({ small: true, options: [{ k: "auto", n: t("Automatique") }, ...LANGS], value: s.lang || "auto", label: t("Langue"), onChange: (v) => setRender("lang", v) }), t("Automatique : la langue du téléphone si elle est disponible, sinon l’anglais.")),
    field(t("Unités de poids"), chips({ small: true, options: [{ k: "auto", n: t("Automatique") }, { k: "kg", n: t("Kilos (kg)") }, { k: "lb", n: t("Livres (lb)") }], value: s.units || "auto", label: t("Unités de poids"), onChange: (v) => setRender("units", v) }), t("Charges, poids du corps et records. Les données restent enregistrées en kilos : changer d’unité ne perd rien.")),
    field(t("Taille du texte"), chips({ small: true, options: [{ k: "normal", n: t("Normale") }, { k: "large", n: t("Grande") }], value: s.text, onChange: (v) => set("text", v) })),
    h("div", { class: "toggle-row" }, h("label", { for: "s-sound" }, h("strong", null, t("Bips de décompte")), h("span", { class: "muted small" }, t("3, 2, 1 et signal de départ"))), toggle({ id: "s-sound", value: s.sound !== false, label: t("Bips"), onChange: (v) => set("sound", v) })),
    h("div", { class: "toggle-row" }, h("label", { for: "s-wake" }, h("strong", null, t("Écran allumé pendant la séance")), h("span", { class: "muted small" }, t("Selon la compatibilité du navigateur"))), toggle({ id: "s-wake", value: s.wake !== false, label: t("Écran allumé"), onChange: (v) => set("wake", v) }))));

  page.appendChild(h("section", { class: "card" },
    h("div", { class: "card-head" }, h("h2", null, t("Sauvegarde"))),
    h("p", { class: "muted small" }, t("Tes données restent sur cet appareil. Sur iPhone, Safari peut les effacer si l’appli n’est pas utilisée pendant plusieurs semaines : exporte une sauvegarde de temps en temps.")),
    h("div", { class: "row gap wrap" },
      h("button", { class: "btn ghost", onclick: exportSheet }, icon("download", 18), t("Exporter")),
      h("button", { class: "btn ghost", onclick: importSheet }, icon("upload", 18), t("Importer")))));

  page.appendChild(h("section", { class: "card about" },
    h("div", { class: "card-head" }, h("h2", null, t("À propos")), h("span", { class: "muted small" }, t("Version {v}", { v: S.VERSION }))),
    h("details", null, h("summary", null, t("Méthode de calcul")),
      h("ul", { class: "lines" },
        h("li", null, t("Charges : 1RM estimé par la formule d’Epley (charge × (1 + répétitions ÷ 30)), puis charge de travail calculée avec des répétitions gardées en réserve. Sans repère saisi, départ prudent selon le niveau et le poids, recalé après chaque séance.")),
        h("li", null, t("Fréquence cardiaque max : valeur saisie, sinon formule de Tanaka (208 − 0,7 × âge). Zones en pourcentage de la FC max.")),
        h("li", null, t("Watts : zones en pourcentage de la FTP saisie ; sans FTP, estimation selon niveau et poids (marquée d’un astérisque).")),
        h("li", null, t("Calories : équivalents métaboliques (MET) du Compendium of Physical Activities. Estimation indicative.")),
        h("li", null, t("Conseil du jour : repères de l’OMS (2020) pour les adultes, au moins 150 min d’activité modérée et 2 séances de renforcement par semaine.")),
        h("li", null, t("WOD : charges de référence usuelles du CrossFit, adaptées au niveau, au sexe et à tes repères.")),
        h("li", null, t("Mode prudence : 5 % de charge en moins et une répétition de plus en réserve, vélo plafonné en zone 4, WOD sans version RX et charges réduites de 15 %.")))),
    h("details", null, h("summary", null, t("Avertissement santé")),
      h("p", null, t("Vamoz propose des séances générales d’activité physique. Elles ne constituent pas un avis médical et ne remplacent pas un professionnel de santé ou un coach diplômé. Arrête l’exercice en cas de douleur, de malaise ou d’essoufflement anormal."))),
    h("details", null, h("summary", null, t("Crédits")), h("p", { class: "muted small" }, t("Police Archivo par Omnibus-Type, licence SIL Open Font License 1.1.")))));

  page.appendChild(h("button", { class: "btn ghost wide danger-txt", onclick: async () => {
    if (await confirmSheet(t("Tout effacer ?"), t("Personnes, lieux, historique et réglages sont supprimés de cet appareil. Exporte une sauvegarde avant si besoin."), t("Tout effacer"), true)) {
      A.st = S.reset(); A.applySettings().then(() => A.go("home"));
    }
  } }, icon("trash", 18), t("Réinitialiser l’application")));
  return page;
}

function exportSheet() {
  const text = S.exportJSON();
  const ta = h("textarea", { class: "json", readonly: true, rows: "8", "aria-label": t("Sauvegarde au format JSON") }, text);
  const fname = t("vamoz-sauvegarde") + "-" + new Date().toISOString().slice(0, 10) + ".json";
  const copied = () => toast(t("Copié"));
  const manual = () => { ta.select(); toast(t("Sélectionné : copie-le manuellement")); };
  sheet({
    title: t("Exporter mes données"),
    body: h("div", { class: "form" }, h("p", { class: "muted small" }, t("Copie ce texte dans une note ou enregistre-le en fichier. Il contient tout : personnes, lieux, historique.")), ta),
    actions: [
      { label: t("Copier"), kind: "ghost", onClick: () => { if (navigator.clipboard) navigator.clipboard.writeText(text).then(copied, manual); else manual(); return false; } },
      { label: t("Enregistrer le fichier"), kind: "primary", onClick: () => {
        try {
          const blob = new Blob([text], { type: "application/json" });
          const file = typeof File !== "undefined" ? new File([blob], fname, { type: "application/json" }) : null;
          if (file && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: t("Sauvegarde Vamoz") }).catch(() => {}); return; }
          const a = h("a", { href: URL.createObjectURL(blob), download: fname });
          document.body.appendChild(a); a.click(); a.remove();
        } catch (e) { toast(t("Enregistrement impossible ici : utilise Copier.")); }
      } },
    ],
  });
}

function importSheet() {
  const ta = h("textarea", { class: "json", rows: "7", placeholder: t("Colle ici le texte de ta sauvegarde"), "aria-label": t("Texte de la sauvegarde") });
  const file = h("input", { type: "file", accept: "application/json,.json,text/plain", id: "imp-file" });
  file.addEventListener("change", () => { const f = file.files && file.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { ta.value = String(r.result || ""); }; r.readAsText(f); });
  sheet({
    title: t("Importer une sauvegarde"),
    body: h("div", { class: "form" }, h("p", { class: "muted small" }, t("Remplace toutes les données actuelles de cet appareil.")), h("label", { class: "field-label", for: "imp-file" }, t("Depuis un fichier")), file, h("span", { class: "field-label" }, t("Ou en collant le texte")), ta),
    actions: [{ label: t("Annuler"), kind: "ghost" }, { label: t("Restaurer"), kind: "primary", onClick: () => {
      if (!ta.value.trim()) { toast(t("Choisis un fichier ou colle le texte.")); return false; }
      const r = S.importJSON(ta.value);
      if (!r.ok) { toast(r.msg); return false; }
      A.st = S.get(); A.applySettings().then(() => { A.go("home"); toast(r.msg); });
    } }],
  });
}
