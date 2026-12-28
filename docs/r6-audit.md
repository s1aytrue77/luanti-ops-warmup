# R6 稽核：誰、幾點、從哪裡、改了什麼

`<事故角色>` 跟 R7 私下拿，不要寫進 repo。
時間欄位 `eventTime` 是 UTC，加 8 小時是台灣時間。CloudTrail 進日誌通常要等 5～10 分鐘。

## 查詢位置

CloudWatch → Logs Insights → 只選標題寫的日誌群組 → 貼上查詢 → 執行。

## CloudTrail（`/luanti/luanti-ops/cloudtrail`）

### R6-ALL 事故角色改過的所有東西

```
fields eventTime, eventName, userIdentity.arn, sourceIPAddress, userAgent, errorCode
| filter userIdentity.sessionContext.sessionIssuer.userName = "<事故角色>"
| filter eventName not like /^(Describe|Get|List|Lookup)/
| sort @timestamp asc
```

### R6-ASSUME 是哪一組切換進來的

```
fields eventTime, userIdentity.accountId, requestParameters.roleSessionName, responseElements.credentials.accessKeyId, sourceIPAddress
| filter eventName = "AssumeRole" and requestParameters.roleArn like /<事故角色>/
| sort @timestamp desc
```

把 `R6-ALL` 展開後的 `userIdentity.accessKeyId`，和這裡的 `accessKeyId` 對起來，就是同一個人。

### 單一事故

| 查詢 | 把 `R6-ALL` 的兩行 filter 換成 |
|---|---|
| R6-E1 停機 | `filter eventName in ["StopInstances", "StartInstances"]` |
| R6-E2 灌記憶體 | `filter eventName in ["SendCommand", "CancelCommand"]` |
| R6-E3 刪防火牆 | `filter eventName like /SecurityGroup/ and eventName not like /^Describe/` |
| R6-E4 刪備份 | `filter eventName in ["DeleteObject", "DeleteObjects"]`，檔名看 `resources.0.ARN` |

自動修復也會出現在結果裡（`StartInstances`、`SendCommand`、`AuthorizeSecurityGroupIngress`、`DeleteObject`），
`userIdentity.arn` 有 `RemediationRole` 的是我們自己的 Lambda，不是攻擊手。

### R6-ATTACK 跳板主機做了什麼（`attacker-action` 告警響時用）

```
fields eventTime, eventName, userIdentity.arn, sourceIPAddress, errorCode
| filter userIdentity.arn like /\/i-[0-9a-f]+$/
| filter eventName not like /^(Describe|Get|List|Lookup|Put|Update)/
| sort @timestamp asc
```

身分結尾是 `/i-…` 代表從 EC2 主機發出。遊戲主機自己也算，但它不會停機、改防火牆或刪備份。

## 遊戲日誌（`/luanti/luanti-ops/server`）

### R6-E5 誰在大量挖掘

```
fields @timestamp, @message
| filter @message like / digs /
| parse @message /: (?<player>\S+) digs (?<node>\S+) at/
| stats count(*) as dig_count, min(@timestamp) as first_dig by player
| sort dig_count desc
```

### R6-E6 哪些 IP 一直加入

```
fields @timestamp, @message
| filter @message like /joins game/
| parse @message /\[(?<ip>[^\]]+)\] joins game/
| stats count(*) as join_count by ip
| sort join_count desc
```

## AWS Config：改前改後長什麼樣子

主控台：Config → 資源 → 選安全群組 → 資源時間軸。或在 CloudShell：

```bash
aws configservice get-resource-config-history --region ap-southeast-2 \
  --resource-type AWS::EC2::SecurityGroup --resource-id <安全群組 ID> --limit 5 \
  --query 'configurationItems[].[configurationItemCaptureTime,configuration]' --output text
```

Config 只有啟用之後的紀錄。它告訴你「改成什麼樣子」，「是誰改的」要回 CloudTrail 查。

## 交給 R7 的紀錄格式

- 事故：
- 是誰：攻擊組代號（不寫角色名稱和帳號 ID）
- 幾點（台灣時間）：動手／修復
- 從哪裡：IP 遮掉最後一段，例如 `203.0.113.x`
- 做了什麼：
- 截圖：帳號 ID、資源 ID、IP、桶名、`userIdentity.arn` 裡的姓名或 email 都要遮
