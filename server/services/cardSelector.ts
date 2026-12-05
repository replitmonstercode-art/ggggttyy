import { pool } from "../db";

export async function selectCard(amount: number) {
  // Ищем карту, которая:
  // 1. Активна
  // 2. Принадлежит трейдеру с включенным трафиком
  // 3. У трейдера достаточно баланса (balance >= amount)
  // 4. Сумма попадает в лимиты карты
  const result = await pool.query(
    `SELECT 
       c.id, 
       c.trader_id, 
       c.card_number, 
       c.bank_name, 
       c.min_amount, 
       c.max_amount,
       t.balance
     FROM cards c
     JOIN traders t ON c.trader_id = t.id
     WHERE c.is_active = true
       AND t.traffic_enabled = true
       AND t.balance >= $1
       AND c.min_amount <= $1
       AND c.max_amount >= $1
     ORDER BY RANDOM()
     LIMIT 1`,
    [amount]
  );

  return result.rows[0] ?? null;
}
