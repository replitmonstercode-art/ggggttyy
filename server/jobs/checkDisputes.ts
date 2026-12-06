import { pool } from "../db";

export async function checkDisputesJob() {
  try {
    const tradersWithManyDisputes = await pool.query(
      `SELECT d.trader_id, COUNT(*) as dispute_count
       FROM disputes d
       JOIN traders t ON d.trader_id = t.id
       WHERE d.status = 'open' AND t.traffic_enabled = true
       GROUP BY d.trader_id
       HAVING COUNT(*) >= 3`
    );

    for (const row of tradersWithManyDisputes.rows) {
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
  setInterval(checkDisputesJob, 60_000);
}
