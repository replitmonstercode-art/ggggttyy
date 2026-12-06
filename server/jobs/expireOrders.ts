import { pool } from "../db";

export async function expireOrdersJob() {
  try {
    // Находим просроченные заявки
    const expiredRes = await pool.query(
      `SELECT id, order_id, trader_id, reserved_amount 
       FROM orders 
       WHERE status = 'pending' AND expires_at < NOW()`
    );

    for (const order of expiredRes.rows) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        
        // Меняем статус на expired
        await client.query(
          `UPDATE orders SET status = 'expired', updated_at = NOW() WHERE id = $1`,
          [order.id]
        );

        // Возвращаем замороженные деньги трейдеру напрямую
        if (order.trader_id && order.reserved_amount) {
          await client.query(
            `UPDATE traders 
             SET balance = balance + $1, reserved_balance = reserved_balance - $1 
             WHERE id = $2`,
            [parseFloat(order.reserved_amount), order.trader_id]
          );
        }
        
        await client.query("COMMIT");
        console.log(`Заявка ${order.order_id} отменена (истекло время). Деньги возвращены.`);
      } catch (err) {
        await client.query("ROLLBACK");
        console.error(`Ошибка отмены заявки ${order.order_id}:`, err);
      } finally {
        client.release();
      }
    }
  } catch (error) {
    console.error("Expire orders job error:", error);
  }
}

export function startExpireOrdersJob() {
  setInterval(expireOrdersJob, 60_000);
}
