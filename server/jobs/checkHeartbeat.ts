import { pool } from "../db";

export async function checkHeartbeatJob() {
  try {
    // Находим устройства, которые не слали пульс больше 3 минут
    const staleDevices = await pool.query(
      `SELECT d.id, d.device_id, d.trader_id 
       FROM devices d
       WHERE d.is_active = true 
         AND d.last_seen_at < NOW() - INTERVAL '3 minutes'`
    );

    for (const device of staleDevices.rows) {
      // Выключаем трафик трейдеру
      await pool.query(
        `UPDATE traders SET traffic_enabled = false WHERE id = $1`,
        [device.trader_id]
      );
      
      // Отмечаем устройство как неактивное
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
  // Запускаем каждую минуту
  setInterval(checkHeartbeatJob, 60_000);
}
