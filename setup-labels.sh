#!/usr/bin/env bash
# 一鍵建立所有標籤。先在 repo 資料夾執行 `gh auth login`，再跑這個。
# 用法：bash setup-labels.sh <owner>/<repo>
set -euo pipefail
REPO="${1:?用法: bash setup-labels.sh owner/repo}"
mk(){ gh label create "$1" --repo "$REPO" --color "$2" --description "$3" --force; }

# 招式
mk "E1 停機"        d73a4a "事故：EC2 被停機"
mk "E2 灌記憶體"     e99695 "事故：記憶體/CPU 過載"
mk "E3 刪防火牆"     fbca04 "事故：安全群組規則被刪"
mk "E4 刪備份"       5319e7 "事故：S3 存檔被刪"
# 類型 / 狀態
mk "task"           c5def5 "建置任務 / 步驟"
mk "incident"       b60205 "事故紀錄"
mk "auto-remediated" 0e8a16 "已由自動化修復"
# 角色
mk "R2 主機"        bfd4f2 ""
mk "R3 網路"        bfd4f2 ""
mk "R4 備份"        bfd4f2 ""
mk "R5 監控"        bfd4f2 ""
mk "R6 稽核"        bfd4f2 ""
mk "R7 攻擊/指揮"   bfd4f2 "R7 兼原 R1"
# 目標組
for g in 1 2 3 4 5; do mk "第${g}組" ededed "攻防對象"; done
echo "✅ 標籤建立完成：$REPO"
