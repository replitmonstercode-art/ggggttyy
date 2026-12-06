import { pool } from "../db";

export async function checkDisputesJob() {
  try {
    // Находим трейдеров, у которых 3 и более открытых споров
    const tradersWithManyDisputes = await pool.query(
      `SELECT trader_id, COUNT(*) as dispute_count
       FROM disputes
       WHERE status = 'open'
       GROUP BY trader_id
       HAVING COUNT(*) >= 3`
    );

    for (const row of tradersWithManyDisputes.rows) {
      // Выключаем трафик
      await pool.query(
        `UPDATE traders SET traffic_enabled = false WHERE id = $1`,
        [row.trader_id]
      );
      
      console.log(`У трейдера ${row.trader_id} ${row.dispute_count} спора. Трафик выключен.`);
    }
  } catch (error) {
    console.error("Check disputes job error:", error);
  }
}

export function startCheckDisputesJob() {
  // Запускаем каждую минуту
  setInterval(checkDisputesJob, 60_000);
}
