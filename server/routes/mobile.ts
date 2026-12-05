import { Router } from "express";
import { pool } from "../db";

const router = Router();

// Временный middleware для проверки сессии (как в index.ts)
const requireAuth = async (req: any, res: any, next: any) => {
  const sessionToken = req.headers["x-session-token"];
  if (!sessionToken) return res.status(401).json({ error: "Session required" });
  
  const sessionRes = await pool.query(
    `SELECT user_id FROM user_sessions WHERE token = $1 AND expires_at > NOW()`,
    [sessionToken]
  );
  
  if (sessionRes.rows.length === 0) return res.status(401).json({ error: "Invalid session" });
  
  const userRes = await pool.query(
    `SELECT id, login, role FROM users WHERE id = $1`,
    [sessionRes.rows[0].user_id]
  );
  
  if (userRes.rows.length === 0) return res.status(401).json({ error: "User not found" });
  
  req.user = userRes.rows[0];
  next();
};

// GET /api/mobile/me
router.get("/me", requireAuth, async (req: any, res) => {
  if (req.user.role !== 'trader') return res.status(403).json({ error: "Only traders" });

  const result = await pool.query(
    `SELECT
       t.id, u.login as name, t.balance, t.security_deposit, t.traffic_enabled,
       COALESCE(SUM(o.amount) FILTER (WHERE o.created_at >= CURRENT_DATE AND o.status = 'confirmed'), 0) AS today_volume,
       COALESCE(SUM(o.platform_profit) FILTER (WHERE o.created_at >= CURRENT_DATE AND o.status = 'confirmed'), 0) AS today_profit
     FROM traders t
     JOIN users u ON t.user_id = u.id
     LEFT JOIN orders o ON o.trader_id = t.id
     WHERE t.user_id = $1
     GROUP BY t.id, u.login`,
    [req.user.id]
  );
  
  if (result.rows.length === 0) return res.status(404).json({ error: "Trader profile not found" });
  res.json(result.rows[0]);
});

// GET /api/mobile/orders
router.get("/orders", requireAuth, async (req: any, res) => {
  if (req.user.role !== 'trader') return res.status(403).json({ error: "Only traders" });

  const result = await pool.query(
    `SELECT o.id, o.order_id, o.amount, o.amount_with_cents, o.status, o.created_at,
            RIGHT(c.card_number, 4) AS card_last4, c.bank_name AS card_bank
     FROM orders o
     JOIN traders t ON o.trader_id = t.id
     LEFT JOIN cards c ON o.card_id = c.id
     WHERE t.user_id = $1 AND o.status = 'pending'
     ORDER BY o.created_at DESC`,
    [req.user.id]
  );
  res.json(result.rows);
});

export default router;
