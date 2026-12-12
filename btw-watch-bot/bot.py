#!/usr/bin/env python3
"""BTW watch bot: streams every BTW (BSC) transfer touching watched wallets to Telegram,
plus Gate.io spot/futures alerts (basis, funding, price levels).

Config: watch.json (wallets, thresholds) + environment (.env): TG_TOKEN, TG_CHAT_ID, BSC_RPC.
State:  state.json (last processed block) so restarts never skip transfers.
"""
import json
import logging
import os
import threading
import time
from collections import deque

import requests

log = logging.getLogger("btw")
logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"),
                    format="%(asctime)s %(levelname)s %(message)s")

BASE = os.path.dirname(os.path.abspath(__file__))
CFG_PATH = os.getenv("WATCH_CONFIG", os.path.join(BASE, "watch.json"))
STATE_PATH = os.getenv("STATE_FILE", os.path.join(BASE, "state.json"))

TG_TOKEN = os.environ["TG_TOKEN"]
TG_CHAT_ID = os.environ["TG_CHAT_ID"]
BSC_RPC = os.getenv("BSC_RPC", "https://bsc-rpc.publicnode.com")
GATE = "https://api.gateio.ws/api/v4"

TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"

with open(CFG_PATH) as f:
    CFG = json.load(f)

TOKEN = CFG["token"].lower()
DECIMALS = CFG.get("decimals", 18)
WALLETS = {a.lower(): v for a, v in CFG["wallets"].items()}
EXCHANGE = {a for a, v in WALLETS.items() if v.get("role") == "exchange"}
MIN_BTW = float(CFG.get("min_btw", 0))                    # ignore dust below this
EXCH_MIN_BTW = float(CFG.get("exchange_min_btw", 3000))   # exchange hot wallet: only big moves
FLOOD_BTW = float(CFG.get("exchange_inflow_10m_btw", 20000))
POLL_SEC = float(CFG.get("poll_sec", 3))
MAX_RANGE = int(CFG.get("max_block_range", 500))
CONFIRMATIONS = int(CFG.get("confirmations", 2))
MKT = CFG.get("market", {})

session = requests.Session()
price_cache = {"spot": None}


# ---------------------------------------------------------------- telegram
def tg(text, chat_id=TG_CHAT_ID):
    for attempt in range(3):
        try:
            r = session.post(f"https://api.telegram.org/bot{TG_TOKEN}/sendMessage",
                             json={"chat_id": chat_id, "text": text, "parse_mode": "HTML",
                                   "disable_web_page_preview": True}, timeout=15)
            if r.status_code == 429:
                time.sleep(r.json().get("parameters", {}).get("retry_after", 3))
                continue
            if not r.ok:
                log.warning("tg %s %s", r.status_code, r.text[:200])
            return
        except requests.RequestException as e:
            log.warning("tg error %s", e)
            time.sleep(2 * (attempt + 1))


# ---------------------------------------------------------------- rpc
def rpc(method, params):
    r = session.post(BSC_RPC, json={"jsonrpc": "2.0", "id": 1, "method": method,
                                    "params": params}, timeout=20)
    r.raise_for_status()
    j = r.json()
    if "error" in j:
        raise RuntimeError(f"{method}: {j['error']}")
    return j["result"]


def topic(addr):
    return "0x" + "0" * 24 + addr[2:].lower()


def get_logs(frm, to):
    addrs = [topic(a) for a in WALLETS]
    base = {"fromBlock": hex(frm), "toBlock": hex(to), "address": TOKEN}
    seen, out = set(), []
    # OR across positions isn't supported in one filter: query "from" and "to" separately
    for topics in ([TRANSFER, addrs], [TRANSFER, None, addrs]):
        for lg in rpc("eth_getLogs", [dict(base, topics=topics)]):
            key = (lg["transactionHash"], lg["logIndex"])
            if key not in seen:
                seen.add(key)
                out.append(lg)
    out.sort(key=lambda l: (int(l["blockNumber"], 16), int(l["logIndex"], 16)))
    return out


# ---------------------------------------------------------------- formatting
def short(a):
    return f"{a[:6]}…{a[-4:]}"


def label(a):
    w = WALLETS.get(a)
    if w:
        return f"<b>{w['name']}</b> <code>{short(a)}</code>"
    return f"<code>{short(a)}</code>"


def fmt_amt(v):
    s = f"{v:,.0f}".replace(",", " ")
    p = price_cache["spot"]
    return f"{s} BTW" + (f" (~${v * p:,.0f})".replace(",", " ") if p else "")


def classify(frm, to):
    fw, tw = WALLETS.get(frm, {}), WALLETS.get(to, {})
    if to in EXCHANGE:
        return "🔴 ДЕПОЗИТ НА БИРЖУ"
    if frm in EXCHANGE:
        return "🟢 вывод с биржи"
    if fw.get("role") == "vault":
        return "🟠 выдача из сейфа"
    if tw.get("role") == "vault":
        return "⚪ пополнение сейфа"
    if fw.get("role") == "distributor":
        return "🟠 раздатчик отправил"
    if fw.get("role") == "relay":
        return "🟠 релей отправил"
    return "• перевод"


# ---------------------------------------------------------------- chain loop
def load_state():
    try:
        with open(STATE_PATH) as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return {}


def save_state(st):
    tmp = STATE_PATH + ".tmp"
    with open(tmp, "w") as f:
        json.dump(st, f)
    os.replace(tmp, STATE_PATH)


inflow = deque()  # (ts, amount) deposits into exchange wallets, for the 10-min flood alert
last_flood_alert = 0


def handle(lg):
    global last_flood_alert
    frm = "0x" + lg["topics"][1][-40:]
    to = "0x" + lg["topics"][2][-40:]
    v = int(lg["data"], 16) / 10 ** DECIMALS
    if v < MIN_BTW:
        return
    now = time.time()
    if to in EXCHANGE:
        inflow.append((now, v))
    while inflow and inflow[0][0] < now - 600:
        inflow.popleft()
    # the exchange hot wallet is busy: only report its big moves, and only if no
    # watched non-exchange wallet is on the other side (those are always reported)
    other_watched = (frm in WALLETS and frm not in EXCHANGE) or (to in WALLETS and to not in EXCHANGE)
    if (frm in EXCHANGE or to in EXCHANGE) and not other_watched and v < EXCH_MIN_BTW:
        pass
    else:
        tx = lg["transactionHash"]
        tg(f"{classify(frm, to)}\n{label(frm)} → {label(to)}\n<b>{fmt_amt(v)}</b>\n"
           f"блок {int(lg['blockNumber'], 16)} · <a href='https://bscscan.com/tx/{tx}'>tx</a>")
    total = sum(a for _, a in inflow)
    if total >= FLOOD_BTW and now - last_flood_alert > 600:
        last_flood_alert = now
        tg(f"🚨 Приток на биржу за 10 мин: <b>{fmt_amt(total)}</b>")


def chain_loop():
    st = load_state()
    head = int(rpc("eth_blockNumber", []), 16) - CONFIRMATIONS
    nxt = st.get("next_block") or head  # first run: start from now
    log.info("chain loop from block %s (head %s)", nxt, head)
    errors = 0
    while True:
        try:
            head = int(rpc("eth_blockNumber", []), 16) - CONFIRMATIONS
            while nxt <= head:
                to = min(head, nxt + MAX_RANGE - 1)
                for lg in get_logs(nxt, to):
                    handle(lg)
                nxt = to + 1
                save_state({"next_block": nxt})
            errors = 0
        except Exception as e:  # keep running through RPC hiccups
            errors += 1
            log.warning("chain error #%d: %s", errors, e)
            if errors == 20:
                tg(f"⚠️ RPC не отвечает уже 20 раз подряд: {e}")
            time.sleep(min(60, POLL_SEC * errors))
            continue
        time.sleep(POLL_SEC)


# ---------------------------------------------------------------- market loop
def market():
    s = session.get(f"{GATE}/spot/tickers", params={"currency_pair": "BTW_USDT"}, timeout=10).json()[0]
    f = session.get(f"{GATE}/futures/usdt/tickers", params={"contract": "BTW_USDT"}, timeout=10).json()[0]
    spot, fut = float(s["last"]), float(f["last"])
    price_cache["spot"] = spot
    return {"spot": spot, "fut": fut, "mark": float(f["mark_price"]), "index": float(f["index_price"]),
            "basis": (fut / spot - 1) * 100, "funding": float(f["funding_rate"]) * 100,
            "funding_next": float(f.get("funding_rate_indicative") or f["funding_rate"]) * 100,
            "oi": float(f["total_size"]), "chg": float(s["change_percentage"])}


def status_text(m):
    return (f"BTW · спот <b>{m['spot']:.4f}</b> ({m['chg']:+.1f}% 24ч)\n"
            f"фьюч {m['fut']:.4f} · марк {m['mark']:.4f} · индекс {m['index']:.4f}\n"
            f"разрыв фьюч/спот <b>{m['basis']:+.1f}%</b> · funding {m['funding']:+.3f}% "
            f"(след. {m['funding_next']:+.3f}%)\nOI {m['oi']:,.0f} контрактов").replace(",", " ")


def market_loop():
    lo, hi = MKT.get("price_below"), MKT.get("price_above")
    fund_above = MKT.get("funding_above_pct")
    basis_abs = MKT.get("basis_abs_pct")
    cooldown = MKT.get("cooldown_sec", 900)
    fired = {}

    def alert(key, text):
        if time.time() - fired.get(key, 0) > cooldown:
            fired[key] = time.time()
            tg(text)

    prev = None
    while True:
        try:
            m = market()
            if lo is not None and m["fut"] < lo:
                alert("lo", f"📉 Фьючерс пробил {lo}: <b>{m['fut']:.4f}</b>\n" + status_text(m))
            if hi is not None and m["fut"] > hi:
                alert("hi", f"📈 Фьючерс пробил {hi}: <b>{m['fut']:.4f}</b>\n" + status_text(m))
            if fund_above is not None and m["funding_next"] > fund_above:
                alert("fund", f"🔄 Funding развернулся: {m['funding_next']:+.3f}%\n" + status_text(m))
            if basis_abs is not None and abs(m["basis"]) > basis_abs:
                alert("basis", f"⚖️ Разрыв фьюч/спот {m['basis']:+.1f}%\n" + status_text(m))
            if prev and prev["oi"] and abs(m["oi"] / prev["oi"] - 1) * 100 > MKT.get("oi_jump_pct", 8):
                alert("oi", f"📊 OI за минуту {(m['oi'] / prev['oi'] - 1) * 100:+.1f}%\n" + status_text(m))
            prev = m
        except Exception as e:
            log.warning("market error: %s", e)
        time.sleep(MKT.get("poll_sec", 60))


# ---------------------------------------------------------------- commands
def commands_loop():
    off = None
    while True:
        try:
            r = session.get(f"https://api.telegram.org/bot{TG_TOKEN}/getUpdates",
                            params={"timeout": 50, "offset": off}, timeout=60).json()
            for u in r.get("result", []):
                off = u["update_id"] + 1
                msg = u.get("message") or {}
                chat = str(msg.get("chat", {}).get("id"))
                text = (msg.get("text") or "").split("@")[0].strip()
                if chat != str(TG_CHAT_ID):  # only answer the configured chat
                    continue
                if text == "/status":
                    tg(status_text(market()), chat)
                elif text == "/addrs":
                    tg("\n".join(f"{v['name']} ({v.get('role', '-')}): <code>{a}</code>"
                                 for a, v in WALLETS.items()), chat)
        except Exception as e:
            log.warning("commands error: %s", e)
            time.sleep(5)


if __name__ == "__main__":
    try:
        price_cache["spot"] = market()["spot"]
    except Exception:
        pass
    tg(f"✅ BTW-бот запущен. Слежу за {len(WALLETS)} адресами. /status /addrs")
    for fn in (market_loop, commands_loop):
        threading.Thread(target=fn, daemon=True).start()
    chain_loop()
