import { pool } from "../db";
import crypto from "crypto";

// Функция для отправки вебхука мерчанту
export async function sendWebhook(orderId: string, event: string, payload: any) {
  try {
    // В будущем мы будем брать URL и секрет из таблицы merchants.
    // Пока для теста берем заглушку.
    const merchantWebhookUrl = process.env.MERCHANT_WEBHOOK_URL || "https://webhook.site/test";
    const merchantSecret = process.env.MERCHANT_WEBHOOK_SECRET || "secret_key";

    // Создаем подпись (HMAC-SHA256), чтобы казино знало, что запрос от нас
    const signature = crypto
      .createHmac("sha256", merchantSecret)
      .update(JSON.stringify(payload))
      .digest("hex");

    // Отправляем POST-запрос
    const response = await fetch(merchantWebhookUrl, {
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

    console.log(`✅ Вебхук ${event} для заявки ${orderId} успешно отправлен`);
  } catch (error) {
    console.error(`❌ Ошибка отправки вебхука для ${orderId}:`, error);
    // TODO: Здесь мы запишем ошибку в таблицу webhook_deliveries для повторной отправки
  }
}
