import express from "express";
import cors from "cors";
import bcrypt from "bcrypt";
import speakeasy from "speakeasy";
import crypto from "crypto";
import { pool } from "./db";

const app = express();
app.disable("x-powered-by");
app.use(cors({ origin: false }));
app.use(express.json({ limit: "32kb" }));

const USDT_TO_RUB = 88.5;
const SECURITY_DEPOSIT_USDT = 1000;
const SECURITY_DEPOSIT_RUB = SECURITY_DEPOSIT_USDT * USDT_TO_RUB;

// ============================================
// ГЕНЕРАТОРЫ
// ============================================
function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

function generateAccessToken(prefix: string): string {
  return `${prefix}${crypto.randomBytes(32).toString("base64url")}`;
}

const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const pendingTwoFactor = new Map<string, { userId: number; expiresAt: number; device?: { id?: string; name?: string } }>();
const pendingTwoFactorSetup = new Map<number, string>();
const securityDevices = new Map<number, Array<{ id: string; name: string; trusted: boolean; lastLogin: string; userAgent: string }>>();
const loginNotifications = new Map<number, Array<{ id: string; title: string; message: string; createdAt: string; read: boolean }>>();
const loginNotificationSettings = new Map<number, boolean>();

function registerLogin(userId: number, device: { id?: string; name?: string } | undefined, req: express.Request) {
  const id = typeof device?.id === "string" && device.id.length <= 100 ? device.id : crypto.randomUUID();
  const name = typeof device?.name === "string" && device.name.trim() ? device.name.trim().slice(0, 120) : "Неизвестное устройство";
  const now = new Date().toISOString();
  const list = securityDevices.get(userId) ?? [];
  const existing = list.find((item) => item.id === id);
  if (existing) { existing.lastLogin = now; existing.userAgent = String(req.headers["user-agent"] ?? "").slice(0, 250); }
  else list.unshift({ id, name, trusted: false, lastLogin: now, userAgent: String(req.headers["user-agent"] ?? "").slice(0, 250) });
  securityDevices.set(userId, list);
  if (loginNotificationSettings.get(userId) !== false) {
    const notices = loginNotifications.get(userId) ?? [];
    notices.unshift({ id: crypto.randomUUID(), title: "Вход в аккаунт", message: `Выполнен вход: ${name}. IP: ${req.ip ?? "неизвестен"}`, createdAt: now, read: false });
    loginNotifications.set(userId, notices.slice(0, 100));
  }
}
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
// НОВАЯ АУТЕНТИФИКАЦИЯ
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

  let tokenValid = false;
  if (user.role === 'L1' || user.role === 'L2' || user.role === 'L3') {
    tokenValid = user.token === token;
  } else if (user.role === 'M') {
    const merchantRes = await pool.query(`SELECT id FROM merchants WHERE api_key = $1`, [token]);
    tokenValid = merchantRes.rows.length > 0;
  }
  if (!tokenValid) return res.status(401).json({ error: "Invalid login, password or token" });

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
  registerLogin(user.id, req.body.device, req);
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
  registerLogin(userId, pending.device, req);
  res.json({ sessionToken, role: userRes.rows[0].role, sessionExpiresAt: expiresAt.getTime() });
});

app.post("/api/auth/logout", async (req, res) => {
  const sessionToken = req.headers["x-session-token"];
  if (sessionToken) await pool.query(`DELETE FROM user_sessions WHERE token = $1`, [sessionToken]);
  res.json({ success: true });
});

// ============================================
// БЕЗОПАСНОСТЬ
// ============================================
app.get("/api/security/status", requireAuth, async (req: any, res) => {
  const result = await pool.query("SELECT two_factor_secret FROM users WHERE id = $1", [req.user.id]);
  const devices = securityDevices.get(req.user.id) ?? [];
  res.json({
    twoFactorEnabled: Boolean(result.rows[0]?.two_factor_secret),
    loginNotificationsEnabled: loginNotificationSettings.get(req.user.id) !== false,
    trustedDevices: devices.filter((device) => device.trusted).length,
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

app.get("/api/security/login-notifications", requireAuth, (req: any, res) => res.json(loginNotifications.get(req.user.id) ?? []));
app.post("/api/security/login-notifications", requireAuth, (req: any, res) => {
  loginNotificationSettings.set(req.user.id, Boolean(req.body.enabled));
  res.json({ enabled: Boolean(req.body.enabled) });
});
app.get("/api/security/devices", requireAuth, (req: any, res) => res.json(securityDevices.get(req.user.id) ?? []));
app.post("/api/security/devices/:id/trust", requireAuth, (req: any, res) => {
  const device = (securityDevices.get(req.user.id) ?? []).find((item) => item.id === req.params.id);
  if (!device) return res.status(404).json({ error: "Device not found" });
  device.trusted = Boolean(req.body.trusted);
  res.json(device);
});
app.delete("/api/security/devices/:id", requireAuth, (req: any, res) => {
  const list = securityDevices.get(req.user.id) ?? [];
  securityDevices.set(req.user.id, list.filter((device) => device.id !== req.params.id));
  res.json({ ok: true });
});

// ============================================
// ТУМБЛЕР «ТРАФИК»
// ============================================
app.post("/api/traffic/toggle", requireAuth, async (req: any, res) => {
  const { enabled } = req.body;
  await pool.query(`UPDATE users SET traffic_enabled = $1 WHERE id = $2`, [enabled, req.user.id]);
  res.json({ success: true, enabled });
});

app.get("/api/traffic/status", requireAuth, async (req: any, res) => {
  const userRes = await pool.query(`SELECT traffic_enabled FROM users WHERE id = $1`, [req.user.id]);
  res.json({ enabled: userRes.rows[0]?.traffic_enabled || false });
});

// ============================================
// БАЛАНС И ВЫВОД
// ============================================
app.get("/api/balance", requireAuth, async (req: any, res) => {
  const userRes = await pool.query(`SELECT total_balance FROM users WHERE id = $1`, [req.user.id]);
  const total = parseFloat(userRes.rows[0].total_balance);
  const securityDeposit = SECURITY_DEPOSIT_RUB;
  const workingBalance = total - securityDeposit;
  res.json({ total, working: workingBalance, security: securityDeposit });
});

app.post("/api/withdraw", requireAuth, async (req: any, res) => {
  if (req.user.role !== 'L1') return res.status(403).json({ error: "Only traders can withdraw" });
  const { amount, address } = req.body;
  if (!amount || amount < 500) return res.status(400).json({ error: "Minimum 500 USDT" });
  if (!address) return res.status(400).json({ error: "Address required" });
  const userRes = await pool.query(`SELECT total_balance FROM users WHERE id = $1`, [req.user.id]);
  const total = parseFloat(userRes.rows[0].total_balance);
  const security = SECURITY_DEPOSIT_RUB;
  const working = total - security;
  const amountRub = amount * USDT_TO_RUB;
  if (working < amountRub) return res.status(400).json({ error: "Insufficient working balance" });
  await pool.query(`UPDATE users SET total_balance = total_balance - $1 WHERE id = $2`, [amountRub, req.user.id]);
  await pool.query(
    `INSERT INTO transactions (user_id, type, amount, currency, status, created_at) VALUES ($1, 'withdraw', $2, 'USDT', 'pending', NOW())`,
    [req.user.id, amount]
  );
  res.json({ success: true, newBalance: total - amountRub });
});

// ============================================
// КАРТЫ / РЕКВИЗИТЫ
// ============================================
app.get("/api/cards", requireAuth, async (req: any, res) => {
  if (req.user.role !== 'L1') return res.status(403).json({ error: "Only traders" });
  const cards = await pool.query(`SELECT * FROM cards WHERE user_id = $1 ORDER BY created_at DESC`, [req.user.id]);
  res.json(cards.rows);
});

app.post("/api/cards", requireAuth, async (req: any, res) => {
  if (req.user.role !== 'L1') return res.status(403).json({ error: "Only traders" });
  const { type, currency, details, bank, minAmount, maxAmount, dailyLimit, minuteLimit, intervalMin, intervalMax, scheduleEnabled, scheduleStart, scheduleEnd } = req.body;
  if (!type || !details) return res.status(400).json({ error: "Type and details required" });
  await pool.query(
    `INSERT INTO cards (user_id, type, currency, details, bank, min_amount, max_amount, daily_limit, minute_limit, interval_min, interval_max, schedule_enabled, schedule_start, schedule_end)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
    [req.user.id, type, currency || 'RUB', details, bank, minAmount, maxAmount, dailyLimit, minuteLimit, intervalMin, intervalMax, scheduleEnabled, scheduleStart, scheduleEnd]
  );
  res.status(201).json({ success: true });
});

app.patch("/api/cards/:id", requireAuth, async (req: any, res) => {
  if (req.user.role !== 'L1') return res.status(403).json({ error: "Only traders" });
  const { id } = req.params;
  const { minAmount, maxAmount, dailyLimit, minuteLimit, intervalMin, intervalMax, scheduleEnabled, scheduleStart, scheduleEnd, isActive } = req.body;
  await pool.query(
    `UPDATE cards SET min_amount=$1, max_amount=$2, daily_limit=$3, minute_limit=$4, interval_min=$5, interval_max=$6, schedule_enabled=$7, schedule_start=$8, schedule_end=$9, is_active=$10 WHERE id=$11 AND user_id=$12`,
    [minAmount, maxAmount, dailyLimit, minuteLimit, intervalMin, intervalMax, scheduleEnabled, scheduleStart, scheduleEnd, isActive, id, req.user.id]
  );
  res.json({ success: true });
});

app.delete("/api/cards/:id", requireAuth, async (req: any, res) => {
  if (req.user.role !== 'L1') return res.status(403).json({ error: "Only traders" });
  const { id } = req.params;
  const orders = await pool.query(`SELECT id FROM orders WHERE card_id = $1 AND status = 'pending'`, [id]);
  if (orders.rows.length > 0) return res.status(400).json({ error: "Cannot delete card with pending orders" });
  await pool.query(`DELETE FROM cards WHERE id=$1 AND user_id=$2`, [id, req.user.id]);
  res.json({ success: true });
});

// ============================================
// ОРДЕРЫ
// ============================================
app.get("/api/orders/recent", requireAuth, async (req: any, res) => {
  const orders = await pool.query(
    `SELECT o.id, o.order_id, o.amount, o.currency, o.status, c.name as method, o.created_at
     FROM orders o
     LEFT JOIN cards c ON o.card_id = c.id
     WHERE o.user_id = $1
     ORDER BY o.created_at DESC LIMIT 10`,
    [req.user.id]
  );
  res.json(orders.rows);
});

// ============================================
// УСТРОЙСТВА
// ============================================
app.get("/api/devices", requireAuth, async (req: any, res) => {
  const devices = await pool.query(
    `SELECT id, name, brand, model, last_active, is_online, battery, network FROM devices WHERE user_id = $1 ORDER BY created_at DESC`,
    [req.user.id]
  );
  res.json(devices.rows);
});

app.post("/api/devices", requireAuth, async (req: any, res) => {
  const { name, brand, model } = req.body;
  if (!name || !brand || !model) return res.status(400).json({ error: "Name, brand and model required" });
  const result = await pool.query(
    `INSERT INTO devices (user_id, name, brand, model, last_active, is_online) VALUES ($1, $2, $3, $4, NOW(), true) RETURNING *`,
    [req.user.id, name, brand, model]
  );
  res.status(201).json(result.rows[0]);
});

app.delete("/api/devices/:id", requireAuth, async (req: any, res) => {
  await pool.query(`DELETE FROM devices WHERE id=$1 AND user_id=$2`, [req.params.id, req.user.id]);
  res.json({ success: true });
});

// ============================================
// СПОРЫ
// ============================================
app.get("/api/disputes", requireAuth, async (req: any, res) => {
  const disputes = await pool.query(
    `SELECT d.id, d.order_id, d.amount, d.currency, d.card_last4, d.card_bank, d.customer_name, d.reason, d.status, d.time_left, d.created_at
     FROM disputes d
     WHERE d.user_id = $1
     ORDER BY d.created_at DESC`,
    [req.user.id]
  );
  res.json(disputes.rows);
});

app.post("/api/disputes/resolve", requireAuth, async (req: any, res) => {
  if (req.user.role !== 'L2' && req.user.role !== 'L3') return res.status(403).json({ error: "Only admins" });
  const { disputeId, inFavorOf } = req.body;
  const disputeRes = await pool.query(`SELECT order_id, user_id, amount FROM disputes WHERE id = $1`, [disputeId]);
  if (disputeRes.rows.length === 0) return res.status(404).json({ error: "Dispute not found" });
  const dispute = disputeRes.rows[0];
  if (inFavorOf === 'client') {
    await pool.query(`UPDATE users SET total_balance = total_balance - $1 WHERE id = $2`, [dispute.amount, dispute.user_id]);
  }
  await pool.query(
    `UPDATE disputes SET status = $1, resolved_by = $2, resolved_at = NOW() WHERE id = $3`,
    [inFavorOf === 'trader' ? 'resolved_trader' : 'resolved_client', req.user.role === 'L3' ? 'L3' : 'L2', disputeId]
  );
  res.json({ success: true });
});

// ============================================
// СТАРЫЕ РОУТЫ (ОБРАТНАЯ СОВМЕСТИМОСТЬ)
// ============================================
app.post("/api/auth/trader-login", async (req, res) => {
  return res.status(410).json({ error: "Legacy authentication is disabled. Use /api/auth/login." });
  /*
  const { token } = req.body;
  if (!token) return res.status(400).json({ error: "Token required" });
  const result = await pool.query("SELECT id, name, is_active FROM traders WHERE token = $1", [token]);
  if (result.rows.length === 0) return res.status(401).json({ error: "Invalid token" });
  const trader = result.rows[0];
  if (!trader.is_active) return res.status(403).json({ error: "Account is blocked" });
  return res.json({ traderId: trader.id, traderName: trader.name });
  */
});

app.use("/api/traders", (_req, res) => {
  res.status(410).json({ error: "Legacy trader API is disabled." });
});

app.get("/api/traders/:id/active-orders", async (req, res) => {
  const traderId = parseInt(req.params.id);
  const result = await pool.query(
    `SELECT o.id, o.order_id, o.amount, o.customer_name, o.profit, o.profit_percent, o.status,
            COALESCE(RIGHT(c.card_number, 4), '0000') AS card_last4,
            COALESCE(c.bank_name, 'Unknown') AS card_bank
     FROM orders o
     LEFT JOIN cards c ON o.card_id = c.id
     WHERE o.trader_id = $1 AND o.status = 'pending'
     ORDER BY o.created_at DESC`,
    [traderId]
  );
  res.json(result.rows);
});

app.get("/api/traders/:id/stats", async (req, res) => {
  const traderId = parseInt(req.params.id);
  const result = await pool.query(
    `SELECT
       COALESCE(SUM(amount) FILTER (WHERE created_at >= CURRENT_DATE), 0) AS today_volume,
       COALESCE(SUM(profit) FILTER (WHERE created_at >= CURRENT_DATE), 0) AS today_profit,
       COALESCE(COUNT(*) FILTER (WHERE status = 'confirmed' AND created_at >= CURRENT_DATE), 0) AS today_count,
       (SELECT balance FROM traders WHERE id = $1) AS balance,
       (SELECT is_active FROM traders WHERE id = $1) AS is_active
     FROM orders
     WHERE trader_id = $1`,
    [traderId]
  );
  res.json(result.rows[0]);
});

app.get("/api/traders/:id/traffic-status", async (req, res) => {
  const traderId = parseInt(req.params.id);
  const result = await pool.query("SELECT is_active FROM traders WHERE id = $1", [traderId]);
  if (result.rows.length === 0) return res.status(404).json({ error: "Not found" });
  res.json({ enabled: result.rows[0].is_active });
});

app.post("/api/traders/:id/traffic-toggle", async (req, res) => {
  const traderId = parseInt(req.params.id);
  const { enabled } = req.body;
  await pool.query("UPDATE traders SET is_active = $1 WHERE id = $2", [enabled, traderId]);
  res.json({ enabled });
});

app.get("/api/traders/:id/cards", async (req, res) => {
  const traderId = parseInt(req.params.id);
  const result = await pool.query("SELECT * FROM cards WHERE trader_id = $1 ORDER BY created_at DESC", [traderId]);
  res.json(result.rows);
});

app.post("/api/traders/cards", async (req, res) => {
  const { traderId, cardNumber, holderName, bankName, minAmount, maxAmount, totalPaymentsLimit, paymentsPerMinute } = req.body;
  const result = await pool.query(
    `INSERT INTO cards (trader_id, card_number, holder_name, bank_name, min_amount, max_amount, total_payments_limit, payments_per_minute)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [traderId, cardNumber, holderName, bankName, minAmount, maxAmount, totalPaymentsLimit, paymentsPerMinute]
  );
  res.status(201).json(result.rows[0]);
});

app.delete("/api/traders/cards/:cardId", async (req, res) => {
  const cardId = parseInt(req.params.cardId);
  await pool.query("UPDATE cards SET is_active = false WHERE id = $1", [cardId]);
  res.json({ success: true });
});

app.get("/api/traders/:id/history", async (req, res) => {
  const traderId = parseInt(req.params.id);
  const result = await pool.query(
    `SELECT o.id, o.order_id, o.amount, o.customer_name, o.profit, o.profit_percent, o.status, o.created_at,
            COALESCE(RIGHT(c.card_number, 4), '0000') AS card_last4,
            COALESCE(c.bank_name, 'Unknown') AS card_bank
     FROM orders o
     LEFT JOIN cards c ON o.card_id = c.id
     WHERE o.trader_id = $1 AND o.status != 'pending'
     ORDER BY o.created_at DESC
     LIMIT 100`,
    [traderId]
  );
  res.json(result.rows);
});

async function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  const token = req.headers["x-admin-token"] as string;
  if (!token) return res.status(401).json({ error: "Admin token required" });
  const result = await pool.query("SELECT id FROM admins WHERE token = $1 AND is_active = true", [token]);
  if (result.rows.length === 0) return res.status(403).json({ error: "Invalid admin token" });
  next();
}

app.post("/api/admin/login", async (req, res) => {
  return res.status(410).json({ error: "Legacy authentication is disabled. Use /api/auth/login." });
  /*
  const { token } = req.body;
  if (!token) return res.status(400).json({ error: "Token required" });
  const result = await pool.query("SELECT id, name FROM admins WHERE token = $1", [token]);
  if (result.rows.length === 0) return res.status(401).json({ error: "Invalid admin token" });
  res.json({ adminName: result.rows[0].name });
  */
});

app.get("/api/admin/stats", requireAdmin, async (_req, res) => {
  const result = await pool.query(`
    SELECT
      (SELECT COUNT(*) FROM traders) AS total_traders,
      (SELECT COUNT(*) FROM traders WHERE is_active = true) AS active_traders,
      COALESCE(SUM(amount) FILTER (WHERE created_at >= CURRENT_DATE), 0) AS today_volume,
      COUNT(*) FILTER (WHERE created_at >= CURRENT_DATE) AS today_orders
    FROM orders
  `);
  res.json(result.rows[0]);
});

app.get("/api/admin/traders", requireAdmin, async (_req, res) => {
  const result = await pool.query(`
    SELECT
      t.id, t.name, t.token, t.is_active, t.profit_percent, t.balance, t.created_at,
      COUNT(o.id) AS order_count,
      COALESCE(SUM(o.amount) FILTER (WHERE o.created_at >= CURRENT_DATE), 0) AS today_volume
    FROM traders t
    LEFT JOIN orders o ON o.trader_id = t.id
    GROUP BY t.id
    ORDER BY t.created_at DESC
  `);
  res.json(result.rows);
});

app.post("/api/admin/traders", requireAdmin, async (req, res) => {
  const { name, profit_percent } = req.body;
  if (!name) return res.status(400).json({ error: "Name required" });
  const token = generateAccessToken("tr_");
  const result = await pool.query(
    "INSERT INTO traders (name, token, profit_percent) VALUES ($1, $2, $3) RETURNING *",
    [name, token, profit_percent ?? 5]
  );
  res.status(201).json(result.rows[0]);
});

app.post("/api/admin/traders/:id/toggle", requireAdmin, async (req, res) => {
  const traderId = parseInt(req.params.id);
  const { is_active } = req.body;
  await pool.query("UPDATE traders SET is_active = $1 WHERE id = $2", [is_active, traderId]);
  res.json({ success: true });
});

app.get("/api/admin/orders", requireAdmin, async (_req, res) => {
  const result = await pool.query(`
    SELECT
      o.id, o.order_id, o.amount, o.customer_name, o.status, o.created_at,
      t.name AS trader_name,
      COALESCE(RIGHT(c.card_number, 4), '0000') AS card_last4,
      COALESCE(c.bank_name, 'Unknown') AS card_bank
    FROM orders o
    JOIN traders t ON o.trader_id = t.id
    LEFT JOIN cards c ON o.card_id = c.id
    WHERE o.status = 'pending'
    ORDER BY o.created_at DESC
  `);
  res.json(result.rows);
});

app.get("/api/health", (_req, res) => res.json({ ok: true }));

const PORT = 3001;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`API server running on port ${PORT}`);
});
