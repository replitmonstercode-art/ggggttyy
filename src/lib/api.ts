const BASE = "";

function getHeaders(): Record<string, string> {
  const sessionToken = localStorage.getItem("sessionToken");
  return {
    "Content-Type": "application/json",
    ...(sessionToken ? { "x-session-token": sessionToken } : {}),
  };
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: { ...getHeaders(), ...(options?.headers ?? {}) },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error ?? "Request failed");
  }
  return res.json() as Promise<T>;
}

export const api = {
  // Auth
  login: (login: string, password: string, token: string) =>
    request<{ sessionToken: string; role: string; requiresTwoFactor?: boolean; userId?: number; preAuthToken?: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ login, password, token }),
    }),

  // ИСПРАВЛЕНО: Теперь передаем preAuthToken
  verify2FA: (userId: number, code: string, preAuthToken: string) =>
    request<{ sessionToken: string; role: string }>("/api/auth/verify-2fa", {
      method: "POST",
      body: JSON.stringify({ userId, code, preAuthToken }),
    }),

  logout: () =>
    request("/api/auth/logout", { method: "POST" }),

  // Balance
  getBalance: () =>
    request<{ total: number; working: number; security: number; reserved: number }>("/api/balance"),

  // Traffic
  getTrafficStatus: () =>
    request<{ enabled: boolean }>("/api/traffic/status"),

  toggleTraffic: (enabled: boolean) =>
    request("/api/traffic/toggle", {
      method: "POST",
      body: JSON.stringify({ enabled }),
    }),

  // Cards
  getCards: () =>
    request<any[]>("/api/cards"),

  addCard: (card: Record<string, unknown>) =>
    request("/api/cards", {
      method: "POST",
      body: JSON.stringify(card),
    }),

  // Orders
  getRecentOrders: () =>
    request<any[]>("/api/orders/recent"),

  // Disputes
  getDisputes: () =>
    request<any[]>("/api/disputes"),
};
