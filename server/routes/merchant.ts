import { Router } from "express";
import { pool } from "../db";
import { selectCard } from "../services/cardSelector";
import { reserveFunds } from "../services/balance";
import crypto from "crypto";

const router = Router();

router.post("/orders", async (req, res) => {
  try {
    const { amount, external_id } = req.body;
    if (!amount || amount <= 0) return res.status(400).json({ error: "Invalid amount" });

    // 1. Проверка на дубль (если мерчант прислал тот же external_id)
    if (external_id) {
      const existing = await pool.query(
        `SELECT order_id, status FROM orders WHERE external_id = $1`,
        [external_id]
      );
      if (existing.rows.length > 0) {
        return res.json({ 
          orderId: existing.rows[0].order_id, 
          status: existing.rows[0].status,
          message: "Order already exists" 
        });
      }
    }

    // 2. Ищем подходящую карту
    const card = await selectCard(amount);
    if (!card) return res.status(503).json({ error: "No available cards" });

    // 3. Проверяем, что карта не занята другой активной заявкой
    const activeOrders = await pool.query(
      `SELECT id FROM orders WHERE card_id = $1 AND status = 'pending' AND expires_at > NOW()`,
      [card.id]
    );
    if (activeOrders.rows.length > 0) {
      return res.status(503).json({ error: "Card is busy, try again later" });
    }

    // 4. Генерируем копейки
    const cents = Math.floor(Math.random() * 99) + 1; 
    const amountWithCents = amount + (cents / 100);
    const amountToReserve = amountWithCents; 

    // 5. Замораживаем деньги
    const reserveResult = await reserveFunds(card.trader_id, amountToReserve);
    if (!reserveResult.success) {
      return res.status(503).json({ error: "Trader has insufficient funds" });
    }

    // 6. Создаем заявку
    const orderId = `ord_${crypto.randomBytes(8).toString("hex")}`;
    await pool.query(
      `INSERT INTO orders (
        order_id, external_id, trader_id, card_id, amount, amount_with_cents, reserved_amount, status, expires_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', NOW() + INTERVAL '15 minutes')`,
      [orderId, external_id || null, card.trader_id, card.id, amount, amountWithCents, amountToReserve]
    );

    // 7. Отдаем ответ
    res.json({ 
      success: true, 
      orderId: orderId, 
      cardNumber: card.card_number, 
      bankName: card.bank_name, 
      amountWithCents: amountWithCents, 
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString() 
    });

  } catch (error) {
    console.error("Merchant order error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
