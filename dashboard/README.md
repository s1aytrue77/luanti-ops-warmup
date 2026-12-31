# Luanti Infrastructure Replay Dashboard

以 AWS Config、CloudTrail 和 Lambda START／END 記錄回放兩次 E3，並加入 2026-12-30 E4 受控 S3 DeleteMarker 自動復原演練。資料來自課堂提供的去識別化查詢結果，區域為 ap-southeast-2。瀏覽器使用靜態證據，不即時連線 AWS。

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

### E4（#49）

`data/raw/e4.json` 以明確 incidentId 關聯來源，保留時間字串、來源連結與去識別化驗證結果。事故時間為 13:01:47.999、偵測 13:01:54.402、復原 13:01:55.322（台灣時間）；由時間戳差值分別算出 6.403、0.920、7.323 秒。這是 S3 復原紀錄間隔，不是玩家斷線秒數或遊戲服務 RTO。沒有直接 HEAD 失敗證據，刪除標記期間不可用是推定；SNS 路由為架構示意，無獨立送達時間，操作者身分與 Request ID 未逐筆驗證。

原備份 13:00:32，14,332,519 bytes；復原後 R4 驗證原版本、大小、位元組、SHA-256、封存檔、DeleteMarker 已不存在。13:10:32 後續備份 14,332,517 bytes 為 R4 13:12:59 唯讀檢查紀錄。GitHub #48 實際存在，Lambda 通報日誌雖記錄 helper `attempted_status_unknown`，仍由 GitHub 紀錄獨立確認。參考 [#8 實測紀錄](https://github.com/s1aytrue77/luanti-ops-warmup/issues/8#issuecomment-8210734998)、[#48 事故](https://github.com/s1aytrue77/luanti-ops-warmup/issues/48)。瀏覽器測試另輸出 `screenshots/e4-desktop.png`、`screenshots/e4-mobile.png`。

## 證據範圍

- CloudTrail 比較成功刪除與成功新增。失敗的 Revoke 仍出現在第二次回放。
- Config 比較規則缺失與恢復快照。Config Item 的 OK 和規則合規評估有各自的意義。
- 兩筆 Lambda 執行時間包含使用修復角色的成功新增操作。完整事件內容與 Request ID 關聯待驗證。
- [R6 審查](https://github.com/s1aytrue77/luanti-ops-warmup/pull/40#issuecomment-8177543019) 確認兩次日誌均有 `github token not set yet`，當時未開 Issue；token 於 12/29 14:01（台灣時間）才設定。另補兩筆 12/29 Lambda 執行及三筆 12/28 AttributeError，失敗標在 END，不視為新的 E3 事故。原有時間不改；新增 Lambda 以 R6 提供的台灣時間換算 UTC，原報告時間與來源保留。初始 Config 快照及 21:39:20 Lambda 尚未由 R6 逐筆複核。
- [R3 連線紀錄](https://github.com/s1aytrue77/luanti-ops-warmup/issues/4#issuecomment-8152570486) 及 [PR 審查](https://github.com/s1aytrue77/luanti-ops-warmup/pull/40#issuecomment-8177958165)：第一次事故後 12/28 21:53 成功進入遊戲，伺服器與 Flow Logs 一致。此為組員查核回報，僅分鐘精度；非逐筆 AWS 原始日誌。實際中斷秒數及第二次連線仍待驗證。其他四個不合規安全群組與遊戲無關（R3 根據 R2 紀錄判斷，未逐筆核對），不納入 E3 回放。

## 驗收當日 Live Mode（本機唯讀）

原本 Replay 為已提交的歷史證據；Live Mode 則每輪從 AWS 與 GitHub 讀取實際狀態，兩者不混用。Windows 使用兩個 PowerShell 視窗，先進入 dashboard：

```powershell
cd "$HOME\Documents\Codex\2026-12-21\new-chat-2\luanti-ops-warmup-work\dashboard"
aws sts get-caller-identity --profile luanti --query "length(Account)" --output text
npm.cmd run live -- --once
```

如果 AWS 已登入並可查詢，第一輪會顯示各來源查詢及資源狀態。若登入失效，使用 aws login --profile luanti --region ap-southeast-2 重新登入；GitHub CLI 使用既有 gh auth status 帳號。請勿將憑證、原始 API 輸出或登入網址貼到 Issue。

第一個視窗執行 npm.cmd run live；第二個視窗執行 npm.cmd run dev -- --host 127.0.0.1。瀏覽器打開 http://127.0.0.1:5173/ 並切換「當日 Live」。每次完成一輪收集後等待 15 秒，再讀取下一輪，瀏覽器每 3 秒讀本機快照。按 Ctrl+C 分別停止兩個程式。收集器不修改 AWS/GitHub；AWS API 使用仍可能產生費用，僅於必要時啟動。

- E1 為 EC2 instance state；E2 為 CloudWatch E2 memory alarm state，非精確記憶體數值；E3 檢查指定 Security Group 的 UDP 30000 / 0.0.0.0/0；E4 檢查指定備份鍵的最新資料版本或 Delete Marker。
- AWS Config、CloudWatch 歷史、Lambda E4 日誌、GitHub auto-remediated 通報是獨立來源。當日前 20 筆 Config 歷史（查詢實際回傳最近 20 筆後依台灣日期篩選）、100 筆 alarm history、200 筆 Lambda log、500 筆本機事件上限；可能延遲或遺漏。通報不等於復原成功；輪詢變更時間不等於事故時間。停止 EC2 不一定是事故。
- 查詢失敗顯示未確認；快照超過 90 秒或連線失敗時顯示過期。每個來源獨立顯示。歷史紀錄不推定玩家狀態，不能證明完整 E1/E2 修復流程或完整 RTO。
- 去識別化本機資料寫入 .live/snapshot.json（git 忽略），Vite dev server 透過本機 GET /api/live 讀取；不包含帳號、資源 ID、版本 ID、日誌全文、Issue 標題／內文或憑證。靜態建置不含此本機 API，不應用 GitHub Pages 作為 Live 主機。
- npm test 包含 mock collector 測試；實際 AWS/GitHub 權限及端到端事故驗證需另外執行。不要為驗證自行刪除資源或改 IAM。
### E2 SSM evidence

- Live Mode reads `ssm list-commands` for the current stack instance, filtered to today's Taiwan date and `AWS-RunShellScript` (up to 100 results). Only the exact existing remediation command `systemctl restart luanti || docker restart luanti || true` and exact single-instance target qualify. Pending commands may not appear with the instance filter; missing parameters or no matching results do not establish that remediation did not occur.
- Each matched command has a pseudonymous stable event ID, its original request timestamp, and the latest observed SSM status/time. The command's raw ID, target IDs, parameters and output are not emitted. Matching the command does not establish that Lambda sent it, and `Success` does not establish service recovery because the script can exit successfully even if both restart attempts fail. Obtain independent service/connection evidence during the authorized acceptance test.
- `SSM E2 commands: OK` means the read succeeded, not that an E2 incident occurred. `UNAVAILABLE` means the read failed; do not expand IAM permissions without separate approval.
