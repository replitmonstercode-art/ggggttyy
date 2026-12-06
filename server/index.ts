import express from "express";
import cors from "cors";
import bcrypt from "bcrypt";
import speakeasy from "speakeasy";
import crypto from "crypto";
import { pool } from "./db";
import merchantRoutes from "./routes/merchant";
import apkRoutes from "./routes/apk";
import disputeRoutes from "./routes/disputes";
import adminRoutes from "./routes/admin";
import ownerRoutes from "./routes/owner";
import { startJobs } from "./jobs";

const app = express();
app.disable("x-powered-by");
app.use(cors({ origin: false }));
app.use(express.json({ limit: "32kb" }));

function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const pendingTwoFactor = new Map<string, { userId: number; expiresAt: number; device?: { id?: string; name?: string } }>();
const pendingTwoFactorSetup = new Map<number, string>();

function authRateLimit(req: express.Request, res: express.Response, next: express.NextFunction) {
  const now = Date.now();
  const key = req.ip ?? req.socket.remoteAddress ?? "unknown";
  const current = loginAttempts.get(key);
  const windowMs = 15 * 60 * 1000;

  if (!current || current.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + windowMs });
    return next();
  }
  if (current.count >= 10) {
    return res.status(429).json({ error: "Too many login attempts. Try again later." });
  }
  current.count += 1;
  return next();
}

app.use("/api/auth", authRateLimit);

// ============================================
// MIDDLEWARE: ПРОВЕРКА СЕССИИ
// ============================================
async function requireAuth(req: any, res: any, next: any) {
  const sessionToken = req.headers["x-session-token"];
  if (!sessionToken) return res.status(401).json({ error: "Session required" });
  const sessionRes = await pool.query(
    `SELECT user_id, expires_at FROM user_sessions WHERE token = $1`,
    [sessionToken]
  );
  if (sessionRes.rows.length === 0) return res.status(401).json({ error: "Invalid session" });
  const session = sessionRes.rows[0];
  if (new Date() > session.expires_at) return res.status(401).json({ error: "Session expired" });
  const userRes = await pool.query(
    `SELECT id, login, role, is_active FROM users WHERE id = $1`,
    [session.user_id]
  );
  if (userRes.rows.length === 0) return res.status(401).json({ error: "User not found" });
  req.user = userRes.rows[0];
  if (!req.user.is_active) return res.status(403).json({ error: "Account blocked" });
  next();
}

// ============================================
// АУТЕНТИФИКАЦИЯ
// ============================================
app.post("/api/auth/login", async (req, res) => {
  const { login, password, token } = req.body;
  if (!login || !password || !token) {
    return res.status(400).json({ error: "Login, password and token required" });
  }
  const userRes = await pool.query(
    `SELECT id, login, password_hash, role, token, two_factor_secret, is_active FROM users WHERE login = $1`,
    [login]
  );
  if (userRes.rows.length === 0) {
    return res.status(401).json({ error: "Invalid login, password or token" });
  }
  const user = userRes.rows[0];
  if (!user.is_active) return res.status(403).json({ error: "Account blocked" });
  
  const passwordValid = await bcrypt.compare(password, user.password_hash);
  if (!passwordValid) return res.status(401).json({ error: "Invalid login, password or token" });

  if (user.token !== token) {
    return res.status(401).json({ error: "Invalid login, password or token" });
  }

  if (user.two_factor_secret) {
    const preAuthToken = generateSessionToken();
    pendingTwoFactor.set(preAuthToken, { userId: user.id, expiresAt: Date.now() + 5 * 60 * 1000, device: req.body.device });
    return res.json({ requiresTwoFactor: true, userId: user.id, preAuthToken });
  }

  const sessionToken = generateSessionToken();
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + 6);
  await pool.query(
    `INSERT INTO user_sessions (user_id, token, expires_at, ip, user_agent) VALUES ($1, $2, $3, $4, $5)`,
    [user.id, sessionToken, expiresAt, req.ip, req.headers["user-agent"]]
  );
  
  await pool.query(`UPDATE users SET last_login_at = NOW(), last_ip = $1 WHERE id = $2`, [req.ip, user.id]);

  res.json({ sessionToken, role: user.role });
});

app.post("/api/auth/verify-2fa", async (req, res) => {
  const { userId, code, preAuthToken } = req.body;
  if (!userId || !code || !preAuthToken) return res.status(400).json({ error: "2FA verification data required" });
  const pending = pendingTwoFactor.get(preAuthToken);
  if (!pending || pending.userId !== userId || pending.expiresAt < Date.now()) {
    pendingTwoFactor.delete(preAuthToken);
    return res.status(401).json({ error: "2FA session expired" });
  }
  const userRes = await pool.query(`SELECT two_factor_secret, role FROM users WHERE id = $1`, [userId]);
  if (userRes.rows.length === 0) return res.status(404).json({ error: "User not found" });
  const secret = userRes.rows[0].two_factor_secret;
  if (!secret) return res.status(400).json({ error: "2FA not enabled" });
  
  const verified = speakeasy.totp.verify({ secret, encoding: 'base32', token: code, window: 1 });
  if (!verified) return res.status(401).json({ error: "Invalid 2FA code" });
  
  pendingTwoFactor.delete(preAuthToken);
  const sessionToken = generateSessionToken();
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + 6);
  await pool.query(
    `INSERT INTO user_sessions (user_id, token, expires_at, ip, user_agent) VALUES ($1, $2, $3, $4, $5)`,
    [userId, sessionToken, expiresAt, req.ip, req.headers["user-agent"]]
  );
  res.json({ sessionToken, role: userRes.rows[0].role, sessionExpiresAt: expiresAt.getTime() });
});

app.post("/api/auth/logout", async (req, res) => {
  const sessionToken = req.headers["x-session-token"];
  if (sessionToken) await pool.query(`DELETE FROM user_sessions WHERE token = $1`, [sessionToken]);
  res.json({ success: true });
});

// ============================================
// БЕЗОПАСНОСТЬ (2FA)
// ============================================
app.get("/api/security/status", requireAuth, async (req: any, res) => {
  const result = await pool.query("SELECT two_factor_secret FROM users WHERE id = $1", [req.user.id]);
  res.json({
    twoFactorEnabled: Boolean(result.rows[0]?.two_factor_secret),
  });
});

app.post("/api/security/2fa/setup", requireAuth, (req: any, res) => {
  const secret = speakeasy.generateSecret({ name: `Atlantic Payments (${req.user.login})`, length: 20 });
  pendingTwoFactorSetup.set(req.user.id, secret.base32);
  res.json({ secret: secret.base32, otpauthUrl: secret.otpauth_url });
});

app.post("/api/security/2fa/confirm", requireAuth, async (req: any, res) => {
  const secret = pendingTwoFactorSetup.get(req.user.id);
  const valid = secret && speakeasy.totp.verify({ secret, encoding: "base32", token: String(req.body.code ?? ""), window: 1 });
  if (!valid) return res.status(400).json({ error: "Invalid verification code" });
  await pool.query("UPDATE users SET two_factor_secret = $1 WHERE id = $2", [secret, req.user.id]);
  pendingTwoFactorSetup.delete(req.user.id);
  res.json({ enabled: true });
});

app.post("/api/security/2fa/disable", requireAuth, async (req: any, res) => {
  const result = await pool.query("SELECT two_factor_secret FROM users WHERE id = $1", [req.user.id]);
  const secret = result.rows[0]?.two_factor_secret;
  const valid = secret && speakeasy.totp.verify({ secret, encoding: "base32", token: String(req.body.code ?? ""), window: 1 });
  if (!valid) return res.status(400).json({ error: "Invalid verification code" });
  await pool.query("UPDATE users SET two_factor_secret = NULL WHERE id = $1", [req.user.id]);
  res.json({ enabled: false });
});

// ============================================
// ТРАФИК
// ============================================
app.post("/api/traffic/toggle", requireAuth, async (req: any, res) => {
  if (req.user.role !== 'trader') return res.status(403).json({ error: "Only traders" });
  const { enabled } = req.body;
  await pool.query(`UPDATE traders SET traffic_enabled = $1 WHERE user_id = $2`, [enabled, req.user.id]);
  res.json({ success: true, enabled });
});

app.get("/api/traffic/status", requireAuth, async (req: any, res) => {
  if (req.user.role !== 'trader') return res.status(403).json({ error: "Only traders" });
  const traderRes = await pool.query(`SELECT traffic_enabled FROM traders WHERE user_id = $1`, [req.user.id]);
  res.json({ enabled: traderRes.rows[0]?.traffic_enabled || false });
});

// ============================================
// БАЛАНС
// ============================================
app.get("/api/balance", requireAuth, async (req: any, res) => {
  if (req.user.role !== 'trader') return res.status(403).json({ error: "Only traders" });
  const traderRes = await pool.query(`SELECT balance, security_deposit, reserved_balance FROM traders WHERE user_id = $1`, [req.user.id]);
  if (traderRes.rows.length === 0) return res.status(404).json({ error: "Trader profile not found" });
  const t = traderRes.rows[0];
  const total = parseFloat(t.balance) + parseFloat(t.security_deposit);
  const working = parseFloat(t.balance);
  const security = parseFloat(t.security_deposit);
  res.json({ total, working, security, reserved: parseFloat(t.reserved_balance) });
});

// ============================================
// КАРТЫ
// ============================================
app.get("/api/cards", requireAuth, async (req: any, res) => {
  if (req.user.role !== 'trader') return res.status(403).json({ error: "Only traders" });
  const cards = await pool.query(`
    SELECT c.* FROM cards c 
    JOIN traders t ON c.trader_id = t.id 
    WHERE t.user_id = $1 ORDER BY c.created_at DESC`, 
    [req.user.id]
  );
  res.json(cards.rows);
});

app.post("/api/cards", requireAuth, async (req: any, res) => {
  if (req.user.role !== 'trader') return res.status(403).json({ error: "Only traders" });
  
  const { 
    cardNumber, holderName, bankName, method, currency,
    minAmount, maxAmount, dailyLimit, paymentsPerMinute,
    intervalMin, intervalMax, scheduleEnabled, scheduleStart, scheduleEnd 
  } = req.body;

  if (!cardNumber || !holderName || !bankName) {
    return res.status(400).json({ error: "Card number, holder name and bank are required" });
  }

  const traderRes = await pool.query(`SELECT id FROM traders WHERE user_id = $1`, [req.user.id]);
  if (traderRes.rows.length === 0) {
    return res.status(404).json({ error: "Trader profile not found" });
  }
  const traderId = traderRes.rows[0].id;

  await pool.query(
    `INSERT INTO cards (
      trader_id, card_number, holder_name, bank_name, method, currency,
      min_amount, max_amount, daily_limit, payments_per_minute,
      interval_min, interval_max, schedule_enabled, schedule_start, schedule_end
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
    [
      traderId, cardNumber, holderName, bankName, 
      method || 'cards_rf', currency || 'RUB',
      minAmount || 0, maxAmount || 999999, dailyLimit || 500000, paymentsPerMinute || 5,
      intervalMin || 1, intervalMax || 10, scheduleEnabled || false, scheduleStart || '00:00', scheduleEnd || '23:59'
    ]
  );
  
  res.status(201).json({ success: true });
});

// УДАЛЕНИЕ КАРТЫ (добавлено)
app.delete("/api/cards/:id", requireAuth, async (req: any, res) => {
  if (req.user.role !== 'trader') return res.status(403).json({ error: "Only traders" });
  const cardId = parseInt(req.params.id);
  
  if (isNaN(cardId)) return res.status(400).json({ error: "Invalid card id" });

  // Проверяем, что карта принадлежит этому трейдеру
  const cardCheck = await pool.query(`
    SELECT c.id FROM cards c
    JOIN traders t ON c.trader_id = t.id
    WHERE c.id = $1 AND t.user_id = $2
  `, [cardId, req.user.id]);

  if (cardCheck.rows.length === 0) {
    return res.status(404).json({ error: "Card not found" });
  }

  // Проверяем, нет ли активных заявок на эту карту
  const activeOrders = await pool.query(
    `SELECT id FROM orders WHERE card_id = $1 AND status = 'pending'`,
    [cardId]
  );
  if (activeOrders.rows.length > 0) {
    return res.status(400).json({ error: "Cannot delete card with pending orders" });
  }

  await pool.query("UPDATE cards SET is_active = false WHERE id = $1", [cardId]);
  res.json({ success: true });
});

// ============================================
// УСТРОЙСТВА (ТЕРМИНАЛЫ)
// ============================================
app.get("/api/devices", requireAuth, async (req: any, res) => {
  if (req.user.role !== 'trader') return res.status(403).json({ error: "Only traders" });
  
  const traderRes = await pool.query(`SELECT id FROM traders WHERE user_id = $1`, [req.user.id]);
  if (traderRes.rows.length === 0) return res.status(404).json({ error: "Trader profile not found" });
  
  const devices = await pool.query(`
    SELECT device_id, app_version, battery, network, last_seen_at, is_active
    FROM devices WHERE trader_id = $1 ORDER BY last_seen_at DESC
  `, [traderRes.rows[0].id]);
  
  res.json(devices.rows);
});

// ============================================
// ВЫВОД СРЕДСТВ И ТРАНЗАКЦИИ
// ============================================
app.post("/api/withdraw", requireAuth, async (req: any, res) => {
  if (req.user.role !== 'trader') return res.status(403).json({ error: "Only traders" });
  
  const { amount, address } = req.body;
  const amountRub = Number(amount) * 88.5;

  if (!amount || amount < 500) return res.status(400).json({ error: "Минимум 500 USDT" });
  if (!address) return res.status(400).json({ error: "Введите адрес" });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    
    const traderRes = await client.query(
      "SELECT id, balance FROM traders WHERE user_id = $1 FOR UPDATE",
      [req.user.id]
    );
    
    if (traderRes.rows.length === 0) throw new Error("Trader not found");
    const trader = traderRes.rows[0];
    
    if (Number(trader.balance) < amountRub) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Недостаточно средств" });
    }

    await client.query(
      "UPDATE traders SET balance = balance - $1 WHERE id = $2",
      [amountRub, trader.id]
    );

    await client.query(
      `INSERT INTO transactions (trader_id, type, amount, currency, status, destination)
       VALUES ($1, 'withdraw', $2, 'USDT', 'pending', $3)`,
      [trader.id, amount, address]
    );

    await client.query("COMMIT");
    res.json({ success: true, message: "Заявка на вывод создана" });
  } catch (err) {
    await client.query("ROLLBACK");
    res.status(500).json({ error: "Ошибка сервера" });
  } finally {
    client.release();
  }
});

app.get("/api/transactions", requireAuth, async (req: any, res) => {
  if (req.user.role !== 'trader') return res.status(403).json({ error: "Only traders" });
  
  try {
    const result = await pool.query(
      `SELECT t.id, t.type, t.amount, t.currency, t.status, t.destination, t.created_at 
       FROM transactions t
       JOIN traders tr ON t.trader_id = tr.id
       WHERE tr.user_id = $1
       ORDER BY t.created_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: "Ошибка сервера" });
  }
});

// ============================================
// ОРДЕРА
// ============================================
app.get("/api/orders/recent", requireAuth, async (req: any, res) => {
  if (req.user.role !== 'trader') return res.status(403).json({ error: "Only traders" });
  const orders = await pool.query(
    `SELECT o.id, o.order_id, o.amount, o.amount_with_cents, o.status, o.created_at
     FROM orders o
     JOIN traders t ON o.trader_id = t.id
     WHERE t.user_id = $1
     ORDER BY o.created_at DESC LIMIT 10`,
    [req.user.id]
  );
  res.json(orders.rows);
});

// ============================================
// ПОДКЛЮЧЕНИЕ РОУТОВ
// ============================================
app.use("/api/merchant", merchantRoutes);
app.use("/api/apk", apkRoutes);
app.use("/api/disputes", disputeRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/owner", ownerRoutes);

// ============================================
// HEALTH CHECK
// ============================================
app.get("/api/health", (_req, res) => res.json({ ok: true }));

const PORT = 3001;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`API server running on port ${PORT}`);
  startJobs();
});
