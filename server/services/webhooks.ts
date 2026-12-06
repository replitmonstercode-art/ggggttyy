import { pool } from "../db";
import crypto from "crypto";

const RETRY_DELAYS = [5_000, 30_000, 120_000, 600_000]; // 5с, 30с, 2м, 10м

export async function sendWebhook(
  orderId: string,
  event: string,
  payload: any,
  attempt: number = 1
): Promise<{ success: boolean; error?: string }> {
  // Если попыток больше 5 — не отправляем
  if (attempt > 5) {
    return { success: false, error: "Max attempts reached" };
  }

  try {
    const merchantUrl = process.env.MERCHANT_WEBHOOK_URL || "https://webhook.site/test";
    const merchantSecret = process.env.MERCHANT_WEBHOOK_SECRET || "secret_key";

    // Создаем HMAC-подпись для безопасности
    const signature = crypto
      .createHmac("sha256", merchantSecret)
      .update(JSON.stringify(payload))
      .digest("hex");

    const response = await fetch(merchantUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Signature": signature,
      },
      body: JSON.stringify({
        event: event,
        orderId: orderId,
        data: payload,
        timestamp: new Date().toISOString(),
      }),
    });

    if (!response.ok) {
      throw new Error(`Webhook failed with status ${response.status}`);
    }

    // Успешно — обновляем или создаем запись
    const existing = await pool.query(
      `SELECT id FROM webhook_deliveries WHERE order_id = $1 AND event = $2`,
      [orderId, event]
    );

    if (existing.rows.length > 0) {
      await pool.query(
        `UPDATE webhook_deliveries 
         SET status = 'delivered', attempts = $1, next_retry_at = NULL, last_error = NULL, updated_at = NOW() 
         WHERE order_id = $2 AND event = $3`,
        [attempt, orderId, event]
      );
    } else {
      await pool.query(
        `INSERT INTO webhook_deliveries (
          order_id, event, payload, status, attempts, next_retry_at, created_at
        ) VALUES ($1, $2, $3, 'delivered', $4, NULL, NOW())`,
        [orderId, event, JSON.stringify(payload), attempt]
      );
    }

    return { success: true };

  } catch (error: any) {
    console.error(`Ошибка вебхука ${event} для ${orderId} (попытка ${attempt}):`, error.message);

    // Вычисляем время следующей попытки
    let nextRetryAt: Date | null = null;
    if (attempt < 5) {
      const delay = RETRY_DELAYS[attempt - 1] || 600_000;
      nextRetryAt = new Date(Date.now() + delay);
    }

    const existing = await pool.query(
      `SELECT id FROM webhook_deliveries WHERE order_id = $1 AND event = $2`,
      [orderId, event]
    );

    if (existing.rows.length > 0) {
      await pool.query(
        `UPDATE webhook_deliveries 
         SET status = 'failed', attempts = $1, last_error = $2, next_retry_at = $3, updated_at = NOW() 
         WHERE order_id = $4 AND event = $5`,
        [attempt, error.message, nextRetryAt, orderId, event]
      );
    } else {
      await pool.query(
        `INSERT INTO webhook_deliveries (
          order_id, event, payload, status, attempts, last_error, next_retry_at, created_at
        ) VALUES ($1, $2, $3, 'failed', $4, $5, $6, NOW())`,
        [orderId, event, JSON.stringify(payload), attempt, error.message, nextRetryAt]
      );
    }

    return { success: false, error: error.message };
  }
}
