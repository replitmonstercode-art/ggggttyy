import { Router } from "express";
import { pool } from "../db";
import bcrypt from "bcrypt";
import crypto from "crypto";

const router = Router();

const requireOwner = async (req: any, res: any, next: any) => {
  const sessionToken = req.headers["x-session-token"];
  if (!sessionToken) return res.status(401).json({ error: "Session required" });
  
  const sessionRes = await pool.query(
    `SELECT user_id FROM user_sessions WHERE token = $1 AND expires_at > NOW()`,
    [sessionToken]
  );
  
  if (sessionRes.rows.length === 0) return res.status(401).json({ error: "Invalid session" });
  
  const userRes = await pool.query(
    `SELECT id, login, role, is_active FROM users WHERE id = $1`,
    [sessionRes.rows[0].user_id]
  );
  
  if (userRes.rows.length === 0) return res.status(401).json({ error: "User not found" });
  const user = userRes.rows[0];
  
  if (!user.is_active) return res.status(403).json({ error: "Account blocked" });
  if (user.role !== "owner") {
    return res.status(403).json({ error: "Access denied. Owner only." });
  }
  
  req.user = user;
  next();
};

// 1. Статистика
router.get("/stats", requireOwner, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM traders) AS total_traders,
        (SELECT COUNT(*) FROM traders WHERE traffic_enabled = true) AS active_traders,
        (SELECT COUNT(*) FROM cards WHERE is_active = true) AS active_cards,
        COALESCE(SUM(amount) FILTER (WHERE created_at >= CURRENT_DATE AND status = 'confirmed'), 0) AS today_volume,
        COALESCE(SUM(platform_profit) FILTER (WHERE created_at >= CURRENT_DATE AND status = 'confirmed'), 0) AS today_profit,
        COALESCE(SUM(platform_profit) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days' AND status = 'confirmed'), 0) AS week_profit,
        COALESCE(SUM(platform_profit) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days' AND status = 'confirmed'), 0) AS month_profit,
        COUNT(*) FILTER (WHERE status = 'pending') AS pending_orders,
        (SELECT COUNT(*) FROM disputes WHERE status = 'open') AS open_disputes
      FROM orders
    `);
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Owner stats error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// 2. Получить ставки
router.get("/rates", requireOwner, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, method, merchant_rate, trader_rate, trader_id, is_active
      FROM method_rates
      ORDER BY method, trader_id NULLS FIRST
    `);
    res.json(result.rows);
  } catch (error) {
    console.error("Owner get rates error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// 3. Создать/обновить ставку
router.post("/rates", requireOwner, async (req, res) => {
  try {
    if (!req.body) return res.status(400).json({ error: "Request body required" });

    const { method, merchant_rate, trader_rate, trader_id } = req.body;

    if (!method || typeof method !== "string" || method.trim().length === 0) {
      return res.status(400).json({ error: "method is required" });
    }

    const mRate = Number(merchant_rate);
    const tRate = Number(trader_rate);

    if (!Number.isFinite(mRate) || mRate < 0 || mRate > 100) {
      return res.status(400).json({ error: "merchant_rate must be between 0 and 100" });
    }
    if (!Number.isFinite(tRate) || tRate < 0 || tRate > 100) {
      return res.status(400).json({ error: "trader_rate must be between 0 and 100" });
    }
    if (tRate > mRate) {
      return res.status(400).json({ error: "trader_rate cannot exceed merchant_rate" });
    }

    let parsedTraderId: number | null = null;
    if (trader_id !== undefined && trader_id !== null) {
      const numId = Number(trader_id);
      if (!Number.isInteger(numId) || numId <= 0) {
        return res.status(400).json({ error: "trader_id must be a positive integer" });
      }
      const check = await pool.query(`SELECT id FROM traders WHERE id = $1`, [numId]);
      if (check.rows.length === 0) return res.status(404).json({ error: "Trader not found" });
      parsedTraderId = numId;
    }

    const existing = await pool.query(
      `SELECT id FROM method_rates WHERE method = $1 AND (trader_id = $2 OR (trader_id IS NULL AND $2 IS NULL))`,
      [method.trim(), parsedTraderId]
    );

    if (existing.rows.length > 0) {
      await pool.query(
        `UPDATE method_rates SET merchant_rate = $1, trader_rate = $2, is_active = true WHERE id = $3`,
        [mRate, tRate, existing.rows[0].id]
      );
    } else {
      await pool.query(
        `INSERT INTO method_rates (method, merchant_rate, trader_rate, trader_id, is_active)
         VALUES ($1, $2, $3, $4, true)`,
        [method.trim(), mRate, tRate, parsedTraderId]
      );
    }

    res.json({ success: true });
  } catch (error) {
    console.error("Owner save rate error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// 4. Создать админа
router.post("/admins", requireOwner, async (req, res) => {
  try {
    if (!req.body) return res.status(400).json({ error: "Request body required" });

    const { name } = req.body;
    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return res.status(400).json({ error: "name is required" });
    }

    const login = `admin_${crypto.randomBytes(4).toString("hex")}`;
    const password = crypto.randomBytes(8).toString("base64url");
    const token = `adm_${crypto.randomBytes(32).toString("base64url")}`;
    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (login, password_hash, token, role, is_active)
       VALUES ($1, $2, $3, 'admin', true)
       ON CONFLICT (login) DO NOTHING
       RETURNING id`,
      [login, passwordHash, token]
    );

    if (result.rows.length === 0) {
      return res.status(409).json({ error: "Login collision, please retry" });
    }

    res.status(201).json({ success: true, login, password, token });
  } catch (error) {
    console.error("Owner create admin error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// 5. Получить админов
router.get("/admins", requireOwner, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, login, role, is_active, created_at
      FROM users
      WHERE role = 'admin'
      ORDER BY created_at DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error("Owner get admins error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// 6. Блокировка/разблокировка админа
router.post("/admins/:id/toggle", requireOwner, async (req, res) => {
  try {
    if (!req.body) return res.status(400).json({ error: "Request body required" });

    const adminId = Number(req.params.id);
    if (!Number.isInteger(adminId) || adminId <= 0) {
      return res.status(400).json({ error: "Invalid admin id" });
    }

    const { is_active } = req.body;
    if (typeof is_active !== "boolean") {
      return res.status(400).json({ error: "is_active must be boolean" });
    }

    await pool.query(`UPDATE users SET is_active = $1 WHERE id = $2 AND role = 'admin'`, [is_active, adminId]);
    res.json({ success: true, is_active });
  } catch (error) {
    console.error("Owner toggle admin error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
