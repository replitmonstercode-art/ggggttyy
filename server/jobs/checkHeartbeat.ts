import { pool } from "../db";

export async function checkHeartbeatJob() {
  try {
    const staleDevices = await pool.query(
      `SELECT d.id, d.device_id, d.trader_id 
       FROM devices d
       WHERE d.is_active = true 
         AND d.last_seen_at < NOW() - INTERVAL '3 minutes'`
    );

    for (const device of staleDevices.rows) {
      // Отмечаем устройство как неактивное
      await pool.query(
        `UPDATE devices SET is_active = false WHERE id = $1`,
        [device.id]
      );

      // Проверяем, есть ли у трейдера другие активные устройства
      const otherDevices = await pool.query(
        `SELECT id FROM devices 
         WHERE trader_id = $1 AND is_active = true AND last_seen_at > NOW() - INTERVAL '3 minutes'`,
        [device.trader_id]
      );

      // Если других живых устройств нет — выключаем трафик
      if (otherDevices.rows.length === 0) {
        await pool.query(
          `UPDATE traders SET traffic_enabled = false WHERE id = $1`,
          [device.trader_id]
        );
        console.log(`Устройство ${device.device_id} потеряло связь. Трафик выключен.`);
      }
    }
  } catch (error) {
    console.error("Check heartbeat job error:", error);
  }
}

export function startCheckHeartbeatJob() {
  setInterval(checkHeartbeatJob, 60_000);
}
