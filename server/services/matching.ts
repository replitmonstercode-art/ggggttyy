import { pool } from "../db";
import { commitFunds } from "./balance";
import { sendWebhook } from "./webhooks";

export async function tryMatchNotification(notificationId: number) {
  const client = await pool.connect();
  try {
    // 1. Получаем данные уведомления
    const notifRes = await client.query(
      `SELECT id, trader_id, amount, last4, received_at, device_id 
       FROM apk_notifications WHERE id = $1`,
      [notificationId]
    );

    if (notifRes.rows.length === 0) return { success: false, reason: "Notification not found" };
    const notif = notifRes.rows[0];

    if (!notif.amount || !notif.last4) {
      await client.query(
        `INSERT INTO unmatched_notifications (notification_id, reason, status) VALUES ($1, 'missing_data', 'pending_review')`,
        [notificationId]
      );
      return { success: false, reason: "Missing amount or last4" };
    }

    await client.query("BEGIN");

    // 2. Ищем подходящую заявку
    // Условия: статус 'pending', точная сумма, последние 4 цифры карты, время не истекло
    const orderRes = await client.query(
      `SELECT o.id, o.order_id, o.trader_id, o.reserved_amount 
       FROM orders o
       JOIN cards c ON o.card_id = c.id
       WHERE o.status = 'pending'
         AND o.trader_id = $1
         AND o.amount_with_cents = $2
         AND RIGHT(c.card_number, 4) = $3
         AND o.expires_at > NOW()
       ORDER BY o.created_at ASC
       LIMIT 1`,
      [notif.trader_id, notif.amount, notif.last4]
    );

    if (orderRes.rows.length === 0) {
      // Заявка не найдена — записываем в нераспознанные
      await client.query(
        `INSERT INTO unmatched_notifications (notification_id, reason, status) VALUES ($1, 'no_order_found', 'pending_review')`,
        [notificationId]
      );
      await client.query("COMMIT");
      return { success: false, reason: "No matching order" };
    }

    const order = orderRes.rows[0];

    // 3. Подтверждаем заявку
    await client.query(
      `UPDATE orders 
       SET status = 'confirmed', amount_received = $1, matched_sms_id = $2, updated_at = NOW() 
       WHERE id = $3`,
      [notif.amount, notificationId, order.id]
    );

    await client.query("COMMIT");

    // 4. Окончательно списываем замороженные деньги
    await commitFunds(order.trader_id, parseFloat(order.reserved_amount));

    // 5. Отправляем вебхук мерчанту
    await sendWebhook(order.order_id, "order.confirmed", {
      amount: notif.amount,
      status: "confirmed",
      cardLast4: notif.last4
    });

    return { success: true, orderId: order.order_id };

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Matching error:", error);
    return { success: false, reason: "Internal error" };
  } finally {
    client.release();
  }
}
