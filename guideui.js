// Vamoz — fiche exercice : démonstration animée, consignes clés, carte des muscles, description complète.
import { h, sheet, icon } from "./ui.js";
import { t } from "./i18n.js";
import { guideFor, guideKeyForName, animKeyFor } from "./guide.js";
import { muscleMap } from "./muscles.js";
import { demo } from "./anim.js";

export { guideKeyForName };

// key : identifiant d'exercice ou clé de fiche. opts.desc : texte détaillé (affiché replié), opts.anim : false pour masquer la démonstration.
export function guideBlock(key, opts = {}) {
  const g = guideFor(key);
  const box = h("div", { class: "guide" });
  if (!g) {
    if (opts.desc) box.appendChild(h("p", null, t(opts.desc)));
    return box;
  }
  const ak = opts.anim === false ? null : animKeyFor(key);
  if (ak) box.appendChild(demo(ak));
  box.appendChild(h("section", null, h("h4", null, t("Consignes clés")), h("ol", { class: "cues" }, g.k.map((c) => h("li", null, t(c))))));
  if (g.mp.length || g.ms.length) box.appendChild(h("section", null, h("h4", null, t("Muscles travaillés")), muscleMap(g.mp, g.ms)));
  if (opts.desc) box.appendChild(h("details", { class: "small guide-more" }, h("summary", null, t("Description complète")), h("p", null, t(opts.desc))));
  return box;
}

export function openGuide(title, key, desc) {
  sheet({ title, body: guideBlock(key, { desc }) });
}

// Nom d'exercice cliquable (WOD, échauffement) : ouvre la fiche s'il y en a une.
export function guideName(label, frName, cls = "") {
  const key = guideKeyForName(frName);
  if (!key || !guideFor(key)) return h("span", { class: cls }, label);
  return h("button", { type: "button", class: "guide-link " + cls, "aria-label": t("Voir le geste : {ex}", { ex: label }), onclick: (e) => { e.stopPropagation(); openGuide(label, key); } }, label, icon("info", 15, "guide-ic"));
}

// Petite démonstration pour l'élément en cours (échauffement guidé) ; null si aucune animation.
export function miniDemo(frName) {
  const key = guideKeyForName(frName);
  const ak = key && animKeyFor(key);
  if (!ak) return null;
  const d = demo(ak);
  d.classList.add("mini");
  return d;
}
