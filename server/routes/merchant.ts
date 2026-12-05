import { Router } from "express";
import { pool } from "../db";
import { selectCard } from "../services/cardSelector";
import { reserveFunds } from "../services/balance";
import crypto from "crypto";

const router = Router();

// Простой middleware для проверки API-ключа мерчанта
const requireMerchantApiKey = async (req: any, res: any, next: any) => {
  const apiKey = req.headers["x-api-key"];
  
  if (!apiKey) {
    return res.status(401).json({ error: "API Key required" });
  }

  try {
    // Ищем мерчанта по ключу
    // (В будущем создадим таблицу merchants, а пока проверяем по env)
    const validKey = process.env.MERCHANT_API_KEY || "test_api_key_123";
    
    if (apiKey !== validKey) {
      return res.status(403).json({ error: "Invalid API Key" });
    }
    
    next();
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
};

router.post("/orders", requireMerchantApiKey, async (req, res) => {
  try {
    const { amount, external_id } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ error: "Invalid amount" });
    }

    // 1. Ищем подходящую карту
    const card = await selectCard(amount);
    if (!card) {
      return res.status(503).json({ error: "No available cards for this amount" });
    }

    // 2. Генерируем копейки (от 1 до 99)
    const cents = Math.floor(Math.random() * 99) + 1; 
    const amountWithCents = amount + (cents / 100);

    // 3. Высчитываем, сколько нужно заморозить (пока берем 100% от суммы)
    // В будущем здесь будет: amountWithCents + комиссия площадки
    const amountToReserve = amountWithCents; 

    // 4. Замораживаем деньги
    const reserveResult = await reserveFunds(card.trader_id, amountToReserve);
    if (!reserveResult.success) {
      return res.status(503).json({ error: "Trader has insufficient funds" });
    }

    // 5. Создаем заявку
    const orderId = `ord_${crypto.randomBytes(8).toString("hex")}`;
    await pool.query(
      `INSERT INTO orders (order_id, external_id, trader_id, card_id, amount, amount_with_cents, reserved_amount, status, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', NOW() + INTERVAL '15 minutes')`,
      [orderId, external_id || null, card.trader_id, card.id, amount, amountWithCents, amountToReserve]
    );

    // 6. Отдаем ответ мерчанту
    res.json({
      success: true,
      orderId: orderId,
      cardNumber: card.card_number,
      bankName: card.bank_name,
      amountWithCents: amountWithCents,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString()
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
