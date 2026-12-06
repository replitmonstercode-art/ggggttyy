import { pool } from "../db";

export async function checkDisputesJob() {
  try {
    // Находим устройства, на которых 3 и более открытых спора
    const devicesWithManyDisputes = await pool.query(
      `SELECT d.trader_id, COUNT(*) as dispute_count
       FROM disputes d
       JOIN devices dev ON d.device_id = dev.device_id
       WHERE d.status = 'open'
       GROUP BY d.trader_id, d.device_id
       HAVING COUNT(*) >= 3`
    );

    for (const row of devicesWithManyDisputes.rows) {
      // Выключаем трафик трейдеру
      await pool.query(
        `UPDATE traders SET traffic_enabled = false WHERE id = $1`,
        [row.trader_id]
      );
      
      console.log(`У трейдера ${row.trader_id} ${row.dispute_count} спора на устройстве. Трафик выключен.`);
    }
  } catch (error) {
    console.error("Check disputes job error:", error);
  }
}

export function startCheckDisputesJob() {
  setInterval(checkDisputesJob, 60_000);
}
