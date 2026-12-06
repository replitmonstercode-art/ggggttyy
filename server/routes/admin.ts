import { Router } from "express";
import { pool } from "../db";
import bcrypt from "bcrypt";
import crypto from "crypto";

const router = Router();

const requireAdminOrOwner = async (req: any, res: any, next: any) => {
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
  if (user.role !== "admin" && user.role !== "owner") {
    return res.status(403).json({ error: "Access denied. Admin or Owner only." });
  }
  
  req.user = user;
  next();
};

// 1. Получить список всех трейдеров
router.get("/traders", requireAdminOrOwner, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        t.id, t.balance, t.security_deposit, t.traffic_enabled, t.profit_percent,
        u.login, u.is_active, u.created_at
      FROM traders t
      JOIN users u ON t.user_id = u.id
      ORDER BY u.created_at DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error("Admin get traders error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// 2. Создать нового трейдера
router.post("/traders", requireAdminOrOwner, async (req, res) => {
  const client = await pool.connect();
  let inTransaction = false;
  try {
    const { name, profit_percent } = req.body;

    // Валидация
    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return res.status(400).json({ error: "Name is required and must be a non-empty string" });
    }
    if (profit_percent !== undefined && (typeof profit_percent !== "number" || profit_percent < 0 || profit_percent > 100)) {
      return res.status(400).json({ error: "profit_percent must be a number between 0 and 100" });
    }

    await client.query("BEGIN");
    inTransaction = true;

    // Генерируем логин, пароль и токен
    const login = `trader_${crypto.randomBytes(4).toString("hex")}`;
    const password = crypto.randomBytes(8).toString("base64url");
    const token = `tr_${crypto.randomBytes(32).toString("base64url")}`;
    
    // Хэшируем пароль (вне транзакции, чтобы не держать её открытой)
    const passwordHash = await bcrypt.hash(password, 10);

    // Создаем пользователя
    const userRes = await client.query(
      `INSERT INTO users (login, password_hash, token, role, is_active)
       VALUES ($1, $2, $3, 'trader', true) RETURNING id`,
      [login, passwordHash, token]
    );
    const userId = userRes.rows[0].id;

    // Создаем профиль трейдера
    await client.query(
      `INSERT INTO traders (user_id, profit_percent, balance, security_deposit, traffic_enabled)
       VALUES ($1, $2, 0, 0, false)`,
      [userId, profit_percent || 10]
    );

    await client.query("COMMIT");
    inTransaction = false;

    res.status(201).json({
      success: true,
      login: login,
      password: password, // Показываем пароль только один раз
      token: token
    });

  } catch (error) {
    if (inTransaction && client) {
      try { await client.query("ROLLBACK"); } catch (e) {}
    }
    console.error("Admin create trader error:", error);
    res.status(500).json({ error: "Internal server error" });
  } finally {
    if (client) client.release();
  }
});

// 3. Блокировка/разблокировка трейдера
router.post("/traders/:id/toggle", requireAdminOrOwner, async (req, res) => {
  try {
    const traderId = parseInt(req.params.id);
    const { is_active } = req.body;
    
    if (typeof is_active !== "boolean") {
      return res.status(400).json({ error: "is_active must be boolean" });
    }

    await pool.query(
      `UPDATE users SET is_active = $1 WHERE id = (SELECT user_id FROM traders WHERE id = $2)`,
      [is_active, traderId]
    );

    // Если блокируем — выключаем трафик
    if (!is_active) {
      await pool.query(`UPDATE traders SET traffic_enabled = false WHERE id = $1`, [traderId]);
    }

    res.json({ success: true, is_active });
  } catch (error) {
    console.error("Admin toggle trader error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
