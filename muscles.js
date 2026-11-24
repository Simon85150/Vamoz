// Vamoz — carte des muscles (face et dos). Dessin schématique : chaque groupe musculaire est une zone colorée
// selon son rôle dans l'exercice (principal, secondaire). Les zones sont dessinées pour le côté gauche de l'écran
// puis reproduites en miroir.
import { t } from "./i18n.js";

// Groupes affichés. n : nom affiché (clé de traduction).
export const MUSCLES = {
  pec: { n: "Pectoraux" },
  dela: { n: "Avant des épaules" },
  dell: { n: "Côté des épaules" },
  delp: { n: "Arrière des épaules" },
  bic: { n: "Biceps" },
  tri: { n: "Triceps" },
  fore: { n: "Avant-bras" },
  abs: { n: "Abdominaux" },
  obl: { n: "Obliques" },
  trap: { n: "Trapèzes" },
  ubk: { n: "Haut du dos" },
  lat: { n: "Grand dorsal" },
  lbk: { n: "Lombaires" },
  hipf: { n: "Fléchisseurs de hanche" },
  glu: { n: "Fessiers" },
  quad: { n: "Quadriceps" },
  ham: { n: "Ischio-jambiers" },
  add: { n: "Adducteurs" },
  calf: { n: "Mollets" },
};

// Zones de la vue de face (moitié gauche, repère 100 × 200).
const FRONT = {
  trap: "M44.6,22.5 C43.6,27.4 40.2,29.6 34.5,31 L44.4,31.2 Z",
  dell: "M31.8,32.2 C25.2,32.6 20.6,37.4 19.8,45 C19.6,48.8 20.3,52 21.6,54.4 C22.3,47.6 24.4,40.6 31.8,32.2 Z",
  dela: "M33.6,32.4 C26.6,39.2 23.6,46.4 22.8,54.8 C26.6,53.4 29.8,49.6 31.2,45 C31.6,41.2 32.6,36.4 33.6,32.4 Z",
  pec: "M48.6,33 L35.4,32.8 C33.6,37.2 32.2,42.4 32.6,48.6 C35.8,54.2 42.2,55.8 48.6,53.8 Z",
  bic: "M23,56.2 C20.4,61 19.4,66.6 19.8,72.6 C22,74.6 25,74.2 26.4,71.6 C27.6,66.4 28.2,61.2 27.6,54.6 C26.2,55.6 24.6,56.2 23,56.2 Z",
  fore: "M19.6,76 C16.8,82.4 15,89.6 14.6,97.4 L18.8,98.4 C21,91.4 23.8,84.2 26,77 C24.2,77.6 21.6,77.4 19.6,76 Z",
  obl: "M33,55.4 C32.4,64.6 33.2,75.8 35.6,86.4 L40.2,91.6 C39.2,80.2 39,68 39.8,57.6 C37.4,57.2 35.2,56.6 33,55.4 Z",
  abs: "M48.6,57 L41.6,57.8 C40.8,68.6 40.8,80.6 42,92.4 C44.4,95.6 46.6,97.6 48.6,98.4 Z",
  hipf: "M36.4,94.4 C39.4,98.6 42.8,101.6 46.8,103.4 L45.8,106.6 C41.6,105.2 38.2,102.6 35.8,98.8 Z",
  quad: "M35.4,101.6 C37.8,104.8 41,107.4 44.8,108.8 C45.4,120.4 44.6,134.2 42.4,143.4 C37.6,145 33.6,141.8 32,134.8 C31,120 32.2,109.2 35.4,101.6 Z",
  add: "M47,108.4 C45.8,116.4 45.6,125.6 46.2,134.6 L48.4,130.4 C48.8,122.4 48.8,114.6 48.6,107.2 Z",
  calf: "M34,155.4 C31.8,163.8 32,174.4 34.6,183.6 L38.6,184 C40.8,176 41.2,165.4 39.8,154.6 C37.8,155.8 35.8,156 34,155.4 Z",
};
// Zones de la vue de dos (moitié gauche).
const BACK = {
  trap: "M48.6,22.6 L45,23.4 C43.4,28.4 39.6,31 33.6,32.4 C39.4,35.4 44.6,41.4 48.6,49.8 Z",
  delp: "M32.2,33.2 C25.4,33.6 20.8,38.6 20.2,46 C20.2,49.6 21,52.6 22.4,54.8 C24.6,46.4 28,39.6 32.2,33.2 Z",
  ubk: "M48.6,52.6 C44.6,45.2 39.8,39.4 34.4,36 C33,40.4 33.2,45.4 35,49.8 C39.4,52.4 44,54.8 48.6,58.4 Z",
  lat: "M34.2,52.2 C32,56.6 31.6,62.4 32.8,69.4 C35.6,78.8 40.6,85.4 45.6,88.6 C44.6,80.8 44.4,72.4 45.2,63.6 C41.6,60.2 38,56.4 34.2,52.2 Z",
  lbk: "M48.6,61.6 L47,63 C46,71.6 46,80.6 47.2,89.6 L48.6,91.4 Z",
  tri: "M23.8,56.6 C21.2,61.4 20,66.8 20.4,72.8 C22.6,74.6 25.6,74.4 27,71.6 C28.2,66 28.6,60.4 28.2,53.6 C27,55.4 25.6,56.4 23.8,56.6 Z",
  fore: "M19.6,76 C16.8,82.4 15,89.6 14.6,97.4 L18.8,98.4 C21,91.4 23.8,84.2 26,77 C24.2,77.6 21.6,77.4 19.6,76 Z",
  obl: "M32.2,72.6 C32.6,79.6 34,86 36.4,91.4 C39.6,91.4 42.4,90.6 44.4,89.4 C39.8,85.4 35.6,79.8 32.2,72.6 Z",
  glu: "M48.6,94.2 C42.4,93.2 37.6,95.6 35.8,101.6 C34.6,107.8 36.6,114 41.2,117.4 C44,118.4 46.6,118.2 48.6,117.2 Z",
  ham: "M36,120.4 C33.8,128.4 33.6,137.6 35.4,146 C37.6,148.4 40.4,148.6 42.6,146.6 C44.2,138.4 44.8,129.4 44.2,121.4 C41.4,122.2 38.6,121.8 36,120.4 Z",
  add: "M46.4,121.8 C45.6,128.6 45.6,135.8 46.4,142.6 L48.4,138.2 C48.8,132.4 48.8,126.4 48.6,120.6 Z",
  calf: "M34.6,154 C32.4,160.4 32.6,168.6 35,175.8 C36.8,178 39,178.2 40.8,176.4 C42.4,169.6 42.4,161.4 40.8,153.6 C38.8,154.6 36.6,154.8 34.6,154 Z",
};
// Silhouette (moitié gauche) : tête, cou, mains, genoux, pieds et contour, sous les muscles.
const BODY = "M50,2.6 C45,2.6 41.6,6.8 41.6,12.6 C41.6,17.4 43.2,20.6 45.4,22.4 C44.6,27.4 40.6,30 33.4,31.4 C25.4,32.2 19.6,37.6 19.2,45.6 C19,49.8 19.6,53 20.2,56 C18.8,61.6 18.6,67.6 19.4,74 C16,81 13.8,89.4 13.6,98.2 C12.6,101.6 12.6,106 14.4,109.2 C16.4,111.2 19,110.6 19.6,107.6 C20.2,104.6 19.8,101.4 19.4,99 C22,91.6 25.4,83.8 27.6,75.4 C29.2,68.8 29.6,62.2 29.8,56.6 C31.2,62 31.4,68.4 32.2,74 C33,80.6 34.2,86.6 34.8,92 C32,101.6 30.4,114.6 31.2,130 C31.6,138.6 32.6,145 33.2,150.2 C31.2,158.6 30.8,169.2 33.2,180.4 C33.6,184 33.4,187.4 32.8,190.2 C31.6,193.6 33.8,195.6 37.4,195.4 L44,195.2 C45.6,194.8 45.6,193 44.4,191 C42.6,188 41.6,184.4 41.2,180.6 C43.4,170.4 43.4,160.8 41.8,152.6 C43.4,146.6 45.6,138.4 47,128.4 C47.6,121.6 48.4,113 50,106.6 Z";

const isFront = new Set(["trap", "dell", "dela", "pec", "bic", "fore", "obl", "abs", "hipf", "quad", "add", "calf"]);
const isBack = new Set(["trap", "delp", "ubk", "lat", "lbk", "tri", "fore", "obl", "glu", "ham", "add", "calf"]);

function half(shapes, role) {
  return Object.entries(shapes).map(([k, d]) => `<path class="m ${role(k)}" d="${d}"/>`).join("");
}
// Séparations des abdominaux (vue de face).
const ABS_SEG = `<path class="seg" d="M41.4,68.2 H48.6 M41.4,79.6 H48.6"/>`;
function figure(shapes, role, dx, label) {
  const inner = `<path class="body" d="${BODY}"/>${half(shapes, role)}${shapes === FRONT ? ABS_SEG : ""}`;
  return `<g transform="translate(${dx},0)"><title>${label}</title>${inner}<g transform="translate(100,0) scale(-1,1)">${inner}</g></g>`;
}

// mp : muscles principaux, ms : secondaires. Renvoie un élément <figure> avec la légende.
export function muscleMap(mp = [], ms = [], opts = {}) {
  const P = new Set(mp), S = new Set(ms);
  const role = (k) => (P.has(k) ? "p" : S.has(k) ? "s" : "o");
  const wrap = document.createElement("figure");
  wrap.className = "mmap" + (opts.compact ? " compact" : "");
  const names = (list) => list.filter((k) => MUSCLES[k]).map((k) => t(MUSCLES[k].n)).join(", ");
  const aria = t("Muscles principaux : {p}", { p: names(mp) || "—" }) + (ms.length ? ". " + t("Secondaires : {s}", { s: names(ms) }) : "");
  wrap.innerHTML = `<svg viewBox="0 0 210 200" role="img" aria-label="${aria.replace(/"/g, "&quot;")}">`
    + figure(FRONT, role, 0, t("Face"))
    + figure(BACK, role, 110, t("Dos"))
    + `</svg>`;
  const leg = document.createElement("figcaption");
  const row = (cls, label, list) => list.length ? `<span class="mm-leg"><i class="${cls}"></i><b>${label}</b> ${names(list)}</span>` : "";
  leg.innerHTML = row("p", t("Principaux"), mp) + row("s", t("Secondaires"), ms);
  wrap.appendChild(leg);
  return wrap;
}

// Vérifie qu'un muscle est bien dessiné sur au moins une des deux vues (utilisé par les tests).
export const drawn = (k) => isFront.has(k) || isBack.has(k) || k === "dell" || k === "delp";
