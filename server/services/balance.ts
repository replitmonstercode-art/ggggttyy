import { pool } from "../db";

// Функция для заморозки денег (резервирования)
export async function reserveFunds(traderId: number, amountToReserve: number) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN"); // Начинаем транзакцию

    // Блокируем строку трейдера, чтобы никто другой не мог изменить баланс в эту же секунду
    const traderRes = await client.query(
      "SELECT balance, reserved_balance FROM traders WHERE id = $1 FOR UPDATE",
      [traderId]
    );
    
    if (traderRes.rows.length === 0) {
      throw new Error("Trader not found");
    }

    const balance = parseFloat(traderRes.rows[0].balance);

    // Проверяем, хватает ли свободных денег
    if (balance < amountToReserve) {
      await client.query("ROLLBACK");
      return { success: false, error: "Insufficient funds" };
    }

    // Замораживаем: отнимаем от свободного баланса, добавляем в резерв
    await client.query(
      "UPDATE traders SET balance = balance - $1, reserved_balance = reserved_balance + $1 WHERE id = $2",
      [amountToReserve, traderId]
    );

    await client.query("COMMIT");
    return { success: true };
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

// Функция для отмены заморозки (возврат денег при отмене заявки)
export async function releaseFunds(traderId: number, amountToRelease: number) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    
    await client.query(
      "UPDATE traders SET balance = balance + $1, reserved_balance = reserved_balance - $1 WHERE id = $2",
      [amountToRelease, traderId]
    );

    await client.query("COMMIT");
    return { success: true };
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

// Функция для окончательного списания (когда заявка подтверждена)
export async function commitFunds(traderId: number, amountToCommit: number) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    
    // Просто убираем из резерва (баланс уже был уменьшен при заморозке)
    await client.query(
      "UPDATE traders SET reserved_balance = reserved_balance - $1 WHERE id = $2",
      [amountToCommit, traderId]
    );

    await client.query("COMMIT");
    return { success: true };
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
