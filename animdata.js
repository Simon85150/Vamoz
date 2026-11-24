// Vamoz — positions clés des démonstrations animées (voir anim.js). Repère : 240 × 180, sol à y = 172,
// la personne regarde vers la droite (+x). hip : bassin ; tr : inclinaison du buste (0 debout, 90 penché à
// l'horizontale tête à droite face au sol, -90 allongé sur le dos tête à gauche) ; hd : tête ; arms / legs :
// n (côté proche), f (côté éloigné) ; h : main ; hb : main par rapport aux épaules [le long du buste, vers l'avant] ;
// a : cheville ; toe : pointe du pied ; ft : angle du pied ; k : angles absolus des segments (0 = vers le bas,
// 90 = vers l'avant) ; rel : angles par rapport au buste ; piv : bassin placé à distance fixe d'un appui.
// d : durée pour atteindre la position (s), hold : temps de maintien, lin : mouvement à vitesse constante.

const R = Math.PI / 180;
const uOf = (tr) => [Math.sin(tr * R), -Math.cos(tr * R)];
const r1 = (x) => Math.round(x * 10) / 10;
// Inclinaison du buste pour que les épaules (à L du pivot dans l'axe du corps) soient à la distance d de la main.
function trTo(piv, L, hand, d, lo, hi) {
  const f = (tr) => { const u = uOf(tr); return Math.hypot(piv[0] + u[0] * L - hand[0], piv[1] + u[1] * L - hand[1]) - d; };
  let a = lo, fa = f(a), b = hi;
  for (let x = lo; x <= hi; x += 0.5) { const fx = f(x); if (Math.sign(fx) !== Math.sign(fa)) { b = x; break; } a = x; fa = fx; }
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2, fm = f(m); if (Math.sign(fm) === Math.sign(fa)) { a = m; fa = fm; } else b = m; }
  return r1((a + b) / 2);
}
// Intersection de deux cercles (épaule à 50 du bassin et à d de la main), côté préféré « pick ».
function inter(a, ra, b, rb, pick) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
  const x = (ra * ra - rb * rb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, ra * ra - x * x));
  const ux = dx / d, uy = dy / d, m = [a[0] + ux * x, a[1] + uy * x];
  const p1 = [m[0] - uy * h, m[1] + ux * h], p2 = [m[0] + uy * h, m[1] - ux * h];
  return p1[0] * pick[0] + p1[1] * pick[1] > p2[0] * pick[0] + p2[1] * pick[1] ? p1 : p2;
}
const trOf = (hip, sh) => r1(Math.atan2(sh[0] - hip[0], -(sh[1] - hip[1])) / R);
const hipFrom = (piv, l, tr) => { const u = uOf(tr); return [r1(piv[0] + u[0] * l), r1(piv[1] + u[1] * l)]; };

export const ANIMS = {};
const def = (ids, spec) => { for (const id of [].concat(ids)) ANIMS[id] = spec; };
const withProps = (spec, props) => ({ ...spec, props: (spec.props || []).concat(props) });

const HANG = { h: [112, 97] };
const STAND = { hip: [110, 88], tr: 0, hd: 0, legs: { n: { a: [111, 164] } }, arms: { n: HANG } };
const DB = [{ t: "db", at: "hn" }];
const DB2F = [{ t: "db", at: "hn" }, { t: "db", at: "hf" }];
const BACKBAR = { hb: [-3, -9], pole: [-0.3, 1] };
const RACK = { hb: [1, 10], pole: [1, 0.15] };

// ---------- Squats ----------
const squat = (bottom, arms = {}, extra = {}) => ({
  base: { ...STAND, arms: { n: arms.top || HANG } },
  keys: [
    { p: { hip: [110, 88], tr: extra.trTop || 0 }, d: 1, hold: 0.5 },
    { p: { ...bottom, ...(arms.bot ? { arms: { n: arms.bot } } : {}) }, d: extra.down || 1.3, hold: extra.hold ?? 0.15 },
    { p: { hip: [110, 88], tr: extra.trTop || 0, ...(arms.top && arms.bot ? { arms: { n: arms.top } } : {}) }, d: extra.up || 1 },
  ],
});
def(["air_squat"], squat({ hip: [86, 127], tr: 42 }, { top: HANG, bot: { h: [172, 92] } }));
def("tempo_squat", squat({ hip: [86, 127], tr: 42 }, { top: HANG, bot: { h: [172, 92] } }, { down: 4, hold: 1 }));
def("goblet_kb", withProps(squat({ hip: [84, 128], tr: 34 }, { top: { hb: [-16, 15] } }), [{ t: "kb", at: "hands", r: 8 }]));
def("goblet_db", withProps(squat({ hip: [84, 128], tr: 34 }, { top: { hb: [-16, 15] } }), [{ t: "dbs", at: "hands", ax: [0, 1] }]));
def("db_squat", withProps(squat({ hip: [88, 126], tr: 30 }, { top: HANG, bot: { h: [115, 141] } }), DB));
def("kb_front_squat", withProps(squat({ hip: [86, 128], tr: 26 }, { top: { hb: [-10, 11] } }), [{ t: "kb", at: "hn", dir: [-0.9, 0.4], r: 8 }]));
def("back_squat", { ...withProps(squat({ hip: [86, 128], tr: 44 }, { top: BACKBAR }, { trTop: 4 }), [{ t: "bb", at: { body: ["sh", -3, -9] }, layer: "back" }]) });
def("front_squat", { ...withProps(squat({ hip: [90, 129], tr: 22 }, { top: RACK }, { trTop: 3 }), [{ t: "bb", at: "hands", layer: "back" }]) });
def("jump_squat", {
  base: { ...STAND },
  keys: [
    { p: { hip: [110, 88], tr: 0, arms: { n: HANG }, legs: { n: { a: [111, 164], ft: 0 } } }, d: 0.8, hold: 0.3 },
    { p: { hip: [94, 112], tr: 28, arms: { n: { h: [80, 120] } } }, d: 0.6 },
    { p: { hip: [110, 70], tr: -2, arms: { n: { h: [114, -39] } }, legs: { n: { a: [112, 146], ft: 35 } } }, d: 0.32 },
    { p: { hip: [94, 112], tr: 28, arms: { n: { h: [150, 100] } }, legs: { n: { a: [111, 164], ft: 0 } } }, d: 0.32, hold: 0.15 },
  ],
});
def("wall_sit", {
  base: { hip: [86, 126], tr: 0, legs: { n: { a: [126, 164] } }, arms: { n: { h: [112, 122] } } },
  props: [{ t: "wall", x: 70, w: 7 }],
  keys: [{ p: {}, d: 1, hold: 1.5 }, { p: { hip: [86, 125] }, d: 1.2 }],
});
def("leg_press", {
  base: { hip: [100, 138], tr: -55, hd: 10, legs: { n: { a: [154, 84], ft: -135 } }, arms: { n: { h: [104, 128] } } },
  props: [{ t: "bench", r: [97, 148], inc: 35 }, { t: "rail", a: [128, 132], b: [200, 60] }, { t: "plat", at: "sole", dir: [1, 1] }],
  keys: [{ p: {}, d: 1, hold: 0.3 }, { p: { legs: { n: { a: [130, 108], ft: -135 } } }, d: 1.4, hold: 0.15 }, { p: { legs: { n: { a: [154, 84], ft: -135 } } }, d: 1.1 }],
});
ANIMS.leg_press.props[0].r = [97, 148, 60];

// ---------- Fentes ----------
const BACKFOOT = (x) => ({ toe: [x, 168.5], ft: 45 });
const lungeArms = { hb: [-58, 3] };
def("split_squat_bw", {
  base: { hip: [100, 94], tr: 0, legs: { n: { a: [132, 164] }, f: BACKFOOT(62) }, arms: { n: lungeArms } },
  keys: [{ p: {}, d: 1, hold: 0.4 }, { p: { hip: [97, 124], tr: 4 }, d: 1.2, hold: 0.2 }, { p: { hip: [100, 94], tr: 0 }, d: 1 }],
});
const reverseLunge = {
  base: { ...STAND, legs: { n: { a: [111, 164] }, f: { a: [111, 164] } }, arms: { n: lungeArms } },
  keys: [
    { p: { hip: [110, 88], tr: 0, legs: { f: { a: [111, 164], ft: 0 } } }, d: 1, hold: 0.4 },
    { p: { hip: [80, 124], tr: 4, legs: { f: BACKFOOT(36) } }, d: 1.1, hold: 0.2 },
  ],
};
def(["reverse_lunge_bw"], reverseLunge);
def("reverse_lunge_kb", withProps(reverseLunge, [{ t: "kb", at: "hn", r: 7.5 }]));
def("bb_reverse_lunge", { ...withProps({ ...reverseLunge, base: { ...reverseLunge.base, arms: { n: BACKBAR } } }, [{ t: "bb", at: { body: ["sh", -3, -9] }, layer: "back" }]) });
const fwdLunge = {
  base: { ...STAND, legs: { n: { a: [111, 164] }, f: { a: [111, 164] } }, arms: { n: lungeArms } },
  keys: [
    { p: { hip: [110, 88], tr: 0, legs: { n: { a: [111, 164] }, f: { a: [111, 164], ft: 0 } } }, d: 1, hold: 0.3 },
    { p: { hip: [138, 124], tr: 4, legs: { n: { a: [170, 164] }, f: BACKFOOT(124) } }, d: 1.1, hold: 0.2 },
  ],
};
def("walking_lunge_db", withProps(fwdLunge, DB));
def("w:walking_lunge", fwdLunge);
def(["bulgarian_bw", "bulgarian_db"], {
  base: { hip: [104, 92], tr: 4, legs: { n: { a: [134, 164] }, f: { a: [64, 124], ft: 175 } }, arms: { n: lungeArms } },
  props: [{ t: "bench", r: [18, 132, 52] }],
  keys: [{ p: {}, d: 1, hold: 0.3 }, { p: { hip: [100, 122], tr: 10 }, d: 1.2, hold: 0.2 }, { p: { hip: [104, 92], tr: 4 }, d: 1 }],
});
ANIMS.bulgarian_db = withProps(ANIMS.bulgarian_db, DB);
const stepUp = {
  base: { hip: [104, 92], tr: 8, legs: { n: { a: [146, 120] }, f: { a: [101, 164] } }, arms: { n: lungeArms } },
  props: [{ t: "box", r: [128, 126, 58] }],
  keys: [
    { p: { hip: [104, 92], tr: 8, legs: { f: { a: [101, 164] } } }, d: 1.1, hold: 0.4 },
    { p: { hip: [146, 44], tr: 0, legs: { f: { a: [152, 120] } } }, d: 1.2, hold: 0.3 },
  ],
};
def("step_up_db", withProps(stepUp, DB));
def("w:step_up", stepUp);

// ---------- Charnière de hanche ----------
const DL = {
  base: { hip: [75, 116], tr: 63.9, hd: -10, legs: { n: { a: [111, 164] } }, arms: { n: { h: [116, 154] } } },
  props: [{ t: "bb", at: "hands", r: 18 }],
  keys: [
    { p: {}, d: 0.8, hold: 0.4 },
    { p: { hip: [83.6, 100.4], tr: 45, hd: -6, arms: { n: { h: [116, 124] } } }, d: 0.7, lin: true },
    { p: { hip: [110, 88], tr: -2, hd: 0, arms: { n: { h: [113, 97] } } }, d: 0.7, hold: 0.4 },
    { p: { hip: [83.6, 100.4], tr: 45, hd: -6, arms: { n: { h: [116, 124] } } }, d: 0.8 },
    { p: { hip: [75, 116], tr: 63.9, hd: -10, arms: { n: { h: [116, 154] } } }, d: 0.7 },
  ],
};
def("deadlift", DL);
const rdl = (hand, props) => ({
  base: { ...STAND, arms: { n: { h: [113, 97] } } },
  props,
  keys: [{ p: { hip: [110, 88], tr: 0, hd: 0, arms: { n: { h: [113, 97] } } }, d: 1, hold: 0.4 }, { p: { hip: [84, 94], tr: 70, hd: -10, arms: { n: { h: hand } } }, d: 1.4, hold: 0.2 }],
});
def("rdl_bb", rdl([117, 135], [{ t: "bb", at: "hands", r: 18 }]));
def("rdl_db", rdl([121, 134], DB));
const slRdl = (props) => ({
  base: { hip: [110, 88], tr: 0, legs: { n: { a: [111, 164] }, f: { rel: [6, -60], ft: 60 } }, arms: { n: { h: [113, 97] }, f: { h: [110, 98] } } },
  props,
  keys: [
    { p: { hip: [110, 88], tr: 0, hd: 0, legs: { f: { rel: [6, -60], ft: 60 } }, arms: { n: { h: [113, 97] }, f: { h: [110, 98] } } }, d: 1, hold: 0.4 },
    { p: { hip: [100, 92], tr: 82, hd: -12, legs: { f: { rel: [2, -8], ft: 80 } }, arms: { n: { h: [151, 144] }, f: { h: [146, 143] } } }, d: 1.4, hold: 0.3 },
  ],
});
def("sl_rdl_db", slRdl([{ t: "db", at: "hn" }]));
def("sl_rdl_bw", slRdl([]));
def("kb_swing", {
  base: { hip: [84, 100], tr: 64, hd: -8, legs: { n: { a: [111, 164] } }, arms: { n: { h: [100, 128] } } },
  props: [{ t: "kb", at: "hands", dir: "arm", r: 8.5 }],
  keys: [
    { p: { hip: [84, 100], tr: 64, hd: -8, arms: { n: { h: [100, 128] } } }, d: 0.6, hold: 0.05 },
    { p: { hip: [112, 88], tr: -4, hd: 0, arms: { n: { h: [168, 40] } } }, d: 0.55, hold: 0.08 },
  ],
});
def("kb_deadlift", {
  base: { ...STAND, arms: { n: { h: [112, 150] } } },
  props: [{ t: "kb", at: "hands", r: 7.5 }],
  keys: [{ p: { hip: [88, 130], tr: 38, hd: -8, arms: { n: { h: [112, 150] } } }, d: 1, hold: 0.4 }, { p: { hip: [110, 88], tr: 0, hd: 0, arms: { n: { h: [112, 97] } } }, d: 1.1, hold: 0.4 }],
});
def("good_morning", {
  base: { ...STAND, arms: { n: BACKBAR } },
  props: [{ t: "bb", at: { body: ["sh", -3, -9] }, r: 16, layer: "back" }],
  keys: [{ p: { hip: [110, 88], tr: 0, hd: 0 }, d: 1, hold: 0.4 }, { p: { hip: [90, 92], tr: 72, hd: -12 }, d: 1.6, hold: 0.2 }],
});
def("bw_good_morning", { ...ANIMS.good_morning, base: { ...STAND, arms: { n: { hb: [8, -6], pole: [-0.2, -1] } } }, props: [] });

// ---------- Fessiers ----------
const thrust = (props, handB) => ({
  base: { piv: { at: [60, 122], l: -50 }, tr: -52, legs: { n: { a: [148, 164] } }, arms: { n: { hb: handB } } },
  props: [{ t: "bench", r: [8, 128, 54] }].concat(props),
  keys: [{ p: { tr: -52, hd: 0 }, d: 1, hold: 0.3 }, { p: { tr: -90, hd: 22 }, d: 1, hold: 0.6 }],
});
def("hip_thrust_bb", thrust([{ t: "bb", at: { body: ["hip", 3, 11] } }], [-47, 11]));
def("hip_thrust_db", thrust([{ t: "db", at: { body: ["hip", 3, 9] }, r: 7 }], [-47, 9]));
const bridge = (far) => ({
  base: { piv: { at: [62, 160.5], l: -50 }, tr: -92, legs: { n: { a: [146, 164] }, f: far }, arms: { n: { h: [104, 168] } } },
  keys: [{ p: { tr: -92, hd: 2 }, d: 1, hold: 0.3 }, { p: { tr: -114, hd: 24 }, d: 1, hold: 0.6 }],
});
def("glute_bridge", bridge({ a: [146, 164] }));
def("sl_glute_bridge", bridge({ k: [118, 118] }));

// ---------- Poussée horizontale ----------
const benchBody = { hip: [120, 120], tr: -90, legs: { n: { a: [150, 164] } } };
const press = (body, top, bot, props) => ({
  base: { ...body, arms: { n: { h: top } } },
  props,
  keys: [{ p: {}, d: 0.8, hold: 0.4 }, { p: { arms: { n: { h: bot } } }, d: 1.3, hold: 0.2 }, { p: { arms: { n: { h: top } } }, d: 1 }],
});
def("bench_press", press(benchBody, [72, 60.5], [86, 104], [{ t: "bench", r: [40, 128, 105] }, { t: "bb", at: "hands", r: 18 }]));
def("db_bench", press(benchBody, [72, 60.5], [84, 108], [{ t: "bench", r: [40, 128, 105] }, { t: "db", at: "hn", r: 7 }]));
const inclBody = { hip: [106.5, 120.2], tr: -60, legs: { n: { a: [150, 164] } } };
const INCL = { t: "bench", r: [102, 128, 74], inc: 30, seat: 26 };
def("db_incline", press(inclBody, [64, 35.5], [78, 84], [INCL, { t: "db", at: "hn", r: 7 }]));
def("incline_bench_bb", press(inclBody, [64, 35.5], [80, 82], [INCL, { t: "bb", at: "hands", r: 18 }]));
def("db_floor_press", press({ hip: [112, 162], tr: -90, legs: { n: { a: [146, 164] } } }, [64, 102.5], [74, 136], [{ t: "db", at: "hn", r: 7 }]));
def("machine_press", {
  base: { hip: [88, 120], tr: -6, legs: { n: { a: [132, 164] } }, arms: { n: { hb: [-4, 14] } } },
  props: [{ t: "seat", r: [68, 128, 40] }, { t: "rail", a: [70, 126], b: [66, 62], w: 6, cls: "gear" }, { t: "grip", at: "hands", layer: "front" }],
  keys: [{ p: { arms: { n: { hb: [-4, 14] } } }, d: 0.8, hold: 0.3 }, { p: { arms: { n: { hb: [-4, 57] } } }, d: 1, hold: 0.2 }, { p: { arms: { n: { hb: [-4, 14] } } }, d: 1.3 }],
});
// Pompes : corps gainé, bassin dans l'axe des chevilles, pieds sur les orteils (angle du pied = inclinaison du buste).
const plankFrom = (piv, l, hand, dTop, dBot, lo, hi, legs) => {
  const tTop = trTo(piv, l + 50, hand, dTop, lo, hi), tBot = trTo(piv, l + 50, hand, dBot, lo, hi);
  const L = (tr) => legs ? legs(tr) : { n: { rel: [0, 0], ft: tr } };
  return {
    base: { piv: { at: piv, l }, tr: tTop, legs: L(tTop), arms: { n: { h: hand } } },
    keys: [{ p: { tr: tTop, legs: L(tTop) }, d: 0.9, hold: 0.4 }, { p: { tr: tBot, legs: L(tBot) }, d: 1.1, hold: 0.1 }],
    tTop, tBot,
  };
};
const PU = plankFrom([30, 153.6], 78, [150, 167.4], 60, 27, 40, 100);
def(["pushup", "close_pushup"], PU);
def("pushup_knee", plankFrom([62, 165], 40, [138, 167.4], 60, 27, 20, 100, (tr) => ({ n: { rel: [0, r1(tr - 90)], ft: 0 } })));
def("pushup_incline", { ...plankFrom([40, 153.6], 78, [166, 121.4], 60, 27, 0, 90), props: [{ t: "box", r: [150, 126, 44] }] });
def("pushup_decline", { ...plankFrom([34, 112], 78, [160, 167.4], 60, 27, 60, 140), props: [{ t: "box", r: [8, 124, 40] }] });
def(["dips", "w:ring_dip"], {
  base: { hip: [103, 65.5], tr: 8, legs: { n: { rel: [10, -32] } }, arms: { n: { h: [112, 72] } } },
  props: [{ t: "bar", r: [112, 76], up: -96 }],
  keys: [{ p: { hip: [103, 65.5], tr: 8 }, d: 0.8, hold: 0.4 }, { p: { hip: [86.9, 97], tr: 20 }, d: 1.2, hold: 0.15 }],
});
ANIMS["w:ring_dip"] = { ...ANIMS.dips, props: [{ t: "rings", to: "hands" }] };
def("bench_dip", {
  base: { hip: [99, 114], tr: 0, legs: { n: { a: [160, 164] } }, arms: { n: { h: [100, 124] } } },
  props: [{ t: "bench", r: [40, 128, 64] }],
  keys: [{ p: { hip: [99, 114], tr: 0 }, d: 0.8, hold: 0.4 }, { p: { hip: [104, 144], tr: -2 }, d: 1.2, hold: 0.15 }],
});
def("band_chest_press", {
  base: { hip: [108, 88], tr: 4, legs: { n: { a: [128, 164] }, f: { a: [92, 164] } }, arms: { n: { hb: [-6, 12] } } },
  props: [{ t: "band", from: [28, 52], to: "hands" }],
  keys: [{ p: { arms: { n: { hb: [-6, 12] } } }, d: 0.8, hold: 0.3 }, { p: { arms: { n: { hb: [-4, 57] } } }, d: 1, hold: 0.2 }, { p: { arms: { n: { hb: [-6, 12] } } }, d: 1.2 }],
});

// ---------- Poussée verticale ----------
const ohp = (props, bot, dip) => ({
  base: { ...STAND, arms: { n: bot } },
  props,
  keys: [
    { p: { hip: [110, 88], hd: -6, arms: { n: bot } }, d: 0.9, hold: 0.4 },
    ...(dip ? [{ p: { hip: [110, 97], hd: -6 }, d: 0.45 }, { p: { hip: [110, 86] }, d: 0.25 }] : []),
    { p: { hip: [110, 88], hd: 0, arms: { n: { h: [110, -21] } } }, d: dip ? 0.5 : 1, hold: 0.3 },
  ],
});
def("ohp", ohp([{ t: "bb", at: "hands", r: 14, layer: "back" }], { hb: [2, 12], pole: [0.6, 1] }));
def("push_press", ohp([{ t: "bb", at: "hands", r: 14, layer: "back" }], { hb: [2, 12], pole: [0.6, 1] }, true));
def("w:push_press_db", ohp(DB, { hb: [2, 10], pole: [0.6, 1] }, true));
// Vue de face
const FRONT = { hip: [120, 88], tr: 0, legs: { n: { a: [109, 164] }, f: { a: [131, 164] } } };
const frontPress = (props, botN, botF, topN, topF) => ({
  view: "front", base: { ...FRONT, arms: { n: { h: botN }, f: { h: botF } } },
  props,
  keys: [{ p: { arms: { n: { h: botN }, f: { h: botF } } }, d: 0.8, hold: 0.4 }, { p: { arms: { n: { h: topN }, f: { h: topF } } }, d: 1, hold: 0.3 }, { p: { arms: { n: { h: botN }, f: { h: botF } } }, d: 1.2 }],
});
def("db_ohp", frontPress(DB2F, [76, 20], [164, 20], [104, -20], [136, -20]));
def("arnold_press", frontPress(DB2F, [106, 26], [134, 26], [104, -20], [136, -20]));
ANIMS.arnold_press.base.arms.n.pole = [-0.2, 1]; ANIMS.arnold_press.base.arms.f.pole = [0.2, 1];
def("band_ohp", frontPress([{ t: "band", from: [109, 171], to: "hn" }, { t: "band", from: [131, 171], to: "hf" }], [76, 20], [164, 20], [104, -20], [136, -20]));
def("kb_press", {
  view: "front", base: { ...FRONT, arms: { n: { h: [100, 24], pole: [-0.3, 1] }, f: { h: [140, 92] } } },
  props: [{ t: "kb", at: "hn", dir: [-0.85, 0.5], r: 7.5 }],
  keys: [{ p: { arms: { n: { h: [100, 24], pole: [-0.3, 1] } } }, d: 0.8, hold: 0.4 }, { p: { arms: { n: { h: [102, -20], pole: [-0.3, 1] } } }, d: 1, hold: 0.3 }],
});
def("lateral_raise", {
  view: "front",
  base: { ...FRONT, arms: { n: { k: [-12, -14] }, f: { k: [12, 14] } } },
  props: DB2F,
  keys: [{ p: { arms: { n: { k: [-12, -14] }, f: { k: [12, 14] } } }, d: 1, hold: 0.3 }, { p: { arms: { n: { k: [-86, -82] }, f: { k: [86, 82] } } }, d: 1, hold: 0.3 }],
});
// Pompes piquées : bassin haut, épaules entre le bassin et les mains.
const pike = (hipTop, hipBot, feet, props) => {
  const hand = [150, 167.4];
  const shT = inter(hipTop, 50, hand, 60, [1, -1]), shB = inter(hipBot, 50, hand, 26, [1, -1]);
  return {
    base: { hip: hipTop, tr: trOf(hipTop, shT), legs: { n: feet }, arms: { n: { h: hand } } },
    props,
    keys: [{ p: { hip: hipTop, tr: trOf(hipTop, shT), hd: 0 }, d: 0.9, hold: 0.4 }, { p: { hip: hipBot, tr: trOf(hipBot, shB), hd: 10 }, d: 1.1, hold: 0.15 }],
  };
};
def("pike_pushup", pike([98, 90], [104, 100], { a: [70, 156], ft: 30 }));
def("pike_pushup_elev", pike([100, 76], [106, 88], { a: [52, 118], ft: 20 }, [{ t: "box", r: [8, 126, 52] }]));
def("hspu", {
  base: { hip: [150, 57.4], tr: 180, legs: { n: { rel: [0, 0], ft: 90 } }, arms: { n: { h: [158, 167.4] } } },
  props: [{ t: "wall", x: 162, w: 7 }],
  keys: [{ p: { hip: [150, 57.4] }, d: 0.9, hold: 0.4 }, { p: { hip: [148, 88] }, d: 1.3, hold: 0.15 }],
});

// ---------- Tirage horizontal ----------
const bentRow = (props, bot, top) => ({
  base: { hip: [88, 96], tr: 60, hd: -10, legs: { n: { a: [111, 164] } }, arms: { n: { h: bot } } },
  props,
  keys: [{ p: { arms: { n: { h: bot } } }, d: 1.1, hold: 0.3 }, { p: { arms: { n: { h: top } } }, d: 0.9, hold: 0.3 }],
});
def("bb_row", bentRow([{ t: "bb", at: "hands", r: 18 }], [133, 131], [112, 104]));
def("db_row_2", bentRow([{ t: "dbs", at: "hn", ax: [1, 0] }], [133, 131], [110, 102]));
def("db_row", {
  base: { hip: [90, 84], tr: 82, hd: -8, legs: { n: { a: [98, 164] }, f: { k: [0, -90], ft: 180 } }, arms: { n: { h: [142, 136] }, f: { h: [139, 124] } } },
  props: [{ t: "bench", r: [40, 128, 112] }, { t: "dbs", at: "hn", ax: [1, 0] }],
  keys: [{ p: { arms: { n: { h: [142, 136] } } }, d: 1.1, hold: 0.3 }, { p: { arms: { n: { h: [116, 92] } } }, d: 0.9, hold: 0.3 }],
});
def("chest_row", {
  base: { hip: [82.8, 119.6], tr: 55, hd: -6, legs: { n: { a: [60, 164] } }, arms: { n: { h: [126, 150] } } },
  props: [{ t: "bench", r: [86, 128, 64], inc: 145 }, { t: "db", at: "hn" }],
  keys: [{ p: { arms: { n: { h: [126, 150] } } }, d: 1.1, hold: 0.3 }, { p: { arms: { n: { h: [104, 116] } } }, d: 0.9, hold: 0.3 }],
});
def("kb_row", {
  base: { hip: [100, 98], tr: 62, hd: -8, legs: { n: { a: [74, 164] }, f: { a: [146, 164] } }, arms: { n: { h: [146, 134] }, f: { h: [140, 118] } } },
  props: [{ t: "kb", at: "hn", r: 7.5 }],
  keys: [{ p: { arms: { n: { h: [146, 134] } } }, d: 1.1, hold: 0.3 }, { p: { arms: { n: { h: [118, 100] } } }, d: 0.9, hold: 0.3 }],
});
const RR = { piv: [190, 158], hand: [80, 74] };
const rrTop = trTo(RR.piv, 128, RR.hand, 60, -90, 0), rrBot = trTo(RR.piv, 128, RR.hand, 22, -90, 0);
def("ring_row", {
  base: { piv: { at: RR.piv, l: 78 }, tr: rrTop, legs: { n: { rel: [0, 0], ft: rrTop } }, arms: { n: { h: RR.hand, pole: [0.3, 1] } } },
  props: [{ t: "rings", to: "hands" }],
  keys: [{ p: { tr: rrTop, legs: { n: { rel: [0, 0], ft: rrTop } } }, d: 1.1, hold: 0.3 }, { p: { tr: rrBot, legs: { n: { rel: [0, 0], ft: rrBot } } }, d: 0.9, hold: 0.3 }],
});
def("cable_row", {
  base: { hip: [90, 132], tr: 14, legs: { n: { a: [148, 150] } }, arms: { n: { hb: [-4, 58] } } },
  props: [{ t: "seat", r: [66, 140, 46] }, { t: "pad", r: [152, 132], w: 6, h: 26 }, { t: "cable", from: [196, 146], to: "hands", colx: 4, handle: true }],
  keys: [{ p: { tr: 14, arms: { n: { hb: [-4, 58] } } }, d: 1.1, hold: 0.3 }, { p: { tr: -6, arms: { n: { hb: [-38, 14] } } }, d: 0.9, hold: 0.3 }],
});
def("band_row", {
  base: { ...STAND, legs: { n: { a: [116, 164] }, f: { a: [100, 164] } }, arms: { n: { hb: [-8, 57] } } },
  props: [{ t: "band", from: [214, 52], to: "hands" }],
  keys: [{ p: { arms: { n: { hb: [-8, 57] } } }, d: 1.1, hold: 0.3 }, { p: { arms: { n: { hb: [-36, 8] } } }, d: 0.9, hold: 0.3 }],
});
def("face_pull", {
  base: { ...STAND, legs: { n: { a: [116, 164] }, f: { a: [100, 164] } }, arms: { n: { h: [166, 30], pole: [-0.5, -1] } } },
  props: [{ t: "cable", from: [200, 26], to: "hands", colx: 4 }],
  keys: [{ p: { arms: { n: { h: [166, 30], pole: [-0.5, -1] } } }, d: 1.1, hold: 0.3 }, { p: { arms: { n: { h: [120, 16], pole: [-0.5, -1] } } }, d: 0.9, hold: 0.4 }],
});

// ---------- Tirage vertical ----------
const BAR = [{ t: "bar", r: [112, -34], horiz: true }];
const hangBase = { hip: [106, 78], tr: -4, legs: { n: { rel: [6, -30] } }, arms: { n: { h: [112, -32] } } };
const pull = (props, down = 1.3, holdTop = 0.3) => ({
  base: hangBase,
  props: BAR.concat(props),
  keys: [{ p: { hip: [106, 78], tr: -4, legs: { n: { rel: [6, -30] } } }, d: down, hold: 0.3 }, { p: { hip: [112.7, 33.2], tr: -10, legs: { n: { rel: [10, -40] } } }, d: 1, hold: holdTop }],
});
def(["pullup", "chinup"], pull([]));
def("band_pullup", pull([{ t: "band", from: [112, -32], to: "fn", noAnchor: true }]));
def("negative_pullup", {
  base: hangBase, props: BAR,
  keys: [{ p: { hip: [112.7, 33.2], tr: -10, legs: { n: { rel: [10, -40] } } }, d: 0.6, hold: 0.4 }, { p: { hip: [106, 78], tr: -4, legs: { n: { rel: [6, -30] } } }, d: 4, hold: 0.4, lin: true }],
});
def("lat_pulldown", {
  base: { hip: [100, 120], tr: -12, legs: { n: { a: [142, 164] } }, arms: { n: { h: [101, 12] } } },
  props: [{ t: "seat", r: [78, 128, 44] }, { t: "pad", r: [128, 97], w: 16, h: 9 }, { t: "cable", from: [102, -14], to: "hands", colx: 52, handle: true }],
  keys: [{ p: { tr: -12, arms: { n: { h: [101, 12] } } }, d: 1.2, hold: 0.3 }, { p: { tr: -18, arms: { n: { h: [106, 72] } } }, d: 1, hold: 0.3 }],
});
def("band_pulldown", {
  base: { hip: [106, 120], tr: -4, legs: { n: { k: [8, -90], ft: 180 } }, arms: { n: { h: [110, 14] } } },
  props: [{ t: "band", from: [118, -14], to: "hands" }],
  keys: [{ p: { arms: { n: { h: [110, 14] } } }, d: 1.2, hold: 0.3 }, { p: { arms: { n: { h: [114, 68] } } }, d: 1, hold: 0.3 }],
});

// ---------- Gainage ----------
const plankTr = (() => { // coude au sol sous l'épaule : épaules à 30 + 4 au-dessus du sol
  const f = (tr) => 153.6 + uOf(tr)[1] * 128 - (172 - 4.5 - 30);
  let a = 60, b = 100; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (Math.sign(f(m)) === Math.sign(f(a))) a = m; else b = m; } return r1(a);
})();
def("plank", {
  base: { piv: { at: [30, 153.6], l: 78 }, tr: plankTr, legs: { n: { rel: [0, 0], ft: plankTr } }, arms: { n: { k: [0, 90] } } },
  keys: [{ p: {}, d: 1, hold: 2 }],
});
const mcHip = hipFrom([30, 153.6], 78, PU.tTop);
const MC_STRAIGHT = { a: [30, 153.6], ft: PU.tTop }, MC_BENT = { a: [96, 152], ft: 40 };
def("mountain_climber", {
  base: { hip: mcHip, tr: PU.tTop, legs: { n: MC_BENT, f: MC_STRAIGHT }, arms: { n: { h: [150, 167.4] } } },
  keys: [{ p: { legs: { n: MC_BENT, f: MC_STRAIGHT } }, d: 0.32, hold: 0.04 }, { p: { legs: { n: MC_STRAIGHT, f: MC_BENT } }, d: 0.32, hold: 0.04 }],
});
const supine = { hip: [118, 162], tr: -90 };
const TABLE = { k: [180, 90] };
def("dead_bug", {
  base: { ...supine, legs: { n: TABLE, f: TABLE }, arms: { n: { k: [180, 180] }, f: { k: [180, 180] } } },
  keys: [
    { p: { legs: { n: TABLE, f: TABLE }, arms: { n: { k: [180, 180] }, f: { k: [180, 180] } } }, d: 0.9, hold: 0.2 },
    { p: { legs: { n: TABLE, f: { k: [100, 100] } }, arms: { n: { k: [266, 266] }, f: { k: [180, 180] } } }, d: 1.2, hold: 0.4 },
    { p: { legs: { n: TABLE, f: TABLE }, arms: { n: { k: [180, 180] }, f: { k: [180, 180] } } }, d: 1, hold: 0.2 },
    { p: { legs: { n: { k: [100, 100] }, f: TABLE }, arms: { n: { k: [180, 180] }, f: { k: [266, 266] } } }, d: 1.2, hold: 0.4 },
  ],
});
def("hollow_hold", {
  base: { hip: [112, 160], tr: -76, legs: { n: { k: [104, 104], ft: 90 } }, arms: { n: { k: [-104, -104] } } },
  keys: [{ p: { tr: -76 }, d: 1, hold: 1.2 }, { p: { tr: -78 }, d: 0.8 }],
});
const QUAD = { hip: [92, 126], tr: 90, hd: -6, legs: { n: { k: [0, -90], ft: 180 } }, arms: { n: { h: [142, 167.4] } } };
def("bird_dog", {
  base: QUAD,
  keys: [
    { p: { legs: { n: { k: [0, -90], ft: 180 }, f: { k: [0, -90], ft: 180 } }, arms: { n: { h: [142, 167.4] }, f: { h: [142, 167.4] } } }, d: 0.9, hold: 0.2 },
    { p: { legs: { f: { k: [-91, -91], ft: 180 } }, arms: { n: { k: [93, 93] } } }, d: 1, hold: 1.2 },
    { p: { legs: { n: { k: [0, -90], ft: 180 }, f: { k: [0, -90], ft: 180 } }, arms: { n: { h: [142, 167.4] }, f: { h: [142, 167.4] } } }, d: 0.9, hold: 0.2 },
    { p: { legs: { n: { k: [-91, -91], ft: 180 } }, arms: { f: { k: [93, 93] } } }, d: 1, hold: 1.2 },
  ],
});
const hang = (top, trTop) => ({
  base: { ...hangBase, legs: { n: { k: [2, -4] } } },
  props: BAR,
  keys: [{ p: { tr: -4, hip: [106, 78], legs: { n: { k: [2, -4] } } }, d: 1, hold: 0.3 }, { p: { tr: trTop, hip: [102, 74], legs: { n: top } }, d: 1, hold: 0.3 }],
});
def("hanging_knee_raise", hang({ k: [125, 30] }, -12));
def("toes_to_bar", hang({ k: [168, 168] }, -38));
def("situp", {
  base: { hip: [112, 162], tr: -88, legs: { n: { a: [158, 164] } }, arms: { n: { hb: [-40, 8] } } },
  keys: [{ p: { tr: -88, hd: 0, arms: { n: { hb: [-40, 8] } } }, d: 1, hold: 0.3 }, { p: { tr: -12, hd: 12, arms: { n: { hb: [-12, 58] } } }, d: 1.1, hold: 0.3 }],
});
def("w:crunch", {
  base: { hip: [112, 162], tr: -90, legs: { n: { a: [150, 164] } }, arms: { n: { hb: [12, 4], pole: [0, -1] } } },
  keys: [{ p: { tr: -90, hd: 0 }, d: 0.9, hold: 0.2 }, { p: { tr: -62, hd: 14 }, d: 0.8, hold: 0.4 }],
});
def("v_up", {
  base: { hip: [110, 162], tr: -90, legs: { n: { k: [90, 90], ft: -80 } }, arms: { n: { k: [-90, -90] } } },
  keys: [{ p: { tr: -90, legs: { n: { k: [90, 90], ft: -80 } }, arms: { n: { k: [-90, -90] } } }, d: 1, hold: 0.3 }, { p: { tr: -40, legs: { n: { k: [140, 140], ft: -40 } }, arms: { n: { h: [152, 104] } } }, d: 0.8, hold: 0.3 }],
});
// Planche latérale (vue de face) : coude au sol sous l'épaule basse.
const spTr = (() => { const f = (tr) => { const u = uOf(tr); const lat = [-u[1], u[0]]; return 154 + u[1] * 128 + lat[1] * 17 + 30 - 167.5; }; let a = 55, b = 95; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (Math.sign(f(m)) === Math.sign(f(a))) a = m; else b = m; } return r1(a); })();
def("side_plank", {
  view: "front",
  base: { piv: { at: [36, 154], l: 78 }, tr: spTr, legs: { n: { rel: [0, 0] }, f: { rel: [0, 0] } }, arms: { n: { k: [180, 180] }, f: { k: [0, 90] } } },
  keys: [{ p: {}, d: 1, hold: 2 }],
});
const walk = (props, armsF) => ({
  base: { ...STAND, arms: { n: { h: [112, 97] }, f: armsF || { h: [112, 97] } } },
  props,
  keys: [
    { p: { hip: [110, 89], legs: { n: { a: [126, 164], ft: -8 }, f: { toe: [96, 168.5], ft: 30 } } }, d: 0.32 },
    { p: { hip: [110, 86], legs: { n: { a: [111, 164], ft: 0 }, f: { a: [116, 154], ft: 10 } } }, d: 0.32 },
    { p: { hip: [110, 89], legs: { n: { toe: [96, 168.5], ft: 30 }, f: { a: [126, 164], ft: -8 } } }, d: 0.32 },
    { p: { hip: [110, 86], legs: { n: { a: [116, 154], ft: 10 }, f: { a: [111, 164], ft: 0 } } }, d: 0.32 },
  ],
});
def("farmer_carry", walk([{ t: "dbs", at: "hn", ax: [1, 0] }, { t: "dbs", at: "hf", ax: [1, 0], side: "f" }]));
def("farmer_carry_kb", walk([{ t: "kb", at: "hn", r: 7.5 }, { t: "kb", at: "hf", r: 7.5 }]));
def("suitcase_carry", walk([{ t: "dbs", at: "hn", ax: [1, 0] }]));

// ---------- Bras ----------
const curl = (props, extra = {}) => ({
  base: { ...STAND, ...(extra.base || {}), arms: { n: { k: [-4, -4] } } },
  props,
  keys: [{ p: { arms: { n: { k: [-4, -4] } } }, d: 1.2, hold: 0.3 }, { p: { arms: { n: { k: [-4, 146] } } }, d: 0.9, hold: 0.3 }],
});
def("db_curl", curl([{ t: "db", at: "hn" }]));
def("hammer_curl", curl([{ t: "dbs", at: "hn", perp: true }]));
def("bb_curl", curl([{ t: "bb", at: "hands", r: 13 }]));
def("cable_curl", curl([{ t: "cable", from: [180, 166], to: "hands", colx: 6, handle: true }]));
def("band_curl", curl([{ t: "band", from: "feet", to: "hands" }]));
def("db_oh_ext", {
  base: { ...STAND, arms: { n: { k: [174, -8] } } },
  props: [{ t: "db", at: "hands", r: 7 }],
  keys: [{ p: { arms: { n: { k: [174, -8] } } }, d: 1.2, hold: 0.3 }, { p: { arms: { n: { k: [174, 172] } } }, d: 0.9, hold: 0.3 }],
});
def("skull_crusher", {
  base: { ...benchBody, arms: { n: { k: [-168, -168] } } },
  props: [{ t: "bench", r: [40, 128, 105] }, { t: "db", at: "hn", r: 7 }],
  keys: [{ p: { arms: { n: { k: [-168, -168] } } }, d: 0.9, hold: 0.3 }, { p: { arms: { n: { k: [-168, -80] } } }, d: 1.3, hold: 0.2 }],
});
const pushdown = (props) => ({
  base: { ...STAND, tr: 8, arms: { n: { k: [-4, 118] } } },
  props,
  keys: [{ p: { arms: { n: { k: [-4, 118] } } }, d: 1.2, hold: 0.2 }, { p: { arms: { n: { k: [-4, 2] } } }, d: 0.9, hold: 0.3 }],
});
def("cable_pushdown", pushdown([{ t: "cable", from: [150, -14], to: "hands", colx: 6, handle: true }]));
def("band_pushdown", pushdown([{ t: "band", from: [146, -14], to: "hands" }]));

// ---------- Mollets ----------
const calf = (far) => ({
  base: { hip: [110, 88], tr: 0, legs: { n: { toe: [124, 168.5], ft: 0 }, f: far || { toe: [124, 168.5], ft: 0 } }, arms: { n: HANG } },
  keys: [
    { p: { hip: [110, 88], legs: { n: { toe: [124, 168.5], ft: 0 }, ...(far ? {} : { f: { toe: [124, 168.5], ft: 0 } }) } }, d: 1, hold: 0.3 },
    { p: { hip: [113, 81.5], legs: { n: { toe: [124, 168.5], ft: 32 }, ...(far ? {} : { f: { toe: [124, 168.5], ft: 32 } }) } }, d: 0.8, hold: 0.6 },
  ],
});
def("calf_raise", calf());
def("sl_calf_raise", calf({ k: [10, -70], ft: 40 }));

// ---------- WOD ----------
const thruster = (props, rack) => ({
  base: { ...STAND, tr: 3, arms: { n: rack } },
  props,
  keys: [
    { p: { hip: [110, 88], tr: 3, arms: { n: rack } }, d: 0.6, hold: 0.2 },
    { p: { hip: [90, 129], tr: 22 }, d: 1 },
    { p: { hip: [110, 88], tr: -2, arms: { n: { h: [110, -21] } } }, d: 0.8, hold: 0.25 },
  ],
});
def("w:thruster", thruster([{ t: "bb", at: "hands", r: 14, layer: "back" }], RACK));
def("w:db_thruster", thruster(DB, { hb: [0, 9], pole: [0.6, 1] }));
def("w:db_front_squat", withProps(squat({ hip: [90, 129], tr: 22 }, { top: { hb: [0, 9], pole: [0.6, 1] } }), DB));
def("w:wall_ball", {
  base: { ...STAND, arms: { n: { hb: [-10, 18] } }, bo: [0, 0] },
  props: [{ t: "wall", x: 220, w: 8 }, { t: "target", r: [208, -30, 12, 12] }, { t: "ball", at: "hands", poff: "bo" }],
  keys: [
    { p: { hip: [110, 88], tr: 0, arms: { n: { hb: [-10, 18] } }, bo: [0, 0] }, d: 0.5, hold: 0.1 },
    { p: { hip: [88, 128], tr: 30 }, d: 0.9 },
    { p: { hip: [110, 86], tr: -4, arms: { n: { h: [150, -12] } }, bo: [0, 0] }, d: 0.5 },
    { p: { bo: [52, -14] }, d: 0.35, hold: 0.1 },
    { p: { bo: [0, 0] }, d: 0.45 },
  ],
});
const PU_TOP = { piv: { at: [30, 153.6], l: 78 }, tr: PU.tTop, legs: { n: { rel: [0, 0], ft: PU.tTop } }, arms: { n: { h: [150, 167.4] } } };
const BP_SQUAT = { hip: [96, 122], tr: 62, legs: { n: { a: [111, 164], ft: 0 } }, arms: { n: { h: [146, 167.4] } } };
def("w:burpee", {
  base: { ...STAND },
  keys: [
    { p: { ...STAND, arms: { n: HANG } }, d: 0.5, hold: 0.1 },
    { p: BP_SQUAT, d: 0.5 },
    { p: PU_TOP, d: 0.35, hold: 0.1 },
    { p: { tr: 89 }, d: 0.5 },
    { p: { tr: PU.tTop }, d: 0.45 },
    { p: BP_SQUAT, d: 0.35 },
    { p: { hip: [110, 70], tr: -2, arms: { n: { h: [114, -39] } }, legs: { n: { a: [112, 146], ft: 35 } } }, d: 0.4 },
  ],
});
def("w:burpee_step", { ...ANIMS["w:burpee"], keys: ANIMS["w:burpee"].keys.slice(0, 6).concat([{ p: { ...STAND, arms: { n: HANG } }, d: 0.7 }]).slice(1) });
def("w:box_jump", {
  base: { hip: [100, 88], tr: 0, legs: { n: { a: [101, 164] } }, arms: { n: { h: [102, 97] } } },
  props: [{ t: "box", r: [140, 128, 64] }],
  keys: [
    { p: { hip: [100, 88], tr: 0, legs: { n: { a: [101, 164], ft: 0 } }, arms: { n: { h: [102, 97] } } }, d: 0.9, hold: 0.3 },
    { p: { hip: [86, 112], tr: 30, arms: { n: { h: [64, 116] } } }, d: 0.5 },
    { p: { hip: [132, 66], tr: 12, legs: { n: { a: [146, 118], ft: 20 } }, arms: { n: { h: [176, 30] } } }, d: 0.35 },
    { p: { hip: [152, 98], tr: 30, legs: { n: { a: [162, 122], ft: 0 } }, arms: { n: { h: [196, 80] } } }, d: 0.3, hold: 0.1 },
    { p: { hip: [162, 46], tr: 0, legs: { n: { a: [163, 122] } }, arms: { n: { h: [164, 55] } } }, d: 0.6, hold: 0.4 },
  ],
});
def("w:db_snatch", {
  base: { hip: [82, 112], tr: 52, hd: -8, legs: { n: { a: [111, 164] } }, arms: { n: { h: [114, 150] }, f: { h: [96, 120] } } },
  props: [{ t: "db", at: "hn" }],
  keys: [
    { p: { hip: [82, 112], tr: 52, hd: -8, arms: { n: { h: [114, 150] }, f: { h: [96, 120] } } }, d: 0.8, hold: 0.3 },
    { p: { hip: [110, 86], tr: -4, hd: 0, arms: { n: { h: [120, 56] }, f: { h: [100, 98] } } }, d: 0.4 },
    { p: { hip: [108, 96], tr: 2, arms: { n: { h: [112, -12] } } }, d: 0.3 },
    { p: { hip: [110, 88], tr: 0, arms: { n: { h: [110, -21] } } }, d: 0.5, hold: 0.3 },
    { p: { arms: { n: { h: [122, 36] } } }, d: 0.6 },
  ],
});
def("w:power_clean", {
  base: { ...DL.base },
  props: [{ t: "bb", at: "hands", r: 18 }],
  keys: [
    { p: { ...DL.base }, d: 0.8, hold: 0.4 },
    { p: { hip: [83.6, 100.4], tr: 45, hd: -6, arms: { n: { h: [116, 124] } } }, d: 0.45 },
    { p: { hip: [112, 86], tr: -6, hd: 0, arms: { n: { h: [118, 76] } }, legs: { n: { a: [111, 160], ft: 12 } } }, d: 0.3 },
    { p: { hip: [100, 106], tr: 12, arms: { n: RACK }, legs: { n: { a: [111, 164], ft: 0 } } }, d: 0.25, hold: 0.2 },
    { p: { hip: [110, 88], tr: 3 }, d: 0.6, hold: 0.3 },
  ],
});
def("w:sdhp", {
  base: { hip: [84, 116], tr: 48, hd: -6, legs: { n: { a: [111, 164] } }, arms: { n: { h: [116, 146] } } },
  props: [{ t: "bb", at: "hands", r: 16 }],
  keys: [{ p: { hip: [84, 116], tr: 48, hd: -6, arms: { n: { h: [116, 146] } } }, d: 0.9, hold: 0.3 }, { p: { hip: [110, 88], tr: -4, hd: 0, arms: { n: { h: [124, 30], pole: [-0.2, -1] } } }, d: 0.7, hold: 0.3 }],
});
def("w:sdhp_kb", { ...ANIMS["w:sdhp"], props: [{ t: "kb", at: "hands", r: 8 }] });
def("w:slam", {
  base: { ...STAND, arms: { n: { h: [116, -20] } }, bo: [0, -12] },
  props: [{ t: "ball", at: "hands", poff: "bo", r: 12 }],
  keys: [
    { p: { hip: [110, 88], tr: -4, arms: { n: { h: [116, -20] } }, bo: [0, -12] }, d: 0.8, hold: 0.2 },
    { p: { hip: [88, 116], tr: 52, arms: { n: { h: [146, 142] } }, bo: [0, 10] }, d: 0.35, hold: 0.25 },
  ],
});
def("w:jump_lunge", {
  base: { hip: [97, 124], tr: 4, legs: { n: { a: [132, 164] }, f: BACKFOOT(62) }, arms: { n: lungeArms } },
  keys: [
    { p: { hip: [97, 124], legs: { n: { a: [132, 164] }, f: BACKFOOT(62) } }, d: 0.45, hold: 0.15 },
    { p: { hip: [98, 76], legs: { n: { a: [112, 148] }, f: { a: [92, 150] } } }, d: 0.32 },
    { p: { hip: [97, 124], legs: { n: BACKFOOT(62), f: { a: [132, 164] } } }, d: 0.32, hold: 0.15 },
    { p: { hip: [98, 76], legs: { n: { a: [112, 148] }, f: { a: [92, 150] } } }, d: 0.32 },
  ],
});
const ropeJump = (hop, turns) => ({
  base: { ...STAND, arms: { n: { h: [124, 84] } }, rp: 0 },
  props: [{ t: "rope", layer: "front" }],
  keys: [
    { p: { rp: 0, hip: [110, 88], legs: { n: { a: [111, 164], ft: 0 } } }, d: 0 },
    { p: { rp: 90 * turns, hip: [110, 88 - hop], legs: { n: { a: [111, 164 - hop], ft: 20 } } }, d: 0.15 * turns, lin: true },
    { p: { rp: 180 * turns, hip: [110, 88 - hop * 1.2], legs: { n: { a: [111, 164 - hop * 1.2], ft: 24 } } }, d: 0.15 * turns, lin: true },
    { p: { rp: 270 * turns, hip: [110, 88 - hop], legs: { n: { a: [111, 164 - hop], ft: 20 } } }, d: 0.15 * turns, lin: true },
    { p: { rp: 360 * turns, hip: [110, 88], legs: { n: { a: [111, 164], ft: 0 } } }, d: 0.15 * turns, lin: true },
  ],
});
def("w:rope", ropeJump(7, 1));
def("w:du", ropeJump(12, 2));
def("w:row", {
  base: { hip: [86, 132], tr: 24, legs: { n: { a: [142, 146], ft: -30 } }, arms: { n: { h: [152, 118] } } },
  props: [{ t: "rail", a: [24, 146], b: [214, 146], w: 4, cls: "gear" }, { t: "seatm", at: "hip" }, { t: "pad", r: [196, 108], w: 18, h: 38 }, { t: "cable", from: [196, 124], to: "hands", colx: -40 }],
  keys: [
    { p: { hip: [86, 132], tr: 24, arms: { n: { h: [152, 118] } } }, d: 0.8, hold: 0.1 },
    { p: { hip: [64, 132], tr: 20, arms: { n: { h: [128, 120] } } }, d: 0.45 },
    { p: { hip: [62, 132], tr: -22, arms: { n: { hb: [-36, 14] } } }, d: 0.4, hold: 0.05 },
    { p: { hip: [62, 132], tr: 18, arms: { n: { h: [126, 122] } } }, d: 0.45 },
  ],
});
ANIMS["w:row"].props[3] = { t: "cable", from: [196, 124], to: "hands", colx: -100 };
const bikeKeys = (c, rr, arms) => Array.from({ length: 8 }, (_, i) => {
  const a = (i + 1) * 45 * R;
  const pn = [r1(c[0] + Math.cos(a) * rr), r1(c[1] + Math.sin(a) * rr)], pf = [r1(c[0] - Math.cos(a) * rr), r1(c[1] - Math.sin(a) * rr)];
  return { p: { legs: { n: { a: pn, ft: 8 }, f: { a: pf, ft: 8 } }, ...(arms ? { arms: arms(i) } : {}) }, d: 0.14, lin: true };
});
const BIKE_C = [126, 140];
def("w:bike", {
  base: { hip: [100, 96], tr: 26, legs: { n: { a: [142, 140] }, f: { a: [110, 140] } }, arms: { n: { h: [162, 74] } } },
  props: [{ t: "seatm", at: [100, 96] }, { t: "rail", a: [100, 110], b: BIKE_C, w: 5, cls: "gear" }, { t: "rail", a: BIKE_C, b: [160, 74], w: 5, cls: "gear" }, { t: "rail", a: [80, 172], b: [180, 172], w: 5, cls: "gear" }, { t: "crank", c: BIKE_C }],
  keys: bikeKeys(BIKE_C, 15),
});
def("w:airbike", { ...ANIMS["w:bike"], keys: bikeKeys(BIKE_C, 15, (i) => ({ n: { h: [i % 8 < 4 ? 172 - (i % 4) * 6 : 154 + (i % 4) * 6, 72] }, f: { h: [i % 8 < 4 ? 154 + (i % 4) * 6 : 172 - (i % 4) * 6, 72] } })) });
const runArms = (a, b) => ({ n: { k: a }, f: { k: b } });
def("w:run", {
  base: { hip: [110, 86], tr: 8, legs: { n: { a: [124, 164] }, f: { a: [92, 150] } }, arms: runArms([-30, 60], [30, 120]) },
  keys: [
    { p: { hip: [110, 86], legs: { n: { a: [124, 164], ft: -6 }, f: { a: [84, 140], ft: 40 } }, arms: runArms([-30, 60], [30, 120]) }, d: 0.18 },
    { p: { hip: [110, 80], legs: { n: { a: [96, 150], ft: 30 }, f: { a: [118, 146], ft: 10 } }, arms: runArms([0, 90], [0, 90]) }, d: 0.18 },
    { p: { hip: [110, 86], legs: { n: { a: [84, 140], ft: 40 }, f: { a: [124, 164], ft: -6 } }, arms: runArms([30, 120], [-30, 60]) }, d: 0.18 },
    { p: { hip: [110, 80], legs: { n: { a: [118, 146], ft: 10 }, f: { a: [96, 150], ft: 30 } }, arms: runArms([0, 90], [0, 90]) }, d: 0.18 },
  ],
});
def("w:ski", {
  base: { ...STAND, arms: { n: { h: [134, -16] } } },
  props: [{ t: "cable", from: [160, -34], to: "hands", colx: 30, handle: true }],
  keys: [{ p: { hip: [110, 88], tr: 0, arms: { n: { h: [134, -16] } } }, d: 0.9, hold: 0.1 }, { p: { hip: [96, 104], tr: 42, arms: { n: { h: [118, 126] } } }, d: 0.5, hold: 0.1 }],
});

// ---------- Échauffement et étirements ----------
def("m:jumping_jacks", {
  view: "front",
  base: { ...FRONT, arms: { n: { k: [-8, -8] }, f: { k: [8, 8] } } },
  keys: [
    { p: { hip: [120, 88], legs: { n: { a: [109, 164] }, f: { a: [131, 164] } }, arms: { n: { k: [-8, -8] }, f: { k: [8, 8] } } }, d: 0.32 },
    { p: { hip: [120, 82], legs: { n: { a: [92, 158] }, f: { a: [148, 158] } }, arms: { n: { k: [-168, -172] }, f: { k: [168, 172] } } }, d: 0.32 },
  ],
});
def("m:arm_circles", {
  view: "front",
  base: { ...FRONT, arms: { n: { k: [-90, -90] }, f: { k: [90, 90] } } },
  keys: [0, 1, 2, 3, 4].map((i) => ({ p: { arms: { n: { h: [r1(103 - 52 + Math.cos(i * 90 * R) * -8), r1(38 + Math.sin(i * 90 * R) * 8)] }, f: { h: [r1(137 + 52 + Math.cos(i * 90 * R) * 8), r1(38 + Math.sin(i * 90 * R) * 8)] } } }, d: i ? 0.3 : 0, lin: true })),
});
def("m:inchworm", {
  base: { hip: [96, 92], tr: 120, hd: 0, legs: { n: { a: [96, 164] } }, arms: { n: { h: [126, 167.4] } } },
  keys: [
    { p: { hip: [96, 92], tr: 120, legs: { n: { a: [96, 164] } }, arms: { n: { h: [126, 167.4] } } }, d: 0.9, hold: 0.2 },
    { p: { hip: [104, 112], tr: 90, arms: { n: { h: [170, 167.4] } } }, d: 1 },
    { p: { piv: { at: [92, 153.6], l: 78 }, tr: trTo([92, 153.6], 128, [212, 167.4], 60, 40, 100), legs: { n: { rel: [0, 0], ft: 70 } }, arms: { n: { h: [212, 167.4] } } }, d: 1, hold: 0.4 },
  ],
});
def("m:leg_swings", {
  base: { ...STAND, legs: { n: { k: [0, 0] }, f: { a: [111, 164] } }, arms: { n: { h: [112, 97] } } },
  keys: [{ p: { legs: { n: { k: [-30, -22], ft: 10 } } }, d: 0.55 }, { p: { legs: { n: { k: [62, 56], ft: -10 } } }, d: 0.6 }],
});
def("m:squat_hold", { base: { hip: [92, 136], tr: 22, legs: { n: { a: [111, 164] } }, arms: { n: { hb: [-28, 26] } } }, keys: [{ p: {}, d: 1, hold: 1.5 }, { p: { hip: [92, 134] }, d: 1 }] });
def("m:high_knees", {
  base: { ...STAND, arms: runArms([-20, 70], [20, 110]) },
  keys: [
    { p: { hip: [110, 86], legs: { n: { k: [92, 0], ft: 20 }, f: { a: [111, 164], ft: 0 } }, arms: runArms([20, 110], [-20, 70]) }, d: 0.22 },
    { p: { hip: [110, 86], legs: { n: { a: [111, 164], ft: 0 }, f: { k: [92, 0], ft: 20 } }, arms: runArms([-20, 70], [20, 110]) }, d: 0.22 },
  ],
});
def("m:hip_flexor", { base: { hip: [96, 120], tr: -4, legs: { n: { a: [138, 164] }, f: { k: [-30, -90], ft: 180 } }, arms: { n: { hb: [-44, 6] } } }, keys: [{ p: { hip: [96, 120] }, d: 1, hold: 1 }, { p: { hip: [104, 122] }, d: 1.2, hold: 1 }] });
def("m:hamstring", { base: { hip: [94, 96], tr: 40, legs: { n: { a: [150, 160], ft: -55 }, f: { a: [96, 164] } }, arms: { n: { h: [140, 136] } } }, keys: [{ p: { tr: 30 }, d: 1, hold: 0.5 }, { p: { tr: 48 }, d: 1.4, hold: 1 }] });
def("m:quad", { base: { hip: [110, 88], tr: 0, legs: { n: { k: [-6, 186], ft: 180 }, f: { a: [111, 164] } }, arms: { n: { h: [100, 96] }, f: { h: [152, 64] } } }, props: [{ t: "wall", x: 156, w: 7 }], keys: [{ p: {}, d: 1, hold: 2 }] });
def("m:child_pose", { base: { hip: [84, 140], tr: 104, hd: 0, legs: { n: { k: [60, -90], ft: 180 } }, arms: { n: { k: [-76, -90] } } }, keys: [{ p: { hip: [84, 140] }, d: 1.4, hold: 0.4 }, { p: { hip: [84, 138] }, d: 1.4, hold: 0.4 }] });
def("m:lat_stretch", { ...ANIMS["m:child_pose"], base: { ...ANIMS["m:child_pose"].base, arms: { n: { k: [82, 88] } } } });
def("m:calf_wall", { base: { hip: [116, 92], tr: 24, legs: { n: { a: [138, 164] }, f: { a: [76, 164] } }, arms: { n: { h: [176, 64] } } }, props: [{ t: "wall", x: 180, w: 7 }], keys: [{ p: { hip: [116, 92] }, d: 1, hold: 1 }, { p: { hip: [122, 94] }, d: 1.2, hold: 1 }] });
def("m:cat_cow", { base: { ...QUAD, legs: { n: { k: [0, -90], ft: 180 } } }, keys: [{ p: { hd: 26, hip: [92, 126], tr: 90 }, d: 1.2, hold: 0.3 }, { p: { hd: -30, hip: [92, 122], tr: 96 }, d: 1.2, hold: 0.3 }] });
def("m:scap_pushup", { ...PU, keys: [{ p: { tr: PU.tTop }, d: 0.7, hold: 0.2 }, { p: { tr: r1(PU.tTop + 4) }, d: 0.7, hold: 0.2 }] });
def("m:ankle_rock", { base: { hip: [96, 120], tr: 0, legs: { n: { a: [130, 164] }, f: { k: [-10, -90], ft: 180 } }, arms: { n: { h: [138, 122] } } }, keys: [{ p: { hip: [96, 120] }, d: 0.9, hold: 0.2 }, { p: { hip: [110, 122] }, d: 0.9, hold: 0.4 }] });
def("m:band_dislocate", {
  base: { ...STAND, arms: { n: { k: [20, 20] } } },
  keys: [{ p: { arms: { n: { k: [20, 20] } } }, d: 0.2 }, { p: { arms: { n: { k: [100, 100] } } }, d: 0.8, lin: true }, { p: { arms: { n: { k: [180, 180] } } }, d: 0.8, lin: true }, { p: { arms: { n: { k: [260, 262] } } }, d: 0.8, lin: true, hold: 0.3 }, { p: { arms: { n: { k: [180, 180] } } }, d: 0.8, lin: true }, { p: { arms: { n: { k: [100, 100] } } }, d: 0.8, lin: true }],
});
def("m:breathing", { base: { hip: [130, 162], tr: -90, legs: { n: { a: [168, 164] } }, arms: { n: { hb: [-34, 12] } } }, keys: [{ p: { hd: 0 }, d: 4, hold: 0 }, { p: { hd: 4 }, d: 6 }] });

// ---------- Vue de face (suite) ----------
// Russian twist : assis, vu de face, les mains vont toucher le sol d'un côté puis de l'autre.
const SEATED = { hip: [120, 150], tr: 0, legs: { n: { a: [104, 164], pole: [-1, -1] }, f: { a: [136, 164], pole: [1, -1] } } };
def("russian_twist", {
  view: "front",
  base: { ...SEATED, arms: { n: { h: [100, 140] }, f: { h: [106, 140] } } },
  keys: [
    { p: { tr: -12, arms: { n: { h: [84, 150] }, f: { h: [92, 150] } } }, d: 0.7, hold: 0.15 },
    { p: { tr: 12, arms: { n: { h: [148, 150] }, f: { h: [156, 150] } } }, d: 0.9, hold: 0.15 },
  ],
});
// Y-T-W : allongé sur le ventre, vu de dessus (même dessin qu'une vue de face) ; seuls les bras bougent.
const YTW = (n, f) => ({ arms: { n: { k: n }, f: { k: f } } });
def("ytw", {
  view: "front", base: { ...FRONT, ...YTW([-150, -150], [150, 150]) },
  keys: [
    { p: YTW([-150, -150], [150, 150]), d: 0.8, hold: 1.2 },
    { p: YTW([-90, -90], [90, 90]), d: 0.8, hold: 1.2 },
    { p: YTW([-50, -150], [50, 150]), d: 0.8, hold: 1.2 },
  ],
});
