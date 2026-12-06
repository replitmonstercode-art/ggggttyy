import { Router } from "express";
import { pool } from "../db";
import crypto from "crypto";

const router = Router();

const requireMerchantApiKey = async (req: any, res: any, next: any) => {
  const apiKey = req.headers["x-api-key"];
  if (!apiKey) return res.status(401).json({ error: "API Key required" });
  
  const validKey = process.env.MERCHANT_API_KEY || "test_api_key_123";
  if (apiKey !== validKey) return res.status(403).json({ error: "Invalid API Key" });
  
  next();
};

router.post("/orders", requireMerchantApiKey, async (req, res) => {
  let client;
  let inTransaction = false;

  try {
    client = await pool.connect();
    
    const { amount, external_id } = req.body;

    if (!amount || typeof amount !== "number" || amount <= 0) {
      return res.status(400).json({ error: "Invalid amount. Must be a positive number." });
    }

    await client.query("BEGIN");
    inTransaction = true;

    // 1. Проверка на дубль (внутри транзакции)
    if (external_id) {
      const existing = await client.query(
        `SELECT order_id, status, card_id, amount_with_cents, expires_at 
         FROM orders WHERE external_id = $1`,
        [external_id]
      );
      
      if (existing.rows.length > 0) {
        const order = existing.rows[0];
        if (order.status === 'pending') {
          const cardRes = await client.query(`SELECT card_number, bank_name FROM cards WHERE id = $1`, [order.card_id]);
          const card = cardRes.rows[0];
          await client.query("COMMIT");
          inTransaction = false;
          return res.json({
            success: true,
            orderId: order.order_id,
            cardNumber: card?.card_number || null,
            bankName: card?.bank_name || null,
            amountWithCents: parseFloat(order.amount_with_cents),
            expiresAt: order.expires_at,
            message: "Order already exists (idempotent response)"
          });
        }
        await client.query("ROLLBACK");
        inTransaction = false;
        return res.status(409).json({ error: "Order already exists and is closed", orderId: order.order_id });
      }
    }

    // 2. Поиск карты
    const cardRes = await client.query(
      `SELECT 
         c.id, c.trader_id, c.card_number, c.bank_name, c.method, c.currency,
         c.min_amount, c.max_amount, c.daily_limit, c.payments_per_minute,
         c.schedule_enabled, c.schedule_start, c.schedule_end,
         t.is_active AS trader_active, t.traffic_enabled, t.balance, t.reserved_balance
       FROM cards c
       JOIN traders t ON c.trader_id = t.id
       WHERE c.is_active = true
         AND t.is_active = true
         AND t.traffic_enabled = true
         AND (t.balance - t.reserved_balance) >= $1
         AND c.min_amount <= $1
         AND c.max_amount >= $1
         AND (
           c.schedule_enabled = false 
           OR (c.schedule_enabled = true AND CURRENT_TIME BETWEEN c.schedule_start::time AND c.schedule_end::time)
         )
       ORDER BY c.priority DESC, RANDOM()
       LIMIT 1`,
      [amount]
    );

    if (cardRes.rows.length === 0) {
      await client.query("ROLLBACK");
      inTransaction = false;
      return res.status(503).json({ error: "No available cards" });
    }

    const card = cardRes.rows[0];

    // 3. Блокируем трейдера
    const traderRes = await client.query(
      `SELECT balance, reserved_balance FROM traders WHERE id = $1 FOR UPDATE`,
      [card.trader_id]
    );

    if (traderRes.rows.length === 0) {
      await client.query("ROLLBACK");
      inTransaction = false;
      return res.status(503).json({ error: "Trader not found" });
    }

    // 4. Проверка занятости карты
    const activeOrders = await client.query(
      `SELECT id FROM orders WHERE card_id = $1 AND status = 'pending' AND expires_at > NOW()`,
      [card.id]
    );
    if (activeOrders.rows.length > 0) {
      await client.query("ROLLBACK");
      inTransaction = false;
      return res.status(503).json({ error: "Card is currently busy" });
    }

    // 5. Дневной лимит
    const dailyLimitCheck = await client.query(
      `SELECT COALESCE(SUM(amount), 0) as total_today 
       FROM orders WHERE card_id = $1 AND status = 'confirmed' AND created_at >= CURRENT_DATE`,
      [card.id]
    );
    const totalToday = parseFloat(dailyLimitCheck.rows[0].total_today);
    const dailyLimit = card.daily_limit || 500000;
    if (totalToday + amount > dailyLimit) {
      await client.query("ROLLBACK");
      inTransaction = false;
      return res.status(503).json({ error: "Card daily limit exceeded" });
    }

    // 6. Лимит в минуту
    const minuteLimitCheck = await client.query(
      `SELECT COUNT(*) as count_last_minute 
       FROM orders WHERE card_id = $1 AND status = 'confirmed' AND created_at >= NOW() - INTERVAL '1 minute'`,
      [card.id]
    );
    const countLastMinute = parseInt(minuteLimitCheck.rows[0].count_last_minute);
    const minuteLimit = card.payments_per_minute || 5;
    if (countLastMinute >= minuteLimit) {
      await client.query("ROLLBACK");
      inTransaction = false;
      return res.status(503).json({ error: "Card minute limit exceeded" });
    }

    // 7. Ставки
    let traderRate = 11;
    let merchantRate = 15;
    const rateRes = await client.query(
      `SELECT merchant_rate, trader_rate FROM method_rates 
       WHERE method = $1 AND (trader_id = $2 OR trader_id IS NULL)
       ORDER BY trader_id DESC NULLS LAST LIMIT 1`,
      [card.method, card.trader_id]
    );
    if (rateRes.rows.length > 0) {
      merchantRate = parseFloat(rateRes.rows[0].merchant_rate);
      traderRate = parseFloat(rateRes.rows[0].trader_rate);
    }
    const platformMargin = merchantRate - traderRate;

    // 8. Копейки
    const cents = Math.floor(Math.random() * 99) + 1;
    const amountWithCents = Number((amount + (cents / 100)).toFixed(2));

    // 9. Расчет суммы заморозки
    const traderProfit = (amountWithCents * traderRate) / 100;
    const turnover = amountWithCents - traderProfit;
    const ourMargin = (amountWithCents * platformMargin) / 100;
    const amountToReserve = Number((turnover + ourMargin).toFixed(2));

    // 10. Проверка баланса и заморозка
    const freeBalance = parseFloat(traderRes.rows[0].balance) - parseFloat(traderRes.rows[0].reserved_balance);
    if (freeBalance < amountToReserve) {
      await client.query("ROLLBACK");
      inTransaction = false;
      return res.status(503).json({ error: "Trader has insufficient funds" });
    }
    await client.query(
      `UPDATE traders SET balance = balance - $1, reserved_balance = reserved_balance + $1 WHERE id = $2`,
      [amountToReserve, card.trader_id]
    );

    // 11. Создание заявки
    const orderId = `ord_${crypto.randomBytes(12).toString("hex")}`;
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await client.query(
      `INSERT INTO orders (
        order_id, external_id, trader_id, card_id, amount, amount_with_cents, reserved_amount, 
        platform_profit, status, expires_at, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', $9, NOW())`,
      [orderId, external_id || null, card.trader_id, card.id, amount, amountWithCents, amountToReserve, ourMargin, expiresAt]
    );

    await client.query("COMMIT");
    inTransaction = false;

    res.status(201).json({
      success: true,
      orderId: orderId,
      cardNumber: card.card_number,
      bankName: card.bank_name,
      amountWithCents: amountWithCents,
      expiresAt: expiresAt.toISOString()
    });

  } catch (error) {
    if (inTransaction && client) {
      try { await client.query("ROLLBACK"); } catch (e) {}
    }
    console.error("Merchant order creation error:", error);
    res.status(500).json({ error: "Internal server error" });
  } finally {
    if (client) {
      client.release();
    }
  }
});

export default router;
