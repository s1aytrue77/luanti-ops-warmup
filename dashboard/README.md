# Luanti Infrastructure Replay Dashboard

以 AWS Config、CloudTrail 和 Lambda START／END 記錄回放兩次 E3。資料來自課堂提供的去識別化查詢結果，區域為 ap-southeast-2。瀏覽器使用靜態證據。

## 本機啟動

使用 Node.js 22.12+，資料測試建議 Node.js 24+。Windows PowerShell 若封鎖 npm.ps1，使用同版本的 `npm.cmd`。

```sh
cd dashboard
npm ci
npm run dev
```

開啟 Vite 印出的本機網址。選擇事故後可以拖曳、播放、暫停或逐步檢查。架構圖上的規則徽章代表截至所選時間最近的 Config 快照。虛線為架構關係。證據面板可展開去識別化 JSON。

## 測試與建置

```sh
npm run data
npm run typecheck
npm run lint
npm test
npx playwright install chromium
npm run test:browser
npm run build
npm run preview
```

`dist/` 為靜態建置結果。瀏覽器測試輸出 [桌面截圖](screenshots/desktop.png) 和 [手機截圖](screenshots/mobile.png)。

## 資料更新

1. 將已去識別化的來源紀錄放入 `data/raw/`，保留原始時間字串、數值和結果。
2. 在 `data/raw/incidents.json` 加入事故索引。現有 E3 資料每個 UTC 日期只有一個事故。如果同一天有多個事故，資料轉換器需要以明確時間窗或來源紀錄關聯指派事故。新增 E1、E2、E4 時，在轉換層加入各來源對應的事件種類與資源別名。
3. 執行 `npm run data` 產生 `data/timeline/events.json`。事件包含 ID、事故 ID、時間、來源、種類、資源別名、狀態、證據與驗證狀態。
4. 核對生成差異、驗證輸出和公開產物。證據資料請保留去識別化版本。

## 證據範圍

- CloudTrail 比較成功刪除與成功新增。失敗的 Revoke 仍出現在第二次回放。
- Config 比較規則缺失與恢復快照。Config Item 的 OK 和規則合規評估有各自的意義。
- 兩筆 Lambda 執行時間包含使用修復角色的成功新增操作。完整事件內容與 Request ID 關聯待驗證。
- [R6 審查](https://github.com/s1aytrue77/luanti-ops-warmup/pull/40#issuecomment-8177543019) 確認兩次日誌均有 `github token not set yet`，當時未開 Issue；token 於 12/29 14:01（台灣時間）才設定。另補兩筆 12/29 Lambda 執行及三筆 12/28 AttributeError，失敗標在 END，不視為新的 E3 事故。原有時間不改；新增 Lambda 以 R6 提供的台灣時間換算 UTC，原報告時間與來源保留。初始 Config 快照及 21:39:20 Lambda 尚未由 R6 逐筆複核。
- [R3 連線紀錄](https://github.com/s1aytrue77/luanti-ops-warmup/issues/4#issuecomment-8152570486) 及 [PR 審查](https://github.com/s1aytrue77/luanti-ops-warmup/pull/40#issuecomment-8177958165)：第一次事故後 12/28 21:53 成功進入遊戲，伺服器與 Flow Logs 一致。此為組員查核回報，僅分鐘精度；非逐筆 AWS 原始日誌。實際中斷秒數及第二次連線仍待驗證。其他四個不合規安全群組與遊戲無關（R3 根據 R2 紀錄判斷，未逐筆核對），不納入 E3 回放。
