import { Router } from "express";
import { pool } from "../db";
import { tryMatchNotification } from "../services/matching";

const router = Router();

router.post("/register", async (req, res) => {
  try {
    const { trader_id, device_id, device_secret } = req.body;
    if (!trader_id || !device_id || !device_secret) return res.status(400).json({ error: "Missing fields" });

    const existing = await pool.query(`SELECT id, trader_id FROM devices WHERE device_id = $1`, [device_id]);
    if (existing.rows.length > 0 && existing.rows[0].trader_id !== trader_id) {
      return res.status(400).json({ error: "Device already bound to another trader" });
    }

    await pool.query(
      `INSERT INTO devices (trader_id, device_id, device_secret, last_seen_at, is_active)
       VALUES ($1, $2, $3, NOW(), true)
       ON CONFLICT (device_id) DO UPDATE SET last_seen_at = NOW(), is_active = true`,
      [trader_id, device_id, device_secret]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/heartbeat", async (req, res) => {
  try {
    const { device_id, device_secret, battery, network, parse_enabled } = req.body;
    const deviceRes = await pool.query(`SELECT id, trader_id FROM devices WHERE device_id = $1 AND device_secret = $2 AND is_active = true`, [device_id, device_secret]);
    if (deviceRes.rows.length === 0) return res.status(401).json({ error: "Invalid device" });
    const device = deviceRes.rows[0];

    await pool.query(`UPDATE devices SET last_seen_at = NOW(), battery = $1, network = $2, parse_enabled = $3 WHERE device_id = $4`, [battery, network, parse_enabled, device_id]);
    if (parse_enabled === false) await pool.query(`UPDATE traders SET traffic_enabled = false WHERE id = $1`, [device.trader_id]);

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/notifications", async (req, res) => {
  try {
    const { device_id, device_secret, notifications } = req.body;
    if (!notifications || !Array.isArray(notifications)) return res.status(400).json({ error: "notifications array required" });

    const deviceRes = await pool.query(`SELECT trader_id FROM devices WHERE device_id = $1 AND device_secret = $2 AND is_active = true`, [device_id, device_secret]);
    if (deviceRes.rows.length === 0) return res.status(401).json({ error: "Invalid device" });
    const traderId = deviceRes.rows[0].trader_id;

    for (const notif of notifications) {
      const notifRes = await pool.query(
        `INSERT INTO apk_notifications (device_id, trader_id, kind, bank, amount, last4, text, received_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [device_id, traderId, notif.kind, notif.bank, notif.amount, notif.last4, notif.text, notif.received_at]
      );
      await tryMatchNotification(notifRes.rows[0].id);
    }
    res.json({ success: true, processed: notifications.length });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
