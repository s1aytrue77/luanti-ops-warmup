# Luanti AWS 維運賽 — 自動修復專題

把攻防演練當成真實事故管理：在 AWS 上跑 Luanti 遊戲伺服器，被攻擊時**自動偵測 → 自動修復 → 自動開 GitHub Issue**。全組所有「建置步驟」和「事故」都用 Issue 追蹤。

## 架構：事故 → 偵測 → 自動修 → 開 Issue

| 事故 | 偵測（誰發現） | 自動修復 | 開 Issue |
|---|---|---|---|
| **E1 停機** | EventBridge（EC2 變 stopped） | Lambda 自動 `start-instances` | ✅ |
| **E2 灌記憶體/CPU** | CloudWatch 告警 | SSM 重啟遊戲容器 | ✅ |
| **E3 刪防火牆** | **AWS Config** 規則（SG 少了 UDP 30000 → 不合規） | Lambda 自動加回規則 | ✅ |
| **E4 刪備份** | S3 版本控制 + 刪除事件 | Lambda 移除 DeleteMarker 救回 | ✅ |

- 自動修復與開 Issue 的程式：`infra/luanti-autoheal.yaml`
- 遊戲主機 / 網路 / 備份 / 監控 / 稽核的基礎建設：`infra/luanti-stack.yaml`

## 分工（6 人；原 R1 離訓，工作併入 R7）

| 角色 | 負責的事故 | 這次要建的自動化 | 攻防當天 |
|---|---|---|---|
| **R2 主機** | E1、E2 | EC2 被停→自動開機；記憶體告警→自動重啟容器 | 顧主機、驗證自動復原 |
| **R3 網路** | E3 | AWS Config 規則偵測防火牆被刪→自動加回 | 顧安全群組 |
| **R4 備份** | E4 | S3 版本控制＋刪除事件→自動移除 DeleteMarker | 顧備份、必要時手動還原 |
| **R5 監控** | — | CloudWatch 告警＋儀表板＋SNS | 第一個發現、通報 |
| **R6 稽核** | — | CloudTrail＋Config 組態歷史；Lambda 自動開 Issue（Secrets Manager 放 token） | 查誰幾點做了什麼 |
| **R7 攻擊手 兼 R1 指揮** | 攻擊 | repo/標籤/模板/Projects、AWS Budget 預算告警、彙整報告 | 照輪值表進攻 |

## Issue 流程（每個人都一樣）
1. **開一張任務 Issue**（用「任務 / 建置步驟」模板），標題 `[角色][招式] 做什麼`。
2. 右側把**自己設為 Assignee**，加 **Labels**（招式＋角色）。
3. **做的每一步寫成 Comment**（指令、截圖、遇到的問題）。
4. 完成後留一則「完成」Comment（附實測截圖＋自動產生的事故 Issue 連結），再 **Close**。
5. 事故（攻擊）則用「事故紀錄」模板；自動化會自動開，人工可補時間與證據。
6. R7/R1 用 **Projects 看板**（Todo / In Progress / Done）追所有人的進度。

## 部署步驟
1. 部署 `infra/luanti-stack.yaml`，記下 Outputs：`InstanceId`、`SecurityGroupId`、`BackupBucketName`、`AlertTopic`。
2. 部署 `infra/luanti-autoheal.yaml`，參數填上面四個＋`GitHubRepo`（本 repo）。
3. 到 Secrets Manager 把 `...-github-token` 改成細粒度 PAT（對本 repo 有 **Issues: write**），格式 `{"token":"ghp_..."}`。
4. 建好標籤：`bash setup-labels.sh <owner>/<repo>`（需先 `gh auth login`）。

## ⚠️ 成本
AWS Config 會依記錄的組態項目與規則評估計費。**課程結束把 CloudFormation stack 刪掉**，recorder 才會停止計費。R7/R1 的 AWS Budget 告警用來及早發現爆量。

## 檔案
```
.github/ISSUE_TEMPLATE/   任務、事故 Issue 模板
infra/luanti-stack.yaml   主基礎建設（主機/網路/備份/監控/稽核/預算）
infra/luanti-autoheal.yaml 自動修復 + AWS Config + 自動開 Issue
setup-labels.sh           一鍵建立標籤
labels.md                 標籤清單
```
