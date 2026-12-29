# 角色分工與技術設定

## 分工（代號 R1～R7，不寫姓名）
原 R1 離訓，工作併入 R7。

| 代號 | GitHub 帳號 | 負責 |
|---|---|---|
| R2 主機 | henry10188474-glitch | E1、E2 自動修復；顧主機 |
| R3 網路 | littlenuggets4427 | E3；安全群組 |
| R4 備份 | Gimin1012 | E4；備份／還原；AWS Budget 預算 |
| R5 監控 | opken891208 | 告警、儀表板、SNS、Slack 告警 |
| R6 稽核 | flowey-stack | CloudTrail、Config 歷史、自動開事故 Issue |
| R7 攻擊兼指揮 | s1aytrue77 | 攻擊、彙整報告、平台維護（原 R1 併入） |

## 本組技術設定（動手前先確認）
- AWS 區域：雪梨 `ap-southeast-2`，全組同一個專案。
- 資源標籤：`Project=luanti-warmup`。
- 遊戲埠只有 UDP `30000`；不開 SSH，登入主機用 Session Manager。
- Luanti 版本 `5.18.1`，伺服器和客戶端一致。
- 部署順序：先 `luanti-stack.yaml`，再 `luanti-autoheal.yaml`；autoheal 的 `GitHubRepo` 填 `s1aytrue77/luanti-ops-warmup`。
- 送 PR 前跑 `cfn-lint infra/*.yaml`（CI 也會自動跑）。
- 更新堆疊前先看 Change Set；**看到 `GameServer` 或 `BackupBucket` 要取代或刪除，就停下來問主人**。
- 上課排程（#46，台灣時間）：每週四 11:50 自動開機並啟用 E1 規則；18:30 停用 E1、18:31 自動關機（下課後留 30 分鐘緩衝）。其他時間要用就手動開機；這時 E1 規則是關的，關機不會被開回來。非上課時間要測 E1，先手動啟用規則，測完再停用。

## 共用 YAML 段落負責人（改前先開卡、找負責人 review）
| 檔案 | 段落 | 負責人 |
|---|---|---|
| infra/luanti-stack.yaml | Network | R3 |
| | Server | R2 |
| | Storage | R4 |
| | Alerts / Alarms / Dashboard | R5 |
| | CloudTrail / Logs | R6 |
| | Budget | R4 |
| infra/luanti-autoheal.yaml | E1、E2 修復 | R2 |
| | Config 規則、E3 修復 | R3 |
| | E4 修復 | R4 |
| | 開 Issue、GitHub token | R6 |
| infra/slack-alerts.yaml | 全部（Slack 告警） | R5 |
