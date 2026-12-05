import { Router } from "express";
import { pool } from "../db";
import { telegramNotifier } from "../services/telegramNotifier";

const router = Router();

// Временный middleware для проверки авторизации (в будущем вынесем в отдельный файл)
const requireAuth = async (req: any, res: any, next: any) => {
  const sessionToken = req.headers["x-session-token"];
  if (!sessionToken) return res.status(401).json({ error: "Session required" });
  
  const sessionRes = await pool.query(
    `SELECT user_id FROM user_sessions WHERE token = $1 AND expires_at > NOW()`,
    [sessionToken]
  );
  
  if (sessionRes.rows.length === 0) return res.status(401).json({ error: "Invalid session" });
  
  const userRes = await pool.query(
    `SELECT id, login, role, is_active FROM users WHERE id = $1`,
    [sessionRes.rows[0].user_id]
  );
  
  if (userRes.rows.length === 0) return res.status(401).json({ error: "User not found" });
  if (!userRes.rows[0].is_active) return res.status(403).json({ error: "Account blocked" });
  
  req.user = userRes.rows[0];
  next();
};

// 1. Получить список споров (для трейдера — только свои, для админа/владельца — все)
router.get("/", requireAuth, async (req: any, res) => {
  try {
    let query = `
      SELECT d.id, d.order_id, d.amount, d.status, d.reason, d.resolution, d.created_at, d.expires_at, d.trader_id
      FROM disputes d
    `;
    let params: any[] = [];

    // Если это трейдер, показываем только его споры
    if (req.user.role === "trader") {
      const traderRes = await pool.query("SELECT id FROM traders WHERE user_id = $1", [req.user.id]);
      if (traderRes.rows.length > 0) {
        query += ` WHERE d.trader_id = $1`;
        params.push(traderRes.rows[0].id);
      } else {
        return res.json([]); // У трейдера нет профиля
      }
    }
    // Если админ или владелец, показываем все споры (без WHERE)

    query += ` ORDER BY d.created_at DESC`;
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// 2. Открыть новый спор (вызывается из системы или вручную админом)
router.post("/", requireAuth, async (req: any, res) => {
  try {
    // Открывать спор может только админ, владелец или система (мерчант)
    // Для трейдера этот роут закрыт, он не может сам себе открыть спор
    if (req.user.role !== "admin" && req.user.role !== "owner") {
      return res.status(403).json({ error: "Only admins or owner can open disputes" });
    }

    const { order_id, trader_id, amount, reason } = req.body;
    if (!order_id || !trader_id || !amount) {
      return res.status(400).json({ error: "order_id, trader_id and amount are required" });
    }

    // Создаем спор, ставим таймер на 15 минут (для первого ответа)
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    const result = await pool.query(
      `INSERT INTO disputes (order_id, trader_id, amount, reason, status, expires_at)
       VALUES ($1, $2, $3, $4, 'open', $5) RETURNING *`,
      [order_id, trader_id, amount, reason || "Спор по заявке", expiresAt]
    );

    // Отправляем уведомление владельцу в Telegram
    await telegramNotifier.newDispute(order_id, amount, `Trader ID: ${trader_id}`);

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// 3. Решить спор (в пользу трейдера или клиента)
router.post("/:id/resolve", requireAuth, async (req: any, res) => {
  const client = await pool.connect();
  try {
    const disputeId = parseInt(req.params.id);
    const { inFavorOf } = req.body;

    if (!["trader", "client"].includes(inFavorOf)) {
      return res.status(400).json({ error: "inFavorOf must be 'trader' or 'client'" });
    }

    // Проверка прав: трейдер может только "в пользу клиента", админ/владелец — обе
    if (req.user.role === "trader" && inFavorOf !== "client") {
      return res.status(403).json({ error: "Traders can only resolve in favor of client" });
    }
    if (req.user.role !== "trader" && req.user.role !== "admin" && req.user.role !== "owner") {
      return res.status(403).json({ error: "Access denied" });
    }

    await client.query("BEGIN");

    // Получаем спор с блокировкой
    const disputeRes = await client.query(
      `SELECT id, order_id, trader_id, amount, status FROM disputes WHERE id = $1 FOR UPDATE`,
      [disputeId]
    );

    if (disputeRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Dispute not found" });
    }

    const dispute = disputeRes.rows[0];
    if (dispute.status !== "open") {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Dispute is already resolved" });
    }

    const newStatus = inFavorOf === "trader" ? "resolved_trader" : "resolved_client";
    const resolutionText = `Решение в пользу ${inFavorOf === "trader" ? "трейдера" : "клиента"}. Принял: ${req.user.login} (${req.user.role})`;

    // Обновляем статус спора
    await client.query(
      `UPDATE disputes SET status = $1, resolution = $2, resolved_at = NOW() WHERE id = $3`,
      [newStatus, resolutionText, disputeId]
    );

    // Если решение в пользу клиента — списываем деньги с баланса трейдера
    if (inFavorOf === "client") {
      // Сначала пробуем списать с рабочего баланса
      const traderRes = await client.query(
        `SELECT balance, security_deposit FROM traders WHERE id = $1 FOR UPDATE`,
        [dispute.trader_id]
      );
      
      if (traderRes.rows.length > 0) {
        const trader = traderRes.rows[0];
        let remainingToDeduct = Number(dispute.amount);

        // Списываем с баланса
        if (Number(trader.balance) >= remainingToDeduct) {
          await client.query(
            `UPDATE traders SET balance = balance - $1 WHERE id = $2`,
            [remainingToDeduct, dispute.trader_id]
          );
        } else {
          // Если баланса не хватает, списываем остаток со страхового депозита
          remainingToDeduct -= Number(trader.balance);
          await client.query(
            `UPDATE traders SET balance = 0, security_deposit = GREATEST(0, security_deposit - $1) WHERE id = $2`,
            [remainingToDeduct, dispute.trader_id]
          );
        }
      }
    }

    await client.query("COMMIT");

    // Уведомляем владельца о решении
    await telegramNotifier.sendMessage(
      `Спор ${dispute.order_id} закрыт.\nРешение: ${inFavorOf === "trader" ? "Трейдер" : "Клиент"}\nПринял: ${req.user.login}`
    );

    res.json({ success: true, status: newStatus });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  } finally {
    client.release();
  }
});

export default router;
