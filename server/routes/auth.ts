import { Router } from "express";
import bcrypt from "bcrypt";
import speakeasy from "speakeasy";
import { pool } from "../db";
import crypto from "crypto";

const router = Router();

function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

// ============================================
// УНИВЕРСАЛЬНЫЙ ЛОГИН
// ============================================
router.post("/login", async (req, res) => {
  const { login, password, token } = req.body;

  if (!login || !password || !token) {
    return res.status(400).json({ error: "Login, password and token are required" });
  }

  const userResult = await pool.query(
    "SELECT id, login, password_hash, role, token, two_factor_secret, is_active FROM users WHERE login = $1",
    [login]
  );

  if (userResult.rows.length === 0) {
    return res.status(401).json({ error: "Invalid login, password or token" });
  }

  const user = userResult.rows[0];

  if (!user.is_active) {
    return res.status(403).json({ error: "Account is blocked" });
  }

  const passwordValid = await bcrypt.compare(password, user.password_hash);
  if (!passwordValid) {
    return res.status(401).json({ error: "Invalid login, password or token" });
  }

  // Проверка токена (теперь он хранится в таблице users)
  if (user.token !== token) {
    return res.status(401).json({ error: "Invalid login, password or token" });
  }

  if (user.two_factor_secret) {
    return res.status(200).json({
      requiresTwoFactor: true,
      userId: user.id,
      message: "2FA code required"
    });
  }

  const sessionToken = generateSessionToken();
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + 6);

  await pool.query(
    `INSERT INTO user_sessions (user_id, token, expires_at, ip, user_agent)
     VALUES ($1, $2, $3, $4, $5)`,
    [user.id, sessionToken, expiresAt, req.ip, req.headers["user-agent"]]
  );

  res.json({
    success: true,
    sessionToken,
    user: { id: user.id, login: user.login, role: user.role }
  });
});

// ============================================
// ПРОВЕРКА 2FA
// ============================================
router.post("/verify-2fa", async (req, res) => {
  const { userId, code } = req.body;

  if (!userId || !code) {
    return res.status(400).json({ error: "User ID and 2FA code are required" });
  }

  const userResult = await pool.query(
    "SELECT id, login, role, two_factor_secret, is_active FROM users WHERE id = $1",
    [userId]
  );

  if (userResult.rows.length === 0) {
    return res.status(401).json({ error: "User not found" });
  }

  const user = userResult.rows[0];

  if (!user.is_active) {
    return res.status(403).json({ error: "Account is blocked" });
  }

  if (!user.two_factor_secret) {
    return res.status(400).json({ error: "2FA not enabled" });
  }

  const verified = speakeasy.totp.verify({
    secret: user.two_factor_secret,
    encoding: "base32",
    token: code,
    window: 1
  });

  if (!verified) {
    return res.status(401).json({ error: "Invalid 2FA code" });
  }

  const sessionToken = generateSessionToken();
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + 6);

  await pool.query(
    `INSERT INTO user_sessions (user_id, token, expires_at, ip, user_agent)
     VALUES ($1, $2, $3, $4, $5)`,
    [user.id, sessionToken, expiresAt, req.ip, req.headers["user-agent"]]
  );

  res.json({
    success: true,
    sessionToken,
    user: { id: user.id, login: user.login, role: user.role }
  });
});

// ============================================
// ЛОГАУТ
// ============================================
router.post("/logout", async (req, res) => {
  const sessionToken = req.headers["x-session-token"] as string;

  if (sessionToken) {
    await pool.query("DELETE FROM user_sessions WHERE token = $1", [sessionToken]);
  }

  res.json({ success: true });
});

// ============================================
// ПОЛУЧЕНИЕ ТЕКУЩЕГО ПОЛЬЗОВАТЕЛЯ
// ============================================
router.get("/me", async (req, res) => {
  const sessionToken = req.headers["x-session-token"] as string;

  if (!sessionToken) {
    return res.status(401).json({ error: "Not authenticated" });
  }

  const sessionResult = await pool.query(
    `SELECT u.id, u.login, u.role, u.is_active
     FROM user_sessions s
     JOIN users u ON s.user_id = u.id
     WHERE s.token = $1 AND s.expires_at > NOW()`,
    [sessionToken]
  );

  if (sessionResult.rows.length === 0) {
    return res.status(401).json({ error: "Session expired" });
  }

  const user = sessionResult.rows[0];
  res.json({
    id: user.id,
    login: user.login,
    role: user.role,
    is_active: user.is_active
  });
});

export default router;
