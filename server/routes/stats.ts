import { Router } from "express";
import { pool } from "../db";

const router = Router();

// Временный middleware (в будущем вынесем в отдельный файл)
const requireAdminOrOwner = (req: any, res: any, next: any) => {
  if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'owner')) {
    return res.status(403).json({ error: "Access denied. Admins or Owner only." });
  }
  next();
};

// GET /api/stats/platform
router.get("/platform", requireAdminOrOwner, async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM traders) AS total_traders,
        (SELECT COUNT(*) FROM traders WHERE traffic_enabled = true) AS active_traders,
        (SELECT COUNT(*) FROM cards WHERE is_active = true) AS active_cards,
        COALESCE(SUM(amount) FILTER (WHERE created_at >= CURRENT_DATE AND status = 'confirmed'), 0) AS today_volume,
        COALESCE(SUM(platform_profit) FILTER (WHERE created_at >= CURRENT_DATE AND status = 'confirmed'), 0) AS today_profit,
        COUNT(*) FILTER (WHERE created_at >= CURRENT_DATE) AS today_orders,
        COUNT(*) FILTER (WHERE status = 'pending') AS pending_orders
      FROM orders
    `);
    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
