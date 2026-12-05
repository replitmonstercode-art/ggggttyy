import { Router } from "express";
import { pool } from "../db";
import { sendWebhook } from "../services/webhooks";
import { commitFunds } from "../services/balance";

const router = Router();

// 1. Привязка телефона (получает device_id и device_secret)
router.post("/register", async (req, res) => {
  try {
    const { trader_id, device_id, device_secret } = req.body;
    
    await pool.query(
      `INSERT INTO devices (trader_id, device_id, device_secret, last_seen_at, is_active)
       VALUES ($1, $2, $3, NOW(), true)
       ON CONFLICT (device_id) DO UPDATE SET last_seen_at = NOW(), is_active = true`,
      [trader_id, device_id, device_secret]
    );

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// 2. Пульс (Heartbeat)
router.post("/heartbeat", async (req, res) => {
  try {
    const { device_id, device_secret, battery, network, parse_enabled } = req.body;

    const deviceRes = await pool.query(
      `SELECT id FROM devices WHERE device_id = $1 AND device_secret = $2 AND is_active = true`,
      [device_id, device_secret]
    );

    if (deviceRes.rows.length === 0) {
      return res.status(401).json({ error: "Invalid device" });
    }

    await pool.query(
      `UPDATE devices 
       SET last_seen_at = NOW(), battery = $1, network = $2, parse_enabled = $3 
       WHERE device_id = $4`,
      [battery, network, parse_enabled, device_id]
    );

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// 3. Прием СМС/Пушей и Мэтчинг
router.post("/notifications", async (req, res) => {
  try {
    const { device_id, device_secret, notifications } = req.body;

    const deviceRes = await pool.query(
      `SELECT trader_id FROM devices WHERE device_id = $1 AND device_secret = $2 AND is_active = true`,
      [device_id, device_secret]
    );

    if (deviceRes.rows.length === 0) {
      return res.status(401).json({ error: "Invalid device" });
    }

    const traderId = deviceRes.rows[0].trader_id;

    for (const notif of notifications) {
      const notifRes = await pool.query(
        `INSERT INTO apk_notifications (device_id, trader_id, kind, bank, amount, last4, text, received_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [device_id, traderId, notif.kind, notif.bank, notif.amount, notif.last4, notif.text, notif.received_at]
      );
      
      const notifId = notifRes.rows[0].id;

      // Ищем заявку
      const orderRes = await pool.query(
        `SELECT o.id, o.order_id, o.trader_id, o.amount_with_cents, o.reserved_amount
         FROM orders o
         JOIN cards c ON o.card_id = c.id
         WHERE o.status = 'pending'
           AND o.trader_id = $1
           AND o.amount_with_cents = $2
           AND RIGHT(c.card_number, 4) = $3
           AND o.expires_at > NOW()
         LIMIT 1`,
        [traderId, notif.amount, notif.last4]
      );

      if (orderRes.rows.length > 0) {
        const order = orderRes.rows[0];
        
        // Подтверждаем заявку
        await pool.query(
          `UPDATE orders 
           SET status = 'confirmed', amount_received = $1, matched_sms_id = $2, updated_at = NOW() 
           WHERE id = $3`,
          [notif.amount, notifId, order.id]
        );

        // Окончательно списываем замороженные деньги
        await commitFunds(order.trader_id, parseFloat(order.reserved_amount));

        // Отправляем вебхук мерчанту
        await sendWebhook(order.order_id, "order.confirmed", {
          amount: notif.amount,
          status: "confirmed",
          cardLast4: notif.last4
        });

        console.log(`✅ Заявка ${order.order_id} подтверждена по СМС!`);
      } else {
        // Если не нашли, записываем в нераспознанные
        await pool.query(
          `INSERT INTO unmatched_notifications (notification_id, reason, status)
           VALUES ($1, 'no_matching_order', 'pending_review')`,
          [notifId]
        );
      }
    }

    res.json({ success: true, processed: notifications.length });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
