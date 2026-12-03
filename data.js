// Vamoz — données de référence : équipements, exercices de force, mouvements WOD, benchmarks, mobilité.
// Les ratios entre mouvements (ref) sont des estimations de départ : l'appli les recale avec les séries réellement enregistrées.

export const JOINTS = [
  { k: "epaule", n: "Épaule" },
  { k: "coude", n: "Coude" },
  { k: "poignet", n: "Poignet" },
  { k: "dos", n: "Bas du dos" },
  { k: "hanche", n: "Hanche" },
  { k: "genou", n: "Genou" },
  { k: "cheville", n: "Cheville" },
];

export const LIFTS = [
  { k: "squat", n: "Squat arrière" },
  { k: "deadlift", n: "Soulevé de terre" },
  { k: "bench", n: "Développé couché" },
  { k: "ohp", n: "Développé militaire" },
  { k: "row", n: "Rowing barre" },
];

export const GOALS = [
  { k: "forme", n: "Forme et santé", d: "Bouger régulièrement, se sentir bien" },
  { k: "force", n: "Force", d: "Soulever plus lourd" },
  { k: "masse", n: "Prise de muscle", d: "Gagner du volume musculaire" },
  { k: "endurance", n: "Endurance", d: "Tenir l’effort plus longtemps" },
  { k: "perte", n: "Perte de poids", d: "Dépenser plus, garder le muscle" },
];

export const LEVELS = [
  { k: 1, n: "Débutant", d: "Moins de 6 mois de pratique régulière" },
  { k: 2, n: "Intermédiaire", d: "6 mois à 2 ans, technique acquise" },
  { k: 3, n: "Confirmé", d: "Plus de 2 ans, charges lourdes maîtrisées" },
];

// g : groupe d'affichage. qty : quantité réglable (utile en groupe). cfg : réglages détaillés.
export const EQUIP = [
  { k: "bb", n: "Barre olympique et disques", g: "Charges libres", cfg: "barbell" },
  { k: "db", n: "Haltères", g: "Charges libres", cfg: "dumbbells" },
  { k: "kb", n: "Kettlebells", g: "Charges libres", cfg: "kettlebells" },
  { k: "wallball", n: "Wall ball (médecine-ball)", g: "Charges libres", cfg: "wallballs" },
  { k: "slamball", n: "Slam ball", g: "Charges libres" },
  { k: "rack", n: "Rack ou cage à squat", g: "Supports" },
  { k: "bench", n: "Banc plat", g: "Supports" },
  { k: "bench_inc", n: "Banc inclinable", g: "Supports" },
  { k: "pullup", n: "Barre de traction", g: "Supports" },
  { k: "rings", n: "Anneaux de gym", g: "Supports" },
  { k: "dip", n: "Barres parallèles (dips)", g: "Supports" },
  { k: "box", n: "Box ou plateforme stable", g: "Supports" },
  { k: "chair", n: "Chaise ou marche solide", g: "Supports" },
  { k: "ghd", n: "GHD", g: "Supports" },
  { k: "cable", n: "Poulie / vis-à-vis", g: "Machines" },
  { k: "machines", n: "Machines guidées (presse, tirage…)", g: "Machines" },
  { k: "band", n: "Élastiques de résistance", g: "Petit matériel" },
  { k: "trx", n: "Sangles de suspension", g: "Petit matériel" },
  { k: "rope", n: "Corde à sauter", g: "Petit matériel" },
  { k: "rower", n: "Rameur", g: "Cardio", qty: true },
  { k: "skierg", n: "SkiErg", g: "Cardio", qty: true },
  { k: "airbike", n: "Air bike", g: "Cardio", qty: true },
  { k: "bike", n: "Vélo d’appartement / home trainer", g: "Cardio", qty: true, cfg: "bike" },
  { k: "treadmill", n: "Tapis de course", g: "Cardio", qty: true },
  { k: "run", n: "Espace pour courir dehors", g: "Cardio" },
];

export const PLATE_SIZES = [25, 20, 15, 10, 5, 2.5, 1.25];
// Matériel en livres (États-Unis) : valeurs en lb, converties en kilos à l'enregistrement.
export const PLATE_SIZES_LB = [55, 45, 35, 25, 15, 10, 5, 2.5];
export const BAR_KG = [10, 15, 20];
export const BAR_LB = [15, 35, 45];
export const DB_OPTS_KG = [1, 2, 3, 4, 5, 6, 7, 7.5, 8, 9, 10, 12, 12.5, 14, 15, 16, 17.5, 18, 20, 22, 22.5, 24, 25, 26, 27.5, 28, 30, 32, 34, 35, 36, 38, 40, 42, 44, 45, 46, 48, 50];
export const DB_OPTS_LB = [2, 3, 5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100];
export const KB_OPTS_KG = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48];
export const KB_OPTS_LB = [10, 15, 20, 25, 30, 35, 40, 45, 53, 62, 70, 80, 88, 97, 106];
export const WB_OPTS_KG = [3, 4, 5, 6, 7, 8, 9, 10, 12];
export const WB_OPTS_LB = [6, 8, 10, 12, 14, 16, 20, 25, 30];

const plates = (o) => Object.fromEntries(PLATE_SIZES.map((s) => [s, o[s] || 0]));
const range = (a, b, s) => { const r = []; for (let x = a; x <= b + 1e-9; x += s) r.push(Math.round(x * 100) / 100); return r; };

// Variantes en livres des modèles équipés (valeurs en lb).
const platesLb = (o) => Object.fromEntries(PLATE_SIZES_LB.map((s) => [s, o[s] || 0]));
export const PRESETS_LB = {
  maison_equipee: { db: { mode: "adjustable", min: 5, max: 50, step: 5, list: [] }, kb: { list: [25, 35] } },
  salle: {
    bb: { bar: 45, plates: platesLb({ 45: 3, 35: 1, 25: 2, 10: 2, 5: 2, 2.5: 2 }) },
    db: { mode: "fixed", list: [3, 5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100], min: 5, max: 100, step: 5 },
    kb: { list: [15, 20, 25, 35, 45, 53, 62, 70] },
    wallball: { list: [10, 14, 20] },
  },
};

// Modèles de lieux proposés à la création.
export const PLACE_PRESETS = [
  {
    k: "maison_vide", n: "Maison, sans matériel", kind: "maison",
    eq: { chair: { on: true } },
  },
  {
    k: "maison_equipee", n: "Maison équipée", kind: "maison",
    eq: {
      db: { on: true, mode: "adjustable", min: 2, max: 24, step: 2, list: [] },
      kb: { on: true, list: [12, 16] },
      bench: { on: true }, band: { on: true }, pullup: { on: true }, rope: { on: true }, chair: { on: true },
      bike: { on: true, qty: 1, type: "niveaux", max: 16 },
    },
  },
  {
    // Salle de sport (y compris box de CrossFit) : tout le matériel est listé. Le matériel courant est coché,
    // le matériel plus spécifique (rameur, SkiErg, air bike, anneaux, GHD, wall ball…) est prêt à cocher s'il existe.
    k: "salle", n: "Salle de sport", kind: "salle",
    eq: {
      bb: { on: true, bar: 20, count: 4, plates: plates({ 25: 2, 20: 2, 15: 2, 10: 2, 5: 2, 2.5: 2, 1.25: 2 }) },
      db: { on: true, mode: "fixed", list: range(2, 10, 1).concat(range(12, 50, 2)), min: 2, max: 50, step: 2 },
      kb: { on: true, list: [8, 12, 16, 20, 24, 28, 32] },
      wallball: { on: false, list: [4, 6, 9] }, slamball: { on: false },
      rack: { on: true }, bench: { on: true }, bench_inc: { on: true }, pullup: { on: true }, dip: { on: true },
      box: { on: true }, cable: { on: true }, machines: { on: true }, band: { on: true }, rope: { on: true },
      rings: { on: false }, ghd: { on: false }, trx: { on: false }, run: { on: false },
      bike: { on: true, qty: 4, type: "niveaux", max: 20 }, treadmill: { on: true, qty: 4 },
      rower: { on: false, qty: 2 }, skierg: { on: false, qty: 2 }, airbike: { on: false, qty: 2 },
    },
  },
  {
    k: "dehors", n: "Dehors / en voyage", kind: "dehors",
    eq: { run: { on: true }, band: { on: true } },
  },
];

// Exercices de force.
// p : schéma moteur. lt : type de charge (bb barre, db paire d'haltères, db1 un haltère, kb paire, kb1 une kettlebell,
// bw poids du corps, band élastique, cable, mach machine). eq : alternatives d'équipement requis.
// lvl : niveau minimal. j : articulations sollicitées. ref : [mouvement de référence, ratio de 1RM] (par main pour db/kb).
// fam / mult : famille poids du corps et multiplicateur de répétitions par rapport à la variante de référence.
// u : unité (reps, sec, m). uni : unilatéral (chaque côté).
export const EXERCISES = [
  // Squat
  { id: "back_squat", n: "Squat arrière à la barre", p: "squat", lt: "bb", eq: [["bb", "rack"]], lvl: 2, j: ["genou", "dos", "hanche"], ref: ["squat", 1], m: "Quadriceps, fessiers",
    c: "Barre posée sur les trapèzes, pieds largeur d’épaules. Descends en poussant les hanches en arrière jusqu’à passer l’horizontale, dos neutre, genoux dans l’axe des pieds. Remonte en poussant le sol." },
  { id: "front_squat", n: "Squat avant à la barre", p: "squat", lt: "bb", eq: [["bb", "rack"]], lvl: 2, j: ["genou", "poignet", "dos"], ref: ["squat", 0.8], m: "Quadriceps, gainage",
    c: "Barre sur l’avant des épaules, coudes hauts. Garde le buste vertical, descends entre les talons et remonte en gardant les coudes hauts." },
  { id: "goblet_db", n: "Goblet squat à l’haltère", p: "squat", lt: "db1", eq: [["db"]], lvl: 1, j: ["genou"], ref: ["squat", 0.3], m: "Quadriceps, fessiers",
    c: "Haltère tenu à la verticale contre la poitrine. Descends entre les genoux, coudes à l’intérieur des cuisses, buste fier. Remonte sans décoller les talons." },
  { id: "goblet_kb", n: "Goblet squat à la kettlebell", p: "squat", lt: "kb1", eq: [["kb"]], lvl: 1, j: ["genou"], ref: ["squat", 0.3], m: "Quadriceps, fessiers",
    c: "Kettlebell tenue par les cornes contre la poitrine. Descends profond, genoux vers l’extérieur, puis remonte en expirant." },
  { id: "db_squat", n: "Squat aux haltères", p: "squat", lt: "db", eq: [["db"]], lvl: 1, j: ["genou"], ref: ["squat", 0.22], m: "Quadriceps, fessiers",
    c: "Un haltère dans chaque main, bras tendus le long du corps. Descends hanches en arrière, buste incliné mais dos plat, puis remonte." },
  { id: "kb_front_squat", n: "Squat avant double kettlebell", p: "squat", lt: "kb", eq: [["kb"]], lvl: 2, j: ["genou", "poignet"], ref: ["squat", 0.2], m: "Quadriceps, gainage",
    c: "Deux kettlebells en position rack contre les épaules. Gaine fort, descends sous l’horizontale et remonte sans t’effondrer vers l’avant." },
  { id: "leg_press", n: "Presse à cuisses", p: "squat", lt: "mach", eq: [["machines"]], lvl: 1, j: ["genou"], ref: ["squat", 1.5], m: "Quadriceps, fessiers",
    c: "Pieds à plat au milieu du plateau. Descends jusqu’à ce que le bas du dos reste collé au dossier, puis pousse sans verrouiller les genoux." },
  { id: "air_squat", n: "Squat au poids du corps", p: "squat", lt: "bw", eq: [[]], lvl: 1, j: ["genou"], fam: "squat_bw", mult: 1, m: "Quadriceps, fessiers",
    c: "Pieds largeur d’épaules, bras devant. Descends sous l’horizontale en gardant les talons au sol, remonte en serrant les fessiers." },
  { id: "tempo_squat", n: "Squat tempo (descente en 4 s)", p: "squat", lt: "bw", eq: [[]], lvl: 1, j: ["genou"], fam: "squat_bw", mult: 0.6, m: "Quadriceps, fessiers",
    c: "Descends en comptant 4 secondes, marque 1 seconde en bas, remonte normalement. Le contrôle compte plus que la vitesse." },
  { id: "jump_squat", n: "Squat sauté", p: "squat", lt: "bw", eq: [[]], lvl: 2, j: ["genou", "cheville"], fam: "squat_bw", mult: 0.5, m: "Quadriceps, explosivité",
    c: "Descends à mi-hauteur puis saute le plus haut possible. Réception souple sur l’avant des pieds, genoux dans l’axe." },
  { id: "wall_sit", n: "Chaise contre le mur", p: "squat", lt: "bw", eq: [[]], lvl: 1, j: ["genou"], u: "sec", m: "Quadriceps",
    c: "Dos collé au mur, cuisses à l’horizontale, genoux au-dessus des chevilles. Respire calmement et tiens la position." },

  // Fentes (unilatéral, dominante genou)
  { id: "split_squat_bw", n: "Fente statique au poids du corps", p: "lunge", lt: "bw", eq: [[]], lvl: 1, j: ["genou"], uni: true, fam: "lunge_bw", mult: 1.2, m: "Quadriceps, fessiers",
    c: "Un grand pas en avant, descends le genou arrière vers le sol en gardant le buste droit. Fais toutes les répétitions d’un côté puis change." },
  { id: "reverse_lunge_bw", n: "Fente arrière alternée", p: "lunge", lt: "bw", eq: [[]], lvl: 1, j: ["genou"], uni: true, fam: "lunge_bw", mult: 1, m: "Quadriceps, fessiers",
    c: "Recule une jambe et descends jusqu’à frôler le sol du genou. Reviens en poussant sur le talon avant." },
  { id: "bulgarian_bw", n: "Squat bulgare au poids du corps", p: "lunge", lt: "bw", eq: [["chair"], ["bench"], ["box"]], lvl: 1, j: ["genou"], uni: true, fam: "lunge_bw", mult: 0.7, m: "Quadriceps, fessiers",
    c: "Pied arrière posé sur un support à hauteur de genou. Descends verticalement sur la jambe avant, genou dans l’axe du pied." },
  { id: "bulgarian_db", n: "Squat bulgare aux haltères", p: "lunge", lt: "db", eq: [["db", "bench"], ["db", "chair"], ["db", "box"]], lvl: 2, j: ["genou"], uni: true, ref: ["squat", 0.15], m: "Quadriceps, fessiers",
    c: "Un haltère dans chaque main, pied arrière surélevé. Descends en contrôle, buste légèrement penché, et remonte en poussant dans le talon avant." },
  { id: "walking_lunge_db", n: "Fentes marchées aux haltères", p: "lunge", lt: "db", eq: [["db"]], lvl: 1, j: ["genou"], uni: true, ref: ["squat", 0.17], m: "Quadriceps, fessiers",
    c: "Avance en fentes alternées, genou arrière près du sol à chaque pas. Garde le buste droit et les épaules basses." },
  { id: "reverse_lunge_kb", n: "Fente arrière aux kettlebells", p: "lunge", lt: "kb", eq: [["kb"]], lvl: 1, j: ["genou"], uni: true, ref: ["squat", 0.15], m: "Quadriceps, fessiers",
    c: "Une kettlebell dans chaque main. Recule une jambe, descends en contrôle, reviens et alterne." },
  { id: "step_up_db", n: "Montée sur box aux haltères", p: "lunge", lt: "db", eq: [["db", "box"], ["db", "bench"], ["db", "chair"]], lvl: 1, j: ["genou"], uni: true, ref: ["squat", 0.14], m: "Quadriceps, fessiers",
    c: "Pose tout le pied sur le support et monte en poussant avec la jambe du haut, sans t’aider de celle du bas. Redescends lentement." },
  { id: "bb_reverse_lunge", n: "Fente arrière à la barre", p: "lunge", lt: "bb", eq: [["bb", "rack"]], lvl: 3, j: ["genou", "dos"], uni: true, ref: ["squat", 0.45], m: "Quadriceps, fessiers",
    c: "Barre sur les trapèzes, recule une jambe et descends genou près du sol. Gaine fort pour garder l’équilibre." },

  // Charnière de hanche
  { id: "deadlift", n: "Soulevé de terre", p: "hinge", lt: "bb", eq: [["bb"]], lvl: 2, j: ["dos", "hanche"], ref: ["deadlift", 1], m: "Ischios, fessiers, dos",
    c: "Barre au-dessus du milieu des pieds. Hanches en arrière, dos plat, bras tendus. Pousse le sol et verrouille debout en serrant les fessiers, sans cambrer." },
  { id: "rdl_bb", n: "Soulevé de terre roumain à la barre", p: "hinge", lt: "bb", eq: [["bb"]], lvl: 2, j: ["dos"], ref: ["deadlift", 0.6], m: "Ischios, fessiers",
    c: "Genoux légèrement fléchis, pousse les hanches loin derrière en glissant la barre le long des cuisses. Arrête quand le dos ne peut plus rester plat." },
  { id: "rdl_db", n: "Soulevé de terre roumain aux haltères", p: "hinge", lt: "db", eq: [["db"]], lvl: 1, j: ["dos"], ref: ["deadlift", 0.25], m: "Ischios, fessiers",
    c: "Haltères devant les cuisses, recule les hanches en gardant le dos plat. Sens l’étirement à l’arrière des cuisses puis remonte." },
  { id: "sl_rdl_db", n: "Soulevé de terre unijambe à l’haltère", p: "hinge", lt: "db1", eq: [["db"]], lvl: 2, j: [], uni: true, ref: ["deadlift", 0.2], m: "Ischios, fessiers, équilibre",
    c: "Haltère dans la main opposée à la jambe d’appui. Bascule le buste en tendant la jambe libre derrière toi, bassin bien horizontal." },
  { id: "kb_swing", n: "Kettlebell swing", p: "hinge", lt: "kb1", eq: [["kb"]], lvl: 2, j: ["dos"], ref: ["deadlift", 0.16], m: "Fessiers, ischios",
    c: "Projette la kettlebell avec une extension explosive des hanches, bras relâchés. Elle monte à hauteur d’épaules. Le dos reste plat, ce sont les hanches qui travaillent." },
  { id: "kb_deadlift", n: "Soulevé de terre à la kettlebell", p: "hinge", lt: "kb1", eq: [["kb"]], lvl: 1, j: ["dos"], ref: ["deadlift", 0.28], m: "Fessiers, ischios",
    c: "Kettlebell entre les pieds. Hanches en arrière, dos plat, saisis les cornes et lève-toi en poussant le sol." },
  { id: "good_morning", n: "Good morning à la barre", p: "hinge", lt: "bb", eq: [["bb", "rack"]], lvl: 3, j: ["dos"], ref: ["deadlift", 0.3], m: "Ischios, lombaires",
    c: "Barre sur les trapèzes, genoux souples. Penche le buste en poussant les hanches en arrière, dos plat, puis reviens. Charge légère, mouvement lent." },
  { id: "back_ext_ghd", n: "Extension lombaire au GHD", p: "hinge", lt: "bw", eq: [["ghd"]], lvl: 2, j: ["dos"], fam: "ghd_ext", mult: 1, m: "Lombaires, fessiers",
    c: "Hanches calées sur le coussin. Descends le buste en contrôle puis remonte jusqu’à l’alignement, sans hyperextension." },
  { id: "sl_rdl_bw", n: "Soulevé de terre unijambe au poids du corps", p: "hinge", lt: "bw", eq: [[]], lvl: 1, j: [], uni: true, fam: "hinge_bw", mult: 1, m: "Ischios, équilibre",
    c: "Debout sur une jambe, bascule le buste vers l’avant en tendant l’autre jambe derrière toi. Reviens lentement." },
  { id: "band_pull_through", n: "Tirage entre les jambes à l’élastique", p: "glutes", lt: "band", eq: [["band"]], lvl: 1, j: [], m: "Fessiers, ischios",
    c: "Élastique ancré bas derrière toi, tenu entre les jambes. Pousse les hanches en arrière puis contracte les fessiers pour te redresser." },

  // Fessiers
  { id: "hip_thrust_bb", n: "Hip thrust à la barre", p: "glutes", lt: "bb", eq: [["bb", "bench"]], lvl: 2, j: ["hanche"], ref: ["deadlift", 0.8], m: "Fessiers",
    c: "Haut du dos sur le banc, barre sur les hanches (avec mousse). Monte le bassin jusqu’à l’alignement épaules-genoux, menton rentré, puis redescends." },
  { id: "hip_thrust_db", n: "Hip thrust à l’haltère", p: "glutes", lt: "db1", eq: [["db", "bench"], ["db", "chair"]], lvl: 1, j: [], ref: ["deadlift", 0.3], m: "Fessiers",
    c: "Haut du dos contre le support, haltère posé sur les hanches. Pousse dans les talons pour lever le bassin et serre les fessiers 1 seconde en haut." },
  { id: "glute_bridge", n: "Pont fessier", p: "glutes", lt: "bw", eq: [[]], lvl: 1, j: [], fam: "bridge", mult: 1, m: "Fessiers",
    c: "Allongé sur le dos, pieds à plat près des fesses. Monte le bassin en serrant les fessiers, sans cambrer le bas du dos." },
  { id: "sl_glute_bridge", n: "Pont fessier unijambe", p: "glutes", lt: "bw", eq: [[]], lvl: 1, j: [], uni: true, fam: "bridge", mult: 0.5, m: "Fessiers",
    c: "Même position que le pont fessier, une jambe tendue en l’air. Pousse dans le talon au sol et garde le bassin horizontal." },

  // Poussée horizontale
  { id: "bench_press", n: "Développé couché à la barre", p: "push_h", lt: "bb", eq: [["bb", "bench", "rack"]], lvl: 2, j: ["epaule", "coude", "poignet"], ref: ["bench", 1], m: "Pectoraux, triceps, épaules",
    c: "Omoplates serrées et basses, pieds ancrés. Descends la barre au bas des pectoraux, coudes à environ 45°, puis pousse. Fais-toi assister pour les séries lourdes." },
  { id: "db_bench", n: "Développé couché aux haltères", p: "push_h", lt: "db", eq: [["db", "bench"]], lvl: 1, j: ["epaule"], ref: ["bench", 0.37], m: "Pectoraux, triceps",
    c: "Allongé sur le banc, haltères au-dessus de la poitrine. Descends en ouvrant légèrement les coudes jusqu’à l’étirement des pectoraux, puis pousse." },
  { id: "db_incline", n: "Développé incliné aux haltères", p: "push_h", lt: "db", eq: [["db", "bench_inc"]], lvl: 1, j: ["epaule"], ref: ["bench", 0.32], m: "Haut des pectoraux, épaules",
    c: "Banc incliné à 30°. Descends les haltères près du haut de la poitrine, puis pousse vers le haut en rapprochant légèrement les mains." },
  { id: "db_floor_press", n: "Floor press aux haltères", p: "push_h", lt: "db", eq: [["db"]], lvl: 1, j: ["coude"], ref: ["bench", 0.35], m: "Pectoraux, triceps",
    c: "Allongé au sol, genoux fléchis. Descends jusqu’à poser les triceps au sol, marque un temps, puis pousse. Amplitude réduite, épaules protégées." },
  { id: "incline_bench_bb", n: "Développé incliné à la barre", p: "push_h", lt: "bb", eq: [["bb", "bench_inc", "rack"]], lvl: 2, j: ["epaule", "poignet"], ref: ["bench", 0.8], m: "Haut des pectoraux, épaules",
    c: "Banc à 30°, omoplates serrées. Descends la barre en haut de la poitrine, puis pousse à la verticale des épaules." },
  { id: "machine_press", n: "Développé à la machine", p: "push_h", lt: "mach", eq: [["machines"], ["cable"]], lvl: 1, j: ["epaule"], ref: ["bench", 0.8], m: "Pectoraux, triceps",
    c: "Règle le siège pour que les poignées soient à hauteur de poitrine. Pousse sans verrouiller les coudes, reviens lentement." },
  { id: "pushup_knee", n: "Pompes sur les genoux", p: "push_h", lt: "bw", eq: [[]], lvl: 1, j: ["poignet"], fam: "pushup", mult: 1.9, m: "Pectoraux, triceps",
    c: "Genoux au sol, corps aligné des genoux à la tête. Descends la poitrine près du sol puis pousse." },
  { id: "pushup_incline", n: "Pompes mains surélevées", p: "push_h", lt: "bw", eq: [["chair"], ["bench"], ["box"]], lvl: 1, j: ["poignet"], fam: "pushup", mult: 1.5, m: "Pectoraux, triceps",
    c: "Mains sur un support stable, corps gainé comme une planche. Descends la poitrine vers le bord du support puis pousse." },
  { id: "pushup", n: "Pompes", p: "push_h", lt: "bw", eq: [[]], lvl: 1, j: ["poignet"], fam: "pushup", mult: 1, m: "Pectoraux, triceps, gainage",
    c: "Mains un peu plus larges que les épaules, corps gainé. Descends la poitrine à un poing du sol, coudes à 45°, puis pousse." },
  { id: "pushup_decline", n: "Pompes pieds surélevés", p: "push_h", lt: "bw", eq: [["chair"], ["bench"], ["box"]], lvl: 2, j: ["poignet", "epaule"], fam: "pushup", mult: 0.7, m: "Haut des pectoraux, épaules",
    c: "Pieds sur un support, mains au sol. Garde le corps gainé et descends le front vers le sol entre les mains." },
  { id: "ring_pushup", n: "Pompes aux anneaux", p: "push_h", lt: "bw", eq: [["rings"]], lvl: 3, j: ["epaule"], fam: "pushup", mult: 0.6, m: "Pectoraux, stabilité",
    c: "Anneaux à quelques centimètres du sol. Stabilise les anneaux près du corps, descends en contrôle et pousse en tournant les mains vers l’extérieur." },
  { id: "dips", n: "Dips aux barres parallèles", p: "push_h", lt: "bw", eq: [["dip"]], lvl: 2, j: ["epaule", "coude"], fam: "dip", mult: 1, m: "Triceps, pectoraux",
    c: "Bras tendus, épaules basses. Descends jusqu’à ce que les épaules soient à hauteur des coudes, buste légèrement penché, puis pousse." },
  { id: "bench_dip", n: "Dips sur chaise ou banc", p: "push_h", lt: "bw", eq: [["chair"], ["bench"], ["box"]], lvl: 1, j: ["epaule"], fam: "dip", mult: 2, m: "Triceps",
    c: "Mains sur le bord du support, doigts vers l’avant, jambes fléchies. Descends en gardant le dos près du support, coudes vers l’arrière." },
  { id: "band_chest_press", n: "Développé à l’élastique", p: "push_h", lt: "band", eq: [["band"]], lvl: 1, j: [], m: "Pectoraux, triceps",
    c: "Élastique passé dans le dos ou ancré derrière toi. Pousse droit devant à hauteur de poitrine, reviens lentement." },

  // Poussée verticale
  { id: "ohp", n: "Développé militaire à la barre", p: "push_v", lt: "bb", eq: [["bb", "rack"]], lvl: 2, j: ["epaule", "dos"], ref: ["ohp", 1], m: "Épaules, triceps",
    c: "Barre sur le haut de la poitrine, fessiers et abdos serrés. Pousse la barre à la verticale en passant la tête sous la barre en haut. Pas de cambrure." },
  { id: "push_press", n: "Push press à la barre", p: "push_v", lt: "bb", eq: [["bb", "rack"]], lvl: 2, j: ["epaule"], ref: ["ohp", 1.15], m: "Épaules, jambes",
    c: "Petite flexion des genoux puis extension explosive pour lancer la barre, finis de pousser avec les bras. Le buste reste vertical." },
  { id: "db_ohp", n: "Développé épaules aux haltères", p: "push_v", lt: "db", eq: [["db"]], lvl: 1, j: ["epaule"], ref: ["ohp", 0.38], m: "Épaules, triceps",
    c: "Debout ou assis, haltères à hauteur d’épaules. Pousse au-dessus de la tête sans cambrer, redescends jusqu’aux oreilles." },
  { id: "kb_press", n: "Développé à une kettlebell", p: "push_v", lt: "kb1", eq: [["kb"]], lvl: 1, j: ["epaule"], uni: true, ref: ["ohp", 0.33], m: "Épaules, gainage",
    c: "Kettlebell en position rack. Serre le poing, gaine et pousse au-dessus de la tête, biceps près de l’oreille. Change de côté." },
  { id: "arnold_press", n: "Arnold press", p: "push_v", lt: "db", eq: [["db"]], lvl: 2, j: ["epaule"], ref: ["ohp", 0.3], m: "Épaules",
    c: "Haltères devant le visage, paumes vers toi. Pousse en tournant les paumes vers l’avant, puis inverse le mouvement en redescendant." },
  { id: "pike_pushup", n: "Pompes piquées", p: "push_v", lt: "bw", eq: [[]], lvl: 1, j: ["epaule", "poignet"], fam: "vpush", mult: 1, m: "Épaules, triceps",
    c: "Bassin haut, corps en V inversé. Descends le sommet de la tête vers le sol entre les mains, puis pousse." },
  { id: "pike_pushup_elev", n: "Pompes piquées pieds surélevés", p: "push_v", lt: "bw", eq: [["box"], ["chair"], ["bench"]], lvl: 2, j: ["epaule", "poignet"], fam: "vpush", mult: 0.6, m: "Épaules, triceps",
    c: "Pieds sur un support, bassin au-dessus des épaules. Descends la tête vers le sol en contrôle et pousse." },
  { id: "hspu", n: "Pompes en équilibre contre le mur", p: "push_v", lt: "bw", eq: [[]], lvl: 3, j: ["epaule", "poignet"], fam: "vpush", mult: 0.35, m: "Épaules, triceps",
    c: "En équilibre, pieds contre le mur. Descends la tête sur un coussin, puis pousse jusqu’aux bras tendus. Uniquement si l’équilibre est maîtrisé." },
  { id: "band_ohp", n: "Développé épaules à l’élastique", p: "push_v", lt: "band", eq: [["band"]], lvl: 1, j: [], m: "Épaules",
    c: "Élastique sous les pieds, poignées à hauteur d’épaules. Pousse au-dessus de la tête et redescends lentement." },

  // Tirage horizontal
  { id: "bb_row", n: "Rowing barre buste penché", p: "pull_h", lt: "bb", eq: [["bb"]], lvl: 2, j: ["dos"], ref: ["row", 1], m: "Dos, biceps",
    c: "Buste penché à 45°, dos plat. Tire la barre vers le nombril en serrant les omoplates, redescends en contrôle." },
  { id: "db_row", n: "Rowing un bras à l’haltère", p: "pull_h", lt: "db1", eq: [["db", "bench"], ["db", "chair"], ["db"]], lvl: 1, j: [], uni: true, ref: ["row", 0.45], m: "Dos, biceps",
    c: "Une main et un genou en appui. Tire l’haltère vers la hanche, coude près du corps, sans tourner le buste." },
  { id: "db_row_2", n: "Rowing aux haltères buste penché", p: "pull_h", lt: "db", eq: [["db"]], lvl: 1, j: ["dos"], ref: ["row", 0.33], m: "Dos, biceps",
    c: "Buste penché, dos plat, un haltère dans chaque main. Tire les coudes vers l’arrière en serrant les omoplates." },
  { id: "chest_row", n: "Rowing poitrine appuyée", p: "pull_h", lt: "db", eq: [["db", "bench_inc"]], lvl: 1, j: [], ref: ["row", 0.32], m: "Dos, arrière d’épaules",
    c: "Allongé ventre contre le banc incliné. Tire les haltères en serrant les omoplates. Le banc protège le bas du dos." },
  { id: "kb_row", n: "Rowing à la kettlebell", p: "pull_h", lt: "kb1", eq: [["kb"]], lvl: 1, j: [], uni: true, ref: ["row", 0.4], m: "Dos, biceps",
    c: "En fente, main libre sur la cuisse avant. Tire la kettlebell vers la hanche puis redescends en contrôle." },
  { id: "ring_row", n: "Tirage aux anneaux ou sangles", p: "pull_h", lt: "bw", eq: [["rings"], ["trx"]], lvl: 1, j: [], fam: "hrow", mult: 1, m: "Dos, biceps",
    c: "Corps gainé et incliné, bras tendus. Tire la poitrine vers les mains. Plus tu es horizontal, plus c’est difficile." },
  { id: "cable_row", n: "Tirage horizontal à la poulie", p: "pull_h", lt: "cable", eq: [["cable"], ["machines"]], lvl: 1, j: [], ref: ["row", 0.85], m: "Dos, biceps",
    c: "Assis, dos droit. Tire la poignée vers le ventre en serrant les omoplates, reviens en laissant les épaules s’étirer vers l’avant." },
  { id: "band_row", n: "Rowing à l’élastique", p: "pull_h", lt: "band", eq: [["band"]], lvl: 1, j: [], m: "Dos, biceps",
    c: "Élastique ancré devant toi à hauteur de poitrine. Tire les coudes vers l’arrière et serre les omoplates 1 seconde." },

  // Tirage vertical
  { id: "pullup", n: "Tractions pronation", p: "pull_v", lt: "bw", eq: [["pullup"]], lvl: 2, j: ["epaule", "coude"], fam: "vpull", mult: 1, m: "Dos, biceps",
    c: "Mains plus larges que les épaules, paumes vers l’avant. Tire jusqu’à passer le menton au-dessus de la barre, redescends bras tendus." },
  { id: "chinup", n: "Tractions supination", p: "pull_v", lt: "bw", eq: [["pullup"]], lvl: 2, j: ["coude"], fam: "vpull", mult: 1.15, m: "Dos, biceps",
    c: "Mains largeur d’épaules, paumes vers toi. Tire la poitrine vers la barre, coudes vers le bas." },
  { id: "band_pullup", n: "Tractions assistées à l’élastique", p: "pull_v", lt: "bw", eq: [["pullup", "band"]], lvl: 1, j: ["epaule"], fam: "vpull", mult: 2.6, m: "Dos, biceps",
    c: "Élastique accroché à la barre, un pied ou un genou dedans. Fais des tractions complètes, l’élastique t’aide en bas." },
  { id: "negative_pullup", n: "Tractions négatives (descente en 4 s)", p: "pull_v", lt: "bw", eq: [["pullup"]], lvl: 1, j: ["coude"], fam: "vpull", mult: 1.8, m: "Dos, biceps",
    c: "Monte menton au-dessus de la barre en sautant ou avec un support, puis descends le plus lentement possible jusqu’aux bras tendus." },
  { id: "lat_pulldown", n: "Tirage vertical à la poulie", p: "pull_v", lt: "cable", eq: [["cable"], ["machines"]], lvl: 1, j: [], ref: ["row", 0.9], m: "Dos, biceps",
    c: "Tire la barre vers le haut de la poitrine en abaissant les épaules, buste légèrement incliné. Remonte bras tendus." },
  { id: "band_pulldown", n: "Tirage vertical à l’élastique", p: "pull_v", lt: "band", eq: [["band"]], lvl: 1, j: [], m: "Dos",
    c: "Élastique ancré en hauteur (barre ou porte). Tire les coudes vers les hanches en abaissant les épaules." },

  // Gainage
  { id: "plank", n: "Planche", p: "core", lt: "bw", eq: [[]], lvl: 1, j: [], u: "sec", m: "Abdominaux, gainage",
    c: "En appui sur les avant-bras, corps aligné des talons à la tête. Serre les fessiers et rentre le nombril, sans creuser." },
  { id: "dead_bug", n: "Dead bug", p: "core", lt: "bw", eq: [[]], lvl: 1, j: [], m: "Abdominaux profonds",
    c: "Sur le dos, bras et genoux en l’air. Tends un bras et la jambe opposée sans décoller le bas du dos, reviens et alterne." },
  { id: "hollow_hold", n: "Hollow hold", p: "core", lt: "bw", eq: [[]], lvl: 2, j: [], u: "sec", m: "Abdominaux",
    c: "Sur le dos, bas du dos plaqué au sol, épaules et jambes décollées. Plus les bras et jambes sont loin, plus c’est dur." },
  { id: "bird_dog", n: "Bird dog", p: "core", lt: "bw", eq: [[]], lvl: 1, j: [], m: "Gainage, lombaires",
    c: "À quatre pattes, tends un bras et la jambe opposée sans bouger le bassin. Tiens 2 secondes et alterne." },
  { id: "hanging_knee_raise", n: "Relevés de genoux suspendu", p: "core", lt: "bw", eq: [["pullup"]], lvl: 2, j: ["epaule"], fam: "hang", mult: 1, m: "Abdominaux",
    c: "Suspendu à la barre, épaules engagées. Monte les genoux vers la poitrine en enroulant le bassin, sans balancer." },
  { id: "toes_to_bar", n: "Toes-to-bar", p: "core", lt: "bw", eq: [["pullup"]], lvl: 3, j: ["epaule"], fam: "hang", mult: 0.5, m: "Abdominaux, dos",
    c: "Suspendu, monte les pieds jusqu’à toucher la barre en gardant le contrôle. Utilise un léger balancier si tu le maîtrises." },
  { id: "situp", n: "Sit-ups", p: "core", lt: "bw", eq: [[]], lvl: 1, j: [], m: "Abdominaux",
    c: "Sur le dos, plantes de pieds jointes ou pieds à plat. Enroule-toi jusqu’à t’asseoir et touche devant tes pieds, redescends en contrôle." },
  { id: "v_up", n: "V-ups", p: "core", lt: "bw", eq: [[]], lvl: 2, j: [], m: "Abdominaux",
    c: "Allongé, bras au-dessus de la tête. Monte en même temps le buste et les jambes tendues pour toucher tes pieds." },
  { id: "mountain_climber", n: "Mountain climbers", p: "core", lt: "bw", eq: [[]], lvl: 1, j: ["poignet"], u: "sec", m: "Gainage, cardio",
    c: "En position de pompe, ramène les genoux vers la poitrine en alternance, rapidement, bassin stable." },
  { id: "side_plank", n: "Planche latérale", p: "core_rot", lt: "bw", eq: [[]], lvl: 1, j: [], u: "sec", uni: true, m: "Obliques",
    c: "Sur un avant-bras, corps aligné de profil, bassin haut. Tiens la durée puis change de côté." },
  { id: "pallof", n: "Pallof press", p: "core_rot", lt: "band", eq: [["band"], ["cable"]], lvl: 1, j: [], uni: true, m: "Obliques, anti-rotation",
    c: "De profil par rapport à l’ancrage, pousse l’élastique droit devant la poitrine et résiste à la rotation. Change de côté." },
  { id: "russian_twist", n: "Russian twist", p: "core_rot", lt: "bw", eq: [[]], lvl: 1, j: ["dos"], m: "Obliques",
    c: "Assis, buste incliné en arrière, pieds au sol ou décollés. Tourne les épaules d’un côté à l’autre en gardant le dos long." },
  { id: "farmer_carry", n: "Marche du fermier", p: "carry", lt: "db", eq: [["db"]], lvl: 1, j: [], u: "sec", ref: ["deadlift", 0.3], m: "Avant-bras, trapèzes, gainage",
    c: "Une charge lourde dans chaque main, épaules basses, marche à petits pas en restant droit." },
  { id: "farmer_carry_kb", n: "Marche du fermier aux kettlebells", p: "carry", lt: "kb", eq: [["kb"]], lvl: 1, j: [], u: "sec", ref: ["deadlift", 0.3], m: "Avant-bras, trapèzes, gainage",
    c: "Une kettlebell dans chaque main, bras tendus, marche droit devant en gainant." },
  { id: "suitcase_carry", n: "Marche valise (une main)", p: "carry", lt: "db1", eq: [["db"]], lvl: 1, j: [], u: "sec", uni: true, ref: ["deadlift", 0.25], m: "Obliques, avant-bras",
    c: "Une seule charge d’un côté. Marche sans te pencher, comme si tu portais une valise. Change de main à mi-parcours." },

  // Bras
  { id: "db_curl", n: "Curl aux haltères", p: "arms_bi", lt: "db", eq: [["db"]], lvl: 1, j: ["coude"], ref: ["row", 0.2], m: "Biceps",
    c: "Coudes collés au corps, monte les haltères en tournant les paumes vers le haut. Redescends lentement sans balancer." },
  { id: "hammer_curl", n: "Curl marteau", p: "arms_bi", lt: "db", eq: [["db"]], lvl: 1, j: ["coude"], ref: ["row", 0.22], m: "Biceps, avant-bras",
    c: "Paumes face à face tout le long du mouvement. Monte et redescends en contrôle, coudes fixes." },
  { id: "bb_curl", n: "Curl à la barre", p: "arms_bi", lt: "bb", eq: [["bb"]], lvl: 1, j: ["coude", "poignet"], ref: ["row", 0.45], m: "Biceps",
    c: "Prise largeur d’épaules, paumes vers l’avant. Monte la barre sans avancer les coudes ni basculer le buste." },
  { id: "cable_curl", n: "Curl à la poulie", p: "arms_bi", lt: "cable", eq: [["cable"]], lvl: 1, j: ["coude"], ref: ["row", 0.35], m: "Biceps",
    c: "Face à la poulie basse, coudes fixes. Monte la barre ou la corde et redescends lentement." },
  { id: "band_curl", n: "Curl à l’élastique", p: "arms_bi", lt: "band", eq: [["band"]], lvl: 1, j: [], m: "Biceps",
    c: "Élastique sous les pieds. Monte les mains vers les épaules, coudes fixes, et redescends lentement." },
  { id: "db_oh_ext", n: "Extension triceps au-dessus de la tête", p: "arms_tri", lt: "db1", eq: [["db"]], lvl: 1, j: ["coude", "epaule"], ref: ["bench", 0.25], m: "Triceps",
    c: "Un haltère tenu à deux mains derrière la tête. Tends les bras vers le plafond en gardant les coudes serrés." },
  { id: "skull_crusher", n: "Extension triceps allongé aux haltères", p: "arms_tri", lt: "db", eq: [["db", "bench"]], lvl: 1, j: ["coude"], ref: ["bench", 0.12], m: "Triceps",
    c: "Allongé, bras tendus au-dessus de la poitrine. Plie seulement les coudes pour descendre les haltères près des tempes, puis tends." },
  { id: "cable_pushdown", n: "Extension triceps à la poulie", p: "arms_tri", lt: "cable", eq: [["cable"]], lvl: 1, j: ["coude"], ref: ["bench", 0.35], m: "Triceps",
    c: "Coudes collés au corps, pousse la barre ou la corde vers le bas jusqu’aux bras tendus, remonte lentement." },
  { id: "band_pushdown", n: "Extension triceps à l’élastique", p: "arms_tri", lt: "band", eq: [["band"]], lvl: 1, j: [], m: "Triceps",
    c: "Élastique ancré en hauteur, coudes fixes près du corps. Tends les bras vers le bas et reviens lentement." },
  { id: "close_pushup", n: "Pompes serrées", p: "arms_tri", lt: "bw", eq: [[]], lvl: 1, j: ["poignet", "coude"], fam: "cpush", mult: 1, m: "Triceps, pectoraux",
    c: "Mains sous les épaules, coudes qui frôlent le buste. Descends en contrôle et pousse. Sur les genoux si besoin." },

  // Épaules et posture
  { id: "lateral_raise", n: "Élévations latérales", p: "shoulders", lt: "db", eq: [["db"]], lvl: 1, j: ["epaule"], ref: ["ohp", 0.12], m: "Épaules",
    c: "Bras presque tendus, monte les haltères sur les côtés jusqu’à hauteur d’épaules, petits doigts légèrement vers le haut. Redescends lentement." },
  { id: "rear_delt_fly", n: "Oiseau aux haltères", p: "shoulders", lt: "db", eq: [["db"]], lvl: 1, j: [], ref: ["row", 0.12], m: "Arrière d’épaules, haut du dos",
    c: "Buste penché, dos plat. Écarte les bras sur les côtés en serrant les omoplates, coudes légèrement fléchis." },
  { id: "face_pull", n: "Face pull", p: "shoulders", lt: "band", eq: [["band"], ["cable"]], lvl: 1, j: [], m: "Arrière d’épaules, coiffe",
    c: "Tire la corde ou l’élastique vers le visage en écartant les mains, coudes hauts. Excellent pour la santé des épaules." },
  { id: "band_pull_apart", n: "Écartés à l’élastique", p: "shoulders", lt: "band", eq: [["band"]], lvl: 1, j: [], m: "Haut du dos, arrière d’épaules",
    c: "Élastique tenu bras tendus devant toi. Écarte les mains jusqu’à toucher la poitrine avec l’élastique, reviens lentement." },
  { id: "ytw", n: "Y-T-W au sol", p: "shoulders", lt: "bw", eq: [[]], lvl: 1, j: [], m: "Haut du dos, coiffe des rotateurs",
    c: "À plat ventre, pouces vers le ciel. Lève les bras en Y, puis en T, puis en W, 2 secondes chacun. Une répétition = Y + T + W." },
  // Trapèzes
  { id: "db_shrug", n: "Shrugs aux haltères", p: "traps", lt: "db", eq: [["db"]], lvl: 1, j: [], ref: ["deadlift", 0.25], m: "Trapèzes",
    c: "Debout, haltères le long du corps. Monte les épaules droit vers les oreilles, tiens 1 seconde, redescends lentement. Sans rouler les épaules." },
  { id: "bb_shrug", n: "Shrugs à la barre", p: "traps", lt: "bb", eq: [["bb"]], lvl: 1, j: [], ref: ["deadlift", 0.6], m: "Trapèzes",
    c: "Barre tenue bras tendus devant les cuisses, prise largeur d’épaules. Monte les épaules vers les oreilles, tiens 1 seconde, redescends lentement." },
  { id: "band_shrug", n: "Shrugs à l’élastique", p: "traps", lt: "band", eq: [["band"]], lvl: 1, j: [], m: "Trapèzes",
    c: "Debout sur l’élastique, une poignée dans chaque main. Monte les épaules vers les oreilles, tiens 2 secondes, redescends lentement." },

  // Mollets
  { id: "calf_raise", n: "Extensions des mollets", p: "calves", lt: "bw", eq: [[]], lvl: 1, j: ["cheville"], fam: "calf", mult: 1, m: "Mollets",
    c: "Sur le bord d’une marche si possible. Monte sur la pointe des pieds le plus haut possible, tiens 1 seconde, redescends sous le niveau de la marche." },
  { id: "sl_calf_raise", n: "Extensions des mollets unijambe", p: "calves", lt: "bw", eq: [[]], lvl: 1, j: ["cheville"], uni: true, fam: "calf", mult: 0.5, m: "Mollets",
    c: "Même mouvement sur une seule jambe, une main contre le mur pour l’équilibre." },
];

// Mouvements de WOD. cat : W charge, G gymnastique, M monostructurel (cardio).
// lv : descriptif par niveau [débutant, intermédiaire, confirmé]. rx : charges RX [homme, femme] en kg (lt : type).
// f : facteur appliqué à rx. spr : secondes par répétition (ou par calorie / par 100 m). cap : plafond en % du 1RM de référence.
export const WMOVES = [
  { id: "thruster", cat: "W", pat: "squat", eq: [["bb"]], u: "reps", spr: 3, j: ["genou", "epaule"], cap: ["squat", 0.45],
    lv: [{ n: "Thrusters aux haltères", lt: "db", eq: [["db"]], rx: [15, 10] }, { n: "Thrusters", lt: "bb", rx: [43, 30], f: 0.75 }, { n: "Thrusters", lt: "bb", rx: [43, 30] }] },
  { id: "power_clean", cat: "W", pat: "hinge", eq: [["bb"]], u: "reps", spr: 4, j: ["dos", "poignet"], cap: ["deadlift", 0.4],
    lv: [{ n: "Épaulé à l’haltère", lt: "db1", eq: [["db"]], rx: [20, 12.5] }, { n: "Power cleans", lt: "bb", rx: [61, 43], f: 0.65 }, { n: "Power cleans", lt: "bb", rx: [61, 43] }] },
  { id: "deadlift_w", cat: "W", pat: "hinge", eq: [["bb"]], u: "reps", spr: 2.5, j: ["dos"], cap: ["deadlift", 0.55],
    lv: [{ n: "Soulevé de terre", lt: "bb", rx: [102, 70], f: 0.45 }, { n: "Soulevé de terre", lt: "bb", rx: [102, 70], f: 0.7 }, { n: "Soulevé de terre", lt: "bb", rx: [102, 70] }] },
  { id: "front_squat_w", cat: "W", pat: "squat", eq: [["bb", "rack"]], u: "reps", spr: 3, j: ["genou", "poignet"], cap: ["squat", 0.5],
    lv: [{ n: "Goblet squats", lt: "kb1", eq: [["kb"]], rx: [24, 16] }, { n: "Squats avant", lt: "bb", rx: [61, 43], f: 0.7 }, { n: "Squats avant", lt: "bb", rx: [61, 43] }] },
  { id: "push_press_w", cat: "W", pat: "push", eq: [["bb", "rack"]], u: "reps", spr: 2.5, j: ["epaule"], cap: ["ohp", 0.6],
    lv: [{ n: "Push press aux haltères", lt: "db", eq: [["db"]], rx: [15, 10] }, { n: "Push press", lt: "bb", rx: [52, 35], f: 0.7 }, { n: "Push press", lt: "bb", rx: [52, 35] }] },
  { id: "ohs", cat: "W", pat: "squat", eq: [["bb"]], u: "reps", spr: 3.5, j: ["epaule", "genou"], cap: ["squat", 0.4], lvl: 3,
    lv: [{ n: "Squats avant aux haltères", lt: "db", eq: [["db"]], rx: [15, 10] }, { n: "Squats avant", lt: "bb", rx: [43, 30], f: 0.8 }, { n: "Overhead squats", lt: "bb", rx: [43, 30] }] },
  { id: "sdhp", cat: "W", pat: "hinge", eq: [["bb"]], u: "reps", spr: 2.5, j: ["epaule", "dos"], cap: ["deadlift", 0.35],
    lv: [{ n: "Tirage menton kettlebell sumo", lt: "kb1", eq: [["kb"]], rx: [24, 16], f: 0.7 }, { n: "Tirage menton sumo", lt: "bb", rx: [43, 30], f: 0.75 }, { n: "Tirage menton sumo", lt: "bb", rx: [43, 30] }] },
  { id: "hang_snatch", cat: "W", pat: "hinge", eq: [["bb"]], u: "reps", spr: 4, j: ["epaule", "poignet"], cap: ["deadlift", 0.3], lvl: 2,
    lv: [{ n: "Arraché haltère alterné", lt: "db1", eq: [["db"]], rx: [22.5, 15], f: 0.6 }, { n: "Arraché debout (hang power snatch)", lt: "bb", rx: [43, 30], f: 0.7 }, { n: "Arraché debout (hang power snatch)", lt: "bb", rx: [43, 30] }] },
  { id: "clean_jerk", cat: "W", pat: "full", eq: [["bb"]], u: "reps", spr: 6, j: ["epaule", "dos", "poignet"], cap: ["deadlift", 0.4], lvl: 2,
    lv: [{ n: "Épaulé-jeté à l’haltère", lt: "db1", eq: [["db"]], rx: [20, 12.5] }, { n: "Épaulés-jetés", lt: "bb", rx: [61, 43], f: 0.65 }, { n: "Épaulés-jetés", lt: "bb", rx: [61, 43] }] },
  { id: "kb_swing_w", cat: "W", pat: "hinge", eq: [["kb"]], u: "reps", spr: 1.8, j: ["dos"], cap: ["deadlift", 0.2],
    lv: [{ n: "Kettlebell swings", lt: "kb1", rx: [24, 16], f: 0.6 }, { n: "Kettlebell swings", lt: "kb1", rx: [24, 16], f: 0.8 }, { n: "Kettlebell swings", lt: "kb1", rx: [24, 16] }] },
  { id: "goblet_w", cat: "W", pat: "squat", eq: [["kb"]], u: "reps", spr: 2.5, j: ["genou"], cap: ["squat", 0.35],
    lv: [{ n: "Goblet squats", lt: "kb1", rx: [24, 16], f: 0.6 }, { n: "Goblet squats", lt: "kb1", rx: [24, 16], f: 0.8 }, { n: "Goblet squats", lt: "kb1", rx: [24, 16] }] },
  { id: "db_snatch", cat: "W", pat: "hinge", eq: [["db"]], u: "reps", spr: 2.5, j: ["epaule"], cap: ["deadlift", 0.2],
    lv: [{ n: "Arrachés haltère alternés", lt: "db1", rx: [22.5, 15], f: 0.55 }, { n: "Arrachés haltère alternés", lt: "db1", rx: [22.5, 15], f: 0.75 }, { n: "Arrachés haltère alternés", lt: "db1", rx: [22.5, 15] }] },
  { id: "db_thruster", cat: "W", pat: "squat", eq: [["db"]], u: "reps", spr: 3, j: ["genou", "epaule"], cap: ["squat", 0.2],
    lv: [{ n: "Thrusters aux haltères", lt: "db", rx: [22.5, 15], f: 0.5 }, { n: "Thrusters aux haltères", lt: "db", rx: [22.5, 15], f: 0.7 }, { n: "Thrusters aux haltères", lt: "db", rx: [22.5, 15] }] },
  { id: "devil_press", cat: "W", pat: "full", eq: [["db"]], u: "reps", spr: 6, j: ["epaule", "dos", "poignet"], cap: ["deadlift", 0.18], lvl: 2,
    lv: [{ n: "Burpee + épaulé aux haltères", lt: "db", rx: [22.5, 15], f: 0.45 }, { n: "Devil press", lt: "db", rx: [22.5, 15], f: 0.7 }, { n: "Devil press", lt: "db", rx: [22.5, 15] }] },
  { id: "wall_ball", cat: "W", pat: "squat", eq: [["wallball"]], u: "reps", spr: 2.4, j: ["genou", "epaule"],
    lv: [{ n: "Wall balls (cible basse)", lt: "wb", rx: [9, 6], f: 0.6 }, { n: "Wall balls", lt: "wb", rx: [9, 6], f: 0.75 }, { n: "Wall balls (cible 3 m / 2,7 m)", lt: "wb", rx: [9, 6] }] },
  { id: "slam", cat: "W", pat: "full", eq: [["slamball"]], u: "reps", spr: 2.2, j: ["dos"],
    lv: [{ n: "Slam balls" }, { n: "Slam balls" }, { n: "Slam balls" }] },
  // Gymnastique
  { id: "pullup_w", cat: "G", pat: "pull", eq: [["pullup"]], u: "reps", spr: 2.2, j: ["epaule", "coude"],
    lv: [{ n: "Tirages aux anneaux", eq: [["rings"], ["trx"], ["band"]] }, { n: "Tractions sautées ou à l’élastique" }, { n: "Tractions" }] },
  { id: "t2b", cat: "G", pat: "core", eq: [["pullup"]], u: "reps", spr: 2.4, j: ["epaule"],
    lv: [{ n: "Sit-ups" }, { n: "Relevés de genoux suspendu" }, { n: "Toes-to-bar" }] },
  { id: "pushup_w", cat: "G", pat: "push", eq: [[]], u: "reps", spr: 1.8, j: ["poignet"],
    lv: [{ n: "Pompes sur les genoux" }, { n: "Pompes" }, { n: "Pompes" }] },
  { id: "hspu_w", cat: "G", pat: "push", eq: [[]], u: "reps", spr: 3, j: ["epaule"], lvl: 2,
    lv: [{ n: "Pompes piquées" }, { n: "Pompes piquées pieds surélevés" }, { n: "Pompes en équilibre (HSPU)" }] },
  { id: "burpee", cat: "G", pat: "full", eq: [[]], u: "reps", spr: 3.5, j: ["poignet"],
    lv: [{ n: "Burpees sans saut (pas en arrière)" }, { n: "Burpees" }, { n: "Burpees" }] },
  { id: "box_jump", cat: "G", pat: "jump", eq: [["box"]], u: "reps", spr: 2.5, j: ["genou", "cheville"],
    lv: [{ n: "Montées sur box (step-ups)" }, { n: "Box jumps (50 / 40 cm)" }, { n: "Box jumps (60 / 50 cm)" }] },
  { id: "air_squat_w", cat: "G", pat: "squat", eq: [[]], u: "reps", spr: 1.5, j: ["genou"],
    lv: [{ n: "Squats (à une box si besoin)" }, { n: "Air squats" }, { n: "Air squats" }] },
  { id: "situp_w", cat: "G", pat: "core", eq: [[]], u: "reps", spr: 1.8, j: [],
    lv: [{ n: "Sit-ups" }, { n: "Sit-ups" }, { n: "Sit-ups" }] },
  { id: "lunge_w", cat: "G", pat: "squat", eq: [[]], u: "reps", spr: 1.8, j: ["genou"],
    lv: [{ n: "Fentes arrière" }, { n: "Fentes marchées" }, { n: "Fentes sautées" }] },
  { id: "ring_dip", cat: "G", pat: "push", eq: [["rings"], ["dip"]], u: "reps", spr: 2.5, j: ["epaule", "coude"], lvl: 2,
    lv: [{ n: "Dips sur box" }, { n: "Dips aux barres" }, { n: "Dips aux anneaux" }] },
  { id: "v_up_w", cat: "G", pat: "core", eq: [[]], u: "reps", spr: 2, j: [],
    lv: [{ n: "Crunchs" }, { n: "V-ups" }, { n: "V-ups" }] },
  { id: "double_under", cat: "G", pat: "jump", eq: [["rope"]], u: "reps", spr: 0.6, j: ["cheville"],
    lv: [{ n: "Sauts simples (×2)", rm: 2 }, { n: "Tentatives de double-unders (ou sauts simples ×2)" }, { n: "Double-unders" }] },
  // Cardio
  { id: "row", cat: "M", pat: "mono", eq: [["rower"]], u: "cal", spr: 4, machine: "rower", lv: [{ n: "Rameur" }, { n: "Rameur" }, { n: "Rameur" }] },
  { id: "ski", cat: "M", pat: "mono", eq: [["skierg"]], u: "cal", spr: 4.3, machine: "skierg", lv: [{ n: "SkiErg" }, { n: "SkiErg" }, { n: "SkiErg" }] },
  { id: "airbike_w", cat: "M", pat: "mono", eq: [["airbike"]], u: "cal", spr: 3.5, machine: "airbike", lv: [{ n: "Air bike" }, { n: "Air bike" }, { n: "Air bike" }] },
  { id: "bike_w", cat: "M", pat: "mono", eq: [["bike"]], u: "cal", spr: 4.5, machine: "bike", lv: [{ n: "Vélo" }, { n: "Vélo" }, { n: "Vélo" }] },
  { id: "run_w", cat: "M", pat: "mono", eq: [["run"], ["treadmill"]], u: "m", spr: 32, machine: "treadmill", lv: [{ n: "Course" }, { n: "Course" }, { n: "Course" }] },
  { id: "rope_su", cat: "M", pat: "mono", eq: [["rope"]], u: "reps", spr: 0.5, lv: [{ n: "Sauts à la corde" }, { n: "Sauts à la corde" }, { n: "Sauts à la corde" }] },
];

// WOD de référence (benchmarks) : permettent de mesurer sa progression dans le temps.
// Charges RX en kg, converties depuis les standards en livres.
export const BENCHMARKS = [
  { id: "fran", n: "Fran", fmt: "fortime", rounds: [21, 15, 9], items: [{ m: "thruster" }, { m: "pullup_w" }], capMin: 10 },
  { id: "cindy", n: "Cindy", fmt: "amrap", dur: 20, items: [{ m: "pullup_w", r: 5 }, { m: "pushup_w", r: 10 }, { m: "air_squat_w", r: 15 }] },
  { id: "helen", n: "Helen", fmt: "fortime", rft: 3, items: [{ m: "run_w", r: 400 }, { m: "kb_swing_w", r: 21 }, { m: "pullup_w", r: 12 }], capMin: 18 },
  { id: "grace", n: "Grace", fmt: "fortime", items: [{ m: "clean_jerk", r: 30 }], capMin: 10 },
  { id: "karen", n: "Karen", fmt: "fortime", items: [{ m: "wall_ball", r: 150 }], capMin: 14 },
  { id: "annie", n: "Annie", fmt: "fortime", rounds: [50, 40, 30, 20, 10], items: [{ m: "double_under" }, { m: "situp_w" }], capMin: 15 },
  { id: "diane", n: "Diane", fmt: "fortime", rounds: [21, 15, 9], items: [{ m: "deadlift_w" }, { m: "hspu_w" }], capMin: 12 },
  { id: "jackie", n: "Jackie", fmt: "fortime", items: [{ m: "row", r: 1000, unit: "m" }, { m: "thruster", r: 50, rx: [20, 15] }, { m: "pullup_w", r: 30 }], capMin: 15 },
  { id: "nancy", n: "Nancy", fmt: "fortime", rft: 5, items: [{ m: "run_w", r: 400 }, { m: "ohs", r: 15 }], capMin: 22 },
];

// Mobilité : échauffement dynamique (w) et retour au calme (s). zones : patterns concernés.
export const MOBILITY = [
  { id: "arm_circles", n: "Cercles de bras", t: "w", sec: 30, z: ["push_h", "push_v", "pull_h", "pull_v", "shoulders", "traps"] },
  { id: "scap_pushup", n: "Pompes scapulaires", t: "w", sec: 40, z: ["push_h", "push_v", "pull_h", "pull_v"] },
  { id: "band_dislocate", n: "Passages d’épaules avec élastique ou bâton", t: "w", sec: 40, z: ["push_v", "pull_v", "shoulders"] },
  { id: "hip_circles", n: "Cercles de hanches", t: "w", sec: 30, z: ["squat", "hinge", "lunge", "glutes"] },
  { id: "wgs", n: "Fente avec rotation du buste", t: "w", sec: 60, z: ["squat", "lunge", "hinge", "core_rot"] },
  { id: "leg_swings", n: "Balancements de jambes", t: "w", sec: 40, z: ["squat", "lunge", "hinge", "glutes"] },
  { id: "cat_cow", n: "Dos rond, dos creux", t: "w", sec: 40, z: ["hinge", "core", "pull_h"] },
  { id: "inchworm", n: "Marche des mains (inchworm)", t: "w", sec: 45, z: ["hinge", "push_h", "core"] },
  { id: "bw_good_morning", n: "Good morning au poids du corps", t: "w", sec: 30, z: ["hinge", "glutes"] },
  { id: "squat_hold", n: "Squat profond tenu, coudes dans les genoux", t: "w", sec: 40, z: ["squat", "lunge"] },
  { id: "ankle_rock", n: "Mobilité de cheville genou vers l’avant", t: "w", sec: 40, z: ["squat", "lunge", "calves"] },
  { id: "thoracic_rot", n: "Rotations thoraciques à quatre pattes", t: "w", sec: 40, z: ["pull_h", "pull_v", "push_v", "core_rot"] },
  { id: "jumping_jacks", n: "Jumping jacks", t: "w", sec: 45, z: ["*"] },
  { id: "high_knees", n: "Montées de genoux", t: "w", sec: 30, z: ["*"] },
  { id: "hip_flexor", n: "Étirement des fléchisseurs de hanche (fente basse)", t: "s", sec: 60, uni: true, z: ["squat", "lunge", "hinge", "glutes"] },
  { id: "hamstring", n: "Étirement des ischios, jambe tendue", t: "s", sec: 60, uni: true, z: ["hinge", "glutes"] },
  { id: "quad", n: "Étirement des quadriceps debout", t: "s", sec: 60, uni: true, z: ["squat", "lunge"] },
  { id: "figure4", n: "Étirement des fessiers en figure 4", t: "s", sec: 60, uni: true, z: ["squat", "hinge", "glutes", "lunge"] },
  { id: "calf_wall", n: "Étirement des mollets contre le mur", t: "s", sec: 60, uni: true, z: ["calves", "squat", "lunge"] },
  { id: "pec_wall", n: "Étirement des pectoraux contre un mur", t: "s", sec: 60, uni: true, z: ["push_h", "push_v"] },
  { id: "lat_stretch", n: "Étirement du grand dorsal (posture de l’enfant bras tendus)", t: "s", sec: 60, z: ["pull_v", "pull_h", "push_v"] },
  { id: "triceps_str", n: "Étirement des triceps derrière la tête", t: "s", sec: 40, uni: true, z: ["arms_tri", "push_v"] },
  { id: "cross_body", n: "Étirement de l’arrière d’épaule bras croisé", t: "s", sec: 40, uni: true, z: ["pull_h", "shoulders", "arms_bi", "traps"] },
  { id: "child_pose", n: "Posture de l’enfant", t: "s", sec: 60, z: ["core", "core_rot", "hinge", "*"] },
  { id: "breathing", n: "Respiration lente allongé (inspire 4 s, expire 6 s)", t: "s", sec: 60, z: ["*"] },
  // Posture (option du profil) : utilisés seulement par l'échauffement postural et la séance « Mobilité posture ».
  { id: "thor_ext", n: "Extensions thoraciques sur rouleau ou serviette roulée", t: "p", sec: 60, z: [] },
  { id: "wall_slide", n: "Glissements de bras au mur", t: "p", sec: 45, z: [] },
  { id: "chin_tuck", n: "Menton rentré, dos contre le mur", t: "p", sec: 30, z: [] },
  { id: "pelvic_tilt", n: "Bascule du bassin allongé, bas du dos plaqué", t: "p", sec: 40, z: [] },
  { id: "glute_act", n: "Pont fessier d’activation, 2 s en haut", t: "p", sec: 45, z: [] },
  { id: "ytw_warm", n: "Y-T-W au sol, sans charge", t: "p", sec: 45, z: [] },
  { id: "band_apart_warm", n: "Écartés à l’élastique, légers", t: "p", sec: 40, z: [] },
  { id: "open_book", n: "Livre ouvert, allongé sur le côté", t: "p", sec: 40, uni: true, z: [] },
  { id: "breath_9090", n: "Respiration 90/90, pieds contre le mur", t: "p", sec: 60, z: [] },
  { id: "deadbug_slow", n: "Dead bug lent, bas du dos plaqué", t: "p", sec: 45, z: [] },
];
