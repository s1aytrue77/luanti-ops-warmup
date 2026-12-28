# 開工用的任務 Issue（直接複製貼上開 Issue）

每個人到 repo → Issues → New issue → 選「任務 / 建置步驟」，把對應區塊的標題貼到標題欄、內文貼到內容，右側設自己為 Assignee、加標籤。

---

## R2 主機

### [R2][E1] EC2 被停自動開機
- **目標**：攻擊手 E1 停機後，主機能自己開回來，不用人工。
- **做法**：luanti-autoheal.yaml 的 EventBridge（EC2 state=stopped）→ Remediation Lambda `start-instances`。
- **怎麼驗證**：攻擊手 `incident E1` → 幾十秒後主機 running，GitHub 多一則「[E1] 已自動重啟」Issue。
- **Labels**：E1 停機、R2 主機

### [R2][E2] 記憶體/CPU 告警自動重啟容器
- **目標**：灌記憶體/CPU 時，容器自動重啟、玩家盡量不斷線。
- **做法**：CloudWatch 告警 → SNS → Lambda 用 SSM 重啟容器；容器設 `restart=always`。
- **怎麼驗證**：攻擊手 `incident E2` → 告警觸發 → 容器重啟 → 自動開 Issue。
- **Labels**：E2 灌記憶體、R2 主機

---

## R3 網路

### [R3][E3] AWS Config 偵測防火牆被刪並自動加回
- **目標**：安全群組的 UDP 30000 被刪，系統判定不合規並自動加回。
- **做法**：luanti-autoheal.yaml 的自訂 Config 規則（EvaluatorFunction）＋ Config 合規變更 → Remediation Lambda 加回規則。
- **怎麼驗證**：攻擊手 `incident E3` → Config 變 NON_COMPLIANT → 規則自動加回 → 自動開 Issue。
- **Labels**：E3 刪防火牆、R3 網路

---

## R4 備份

### [R4][E4] S3 版本控制＋自動還原存檔
- **目標**：存檔被刪後，自動移除 DeleteMarker 把最新存檔救回。
- **做法**：備份桶開版本控制；刪除事件經 SNS → Lambda 移除最新 DeleteMarker。
- **怎麼驗證**：攻擊手 `incident E4` → 存檔自動還原 → 自動開 Issue。
- **Labels**：E4 刪備份、R4 備份

---

## R5 監控

### [R5] CloudWatch 告警＋儀表板＋SNS
- **目標**：比玩家先知道出事（記憶體、CPU、硬碟、在線人數、心跳）。
- **做法**：luanti-stack.yaml 的 CloudWatch Agent＋Dashboard＋Alarm＋SNS。
- **怎麼驗證**：灌壓力時告警變 ALARM、信箱收到通知、儀表板有圖。
- **Labels**：R5 監控

---

## R6 稽核

### [R6] CloudTrail＋AWS Config 組態歷史
- **目標**：查得出「誰、幾點、改了什麼」。
- **做法**：CloudTrail 進 CloudWatch Logs；AWS Config 記 SG/EC2 組態變更歷史。
- **怎麼驗證**：E3 發生後，能在 CloudTrail/Config 查到操作者與時間。
- **Labels**：R6 稽核

### [R6] Lambda 自動開 GitHub Issue
- **目標**：每次自動修復都自動開一則事故 Issue。
- **做法**：Remediation Lambda 用 GitHub API 開 Issue；token 放 Secrets Manager；repo 先建好標籤。
- **怎麼驗證**：任一招攻擊後，GitHub 自動多一則帶 `auto-remediated` 的 Issue。
- **Labels**：R6 稽核、auto-remediated

---

## R7 攻擊手 兼 R1 指揮（林聖博）

### [R7] 攻擊紀錄（第2/3/4組）
- **目標**：照輪值表攻擊，完整記錄每招的時間與證據。
- **做法**：連跳板 → `incident E1~E4` → 記動手時間與資源 ID。
- **怎麼驗證**：攻擊紀錄表齊全，能和守方事故 Issue 對時間。
- **Labels**：R7 攻擊/指揮、第2組、第3組、第4組

### [R1/R7] 建 repo／標籤／模板／Projects 看板
- **目標**：把協作平台搭好，全組步驟都進得了 Issue。
- **做法**：開 Private repo、上傳起始包、建標籤、開 Projects 看板追進度。
- **怎麼驗證**：組員能用模板開 Issue、看板看得到大家的任務。
- **Labels**：R7 攻擊/指揮

### [R1/R7] AWS Budget 預算告警
- **目標**：及早發現帳單爆量（尤其 AWS Config 會持續計費）。
- **做法**：luanti-stack.yaml 的 Budgets 設月額與門檻通知。
- **怎麼驗證**：超過門檻會寄信。
- **Labels**：R7 攻擊/指揮

### [R1/R7] 彙整報告
- **目標**：把所有人的 Issue 串成一條事故時間線交報告。
- **做法**：匯整各 Issue 的時間、修復方式、證據。
- **怎麼驗證**：報告涵蓋全部事故與每個人的貢獻。
- **Labels**：R7 攻擊/指揮
