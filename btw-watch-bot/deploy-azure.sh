#!/usr/bin/env bash
# Deploy the BTW watch bot to a small Azure VM from Azure Cloud Shell.
# Usage (in Cloud Shell): bash deploy-azure.sh
# Optional env: RG, LOC, VM, SIZE, BSC_RPC
set -euo pipefail
cd "$(dirname "$0")"

RG=${RG:-btw-bot-rg}
LOC=${LOC:-westeurope}
VM=${VM:-btw-bot}
SIZE=${SIZE:-Standard_B1s}
BSC_RPC=${BSC_RPC:-https://bsc-rpc.publicnode.com}

read -rsp "TG_TOKEN (от @BotFather, ввод скрыт): " TG_TOKEN; echo
read -rp  "TG_CHAT_ID: " TG_CHAT_ID
[ -n "$TG_TOKEN" ] && [ -n "$TG_CHAT_ID" ] || { echo "нужны TG_TOKEN и TG_CHAT_ID"; exit 1; }

CI=$(mktemp)
trap 'rm -f "$CI"' EXIT
b64() { base64 -w0 "$1"; }
cat > "$CI" <<EOF
#cloud-config
package_update: true
packages: [python3-venv]
write_files:
  - path: /opt/btw-watch-bot/bot.py
    encoding: b64
    content: $(b64 bot.py)
  - path: /opt/btw-watch-bot/watch.json
    encoding: b64
    content: $(b64 watch.json)
  - path: /etc/systemd/system/btw-bot.service
    encoding: b64
    content: $(b64 btw-bot.service)
  - path: /opt/btw-watch-bot/.env
    permissions: '0600'
    encoding: b64
    content: $(printf 'TG_TOKEN=%s\nTG_CHAT_ID=%s\nBSC_RPC=%s\n' "$TG_TOKEN" "$TG_CHAT_ID" "$BSC_RPC" | base64 -w0)
runcmd:
  - python3 -m venv /opt/btw-watch-bot/venv
  - /opt/btw-watch-bot/venv/bin/pip install requests==2.32.3
  - systemctl daemon-reload
  - systemctl enable --now btw-bot
EOF

echo ">> группа ресурсов $RG ($LOC)"
az group create -n "$RG" -l "$LOC" -o none
echo ">> создаю VM $VM ($SIZE), 2-4 минуты..."
az vm create -g "$RG" -n "$VM" --image Ubuntu2404 --size "$SIZE" \
  --admin-username azureuser --generate-ssh-keys \
  --custom-data "$CI" --nsg-rule NONE -o table
echo
echo "Готово. Через 1-3 минуты бот напишет в Telegram «BTW-бот запущен»."
echo "Логи:      az vm run-command invoke -g $RG -n $VM --command-id RunShellScript --scripts 'journalctl -u btw-bot -n 50 --no-pager'"
echo "Перезапуск: az vm run-command invoke -g $RG -n $VM --command-id RunShellScript --scripts 'systemctl restart btw-bot'"
echo "Удалить всё: az group delete -n $RG --yes"
