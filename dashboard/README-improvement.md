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
