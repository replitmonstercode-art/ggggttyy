import { pool } from "../db";

export async function checkHeartbeatJob() {
  try {
    const staleDevices = await pool.query(
      `SELECT d.id, d.device_id, d.trader_id 
       FROM devices d
       JOIN traders t ON d.trader_id = t.id
       WHERE d.is_active = true 
         AND t.traffic_enabled = true
         AND d.last_seen_at < NOW() - INTERVAL '3 minutes'`
    );

    for (const device of staleDevices.rows) {
      await pool.query(
        `UPDATE traders SET traffic_enabled = false WHERE id = $1`,
        [device.trader_id]
      );
      
      await pool.query(
        `UPDATE devices SET is_active = false WHERE id = $1`,
        [device.id]
      );

      console.log(`Устройство ${device.device_id} потеряло связь. Трафик выключен.`);
    }
  } catch (error) {
    console.error("Check heartbeat job error:", error);
  }
}

export function startCheckHeartbeatJob() {
  setInterval(checkHeartbeatJob, 60_000);
}
