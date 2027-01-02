/* Giftly: панель бота. Все данные приходят с локального server.py (только чтение) или из зашифрованного data.enc. */
"use strict";

/* ============================== утилиты ============================== */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem("gt-" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("gt-" + k, JSON.stringify(v)); } catch (e) {} },
};
const NF = {};
const nf = d => NF[d] || (NF[d] = new Intl.NumberFormat("ru-RU", {minimumFractionDigits: d, maximumFractionDigits: d}));
const num = (v, d = 2) => v == null || isNaN(v) ? "—" : (v < 0 && nf(d).format(-v) !== nf(d).format(0) ? "−" : "") + nf(d).format(Math.abs(v));
const pctA = v => pct(v, Math.abs(v) < 10 ? 1 : 0);
const pct = (v, d = 1, sign = true) => v == null || isNaN(v) ? "—" : (sign && v > 0 ? "+" : v < 0 ? "−" : "") + nf(d).format(Math.abs(v)) + "%";
let CLOCK = 0;                                     // сдвиг часов: «сейчас» по серверу (meta.now)
const nowS = () => Date.now() / 1000 + CLOCK;
const dt = (ts, withYear) => ts ? new Date(ts * 1000).toLocaleString("ru-RU", {day: "2-digit", month: "2-digit", ...(withYear ? {year: "2-digit"} : {}), hour: "2-digit", minute: "2-digit"}) : "—";
const tm = ts => ts ? new Date(ts * 1000).toLocaleTimeString("ru-RU", {hour: "2-digit", minute: "2-digit"}) : "—";
const dd = ts => ts ? new Date(ts * 1000).toLocaleDateString("ru-RU", {day: "2-digit", month: "2-digit"}) : "—";
const ago = ts => {
  if (!ts) return "—";
  const s = Math.max(0, nowS() - ts);
  if (s < 60) return "только что";
  if (s < 3600) return Math.floor(s / 60) + " мин назад";
  if (s < 86400) return Math.floor(s / 3600) + " ч назад";
  return Math.floor(s / 86400) + " дн назад";
};
const dur = s => s == null ? "—" : s < 3600 ? Math.max(1, Math.round(s / 60)) + " мин" : s < 86400 ? nf(1).format(s / 3600) + " ч" : nf(1).format(s / 86400) + " дн";
const durS = s => s == null ? "—" : s < 60 ? Math.round(s) + " с" : s < 3600 ? Math.max(1, Math.round(s / 60)) + " мин" : s < 86400 ? nf(1).format(s / 3600) + " ч" : nf(1).format(s / 86400) + " дн";
const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
const sum = a => a.reduce((x, y) => x + (y || 0), 0);
const plural = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };
const cnt = (n, a, b, c) => num(n || 0, 0) + " " + plural(n || 0, a, b, c);   // «21 продажа», «3 продажи», «5 продаж»
const stripTags = s => String(s ?? "").replace(/<[^>]+>/g, "");
/* картинки Fragment: small ~6 КБ (строки), medium ~18 КБ (карточки), webp - только для одного большого героя */
const imgUrl = (slug, size) => slug ? `https://nft.fragment.com/gift/${String(slug).toLowerCase()}.${size === "l" ? "webp" : size === "m" ? "medium.jpg" : "small.jpg"}` : null;
const nftLink = slug => slug ? `https://t.me/nft/${slug}` : null;
const slugOf = (collection, number) => collection && number ? String(collection).replace(/[^A-Za-z0-9]/g, "") + "-" + number : null;
const giftTitle = x => (x.collection || x.title || "") + (x.number ? " #" + x.number : "");
const giftSub = x => [x.model, x.backdrop].filter(Boolean).join(" · ");
function toast(msg) {
  const t = $("#toast"), was = t.classList.contains("show");
  t.textContent = msg; t.classList.add("show");
  if (was && MOTION) t.animate({scale: [1.04, 1]}, {duration: 220, easing: ease("ease-out")});   // новый текст поверх старого: лёгкий толчок
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2200);
}
const WIDE = matchMedia("(min-width: 1100px)");

/* ============================== движение (MOTION_SPEC.md) ==============================
   При переходе появляется страница. В фоне анимируются только изменившиеся значения, шкалы и строки.
   Режим auto учитывает системный запрет движения в CSS и JS. */
/* Настройка «Анимации»: on / auto (по умолчанию, как в системе) / off. index.html ставит html[data-motion] до отрисовки. */
const RM = matchMedia("(prefers-reduced-motion: reduce)");
const motionPref = () => { const m = document.documentElement.dataset.motion; return m === "on" || m === "off" ? m : "auto"; };
const calcMotion = () => motionPref() === "on" || (motionPref() === "auto" && !RM.matches);
let MOTION = calcMotion();
function syncMotion() {
  MOTION = calcMotion();
  if (MOTION) return;
  RV_IO?.disconnect();
  document.getAnimations().forEach(a => { try { a.finish(); } catch { a.cancel(); } });
  charts.forEach(c => { c.stop(); c.update("none"); });
}
RM.addEventListener("change", syncMotion);
const MOTION_NAME = {on: "включены", auto: "как в системе", off: "выключены"};
function setMotion(m) {
  if (!MOTION_NAME[m]) m = "auto";
  document.documentElement.dataset.motion = m; store.set("motion", m); syncMotion();
  toast("Анимации: " + MOTION_NAME[m]);
}
const EASE = {};
const ease = n => EASE[n] || (EASE[n] = getComputedStyle(document.documentElement).getPropertyValue("--" + n).trim() || "ease-out");
const inView = (r, pad = 0) => r.bottom > -pad && r.top < innerHeight + pad && r.width > 0;

/* --- изменившиеся числа: старое значение уезжает вверх (копия, aria-hidden), новое уже в DOM и въезжает снизу --- */
const TICK_SEL = ".gt-profit:not(.reviewing) .gt-result > strong:not(.replay-total), .gt-stats b, .gt-balance b, .gt-ring b, .gt-keys > div > b, .gt-hold b, .gt-meter strong, .kpi .v, .stats .v, .meter .t b, .room .v, .minifun b, .hitsum b";
const TICK_BOX = ".gt-result, .gt-balance, .gt-ring, .gt-keys > div, .gt-hold, .gt-meter, .kpi, .meter, .room, .gt-stats > div, .stats > div, .minifun > div, .hitsum > div";
const tickText = e => (e.querySelector(":scope > .tick-in") || e).textContent;
const tickHtml = e => (e.querySelector(":scope > .tick-in") || e).innerHTML;
function tickKeys(root) {
  const out = [], seen = {};
  for (const e of $$(TICK_SEL, root)) {
    const box = e.closest(TICK_BOX);
    const lab = !box || box.matches(".gt-result") ? "" : (box.querySelector(":scope > .l, :scope > h4, :scope > .t > span:first-child, :scope > span")?.textContent || "");
    let k = (box?.className || "").split(" ")[0] + "|" + lab.trim().slice(0, 40);
    seen[k] = (seen[k] || 0) + 1; if (seen[k] > 1) k += "#" + seen[k];
    out.push([k, e]);
  }
  return out;
}
const parseNum = t => { const m = String(t).replace(/[\s\u00a0\u202f$]/g, "").replace(/−/g, "-").match(/-?\d+(?:[.,]\d+)?/); return m ? parseFloat(m[0].replace(",", ".")) : NaN; };
function motionSnap(page) {
  const ticks = new Map();
  for (const [k, e] of tickKeys(page)) ticks.set(k, {t: tickText(e), h: tickHtml(e)});
  return {ticks, ...marketMotionSnapshot(page)};
}
function rollTick(e, oldHtml, dir) {
  e.classList.remove("t-on", "t-up", "t-down"); e.classList.add("tick"); if (dir) e.classList.add(dir);
  const inner = document.createElement("span"); inner.className = "tick-in"; inner.append(...e.childNodes); e.append(inner);
  const old = document.createElement("span"); old.className = "tick-old"; old.setAttribute("aria-hidden", "true"); old.innerHTML = oldHtml; e.append(old);
  old.animate([{transform: "translateY(0)", opacity: 1}, {transform: "translateY(-45%)", opacity: 0}], {duration: 180, easing: ease("ease-in"), fill: "forwards"}).finished.then(() => old.remove(), () => old.remove());
  inner.animate([{transform: "translateY(45%)", opacity: 0}, {transform: "none", opacity: 1}], {duration: 260, delay: 40, easing: ease("ease-out"), fill: "backwards"});
  void e.offsetWidth; e.classList.add("t-on");
  setTimeout(() => e.classList.remove("t-on"), 1300);
}
function motionPlay(root, snap, why) {
  if (!MOTION || !snap) return;
  let n = 0;
  for (const [k, e] of tickKeys(root)) {
    const o = snap.ticks.get(k);
    if (!o || o.t === e.textContent || !inView(e.getBoundingClientRect())) continue;
    if (++n > 12) break;
    if (why === "ccy") { e.animate({opacity: [.35, 1]}, {duration: 200, easing: ease("ease-out")}); continue; }
    const a = parseNum(o.t), b = parseNum(e.textContent);
    rollTick(e, o.h, why === "refresh" && a === a && b === b && a !== b ? (b > a ? "t-up" : "t-down") : "");
  }
  if (why === "refresh") animateMarketChanges(root, snap);
  if (why === "user") playProfit(root, false);
}

/* --- картинки: при тихой перерисовке старые <img> с тем же src переезжают в новую разметку (не мигают) --- */
const LOADED = new Set();
document.addEventListener("load", e => { if (e.target.tagName === "IMG") LOADED.add(e.target.src); }, true);
function keepImgs(root) {
  const m = new Map();
  $$("img", root).forEach(i => { if (i.complete && i.naturalWidth) { const a = m.get(i.src) || []; a.push(i); m.set(i.src, a); } });
  return m;
}
function reuseImgs(root, m) {
  if (!m || !m.size) return;
  $$("img", root).forEach(n => { const o = m.get(n.src)?.pop(); if (o && o !== n) { o.className = n.className; o.alt = n.alt; n.replaceWith(o); } });
}

/* --- бегунок переключателей (.seg) и вкладок: один элемент едет, текст меняет только цвет --- */
const SEG_POS = {};
let NAV_POS = null;
function placeInd(host, on, prev, animate) {
  if (!on) return null;
  const had = host.classList.contains("has-ind");
  host.classList.add("has-ind");   // класс до первого чтения размеров: иначе кнопка «on» успеет получить фон и он будет гаснуть переходом
  if (!on.offsetWidth) { if (!had) host.classList.remove("has-ind"); return null; }
  let ind = host.querySelector(":scope > .ind");
  if (!ind) { ind = document.createElement("i"); ind.className = "ind"; ind.setAttribute("aria-hidden", "true"); host.prepend(ind); }
  const p = {x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight,
    key: on.dataset.p || on.dataset.k || on.textContent};
  ind.style.width = p.w + "px"; ind.style.height = p.h + "px"; ind.style.transform = `translate(${p.x}px, ${p.y}px)`;
  if (MOTION && animate && prev && prev.key !== p.key && (prev.x !== p.x || prev.y !== p.y || prev.w !== p.w))
    ind.animate([{transform: `translate(${prev.x}px, ${prev.y}px) scaleX(${prev.w / p.w})`}, {transform: `translate(${p.x}px, ${p.y}px)`}], {duration: 440, easing: ease("spring")});
  return p;
}
function segInd(seg, animate = true) {
  if (!seg) return;
  const p = placeInd(seg, seg.querySelector(":scope > button.on"), seg.id && SEG_POS[seg.id], animate);
  if (p && seg.id) SEG_POS[seg.id] = p;
}
function navInd(animate) {
  const nav = $("#nav"), on = $("a.on", nav), prev = NAV_POS;
  const p = placeInd(nav, on, prev, animate);
  if (!p) return;
  if (MOTION && animate && prev && prev.x !== p.x) { const i = $(".ic", on); if (i && i.offsetWidth) i.animate({scale: [.86, 1]}, {duration: 380, easing: ease("spring-pop")}); }
  NAV_POS = p;
}
function placeAllInd() { navInd(false); $$(".seg").forEach(s => segInd(s, false)); }
// Текст кнопок может занять другую ширину после загрузки шрифта или данных.
const indicatorObserver = typeof ResizeObserver === "function" ? new ResizeObserver(entries => {
  for (const {target} of entries) {
    if (!target.isConnected) continue;
    if (target.id === "nav") navInd(false);
    else segInd(target, false);
  }
}) : null;

/* --- FLIP: перестановка при сортировке/фильтре (только по действию пользователя, не при автообновлении) --- */
function flip(root, mutate) {
  if (!MOTION || !root) return mutate();
  root.closest(".enter")?.classList.add("settled");
  const before = new Map();
  $$("[data-key]", root).forEach(e => { const r = e.getBoundingClientRect(); if (inView(r, 200)) before.set(e.dataset.key, r); });
  mutate();
  if (!before.size) return;
  const moved = [], added = [];
  $$("[data-key]", root).forEach(e => {
    const r = e.getBoundingClientRect(); if (!inView(r, 200)) return;
    const b = before.get(e.dataset.key);
    if (!b) added.push(e); else if (Math.abs(b.left - r.left) + Math.abs(b.top - r.top) > 1) moved.push([e, b.left - r.left, b.top - r.top]);
  });
  if (moved.length + added.length > 60) { root.animate({opacity: [.6, 1]}, {duration: 160}); return; }
  root.classList.add("flipping");
  const runs = [];
  moved.slice(0, 24).forEach(([e, dx, dy]) => runs.push(e.animate({transform: [`translate(${dx}px, ${dy}px)`, "none"]}, {duration: 320, easing: ease("ease-inout")})));
  added.slice(0, 12).forEach(e => runs.push(e.animate({opacity: [0, 1], transform: ["scale(.97)", "none"]}, {duration: 220, easing: ease("ease-out")})));
  Promise.all(runs.map(a => a.finished.catch(() => {}))).then(() => root.classList.remove("flipping"));
}

/* На повторных загрузках двигаются только поменявшиеся показатели и лоты. */
const gaugeParts = root => $$(".meter .bar span,.gt-track i,.gauge > span,.minifun i",root);
const ringParts = root => $$(".gt-ring circle[stroke-dasharray]",root);
const ringArc = e => ({strokeDasharray:e.getAttribute("stroke-dasharray"),strokeDashoffset:e.getAttribute("stroke-dashoffset")});
function marketMotionSnapshot(page) {
  const bars=gaugeParts(page).map(e=>e.style.width);
  const arcs=new Map(ringParts(page).map(e=>[e.getAttribute("stroke"),ringArc(e)]));
  const rows=new Map();
  for(const e of $$(".gt-line[data-slot]",page)) {
    const r=e.getBoundingClientRect();
    if(inView(r,80)) rows.set(e.dataset.slot,r.top);
  }
  return {bars,arcs,rows};
}
function animateMarketChanges(root,snap) {
  gaugeParts(root).forEach((e,i)=>{
    const from=snap.bars[i], to=e.style.width;
    if(from && from!==to && inView(e.getBoundingClientRect()))
      e.animate({width:[from,to]},{duration:440,easing:ease("ease-out")});
  });
  ringParts(root).forEach(e=>{
    const from=snap.arcs.get(e.getAttribute("stroke")), to=ringArc(e);
    if(from && (from.strokeDasharray!==to.strokeDasharray || from.strokeDashoffset!==to.strokeDashoffset))
      e.animate([from,to],{duration:540,easing:ease("ease-out")});
  });
  for(const e of $$(".gt-line[data-slot]",root)) {
    const prev=snap.rows.get(e.dataset.slot), r=e.getBoundingClientRect();
    if(!inView(r) || !snap.rows.size) continue;
    if(prev==null) e.animate({opacity:[.2,1],translate:["0 -8px","0 0"]},{duration:300,easing:ease("ease-out")});
    else if(Math.abs(prev-r.top)>1 && Math.abs(prev-r.top)<220)
      e.animate({translate:[`0 ${prev-r.top}px`,"0 0"]},{duration:330,easing:ease("ease-out")});
  }
}

function playProfit(root,initial) {
  if(!MOTION) return;
  const panel=$(".gt-profit:not(.reviewing)",root);
  if(!panel) return;
  const plot=$(".gt-plot > svg",panel);
  if(!plot) return;
  const duration=initial?920:520, delay=initial?90:0;
  // Проявляется фактическая линия сделок. Вспомогательные метки появляются вслед за ней.
  const runs=[plot.animate({clipPath:["inset(-4px 100% -4px -4px)","inset(-4px -5px -4px -4px)"]},
    {duration,delay,easing:"cubic-bezier(.27,.58,.34,1)",fill:"backwards"})];
  for(const e of $$(".profit-pin,.chart-last",panel)) {
    const p=e.classList.contains("chart-last") ? 1 : (parseFloat(e.style.left)||0)/100;
    runs.push(e.animate({opacity:[0,1],scale:[.72,1]},
      {duration:255,delay:delay+duration*(1-Math.sqrt(1-p)),easing:ease("spring"),fill:"backwards"}));
  }
  const cancel=()=>runs.forEach(a=>a.cancel());
  panel.addEventListener("pointerdown",cancel,{once:true});
  panel.addEventListener("focusin",cancel,{once:true});
}
function animateFunnel(root) {
  if(!MOTION) return;
  $$(".minifun>div",root).forEach((e,i)=>{
    e.animate({opacity:[.25,1],translate:["0 5px","0 0"]},{delay:32*i,duration:270,easing:ease("ease-out"),fill:"backwards"});
    $("i",e)?.animate({scale:["0 1","1 1"]},{delay:32*i,duration:420,easing:ease("ease-out"),fill:"backwards"});
  });
}

/* При обновлении списка сохраняем уже просмотренные блоки. Скрытых в ожидании
   прокрутки элементов нет, поэтому якоря, поиск по странице и Tab всегда доступны. */
let RV_IO=null;
const revealedBlocks=new Set();
function revealBelow(box,fresh) {
  RV_IO?.disconnect(); RV_IO=null;
  if(fresh) revealedBlocks.clear();
  if(!MOTION || !("IntersectionObserver" in window)) return;
  const list=[];
  for(const e of box.children) {
    if(e.matches(".gt-layout,.duo,.grid.g2,.grid.g3")) list.push(...e.children);
    else list.push(e);
  }
  const ids=new Map();
  RV_IO=new IntersectionObserver(entries=>{
    for(const entry of entries) {
      if(!entry.isIntersecting || !MOTION || !box.isConnected) continue;
      const e=entry.target;
      revealedBlocks.add(ids.get(e));
      RV_IO?.unobserve(e);
      if(e.getBoundingClientRect().top<innerHeight*.28) continue;
      e.animate({opacity:[.24,1],translate:["0 14px","0 0"]},{duration:380,easing:ease("ease-out")});
    }
  },{rootMargin:"0px 0px 12px 0px"});
  list.forEach((e,i)=>{
    const id=e.id || i+"-"+e.classList[0];
    if(revealedBlocks.has(id)) return;
    if(e.getBoundingClientRect().top<=innerHeight+12) {revealedBlocks.add(id);return;}
    ids.set(e,id); RV_IO.observe(e);
  });
}


/* --- наклон плиток за указателем (только мышь), не чаще кадра --- */
const TILT = (() => {
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  let el = null, raf = 0, px = -1, py = -1;
  const reset = e => { if (e) ["--rx", "--ry", "--mx", "--my"].forEach(v => e.style.removeProperty(v)); };
  const apply = () => {
    raf = 0; if (!el || !el.isConnected) return;
    const r = el.getBoundingClientRect(), max = 6;
    const x = Math.min(1, Math.max(0, (px - r.left) / r.width)), y = Math.min(1, Math.max(0, (py - r.top) / r.height));
    el.style.setProperty("--ry", ((x - .5) * 2 * max).toFixed(2) + "deg"); el.style.setProperty("--rx", ((.5 - y) * 2 * max).toFixed(2) + "deg");
    el.style.setProperty("--mx", (x * 100).toFixed(1) + "%"); el.style.setProperty("--my", (y * 100).toFixed(1) + "%");
  };
  const on = () => MOTION && fine.matches;
  return {
    move(e) {
      if (!on() || e.pointerType !== "mouse") return;
      const t = e.target.closest(".lot, .piece");
      if (t !== el) { reset(el); el = t; }
      px = e.clientX; py = e.clientY;
      if (el && !raf) raf = requestAnimationFrame(apply);
    },
    leave() { reset(el); el = null; },
    /* после автообновления под курсором новая плитка: сразу ставим наклон без перехода, чтобы она не «распрямлялась» */
    retarget() {
      if (!on() || !el || el.isConnected || px < 0) return;
      el = document.elementFromPoint(px, py)?.closest(".lot, .piece") || null;
      if (!el) return;
      const a = $(".art", el); if (a) a.style.transition = "none";
      apply(); if (a) { void getComputedStyle(a).transform; a.style.transition = ""; }
    },
  };
})();

const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  trending: '<path d="M2 17 9 10l4 4 9-9m-6 0h6v6"/>',
  wallet: '<path d="M20 9V7a1 1 0 0 0-1-1H5a2 2 0 0 1 0-4h12v4M3 4v14a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-3"/><rect x="14" y="10" width="8" height="6" rx="2"/><path d="M17 13h.5"/>',
  live: '<circle cx="12" cy="12" r="2.5"/><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.6 4.6a10.5 10.5 0 0 0 0 14.8M19.4 4.6a10.5 10.5 0 0 1 0 14.8"/>',
  portfolio: '<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  trades: '<path d="M7 4v16M7 4 3 8M7 4l4 4M17 20V4M17 20l-4-4M17 20l4-4"/>',
  settings: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  market: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v9h14v-9"/><path d="M12 8C10 4 6.5 4.5 7.5 7c.4 1 2.5 1 4.5 1zM12 8c2-4 5.5-3.5 4.5-1-.4 1-2.5 1-4.5 1z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  auto: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  alert: '<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17v.5"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  x: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.6L21 7H6"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .9-3 2s1.3 1.7 3 2 3 .9 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v2M12 16v2"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
  stress: '<path d="M2 12h5l3-9 4 18 3-9h5"/>',
  play: '<path d="M7 4v16l13-8z"/>', stop: '<rect x="5" y="5" width="14" height="14" rx="1.5"/>',
  plug: '<path d="M9 2v6M15 2v6"/><path d="M6 8h12v4a6 6 0 0 1-12 0z"/><path d="M12 18v4"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/>',
};
const ic = (n, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ""}</svg>`;

/* ============================== данные ============================== */
const cache = Object.create(null);
let REQUEST_SEQ = 0;
/* какие данные нужны странице - чтобы при автообновлении скачать их ЗАРАНЕЕ и подменить страницу за один кадр */
const USED = {};
const RAW = new WeakMap();   // исходный текст ответа: автообновление сравнивает его и не перерисовывает страницу, если ничего не изменилось
const sameData = (a, b) => a === b || (RAW.has(a) && RAW.has(b) ? RAW.get(a) === RAW.get(b) : JSON.stringify(a) === JSON.stringify(b));
async function fetchApi(path) {
  if (STATIC) return staticApi(path);
  /* без предела ожидания зависший запрос (телефон сменил сеть) навсегда останавливал автообновление */
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), 30000);
  let r, t;
  try { r = await fetch("/api/" + path, {cache: "no-store", signal: ac.signal}); t = await r.text(); }
  catch (e) { throw new Error(ac.signal.aborted ? "сервер долго не отвечает" : "нет связи с сервером"); }
  finally { clearTimeout(to); }
  if (r.status === 401) { toLogin(); throw new Error("нужен вход"); }
  if (!r.ok) throw new Error(r.status >= 500 ? "сервер не смог подготовить данные (код " + r.status + ")" : "ошибка сервера, код " + r.status);
  let d; try { d = JSON.parse(t); } catch (e) { throw new Error("сервер прислал непонятный ответ"); }
  if (d && typeof d === "object") RAW.set(d, t);
  if (d.error) throw new Error(d.error);
  return d;
}
/* вход по паролю (только режим сервера): сессия кончилась - на страницу входа, потом вернёт сюда же */
let LEAVING = false;
function toLogin() { if (LEAVING) return; LEAVING = true; location.replace("/login?next=" + encodeURIComponent("/" + location.hash)); }
let AUTH_ME;
async function authMe() {
  if (STATIC) return null;
  if (STICKY && AUTH_ME !== undefined) return AUTH_ME;   // тихая перерисовка «Настроек» не ждёт сеть, иначе страница моргает
  try { const r = await fetch("/api/auth/me", {cache: "no-store"}); AUTH_ME = r.ok ? await r.json() : null; } catch (e) { return AUTH_ME ?? null; }
  return AUTH_ME;
}
async function logout(all) {
  if (all && !confirm("Выйти на всех устройствах? Пароль придётся ввести заново везде, включая этот телефон.")) return;
  try {
    const r = await fetch(all ? "/api/auth/logout-all" : "/api/auth/logout", {method: "POST", cache: "no-store"});
    if (!r.ok || (await r.json()).ok !== true) throw new Error();
  } catch {
    toast("Выход не подтверждён. Проверьте соединение и повторите.");
    return;
  }
  LEAVING = true; location.replace("/login?bye=1");
}
async function api(path, {fresh} = {}) {
  if (!path.startsWith("gift")) (USED[current()] ||= new Set()).add(path);
  if (!fresh && cache[path] && (STICKY || Date.now() - cache[path].t < 4000)) return cache[path].d;
  const seq = ++REQUEST_SEQ, d = await fetchApi(path);
  if ((cache[path]?.seq || 0) > seq) return cache[path].d;
  cache[path] = {t: Date.now(), d, seq};
  return d;
}

/* ---------- сайт на GitHub Pages: данные лежат одним зашифрованным файлом (логика 1:1 как в прежней панели) ---------- */
const STATIC = typeof window.GT_STATIC === "string" ? window.GT_STATIC : null;
let BUNDLE = null, BUNDLE_T = 0, KEY = null;
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function fetchEnc() {
  const r = await fetch(STATIC + "?t=" + Date.now(), {cache: "no-store"}).catch(() => { throw new Error("нет связи с сайтом"); });
  if (r.status === 404) throw new Error("Данные ещё не загружены: запустите публикацию на ПК");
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
    box.innerHTML = `<form class="lock-card"><h1 class="wm"><img src="logo.svg" alt="" width="28" height="28">Giftly</h1>
      <p>Пароль от зашифрованного снимка</p>
      <input type="password" id="lk-p" aria-label="Пароль" autocomplete="current-password" placeholder="Пароль" required>
      <label class="toggle"><input type="checkbox" id="lk-r"> Запомнить на личном устройстве</label>
      <div class="lock-err">${esc(msg)}</div><button class="btn primary" type="submit">Открыть</button></form>`;
    document.body.appendChild(box); $("#lk-p", box).focus();
    $("form", box).onsubmit = async e => {
      e.preventDefault(); const btn = $("button", box); btn.disabled = true; btn.textContent = "Проверяю…";
      try {
        const k = await deriveKey($("#lk-p", box).value, env);
        const data = await decrypt(env, k);
        if ($("#lk-r", box).checked) await keyDb.set({salt: env.salt, k});
        resolve({k, data});
        if (MOTION) { box.classList.add("out"); setTimeout(() => box.remove(), 340); } else box.remove();
      } catch (err) {
        btn.disabled = false; btn.textContent = "Открыть"; $(".lock-err", box).textContent = "Неверный пароль";
        if (MOTION) { box.classList.remove("shake"); void box.offsetWidth; box.classList.add("shake"); }
        $("#lk-p", box).select();
      }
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
    if (!ok) { const r = await unlockForm(env, KEY || saved ? "Пароль сменился, введите новый" : ""); BUNDLE = r.data; KEY = {salt: env.salt, k: r.k}; }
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
    const sig = B.signals.signals.filter(s => s.collection === col && s.model === mod);   // сделки - только состоявшиеся, как в server.gift
    return {collection: col, model: mod, snapshot: row, slug: row?.slug || sig.find(s => s.slug)?.slug || null,
      sales: (B.sales || []).filter(s => s.collection === col && s.model === mod).slice(-300),
      trades: B.trades.trades.filter(t => t.confirmed && t.collection === col && (!mod || t.model === mod)), signals: sig};
  }
  if (!(name in B)) throw new Error("нет данных: " + name);
  return B[name];
}
async function lockSite() { store.set("key", null); await keyDb.clear(); KEY = null; BUNDLE = null; location.reload(); }

let META = null, SYS = null, LIVE = null;
/* площадки берём из настроек бота (MARKETS), а не пишем «MRKT» в тексте */
const MARKET_NAMES = {mrkt: "MRKT", portals: "Portals", tonnel: "Tonnel", getgems: "Getgems"};
const MARKETS = () => String(META?.account?.markets || "").toLowerCase().split(/[,\s]+/).filter(Boolean);
const hasMrkt = () => MARKETS().includes("mrkt");
const marketsLabel = () => MARKETS().map(m => MARKET_NAMES[m] || m).join(", ") || "—";
const marketName = m => MARKET_NAMES[String(m || "").toLowerCase()] || m || "—";
const mrktPaused = s => !!(s?.mrkt_paused && s.mrkt_paused.paused !== false);
const MIN_CLOSED = 5;   // меньше закрытых сделок - графики ничего не показывают, вместо них прогресс

/* ============================== деньги ============================== */
let CCY = store.get("ccy", "TON");
const rate = () => META?.rate?.usd || null;
/* сумма в TON -> строка в выбранной валюте; исходные TON всегда в подсказке. Копейки - той же яркости, что и рубли. */
function money(ton, {sign = false, d} = {}) {
  if (ton == null || isNaN(ton)) return "—";
  const usd = CCY === "USD" && rate(), a = Math.abs(ton) * (usd || 1);
  const small = a > 0 && (a < .01 || Math.abs(ton) < .01);
  const digits = small ? 4 : d ?? 2;
  const s = sign && ton > 0 ? "+" : ton < 0 ? "−" : "";
  const value = small && a < .00005 ? "&lt;0,0001" : nf(digits).format(a);
  const amount = usd ? `<span class="cur">$</span>${value}` : `${value}<span class="unit">TON</span>`;
  return `<span class="num" title="${num(ton, small ? 4 : 2)} TON">${s}${amount}</span>`;
}
const nearZero = v => v != null && Math.abs(v) < .01 ? '<small class="near-zero">около нуля</small>' : "";
const pnlCls = v => v == null ? "" : v > 0 ? "up" : v < 0 ? "down" : "";
const ccyVal = v => v == null ? null : (CCY === "USD" && rate() ? v * rate() : v);

/* ============================== цвет фона подарка ============================== */
const BD_COLORS = [
  /* фоны Telegram, у которых цвет не виден из названия (или название обманывает: «Dark Lilac» не чёрный) */
  [/carmine|fire engine/, "#e0574a"], [/raspberry/, "#e07b85"], [/dark lilac|fandango|mexican pink/, "#c9709f"], [/rosewood/, "#b77a77"], [/mystic pearl/, "#d08b6d"],
  [/lemongrass|mustard/, "#b9b24a"], [/pistachio/, "#97b07c"], [/desert sand/, "#b39f82"], [/burnt sienna/, "#d66f3c"], [/cyberpunk/, "#858ff3"], [/moonstone/, "#7eb1b4"],
  [/dark green|feldgrau|tactical pine/, "#5f8a5f"], [/gunmetal/, "#4c5d63"],
  [/black|onyx|obsidian|raven|midnight|night|dark/, "#3a3f4b"], [/white|pearl|ivory|snow|platinum|milk/, "#cfd3dc"],
  [/red|ruby|coral|cherry|crimson|scarlet|burgundy|wine|blood|tomato|strawberry/, "#e0524a"], [/pink|rose|pinkie|flamingo|blush|bubble/, "#e46fae"],
  [/purple|violet|amethyst|grape|lavender|plum|orchid|mystic|indigo dye/, "#9b6cf6"],
  [/blue|sapphire|navy|cobalt|indigo|sky|azure|ocean|sea|denim/, "#4c8df6"], [/cyan|turquoise|aqua|teal|lagoon|pacific/, "#22c2b6"],
  [/green|emerald|mint|malachite|shamrock|hunter|jade|khaki|lime|olive|forest|moss/, "#3cbf7a"],
  [/gold|yellow|amber|lemon|banana|honey|sun/, "#e8b730"], [/orange|carrot|tangerine|copper|pumpkin|apricot|peach|persimmon/, "#f08a3c"],
  [/brown|chocolate|coffee|cappuccino|caramel|mocha|chestnut|walnut|cocoa/, "#a36b48"], [/grey|gray|silver|steel|ash|stone|smoke/, "#9aa1ad"],
];
function bdColor(name) {
  const n = String(name || "").toLowerCase();
  if (!n) return "#8a7a62";
  for (const [rx, c] of BD_COLORS) if (rx.test(n)) return c;
  let h = 0; for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h} 55% 55%)`;
}

/* В демо фотографии обслуживаются только из локального каталога.
   В рабочей панели используем фото лота и резервную обложку по номеру NFT. */
function art(slug, backdrop, {size = "m", inner = "", cls = "", photo = null, eager = false} = {}) {
  const key = String(slug || "").toLowerCase();
  const valid = /^[a-z0-9]+-[0-9]+$/.test(key);
  const original = valid ? imgUrl(key,size) : null;
  const supplied = typeof photo === "string" && /^https:\/\//i.test(photo) ? photo : null;
  const src = META?.demo ? (valid ? `/demo-gifts/${key}.jpg` : null) : supplied || original;
  const fallback = !META?.demo && supplied && original && supplied !== original ? original : null;
  return `<div class="art ${cls}${src ? "" : " noimg"}" style="--bd:${bdColor(backdrop)}">
    ${src ? `<img class="pic" src="${esc(src)}" alt="" referrerpolicy="no-referrer" ${eager ? "" : 'loading="lazy"'} decoding="${LOADED.has(src) ? "sync" : "async"}" ${fallback ? `data-backup="${esc(fallback)}"` : ""}>` : ""}
    <span class="ph" aria-label="Фото недоступно">${ic("gift")}</span>${inner}</div>`;
}
document.addEventListener("error", event => {
  const img = event.target;
  if (!img.matches?.(".art > img.pic")) return;
  if (img.dataset.backup) {
    const next = img.dataset.backup;
    delete img.dataset.backup;
    img.src = next;
  } else img.parentNode.classList.add("noimg");
}, true);
const thumb = (slug, backdrop, photo) => art(slug, backdrop, {size: "s", cls: "thumb", photo});
const giftName = (collection, number) => `${esc(collection)}${number ? `<span>#${esc(number)}</span>` : ""}`;

/* ============================== общие блоки ============================== */
const stateBox = (kind, title, text = "") => `<div class="state ${kind === "error" ? "err" : ""}">${ic(kind === "error" ? "alert" : kind === "need" ? "plug" : "help")}<b>${esc(title)}</b>${text ? `<div>${text}</div>` : ""}</div>`;
const empty = (title, text) => stateBox("empty", title, text);
const loading = (h) => `<div class="skel"${h ? ` style="height:${h}px"` : ""}></div>`;
function kpi(label, value, sub = "", {cls = "", na = false, title = ""} = {}) {
  return `<div class="kpi ${na ? "na" : ""}" title="${esc(title)}"><div class="l">${label}</div><div class="v ${cls}">${value}</div>${sub ? `<div class="s">${sub}</div>` : ""}</div>`;
}
function panel(title, body, {hint = "", actions = "", id = "", flush = false} = {}) {
  return `<section class="panel" ${id ? `id="${id}"` : ""}><div class="panel-h"><div><h2>${title}</h2>${hint ? `<div class="hint">${hint}</div>` : ""}</div><div>${actions}</div></div><div class="${flush ? "panel-f" : "panel-b"}">${body}</div></section>`;
}
const banner = (kind, html) => `<div class="banner ${kind}">${ic(kind === "info" ? "help" : "alert")}<div>${html}</div></div>`;
const masthead = (eyebrow, title, right = "") => `<div class="masthead"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1></div>${right}</div>`;
const secHead = (eyebrow, title, count, side = "") => `<div class="sec-h"><div>${eyebrow ? `<div class="eyebrow">${eyebrow}</div>` : ""}<h2>${title}${count != null ? `<i>${count}</i>` : ""}</h2></div>${side ? `<div class="side">${side}</div>` : ""}</div>`;
function giftCell(slug, title, sub, backdrop) {
  return `<div class="gcell">${thumb(slug, backdrop ?? sub)}<div style="min-width:0"><div class="t1">${esc(title)}</div>${sub ? `<div class="t2">${esc(sub)}</div>` : ""}</div></div>`;
}
const seg = (id, items, cur, attr = "k") => `<div class="seg" id="${id}" role="group">${items.map(([k, t]) => `<button type="button" data-${attr}="${k}" class="${String(cur) === String(k) ? "on" : ""}">${t}</button>`).join("")}</div>`;
function wireSeg(root, id, fn, attr = "k") {
  const seg = $(`#${id}`, root);
  $$(`#${id} button`, root).forEach(b => b.onclick = () => {
    $$(`#${id} button`, root).forEach(x => x.classList.toggle("on", x === b));
    fn(b.dataset[attr]);
    if (seg && seg.isConnected) segInd(seg);   // страница не перерисовалась (фильтр на месте) - бегунок едет здесь
  });
  segInd(seg);
}
const clsTag = c => c && c !== "?" ? `<span class="tag ${c === "A" ? "up" : c === "C" ? "down" : "gold"}">${esc(c)}</span>` : "";

/* шкала справедливой цены: полоса оценки, отметка «справедливо», точка - цена лота */
function fairRail(x, {mini = false} = {}) {
  const v = x.val && x.val.low != null && x.val.high != null ? x.val : null;
  const fv = v?.value ?? x.median;
  const lo = v ? v.low : fv, hi = v ? v.high : fv;
  if (lo == null || fv == null || x.price == null) return "";
  const a = Math.min(lo, x.price, fv) * .96, b = Math.max(hi, x.price, fv, x.median || 0) * 1.03;
  const P = t => (Math.max(0, Math.min(1, (t - a) / (b - a || 1))) * 100).toFixed(1) + "%";
  const tip = v ? `оценка рынка ${num(lo)}–${num(hi)} TON, центр ${num(fv)} · уверенность ${num(v.confidence, 0)}/100 · цена ${num(x.price)}` : `медиана продаж ${num(x.median)} TON · цена ${num(x.price)}`;
  return `<div class="rail ${mini ? "mrail" : ""}" title="${esc(tip)}">
    <div class="tr"><span class="base"></span>${v ? `<span class="band" style="left:${P(lo)};width:calc(${P(hi)} - ${P(lo)})"></span>` : ""}<span class="fv" style="left:${P(fv)}"></span><span class="pr" style="left:${P(x.price)}"></span></div>
    ${mini ? "" : `<div class="lg"><i>цена лота</i><i class="f">${v ? "оценка рынка" : "медиана продаж"}</i><span>${v ? `уверенность ${num(v.confidence, 0)}/100` : cnt(x.sales, "продажа", "продажи", "продаж")}</span></div>`}</div>`;
}
/* кольцо «сколько осталось до снятия» */
function ring(left, total) {
  if (left == null) return "";
  const frac = Math.max(0, Math.min(1, left / (total || 1))), C = 2 * Math.PI * 9;
  return `<span class="ring" title="бот снимет оффер через ${dur(Math.max(0, left))}"><svg viewBox="0 0 22 22"><circle class="bg" cx="11" cy="11" r="9"/><circle class="fg" cx="11" cy="11" r="9" stroke-dasharray="${(C * frac).toFixed(1)} ${C.toFixed(1)}"/></svg>${left > 0 ? dur(left) : "снимается"}</span>`;
}
function meterRow(label, v, max, fmt = x => num(x, 0)) {
  const p = max ? Math.min(100, (v || 0) / max * 100) : 0;
  return `<div class="meter"><div class="t"><span>${label}</span><span><b>${fmt(v || 0)}</b> из ${max == null ? "—" : fmt(max)}</span></div>
    <div class="bar"><span class="${p >= 100 ? "full" : p >= 80 ? "hi" : ""}" style="width:${Math.max(p, .5)}%"></span></div></div>`;
}
const gauge = (v, max) => {
  const p = max ? Math.min(100, (v || 0) / max * 100) : 0;
  return `<div class="gauge" title="${num(p, 0)}%"><span class="${p >= 100 ? "full" : p >= 80 ? "hi" : ""}" style="width:${p}%"></span></div>`;
};

/* таблица: сортировка по клику, «показать ещё»; на узком экране строки складываются в карточки (подписи - data-l) */
function table(el, opts) {
  const {cols, rows, state, onRow, empty: emptyHtml, pageSize = 100} = opts;
  if (!el) return;
  if (!rows.length) { el.innerHTML = emptyHtml || empty("Нет записей"); return; }
  const col = cols.find(c => c.k === state.sort);
  const get = col ? (col.v || (r => r[col.k])) : null;
  const sorted = get ? [...rows].sort((a, b) => { const x = get(a), y = get(b); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (x > y ? 1 : x < y ? -1 : 0) * state.dir; }) : rows;
  const lim = state.limit || pageSize;
  el.innerHTML = `<div class="tbl"><table><thead><tr>${cols.map(c => `<th class="${c.r ? "r" : ""} ${state.sort === c.k ? "sort" : ""}" data-k="${c.k}" title="${esc(c.title || "Сортировать")}">${c.t}${state.sort === c.k ? (state.dir > 0 ? " ↑" : " ↓") : ""}</th>`).join("")}</tr></thead>
    <tbody>${sorted.slice(0, lim).map((r, i) => { const key = opts.key ? opts.key(r) : (r.id ?? r.offer_id ?? r.nft_id ?? r.slug); return `<tr class="${onRow ? "click" : ""}" data-i="${i}"${key != null ? ` data-key="${esc(key)}"` : ""} ${onRow ? 'tabindex="0"' : ""}>${cols.map(c => `<td class="${c.r ? "r" : ""} ${c.cls || ""}${c.t ? "" : " nol"}" data-l="${esc(stripTags(c.t))}">${c.h ? c.h(r) : esc(r[c.k] ?? "—")}</td>`).join("")}</tr>`; }).join("")}</tbody></table></div>
    <div class="pager"><span>${sorted.length > lim ? `Показано ${lim} из ${sorted.length}` : `Всего: ${sorted.length}`}</span>${sorted.length > lim ? `<button class="btn sm" data-more>Показать ещё</button>` : ""}</div>`;
  $$("th", el).forEach(th => th.onclick = () => { const k = th.dataset.k; state.dir = state.sort === k ? -state.dir : -1; state.sort = k; flip(el, () => table(el, opts)); });
  const more = $("[data-more]", el); if (more) more.onclick = () => { state.limit = lim + pageSize; flip(el, () => table(el, opts)); };
  if (onRow) $$("tbody tr", el).forEach(tr => {
    tr.onclick = e => { if (e.target.closest("a,button")) return; onRow(sorted[+tr.dataset.i]); };
    tr.onkeydown = e => { if (e.key === "Enter" && e.target === tr) { e.preventDefault(); onRow(sorted[+tr.dataset.i]); } };
  });
}
/* богатые строки (телефон): картинка, имя, справа деньги, под ними - мини-шкала */
function rrow(x, {i, attr = "i", right = "", rail = "", sub, title, backdrop, photo, slug} = {}) {
  const key = x.id ?? x.offer_id ?? x.slug;
  return `<div class="rrow${x.gone ? " gone" : ""}" data-${attr}="${i}"${key != null ? ` data-key="${esc(key)}"` : ""} role="button" tabindex="0">${thumb(slug ?? x.slug, backdrop ?? x.backdrop, photo ?? x.photo)}
    <div style="min-width:0"><div class="t">${title ?? giftName(x.collection, x.number)}</div><div class="s">${sub ?? esc(giftSub(x))}</div></div>
    <div class="r">${right}</div>${rail ? `<div class="mrail-w">${rail}</div>` : ""}</div>`;
}
function wireRows(root, attr, list, fn) {
  $$(`[data-${attr}]`, root).forEach(r => {
    const go = () => fn(list[+r.dataset[attr]]);
    r.onclick = e => { if (!e.target.closest("a,button")) go(); };
    r.onkeydown = e => { if ((e.key === "Enter" || e.key === " ") && e.target === r) { e.preventDefault(); go(); } };
  });
}

/* свёрнутый блок «Подробнее»: грузит данные только при первом открытии, помнит, что был открыт (автообновление) */
const MORE = {};
let MORE_WAIT = [];   // раскрытые блоки, которые ещё рисуются: перерисовка ждёт их, прежде чем вернуть прокрутку
function more(id, title, hint = "") {
  return `<details class="more" id="m-${id}" data-more-id="${id}" ${MORE[id] ? "open" : ""}><summary>${title}${hint ? ` <span class="dim"><i class="sep">· </i>${hint}</span>` : ""}</summary><div class="more-b"></div></details>`;
}
function wireMore(el, loaders) {
  $$("details[data-more-id]", el).forEach(d => {
    const id = d.dataset.moreId, fn = loaders[id], body = $(".more-b", d);
    let done = false;
    const go = () => {
      if (done || !fn) return; done = true; body.innerHTML = loading(160);
      const run = Promise.resolve().then(() => fn(body)).catch(e => { body.innerHTML = stateBox("error", "Не удалось загрузить", esc(e.message)); });
      MORE_WAIT.push(run);
    };
    let wasOpen = d.open;
    d.addEventListener("toggle", () => {
      MORE[id] = d.open;
      if (d.open) {
        go();
        if (MOTION && !wasOpen) body.animate({opacity:[.2,1],translate:["0 -6px","0 0"]}, {duration:270,easing:ease("ease-out")});
      }
      wasOpen = d.open;
    });
    if (d.open) go();
  });
}
function openMore(id) {
  const d = document.getElementById("m-" + id); if (!d) return;
  d.open = true; MORE[id] = true; d.scrollIntoView({behavior: MOTION ? "smooth" : "auto", block: "start"});
}

/* ============================== графики (Chart.js) ============================== */
const charts = new Map();
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function destroyCharts() { charts.forEach((c, k) => { if (!k.startsWith("dr-")) { c.destroy(); charts.delete(k); } }); }
function destroySheetCharts() { charts.forEach((c, k) => { if (k.startsWith("dr-")) { c.destroy(); charts.delete(k); } }); }
function baseOpts() {
  const grid = css("--line"), txt = css("--ink-3");
  if (window.Chart) { Chart.defaults.font.family = getComputedStyle(document.body).fontFamily; Chart.defaults.locale = "ru-RU"; }
  return {
    responsive: true, maintainAspectRatio: false, animation: false,
    interaction: {mode: "index", intersect: false},
    plugins: {legend: {display: false}, tooltip: {backgroundColor: css("--card"), borderColor: css("--line-2"), borderWidth: 1, titleColor: css("--ink"), bodyColor: css("--ink-2"), footerColor: css("--ink-3"), padding: 10, cornerRadius: 10, displayColors: false, titleFont: {weight: "600"}}},
    scales: {
      x: {grid: {display: false}, border: {color: grid}, ticks: {color: txt, maxRotation: 0, autoSkipPadding: 12, font: {size: 11}}},
      y: {grid: {color: grid}, border: {display: false}, ticks: {color: txt, font: {size: 11}}},
    },
  };
}
let ANIM_UNTIL = 0;
function mkChart(id, cfg) {
  const el = document.getElementById(id); if (!el || !window.Chart) return;
  // график «прорисовывается» при открытии страницы или листа; при автообновлении - мгновенно
  if (MOTION && (Date.now() < ANIM_UNTIL || id.startsWith("dr-")) && cfg.options) cfg.options.animation = {duration: 650, easing: "easeOutQuart"};
  if (charts.has(id)) charts.get(id).destroy();
  charts.set(id, new Chart(el, cfg));
}
const chartBox = (id, cls = "") => `<div class="chart ${cls}"><canvas id="${id}"></canvas></div>`;
/* в графиках значения уже переведены в валюту экрана (ccyVal); money() ждёт TON, поэтому переводим обратно */
const plainMoney = h => stripTags(String(h).replace('<span class="unit">', " ")).replace(/&lt;/g, "<");   // для подсказок и графиков: без тегов, «16,00 TON»
const tipMoney = v => plainMoney(money(v / (CCY === "USD" && rate() ? rate() : 1)));
const tonTip = c => tipMoney(c.parsed.y ?? c.parsed.x);
function tickDigits(ticks) { const s = ticks && ticks.length > 1 ? Math.abs(ticks[1].value - ticks[0].value) : 1; return s >= 1 ? 0 : s >= 0.1 ? 1 : s >= 0.01 ? 2 : 3; }
function withCcyAxis(o) {
  o.scales.y.ticks.maxTicksLimit = 6;
  o.scales.y.ticks.callback = (v, i, t) => {
    const top = Math.max(...t.map(x => Math.abs(x.value))), d = tickDigits(t);
    return (CCY === "USD" && rate() ? "$" : "") + nf(top >= 100 ? d : Math.max(2, d)).format(v);   // деньги до $100 - всегда с копейками
  };
  return o;
}
function barPnL(id, labels, values) {
  const o = baseOpts(); o.plugins.tooltip.callbacks = {label: c => tonTip(c)};
  mkChart(id, {type: "bar", data: {labels, datasets: [{data: values.map(v => ccyVal(v)), backgroundColor: values.map(v => v >= 0 ? css("--up") : css("--down")), borderRadius: 4, maxBarThickness: 28}]}, options: withCcyAxis(o)});
}
function lineChart(id, labels, values, {color = "--gold", fill = true} = {}) {
  const o = baseOpts(); o.plugins.tooltip.callbacks = {label: c => tonTip(c)};
  const c = css(color);
  mkChart(id, {type: "line", data: {labels, datasets: [{data: values.map(v => ccyVal(v)), borderColor: c, backgroundColor: c.startsWith("#") && c.length === 7 ? c + "22" : "transparent", fill, borderWidth: 2, pointRadius: values.length < 30 ? 3 : 0, pointHoverRadius: 4, pointBackgroundColor: c, tension: .25}]}, options: withCcyAxis(o)});
}
function hbar(id, labels, values, {money: isMoney = true, color} = {}) {
  const o = baseOpts(); o.indexAxis = "y"; o.scales.y.ticks.font = {size: 11}; o.scales.x.grid = {color: css("--line")};
  o.plugins.tooltip.callbacks = {label: c => isMoney ? tipMoney(c.raw) : String(c.raw)};
  mkChart(id, {type: "bar", data: {labels, datasets: [{data: values.map(v => isMoney ? ccyVal(v) : v), backgroundColor: values.map(v => color ? css(color) : v >= 0 ? css("--up") : css("--down")), borderRadius: 4, maxBarThickness: 18}]}, options: o});
}
function histo(id, labels, counts, color = "--gold", unit = "") {
  const o = baseOpts(); o.scales.y.ticks.precision = 0; o.plugins.tooltip.callbacks = {label: c => typeof unit === "function" ? unit(c.raw) : `${c.raw}${unit}`};
  mkChart(id, {type: "bar", data: {labels, datasets: [{data: counts, backgroundColor: css(color), borderRadius: 4, maxBarThickness: 36}]}, options: o});
}
function bucket(values, edges) {
  const labels = edges.slice(0, -1).map((e, i) => edges[i + 1] === Infinity ? `${e}+` : `${e}–${edges[i + 1]}`);
  const counts = labels.map(() => 0);
  for (const v of values) { const i = edges.findIndex((e, j) => v >= e && v < edges[j + 1]); if (i >= 0) counts[i]++; }
  return {labels, counts};
}
/* продажи -> график: медиана цены по интервалам времени + коридор (средняя половина продаж).
   Выбросы (в 3 раза дороже/дешевле медианы - обычно редкие фоны) в линию не идут, их число пишется под графиком. */
const quant = (a, f) => { const i = (a.length - 1) * f, lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); };
const SALE_STEPS = [900, 1800, 3600, 7200, 10800, 21600, 43200, 86400, 172800, 604800];
function salesSeries(sales, maxPoints = 36) {
  const S = sales.filter(s => s.price > 0 && s.ts).sort((a, b) => a.ts - b.ts);
  if (!S.length) return {pts: [], out: 0, step: 0};
  const med = quant(S.map(s => s.price).sort((a, b) => a - b), .5);
  const keep = S.filter(s => s.price <= med * 3 && s.price >= med / 3), out = S.length - keep.length;
  if (keep.length <= 24) return {pts: keep.map(s => ({x: s.ts, y: ccyVal(s.price), lo: ccyVal(s.price), hi: ccyVal(s.price), n: 1, s})), out, step: 0};
  const span = keep[keep.length - 1].ts - keep[0].ts, step = SALE_STEPS.find(b => b >= Math.max(span / maxPoints, span * 4 / keep.length)) || SALE_STEPS[SALE_STEPS.length - 1];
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
const salesTip = {
  title: c => { const r = c[0].raw; return r.n > 1 ? `${dt(r.k0)} – ${r.k1 - r.k0 < 86400 ? tm(r.k1) : dt(r.k1)}` : dt(r.x); },
  label: c => { const r = c.raw; return r.n > 1 ? [`медиана ${tipMoney(r.y)}`, `${cnt(r.n, "продажа", "продажи", "продаж")} · ${tipMoney(r.lo)} – ${tipMoney(r.hi)}`]
    : [`${tipMoney(r.y)}${r.s?.number ? " · #" + r.s.number : ""}`, [r.s?.backdrop, r.s?.symbol].filter(Boolean).join(" · ")].filter(Boolean); },
};
function salesNote(r) { return `${stepName(r.step)}${r.step ? ", полоса - где прошла средняя половина продаж" : ""}${r.out ? ` · без ${r.out} ${plural(r.out, "выброса", "выбросов", "выбросов")} (в 3 раза дороже или дешевле обычного)` : ""}`; }
const dateTicks = (mut, n = 6) => ({color: mut, maxTicksLimit: n, font: {size: 11}, callback: v => new Date(v * 1000).toLocaleDateString("ru-RU", {day: "2-digit", month: "2-digit"})});

/* Сведения берём из тех же подтверждённых записей, что и таблица сделок. */
function terminalPeriod(tr, period) {
  const end = STATIC && META?.now || nowS();
  const sold = (Array.isArray(tr?.trades) ? tr.trades : []).filter(t => t.mode === "real" && t.confirmed && t.sell_ts && +t.sell_ts <= end &&
    Number.isFinite(t.net_profit)).sort((a,b) => a.sell_ts - b.sell_ts);
  const start = period[2] ? end-period[2] : Math.min((sold[0]?.sell_ts ?? end)-3600, end-86400);
  const rows = sold.filter(t => t.sell_ts >= start);
  const invested = sum(rows.map(t => t.cost + (t.buy_fee || 0)));
  const pnl = Math.round(sum(rows.map(t => t.net_profit)) * 10000) / 10000;
  const wins = rows.filter(t => t.net_profit > 0).length;
  return {start, end, rows, recent:sold.slice(-5).reverse(), pnl, roi: invested > 0 && rows.every(t => t.cost > 0) ? pnl/invested*100 : null,
    wins, estimated: rows.filter(t => t.sale_estimated).length};
}

function terminalGraph(series) {
  const {start,end,rows,pnl} = series;
  if (!rows.length) return `<div class="gt-empty">${ic("trending")}<b>Нет закрытых сделок за период</b><span>Выберите другой период или дождитесь продажи.</span></div>`;
  const pts = [{time:start,value:0}];
  let total = 0;
  for (const t of rows) {
    total += Math.round(t.net_profit*10000);
    pts.push({time:t.sell_ts,value:total/10000,trade:t});
  }
  if (end > pts[pts.length-1].time) pts.push({time:end,value:pnl});
  const vals = pts.map(p => ccyVal(p.value));
  const min = vals.reduce((m,v)=>Math.min(m,v),0), max = vals.reduce((m,v)=>Math.max(m,v),0);
  const unit = Math.pow(10, Math.floor(Math.log10((max-min || 1)/4)));
  const step = ([1,1.25,1.5,2,2.5,3,4,5,6,8,10].find(a => a*unit >= (max-min || 1)/4) || 10)*unit;
  const low = Math.floor(min/step)*step, high = Math.max(Math.ceil(max/step)*step,low+step*4);
  const W = 960, H = 200, span = end-start || 1;
  const getY = v => (high-v)/(high-low)*H;
  const x = t => Math.max(0,Math.min(W, W*(t-start)/span));
  const xy = pts.map((p,i) => [x(p.time),getY(vals[i])]);
  const d = xy.map(([x,y],i) => (i ? "L" : "M")+x.toFixed(2)+" "+y.toFixed(2)).join("");
  const formatX = t => span <= 86400 ? tm(t) : new Date(t*1000).toLocaleDateString("ru-RU",{day:"numeric",month:"short"}).replace(/\.$/,"");
  const count = matchMedia("(max-width: 520px)").matches ? 3 : 6;
  const axis = Array.from({length:count},(_,i) => `<span>${esc(formatX(start+i*span/(count-1)))}</span>`).join("");
  const guides = Array.from({length:Math.round((high-low)/step)+1},(_,i) => {
    const v = high-step*i;
    const label = num(Math.abs(v)<step*.00001 ? 0 : v, step>=1 && Number.isInteger(step) ? 0 : Math.min(5,Math.max(1,1-Math.floor(Math.log10(step)))));
    return `<div class="plot-rule" style="top:${getY(v)/H*100}%"><span>${label}</span></div>`;
  }).join("");
  const y = getY(ccyVal(pnl));
  series.points = pts;
  series.xy = xy;
  return `<div class="gt-chart ${pnl < 0 ? 'is-loss' : ''}">
    <div class="gt-stage">
      <svg class="replay-future" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
        <path d="${d}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/>
      </svg>
    <div class="gt-plot" role="slider" aria-label="Накопленная прибыль. Используйте стрелки для просмотра сделок" aria-valuetext="${esc(plainMoney(money(pnl,{sign:true,d:4})))}" aria-valuemin="0"
          aria-valuemax="${pts.length-1}" aria-valuenow="${pts.length-1}" tabindex="0">
      ${guides}
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="gainShade" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="currentColor" stop-opacity=".12"/><stop offset="1" stop-color="currentColor" stop-opacity=".012"/>
        </linearGradient></defs>
        <path d="${d} L${W} ${H} H0Z" fill="url(#gainShade)"/>
        <path d="${d}" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="none" vector-effect="non-scaling-stroke"/>
      </svg>
      <span class="chart-last" style="top:${y/H*100}%"></span>
      <span class="chart-guide"><i></i><span class="replay-marker" aria-hidden="true"></span></span>
      <div class="gt-tooltip"></div>
    </div>${giftPins(series)}</div><div class="gt-axis">${axis}</div></div>`;
}

/* Выноски привязаны к реальным результатам отдельных продаж. */
function giftPins(series) {
  const {rows,xy} = series;
  const best = rows.reduce((a,t,i) => t.net_profit>rows[a].net_profit ? i:a,0);
  const worst = rows.reduce((a,t,i) => t.net_profit<rows[a].net_profit ? i:a,0);
  const marks = [best,worst].filter((i,n) => n ? rows[i].net_profit<0 : rows[i].net_profit>0);
  return marks.map(i=>{
    const t=rows[i], [x,y]=xy[i+1], down=t.net_profit<0;
    const label=(down?"Самый большой убыток":"Наибольшая прибыль")+" · "+t.collection+
      " #"+tradeNum(t)+" · "+plainMoney(money(t.net_profit,{sign:true}));
    const below = (down && y<122) || y<82;
    return `<button type="button" class="profit-pin${below?" below":""}${x>680 || (!below && x>260)?" flip":""}"
      style="left:${x/9.6}%;top:${y/2}%" data-sale="${i}" aria-label="${esc(label)}" title="${esc(label)}">
      <span class="pin-content">${thumb(t.slug,tradeBd(t),t.photo)}<span class="${pnlCls(t.net_profit)}">${money(t.net_profit,{sign:true})}</span></span>
    </button>`;
  }).join("");
}

function wireTerminalPlot(el,series,offers,fs) {
  const node=$(".gt-plot",el);
  if (!node || !series.points) { delete fs.replay; return; }
  const pts=series.points, xy=series.xy, n=series.rows.length;
  const panel=$(".gt-profit",el), guide=$(".chart-guide",node), tip=$(".gt-tooltip",node);
  const btn=$(".replay-start",panel), exit=$(".replay-exit",panel), speed=$(".replay-speed",panel);
  const details=$(".replay-sale",panel), total=$(".replay-total",panel), count=$(".replay-count",panel);
  const pins=$$(".profit-pin",panel);
  let i=pts.length-1, loop, touch=false;
  const trade = () => pts[i]?.trade;
  const open = t => { if (t) openTrade(t,offers); };
  pins.forEach(b => b.onclick=()=>open(series.rows[+b.dataset.sale]));
  // На маленьком графике не показываем вторую метку, если она перекрывает первую.
  if(pins.length===2) requestAnimationFrame(()=>{
    if(!node.isConnected) return;
    const [a,b]=pins.map(p=>$(".pin-content",p).getBoundingClientRect());
    if(a.right+6>b.left && b.right+6>a.left && a.bottom+6>b.top && b.bottom+6>a.top) pins[1].hidden=true;
  });
  const pointName = t => giftName(t.collection,tradeNum(t));
  const pricePair = t => `${money(t.cost)} ${ic("arrow")} ${t.sale_estimated?"≈ ":""}${money(t.sale_price)}`;
  const show = index => {
    i=Math.max(0,Math.min(pts.length-1,index));
    const r=node.getBoundingClientRect(), left=r.width*xy[i][0]/960, y=xy[i][1]/2, p=pts[i], t=trade();
    guide.style.left=xy[i][0]/9.6+"%";
    $("i",guide).style.top=y+"%";
    node.setAttribute("aria-valuenow",i);
    node.setAttribute("aria-valuetext",dt(p.time)+", "+plainMoney(money(p.value,{sign:true,d:4}))+(t?", "+t.collection+" #"+tradeNum(t):""));
    if(fs.replay){
      const state=fs.replay;
      state.id=t.id;
      state.time=t.sell_ts;
      panel.style.setProperty("--played",xy[i][0]/9.6+"%");
      const marker=$(".replay-marker",guide);
      marker.innerHTML=thumb(t.slug,tradeBd(t),t.photo);
      marker.style.top=y+"%";
      marker.classList.toggle("below",y<32);
      total.innerHTML=money(p.value,{sign:true});
      total.classList.toggle("down",p.value<0);
      count.textContent=i+" / "+n;
      details.innerHTML=`${thumb(t.slug,tradeBd(t),t.photo)}<span class="replay-info">
        <b>${pointName(t)}</b><small>${esc(dt(t.sell_ts))}</small></span>
        <span class="replay-prices">${pricePair(t)}</span>
        <b class="${pnlCls(t.net_profit)}">${t.sale_estimated?"≈ ":""}${money(t.net_profit,{sign:true})}</b>`;
      $(".replay-prev",panel).disabled=i<=1;
      $(".replay-next",panel).disabled=i>=n;
      return;
    }
    node.classList.add("scrub");
    tip.innerHTML=`<div class="tip-head"><span>${esc(dt(p.time))}</span><b>${money(p.value,{sign:true})}</b></div>
      ${t?`<div class="tip-gift">${thumb(t.slug,tradeBd(t),t.photo)}<div><b>${pointName(t)}</b>
        <small class="${pnlCls(t.net_profit)}">${t.sale_estimated?"≈ ":""}${money(t.net_profit,{sign:true})}</small></div></div>`:""}`;
    tip.style.left=Math.max(-28,Math.min(r.width-tip.offsetWidth+6,left-tip.offsetWidth/2))+"px";
    tip.style.top=y<44 ? "49%" : "-5px";
  };
  const controls = () => {
    const s=fs.replay, playing=s?.playing;
    panel.classList.toggle("reviewing",!!s);
    btn.innerHTML=ic(playing?"pause":"play")+"<span>"+(playing?"Пауза":s && i<n?"Дальше":"Повтор")+"</span>";
    btn.setAttribute("aria-label",playing?"Пауза":s && i<n?"Продолжить повтор":"Повтор продаж");
    btn.title=playing?"Приостановить повтор":"Показать продажи по порядку";
    speed.textContent=(s?.rate||1)+"×";
    $(".gt-title h2",panel).textContent=s ? "Прибыль по ходу продаж" : "Чистая прибыль";
  };
  const stop = () => {
    clearTimeout(loop);
    if(fs.replay) fs.replay.playing=false;
    controls();
  };
  const finish = () => {
    clearTimeout(loop);
    delete fs.replay;
    controls();
    node.classList.remove("scrub");
    i=pts.length-1;
    node.setAttribute("aria-valuenow",i);
    node.setAttribute("aria-valuetext",plainMoney(money(series.pnl,{sign:true,d:4})));
  };
  const step = k => {
    if(!fs.replay) return;
    const previous=i;
    show(Math.min(n,Math.max(1,k)));
    if (MOTION && i!==previous && fs.replay.playing) {
      for (const e of [$(".thumb",details),total]) e?.animate(
        {opacity:[.55,1],translate:["0 4px","0 0"]},{duration:160,easing:ease("ease-out")});
    }
    if(i===n) stop();
  };
  const advance = () => {
    clearTimeout(loop);
    const s=fs.replay;
    if(!s?.playing) return;
    loop=setTimeout(()=>{
      if(!node.isConnected || fs.replay!==s || !s.playing) return;
      if(document.hidden || sheetOpen()) {stop();return;}
      step(i+1);
      advance();
    },1350/s.rate);
  };
  btn.onclick=()=>{
    if(fs.replay?.playing) {stop();return;}
    node.classList.remove("scrub");
    const start=fs.replay && i<n ? i : 1;
    fs.replay={playing:true,rate:fs.replay?.rate||1};
    controls(); step(start); advance();
  };
  exit.onclick=()=>{finish();btn.focus();};
  speed.onclick=()=>{const s=fs.replay;if(s){s.rate=s.rate===4?1:s.rate*2;controls();advance();}};
  details.onclick=()=>{stop();open(trade());};
  $(".replay-prev",panel).onclick=()=>{stop();step(i-1);};
  $(".replay-next",panel).onclick=()=>{stop();step(i+1);};
  const nearest = e => {
    const b=node.getBoundingClientRect(), v=(e.clientX-b.left)/b.width*960;
    let l=0,h=xy.length-1;
    while(l<h){const mid=(l+h)>>1;if(xy[mid][0]<v) l=mid+1; else h=mid;}
    return l>0 && v-xy[l-1][0]<xy[l][0]-v?l-1:l;
  };
  node.onpointermove=e=>{
    touch=e.pointerType==="touch";
    if(!fs.replay) show(nearest(e));
    else if(e.buttons===1){stop();step(nearest(e));}
  };
  node.onpointerdown=e=>{
    touch=e.pointerType==="touch";
    if(fs.replay){stop();step(nearest(e));}
    else show(nearest(e));
  };
  node.onclick=e=>{
    if(!fs.replay && !touch && e.detail>0) open(trade());
  };
  node.onfocus=()=>{if(!fs.replay)show(i);};
  node.onblur=node.onpointerleave=()=>node.classList.remove("scrub");
  node.onkeydown=e=>{
    const v={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:pts.length-1}[e.key];
    if(v!=null){e.preventDefault();if(fs.replay){stop();step(v);}else show(v);}
    if(e.key==="Enter" && trade()){e.preventDefault();if(fs.replay)stop();open(trade());}
    if(e.key==="Escape"){finish();node.blur();}
  };
  if(fs.replay){
    const s=fs.replay;
    const at=pts.findIndex(p=>p.trade && (s.id!=null ? p.trade.id===s.id : p.time===s.time));
    if(at<1){finish();return;}
    i=at;controls();step(at);advance();
  }
}

/* Сценарий изменения цен для тех же открытых позиций, что в «Портфеле».
   est_net уже учитывает правила конкретной площадки. На нулевом сдвиге
   используем unrealized как есть, включая серверное округление. */
function stressPositions(trades) {
  const held=trades.filter(t=>t.mode==="real" && isHeld(t));
  const rows=[], skipped=[];
  for(const t of held) {
    if(![t.est_value,t.est_net,t.unrealized].every(Number.isFinite) || t.est_value<=0 || t.est_net<=0) {
      skipped.push(t);
      continue;
    }
    const zero=-100*t.unrealized/t.est_net;
    rows.push({t,zero,exit:t.est_value*(1+zero/100)});
  }
  rows.sort((a,b)=>b.zero-a.zero);
  const net=sum(rows.map(x=>x.t.est_net)), gain=sum(rows.map(x=>x.t.unrealized));
  return {rows,skipped,net,gain,zero:net>0 ? -100*gain/net : null};
}

function stressButton(portfolio=false) {
  return `<button type="button" class="stress-btn" id="stress-open" aria-haspopup="dialog">
    ${ic("stress")}Стресс-тест${portfolio?"":ic("arrow")}</button>`;
}

function wireStress(el,trades) {
  const btn=$("#stress-open",el);
  if(btn) btn.onclick=()=>openStress(trades);
}

function openStress(trades) {
  ++SHEET_SEQ;
  setDeep("stress","portfolio");
  const heading=`<div class="sh-head">
    <div style="flex:1"><h2>Стресс-тест</h2><div class="sub2">Открытые позиции · ${CCY}</div></div>
    <button class="icon-btn" data-close aria-label="Закрыть">${ic("close")}</button></div>`;
  if(!Array.isArray(trades)) {
    openSheet(heading+stateBox("error","Не удалось загрузить позиции"));
    return;
  }
  const {rows,skipped,net,gain,zero}=stressPositions(trades);
  const count=rows.length;
  if(!count) {
    openSheet(heading+empty(skipped.length?"Нет оценки для открытых позиций":"Открытых позиций нет",
      skipped.length?"Для расчёта нужны цена продажи и выручка после комиссии.":"Здесь появится расчёт для подарков в портфеле."));
    return;
  }
  const money4=v=>Math.round(v*10000)/10000;
  const presets=[-30,-20,-10,0,10];
  // Все точки безубыточности должны помещаться на одной шкале, даже при большой уценке.
  const low=Math.min(-50,Math.floor(rows[count-1].zero)), high=Math.max(30,Math.ceil(rows[0].zero));
  const at=v=>(v-low)/(high-low)*100;
  const estimated=rows.filter(x=>!(x.t.list_price>0)).length;
  const pending=rows.filter(x=>x.t.sale_pending).length;
  const missingCost=skipped.every(t=>Number.isFinite(t.cost) && Number.isFinite(t.buy_fee)) ?
    money(sum(skipped.map(t=>t.cost+t.buy_fee))) : "";
  const parts=rows.map(({t,exit,zero})=>`<div class="stress-row">
    ${thumb(t.slug,tradeBd(t),t.photo)}
    <div class="stress-name"><b>${giftName(t.collection,tradeNum(t))}</b>
      <button type="button" class="stress-target"
        aria-label="Безубыточность ${esc(t.collection)} #${esc(tradeNum(t))} при изменении цен на ${pct(zero,2)}"
        title="Проверить при ${pct(zero,2)}"><small>Безубыток ${money(exit,{d:4})}</small></button></div>
    <div class="stress-prices"><b></b><small></small></div>
    <div class="stress-rail" aria-hidden="true"><i style="left:${Math.min(100,Math.max(0,at(zero)))}%"></i></div>
  </div>`).join("");
  openSheet(heading+`<div class="sh-b stress">
    <section class="stress-summary">
      <div class="stress-label"><span>Результат после комиссий</span><span id="stress-count"></span></div>
      <output for="stress-shift" id="stress-gain" aria-live="off"></output>
      <div class="stress-label"><span>Выручка по сценарию</span><b id="stress-net"></b></div>
    </section>
    <section class="stress-scenario">
      <div class="stress-label"><label for="stress-shift">Изменение всех цен</label><b id="stress-value"></b></div>
      <div class="stress-slider" style="--zero-frac:${at(zero)/100}">
        <input id="stress-shift" type="range" min="${low}" max="${high}" value="0" step="0.1">
      </div>
      <div class="stress-presets">
        ${presets.map(n=>`<button type="button" data-shift="${n}">${n?pct(n,0):"Сейчас"}</button>`).join("")}
      </div>
      <button type="button" class="stress-zero">Безубыток портфеля <b>${pct(zero,2)}</b> ${ic("arrow")}</button>
    </section>
    <div class="stress-label"><b>Подарки по риску убытка</b><span>Прибыль и цена</span></div>
    <div class="stress-list">${parts}</div>
    <div class="stress-note">Нажмите на подарок, чтобы проверить весь портфель при его цене безубыточности. Она отмечена риской на шкале.
      <div>Расчёт предполагает продажу всех учтённых подарков по изменённым ценам с текущими комиссиями. Заявки не создаются.</div>
      ${estimated?`<div>Расчётная цена вместо цены выставления у ${estimated} из ${count}.</div>`:""}
      ${pending?`<div>Ожидают подтверждения продажи — ${pending}.</div>`:""}
      ${skipped.length?`<div>Без оценки и вне расчёта — ${skipped.length}${missingCost?`, вложено ${missingCost}`:""}.</div>`:""}</div>
  </div>`);
  const root=$(".stress",$("#sheet")), slider=$("#stress-shift",root);
  const buttons=$$("[data-shift]",root), zeroButton=$(".stress-zero",root);
  const items=$$(".stress-row",root), targets=$$(".stress-target",root);
  const update=(shift,instant=false)=>{
    root.classList.toggle("dragging",instant);
    root.style.setProperty("--scenario",at(shift)+"%");
    slider.value=shift;
    const threshold=shift===zero || rows.some(r=>r.zero===shift);
    const result=money4(gain+net*shift/100);
    const label=$("#stress-gain",root);
    if(MOTION && !instant) label.animate({opacity:[.55,1],translate:["0 5px","0 0"]},{duration:210,easing:ease("ease-out")});
    label.className=pnlCls(result);
    label.innerHTML=money(result,{sign:true});
    $("#stress-value",root).textContent=pct(shift,threshold?2:1);
    $("#stress-net",root).innerHTML=money(net*(1+shift/100));
    buttons.forEach(b=>b.setAttribute("aria-pressed",Number(b.dataset.shift)===shift));
    zeroButton.setAttribute("aria-pressed",shift===zero);
    let loss=0;
    rows.forEach(({t},i)=>{
      const pnl=money4(t.unrealized+t.est_net*shift/100);
      if(pnl<0) loss++;
      const item=items[i], prices=$(".stress-prices",item);
      targets[i].setAttribute("aria-pressed",shift===rows[i].zero);
      item.classList.toggle("loss",pnl<0);
      $("b",prices).className=pnlCls(pnl);
      $("b",prices).innerHTML=money(pnl,{sign:true});
      $("small",prices).innerHTML=(t.list_price>0?"":"≈ ")+money(t.est_value*(1+shift/100),{d:4});
    });
    $("#stress-count",root).textContent=`В убытке ${loss} из ${count}`;
    slider.setAttribute("aria-valuetext",`${pct(shift,2)}, результат ${plainMoney(label.innerHTML)}, в убытке ${loss} из ${count}`);
  };
  slider.oninput=()=>update(+slider.value,true);
  buttons.forEach(b=>b.onclick=()=>update(+b.dataset.shift));
  zeroButton.onclick=()=>update(zero);
  targets.forEach((b,i)=>b.onclick=e=>{
    update(rows[i].zero);
    if ($("#sheet").scrollTop>16) {
      if (!e.detail) slider.focus({preventScroll:true});
      $("#sheet").scrollTo({top:0,behavior:MOTION?"smooth":"auto"});
    }
  });
  update(0,true);
}


function capitalPanel(st) {
  const cap = st.capital?.pool || {}, lim = st.limits || {}, today=st.today || {};
  const ceiling = cap.limit, used = cap.total, positions = cap.positions, offers = cap.offers;
  const known = Number.isFinite(ceiling) && Number.isFinite(used) && ceiling > 0;
  const share = known ? used/ceiling*100 : null;
  const unknown = cap.unknown ?? 0;
  const segments = known && [positions,offers,unknown].every(Number.isFinite)
    ? [positions,offers,Math.max(0,ceiling-used),unknown] : [];
  const scale = Math.max(ceiling||0,used||0,1e-8);
  let at=0;
  const arcs = segments.map((v,i)=>{
    const start = at, part = v/scale*100;
    at+=part;
    if(!v) return "";
    const gap = part<100 ? Math.min(1.25,part/3) : 0;
    return `<circle cx="64" cy="64" r="54" pathLength="100" stroke="var(--ring-${i})" stroke-dasharray="${part-gap} ${100-part+gap}" stroke-dashoffset="-${start+gap/2}"/>`;
  }).join("");
  const bar = (label,n,max,amount=false) => {
    const valid = Number.isFinite(n) && Number.isFinite(max);
    const ratio = valid && max>0 ? Math.min(100,n/max*100) : 0, full=valid && n>=max;
    const render = v => amount ? money(v,{d:Number.isInteger(v)?0:2}) : num(v,0);
    return `<div class="gt-meter ${full?"full":""}"><div><span>${label}</span><strong>${render(n)} <em>/ ${render(max)}</em></strong></div>
        ${valid ? `<div class="gt-track"><i style="width:${ratio}%"></i></div>` : ""}</div>`;
  };
  const legend = [["В позициях",positions],["В офферах",offers],["Остаток",known ? Math.max(0,ceiling-used):ceiling===0 ? 0:null]];
  if (unknown) legend.push(["Прочее",unknown]);
  return `<section class="gt-panel gt-cap">
    <div class="gt-title"><h2><a href="#/portfolio">Капитал</a></h2>${stressButton()}</div>
    <div class="gt-allocation">
      <div class="gt-ring" aria-label="Занято ${pct(share,1,false)} лимита">
        <svg viewBox="0 0 128 128" fill="none" stroke-width="10" aria-hidden="true"><circle cx="64" cy="64" r="54" stroke="var(--line)"/>${arcs}</svg>
        <div><b>${ceiling === 0 ? "0" : share == null ? "—":pct(share,0,false)}</b><span>${ceiling === 0 ? "лимит" : "занято"}</span></div>
      </div>
      <div class="gt-keys">${legend.map(([l,v],i)=>`<div><i style="background:var(--ring-${i})"></i><span>${l}</span><b>${money(v)}</b></div>`).join("")}
        <div class="gt-base"><span>Лимит капитала</span><b>${money(ceiling,{d:Number.isInteger(ceiling)?0:2})}</b></div></div>
    </div>
    <div class="gt-limits">
      <div class="gt-title"><h3>Лимиты за 24 ч</h3><a href="#/settings" aria-label="Настройки лимитов">${ic("settings")}</a></div>
      ${bar("Покупки",today.buys,lim.max_buys_day)}
      ${bar("Расходы",today.spent,lim.max_spend_day,true)}
    </div>
  </section>`;
}

/* ============================== состояние бота: фраза, чипы, метры ============================== */
const S = {};   // состояние фильтров по страницам (живёт до перезагрузки)
const fstate = (p, d) => S[p] || (S[p] = d);
const MODE = {live: ["Реальные покупки", "gold"], "dry-run": ["Пробный режим", ""], paused: ["Пауза", "gold"]};
const modeTag = m => { if (META?.demo) return "Демо"; const [t, c] = MODE[m] || MODE["dry-run"]; return `<span class="tag ${c}">${t}</span>`; };
const buyMin = () => META?.status?.limits?.min_profit_pct ?? 12;
/* лот в «прожектор»: выгода не ниже порога покупки бота или класс A/B */
/* бот сам его не купит: цена вне диапазона / дороже лимита на лот. Показываем честно, покупка только вручную */
const overLimit = x => { const L = META?.status?.limits || {}, r = L.price_range || [], p = x?.price;
  if (p == null) return "";
  if (L.max_buy != null && p > L.max_buy) return `дороже лимита бота ${num(L.max_buy, 0)} TON за лот`;
  if (r.length === 2 && (p < r[0] || p > r[1])) return `вне диапазона цен бота ${num(r[0], 0)}–${num(r[1], 0)} TON`;
  return ""; };
const offerRows = off => (off ? (off.live ? off.active : off.preview) : null) || [];

/* ============================== офферы бота ============================== */
/* стакан (широкий экран): наш оффер / справедливая / цена лота / время до снятия. Цена лота нейтральная: зелёный/красный - только деньги. */
function offersBlock(off, {head = true} = {}) {
  if (!off) return empty("Офферов пока нет", "Данные об активных офферах пока не получены");
  const s = off.settings || {}, rows = offerRows(off), ttl = (s.ttl_hours || 2) * 3600;
  const fee = META?.status?.fees?.portals_sell ?? 0.02;
  const frozen = sum(rows.map(o => o.amount ?? o.price));
  if (!off.on) return (head ? secHead("бот их сейчас не ставит", "Офферы бота") : "") + `<div class="card">${empty("Офферы выключены", 'Включить можно в Telegram командой <span class="mono">/set OFFERS 1</span>')}</div>`;
  const top = head ? secHead(`${off.live ? "ставит по-настоящему" : "пробно, без заявок"} · на ${num(s.discount_pct, 0)}% ниже справедливой цены · снимает через ${num(s.ttl_hours, 0)} ч`,
    "Офферы бота", `${num(rows.length, 0)}${s.max_active ? " из " + num(s.max_active, 0) : ""}`,
    rows.length ? `заморожено <b>${money(frozen)}</b>${s.max_frozen ? " из " + money(s.max_frozen) : ""}` : "") : "";
  const err = off.error ? banner("bad", "Офферы: " + esc(off.error)) : "";
  if (!rows.length) return top + err + `<div class="card">${empty(off.live ? "Активных офферов нет" : "Подходящих лотов сейчас нет", off.live ? `Бот ставит их раз в ${cnt(s.every_min || 10, "минуту", "минуты", "минут")}, если хватает баланса и лимитов` : "")}</div>`;
  const left = o => o.ts ? o.ts + ttl - nowS() : null;
  const ifAcc = o => o.fair != null ? o.fair * (1 - fee) - (o.amount ?? o.price) : null;
  const book = `<div class="card book-c"><div class="tbl book"><table><thead><tr><th>Лот</th><th class="r" title="сколько бот предлагает продавцу">Наш оффер</th><th class="r" title="медиана реальных продаж модели">Справедливая</th><th class="r" title="за сколько лот выставлен">Цена лота</th><th class="r">Ниже рынка</th><th class="r" title="справедливая минус комиссия продажи минус наш оффер">Если примут</th><th class="r">До снятия</th></tr></thead><tbody>
    ${rows.map((o, i) => { const gap = o.lot_price ? (o.lot_price - (o.amount ?? o.price)) / o.lot_price * 100 : 0, p = ifAcc(o);
      return `<tr class="click" data-of="${i}" tabindex="0"><td data-l="Лот">${giftCell(o.slug, giftTitle(o), giftSub(o), o.backdrop)}</td>
        <td class="r bid depth" data-l="Наш оффер"><i style="width:${Math.min(100, gap / 15 * 100).toFixed(0)}%"></i><span>${money(o.amount ?? o.price)}</span></td>
        <td class="r" data-l="Справедливая">${money(o.fair)}</td><td class="r" data-l="Цена лота">${money(o.lot_price)}</td>
        <td class="r" data-l="Ниже рынка">${o.fair ? pct(((o.amount ?? o.price) / o.fair - 1) * 100, 1) : "—"}</td>
        <td class="r ${pnlCls(p)}" data-l="Если примут">${money(p, {sign: true})}</td>
        <td class="r" data-l="До снятия">${o.ts ? ring(left(o), ttl) : "+" + num(o.pct, 0) + "%"}</td></tr>`; }).join("")}
    </tbody></table></div></div>`;
  const pieces = `<div class="pieces">${rows.map((o, i) => `<div class="piece" data-of="${i}" role="button" tabindex="0">
      ${art(o.slug, o.backdrop, {inner: o.ts ? ring(left(o), ttl) : `<span class="badge tl">+${num(o.pct, 0)}%</span>`})}
      <div><div class="nm">${giftName(o.collection, o.number)}</div><div class="md">${esc(giftSub(o))}</div>
      <div class="row"><b>${money(o.amount ?? o.price)}</b><span>${o.fair ? pct(((o.amount ?? o.price) / o.fair - 1) * 100, 0) + " к рынку" : ""}</span></div>
      <div class="foot">лот ${money(o.lot_price)} · рынок ${money(o.fair)}</div></div></div>`).join("")}</div>`;
  return top + err + `<div class="wide-only">${book}</div><div class="narrow-only">${pieces}</div>`;
}
function wireOffers(root, off) { wireRows(root, "of", offerRows(off), o => openOffer(o, off.settings || {})); }

/* ============================== Обзор ============================== */
const PERIODS = [["today", "День", 86400, "сегодня"], ["week", "Неделя", 7 * 86400, "за 7 дней"], ["month", "Месяц", 30 * 86400, "за 30 дней"], ["all", "Всё время", 0, "за всё время"]];
const FSTEPS = [["seen", "в ленте"], ["checked", "проверено"], ["candidate", "кандидаты"], ["signal", "сигналы"], ["bought", "куплено"]];
const DROPN = {prefilter: "предфильтр", no_fair: "нет справедливой цены", history: "история продаж", risk: "риск", class_c: "класс C", refused: "отказ автопокупки", buy_failed: "покупка не прошла"};
function miniFunnel(F, w) {
  const f = F?.[w];
  if (!f) return `<div class="sub2">Воронки пока нет: бот присылает её раз в 5 минут.</div>`;
  const s = f.stages || {}, top = s.seen || 0;
  const drops = Object.keys(DROPN).filter(k => s[k]).map(k => `<b>−${num(s[k], 0)}</b> ${DROPN[k]}`).join(" · ");
  const why = Object.values(f.reasons || {}).flat().sort((a, b) => b[1] - a[1])[0];
  return `<div class="minifun">${FSTEPS.map(([k, t]) => { const n = s[k] || 0, wd = top && n ? Math.max(4, Math.log10(n + 1) / Math.log10(top + 1) * 100) : 0;
      return `<div class="${n ? "" : "z"}"><b class="num">${num(n, 0)}</b><span>${t}</span><i style="width:${wd}%"></i></div>`; }).join("")}</div>
    ${drops ? `<div class="sub2" style="margin-top:10px">Отсеяно: ${drops}</div>` : ""}${why ? `<div class="sub2">Чаще всего: ${esc(why[0])} × ${why[1]}</div>` : ""}`;
}
function terminalStatus(st) {
  const running = SYS?.bot?.running, mode = META?.account?.bot_mode;
  const limits = st.limits || {}, cap = st.capital?.pool || {};
  const reached = (v, max) => Number.isFinite(v) && Number.isFinite(max) && v >= max;
  let tone = "ok", text = "Бот работает", note = "";
  if (NET_BAD || !META) { tone = "bad"; text = "Нет связи"; }
  else if (STATIC) { tone = ""; text = "Снимок " + dt(META.now); }
  else if (running == null) { tone = ""; text = "Статус неизвестен"; }
  else if (!running) { tone = "bad"; text = "Бот остановлен"; }
  else if (mode === "paused" || st.paused) { tone = "warn"; text = "Бот на паузе"; }
  else if (mode === "dry-run") note = "Пробный режим";
  else if ((st.autobuy ?? META.account?.autobuy) === false && !META.account?.autobuy_mrkt) note = "Автопокупка выключена";
  else if (reached(st.today?.buys,limits.max_buys_day)) note = "Лимит покупок исчерпан";
  else if (reached(st.today?.spent,limits.max_spend_day)) note = "Лимит расходов исчерпан";
  else if (reached(cap.total,cap.limit)) note = "Капитал занят";
  const enabled = mode === "live" && (st.autobuy ?? META?.account?.autobuy);
  const auto = tone === "ok" && !note && enabled && !META?.demo;
  return `<span class="gt-state ${tone}"><i></i>${esc(text)}</span>${auto ? `<a class="gt-state" href="#/settings">Автопокупка включена</a>` : ""}${note ? `<a class="gt-state warn" href="#/settings">${esc(note)}</a>` : ""}`;
}

function terminalProfit(series, per, available) {
  const {pnl,rows,roi,estimated,wins} = series, n = rows.length;
  const manual = rows.filter(t => t.source === "manual");
  const bySource = (name, deals) => {
    const net = Math.round(sum(deals.map(t=>t.net_profit))*10000)/10000;
    return `<span>${name} <b class="${pnlCls(net)}">${deals.some(t=>t.sale_estimated)?"≈ ":""}${money(net,{sign:true})}</b></span>`;
  };
  const tabs = [["today","24 ч"],["week","7 дн"],["month","30 дн"],["all","Всё время"]];
  return `<section class="gt-panel gt-profit">
    <div class="gt-title"><h2>Чистая прибыль</h2>${seg("d-per",tabs,per[0])}</div>
    ${available ? `<div class="gt-result">
      <strong class="${pnl<0?"down":""}">${money(pnl,{sign:true})}</strong>
      ${roi == null ? "" : `<span class="gt-roi ${pnlCls(roi)}" title="Чистая прибыль к затратам на проданные подарки">ROI ${pct(roi)}</span>`}
      ${n ? `<strong class="replay-total"></strong><div class="gt-controls">
        <button type="button" class="replay-speed" aria-label="Скорость повтора" title="Скорость повтора">1×</button>
        <button type="button" class="replay-start" aria-label="Повтор продаж" title="Показать продажи по порядку">${ic("play")}<span>Повтор</span></button>
        <button type="button" class="replay-exit" aria-label="Завершить повтор" title="Завершить повтор">${ic("close")}</button>
      </div>` : ""}
    </div>
    ${manual.length ? `<div class="gt-sources">${bySource("Бот",rows.filter(t=>t.source!=="manual"))}${bySource("Вручную",manual)}</div>` : ""}
    ${estimated ? `<div class="gt-warning">Продаж с расчётной выручкой — ${estimated}. Прибыль требует сверки.</div>` : ""}
    ${terminalGraph(series)}
    ${n ? `<div class="replay-panel">
      <button class="replay-sale" type="button" title="Открыть сделку"></button>
      <div class="replay-nav">
        <button type="button" class="replay-prev" aria-label="Предыдущая продажа">${ic("arrow")}</button>
        <span class="replay-count"></span>
        <button type="button" class="replay-next" aria-label="Следующая продажа">${ic("arrow")}</button>
      </div>
    </div>` : ""}
    <div class="gt-stats">
      <div><span>Продаж</span><b>${num(n,0)}</b></div>
      <div><span>Прибыльных</span><b>${n ? pct(wins/n*100,1,false) : "—"}</b></div>
      <div><span>В среднем</span><b class="${pnlCls(pnl)}">${n ? money(pnl/n,{sign:true}) : "—"}</b></div>
    </div>` : stateBox("error","Нет данных о прибыли","Не удалось загрузить сделки")}
  </section>`;
}

function terminalGift(t, title, sub, backdrop) {
  return `<div class="gt-item">${thumb(t.slug,backdrop,t.photo)}<div><b>${title}</b><small>${sub}</small></div></div>`;
}
function terminalSales(sold, tr) {
  return `<section class="gt-panel gt-list">
    <div class="gt-title"><h2>Продажи</h2><a href="#/trades" class="gt-link">Все сделки ${ic("arrow")}</a></div>
    ${sold.length ? `<div class="gt-sale gt-cols"><span>Подарок</span><span>Покупка</span><span>Продажа</span><span>Прибыль</span><span>ROI</span></div>
    ${sold.map((t,i) => `<div class="gt-sale gt-line" data-slot="sale-${esc(t.id??t.slug)}" style="--row:${i}" tabindex="0" role="button" data-sd="${i}">
      ${terminalGift(t,giftName(t.collection,(t.slug||"").split("-")[1]),esc([t.model,dt(t.sell_ts)].filter(Boolean).join(" · ")),tradeBd(t))}
      <span>${money(t.cost)}</span><span>${t.sale_estimated?"≈ ":""}${money(t.sale_price)}</span>
      <strong class="${pnlCls(t.net_profit)}">${t.sale_estimated?"≈ ":""}${money(t.net_profit,{sign:true})}</strong>
      <span class="${pnlCls(t.roi)}">${pct(t.roi)}</span>
    </div>`).join("")}` : tr ? empty("Продаж пока нет") : stateBox("error","Не удалось загрузить продажи")}
  </section>`;
}
function terminalLots(deals, lv) {
  return `<section class="gt-panel gt-list">
    <div class="gt-title"><h2>Рынок</h2><a href="#/live" class="gt-link">Все лоты ${ic("arrow")}</a></div>
    ${deals.length ? `<div class="gt-lot gt-cols"><span>Подарок</span><span>Цена</span><span>Выгода</span></div>
    ${deals.slice(0,5).map((t,i) => `<div class="gt-lot gt-line" data-slot="lot-${esc(t.id??t.slug)}" style="--row:${i}" tabindex="0" role="button" data-dl="${i}">
      ${terminalGift(t,giftName(t.collection,t.number),esc(t.model || marketName(t.market)),t.backdrop)}
      <span>${money(t.price)}</span>
      <strong class="${pnlCls(t.pct)}" title="Оценка прибыли ${esc(plainMoney(money(t.profit,{sign:true})))}">${pct(t.pct)}</strong>
    </div>`).join("")}` : lv ? empty("Выгодных лотов пока нет","Здесь появятся лоты дешевле недавних продаж") : stateBox("error","Не удалось загрузить лоты")}
  </section>`;
}

async function pageDashboard(el) {
  const [o, lv, tr] = await Promise.all([api("overview"),api("live").catch(()=>null),api("trades").catch(()=>null)]);
  const fs = fstate("dash",{per:"month",fw:"24h"});
  const k = o.kpi || {}, st = META?.status || {}, L = st.limits || {};
  const deals = (lv?.deals || []).filter(x=>!x.gone).sort((a,b)=>b.pct-a.pct);
  const per = PERIODS.find(p=>p[0]===fs.per) || PERIODS[2];
  const series = terminalPeriod(tr,per), sold = series.recent;
  const positions = (tr?.trades || []).filter(t=>t.mode==="real" && isHeld(t));
  el.innerHTML = `
    <div class="gt-head">
      <div><h1 class="visually-hidden">Обзор</h1>${terminalStatus(st)}</div>
      <div class="gt-balance" aria-label="Баланс Portals" title="${esc(st.balance?.error || (st.balance?.ts ? "Проверен " + ago(st.balance.ts) : ""))}">${ic("wallet")} Portals <b>${money(st.balance?.portals)}</b></div>
    </div>
    <div class="gt-layout">
      ${terminalProfit(series,per,Array.isArray(tr?.trades))}
      ${capitalPanel(st)}
      ${terminalSales(sold,tr)}
      ${terminalLots(deals,lv)}
    </div>
    <div class="gt-layout gt-below">
      <section class="gt-panel gt-work">
        <div class="gt-title"><h2>Отбор лотов</h2>${seg("d-fw",[["1h","Час"],["24h","Сутки"]],fs.fw)}</div>
        <div id="d-fun">${miniFunnel(st.funnel,fs.fw)}</div>
        <div class="sub2">Порог покупки ${pct(buyMin(),0,false)} · Сигнал от ${pct(L.signal_min_pct,0,false)} · <a class="ln" href="#/settings">Правила</a></div>
      </section>
      <section class="gt-panel gt-work">
        <div class="gt-title"><h2>Открытые позиции</h2><a href="#/portfolio" class="gt-link">Портфель ${ic("arrow")}</a></div>
        <div class="gt-hold"><span>Вложено · ${num(k.inventory,0)} шт.</span><b>${money(k.invested_open)}</b></div>
        <div class="gt-hold"><span>Ожидаемая прибыль</span><b class="${pnlCls(k.unrealized)}">${k.inventory ? money(k.unrealized,{sign:true}) : "—"}</b></div>
        ${positions.slice(0,3).map((t,i)=>`<div class="gt-line gt-owned" data-owned="${i}" data-slot="held-${esc(t.id)}" style="--row:${i}" role="button" tabindex="0">
          ${terminalGift(t,giftName(t.collection,tradeNum(t)),esc([t.model,marketName(t.market)].filter(Boolean).join(" · ")),tradeBd(t))}
          <div><b>${money(t.cost)}</b><small>${t.list_price>0?`Выставлен за ${money(t.list_price)}`:"В портфеле"}</small></div>
        </div>`).join("")}
        ${positions.length>3 ? `<a class="gt-link" href="#/portfolio">Все подарки · ${positions.length} ${ic("arrow")}</a>` : ""}
        <div class="sub2">Средняя скидка при покупке · ${pct(k.avg_discount,1,false)}</div>
      </section>
    </div>
    ${manualMrktBlock(tr?.manual_mrkt,true)}
    ${offerRows(st.offers).length ? `<section class="sec" id="d-off">${offersBlock(st.offers)}</section>` : ""}`;
  wireTerminalPlot(el,series,tr?.offers,fs);
  wireStress(el,tr?.trades);
  wireSeg(el, "d-per", v => { delete fs.replay; fs.per = v; render({quiet: true, why: "user"}); });
  wireSeg(el, "d-fw", v => { fs.fw = v; const body=$("#d-fun", el); body.innerHTML = miniFunnel(st.funnel, v); animateFunnel(body); });
  wireRows(el, "dl", deals, openLot);
  wireRows(el, "sd", sold, t => openTrade(t, tr?.offers));
  wireRows(el, "owned", positions, t => openTrade(t, tr?.offers));
  if ($("#d-off", el)) wireOffers($("#d-off", el), st.offers);
}

/* ============================== Рынок ============================== */
const LSORT = [["pct", "по выгоде, %"], ["profit", "по прибыли"], ["ptd", "на TON·день"], ["price", "дешевле"], ["ts", "свежее"]];
const lsortSel = fs => LSORT.some(([v]) => v === fs.sort) && fs.dir === (fs.sort === "price" ? 1 : -1) ? fs.sort : "";
async function pageLive(el) {
  const fs = fstate("live", {q: "", min: 0, hideGone: true, sort: "pct", dir: -1, limit: 30, view: store.get("lv-view", "table")});
  const d = await api("live"), D = d.deals || [];
  const open = D.filter(x => !x.gone), best = [...open].sort((a, b) => b.pct - a.pct)[0];
  el.innerHTML = `
    ${masthead("Предложения ниже рыночной цены", "Рынок")}
    <div class="stats">
      <div><div class="v num">${num(d.lots_seen ?? 0, 0)}</div><div class="l">лотов за 2 часа</div></div>
      <div><div class="v num">${num(open.length, 0)}</div><div class="l">дешевле реальных продаж</div></div>
      <div><div class="v up num">${best ? pct(best.pct, 1) : "—"}</div><div class="l">${best ? esc(best.collection + " · " + best.model) : "лучшего нет"}</div></div>
      <div><div class="v num">${d.last_ts ? ago(d.last_ts) : "—"}</div><div class="l">${d.last_ts ? "последний лот" : "лента пуста"}</div></div>
    </div>
    <div class="filters">
      <label class="search">${ic("search")}<input id="lv-q" placeholder="Коллекция, модель или фон" value="${esc(fs.q)}" autocomplete="off"><kbd>/</kbd></label>
      ${seg("lv-min", [[0, "все"], [5, "5%+"], [12, "12%+"], [20, "20%+"]], fs.min)}
      <select id="lv-sort" aria-label="Сортировка"><option value="" disabled hidden ${lsortSel(fs) ? "" : "selected"}>по столбцу таблицы</option>${LSORT.map(([v, t]) => `<option value="${v}" ${lsortSel(fs) === v ? "selected" : ""}>${t}</option>`).join("")}</select>
      <label class="toggle"><input type="checkbox" id="lv-gone" ${fs.hideGone ? "checked" : ""}>Скрыть проданные</label>
      <span class="wide-only-i">${seg("lv-view", [["table", "Таблица"], ["gallery", "Галерея"]], fs.view)}</span>
    </div>
    <div id="lv-list"></div>
    <section class="sec duo">
      <div id="lv-sig">${loading(260)}</div>
      <div id="lv-dec">${loading(260)}</div>
    </section>
    <section class="sec">${secHead("другие разделы", "Рядом")}<div class="rooms" id="lv-rooms">${loading(120)}</div></section>
    <section class="sec">
      ${more("lv-almost", "Почти выгодные", "ближе всех к цене реальных продаж")}
      ${more("lv-market", "Рынок", "коллекции, модели, фоны")}
      ${more("lv-shadow", "Теневой режим", "Shadow Mode: что бот купил бы, и сверка с рынком")}
      ${more("lv-cross", "Арбитраж Portals ↔ MRKT", "радар по живому потоку MRKT, только сигналы")}
      ${more("lv-alloc", "Стратегии и бюджеты", "бюджеты стратегий, траты за сутки, итоги своих сделок")}
      ${more("lv-watch", "Наблюдение и упущенные", "список /watch, оповещения, лоты A/B, которые купили другие")}
    </section>`;
  const KEY = {pct: x => x.pct, profit: x => x.profit, ptd: x => x.ptd, price: x => x.price, ts: x => x.ts};
  const draw = () => {
    const q = fs.q.trim().toLowerCase();
    const rows = D.filter(x => (!fs.hideGone || !x.gone) && (!q || [x.collection, x.model, x.backdrop, x.symbol].join(" ").toLowerCase().includes(q)) && (x.pct ?? 0) >= fs.min);
    const box = $("#lv-list", el);
    if (!rows.length && (q || fs.min) && D.some(x => !fs.hideGone || !x.gone)) { box.innerHTML = `<div class="card">${empty("Ничего не нашлось", "Под поиск и фильтр выгоды не подходит ни один лот")}</div>`; return; }
    if (!rows.length) { box.innerHTML = `<div class="card">${empty("Сейчас выгодных лотов нет", esc(d.note || "Лот должен быть дешевле медианы реальных продаж той же модели с тем же фоном"))}</div>`; return; }
    if (WIDE.matches && fs.view === "table") {
      box.innerHTML = `<div class="card" id="lv-t"></div>`;
      table($("#lv-t", box), {state: fs, rows, onRow: openLot, pageSize: 30, cols: [
        {k: "collection", t: "Подарок", h: x => giftCell(x.slug, giftTitle(x), giftSub(x) + (x.mono ? " · монохром" : ""), x.backdrop)},
        {k: "price", t: "Цена", r: 1, h: x => `<b>${money(x.price)}</b>`},
        {k: "median", t: "Продаётся ~", r: 1, h: x => `${money(x.median)} <span class="dim">· ${num(x.sales, 0)} пр.</span>`},
        {k: "discount", t: "Шкала", title: "цена лота на полосе оценки рынка", v: x => x.discount, h: x => fairRail(x, {mini: true})},
        {k: "profit", t: "Прибыль", r: 1, h: x => `<span class="${pnlCls(x.profit)}">${money(x.profit, {sign: true})}</span>`},
        {k: "pct", t: "%", r: 1, h: x => `<b class="${pnlCls(x.pct)}">${pct(x.pct, 1)}</b>`},
        {k: "ptd", t: "TON·день", r: 1, title: "ожидаемая прибыль на TON·день", h: x => x.ptd == null ? "—" : pct(x.ptd * 100, 0)},
        {k: "liquidity", t: "Ликв.", r: 1, title: "продаж за сутки / неделю, «выставлен → продан», лотов в продаже", h: x => x.liquidity == null ? "—" : `<span class="tag ${x.liquidity >= 70 ? "up" : x.liquidity < 40 ? "down" : ""}">${num(x.liquidity, 0)}</span> <span class="dim">${num(x.liq?.sales_24h ?? 0, 0)}/сут</span>`},
        {k: "cls", t: "Класс", v: x => x.val?.cls, h: x => `<span title="${esc(x.val?.why || "")}">${clsTag(x.val?.cls) || "—"}</span>`},
        {k: "ts", t: "Когда", h: x => `<span class="dim">${esc(marketName(x.market))} · ${x.gone ? "уже продан" : ago(x.ts)}</span>`},
        {k: "buy_link", t: "", h: x => x.buy_link ? `<a class="btn sm" target="_blank" rel="noopener" href="${esc(x.buy_link)}" title="Открыть лот" aria-label="Открыть лот">${ic("ext")}</a>` : ""},
      ]});
      return;
    }
    const g = KEY[fs.sort] || KEY.pct, dir = KEY[fs.sort] ? fs.dir : -1;
    const cmp = (a, b) => { const x = g(a), y = g(b); return x == null && y == null ? 0 : x == null ? 1 : y == null ? -1 : (x - y) * dir; };
    const sorted = [...rows].sort((a, b) => (a.gone - b.gone) || cmp(a, b));
    const shown = sorted.slice(0, fs.limit);
    const moreBtn = sorted.length > shown.length ? `<div class="more-row"><button class="btn" id="lv-more">Показать ещё (${sorted.length - shown.length})</button></div>` : "";
    if (WIDE.matches || (fs.view === "gallery" && innerWidth >= 760)) {
      box.innerHTML = `<div class="gallery">${shown.map((x, i) => lotCard(x, i)).join("")}</div>${moreBtn}`;
    } else {
      box.innerHTML = `<div class="card"><div class="rows">${shown.map((x, i) => rrow(x, {i, attr: "li",
        right: `<b>${money(x.price)}</b><small class="${pnlCls(x.profit)}">${money(x.profit, {sign: true})} · ${pctA(x.pct)}</small>`,
        sub: `${esc(giftSub(x))}${x.val?.cls && x.val.cls !== "?" ? " · класс " + esc(x.val.cls) : ""} · ${x.gone ? "продан" : ago(x.ts)}`,
        rail: fairRail(x, {mini: true})})).join("")}</div></div>${moreBtn}`;
    }
    wireRows(box, "li", shown, openLot);
    const mb = $("#lv-more", box); if (mb) mb.onclick = () => { fs.limit += 30; flip(box, draw); };
  };
  const box0 = $("#lv-list", el);
  $("#lv-q", el).oninput = e => { fs.q = e.target.value; fs.limit = 30; flip(box0, draw); };
  wireSeg(el, "lv-min", v => { fs.min = +v; fs.limit = 30; flip(box0, draw); });
  wireSeg(el, "lv-view", v => { fs.view = v; store.set("lv-view", v); draw();
    if (MOTION) box0.animate({opacity:[.35,1],translate:["0 6px","0 0"]},{duration:240,easing:ease("ease-out")}); });
  $("#lv-list", el).addEventListener("click", e => { if (e.target.closest("th")) $("#lv-sort", el).value = lsortSel(fs); });
  $("#lv-sort", el).onchange = e => { fs.sort = e.target.value; fs.dir = fs.sort === "price" ? 1 : -1; flip(box0, draw); };
  $("#lv-gone", el).onchange = e => { fs.hideGone = e.target.checked; fs.limit = 30; flip(box0, draw); };
  draw();
  wireMore(el, {
    "lv-almost": body => {
      const A = d.almost || [];
      if (!A.length) { body.innerHTML = `<div class="card">${empty("Таких лотов сейчас нет")}</div>`; return; }
      body.innerHTML = `<div class="sub2" style="margin-bottom:10px">Ещё не окупают комиссию, бот следит за ними.</div><div class="card" id="lv-al"></div>`;
      table($("#lv-al", body), {state: fstate("live-al", {sort: "pct", dir: -1}), rows: A, pageSize: 15, onRow: openLot, cols: [
        {k: "collection", t: "Подарок", h: x => giftCell(x.slug, giftTitle(x), giftSub(x), x.backdrop)},
        {k: "price", t: "Цена", r: 1, h: x => `<b>${money(x.price)}</b>`},
        {k: "median", t: "Продаётся ~", r: 1, h: x => money(x.median)},
        {k: "sales", t: "Продаж 7 дн", r: 1},
        {k: "pct", t: "Итог", r: 1, h: x => `<span class="${pnlCls(x.pct)}">${pct(x.pct)}</span>`},
        {k: "ts", t: "В ленте", h: x => ago(x.ts)},
        {k: "buy_link", t: "", h: x => x.buy_link ? `<a class="ln" target="_blank" rel="noopener" href="${esc(x.buy_link)}">открыть</a>` : ""},
      ]});
    },
    "lv-market": marketSection,
    "lv-shadow": async body => { body.innerHTML = shadowHtml(await api("shadow")); },
    "lv-cross": async body => { const c = await api("cross"); body.innerHTML = radarHtml(c.radar, c.arb_on); },
    "lv-alloc": async body => { body.innerHTML = allocHtml(await api("allocator")); },
    "lv-watch": async body => { const w = await api("watch"); body.innerHTML = watchHtml(w); wireRows(body, "ms", w.missed || [], x => openGift(x.collection, x.model)); },
  });
  /* второстепенное - следом, не держит первый экран */
  const get = p => api(p).catch(() => null), rest = Promise.all(["shadow", "cross", "allocator", "watch"].map(get));   // радар считается дольше всех: сигналы и решения его не ждут
  const [sig, dec] = await Promise.all(["signals", "decisions"].map(get));
  const sb = $("#lv-sig", el); if (sb) { sb.innerHTML = signalsBlock(sig); wireRows(sb, "sg", [...(sig?.signals || [])].sort((a, b) => b.ts - a.ts).slice(0, 6), s => openGift(s.collection, s.model)); }
  const db = $("#lv-dec", el); if (db) db.innerHTML = decisionStream(dec);
  const [sh, cr, al, w] = await rest;
  const rb = $("#lv-rooms", el); if (rb) { rb.innerHTML = roomsHtml(sh, cr, al, w); $$("[data-room]", rb).forEach(r => r.onclick = () => openMore(r.dataset.room)); }
}
function lotCard(x, i) {
  const cls = x.val?.cls && x.val.cls !== "?" ? x.val.cls : null, liq = x.liq || {};
  const inner = `<span class="badge tl ${x.pct > 0 ? "pos" : ""}">${pct(x.pct, x.pct >= 10 ? 0 : 1)}</span>${cls ? `<span class="stamp ${cls}" title="${esc("класс " + cls + (x.val.why ? ": " + x.val.why : ""))}">${cls}</span>` : ""}${x.gone ? `<span class="soldmark">ПРОДАН</span>` : ""}${x.mono ? `<span class="badge bl">монохром</span>` : ""}`;
  return `<article class="lot ${x.gone ? "gone" : ""}" data-li="${i}"${x.id != null ? ` data-key="${esc(x.id)}"` : ""} tabindex="0" role="button" aria-label="${esc(giftTitle(x))}">
    ${art(x.slug, x.backdrop, {inner, photo: x.photo})}
    <div><div class="nm">${giftName(x.collection, x.number)}</div><div class="md">${esc(giftSub(x))}</div>
      <div class="price"><b>${money(x.price)}</b><span class="g ${pnlCls(x.profit)}">${money(x.profit, {sign: true})}</span></div>
      ${fairRail(x)}
      <div class="meta">${x.liquidity != null ? `<span title="продаж за сутки, медиана «выставлен → продан»">ликвидность ${num(x.liquidity, 0)} · ${num(liq.sales_24h ?? 0, 0)}/сут</span>` : ""}${x.ptd != null ? `<span title="ожидаемая прибыль на TON·день">${pct(x.ptd * 100, 0)}/дн</span>` : ""}<span>${esc(marketName(x.market))} · ${x.gone ? "уже продан" : ago(x.ts)}</span></div>
      ${x.buy_link || x.slug ? `<div class="acts" style="margin-top:10px">${x.buy_link ? `<a class="btn sm primary" target="_blank" rel="noopener" href="${esc(x.buy_link)}">${ic("cart")}Открыть</a>` : ""}${x.slug ? `<a class="btn sm" target="_blank" rel="noopener" href="${esc(nftLink(x.slug))}">${ic("gift")}Подарок</a>` : ""}</div>` : ""}</div></article>`;
}
/* полоска попаданий сигналов: каждый квадрат - сигнал, проверенный через 24 ч; честный итог «если бы купили все» */
function signalsBlock(sig) {
  const all = [...(sig?.signals || [])].sort((a, b) => b.ts - a.ts);
  const head = secHead("что бот отправил в Telegram · проверка через 24 ч", "Сигналы", num(all.length, 0), `<a class="link" href="#/settings/more/st-signals">Все ${ic("arrow")}</a>`);
  if (!all.length) return head + `<div class="card">${empty("Сигналов пока нет")}</div>`;
  const L = all.slice(0, 120), done = L.filter(s => s.checked24), hit = done.filter(s => s.hit24).length, pn = sum(done.map(s => s.pnl24)), pnN = done.filter(s => s.pnl24 != null).length;
  const nrAll = all.filter(s => s.new_rules), nrDone = nrAll.filter(s => s.checked24);
  const nr = {n: nrAll.length, done: nrDone, hit: nrDone.filter(s => s.hit24).length, pn: sum(nrDone.map(s => s.pnl24))};
  const strip = [...L].reverse().map(s => `<i class="${!s.checked24 ? "" : s.hit24 ? "h" : "m"}" title="${esc((s.title || giftTitle(s)) + " · " + dt(s.ts) + " · " + (!s.checked24 ? "ждём проверки" : s.hit24 ? "сработал" : "не сработал"))}"></i>`).join("");
  return head + `<div class="card pad">
    <div class="hits" role="img" aria-label="последние ${cnt(L.length, "сигнал", "сигнала", "сигналов")}">${strip}</div>
    <div class="hitsum">
      <div><b class="num">${done.length ? pct(hit / done.length * 100, 0, false) : "—"}</b><span>сработали, ${num(hit, 0)} из ${num(done.length, 0)} проверенных</span></div>
      <div><b class="${pnlCls(pn)}">${done.length ? money(pn, {sign: true}) : "—"}</b><span>если бы купили все ${num(done.length, 0)}</span></div>
      <div><b class="${pnlCls(pn)}">${pnN ? money(pn / pnN, {sign: true}) : "—"}</b><span>в среднем на сигнал</span></div>
    </div>
    ${nr.n ? `<div class="sub2" style="margin-top:10px"><b>По текущим правилам</b>${META?.status?.rules_since ? ` (с ${dd(META.status.rules_since)})` : ""}: ${num(nr.n, 0)} ${plural(nr.n, "сигнал", "сигнала", "сигналов")}, проверено ${num(nr.done.length, 0)}${nr.done.length ? `, сработали ${pct(nr.hit / nr.done.length * 100, 0, false)}, если бы купили все - <b class="${pnlCls(nr.pn)}">${money(nr.pn, {sign: true})}</b>` : ""}. Остальное - по прежним правилам.</div>` : ""}
    <div class="sub2" style="margin-top:10px">Последние ${L.length}: зелёный - модель за сутки продалась не дешевле нашей цены перепродажи, красный - нет, серый - ждём проверки. Итог - верхняя граница: часть лотов купили бы раньше нас.</div>
    <div class="rows" style="margin-top:8px">${all.slice(0, 6).map((s, i) => rrow(s, {i, attr: "sg", sub: `${esc(s.model || "")} · ${ago(s.ts)}`,
      right: `<b>${money(s.price)}</b><small>${pct(s.pct, 0)} · ${!s.checked24 ? "ждём" : `<span class="${pnlCls(s.pnl24)}">${money(s.pnl24, {sign: true})}</span>`}</small>`})).join("")}</div></div>`;
}
const DECISION = {refused: ["не купил", "warn"], no_fair: ["пропущен", ""], history: ["отсеян", ""], risk: ["риск", "down"], signal: ["сигнал", "acc"], bought: ["куплено", "up"], would_buy: ["купил бы", "up"]};
function decisionStream(dec) {
  const L = [...(dec?.decisions || [])].sort((a, b) => b.ts - a.ts);
  const head = secHead("почему бот не купил лот", "Решения бота", num(L.length, 0), `<a class="link" href="#/settings/more/st-decisions">Журнал ${ic("arrow")}</a>`);
  if (!L.length) return head + `<div class="card">${empty("Решений пока нет")}</div>`;
  return head + `<div class="card pad" style="padding-top:8px;padding-bottom:8px"><div class="stream">${L.slice(0, 60).map(d => { const [t, c] = DECISION[d.kind] || [d.kind, ""];
    return `<div class="srow" title="${esc(dt(d.ts))}"><span class="tm">${tm(d.ts)}</span><span class="ttl">${esc(d.title)}</span><span class="tag ${c}">${esc(t)}</span><span class="why">${esc(d.why || "")}</span></div>`; }).join("")}</div></div>`;
}
function roomsHtml(sh, cr, al, w) {
  const r = cr?.radar, h = r?.health || {}, ss = sh?.summary || {}, spent = al?.spent_today || {}, budgets = al?.budgets || {}, ms = w?.missed_summary || {};
  const room = (id, t, v, p) => `<button type="button" class="card room" data-room="${id}"><div class="eyebrow">${t[0]}</div><h4>${t[1]}</h4><div class="v num">${v}</div><p>${p}</p></button>`;
  return [
    room("lv-shadow", ["Теневой режим", "Купил бы?"], `${num(ss.would_buy || 0, 0)} <span class="dim">/ ${num(ss.decisions || 0, 0)}</span>`, `${sh?.on ? "включён" : "выключен"} · отказов ${num(ss.refused || 0, 0)}, проверено рынком ${num(ss.evaluated || 0, 0)}`),
    room("lv-cross", ["Арбитраж MRKT → Portals", "Радар see.tg"], r && !r.error ? `${num(r.summary?.SIGNAL || 0, 0)} <span class="dim">сигн. · ${num(r.summary?.CANDIDATE || 0, 0)} канд.</span>` : "—", r ? (r.error ? esc(r.error) : `поток ${h.ok ? "идёт" : "неполный"} · охват ${h.coverage_pct == null ? "—" : pct(h.coverage_pct, 0, false)} · в продаже ${num(r.lots_open || 0, 0)}`) : "радар не подключён"),
    room("lv-alloc", ["Стратегии", al?.mode === "exposure" ? "Бюджеты в позициях" : "Бюджеты на сутки"], money(sum(Object.values(al?.mode === "exposure" ? al.held || {} : spent)), {d: 2}), `${al?.mode === "exposure" ? "сейчас на руках" : "потрачено за 24 ч"} · ${Object.entries(budgets).map(([k, v]) => `${esc(({fast_flip: "быстрый флип", standard: "обычная", sniper: "снайпер", safe_sniper: "снайпер", offers: "офферы"})[k] || k)} ${num(v, 0)}`).join(", ") || "бюджетов нет"} TON`),
    room("lv-watch", ["Наблюдение", "Упущенные A/B"], `${num(ms.n || 0, 0)}`, `купили другие за сутки${ms.n ? ` · медиана выгоды ${pct(ms.median_pct, 0)}` : ""} · в /watch ${num((w?.watch || []).length, 0)}`),
  ].join("");
}
function shadowHtml(sh) {
  const S0 = sh.summary || {}, R = sh.rows || [];
  return `<div class="card pad">
    <div class="sub2">${sh.on ? "Теневой режим включён: бот решает как в бою, но не отправляет ни одной заявки." : "Теневой режим выключен. Включить можно в Telegram командой /set SHADOW_MODE 1."}
    Решений ${num(S0.decisions || 0, 0)}, «купил бы» ${num(S0.would_buy || 0, 0)}, проверено рынком ${num(S0.evaluated || 0, 0)}.
    ${S0.evaluated ? `Ожидали ${money(S0.expected_net, {sign: true})}, рынок дал ${money(S0.actual_net, {sign: true})}, в плюсе ${pct(S0.win_pct, 0, false)}, лот перехватили за ≤60 с в ${pct(S0.taken_60s_pct, 0, false)}.` : ""}</div>
    ${R.slice(0, 40).map(x => `<div class="live-row"><span>${esc((x.title || "") + (x.model && !String(x.title || "").includes(x.model) ? " · " + x.model : ""))} <span class="tag ${x.decision === "would_buy" ? "up" : ""}">${x.decision === "would_buy" ? "купил бы" : "отказ"}</span> ${clsTag(x.cls) || '<span class="tag">?</span>'}</span><span>${money(x.cost)} → ${money(x.list_price)} <span class="dim">ждали ${money(x.expected_net, {sign: true})}${x.actual_net != null ? " · вышло " + money(x.actual_net, {sign: true}) : ""}</span></span></div>${x.reasons ? `<div class="sub2" style="margin:-2px 0 8px">${esc(x.reasons)}</div>` : ""}`).join("")}</div>`;
}
function allocHtml(a) {
  const names = {fast_flip: "Быстрый флип", standard: "Обычная автопокупка", sniper: "Снайпер", safe_sniper: "Снайпер (Safe Sniper)", offers: "Офферы"};
  const exp = a.mode === "exposure", used = (exp ? a.held : a.spent_today) || {}, hb = exp ? "Бюджет (на руках)" : "Бюджет/сутки", hu = exp ? "Сейчас на руках" : "Потрачено за сутки";   // ALLOC_MODE
  const keys = [...new Set([...Object.keys(a.budgets || {}), ...Object.keys(a.stats || {})])];
  return `<div class="card"><div class="tbl"><table><thead><tr><th>Стратегия</th><th class="r">${hb}</th><th class="r">${hu}</th><th class="r">Сделок</th><th class="r">Вложено</th><th class="r">Реализовано</th><th class="r">Открыто</th></tr></thead><tbody>
    ${keys.map(k => { const s = (a.stats || {})[k] || {}; return `<tr><td data-l="Стратегия"><b>${esc(names[k] || k)}</b></td><td class="r" data-l="${hb}">${a.budgets?.[k] != null ? money(a.budgets[k]) : "—"}</td><td class="r" data-l="${hu}">${money(used[k] || 0)}</td><td class="r" data-l="Сделок">${num(s.trades || 0, 0)}</td><td class="r" data-l="Вложено">${money(s.invested || 0)}</td><td class="r ${pnlCls(s.realized)}" data-l="Реализовано">${money(s.realized || 0, {sign: true})}</td><td class="r" data-l="Открыто">${num(s.open || 0, 0)}</td></tr>`; }).join("")}
    </tbody></table></div><div class="sub2" style="padding:12px 20px">${a.enforce ? "Бюджеты соблюдаются." : "Бюджеты пока только показываются, покупки они не ограничивают."} Лоты на «Рынке» и цели офферов ранжируются по ожидаемой прибыли на TON·день.</div></div>`;
}
function watchHtml(w) {
  const W = w.watch || [], M = w.missed || [], AL = w.alerts || [], ms = w.missed_summary || {};
  return `<div class="card pad">
    <div class="bt-h">Список наблюдения (${num(W.length, 0)})</div>
    ${W.length ? W.map(x => `<div class="live-row"><span>${esc(x.id + ". " + x.collection + " · " + x.model + (x.backdrop ? " · " + x.backdrop : ""))}</span><b>до ${money(x.target)}</b></div>`).join("") : `<div class="sub2">Пусто. В Telegram: /watch Коллекция | Модель 25</div>`}
    <div class="bt-h">Последние оповещения</div>
    ${AL.length ? AL.slice(0, 15).map(a => `<div class="live-row"><span class="dim">${ago(a.ts)}</span><span class="pre">${esc(stripTags(a.text).trim())}</span></div>`).join("") : `<div class="sub2">Пока не было</div>`}
    <div class="bt-h">Упущенные (класс A/B, купили другие за сутки): ${num(ms.n || 0, 0)}</div>
    ${ms.n ? `<div class="sub2">A ${ms.A} · B ${ms.B} · медиана выгоды ${pct(ms.median_pct, 0)}</div>` : ""}
    <div class="rows">${M.slice(0, 30).map((x, i) => rrow(x, {i, attr: "ms", backdrop: x.backdrop, title: giftName(x.collection, x.number),
      sub: `${esc(x.model)} · ${clsTag(x.cls)} · ушёл за ${durS(Math.max(1, (x.sold_ts || x.ts) - x.ts))}${x.reason ? " · " + esc(x.reason) : ""}`,
      slug: slugOf(x.collection, x.number), right: `<b>${money(x.price)}</b><small>~${money(x.value)} · <span class="up">${pct(x.pct, 0)}</span></small>`})).join("")}</div></div>`;
}

/* ---------- MRKT Arbitrage Radar - кандидаты «купить на MRKT -> продать на Portals» по потоку see.tg ---------- */
const COST_NAME = {portals_sell_fee: "комиссия Portals", mrkt_buy_fee: "комиссия MRKT", transfer_ton: "перевод"};
function radarRow(e) {
  const age = e.listing_age_s != null ? durS(e.listing_age_s) : "≥ " + durS(e.seen_age_s);
  const tag = e.status === "SIGNAL" ? '<span class="tag up">сигнал</span>' : e.status === "CANDIDATE" ? '<span class="tag warn">кандидат</span>' : '<span class="tag">ниже 15%</span>';
  const conf = {high: "высокая", medium: "средняя", low: "низкая"}[e.confidence] || e.confidence;
  return `<div class="live-row"><span>${esc(e.collection + (e.num ? " #" + e.num : "") + " · " + e.model + (e.backdrop ? " · " + e.backdrop : ""))} ${tag}${e.state === "UNKNOWN" ? ' <span class="tag down" title="после обрыва потока лот мог быть продан или переоценён">не подтверждён</span>' : ""}</span>
    <span>${money(e.buy)} → ~${money(e.sell_est)} <span class="${e.net_ton >= 0 ? "up" : "down"}">${money(e.net_ton, {sign: true})} · ${pct(e.net_pct, 1)}</span></span></div>
    <div class="sub2" style="margin:-2px 0 8px">оценка продажи: p25 ${money(e.p25)}, медиана ${money(e.median)}${e.portals_floor ? ", дно Portals " + money(e.portals_floor) : ", дно Portals неизвестно"} (${esc(e.scope)}) · продаж 7д/24ч ${e.sales_7d}/${e.sales_24h} · уверенность ${esc(conf)} · листинг ${age}
    ${e.reasons?.length ? `<br><span class="dim">${esc(e.reasons.join("; "))}</span>` : ""}</div>`;
}
function radarMetricsHtml(m) {
  if (!m) return "";
  if (m.error) return `<div class="sub2 dim">Замеры: ${esc(m.error)}</div>`;
  const L = m.latency || {}, T = m.lifetime || {}, A = T.all || {}, C = T.cheap || {}, Sp = m.spread || {}, X = (m.exits || {}).positions || [];
  const sg = v => v == null ? "—" : pct(v, 1);
  return `<div class="bt-h">Замеры: есть ли тут арбитраж (за ${num(T.hours || 0, 1)} ч сбора)</div>
    <div class="sub2">Задержка see.tg: медиана ${durS(L.p50_s)}, у 90% событий до ${durS(L.p90_s)} (на столько мы позже тех, кто смотрит MRKT напрямую).</div>
    <div class="sub2">Все лоты MRKT с увиденным выставлением: ${num(A.n || 0, 0)}, продано ${num(A.sold || 0, 0)}, медиана до продажи ${durS(A.sold_life_p50_s)}, быстрее минуты ${A.sold_under_60s_pct == null ? "—" : pct(A.sold_under_60s_pct, 0, false)}, быстрее 5 мин ${A.sold_under_5m_pct == null ? "—" : pct(A.sold_under_5m_pct, 0, false)}.</div>
    <div class="sub2"><b>Дешёвые (по оценке чистыми от 15%): ${num(C.n || 0, 0)}</b> - продано ${num(C.sold || 0, 0)}, снято ${num(C.delisted || 0, 0)}, ещё в продаже ${num(C.active || 0, 0)}; прожили дольше минуты ${num(C.lived_over_60s || 0, 0)} (≈${num(C.lived_over_60s_per_day || 0, 0)} в сутки)${C.sold ? `, проданные ушли за медиану ${durS(C.sold_life_p50_s)}` : ""}.
      <span class="dim">Если дешёвые уходят быстрее минуты - вручную не успеть; если долго висят - скорее всего с ними что-то не так.</span></div>
    <div class="sub2">Спред: продажи MRKT ${sg(Sp.mrkt_vs_portals_pct)} к медиане продаж Portals той же модели (${num(Sp.n || 0, 0)} продаж)${(Sp.by_hour || []).length ? " · по часам: " + Sp.by_hour.map(h => `${h.hour}ч ${sg(h.mrkt_vs_portals_pct)} (${h.n})`).join(", ") : ""}.</div>
    ${(Sp.models || []).length ? `<div class="sub2">Модели с заметной разницей (от 3 продаж на MRKT): ${Sp.models.slice(0, 8).map(x => `${esc(x.collection + " · " + x.model)} ${sg(x.mrkt_vs_portals_pct)}`).join("; ")}</div>` : ""}
    <div class="sub2">Варианты продажи: ${X.length ? X.map(x => `${esc(x.title || x.model)} - Portals ${x.portals_net != null ? money(x.portals_net) : "—"} / MRKT ${x.mrkt_net != null ? money(x.mrkt_net) : "—"}${x.better ? ` → <b>${esc(x.better)}</b> (${sg(x.gain_pct)})` : " (мало данных)"}`).join("; ") : "открытых позиций нет"}${m.exits && !m.exits.mrkt_sell_fee_confirmed ? ` <span class="dim">(комиссия продавца MRKT ${pct((m.exits.mrkt_sell_fee || 0) * 100, 0, false)} не подтверждена)</span>` : ""}.</div>`;
}
function radarHtml(r, arbOn) {
  if (!r) return `<div class="card pad"><div class="sub2">Радар не подключён</div></div>`;
  if (r.error) return `<div class="card pad"><div class="sub2">Радар: ${esc(r.error)}</div></div>`;
  const h = r.health || {}, st = h.states || {}, I = r.items || [], B = r.below || [], U = r.costs_unconfirmed || [];
  const cost = k => { const c = (r.costs || {})[k] || {}; return `${COST_NAME[k]} ${k === "transfer_ton" ? money(c.value) : pct((c.value || 0) * 100, 0, false)}${c.confirmed ? "" : " (не подтверждено)"}`; };
  return `<div class="card pad">
    <div class="live-row"><span><span class="dot ${h.ok ? "ok" : "bad"}"></span> Поток MRKT (see.tg): ${h.ok ? "идёт" : "данные неполные"}${h.alive_age_s != null ? ` · отклик ${durS(h.alive_age_s)} назад` : ""}</span>
      <span class="dim">без обрывов за 24 ч ${pct(h.uptime_24h_pct ?? 0, 1, false)} · обрывов ${h.gaps_24h ?? 0} · сбор с ${h.collecting_since ? dt(h.collecting_since) : "—"}</span></div>
    <div class="sub2">Охват рынка MRKT: ${h.coverage_pct == null ? "ещё считается" : pct(h.coverage_pct, 0, false)} событий по лотам, которые мы видели выставленными (растёт по мере сбора) ·
      лотов: в продаже ${num(st.ACTIVE || 0, 0)}, не подтверждены после обрыва ${num(st.UNKNOWN || 0, 0)}, продано ${num(st.SOLD || 0, 0)}, снято ${num(st.DELISTED || 0, 0)} ·
      сопоставлено с Portals ${num(r.matched || 0, 0)}${h.unknown_stale ? ` · скрыто устаревших «не подтверждён» ${num(h.unknown_stale, 0)}` : ""}</div>
    ${(r.blockers || []).map(b => `<div class="sub2 down">⚠ ${esc(b)} - сигналов нет</div>`).join("")}
    <div class="sub2">Расходы: ${["mrkt_buy_fee", "portals_sell_fee", "transfer_ton"].map(cost).join(" · ")}.
      ${U.length ? "<b>Не все расходы подтверждены - показываем только кандидатов, прибыль не подтверждена.</b>" : ""}
      Цена продажи - оценка по прошлым продажам Portals (p25, не выше дна текущих лотов), не гарантия. ${arbOn ? "Радар только показывает; покупает на MRKT отдельный автоарбитраж (MRKT_ARB=1) по своим правилам." : "Покупка на MRKT, вывод и перевод - вручную, бот на MRKT не покупает."}</div>
    ${radarMetricsHtml(r.metrics)}
    <div class="bt-h">Перспективные: чистыми от 15% (${num(I.length, 0)})</div>
    ${I.length ? I.map(radarRow).join("") : `<div class="sub2">Сейчас нет</div>`}
    <div class="bt-h">Ниже порога 15%, но в плюс (${num(B.length, 0)})</div>
    ${B.length ? B.slice(0, 30).map(radarRow).join("") : `<div class="sub2">Сейчас нет</div>`}
  </div>`;
}

/* ---------- Рынок (свёрнутый блок на «Рынке») ---------- */
async function marketSection(el) {
  const fs = fstate("market", {tab: "collections", q: "", onlyVal: true, sort: "sales", dir: -1});
  el.innerHTML = loading(200);
  const m = await api("market");
  const M = m.models || [];
  const cmap = new Map();
  for (const r of M) {
    let c = cmap.get(r.collection); if (!c) cmap.set(r.collection, c = {collection: r.collection, sales: 0, models: 0, vals: [], slug: null, rare: 0});
    c.sales += r.sales; c.models++; if (r.value != null) c.vals.push(r.value); if (!c.slug && r.slug) c.slug = r.slug; if (r.rare) c.rare++;
  }
  const COLS = [...cmap.values()].map(c => ({...c, median: median(c.vals), min: c.vals.length ? Math.min(...c.vals) : null}));
  const daily = m.daily || [], disc = m.signal_discounts || [];
  el.innerHTML = `
    <div class="sub2" style="margin-bottom:12px">Срез бота за 72 ч (${m.snapshot_mtime ? ago(m.snapshot_mtime) : "—"}) и ${cnt(m.sales_count, "продажа", "продажи", "продаж")} в базе.</div>
    <div class="kpis">
      ${kpi("Продаж в срезе", num(sum(M.map(x => x.sales)), 0), "за 72 ч")}
      ${kpi("Коллекций", num(COLS.length, 0), cnt(M.length, "модель", "модели", "моделей"))}
      ${kpi("Моделей с оценкой", num(M.filter(x => x.value != null).length, 0))}
      ${kpi("Медиана модели", money(median(M.filter(x => x.value != null).map(x => x.value))), "оценка, не сделка")}
    </div>
    <div class="grid g3">
      ${panel("Продажи по дням", daily.length ? chartBox("m-vol", "sm") : stateBox("need", "Нет истории продаж", "бот ещё не накопил продажи"), {hint: "реальные продажи"})}
      ${panel("Средняя цена продажи", daily.length ? chartBox("m-avg", "sm") : stateBox("need", "Нет истории продаж"), {hint: "по дням"})}
      ${panel("Скидки найденных лотов", disc.length ? chartBox("m-disc", "sm") : empty("Нет сигналов"), {hint: "к оценке бота, %"})}
    </div>
    <div class="filters" style="margin-top:16px">
      ${seg("m-tab", [["collections", "Коллекции"], ["models", "Модели"], ["backdrops", "Фоны"], ["symbols", "Символы"]], fs.tab)}
      <label class="search">${ic("search")}<input id="m-q" placeholder="Поиск" value="${esc(fs.q)}" autocomplete="off"></label>
      <label class="toggle"><input type="checkbox" id="m-ok" ${fs.onlyVal ? "checked" : ""}>только с оценкой</label>
    </div>
    <div class="card" id="m-t"></div>`;
  if (daily.length) {
    const Lb = daily.map(d => d.day.slice(8, 10) + "." + d.day.slice(5, 7));
    const o = baseOpts(); o.scales.y.ticks.precision = 0;
    mkChart("m-vol", {type: "bar", data: {labels: Lb, datasets: [{data: daily.map(d => d.sales), backgroundColor: css("--gold"), borderRadius: 4}]}, options: o});
    lineChart("m-avg", Lb, daily.map(d => d.avg));
  }
  if (disc.length) { const b = bucket(disc, [0, 5, 10, 15, 20, 30, 50, Infinity]); histo("m-disc", b.labels, b.counts, "--gold", n => cnt(n, "лот", "лота", "лотов")); }
  const draw = () => {
    const qq = fs.q.toLowerCase(), t = $("#m-t", el);
    if (fs.tab === "collections") {
      const rows = COLS.filter(c => (!qq || c.collection.toLowerCase().includes(qq)) && (!fs.onlyVal || c.median != null));
      table(t, {state: fs, rows, onRow: c => openCollection(c.collection, M), cols: [
        {k: "collection", t: "Коллекция", h: c => giftCell(c.slug, c.collection, cnt(c.models, "модель", "модели", "моделей"))},
        {k: "median", t: "Медиана оценок", r: 1, title: "медиана оценок моделей по продажам, не флор", h: c => `<b>${money(c.median)}</b>`},
        {k: "minv", t: "Дешёвая модель", r: 1, v: c => c.min, h: c => money(c.min)},
        {k: "sales", t: "Продаж 72 ч", r: 1, h: c => num(c.sales, 0)},
      ]});
    } else if (fs.tab === "models") {
      const rows = M.filter(r => (!qq || (r.collection + " " + r.model).toLowerCase().includes(qq)) && (!fs.onlyVal || r.value != null));
      table(t, {state: fs, rows, onRow: r => openGift(r.collection, r.model), cols: [
        {k: "model", t: "Модель", h: r => giftCell(r.slug, r.model, r.collection)},
        {k: "value", t: "Оценка", r: 1, title: "оценка бота по прошлым продажам", h: r => `<b>${money(r.value)}</b>`},
        {k: "median", t: "Медиана продаж", r: 1, h: r => money(r.median)},
        {k: "sales", t: "Продаж 72 ч", r: 1, h: r => num(r.sales, 0)},
        {k: "spread", t: "Разброс", r: 1, h: r => r.spread == null ? "—" : `<span class="tag ${r.spread <= 10 ? "up" : r.spread > 30 ? "down" : ""}">${pct(r.spread, 1, false)}</span>`},
        {k: "max_buy", t: "Макс. покупка", r: 1, h: r => money(r.max_buy)},
        {k: "basis", t: "Основание", cls: "wrap", h: r => `<span class="sub2">${r.rare ? "редкая · " : ""}${esc(r.basis)}</span>`},
      ]});
    } else {
      const list = (fs.tab === "backdrops" ? m.backdrops : m.symbols) || [];
      if (!list.length) { t.innerHTML = stateBox("need", fs.tab === "backdrops" ? "Нет данных по фонам" : "Нет данных по символам", "Появятся, когда бот накопит продажи"); return; }
      table(t, {state: fs, rows: list.map(([k, n]) => ({k, n})).filter(r => !qq || String(r.k).toLowerCase().includes(qq)), cols: [
        {k: "k", t: fs.tab === "backdrops" ? "Фон" : "Символ", h: r => fs.tab === "backdrops" ? `<span class="swatch" style="--bd:${bdColor(r.k)}"></span>${esc(r.k)}` : esc(r.k)},
        {k: "n", t: "Продаж", r: 1, h: r => num(r.n, 0)}]});
    }
  };
  wireSeg(el, "m-tab", v => { fs.tab = v; fs.sort = v === "collections" || v === "models" ? "sales" : "n"; fs.dir = -1; fs.limit = 0; draw(); });
  $("#m-q", el).oninput = e => { fs.q = e.target.value; fs.limit = 0; draw(); };
  $("#m-ok", el).onchange = e => { fs.onlyVal = e.target.checked; draw(); };
  draw();
}

/* ============================== Портфель ============================== */
function statusTag(t) {
  if (t.sell_ts) return `<span class="tag up">продан</span>${t.source === "manual" ? ' <span class="src">вручную</span>' : ""}`;
  const state = {failed: "покупка не прошла", unknown: "покупка не подтверждена", gone: "не в инвентаре", closed: "закрыт", review: "на проверке", would_buy: "пробный режим"};
  if (Object.hasOwn(state, t.state)) return `<span class="tag">${state[t.state]}</span>`;
  if (t.source === "manual") return '<span class="tag">в портфеле</span> <span class="src">вручную</span>';
  if (t.state === "listed") return '<span class="tag acc">выставлен</span>';
  return `<span class="tag">${isHeld(t) ? "в портфеле" : "нет подтверждения"}</span>`;
}
const isHeld = t => !t.sell_ts && t.in_inventory === true;
function manualMrktBlock(rows, summary = false) {
  if (rows === null) return banner("warn", "Не удалось прочитать ручные позиции MRKT. Проверьте площадку.");
  if (!rows?.length) return "";
  const total = money(sum(rows.map(r => r.buy)));
  const title = `MRKT · ручная продажа (${rows.length})`;
  if (summary) return `<section class="sec card pad"><a href="#/portfolio" class="link">${title} ${ic("arrow")}</a><div class="sub2">Куплено на ${total}. Позиции учтены отдельно.</div></section>`;
  return `<section class="card pad manual-mrkt"><h3 class="h3">${title}</h3>
    <div class="sub2">Куплено на ${total}. Эти подарки не входят в показатели бота. Проверьте выставление и продажу на MRKT.</div>
    ${rows.map(r => `<div class="manual-item"><div><b>${esc(r.title)}</b>
      <div class="sub2">Круг №${esc(r.id)} · ${dt(r.ts)}${r.step === "notify_pending" ? " · уведомление ожидает отправки" : ""}</div></div>
      <div>Покупка ${money(r.buy)}<br>Ориентир ${money(r.list_price)}</div></div>`).join("")}</section>`;
}
const ARB_STEPS = {buying: "покупает на MRKT", bought: "куплен, готовит вывод", withdrawing: "выводит с MRKT", withdraw_sent: "ждёт подарок в Telegram",
  transferring: "пересылает на Portals", transferred: "ждёт появления на Portals", stuck: "остановлен, нужна проверка"};
function arbNowBlock(own, rounds) {
  const row = (slug, title, sub, right) => `<div class="manual-item"><div><b>${slug ? `<a href="https://t.me/nft/${esc(slug)}" target="_blank" rel="noopener">${esc(title)}</a>` : esc(title)}</b>
      <div class="sub2">${sub}</div></div><div>${right}</div></div>`;
  let h = "";
  if (rounds?.length) h += `<section class="card pad manual-mrkt"><h3 class="h3">Арбитраж сейчас</h3>
    ${rounds.map(r => row(null, r.title, `${esc(ARB_STEPS[r.step] || r.step)} · ${dt(r.updated || r.ts)}`, `Куплен за ${money(r.buy)}<br>План продажи ${money(r.sell_plan)}`)).join("")}</section>`;
  if (own?.length) h += `<section class="card pad manual-mrkt"><h3 class="h3">Ваши подарки на MRKT (${own.length})</h3>
    <div class="sub2">Продаёт бот. На руки после комиссии: ${money(sum(own.map(r => r.net || 0)))}. В прибыль попадут после продажи.</div>
    ${own.map(r => row(r.slug, r.title, `цена от ${dt(r.ts)} · не ниже ${money(r.min)}`, `Стоит ${money(r.price)}<br>На руки ${money(r.net)}`)).join("")}</section>`;
  return h;
}
const tradeNum = t => (t.slug || "").split("-")[1] || (String(t.title || "").match(/#(\d+)/) || [])[1];
const tradeBd = t => t.backdrop || "";   // фон в сделках не хранится; раньше цвет угадывали по названию модели («Black Mamba» - чёрный)
async function pagePortfolio(el) {
  const fs = fstate("portfolio", {q: "", status: "open", sort: "buy_ts", dir: -1});
  const d = await api("trades");
  const T = (d.trades || []).filter(t => t.mode === "real" && (isHeld(t) || t.sell_ts));
  const open = T.filter(isHeld);
  const invested = sum(open.map(t => t.cost + t.buy_fee));
  const valued = open.filter(t => t.est_value);
  const noEst = open.length - valued.length;
  const value = sum(valued.map(t => t.est_net != null ? t.est_net : t.est_value * (1 - t.fee_sell_pct / 100)));
  const unreal = sum(valued.map(t => t.unrealized));
  const investedValued = sum(valued.map(t => t.cost + t.buy_fee));
  const off = META?.status?.offers;
  el.innerHTML = `${masthead("Открытые позиции и история продаж", "Портфель", stressButton(true))}
    ${arbNowBlock(d.own_mrkt ?? [], d.arb_rounds ?? [])}
    ${manualMrktBlock(d.manual_mrkt)}
    <div class="kpis">
      ${kpi("Вложено", money(invested), `${open.length} ${plural(open.length, "подарок", "подарка", "подарков")}`)}
      ${kpi("Стоит сейчас", money(value), noEst ? `без оценки: ${noEst} шт.` : "по цене выставления, после комиссии")}
      ${kpi("Если продать", valued.length ? money(unreal, {sign: true}) : "—", (valued.length && nearZero(unreal)) || (investedValued ? pct(unreal / investedValued * 100) : ""), {cls: pnlCls(unreal)})}
    </div>
    <div class="filters"><label class="search">${ic("search")}<input id="pf-q" placeholder="Поиск по названию" value="${esc(fs.q)}" autocomplete="off"></label>
      ${seg("pf-s", [["open", "Держим"], ["sold", "Проданные"], ["all", "Все"]], fs.status)}</div>
    <div id="pf-t"></div>
    <section class="sec" id="pf-off">${offersBlock(off)}</section>`;
  const draw = () => {
    const qq = fs.q.toLowerCase();
    const rows = T.filter(t => (!qq || (t.title || "").toLowerCase().includes(qq)) && (fs.status === "all" || (fs.status === "open" ? isHeld(t) : !!t.sell_ts)));
    const box = $("#pf-t", el);
    const none = fs.status === "open" ? `<div class="card quiet"><div class="qi">${ic("portfolio")}</div><div><h3>Подарков на руках нет</h3><div class="sub2">Бот сейчас ничего не держит.${offerRows(off).length && off.live ? " Офферы ниже ждут продавцов." : ""}</div></div></div>` : `<div class="card">${empty(T.length ? "Ничего не нашлось" : "Нет записей")}</div>`;
    if (!rows.length && qq && T.length) { box.innerHTML = `<div class="card">${empty("Ничего не нашлось", "Попробуйте другое название или вкладку «Все»")}</div>`; return; }
    if (!rows.length) { box.innerHTML = none; return; }
    if (WIDE.matches) {
      box.innerHTML = `<div class="card" id="pf-tt"></div>`;
      table($("#pf-tt", box), {state: fs, rows, onRow: t => openTrade(t, d.offers), cols: [
        {k: "title", t: "Подарок", h: t => giftCell(t.slug, giftTitle({collection:t.collection,title:t.title,number:tradeNum(t)}), t.model, tradeBd(t))},
        {k: "cost", t: "Покупка", r: 1, h: t => `<b>${money(t.cost)}</b>`},
        {k: "est_value", t: "Выставлен", r: 1, title: "цена выставления в боте", h: t => t.sell_ts ? money(t.sale_price) : t.est_value ? money(t.est_value) : '<span class="dim">нет</span>'},
        {k: "fair_now", t: "Рынок", r: 1, title: "медиана реальных продаж модели (с этим фоном), как в боте",
          h: t => t.sell_ts ? "—" : t.fair_now ? money(t.fair_now) + (t.list_price && t.list_price > t.fair_now * 1.05 ? ' <span class="tag warn" title="выставлен дороже рынка">дорого</span>' : "") : `<span class="dim" title="${esc(t.fair_note || "")}">нет</span>`},
        {k: "unrealized", t: "Прибыль", r: 1, v: t => t.net_profit ?? t.unrealized, h: t => `<span class="${pnlCls(t.net_profit ?? t.unrealized)}">${money(t.net_profit ?? t.unrealized, {sign: true})}</span>`},
        {k: "holding", t: "Держим", v: t => t.holding ?? t.duration, h: t => dur(t.holding ?? t.duration)},
        {k: "state", t: "Статус", h: t => statusTag(t)},
      ]});
    } else {
      const sorted = [...rows].sort((a, b) => (b.sell_ts || b.buy_ts) - (a.sell_ts || a.buy_ts));
      box.innerHTML = `<div class="card"><div class="rows">${sorted.map((t, i) => rrow(t, {i, attr: "pt", title: giftName(t.collection, tradeNum(t)), backdrop: tradeBd(t),
        sub: `${esc(t.model || "без модели")} · ${stripTags(statusTag(t))} · ${dur(t.holding ?? t.duration)}`,
        right: `<b class="${pnlCls(t.net_profit ?? t.unrealized)}">${money(t.net_profit ?? t.unrealized, {sign: true})}</b><small>куплен за ${money(t.cost)}</small>`})).join("")}</div></div>`;
      wireRows(box, "pt", sorted, t => openTrade(t, d.offers));
    }
  };
  $("#pf-q", el).oninput = e => { fs.q = e.target.value; flip(el, draw); };
  wireSeg(el, "pf-s", v => { fs.status = v; flip(el, draw); });
  draw();
  wireStress(el,d.trades);
  wireOffers($("#pf-off", el), off);
}

/* ============================== Сделки ============================== */
async function pageTrades(el) {
  const fs = fstate("trades", {kind: "all", col: "", period: "all", sort: "buy_ts", dir: -1});
  const d = await api("trades");
  const T = (d.trades || []).filter(t => t.mode === "real");
  const since = fs.period === "all" ? 0 : nowS() - +fs.period * 86400;
  const C = T.filter(t => t.confirmed && t.sell_ts && Number.isFinite(t.net_profit) && t.sell_ts >= since && t.sell_ts <= nowS()).sort((a, b) => a.sell_ts - b.sell_ts);
  const estimated = C.filter(t=>t.sale_estimated).length;
  const wins = C.filter(t => t.net_profit > 0);
  const invested = sum(C.map(t => t.cost + t.buy_fee)), realized = sum(C.map(t => t.net_profit));
  const cols = [...new Set(T.map(t => t.collection))].sort();
  el.innerHTML = `${masthead("Покупки, продажи и результат", "Сделки", seg("tr-p", [["1", "24 ч"], ["7", "7 дн"], ["30", "30 дн"], ["all", "всё время"]], fs.period))}
    <div class="kpis">
      ${kpi("Прибыль", (estimated?"≈ ":"")+money(realized, {sign: true}), `${C.length} ${plural(C.length, "продажа", "продажи", "продаж")}${estimated?`, по оценке — ${estimated}`:", после комиссий"}`, {cls: pnlCls(realized)})}
      ${kpi("Доля прибыльных", C.length ? pct(wins.length / C.length * 100, 0, false) : "—", C.length ? `${wins.length} из ${C.length} в плюсе` : "")}
      ${kpi("ROI", invested ? pct(realized / invested * 100) : "—", "прибыль к вложенному", {cls: pnlCls(realized)})}
      ${kpi("Средний срок", C.length ? dur(sum(C.map(t => t.duration)) / C.length) : "—", "от покупки до продажи")}
    </div>
    ${C.length < MIN_CLOSED ? `<div class="card pad progress"><div class="sub2">Графики появятся, когда за период будет ${MIN_CLOSED} продаж: сейчас ${C.length}.</div>${meterRow("Продажи за период", C.length, MIN_CLOSED)}</div>`
      : `<div class="grid g2">${panel("Накопленная прибыль", chartBox("an-0", "sm"))}${panel("Прибыль по дням", chartBox("an-1", "sm"))}</div>`}
    <div class="filters" style="margin-top:18px">
      ${seg("tr-k", [["all", "Все"], ["buy", "Держим"], ["sell", "Проданные"], ["win", "В плюс"], ["loss", "В минус"]], fs.kind)}
      <select id="tr-col" aria-label="Коллекция"><option value="">Все коллекции</option>${cols.map(c => `<option ${fs.col === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
      <span style="flex:1"></span><button class="btn sm" id="tr-csv" type="button">${ic("download")}CSV</button>
    </div>
    <div id="tr-t"></div>
    <section class="sec">${more("tr-more", "Подробная аналитика", "ещё показатели и графики за период")}</section>`;
  const filtered = () => {
    const when = t => fs.kind === "buy" ? t.buy_ts : ["sell", "win", "loss"].includes(fs.kind) ? t.sell_ts : (t.sell_ts || t.buy_ts);
    return T.filter(t => (!fs.col || t.collection === fs.col) && (when(t) || 0) >= since &&
      (fs.kind === "all" || (fs.kind === "buy" && isHeld(t)) || (fs.kind === "sell" && t.sell_ts) || (fs.kind === "win" && t.net_profit > 0) || (fs.kind === "loss" && t.net_profit < 0)));
  };
  const draw = () => {
    const rows = filtered(), box = $("#tr-t", el);
    if (!rows.length) { box.innerHTML = `<div class="card">${empty("Сделок нет", "под выбранные фильтры ничего не подходит")}</div>`; return; }
    if (WIDE.matches) {
      box.innerHTML = `<div class="card" id="tr-tt"></div>`;
      table($("#tr-tt", box), {state: fs, rows, onRow: t => openTrade(t, d.offers), cols: [
        {k: "collection", t: "Подарок", h: t => giftCell(t.slug, giftName(t.collection, tradeNum(t)).replace(/<[^>]+>/g, " "), t.model, tradeBd(t))},
        {k: "cost", t: "Покупка", r: 1, h: t => `<b>${money(t.cost)}</b>`},
        {k: "sale_price", t: "Продажа", r: 1, h: t => money(t.sale_price)},
        {k: "net_profit", t: "Прибыль", r: 1, title: "чистая, после комиссий", h: t => `<span class="${pnlCls(t.net_profit)}">${t.sale_estimated?"≈ ":""}${money(t.net_profit, {sign: true})}</span>`},
        {k: "roi", t: "ROI", r: 1, h: t => `<span class="${pnlCls(t.roi)}">${pct(t.roi)}</span>`},
        {k: "buy_ts", t: "Куплен", h: t => t.confirmed ? dt(t.buy_ts, true) : `<span class="dim" title="покупки не было">попытка ${dt(t.buy_ts, true)}</span>`},
        {k: "sell_ts", t: "Продан", h: t => dt(t.sell_ts, true)},
        {k: "market", t: "Площадка", h: t => esc(marketName(t.market))},
        {k: "state", t: "Статус", h: t => statusTag(t)},
      ]});
    } else {
      const sorted = [...rows].sort((a, b) => (b.sell_ts || b.buy_ts) - (a.sell_ts || a.buy_ts));
      box.innerHTML = `<div class="card"><div class="rows">${sorted.map((t, i) => rrow(t, {i, attr: "tt", title: giftName(t.collection, tradeNum(t)), backdrop: tradeBd(t),
        sub: `${esc(t.model || "без модели")} · ${t.sell_ts ? "продан " + dd(t.sell_ts) : stripTags(statusTag(t))}`,
        right: t.sell_ts ? `<b class="${pnlCls(t.net_profit)}">${money(t.net_profit, {sign: true})}</b>${nearZero(t.net_profit)}<small>${money(t.cost)} → ${money(t.sale_price)} · ${pct(t.roi, 1)}</small>`
          : `<b>${money(t.cost)}</b><small>${isHeld(t) ? "держим " + dur(t.holding) : dd(t.buy_ts)}</small>`})).join("")}</div></div>`;
      wireRows(box, "tt", sorted, t => openTrade(t, d.offers));
    }
  };
  wireSeg(el, "tr-k", v => { fs.kind = v; flip($("#tr-t", el), draw); });
  wireSeg(el, "tr-p", v => { fs.period = v; render({quiet: true, why: "user"}); });
  $("#tr-col", el).onchange = e => { fs.col = e.target.value; flip($("#tr-t", el), draw); };
  $("#tr-csv", el).onclick = () => exportCSV(filtered());
  draw();
  if (C.length >= MIN_CLOSED) {
    const dayK = x => x.toLocaleDateString("ru-RU", {day: "2-digit", month: "2-digit"});
    let cum = 0;
    lineChart("an-0", C.map(t => dayK(new Date(t.sell_ts * 1000))), C.map(t => (cum += t.net_profit)), {color: "--up"});
    const g = new Map(); for (const t of C) { const k = dayK(new Date(t.sell_ts * 1000)); g.set(k, (g.get(k) || 0) + t.net_profit); }
    barPnL("an-1", [...g.keys()], [...g.values()]);
  }
  wireMore(el, {"tr-more": body => analyticsMore(body, T, C, since)});
}
function exportCSV(rows) {
  const iso = ts => ts ? new Date(ts * 1000).toISOString() : "";
  const head = ["gift_id", "collection", "model", "title", "buy_price_ton", "sale_price_ton", "buy_fee_ton", "sell_fee_ton", "net_profit_ton", "roi_pct", "bought_at", "sold_at", "duration_h", "discount_pct", "status", "source"];
  /* дроби с запятой: русский Excel читает «1.23» как дату */
  const lines = [head.join(";")].concat(rows.map(t => [t.gift_id, t.collection, t.model, t.title, t.cost, t.sale_price, t.buy_fee, t.sell_fee, t.net_profit, t.roi, iso(t.buy_ts), iso(t.sell_ts), t.duration != null ? Math.round(t.duration / 36) / 100 : "", t.discount, t.sell_ts ? "sold" : (t.state || ""), t.source]
    .map(v => { const s = v == null ? "" : typeof v === "number" ? String(v).replace(".", ",") : String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(";")));
  const blob = new Blob(["﻿" + lines.join("\n")], {type: "text/csv;charset=utf-8"});
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `trades_${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(rows.length ? `Файл готов, строк: ${rows.length}` : "Под фильтр нет сделок: файл пустой");
}
/* бывшая страница «Аналитика»: остальные показатели и графики за выбранный период */
function analyticsMore(el, T, C, since) {
  const open = T.filter(isHeld);
  const wins = C.filter(t => t.net_profit > 0), losses = C.filter(t => t.net_profit < 0);
  const bought = T.filter(t => t.confirmed && t.buy_ts >= since), disc = bought.filter(t => t.discount != null);
  const unreal = sum(open.map(t => t.unrealized));
  el.innerHTML = `<div class="kpis">
      ${kpi("При продаже позиций", money(unreal, {sign: true}), "оценка, все открытые", {cls: pnlCls(unreal)})}
      ${kpi("Средняя прибыль", wins.length ? money(sum(wins.map(t => t.net_profit)) / wins.length, {sign: true}) : "—", "на сделку в плюс", {cls: wins.length ? "up" : "dim"})}
      ${kpi("Средний убыток", losses.length ? money(sum(losses.map(t => t.net_profit)) / losses.length, {sign: true}) : "—", "на сделку в минус", {cls: losses.length ? "down" : "dim"})}
      ${kpi("Средняя скидка", disc.length ? pct(sum(disc.map(t => t.discount)) / disc.length, 1, false) : "—", "при покупке")}
      ${kpi("Оборот", money(sum(C.map(t => t.sale_price)) + sum(bought.map(t => t.cost))), "покупки и продажи")}
    </div>
    ${C.length < MIN_CLOSED ? `<div class="sub2">Графики появятся после ${MIN_CLOSED} продаж за период (сейчас ${C.length}).</div>` : `<div class="grid g3">
      ${["Прибыль по неделям", "Прибыль по месяцам", "Доля прибыльных продаж", "Прибыль по коллекциям", "Прибыль по моделям", "Покупка и продажа по сделкам", "Срок удержания", "Распределение ROI"]
        .map((t, i) => panel(t, chartBox("an-" + (i + 2), "sm"), {hint: ["", "", "накопительно", "", "", CCY === "USD" && rate() ? "USD" : "TON", "часов", "%"][i]})).join("")}
    </div>`}`;
  if (C.length < MIN_CLOSED) return;
  const group = fmt => { const m = new Map(); for (const t of C) { const k = fmt(new Date(t.sell_ts * 1000)); m.set(k, (m.get(k) || 0) + t.net_profit); } return m; };
  const dayK = x => x.toLocaleDateString("ru-RU", {day: "2-digit", month: "2-digit"});
  const weekK = x => { const d = new Date(x); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return "нед " + dayK(d); };
  const monK = x => x.toLocaleDateString("ru-RU", {month: "short", year: "2-digit"});
  for (const [id, f] of [["an-2", weekK], ["an-3", monK]]) { const g = group(f); barPnL(id, [...g.keys()], [...g.values()]); }
  let w = 0; const wr = C.map((t, i) => { if (t.net_profit > 0) w++; return w / (i + 1) * 100; });
  const o = baseOpts(); o.scales.y.min = 0; o.scales.y.max = 100; o.scales.y.ticks.callback = v => v + "%"; o.plugins.tooltip.callbacks = {label: c => nf(0).format(c.raw) + "%"};
  mkChart("an-4", {type: "line", data: {labels: C.map(t => dayK(new Date(t.sell_ts * 1000))), datasets: [{data: wr, borderColor: css("--gold"), borderWidth: 2, pointRadius: 3, tension: .2}]}, options: o});
  const by = k => { const m = new Map(); for (const t of C) m.set(t[k] || "?", (m.get(t[k] || "?") || 0) + t.net_profit); return [...m].sort((a, b) => b[1] - a[1]).slice(0, 15); };
  const bc = by("collection"); hbar("an-5", bc.map(x => x[0]), bc.map(x => x[1]));
  const bm = by("model"); hbar("an-6", bm.map(x => x[0]), bm.map(x => x[1]));
  const T20 = [...C].sort((a, b) => a.sell_ts - b.sell_ts).slice(-20);
  const so = baseOpts(); so.interaction = {mode: "index", intersect: false};
  so.plugins.tooltip.callbacks = {title: c => T20[c[0].dataIndex].title, label: c => `${c.dataset.label}: ${tonTip(c)}`,
    footer: c => { const t = T20[c[0].dataIndex]; return `итог ${tipMoney(ccyVal(t.net_profit))} · ${dt(t.sell_ts)}`; }};
  mkChart("an-7", {type: "bar", data: {labels: T20.map(t => (t.model || t.collection || "").slice(0, 12)), datasets: [
    {label: "покупка", data: T20.map(t => ccyVal(t.cost)), backgroundColor: css("--line-2"), borderRadius: 4, maxBarThickness: 18},
    {label: "продажа", data: T20.map(t => ccyVal(t.sale_price)), backgroundColor: T20.map(t => t.net_profit >= 0 ? css("--up") : css("--down")), borderRadius: 4, maxBarThickness: 18}]},
    options: withCcyAxis(so)});
  const hb = bucket(C.filter(t => t.duration != null).map(t => t.duration / 3600), [0, 1, 6, 12, 24, 48, 96, 168, Infinity]); histo("an-8", hb.labels, hb.counts, "--gold", n => cnt(n, "сделка", "сделки", "сделок"));
  const rb = bucket(C.map(t => t.roi), [-Infinity, -10, 0, 5, 10, 20, 50, Infinity]);
  rb.labels = rb.labels.map(l => l.replace("-Infinity–", "< ")); histo("an-9", rb.labels, rb.counts, "--up", n => cnt(n, "сделка", "сделки", "сделок"));
}

/* ============================== Настройки ============================== */
const STAGES = [
  ["seen", "Новых лотов в ленте"], ["prefilter", "Отсеяны предфильтром", 1], ["checked", "Проверены полностью"],
  ["candidate", "Прошли первую оценку"], ["no_fair", "Нет справедливой цены", 1], ["history", "Отсеяны по истории продаж", 1],
  ["risk", "Высокий риск", 1], ["class_c", "Слабая оценка (класс C)", 1], ["signal", "Сигналов отправлено"], ["refused", "Автопокупка отказала", 1],
  ["would_buy", "Купил бы (пробный режим)"], ["bought", "Куплено"], ["buy_failed", "Покупка не прошла", 1]];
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
    ${row("Лимит на сутки", `${cnt(L.max_buys_day ?? s.MAX_BUYS_PER_DAY, "покупка", "покупки", "покупок")} · ${num(L.max_spend_day ?? s.MAX_SPEND_PER_DAY_TON, 0)} TON`)}
    ${F.on === undefined ? "" : row("Справедливая цена", F.on ? `медиана продаж ${F.by_backdrop ? "модели с этим фоном" : "модели"} за ${num(F.days, 0)} дн` : '<span class="down">выключена</span>')}
    ${F.on ? row("Без цены, если", `продаж меньше ${F.min_sales} · разброс больше ${num(F.max_spread, 0)}% · за сутки −${num(F.fall_pct, 0)}% и больше`) : ""}
  </div><div class="sub2" style="margin-top:10px">Меняются командой <span class="mono">/set</span> в Telegram. Остановить покупки: <span class="mono">/set AUTOBUY 0</span>.</div>`;
}
function funnelHtml(f) {
  if (!f) return empty("Воронки пока нет", "Бот присылает её раз в 5 минут");
  const St = f.stages || {}, seen = St.seen || 0;
  return STAGES.filter(([k, , drop]) => !drop || St[k]).map(([k, label, drop]) => {
    const n = St[k] || 0, w = seen && n ? Math.max(2, Math.log10(n + 1) / Math.log10(seen + 1) * 100) : 0;
    const why = (f.reasons?.[k] || []).slice(0, 3).map(([r, c]) => `<div class="fn-why">${esc(r)} <span class="dim">× ${c}</span></div>`).join("");
    return `<div class="fn ${drop ? "drop" : ""}"><div class="fn-h"><span>${label}</span><b class="num">${num(n, 0)}</b></div><div class="fn-bar"><span style="width:${w}%"></span></div>${why}</div>`;
  }).join("");
}
function qualityHtml(signals) {
  const grp = list => {
    const done = list.filter(s => s.checked24), pn = done.map(s => s.pnl24).filter(x => x != null);
    return {n: list.length, done: done.length, hit: done.filter(s => s.hit24).length, mean: pn.length ? sum(pn) / pn.length : null, total: sum(pn)};
  };
  const now = grp(signals.filter(s => s.new_rules)), old = grp(signals.filter(s => !s.new_rules));
  const block = (label, g) => `<div class="q-b"><div class="q-h">${label} <span class="dim">· ${cnt(g.n, "сигнал", "сигнала", "сигналов")}, проверено ${num(g.done, 0)}</span></div>
    <div class="q-row"><div><div class="dim">сработали</div><b class="num">${g.done ? pct(g.hit / g.done * 100, 0, false) : "—"}</b></div>
    <div><div class="dim">в среднем</div><b class="num ${pnlCls(g.mean)}">${g.mean == null ? "—" : money(g.mean, {sign: true})}</b></div>
    <div><div class="dim">итого</div><b class="num ${pnlCls(g.total)}">${g.done ? money(g.total, {sign: true}) : "—"}</b></div></div></div>`;
  return `${block("По текущим правилам", now)}${block("До них", old)}
    <div class="sub2" style="margin-top:8px">«Сработал» - за 24 ч модель продалась не дешевле нашей цены перепродажи. Итог - если бы купили каждый сигнал.${now.done ? "" : " По текущим правилам первые проверки появятся через сутки после первых сигналов."}</div>`;
}
function backtestSection(el, bt) {
  if (!bt || !bt.ready) { el.innerHTML = `<div class="card">${stateBox("empty", "Бэктест ещё не посчитан", "Панель считает его раз в сутки на копии базы")}</div>`; return; }
  const lim = `${cnt(bt.limits?.buys_day ?? 5, "покупка", "покупки", "покупок")} / ${num(bt.limits?.spend_day ?? 60, 0)} TON в сутки, до ${num(bt.limits?.max_buy ?? 20, 0)} TON за лот`;
  const blocks = [];
  const exits = [
    {k: "open_trades", t: "Открыто", r: 1, h: r => r.open_trades == null ? "—" : num(r.open_trades, 0)},
    {k: "frozen_ton", t: "В остатке", r: 1, h: r => r.frozen_ton == null ? "—" : money(r.frozen_ton)},
    {k: "net_ton", t: "Закрытые, итог", r: 1, h: r => r.open_trades == null || r.net_ton == null ? "—" : money(r.net_ton, {sign:true})}
  ];
  const sCols = [
    {k: "title", t: "Стратегия", h: r => `<b>${esc(r.title)}</b>`},
    {k: "trades", t: "Сделок", r: 1, h: r => num(r.trades, 0)}, {k: "per_day", t: "В день", r: 1, h: r => num(r.per_day, 1)},
    {k: "win_pct", t: "В плюсе", r: 1, h: r => r.win_pct == null ? "—" : pct(r.win_pct, 0, false)},
    {k: "median_roi", t: "Медиана ROI", r: 1, h: r => `<span class="${pnlCls(r.median_roi)}">${r.median_roi == null ? "—" : pct(r.median_roi)}</span>`},
    ...exits,
    {k: "max_drawdown_ton", t: "Макс. просадка", r: 1, h: r => `<span class="down">${money(r.max_drawdown_ton)}</span>`},
    {k: "peak_capital_ton", t: "Пик капитала", r: 1, h: r => r.peak_capital_ton != null ? money(r.peak_capital_ton) : "—"},
    {k: "ton_days", t: "TON·дни", r: 1, h: r => r.ton_days != null ? num(r.ton_days, 0) : "—"},
    {k: "profit_per_ton_day", t: "На TON·день", r: 1, h: r => r.profit_per_ton_day == null ? "—" : num(r.profit_per_ton_day, 3)}];
  if ((bt.strategies || []).length) {
    blocks.push([`Стратегии, оптимистично (${lim})`, bt.strategies.concat(bt.combined ? [bt.combined] : []), sCols]);
    if ((bt.pessimistic?.strategies || []).length) blocks.push([`Стратегии, пессимистично (${num((bt.pessimistic.miss_rate || 0) * 100, 0)}% лотов перехватывают, продажа по p25)`, bt.pessimistic.strategies.concat(bt.pessimistic.combined ? [bt.pessimistic.combined] : []), sCols]);
  }
  const vCols = [
    {k: "threshold", t: "Порог выгоды", r: 1, h: r => `от ${r.threshold}%`}, {k: "per_day", t: "Сделок в день", r: 1, h: r => num(r.per_day, 1)},
    {k: "hit_pct", t: "Продано по цели", r: 1, h: r => pct(r.hit_pct, 0, false)},
    {k: "mean_ton", t: "В среднем", r: 1, h: r => `<span class="${pnlCls(r.mean_ton)}">${money(r.mean_ton, {sign: true})}</span>`},
    {k: "median_roi", t: "Медиана ROI", r: 1, h: r => `<span class="${pnlCls(r.median_roi)}">${pct(r.median_roi)}</span>`},
    ...exits,
    {k: "total_ton", t: "С уценкой остатков", r: 1, h: r => `<b class="${pnlCls(r.total_ton)}">${money(r.total_ton, {sign: true})}</b>`}];
  const nStrat = blocks.length;
  for (const v of bt.variants || []) blocks.push([v.name, v.rows, vCols]);
  el.innerHTML = `<div class="sub2" style="margin-bottom:6px">${dt(bt.at)} · ${cnt(bt.sales, "продажа", "продажи", "продаж")} за ${num(bt.days, 0)} дн</div>` +
    blocks.map((b, i) => `<div class="bt-h">${esc(b[0])}</div><div class="card" id="bt-${i}"></div>${i === nStrat - 1 && bt.assumptions ? `<div class="sub2" style="margin-top:8px">${esc(bt.assumptions)}</div>` : ""}`).join("") +
    `<div class="sub2" style="margin-top:12px">Симуляция. Чужие сделки не гарантируют исполнение заявок бота. В итог закрытых позиций входят только расчётные выходы. Открытые покупки показаны по себестоимости.</div>`;
  blocks.forEach((b, i) => table($("#bt-" + i, el), {state: fstate("bt-" + i, {sort: null, dir: -1}), rows: b[1], cols: b[2]}));
}
const EV = {
  gift_detected: ["Найден лот", "zap", "info"], purchase: ["Покупка", "cart", "ok"], sale: ["Продажа", "coin", "ok"],
  offer: ["Оффер", "mail", "info"], api_error: ["Ошибка API", "alert", "bad"], rate_limit: ["Лимит запросов", "alert", "warn"],
  refused: ["Не купил", "x", ""], warning: ["Предупреждение", "alert", "warn"], auth: ["Вход MRKT", "lock", "ok"], bot_started: ["Бот запущен", "play", "ok"],
  bot_stopped: ["Бот остановлен", "stop", "warn"], db_backup: ["Бэкап базы", "db", "ok"],
};
function renderFeed(el, events) {
  const f = store.get("feed-filter2", "trade");   // по умолчанию только торговля, без служебных строк лога
  const rows = events.filter(e => f === "all" || (f === "trade" ? ["purchase", "sale", "offer", "gift_detected", "refused"].includes(e.type) : ["api_error", "rate_limit", "warning"].includes(e.type)));
  el.innerHTML = `<div style="padding:14px 16px 4px">${seg("feed-seg", [["all", "Все"], ["trade", "Торговля"], ["err", "Ошибки"]], f)}</div>` +
    (rows.length ? rows.slice(0, 150).map(e => {
      const [name, icon, cls] = EV[e.type] || [e.type, "help", ""];
      return `<div class="ev"><div class="t" title="${dt(e.ts)}">${tm(e.ts)}<br>${dd(e.ts)}</div>
        <div class="i ${e.status === "ban" ? "bad" : cls}">${ic(icon)}</div>
        <div style="min-width:0"><div class="txt">${esc(e.text)}</div><div class="meta">${name}${e.http ? ` · HTTP ${e.http}` : ""}${e.repeat ? ` · повторялось ${cnt(e.repeat, "раз", "раза", "раз")} с ${tm(e.first_ts)}` : ""} · <span class="src">${e.source === "db" ? "база" : "лог"}</span></div></div>
        <div class="p">${e.price != null ? money(e.price) : ""}${e.pct != null ? `<div class="up" style="font-size:12px">${pct(e.pct)}</div>` : ""}</div></div>`;
    }).join("") : empty("Событий нет"));
  wireSeg(el, "feed-seg", v => { store.set("feed-filter2", v); renderFeed(el, events); });
}
function groupEndpoints(list) {
  const m = new Map();
  for (const [k, n] of list) { const g = k.replace(/\/gift\/[^/?]+$/, "/gift/*"); m.set(g, (m.get(g) || 0) + n); }
  return [...m].sort((a, b) => b[1] - a[1]);
}
/* техническое состояние (свёрнутый блок в «Настройках») */
function systemSection(el, s) {
  const stIc = {ok: ["ok", "up"], bad: ["x", "down"], warn: ["alert", "dim"], unknown: ["help", "dim"]};
  const mr = s.mrkt || {}, db = s.db || {};
  const HTTP = {"403": "доступ запрещён", "429": "слишком много запросов", "502": "ошибка шлюза", "503": "сервис недоступен", "404": "не найдено", "401": "нет входа", "405": "метод не разрешён"};
  el.innerHTML = `
    ${mrktPaused(s) ? banner("warn", `<b>${esc(s.mrkt_paused.text)}</b>. ${esc(s.mrkt_paused.detail)}.`) : ""}
    ${hasMrkt() && mr.status === "banned" ? banner("bad", `<b>MRKT: аккаунт заблокирован</b> (первый 403 banned ${dt(mr.first_ban)}, последний ${dt(mr.last_ban?.[0])}). ${mr.auth_attempts_after_ban > 1 ? `После бана в логе ещё <b>${mr.auth_attempts_after_ban}</b> ${plural(mr.auth_attempts_after_ban, "попытка", "попытки", "попыток")} входа: бот должен был остановить все запросы к MRKT до ручного вмешательства. Это нужно исправить в коде бота.` : ""}`) : ""}
    <div class="kpis">
      ${kpi("Бот", `<span class="dot ${s.bot?.running ? "ok" : "bad"}"></span> ${s.bot?.running == null ? "нет данных" : s.bot.running ? "работает" : "остановлен"}`, `лог: ${ago(s.bot?.log_mtime)}`, {title: s.bot?.rule || ""})}
      ${kpi("Площадки", esc(marketsLabel()), "из настроек бота")}
      ${mrktPaused(s) ? kpi("MRKT", '<span class="gold">на паузе</span>', "ждём ответа поддержки") : ""}
      ${hasMrkt() ? kpi("MRKT", mr.status === "banned" ? '<span class="down">заблокирован</span>' : mr.status === "ok" ? '<span class="up">вход есть</span>' : "неизвестно", mr.last_ban ? `403 ${ago(mr.last_ban[0])}` : "") +
        kpi("Последний вход", mr.last_auth ? tm(mr.last_auth) : "—", mr.last_auth ? dt(mr.last_auth) : "") +
        kpi("Последний успешный запрос", mr.last_ok_request ? tm(mr.last_ok_request) : "—", "по логу") : ""}
      ${kpi("База", db.exists ? '<span class="up">доступна</span>' : '<span class="down">нет файла</span>', db.mtime ? `изменена ${ago(db.mtime)}` : "")}
      ${kpi("Последний бэкап", db.last_backup ? tm(db.last_backup) : "—", db.last_backup ? dt(db.last_backup) : "")}
    </div>
    <div class="grid g2">
      ${panel("Защита и безопасность", (s.safety || []).map(x => { const [i, c] = stIc[x.state] || stIc.unknown; return `<div class="check">${ic(i, c)}<div><b>${esc(x.name)}</b><div class="d">${esc(x.detail)}</div></div></div>`; }).join("") || empty("Нет данных"))}
      ${panel("Последняя ошибка", s.last_error ? `<div class="kv"><div class="k">Когда</div><div class="v">${dt(s.last_error[0])}</div><div class="k">Уровень</div><div class="v">${esc(s.last_error[1])}</div><div class="k">Поток</div><div class="v">${esc(s.last_error[2])}</div></div><div class="mono errtxt">${esc(s.last_error[3])}</div>` : empty("Ошибок нет"))}
      ${panel("HTTP-коды в логе", Object.keys(s.http || {}).length ? `<div class="kv">${Object.entries(s.http).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<div class="k"><span class="tag ${k >= 500 ? "warn" : k >= 400 ? "down" : "up"}">${k}</span> ${HTTP[k] || ""}</div><div class="v">${num(n, 0)}</div>`).join("")}</div>` : empty("Кодов нет"), {hint: esc(s.requests_accounting || "")})}
      ${panel("Активность потоков бота", `<div class="kv">${(s.threads || []).slice(0, 14).map(([k, n]) => `<div class="k mono">${esc(k)}</div><div class="v">${num(n, 0)}</div>`).join("")}</div>`, {hint: "строк в логе по потокам"})}
      ${panel("Запросы по адресам", (s.endpoints || []).length ? `<div class="kv">${groupEndpoints(s.endpoints).map(([k, n]) => `<div class="k mono ell">${esc(k)}</div><div class="v">${num(n, 0)}</div>`).join("")}</div>` : empty("Нет данных"), {hint: "только запросы, попавшие в лог"})}
      ${panel("База данных", `<div class="kv">
        <div class="k">Размер</div><div class="v">${db.size ? num(db.size / 1048576, 1) + " МБ" : "—"}</div>
        <div class="k">Копия для панели</div><div class="v">${db.snapshot_at ? tm(db.snapshot_at) : "—"}</div>
        ${Object.entries(db.tables || {}).map(([k, n]) => `<div class="k mono">${esc(k)}</div><div class="v">${num(n, 0)}</div>`).join("")}
      </div>${db.snapshot_error ? banner("bad", esc(db.snapshot_error)) : ""}`, {hint: "панель читает копию, оригинал не меняется"})}
    </div>`;
}
/* все параметры бота (только просмотр) */
function paramsSection(el, s) {
  const fs = fstate("params", {q: ""});
  const V = s.values || {}, SN = {override: "изменено через /set", default: "по умолчанию", ".env": "файл .env"};
  const SRC = Object.fromEntries(Object.entries(s.source || {}).map(([k, v]) => [k, SN[v] || v]));
  const val = f => { const v = V[f.key]; if (v == null) return '<span class="dim">—</span>'; if (f.type === "bool") return v ? '<span class="tag up">вкл</span>' : '<span class="tag">выкл</span>'; return `<span class="mono">${esc(v)}</span>`; };
  el.innerHTML = `<div class="sub2" style="margin-bottom:12px">Меняются командой <span class="mono">/set КЛЮЧ значение</span> в Telegram, из панели - нет. Ключи и токены из .env панель не показывает.</div>
    <div class="grid g2">
      ${panel("Аккаунт", `<div class="kv">
        <div class="k">Площадки</div><div class="v">${esc(marketsLabel())}</div>
        <div class="k">Автопокупка</div><div class="v">${V.AUTOBUY ? "вкл" : "выкл"}</div>
        ${hasMrkt() ? `<div class="k">Покупки на MRKT</div><div class="v">${V.AUTOBUY_MRKT ? "вкл" : "выкл"}</div>` : ""}
        <div class="k">Учебный режим снайпера</div><div class="v">${V.SNIPER_DRY_RUN ? "вкл" : "выкл"}</div>
        <div class="k">Уведомления об офферах</div><div class="v">${V.OFFERS_NOTIFY == null ? "—" : V.OFFERS_NOTIFY ? "вкл" : "выкл"}</div>
      </div>`)}
      ${panel("Списки коллекций", `<div class="kv">
        <div class="k">Только эти (COLLECTIONS_ONLY)</div><div class="v">${esc(V.COLLECTIONS_ONLY || "все")}</div>
        <div class="k">Исключить (COLLECTIONS_SKIP)</div><div class="v">${esc(V.COLLECTIONS_SKIP || "нет")}</div>
        <div class="k">Снайпер: разрешено (SNIPER_ALLOW)</div><div class="v">${esc(V.SNIPER_ALLOW || "все")}</div>
      </div>`)}
    </div>
    <div class="filters" style="margin-top:8px"><label class="search">${ic("search")}<input id="pr-q" placeholder="Параметр или ключ" value="${esc(fs.q)}" autocomplete="off"></label><span class="sub2">${cnt((s.fields || []).length, "параметр", "параметра", "параметров")}</span></div>
    <div id="pr-g"></div>`;
  const draw = () => {
    const q = fs.q.trim().toLowerCase(), groups = {};
    for (const f of s.fields || []) if (!q || (f.label + " " + f.key).toLowerCase().includes(q)) (groups[f.group] = groups[f.group] || []).push(f);
    const G = Object.entries(groups), box = $("#pr-g", el);
    if (!G.length) { box.innerHTML = `<div class="card">${empty("Ничего не нашлось")}</div>`; return; }
    box.innerHTML = G.map(([g], i) => `<div class="bt-h">${esc(g)}</div><div class="card" id="pr-${i}"></div>`).join("");
    G.forEach(([g, list], i) => table($("#pr-" + i, box), {state: fstate("pr-" + g, {sort: null, dir: -1}), rows: list, pageSize: 200, cols: [
      {k: "label", t: "Параметр", cls: "strong wrap"},
      {k: "key", t: "Ключ", h: f => `<span class="mono dim">${esc(f.key)}</span>`},
      {k: "val", t: "Значение", r: 1, v: f => V[f.key], h: val},
      {k: "src", t: "Откуда", v: f => SRC[f.key], h: f => `<span class="src">${esc(SRC[f.key] || "—")}</span>`},
      {k: "min", t: "Допустимо", r: 1, h: f => f.min != null ? `<span class="dim">${f.min} … ${f.max}</span>` : ""},
    ]}));
  };
  $("#pr-q", el).oninput = e => { fs.q = e.target.value; draw(); };
  draw();
}
async function pageSettings(el) {
  const [a, sys, au] = await Promise.all([api("autobuy"), api("system"), authMe()]);
  const S0 = a.status || {}, L = S0.limits || {}, F = S0.fair || {}, today = S0.today || a.today_db || {};
  const bal = S0.balance?.portals, maxBuys = L.max_buys_day ?? a.settings?.MAX_BUYS_PER_DAY, maxSpend = L.max_spend_day ?? a.settings?.MAX_SPEND_PER_DAY_TON;
  const lowBal = a.mode === "live" && bal != null && bal < ((L.price_range || [2])[0]);
  const refresh = store.get("refresh2", 5), mr = sys.mrkt || {}, th = store.get("theme", "dark");
  el.innerHTML = `${masthead("Состояние бота и параметры покупки", "Настройки")}
    ${mrktPaused(sys) ? banner("warn", `<b>${esc(sys.mrkt_paused.text)}</b>. ${esc(sys.mrkt_paused.detail)}.`) : ""}
    ${hasMrkt() && mr.status === "banned" ? banner("bad", `<b>MRKT: аккаунт заблокирован</b> (последний 403 ${dt(mr.last_ban?.[0])}). Подробности - в «Техническое состояние».`) : ""}
    <div class="kpis">
      ${kpi("Бот", `<span class="dot ${sys.bot?.running ? "ok" : "bad"}"></span> ${sys.bot?.running == null ? "нет данных" : sys.bot.running ? "работает" : "остановлен"}`, `лог обновлён ${ago(sys.bot?.log_mtime)}`)}
      ${kpi("Режим", modeTag(a.mode), META?.demo ? "без покупок" : a.mode === "live" ? "реальные средства" : a.mode === "paused" ? "на паузе" : "только «купил бы»")}
      ${kpi("Баланс Portals", bal == null ? "—" : money(bal), S0.balance?.error ? esc(S0.balance.error) : S0.balance?.ts ? "проверен " + ago(S0.balance.ts) : "бот не прислал", {cls: lowBal ? "down" : ""})}
      ${kpi("Покупок за сутки", `${num(today.buys || 0, 0)} <span class="dim">/ ${num(maxBuys, 0)}</span>`, gauge(today.buys, maxBuys))}
      ${kpi("Потрачено за сутки", `${money(today.spent || 0)} <span class="dim">/ ${money(maxSpend, {d: 0})}</span>`, gauge(today.spent, maxSpend))}
    </div>
    <div class="grid g2">
      ${panel("Правила покупки", rulesHtml(a, L, F), {hint: S0.rules ? `версия «${esc(S0.rules)}» с ${dt(S0.rules_since)}` : ""})}
      ${panel("Панель", `<div class="kv ctl">
        <div class="k">Валюта</div><div class="v">${seg("st-ccy", [["USD", "USD"], ["TON", "TON"]], CCY)}</div>
        <div class="k">Тема</div><div class="v">${seg("st-theme", [["auto", "Авто"], ["dark", "Тёмная"], ["light", "Светлая"]], th)}</div>
        <div class="k">Анимации</div><div class="v">${seg("st-motion", [["on", "Вкл"], ["auto", "Как в системе"], ["off", "Выкл"]], motionPref())}</div>
        <div class="k">Обновление</div><div class="v"><select id="st-ref" aria-label="Обновление">${[[0, "вручную"], [5, "каждые 5 с"], [10, "каждые 10 с"], [30, "каждые 30 с"], [60, "каждую минуту"]].map(([k, t]) => `<option value="${k}" ${refresh == k ? "selected" : ""}>${t}</option>`).join("")}</select></div>
        <div class="k">Курс TON/USD</div><div class="v">${rate() ? "$" + num(rate(), 3) : '<span class="dim">недоступен</span>'}</div>
        <div class="k k-keys">Клавиши</div><div class="v keys"><kbd>1</kbd>–<kbd>5</kbd> разделы · <kbd>/</kbd> поиск · <kbd>C</kbd> валюта · <kbd>T</kbd> тема · <kbd>R</kbd> обновить · <kbd>Esc</kbd> закрыть</div>
        ${au?.enabled ? `<div class="k">Вход</div><div class="v"><div class="acts" style="margin-top:0;flex-wrap:wrap"><button class="btn sm" id="st-out" type="button">${ic("lock")}Выйти</button><button class="btn sm" id="st-out-all" type="button" style="white-space:normal;text-align:left">Выйти на всех устройствах</button></div><div class="sub2" style="margin-top:6px">${num(au.sessions, 0)} ${plural(au.sessions, "устройство", "устройства", "устройств")} с входом</div></div>` : ""}
        ${STATIC ? `<div class="k">Доступ к сайту</div><div class="v"><button class="btn sm" id="st-lock" type="button">${ic("lock")}Выйти</button></div>` : ""}
      </div>`)}
    </div>
    ${a.sniper_on ? `<div class="sub2" style="margin-top:8px">Ещё включён снайпер (Safe Sniper) со своими лимитами.</div>` : ""}
    <section class="sec">${secHead("", "Подробнее")}
      ${more("st-funnel", "Что делает бот", "воронка решений и качество сигналов")}
      ${more("st-offers", "Офферы бота")}
      ${more("st-events", "События", "покупки, продажи, ошибки")}
      ${more("st-signals", "Все сигналы", "с проверкой через 24 ч")}
      ${more("st-decisions", "Журнал решений", "почему бот не купил лот")}
      ${more("st-backtest", "Бэктест", "что было бы на реальных продажах")}
      ${more("st-system", "Техническое состояние", "площадки, ошибки, база")}
      ${more("st-params", "Все параметры бота", "только просмотр")}
    </section>`;
  if (!rate()) { const b = $('#st-ccy [data-k="USD"]', el); if (b) { b.disabled = true; b.title = "курс недоступен"; } }
  wireSeg(el, "st-ccy", v => setCcy(v));
  wireSeg(el, "st-theme", v => applyTheme(v, true, $("#st-theme button.on")));
  wireSeg(el, "st-motion", v => setMotion(v));
  if (STATIC) $("#st-lock", el).onclick = lockSite;
  if (au?.enabled) { $("#st-out", el).onclick = () => logout(false); $("#st-out-all", el).onclick = () => logout(true); }
  $("#st-ref", el).onchange = e => { store.set("refresh2", +e.target.value); setupRefresh(); toast("Сохранено"); };
  wireMore(el, {
    "st-funnel": async body => {
      const sig = await api("signals");
      const fs = fstate("funnel", {fwin: "24h"});
      body.innerHTML = `<div class="grid g2">
        ${panel("Воронка решений", `${seg("ab-fw", [["1h", "1 час"], ["24h", "24 часа"]], fs.fwin)}<div id="ab-funnel" style="margin-top:14px"></div>`, {hint: S0.ts ? "обновлено " + ago(S0.ts) : ""})}
        ${panel("Качество сигналов", qualityHtml(sig.signals || []), {hint: "проверка через 24 ч"})}</div>`;
      const drawFunnel = () => { $("#ab-funnel", body).innerHTML = funnelHtml(S0.funnel?.[fs.fwin]); };
      wireSeg(body, "ab-fw", v => { fs.fwin = v; drawFunnel(); });
      drawFunnel();
    },
    "st-offers": body => { body.innerHTML = offersBlock(S0.offers, {head: true}); wireOffers(body, S0.offers); },
    "st-events": async body => { const ev = await api("events?limit=200"); body.innerHTML = `<div class="card feed"></div>`; renderFeed($(".feed", body), ev.events || []); },
    "st-signals": async body => {
      const sig = await api("signals");
      const fs = fstate("signals", {q: "", newOnly: true, sort: "ts", dir: -1});
      body.innerHTML = `<div class="filters"><label class="search">${ic("search")}<input id="ab-q" placeholder="Коллекция, модель или фон" value="${esc(fs.q)}" autocomplete="off"></label>
        <label class="toggle"><input type="checkbox" id="ab-new" ${fs.newOnly ? "checked" : ""}>только по текущим правилам</label></div><div class="card" id="ab-t"></div>`;
      const draw = () => {
        const qq = fs.q.toLowerCase();
        const rows = (sig.signals || []).filter(s => (!fs.newOnly || s.new_rules) && (!qq || [s.collection, s.model, s.backdrop].join(" ").toLowerCase().includes(qq)));
        table($("#ab-t", body), {state: fs, rows, onRow: s => openGift(s.collection, s.model), pageSize: 50,
          empty: empty(fs.newOnly ? "По текущим правилам сигналов ещё не было" : "Сигналов нет"), cols: [
          {k: "title", t: "Подарок", h: s => giftCell(s.slug, s.collection, (s.model || "") + (s.number ? " · #" + s.number : ""), s.backdrop)},
          {k: "price", t: "Цена лота", r: 1, h: s => `<b>${money(s.price)}</b>`},
          {k: "est_value", t: "Перепродажа", r: 1, title: "цена перепродажи по оценке бота", h: s => money(s.est_value)},
          {k: "pct", t: "Прибыль", r: 1, h: s => `<span class="${pnlCls(s.pct)}">${pct(s.pct)}</span>`},
          {k: "pnl24", t: "Через 24 ч", r: 1, v: s => s.checked24 ? s.pnl24 : null,
            h: s => s.checked24 ? `${s.hit24 ? '<span class="tag up">сработал</span>' : '<span class="tag down">не сработал</span>'} <span class="${pnlCls(s.pnl24)}">${money(s.pnl24, {sign: true})}</span>` : '<span class="dim">ждём</span>'},
          {k: "ts", t: "Найден", h: s => dt(s.ts)},
          {k: "reasons", t: "Проверка", cls: "wrap", v: s => (s.reasons || []).length, h: s => (s.reasons || []).length ? s.reasons.map(r => `<span class="tag warn" title="${esc(r)}">${esc(r)}</span>`).join(" ") : '<span class="tag up">пройдена</span>'},
        ]});
      };
      $("#ab-q", body).oninput = e => { fs.q = e.target.value; fs.limit = 0; draw(); };
      $("#ab-new", body).onchange = e => { fs.newOnly = e.target.checked; fs.limit = 0; draw(); };
      draw();
    },
    "st-decisions": async body => {
      const dec = await api("decisions");
      const fs = fstate("decisions", {dq: "", sort: "ts", dir: -1});
      body.innerHTML = `<div class="filters"><label class="search">${ic("search")}<input id="ab-dq" placeholder="Название лота" value="${esc(fs.dq)}" autocomplete="off"></label></div><div class="card" id="ab-d"></div>`;
      const draw = () => {
        const qq = fs.dq.toLowerCase();
        table($("#ab-d", body), {state: fs, rows: (dec.decisions || []).filter(d => !qq || (d.title || "").toLowerCase().includes(qq)), pageSize: 30,
          empty: empty(qq ? "Такого лота в журнале нет" : "Журнал пуст"), cols: [
          {k: "ts", t: "Когда", h: d => dt(d.ts)},
          {k: "title", t: "Лот", cls: "strong wrap"},
          {k: "kind", t: "Решение", h: d => { const [t, c] = DECISION[d.kind] || [d.kind, ""]; return `<span class="tag ${c}">${esc(t)}</span>`; }},
          {k: "why", t: "Причина", cls: "wrap", h: d => `<span class="sub2">${esc(d.why)}</span>`},
        ]});
      };
      $("#ab-dq", body).oninput = e => { fs.dq = e.target.value; fs.limit = 0; draw(); };
      draw();
    },
    "st-backtest": async body => backtestSection(body, await api("backtest")),
    "st-system": body => systemSection(body, sys),
    "st-params": async body => paramsSection(body, await api("settings")),
  });
}

/* ============================== листы (телефон: снизу, тянуть вниз - закрыть; компьютер: справа) ============================== */
let SHEET_SEQ = 0;   // растёт при каждом открытии/закрытии: поздний ответ старого листа отбрасывается
const sheetOpen = () => $("#sheet").classList.contains("open");
/* пока лист открыт, Tab и чтец экрана не уходят на страницу под ним; закрытый лист тоже не ловит фокус */
let SHEET_FROM = null;
function sheetInert(open) { $("#sheet").inert = !open; [$(".top"), $("#alerts"), $("#page")].forEach(e => { e.inert = open; }); }
function openSheet(html) {
  const sh = $("#sheet"), first = !sheetOpen();
  if (first) SHEET_FROM = focusKey();
  destroySheetCharts();
  sh.innerHTML = `<div class="grab" aria-hidden="true"></div>${html}`;
  sh.style.transform = ""; sh.scrollTop = 0;
  if (MOTION) {
    if (first) {   // первое открытие: картина и блоки по очереди (не больше 5)
      const a = $(".sh-art .art", sh); if (a) a.animate({opacity: [0, 1], transform: ["scale(.96)", "none"]}, {duration: 440, easing: ease("ease-out"), fill: "backwards"});
      $$(".sh-b > *", sh).slice(0, 5).forEach((e, i) => e.animate({opacity: [0, 1], transform: ["translateY(10px)", "none"]}, {duration: 360, delay: 80 + i * 40, easing: ease("ease-out"), fill: "backwards"}));
    } else { const b = $(".sh-b", sh); if (b) b.animate({opacity: [0, 1]}, {duration: 200, easing: ease("ease-out")}); }   // догрузка внутри открытого листа
  }
  sh.classList.add("open"); $("#sheet-bg").classList.add("open"); sh.setAttribute("aria-hidden", "false");
  document.body.classList.add("noscroll"); sheetInert(true); sh.setAttribute("aria-label", $(".sh-head h2", sh)?.textContent || "Подробности");
  $$("[data-close]", sh).forEach(b => b.onclick = () => closeSheet());
  const c = $("[data-close]", sh); if (c) c.focus({preventScroll: true});
}
function closeSheet({fromRoute = false} = {}) {
  SHEET_SEQ++;
  const sh = $("#sheet"), was = sh.classList.contains("open");
  sh.classList.remove("open", "drag"); sh.style.transform = ""; $("#sheet-bg").classList.remove("open"); $("#sheet-bg").style.opacity = ""; sh.setAttribute("aria-hidden", "true");
  document.body.classList.remove("noscroll"); sheetInert(false);
  if (was) { focusBack(SHEET_FROM); SHEET_FROM = null; }
  destroySheetCharts();
  if (was && !fromRoute) clearDeep();
}
/* тянуть вниз за ручку/шапку (или за содержимое, когда оно прокручено к началу) */
/* лист идёт за пальцем; вверх - резинка; фон светлеет вместе с листом; закрытие по расстоянию (30%) или по скорости броска */
(function dragToClose() {
  const sh = $("#sheet"), bg = $("#sheet-bg");
  let y0 = null, dy = 0, fromBody = false, live = false, H = 1, S = [];
  const narrow = () => innerWidth < 761;
  const rubber = d => d >= 0 ? d : -(1 - 1 / (-d * .55 / H + 1)) * H * .15;
  const down = (y, body) => {
    if (!narrow() || !sheetOpen() || (body && sh.scrollTop > 0)) return;
    y0 = y; dy = 0; fromBody = body; live = false; H = sh.offsetHeight || 1; S = [{y, t: performance.now()}];
  };
  const move = (y, e) => {
    if (y0 == null) return;
    const raw = y - y0;
    if (fromBody && !live) { if (raw < -4) { y0 = null; return; } if (raw < 8) return; }   // палец вверх по содержимому - это прокрутка
    live = true;
    if (e && e.cancelable) e.preventDefault();
    const t = performance.now(); S.push({y, t}); while (S.length > 2 && t - S[0].t > 100) S.shift();
    dy = rubber(raw);
    sh.classList.add("drag"); sh.style.transform = `translateY(${dy}px)`;
    bg.style.transition = "none"; bg.style.opacity = String(1 - Math.min(1, Math.max(0, dy / H)) * .9);
  };
  const up = () => {
    if (y0 == null) return;
    y0 = null;
    if (!live) return;
    live = false;
    const a = S[0], b = S[S.length - 1], v = b.t > a.t ? (b.y - a.y) / (b.t - a.t) : 0;   // px/мс, вниз > 0
    const dismiss = dy > H * .3 || (v > .55 && dy > 24);
    bg.style.transition = "";
    if (!MOTION) { sh.classList.remove("drag"); sh.style.transform = ""; bg.style.opacity = ""; if (dismiss) closeSheet(); return; }
    if (dismiss) {
      const dur = Math.round(Math.max(160, Math.min(360, v > 0 ? (H * 1.05 - dy) / v : 360)));
      bg.style.transition = `opacity ${dur}ms`; bg.style.opacity = "0";
      sh.style.transition = "none";   // CSS-переход не должен повторить закрытие поверх анимации
      const an = sh.animate([{transform: `translateY(${dy}px)`}, {transform: "translateY(105%)"}], {duration: dur, easing: ease("ease-out"), fill: "forwards"});
      an.finished.then(() => {
        closeSheet(); bg.style.transition = "";
        requestAnimationFrame(() => { an.cancel(); requestAnimationFrame(() => { sh.style.transition = ""; }); });
      }, () => {});
    } else {
      sh.style.transition = "none";
      const an = sh.animate([{transform: `translateY(${dy}px)`}, {transform: "translateY(0)"}], {duration: 380, easing: ease("spring")});
      sh.classList.remove("drag"); sh.style.transform = ""; bg.style.opacity = "";
      an.finished.then(() => { sh.style.transition = ""; }, () => { sh.style.transition = ""; });
    }
  };
  sh.addEventListener("touchstart", e => {
    if (!e.target.closest("input,button,select,a")) down(e.touches[0].clientY, !e.target.closest(".grab,.sh-head"));
  }, {passive: true});
  sh.addEventListener("touchmove", e => move(e.touches[0].clientY, e), {passive: false});
  sh.addEventListener("touchend", up); sh.addEventListener("touchcancel", up);
  sh.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && e.target.closest(".grab")) down(e.clientY, false); });
  addEventListener("pointermove", e => { if (e.pointerType === "mouse") move(e.clientY); });
  addEventListener("pointerup", e => { if (e.pointerType === "mouse") up(); });
})();
const sheetHead = (slug, title, sub, backdrop) => `<div class="sh-head">${thumb(slug, backdrop)}<div style="flex:1;min-width:0"><h2>${esc(title)}</h2><div class="sub2">${sub}</div></div><button class="icon-btn" data-close aria-label="Закрыть" title="Закрыть (Esc)">${ic("close")}</button></div>`;
const alphaHex = (c, a) => /^#[0-9a-f]{6}$/i.test(c) ? c + Math.round(a * 255).toString(16).padStart(2, "0") : "rgba(128,128,128," + a + ")";
const giftPath = (collection, model) => `gift?collection=${encodeURIComponent(collection)}&model=${encodeURIComponent(model || "")}`;

/* ---------- лист лота: ответ сверху, три числа, шкала, линия продаж, детали свёрнуты ---------- */
const bdKey = s => (s || "").replace(/\s*\([\d.,]+%\)\s*$/, "").toLowerCase().replace(/[^a-z0-9]/g, "");
async function openLot(x) {
  if (!x) return;
  const seq = ++SHEET_SEQ;
  setDeep("lot", x.id);
  const title = giftTitle(x), v = x.val || {}, Lq = x.liq || {}, cls = v.cls && v.cls !== "?" ? v.cls : null;
  const sub = `${esc(x.model || "")}${x.backdrop ? " · " + esc(x.backdrop) : ""}${x.symbol ? " · " + esc(x.symbol) : ""} · ${esc(marketName(x.market))}`;
  const verdict = x.gone ? ["down", "Уже продан"] : x.pct == null ? ["", "Нет оценки"]
    : x.pct >= buyMin() ? ["up", "Выгодно · " + pct(x.pct)] : x.pct > 0 ? ["warn", "Мало выгоды · " + pct(x.pct)] : ["down", "Невыгодно · " + pct(x.pct)];
  const link = nftLink(x.slug);
  openSheet(sheetHead(x.slug, title, sub, x.backdrop) + `
    <div class="sh-art">${art(x.slug, x.backdrop, {size: "l", eager: true, photo: x.photo, inner: `<span class="badge tl ${x.pct > 0 ? "pos" : ""}">${pct(x.pct, 1)}</span>${cls ? `<span class="stamp ${cls}">${cls}</span>` : ""}${x.gone ? `<span class="soldmark">ПРОДАН</span>` : ""}`})}</div>
    <div class="sh-b">
      <h3 class="ttl">${esc(x.collection)}<small>№ ${esc(x.number ?? "—")} — ${esc([x.model, x.backdrop, x.symbol].filter(Boolean).join(", "))}</small></h3>
      <div class="pill ${verdict[0]}"><i></i>${verdict[1]}</div>
      <div class="k3">
        <div><div class="k">Цена</div><div class="v">${money(x.price)}</div><div class="s">${x.gone ? "уже продан" : "в ленте " + ago(x.ts)}</div></div>
        <div><div class="k">Продаётся ~</div><div class="v">${money(x.median)}</div><div class="s">${cnt(x.sales, "продажа", "продажи", "продаж")} · 7 дн</div></div>
        <div><div class="k">Прибыль</div><div class="v ${pnlCls(x.profit)}">${money(x.profit, {sign: true})}</div><div class="s">после комиссий</div></div>
      </div>
      ${fairRail(x)}
      ${v.why ? `<div class="why">Класс <b>${esc(cls || "?")}</b>: ${esc(v.why)}</div>` : ""}
      ${!x.gone && overLimit(x) ? `<div class="why warn-t">Бот его не купит: ${overLimit(x)}. Только ручная покупка.</div>` : ""}
      <div class="acts" style="margin-top:0">${x.buy_link ? `<a class="btn primary" target="_blank" rel="noopener" href="${esc(x.buy_link)}">Открыть лот ${ic("ext")}</a>` : ""}${link ? `<a class="btn" target="_blank" rel="noopener" href="${esc(link)}">Telegram</a>` : ""}<button class="btn" id="lot-model" type="button">Вся модель</button></div>
      <div id="lot-rest">${loading(240)}</div>
    </div>`);
  $("#lot-model").onclick = () => openGift(x.collection, x.model);
  let g;
  try { g = await api(giftPath(x.collection, x.model)); }
  catch (e) { if (seq === SHEET_SEQ && $("#lot-rest")) $("#lot-rest").innerHTML = stateBox("error", "Не удалось загрузить продажи", esc(e.message)); return; }
  if (seq !== SHEET_SEQ) return;
  const fs = fstate("lot-sheet", {bd: "bd", days: 30});
  const bk = bdKey(x.backdrop), S0 = (g.sales || []).filter(s => s.price), I = g.intel;
  const ch = n => n == null ? "—" : `<span class="${pnlCls(n)}">${pct(n)}</span>`;
  const row = (k, val, t = "") => `<div class="k"${t ? ` title="${esc(t)}"` : ""}>${k}</div><div class="v">${val}</div>`;
  $("#lot-rest").innerHTML = `
    <div class="lot-chart">
      <div class="lot-tabs">${seg("lot-bd", [["bd", "Этот фон"], ["all", "Вся модель"]], fs.bd)}${seg("lot-days", [[7, "7 дн"], [30, "30 дн"], [0, "Всё"]], fs.days)}</div>
      <div id="lot-chart"></div>
      <div class="legend"><span><i></i>продажи</span><span><i class="up"></i>цена лота</span><span><i class="mut"></i>продаётся ~</span></div>
      <div class="sub2" id="lot-sum" style="margin-top:8px"></div>
    </div>
    <div class="srows" id="lot-st"></div>
    <details class="sd"><summary>Подробнее о лоте</summary><div class="kv">
      ${row("Выставим за", money(x.resale), "чуть ниже медианы, чтобы ушло быстро")}
      ${x.ptd != null ? row("Прибыль на TON·день", pct(x.ptd * 100, 1), "ожидаемая прибыль с учётом времени до продажи") : ""}
      ${row("Прибыль, %", `<span class="${pnlCls(x.profit)}">${pct(x.pct)}</span>`)}
      ${row("Скидка к медиане", pct(x.discount, 1, false))}
      ${row("Разброс цен продаж", pct(x.spread, 1, false), "межквартильный размах / медиана")}
      ${cls ? row("Класс", `${clsTag(cls)}${v.why ? ` <span class="dim">${esc(v.why)}</span>` : ""}`) : ""}
      ${v.value != null ? row("Оценка (диапазон)", `${money(v.value)} <span class="dim">${num(v.low)}–${num(v.high)}</span>`) : ""}
      ${v.confidence != null ? row("Уверенность оценки", `${num(v.confidence, 0)}/100${v.n != null ? ` <span class="dim">по ${cnt(v.n, "продаже", "продажам", "продажам")}</span>` : ""}`) : ""}
      ${x.liquidity != null ? row("Ликвидность", `${num(x.liquidity, 0)}${Lq.label ? " · " + esc(Lq.label) : ""}`) : ""}
      ${row("Продаж модели 24 ч / 7 дн", `${num(Lq.sales_24h ?? I?.sales_24h ?? 0, 0)} / ${num(Lq.sales_7d ?? I?.sales_7d ?? 0, 0)}`)}
      ${Lq.tts_median_h != null ? row("Время до продажи", "~" + num(Lq.tts_median_h, 1) + " ч", "медиана «выставлен → продан»") : ""}
      ${Lq.active != null ? row("Лотов модели в продаже", num(Lq.active, 0)) : ""}
      ${x.mono ? row("Монохром", "да · цена по тому же фону") : ""}
      ${row("Площадка", esc(marketName(x.market)))}
      ${row("Замечен в ленте", `${dt(x.ts)} <span class="dim">${ago(x.ts)}</span>`)}
      ${I ? row("Медиана модели 7 дн (все фоны)", money(I.median_7d)) : ""}
      ${I ? row("Цена модели за 24 ч / 7 дн", `${ch(I.change_24h_pct)} / ${ch(I.change_7d_pct)}`) : ""}
      ${I ? row("Лотов модели за 24 ч", `${num(I.listings_24h, 0)} <span class="dim">(было ${num(I.listings_prev_24h, 0)})</span>`) : ""}
      ${I?.own ? row("Мои сделки с моделью", `${num(I.own.trades, 0)}${I.own.closed ? ` · итог ${money(I.own.pnl, {sign: true})}` : ""}`) : ""}
    </div></details>`;
  let expanded = false;
  const draw = () => {
    const t0 = nowS();
    const inPer = s => !fs.days || s.ts >= t0 - fs.days * 86400;
    const isMine = s => bk && bdKey(s.backdrop) === bk;
    const mine = S0.filter(s => inPer(s) && isMine(s)), other = S0.filter(s => inPer(s) && !isMine(s));
    const sel = fs.bd === "bd" ? mine : [...mine, ...other];
    const box = $("#lot-chart"); if (!box) return;
    if (!sel.length) {
      box.innerHTML = stateBox("need", fs.bd === "bd" ? "Нет продаж на этом фоне за период" : "Нет продаж модели за период", S0.length ? "Попробуйте «Вся модель» или период «Всё»" : "В базе панели нет продаж этой модели");
      charts.get("dr-lot")?.destroy(); charts.delete("dr-lot");
    } else {
      if (!$("#dr-lot")) box.innerHTML = chartBox("dr-lot");
      const Rm = salesSeries(mine), Ro = salesSeries(other);
      const xs = sel.map(s => s.ts), x0 = Math.min(...xs, x.ts), x1 = Math.max(...xs, x.ts);
      const ink = css("--ink"), up = css("--up"), mut = css("--ink-3");
      const ref = (label, y, color) => ({type: "line", label, data: [{x: x0, y: ccyVal(y)}, {x: x1, y: ccyVal(y)}], borderColor: color, borderWidth: 1, borderDash: [4, 4], pointRadius: 0, pointHoverRadius: 0, fill: false});
      const fade = c => { const {ctx, chartArea: a} = c.chart; if (!a) return "transparent";
        const gr = ctx.createLinearGradient(0, a.top, 0, a.bottom); gr.addColorStop(0, alphaHex(ink, .14)); gr.addColorStop(1, alphaHex(ink, 0)); return gr; };
      const line = (data, color, w, extra) => ({type: "line", sales: true, data, borderColor: color, borderWidth: w, cubicInterpolationMode: "monotone",
        pointRadius: 0, pointHoverRadius: 4, pointHitRadius: 10, pointBackgroundColor: color, ...extra});
      const ds = [line(Rm.pts, ink, 2, {fill: "start", backgroundColor: fade, pointRadius: Rm.pts.length <= 24 ? 2 : 0})];
      if (fs.bd === "all") ds.push(line(Ro.pts, mut, 1.25, {fill: false, borderDash: [2, 3]}));
      ds.push(ref("Цена лота", x.price, up), ref("Продаётся ~", x.median, mut));
      ds.push({type: "scatter", data: [{x: x.ts, y: ccyVal(x.price)}], pointRadius: 4.5, pointHoverRadius: 4.5, pointBackgroundColor: css("--bg"), pointBorderColor: up, pointBorderWidth: 2, clip: false});
      const o = baseOpts();
      o.interaction = {mode: "nearest", intersect: true};
      o.layout = {padding: {top: 6, right: 8}};
      o.scales.x = {type: "linear", min: x0, max: x1, grid: {display: false}, border: {display: false}, ticks: dateTicks(mut, 4)};
      o.plugins.tooltip.filter = c => !!c.dataset.sales;
      o.plugins.tooltip.callbacks = salesTip;
      const opts = withCcyAxis(o);
      opts.scales.y.grid = {display: false}; opts.scales.y.ticks.maxTicksLimit = 4;
      mkChart("dr-lot", {type: "scatter", data: {datasets: ds}, options: opts});
    }
    const p = sel.map(s => s.price).sort((a, b) => a - b), med = median(p);
    const note = sel.length ? salesNote(salesSeries(fs.bd === "bd" ? mine : sel)) : "";
    $("#lot-sum").innerHTML = p.length ? `${num(p.length, 0)} ${plural(p.length, "продажа", "продажи", "продаж")} · медиана ${money(med)} · от ${money(p[0])} до ${money(p[p.length - 1])}<br>${esc(note)}` : "";
    const rows = [...sel].sort((a, b) => b.ts - a.ts), show = expanded ? rows.slice(0, 100) : rows.slice(0, 3), n = rows.length - 3;
    $("#lot-st").innerHTML = rows.length ? show.map(s => `<div class="sr"><span class="dim">${dt(s.ts)}${fs.bd === "all" && !isMine(s) && s.backdrop ? " · " + esc(s.backdrop) : ""}</span>`
        + `<span>${money(s.price)} <small class="${s.price >= x.price ? "up" : "down"}">${pct((s.price / x.price - 1) * 100, 0)}</small></span></div>`).join("")
        + (n > 0 ? `<button class="link" id="lot-more" type="button" style="margin-top:10px">${expanded ? "Свернуть" : "Ещё " + num(n, 0) + " " + plural(n, "продажа", "продажи", "продаж")}</button>` : "")
      : `<div class="sr dim">Нет продаж за период</div>`;
    const mb = $("#lot-more"); if (mb) mb.onclick = () => { expanded = !expanded; draw(); };
  };
  wireSeg($("#sheet"), "lot-bd", k => { fs.bd = k; draw(); });
  wireSeg($("#sheet"), "lot-days", k => { fs.days = +k; draw(); });
  draw();
}

/* ---------- лист модели (/api/gift) ---------- */
async function openGift(collection, model) {
  const seq = ++SHEET_SEQ;
  setDeep("gift", collection + "~" + (model || ""));
  openSheet(sheetHead(null, model || collection, esc(collection)) + `<div class="sh-b">${loading(320)}</div>`);
  try {
    const g = await api(giftPath(collection, model));
    if (seq !== SHEET_SEQ) return;
    const s = g.snapshot, sales = g.sales || [], sigs = g.signals || [], trs = g.trades || [], lastS = [...sales].reverse().find(x => x.number);
    if (lastS) g.slug = slugOf(collection, lastS.number);   // показываем последний проданный: у него известен фон, свечение совпадает с картинкой
    const link = nftLink(g.slug), bd = lastS?.backdrop || sales[sales.length - 1]?.backdrop || sigs[0]?.backdrop;
    openSheet(sheetHead(g.slug, model || collection, `${esc(collection)}${link ? ` · <a class="ln" href="${esc(link)}" target="_blank" rel="noopener">пример в Telegram ${ic("ext")}</a>` : ""}`, bd) + `
      ${g.slug ? `<div class="sh-art">${art(g.slug, bd, {size: "l", eager: true})}</div>` : ""}
      <div class="sh-b">
      <h3 class="ttl">${esc(model || collection)}<small>${esc(collection)}</small></h3>
      <div class="kpis">
        ${kpi("Оценка рынка", s?.value != null ? money(s.value) : "—", "оценка бота, не сделка")}
        ${kpi("Медиана продаж", s?.median != null ? money(s.median) : "—", s ? `${cnt(s.sales, "продажа", "продажи", "продаж")} за 72 ч` : "")}
        ${kpi("Макс. покупка", s?.max_buy != null ? money(s.max_buy) : "—", s?.discount_req ? `скидка ${pct(s.discount_req, 0, false)}` : "")}
      </div>
      ${g.intel ? (() => { const I = g.intel, ch = v => v == null ? "—" : `<span class="${pnlCls(v)}">${pct(v)}</span>`; return panel("Аналитика модели", `<div class="kv">
        <div class="k">Медиана 7 дн</div><div class="v">${money(I.median_7d)}</div>
        <div class="k">Оценка (диапазон)</div><div class="v">${I.value != null ? money(I.value) + ` <span class="dim">${num(I.range?.[0])}–${num(I.range?.[1])}</span>` : "—"}</div>
        <div class="k">Уверенность</div><div class="v">${I.confidence != null ? num(I.confidence, 0) + "/100" : "—"}${I.spread_pct != null ? ` <span class="dim">разброс ${pct(I.spread_pct, 0, false)}</span>` : ""}</div>
        <div class="k">Продаж 24 ч / 7 дн</div><div class="v">${num(I.sales_24h, 0)} / ${num(I.sales_7d, 0)}</div>
        <div class="k">Ликвидность</div><div class="v">${I.liquidity != null ? num(I.liquidity, 0) + " · " + esc(I.liquidity_label || "") : "—"}</div>
        <div class="k">Время до продажи</div><div class="v">${I.tts_median_h != null ? "~" + num(I.tts_median_h, 1) + " ч" + ` <span class="dim">(${cnt(I.tts_n, "замер", "замера", "замеров")})</span>` : "—"}</div>
        <div class="k">Цена за 24 ч / 7 дн</div><div class="v">${ch(I.change_24h_pct)} / ${ch(I.change_7d_pct)}</div>
        <div class="k">Лотов за 24 ч</div><div class="v">${num(I.listings_24h, 0)} <span class="dim">(было ${num(I.listings_prev_24h, 0)}${I.listings_change_pct != null ? ", " + pct(I.listings_change_pct) : ""})</span> · в продаже ~${num(I.active_lots ?? 0, 0)}</div>
        <div class="k">Мои сделки</div><div class="v">${num(I.own?.trades, 0)}${I.own?.closed ? ` · итог ${money(I.own.pnl, {sign: true})}` : ""}</div>
      </div>`, {hint: "только база бота"}); })() : ""}
      ${panel("История цены продаж", sales.length ? chartBox("dr-sales") + `<div class="sub2" id="dr-sales-note" style="margin-top:8px"></div>` : stateBox("need", "Нет продаж этой модели в базе", "модель редкая или бот ещё не накопил продажи"), {hint: "реальные продажи"})}
      ${panel("Продажи", sales.length ? `<div id="dr-st"></div>` : empty("Нет продаж"), {flush: true})}
      ${panel("Сигналы бота", sigs.length ? sigs.map(x => `<div class="ev"><div class="t">${tm(x.ts)}<br>${dd(x.ts)}</div><div class="i info">${ic("zap")}</div><div style="min-width:0"><div class="txt">${esc(x.title)}</div><div class="meta">оценка ${money(x.est_value)}</div></div><div class="p">${money(x.price)}<div class="up" style="font-size:12px">${pct(x.pct)}</div></div></div>`).join("") : empty("Сигналов не было"), {flush: true})}
      ${panel("Сделки бота", trs.length ? trs.map(t => `<div class="ev"><div class="t">${tm(t.buy_ts)}<br>${dd(t.buy_ts)}</div><div class="i ok">${ic("cart")}</div><div style="min-width:0"><div class="txt">${esc(t.title)}</div><div class="meta">купил ${money(t.cost)}${t.sale_price != null ? ` · продал ${money(t.sale_price)}` : ""}</div></div><div class="p ${pnlCls(t.net_profit ?? t.unrealized)}">${money(t.net_profit ?? t.unrealized, {sign: true})}</div></div>`).join("") : empty("Бот эту модель не покупал"), {flush: true})}
    </div>`);
    if (sales.length) {
      const R = salesSeries(sales), P = R.pts, lc = css("--gold");
      if (P.length) {
        const o = baseOpts(); o.interaction = {mode: "nearest", axis: "x", intersect: false};
        o.scales.x = {type: "linear", min: P[0].x, max: P[P.length - 1].x, grid: {display: false}, border: {display: false}, ticks: dateTicks(css("--ink-3"))};
        o.plugins.tooltip.filter = c => !!c.dataset.sales;
        o.plugins.tooltip.callbacks = salesTip;
        const edge = k => ({type: "line", data: P.map(p => ({x: p.x, y: p[k]})), borderWidth: 0, pointRadius: 0, pointHoverRadius: 0, cubicInterpolationMode: "monotone"});
        mkChart("dr-sales", {type: "line", data: {datasets: [edge("lo"), {...edge("hi"), fill: "-1", backgroundColor: css("--gold-bg")},
          {type: "line", sales: true, data: P, borderColor: lc, borderWidth: 2, cubicInterpolationMode: "monotone", fill: false,
           pointRadius: P.length <= 24 ? 2.5 : 0, pointHoverRadius: 4, pointHitRadius: 10, pointBackgroundColor: lc}]}, options: withCcyAxis(o)});
        $("#dr-sales-note").textContent = salesNote(R);
      }
      table($("#dr-st"), {state: {sort: "ts", dir: -1}, rows: sales.map(x => ({...x})), pageSize: 30, cols: [
        {k: "ts", t: "Когда", h: x => dt(x.ts)}, {k: "backdrop", t: "Фон"}, {k: "symbol", t: "Символ"}, {k: "number", t: "№"},
        {k: "price", t: "Цена", r: 1, h: x => `<b>${money(x.price)}</b>`}]});
    }
  } catch (e) { if (seq === SHEET_SEQ && $("#sheet .sh-b")) $("#sheet .sh-b").innerHTML = stateBox("error", "Не удалось загрузить подарок", esc(e.message)); }
}
/* ---------- лист коллекции (из «Рынка») ---------- */
function openCollection(name, M) {
  SHEET_SEQ++;
  setDeep("col", name);
  const ms = M.filter(r => r.collection === name).sort((a, b) => b.sales - a.sales);
  const slug = ms.find(x => x.slug)?.slug;
  openSheet(sheetHead(slug, name, `${ms.length} ${plural(ms.length, "модель", "модели", "моделей")} · ${cnt(sum(ms.map(x => x.sales)), "продажа", "продажи", "продаж")} за 72 ч`) + `<div class="sh-b">
    <h3 class="ttl">${esc(name)}<small>коллекция</small></h3>
    ${panel("Оценка по моделям", chartBox("dr-col"), {hint: "оценка бота, " + (CCY === "USD" && rate() ? "$" : "TON")})}
    <div class="card" id="dr-ct"></div></div>`);
  const wv = ms.filter(x => x.value != null).sort((a, b) => b.value - a.value).slice(0, 25);
  if (wv.length) { $("#dr-col").parentElement.style.height = Math.max(200, wv.length * 22) + "px"; hbar("dr-col", wv.map(x => x.model), wv.map(x => x.value), {color: "--gold"}); }
  else $("#dr-col").parentElement.outerHTML = empty("Нет моделей с оценкой");
  table($("#dr-ct"), {state: {sort: "sales", dir: -1}, rows: ms, onRow: r => openGift(r.collection, r.model), pageSize: 50, cols: [
    {k: "model", t: "Модель", h: r => giftCell(r.slug, r.model)}, {k: "sales", t: "Продаж", r: 1},
    {k: "value", t: "Оценка", r: 1, h: r => money(r.value)}, {k: "max_buy", t: "Макс. покупка", r: 1, h: r => money(r.max_buy)}]});
}
/* ---------- лист сделки ---------- */
function openTrade(t, offers) {
  if (!t) return;
  SHEET_SEQ++;
  setDeep("trade", t.id);
  const of = (offers || []).filter(o => o.trade_id === t.id), bd = tradeBd(t);
  const P = t.net_profit ?? t.unrealized;
  openSheet(sheetHead(t.slug, giftTitle({collection: t.collection, title: t.title, number: tradeNum(t)}), `${esc(t.model || "без модели")} · ${esc(marketName(t.market))}`, bd) + `
    <div class="sh-art">${art(t.slug, bd, {size: "l", eager: true, inner: t.roi != null ? `<span class="badge tl ${t.roi > 0 ? "pos" : t.roi < 0 ? "neg" : ""}">${pct(t.roi, 1)}</span>` : ""})}</div>
    <div class="sh-b">
    <h3 class="ttl">${esc(t.collection)}<small>${tradeNum(t) ? "№ " + esc(tradeNum(t)) + " — " : ""}${esc(t.model || "без модели")}</small></h3>
    <div class="k3">
      <div><div class="k">${t.confirmed ? "Покупка" : "Попытка купить за"}</div><div class="v">${money(t.cost)}</div><div class="s">${dt(t.buy_ts)}</div></div>
      <div><div class="k">${t.sell_ts ? "Продажа" : "Выставлен за"}</div><div class="v">${money(t.sell_ts ? t.sale_price : t.est_value)}</div><div class="s">${t.sell_ts ? dt(t.sell_ts) : ""}</div></div>
      <div><div class="k">${t.sell_ts ? "Чистая прибыль" : "Прибыль (оценка)"}</div><div class="v ${pnlCls(P)}">${money(P, {sign: true})}</div><div class="s">${pct(t.roi ?? t.unrealized_roi)}</div></div>
    </div>
    ${!t.sell_ts && t.list_price && t.fair_now && t.list_price > t.fair_now * 1.05 ? banner("warn", `<b>Выставлен на ${pct((t.list_price / t.fair_now - 1) * 100, 0, false)} дороже справедливой цены.</b> Может долго не продаваться; бот снижает цену сам по правилам сопровождения.`) : ""}
    ${panel("Детали", `<div class="kv">
      <div class="k">ID подарка</div><div class="v mono">${esc(t.gift_id || "—")}</div>
      <div class="k">Комиссия покупки</div><div class="v">${t.buy_fee_included ? "учтена в цене" : money(t.buy_fee)}</div>
      ${t.sell_ts && t.received!=null ? `<div class="k">${t.sale_estimated?"Расчётная выручка":"Зачислено"}</div><div class="v">${money(t.received,{d:4})}${t.sale_source==="portals_history"?" · История Portals":t.sale_source==="manual_net"?" · Вручную":""}</div>` : ""}
      ${t.sale_estimated ? '<div class="k">Статус выручки</div><div class="v">По расчёту, требуется сверка</div>' : ""}
      ${t.sale_pending ? '<div class="k">Оффер</div><div class="v">Ожидает сверки</div>' : ""}
      <div class="k">Комиссия продажи</div><div class="v">${t.sell_fee != null ? money(t.sell_fee) : num(t.fee_sell_pct, 0) + "%"}</div>
      <div class="k">Скидка при покупке</div><div class="v">${pct(t.discount, 1, false)}</div>
      ${t.sell_ts ? "" : `<div class="k">Выставлен за</div><div class="v">${t.list_price ? money(t.list_price) : "—"}</div>
      <div class="k">Справедливая цена сейчас</div><div class="v">${t.fair_now ? money(t.fair_now) : "—"}${t.fair_note ? `<div class="sub2">${esc(t.fair_note)}</div>` : ""}</div>
      <div class="k">Последнее снижение цены</div><div class="v">${t.repriced_ts ? dt(t.repriced_ts) : "не было"}</div>`}
      <div class="k">${t.sell_ts ? "Срок сделки" : "Держим"}</div><div class="v">${dur(t.duration ?? t.holding)}</div>
      <div class="k">Источник</div><div class="v">${t.source === "manual" ? (t.market === "portals" ? "история аккаунта Portals (вручную)" : "добавлена вручную") : "база бота"}</div>
      ${t.note ? `<div class="k">Заметка</div><div class="v" style="font-weight:400">${esc(t.note)}</div>` : ""}
    </div>`)}
    ${panel("Офферы", of.length ? of.map(o => `<div class="ev"><div class="t">${tm(o.ts)}<br>${dd(o.ts)}</div><div class="i info">${ic("mail")}</div><div><div class="txt">${money(o.ton)}</div><div class="meta">${pct((o.ton / t.cost - 1) * 100)} к цене покупки · ${o.accepted ? "принят" : "не принят"}</div></div><div></div></div>`).join("") : empty("Офферов не было"), {flush: true})}
    <div class="acts" style="margin-top:0">${t.collection ? `<button class="btn" id="tr-gift" type="button">${ic("market")}Рынок этой модели</button>` : ""}${nftLink(t.slug) ? `<a class="btn" target="_blank" rel="noopener" href="${esc(nftLink(t.slug))}">Telegram</a>` : ""}</div>
  </div>`);
  const b = $("#tr-gift"); if (b) b.onclick = () => openGift(t.collection, t.model);
}
/* ---------- лист оффера ---------- */
function openOffer(o, s) {
  if (!o) return;
  SHEET_SEQ++;
  setDeep("offer", o.offer_id || o.nft_id || o.slug);
  const ttl = (s.ttl_hours || 2) * 3600, left = o.ts ? o.ts + ttl - nowS() : null, bid = o.amount ?? o.price;
  const fee = META?.status?.fees?.portals_sell ?? 0.02, ifAcc = o.fair != null ? o.fair * (1 - fee) - bid : null;
  openSheet(sheetHead(o.slug, giftTitle(o), esc(giftSub(o)), o.backdrop) + `
    <div class="sh-art">${art(o.slug, o.backdrop, {size: "l", eager: true, inner: ring(left, ttl)})}</div>
    <div class="sh-b">
      <h3 class="ttl">${esc(o.collection)}<small>№ ${esc(o.number ?? "—")} — ${esc(giftSub(o))}</small></h3>
      <div class="pill ${left != null && left <= 0 ? "warn" : ""}"><i></i>${o.ts ? (left > 0 ? "Оффер висит, бот снимет через " + dur(left) : "Снимается") : "Пробный оффер"}</div>
      <div class="k3">
        <div><div class="k">Наш оффер</div><div class="v">${money(bid)}</div><div class="s">${o.fair ? pct((bid / o.fair - 1) * 100, 1) + " к рынку" : ""}</div></div>
        <div><div class="k">Справедливая</div><div class="v">${money(o.fair)}</div><div class="s">медиана продаж</div></div>
        <div><div class="k">Цена лота</div><div class="v">${money(o.lot_price)}</div><div class="s">выставлен продавцом</div></div>
      </div>
      <div class="kv">
        <div class="k">Если примут</div><div class="v ${pnlCls(ifAcc)}">${money(ifAcc, {sign: true})} <span class="dim">после комиссии ${pct(fee * 100, 0, false)}</span></div>
        <div class="k">Поставлен</div><div class="v">${o.ts ? `${dt(o.ts)} <span class="dim">${ago(o.ts)}</span>` : "—"}</div>
        <div class="k">Статус</div><div class="v">${esc({pending: "ждёт ответа", active: "ждёт ответа", accepted: "принят", canceled: "снят", closed: "закрыт", failed: "не поставлен", expired: "истёк", rejected: "отклонён"}[o.status] || o.status || "—")}</div>
        ${o.note ? `<div class="k">Заметка</div><div class="v">${esc(o.note)}</div>` : ""}
      </div>
      <div class="sub2">Бот ставит офферы сам и снимает их через ${num(s.ttl_hours, 0)} ч. Панель только показывает.</div>
      <div class="acts" style="margin-top:0">${nftLink(o.slug) ? `<a class="btn" target="_blank" rel="noopener" href="${esc(nftLink(o.slug))}">Подарок в Telegram</a>` : ""}<button class="btn" id="of-gift" type="button">Вся модель</button></div>
    </div>`);
  $("#of-gift").onclick = () => openGift(o.collection, o.model);
}

/* ============================== каркас ============================== */
const PAGES = [
  {id: "dashboard", t: "Обзор", icon: "dashboard"},
  {id: "live", t: "Рынок", icon: "live"},
  {id: "portfolio", t: "Портфель", icon: "portfolio"},
  {id: "trades", t: "Сделки", icon: "trades"},
  {id: "settings", t: "Настройки", icon: "settings"},
];
/* старые адреса страниц ведут туда, куда их перенесли */
const ALIAS = {sniper: "settings", autobuy: "settings", system: "settings", analytics: "trades", market: "live"};
const RENDER = {dashboard: pageDashboard, live: pageLive, portfolio: pagePortfolio, trades: pageTrades, settings: pageSettings};
function parseHash() {
  const parts = location.hash.replace(/^#\/?/, "").split("?")[0].split("/");
  let p = ALIAS[parts[0]] || parts[0];
  if (!RENDER[p]) p = "dashboard";
  let id = parts.slice(2).join("/"); try { id = decodeURIComponent(id); } catch (e) {}   // битая ссылка не должна ронять страницу
  return {p, kind: parts[1] || "", id};
}
const current = () => parseHash().p;
/* глубокие ссылки: #/live/lot/<id>, #/trades/trade/<id>, #/live/gift/<коллекция>~<модель>, #/live/col/<коллекция>, #/dashboard/offer/<id>, #/settings/more/<блок> */
let ROUTED = "", ROUTING = false, DEEP_N = 0;
function setDeep(kind, id) {
  if (ROUTING || id == null || id === "") return;
  const h = `#/${current()}/${kind}/${encodeURIComponent(String(id)).replace(/%7E/gi, "~")}`;
  if (location.hash === h) return;
  history.pushState(null, "", h); ROUTED = location.hash; DEEP_N++;
}
function clearDeep() {
  if (!parseHash().kind) return;
  if (DEEP_N > 0) { const n = DEEP_N; DEEP_N = 0; history.go(-n); return; }
  history.replaceState(null, "", "#/" + current()); ROUTED = location.hash;
}
function onRoute() {
  if (location.hash === ROUTED) return;
  const wasSheet = ROUTED && !/^#\/[^/]*(\/more\/.*)?$/.test(ROUTED);
  ROUTED = location.hash;
  const {p, kind, id} = parseHash();
  if (p !== SHOWN) { DEEP_N = 0; closeSheet({fromRoute: true}); render().then(() => { if (kind) openDeep(kind, id); }); return; }
  if (!kind) { DEEP_N = 0; closeSheet({fromRoute: true}); return; }
  DEEP_N = Math.max(0, DEEP_N - 1);
  if (kind === "more" && wasSheet) { closeSheet({fromRoute: true}); return; }   // «Назад» из листа к раскрытому блоку: закрыть лист, прокрутку не трогать
  openDeep(kind, id);
}
async function openDeep(kind, id) {
  ROUTING = true;
  const gone = msg => { toast(msg); closeSheet({fromRoute: true}); history.replaceState(null, "", "#/" + current()); ROUTED = location.hash; };
  try {
    if (kind === "lot") { const lv = await api("live"); const x = [...(lv.deals || []), ...(lv.almost || [])].find(d => String(d.id) === id); if (x) openLot(x); else gone("Этого лота уже нет в ленте"); }
    else if (kind === "trade") { const d = await api("trades"); const t = (d.trades || []).find(t => String(t.id) === id); if (t) openTrade(t, d.offers); else gone("Сделка не найдена"); }
    else if (kind === "gift") { const i = id.lastIndexOf("~"); openGift(i < 0 ? id : id.slice(0, i), i < 0 ? "" : id.slice(i + 1)); }
    else if (kind === "col") { const m = await api("market"); openCollection(id, m.models || []); }
    else if (kind === "stress" && id === "portfolio") openStress((await api("trades")).trades);
    else if (kind === "offer") { const off = META?.status?.offers, o = offerRows(off).find(o => String(o.offer_id || o.nft_id || o.slug) === id); if (o) openOffer(o, off.settings || {}); else gone("Оффер уже снят"); }
    else if (kind === "more") openMore(id);
  } catch (e) { toast("Не удалось открыть: " + e.message); }
  finally { ROUTING = false; }
}

/* Каждый показ страницы рисуется в свой контейнер: запоздавший ответ старой страницы пишет в отсоединённый
   узел и не затирает новую. При повторном показе той же страницы (автообновление) прокрутка сохраняется, анимации нет. */
/* why: nav (переход), refresh (автообновление: двигаются только изменившиеся числа), user (период/фильтр),
   ccy (валюта), theme (внутри View Transition), resize. */
let RENDER_SEQ = 0, SHOWN = null, STICKY = false, LAST_RENDER = 0;
/* перерисовка заменяет узлы: запоминаем, на чём был фокус и докуда прокручены внутренние списки */
const FOCUS_ATTR = ["data-key", "data-room", "data-p", "data-k"];
function focusKey() {
  const a = document.activeElement; if (!a || a === document.body) return null;
  if (a.id) return "#" + CSS.escape(a.id);
  const host = a.parentElement?.closest("[id]"), pre = host ? "#" + CSS.escape(host.id) + " " : "";
  if (a.matches("summary")) return pre + "> summary";
  for (const k of FOCUS_ATTR) if (a.hasAttribute(k)) return `${pre}[${k}="${CSS.escape(a.getAttribute(k))}"]`;
  return null;
}
function focusBack(sel) { if (sel) $(sel)?.focus({preventScroll: true}); }
const INNER = ".stream, .pieces, .tbl";
const innerScroll = root => $$(INNER, root).map(e => [e.scrollLeft, e.scrollTop]);
function innerBack(root, a) { $$(INNER, root).forEach((e, i) => { if (a[i] && (a[i][0] || a[i][1])) { e.scrollLeft = a[i][0]; e.scrollTop = a[i][1]; } }); }
const loadingPage = () => `<div class="skel" style="height:220px"></div><div class="skel" style="height:300px;margin-top:14px"></div>`;
async function render({quiet = false, why} = {}) {
  why = why || (quiet ? "refresh" : "nav");
  const p = current(), meta = PAGES.find(x => x.id === p), seq = ++RENDER_SEQ;
  if (p!=="dashboard" && S.dash) delete S.dash.replay;
  const page = $("#page"), same = SHOWN === p, y = scrollY;
  const dir = SHOWN ? Math.sign(PAGES.findIndex(x => x.id === p) - PAGES.findIndex(x => x.id === SHOWN)) : 0;
  SHOWN = p;
  $$("#nav a").forEach(a => { a.classList.toggle("on", a.dataset.p === p); if (a.dataset.p === p) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  navInd(!same);
  document.title = meta.t + " · Giftly";
  if (same) page.style.minHeight = page.offsetHeight + "px";   // пока грузится, высота не схлопывается
  const snap = same && MOTION && why !== "theme" && why !== "resize" ? motionSnap(page) : null;
  const imgs = same ? keepImgs(page) : null, foc = same && page.contains(document.activeElement) ? focusKey() : null, inner = same ? innerScroll(page) : null;
  destroyCharts();
  const box = document.createElement("div");
  /* уже были на этой странице и данные в кеше - рисуем из кеша сразу, свежие подтянутся тихо */
  const prev = USED[p], warm = !same && !!prev && prev.size > 0 && [...prev].every(k => cache[k]);
  const stale = warm && [...prev].some(k => Date.now() - cache[k].t > 4000);
  if (quiet) ANIM_UNTIL = why === "user" ? Date.now()+600 : 0;
  if (!same) {
    USED[p] = new Set();
    if (!quiet && MOTION) {
      box.className = "enter"; ANIM_UNTIL = Date.now() + 1500;
      box.style.setProperty("--dx", dir * (innerWidth <= 370 ? 4 : innerWidth < 761 ? 6 : 16) + "px");
    }
  }
  box.innerHTML = same ? loading() : loadingPage();
  page.replaceChildren(box);
  if (!same) scrollTo(0, 0);
  STICKY = quiet || warm;   // тихая перерисовка (валюта, период, тема) и тёплый переход берут данные из кеша
  MORE_WAIT = [];
  try {
    await RENDER[p](box);
    if (same && MORE_WAIT.length) await Promise.race([Promise.all(MORE_WAIT), new Promise(r => setTimeout(r, 1500))]);
  }
  catch (e) {
    if (seq === RENDER_SEQ) {
      box.innerHTML = `<div class="card">${stateBox("error", "Не удалось загрузить данные", `${esc(e.message)}<br><button class="btn sm" id="retry" type="button" style="margin-top:12px">Повторить</button>`)}</div>`;
      $("#retry", box).onclick = manualRefresh;
    }
  }
  finally {
    if (seq === RENDER_SEQ) {
      STICKY = false; page.style.minHeight = ""; LAST_RENDER = Date.now();
      reuseImgs(box, imgs);
      if (indicatorObserver) {
        indicatorObserver.disconnect();
        $$("#nav, .seg").forEach(e => indicatorObserver.observe(e));
      }
      if (same) { innerBack(box, inner); scrollTo(0, y); focusBack(foc); TILT.retarget(); }
      motionPlay(box, snap, why);
      if (why === "nav") {
        playProfit(box,true);
        setTimeout(() => box.classList.remove("enter"), 1100);
      }
      revealBelow(box,why === "nav");
      if (stale) setTimeout(() => { if (current() === p && SHOWN === p) softRefresh(); }, 450);   // после входа, чтобы не оборвать анимацию
    }
  }
}
function nav() {
  $("#nav").innerHTML = PAGES.map((p, i) => `<a href="#/${p.id}" data-p="${p.id}" title="${p.t} (${i + 1})">${ic(p.icon)}<sup>0${i + 1}</sup><span>${p.t}</span>${p.id === "live" ? '<b class="bdg" id="live-bdg" hidden></b>' : ""}</a>`).join("");
}
let NET_BAD = "";   // текст полоски «данные не обновляются»
let lastAlerts = null;
function drawAlerts() {
  const al = (META?.alerts || []).filter(a => a.level !== "info");
  const html = (NET_BAD ? banner("bad", esc(NET_BAD)) : "") + al.map(a => banner(["bad", "error", "critical"].includes(a.level) ? "bad" : "warn", esc(a.text))).join("");
  if (html === lastAlerts) return;   // не повторяем объявление при каждом фоновом обновлении
  $("#alerts").innerHTML = html;
  lastAlerts = html;
}
async function loadMeta(fresh, batch = null) {
  let ok = true;
  try {
    const get = path => batch ? (batch.has(path) ? Promise.resolve(batch.get(path)) : Promise.reject(new Error("ответ не получен"))) : api(path, {fresh});
    const [m, s, lv] = await Promise.all([get("meta"), get("system"), get("live").catch(() => null)]);
    META = m; $(".brand .demo").hidden = !m.demo; SYS = s; LIVE = lv; NET_BAD = "";
    if (m.now && !STATIC) CLOCK = m.now - Date.now() / 1000;
    const run = s?.bot?.running;
    $("#pulse").innerHTML = STATIC
      ? `<span class="dot ${Date.now() / 1000 - m.now < 7200 ? "ok" : "warn"}"></span><span class="t" title="данные выгружены публикатором">снимок от ${dt(m.now)}</span>`
      : `<span class="dot ${run ? "ok" : run === false ? "bad" : ""}"></span><span class="t">${run === false ? "бот остановлен · " : ""}обновлено ${tm(m.now)}</span>`;
    $("#pulse").title = run ? "бот работает" : run === false ? "бот остановлен" : "";
    const n = (lv?.deals || []).filter(x => !x.gone).length, b = $("#live-bdg");
    if (b) { const was = b.hidden ? 0 : parseInt(b.textContent) || 0; b.hidden = !n; b.textContent = n > 99 ? "99+" : n;
      if (MOTION && n > was && was > 0) { b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); } b.title = `${n} ${plural(n, "лот", "лота", "лотов")} дешевле реальных продаж`; }
  } catch (e) {
    ok = false;
    $("#pulse").innerHTML = `<span class="dot bad"></span><span class="t">данные не обновляются</span>`; $("#pulse").title = e.message;
    if (!LEAVING) NET_BAD = `Данные не обновляются: ${e.message}.${META ? ` На экране данные от ${dt(META.now)}.` : ""}`;
  }
  drawAlerts();
  CCY = store.get("ccy", "TON") === "TON" || !rate() ? "TON" : "USD";   // курс пропал и вернулся - вернётся и выбранная валюта
  drawCcy();
  return ok;
}
function drawCcy() {
  $("#ccy").innerHTML = ["TON", "USD"].map(c => `<button type="button" data-k="${c}" class="${CCY === c ? "on" : ""}" ${c === "USD" && !rate() ? 'disabled title="курс недоступен"' : `title="Показывать в ${c} (C)"`}>${c === "USD" ? "$" : "TON"}</button>`).join("");
  $$("#ccy button").forEach(b => b.onclick = () => setCcy(b.dataset.k));
  segInd($("#ccy"));
}
function setCcy(c) { if (c === "USD" && !rate()) return; CCY = c; store.set("ccy", c); drawCcy(); render({quiet: true, why: "ccy"}); }
const THEMES = ["auto", "dark", "light"], THEME_NAME = {auto: "как в системе", dark: "тёмная", light: "светлая"};
function themeColor() {   // цвет строки состояния телефона - как фон страницы
  let m = $('meta[name="theme-color"]'); if (!m) { m = document.createElement("meta"); m.name = "theme-color"; document.head.append(m); }
  m.content = css("--bg");
}
function setTheme(t) {
  if (t === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  store.set("theme", t);
  $("#theme").innerHTML = ic(t === "dark" ? "moon" : t === "light" ? "sun" : "auto");
  $("#theme").title = "Тема: " + THEME_NAME[t] + " (T)"; $("#theme").setAttribute("aria-label", "Тема: " + THEME_NAME[t]);
  themeColor();
}
/* смена темы: новый вид раскрывается кругом из кнопки. Перерисовка (цвета графиков) - внутри перехода, из кеша. */
function applyTheme(t, redraw, from) {
  if (!THEMES.includes(t)) t = "auto";
  if (!redraw) { setTheme(t); return; }
  if (!document.startViewTransition || !MOTION) { setTheme(t); render({quiet: true, why: "theme"}); toast("Тема: " + THEME_NAME[t]); return; }
  const r = (from && from.isConnected ? from : $("#theme")).getBoundingClientRect();
  const x = r.width ? r.left + r.width / 2 : innerWidth - 40, y = r.width ? r.top + r.height / 2 : 30;
  const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const vt = document.startViewTransition(async () => { setTheme(t); await render({quiet: true, why: "theme"}); });
  vt.ready.then(() => document.documentElement.animate({clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`]},
    {duration: 520, easing: ease("ease-inout"), pseudoElement: "::view-transition-new(root)"}), () => {});
  vt.finished.then(() => toast("Тема: " + THEME_NAME[t]), () => {});
}
let timer = null, REFRESHING = false;
/* незаметное автообновление: свежие данные скачиваются в фоне, страница остаётся как есть;
   подмена - когда всё уже в кеше (без заглушек «загрузка», графики без анимации, прокрутка на месте) */
async function softRefresh(force) {
  if (REFRESHING) return false;
  REFRESHING = true;
  try {
    const p = current(), paths = [...new Set([...(USED[p] || []), "meta", "system", "live"])];
    const seq = ++REQUEST_SEQ;
    const got = await Promise.all(paths.map(x => fetchApi(x).then(d => [x, d], () => null))), bad = got.some(g => !g);
    const batch = new Map(got.filter(Boolean));
    for (const x of paths) if ((cache[x]?.seq || 0) > seq) batch.set(x, cache[x].d);
    if (p !== current() || sheetOpen()) return !bad;   // пока качали, ушли со страницы или открыли лист
    const metaSig = () => JSON.stringify([{...(META || {}), now: 0}, SYS]);
    const sig0 = metaSig();
    const metaOk = await loadMeta(true, batch);
    if (metaOk && bad) { NET_BAD = "Часть данных не обновилась, на экране прежние. Панель попробует ещё раз сама."; drawAlerts(); }
    if (p !== current() || sheetOpen()) return metaOk && !bad;
    const changed = force || got.some(g => g && (!cache[g[0]] || !sameData(cache[g[0]].d, g[1]))) || metaSig() !== sig0 || Date.now() - LAST_RENDER > 30000;
    /* что не скачалось, остаётся прежним: обрыв связи не должен стирать страницу */
    const now = Date.now();
    for (const k in cache) if (!paths.includes(k) && cache[k].seq <= seq) delete cache[k];
    for (const [k,d] of batch) if ((cache[k]?.seq || 0) <= seq) cache[k] = {t: now, d, seq};
    if (paths.some(x => !cache[x]) && !got.some(g => g)) return false;   // страница ещё ни разу не загрузилась - ошибка на месте, не мигаем
    if (changed) await render({quiet: true, why: "refresh"});   // ничего не изменилось - страницу не трогаем вовсе
    return metaOk && !bad;
  } finally { REFRESHING = false; }
}
let SEL_OPEN = 0;   // открыт системный список <select>: не перерисовывать под ним. Галочки и закрытый список обновлению не мешают
document.addEventListener("pointerdown", e => { SEL_OPEN = e.target.closest?.("select") ? Date.now() : 0; }, true);
document.addEventListener("change", e => { if (e.target.matches?.("select")) SEL_OPEN = 0; }, true);
document.addEventListener("focusout", e => { if (e.target.matches?.("select")) SEL_OPEN = 0; }, true);
function setupRefresh() {
  clearInterval(timer);
  const sec = store.get("refresh2", 5);
  if (sec > 0) timer = setInterval(() => {
    if (sheetOpen() || document.activeElement?.matches("input:not([type=checkbox])") || Date.now() - SEL_OPEN < 60000 || document.hidden || $$("details.more[open] .skel").length) return;
    softRefresh();
  }, sec * 1000);
}
async function manualRefresh() {
  const b = $("#refresh"); if (MOTION && b) { b.classList.remove("spin"); void b.offsetWidth; b.classList.add("spin"); }
  if (STATIC) BUNDLE_T = 0;
  for (let i = 0; REFRESHING && i < 100; i++) await new Promise(r => setTimeout(r, 100));   // автообновление уже идёт - дождаться его
  toast(await softRefresh(true) ? "Данные обновлены" : "Не удалось обновить данные");
}

(async function boot() {
  applyTheme(store.get("theme", "dark"), false);
  // Каркас рисует render() после loadMeta(), когда известна высота предупреждений.
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { themeColor(); if (store.get("theme", "dark") === "auto") render({quiet: true, why: "resize"}); });
  WIDE.addEventListener("change", () => render({quiet: true, why: "resize"}));
  let rz = 0; addEventListener("resize", () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(placeAllInd); });
  if (document.fonts) document.fonts.ready.then(placeAllInd);
  $("#page").addEventListener("pointermove", e => TILT.move(e), {passive: true});
  $("#page").addEventListener("pointerleave", () => TILT.leave());
  if (window.Chart) Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  nav(); $(`#nav a[data-p="${current()}"]`).classList.add("on");   // раздел подсвечен сразу, а не когда придут данные
  $("#theme").onclick = () => { const t = store.get("theme", "dark"); applyTheme(THEMES[(THEMES.indexOf(t) + 1) % 3], true, $("#theme")); };
  $("#refresh").innerHTML = ic("refresh");
  $("#refresh").onclick = manualRefresh;
  $("#sheet-bg").onclick = () => closeSheet();
  addEventListener("keydown", e => {
    if (e.key === "Escape" && sheetOpen()) { closeSheet(); return; }
    if (e.target.matches("input,textarea,select")) { if (e.key === "Escape") e.target.blur(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || sheetOpen()) return;
    const k = e.key.toLowerCase();
    if (/^[1-5]$/.test(k)) { location.hash = "#/" + PAGES[+k - 1].id; }
    else if (k === "/") { e.preventDefault(); const q = $("#lv-q") || $(".page .search input"); if (q) q.focus(); else location.hash = "#/live"; }
    else if (k === "c" || k === "с") setCcy(CCY === "USD" ? "TON" : "USD");
    else if (k === "t" || k === "е") $("#theme").click();
    else if (k === "r" || k === "к") manualRefresh();
  });
  addEventListener("hashchange", onRoute);
  addEventListener("popstate", onRoute);
  await loadMeta();
  ROUTED = location.hash;
  await render();
  const {kind, id} = parseHash();
  if (kind) openDeep(kind, id);
  setupRefresh();
})();
