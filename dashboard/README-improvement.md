# Luanti Infrastructure Improvement — 資源組態改善歷程

## 本機展示（Windows PowerShell）

```powershell
cd dashboard
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1
```

使用 Vite 顯示的本機網址，加上 `/improvement-preview.html`。此為獨立頁面，不修改既有 Replay／Live Dashboard。

- 18 個階段、14 個資源與功能群。選擇步驟即顯示改善原因、Issue／PR 和 Before／After；播放為壓縮的等間隔步進。
- 已驗證 1280×630、1366×768、1920×1080 瀏覽器可視區域；較小螢幕使用直向布局。長資源文字可停留查看完整內容。
- 已有證據、待整合與回滾分別標示；尚未部署的提案不得納入已部署狀態。
- Config 原始快照入口回放五筆去識別化 SG 記錄。當日模式只有在現有 Live collector 本機 API 可用時才有資料；本卡不提供或部署 collector，也不發送 AWS 請求。

## 離線備援

```powershell
cd dashboard
node scripts/build-improvement.mjs
Start-Process (Resolve-Path dist/improvement/improvement-preview.html)
```

`dist/improvement/` 內兩份 HTML 自包含 JavaScript、CSS 及靜態資料，將兩份放在同一資料夾即可相互導覽；不需要 Vite、AWS 登入、網路。Issue／PR 外部連結需網路；離線不提供當日 Config。產物不提交 Git，可重新建置。請在一般 `npm run build` 之後才執行此指令，以免 Vite 清空 dist。

## 測試

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run test:browser
npm.cmd run build
node scripts/build-improvement.mjs
```

瀏覽器測試依既有專案 Playwright 設定使用 Chromium；需先安裝瀏覽器（`npx playwright install chromium`）。使用 Node 24+。

## 證據界線

資料集為 2026/12/28–30 的去識別化 GitHub Issue／PR、團隊回報及 SG 快照；沒有上次驗收的完整原始基準，因此最早可查證記錄作為本輪起點。階段時間是 GitHub 回報或合併時間，不是推算的部署時間。Config Recorder 僅涵蓋 EC2／SG；其他服務的變更依各自證據，整體圖為功能分組示意，不是 AWS Config Relationships。資料中的 verification／source／limits 保留給審查者；展示頁精簡驗證細節。這不是即時的 AWS inventory。

資料由 `src/improvement-data.ts` 維護；原始 Config 快照沿用 `data/raw/config.json`。更新時必須保留來源、原時間、狀態與驗證界線，不可將未合併／回滾記錄套用成已部署。沒有 AWS/IAM/IaC、正式發布或既有 Dashboard 功能變更。


## 2026-12-31 驗收 SOP（R4）

### 驗收前 5–10 分鐘

- [ ] 在已 checkout `card-59` 的獨立工作樹執行 `git status -sb` 與 `git log -1 --oneline`，核對 #59 PR 版本；不要切換運行 Live collector 的工作樹。
- [ ] 進入 `dashboard/`；已裝依賴可直接啟動，新環境才執行 `npm.cmd ci`。先完成一般 build，再執行 `node scripts/build-improvement.mjs`。
- [ ] 把 `dist/improvement/` 兩份 HTML 一起保存在本機或 USB；測試 `Start-Process (Resolve-Path dist/improvement/improvement-preview.html)` 並確認兩頁可互相導覽。
- [ ] 執行 `npm.cmd run dev -- --host 127.0.0.1`，依終端顯示的 port 開啟 `/improvement-preview.html`；保持 Vite 終端開啟，瀏覽器 F11 全螢幕。
- [ ] 歷史改善動畫不需 EC2 或 AWS 登入。當日 Live Dashboard 使用獨立 #51 工作樹及 README，確認 AWS profile、collector 及資料更新時間；不要觸發事故或修改 AWS。

### 展示順序（建議 2–3 分鐘）

1. 按「重設」回到第 1 步，說明 12/28–30 是本輪可查證的改善過程，尚未取得上次驗收完整快照。
2. 播放或跳至第 4 步 Config Scope、第 5 步 Budget、第 6 步 CloudTrail、第 11 步備份復原，對照右側 Issue／PR、Before／After。
3. 第 14 步分流回滾、第 16 步分流部署成功，說明提案或回滾不是已部署成果。
4. 點「Config 原始快照」，播放五筆 SG Configuration Item。Config Item OK 不等於規則合規，亦非玩家連線證明。
5. 若老師要求當日實際事故，切換至 #51 Live Dashboard；若尚無或資料已過期，明確說明，不以歷史動畫冒充即時實測。

### 異常處理與收尾

| 狀況 | 處理 |
| --- | --- |
| PowerShell 封鎖 npm.ps1 | 使用 `npm.cmd`；不降低執行原則 |
| 找不到 package.json | `Get-Location`、`Test-Path package.json`，切至正確 dashboard/ |
| Vite port 衝突／無法連線 | 核對終端顯示的本機 URL 與既有程序；不關閉防火牆、不開外部存取；必要時直接用離線 HTML |
| 網路／AWS 登入異常 | 使用離線版；外部 Issue／PR 連結及當日資料可能不可用 |
| 當日資料過期 | 依 #51 README 核對 AWS 身分、唯讀收集器及更新時間，不把舊資料當即時狀態 |

驗收後以 Asia/Taipei 時間記錄 Issue、驗收者、結果與待查事項。在各自終端按 Ctrl+C 結束 Vite 或 Live collector；EC2 開關機由 R2 與團隊協調。
