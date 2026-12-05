const dashboardByRole: Record<string, string> = {
  trader: "/dashboard",
  admin: "/admin/dashboard",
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

    // Очищаем старые данные перед новой сессией
    localStorage.clear(); 

    localStorage.setItem("sessionToken", sessionToken);
    localStorage.setItem("userRole", role);
    localStorage.setItem("sessionExpiresAt", String(sessionExpiresAt || Date.now() + 6 * 60 * 60 * 1000));
    
    window.dispatchEvent(new Event("atlantic-auth-changed"));
    return destination;
  },

  // Получение сессионного токена
  getSessionToken(): string | null {
    return localStorage.getItem("sessionToken");
  },

  // Получение роли пользователя
  getUserRole(): string | null {
    return localStorage.getItem("userRole");
  },

  // Проверка, авторизован ли пользователь
  isLoggedIn(): boolean {
    return !!localStorage.getItem("sessionToken");
  },

  // Проверка конкретной роли
  isTrader(): boolean {
    return localStorage.getItem("userRole") === "trader";
  },

  isAdmin(): boolean {
    return localStorage.getItem("userRole") === "admin";
  },

  isOwner(): boolean {
    return localStorage.getItem("userRole") === "owner";
  },

  isMerchant(): boolean {
    return localStorage.getItem("userRole") === "merchant";
  },

  // Выход (удаление сессии)
  logout() {
    localStorage.clear();
    window.dispatchEvent(new Event("atlantic-auth-changed"));
  },
};
