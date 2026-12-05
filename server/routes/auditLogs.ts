import { Router } from "express";
import { pool } from "../db";

const router = Router();

// Middleware: только админ или владелец могут смотреть логи
const requireAdminOrOwner = (req: any, res: any, next: any) => {
  if (req.user.role !== 'admin' && req.user.role !== 'owner') {
    return res.status(403).json({ error: "Access denied. Admins or Owner only." });
  }
  next();
};

// GET /api/traders/:id/audit-logs
router.get("/:traderId/audit-logs", requireAdminOrOwner, async (req, res) => {
  try {
    const traderId = parseInt(req.params.traderId);
    const result = await pool.query(
      "SELECT * FROM audit_logs WHERE trader_id = $1 ORDER BY created_at DESC LIMIT 100",
      [traderId]
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// Обновленная функция записи лога
// Теперь мы можем передавать, КТО сделал действие (admin_id или owner_id)
export async function writeAuditLog(
  traderId: number | null, 
  action: string, 
  details?: unknown,
  adminId?: number // ID того, кто сделал (для будущего)
) {
  try {
    // В миграции 001 у нас есть только trader_id.
    // Если нужно писать логи действий админов, можно расширить таблицу.
    // Пока пишем то, что есть.
    await pool.query(
      "INSERT INTO audit_logs (trader_id, action, details) VALUES ($1, $2, $3)",
      [traderId, action, details ? JSON.stringify(details) : null]
    );
  } catch (error) {
    console.error("Failed to write audit log:", error);
  }
}

export default router;
