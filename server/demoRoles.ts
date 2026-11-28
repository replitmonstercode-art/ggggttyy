// In-memory data for the explicitly enabled, loopback-only Vite demo.
// This module never touches the database, filesystem, or production API.
import crypto from "node:crypto";
import { isIP } from "node:net";

type Actor = { id: number; login: string; role: string };
type Row = Record<string, any>;
type Hooks = {
  createAdmin: (body: Row) => number;
  setAccountActive: (id: number, active: boolean, kind: "admin" | "trader") => void;
  deleteAdmin: (id: number) => void;
  adminSessions: () => Row[];
  revokeAdminSession: (id: string) => void;
};

export function createDemoRoles(hooks: Hooks) {
  const now = () => new Date().toISOString();
  const traders: Row[] = [
    { id: 1, name: "Demo Trader", login: "trader@demo.com", is_active: true, profit_percent: 10, commission: 10, balance: 126500 / 88.5, today_volume: 23600, total_volume: 23600, order_count: 2, created_at: now() },
  ];
  const admins: Row[] = [{ id: 2, name: "Demo Admin", login: "admin@demo.com", role: "full", is_active: true, created_at: now() }];
  let orders: Row[] = [
    { id: 1, order_id: "P2P-10421", amount: 15400, currency: "RUB", status: "confirmed", trader_id: 1, trader_name: "Demo Trader", merchant_id: 3, created_at: now() },
    { id: 2, order_id: "P2P-10422", amount: 8200, currency: "RUB", status: "pending", trader_id: 1, trader_name: "Demo Trader", merchant_id: 3, created_at: now() },
  ];
  let cards: Row[] = [{ id: 1, card_number: "0000000000001042", bank_name: "Демо-банк", trader_id: 1, trader_name: "Demo Trader", is_active: true }];
  let disputes: Row[] = [{ id: 1, order_id: "P2P-10422", amount: 8200, trader_name: "Demo Trader", customer_name: "Демо-клиент", status: "open", created_at: now() }];
  const keys: Row[] = [];
  const logs: Row[] = [];
  const disputeLogs: Row[] = [];
  const blacklist = new Set<string>();
  const whitelist = new Set<string>();
  let config: Row = { global_commission: 5, min_payment: 100, max_payment: 500000, withdrawal_start: "10:00", withdrawal_end: "00:00", dispute_time: 30, maintenance_mode: false };
  const ok = (data: any, status = 200) => ({ status, data });
  const bad = (error: string, status = 400) => ok({ error }, status);
  const log = (actor: Actor, action: string) => logs.unshift({ id: crypto.randomUUID(), admin_name: actor.login, action, created_at: now(), ip: "127.0.0.1" });
  const viewOrder = (order: Row) => ({ id: String(order.id), orderId: order.order_id, amount: order.amount, currency: order.currency, status: order.status === "confirmed" ? "completed" : order.status === "rejected" ? "failed" : "pending", createdAt: order.created_at });
  const validConfig = (value: Row) => Number.isFinite(value.global_commission) && value.global_commission >= 0 && value.global_commission <= 100 && Number.isFinite(value.min_payment) && value.min_payment > 0 && Number.isFinite(value.max_payment) && value.max_payment >= value.min_payment && Number.isFinite(value.dispute_time) && value.dispute_time > 0 && typeof value.maintenance_mode === "boolean" && [value.withdrawal_start, value.withdrawal_end].every(time => typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time));
  function handle(url: string, method: string, body: Row, actor: Actor) {
    if (url.startsWith("/api/merchant/")) {
      if (!["M", "owner"].includes(actor.role)) return bad("Нет доступа к кабинету мерчанта", 403);
      if (url === "/api/merchant/profile" && method === "GET") return ok({ name: "Atlantic Demo Merchant", balance: 100000, demo: true });
      if (url === "/api/merchant/orders" && method === "GET") return ok(orders.filter(order => order.merchant_id === 3).map(viewOrder));
      if (url === "/api/merchant/orders" && method === "POST") {
        if (!Number.isFinite(body.amount) || body.amount < config.min_payment || body.amount > config.max_payment || !["RUB", "USD", "EUR", "USDT"].includes(body.currency)) return bad("Некорректная сумма или валюта");
        const order = { id: Math.max(0, ...orders.map(row => row.id)) + 1, order_id: "DEMO-" + crypto.randomBytes(5).toString("hex").toUpperCase(), amount: body.amount, currency: body.currency, status: "pending", trader_id: 1, trader_name: "Demo Trader", merchant_id: 3, created_at: now() };
        orders.unshift(order);
        return ok(viewOrder(order), 201);
      }
      if (url === "/api/merchant/api-keys" && method === "GET") return ok(keys);
      if (url === "/api/merchant/api-keys" && method === "POST") {
        if (typeof body.name !== "string" || !body.name.trim() || body.name.length > 100) return bad("Введите имя ключа");
        const key = "mk_demo_" + crypto.randomBytes(24).toString("base64url");
        const row = { id: crypto.randomUUID(), name: body.name.trim(), key, api_key: key, merchant_name: "Atlantic Demo Merchant", createdAt: now() };
        keys.unshift(row);
        return ok(row, 201);
      }
      const keyMatch = url.match(/^\/api\/merchant\/api-keys\/([^/]+)$/);
      if (keyMatch && method === "DELETE") {
        const index = keys.findIndex(row => row.id === keyMatch[1]);
        if (index < 0) return bad("Ключ не найден", 404);
        keys.splice(index, 1);
        return ok({ ok: true });
      }
      return bad("Демо-маршрут мерчанта не найден", 404);
    }
    if (!url.startsWith("/api/owner/")) return null;
    if (actor.role !== "owner") return bad("Доступ разрешён только владельцу", 403);
    const path = url.slice("/api/owner".length);
    if (method === "GET") {
      const volume = orders.filter(row => row.status === "confirmed").reduce((sum, row) => sum + row.amount, 0);
      const data: Record<string, any> = {
        "/stats": { total_traders: traders.length, active_traders: traders.filter(row => row.is_active).length, today_volume: volume, today_orders: orders.length, total_disputes: disputes.length, profit_day: volume * .1, profit_week: volume * .1, profit_month: volume * .1 },
        "/top-traders": traders.map(row => ({ ...row, volume: row.total_volume, disputes: disputes.filter(dispute => dispute.trader_name === row.name).length })),
        "/admins": admins, "/traders": traders, "/orders": orders, "/cards": cards, "/disputes": disputes,
        "/admin-logs": logs, "/dispute-logs": disputeLogs, "/config": config,
        "/ip-blacklist": [...blacklist], "/ip-whitelist": [...whitelist],
        "/admin-sessions": hooks.adminSessions(), "/merchant-api-keys": keys,
        "/server-health": { online: true, demo: true, cpu: 0, ram: 0, disk: 0 },
        "/backup": { format: "atlantic-local-demo", version: 1, exportedAt: now(), config, orders, cards, disputes },
      };
      return Object.prototype.hasOwnProperty.call(data, path) ? ok(data[path]) : bad("Демо-маршрут владельца не найден", 404);
    }
    if (path === "/admins" && method === "POST") {
      if (!["name", "login", "password", "token"].every(key => typeof body[key] === "string" && body[key].trim() && body[key].length <= 256) || body.password.length < 12 || body.token.length < 16 || !["view", "manage", "full"].includes(body.role)) return bad("Заполните данные: пароль от 12 символов, токен от 16 символов");
      if (admins.some(row => row.login === body.login)) return bad("Такой логин уже существует", 409);
      let id: number;
      try { id = hooks.createAdmin(body); } catch { return bad("Такой логин уже существует", 409); }
      const admin = { id, name: body.name, login: body.login, role: body.role, is_active: true, created_at: now() };
      admins.push(admin); log(actor, "Создан администратор " + id);
      return ok(admin, 201);
    }
    const adminMatch = path.match(/^\/admins\/(\d+)(\/toggle)?$/);
    if (adminMatch) {
      const index = admins.findIndex(row => row.id === Number(adminMatch[1]));
      if (index < 0) return bad("Администратор не найден", 404);
      if (method === "DELETE" && !adminMatch[2]) { hooks.deleteAdmin(admins[index].id); admins.splice(index, 1); }
      else if (method === "POST" && adminMatch[2] && typeof body.is_active === "boolean") { hooks.setAccountActive(admins[index].id, body.is_active, "admin"); admins[index].is_active = body.is_active; }
      else return bad("Некорректное действие");
      log(actor, "Изменён администратор " + adminMatch[1]); return ok({ ok: true });
    }
    const sessionMatch = path.match(/^\/admin-sessions\/([^/]+)$/);
    if (sessionMatch && method === "DELETE") { hooks.revokeAdminSession(sessionMatch[1]); return ok({ ok: true }); }
    if (path === "/traders/create" && method === "POST") {
      if (typeof body.name !== "string" || !body.name.trim() || !Number.isFinite(body.profit_percent) || body.profit_percent < 0 || body.profit_percent > 100) return bad("Некорректные данные трейдера");
      const trader = { id: Math.max(0, ...traders.map(row => row.id)) + 1, name: body.name.trim(), token: "tr_demo_" + crypto.randomBytes(24).toString("base64url"), profit_percent: body.profit_percent, commission: body.profit_percent, is_active: true, balance: 0, order_count: 0, total_volume: 0, today_volume: 0, created_at: now() };
      traders.push(trader); log(actor, "Создан демо-трейдер " + trader.id); return ok(trader, 201);
    }
    const traderMatch = path.match(/^\/traders\/(\d+)\/(toggle|commission|balance)$/);
    if (traderMatch && method === "POST") {
      const trader = traders.find(row => row.id === Number(traderMatch[1]));
      if (!trader) return bad("Трейдер не найден", 404);
      if (traderMatch[2] === "toggle" && typeof body.is_active === "boolean") { trader.is_active = body.is_active; if (trader.id === 1) hooks.setAccountActive(1, body.is_active, "trader"); }
      else if (traderMatch[2] === "commission" && Number.isFinite(body.commission) && body.commission >= 0 && body.commission <= 100) { trader.commission = body.commission; trader.profit_percent = body.commission; }
      else if (traderMatch[2] === "balance" && Number.isFinite(body.amount) && body.amount > 0 && ["add", "deduct"].includes(body.mode)) {
        if (body.mode === "deduct" && body.amount > trader.balance) return bad("Недостаточно средств");
        trader.balance += body.mode === "add" ? body.amount : -body.amount;
      } else return bad("Некорректное изменение");
      log(actor, "Изменён трейдер " + trader.id); return ok({ ok: true });
    }
    const orderMatch = path.match(/^\/orders\/(\d+)\/(confirm|reject)$/);
    if (orderMatch && method === "POST") {
      const order = orders.find(row => row.id === Number(orderMatch[1]));
      if (!order) return bad("Ордер не найден", 404);
      if (order.status !== "pending") return bad("Ордер уже обработан", 409);
      order.status = orderMatch[2] === "confirm" ? "confirmed" : "rejected";
      log(actor, "Обработан ордер " + order.order_id); return ok({ ok: true });
    }
    const cardMatch = path.match(/^\/cards\/(\d+)\/disable$/);
    if (cardMatch && method === "POST") { const card = cards.find(row => row.id === Number(cardMatch[1])); if (!card) return bad("Карта не найдена", 404); card.is_active = false; return ok({ ok: true }); }
    const disputeMatch = path.match(/^\/disputes\/(\d+)\/resolve$/);
    if (disputeMatch && method === "POST") {
      const dispute = disputes.find(row => row.id === Number(disputeMatch[1]));
      if (!dispute) return bad("Диспут не найден", 404);
      if (!["trader", "client"].includes(body.favor)) return bad("Укажите сторону спора");
      if (dispute.status !== "open") return bad("Диспут уже закрыт", 409);
      dispute.status = "resolved"; dispute.favor = body.favor;
      disputeLogs.unshift({ ...dispute, admin_name: actor.login, closed_at: now() }); log(actor, "Закрыт диспут " + dispute.id); return ok({ ok: true });
    }
    if (path === "/config" && method === "POST") {
      const next = Object.fromEntries(Object.keys(config).map(key => [key, body[key]]));
      if (!validConfig(next)) return bad("Некорректные настройки");
      config = next; log(actor, "Сохранены настройки платформы"); return ok(config);
    }
    if (/^\/ip-(blacklist|whitelist)(\/remove)?$/.test(path) && method === "POST") {
      if (typeof body.ip !== "string" || !isIP(body.ip)) return bad("Некорректный IP-адрес");
      const set = path.includes("blacklist") ? blacklist : whitelist;
      if (path.endsWith("/remove")) set.delete(body.ip); else set.add(body.ip);
      return ok({ ok: true });
    }
    const keyMatch = path.match(/^\/merchant-api-keys\/([^/]+)\/revoke$/);
    if (keyMatch && method === "POST") { const index = keys.findIndex(row => row.id === keyMatch[1]); if (index < 0) return bad("Ключ не найден", 404); keys.splice(index, 1); return ok({ ok: true }); }
    if (path === "/restore" && method === "POST") {
      if (body.format !== "atlantic-local-demo" || body.version !== 1 || !body.config || !validConfig(body.config)) return bad("Нужна резервная копия локального демо");
      const validRows = (rows: unknown) => Array.isArray(rows) && rows.length <= 1000 && rows.every(row => row && Number.isSafeInteger(row.id) && row.id > 0);
      if (![body.orders, body.cards, body.disputes].every(validRows)) return bad("Некорректные демо-данные");
      if (!body.orders.every((row: Row) => typeof row.order_id === "string" && Number.isFinite(row.amount) && row.amount > 0 && ["pending", "confirmed", "rejected"].includes(row.status) && typeof row.created_at === "string") || !body.cards.every((row: Row) => typeof row.card_number === "string" && typeof row.bank_name === "string" && typeof row.is_active === "boolean") || !body.disputes.every((row: Row) => typeof row.order_id === "string" && Number.isFinite(row.amount) && row.amount > 0 && ["open", "resolved"].includes(row.status))) return bad("Некорректные поля резервной копии");
      config = Object.fromEntries(Object.keys(config).map(key => [key, body.config[key]]));
      orders = structuredClone(body.orders); cards = structuredClone(body.cards); disputes = structuredClone(body.disputes);
      log(actor, "Восстановлены демо-данные (учётные записи и сессии сохранены)"); return ok({ ok: true });
    }
    return bad("Демо-маршрут владельца не найден", 404);
  }
  return { handle, hasAccess: (role: string) => role === "owner" || (!config.maintenance_mode && !blacklist.has("127.0.0.1") && (!whitelist.size || whitelist.has("127.0.0.1"))), getTraderBalance: (id: number) => {
    const trader = traders.find(row => row.id === id);
    const total = trader ? Math.round(trader.balance * 88.5 * 100) / 100 : 0;
    const security = Math.min(total, 88500);
    return { total, security, working: total - security };
  } };
}
