import { Router } from "express";
import { pool } from "../db";
import { tryMatchNotification } from "../services/matching";
import crypto from "crypto";

const router = Router();

// 1. Привязка телефона
router.post("/register", async (req, res) => {
  try {
    const { trader_id, device_id, device_secret } = req.body;
    
    if (!trader_id || !device_id || !device_secret) {
      return res.status(400).json({ error: "trader_id, device_id and device_secret are required" });
    }

    // Проверяем, не привязано ли устройство к другому трейдеру
    const existing = await pool.query(
      `SELECT id, trader_id FROM devices WHERE device_id = $1`,
      [device_id]
    );

    if (existing.rows.length > 0 && existing.rows[0].trader_id !== trader_id) {
      return res.status(400).json({ error: "Device already bound to another trader" });
    }

    // Создаем или обновляем устройство
    await pool.query(
      `INSERT INTO devices (trader_id, device_id, device_secret, last_seen_at, is_active)
       VALUES ($1, $2, $3, NOW(), true)
       ON CONFLICT (device_id) DO UPDATE SET 
         last_seen_at = NOW(), 
         is_active = true,
         device_secret = EXCLUDED.device_secret`,
      [trader_id, device_id, device_secret]
    );

    res.json({ success: true, message: "Device registered successfully" });
  } catch (error) {
    console.error("Register error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// 2. Пульс (Heartbeat)
router.post("/heartbeat", async (req, res) => {
  try {
    const { device_id, device_secret, battery, network, parse_enabled } = req.body;

    if (!device_id || !device_secret) {
      return res.status(400).json({ error: "device_id and device_secret are required" });
    }

    // Проверяем устройство
    const deviceRes = await pool.query(
      `SELECT id, trader_id FROM devices WHERE device_id = $1 AND device_secret = $2`,
      [device_id, device_secret]
    );

    if (deviceRes.rows.length === 0) {
      return res.status(401).json({ error: "Invalid device credentials" });
    }

    const device = deviceRes.rows[0];

    // Если трейдер отозвал разрешение на уведомления — выключаем трафик
    if (parse_enabled === false) {
      await pool.query(
        `UPDATE traders SET traffic_enabled = false WHERE id = $1`,
        [device.trader_id]
      );
      await pool.query(
        `UPDATE devices SET is_active = false WHERE device_id = $1`,
        [device_id]
      );
      return res.json({ success: true, message: "Parsing disabled, traffic stopped" });
    }

    // Обновляем данные устройства
    await pool.query(
      `UPDATE devices 
       SET last_seen_at = NOW(), 
           battery = $1, 
           network = $2, 
           parse_enabled = $3,
           is_active = true
       WHERE device_id = $4`,
      [battery, network, parse_enabled, device_id]
    );

    res.json({ success: true });
  } catch (error) {
    console.error("Heartbeat error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// 3. Прием СМС/Пушей и Мэтчинг
router.post("/notifications", async (req, res) => {
  try {
    const { device_id, device_secret, notifications } = req.body;

    if (!device_id || !device_secret) {
      return res.status(400).json({ error: "device_id and device_secret are required" });
    }

    if (!notifications || !Array.isArray(notifications)) {
      return res.status(400).json({ error: "notifications array is required" });
    }

    // Проверяем устройство
    const deviceRes = await pool.query(
      `SELECT trader_id FROM devices 
       WHERE device_id = $1 AND device_secret = $2 AND is_active = true`,
      [device_id, device_secret]
    );

    if (deviceRes.rows.length === 0) {
      return res.status(401).json({ error: "Invalid or inactive device" });
    }

    const traderId = deviceRes.rows[0].trader_id;
    let processedCount = 0;

    for (const notif of notifications) {
      try {
        // Сохраняем уведомление в базу
        const notifRes = await pool.query(
          `INSERT INTO apk_notifications 
           (device_id, trader_id, kind, bank, amount, last4, text, received_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
          [
            device_id, 
            traderId, 
            notif.kind || 'sms', 
            notif.bank || null, 
            notif.amount || null, 
            notif.last4 || null, 
            notif.text || null, 
            notif.received_at || new Date().toISOString()
          ]
        );

        const notifId = notifRes.rows[0].id;

        // Вызываем мэтчинг для этого уведомления
        await tryMatchNotification(notifId);
        processedCount++;
      } catch (err) {
        console.error(`Error processing notification:`, err);
        // Продолжаем обработку остальных уведомлений
      }
    }

    res.json({ success: true, processed: processedCount });
  } catch (error) {
    console.error("Notifications error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
