const dashboardByRole: Record<string, string> = {
  L1: "/dashboard",
  trader: "/dashboard",
  L2: "/admin/dashboard",
  L3: "/admin/dashboard",
  admin: "/admin/dashboard",
  M: "/merchant/dashboard",
  merchant: "/merchant/dashboard",
  owner: "/owner",
};

export const auth = {
  // Установка сессии после успешного входа
  setSession(sessionToken: string, role: string, sessionExpiresAt?: number) {
    const destination = dashboardByRole[role];
    if (typeof sessionToken !== "string" || !sessionToken || typeof destination !== "string") {
      throw new Error("Сервер вернул некорректные данные входа");
    }

    // При смене аккаунта не оставляем токены от предыдущей роли.
    localStorage.removeItem("adminToken");
    localStorage.removeItem("adminName");
    localStorage.removeItem("merchantToken");
    localStorage.removeItem("ownerToken");
    localStorage.removeItem("traderToken");
    localStorage.removeItem("traderId");
    localStorage.removeItem("traderName");
    localStorage.setItem("sessionToken", sessionToken);
    localStorage.setItem("userRole", role);
    localStorage.setItem("sessionExpiresAt", String(sessionExpiresAt || Date.now() + 24 * 60 * 60 * 1000));
    if (destination === "/admin/dashboard") localStorage.setItem("adminToken", sessionToken);
    if (destination === "/merchant/dashboard") localStorage.setItem("merchantToken", sessionToken);
    if (destination === "/owner") localStorage.setItem("ownerToken", sessionToken);
    window.dispatchEvent(new Event("atlantic-auth-changed"));
    return destination;
  },

  // Получение сессионного токена
  getSessionToken(): string | null {
    return localStorage.getItem("sessionToken");
  },

  // Получение роли пользователя (L1, L2, L3, M)
  getUserRole(): string | null {
    return localStorage.getItem("userRole");
  },

  // Проверка, авторизован ли пользователь
  isLoggedIn(): boolean {
    return !!localStorage.getItem("sessionToken");
  },

  // Проверка конкретной роли
  isTrader(): boolean {
    const role = localStorage.getItem("userRole");
    return role === "L1" || role === "trader";
  },

  isAdmin(): boolean {
    const role = localStorage.getItem("userRole");
    return role === "L2" || role === "L3" || role === "admin";
  },

  isOwner(): boolean {
    return localStorage.getItem("userRole") === "owner";
  },

  isMerchant(): boolean {
    const role = localStorage.getItem("userRole");
    return role === "M" || role === "merchant";
  },

  // Выход (удаление сессии)
  logout() {
    localStorage.removeItem("sessionToken");
    localStorage.removeItem("userRole");
    localStorage.removeItem("sessionExpiresAt");
    // Также удаляем старые токены для очистки
    localStorage.removeItem("traderId");
    localStorage.removeItem("traderName");
    localStorage.removeItem("traderToken");
    localStorage.removeItem("adminName");
    localStorage.removeItem("adminToken");
    localStorage.removeItem("merchantToken");
    localStorage.removeItem("ownerToken");
    window.dispatchEvent(new Event("atlantic-auth-changed"));
  },
};
