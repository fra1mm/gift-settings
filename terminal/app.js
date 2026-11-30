/* Gift Terminal: клиент. Все данные приходят с локального server.py (только чтение). */
"use strict";

/* ============================== утилиты ============================== */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem("gt-" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("gt-" + k, JSON.stringify(v)); } catch (e) {} },
};
const nf = (d) => new Intl.NumberFormat("ru-RU", {minimumFractionDigits: d, maximumFractionDigits: d});
const num = (v, d = 2) => v == null || isNaN(v) ? "—" : nf(d).format(v);
const pct = (v, d = 1, sign = true) => v == null || isNaN(v) ? "—" : (sign && v > 0 ? "+" : "") + nf(d).format(v) + "%";
const dt = (ts, withYear) => ts ? new Date(ts * 1000).toLocaleString("ru-RU", {day: "2-digit", month: "2-digit", ...(withYear ? {year: "2-digit"} : {}), hour: "2-digit", minute: "2-digit"}) : "—";
const tm = ts => ts ? new Date(ts * 1000).toLocaleTimeString("ru-RU", {hour: "2-digit", minute: "2-digit"}) : "—";
const ago = ts => {
  if (!ts) return "—";
  const s = Math.max(0, Date.now() / 1000 - ts);
  if (s < 60) return "только что";
  if (s < 3600) return Math.floor(s / 60) + " мин назад";
  if (s < 86400) return Math.floor(s / 3600) + " ч назад";
  return Math.floor(s / 86400) + " дн назад";
};
const dur = s => {
  if (s == null) return "—";
  if (s < 3600) return Math.round(s / 60) + " мин";
  if (s < 86400) return nf(1).format(s / 3600) + " ч";
  return nf(1).format(s / 86400) + " дн";
};
const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
const sum = a => a.reduce((x, y) => x + (y || 0), 0);
const img = slug => slug ? `https://nft.fragment.com/gift/${slug.toLowerCase()}.webp` : null;
const nftLink = slug => slug ? `https://t.me/nft/${slug}` : null;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2200); }

/* ============================== иконки ============================== */
const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  sniper: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  market: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  portfolio: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/>',
  trades: '<path d="M7 4v16M7 4 3 8M7 4l4 4"/><path d="M17 20V4M17 20l-4-4M17 20l4-4"/>',
  analytics: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  system: '<rect x="3" y="4" width="18" height="7" rx="1.5"/><rect x="3" y="13" width="18" height="7" rx="1.5"/><path d="M7 7.5h.01M7 16.5h.01"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  x: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  play: '<path d="M7 4v16l13-8z"/>', stop: '<rect x="5" y="5" width="14" height="14" rx="1.5"/>', pause: '<path d="M8 5v14M16 5v14"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/>',
  plug: '<path d="M9 2v6M15 2v6"/><path d="M6 8h12v4a6 6 0 0 1-12 0z"/><path d="M12 18v4"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>', cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.6L21 7H6"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .9-3 2s1.3 1.7 3 2 3 .9 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v2M12 16v2"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>', ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
};
const ic = (n, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ""}</svg>`;

/* ============================== данные ============================== */
const cache = {};
async function api(path, {fresh} = {}) {
  if (!fresh && cache[path] && Date.now() - cache[path].t < 4000) return cache[path].d;
  let d;
  if (STATIC) d = await staticApi(path);
  else {
    const r = await fetch("/api/" + path, {cache: "no-store"});
    d = await r.json().catch(() => ({error: "сервер вернул не JSON"}));
    if (!r.ok || d.error) throw new Error(d.error || ("HTTP " + r.status));
  }
  cache[path] = {t: Date.now(), d};
  return d;
}
function resetData() { for (const k in cache) delete cache[k]; if (STATIC) BUNDLE_T = 0; }

/* ---------- сайт на GitHub Pages: данные лежат одним зашифрованным файлом ---------- */
const STATIC = typeof window.GT_STATIC === "string" ? window.GT_STATIC : null;
let BUNDLE = null, BUNDLE_T = 0, KEY = null;
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function fetchEnc() {
  const r = await fetch(STATIC + "?t=" + Date.now(), {cache: "no-store"});
  if (r.status === 404) throw new Error("Данные ещё не загружены: запусти publish на ПК");
  if (!r.ok) throw new Error("Не удалось скачать данные: HTTP " + r.status);
  return r.json();
}
/* Ключ - неизвлекаемый CryptoKey: им можно расшифровать, но нельзя достать его байты (даже из IndexedDB).
   «Запомнить» хранит этот объект в IndexedDB этого сайта; «выйти на всех устройствах» = новая соль в publish.py --setup. */
async function deriveKey(pass, env) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({name: "PBKDF2", hash: "SHA-256", salt: b64(env.salt), iterations: env.iter},
    base, {name: "AES-GCM", length: 256}, false, ["decrypt"]);
}
const keyDb = {
  open() {
    return new Promise((ok, bad) => {
      const r = indexedDB.open("gift-terminal", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("keys");
      r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error);
    });
  },
  async run(mode, fn) {
    const db = await this.open();
    try {
      return await new Promise((ok, bad) => {
        const tx = db.transaction("keys", mode), req = fn(tx.objectStore("keys"));
        tx.oncomplete = () => ok(req.result); tx.onerror = tx.onabort = () => bad(tx.error);
      });
    } finally { db.close(); }
  },
  async get() { try { return await this.run("readonly", s => s.get("key")) || null; } catch (e) { return null; } },
  async set(v) { try { await this.run("readwrite", s => s.put(v, "key")); } catch (e) {} },
  async clear() { try { await this.run("readwrite", s => s.delete("key")); } catch (e) {} },
};
store.set("key", null);   // старый формат: сырые байты ключа в localStorage - стираем
async function decrypt(env, k) {
  const plain = await crypto.subtle.decrypt({name: "AES-GCM", iv: b64(env.iv)}, k, b64(env.ct));
  const text = await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
  return JSON.parse(text);
}
function unlockForm(env, msg = "") {
  return new Promise(resolve => {
    const box = document.createElement("div"); box.className = "lock";
    box.innerHTML = `<form class="lock-card"><img src="logo.svg" alt="" width="36" height="36"><h1>Gift Terminal</h1>
      <p>Данные зашифрованы. Введи пароль, который задал на ПК.</p>
      <input type="password" id="lk-p" autocomplete="current-password" placeholder="Пароль" required>
      <label><input type="checkbox" id="lk-r"> запомнить на этом устройстве (только на своём)</label>
      <div class="lock-err">${esc(msg)}</div><button class="btn primary" type="submit">Открыть</button></form>`;
    document.body.appendChild(box); $("#lk-p", box).focus();
    $("form", box).onsubmit = async e => {
      e.preventDefault(); const btn = $("button", box); btn.disabled = true; btn.textContent = "Проверяю…";
      try {
        const k = await deriveKey($("#lk-p", box).value, env);
        const data = await decrypt(env, k);
        if ($("#lk-r", box).checked) await keyDb.set({salt: env.salt, k});
        box.remove(); resolve({k, data});
      } catch (err) { btn.disabled = false; btn.textContent = "Открыть"; $(".lock-err", box).textContent = "Неверный пароль"; }
    };
  });
}
async function loadBundle() {
  if (BUNDLE && Date.now() - BUNDLE_T < 300000) return BUNDLE;
  const env = await fetchEnc();
  if (KEY && KEY.salt === env.salt) { BUNDLE = await decrypt(env, KEY.k); }
  else {
    const saved = await keyDb.get();
    let ok = false;
    if (saved && saved.salt === env.salt && saved.k) {
      try { BUNDLE = await decrypt(env, saved.k); KEY = {salt: env.salt, k: saved.k}; ok = true; } catch (e) { await keyDb.clear(); }
    } else if (saved) await keyDb.clear();   // соль сменилась: выход на всех устройствах
    if (!ok) { const r = await unlockForm(env, KEY || saved ? "Пароль сменился, введи новый" : ""); BUNDLE = r.data; KEY = {salt: env.salt, k: r.k}; }
  }
  BUNDLE_T = Date.now();
  return BUNDLE;
}
let bundlePromise = null;
async function staticApi(path) {
  if (!bundlePromise) bundlePromise = loadBundle().finally(() => { bundlePromise = null; });
  const B = await bundlePromise;
  const [name, qs] = path.split("?");
  if (name === "gift") {
    const p = new URLSearchParams(qs), col = p.get("collection"), mod = p.get("model") || "";
    const row = B.market.models.find(r => r.collection === col && r.model === mod) || null;
    const sig = B.signals.signals.filter(s => s.collection === col && s.model === mod);
    return {collection: col, model: mod, snapshot: row, slug: row?.slug || sig.find(s => s.slug)?.slug || null,
      sales: (B.sales || []).filter(s => s.collection === col && s.model === mod).slice(-300),
      trades: B.trades.trades.filter(t => t.collection === col && (!mod || t.model === mod)), signals: sig};
  }
  if (!(name in B)) throw new Error("нет данных: " + name);
  return B[name];
}
async function lockSite() { store.set("key", null); await keyDb.clear(); KEY = null; BUNDLE = null; location.reload(); }

let META = null;
/* площадки берём из настроек бота (MARKETS), а не пишем «MRKT» в тексте */
const MARKET_NAMES = {mrkt: "MRKT", portals: "Portals", tonnel: "Tonnel", getgems: "Getgems"};
const MARKETS = () => String(META?.account?.markets || "").toLowerCase().split(/[,\s]+/).filter(Boolean);
const hasMrkt = () => MARKETS().includes("mrkt");
const marketsLabel = () => MARKETS().map(m => MARKET_NAMES[m] || m).join(", ") || "—";
const MIN_CLOSED = 5;   // меньше закрытых сделок - графики ничего не показывают, вместо них прогресс

/* валюта: USD по умолчанию, если курс доступен */
let CCY = store.get("ccy", "USD");
function rate() { return META?.rate?.usd || null; }
function money(ton, {sign = false, d} = {}) {
  if (ton == null || isNaN(ton)) return "—";
  const s = sign && ton > 0 ? "+" : ton < 0 ? "−" : "";
  const a = Math.abs(ton);
  if (CCY === "USD" && rate()) return `<span title="${num(ton, 2)} TON">${s}$${num(a * rate(), d ?? 2)}</span>`;
  return `${s}${num(a, d ?? 2)} <span class="dim">TON</span>`;
}
const pnlCls = v => v == null ? "" : v > 0 ? "up" : v < 0 ? "down" : "";

/* ============================== компоненты ============================== */
const need = (text = "нужна интеграция с ботом") => `<span class="need" title="${esc(text)}">${ic("plug")}${esc(text)}</span>`;
const stateBox = (kind, title, text = "") => `<div class="state ${kind === "error" ? "err" : ""}">${ic(kind === "error" ? "alert" : kind === "need" ? "plug" : "help")}<b>${esc(title)}</b>${text ? `<div>${text}</div>` : ""}</div>`;
const empty = (title, text) => stateBox("empty", title, text);
const loading = () => `<div class="skel"></div>`;
function kpi(label, value, sub = "", {cls = "", na = false, title = ""} = {}) {
  return `<div class="kpi ${na ? "na" : ""}" title="${esc(title)}"><div class="l">${label}</div><div class="v ${cls}">${value}</div>${sub ? `<div class="s">${sub}</div>` : ""}</div>`;
}
function panel(title, body, {hint = "", actions = "", id = "", flush = false} = {}) {
  return `<section class="panel" ${id ? `id="${id}"` : ""}><div class="panel-h"><div><h2>${title}</h2>${hint ? `<div class="hint">${hint}</div>` : ""}</div><div>${actions}</div></div><div class="${flush ? "" : "panel-b"}">${body}</div></section>`;
}
function gatePanel(n, title = "Графики") {
  return panel(title, stateBox("empty", `Графики появятся после ${MIN_CLOSED} закрытых сделок`, `Сейчас закрыто: ${n} из ${MIN_CLOSED}. Пока смотри <a href="#/trades">сделки</a> и <a href="#/live">лайв</a>.`) +
    `<div class="gate-bar"><span style="width:${Math.min(100, n / MIN_CLOSED * 100)}%"></span></div>`, {flush: true});
}
const banner = (kind, html) => `<div class="banner ${kind}">${ic(kind === "bad" ? "alert" : kind === "warn" ? "alert" : "help")}<div>${html}</div></div>`;
function giftCell(slug, title, sub, backdrop) {
  const src = img(slug);
  const th = src ? `<img class="thumb" loading="lazy" src="${esc(src)}" alt="" onerror="this.outerHTML='<span class=&quot;thumb&quot;>${ic("gift").replace(/"/g, "&quot;")}</span>'">` : `<span class="thumb">${ic("gift")}</span>`;
  return `<div class="gift-cell" style="--bd:${bdColor(backdrop || sub)}">${th}<div><div class="strong" style="color:var(--text)">${esc(title)}</div>${sub ? `<div class="sub2">${esc(sub)}</div>` : ""}</div></div>`;
}

/* таблица: сортировка по клику, пагинация */
function table(el, {cols, rows, state, onRow, empty: emptyHtml, pageSize = 100}) {
  if (!rows.length) { el.innerHTML = emptyHtml || empty("Нет записей"); return; }
  const col = cols.find(c => c.k === state.sort);
  const get = col ? (col.v || (r => r[col.k])) : null;
  const sorted = get ? [...rows].sort((a, b) => { const x = get(a), y = get(b); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (x > y ? 1 : x < y ? -1 : 0) * state.dir; }) : rows;
  const lim = state.limit || pageSize;
  el.innerHTML = `<div class="tbl ${cols.length >= 8 ? "stick" : ""}"><table><thead><tr>${cols.map(c => `<th class="${c.r ? "r" : ""}" data-k="${c.k}" title="${esc(c.title || "")}">${c.t}${state.sort === c.k ? (state.dir > 0 ? " ↑" : " ↓") : ""}</th>`).join("")}</tr></thead>
    <tbody>${sorted.slice(0, lim).map((r, i) => `<tr class="${onRow ? "click" : ""}" data-i="${i}">${cols.map(c => `<td class="${c.r ? "r" : ""} ${c.cls || ""}">${c.h ? c.h(r) : esc(r[c.k] ?? "—")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
    <div class="pager"><span>${sorted.length > lim ? `Показано ${lim} из ${sorted.length}` : `Всего: ${sorted.length}`}</span>${sorted.length > lim ? `<button class="btn" data-more>Показать ещё</button>` : ""}</div>`;
  $$("th", el).forEach(th => th.onclick = () => { const k = th.dataset.k; state.dir = state.sort === k ? -state.dir : -1; state.sort = k; table(el, arguments[1]); });
  const more = $("[data-more]", el); if (more) more.onclick = () => { state.limit = lim + pageSize; table(el, arguments[1]); };
  if (onRow) $$("tbody tr", el).forEach(tr => tr.onclick = e => { if (e.target.closest("a,button")) return; onRow(sorted[+tr.dataset.i]); });
}

/* ============================== графики ============================== */
const charts = new Map();
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function destroyCharts() { charts.forEach((c, k) => { if (!k.startsWith("dr-")) { c.destroy(); charts.delete(k); } }); }
function baseOpts() {
  const grid = css("--line"), txt = css("--muted");
  return {
    responsive: true, maintainAspectRatio: false, animation: false,
    interaction: {mode: "index", intersect: false},
    plugins: {legend: {display: false}, tooltip: {backgroundColor: css("--panel-2"), borderColor: css("--line-2"), borderWidth: 1, titleColor: css("--text"), bodyColor: css("--text-2"), padding: 10, cornerRadius: 6, displayColors: false, titleFont: {weight: "500"}}},
    scales: {
      x: {grid: {display: false}, border: {color: grid}, ticks: {color: txt, maxRotation: 0, autoSkipPadding: 12, font: {size: 11}}},
      y: {grid: {color: grid}, border: {display: false}, ticks: {color: txt, font: {size: 11, family: "IBM Plex Mono"}}},
    },
  };
}
function mkChart(id, cfg) {
  const el = document.getElementById(id); if (!el) return;
  if (charts.has(id)) charts.get(id).destroy();
  charts.set(id, new Chart(el, cfg));
}
const chartBox = (id, cls = "") => `<div class="chart ${cls}"><canvas id="${id}"></canvas></div>`;
/* в графиках значения уже переведены в валюту экрана (ccyVal); money() ждёт TON, поэтому переводим обратно */
const tonTip = c => money((c.parsed.y ?? c.parsed.x) / (CCY === "USD" && rate() ? rate() : 1)).replace(/<[^>]+>/g, "");
function barPnL(id, labels, values) {
  const o = baseOpts(); o.plugins.tooltip.callbacks = {label: c => tonTip(c)};
  mkChart(id, {type: "bar", data: {labels, datasets: [{data: values.map(v => ccyVal(v)), backgroundColor: values.map(v => v >= 0 ? css("--up") : css("--down")), borderRadius: 3, maxBarThickness: 28}]}, options: withCcyAxis(o)});
}
function lineChart(id, labels, values, {color = "--accent", fill = true} = {}) {
  const o = baseOpts(); o.plugins.tooltip.callbacks = {label: c => tonTip(c)};
  const c = css(color);
  mkChart(id, {type: "line", data: {labels, datasets: [{data: values.map(v => ccyVal(v)), borderColor: c, backgroundColor: c + "1f", fill, borderWidth: 1.8, pointRadius: values.length < 30 ? 3 : 0, pointHoverRadius: 4, tension: .2, stepped: false}]}, options: withCcyAxis(o)});
}
function hbar(id, labels, values, {money: isMoney = true, color} = {}) {
  const o = baseOpts(); o.indexAxis = "y"; o.scales.y.ticks.font = {size: 11}; o.scales.x.grid = {color: css("--line")};
  o.plugins.tooltip.callbacks = {label: c => isMoney ? tonTip({parsed: {y: c.raw}}) : String(c.raw)};
  mkChart(id, {type: "bar", data: {labels, datasets: [{data: values.map(v => isMoney ? ccyVal(v) : v), backgroundColor: values.map(v => color ? css(color) : v >= 0 ? css("--up") : css("--down")), borderRadius: 3, maxBarThickness: 18}]}, options: o});
}
function histo(id, labels, counts, color = "--accent", unit = "") {
  const o = baseOpts(); o.scales.y.ticks.precision = 0; o.plugins.tooltip.callbacks = {label: c => `${c.raw}${unit}`};
  mkChart(id, {type: "bar", data: {labels, datasets: [{data: counts, backgroundColor: css(color), borderRadius: 3, maxBarThickness: 36}]}, options: o});
}
const ccyVal = v => v == null ? null : (CCY === "USD" && rate() ? v * rate() : v);
/* знаков после запятой столько, сколько нужно шагу оси: иначе на узком диапазоне подписи повторяются ($0,29 $0,29) */
function tickDigits(ticks) { const s = ticks && ticks.length > 1 ? Math.abs(ticks[1].value - ticks[0].value) : 1; return s >= 1 ? 0 : s >= 0.1 ? 1 : s >= 0.01 ? 2 : 3; }
function withCcyAxis(o) { o.scales.y.ticks.maxTicksLimit = 6; o.scales.y.ticks.callback = (v, i, t) => {
  const top = Math.max(...t.map(x => Math.abs(x.value))), d = tickDigits(t);
  return (CCY === "USD" && rate() ? "$" : "") + nf(top >= 100 ? d : Math.max(2, d)).format(v);   // деньги до $100 - всегда с копейками
}; return o; }
function bucket(values, edges) {
  const labels = edges.slice(0, -1).map((e, i) => edges[i + 1] === Infinity ? `${e}+` : `${e}–${edges[i + 1]}`);
  const counts = labels.map(() => 0);
  for (const v of values) { const i = edges.findIndex((e, j) => v >= e && v < edges[j + 1]); if (i >= 0) counts[i]++; }
  return {labels, counts};
}

/* ============================== страницы ============================== */
const PAGES = [
  {id: "dashboard", t: "Сводка", icon: "dashboard", grp: "Главное", sub: "Деньги, что делает бот, офферы и подарки"},
  {id: "autobuy", t: "Автопокупка", icon: "sniper", grp: "Главное", sub: "Правила, лимиты, офферы и почему бот покупает или нет"},
  {id: "portfolio", t: "Портфель", icon: "portfolio", grp: "Главное", sub: "Подарки, купленные ботом"},
  {id: "live", t: "Лайв", icon: "zap", grp: "Главное", sub: "Выгодные подарки прямо сейчас"},
  {id: "trades", t: "Сделки", icon: "trades", grp: "Анализ", sub: "История покупок и продаж"},
  {id: "analytics", t: "Аналитика", icon: "analytics", grp: "Анализ", sub: "Результаты торговли за период"},
  {id: "market", t: "Рынок", icon: "market", grp: "Анализ", sub: "Срез рынка по коллекциям и моделям"},
  {id: "system", t: "Состояние", icon: "system", grp: "Система", sub: "Бот, площадки и база"},
  {id: "settings", t: "Настройки", icon: "settings", grp: "Система", sub: "Настройки бота и панели"},
];
const S = {}; // состояние фильтров по страницам
const st = (p, d) => S[p] || (S[p] = d);

/* ---------- Сводка: главное на одном экране (v38) ---------- */
function nowHtml(a) {
  const S0 = a.status || {}, f = S0.funnel?.["24h"], st = f?.stages || {};
  if (!f) return empty("Бот ещё не прислал статус", "Обновляется раз в 5 минут");
  const why = [...(f.reasons?.no_fair || []), ...(f.reasons?.refused || [])].sort((x, y) => y[1] - x[1])[0];
  const off = S0.offers;
  const line = (icon, html) => `<div class="now-l">${ic(icon)}<div>${html}</div></div>`;
  return [
    line("eye", `За сутки бот увидел <b>${num(st.seen || 0, 0)}</b> новых лотов и всерьёз проверил <b>${num(st.checked || 0, 0)}</b>.`),
    line("zap", `Выгодных по справедливой цене: <b>${num(st.signal || 0, 0)}</b>, куплено: <b>${num(st.bought || 0, 0)}</b>${st.would_buy ? `, купил бы: <b>${num(st.would_buy, 0)}</b>` : ""}.`),
    why ? line("help", `Чаще всего лоты отсеиваются так: <span class="sec">${esc(why[0])}</span> (${num(why[1], 0)} раз).`) : "",
    off?.on ? line("mail", off.live ? `Офферов за сутки: поставлено <b>${num(st.offer_placed || 0, 0)}</b>, приняли <b>${num(st.offer_accepted || 0, 0)}</b>, снято <b>${num(st.offer_canceled || 0, 0)}</b>.`
      : `Офферы в пробном режиме: бот только показывает, какие поставил бы.`) : "",
  ].join("");
}

/* цвет фона подарка по названию (Emerald, Coral Red, Onyx Black...) - для подсветки карточек */
const BD_COLORS = [
  [/black|onyx|obsidian|raven|midnight|night|dark/, "#3a3f4b"], [/white|pearl|ivory|snow|platinum|milk/, "#cfd3dc"],
  [/red|ruby|coral|cherry|crimson|scarlet|burgundy|wine|blood/, "#e0524a"], [/pink|rose|pinkie|flamingo|blush|bubble/, "#e46fae"],
  [/purple|violet|amethyst|grape|lavender|plum|orchid|mystic|indigo dye/, "#9b6cf6"],
  [/blue|sapphire|navy|cobalt|indigo|sky|azure|ocean|sea|denim/, "#4c8df6"], [/cyan|turquoise|aqua|teal|lagoon|pacific/, "#22c2b6"],
  [/green|emerald|mint|malachite|shamrock|hunter|jade|khaki|lime|olive|forest|moss/, "#3cbf7a"],
  [/gold|yellow|amber|lemon|banana|honey|sun/, "#e8b730"], [/orange|carrot|tangerine|copper|pumpkin|apricot|peach/, "#f08a3c"],
  [/brown|chocolate|coffee|cappuccino|caramel|mocha|chestnut|walnut|cocoa/, "#a36b48"], [/grey|gray|silver|steel|ash|stone|smoke/, "#9aa1ad"],
];
function bdColor(name) {
  const n = String(name || "").toLowerCase();
  if (!n) return "var(--accent)";
  for (const [rx, c] of BD_COLORS) if (rx.test(n)) return c;
  let h = 0; for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h} 65% 58%)`;
}

/* плитка подарка: картинка на подсветке цвета фона, поверх - главная цифра */
function giftTile({slug, photo, title, sub, big, bigCls = "", note, chip, link}) {
  const src = photo || img(slug);
  const href = link || nftLink(slug);
  const tag = href ? `a href="${esc(href)}" target="_blank" rel="noopener"` : "div";
  return `<${tag} class="gtile" style="--bd:${bdColor(sub)}">
    <div class="gtile-img">${src ? `<img loading="lazy" src="${esc(src)}" alt="" onerror="this.remove()">` : ic("gift")}${chip ? `<span class="gtile-chip">${chip}</span>` : ""}</div>
    <div class="gtile-b"><div class="gtile-t">${esc(title)}</div><div class="gtile-s">${esc(sub || "")}</div>
      <div class="gtile-big ${bigCls}">${big}</div>${note ? `<div class="gtile-n">${note}</div>` : ""}</div></${href ? "a" : "div"}>`;
}

function offersHtml(off) {
  if (!off) return empty("Офферов пока нет", "Появятся после обновления бота до v38");
  if (!off.on) return empty("Офферы выключены", "Включить: /set OFFERS 1");
  const s = off.settings || {};
  const head = `<div class="sub2" style="padding:10px 14px 0">${off.live ? '<span class="tag down">ставит по-настоящему</span>' : '<span class="tag acc">пробно</span>'}
    на ${num(s.discount_pct, 0)}% ниже справедливой цены · снимает через ${num(s.ttl_hours, 0)} ч · до ${num(s.max_active, 0)} сразу${off.error ? ` · <span class="down">${esc(off.error)}</span>` : ""}</div>`;
  const rows = off.live ? off.active : off.preview;
  if (!rows?.length) return head + empty(off.live ? "Активных офферов нет" : "Подходящих лотов сейчас нет",
    off.live ? "Бот ставит их раз в 10 минут, если хватает баланса и лимитов" : "");
  return head + `<div class="gtiles">${rows.map(o => {
    const left = o.ts ? (o.ts + (s.ttl_hours || 2) * 3600 - Date.now() / 1000) : null;
    return giftTile({slug: o.slug, title: `${o.collection}${o.number ? " #" + o.number : ""}`, sub: [o.model, o.backdrop].filter(Boolean).join(" · "),
      big: money(o.amount ?? o.price), note: `лот ${money(o.lot_price)} · рынок ${money(o.fair)}`,
      chip: left != null ? (left > 0 ? "⏱ " + dur(left) : "снимается") : "+" + num(o.pct, 0) + "%"});
  }).join("")}</div>`;
}

function positionsHtml(open) {
  if (!open.length) return empty("Подарков на продаже нет", "Купленные ботом подарки появятся здесь");
  return `<div class="gtiles">${open.map(t => {
    const dear = t.list_price && t.fair_now && t.list_price > t.fair_now * 1.05;
    return giftTile({slug: t.slug, title: t.collection, sub: [t.model, t.backdrop].filter(Boolean).join(" · "),
      big: (t.list_price || t.est_value) ? money(t.list_price || t.est_value) : '<span class="dim" style="font-size:13px;font-family:inherit">не выставлен</span>',
      note: `куплен за ${money(t.cost)} · держим ${dur(t.holding)}`,
      chip: dear ? "дороже рынка" : t.unrealized != null ? (t.unrealized >= 0 ? "+" : "") + num(t.unrealized_roi, 0) + "%" : ""});
  }).join("")}</div>`;
}

async function pageDashboard(el) {
  el.innerHTML = loading();
  try {
    const [o, a, ev, tr] = await Promise.all([api("overview"), api("autobuy"), api("events?limit=120"), api("trades")]);
    const k = o.kpi, S0 = a.status || {};
    const open = tr.trades.filter(t => t.mode === "real" && !t.sell_ts);
    const bal = S0.balance?.portals;
    el.innerHTML = `
      <section class="hero">
        <div class="hero-main"><div class="hero-l">Заработано всего</div>
          <div class="hero-v ${pnlCls(k.realized)}">${money(k.realized, {sign: true})}</div>
          <div class="hero-s">${num(k.sales, 0)} продаж после комиссий · сегодня <b class="${pnlCls(k.today)}">${money(k.today, {sign: true})}</b></div></div>
        <div class="hero-side">
          <div><div class="hero-l">Баланс Portals</div><div class="hero-m">${bal == null ? "—" : num(bal) + " TON"}</div></div>
          <div><div class="hero-l">В подарках</div><div class="hero-m">${money(k.invested_open)}</div><div class="hero-s">${num(k.inventory, 0)} шт. · если продать ${money(k.unrealized, {sign: true})}</div></div>
          <div><div class="hero-l">Режим</div><div class="hero-m">${modeTag(a.mode)}</div></div>
        </div>
      </section>
      <div class="grid g2">
        ${panel("Что делает бот", nowHtml(a), {actions: `<a class="btn" href="#/autobuy">Подробнее</a>`})}
        ${panel("События", `<div class="feed" id="d-feed"></div>`, {flush: true})}
      </div>
      <div style="margin-top:12px">${panel("Мои подарки", positionsHtml(open), {flush: true, actions: `<a class="btn" href="#/portfolio">Все</a>`})}</div>
      <div style="margin-top:12px">${panel("Офферы бота", offersHtml(S0.offers), {flush: true})}</div>`;
    renderFeed($("#d-feed"), ev.events);
  } catch (e) { el.innerHTML = stateBox("error", "Не удалось загрузить данные", esc(e.message)); }
}

const EV = {
  gift_detected: ["Найден лот", "zap", "info"], purchase: ["Покупка", "cart", "ok"], sale: ["Продажа", "coin", "ok"],
  offer: ["Оффер", "mail", "info"], api_error: ["Ошибка API", "alert", "bad"], rate_limit: ["Лимит запросов", "alert", "warn"],
  warning: ["Предупреждение", "alert", "warn"], auth: ["Вход MRKT", "lock", "ok"], bot_started: ["Бот запущен", "play", "ok"],
  bot_stopped: ["Бот остановлен", "stop", "warn"], db_backup: ["Бэкап базы", "db", "ok"],
};
function renderFeed(el, events) {
  const f = store.get("feed-filter2", "trade");   // по умолчанию только торговля, без служебных строк лога
  const rows = events.filter(e => f === "all" || (f === "trade" ? ["purchase", "sale", "offer", "gift_detected"].includes(e.type) : ["api_error", "rate_limit", "warning"].includes(e.type)));
  el.innerHTML = `<div class="filters" style="padding:10px 14px 0;margin:0"><div class="seg" id="feed-seg">
    ${[["all", "Все"], ["trade", "Торговля"], ["err", "Ошибки"]].map(([k, t]) => `<button data-k="${k}" class="${f === k ? "on" : ""}">${t}</button>`).join("")}</div></div>` +
    (rows.length ? rows.slice(0, 150).map(e => {
      const [name, icon, cls] = EV[e.type] || [e.type, "help", ""];
      const status = e.status === "ban" ? "bad" : cls;
      return `<div class="ev"><div class="t" title="${dt(e.ts)}">${tm(e.ts)}<br><span style="font-size:12px">${new Date(e.ts * 1000).toLocaleDateString("ru-RU", {day: "2-digit", month: "2-digit"})}</span></div>
        <div class="i ${status}">${ic(icon)}</div>
        <div><div class="txt">${esc(e.text)}</div><div class="meta">${name}${e.http ? ` · HTTP ${e.http}` : ""}${e.repeat ? ` · повторялось ${e.repeat} раз с ${tm(e.first_ts)}` : ""} · <span class="src">${e.source === "db" ? "база" : "лог"}</span></div></div>
        <div class="p">${e.price != null ? money(e.price) : ""}${e.pct != null ? `<div class="up" style="font-size:12px">${pct(e.pct)}</div>` : ""}</div></div>`;
    }).join("") : empty("Событий нет"));
  $$("#feed-seg button", el).forEach(b => b.onclick = () => { store.set("feed-filter2", b.dataset.k); renderFeed(el, events); });
}

/* ---------- Лайв: интересные подарки и аукционы ---------- */
async function pageLive(el) {
  const fs = st("live", {q: "", minPct: "", hideGone: true, limit: 20});
  el.innerHTML = `<div class="kpis" id="lv-kpi">${loading()}</div><div id="lv-auc"></div><div class="section-t">Интересные подарки</div><div id="lv-f"></div><div id="lv-cards">${loading()}</div>`;
  try {
    const d = await api("live");
    const D = d.deals || [];
    const best = D.filter(x => !x.gone)[0];
    $("#lv-kpi").innerHTML =
      kpi("Лотов за 2 ч", num(d.lots_seen ?? 0, 0), d.last_ts ? "последний " + ago(d.last_ts) : "лента пуста") +
      kpi("Выгодных сейчас", num(D.filter(x => !x.gone).length, 0), "дешевле реальных продаж") +
      kpi("Лучший", best ? pct(best.pct) : "—", best ? esc(best.collection + " · " + best.model) : "", {cls: best ? "up" : ""});
    $("#lv-auc").innerHTML = d.auctions?.available ? "" : `<div class="sub2" style="margin:-4px 0 4px">Аукционы не показываются: Portals не отдаёт их в официальном API, Tonnel закрылся.</div>`;
    $("#lv-f").innerHTML = `<div class="filters">
      <input class="grow" id="lv-q" placeholder="Поиск по коллекции, модели, фону" value="${esc(fs.q)}">
      <input type="number" id="lv-min" placeholder="Прибыль от, %" style="width:130px" value="${esc(fs.minPct)}">
      <label><input type="checkbox" id="lv-gone" ${fs.hideGone ? "checked" : ""}> скрыть уже проданные</label></div>`;
    const draw = () => {
      const qq = fs.q.toLowerCase(), mp = parseFloat(fs.minPct);
      const rows = D.filter(x => (!fs.hideGone || !x.gone) && (!qq || [x.collection, x.model, x.backdrop].join(" ").toLowerCase().includes(qq)) && (isNaN(mp) || x.pct >= mp));
      const shown = rows.slice(0, fs.limit || 20);
      $("#lv-cards").innerHTML = rows.length ? `<div class="live-grid">${shown.map(x => {
        const src = x.photo || img(x.slug);
        const title = x.collection + (x.number ? " #" + x.number : "");
        return `<div class="live-card ${x.gone ? "gone" : ""}" style="--bd:${bdColor(x.backdrop)}">
          <div class="live-img">${src ? `<img loading="lazy" src="${esc(src)}" alt="" onerror="this.remove()">` : ""}<span class="tag ${x.pct >= 12 ? "up" : "acc"} live-pct">${pct(x.pct, 0)}</span></div>
          <div class="live-b">
            <div class="strong">${esc(title)}</div>
            <div class="sub2">${esc(x.model)}${x.backdrop ? " · " + esc(x.backdrop) : ""}${x.mono ? ' <span class="tag acc" title="цвет модели = цвет фона, цена по продажам той же модели на том же фоне">⚫ монохром</span>' : ""}</div>
            <div class="live-row"><span class="dim">Цена</span><b>${money(x.price)}</b></div>
            <div class="live-row opt"><span class="dim">Продаётся ~</span><span>${money(x.median)} <span class="dim">(${x.sales} пр.)</span></span></div>
            <div class="live-row"><span class="dim">Прибыль</span><span class="up">${money(x.profit, {sign: true})}</span></div>
            <div class="live-row opt"><span class="dim">Скидка · разброс</span><span>${pct(x.discount, 0, false)} · ${pct(x.spread, 0, false)}</span></div>
            <div class="live-row dim"><span>${esc(x.market)}</span><span>${x.gone ? "уже продан" : "в ленте " + ago(x.ts)}</span></div>
            <div class="live-act">${x.buy_link ? `<a class="btn primary" target="_blank" rel="noopener" href="${esc(x.buy_link)}">${ic("cart")}Открыть</a>` : ""}${x.slug ? `<a class="btn opt-btn" target="_blank" rel="noopener" href="${esc(nftLink(x.slug))}">${ic("gift")}Подарок</a>` : ""}</div>
          </div></div>`;
      }).join("")}</div>${rows.length > shown.length ? `<div class="more-row"><button class="btn" id="lv-more">Показать ещё (${rows.length - shown.length})</button></div>` : ""}` : empty("Сейчас выгодных лотов нет", d.note || "Каждый лот из ленты сравнивается с медианой реальных продаж той же модели с тем же фоном за 7 дней (и за сутки, если она ниже). Скрыты: меньше 5 продаж, большой разброс цен, цена за сутки упала больше чем на 10%.");
      const more = $("#lv-more"); if (more) more.onclick = () => { fs.limit = (fs.limit || 20) + 20; draw(); };
    };
    const A = d.almost || [];
    if (A.length) {
      const box = document.createElement("div");
      box.innerHTML = `<div class="section-t">Почти выгодные (ближе всех к цене реальных продаж)</div><div class="panel" id="lv-al"></div>`;
      el.appendChild(box);
      table($("#lv-al"), {state: st("live-al", {sort: "pct", dir: -1}), rows: A, pageSize: 15, cols: [
        {k: "collection", t: "Подарок", h: x => giftCell(x.slug, x.collection + (x.number ? " #" + x.number : ""), x.model + (x.backdrop ? " · " + x.backdrop : "") + (x.mono ? " · ⚫ монохром" : ""))},
        {k: "price", t: "Цена", r: 1, h: x => `<b>${money(x.price)}</b>`},
        {k: "median", t: "Продаётся ~", r: 1, h: x => money(x.median)},
        {k: "sales", t: "Продаж 7 дн", r: 1},
        {k: "pct", t: "Итог", r: 1, h: x => `<span class="${pnlCls(x.pct)}">${pct(x.pct)}</span>`},
        {k: "ts", t: "В ленте", h: x => ago(x.ts)},
        {k: "buy_link", t: "", h: x => x.buy_link ? `<a target="_blank" rel="noopener" href="${esc(x.buy_link)}">открыть</a>` : ""},
      ]});
    }
    $("#lv-q").addEventListener("input", e => { fs.q = e.target.value; fs.limit = 20; draw(); });
    $("#lv-min").addEventListener("input", e => { fs.minPct = e.target.value; fs.limit = 20; draw(); });
    $("#lv-gone").addEventListener("change", e => { fs.hideGone = e.target.checked; fs.limit = 20; draw(); });
    draw();
  } catch (e) { el.innerHTML = stateBox("error", "Не удалось загрузить лайв", esc(e.message)); }
}

/* ---------- Автопокупка: режим, деньги, правила, воронка решений, качество сигналов, журнал (v37) ---------- */
const MODE = {live: ["Реальные покупки", "down"], "dry-run": ["Пробный режим", "acc"], paused: ["Пауза", "warn"]};
const modeTag = m => { const [t, c] = MODE[m] || MODE["dry-run"]; return `<span class="tag ${c}">${t}</span>`; };
const gauge = (v, max) => {
  const p = max ? Math.min(100, (v || 0) / max * 100) : 0;
  return `<div class="gauge" title="${num(p, 0)}%"><span class="${p >= 100 ? "full" : p >= 80 ? "hi" : ""}" style="width:${p}%"></span></div>`;
};
const STAGES = [
  ["seen", "Новых лотов в ленте"], ["prefilter", "Отсеяны предфильтром", 1], ["checked", "Проверены полностью"],
  ["candidate", "Прошли первую оценку"], ["no_fair", "Нет справедливой цены", 1], ["history", "Отсеяны по истории продаж", 1],
  ["risk", "Высокий риск", 1], ["signal", "Сигналов отправлено"], ["refused", "Автопокупка отказала", 1],
  ["would_buy", "Купил бы (пробный режим)"], ["bought", "Куплено"], ["buy_failed", "Покупка не прошла", 1]];
const DECISION = {refused: ["не купил", "warn"], no_fair: ["пропущен", ""], history: ["отсеян", ""], risk: ["риск", "down"], signal: ["сигнал", "acc"]};

function rulesHtml(a, L, F) {
  const s = a.settings || {};
  const row = (k, v) => `<div class="k">${k}</div><div class="v">${v}</div>`;
  const range = L.price_range || [];
  return `<div class="kv rules">
    ${row("Режим", modeTag(a.mode))}
    ${row("Сигнал", `выгода от ${num(L.signal_min_pct ?? s.MIN_PROFIT_PCT, 0)}%${L.signal_min_ton != null ? ` и ${num(L.signal_min_ton)} TON` : ""}`)}
    ${row("Покупка", `выгода от ${num(L.min_profit_pct ?? s.AUTOBUY_MIN_PROFIT_PCT, 0)}%`)}
    ${row("Цена лота", `${range.length ? `${num(range[0], 0)}–${num(range[1], 0)} TON, ` : ""}не дороже ${num(L.max_buy ?? s.MAX_BUY_TON, 0)} TON`)}
    ${L.max_position_pct ? row("Одна покупка", `не больше ${num(L.max_position_pct, 0)}% баланса`) : ""}
    ${row("Лимит на сутки", `${num(L.max_buys_day ?? s.MAX_BUYS_PER_DAY, 0)} покупок · ${num(L.max_spend_day ?? s.MAX_SPEND_PER_DAY_TON, 0)} TON`)}
    ${F.on === undefined ? "" : row("Справедливая цена", F.on ? `медиана продаж ${F.by_backdrop ? "модели с этим фоном" : "модели"} за ${num(F.days, 0)} дн` : '<span class="down">выключена</span>')}
    ${F.on ? row("Без цены, если", `продаж меньше ${F.min_sales} · разброс больше ${num(F.max_spread, 0)}% · за сутки −${num(F.fall_pct, 0)}% и больше`) : ""}
  </div><div class="sub2" style="margin-top:10px">Меняются командой <span class="mono">/set</span> в Telegram. Остановить покупки: <span class="mono">/set AUTOBUY 0</span>.</div>`;
}

function funnelHtml(f) {
  if (!f) return empty("Воронки пока нет", "Бот присылает её раз в 5 минут, начиная с версии v37");
  const S = f.stages || {}, seen = S.seen || 0;
  const rows = STAGES.filter(([k, , drop]) => !drop || S[k]).map(([k, label, drop]) => {
    const n = S[k] || 0;
    const w = seen && n ? Math.max(2, Math.log10(n + 1) / Math.log10(seen + 1) * 100) : 0;
    const why = (f.reasons?.[k] || []).slice(0, 3).map(([r, c]) => `<div class="fn-why">${esc(r)} <span class="dim">× ${c}</span></div>`).join("");
    return `<div class="fn ${drop ? "drop" : ""}"><div class="fn-h"><span>${label}</span><b class="num">${num(n, 0)}</b></div>
      <div class="fn-bar"><span style="width:${w}%"></span></div>${why}</div>`;
  }).join("");
  return rows;
}

function qualityHtml(signals) {
  const grp = list => {
    const done = list.filter(s => s.checked24);
    const pn = done.map(s => s.pnl24).filter(x => x != null);
    return {n: list.length, done: done.length, hit: done.filter(s => s.hit24).length, mean: pn.length ? sum(pn) / pn.length : null, total: sum(pn)};
  };
  const now = grp(signals.filter(s => s.new_rules)), old = grp(signals.filter(s => !s.new_rules));
  const block = (label, g) => `<div class="q-b"><div class="q-h">${label} <span class="dim">· ${num(g.n, 0)} сигналов, проверено ${num(g.done, 0)}</span></div>
    <div class="q-row"><div><div class="dim">сработали</div><b class="num">${g.done ? pct(g.hit / g.done * 100, 0, false) : "—"}</b></div>
    <div><div class="dim">в среднем</div><b class="num ${pnlCls(g.mean)}">${g.mean == null ? "—" : money(g.mean, {sign: true})}</b></div>
    <div><div class="dim">итого</div><b class="num ${pnlCls(g.total)}">${g.done ? money(g.total, {sign: true}) : "—"}</b></div></div></div>`;
  return `${block("По текущим правилам", now)}${block("До них", old)}
    <div class="sub2" style="margin-top:8px">«Сработал» - за 24 ч модель продалась не дешевле нашей цены перепродажи. Итог - если бы купили каждый сигнал.${now.done ? "" : " По текущим правилам первые проверки появятся через сутки после первых сигналов."}</div>`;
}

function backtestHtml(bt) {
  if (!bt || !bt.ready) return stateBox("empty", "Бэктест ещё не посчитан", "Панель считает его раз в сутки на копии базы");
  return bt.variants.map(v => `<div class="bt-h">${esc(v.name)}</div><div class="tbl" style="max-height:none"><table><thead><tr>
      <th class="r">порог выгоды</th><th class="r">сделок в день</th><th class="r">продано по цели</th><th class="r">в среднем</th><th class="r">медиана ROI</th><th class="r">итого</th></tr></thead><tbody>
      ${v.rows.map(r => `<tr><td class="r">от ${r.threshold}%</td><td class="r">${num(r.per_day, 1)}</td><td class="r">${pct(r.hit_pct, 0, false)}</td>
        <td class="r ${pnlCls(r.mean_ton)}">${money(r.mean_ton, {sign: true})}</td><td class="r ${pnlCls(r.median_roi)}">${pct(r.median_roi)}</td>
        <td class="r ${pnlCls(r.total_ton)}">${money(r.total_ton, {sign: true})}</td></tr>`).join("")}</tbody></table></div>`).join("") +
    `<div class="sub2" style="padding:10px 14px">Каждая реальная продажа - лот, который кто-то успел купить. Это верхняя граница: в жизни часть таких лотов купят быстрее бота.</div>`;
}

async function pageAutobuy(el) {
  const fs = st("autobuy", {q: "", newOnly: true, fwin: "24h", dq: "", sort: "ts", dir: -1});
  el.innerHTML = loading();
  try {
    const [a, sig, dec, bt] = await Promise.all([api("autobuy"), api("signals"), api("decisions"), api("backtest")]);
    const S0 = a.status || {}, L = S0.limits || {}, F = S0.fair || {}, today = S0.today || a.today_db || {};
    const bal = S0.balance?.portals, maxBuys = L.max_buys_day ?? a.settings?.MAX_BUYS_PER_DAY, maxSpend = L.max_spend_day ?? a.settings?.MAX_SPEND_PER_DAY_TON;
    const lowBal = a.mode === "live" && bal != null && bal < ((L.price_range || [2])[0]);
    el.innerHTML = `
      <div class="kpis">
        ${kpi("Режим", modeTag(a.mode), a.mode === "live" ? "бот тратит настоящие TON" : a.mode === "paused" ? "бот на паузе" : "без покупок, только «купил бы»")}
        ${kpi("Баланс Portals", bal == null ? "—" : `${num(bal)} <span class="dim">TON</span>`, S0.balance?.error ? esc(S0.balance.error) : S0.balance?.ts ? "проверен " + ago(S0.balance.ts) : "бот не прислал", {cls: lowBal ? "down" : ""})}
        ${kpi("Покупок за сутки", `${num(today.buys || 0, 0)} <span class="dim">/ ${num(maxBuys, 0)}</span>`, gauge(today.buys, maxBuys))}
        ${kpi("Потрачено за сутки", `${num(today.spent || 0)} <span class="dim">/ ${num(maxSpend, 0)} TON</span>`, gauge(today.spent, maxSpend))}
      </div>
      <div class="grid g3">
        ${panel("Правила покупки", rulesHtml(a, L, F), {hint: S0.rules ? `версия «${esc(S0.rules)}» с ${dt(S0.rules_since)}` : "статус от бота ещё не пришёл"})}
        ${panel("Воронка решений", `<div class="seg" id="ab-fw" style="margin-bottom:12px">${[["1h", "1 час"], ["24h", "24 часа"]].map(([k, t]) => `<button data-k="${k}" class="${fs.fwin === k ? "on" : ""}">${t}</button>`).join("")}</div><div id="ab-funnel"></div>`, {hint: S0.ts ? "обновлено " + ago(S0.ts) : "нужна версия бота v37"})}
        ${panel("Качество сигналов", qualityHtml(sig.signals), {hint: "проверка через 24 ч по реальным продажам"})}
      </div>
      <div style="margin-top:12px">${panel("Офферы бота", offersHtml(S0.offers), {flush: true})}</div>
      ${a.sniper_on ? `<div class="banner" style="margin-top:12px">${ic("help")}<div>Включён ещё Safe Sniper (SNIPER=1): у него свои лимиты и правила в <span class="mono">safe_sniper.py</span>.</div></div>` : ""}
      <details class="more"><summary>Бэктест: что было бы на реальных продажах</summary>
        ${panel("Бэктест", backtestHtml(bt), {hint: bt.ready ? `${dt(bt.at)} · ${num(bt.sales, 0)} продаж за ${bt.days} дн · удержание до ${bt.hold_h} ч` : "раз в сутки", flush: true})}</details>
      <details class="more"><summary>Все сигналы и проверка через 24 ч</summary>
        <div class="filters"><input class="grow" id="ab-q" placeholder="Поиск по коллекции, модели, фону" value="${esc(fs.q)}">
        <label><input type="checkbox" id="ab-new" ${fs.newOnly ? "checked" : ""}> только по текущим правилам</label></div>
        <div class="panel" id="ab-t"></div></details>
      <details class="more"><summary>Журнал решений: почему бот не купил лот</summary>
        <div class="filters"><input class="grow" id="ab-dq" placeholder="Название лота" value="${esc(fs.dq)}"></div>
        <div class="panel" id="ab-d"></div></details>`;
    const drawFunnel = () => { $("#ab-funnel").innerHTML = funnelHtml(S0.funnel?.[fs.fwin]); };
    $$("#ab-fw button").forEach(b => b.onclick = () => { fs.fwin = b.dataset.k; $$("#ab-fw button").forEach(x => x.classList.toggle("on", x === b)); drawFunnel(); });
    drawFunnel();
    const drawSignals = () => {
      const qq = fs.q.toLowerCase();
      const rows = sig.signals.filter(s => (!fs.newOnly || s.new_rules) && (!qq || [s.collection, s.model, s.backdrop].join(" ").toLowerCase().includes(qq)));
      table($("#ab-t"), {state: fs, rows, onRow: s => openGift(s.collection, s.model), pageSize: 50,
        empty: empty(fs.newOnly ? "По текущим правилам сигналов ещё не было" : "Сигналов нет", fs.newOnly ? "Строгая справедливая цена пропускает редкие лоты: по бэктесту 1–4 в день" : ""), cols: [
        {k: "title", t: "Подарок", h: s => giftCell(s.slug, s.collection, s.model + (s.number ? " · #" + s.number : ""), s.backdrop)},
        {k: "backdrop", t: "Фон"},
        {k: "price", t: "Цена лота", r: 1, h: s => `<b>${money(s.price)}</b>`},
        {k: "est_value", t: "Перепродажа", r: 1, title: "цена перепродажи по оценке бота", h: s => money(s.est_value)},
        {k: "pct", t: "Прибыль", r: 1, h: s => `<span class="${pnlCls(s.pct)}">${pct(s.pct)}</span>`},
        {k: "pnl24", t: "Через 24 ч", r: 1, title: "проверка ботом по реальным продажам", v: s => s.checked24 ? s.pnl24 : null,
          h: s => s.checked24 ? `${s.hit24 ? '<span class="tag up">сработал</span>' : '<span class="tag down">нет</span>'} <span class="${pnlCls(s.pnl24)}">${money(s.pnl24, {sign: true})}</span>` : '<span class="dim">ждём</span>'},
        {k: "ts", t: "Найден", h: s => dt(s.ts)},
        {k: "reasons", t: "Проверка", v: s => s.reasons.length, h: s => s.reasons.length ? s.reasons.map(r => `<span class="tag warn" title="${esc(r)}">${esc(r)}</span>`).join(" ") : '<span class="tag up">пройдена</span>'},
      ]});
    };
    const drawDecisions = () => {
      const qq = fs.dq.toLowerCase();
      const rows = dec.decisions.filter(d => !qq || d.title.toLowerCase().includes(qq));
      table($("#ab-d"), {state: st("autobuy-d", {sort: "ts", dir: -1}), rows, pageSize: 30,
        empty: empty(qq ? "Такого лота в журнале нет" : "Журнал пуст", "Журнал берётся из лога бота за последние дни"), cols: [
        {k: "ts", t: "Когда", h: d => dt(d.ts)},
        {k: "title", t: "Лот", cls: "strong"},
        {k: "kind", t: "Решение", h: d => { const [t, c] = DECISION[d.kind] || [d.kind, ""]; return `<span class="tag ${c}">${t}</span>`; }},
        {k: "why", t: "Причина", cls: "wrap", h: d => `<span class="sub2">${esc(d.why)}</span>`},
      ]});
    };
    $("#ab-q").oninput = e => { fs.q = e.target.value; fs.limit = 0; drawSignals(); };
    $("#ab-new").onchange = e => { fs.newOnly = e.target.checked; fs.limit = 0; drawSignals(); };
    $("#ab-dq").oninput = e => { fs.dq = e.target.value; drawDecisions(); };
    drawSignals(); drawDecisions();
  } catch (e) { el.innerHTML = stateBox("error", "Не удалось загрузить автопокупку", esc(e.message)); }
}

/* строка статуса над каждой страницей: режим, баланс, расход за сутки и тревоги */
function renderStatusbar(m) {
  const s = m.status || {}, L = s.limits || {}, t = s.today || {}, bal = s.balance?.portals, mode = m.account?.bot_mode;
  const parts = [modeTag(mode),
    `<span class="sb-i"><span class="dim">Баланс</span> <b class="num">${bal == null ? "—" : num(bal) + " TON"}</b></span>`];
  if (L.max_buys_day) parts.push(`<span class="sb-i"><span class="dim">За сутки</span> <b class="num">${num(t.buys || 0, 0)}/${num(L.max_buys_day, 0)}</b> покупок · <b class="num">${num(t.spent || 0)}/${num(L.max_spend_day, 0)}</b> TON</span>`);
  parts.push(`<a class="sb-i sb-more" href="#/autobuy">Автопокупка →</a>`);
  const al = (m.alerts || []).map(a => `<div class="sb-alert ${a.level}">${ic(a.level === "info" ? "help" : "alert")}<span>${esc(a.text)}</span></div>`).join("");
  $("#statusbar").innerHTML = `<div class="sb-row">${parts.join("")}</div>${al}`;
}

/* ---------- Market ---------- */
async function pageMarket(el) {
  const fs = st("market", {tab: "collections", q: "", onlyVal: true, sort: "sales", dir: -1});
  el.innerHTML = loading();
  try {
    const m = await api("market");
    const M = m.models;
    const cmap = new Map();
    for (const r of M) {
      let c = cmap.get(r.collection); if (!c) cmap.set(r.collection, c = {collection: r.collection, sales: 0, models: 0, vals: [], slug: null, rare: 0});
      c.sales += r.sales; c.models++; if (r.value != null) c.vals.push(r.value); if (!c.slug && r.slug) c.slug = r.slug; if (r.rare) c.rare++;
    }
    const COLS = [...cmap.values()].map(c => ({...c, median: median(c.vals), min: c.vals.length ? Math.min(...c.vals) : null, volume: null}));
    const fresh = m.snapshot_mtime ? ago(m.snapshot_mtime) : "—";
    el.innerHTML = `
      <div class="sub2" style="margin-bottom:12px">Источник: срез <span class="mono">sniper_rules.csv</span> (${fresh}) - продажи и медиана за 72 ч по моделям, и таблица <span class="mono">sales</span> (${num(m.sales_count, 0)} продаж). Флор, активные лоты и изменение цен бот не сохраняет, поэтому их здесь нет.</div>
      <div class="kpis">
        ${kpi("Продаж в срезе", num(sum(M.map(x => x.sales)), 0), "за 72 ч")}
        ${kpi("Коллекций", num(COLS.length, 0), `${num(M.length, 0)} моделей`)}
        ${kpi("Моделей с оценкой", num(M.filter(x => x.value != null).length, 0))}
        ${kpi("Медиана модели", money(median(M.filter(x => x.value != null).map(x => x.value))), "оценка, не сделка")}
      </div>
      <div class="grid g3">
        ${panel("Продажи и объём по дням", m.daily.length ? chartBox("m-vol", "sm") : stateBox("need", "Нет истории продаж", "таблица sales пустая"), {hint: "реальные продажи"})}
        ${panel("Средняя цена продажи по дням", m.daily.length ? chartBox("m-avg", "sm") : stateBox("need", "Нет истории продаж"), {hint: "реальные продажи"})}
        ${panel("Скидки найденных лотов", m.signal_discounts.length ? chartBox("m-disc", "sm") : empty("Нет сигналов"), {hint: "к оценке бота, %"})}
      </div>
      <div class="filters" style="margin-top:16px">
        <div class="seg" id="m-tab">${[["collections", "Коллекции"], ["models", "Модели"], ["backdrops", "Фоны"], ["symbols", "Символы"]].map(([k, t]) => `<button data-k="${k}" class="${fs.tab === k ? "on" : ""}">${t}</button>`).join("")}</div>
        <input class="grow" id="m-q" placeholder="Поиск" value="${esc(fs.q)}">
        <label><input type="checkbox" id="m-ok" ${fs.onlyVal ? "checked" : ""}> только с оценкой</label>
      </div>
      <div class="panel" id="m-t"></div>`;
    if (m.daily.length) {
      const L = m.daily.map(d => d.day.slice(5));
      const o = baseOpts(); o.scales.y.ticks.precision = 0;
      mkChart("m-vol", {type: "bar", data: {labels: L, datasets: [{data: m.daily.map(d => d.sales), backgroundColor: css("--accent"), borderRadius: 3}]}, options: o});
      lineChart("m-avg", L, m.daily.map(d => d.avg));
    }
    if (m.signal_discounts.length) { const b = bucket(m.signal_discounts, [0, 5, 10, 15, 20, 30, 50, Infinity]); histo("m-disc", b.labels, b.counts, "--accent", " лотов"); }
    const draw = () => {
      const qq = fs.q.toLowerCase();
      const t = $("#m-t");
      if (fs.tab === "collections") {
        const rows = COLS.filter(c => (!qq || c.collection.toLowerCase().includes(qq)) && (!fs.onlyVal || c.median != null));
        table(t, {state: fs, rows, onRow: c => openCollection(c.collection, M), cols: [
          {k: "collection", t: "Коллекция", h: c => giftCell(c.slug, c.collection, `${c.models} моделей`)},
          {k: "median", t: "Медиана оценок", r: 1, title: "медиана оценок моделей по продажам, не флор", h: c => `<b>${money(c.median)}</b>`},
          {k: "minv", t: "Дешёвая модель", r: 1, v: c => c.min, h: c => money(c.min)},
          {k: "sales", t: "Продаж 72 ч", r: 1, h: c => num(c.sales, 0)},
        ]});
      } else if (fs.tab === "models") {
        const rows = M.filter(r => (!qq || (r.collection + " " + r.model).toLowerCase().includes(qq)) && (!fs.onlyVal || r.value != null));
        table(t, {state: fs, rows, onRow: r => openGift(r.collection, r.model), cols: [
          {k: "model", t: "Модель", h: r => giftCell(r.slug, r.model, r.collection)},
          {k: "value", t: "Оценка", r: 1, title: "оценка Safe Sniper по продажам", h: r => `<b>${money(r.value)}</b>`},
          {k: "median", t: "Медиана продаж", r: 1, h: r => money(r.median)},
          {k: "sales", t: "Продаж 72 ч", r: 1, h: r => num(r.sales, 0)},
          {k: "spread", t: "Разброс", r: 1, h: r => r.spread == null ? "—" : `<span class="tag ${r.spread <= 10 ? "up" : r.spread > 30 ? "down" : ""}">${pct(r.spread, 1, false)}</span>`},
          {k: "max_buy", t: "Макс. покупка", r: 1, h: r => money(r.max_buy)},
          {k: "basis", t: "Основание", h: r => `<span class="sub2">${r.rare ? "редкая · " : ""}${esc(r.basis)}</span>`},
        ]});
      } else {
        const list = fs.tab === "backdrops" ? m.backdrops : m.symbols;
        if (!list.length) { t.innerHTML = stateBox("need", fs.tab === "backdrops" ? "Нет данных по фонам" : "Нет данных по символам", "Появятся, когда в таблице sales будут продажи"); return; }
        table(t, {state: fs, rows: list.map(([k, n]) => ({k, n})), cols: [{k: "k", t: fs.tab === "backdrops" ? "Фон" : "Символ"}, {k: "n", t: "Продаж", r: 1}]});
      }
    };
    $$("#m-tab button").forEach(b => b.onclick = () => { fs.tab = b.dataset.k; fs.sort = fs.tab === "collections" || fs.tab === "models" ? "sales" : "n"; fs.dir = -1; fs.limit = 0; $$("#m-tab button").forEach(x => x.classList.toggle("on", x === b)); draw(); });
    $("#m-q").oninput = e => { fs.q = e.target.value; fs.limit = 0; draw(); };
    $("#m-ok").onchange = e => { fs.onlyVal = e.target.checked; draw(); };
    draw();
  } catch (e) { el.innerHTML = stateBox("error", "Не удалось загрузить рынок", esc(e.message)); }
}

/* ---------- Drawer: подарок / коллекция ---------- */
function openDrawer(html) { $("#drawer").innerHTML = html; $("#drawer").classList.add("open"); $("#drawer-bg").classList.add("open"); $("#drawer").setAttribute("aria-hidden", "false"); const c = $("#drawer [data-close]"); if (c) c.onclick = closeDrawer; }
let DRAWER_SEQ = 0;   // растёт при каждом открытии/закрытии: поздний ответ старой карточки отбрасывается
function closeDrawer() { DRAWER_SEQ++; $("#drawer").classList.remove("open"); $("#drawer-bg").classList.remove("open"); $("#drawer").setAttribute("aria-hidden", "true"); charts.forEach((c, k) => { if (k.startsWith("dr-")) { c.destroy(); charts.delete(k); } }); }
$("#drawer-bg").onclick = closeDrawer;
addEventListener("keydown", e => e.key === "Escape" && closeDrawer());
const dHead = (slug, title, sub) => `<div class="drawer-h">${img(slug) ? `<img src="${esc(img(slug))}" alt="" onerror="this.outerHTML='<span class=&quot;thumb&quot;></span>'">` : `<span class="thumb">${ic("gift")}</span>`}<div style="flex:1;min-width:0"><h2>${esc(title)}</h2><div class="sub2">${sub}</div></div><button class="btn icon" data-close title="Закрыть">${ic("close")}</button></div>`;

async function openGift(collection, model) {
  const seq = ++DRAWER_SEQ;
  openDrawer(dHead(null, model || collection, esc(collection)) + `<div class="drawer-b">${loading()}</div>`);
  try {
    const g = await api(`gift?collection=${encodeURIComponent(collection)}&model=${encodeURIComponent(model || "")}`);
    if (seq !== DRAWER_SEQ) return;
    const s = g.snapshot;
    const link = nftLink(g.slug);
    openDrawer(dHead(g.slug, model, `${esc(collection)}${link ? ` · <a href="${esc(link)}" target="_blank" rel="noopener">пример в Telegram ${ic("ext")}</a>` : ""}`) + `<div class="drawer-b">
      <div class="kpis">
        ${kpi("Оценка рынка", s?.value != null ? money(s.value) : "—", "оценка Safe Sniper, не сделка")}
        ${kpi("Медиана продаж", s?.median != null ? money(s.median) : "—", s ? `${s.sales} продаж за 72 ч` : "")}
        ${kpi("Макс. покупка", s?.max_buy != null ? money(s.max_buy) : "—", s?.discount_req ? `скидка ${pct(s.discount_req, 0, false)}` : "")}
      </div>
      ${panel("История цены продаж", g.sales.length ? chartBox("dr-sales") : stateBox("need", "Нет продаж этой модели в базе", "таблица sales пустая"), {hint: "реальные продажи, TON"})}
      ${panel("Последние продажи", g.sales.length ? `<div id="dr-st"></div>` : empty("Нет продаж"), {flush: true})}
      ${panel("Сигналы бота", g.signals.length ? g.signals.map(x => `<div class="ev"><div class="t">${tm(x.ts)}</div><div class="i info">${ic("zap")}</div><div><div class="txt">${esc(x.title)}</div><div class="meta">оценка ${money(x.est_value)}</div></div><div class="p">${money(x.price)}<div class="up" style="font-size:12px">${pct(x.pct)}</div></div></div>`).join("") : empty("Сигналов не было"), {flush: true})}
      ${panel("Сделки бота", g.trades.length ? g.trades.map(t => `<div class="ev"><div class="t">${tm(t.buy_ts)}</div><div class="i ok">${ic("cart")}</div><div><div class="txt">${esc(t.title)}</div><div class="meta">купил ${money(t.cost)}${t.sale_price != null ? ` · продал ${money(t.sale_price)}` : ""}</div></div><div class="p ${pnlCls(t.net_profit ?? t.unrealized)}">${money(t.net_profit ?? t.unrealized, {sign: true})}</div></div>`).join("") : empty("Бот эту модель не покупал"), {flush: true})}
    </div>`);
    if (g.sales.length) {
      const o = baseOpts(); o.scales.x = {type: "linear", grid: {display: false}, ticks: {color: css("--muted"), callback: v => new Date(v * 1000).toLocaleDateString("ru-RU", {day: "2-digit", month: "2-digit"})}};
      o.plugins.tooltip.callbacks = {title: c => dt(c[0].raw.x), label: c => money(c.raw.y / (CCY === "USD" && rate() ? rate() : 1)).replace(/<[^>]+>/g, "")};
      mkChart("dr-sales", {type: "scatter", data: {datasets: [{data: g.sales.map(x => ({x: x.ts, y: ccyVal(x.price)})), backgroundColor: css("--accent"), pointRadius: 3}]}, options: withCcyAxis(o)});
      table($("#dr-st"), {state: {sort: "ts", dir: -1}, rows: g.sales.map(x => ({...x})), pageSize: 30, cols: [
        {k: "ts", t: "Когда", h: x => dt(x.ts)}, {k: "backdrop", t: "Фон"}, {k: "symbol", t: "Символ"}, {k: "number", t: "№"},
        {k: "price", t: "Цена", r: 1, h: x => `<b>${money(x.price)}</b>`}]});
    }
  } catch (e) { if (seq === DRAWER_SEQ && $("#drawer .drawer-b")) $("#drawer .drawer-b").innerHTML = stateBox("error", "Не удалось загрузить подарок", esc(e.message)); }
}
function openCollection(name, M) {
  DRAWER_SEQ++;
  const ms = M.filter(r => r.collection === name).sort((a, b) => b.sales - a.sales);
  openDrawer(dHead(ms.find(x => x.slug)?.slug, name, `${ms.length} моделей · ${num(sum(ms.map(x => x.sales)), 0)} продаж за 72 ч`) + `<div class="drawer-b">
    ${panel("Оценка по моделям", chartBox("dr-col"), {hint: "оценка Safe Sniper, TON"})}
    <div class="panel" id="dr-ct"></div></div>`);
  const wv = ms.filter(x => x.value != null).sort((a, b) => b.value - a.value).slice(0, 25);
  if (wv.length) { $("#dr-col").parentElement.style.height = Math.max(200, wv.length * 20) + "px"; hbar("dr-col", wv.map(x => x.model), wv.map(x => x.value), {color: "--accent"}); }
  else $("#dr-col").parentElement.outerHTML = empty("Нет моделей с оценкой");
  table($("#dr-ct"), {state: {sort: "sales", dir: -1}, rows: ms, onRow: r => openGift(r.collection, r.model), pageSize: 50, cols: [
    {k: "model", t: "Модель", h: r => giftCell(r.slug, r.model)}, {k: "sales", t: "Продаж", r: 1},
    {k: "value", t: "Оценка", r: 1, h: r => money(r.value)}, {k: "max_buy", t: "Макс. покупка", r: 1, h: r => money(r.max_buy)}]});
}

/* ---------- Portfolio ---------- */
async function pagePortfolio(el) {
  const fs = st("portfolio", {q: "", status: "open", sort: "buy_ts", dir: -1});
  el.innerHTML = loading();
  try {
    const d = await api("trades");
    const T = d.trades.filter(t => t.mode === "real");
    const open = T.filter(t => !t.sell_ts);
    const closed = T.filter(t => t.net_profit != null);
    const invested = sum(open.map(t => t.cost + t.buy_fee));
    const valued = open.filter(t => t.est_value);
    const noEst = open.length - valued.length;
    const value = sum(valued.map(t => t.est_value * (1 - t.fee_sell_pct / 100)));
    const unreal = sum(valued.map(t => t.unrealized));
    const investedValued = sum(valued.map(t => t.cost + t.buy_fee));
    el.innerHTML = `<div class="kpis">
      ${kpi("Вложено", money(invested), `${open.length} позиций`)}
      ${kpi("Стоимость портфеля", money(value), noEst ? `без оценки: ${noEst} шт., в сумму не входят` : "оценка по цене выставления, после комиссии")}
      ${kpi("Нереализованная прибыль", money(unreal, {sign: true}), investedValued ? pct(unreal / investedValued * 100) + (noEst ? " · только с оценкой" : "") : "", {cls: pnlCls(unreal)})}
      ${kpi("Реализованная прибыль", money(sum(closed.map(t => t.net_profit)), {sign: true}), `${closed.length} продаж`, {cls: pnlCls(sum(closed.map(t => t.net_profit)))})}
      ${kpi("Активных позиций", num(open.length, 0))}
    </div>
    <div class="filters"><input class="grow" id="pf-q" placeholder="Поиск по названию" value="${esc(fs.q)}">
      <div class="seg" id="pf-s">${[["open", "Активные"], ["sold", "Проданные"], ["all", "Все"]].map(([k, t]) => `<button data-k="${k}" class="${fs.status === k ? "on" : ""}">${t}</button>`).join("")}</div>
    </div>
    <div class="panel" id="pf-t"></div>
    <div class="sub2" style="margin-top:8px">Комиссии площадок учтены во всех суммах. Выставляет и снижает цену сам бот.</div>`;
    const draw = () => {
      const qq = fs.q.toLowerCase();
      const rows = T.filter(t => (!qq || (t.title || "").toLowerCase().includes(qq)) && (fs.status === "all" || (fs.status === "open" ? !t.sell_ts : !!t.sell_ts)));
      table($("#pf-t"), {state: fs, rows, onRow: t => openTrade(t, d.offers), empty: empty(fs.status === "open" ? "Нет активных позиций" : "Нет записей"), cols: [
        {k: "title", t: "Подарок", h: t => giftCell(t.slug, t.collection, t.model)},
        {k: "cost", t: "Покупка", r: 1, h: t => `<b>${money(t.cost)}</b>`},
        {k: "est_value", t: "Оценка сейчас", r: 1, title: "цена выставления в боте", h: t => t.sell_ts ? money(t.sale_price) : t.est_value ? money(t.est_value) : '<span class="dim">нет оценки</span>'},
        {k: "fair_now", t: "Справедл. цена", r: 1, title: "медиана реальных продаж модели (с этим фоном), как в боте",
          h: t => t.sell_ts ? "—" : t.fair_now ? money(t.fair_now) + (t.list_price && t.list_price > t.fair_now * 1.05 ? ' <span class="tag warn" title="выставлен дороже справедливой цены">дорого</span>' : "") : `<span class="dim" title="${esc(t.fair_note || "")}">нет</span>`},
        {k: "unrealized", t: "PnL", r: 1, v: t => t.net_profit ?? t.unrealized, h: t => `<span class="${pnlCls(t.net_profit ?? t.unrealized)}">${money(t.net_profit ?? t.unrealized, {sign: true})}</span>${t.sell_ts ? "" : ' <span class="src">оценка</span>'}`},
        {k: "roi", t: "ROI", r: 1, v: t => t.roi ?? t.unrealized_roi, h: t => `<span class="${pnlCls(t.roi ?? t.unrealized_roi)}">${pct(t.roi ?? t.unrealized_roi)}</span>`},
        {k: "buy_ts", t: "Куплен", h: t => dt(t.buy_ts)},
        {k: "holding", t: "Держим", v: t => t.holding ?? t.duration, h: t => dur(t.holding ?? t.duration)},
        {k: "best_offer", t: "Лучший оффер", r: 1, h: t => t.best_offer ? money(t.best_offer) : "—"},
        {k: "state", t: "Статус", h: t => statusTag(t)},
      ]});
    };
    $("#pf-q").oninput = e => { fs.q = e.target.value; draw(); };
    $$("#pf-s button").forEach(b => b.onclick = () => { fs.status = b.dataset.k; $$("#pf-s button").forEach(x => x.classList.toggle("on", x === b)); draw(); });
    draw();
  } catch (e) { el.innerHTML = stateBox("error", "Не удалось загрузить портфель", esc(e.message)); }
}
function statusTag(t) {
  if (t.sell_ts) return `<span class="tag up">продан</span>${t.source === "manual" ? ' <span class="src">вручную</span>' : ""}`;
  if (t.source === "manual") return '<span class="tag">в портфеле</span> <span class="src">вручную</span>';
  if (t.state === "listed") return '<span class="tag acc">выставлен</span>';
  if (t.state === "closed") return '<span class="tag">закрыт</span>';
  return `<span class="tag">${esc(t.state || "куплен")}</span>`;
}
function openTrade(t, offers) {
  DRAWER_SEQ++;
  const of = (offers || []).filter(o => o.trade_id === t.id);
  openDrawer(dHead(t.slug, t.title, `${esc(t.collection)} · ${esc(t.market || "")}`) + `<div class="drawer-b">
    <div class="kpis">${kpi("Покупка", money(t.cost), dt(t.buy_ts))}${kpi(t.sell_ts ? "Продажа" : "Выставлен за", money(t.sell_ts ? t.sale_price : t.est_value), t.sell_ts ? dt(t.sell_ts) : "")}
    ${kpi(t.sell_ts ? "Чистая прибыль" : "PnL (оценка)", money(t.net_profit ?? t.unrealized, {sign: true}), pct(t.roi ?? t.unrealized_roi), {cls: pnlCls(t.net_profit ?? t.unrealized)})}</div>
    ${!t.sell_ts && t.list_price && t.fair_now && t.list_price > t.fair_now * 1.05 ? banner("warn", `<b>Выставлен на ${pct((t.list_price / t.fair_now - 1) * 100, 0, false)} дороже справедливой цены.</b> Может долго не продаваться; бот снижает цену сам по правилам сопровождения.`) : ""}
    ${panel("Детали", `<div class="kv">
      <div class="k">ID подарка</div><div class="v" style="font-size:12px">${esc(t.gift_id || "—")}</div>
      <div class="k">Комиссия покупки</div><div class="v">${money(t.buy_fee)}</div>
      <div class="k">Комиссия продажи</div><div class="v">${t.sell_fee != null ? money(t.sell_fee) : num(t.fee_sell_pct, 0) + "%"}</div>
      <div class="k">Скидка при покупке</div><div class="v">${pct(t.discount, 1, false)}</div>
      ${t.sell_ts ? "" : `<div class="k">Выставлен за</div><div class="v">${t.list_price ? money(t.list_price) : "—"}</div>
      <div class="k">Справедливая цена сейчас</div><div class="v">${t.fair_now ? money(t.fair_now) : "—"}<div class="sub2 sans">${esc(t.fair_note || "")}</div></div>
      <div class="k">Последнее снижение цены</div><div class="v">${t.repriced_ts ? dt(t.repriced_ts) : "не было"}</div>`}
      <div class="k">${t.sell_ts ? "Срок сделки" : "Держим"}</div><div class="v">${dur(t.duration ?? t.holding)}</div>
      <div class="k">Источник</div><div class="v">${t.source === "manual" ? "manual_trades.json (вручную)" : "база бота"}</div>
      ${t.note ? `<div class="k">Заметка</div><div class="v" style="font-family:inherit">${esc(t.note)}</div>` : ""}
    </div>`)}
    ${panel("Офферы", of.length ? of.map(o => `<div class="ev"><div class="t">${tm(o.ts)}</div><div class="i info">${ic("mail")}</div><div><div class="txt">${money(o.ton)}</div><div class="meta">${pct((o.ton / t.cost - 1) * 100)} к цене покупки · ${o.accepted ? "принят" : "не принят"}</div></div><div></div></div>`).join("") : empty("Офферов не было"), {flush: true})}
    <div><button class="btn" onclick="openGift(${esc(JSON.stringify(t.collection))}, ${esc(JSON.stringify(t.model))})">${ic("market")}Рынок этой модели</button></div>
  </div>`);
}

/* ---------- Trades ---------- */
async function pageTrades(el) {
  const fs = st("trades", {kind: "all", col: "", period: "all", sort: "buy_ts", dir: -1});
  el.innerHTML = loading();
  try {
    const d = await api("trades");
    const T = d.trades.filter(t => t.mode === "real");
    const cols = [...new Set(T.map(t => t.collection))].sort();
    el.innerHTML = `<div class="filters">
      <div class="seg" id="tr-k">${[["all", "Все"], ["buy", "Покупки"], ["sell", "Продажи"], ["win", "Прибыльные"], ["loss", "Убыточные"]].map(([k, t]) => `<button data-k="${k}" class="${fs.kind === k ? "on" : ""}">${t}</button>`).join("")}</div>
      <select id="tr-col"><option value="">Все коллекции</option>${cols.map(c => `<option ${fs.col === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
      <div class="seg" id="tr-p">${[["7", "7 дн"], ["30", "30 дн"], ["90", "90 дн"], ["all", "всё"]].map(([k, t]) => `<button data-k="${k}" class="${fs.period === k ? "on" : ""}">${t}</button>`).join("")}</div>
      <span style="flex:1"></span><button class="btn" id="tr-csv">${ic("download")}CSV</button>
    </div><div class="panel" id="tr-t"></div>`;
    const filtered = () => {
      const f = fs.period === "all" ? 0 : Date.now() / 1000 - +fs.period * 86400;
      const when = t => fs.kind === "buy" ? t.buy_ts : ["sell", "win", "loss"].includes(fs.kind) ? t.sell_ts : (t.sell_ts || t.buy_ts);
      return T.filter(t => (!fs.col || t.collection === fs.col) && (when(t) || 0) >= f &&
        (fs.kind === "all" || (fs.kind === "buy" && !t.sell_ts) || (fs.kind === "sell" && t.sell_ts) || (fs.kind === "win" && t.net_profit > 0) || (fs.kind === "loss" && t.net_profit < 0)));
    };
    const draw = () => table($("#tr-t"), {state: fs, rows: filtered(), onRow: t => openTrade(t, d.offers), empty: empty("Сделок нет", "под выбранные фильтры ничего не подходит"), cols: [
      {k: "gift_id", t: "ID", h: t => `<span class="mono" title="${esc(t.gift_id)}">${esc((t.gift_id || "").slice(0, 8))}</span>`},
      {k: "collection", t: "Подарок", h: t => giftCell(t.slug, t.collection, t.model)},
      {k: "cost", t: "Покупка", r: 1, h: t => `<b>${money(t.cost)}</b>`},
      {k: "sale_price", t: "Продажа", r: 1, h: t => money(t.sale_price)},
      {k: "fees", t: "Комиссии", r: 1, v: t => (t.buy_fee || 0) + (t.sell_fee || 0), h: t => money((t.buy_fee || 0) + (t.sell_fee || 0))},
      {k: "net_profit", t: "Прибыль", r: 1, title: "чистая, после комиссий", h: t => `<span class="${pnlCls(t.net_profit)}">${money(t.net_profit, {sign: true})}</span>`},
      {k: "roi", t: "ROI", r: 1, h: t => `<span class="${pnlCls(t.roi)}">${pct(t.roi)}</span>`},
      {k: "buy_ts", t: "Куплен", h: t => dt(t.buy_ts, true)},
      {k: "sell_ts", t: "Продан", h: t => dt(t.sell_ts, true)},
      {k: "duration", t: "Срок", h: t => dur(t.duration)},
      {k: "discount", t: "Скидка", r: 1, h: t => pct(t.discount, 1, false)},
      {k: "state", t: "Статус", h: t => statusTag(t)},
    ]});
    $$("#tr-k button").forEach(b => b.onclick = () => { fs.kind = b.dataset.k; $$("#tr-k button").forEach(x => x.classList.toggle("on", x === b)); draw(); });
    $("#tr-col").onchange = e => { fs.col = e.target.value; draw(); };
    $$("#tr-p button").forEach(b => b.onclick = () => { fs.period = b.dataset.k; $$("#tr-p button").forEach(x => x.classList.toggle("on", x === b)); draw(); });
    $("#tr-csv").onclick = () => exportCSV(filtered());
    draw();
  } catch (e) { el.innerHTML = stateBox("error", "Не удалось загрузить сделки", esc(e.message)); }
}
function exportCSV(rows) {
  const iso = ts => ts ? new Date(ts * 1000).toISOString() : "";
  const head = ["gift_id", "collection", "model", "title", "buy_price_ton", "sale_price_ton", "buy_fee_ton", "sell_fee_ton", "net_profit_ton", "roi_pct", "bought_at", "sold_at", "duration_h", "discount_pct", "status", "source"];
  const lines = [head.join(";")].concat(rows.map(t => [t.gift_id, t.collection, t.model, t.title, t.cost, t.sale_price, t.buy_fee, t.sell_fee, t.net_profit, t.roi, iso(t.buy_ts), iso(t.sell_ts), t.duration != null ? (t.duration / 3600).toFixed(2) : "", t.discount, t.sell_ts ? "sold" : (t.state || ""), t.source]
    .map(v => { const s = v == null ? "" : String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(";")));
  const blob = new Blob(["﻿" + lines.join("\n")], {type: "text/csv;charset=utf-8"});
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `trades_${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(`Выгружено строк: ${rows.length}`);
}

/* ---------- Analytics ---------- */
async function pageAnalytics(el) {
  const fs = st("analytics", {range: "all"});
  el.innerHTML = loading();
  try {
    const d = await api("trades");
    const ranges = {"24h": 86400, "7d": 7 * 86400, "30d": 30 * 86400, "90d": 90 * 86400, "all": Infinity};
    const since = Date.now() / 1000 - ranges[fs.range];
    const T = d.trades.filter(t => t.mode === "real");
    const C = T.filter(t => t.net_profit != null && t.sell_ts >= since).sort((a, b) => a.sell_ts - b.sell_ts);
    const open = T.filter(t => !t.sell_ts);
    const wins = C.filter(t => t.net_profit > 0), losses = C.filter(t => t.net_profit < 0);
    const invested = sum(C.map(t => t.cost + t.buy_fee));
    const realized = sum(C.map(t => t.net_profit));
    const bought = T.filter(t => t.buy_ts >= since);
    el.innerHTML = `<div class="filters"><div class="seg" id="an-r">${[["24h", "24 ч"], ["7d", "7 дн"], ["30d", "30 дн"], ["90d", "90 дн"], ["all", "Всё время"]].map(([k, t]) => `<button data-k="${k}" class="${fs.range === k ? "on" : ""}">${t}</button>`).join("")}</div>
      <span class="sub2">Реализованная прибыль считается только по проданным подаркам.</span></div>
    <div class="kpis">
      ${kpi("Реализованный PnL", money(realized, {sign: true}), `${C.length} сделок`, {cls: pnlCls(realized)})}
      ${kpi("Нереализованный PnL", money(sum(open.map(t => t.unrealized)), {sign: true}), "оценка, все открытые", {cls: pnlCls(sum(open.map(t => t.unrealized)))})}
      ${kpi("Win rate", C.length ? pct(wins.length / C.length * 100, 0, false) : "—", C.length ? `${wins.length} из ${C.length}` : "")}
      ${kpi("Средняя прибыль", wins.length ? money(sum(wins.map(t => t.net_profit)) / wins.length, {sign: true}) : "—", "на прибыльную сделку", {cls: wins.length ? "up" : "dim"})}
      ${kpi("Средний убыток", losses.length ? money(sum(losses.map(t => t.net_profit)) / losses.length, {sign: true}) : "—", "на убыточную сделку", {cls: losses.length ? "down" : "dim"})}
      ${kpi("Средняя скидка", bought.filter(t => t.discount != null).length ? pct(sum(bought.map(t => t.discount)) / bought.filter(t => t.discount != null).length, 1, false) : "—", "при покупке")}
      ${kpi("Средний срок", C.length ? dur(sum(C.map(t => t.duration)) / C.length) : "—", "от покупки до продажи")}
      ${kpi("ROI", invested ? pct(realized / invested * 100) : "—", "на закрытые сделки", {cls: pnlCls(realized)})}
      ${kpi("Оборот", money(sum(C.map(t => t.sale_price)) + sum(bought.map(t => t.cost))), "покупки и продажи")}
    </div>
    ${C.length < MIN_CLOSED ? gatePanel(C.length) : `<div class="grid g3" id="an-g">
      ${["Накопленный PnL", "PnL по дням", "PnL по неделям", "PnL по месяцам", "Win rate во времени", "Прибыль по коллекциям", "Прибыль по моделям", "Цена покупки и продажи", "Срок удержания", "Распределение ROI"]
        .map((t, i) => panel(t, chartBox("an-" + i, "sm"), {hint: ["", "", "", "", "накопительно", "", "", "TON", "часов", "%"][i]})).join("")}
    </div>`}`;
    $$("#an-r button").forEach(b => b.onclick = () => { fs.range = b.dataset.k; render(); });
    if (C.length < MIN_CLOSED) return;
    const group = (fmt) => { const m = new Map(); for (const t of C) { const k = fmt(new Date(t.sell_ts * 1000)); m.set(k, (m.get(k) || 0) + t.net_profit); } return m; };
    const dayK = x => x.toLocaleDateString("ru-RU", {day: "2-digit", month: "2-digit"});
    const weekK = x => { const d = new Date(x); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return "нед " + dayK(d); };
    const monK = x => x.toLocaleDateString("ru-RU", {month: "short", year: "2-digit"});
    let cum = 0;
    lineChart("an-0", C.map(t => dayK(new Date(t.sell_ts * 1000))), C.map(t => (cum += t.net_profit)), {color: "--up"});
    for (const [id, f] of [["an-1", dayK], ["an-2", weekK], ["an-3", monK]]) { const g = group(f); barPnL(id, [...g.keys()], [...g.values()]); }
    let w = 0; const wr = C.map((t, i) => { if (t.net_profit > 0) w++; return w / (i + 1) * 100; });
    const o = baseOpts(); o.scales.y.min = 0; o.scales.y.max = 100; o.scales.y.ticks.callback = v => v + "%"; o.plugins.tooltip.callbacks = {label: c => nf(0).format(c.raw) + "%"};
    mkChart("an-4", {type: "line", data: {labels: C.map(t => dayK(new Date(t.sell_ts * 1000))), datasets: [{data: wr, borderColor: css("--accent"), borderWidth: 1.8, pointRadius: 3, tension: .2}]}, options: o});
    const by = k => { const m = new Map(); for (const t of C) m.set(t[k] || "?", (m.get(t[k] || "?") || 0) + t.net_profit); return [...m].sort((a, b) => b[1] - a[1]).slice(0, 15); };
    const bc = by("collection"); hbar("an-5", bc.map(x => x[0]), bc.map(x => x[1]));
    const bm = by("model"); hbar("an-6", bm.map(x => x[0]), bm.map(x => x[1]));
    const so = baseOpts(); so.interaction = {mode: "nearest", intersect: true};
    so.scales.x = {type: "linear", title: {display: true, text: "покупка, TON", color: css("--muted")}, grid: {color: css("--line")}, ticks: {color: css("--muted")}};
    so.scales.y.title = {display: true, text: "продажа, TON", color: css("--muted")};
    so.plugins.tooltip.callbacks = {label: c => `${c.raw.t}: ${num(c.raw.x)} → ${num(c.raw.y)} TON`};
    const mx = Math.max(...C.map(t => Math.max(t.cost, t.sale_price))) * 1.1;
    mkChart("an-7", {type: "scatter", data: {datasets: [
      {data: C.map(t => ({x: t.cost, y: t.sale_price, t: t.title})), backgroundColor: C.map(t => t.net_profit >= 0 ? css("--up") : css("--down")), pointRadius: 5},
      {type: "line", data: [{x: 0, y: 0}, {x: mx, y: mx}], borderColor: css("--line-2"), borderDash: [4, 4], borderWidth: 1, pointRadius: 0}]}, options: so});
    const hb = bucket(C.filter(t => t.duration != null).map(t => t.duration / 3600), [0, 1, 6, 12, 24, 48, 96, 168, Infinity]); histo("an-8", hb.labels, hb.counts, "--accent", " сделок");
    const rb = bucket(C.map(t => t.roi), [-Infinity, -10, 0, 5, 10, 20, 50, Infinity]);
    rb.labels = rb.labels.map(l => l.replace("-Infinity–", "< ")); histo("an-9", rb.labels, rb.counts, "--up", " сделок");
  } catch (e) { el.innerHTML = stateBox("error", "Не удалось построить аналитику", esc(e.message)); }
}

/* ---------- System ---------- */
async function pageSystem(el) {
  el.innerHTML = loading();
  try {
    const s = await api("system", {fresh: true});
    const stIc = {ok: ["ok", "up"], bad: ["x", "down"], warn: ["alert", "dim"], unknown: ["help", "dim"]};
    const mr = s.mrkt;
    el.innerHTML = `
      ${hasMrkt() && mr.status === "banned" ? banner("bad", `<b>MRKT: аккаунт заблокирован</b> (первый 403 banned ${dt(mr.first_ban)}, последний ${dt(mr.last_ban?.[0])}). ${mr.auth_attempts_after_ban > 1 ? `После бана в логе ещё <b>${mr.auth_attempts_after_ban}</b> попыток входа: бот должен был остановить все запросы к MRKT до ручного вмешательства. Это нужно исправить в коде бота.` : ""}`) : ""}
      <div class="kpis">
        ${kpi("Бот", `<span class="dot ${s.bot.running ? "ok" : ""}"></span> ${s.bot.running ? "работает" : "остановлен"}`, `лог: ${ago(s.bot.log_mtime)}`, {title: s.bot.rule})}
        ${kpi("Площадки", esc(marketsLabel()), "из настроек бота (MARKETS)")}
        ${hasMrkt() ? kpi("MRKT", mr.status === "banned" ? '<span class="down">заблокирован</span>' : mr.status === "ok" ? '<span class="up">вход есть</span>' : "неизвестно", mr.last_ban ? `403 ${ago(mr.last_ban[0])}` : "") +
          kpi("Последний вход", mr.last_auth ? tm(mr.last_auth) : "—", mr.last_auth ? dt(mr.last_auth) : "") +
          kpi("Последний успешный запрос", mr.last_ok_request ? tm(mr.last_ok_request) : "—", "по логу") : ""}
        ${kpi("База", s.db.exists ? '<span class="up">доступна</span>' : '<span class="down">нет файла</span>', s.db.mtime ? `изменена ${ago(s.db.mtime)}` : "")}
        ${kpi("Последний бэкап", s.db.last_backup ? tm(s.db.last_backup) : "—", s.db.last_backup ? dt(s.db.last_backup) : "")}
      </div>
      <div class="grid g2">
        ${panel("Защита и безопасность", s.safety.map(x => { const [i, c] = stIc[x.state] || stIc.unknown; return `<div class="check">${ic(i, c)}<div><b>${esc(x.name)}</b><div class="d">${esc(x.detail)}</div></div></div>`; }).join(""))}
        ${panel("Последняя ошибка", s.last_error ? `<div class="kv"><div class="k">Когда</div><div class="v">${dt(s.last_error[0])}</div><div class="k">Уровень</div><div class="v">${esc(s.last_error[1])}</div><div class="k">Поток</div><div class="v">${esc(s.last_error[2])}</div></div><div class="mono" style="margin-top:10px;font-size:12px;color:var(--text-2);white-space:pre-wrap;word-break:break-word">${esc(s.last_error[3])}</div>` : empty("Ошибок нет"))}
        ${panel("HTTP-коды в логе", Object.keys(s.http).length ? `<div class="kv">${Object.entries(s.http).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<div class="k"><span class="tag ${k >= 500 ? "warn" : k >= 400 ? "down" : "up"}">${k}</span> ${{"403": "доступ запрещён", "429": "слишком много запросов", "502": "ошибка шлюза", "404": "не найдено", "401": "нет входа", "405": "метод не разрешён"}[k] || ""}</div><div class="v">${n}</div>`).join("")}</div>` : empty("Кодов нет"), {hint: s.requests_accounting})}
        ${panel("Активность потоков бота", `<div class="kv">${s.threads.slice(0, 14).map(([k, n]) => `<div class="k mono" style="font-size:12px">${esc(k)}</div><div class="v">${n}</div>`).join("")}</div>`, {hint: "строк в логе по потокам"})}
        ${panel("Запросы по адресам", s.endpoints.length ? `<div class="kv">${groupEndpoints(s.endpoints).map(([k, n]) => `<div class="k mono" style="font-size:12px;overflow:hidden;text-overflow:ellipsis">${esc(k)}</div><div class="v">${n}</div>`).join("")}</div>` : empty("Нет данных"), {hint: "только запросы, попавшие в лог"})}
        ${panel("База данных", `<div class="kv">
          <div class="k">Размер</div><div class="v">${s.db.size ? num(s.db.size / 1048576, 1) + " МБ" : "—"}</div>
          <div class="k">Копия для панели</div><div class="v">${s.db.snapshot_at ? tm(s.db.snapshot_at) : "—"}</div>
          ${Object.entries(s.db.tables).map(([k, n]) => `<div class="k mono" style="font-size:12px">${esc(k)}</div><div class="v">${num(n, 0)}</div>`).join("")}
        </div>${s.db.snapshot_error ? banner("bad", esc(s.db.snapshot_error)) : ""}`, {hint: "панель читает копию, оригинал не меняется"})}
      </div>`;
  } catch (e) { el.innerHTML = stateBox("error", "Не удалось получить состояние", esc(e.message)); }
}

function groupEndpoints(list) {
  const m = new Map();
  for (const [k, n] of list) { const g = k.replace(/\/gift\/[^/?]+$/, "/gift/*"); m.set(g, (m.get(g) || 0) + n); }
  return [...m].sort((a, b) => b[1] - a[1]);
}

/* ---------- Settings ---------- */
async function pageSettings(el) {
  el.innerHTML = loading();
  try {
    const s = await api("settings");
    const groups = {};
    for (const f of s.fields) (groups[f.group] = groups[f.group] || []).push(f);
    const val = f => { const v = s.values[f.key]; if (v == null) return '<span class="dim">—</span>'; if (f.type === "bool") return v ? '<span class="tag up">вкл</span>' : '<span class="tag">выкл</span>'; return `<span class="mono">${esc(v)}</span>`; };
    const refresh = store.get("refresh", 30);
    el.innerHTML = `
      ${banner("warn", `<b>Настройки бота здесь только для просмотра.</b> Меняй их командой <span class="mono">/set КЛЮЧ значение</span> в Telegram: бот сам проверит значение и сохранит в settings_override.json. Из панели настройки не меняются.`)}
      <div class="grid g2">
        ${panel("Панель", `<div class="kv">
          <div class="k">Валюта</div><div class="v"><div class="seg" id="st-ccy">${["USD", "TON"].map(c => `<button data-k="${c}" class="${CCY === c ? "on" : ""}">${c}</button>`).join("")}</div></div>
          <div class="k">Тема</div><div class="v"><div class="seg" id="st-theme">${[["dark", "Тёмная"], ["light", "Светлая"]].map(([k, t]) => `<button data-k="${k}" class="${(document.documentElement.dataset.theme || "dark") === k ? "on" : ""}">${t}</button>`).join("")}</div></div>
          <div class="k">Обновление данных</div><div class="v"><select id="st-ref">${[[0, "вручную"], [15, "каждые 15 с"], [30, "каждые 30 с"], [60, "каждую минуту"]].map(([k, t]) => `<option value="${k}" ${refresh == k ? "selected" : ""}>${t}</option>`).join("")}</select></div>
          <div class="k">Курс TON/USD</div><div class="v">${rate() ? "$" + num(rate(), 3) + ` <span class="src">CoinGecko</span>` : '<span class="dim">недоступен, суммы в TON</span>'}</div>
          <div class="k">Экспорт сделок</div><div class="v"><a class="btn" href="#/trades">${ic("download")}CSV в Сделках</a></div>
          ${STATIC ? `<div class="k">Доступ к сайту</div><div class="v"><button class="btn" id="st-lock">${ic("lock")}Выйти и забыть пароль</button></div>` : ""}
        </div>`)}
        ${panel("Аккаунт и режим", `<div class="kv">
          <div class="k">Учебный режим снайпера</div><div class="v">${s.values.SNIPER_DRY_RUN ? "вкл" : "выкл"}</div>
          <div class="k">Автопокупка</div><div class="v">${s.values.AUTOBUY ? "вкл" : "выкл"}</div>
          <div class="k">Площадки</div><div class="v">${esc(marketsLabel())}</div>
          ${hasMrkt() ? `<div class="k">Покупки на MRKT</div><div class="v">${s.values.AUTOBUY_MRKT ? "вкл" : "выкл"}</div>` : ""}
        </div><div class="sub2" style="margin-top:8px">Токены, initData и ключи из .env панель не читает и не показывает.</div>`)}
        ${panel("Уведомления в Telegram", `<div class="kv">
          ${[["Покупки", "OK"], ["Неудачные покупки", "OK"], ["Продажи", "OK"], ["Офферы", s.values.OFFERS_NOTIFY == null ? "?" : s.values.OFFERS_NOTIFY ? "вкл" : "выкл"], ["Ошибки API", "OK"], ["Остановка бота / потеря связи", "OK"]].map(([k, v]) => `<div class="k">${k}</div><div class="v">${v === "OK" ? '<span class="tag">всегда</span>' : esc(v)}</div>`).join("")}
        </div><div class="sub2" style="margin-top:8px">Бот шлёт эти сообщения сам. Включать и выключать каждый тип отдельно пока нельзя.</div>`)}
        ${panel("Списки коллекций", `<div class="kv">
          <div class="k">Только эти (COLLECTIONS_ONLY)</div><div class="v">${esc(s.values.COLLECTIONS_ONLY || "все")}</div>
          <div class="k">Исключить (COLLECTIONS_SKIP)</div><div class="v">${esc(s.values.COLLECTIONS_SKIP || "нет")}</div>
          <div class="k">Снайпер: разрешено (SNIPER_ALLOW)</div><div class="v">${esc(s.values.SNIPER_ALLOW || "все")}</div>
        </div>`)}
      </div>
      ${Object.entries(groups).map(([g, fs]) => `<div class="section-t">${esc(g)}</div><div class="panel">${(() => {
        return `<div class="tbl" style="max-height:none"><table><thead><tr><th>Параметр</th><th>Ключ</th><th class="r">Значение</th><th>Откуда</th><th class="r">Допустимо</th></tr></thead><tbody>${fs.map(f => `<tr><td class="strong">${esc(f.label)}</td><td class="mono sec" style="font-size:12px">${esc(f.key)}</td><td class="r">${val(f)}</td><td><span class="src">${esc(s.source[f.key] || "—")}</span></td><td class="r dim">${f.min != null ? `${f.min} … ${f.max}` : ""}</td></tr>`).join("")}</tbody></table></div>`;
      })()}</div>`).join("")}`;
    $$("#st-ccy button").forEach(b => b.onclick = () => setCcy(b.dataset.k));
    $$("#st-theme button").forEach(b => b.onclick = () => { document.documentElement.dataset.theme = b.dataset.k; store.set("theme", b.dataset.k); render(); });
    if (STATIC) $("#st-lock").onclick = lockSite;
    $("#st-ref").onchange = e => { store.set("refresh", +e.target.value); setupRefresh(); toast("Сохранено"); };
  } catch (e) { el.innerHTML = stateBox("error", "Не удалось загрузить настройки", esc(e.message)); }
}

/* ============================== каркас ============================== */
const RENDER = {dashboard: pageDashboard, live: pageLive, autobuy: pageAutobuy, market: pageMarket, portfolio: pagePortfolio, trades: pageTrades, analytics: pageAnalytics, system: pageSystem, settings: pageSettings};
function current() {
  let p = location.hash.replace(/^#\/?/, "").split("?")[0];
  if (p === "sniper") p = "autobuy";   // старые ссылки на «Снайпер»
  return RENDER[p] ? p : "dashboard";
}
/* Каждый показ страницы рисуется в свой контейнер: запоздавший ответ старой страницы пишет в отсоединённый
   узел и не затирает новую. При повторном показе той же страницы (автообновление) прокрутка сохраняется. */
let RENDER_SEQ = 0, SHOWN = null;
async function render() {
  const p = current(), meta = PAGES.find(x => x.id === p), seq = ++RENDER_SEQ;
  const page = $("#page"), same = SHOWN === p, y = scrollY;
  SHOWN = p;
  $$("#nav a").forEach(a => a.classList.toggle("on", a.dataset.p === p));
  $("#page-title").textContent = meta.t; $("#page-sub").textContent = meta.sub;
  document.title = meta.t + " · Gift Terminal";
  if (same) page.style.minHeight = page.offsetHeight + "px";   // пока грузится, высота не схлопывается
  destroyCharts();
  const box = document.createElement("div");
  page.replaceChildren(box);
  try { await RENDER[p](box); }
  finally { if (seq === RENDER_SEQ) { page.style.minHeight = ""; if (same) scrollTo(0, y); } }
}
function nav() {
  let g = "", html = "";
  for (const p of PAGES) { if (p.grp !== g) { g = p.grp; html += `<div class="grp">${g}</div>`; } html += `<a href="#/${p.id}" data-p="${p.id}">${ic(p.icon)}<span>${p.t}</span></a>`; }
  $("#nav").innerHTML = html;
}
async function sideStatus() {
  try {
    const [m, s, o] = await Promise.all([api("meta", {fresh: true}), api("system", {fresh: true}), api("overview", {fresh: true})]);
    META = m;
    const mr = s.mrkt.status;
    const mode = modeTag(m.account.bot_mode), bal = m.status?.balance?.portals;
    const mobile = "";   // на телефоне режим и баланс в строке статуса
    $("#side-status").innerHTML = `
      <div class="row"><span class="k">Бот</span><span><span class="dot ${s.bot.running ? "ok" : ""}"></span> ${s.bot.running ? "работает" : "остановлен"}</span></div>
      <div class="row"><span class="k">Площадки</span><span>${esc(marketsLabel())}</span></div>
      ${hasMrkt() ? `<div class="row"><span class="k">MRKT</span><span><span class="dot ${mr === "banned" ? "bad" : mr === "ok" ? "ok" : ""}"></span> ${mr === "banned" ? "заблокирован" : mr === "ok" ? "подключён" : "неизвестно"}</span></div>` : ""}
      <div class="row"><span class="k">Режим</span><span>${mode}</span></div>
      <div class="row"><span class="k">Баланс</span><span class="num">${bal == null ? "—" : num(bal) + " TON"}</span></div>
      <div class="row"><span class="k">В позициях</span><span class="num">${money(o.kpi.invested_open)}</span></div>`;
    $("#live").innerHTML = (STATIC ? `<span class="dot ${Date.now() / 1000 - m.now < 7200 ? "ok" : "warn"}"></span><span title="данные выгружены публикатором">снимок от ${dt(m.now)}</span>` : `<span class="dot ${s.bot.running ? "ok" : ""}"></span><span class="upd-t">обновлено </span>${tm(m.now)}`) + mobile;
    renderStatusbar(m);
    drawCcy();
  } catch (e) {
    $("#side-status").innerHTML = `<div class="row"><span class="k">Сервер</span><span class="down">нет связи</span></div>`;
    $("#live").innerHTML = `<span class="dot bad"></span>${STATIC ? esc(e.message) : "нет связи с server.py"}`;
  }
}
function drawCcy() {
  $("#ccy").innerHTML = ["USD", "TON"].map(c => `<button data-k="${c}" class="${CCY === c ? "on" : ""}" ${c === "USD" && !rate() ? 'disabled title="курс недоступен"' : ""}>${c}</button>`).join("");
  $$("#ccy button").forEach(b => b.onclick = () => setCcy(b.dataset.k));
}
function setCcy(c) { CCY = c; store.set("ccy", c); drawCcy(); render(); }
let timer = null;
function setupRefresh() {
  clearInterval(timer);
  const sec = store.get("refresh", 30);
  if (sec > 0) timer = setInterval(async () => {
    if ($("#drawer").classList.contains("open") || document.activeElement?.matches("input,select") || document.hidden) return;
    resetData();
    await sideStatus(); render();
  }, sec * 1000);
}

(async function boot() {
  const th = store.get("theme", "dark"); document.documentElement.dataset.theme = th;
  Chart.defaults.font.family = "'IBM Plex Sans', system-ui, sans-serif";
  nav();
  $("#refresh").innerHTML = ic("refresh");
  $("#refresh").onclick = async () => { resetData(); await sideStatus(); await render(); toast("Данные обновлены"); };
  await sideStatus();
  if (CCY === "USD" && !rate()) CCY = "TON";
  drawCcy();
  addEventListener("hashchange", () => { closeDrawer(); render(); });
  await render();
  setupRefresh();
})();
