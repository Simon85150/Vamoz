// Vamoz — briques d'interface : création d'éléments, icônes, feuilles, sons, écran allumé.
import { t, locale, num } from "./i18n.js";

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "style" && typeof v === "object") { for (const [pk, pv] of Object.entries(v)) { if (pv === null || pv === undefined) continue; if (pk.startsWith("--")) el.style.setProperty(pk, pv); else el.style[pk] = pv; } }
      else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === "html") el.innerHTML = v;
      else if (k === "dataset") Object.assign(el.dataset, v);
      else if (v === true) el.setAttribute(k, "");
      else el.setAttribute(k, v);
    }
  }
  append(el, kids);
  return el;
}
// Ajoute des enfants en ignorant null / false (contrairement à Element.append qui écrirait « null »).
export const put = (el, ...kids) => { append(el, kids); return el; };
function append(el, kids) {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    if (Array.isArray(k)) append(el, k);
    else if (k instanceof Node) el.appendChild(k);
    else el.appendChild(document.createTextNode(String(k)));
  }
}

const P = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/>',
  history: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/><path d="M12 8v4.5l3 2"/>',
  people: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="16.8" cy="9.5" r="2.4"/><path d="M15.8 14.2c2.3.2 4 1.8 4.6 4.8"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  swap: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.1"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
  pause: '<path d="M8 5.5v13M16 5.5v13" stroke-width="3"/>',
  next: '<path d="M6 6l8 6-8 6z" fill="currentColor"/><path d="M18 6v12"/>',
  prev: '<path d="M18 6l-8 6 8 6z" fill="currentColor"/><path d="M6 6v12"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  chevron: '<path d="M9 5.5 15.5 12 9 18.5"/>',
  back: '<path d="M15 5.5 8.5 12 15 18.5"/>',
  edit: '<path d="M14.5 5.5l4 4L9 19H5v-4z"/>',
  trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>',
  dumbbell: '<path d="M3.5 9.5v5M6.5 7.5v9M17.5 7.5v9M20.5 9.5v5M6.5 12h11"/>',
  bike: '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-8h5l3 8M10 8l2.5 8H6M14 5.5h2.5"/>',
  board: '<rect x="3.5" y="4.5" width="17" height="12" rx="1.5"/><path d="M8 20l2-3.5M16 20l-2-3.5M7 9h6M7 12h9"/>',
  timer: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M9.5 3h5"/>',
  bolt: '<path d="M13 3 5.5 13.5H11L10 21l8-11h-6z"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="1.5"/><path d="M15.5 8.5v-3a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
  upload: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 19.5h14"/>',
  heart: '<path d="M12 19.5s-7.5-4.3-7.5-9.6A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 2.3c0 5.3-7.5 9.6-7.5 9.6z"/>',
  flag: '<path d="M6 21V4M6 4.5h11l-2 4 2 4H6"/>',
  pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  refresh: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/>',
  minus: '<path d="M5 12h14"/>',
  pair: '<path d="M4 8.5h16M4 15.5h16"/><path d="M6.5 6v5M17.5 6v5M6.5 13v5M17.5 13v5"/>',
  star: '<path d="M12 3.6l2.55 5.2 5.7.83-4.13 4.02.98 5.68L12 16.65l-5.1 2.68.98-5.68-4.13-4.02 5.7-.83z"/>',
};
export function icon(name, size = 22, cls = "") {
  const s = document.createElement("span");
  s.className = "ic " + cls;
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${P[name] || ""}</svg>`;
  return s;
}

// ---------- Toast ----------
let toastEl = null, toastT = null;
export function toast(msg) {
  if (!toastEl) { toastEl = h("div", { class: "toast", role: "status", "aria-live": "polite" }); document.body.appendChild(toastEl); }
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastT);
  toastT = setTimeout(() => toastEl.classList.remove("show"), 2600);
}

// ---------- Feuille (modale du bas) ----------
export function sheet({ title, body, actions = [], onClose }) {
  const close = () => { wrap.classList.remove("open"); setTimeout(() => wrap.remove(), 200); document.removeEventListener("keydown", onKey); onClose && onClose(); };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  const panel = h("div", { class: "sheet", role: "dialog", "aria-modal": "true", "aria-label": title || "" },
    h("div", { class: "sheet-grip" }),
    title ? h("div", { class: "sheet-head" }, h("h2", null, title), h("button", { class: "icon-btn", "aria-label": t("Fermer"), onclick: close }, icon("close"))) : null,
    h("div", { class: "sheet-body" }, body),
    actions.length ? h("div", { class: "sheet-actions" }, actions.map((a) => h("button", { class: "btn " + (a.kind || ""), onclick: () => { const r = a.onClick && a.onClick(close); if (r !== false) close(); } }, a.label))) : null,
  );
  const wrap = h("div", { class: "sheet-wrap", onclick: (e) => { if (e.target === wrap) close(); } }, panel);
  document.body.appendChild(wrap);
  document.addEventListener("keydown", onKey);
  requestAnimationFrame(() => wrap.classList.add("open"));
  const f = panel.querySelector("input, textarea, button.btn");
  if (f && f.tagName !== "BUTTON") setTimeout(() => f.focus(), 250);
  return close;
}

export function confirmSheet(title, text, okLabel = null, danger = false) {
  return new Promise((resolve) => {
    let done = false;
    sheet({
      title, body: h("p", { class: "muted" }, text),
      actions: [
        { label: t("Annuler"), kind: "ghost", onClick: () => { done = true; resolve(false); } },
        { label: okLabel || t("Confirmer"), kind: danger ? "danger" : "primary", onClick: () => { done = true; resolve(true); } },
      ],
      onClose: () => { if (!done) resolve(false); },
    });
  });
}

// ---------- Contrôles ----------
export function chips({ options, value, multi = false, onChange, small = false, label }) {
  const sel = new Set(multi ? value || [] : [value]);
  const box = h("div", { class: "chips" + (small ? " small" : ""), role: multi ? "group" : "radiogroup", "aria-label": label || null });
  const render = () => {
    box.textContent = "";
    for (const o of options) {
      const on = sel.has(o.k);
      box.appendChild(h("button", {
        class: "chip" + (on ? " on" : ""), type: "button", role: multi ? "checkbox" : "radio", "aria-checked": on ? "true" : "false", disabled: o.disabled,
        onclick: () => {
          if (multi) { on ? sel.delete(o.k) : sel.add(o.k); onChange([...sel]); }
          else { sel.clear(); sel.add(o.k); onChange(o.k); }
          render();
        },
      }, o.dot ? h("span", { class: "dot", style: { background: o.dot } }) : null, o.n));
    }
  };
  render();
  return box;
}

export function stepper({ value, min = 0, max = 999, step = 1, onChange, format = (v) => v, label, id }) {
  let v = value;
  const out = h("output", { class: "stepper-val", "aria-live": "polite", id: id || null }, format(v));
  const set = (nv) => { v = Math.max(min, Math.min(max, Math.round(nv * 100) / 100)); out.textContent = format(v); onChange(v); };
  return h("div", { class: "stepper", role: "group", "aria-label": label || null },
    h("button", { type: "button", class: "icon-btn", "aria-label": t("Moins"), onclick: () => set(v - step) }, icon("minus")),
    out,
    h("button", { type: "button", class: "icon-btn", "aria-label": t("Plus"), onclick: () => set(v + step) }, icon("plus")),
  );
}

export function toggle({ value, onChange, label, id }) {
  const b = h("button", { type: "button", class: "switch" + (value ? " on" : ""), role: "switch", "aria-checked": value ? "true" : "false", "aria-label": label, id: id || null,
    onclick: () => { value = !value; b.classList.toggle("on", value); b.setAttribute("aria-checked", value ? "true" : "false"); onChange(value); } }, h("span"));
  return b;
}

export function field(label, control, hint, forId) {
  return h("div", { class: "field" }, h("label", { class: "field-label", for: forId || null }, label), control, hint ? h("div", { class: "hint" }, hint) : null);
}

export function numInput({ value, onChange, placeholder, step = "any", id, suffix, min, max }) {
  const inp = h("input", { type: "number", inputmode: "decimal", step, id, placeholder: placeholder || "", value: value === null || value === undefined ? "" : String(value), min: min ?? null, max: max ?? null });
  inp.addEventListener("input", () => {
    const raw = inp.value.replace(",", ".");
    const n = raw === "" ? null : Number(raw);
    onChange(n === null || isNaN(n) ? null : n);
  });
  return suffix ? h("div", { class: "input-suffix" }, inp, h("span", null, suffix)) : inp;
}

export function avatar(p, size = 32) {
  const initial = (p.name || "?").trim().charAt(0).toUpperCase() || "?";
  return h("span", { class: "avatar", style: { background: p.color, width: size + "px", height: size + "px", fontSize: Math.round(size * 0.46) + "px" }, "aria-hidden": "true" }, initial);
}

// ---------- Sons (bips générés, aucune musique) ----------
let ac = null;
export let soundOn = true;
export const setSound = (v) => { soundOn = v; };
export function unlockAudio() {
  try {
    if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (C) ac = new C(); }
    if (ac && ac.state === "suspended") ac.resume();
  } catch (e) { /* pas de son */ }
}
export function beep(freq = 880, dur = 0.12, vol = 0.25) {
  if (!soundOn || !ac) return;
  try {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "square"; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(); o.stop(ac.currentTime + dur + 0.02);
  } catch (e) { /* rien */ }
}
export const beepTick = () => beep(740, 0.09, 0.2);
export const beepGo = () => { beep(1175, 0.35, 0.3); vibrate([200]); };
export function vibrate(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* non supporté */ } }

// ---------- Écran allumé ----------
let lock = null, wantLock = false;
export async function keepAwake(on) {
  wantLock = on;
  try {
    if (on && "wakeLock" in navigator && !lock) { lock = await navigator.wakeLock.request("screen"); lock.addEventListener("release", () => { lock = null; }); }
    if (!on && lock) { await lock.release(); lock = null; }
  } catch (e) { lock = null; }
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && wantLock) keepAwake(true); });

// ---------- Formats ----------
export const fr = (x, d = 1) => num(Math.round(x * 10 ** d) / 10 ** d, d);
export function dateFr(iso, withDay = true) {
  const d = new Date(iso);
  return d.toLocaleDateString(locale(), withDay ? { weekday: "short", day: "numeric", month: "short" } : { day: "numeric", month: "short" });
}
// « aujourd’hui », « hier », « il y a 3 jours », « la semaine dernière »… dans la langue courante.
export function ago(iso) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  const rtf = new Intl.RelativeTimeFormat(locale(), { numeric: "auto" });
  if (days < 7) return rtf.format(-Math.max(0, days), "day");
  return rtf.format(-Math.floor(days / 7), "week");
}
