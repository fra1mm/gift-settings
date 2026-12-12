# BTW watch bot

Telegram-бот: присылает каждый перевод BTW (BSC, `0x4440…acaa`) по кошелькам из `watch.json`, а также алерты по рынку Gate (цена, разрыв фьючерс/спот, funding, OI).

## 1. Telegram
1. В @BotFather: `/newbot` → получить токен.
2. Написать своему боту любое сообщение, открыть `https://api.telegram.org/bot<ТОКЕН>/getUpdates` → взять `chat.id`.
3. `cp .env.example .env` и вписать `TG_TOKEN`, `TG_CHAT_ID`.

## 2. Запуск через Docker (проще всего)
```bash
scp -r btw-watch-bot user@server:/opt/
ssh user@server
cd /opt/btw-watch-bot && cp .env.example .env && nano .env
docker compose up -d --build
docker compose logs -f
```

## 2б. Без Docker (systemd)
```bash
cd /opt/btw-watch-bot
python3 -m venv venv && venv/bin/pip install requests
cp .env.example .env && nano .env
sudo cp btw-bot.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now btw-bot
journalctl -u btw-bot -f
```

## Настройки (`watch.json`)
| Поле | Что делает |
|---|---|
| `wallets` | адреса для слежки; `role`: `vault` (сейф), `distributor`, `relay`, `exchange` |
| `min_btw` | переводы меньше — игнорировать (пыль) |
| `exchange_min_btw` | для кошелька биржи — сообщать только движения от этого объёма (у него сотни переводов в час) |
| `exchange_inflow_10m_btw` | алерт, если на биржу зашло больше за 10 мин |
| `market.price_below/above` | уровни цены фьючерса |
| `market.funding_above_pct` | алерт, когда следующий funding выше значения (в %) |
| `market.basis_abs_pct` | алерт по разрыву фьючерс/спот |

Переводы между любыми адресами из списка и чужими всегда приходят, кроме мелких движений кошелька биржи с чужими адресами.
После правки `watch.json`: `docker compose restart` (или `systemctl restart btw-bot`).

## Команды в чате
`/status` — цена, разрыв, funding, OI. `/addrs` — список отслеживаемых адресов.

## RPC
По умолчанию публичный `bsc-rpc.publicnode.com`. Если начнутся ошибки/лимиты — взять бесплатный ключ NodeReal, Ankr или QuickNode и прописать в `BSC_RPC`. Последний обработанный блок хранится в `data/state.json`, после перезапуска бот догоняет пропущенное.
