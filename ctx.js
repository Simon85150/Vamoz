// Vamoz — contexte partagé entre les écrans (évite les imports circulaires).
export const A = {
  st: null,        // état de l'appli
  route: { name: "home" },
  go: () => {},     // navigation
  render: () => {}, // re-rendu de l'écran courant
  generate: () => {},
};

export const MODULES = {
  force: { k: "force", n: "Musculation", sub: "Musculation sur mesure", icon: "dumbbell", color: "var(--force)" },
  superset: { k: "superset", n: "Super Set", sub: "Paires antagonistes : plus de travail en moins de temps", icon: "pair", color: "var(--superset)" },
  velo: { k: "velo", n: "Vélo", sub: "Vélo d’intérieur guidé", icon: "bike", color: "var(--velo)" },
  wod: { k: "wod", n: "WOD", sub: "WOD seul ou en groupe", icon: "board", color: "var(--wod)" },
  // Séance « Mobilité posture » : proposée sur l'accueil quand l'option posture est activée, pas dans la grille des modules.
  mobilite: { k: "mobilite", n: "Mobilité", sub: "Mobilité posture, jours sans entraînement", icon: "heart", color: "var(--accent)", hidden: true },
};
