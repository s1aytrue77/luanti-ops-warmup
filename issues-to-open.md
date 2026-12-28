# 開工用的任務卡

照 `CLAUDE.md` 的格式寫：一張卡只寫一件事，五個標題一字不差。

開卡方式（二選一）：

- 網頁：Issues → New issue → 選「任務卡」，標題貼到標題欄，內文貼到內容，右側設 Assignee、加 Labels
- 指令：把內文存成 `card.md`，執行下面那行，再刪掉 `card.md`（不要 commit）

接卡的人開始做就留言「開始做」；做完留言附證據，由**另一位組員**驗收後才 Close。進度直接看 Issue 的 open／closed 和標籤。

---

## R2 主機

### [R2][E1] EC2 被停機時自動開機

- **Labels**：E1 停機、R2 主機
- **指令**：`gh issue create --title "[R2][E1] EC2 被停機時自動開機" --body-file card.md --assignee henry10188474-glitch --label "task" --label "E1 停機" --label "R2 主機"`

```markdown
### 交給誰
@henry10188474-glitch

### 要做什麼
部署並實測 `luanti-autoheal.yaml` 裡 E1 的自動修復：EventBridge 偵測到遊戲主機變成 stopped，觸發 Remediation Lambda 執行 `start-instances`，再自動開一張事故 Issue。

### 為什麼需要
攻擊手的 E1 會把主機停掉。沒有自動開機，就要等人發現再手動開，玩家會斷線很久。

### 做到什麼程度算完成
1. 攻擊手執行 `incident E1` 之後，主機在幾十秒內自己變回 running
2. GitHub 自動多一張帶 `auto-remediated` 標籤的 E1 事故 Issue
3. 留言附上實測截圖（遮掉執行個體 ID）
4. 由另一位組員驗收

### 相關檔案或連結
`infra/luanti-autoheal.yaml`（EventBridge 規則、Remediation Lambda）
```

### [R2][E2] 記憶體或 CPU 告警時自動重啟遊戲容器

- **Labels**：E2 灌記憶體、R2 主機
- **指令**：`gh issue create --title "[R2][E2] 記憶體或 CPU 告警時自動重啟遊戲容器" --body-file card.md --assignee henry10188474-glitch --label "task" --label "E2 灌記憶體" --label "R2 主機"`

```markdown
### 交給誰
@henry10188474-glitch

### 要做什麼
部署並實測 E2 的自動修復：CloudWatch 記憶體／CPU 告警 → SNS → Lambda 用 SSM 重啟遊戲容器，容器設定 `restart=always`，再自動開一張事故 Issue。

### 為什麼需要
攻擊手的 E2 會把記憶體或 CPU 灌滿，遊戲變卡甚至當掉。自動重啟容器可以讓服務自己恢復。

### 做到什麼程度算完成
1. 攻擊手執行 `incident E2` 之後，告警變成 ALARM
2. 遊戲容器自動重啟，玩家可以重新連上
3. GitHub 自動多一張 E2 事故 Issue
4. 留言附上實測截圖，由另一位組員驗收

### 相關檔案或連結
`infra/luanti-autoheal.yaml`、`infra/luanti-stack.yaml`（CloudWatch 告警、SNS）
```

## R3 網路

### [R3][E3] AWS Config 偵測防火牆規則被刪並自動加回

- **Labels**：E3 刪防火牆、R3 網路
- **指令**：`gh issue create --title "[R3][E3] AWS Config 偵測防火牆規則被刪並自動加回" --body-file card.md --assignee littlenuggets4427 --label "task" --label "E3 刪防火牆" --label "R3 網路"`

```markdown
### 交給誰
@littlenuggets4427

### 要做什麼
部署並實測 E3 的自動修復：自訂 AWS Config 規則檢查安全群組有沒有 UDP 30000，變成不合規就觸發 Remediation Lambda 把規則加回去，再自動開事故 Issue。

### 為什麼需要
攻擊手的 E3 會刪掉 UDP 30000 的規則，玩家就連不進遊戲。要能自動發現並補回去。

### 做到什麼程度算完成
1. 攻擊手執行 `incident E3` 之後，Config 規則變成 NON_COMPLIANT
2. UDP 30000 的規則自動加回，玩家可以連線
3. GitHub 自動多一張 E3 事故 Issue
4. 留言附上實測截圖（遮掉安全群組 ID），由另一位組員驗收

### 相關檔案或連結
`infra/luanti-autoheal.yaml`（Config 規則、EvaluatorFunction、Remediation Lambda）
```

## R4 備份

### [R4][E4] 存檔被刪時自動移除 DeleteMarker 救回

- **Labels**：E4 刪備份、R4 備份
- **指令**：`gh issue create --title "[R4][E4] 存檔被刪時自動移除 DeleteMarker 救回" --body-file card.md --assignee Gimin1012 --label "task" --label "E4 刪備份" --label "R4 備份"`

```markdown
### 交給誰
@Gimin1012

### 要做什麼
部署並實測 E4 的自動修復：備份桶開版本控制，刪除事件經 SNS 觸發 Lambda，移除最新的 DeleteMarker，把存檔救回來，再自動開事故 Issue。

### 為什麼需要
攻擊手的 E4 會刪掉 S3 上的存檔。有版本控制還救得回來，但要自動做才來得及。

### 做到什麼程度算完成
1. 攻擊手執行 `incident E4` 之後，被刪的存檔自動恢復
2. GitHub 自動多一張 E4 事故 Issue
3. 留言附上實測截圖（遮掉桶名稱），由另一位組員驗收

### 相關檔案或連結
`infra/luanti-stack.yaml`（備份桶）、`infra/luanti-autoheal.yaml`（還原 Lambda）
```

## R5 監控

### [R5] 建好 CloudWatch 告警、儀表板和 SNS 通知

- **Labels**：R5 監控
- **指令**：`gh issue create --title "[R5] 建好 CloudWatch 告警、儀表板和 SNS 通知" --body-file card.md --assignee opken891208 --label "task" --label "R5 監控"`

```markdown
### 交給誰
@opken891208

### 要做什麼
部署 `luanti-stack.yaml` 裡的 CloudWatch Agent、儀表板、告警和 SNS，盯記憶體、CPU、硬碟、在線人數和心跳。

### 為什麼需要
要比玩家先知道出事，E2 的自動修復也要靠這裡的告警觸發。

### 做到什麼程度算完成
1. 灌壓力時告警變成 ALARM
2. 信箱收到通知
3. 儀表板看得到圖
4. 留言附上截圖，由另一位組員驗收

### 相關檔案或連結
`infra/luanti-stack.yaml`（CloudWatch Agent、Dashboard、Alarm、SNS）
```

## R6 稽核

### [R6] CloudTrail 和 AWS Config 組態歷史查得到誰改了什麼

- **Labels**：R6 稽核
- **指令**：`gh issue create --title "[R6] CloudTrail 和 AWS Config 組態歷史查得到誰改了什麼" --body-file card.md --assignee flowey-stack --label "task" --label "R6 稽核"`

```markdown
### 交給誰
@flowey-stack

### 要做什麼
CloudTrail 送進 CloudWatch Logs，AWS Config 記錄安全群組和 EC2 的組態變更歷史，並寫好查詢方法。

### 為什麼需要
每次事故都要查得出是誰、幾點、改了什麼，事後報告才寫得出時間線。

### 做到什麼程度算完成
1. E3 發生後，能在 CloudTrail 查到操作的身分和時間
2. 能在 Config 看到安全群組改前改後的樣子
3. 留言附上查詢步驟和截圖（遮掉帳號 ID），由另一位組員驗收

### 相關檔案或連結
`infra/luanti-stack.yaml`（CloudTrail）、`infra/luanti-autoheal.yaml`（Config 記錄器）
```

### [R6] 自動修復後由 Lambda 自動開 GitHub 事故 Issue

- **Labels**：R6 稽核、auto-remediated
- **指令**：`gh issue create --title "[R6] 自動修復後由 Lambda 自動開 GitHub 事故 Issue" --body-file card.md --assignee flowey-stack --label "task" --label "R6 稽核" --label "auto-remediated"`

```markdown
### 交給誰
@flowey-stack

### 要做什麼
Remediation Lambda 修好之後，用 GitHub API 自動開事故 Issue。token 放 Secrets Manager，用細粒度 PAT，只給這個 repo 的 Issues: write。

### 為什麼需要
四種事故的自動修復都要留下紀錄，靠人手動開 Issue 會漏。

### 做到什麼程度算完成
1. 任一招攻擊之後，GitHub 自動多一張帶 `auto-remediated` 的事故 Issue
2. token 沒有出現在 repo、Issue 或 Lambda 的程式碼裡
3. 由另一位組員驗收

### 相關檔案或連結
`infra/luanti-autoheal.yaml`（Secrets Manager、Remediation Lambda）
```

## R7 攻擊手 兼 R1 指揮

### [R7] 照輪值表攻擊第 2、3、4 組並記錄

- **Labels**：R7 攻擊/指揮、第2組、第3組、第4組
- **指令**：`gh issue create --title "[R7] 照輪值表攻擊第 2、3、4 組並記錄" --body-file card.md --assignee s1aytrue77 --label "task" --label "R7 攻擊/指揮" --label "第2組" --label "第3組" --label "第4組"`

```markdown
### 交給誰
@s1aytrue77

### 要做什麼
照輪值表連跳板，對第 2、3、4 組執行 `incident E1`～`E4`，記下每一招動手的時間和證據。

### 為什麼需要
守方要拿攻擊時間跟自己的事故 Issue 對時間線，才看得出自動修復花了多久。

### 做到什麼程度算完成
1. 攻擊紀錄表每一招都有動手時間和證據
2. 能和對方組的事故 Issue 對得上時間
3. 紀錄裡不寫事故角色名稱、授權內容和資源 ID

### 相關檔案或連結
無
```

### [R7] 建好標籤和 Issue 模板

- **Labels**：R7 攻擊/指揮
- **指令**：`gh issue create --title "[R7] 建好標籤和 Issue 模板" --body-file card.md --assignee s1aytrue77 --label "task" --label "R7 攻擊/指揮"`

```markdown
### 交給誰
@s1aytrue77

### 要做什麼
建標籤（`bash setup-labels.sh <owner>/<repo>`）、確認 Issue 模板在 `.github/ISSUE_TEMPLATE/` 生效。進度直接看 Issue 狀態和標籤。

### 為什麼需要
全組的建置步驟和事故都要進得了 Issue，才看得到每個人做到哪裡。

### 做到什麼程度算完成
1. 組員可以用「任務卡」和「事故紀錄」模板開 Issue
2. 標籤都建好
3. 進度直接看 Issue 的 open／closed 和標籤

### 相關檔案或連結
`setup-labels.sh`、`labels.md`、`.github/ISSUE_TEMPLATE/`
```

### [R7] 設定 AWS Budget 預算告警

- **Labels**：R7 攻擊/指揮
- **指令**：`gh issue create --title "[R7] 設定 AWS Budget 預算告警" --body-file card.md --assignee s1aytrue77 --label "task" --label "R7 攻擊/指揮"`

```markdown
### 交給誰
@s1aytrue77

### 要做什麼
用 `luanti-stack.yaml` 的 Budgets 設月額和門檻通知。

### 為什麼需要
AWS Config 會持續計費，要及早發現帳單爆量。

### 做到什麼程度算完成
1. 預算和門檻設好
2. 超過門檻會寄信
3. 留言附上設定截圖（遮掉帳號 ID 和 email），由另一位組員驗收

### 相關檔案或連結
`infra/luanti-stack.yaml`（Budgets）
```

### [R7] 彙整事故時間線和事後報告

- **Labels**：R7 攻擊/指揮
- **指令**：`gh issue create --title "[R7] 彙整事故時間線和事後報告" --body-file card.md --assignee s1aytrue77 --label "task" --label "R7 攻擊/指揮"`

```markdown
### 交給誰
@s1aytrue77

### 要做什麼
把所有任務卡和事故 Issue 的時間、修復方式、證據整理成一條事故時間線，寫成報告。

### 為什麼需要
專題要交報告，也要展示自動修復有沒有成功、花了多久。

### 做到什麼程度算完成
1. 報告涵蓋全部事故和每個人負責的部分
2. 每個事故都有發生、發現、修復、恢復的時間
3. 報告裡沒有真實姓名和資源 ID

### 相關檔案或連結
全部的任務卡和事故 Issue
```

### [R5] Slack 告警通知

- **Labels**：R5 監控
- **指令**：`gh issue create --title "[R5] Slack 告警通知" --body-file card.md --assignee opken891208 --label "task" --label "R5 監控"`

```markdown
### 交給誰
@opken891208

### 要做什麼
部署 `infra/slack-alerts.yaml`，訂閱既有的告警 SNS topic，用 Lambda 把 CloudWatch 告警轉發到 Slack 頻道。webhook 放 Secrets Manager，設定見 `docs/slack-setup.md`。

### 為什麼需要
告警只進信箱容易漏看；發到 Slack 全組即時看到，反應更快。

### 做到什麼程度算完成
1. Slack App 的 Incoming Webhook 建好，URL 放進 Secrets Manager（不寫進任何檔案或 commit）
2. 灌壓力觸發告警 → Slack 頻道跳出訊息
3. 確認沒有多開 AWS Config 記錄器、不和 autoheal 重複計費
4. 留言附上截圖，由另一位組員驗收

### 相關檔案或連結
`infra/slack-alerts.yaml`、`docs/slack-setup.md`
```
