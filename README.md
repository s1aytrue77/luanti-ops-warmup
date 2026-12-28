# Luanti AWS 維運賽 — 自動修復專題

把攻防演練當成真實事故管理：在 AWS 上跑 Luanti 遊戲伺服器，被攻擊時**自動偵測 → 自動修復 → 自動開 GitHub Issue**。全組所有「建置步驟」和「事故」都用 Issue 追蹤。

> 全組 agent 的協作規則以 **`CLAUDE.md`** 為準，每個人的 AI 都先讀它再做事。

## 架構：事故 → 偵測 → 自動修 → 開 Issue

| 事故 | 偵測（誰發現） | 自動修復 | 開 Issue |
|---|---|---|---|
| **E1 停機** | EventBridge（EC2 變 stopped） | Lambda 自動 `start-instances` | ✅ |
| **E2 灌記憶體/CPU** | CloudWatch 告警 | SSM 重啟遊戲容器 | ✅ |
| **E3 刪防火牆** | **AWS Config** 規則（SG 少了 UDP 30000 → 不合規） | Lambda 自動加回規則 | ✅ |
| **E4 刪備份** | S3 版本控制 + 刪除事件 | Lambda 移除 DeleteMarker 救回 | ✅ |

- 自動修復與開 Issue 的程式：`infra/luanti-autoheal.yaml`
- 基礎建設（主機/網路/備份/監控/稽核/預算）：`infra/luanti-stack.yaml`
- 告警同時發到信箱和 **Slack**：`infra/slack-alerts.yaml`（設定見 `docs/slack-setup.md`）

## 分工（6 人；原 R1 離訓，工作併入 R7）

| 角色 | 負責的事故 | 這次要建的自動化 | 攻防當天 |
|---|---|---|---|
| **R2 主機** | E1、E2 | EC2 被停→自動開機；記憶體告警→自動重啟容器 | 顧主機、驗證自動復原 |
| **R3 網路** | E3 | AWS Config 規則偵測防火牆被刪→自動加回 | 顧安全群組 |
| **R4 備份** | E4 | S3 版本控制＋刪除事件→自動移除 DeleteMarker | 顧備份、必要時手動還原 |
| **R5 監控** | — | CloudWatch 告警＋儀表板＋SNS＋**Slack 告警** | 第一個發現、通報 |
| **R6 稽核** | — | CloudTrail＋Config 組態歷史；Lambda 自動開 Issue（Secrets Manager 放 token） | 查誰幾點做了什麼 |
| **R7 攻擊手 兼 R1 指揮** | 攻擊 | repo/標籤/模板/Projects、AWS Budget 預算告警、彙整報告 | 照輪值表進攻 |

## Issue 流程（全組統一；細節見 `CLAUDE.md`）
1. **開一張任務 Issue**（用「任務 / 建置步驟」模板），標題 `[角色][招式] 做什麼`，內容先給主人看過再開。
2. **Assignee 設為實際要做的人**（可以開給別人），加 **Labels**（招式＋角色，用 `labels.md` 的全名）。
3. **每做一步寫一則 Comment**（指令、截圖、遇到的問題）。
4. 改共用檔案走 **PR**：開分支 `card-卡號`、PR 說明寫「對應 #卡號」、**至少一位組員 review**，不能合併自己的。
5. 完成後留「完成」Comment 附實測證據，**請另一位組員驗收，由驗收的人 Close**（做的人不關自己的卡）。
6. 事故（攻擊）用「事故紀錄」模板；自動化會自動開，人工補時間與證據，由當班的人驗收 Close。
7. 用 **Projects 看板**（To do / In Progress / **In Review** / Done）追進度；移到 Done＝已驗收。

## 部署步驟
1. 部署 `infra/luanti-stack.yaml`，記下 Outputs：`InstanceId`、`SecurityGroupId`、`BackupBucketName`、`AlertTopic`。
2. 部署 `infra/luanti-autoheal.yaml`，參數填上面四個＋`GitHubRepo`（本 repo）。
3. 到 Secrets Manager 把 `...-github-token` 改成細粒度 PAT（對本 repo 有 **Issues: write**），格式 `{"token":"ghp_..."}`。
4. 建好標籤：`bash setup-labels.sh <owner>/<repo>`（需先 `gh auth login`）。
5. （選配）部署 `infra/slack-alerts.yaml` 把告警接到 Slack，`AlertTopicArn` 填步驟 1 的 `AlertTopic`，設定見 `docs/slack-setup.md`。

## ⚠️ 成本
AWS Config 會依記錄的組態項目與規則評估計費。**課程結束把 CloudFormation stack 刪掉**，recorder 才會停止計費。R7/R1 的 AWS Budget 告警用來及早發現爆量。

## 檔案
```
.github/ISSUE_TEMPLATE/     任務、事故 Issue 模板
CLAUDE.md                   全組 agent 協作規則（單一真相來源）
infra/luanti-stack.yaml     主基礎建設（主機/網路/備份/監控/稽核/預算）
infra/luanti-autoheal.yaml  自動修復 + AWS Config + 自動開 Issue
infra/slack-alerts.yaml     Slack 告警（訂閱既有 SNS）
docs/slack-setup.md         Slack webhook 設定步驟
setup-labels.sh             一鍵建立標籤
labels.md                   標籤清單
issues-to-open.md           開工用的任務 Issue 內容
```
