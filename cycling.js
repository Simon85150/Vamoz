// Vamoz — module Cadence : séances de vélo d'intérieur guidées, zone par zone.
import { rng, clamp, r15, levelOf, hrMaxOf, ftpOf, autoOf, eqOn } from "./engine.js";
import { t, tx } from "./i18n.js";

// Zones d'effort. hr : % de FC max. ftp : % de FTP (modèle à 6 zones). rpe : effort perçu sur 10.
export const ZONES = [
  null,
  { n: "Z1", label: "Récupération", rpe: "1–2", talk: "Tu pourrais chanter", hr: [0.5, 0.6], ftp: [0.45, 0.55], met: 4.0 },
  { n: "Z2", label: "Endurance", rpe: "3–4", talk: "Conversation facile", hr: [0.6, 0.7], ftp: [0.56, 0.75], met: 5.8 },
  { n: "Z3", label: "Tempo", rpe: "5–6", talk: "Phrases courtes", hr: [0.7, 0.8], ftp: [0.76, 0.9], met: 6.8 },
  { n: "Z4", label: "Seuil", rpe: "7–8", talk: "Quelques mots", hr: [0.8, 0.9], ftp: [0.91, 1.05], met: 8.8 },
  { n: "Z5", label: "VO2 max", rpe: "9", talk: "Pas un mot", hr: [0.9, 0.97], ftp: [1.06, 1.2], met: 11.0 },
  { n: "Z6", label: "Sprint", rpe: "10", talk: "Tout donner", hr: [0.95, 1], ftp: [1.21, 1.5], met: 12.0 },
];

// Allure des jambes, indépendante de la résistance.
export const PACES = {
  balade: { n: "Balade", rpm: [75, 85] },
  lent: { n: "Lent", rpm: [55, 70] },
  soutenu: { n: "Soutenu", rpm: [80, 90] },
  rapide: { n: "Rapide", rpm: [95, 105] },
  sprint: { n: "Sprint", rpm: [110, 125] },
};

export const TERRAINS = [
  { k: "plaine", n: "Plaine", d: "Rythme et cardio : cadence élevée, résistance modérée" },
  { k: "collines", n: "Collines", d: "Bosses courtes : relances et changements de rythme" },
  { k: "montagne", n: "Montagne", d: "Longues montées : force, résistance lourde, danseuse" },
  { k: "criterium", n: "Critérium", d: "Sprints et relances explosives" },
  { k: "clm", n: "Contre-la-montre", d: "Efforts longs et réguliers au seuil" },
  { k: "fractionne", n: "Fractionné", d: "Intervalles de 2 à 4 min à haute intensité" },
  { k: "recup", n: "Récupération", d: "Pédalage souple pour récupérer d’une grosse séance" },
  { k: "technique", n: "Technique", d: "Éducatifs : pédalage rond, haute cadence, danseuse" },
];

const B = (t, z, pace, res, cue, pos = "assis") => ({ t: r15(t), z, pace, res, pos, cue });

// Motifs par parcours. L : niveau 1–3. Chaque motif renvoie une liste de blocs.
const MOTIFS = {
  plaine: [
    (R, L) => [B([180, 300, 420][L - 1] + R.int(0, 4) * 15, 3, "soutenu", 4, "Tempo régulier, respiration calée sur le coup de pédale"), B(R.pick([90, 120]), 2, "balade", 3, "Relâche, roule souple")],
    (R, L) => {
      const st = R.pick([45, 60]);
      const out = [B(st, 3, "soutenu", 4, "Palier 1 : installe la cadence"), B(st, 3, "rapide", 4, "Palier 2 : accélère les jambes"), B(st, 4, "rapide", 5, "Palier 3 : garde la vitesse, ajoute de la résistance")];
      if (L >= 2) out.push(B(R.pick([20, 30]), 5, "sprint", 4, "Dernier palier : vélocité maximale"));
      out.push(B(120, 2, "balade", 3, "Récupère"));
      return out;
    },
    (R, L) => {
      const n = [3, 4, 5][L - 1] + R.int(0, 1);
      const out = [];
      for (let i = 0; i < n; i++) {
        out.push(B(60, 4, "rapide", 5, "Relais : tu prends le vent, accélère"));
        out.push(B(60, 2, "soutenu", 4, "À l’abri dans la roue : souffle sans t’arrêter"));
      }
      return out;
    },
  ],
  collines: [
    (R, L) => {
      const out = [B([90, 150, 210][L - 1] + R.int(0, 2) * 15, 4, R.pick(["lent", "soutenu"]), 6, "Bosse : appuie fort, buste calme")];
      if (L >= 2) out.push(B(30, 5, "soutenu", 7, "Passe la bosse en danseuse", "danseuse"));
      out.push(B(R.pick([60, 75, 90]), 2, "rapide", 2, "Descente : jambes rapides, résistance légère"));
      return out;
    },
    (R, L) => {
      const out = [];
      const n = [2, 3, 3][L - 1];
      for (let i = 0; i < n; i++) {
        out.push(B(60, 3, "soutenu", 6, "Faux plat montant"));
        out.push(B(30, L === 1 ? 4 : 5, "lent", 7, "Raidillon en danseuse", "danseuse"));
        out.push(B(60, 2, "balade", 3, "Récupère sur le plat"));
      }
      return out;
    },
  ],
  montagne: [
    (R, L) => {
      const segs = [3, 4, 5][L - 1] + R.int(0, 1);
      const out = [];
      for (let i = 0; i < segs; i++) {
        const res = Math.min(9, 6 + Math.floor((i * 3) / segs));
        out.push(B(R.pick([90, 105, 120]), i < segs / 2 ? 3 : 4, "lent", res, i === 0 ? "Pied du col : trouve ton rythme" : "La pente se durcit, garde la cadence"));
        if (L >= 2 && i % 2 === 1) out.push(B(R.pick([30, 45]), 4, "lent", res + 1, "En danseuse, poids sur les pédales", "danseuse"));
      }
      out.push(B(L === 1 ? 45 : 60, L === 1 ? 4 : 5, "soutenu", 8, "Attaque au sommet : tout ce qu’il te reste", L === 1 ? "assis" : "danseuse"));
      out.push(B(R.pick([120, 150, 180]), 1, "balade", 2, "Descente : récupère complètement"));
      return out;
    },
  ],
  criterium: [
    (R, L) => {
      const n = [3, 5, 6][L - 1];
      const out = [];
      for (let i = 0; i < n; i++) {
        out.push(B(R.pick([15, 20, 25]), L === 1 ? 5 : 6, "sprint", L === 1 ? 4 : 6, "Sprint : tout donner", L === 3 && i % 2 ? "danseuse" : "assis"));
        out.push(B([75, 60, 45][L - 1] + R.int(0, 1) * 15, 2, "balade", 3, "Récupère, respire profondément"));
      }
      return out;
    },
    (R, L) => {
      const n = [4, 6, 8][L - 1];
      const out = [];
      for (let i = 0; i < n; i++) {
        out.push(B(20, L === 1 ? 4 : 5, "rapide", 5, "Relance au virage"));
        out.push(B(40, 3, "soutenu", 4, "Reste dans le peloton"));
      }
      out.push(B(90, 2, "balade", 3, "Souffle"));
      return out;
    },
    (R, L) => [B(60, L === 1 ? 4 : 5, "rapide", 6, "Prime : attaque pour le sprint intermédiaire"), B(120, 2, "balade", 3, "Récupère")],
  ],
  clm: [
    (R, L) => [B([240, 420, 600][L - 1] + R.int(0, 4) * 30, 4, "soutenu", L === 1 ? 5 : 6, "Allure CLM : régulier, tu dois pouvoir tenir jusqu’au bout"), B(R.pick([150, 180]), 2, "balade", 3, "Récupère avant le prochain effort")],
    (R, L) => [B([180, 300, 360][L - 1], L === 1 ? 3 : 4, "rapide", 5, "Effort long en vélocité, buste immobile"), B(150, 2, "balade", 3, "Récupère")],
  ],
  fractionne: [
    (R, L) => {
      const n = [3, 4, 5][L - 1];
      const work = [120, 180, 180][L - 1];
      const out = [];
      for (let i = 0; i < n; i++) {
        out.push(B(work, L === 1 ? 4 : 5, "rapide", 6, ["Intervalle {i}/{n} : intense mais tenable jusqu’au bout", { i: i + 1, n }]));
        out.push(B([150, 150, 120][L - 1], 1, "balade", 2, "Récupération active"));
      }
      return out;
    },
    (R, L) => {
      const out = [];
      for (const w of [60, 120, 180, 120, 60]) {
        const t = w * (L === 1 ? 0.75 : 1);
        out.push(B(t, L === 1 ? 4 : 5, "rapide", 6, t < 60 ? ["Pyramide : palier de {s} s, intense", { s: t }] : ["Pyramide : palier de {m} min, intense", { m: t / 60 }]));
        out.push(B(Math.max(60, w * 0.75), 1, "balade", 2, "Récupère"));
      }
      return out;
    },
  ],
  recup: [
    (R) => [B(R.pick([300, 360, 420]), 2, "balade", 3, "Pédalage souple, respiration par le nez"), B(30, 2, "rapide", 2, "Fais tourner les jambes sans forcer")],
    (R) => [B(R.pick([240, 300]), 1, "balade", 2, "Relâche les épaules et les mains")],
  ],
  technique: [
    (R) => [B(45, 2, "soutenu", 4, "Concentre-toi sur la jambe gauche, la droite accompagne"), B(45, 2, "soutenu", 4, "Concentre-toi sur la jambe droite"), B(60, 2, "balade", 3, "Les deux jambes, coup de pédale rond")],
    (R) => [B(30, 3, "sprint", 2, "Spin-up : accélère jusqu’à rebondir sur la selle, puis garde le contrôle"), B(60, 2, "balade", 3, "Récupère")],
    (R) => [B(120, 2, "soutenu", 4, "Pédalage rond : tire le pied vers l’arrière en bas du cycle")],
    (R) => [B(60, 3, "rapide", 3, "Haute cadence : bassin immobile sur la selle"), B(60, 2, "balade", 3, "Relâche")],
    (R, L) => [B(60, 3, "lent", 6, "Danseuse technique : bassin au-dessus de la selle, vélo stable", "danseuse"), B(60, 2, "balade", 3, "Récupère assis")],
  ],
};

function warmBlocks(sec, R) {
  const base = [
    B(120, 1, "balade", 2, "Mets-toi en route tranquillement"),
    B(120, 2, "soutenu", 3, "Monte doucement la cadence"),
    B(30, 3, "rapide", 3, "Accélération progressive"),
    B(60, 2, "balade", 3, "Relâche un peu, respire"),
    B(60, 3, "soutenu", 4, "Monte en température"),
    B(30, 4, "rapide", 4, "Petite ouverture : prépare le cœur à l’effort"),
    B(60, 2, "balade", 3, "Prêt pour la suite"),
  ];
  const out = [];
  let left = sec;
  for (const b of base) {
    if (left <= 0) break;
    const t = Math.min(b.t, left);
    if (t >= 15) out.push({ ...b, t: r15(t) });
    left -= t;
  }
  return out;
}

function coolBlocks(sec) {
  const a = r15(Math.max(15, Math.round(sec * 0.6)));
  const out = [B(a, 2, "balade", 2, "Retour au calme : baisse progressivement")];
  if (sec - a >= 15) out.push(B(sec - a, 1, "balade", 1, "Pédale tout doux, respire profondément"));
  return out;
}

export function genCycling({ members, place, params, seed }) {
  const R = rng(seed);
  const terrain = params.terrain || "plaine";
  const readiness = params.readiness || "normal";
  const D = clamp(Math.round(params.duration || 45), 15, 120);
  const L = Math.min(...members.map(levelOf));
  const lead = members[0];
  const total = D * 60;
  const wu = terrain === "recup" ? Math.min(300, Math.round(total * 0.15 / 15) * 15) : D <= 20 ? 240 : D <= 40 ? 360 : 480;
  const cd = D <= 20 ? 120 : D <= 40 ? 180 : 300;
  const main = total - wu - cd;
  const resOffset = clamp(Math.round((autoOf(lead, "velo") - 1) * 10), -2, 2) + (readiness === "bas" ? -1 : readiness === "haut" ? 1 : 0);
  const workScale = readiness === "bas" ? 0.85 : 1;

  const motifs = MOTIFS[terrain] || MOTIFS.plaine;
  const blocks = [];
  let left = main;
  let last = -1;
  let guard = 0;
  while (left >= 90 && guard++ < 80) {
    let idx = R.int(0, motifs.length - 1);
    if (motifs.length > 1 && idx === last) idx = (idx + 1) % motifs.length;
    let m = motifs[idx](R, L).map((b) => ({ ...b, t: b.z >= 4 ? r15(b.t * workScale) : b.t }));
    let len = m.reduce((s, b) => s + b.t, 0);
    if (len > left) {
      // On essaie de compresser le motif s'il dépasse un peu.
      const k = left / len;
      if (k >= 0.6) {
        m = m.map((b) => ({ ...b, t: r15(b.t * k) }));
        len = m.reduce((s, b) => s + b.t, 0);
      }
      if (len > left) {
        const alt = motifs.map((f, i) => i).filter((i) => i !== idx);
        let placed = false;
        for (const j of R.shuffle(alt)) {
          const m2 = motifs[j](R, L);
          const l2 = m2.reduce((s, b) => s + b.t, 0);
          if (l2 <= left) { m = m2; len = l2; idx = j; placed = true; break; }
        }
        if (!placed) break;
      }
    }
    blocks.push(...m);
    left -= len;
    last = idx;
  }
  if (left > 0) {
    // Complément : rallonge de la dernière récup si c'est court, sinon blocs d'endurance alternés (≤ 4 min).
    const lastB = blocks[blocks.length - 1];
    if (lastB && lastB.z <= 2 && left < 90) lastB.t += left;
    else {
      let k = 0;
      while (left >= 15) {
        const t = Math.min(left, 240);
        const tempo = k % 2 === 1 && terrain !== "recup" && t >= 60;
        blocks.push(tempo ? B(t, 3, "soutenu", 5, "Tempo : un cran plus dur, respiration régulière") : B(t, 2, "soutenu", 4, "Roule à allure d’endurance, souffle régulier"));
        left -= blocks[blocks.length - 1].t;
        k++;
      }
    }
  }

  const all = [
    ...warmBlocks(wu, R).map((b) => ({ ...b, ph: "warm" })),
    ...blocks.map((b) => ({ ...b, ph: "main" })),
    ...coolBlocks(cd).map((b) => ({ ...b, ph: "cool" })),
  ];
  // Ajustements finaux : résistance (forme du jour, ressenti) et durée totale exacte.
  // Mode prudence (au moins une personne) : intensité plafonnée en zone 4, pas de sprint, résistance limitée.
  const caution = members.some((p) => p.caution);
  for (const b of all) {
    b.res = clamp(b.res + (b.ph === "main" ? resOffset : 0), 1, caution ? 7 : 10);
    if (L === 1 && b.z === 6) b.z = 5;
    if (caution && b.z > 4) {
      b.z = 4;
      b.cue = "Effort soutenu mais contrôlé : mode prudence, pas de sprint";
    }
    if (caution && b.pace === "sprint") b.pace = "rapide";
  }
  let diff = total - all.reduce((s, b) => s + b.t, 0);
  // Ajustement à la seconde près sur des blocs de récupération (puis n'importe lequel), par pas de 15 s.
  for (let guard = 0; diff !== 0 && guard < 400; guard++) {
    const step = diff > 0 ? 15 : -15;
    const pool = all.filter((b) => b.ph === "main" && (step > 0 ? b.t < 600 : b.t > 30));
    const easy = pool.filter((b) => b.z <= 2);
    const tgt = (easy.length ? easy : pool.length ? pool : all)[guard % Math.max(1, (easy.length ? easy : pool.length ? pool : all).length)];
    tgt.t += step;
    diff -= step;
  }
  const tName = TERRAINS.find((x) => x.k === terrain).n;
  return {
    module: "velo", seed, params: { ...params, duration: D }, title: "Vélo · " + tName,
    members: members.map((p) => p.id), placeId: place.id, est: all.reduce((s, b) => s + b.t, 0),
    blocks: all, caution,
  };
}

// Repères personnels pour un bloc : FC cible, watts, cran de résistance du vélo du lieu.
export function blockTargets(block, p, place) {
  const z = ZONES[block.z];
  const out = {};
  const hm = hrMaxOf(p);
  if (hm) out.hr = Math.round(hm.v * z.hr[0]) + "–" + Math.round(hm.v * z.hr[1]) + " bpm";
  const bike = place && place.eq && place.eq.bike;
  if (bike && bike.on && bike.type === "watts") {
    const f = ftpOf(p);
    out.w = Math.round((f.v * z.ftp[0]) / 5) * 5 + "–" + Math.round((f.v * z.ftp[1]) / 5) * 5 + " W" + (f.est ? "*" : "");
  }
  return out;
}

export function resLabel(res, place) {
  const bike = place && place.eq && place.eq.bike;
  if (bike && bike.on && bike.type === "niveaux" && bike.max > 1) {
    const lvl = clamp(Math.round((res / 10) * bike.max), 1, bike.max);
    return { big: String(lvl), small: t("cran sur {max}", { max: bike.max }), cran: true, max: bike.max };
  }
  return { big: String(res), small: t("résistance /10"), cran: false, max: 10 };
}
// Texte court : « cran 8/20 » ou « résistance 6/10 ».
export function resShort(res, place) {
  const r = resLabel(res, place);
  return r.cran ? t("cran {v}/{max}", { v: r.big, max: r.max }) : t("résistance {v}/10", { v: r.big });
}
export const cueText = (b) => tx(b.cue);
export const terrainName = (k) => t((TERRAINS.find((x) => x.k === k) || TERRAINS[0]).n);

export function zoneMinutes(plan) {
  const m = [0, 0, 0, 0, 0, 0, 0];
  for (const b of plan.blocks) m[b.z] += b.t / 60;
  return m;
}

export function veloMet(plan) {
  const mins = zoneMinutes(plan);
  const tot = mins.reduce((s, x) => s + x, 0) || 1;
  return mins.reduce((s, x, z) => s + (z ? ZONES[z].met * x : 0), 0) / tot;
}

export const hasBike = (place) => eqOn(place, "bike") || eqOn(place, "airbike");
