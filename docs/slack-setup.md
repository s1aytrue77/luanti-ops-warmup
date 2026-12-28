# Slack 告警設定

讓 CloudWatch 告警即時發到 Slack 頻道（不只信箱）。

## 一、建立 Slack App ＋ Incoming Webhook
1. 到 https://api.slack.com/apps → **Create New App** → **From scratch**。
2. 取名（例如 `Luanti Alerts`），選你們的 workspace。
3. 左側 **Incoming Webhooks** → 切 **On**。
4. **Add New Webhook to Workspace** → 選要收告警的頻道（例如 `#luanti-alerts`）→ Allow。
5. 複製那條 `https://hooks.slack.com/services/...` webhook URL。
   **這是機密，不要貼進 repo、Issue、留言或截圖。**

## 二、部署告警橋接
1. 先確認 `infra/luanti-stack.yaml` 已部署，記下 Outputs 的 `AlertTopic`（SNS ARN）。
2. 部署 `infra/slack-alerts.yaml`，參數 `AlertTopicArn` 填上面那個 ARN。
3. 部署後到 **Secrets Manager** → 找 `<堆疊名>-slack-webhook` → Retrieve/Edit →
   把 `{"url":"REPLACE_ME"}` 改成 `{"url":"<你的 webhook>"}`。

## 三、測試
- 到 SNS 主題送一則測試訊息，或灌壓力讓 CloudWatch 告警變 ALARM。
- Slack 頻道應跳出 🔴 告警訊息。

## 注意
- webhook URL 只放 Secrets Manager，**不要**寫進任何檔案或 commit。
- 這個堆疊只「訂閱」既有的 SNS 告警 topic，**不會**新增 AWS Config 記錄器，不會和 autoheal 重複計費。
- 改這個堆疊照 `CLAUDE.md`：先開卡、走 PR、找 R5 review。
