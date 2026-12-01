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
/* v58: какие данные нужны странице - чтобы при автообновлении скачать их ЗАРАНЕЕ и подменить страницу за один кадр */
const USED = {};
async function fetchApi(path) {
  if (STATIC) return staticApi(path);
  const r = await fetch("/api/" + path, {cache: "no-store"});
  const d = await r.json().catch(() => ({error: "сервер вернул не JSON"}));
  if (!r.ok || d.error) throw new Error(d.error || ("HTTP " + r.status));
  return d;
}
async function api(path, {fresh} = {}) {
  if (!path.startsWith("gift")) (USED[current()] ||= new Set()).add(path);
  if (!fresh && cache[path] && Date.now() - cache[path].t < 4000) return cache[path].d;
  const d = await fetchApi(path);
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
const stateBox = (kind, title, text = "") => `<div class="state ${kind === "error" ? "err" : ""}">${ic(kind === "error" ? "alert" : kind === "need" ? "plug" : "help")}<b>${esc(title)}</b>${text ? `<div>${text}</div>` : ""}</div>`;
const empty = (title, text) => stateBox("empty", title, text);
const loading = () => `<div class="skel"></div>`;
function kpi(label, value, sub = "", {cls = "", na = false, title = ""} = {}) {
  return `<div class="kpi ${na ? "na" : ""}" title="${esc(title)}"><div class="l">${label}</div><div class="v ${cls}">${value}</div>${sub ? `<div class="s">${sub}</div>` : ""}</div>`;
}
function panel(title, body, {hint = "", actions = "", id = "", flush = false} = {}) {
  return `<section class="panel" ${id ? `id="${id}"` : ""}><div class="panel-h"><div><h2>${title}</h2>${hint ? `<div class="hint">${hint}</div>` : ""}</div><div>${actions}</div></div><div class="${flush ? "" : "panel-b"}">${body}</div></section>`;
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
  const grid = css("--chart-grid") || css("--line"), txt = css("--muted");
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;   // тема «Терминал» = моноширинный
  return {
    responsive: true, maintainAspectRatio: false, animation: false,
    interaction: {mode: "index", intersect: false},
    plugins: {legend: {display: false}, tooltip: {backgroundColor: css("--panel-2"), borderColor: css("--line-2"), borderWidth: 1, titleColor: css("--text"), bodyColor: css("--text-2"), padding: 10, cornerRadius: 6, displayColors: false, titleFont: {weight: "500"}}},
    scales: {
      x: {grid: {display: false}, border: {color: grid}, ticks: {color: txt, maxRotation: 0, autoSkipPadding: 12, font: {size: 11}}},
      y: {grid: {color: grid}, border: {display: false}, ticks: {color: txt, font: {size: 11, family: css("--mono")}}},
    },
  };
}
let ANIM_UNTIL = 0;
const MOTION = !matchMedia("(prefers-reduced-motion: reduce)").matches;
function mkChart(id, cfg) {
  const el = document.getElementById(id); if (!el) return;
  // v58: график «прорисовывается» при открытии страницы или карточки; при автообновлении - мгновенно
  if (MOTION && (Date.now() < ANIM_UNTIL || id.startsWith("dr-")) && cfg.options) cfg.options.animation = {duration: 650, easing: "easeOutQuart"};
  if (charts.has(id)) charts.get(id).destroy();
  charts.set(id, new Chart(el, cfg));
}
const chartBox = (id, cls = "") => `<div class="chart ${cls}"><canvas id="${id}"></canvas></div>`;
/* в графиках значения уже переведены в валюту экрана (ccyVal); money() ждёт TON, поэтому переводим обратно */
const tonTip = c => money((c.parsed.y ?? c.parsed.x) / (CCY === "USD" && rate() ? rate() : 1)).replace(/<[^>]+>/g, "");
function barPnL(id, labels, values) {
  const o = baseOpts(); o.plugins.tooltip.callbacks = {label: c => tonTip(c)};
  mkChart(id, {type: "bar", data: {labels, datasets: [{data: values.map(v => ccyVal(v)), backgroundColor: values.map(v => v >= 0 ? css("--up") : css("--down")), borderRadius: css("--chart-line") ? 0 : 3, maxBarThickness: 28}]}, options: withCcyAxis(o)});
}
/* v59: продажи -> график, а не облако точек: медиана цены по интервалам времени + коридор (средняя половина продаж).
   Выбросы (в 3 раза дороже/дешевле медианы - обычно редкие фоны) в линию не идут, их число пишется под графиком. */
const quant = (a, f) => { const i = (a.length - 1) * f, lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); };
const SALE_STEPS = [900, 1800, 3600, 7200, 10800, 21600, 43200, 86400, 172800, 604800];
function salesSeries(sales, maxPoints = 36) {
  const S = sales.filter(s => s.price > 0 && s.ts).sort((a, b) => a.ts - b.ts);
  if (!S.length) return {pts: [], out: 0, step: 0};
  const med = quant(S.map(s => s.price).sort((a, b) => a - b), .5);
  const keep = S.filter(s => s.price <= med * 3 && s.price >= med / 3), out = S.length - keep.length;
  if (keep.length <= 24) return {pts: keep.map(s => ({x: s.ts, y: ccyVal(s.price), lo: ccyVal(s.price), hi: ccyVal(s.price), n: 1, s})), out, step: 0};
  const span = keep[keep.length - 1].ts - keep[0].ts, step = SALE_STEPS.find(b => b >= Math.max(span / maxPoints, span * 4 / keep.length)) || SALE_STEPS[SALE_STEPS.length - 1];   // в среднем >= 4 продаж на точку
  const m = new Map();
  for (const x of keep) { const k = Math.floor(x.ts / step); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
  const pts = [...m].sort((a, b) => a[0] - b[0]).map(([k, a]) => {
    const p = a.map(x => x.price).sort((u, v) => u - v);
    return {x: Math.round(a.reduce((t, x) => t + x.ts, 0) / a.length), y: ccyVal(quant(p, .5)), lo: ccyVal(quant(p, .25)), hi: ccyVal(quant(p, .75)),
            n: a.length, s: a[a.length - 1], k0: k * step, k1: (k + 1) * step};
  });
  return {pts, out, step};
}
const stepName = st => !st ? "по каждой продаже" : "медиана за " + (st < 3600 ? st / 60 + " мин" : st < 86400 ? st / 3600 + " ч" : st === 86400 ? "сутки" : st / 86400 + " дн");
const tipMoney = v => money(v / (CCY === "USD" && rate() ? rate() : 1)).replace(/<[^>]+>/g, "");
const salesTip = {
  title: c => { const r = c[0].raw; return r.n > 1 ? `${dt(r.k0)} – ${r.k1 - r.k0 < 86400 ? tm(r.k1) : dt(r.k1)}` : dt(r.x); },
  label: c => { const r = c.raw; return r.n > 1 ? [`медиана ${tipMoney(r.y)}`, `${r.n} продаж · ${tipMoney(r.lo)} – ${tipMoney(r.hi)}`]
    : [`${tipMoney(r.y)}${r.s?.number ? " · #" + r.s.number : ""}`, [r.s?.backdrop, r.s?.symbol].filter(Boolean).join(" · ")].filter(Boolean); },
};
function salesNote(r) { return `${stepName(r.step)}${r.step ? ", полоса - где прошла средняя половина продаж" : ""}${r.out ? ` · без ${r.out} ${r.out === 1 ? "выброса" : "выбросов"} (в 3 раза дороже или дешевле обычного)` : ""}`; }
function lineChart(id, labels, values, {color = "--accent", fill = true} = {}) {
  const o = baseOpts(); o.plugins.tooltip.callbacks = {label: c => tonTip(c)};
  const line = css("--chart-line");
  if (line) {   // тема «Терминал»: тонкая светлая линия без заливки, точка-акцент только на последнем значении
    const last = values.length - 1, acc = css("--accent");
    o.scales.x.border = {color: css("--line-2")};
    mkChart(id, {type: "line", data: {labels, datasets: [{data: values.map(v => ccyVal(v)), borderColor: line, fill: false, borderWidth: 1.5,
      pointRadius: values.map((_, i) => i === last ? 3.5 : 0), pointBackgroundColor: acc, pointBorderWidth: 0,
      pointHoverRadius: 4, pointHoverBackgroundColor: acc, tension: .3}]}, options: withCcyAxis(o)});
    return;
  }
  const c = css(color);
  mkChart(id, {type: "line", data: {labels, datasets: [{data: values.map(v => ccyVal(v)), borderColor: c, backgroundColor: c + "1f", fill, borderWidth: 1.8, pointRadius: values.length < 30 ? 3 : 0, pointHoverRadius: 4, tension: .2, stepped: false}]}, options: withCcyAxis(o)});
}
function hbar(id, labels, values, {money: isMoney = true, color} = {}) {
  const o = baseOpts(); o.indexAxis = "y"; o.scales.y.ticks.font = {size: 11}; o.scales.x.grid = {color: css("--line")};
  o.plugins.tooltip.callbacks = {label: c => isMoney ? tonTip({parsed: {y: c.raw}}) : String(c.raw)};
  mkChart(id, {type: "bar", data: {labels, datasets: [{data: values.map(v => isMoney ? ccyVal(v) : v), backgroundColor: values.map(v => color ? css(color) : v >= 0 ? css("--up") : css("--down")), borderRadius: css("--chart-line") ? 0 : 3, maxBarThickness: 18}]}, options: o});
}
function histo(id, labels, counts, color = "--accent", unit = "") {
  const o = baseOpts(); o.scales.y.ticks.precision = 0; o.plugins.tooltip.callbacks = {label: c => `${c.raw}${unit}`};
  mkChart(id, {type: "bar", data: {labels, datasets: [{data: counts, backgroundColor: css(color), borderRadius: css("--chart-line") ? 0 : 3, maxBarThickness: 36}]}, options: o});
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
  {id: "dashboard", t: "Сводка", icon: "dashboard", sub: "Главное за минуту"},
  {id: "live", t: "Лайв", icon: "zap", sub: "Выгодные лоты прямо сейчас"},
  {id: "portfolio", t: "Портфель", icon: "portfolio", sub: "Подарки, которые бот держит"},
  {id: "trades", t: "Сделки", icon: "trades", sub: "Покупки, продажи и результат"},
  {id: "settings", t: "Настройки", icon: "settings", sub: "Состояние бота, автопокупка и параметры"},
];
/* старые адреса страниц ведут туда, куда их перенесли */
const ALIAS = {sniper: "settings", autobuy: "settings", system: "settings", analytics: "trades", market: "live"};
const S = {}; // состояние фильтров по страницам
const st = (p, d) => S[p] || (S[p] = d);

/* свёрнутый блок «Подробнее»: грузит данные только при первом открытии, помнит, что был открыт (автообновление) */
const MORE = {};
function more(id, title, hint = "") {
  return `<details class="more" data-more-id="${id}" ${MORE[id] ? "open" : ""}><summary>${title}${hint ? ` <span class="dim">· ${hint}</span>` : ""}</summary><div class="more-b"></div></details>`;
}
function wireMore(el, loaders) {
  $$("details[data-more-id]", el).forEach(d => {
    const id = d.dataset.moreId, fn = loaders[id], body = $(".more-b", d);
    let done = false;
    const go = () => {
      if (done || !fn) return; done = true; body.innerHTML = loading();
      Promise.resolve().then(() => fn(body)).catch(e => { body.innerHTML = stateBox("error", "Не удалось загрузить", esc(e.message)); });
    };
    d.addEventListener("toggle", () => { MORE[id] = d.open; if (d.open) go(); });
    if (d.open) go();
  });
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
/* короткий список выгодных лотов для Сводки */
function dealsHtml(deals) {
  if (!deals.length) return empty("Сейчас выгодных лотов нет", "Бот сравнивает каждый лот с ценой реальных продаж");
  return `<div class="deals">${deals.map(x => {
    const tag = x.buy_link ? `a href="${esc(x.buy_link)}" target="_blank" rel="noopener"` : "div";
    return `<${tag} class="deal">${giftCell(x.slug, x.collection + (x.number ? " #" + x.number : ""), x.model + (x.backdrop ? " · " + x.backdrop : ""), x.backdrop)}
      <div class="r"><b class="num">${money(x.price)}</b><div class="up num">${pct(x.pct, 0)}</div></div></${x.buy_link ? "a" : "div"}>`;
  }).join("")}</div>`;
}

/* строка состояния бота: работает ли, режим, баланс, покупки за сутки */
function botLine() {
  const s = META?.status || {}, L = s.limits || {}, t = s.today || {}, bal = s.balance?.portals, run = SYS?.bot?.running;
  return `<div class="botline">
    <span><span class="dot ${run ? "ok" : run === false ? "bad" : ""}"></span> Бот ${run ? "работает" : run === false ? "остановлен" : "—"}</span>
    ${modeTag(META?.account?.bot_mode)}
    <span><span class="dim">Баланс</span> <b class="num">${bal == null ? "—" : num(bal) + " TON"}</b></span>
    ${L.max_buys_day ? `<span><span class="dim">Сегодня куплено</span> <b class="num">${num(t.buys || 0, 0)} из ${num(L.max_buys_day, 0)}</b></span>` : ""}
  </div>`;
}

async function pageDashboard(el) {
  el.innerHTML = loading();
  try {
    const [o, lv] = await Promise.all([api("overview"), api("live").catch(() => null)]);
    const k = o.kpi, daily = o.daily || [];
    const deals = (lv?.deals || []).filter(x => !x.gone).slice(0, 5);
    el.innerHTML = `${botLine()}
      <div class="kpis">
        ${kpi("Прибыль", money(k.realized, {sign: true}), `${num(k.sales, 0)} продаж, после комиссий`, {cls: pnlCls(k.realized)})}
        ${kpi("В позициях", money(k.invested_open), `${num(k.inventory, 0)} шт.${k.inventory ? " · если продать " + money(k.unrealized, {sign: true}) : ""}`)}
        ${kpi("Сегодня", money(k.today, {sign: true}), "за 7 дней " + money(k.week, {sign: true}), {cls: pnlCls(k.today)})}
        ${kpi("Win rate", k.win_rate == null ? "—" : pct(k.win_rate, 0, false), k.sales ? `доля прибыльных продаж` : "продаж ещё не было")}
      </div>
      <div class="grid g-2-1">
        ${panel("Прибыль, накопительно", daily.length >= 2 ? chartBox("d-pnl") : empty("Пока мало данных", "График появится после продаж в разные дни"), {actions: `<a class="btn" href="#/trades">Сделки</a>`})}
        ${panel("Выгодно сейчас", dealsHtml(deals), {flush: true, actions: `<a class="btn" href="#/live">Все</a>`})}
      </div>`;
    if (daily.length >= 2) lineChart("d-pnl", daily.map(d => d.day.slice(8, 10) + "." + d.day.slice(5, 7)), daily.map(d => d.cum));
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
/* v60: MRKT Arbitrage Radar - кандидаты «купить на MRKT -> продать на Portals» по потоку see.tg */
const COST_NAME = {portals_sell_fee: "комиссия Portals", mrkt_buy_fee: "комиссия MRKT", transfer_ton: "перевод"};
const durS = s => s == null ? "—" : s < 60 ? Math.round(s) + " с" : s < 3600 ? Math.max(1, Math.round(s / 60)) + " мин" : s < 86400 ? (s / 3600).toFixed(1) + " ч" : (s / 86400).toFixed(1) + " дн";
function radarRow(e) {
  const age = e.listing_age_s != null ? durS(e.listing_age_s) : "≥ " + durS(e.seen_age_s);
  const tag = e.status === "SIGNAL" ? '<span class="tag up">сигнал</span>' : e.status === "CANDIDATE" ? '<span class="tag warn">кандидат</span>' : '<span class="tag">ниже 15%</span>';
  const conf = {high: "высокая", medium: "средняя", low: "низкая"}[e.confidence] || e.confidence;
  return `<div class="live-row"><span>${esc(e.collection + (e.num ? " #" + e.num : "") + " · " + e.model + (e.backdrop ? " · " + e.backdrop : ""))} ${tag}${e.state === "UNKNOWN" ? ' <span class="tag down" title="после обрыва потока лот мог быть продан или переоценён">не подтверждён</span>' : ""}</span>
    <span>${money(e.buy)} → ~${money(e.sell_est)} <span class="${e.net_ton >= 0 ? "up" : "down"}">${money(e.net_ton, {sign: true})} · ${pct(e.net_pct, 1)}</span></span></div>
    <div class="sub2" style="margin:-4px 0 8px">оценка продажи: p25 ${money(e.p25)}, медиана ${money(e.median)}${e.portals_floor ? ", дно Portals " + money(e.portals_floor) : ", дно Portals неизвестно"} (${esc(e.scope)}) · продаж 7д/24ч ${e.sales_7d}/${e.sales_24h} · уверенность ${esc(conf)} · листинг ${age}
    ${e.reasons?.length ? `<br><span class="dim">${esc(e.reasons.join("; "))}</span>` : ""}</div>`;
}
function radarMetricsHtml(m) {
  if (!m) return "";
  if (m.error) return `<div class="sub2 dim">Замеры: ${esc(m.error)}</div>`;
  const L = m.latency || {}, T = m.lifetime || {}, A = T.all || {}, C = T.cheap || {}, S = m.spread || {}, X = (m.exits || {}).positions || [];
  const sg = v => v == null ? "—" : (v > 0 ? "+" : "") + num(v, 1) + "%";
  return `<div class="bt-h">Замеры: есть ли тут арбитраж (за ${num(T.hours || 0, 1)} ч сбора)</div>
    <div class="sub2">Задержка see.tg: медиана ${L.p50_s ?? "—"} с, у 90% событий до ${L.p90_s ?? "—"} с (на столько мы позже тех, кто смотрит MRKT напрямую).</div>
    <div class="sub2">Все лоты MRKT с увиденным выставлением: ${num(A.n || 0, 0)}, продано ${num(A.sold || 0, 0)}, медиана до продажи ${durS(A.sold_life_p50_s)}, быстрее минуты ${A.sold_under_60s_pct == null ? "—" : pct(A.sold_under_60s_pct, 0, false)}, быстрее 5 мин ${A.sold_under_5m_pct == null ? "—" : pct(A.sold_under_5m_pct, 0, false)}.</div>
    <div class="sub2"><b>Дешёвые (по оценке чистыми от 15%): ${num(C.n || 0, 0)}</b> - продано ${num(C.sold || 0, 0)}, снято ${num(C.delisted || 0, 0)}, ещё в продаже ${num(C.active || 0, 0)}; прожили дольше минуты ${num(C.lived_over_60s || 0, 0)} (≈${num(C.lived_over_60s_per_day || 0, 0)} в сутки)${C.sold ? `, проданные ушли за медиану ${durS(C.sold_life_p50_s)}` : ""}.
      <span class="dim">Если дешёвые уходят быстрее минуты - вручную не успеть; если долго висят - скорее всего с ними что-то не так.</span></div>
    <div class="sub2">Спред: продажи MRKT ${sg(S.mrkt_vs_portals_pct)} к медиане продаж Portals той же модели (${num(S.n || 0, 0)} продаж)${(S.by_hour || []).length ? " · по часам: " + S.by_hour.map(h => `${h.hour}ч ${sg(h.mrkt_vs_portals_pct)} (${h.n})`).join(", ") : ""}.</div>
    ${(S.models || []).length ? `<div class="sub2">Модели с заметной разницей (от 3 продаж на MRKT): ${S.models.slice(0, 8).map(x => `${esc(x.collection + " · " + x.model)} ${sg(x.mrkt_vs_portals_pct)}`).join("; ")}</div>` : ""}
    <div class="sub2">Где выгоднее продать купленное ботом: ${X.length ? X.map(x => `${esc(x.title || x.model)} - Portals ${x.portals_net != null ? money(x.portals_net) : "—"} / MRKT ${x.mrkt_net != null ? money(x.mrkt_net) : "—"}${x.better ? ` → <b>${x.better}</b> (${sg(x.gain_pct)})` : " (мало данных)"}`).join("; ") : "открытых позиций нет"}${m.exits && !m.exits.mrkt_sell_fee_confirmed ? ` <span class="dim">(комиссия продавца MRKT ${pct((m.exits.mrkt_sell_fee || 0) * 100, 0, false)} не подтверждена)</span>` : ""}.</div>`;
}
function radarHtml(r) {
  if (!r) return `<div class="panel" style="padding:12px 14px"><div class="sub2">Радар не подключён</div></div>`;
  if (r.error) return `<div class="panel" style="padding:12px 14px"><div class="sub2">Радар: ${esc(r.error)}</div></div>`;
  const h = r.health || {}, st = h.states || {}, I = r.items || [], B = r.below || [], U = r.costs_unconfirmed || [];
  const cost = k => { const c = (r.costs || {})[k] || {}; return `${COST_NAME[k]} ${k === "transfer_ton" ? money(c.value) : pct((c.value || 0) * 100, 0, false)}${c.confirmed ? "" : " (не подтверждено)"}`; };
  return `<div class="panel" style="padding:12px 14px">
    <div class="live-row"><span><span class="dot ${h.ok ? "ok" : "bad"}"></span> Поток MRKT (see.tg): ${h.ok ? "идёт" : "данные неполные"}${h.alive_age_s != null ? ` · отклик ${durS(h.alive_age_s)} назад` : ""}</span>
      <span class="dim">без обрывов за 24 ч ${pct(h.uptime_24h_pct ?? 0, 1, false)} · обрывов ${h.gaps_24h ?? 0} · сбор с ${h.collecting_since ? dt(h.collecting_since) : "—"}</span></div>
    <div class="sub2">Охват рынка MRKT: ${h.coverage_pct == null ? "ещё считается" : pct(h.coverage_pct, 0, false)} событий по лотам, которые мы видели выставленными (растёт по мере сбора) ·
      лотов: в продаже ${num(st.ACTIVE || 0, 0)}, не подтверждены после обрыва ${num(st.UNKNOWN || 0, 0)}, продано ${num(st.SOLD || 0, 0)}, снято ${num(st.DELISTED || 0, 0)} ·
      сопоставлено с Portals ${num(r.matched || 0, 0)}${h.unknown_stale ? ` · скрыто устаревших «не подтверждён» ${num(h.unknown_stale, 0)}` : ""}</div>
    ${(r.blockers || []).map(b => `<div class="sub2 down">⚠ ${esc(b)} - сигналов нет</div>`).join("")}
    <div class="sub2">Расходы: ${["mrkt_buy_fee", "portals_sell_fee", "transfer_ton"].map(cost).join(" · ")}.
      ${U.length ? "<b>Не все расходы подтверждены - показываем только кандидатов, прибыль не подтверждена.</b>" : ""}
      Цена продажи - оценка по прошлым продажам Portals (p25, не выше дна текущих лотов), не гарантия. Покупка на MRKT, вывод и перевод - вручную, бот на MRKT не покупает.</div>
    ${radarMetricsHtml(r.metrics)}
    <div class="bt-h">Перспективные: чистыми от 15% (${num(I.length, 0)})</div>
    ${I.length ? I.map(radarRow).join("") : `<div class="sub2">Сейчас нет</div>`}
    <div class="bt-h">Ниже порога 15%, но в плюс (${num(B.length, 0)})</div>
    ${B.length ? B.slice(0, 30).map(radarRow).join("") : `<div class="sub2">Сейчас нет</div>`}
  </div>`;
}
/* ---------- Лайв: выгодные лоты; «почти выгодные» и срез рынка - в «Подробнее» ---------- */
async function pageLive(el) {
  const fs = st("live", {q: "", minPct: "", hideGone: true, limit: 20});
  el.innerHTML = `<div class="kpis" id="lv-kpi">${loading()}</div><div id="lv-f"></div><div id="lv-cards">${loading()}</div>
    ${more("lv-almost", "Почти выгодные", "ближе всех к цене реальных продаж")}
    ${more("lv-market", "Рынок", "коллекции, модели, фоны")}
    ${more("lv-shadow", "Shadow Mode", "решения «купил бы» без заявок и сверка с рынком")}
    ${more("lv-cross", "Арбитраж Portals ↔ MRKT", "радар по живому потоку MRKT, только сигналы")}
    ${more("lv-alloc", "Стратегии и бюджеты", "бюджеты стратегий, траты за сутки, итоги своих сделок")}
    ${more("lv-watch", "Наблюдение и упущенные", "список /watch, оповещения, лоты A/B, которые купили другие")}`;
  try {
    const d = await api("live");
    const D = d.deals || [];
    const best = D.filter(x => !x.gone)[0];
    $("#lv-kpi").innerHTML =
      kpi("Лотов за 2 ч", num(d.lots_seen ?? 0, 0), d.last_ts ? "последний " + ago(d.last_ts) : "лента пуста") +
      kpi("Выгодных сейчас", num(D.filter(x => !x.gone).length, 0), "дешевле реальных продаж") +
      kpi("Лучший", best ? pct(best.pct) : "—", best ? esc(best.collection + " · " + best.model) : "", {cls: best ? "up" : ""});
    $("#lv-f").innerHTML = `<div class="filters">
      <input class="grow" id="lv-q" placeholder="Поиск по коллекции, модели, фону" value="${esc(fs.q)}">
      <input type="number" id="lv-min" placeholder="Прибыль от, %" style="width:130px" value="${esc(fs.minPct)}">
      <label><input type="checkbox" id="lv-gone" ${fs.hideGone ? "checked" : ""}> скрыть проданные</label></div>`;
    const draw = () => {
      const qq = fs.q.toLowerCase(), mp = parseFloat(fs.minPct);
      const rows = D.filter(x => (!fs.hideGone || !x.gone) && (!qq || [x.collection, x.model, x.backdrop].join(" ").toLowerCase().includes(qq)) && (isNaN(mp) || x.pct >= mp));
      const shown = rows.slice(0, fs.limit || 20);
      $("#lv-cards").innerHTML = rows.length ? `<div class="live-grid">${shown.map(x => {
        const src = x.photo || img(x.slug);
        const title = x.collection + (x.number ? " #" + x.number : "");
        return `<div class="live-card click ${x.gone ? "gone" : ""}" data-i="${shown.indexOf(x)}" tabindex="0" role="button" title="Вся статистика и график продаж" style="--bd:${bdColor(x.backdrop)}">
          <div class="live-img">${src ? `<img loading="lazy" src="${esc(src)}" alt="" onerror="this.remove()">` : ""}<span class="tag ${x.pct >= 12 ? "up" : "acc"} live-pct">${pct(x.pct, 0)}</span></div>
          <div class="live-b">
            <div class="strong">${esc(title)}</div>
            <div class="sub2">${esc(x.model)}${x.backdrop ? " · " + esc(x.backdrop) : ""}${x.mono ? ' <span class="tag acc" title="цвет модели = цвет фона, цена по продажам той же модели на том же фоне">монохром</span>' : ""}</div>
            <div class="live-row"><span class="dim">Цена</span><b>${money(x.price)}</b></div>
            <div class="live-row opt"><span class="dim">Продаётся ~</span><span>${money(x.median)} <span class="dim">(${x.sales} пр.)</span></span></div>
            <div class="live-row"><span class="dim">Прибыль</span><span class="up">${money(x.profit, {sign: true})}${x.ptd != null ? ` <span class="dim" title="ожидаемая прибыль на TON·день">${pct(x.ptd * 100, 0)}/дн</span>` : ""}</span></div>
            ${x.liquidity != null ? `<div class="live-row opt"><span class="dim">Ликвидность</span><span title="продаж за сутки / неделю, медиана «выставлен → продан», лотов в продаже"><span class="tag ${x.liquidity >= 70 ? "up" : x.liquidity < 40 ? "down" : ""}">${num(x.liquidity, 0)}</span> <span class="dim">${num(x.liq?.sales_24h ?? 0, 0)}/сут${x.liq?.tts_median_h != null ? " · ~" + num(x.liq.tts_median_h, 1) + " ч" : ""}</span></span></div>` : ""}
            ${x.val && x.val.cls !== "?" ? `<div class="live-row"><span class="dim">Класс</span><span title="${esc(x.val.why || "")}"><span class="tag ${x.val.cls === "A" ? "up" : x.val.cls === "C" ? "down" : "acc"}">${esc(x.val.cls)}</span>${x.val.low != null ? ` <span class="dim">${num(x.val.low)}–${num(x.val.high)} · ${num(x.val.confidence, 0)}/100</span>` : ""}</span></div>` : ""}
            <div class="live-row dim"><span>${esc(x.market)}</span><span>${x.gone ? "уже продан" : ago(x.ts)}</span></div>
            <div class="live-act">${x.buy_link ? `<a class="btn primary" target="_blank" rel="noopener" href="${esc(x.buy_link)}">${ic("cart")}Открыть</a>` : ""}${x.slug ? `<a class="btn opt-btn" target="_blank" rel="noopener" href="${esc(nftLink(x.slug))}">${ic("gift")}Подарок</a>` : ""}</div>
          </div></div>`;
      }).join("")}</div>${rows.length > shown.length ? `<div class="more-row"><button class="btn" id="lv-more">Показать ещё (${rows.length - shown.length})</button></div>` : ""}`
        : panel("Лоты", empty("Сейчас выгодных лотов нет", d.note || "Лот должен быть дешевле медианы реальных продаж той же модели с тем же фоном"), {flush: true});
      const btn = $("#lv-more"); if (btn) btn.onclick = () => { fs.limit = (fs.limit || 20) + 20; draw(); };
      $$("#lv-cards .live-card[data-i]").forEach(c => {   // клик по карточке (кроме кнопок) - вся статистика лота
        const go = () => openLot(shown[+c.dataset.i]);
        c.onclick = e => { if (!e.target.closest("a,button")) go(); };
        c.onkeydown = e => { if ((e.key === "Enter" || e.key === " ") && e.target === c) { e.preventDefault(); go(); } };
      });
    };
    $("#lv-q").addEventListener("input", e => { fs.q = e.target.value; fs.limit = 20; draw(); });
    $("#lv-min").addEventListener("input", e => { fs.minPct = e.target.value; fs.limit = 20; draw(); });
    $("#lv-gone").addEventListener("change", e => { fs.hideGone = e.target.checked; fs.limit = 20; draw(); });
    draw();
    wireMore(el, {
      "lv-almost": body => {
        const A = d.almost || [];
        if (!A.length) { body.innerHTML = empty("Таких лотов сейчас нет"); return; }
        body.innerHTML = `<div class="panel" id="lv-al"></div>`;
        table($("#lv-al", body), {state: st("live-al", {sort: "pct", dir: -1}), rows: A, pageSize: 15, cols: [
          {k: "collection", t: "Подарок", h: x => giftCell(x.slug, x.collection + (x.number ? " #" + x.number : ""), x.model + (x.backdrop ? " · " + x.backdrop : ""))},
          {k: "price", t: "Цена", r: 1, h: x => `<b>${money(x.price)}</b>`},
          {k: "median", t: "Продаётся ~", r: 1, h: x => money(x.median)},
          {k: "sales", t: "Продаж 7 дн", r: 1},
          {k: "pct", t: "Итог", r: 1, h: x => `<span class="${pnlCls(x.pct)}">${pct(x.pct)}</span>`},
          {k: "ts", t: "В ленте", h: x => ago(x.ts)},
          {k: "buy_link", t: "", h: x => x.buy_link ? `<a target="_blank" rel="noopener" href="${esc(x.buy_link)}">открыть</a>` : ""},
        ]});
      },
      "lv-market": marketSection,
      "lv-shadow": async body => {
        const sh = await api("shadow"), S = sh.summary || {}, R = sh.rows || [];
        body.innerHTML = `<div class="panel" style="padding:12px 14px">
          <div class="sub2">${sh.on ? "Shadow Mode включён: бот решает как в бою, но не отправляет ни одной заявки." : "Shadow Mode выключен (/set SHADOW_MODE 1)."}
          Решений ${num(S.decisions || 0, 0)}, «купил бы» ${num(S.would_buy || 0, 0)}, проверено рынком ${num(S.evaluated || 0, 0)}.
          ${S.evaluated ? `Ожидали ${money(S.expected_net, {sign: true})}, рынок дал ${money(S.actual_net, {sign: true})}, в плюсе ${pct(S.win_pct, 0, false)}, лот перехватили за ≤60 с в ${pct(S.taken_60s_pct, 0, false)}.` : ""}</div>
          ${R.slice(0, 40).map(x => `<div class="live-row"><span>${esc((x.title || "") + " · " + (x.model || ""))} <span class="tag ${x.decision === "would_buy" ? "up" : ""}">${x.decision === "would_buy" ? "купил бы" : "отказ"}</span> <span class="tag">${esc(x.cls || "?")}</span></span><span>${money(x.cost)} → ${money(x.list_price)} <span class="dim">ждали ${money(x.expected_net, {sign: true})}${x.actual_net != null ? " · вышло " + money(x.actual_net, {sign: true}) : ""}</span></span></div>${x.reasons ? `<div class="sub2" style="margin:-4px 0 8px">${esc(x.reasons)}</div>` : ""}`).join("")}</div>`;
      },
      "lv-cross": async body => {
        const c = await api("cross");
        body.innerHTML = radarHtml(c.radar);
      },
      "lv-alloc": async body => {
        const a = await api("allocator");
        const names = {fast_flip: "Fast Flip", standard: "Обычная автопокупка", sniper: "Снайпер", offers: "Офферы"};
        const keys = [...new Set([...Object.keys(a.budgets || {}), ...Object.keys(a.stats || {})])];
        body.innerHTML = `<div class="tbl" style="max-height:none"><table><thead><tr><th>стратегия</th><th class="r">бюджет/сутки</th><th class="r">потрачено за сутки</th><th class="r">сделок</th><th class="r">вложено</th><th class="r">реализовано</th><th class="r">открыто</th></tr></thead><tbody>
          ${keys.map(k => { const s = (a.stats || {})[k] || {}; return `<tr><td>${esc(names[k] || k)}</td><td class="r">${a.budgets?.[k] != null ? money(a.budgets[k]) : "—"}</td><td class="r">${money(a.spent_today?.[k] || 0)}</td><td class="r">${num(s.trades || 0, 0)}</td><td class="r">${money(s.invested || 0)}</td><td class="r ${pnlCls(s.realized)}">${money(s.realized || 0, {sign: true})}</td><td class="r">${num(s.open || 0, 0)}</td></tr>`; }).join("")}
          </tbody></table></div><div class="sub2" style="padding:10px 14px">${a.enforce ? "Бюджеты соблюдаются." : "Бюджеты пока только показываются (ALLOC_ENFORCE=0)."} Лоты на «Лайве» и цели офферов ранжируются по ожидаемой прибыли на TON·день.</div>`;
      },
      "lv-watch": async body => {
        const w = await api("watch");
        const W = w.watch || [], M = w.missed || [], AL = w.alerts || [];
        body.innerHTML = `<div class="panel" style="padding:12px 14px">
          <div class="bt-h">Список наблюдения (${num(W.length, 0)})</div>
          ${W.length ? W.map(x => `<div class="live-row"><span>${esc(x.id + ". " + x.collection + " · " + x.model + (x.backdrop ? " · " + x.backdrop : ""))}</span><b>до ${money(x.target)}</b></div>`).join("") : `<div class="sub2">Пусто. В Telegram: /watch Коллекция | Модель 25</div>`}
          <div class="bt-h">Последние оповещения</div>
          ${AL.length ? AL.slice(0, 15).map(a => `<div class="live-row"><span class="dim">${ago(a.ts)}</span><span>${esc((a.text || "").replace(/<[^>]+>/g, ""))}</span></div>`).join("") : `<div class="sub2">Пока не было</div>`}
          <div class="bt-h">Упущенные (класс A/B, купили другие за сутки): ${num(w.missed_summary?.n || 0, 0)}${w.missed_summary?.n ? ` · A ${w.missed_summary.A} · B ${w.missed_summary.B} · медиана выгоды ${pct(w.missed_summary.median_pct, 0)}` : ""}</div>
          ${M.slice(0, 30).map(x => `<div class="live-row"><span>${esc(x.collection + " #" + x.number + " · " + x.model)} <span class="tag ${x.cls === "A" ? "up" : "acc"}">${esc(x.cls)}</span></span><span>${money(x.price)} → ~${money(x.value)} <span class="up">${pct(x.pct, 0)}</span></span></div>`).join("")}
        </div>`;
      },
    });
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
  const stratTbl = (rows, head) => `<div class="bt-h">${head}</div><div class="tbl" style="max-height:none"><table><thead><tr>
      <th>стратегия</th><th class="r">сделок</th><th class="r">в день</th><th class="r">в плюсе</th><th class="r">медиана ROI</th><th class="r">итог после комиссии</th><th class="r">макс. просадка</th><th class="r">пик капитала</th><th class="r">TON·дни</th><th class="r">на TON·день</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td>${esc(r.title)}</td><td class="r">${num(r.trades, 0)}</td><td class="r">${num(r.per_day, 1)}</td><td class="r">${r.win_pct == null ? "—" : pct(r.win_pct, 0, false)}</td>
        <td class="r ${pnlCls(r.median_roi)}">${r.median_roi == null ? "—" : pct(r.median_roi)}</td><td class="r ${pnlCls(r.net_ton)}">${money(r.net_ton, {sign: true})}</td>
        <td class="r down">${money(r.max_drawdown_ton)}</td><td class="r">${r.peak_capital_ton != null ? money(r.peak_capital_ton) : "—"}</td><td class="r">${r.ton_days != null ? num(r.ton_days, 0) : "—"}</td><td class="r">${r.profit_per_ton_day == null ? "—" : num(r.profit_per_ton_day, 3)}</td></tr>`).join("")}</tbody></table></div>`;
  const lim = `${num(bt.limits?.buys_day ?? 5, 0)} покупок / ${num(bt.limits?.spend_day ?? 60, 0)} TON в сутки, до ${num(bt.limits?.max_buy ?? 20, 0)} TON за лот`;
  const strat = (bt.strategies || []).length ? stratTbl(bt.strategies.concat(bt.combined ? [bt.combined] : []), `Стратегии, оптимистично (${lim})`) +
    ((bt.pessimistic?.strategies || []).length ? stratTbl(bt.pessimistic.strategies.concat(bt.pessimistic.combined ? [bt.pessimistic.combined] : []), `Стратегии, пессимистично (${num((bt.pessimistic.miss_rate || 0) * 100, 0)}% лотов перехватывают, продажа по p25)`) : "") +
    (bt.assumptions ? `<div class="sub2" style="padding:10px 14px">${esc(bt.assumptions)}</div>` : "") : "";
  return strat + bt.variants.map(v => `<div class="bt-h">${esc(v.name)}</div><div class="tbl" style="max-height:none"><table><thead><tr>
      <th class="r">порог выгоды</th><th class="r">сделок в день</th><th class="r">продано по цели</th><th class="r">в среднем</th><th class="r">медиана ROI</th><th class="r">итого</th></tr></thead><tbody>
      ${v.rows.map(r => `<tr><td class="r">от ${r.threshold}%</td><td class="r">${num(r.per_day, 1)}</td><td class="r">${pct(r.hit_pct, 0, false)}</td>
        <td class="r ${pnlCls(r.mean_ton)}">${money(r.mean_ton, {sign: true})}</td><td class="r ${pnlCls(r.median_roi)}">${pct(r.median_roi)}</td>
        <td class="r ${pnlCls(r.total_ton)}">${money(r.total_ton, {sign: true})}</td></tr>`).join("")}</tbody></table></div>`).join("") +
    `<div class="sub2" style="padding:10px 14px">Каждая реальная продажа - лот, который кто-то успел купить. Это верхняя граница: в жизни часть таких лотов купят быстрее бота.</div>`;
}

/* над каждой страницей - только тревоги (например, нулевой баланс); режим и баланс - в Сводке и в меню */
function renderStatusbar(m) {
  $("#statusbar").innerHTML = (m.alerts || []).filter(a => a.level !== "info")
    .map(a => `<div class="sb-alert ${a.level}">${ic("alert")}<span>${esc(a.text)}</span></div>`).join("");
}

/* ---------- Рынок (свёрнутый блок на «Лайве») ---------- */
async function marketSection(el) {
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
      <div class="sub2" style="margin-bottom:12px">Срез бота за 72 ч (${fresh}) и ${num(m.sales_count, 0)} продаж в базе.</div>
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
      ${g.intel ? (() => { const I = g.intel, ch = v => v == null ? "—" : `<span class="${pnlCls(v)}">${pct(v)}</span>`; return panel("Аналитика модели", `<div class="kv">
        <div class="k">Медиана 7 дн</div><div class="v">${money(I.median_7d)}</div>
        <div class="k">Оценка (диапазон)</div><div class="v">${I.value != null ? money(I.value) + ` <span class="dim">${num(I.range[0])}–${num(I.range[1])}</span>` : "—"}</div>
        <div class="k">Уверенность</div><div class="v">${I.confidence != null ? num(I.confidence, 0) + "/100" : "—"}${I.spread_pct != null ? ` <span class="dim">разброс ${pct(I.spread_pct, 0, false)}</span>` : ""}</div>
        <div class="k">Продаж 24 ч / 7 дн</div><div class="v">${num(I.sales_24h, 0)} / ${num(I.sales_7d, 0)}</div>
        <div class="k">Ликвидность</div><div class="v">${I.liquidity != null ? num(I.liquidity, 0) + " · " + esc(I.liquidity_label || "") : "—"}</div>
        <div class="k">Время до продажи</div><div class="v">${I.tts_median_h != null ? "~" + num(I.tts_median_h, 1) + " ч" + ` <span class="dim">(${num(I.tts_n, 0)} замеров)</span>` : "—"}</div>
        <div class="k">Цена за 24 ч / 7 дн</div><div class="v">${ch(I.change_24h_pct)} / ${ch(I.change_7d_pct)}</div>
        <div class="k">Лотов за 24 ч</div><div class="v">${num(I.listings_24h, 0)} <span class="dim">(было ${num(I.listings_prev_24h, 0)}${I.listings_change_pct != null ? ", " + pct(I.listings_change_pct) : ""})</span> · в продаже ~${num(I.active_lots ?? 0, 0)}</div>
        <div class="k">Мои сделки</div><div class="v">${num(I.own.trades, 0)}${I.own.closed ? ` · итог ${money(I.own.pnl, {sign: true})}` : ""}</div>
      </div>`, {hint: "только база бота"}); })() : ""}
      ${panel("История цены продаж", g.sales.length ? chartBox("dr-sales") + `<div class="sub2" id="dr-sales-note" style="margin-top:8px"></div>` : stateBox("need", "Нет продаж этой модели в базе", "таблица sales пустая"), {hint: "реальные продажи, TON"})}
      ${panel("Последние продажи", g.sales.length ? `<div id="dr-st"></div>` : empty("Нет продаж"), {flush: true})}
      ${panel("Сигналы бота", g.signals.length ? g.signals.map(x => `<div class="ev"><div class="t">${tm(x.ts)}</div><div class="i info">${ic("zap")}</div><div><div class="txt">${esc(x.title)}</div><div class="meta">оценка ${money(x.est_value)}</div></div><div class="p">${money(x.price)}<div class="up" style="font-size:12px">${pct(x.pct)}</div></div></div>`).join("") : empty("Сигналов не было"), {flush: true})}
      ${panel("Сделки бота", g.trades.length ? g.trades.map(t => `<div class="ev"><div class="t">${tm(t.buy_ts)}</div><div class="i ok">${ic("cart")}</div><div><div class="txt">${esc(t.title)}</div><div class="meta">купил ${money(t.cost)}${t.sale_price != null ? ` · продал ${money(t.sale_price)}` : ""}</div></div><div class="p ${pnlCls(t.net_profit ?? t.unrealized)}">${money(t.net_profit ?? t.unrealized, {sign: true})}</div></div>`).join("") : empty("Бот эту модель не покупал"), {flush: true})}
    </div>`);
    if (g.sales.length) {
      const R = salesSeries(g.sales), P = R.pts, lc = css("--chart-line") || css("--accent");
      if (P.length) {
        const o = baseOpts(); o.interaction = {mode: "nearest", axis: "x", intersect: false};
        o.scales.x = {type: "linear", min: P[0].x, max: P[P.length - 1].x, grid: {display: false}, border: {display: false},
          ticks: {color: css("--muted"), maxTicksLimit: 6, callback: v => new Date(v * 1000).toLocaleDateString("ru-RU", {day: "2-digit", month: "2-digit"})}};
        o.plugins.tooltip.filter = c => !!c.dataset.sales;
        o.plugins.tooltip.callbacks = salesTip;
        const edge = k => ({type: "line", data: P.map(p => ({x: p.x, y: p[k]})), borderWidth: 0, pointRadius: 0, pointHoverRadius: 0, cubicInterpolationMode: "monotone"});
        mkChart("dr-sales", {type: "line", data: {datasets: [edge("lo"), {...edge("hi"), fill: "-1", backgroundColor: css("--accent-soft")},
          {type: "line", sales: true, data: P, borderColor: lc, borderWidth: 2, cubicInterpolationMode: "monotone", fill: false,
           pointRadius: P.length <= 24 ? 2.5 : 0, pointHoverRadius: 4, pointHitRadius: 10, pointBackgroundColor: lc}]}, options: withCcyAxis(o)});
        $("#dr-sales-note").textContent = salesNote(R);
      }
      table($("#dr-st"), {state: {sort: "ts", dir: -1}, rows: g.sales.map(x => ({...x})), pageSize: 30, cols: [
        {k: "ts", t: "Когда", h: x => dt(x.ts)}, {k: "backdrop", t: "Фон"}, {k: "symbol", t: "Символ"}, {k: "number", t: "№"},
        {k: "price", t: "Цена", r: 1, h: x => `<b>${money(x.price)}</b>`}]});
    }
  } catch (e) { if (seq === DRAWER_SEQ && $("#drawer .drawer-b")) $("#drawer .drawer-b").innerHTML = stateBox("error", "Не удалось загрузить подарок", esc(e.message)); }
}
/* v50: карточка лота из «Интересных подарков» - вся статистика и график последних продаж (этот фон / вся модель) */
const bdKey = s => (s || "").replace(/\s*\([\d.,]+%\)\s*$/, "").toLowerCase().replace(/[^a-z0-9]/g, "");
async function openLot(x) {
  if (!x) return;
  const seq = ++DRAWER_SEQ;
  const title = x.collection + (x.number ? " #" + x.number : "");
  const sub = `${esc(x.model)}${x.backdrop ? " · " + esc(x.backdrop) : ""}${x.symbol ? " · " + esc(x.symbol) : ""} · ${esc(x.market || "")}`;
  openDrawer(dHead(x.slug, title, sub) + `<div class="drawer-b">${loading()}</div>`);
  let g;
  try { g = await api(`gift?collection=${encodeURIComponent(x.collection)}&model=${encodeURIComponent(x.model || "")}`); }
  catch (e) { if (seq === DRAWER_SEQ && $("#drawer .drawer-b")) $("#drawer .drawer-b").innerHTML = stateBox("error", "Не удалось загрузить продажи", esc(e.message)); return; }
  if (seq !== DRAWER_SEQ) return;
  const fs = st("lot-drawer", {bd: "bd", days: 30});
  const bk = bdKey(x.backdrop);
  const S = (g.sales || []).filter(s => s.price);
  const v = x.val || {}, L = x.liq || {}, I = g.intel;
  const ch = n => n == null ? "—" : `<span class="${pnlCls(n)}">${pct(n)}</span>`;
  const row = (k, val, t = "") => `<div class="k"${t ? ` title="${esc(t)}"` : ""}>${k}</div><div class="v">${val}</div>`;
  const link = nftLink(x.slug);
  /* v58: карточка лота в стиле «Вердикт» - ответ сверху, три числа, линия продаж, последние продажи; детали свёрнуты */
  const verdict = x.gone ? ["down", "Уже продан"] : x.pct == null ? ["", "Нет оценки"]
    : x.pct >= 12 ? ["up", "Выгодно · " + pct(x.pct)] : x.pct > 0 ? ["warn", "Мало выгоды · " + pct(x.pct)] : ["down", "Невыгодно · " + pct(x.pct)];
  const seg = (id, items, cur) => `<div class="lotb-seg" id="${id}">${items.map(([k, t]) => `<button data-k="${k}" class="${cur === k ? "on" : ""}">${t}</button>`).join("")}</div>`;
  openDrawer(dHead(x.slug, title, sub) + `<div class="drawer-b lotb">
    <div class="lotb-pill ${verdict[0]}"><i></i>${verdict[1]}</div>
    <div class="lotb-kpis">
      <div><div class="k">Цена</div><div class="v">${money(x.price)}</div><div class="s">${x.gone ? "уже продан" : "в ленте " + ago(x.ts)}</div></div>
      <div><div class="k">Продаётся ~</div><div class="v">${money(x.median)}</div><div class="s">${num(x.sales, 0)} продаж · 7 дн</div></div>
      <div><div class="k">Прибыль</div><div class="v ${pnlCls(x.profit)}">${money(x.profit, {sign: true})}</div><div class="s">после комиссий</div></div>
    </div>
    <div class="lotb-chart">
      <div class="lotb-tabs">${seg("lot-bd", [["bd", "Этот фон"], ["all", "Вся модель"]], fs.bd)}${seg("lot-days", [[7, "7 дн"], [30, "30 дн"], [0, "Всё"]], fs.days)}</div>
      <div id="lot-chart"></div>
      <div class="lotb-legend"><span><i class="ln"></i>продажи</span><span><i class="dash up"></i>цена лота</span><span><i class="dash"></i>продаётся ~</span></div>
      <div class="lotb-sum" id="lot-sum"></div>
    </div>
    <div class="lotb-sales" id="lot-st"></div>
    <div class="lotb-act">${x.buy_link ? `<a class="btn primary" target="_blank" rel="noopener" href="${esc(x.buy_link)}">Открыть лот</a>` : ""}${link ? `<a class="btn" target="_blank" rel="noopener" href="${esc(link)}">Telegram</a>` : ""}<button class="btn" id="lot-model">Вся модель</button></div>
    <details class="lotb-more"><summary>Подробнее о лоте</summary><div class="kv">
      ${row("Выставим за", money(x.resale), "чуть ниже медианы, чтобы ушло быстро")}
      ${x.ptd != null ? row("Прибыль на TON·день", pct(x.ptd * 100, 1), "ожидаемая прибыль с учётом времени до продажи") : ""}
      ${row("Прибыль, %", `<span class="${pnlCls(x.profit)}">${pct(x.pct)}</span>`)}
      ${row("Скидка к медиане", pct(x.discount, 1, false))}
      ${row("Разброс цен продаж", pct(x.spread, 1, false), "межквартильный размах / медиана")}
      ${v.cls && v.cls !== "?" ? row("Класс", `<span class="tag ${v.cls === "A" ? "up" : v.cls === "C" ? "down" : "acc"}">${esc(v.cls)}</span>${v.why ? ` <span class="dim">${esc(v.why)}</span>` : ""}`) : ""}
      ${v.value != null ? row("Оценка (диапазон)", `${money(v.value)} <span class="dim">${num(v.low)}–${num(v.high)}</span>`) : ""}
      ${v.confidence != null ? row("Уверенность оценки", `${num(v.confidence, 0)}/100${v.n != null ? ` <span class="dim">по ${num(v.n, 0)} продажам</span>` : ""}`) : ""}
      ${x.liquidity != null ? row("Ликвидность", `${num(x.liquidity, 0)}${L.label ? " · " + esc(L.label) : ""}`) : ""}
      ${row("Продаж модели 24 ч / 7 дн", `${num(L.sales_24h ?? I?.sales_24h ?? 0, 0)} / ${num(L.sales_7d ?? I?.sales_7d ?? 0, 0)}`)}
      ${L.tts_median_h != null ? row("Время до продажи", "~" + num(L.tts_median_h, 1) + " ч", "медиана «выставлен → продан»") : ""}
      ${L.active != null ? row("Лотов модели в продаже", num(L.active, 0)) : ""}
      ${x.mono ? row("Монохром", "да · цена по тому же фону") : ""}
      ${row("Площадка", esc(x.market || "—"))}
      ${row("Замечен в ленте", `${dt(x.ts)} <span class="dim">${ago(x.ts)}</span>`)}
      ${I ? row("Медиана модели 7 дн (все фоны)", money(I.median_7d)) : ""}
      ${I ? row("Цена модели за 24 ч / 7 дн", `${ch(I.change_24h_pct)} / ${ch(I.change_7d_pct)}`) : ""}
      ${I ? row("Лотов модели за 24 ч", `${num(I.listings_24h, 0)} <span class="dim">(было ${num(I.listings_prev_24h, 0)})</span>`) : ""}
      ${I ? row("Мои сделки с моделью", `${num(I.own.trades, 0)}${I.own.closed ? ` · итог ${money(I.own.pnl, {sign: true})}` : ""}`) : ""}
    </div></details>
  </div>`);
  $("#lot-model").onclick = () => openGift(x.collection, x.model);
  let expanded = false;
  const draw = () => {
    const t0 = Date.now() / 1000;
    const inPer = s => !fs.days || s.ts >= t0 - fs.days * 86400;
    const isMine = s => bk && bdKey(s.backdrop) === bk;
    const mine = S.filter(s => inPer(s) && isMine(s));
    const other = S.filter(s => inPer(s) && !isMine(s));
    const sel = fs.bd === "bd" ? mine : [...mine, ...other];
    const box = $("#lot-chart");
    if (!sel.length) {
      box.innerHTML = stateBox("need", fs.bd === "bd" ? "Нет продаж на этом фоне за период" : "Нет продаж модели за период", "Попробуйте «Вся модель» или период «Всё»");
      charts.get("dr-lot")?.destroy(); charts.delete("dr-lot");
    } else {
      if (!$("#dr-lot")) box.innerHTML = chartBox("dr-lot");
      const Rm = salesSeries(mine), Ro = salesSeries(other);
      const xs = sel.map(s => s.ts), x0 = Math.min(...xs, x.ts), x1 = Math.max(...xs, x.ts);
      const txt = css("--chart-line") || css("--text"), up = css("--up"), mut = css("--muted");
      const ref = (label, y, color) => ({type: "line", label, data: [{x: x0, y: ccyVal(y)}, {x: x1, y: ccyVal(y)}], borderColor: color, borderWidth: 1, borderDash: [4, 4], pointRadius: 0, pointHoverRadius: 0, fill: false});
      const fade = c => { const {ctx, chartArea: a} = c.chart; if (!a) return "transparent";
        const g = ctx.createLinearGradient(0, a.top, 0, a.bottom); g.addColorStop(0, "rgba(255,255,255,.16)"); g.addColorStop(1, "rgba(255,255,255,0)"); return g; };
      const line = (data, color, w, extra) => ({type: "line", sales: true, data, borderColor: color, borderWidth: w, cubicInterpolationMode: "monotone",
        pointRadius: 0, pointHoverRadius: 4, pointHitRadius: 10, pointBackgroundColor: color, ...extra});
      const ds = [line(Rm.pts, txt, 2, {fill: "start", backgroundColor: fade, pointRadius: Rm.pts.length <= 24 ? 2 : 0})];
      if (fs.bd === "all") ds.push(line(Ro.pts, mut, 1.25, {fill: false, borderDash: [2, 3]}));
      ds.push(ref("Цена лота", x.price, up), ref("Продаётся ~", x.median, mut));
      ds.push({type: "scatter", data: [{x: x.ts, y: ccyVal(x.price)}], pointRadius: 4.5, pointHoverRadius: 4.5, pointBackgroundColor: css("--bg"), pointBorderColor: up, pointBorderWidth: 2, clip: false});
      const o = baseOpts();
      o.interaction = {mode: "nearest", intersect: true};
      o.layout = {padding: {top: 6, right: 8}};
      o.scales.x = {type: "linear", min: x0, max: x1, grid: {display: false}, border: {display: false}, ticks: {color: mut, maxTicksLimit: 4, font: {size: 11}, callback: v => new Date(v * 1000).toLocaleDateString("ru-RU", {day: "2-digit", month: "2-digit"})}};
      o.plugins.tooltip.filter = c => !!c.dataset.sales;
      o.plugins.tooltip.callbacks = salesTip;
      const opts = withCcyAxis(o);
      opts.scales.y.grid = {display: false};
      opts.scales.y.ticks.maxTicksLimit = 4;
      mkChart("dr-lot", {type: "scatter", data: {datasets: ds}, options: opts});
    }
    const p = sel.map(s => s.price).sort((a, b) => a - b);
    const med = p.length ? (p.length % 2 ? p[(p.length - 1) / 2] : (p[p.length / 2 - 1] + p[p.length / 2]) / 2) : null;
    const note = sel.length ? salesNote(salesSeries(fs.bd === "bd" ? mine : sel)) : "";
    $("#lot-sum").innerHTML = p.length ? `${num(p.length, 0)} продаж · медиана ${money(med)} · от ${money(p[0])} до ${money(p[p.length - 1])}<br>${esc(note)}` : "";
    const rows = [...sel].sort((a, b) => b.ts - a.ts), show = expanded ? rows.slice(0, 100) : rows.slice(0, 3);
    const T = $("#lot-st");
    T.innerHTML = rows.length ? show.map(s => `<div class="lotb-row"><span class="dim">${dt(s.ts)}${fs.bd === "all" && !isMine(s) && s.backdrop ? " · " + esc(s.backdrop) : ""}</span>`
        + `<span>${money(s.price)} <small class="${s.price >= x.price ? "up" : "down"}">${pct((s.price / x.price - 1) * 100, 0)}</small></span></div>`).join("")
        + (rows.length > 3 ? `<button class="lotb-toggle" id="lot-more">${expanded ? "Свернуть" : "Ещё " + num(rows.length - 3, 0) + " " + (rows.length - 3 === 1 ? "продажа" : rows.length - 3 < 5 ? "продажи" : "продаж")}</button>` : "")
      : `<div class="lotb-row dim">Нет продаж за период</div>`;
    const mb = $("#lot-more"); if (mb) mb.onclick = () => { expanded = !expanded; draw(); };
  };
  $$("#lot-bd button").forEach(b => b.onclick = () => { fs.bd = b.dataset.k; $$("#lot-bd button").forEach(y => y.classList.toggle("on", y === b)); draw(); });
  $$("#lot-days button").forEach(b => b.onclick = () => { fs.days = +b.dataset.k; $$("#lot-days button").forEach(y => y.classList.toggle("on", y === b)); draw(); });
  draw();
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

/* ---------- Портфель ---------- */
async function pagePortfolio(el) {
  const fs = st("portfolio", {q: "", status: "open", sort: "buy_ts", dir: -1});
  el.innerHTML = loading();
  try {
    const d = await api("trades");
    const T = d.trades.filter(t => t.mode === "real");
    const open = T.filter(t => !t.sell_ts && t.in_inventory !== false);
    const invested = sum(open.map(t => t.cost + t.buy_fee));
    const valued = open.filter(t => t.est_value);
    const noEst = open.length - valued.length;
    const value = sum(valued.map(t => t.est_net != null ? t.est_net : t.est_value * (1 - t.fee_sell_pct / 100)));
    const unreal = sum(valued.map(t => t.unrealized));
    const investedValued = sum(valued.map(t => t.cost + t.buy_fee));
    el.innerHTML = `<div class="kpis">
      ${kpi("Вложено", money(invested), `${open.length} подарков`)}
      ${kpi("Стоит сейчас", money(value), noEst ? `без оценки: ${noEst} шт.` : "по цене выставления, после комиссии")}
      ${kpi("Если продать", money(unreal, {sign: true}), investedValued ? pct(unreal / investedValued * 100) : "", {cls: pnlCls(unreal)})}
    </div>
    <div class="filters"><input class="grow" id="pf-q" placeholder="Поиск по названию" value="${esc(fs.q)}">
      <div class="seg" id="pf-s">${[["open", "Держим"], ["sold", "Проданные"], ["all", "Все"]].map(([k, t]) => `<button data-k="${k}" class="${fs.status === k ? "on" : ""}">${t}</button>`).join("")}</div>
    </div>
    <div class="panel" id="pf-t"></div>`;
    const draw = () => {
      const qq = fs.q.toLowerCase();
      const rows = T.filter(t => (!qq || (t.title || "").toLowerCase().includes(qq)) && (fs.status === "all" || (fs.status === "open" ? !t.sell_ts : !!t.sell_ts)));
      table($("#pf-t"), {state: fs, rows, onRow: t => openTrade(t, d.offers), empty: empty(fs.status === "open" ? "Подарков на руках нет" : "Нет записей"), cols: [
        {k: "title", t: "Подарок", h: t => giftCell(t.slug, t.collection, t.model, t.backdrop)},
        {k: "cost", t: "Покупка", r: 1, h: t => `<b>${money(t.cost)}</b>`},
        {k: "est_value", t: "Выставлен", r: 1, title: "цена выставления в боте", h: t => t.sell_ts ? money(t.sale_price) : t.est_value ? money(t.est_value) : '<span class="dim">нет</span>'},
        {k: "fair_now", t: "Рынок", r: 1, title: "медиана реальных продаж модели (с этим фоном), как в боте",
          h: t => t.sell_ts ? "—" : t.fair_now ? money(t.fair_now) + (t.list_price && t.list_price > t.fair_now * 1.05 ? ' <span class="tag warn" title="выставлен дороже рынка">дорого</span>' : "") : `<span class="dim" title="${esc(t.fair_note || "")}">нет</span>`},
        {k: "unrealized", t: "Прибыль", r: 1, v: t => t.net_profit ?? t.unrealized, h: t => `<span class="${pnlCls(t.net_profit ?? t.unrealized)}">${money(t.net_profit ?? t.unrealized, {sign: true})}</span>`},
        {k: "holding", t: "Держим", v: t => t.holding ?? t.duration, h: t => dur(t.holding ?? t.duration)},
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

/* ---------- Сделки: итоги за период, два графика, таблица; остальная аналитика - в «Подробнее» ---------- */
async function pageTrades(el) {
  const fs = st("trades", {kind: "all", col: "", period: "all", sort: "buy_ts", dir: -1});
  el.innerHTML = loading();
  try {
    const d = await api("trades");
    const T = d.trades.filter(t => t.mode === "real");
    const since = fs.period === "all" ? 0 : Date.now() / 1000 - +fs.period * 86400;
    const C = T.filter(t => t.net_profit != null && t.sell_ts >= since).sort((a, b) => a.sell_ts - b.sell_ts);
    const wins = C.filter(t => t.net_profit > 0);
    const invested = sum(C.map(t => t.cost + t.buy_fee)), realized = sum(C.map(t => t.net_profit));
    const cols = [...new Set(T.map(t => t.collection))].sort();
    el.innerHTML = `<div class="filters">
      <div class="seg" id="tr-p">${[["1", "24 ч"], ["7", "7 дн"], ["30", "30 дн"], ["all", "всё время"]].map(([k, t]) => `<button data-k="${k}" class="${fs.period === k ? "on" : ""}">${t}</button>`).join("")}</div></div>
    <div class="kpis">
      ${kpi("Прибыль", money(realized, {sign: true}), `${C.length} продаж, после комиссий`, {cls: pnlCls(realized)})}
      ${kpi("Win rate", C.length ? pct(wins.length / C.length * 100, 0, false) : "—", C.length ? `${wins.length} из ${C.length} в плюс` : "")}
      ${kpi("ROI", invested ? pct(realized / invested * 100) : "—", "на проданные", {cls: pnlCls(realized)})}
      ${kpi("Средний срок", C.length ? dur(sum(C.map(t => t.duration)) / C.length) : "—", "от покупки до продажи")}
    </div>
    ${C.length < MIN_CLOSED ? `<div class="sub2" style="margin:-4px 0 12px">Графики появятся после ${MIN_CLOSED} продаж за период (сейчас ${C.length}).</div>`
      : `<div class="grid g2" style="margin-bottom:12px">${panel("Прибыль, накопительно", chartBox("an-0", "sm"))}${panel("Прибыль по дням", chartBox("an-1", "sm"))}</div>`}
    <div class="filters">
      <div class="seg" id="tr-k">${[["all", "Все"], ["buy", "Держим"], ["sell", "Проданные"], ["win", "В плюс"], ["loss", "В минус"]].map(([k, t]) => `<button data-k="${k}" class="${fs.kind === k ? "on" : ""}">${t}</button>`).join("")}</div>
      <select id="tr-col"><option value="">Все коллекции</option>${cols.map(c => `<option ${fs.col === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
      <span style="flex:1"></span><button class="btn" id="tr-csv">${ic("download")}CSV</button>
    </div><div class="panel" id="tr-t"></div>
    ${more("tr-more", "Подробная аналитика", "ещё показатели и графики за период")}`;
    const filtered = () => {
      const when = t => fs.kind === "buy" ? t.buy_ts : ["sell", "win", "loss"].includes(fs.kind) ? t.sell_ts : (t.sell_ts || t.buy_ts);
      return T.filter(t => (!fs.col || t.collection === fs.col) && (when(t) || 0) >= since &&
        (fs.kind === "all" || (fs.kind === "buy" && !t.sell_ts) || (fs.kind === "sell" && t.sell_ts) || (fs.kind === "win" && t.net_profit > 0) || (fs.kind === "loss" && t.net_profit < 0)));
    };
    const draw = () => table($("#tr-t"), {state: fs, rows: filtered(), onRow: t => openTrade(t, d.offers), empty: empty("Сделок нет", "под выбранные фильтры ничего не подходит"), cols: [
      {k: "collection", t: "Подарок", h: t => giftCell(t.slug, t.collection, t.model, t.backdrop)},
      {k: "cost", t: "Покупка", r: 1, h: t => `<b>${money(t.cost)}</b>`},
      {k: "sale_price", t: "Продажа", r: 1, h: t => money(t.sale_price)},
      {k: "net_profit", t: "Прибыль", r: 1, title: "чистая, после комиссий", h: t => `<span class="${pnlCls(t.net_profit)}">${money(t.net_profit, {sign: true})}</span>`},
      {k: "roi", t: "ROI", r: 1, h: t => `<span class="${pnlCls(t.roi)}">${pct(t.roi)}</span>`},
      {k: "buy_ts", t: "Куплен", h: t => dt(t.buy_ts, true)},
      {k: "sell_ts", t: "Продан", h: t => dt(t.sell_ts, true)},
      {k: "state", t: "Статус", h: t => statusTag(t)},
    ]});
    $$("#tr-k button").forEach(b => b.onclick = () => { fs.kind = b.dataset.k; $$("#tr-k button").forEach(x => x.classList.toggle("on", x === b)); draw(); });
    $("#tr-col").onchange = e => { fs.col = e.target.value; draw(); };
    $$("#tr-p button").forEach(b => b.onclick = () => { fs.period = b.dataset.k; render(); });
    $("#tr-csv").onclick = () => exportCSV(filtered());
    draw();
    const dayK = x => x.toLocaleDateString("ru-RU", {day: "2-digit", month: "2-digit"});
    if (C.length >= MIN_CLOSED) {
      let cum = 0;
      lineChart("an-0", C.map(t => dayK(new Date(t.sell_ts * 1000))), C.map(t => (cum += t.net_profit)), {color: "--up"});
      const g = new Map(); for (const t of C) { const k = dayK(new Date(t.sell_ts * 1000)); g.set(k, (g.get(k) || 0) + t.net_profit); }
      barPnL("an-1", [...g.keys()], [...g.values()]);
    }
    wireMore(el, {"tr-more": body => analyticsMore(body, T, C, since)});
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

/* бывшая страница «Аналитика»: остальные показатели и графики за выбранный период */
function analyticsMore(el, T, C, since) {
  const open = T.filter(t => !t.sell_ts && t.in_inventory !== false);
  const wins = C.filter(t => t.net_profit > 0), losses = C.filter(t => t.net_profit < 0);
  const bought = T.filter(t => t.buy_ts >= since), disc = bought.filter(t => t.discount != null);
  const unreal = sum(open.map(t => t.unrealized));
  el.innerHTML = `<div class="kpis">
      ${kpi("Если продать открытые", money(unreal, {sign: true}), "оценка, все открытые", {cls: pnlCls(unreal)})}
      ${kpi("Средняя прибыль", wins.length ? money(sum(wins.map(t => t.net_profit)) / wins.length, {sign: true}) : "—", "на сделку в плюс", {cls: wins.length ? "up" : "dim"})}
      ${kpi("Средний убыток", losses.length ? money(sum(losses.map(t => t.net_profit)) / losses.length, {sign: true}) : "—", "на сделку в минус", {cls: losses.length ? "down" : "dim"})}
      ${kpi("Средняя скидка", disc.length ? pct(sum(disc.map(t => t.discount)) / disc.length, 1, false) : "—", "при покупке")}
      ${kpi("Оборот", money(sum(C.map(t => t.sale_price)) + sum(bought.map(t => t.cost))), "покупки и продажи")}
    </div>
    ${C.length < MIN_CLOSED ? `<div class="sub2">Графики появятся после ${MIN_CLOSED} продаж за период (сейчас ${C.length}).</div>` : `<div class="grid g3">
      ${["PnL по неделям", "PnL по месяцам", "Win rate во времени", "Прибыль по коллекциям", "Прибыль по моделям", "Покупка и продажа по сделкам", "Срок удержания", "Распределение ROI"]
        .map((t, i) => panel(t, chartBox("an-" + (i + 2), "sm"), {hint: ["", "", "накопительно", "", "", "TON", "часов", "%"][i]})).join("")}
    </div>`}`;
  if (C.length < MIN_CLOSED) return;
  const group = (fmt) => { const m = new Map(); for (const t of C) { const k = fmt(new Date(t.sell_ts * 1000)); m.set(k, (m.get(k) || 0) + t.net_profit); } return m; };
  const dayK = x => x.toLocaleDateString("ru-RU", {day: "2-digit", month: "2-digit"});
  const weekK = x => { const d = new Date(x); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return "нед " + dayK(d); };
  const monK = x => x.toLocaleDateString("ru-RU", {month: "short", year: "2-digit"});
  for (const [id, f] of [["an-2", weekK], ["an-3", monK]]) { const g = group(f); barPnL(id, [...g.keys()], [...g.values()]); }
  let w = 0; const wr = C.map((t, i) => { if (t.net_profit > 0) w++; return w / (i + 1) * 100; });
  const o = baseOpts(); o.scales.y.min = 0; o.scales.y.max = 100; o.scales.y.ticks.callback = v => v + "%"; o.plugins.tooltip.callbacks = {label: c => nf(0).format(c.raw) + "%"};
  mkChart("an-4", {type: "line", data: {labels: C.map(t => dayK(new Date(t.sell_ts * 1000))), datasets: [{data: wr, borderColor: css("--chart-line") || css("--accent"), borderWidth: css("--chart-line") ? 1.5 : 1.8, pointRadius: css("--chart-line") ? 0 : 3, tension: css("--chart-line") ? .3 : .2}]}, options: o});
  const by = k => { const m = new Map(); for (const t of C) m.set(t[k] || "?", (m.get(t[k] || "?") || 0) + t.net_profit); return [...m].sort((a, b) => b[1] - a[1]).slice(0, 15); };
  const bc = by("collection"); hbar("an-5", bc.map(x => x[0]), bc.map(x => x[1]));
  const bm = by("model"); hbar("an-6", bm.map(x => x[0]), bm.map(x => x[1]));
  // v59: столбики по сделкам (последние 20): серый - покупка, рядом продажа (зелёная - в плюс, красная - в минус)
  const T20 = [...C].sort((a, b) => a.sell_ts - b.sell_ts).slice(-20);
  const so = baseOpts(); so.interaction = {mode: "index", intersect: false};
  so.plugins.tooltip.callbacks = {title: c => T20[c[0].dataIndex].title, label: c => `${c.dataset.label}: ${tonTip(c)}`,
    footer: c => { const t = T20[c[0].dataIndex]; return `итог ${tipMoney(ccyVal(t.net_profit))} · ${dt(t.sell_ts)}`; }};
  mkChart("an-7", {type: "bar", data: {labels: T20.map(t => (t.model || t.collection || "").slice(0, 12)), datasets: [
    {label: "покупка", data: T20.map(t => ccyVal(t.cost)), backgroundColor: css("--line-2"), borderRadius: 4, maxBarThickness: 18},
    {label: "продажа", data: T20.map(t => ccyVal(t.sale_price)), backgroundColor: T20.map(t => t.net_profit >= 0 ? css("--up") : css("--down")), borderRadius: 4, maxBarThickness: 18}]},
    options: withCcyAxis(so)});
  const hb = bucket(C.filter(t => t.duration != null).map(t => t.duration / 3600), [0, 1, 6, 12, 24, 48, 96, 168, Infinity]); histo("an-8", hb.labels, hb.counts, "--accent", " сделок");
  const rb = bucket(C.map(t => t.roi), [-Infinity, -10, 0, 5, 10, 20, 50, Infinity]);
  rb.labels = rb.labels.map(l => l.replace("-Infinity–", "< ")); histo("an-9", rb.labels, rb.counts, "--up", " сделок");
}

/* техническое состояние (свёрнутый блок в «Настройках») */
function systemSection(el, s) {
  {
    const stIc = {ok: ["ok", "up"], bad: ["x", "down"], warn: ["alert", "dim"], unknown: ["help", "dim"]};
    const mr = s.mrkt;
    el.innerHTML = `
      ${s.mrkt_paused ? banner("warn", `<b>${esc(s.mrkt_paused.text)}</b>. ${esc(s.mrkt_paused.detail)}.`) : ""}
      ${hasMrkt() && mr.status === "banned" ? banner("bad", `<b>MRKT: аккаунт заблокирован</b> (первый 403 banned ${dt(mr.first_ban)}, последний ${dt(mr.last_ban?.[0])}). ${mr.auth_attempts_after_ban > 1 ? `После бана в логе ещё <b>${mr.auth_attempts_after_ban}</b> попыток входа: бот должен был остановить все запросы к MRKT до ручного вмешательства. Это нужно исправить в коде бота.` : ""}`) : ""}
      <div class="kpis">
        ${kpi("Бот", `<span class="dot ${s.bot.running ? "ok" : ""}"></span> ${s.bot.running ? "работает" : "остановлен"}`, `лог: ${ago(s.bot.log_mtime)}`, {title: s.bot.rule})}
        ${kpi("Площадки", esc(marketsLabel()), "из настроек бота (MARKETS)")}
        ${s.mrkt_paused ? kpi("MRKT", '<span class="dim">PAUSED</span>', "waiting for support") : ""}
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
  }
}


function groupEndpoints(list) {
  const m = new Map();
  for (const [k, n] of list) { const g = k.replace(/\/gift\/[^/?]+$/, "/gift/*"); m.set(g, (m.get(g) || 0) + n); }
  return [...m].sort((a, b) => b[1] - a[1]);
}

/* ---------- Настройки: состояние бота, автопокупка, панель; всё техническое - в «Подробнее» ---------- */
async function pageSettings(el) {
  el.innerHTML = loading();
  try {
    const [a, sys] = await Promise.all([api("autobuy"), api("system")]);
    const S0 = a.status || {}, L = S0.limits || {}, F = S0.fair || {}, today = S0.today || a.today_db || {};
    const bal = S0.balance?.portals, maxBuys = L.max_buys_day ?? a.settings?.MAX_BUYS_PER_DAY, maxSpend = L.max_spend_day ?? a.settings?.MAX_SPEND_PER_DAY_TON;
    const lowBal = a.mode === "live" && bal != null && bal < ((L.price_range || [2])[0]);
    const refresh = store.get("refresh2", 5), mr = sys.mrkt || {};
    el.innerHTML = `
      ${sys.mrkt_paused ? banner("warn", `<b>${esc(sys.mrkt_paused.text)}</b>. ${esc(sys.mrkt_paused.detail)}.`) : ""}
      ${hasMrkt() && mr.status === "banned" ? banner("bad", `<b>MRKT: аккаунт заблокирован</b> (последний 403 ${dt(mr.last_ban?.[0])}). Подробности - в «Техническое состояние».`) : ""}
      <div class="kpis">
        ${kpi("Бот", `<span class="dot ${sys.bot.running ? "ok" : "bad"}"></span> ${sys.bot.running ? "работает" : "остановлен"}`, `лог обновлён ${ago(sys.bot.log_mtime)}`)}
        ${kpi("Режим", modeTag(a.mode), a.mode === "live" ? "тратит настоящие TON" : a.mode === "paused" ? "на паузе" : "только «купил бы»")}
        ${kpi("Баланс Portals", bal == null ? "—" : `${num(bal)} <span class="dim">TON</span>`, S0.balance?.error ? esc(S0.balance.error) : S0.balance?.ts ? "проверен " + ago(S0.balance.ts) : "бот не прислал", {cls: lowBal ? "down" : ""})}
        ${kpi("Покупок за сутки", `${num(today.buys || 0, 0)} <span class="dim">/ ${num(maxBuys, 0)}</span>`, gauge(today.buys, maxBuys))}
        ${kpi("Потрачено за сутки", `${num(today.spent || 0)} <span class="dim">/ ${num(maxSpend, 0)} TON</span>`, gauge(today.spent, maxSpend))}
      </div>
      <div class="grid g2">
        ${panel("Правила покупки", rulesHtml(a, L, F), {hint: S0.rules ? `версия «${esc(S0.rules)}» с ${dt(S0.rules_since)}` : ""})}
        ${panel("Панель", `<div class="kv">
          <div class="k">Валюта</div><div class="v"><div class="seg" id="st-ccy">${["USD", "TON"].map(c => `<button data-k="${c}" class="${CCY === c ? "on" : ""}" ${c === "USD" && !rate() ? "disabled" : ""}>${c}</button>`).join("")}</div></div>
          <div class="k">Тема</div><div class="v"><div class="seg" id="st-theme">${[["dark", "Тёмная"], ["light", "Светлая"]].map(([k, t]) => `<button data-k="${k}" class="${(document.documentElement.dataset.theme || "dark") === k ? "on" : ""}">${t}</button>`).join("")}</div></div>
          <div class="k">Обновление</div><div class="v"><select id="st-ref">${[[0, "вручную"], [5, "каждые 5 с"], [10, "каждые 10 с"], [30, "каждые 30 с"], [60, "каждую минуту"]].map(([k, t]) => `<option value="${k}" ${refresh == k ? "selected" : ""}>${t}</option>`).join("")}</select></div>
          <div class="k">Курс TON/USD</div><div class="v">${rate() ? "$" + num(rate(), 3) : '<span class="dim">недоступен</span>'}</div>
          ${STATIC ? `<div class="k">Доступ к сайту</div><div class="v"><button class="btn" id="st-lock">${ic("lock")}Выйти</button></div>` : ""}
        </div>`)}
      </div>
      ${a.sniper_on ? `<div class="sub2" style="margin-top:8px">Ещё включён Safe Sniper (SNIPER=1) со своими лимитами.</div>` : ""}
      <div class="section-t">Подробнее</div>
      ${more("st-funnel", "Что делает бот", "воронка решений и качество сигналов")}
      ${more("st-offers", "Офферы бота")}
      ${more("st-events", "События", "покупки, продажи, ошибки")}
      ${more("st-signals", "Все сигналы", "с проверкой через 24 ч")}
      ${more("st-decisions", "Журнал решений", "почему бот не купил лот")}
      ${more("st-backtest", "Бэктест", "что было бы на реальных продажах")}
      ${more("st-system", "Техническое состояние", "площадки, ошибки, база")}
      ${more("st-params", "Все параметры бота", "только просмотр")}`;
    $$("#st-ccy button").forEach(b => b.onclick = () => setCcy(b.dataset.k));
    $$("#st-theme button").forEach(b => b.onclick = () => { document.documentElement.dataset.theme = b.dataset.k; store.set("theme", b.dataset.k); render(); });
    if (STATIC) $("#st-lock").onclick = lockSite;
    $("#st-ref").onchange = e => { store.set("refresh2", +e.target.value); setupRefresh(); toast("Сохранено"); };
    wireMore(el, {
      "st-funnel": async body => {
        const sig = await api("signals");
        const fs = st("funnel", {fwin: "24h"});
        body.innerHTML = `<div class="grid g2">
          ${panel("Воронка решений", `<div class="seg" id="ab-fw" style="margin-bottom:12px">${[["1h", "1 час"], ["24h", "24 часа"]].map(([k, t]) => `<button data-k="${k}" class="${fs.fwin === k ? "on" : ""}">${t}</button>`).join("")}</div><div id="ab-funnel"></div>`, {hint: S0.ts ? "обновлено " + ago(S0.ts) : ""})}
          ${panel("Качество сигналов", qualityHtml(sig.signals), {hint: "проверка через 24 ч"})}</div>`;
        const drawFunnel = () => { $("#ab-funnel", body).innerHTML = funnelHtml(S0.funnel?.[fs.fwin]); };
        $$("#ab-fw button", body).forEach(b => b.onclick = () => { fs.fwin = b.dataset.k; $$("#ab-fw button", body).forEach(x => x.classList.toggle("on", x === b)); drawFunnel(); });
        drawFunnel();
      },
      "st-offers": body => { body.innerHTML = panel("Офферы", offersHtml(S0.offers), {flush: true}); },
      "st-events": async body => { const ev = await api("events?limit=200"); body.innerHTML = `<div class="panel"><div class="feed"></div></div>`; renderFeed($(".feed", body), ev.events); },
      "st-signals": async body => {
        const sig = await api("signals");
        const fs = st("signals", {q: "", newOnly: true, sort: "ts", dir: -1});
        body.innerHTML = `<div class="filters"><input class="grow" id="ab-q" placeholder="Поиск по коллекции, модели, фону" value="${esc(fs.q)}">
          <label><input type="checkbox" id="ab-new" ${fs.newOnly ? "checked" : ""}> только по текущим правилам</label></div><div class="panel" id="ab-t"></div>`;
        const draw = () => {
          const qq = fs.q.toLowerCase();
          const rows = sig.signals.filter(s => (!fs.newOnly || s.new_rules) && (!qq || [s.collection, s.model, s.backdrop].join(" ").toLowerCase().includes(qq)));
          table($("#ab-t", body), {state: fs, rows, onRow: s => openGift(s.collection, s.model), pageSize: 50,
            empty: empty(fs.newOnly ? "По текущим правилам сигналов ещё не было" : "Сигналов нет"), cols: [
            {k: "title", t: "Подарок", h: s => giftCell(s.slug, s.collection, s.model + (s.number ? " · #" + s.number : ""), s.backdrop)},
            {k: "price", t: "Цена лота", r: 1, h: s => `<b>${money(s.price)}</b>`},
            {k: "est_value", t: "Перепродажа", r: 1, title: "цена перепродажи по оценке бота", h: s => money(s.est_value)},
            {k: "pct", t: "Прибыль", r: 1, h: s => `<span class="${pnlCls(s.pct)}">${pct(s.pct)}</span>`},
            {k: "pnl24", t: "Через 24 ч", r: 1, v: s => s.checked24 ? s.pnl24 : null,
              h: s => s.checked24 ? `${s.hit24 ? '<span class="tag up">сработал</span>' : '<span class="tag down">нет</span>'} <span class="${pnlCls(s.pnl24)}">${money(s.pnl24, {sign: true})}</span>` : '<span class="dim">ждём</span>'},
            {k: "ts", t: "Найден", h: s => dt(s.ts)},
            {k: "reasons", t: "Проверка", v: s => s.reasons.length, h: s => s.reasons.length ? s.reasons.map(r => `<span class="tag warn" title="${esc(r)}">${esc(r)}</span>`).join(" ") : '<span class="tag up">пройдена</span>'},
          ]});
        };
        $("#ab-q", body).oninput = e => { fs.q = e.target.value; fs.limit = 0; draw(); };
        $("#ab-new", body).onchange = e => { fs.newOnly = e.target.checked; fs.limit = 0; draw(); };
        draw();
      },
      "st-decisions": async body => {
        const dec = await api("decisions");
        const fs = st("decisions", {dq: "", sort: "ts", dir: -1});
        body.innerHTML = `<div class="filters"><input class="grow" id="ab-dq" placeholder="Название лота" value="${esc(fs.dq)}"></div><div class="panel" id="ab-d"></div>`;
        const draw = () => {
          const qq = fs.dq.toLowerCase();
          table($("#ab-d", body), {state: fs, rows: dec.decisions.filter(d => !qq || d.title.toLowerCase().includes(qq)), pageSize: 30,
            empty: empty(qq ? "Такого лота в журнале нет" : "Журнал пуст"), cols: [
            {k: "ts", t: "Когда", h: d => dt(d.ts)},
            {k: "title", t: "Лот", cls: "strong"},
            {k: "kind", t: "Решение", h: d => { const [t, c] = DECISION[d.kind] || [d.kind, ""]; return `<span class="tag ${c}">${t}</span>`; }},
            {k: "why", t: "Причина", cls: "wrap", h: d => `<span class="sub2">${esc(d.why)}</span>`},
          ]});
        };
        $("#ab-dq", body).oninput = e => { fs.dq = e.target.value; draw(); };
        draw();
      },
      "st-backtest": async body => {
        const bt = await api("backtest");
        body.innerHTML = panel("Бэктест", backtestHtml(bt), {hint: bt.ready ? `${dt(bt.at)} · ${num(bt.sales, 0)} продаж за ${bt.days} дн` : "раз в сутки", flush: true});
      },
      "st-system": body => systemSection(body, sys),
      "st-params": async body => paramsSection(body, await api("settings")),
    });
  } catch (e) { el.innerHTML = stateBox("error", "Не удалось загрузить настройки", esc(e.message)); }
}

/* все параметры бота (только просмотр) */
function paramsSection(el, s) {
  const groups = {};
  for (const f of s.fields) (groups[f.group] = groups[f.group] || []).push(f);
  const val = f => { const v = s.values[f.key]; if (v == null) return '<span class="dim">—</span>'; if (f.type === "bool") return v ? '<span class="tag up">вкл</span>' : '<span class="tag">выкл</span>'; return `<span class="mono">${esc(v)}</span>`; };
  el.innerHTML = `<div class="sub2" style="margin-bottom:10px">Меняются командой <span class="mono">/set КЛЮЧ значение</span> в Telegram, из панели - нет. Ключи и токены из .env панель не показывает.</div>
    <div class="grid g2">
      ${panel("Аккаунт", `<div class="kv">
        <div class="k">Площадки</div><div class="v">${esc(marketsLabel())}</div>
        <div class="k">Автопокупка</div><div class="v">${s.values.AUTOBUY ? "вкл" : "выкл"}</div>
        ${hasMrkt() ? `<div class="k">Покупки на MRKT</div><div class="v">${s.values.AUTOBUY_MRKT ? "вкл" : "выкл"}</div>` : ""}
        <div class="k">Учебный режим снайпера</div><div class="v">${s.values.SNIPER_DRY_RUN ? "вкл" : "выкл"}</div>
        <div class="k">Уведомления об офферах</div><div class="v">${s.values.OFFERS_NOTIFY == null ? "—" : s.values.OFFERS_NOTIFY ? "вкл" : "выкл"}</div>
      </div>`)}
      ${panel("Списки коллекций", `<div class="kv">
        <div class="k">Только эти (COLLECTIONS_ONLY)</div><div class="v">${esc(s.values.COLLECTIONS_ONLY || "все")}</div>
        <div class="k">Исключить (COLLECTIONS_SKIP)</div><div class="v">${esc(s.values.COLLECTIONS_SKIP || "нет")}</div>
        <div class="k">Снайпер: разрешено (SNIPER_ALLOW)</div><div class="v">${esc(s.values.SNIPER_ALLOW || "все")}</div>
      </div>`)}
    </div>
    ${Object.entries(groups).map(([g, fs]) => `<div class="section-t">${esc(g)}</div><div class="panel"><div class="tbl" style="max-height:none"><table><thead><tr><th>Параметр</th><th>Ключ</th><th class="r">Значение</th><th>Откуда</th><th class="r">Допустимо</th></tr></thead><tbody>${fs.map(f => `<tr><td class="strong">${esc(f.label)}</td><td class="mono sec" style="font-size:12px">${esc(f.key)}</td><td class="r">${val(f)}</td><td><span class="src">${esc(s.source[f.key] || "—")}</span></td><td class="r dim">${f.min != null ? `${f.min} … ${f.max}` : ""}</td></tr>`).join("")}</tbody></table></div></div>`).join("")}`;
}

/* ============================== каркас ============================== */
const RENDER = {dashboard: pageDashboard, live: pageLive, portfolio: pagePortfolio, trades: pageTrades, settings: pageSettings};
function current() {
  let p = location.hash.replace(/^#\/?/, "").split("?")[0];
  p = ALIAS[p] || p;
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
  if (!same) {   // v58: плавное появление - только при переходе на страницу, не при автообновлении
    USED[p] = new Set();
    box.className = "enter"; ANIM_UNTIL = Date.now() + 1500;
    setTimeout(() => box.classList.remove("enter"), 1500);
  }
  page.replaceChildren(box);
  try { await RENDER[p](box); }
  finally { if (seq === RENDER_SEQ) { page.style.minHeight = ""; if (same) scrollTo(0, y); } }
}
function nav() {
  $("#nav").innerHTML = PAGES.map(p => `<a href="#/${p.id}" data-p="${p.id}">${ic(p.icon)}<span>${p.t}</span></a>`).join("");
}
let SYS = null;
async function sideStatus() {
  try {
    const [m, s] = await Promise.all([api("meta", {fresh: true}), api("system", {fresh: true})]);
    META = m; SYS = s;
    const bal = m.status?.balance?.portals;
    $("#side-status").innerHTML = `
      <div class="row"><span class="k">Бот</span><span><span class="dot ${s.bot.running ? "ok" : "bad"}"></span> ${s.bot.running ? "работает" : "остановлен"}</span></div>
      <div class="row"><span class="k">Режим</span><span>${modeTag(m.account.bot_mode)}</span></div>
      <div class="row"><span class="k">Баланс</span><span class="num">${bal == null ? "—" : num(bal) + " TON"}</span></div>`;
    $("#live").innerHTML = STATIC ? `<span class="dot ${Date.now() / 1000 - m.now < 7200 ? "ok" : "warn"}"></span><span title="данные выгружены публикатором">снимок от ${dt(m.now)}</span>` : `<span class="dot ${s.bot.running ? "ok" : ""}"></span><span class="upd-t">обновлено </span>${tm(m.now)}`;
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
let timer = null, REFRESHING = false;
/* v58: незаметное автообновление - свежие данные скачиваются в фоне, страница остаётся как есть;
   подмена - когда всё уже в кеше (без заглушек «загрузка», графики без анимации, прокрутка на месте). */
async function softRefresh() {
  if (REFRESHING) return;                      // прошлое обновление ещё идёт - не накладываем
  REFRESHING = true;
  try {
    const p = current(), paths = [...(USED[p] || [])];
    const got = await Promise.all(paths.map(x => fetchApi(x).then(d => [x, d], () => null)));
    if (p !== current() || $("#drawer").classList.contains("open")) return;   // пока качали, ушли со страницы
    await sideStatus();
    resetData();
    const now = Date.now();
    for (const g of got) if (g) cache[g[0]] = {t: now, d: g[1]};
    await render();
  } finally { REFRESHING = false; }
}
function setupRefresh() {
  clearInterval(timer);
  const sec = store.get("refresh2", 5);
  if (sec > 0) timer = setInterval(() => {
    if ($("#drawer").classList.contains("open") || document.activeElement?.matches("input,select") || document.hidden) return;
    softRefresh();
  }, sec * 1000);
}

(async function boot() {
  const th = store.get("theme", "dark"); document.documentElement.dataset.theme = th;
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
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
