import { Router } from "express";
import { pool } from "../db";
import crypto from "crypto";

const router = Router();

// Временный middleware для проверки, что это админ или владелец
// (В будущем мы вынесем его в отдельный файл)
const requireAdminOrOwner = (req: any, res: any, next: any) => {
  if (req.user.role !== 'admin' && req.user.role !== 'owner') {
    return res.status(403).json({ error: "Access denied. Admins or Owner only." });
  }
  next();
};

// GET /api/traders/:id/api-keys
router.get("/:traderId/api-keys", requireAdminOrOwner, async (req, res) => {
  try {
    const traderId = parseInt(req.params.traderId);
    
    // Ищем токен в таблице users, связывая её с traders
    const result = await pool.query(
      `SELECT u.token, u.created_at 
       FROM users u
       JOIN traders t ON t.user_id = u.id
       WHERE t.id = $1`,
      [traderId]
    );
    
    if (!result.rows.length) return res.status(404).json({ error: "Trader not found" });
    
    res.json({ token: result.rows[0].token, createdAt: result.rows[0].created_at });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/traders/:id/api-keys/rotate — Перегенерация токена (ТОЛЬКО ВЛАДЕЛЕЦ)
router.post("/:traderId/api-keys/rotate", requireAdminOrOwner, async (req, res) => {
  try {
    const traderId = parseInt(req.params.traderId);
    const newToken = `tr_${crypto.randomBytes(32).toString("base64url")}`;
    
    // Обновляем токен в таблице users
    const updateRes = await pool.query(
      `UPDATE users 
       SET token = $1 
       WHERE id = (SELECT user_id FROM traders WHERE id = $2) 
       RETURNING token`,
      [newToken, traderId]
    );

    if (!updateRes.rows.length) return res.status(404).json({ error: "Trader not found" });
    
    res.json({ token: newToken });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
