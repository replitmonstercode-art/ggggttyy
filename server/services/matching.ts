import { pool } from "../db";
import { commitFunds } from "./balance";
import { sendWebhook } from "./webhooks";

export async function tryMatchNotification(notificationId: number) {
  const client = await pool.connect();
  try {
    // 1. Получаем данные уведомления
    const notifRes = await client.query(
      `SELECT n.id, n.trader_id, n.amount, n.last4, n.kind, n.received_at, n.device_id
       FROM apk_notifications n
       WHERE n.id = $1`,
      [notificationId]
    );

    if (notifRes.rows.length === 0) {
      return { success: false, reason: "Notification not found" };
    }

    const notif = notifRes.rows[0];

    if (!notif.amount || !notif.last4) {
      await client.query(
        `INSERT INTO unmatched_notifications (notification_id, reason, status) 
         VALUES ($1, 'missing_data', 'pending_review')`,
        [notificationId]
      );
      return { success: false, reason: "Missing amount or last4" };
    }

    // 2. Определяем приоритет канала (SMS или Push)
    // Получаем метод карты, на которую пришло уведомление
    const cardMethodRes = await client.query(
      `SELECT c.method 
       FROM cards c
       JOIN orders o ON o.card_id = c.id
       WHERE o.trader_id = $1 
         AND o.status = 'pending'
         AND o.amount_with_cents = $2
         AND RIGHT(c.card_number, 4) = $3
       LIMIT 1`,
      [notif.trader_id, notif.amount, notif.last4]
    );

    const method = cardMethodRes.rows[0]?.method || "cards_rf";
    
    // На трансгранах приоритет Push, на остальных — SMS
    const isTransgran = method.includes("transgran");
    const preferredKind = isTransgran ? "push" : "sms";

    // Если пришло уведомление не того типа, которое мы ждем (например, ждем SMS, а пришел Push)
    // и оно не единственное, то пропускаем (но сохраняем в базу)
    // Для простоты пока мэтчим любой тип, но в будущем можно добавить логику приоритета
    
    await client.query("BEGIN");

    // 3. Ищем подходящую заявку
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
      await client.query(
        `INSERT INTO unmatched_notifications (notification_id, reason, status) 
         VALUES ($1, 'no_order_found', 'pending_review')`,
        [notificationId]
      );
      await client.query("COMMIT");
      return { success: false, reason: "No matching order" };
    }

    const order = orderRes.rows[0];

    // 4. Подтверждаем заявку
    await client.query(
      `UPDATE orders 
       SET status = 'confirmed', amount_received = $1, matched_sms_id = $2, updated_at = NOW() 
       WHERE id = $3`,
      [notif.amount, notificationId, order.id]
    );

    await client.query("COMMIT");

    // 5. Окончательно списываем замороженные деньги
    try {
      await commitFunds(order.trader_id, parseFloat(order.reserved_amount));
    } catch (err) {
      console.error("Commit funds error:", err);
      // Не прерываем выполнение, просто логируем
    }

    // 6. Отправляем вебхук мерчанту
    try {
      await sendWebhook(order.order_id, "order.confirmed", {
        amount: notif.amount,
        status: "confirmed",
        cardLast4: notif.last4,
        method: method
      });
    } catch (err) {
      console.error("Webhook error:", err);
      // Не прерываем выполнение
    }

    return { success: true, orderId: order.order_id, method: method };

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Matching error:", error);
    return { success: false, reason: "Internal error" };
  } finally {
    client.release();
  }
}
