import { pool } from "../db";
import { sendWebhook } from "../services/webhooks";

export async function retryWebhooksJob() {
  try {
    const failedWebhooks = await pool.query(
      `SELECT id, order_id, event, payload, attempts 
       FROM webhook_deliveries 
       WHERE status = 'failed' 
         AND attempts < 5
         AND next_retry_at IS NOT NULL
         AND next_retry_at <= NOW()
       LIMIT 10`
    );

    for (const webhook of failedWebhooks.rows) {
      const nextAttempt = webhook.attempts + 1;

      // sendWebhook сам обновит запись в базе
      await sendWebhook(
        webhook.order_id,
        webhook.event,
        typeof webhook.payload === "string" ? JSON.parse(webhook.payload) : webhook.payload,
        nextAttempt
      );
    }
  } catch (error) {
    console.error("Retry webhooks job error:", error);
  }
}

export function startRetryWebhooksJob() {
  setInterval(retryWebhooksJob, 60_000);
}
