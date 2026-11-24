// Vamoz — démonstrations animées des exercices. Silhouette de profil (ou de face) calculée à chaque image :
// le bassin, l'inclinaison du buste et la position des mains et des pieds sont donnés aux positions clés,
// les coudes et les genoux sont placés par cinématique inverse (deux segments). Les positions clés sont
// interpolées en douceur et jouées en boucle.
import { t } from "./i18n.js";
import { ANIMS } from "./animdata.js";

// Longueurs des segments (repère 240 × 180, sol à y = 172 ; personne d'environ 1,80 m ≈ 160 unités).
export const SEG = { torso: 50, neck: 7, head: 10, ua: 30, fa: 30, thigh: 40, shin: 38 };
export const GROUND = 172;
const RAD = Math.PI / 180;

const add = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = (v) => Math.hypot(v[0], v[1]);
const norm = (v) => { const l = len(v) || 1; return [v[0] / l, v[1] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
// Angle mesuré depuis la verticale descendante, positif vers l'avant (+x).
const down = (a) => [Math.sin(a * RAD), Math.cos(a * RAD)];

// Cinématique inverse à deux segments : renvoie l'articulation intermédiaire (coude, genou) et l'extrémité atteinte.
function ik(a, b, l1, l2, pole) {
  let v = sub(b, a), d = len(v);
  const u = d > 1e-6 ? [v[0] / d, v[1] / d] : [0, 1];
  const max = l1 + l2 - 0.001, min = Math.abs(l1 - l2) + 0.001;
  if (d > max) { d = max; b = add(a, u, d); }
  if (d < min) { d = min; b = add(a, u, d); }
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const m = add(a, u, x);
  let n = [-u[1], u[0]];
  if (dot(n, pole) < 0) n = [-n[0], -n[1]];
  return { mid: add(m, n, h), end: b };
}

// Pose → articulations. Pose : hip [x,y], tr (inclinaison du buste, degrés), hd (tête), arms {n,f}, legs {n,f}.
// Membre : { h: [x,y] } (main) / { a: [x,y] } (cheville) par cinématique inverse, ou { k: [a1, a2] } (angles), pole facultatif.
export function solve(P, view = "side") {
  const tr = P.tr || 0;
  const u = [Math.sin(tr * RAD), -Math.cos(tr * RAD)]; // bassin → épaules
  const n = [-u[1], u[0]]; // avant du corps (direction du regard)
  // Pivot : le bassin est placé à une distance fixe d'un point d'appui (pieds, genoux) dans l'axe du buste.
  const hip = P.piv ? add(P.piv.at, u, P.piv.l) : P.hip;
  const sh = add(hip, u, SEG.torso);
  const J = { hip, sh, u, n, view, arms: {}, legs: {} };
  const hu = [Math.sin((tr + (P.hd || 0)) * RAD), -Math.cos((tr + (P.hd || 0)) * RAD)];
  J.head = add(add(sh, u, 3), hu, SEG.neck + SEG.head);
  const side = view === "front" ? { n: -1, f: 1 } : { n: 0, f: 0 };
  // Vue de face : épaules et hanches écartées (n = gauche de l'écran, f = droite).
  const lat = [-u[1], u[0]];
  const shOf = (k) => (view === "front" ? add(sh, lat, side[k] * 17) : sh);
  const hipOf = (k) => (view === "front" ? add(hip, lat, side[k] * 9) : hip);
  // Angles relatifs au buste : 0 = dans l'axe du buste vers les pieds.
  const relA = (a) => -tr + a;
  for (const k of ["n", "f"]) {
    const A = (P.arms && (P.arms[k] || P.arms.n)) || { k: [0, 0] };
    const s = shOf(k);
    let e, w;
    const tgt = A.hb ? add(add(sh, u, A.hb[0]), n, A.hb[1]) : A.h;
    if (tgt) {
      // Coude : du côté arrière de la ligne épaule → main (flexion), sauf indication contraire.
      const v = norm(sub(tgt, s));
      const pole = A.pole || (view === "front" ? [side[k], 0.3] : [-v[1], v[0]]);
      const r = ik(s, tgt, SEG.ua, SEG.fa, pole); e = r.mid; w = r.end;
    } else {
      const ang = A.rel ? A.rel.map(relA) : A.k;
      e = add(s, down(ang[0]), SEG.ua); w = add(e, down(ang[1]), SEG.fa);
    }
    J.arms[k] = { s, e, w };
    const L = (P.legs && (P.legs[k] || P.legs.n)) || { k: [0, 0] };
    const hp = hipOf(k);
    const ft = L.ft || 0;
    const f = [Math.cos(ft * RAD), Math.sin(ft * RAD)], so = [-f[1], f[0]];
    let kn, an;
    let target = L.a;
    if (L.toe) target = add(add(L.toe, f, -14), so, -5);
    if (target) {
      // Genou : du côté avant de la ligne hanche → cheville.
      const v = norm(sub(target, hp));
      const pole = L.pole || (view === "front" ? [side[k] * 0.4, -1] : [v[1], -v[0]]);
      const r = ik(hp, target, SEG.thigh, SEG.shin, pole); kn = r.mid; an = r.end;
    } else {
      const ang = L.rel ? L.rel.map(relA) : L.k;
      kn = add(hp, down(ang[0]), SEG.thigh); an = add(kn, down(ang[1]), SEG.shin);
    }
    J.legs[k] = view === "front"
      ? { h: hp, k: kn, a: an, heel: add(an, [side[k] * 1 - 4, 6]), toe: add(an, [side[k] * 1 + 4, 6]) }
      : { h: hp, k: kn, a: an, heel: add(add(an, f, -4), so, 5), toe: add(add(an, f, 14), so, 5) };
  }
  return J;
}

// ---------- Interpolation ----------
const MODES = ["h", "hb", "k", "rel", "a", "toe"];
const modeOf = (L) => (L ? MODES.find((m) => m in L) : undefined);
function merge(base, over, limb = false) {
  if (over === undefined) return base;
  if (Array.isArray(over) || typeof over !== "object" || over === null) return over;
  // Un membre redéfini avec un autre mode (main, angles…) remplace entièrement le précédent.
  if (limb && modeOf(over)) return { ...over };
  const out = { ...(base || {}) };
  for (const k of Object.keys(over)) out[k] = merge(base ? base[k] : undefined, over[k], k === "n" || k === "f");
  return out;
}
function lerp(a, b, x) {
  if (typeof a === "number" && typeof b === "number") return a + (b - a) * x;
  if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => lerp(v, b[i], x));
  if (a && b && typeof a === "object" && typeof b === "object") {
    const out = {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) out[k] = k in a && k in b ? lerp(a[k], b[k], x) : (x < 0.5 ? a[k] : b[k]) ?? a[k] ?? b[k];
    return out;
  }
  return x < 0.5 ? a : b;
}
// Deux positions dont un membre change de mode : on passe ce membre en coordonnées absolues des deux côtés.
function align(A, B, view) {
  let ja, jb;
  const a = { ...A, arms: { ...A.arms }, legs: { ...A.legs } }, b = { ...B, arms: { ...B.arms }, legs: { ...B.legs } };
  if (!!A.piv !== !!B.piv || (A.piv && B.piv && A.piv.l !== B.piv.l)) {
    ja = solve(A, view); jb = solve(B, view);
    delete a.piv; delete b.piv; a.hip = ja.hip; b.hip = jb.hip;
  }
  for (const grp of ["arms", "legs"]) for (const k of ["n", "f"]) {
    const la = (A[grp] || {})[k] || (A[grp] || {}).n, lb = (B[grp] || {})[k] || (B[grp] || {}).n;
    if (!la || !lb || modeOf(la) === modeOf(lb)) continue;
    ja = ja || solve(A, view); jb = jb || solve(B, view);
    const abs = grp === "arms" ? (J, L) => ({ h: J.arms[k].w, pole: L.pole }) : (J, L) => ({ a: J.legs[k].a, ft: L.ft, pole: L.pole });
    a[grp][k] = abs(ja, la); b[grp][k] = abs(jb, lb);
  }
  return [a, b];
}
const ease = (x) => 0.5 - Math.cos(Math.PI * x) / 2;

// Prépare une animation : positions clés complètes et durée totale.
export function compile(spec) {
  const frames = [];
  let cur = spec.base;
  for (const k of spec.keys) { const p = k.p || {}; cur = merge(cur, p); if (p.hip && !p.piv && cur.piv) { cur = { ...cur }; delete cur.piv; } frames.push({ pose: cur, d: k.d ?? 1, hold: k.hold ?? 0, lin: !!k.lin }); }
  const total = frames.reduce((s, f) => s + f.d + f.hold, 0);
  // Paires de positions consécutives alignées (même mode pour chaque membre).
  const pairs = frames.map((f, i) => align(frames[(i - 1 + frames.length) % frames.length].pose, f.pose, spec.view));
  const C = { spec, frames, total, pairs };
  C.vb = spec.vb || autoBox(C);
  return C;
}
// Cadre vertical ajusté au mouvement (plus bas pour les exercices au sol, plus haut bras tendus au-dessus de la tête).
function autoBox(C) {
  let top = GROUND;
  for (let i = 0; i < 32; i++) {
    const J = solve(poseAt(C, (C.total * i) / 32), C.spec.view);
    const ys = [J.head[1] - SEG.head, J.sh[1] - 10, J.hip[1] - 10];
    for (const k of ["n", "f"]) ys.push(J.arms[k].w[1] - 8, J.arms[k].e[1] - 6, J.legs[k].k[1] - 8, J.legs[k].toe[1] - 5);
    for (const p of C.spec.props || []) {
      if (p.r && typeof p.r[1] === "number") ys.push(p.r[1] - 6);
      if (Array.isArray(p.from)) ys.push(p.from[1] - 6);
    }
    top = Math.min(top, ...ys);
  }
  const hasLoad = (C.spec.props || []).some((p) => ["bb", "ball"].includes(p.t));
  const y0 = Math.floor(Math.min(top - (hasLoad ? 22 : 10), GROUND - 96));
  return `0 ${y0} 240 ${GROUND + 8 - y0}`;
}

// Pose à l'instant t (secondes) : chaque position clé est atteinte en d secondes depuis la précédente, puis tenue.
export function poseAt(C, time) {
  let x = time % C.total;
  const F = C.frames;
  for (let i = 0; i < F.length; i++) {
    const f = F[i];
    if (x < f.d) { const [a, b] = C.pairs[i]; return lerp(a, b, f.lin ? x / f.d : ease(x / f.d)); }
    x -= f.d;
    if (x < f.hold) return f.pose;
    x -= f.hold;
  }
  return F[F.length - 1].pose;
}

// ---------- Dessin ----------
const f1 = (v) => Math.round(v * 10) / 10;
const pt = (p) => f1(p[0]) + "," + f1(p[1]);
const line = (a, b, w, cls) => `<line class="${cls}" x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke-width="${w}"/>`;
const circ = (c, r, cls) => `<circle class="${cls}" cx="${f1(c[0])}" cy="${f1(c[1])}" r="${r}"/>`;

// Courbe fermée lissée passant par une liste de points (Catmull-Rom).
function smooth(pts) {
  const n = pts.length;
  let d = "M" + pt(pts[0]);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += "C" + pt(c1) + " " + pt(c2) + " " + pt(p2);
  }
  return d + "Z";
}

function torsoPath(J) {
  const { hip: H, sh: S, u, n } = J;
  const P = (base, a, b) => add(add(base, u, a), n, b);
  if (J.view === "front") {
    return smooth([P(H, -4, -12), P(H, 10, -13), P(H, 26, -11), P(S, -14, -18), P(S, 2, -19), P(S, 4, 0), P(S, 2, 19), P(S, -14, 18), P(H, 26, 11), P(H, 10, 13), P(H, -4, 12), P(H, -7, 0)]);
  }
  return smooth([P(H, -5, 3), P(H, 6, 7.5), P(H, 22, 7.5), P(S, -12, 9.5), P(S, 1, 6.5), P(S, 4, 0), P(S, 1, -7), P(S, -13, -8.5), P(H, 18, -7), P(H, 4, -10), P(H, -4, -8)]);
}

function limb(L, isArm, cls) {
  if (isArm) return line(L.s, L.e, 10, cls) + line(L.e, L.w, 8.5, cls) + circ(L.w, 4.6, cls + " fill");
  return line(L.h, L.k, 15, cls) + line(L.k, L.a, 11, cls) + line(L.heel, L.toe, 7, cls);
}

// Accessoires : positions calculées à partir des articulations.
function anchor(J, a) {
  if (Array.isArray(a)) return a;
  const hn = J.arms.n.w, hf = J.arms.f.w;
  if (a === "hn") return hn;
  if (a === "hf") return hf;
  if (a === "hands") return [(hn[0] + hf[0]) / 2, (hn[1] + hf[1]) / 2];
  if (a === "fn") return J.legs.n.toe;
  if (a === "feet") { const l = J.legs.n; return [(l.heel[0] + l.toe[0]) / 2, (l.heel[1] + l.toe[1]) / 2 + 3]; }
  if (a === "sole") { const l = J.legs.n, f = norm(sub(l.toe, l.heel)); return add([(l.heel[0] + l.toe[0]) / 2, (l.heel[1] + l.toe[1]) / 2], [-f[1], f[0]], 4); }
  if (a === "hip") return J.hip;
  if (a === "sh") return J.sh;
  if (a && a.body) { const [base, along, front] = a.body; return add(add(J[base] || J.sh, J.u, along), J.n, front); }
  return [0, 0];
}

function prop(p, J, P) {
  const c = anchor(J, p.at);
  let o = p.off ? add(c, p.off) : c;
  if (p.poff && P[p.poff]) o = add(o, P[p.poff]);
  switch (p.t) {
    case "bb": { // barre vue de bout : disque + manchon
      const r = p.r || 18;
      return `<circle class="plate" cx="${f1(o[0])}" cy="${f1(o[1])}" r="${r}"/>` + circ(o, Math.max(2.5, r * 0.18), "hub");
    }
    case "db": { const r = p.r || 6.5; return circ(o, r, "plate") + circ(o, 2, "hub"); }
    case "dbs": { // haltère vu de profil (prise neutre) : deux têtes et une poignée
      let ax = p.ax ? norm(p.ax) : norm(sub(J.arms[p.side || "n"].w, J.arms[p.side || "n"].e));
      if (p.perp) ax = [-ax[1], ax[0]];
      const a = add(o, ax, -7), b = add(o, ax, 7);
      return line(a, b, 3, "bar") + line(add(a, ax, -2.5), add(a, ax, 2.5), 9, "plate-l") + line(add(b, ax, -2.5), add(b, ax, 2.5), 9, "plate-l");
    }
    case "kb": { // kettlebell : poignée dans la main, boule en dessous (ou dans l'axe du bras)
      const dir = p.dir === "arm" ? norm(sub(J.arms[p.side || "n"].w, J.arms[p.side || "n"].e)) : p.dir ? norm(p.dir) : [0, 1];
      const r = p.r || 8.5;
      const ctr = add(o, dir, r + 4);
      return line(o, add(o, dir, 6), 4, "bar") + circ(ctr, r, "kbell");
    }
    case "ball": return circ(o, p.r || 11, "ball");
    case "bench": { // banc : plateau (x, y haut, longueur) ; incliné : dossier depuis (x, y) sur w, angle inc (degrés, sens trigonométrique depuis la gauche)
      const [x, y, w] = p.r, a = p.inc || 0;
      if (!a) return `<rect class="gear" x="${x}" y="${y}" width="${w}" height="6" rx="2"/><rect class="gear-l" x="${x + 6}" y="${y + 6}" width="4" height="${GROUND - y - 6}"/><rect class="gear-l" x="${x + w - 10}" y="${y + 6}" width="4" height="${GROUND - y - 6}"/>`;
      const end = [x - Math.cos(a * RAD) * w, y - Math.sin(a * RAD) * w], mid = [(x + end[0]) / 2, (y + end[1]) / 2];
      const sx = p.seat ? (a > 90 ? x - p.seat : x) : x;
      return line([x, y], end, 6, "gear") + (p.seat ? `<rect class="gear" x="${f1(sx)}" y="${y - 3}" width="${p.seat}" height="6" rx="2"/>` : "") + line([x, y + 3], [x, GROUND], 4, "gear-l") + line(mid, [mid[0], GROUND], 3, "gear-l");
    }
    case "box": { const [x, y, w] = p.r; return `<rect class="gear" x="${x}" y="${y}" width="${w}" height="${GROUND - y}" rx="2"/>`; }
    case "bar": { const [x, y] = p.r; return (p.horiz ? line([x - 26, y], [x + 26, y], 4, "gear") : line([x, y], [x + (p.dx || 0), y - (p.up ?? 40)], 3, "gear-l")) + circ([x, y], 3.5, "barend"); }
    case "grip": return line(add(o, [0, -7]), add(o, [0, 7]), 4, "gear");
    case "wall": return `<rect class="gear-l" x="${p.x}" y="0" width="${p.w || 8}" height="${GROUND}"/>`;
    case "cable": { // colonne, poulie et câble jusqu'aux mains
      const [px, py] = p.from;
      const hand = anchor(J, p.to || "hands");
      return `<rect class="gear-l" x="${px + (p.colx || 4)}" y="${Math.min(py, 20) - 4}" width="8" height="${GROUND - Math.min(py, 20) + 4}"/>` + circ([px, py], 4, "gear") + line([px, py], hand, 1.6, "cable") + (p.handle ? line(add(hand, [-6, 0]), add(hand, [6, 0]), 3, "bar") : "");
    }
    case "band": { const a = anchor(J, p.from), b = anchor(J, p.to || "hands"); return line(a, b, 3, "band") + (Array.isArray(p.from) && !p.noAnchor ? circ(a, 3, "gear") : ""); }
    case "rings": { const h = anchor(J, p.to || "hands"); return line([h[0], 0], h, 1.6, "cable") + `<circle class="ring" cx="${f1(h[0])}" cy="${f1(h[1])}" r="5"/>`; }
    case "seat": { const [x, y, w] = p.r; return `<rect class="gear" x="${x}" y="${y}" width="${w}" height="6" rx="2"/><rect class="gear-l" x="${x + w / 2 - 2}" y="${y + 6}" width="4" height="${GROUND - y - 6}"/>`; }
    case "pad": { const [x, y] = p.r; return `<rect class="gear" x="${x}" y="${y}" width="${p.w || 10}" height="${p.h || 8}" rx="4"/>`; }
    case "rope": { // corde à sauter vue de profil : de la main jusqu'au milieu de la corde, qui tourne autour du corps
      const h = J.arms.n.w, ctr = add(J.hip, [4, -6]), ph = (P.rp || 0) * RAD;
      const m = add(ctr, [Math.sin(ph) * 30, -Math.cos(ph) * 88]);
      const ctl = add([(h[0] + m[0]) / 2, (h[1] + m[1]) / 2], [Math.cos(ph) * 14, Math.sin(ph) * 14]);
      return `<path class="cable" stroke-width="1.8" d="M${pt(h)} Q${pt(ctl)} ${pt(m)}"/>`;
    }
    case "plat": { // plateau de presse, perpendiculaire à la poussée
      const d = norm(p.dir || [1, 1]);
      return line(add(o, d, -16), add(o, d, 16), 5, "gear");
    }
    case "rail": return line(p.a, p.b, p.w || 3, p.cls || "gear-l");
    case "lever": return line(p.from, o, 4, "gear");
    case "seatm": return `<rect class="gear" x="${f1(o[0] - 13)}" y="${f1(o[1] + 7)}" width="26" height="6" rx="2"/>`;
    case "crank": { const [cx, cy] = p.c; return `<circle class="crank" cx="${cx}" cy="${cy}" r="${p.r || 16}"/>` + line(J.legs.n.a, J.legs.f.a, 2.5, "gear"); }
    case "target": return `<rect class="gear" x="${p.r[0]}" y="${p.r[1]}" width="${p.r[2]}" height="${p.r[3]}" rx="2"/>`;
    default: return "";
  }
}

// Plan de dessin par défaut des accessoires : décor derrière, barre entre la jambe et le bras proches, charges tenues devant.
const LAYER = { bb: "mid", db: "front", dbs: "front", kb: "front", ball: "front", band: "front", rings: "front", rope: "front" };
export function frameSVG(spec, pose) {
  const J = solve(pose, spec.view);
  const props = spec.props || [];
  const layer = (l) => props.filter((p) => (p.layer || LAYER[p.t] || "back") === l).map((p) => prop(p, J, pose)).join("");
  const farCls = spec.view === "front" ? "near" : "far";
  const far = limb(J.legs.f, false, farCls) + limb(J.arms.f, true, farCls);
  const torso = `<path class="near torso" d="${torsoPath(J)}"/>` + line(J.sh, add(J.sh, J.u, 6), 9, "near") + circ(J.head, SEG.head, "near fill");
  const nearLeg = limb(J.legs.n, false, "near"), nearArm = limb(J.arms.n, true, "near");
  const body = spec.view === "front" ? [far, torso, nearLeg, layer("mid"), nearArm] : [far, torso, nearLeg, layer("mid"), nearArm];
  return `<line class="floor" x1="-40" y1="${GROUND + 3.5}" x2="280" y2="${GROUND + 3.5}"/>` + layer("back") + body.join("") + layer("front");
}

// ---------- Lecteur ----------
const compiled = new Map();
export const hasAnim = (key) => !!(key && ANIMS[key]);

// Élément de démonstration animée pour une clé (id d'exercice ou clé de fiche). Renvoie null si aucune animation.
export function demo(key) {
  const spec = ANIMS[key];
  if (!spec) return null;
  if (!compiled.has(key)) compiled.set(key, compile(spec));
  const C = compiled.get(key);
  const wrap = document.createElement("div");
  wrap.className = "demo";
  wrap.innerHTML = `<svg viewBox="${C.vb}" role="img" aria-label="${t("Démonstration animée du mouvement")}"><g></g></svg><button type="button" class="demo-btn" aria-pressed="false"></button>`;
  const g = wrap.querySelector("g"), btn = wrap.querySelector("button");
  const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let playing = !reduce, clock = spec.still ?? 0, raf = 0, visible = false, last = 0;
  const label = () => { btn.textContent = playing ? t("Pause") : t("Lecture"); btn.setAttribute("aria-pressed", playing ? "false" : "true"); wrap.classList.toggle("paused", !playing); };
  const draw = () => { g.innerHTML = frameSVG(spec, poseAt(C, clock)); };
  const tick = (now) => {
    raf = 0;
    if (!wrap.isConnected || !playing || !visible) { last = 0; return; }
    if (last) clock += Math.min(0.1, (now - last) / 1000);
    last = now;
    draw();
    raf = requestAnimationFrame(tick);
  };
  const start = () => { if (!raf && playing && visible) raf = requestAnimationFrame(tick); };
  const toggle = () => { playing = !playing; if (!playing && raf) { cancelAnimationFrame(raf); raf = 0; last = 0; } start(); label(); };
  btn.addEventListener("click", toggle);
  wrap.querySelector("svg").addEventListener("click", toggle);
  draw();
  label();
  if (typeof IntersectionObserver === "function") {
    const io = new IntersectionObserver((ents) => { visible = ents.some((e) => e.isIntersecting); if (visible) start(); });
    io.observe(wrap);
  } else { visible = true; start(); }
  return wrap;
}
