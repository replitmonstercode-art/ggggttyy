import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import crypto from "crypto";
import speakeasy from "speakeasy";
import { createDemoRoles } from "./server/demoRoles";

const UNTRUSTED_SESSION_MS = 24 * 60 * 60 * 1000;
const TRUSTED_SESSION_MS = 30 * 24 * 60 * 60 * 1000;
let demoTrafficEnabled = true;
type DemoDevice = { id: string; name: string; trusted: boolean; lastLogin: string; userAgent: string };
type LoginNotice = { id: string; title: string; message: string; createdAt: string; read: boolean };
type DemoSession = { id: string; expiresAt: number; deviceId: string; accountId: number };
function createDemoSecurity() {
  return {
    twoFactorSecret: "",
    pendingTwoFactorSecret: "",
    loginNotificationsEnabled: true,
    devices: [] as DemoDevice[],
    notifications: [] as LoginNotice[],
  };
}
function createDemoAccount(id: number, login: string, password: string, token: string, role: string) {
  const salt = crypto.randomBytes(16);
  return { id, login, role, salt, passwordHash: crypto.scryptSync(password, salt, 32), tokenHash: crypto.createHash("sha256").update(token).digest(), isActive: true, security: createDemoSecurity() };
}
type DemoAccount = ReturnType<typeof createDemoAccount>;
const demoAccounts: DemoAccount[] = [];
const pendingDemoLogins = new Map<string, { accountId: number; expiresAt: number; attempts: number; device?: { id?: string; name?: string } }>();
const demoSessions = new Map<string, DemoSession>();

function recordDemoLogin(account: DemoAccount, body: any, req: any) {
  const demoSecurity = account.security;
  const deviceId = typeof body?.device?.id === "string" && body.device.id.length <= 100
    ? body.device.id
    : crypto.randomUUID();
  const deviceName = typeof body?.device?.name === "string" && body.device.name.trim()
    ? body.device.name.trim().slice(0, 120)
    : "Неизвестное устройство";
  const now = new Date().toISOString();
  const userAgent = String(req.headers["user-agent"] ?? "").slice(0, 250);
  const existing = demoSecurity.devices.find((device) => device.id === deviceId);
  if (existing) {
    existing.lastLogin = now;
    existing.userAgent = userAgent;
  } else {
    demoSecurity.devices.unshift({ id: deviceId, name: deviceName, trusted: false, lastLogin: now, userAgent });
  }
  if (demoSecurity.loginNotificationsEnabled) {
    demoSecurity.notifications.unshift({
      id: crypto.randomUUID(),
      title: "Вход в аккаунт",
      message: `Выполнен вход: ${deviceName}. IP: ${req.socket?.remoteAddress ?? "локальная сеть"}`,
      createdAt: now,
      read: false,
    });
  }
  return demoSecurity.devices.find((device) => device.id === deviceId)!;
}

function createDemoSession(account: DemoAccount, device: DemoDevice) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = Date.now() + (device.trusted ? TRUSTED_SESSION_MS : UNTRUSTED_SESSION_MS);
  demoSessions.set(token, { id: crypto.randomUUID(), expiresAt, deviceId: device.id, accountId: account.id });
  return { sessionToken: token, role: account.role, sessionExpiresAt: expiresAt };
}

function getActiveDemoSession(token: unknown) {
  if (typeof token !== "string") return null;
  const session = demoSessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    if (session) demoSessions.delete(token);
    return null;
  }
  return session;
}

function sendJson(res: any, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

function demoApi(env: Record<string, string>) {
  for (const prefix of ["DEMO_MERCHANT", "DEMO_OWNER"]) {
    if (!env[`${prefix}_LOGIN`] || (env[`${prefix}_PASSWORD`]?.length ?? 0) < 16 || (env[`${prefix}_TOKEN`]?.length ?? 0) < 32) {
      throw new Error(`Local demo requires ${prefix}_LOGIN, a password of 16+ characters and a token of 32+ characters in .env.local`);
    }
  }
  demoAccounts.push(
    createDemoAccount(1, "trader@demo.com", "Trader2024!", "tr_demo2024", "L1"),
    createDemoAccount(2, "admin@demo.com", "Admin2024!", "adm_demo2024", "L3"),
    createDemoAccount(3, env.DEMO_MERCHANT_LOGIN, env.DEMO_MERCHANT_PASSWORD, env.DEMO_MERCHANT_TOKEN, "M"),
    createDemoAccount(4, env.DEMO_OWNER_LOGIN, env.DEMO_OWNER_PASSWORD, env.DEMO_OWNER_TOKEN, "owner"),
  );
  const revokeAccountSessions = (id: number) => {
    for (const [token, session] of demoSessions) if (session.accountId === id) demoSessions.delete(token);
  };
  const roleApi = createDemoRoles({
    createAdmin: body => {
      if (demoAccounts.some(account => account.login === body.login)) throw new Error("Login exists");
      const id = Math.max(...demoAccounts.map(account => account.id)) + 1;
      demoAccounts.push(createDemoAccount(id, body.login, body.password, body.token, body.role === "full" ? "L3" : "L2"));
      return id;
    },
    setAccountActive: (id, active, kind) => {
      const account = demoAccounts.find(item => item.id === id && (kind === "admin" ? ["L2", "L3"].includes(item.role) : item.role === "L1"));
      if (account) { account.isActive = active; if (!active) revokeAccountSessions(id); }
    },
    deleteAdmin: id => {
      const account = demoAccounts.find(item => item.id === id && ["L2", "L3"].includes(item.role));
      if (account) { account.isActive = false; revokeAccountSessions(id); }
    },
    adminSessions: () => [...demoSessions.values()].filter(session => session.expiresAt > Date.now() && demoAccounts.some(account => account.id === session.accountId && ["L2", "L3"].includes(account.role))).map(session => ({ id: session.id, admin_name: demoAccounts.find(account => account.id === session.accountId)?.login, ip: "127.0.0.1", user_agent: "Local demo", expires_at: new Date(session.expiresAt).toISOString() })),
    revokeAdminSession: id => {
      for (const [token, session] of demoSessions) {
        if (session.id === id && demoAccounts.some(account => account.id === session.accountId && ["L2", "L3"].includes(account.role))) demoSessions.delete(token);
      }
    },
  });
  let failedLogins: number[] = [];
  return {
    name: "demo-api",
    configureServer(server: any) {
      server.middlewares.use((req: any, res: any, next: () => void) => {
        if (!req.url?.startsWith("/api/")) return next();

        const remoteAddress = req.socket?.remoteAddress;
        const isLoopback = remoteAddress === "127.0.0.1" || remoteAddress === "::1" || remoteAddress === "::ffff:127.0.0.1";
        if (!isLoopback) return sendJson(res, 403, { error: "Демонстрационный API доступен только локально" });
        const localHosts = [`127.0.0.1:${req.socket.localPort}`, `localhost:${req.socket.localPort}`];
        if (!localHosts.includes(req.headers.host) || (req.headers.origin && req.headers.origin !== `http://${req.headers.host}`) || req.headers["sec-fetch-site"] === "cross-site") {
          return sendJson(res, 403, { error: "Запрос разрешён только со страницы локального предпросмотра" });
        }
        res.setHeader("Cache-Control", "no-store");

        const respond = (body: any = {}) => {
          const url = req.url.split("?")[0];
          const session = getActiveDemoSession(req.headers["x-session-token"]);
          const account = session && demoAccounts.find((item) => item.id === session.accountId && item.isActive);

          if (!url.startsWith("/api/auth/") && !account) {
            return sendJson(res, 401, { error: "Сессия истекла. Войдите снова." });
          }

          if (url === "/api/auth/login" && req.method === "POST") {
            failedLogins = failedLogins.filter(time => time > Date.now() - 5 * 60 * 1000);
            if (failedLogins.length >= 20) return sendJson(res, 429, { error: "Слишком много попыток. Подождите 5 минут." });
            const loginAccount = demoAccounts.find(item => item.isActive && item.login === body.login);
            const valid = loginAccount && typeof body.password === "string" && typeof body.token === "string" && body.password.length <= 256 && body.token.length <= 256 && crypto.timingSafeEqual(loginAccount.passwordHash, crypto.scryptSync(body.password, loginAccount.salt, 32)) && crypto.timingSafeEqual(loginAccount.tokenHash, crypto.createHash("sha256").update(body.token).digest());

            if (!loginAccount || !valid) { failedLogins.push(Date.now()); return sendJson(res, 401, { error: "Неверный логин, пароль или токен" }); }
            if (!roleApi.hasAccess(loginAccount.role)) return sendJson(res, 503, { error: "Вход временно ограничен владельцем платформы" });
            if (loginAccount.security.twoFactorSecret) {
              const preAuthToken = crypto.randomBytes(24).toString("base64url");
              pendingDemoLogins.set(preAuthToken, { accountId: loginAccount.id, expiresAt: Date.now() + 5 * 60 * 1000, attempts: 0, device: body.device });
              return sendJson(res, 200, { requiresTwoFactor: true, userId: loginAccount.id, preAuthToken });
            }
            return sendJson(res, 200, createDemoSession(loginAccount, recordDemoLogin(loginAccount, body, req)));
          }

          if (url === "/api/auth/verify-2fa" && req.method === "POST") {
            const pending = pendingDemoLogins.get(body.preAuthToken);
            if (!pending || pending.expiresAt <= Date.now() || pending.attempts >= 5 || pending.accountId !== body.userId) {
              pendingDemoLogins.delete(body.preAuthToken);
              return sendJson(res, 401, { error: "Подтверждение входа истекло. Войдите снова." });
            }
            const loginAccount = demoAccounts.find((item) => item.id === pending.accountId && item.isActive);
            if (!loginAccount) return sendJson(res, 401, { error: "Аккаунт недоступен" });
            if (!roleApi.hasAccess(loginAccount.role)) return sendJson(res, 503, { error: "Вход временно ограничен владельцем платформы" });
            const valid = loginAccount.security.twoFactorSecret && speakeasy.totp.verify({
              secret: loginAccount.security.twoFactorSecret,
              encoding: "base32",
              token: String(body.code ?? ""),
              window: 1,
            });
            if (!valid) { pending.attempts++; return sendJson(res, 401, { error: "Неверный или просроченный код" }); }
            pendingDemoLogins.delete(body.preAuthToken);
            return sendJson(res, 200, createDemoSession(loginAccount, recordDemoLogin(loginAccount, { device: pending.device }, req)));
          }

          if (url === "/api/auth/logout" && req.method === "POST") {
            demoSessions.delete(req.headers["x-session-token"]);
            return sendJson(res, 200, { ok: true });
          }
          if (!account) return sendJson(res, 401, { error: "Войдите в аккаунт" });
          if (!roleApi.hasAccess(account.role)) return sendJson(res, 503, { error: "Доступ временно ограничен владельцем платформы" });
          if (url.startsWith("/api/admin/") && !["L2", "L3", "owner"].includes(account.role)) return sendJson(res, 403, { error: "Нет доступа" });
          const roleResponse = roleApi.handle(url, req.method, body, account);
          if (roleResponse) return sendJson(res, roleResponse.status, roleResponse.data);
          if (["/api/balance", "/api/traffic/", "/api/trader/", "/api/orders/", "/api/cards", "/api/devices", "/api/disputes", "/api/withdraw"].some(prefix => url.startsWith(prefix)) && !["L1", "owner"].includes(account.role)) {
            return sendJson(res, 403, { error: "Нет доступа к данным трейдера" });
          }
          const demoSecurity = account.security;
          if (url === "/api/balance") return sendJson(res, 200, roleApi.getTraderBalance(1));
          if (url === "/api/traffic/status") return sendJson(res, 200, { enabled: demoTrafficEnabled });
          if (url === "/api/traffic/toggle" && req.method === "POST") {
            demoTrafficEnabled = Boolean(body.enabled);
            return sendJson(res, 200, { enabled: demoTrafficEnabled });
          }
          if (url === "/api/trader/stats") return sendJson(res, 200, { activeCards: 3, today_profit: 2524, today_count: 4 });
          if (url === "/api/orders/recent") return sendJson(res, 200, [
            { id: 1, orderId: "P2P-10421", amount: 15400, paymentMethod: "Карты РФ", status: "confirmed", createdAt: "2026-09-08T11:20:00Z" },
            { id: 2, orderId: "P2P-10422", amount: 8200, paymentMethod: "СБП", status: "pending", createdAt: "2026-09-08T10:45:00Z" },
          ]);

          if (url === "/api/security/status" && req.method === "GET") {
            return sendJson(res, 200, {
              twoFactorEnabled: Boolean(demoSecurity.twoFactorSecret),
              loginNotificationsEnabled: demoSecurity.loginNotificationsEnabled,
              trustedDevices: demoSecurity.devices.filter((device) => device.trusted).length,
            });
          }
          if (url === "/api/security/2fa/setup" && req.method === "POST") {
            const secret = speakeasy.generateSecret({ name: `Atlantic Payments (${account.login})`, length: 20 });
            demoSecurity.pendingTwoFactorSecret = secret.base32;
            return sendJson(res, 200, { secret: secret.base32, otpauthUrl: secret.otpauth_url });
          }
          if (url === "/api/security/2fa/confirm" && req.method === "POST") {
            const valid = demoSecurity.pendingTwoFactorSecret && speakeasy.totp.verify({
              secret: demoSecurity.pendingTwoFactorSecret,
              encoding: "base32",
              token: String(body.code ?? ""),
              window: 1,
            });
            if (!valid) return sendJson(res, 400, { error: "Неверный код подтверждения" });
            demoSecurity.twoFactorSecret = demoSecurity.pendingTwoFactorSecret;
            demoSecurity.pendingTwoFactorSecret = "";
            return sendJson(res, 200, { enabled: true });
          }
          if (url === "/api/security/2fa/disable" && req.method === "POST") {
            const valid = demoSecurity.twoFactorSecret && speakeasy.totp.verify({
              secret: demoSecurity.twoFactorSecret,
              encoding: "base32",
              token: String(body.code ?? ""),
              window: 1,
            });
            if (!valid) return sendJson(res, 400, { error: "Неверный код подтверждения" });
            demoSecurity.twoFactorSecret = "";
            return sendJson(res, 200, { enabled: false });
          }
          if (url === "/api/security/login-notifications" && req.method === "GET") {
            return sendJson(res, 200, demoSecurity.notifications);
          }
          if (url === "/api/security/login-notifications" && req.method === "POST") {
            demoSecurity.loginNotificationsEnabled = Boolean(body.enabled);
            return sendJson(res, 200, { enabled: demoSecurity.loginNotificationsEnabled });
          }
          if (url === "/api/security/devices" && req.method === "GET") return sendJson(res, 200, demoSecurity.devices);
          const trustMatch = url.match(/^\/api\/security\/devices\/([^/]+)\/trust$/);
          if (trustMatch && req.method === "POST") {
            const device = demoSecurity.devices.find((item) => item.id === trustMatch[1]);
            if (!device) return sendJson(res, 404, { error: "Устройство не найдено" });
            device.trusted = Boolean(body.trusted);
            for (const session of demoSessions.values()) {
              if (session.accountId === account.id && session.deviceId === device.id) session.expiresAt = Date.now() + (device.trusted ? TRUSTED_SESSION_MS : UNTRUSTED_SESSION_MS);
            }
            return sendJson(res, 200, device);
          }
          const deviceMatch = url.match(/^\/api\/security\/devices\/([^/]+)$/);
          if (deviceMatch && req.method === "DELETE") {
            demoSecurity.devices = demoSecurity.devices.filter((item) => item.id !== deviceMatch[1]);
            for (const [token, session] of demoSessions) {
              if (session.accountId === account.id && session.deviceId === deviceMatch[1]) demoSessions.delete(token);
            }
            return sendJson(res, 200, { ok: true });
          }

          return sendJson(res, 404, { error: "Демонстрационный API: маршрут не найден" });
        };

        if (!["POST", "PATCH", "PUT"].includes(req.method)) return respond();
        let rawBody = "";
        let bodySize = 0;
        req.on("data", (chunk: Buffer) => {
          bodySize += chunk.length;
          if (bodySize > 65536) { if (!res.writableEnded) sendJson(res, 413, { error: "Запрос слишком большой" }); return; }
          rawBody += chunk.toString();
        });
        req.on("end", () => {
          if (res.writableEnded) return;
          if (rawBody && !String(req.headers["content-type"] || "").toLowerCase().startsWith("application/json")) return sendJson(res, 415, { error: "Ожидается JSON" });
          try { respond(rawBody ? JSON.parse(rawBody) : {}); }
          catch { sendJson(res, 400, { error: "Некорректный JSON" }); }
        });
      });
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, __dirname, "");
  return {
  plugins: [react(), ...(command === "serve" && mode === "development" && env.ATLANTIC_LOCAL_DEMO === "true" ? [demoApi(env)] : [])],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    allowedHosts: ["localhost"],
    cors: false,
    fs: { deny: ["**/.env*", "**/*.{crt,pem}", "**/.git/**", "**/vite.config.*", "**/server/**"] },
    proxy: {
      "^/api/": {
        target: "http://localhost:3001",
        changeOrigin: true,
      },
    },
  },
  optimizeDeps: {
    include: ["date-fns"],
  },
  };
});
