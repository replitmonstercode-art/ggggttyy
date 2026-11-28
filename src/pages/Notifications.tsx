import { useEffect, useState } from "react";
import { Bell, CheckCircle, AlertCircle, Info, XCircle, Trash2, Eye } from "lucide-react";
import { SettingsPage } from "@/components/SettingsPage";

interface Notification {
  id: string;
  type: "info" | "success" | "warning" | "error";
  title: string;
  message: string;
  createdAt: Date;
  read: boolean;
  link?: string;
}

const demoNotifications: Notification[] = [
  { id: "1", type: "success", title: "Платёж получен", message: "Поступил платёж 15 000 ₽ на карту Тинькофф ****4832", createdAt: new Date(2026, 5, 6, 14, 35), read: false },
  { id: "2", type: "warning", title: "Новая апелляция", message: "Клиент Алексей Смирнов открыл спор по заказу P2P-ABC123", createdAt: new Date(2026, 5, 6, 14, 30), read: false },
  { id: "3", type: "info", title: "Сообщение от администратора", message: "Плановое обслуживание платформы в воскресенье с 02:00 до 04:00 МСК.", createdAt: new Date(2026, 5, 5, 12, 0), read: true },
  { id: "4", type: "error", title: "Спор проигран", message: "Спор по заказу P2P-DEF456 решён в пользу клиента. Сумма 8 500 ₽ списана с баланса.", createdAt: new Date(2026, 5, 5, 10, 15), read: true },
  { id: "5", type: "success", title: "Новый ордер", message: "Получен новый ордер P2P-GHI789 на сумму 12 000 ₽", createdAt: new Date(2026, 5, 4, 18, 30), read: true },
];

export default function Notifications() {
  const [notifications, setNotifications] = useState<Notification[]>(demoNotifications);
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all");
  const [period, setPeriod] = useState<"today" | "yesterday" | "week" | "allTime">("today");

  useEffect(() => {
    const sessionToken = localStorage.getItem("sessionToken") || "";
    fetch("/api/security/login-notifications", { headers: { "x-session-token": sessionToken } })
      .then((response) => response.ok ? response.json() : [])
      .then((items: Array<{ id: string; title: string; message: string; createdAt: string; read: boolean }>) => {
        const loginItems: Notification[] = items.map((item) => ({ ...item, type: "info", createdAt: new Date(item.createdAt) }));
        setNotifications((current) => [...loginItems, ...current]);
      })
      .catch(() => {});
  }, []);

  const filterByPeriod = (notification: Notification) => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const weekStart = new Date(today);
    weekStart.setDate(weekStart.getDate() - 7);
    switch(period) {
      case "today": return notification.createdAt >= today;
      case "yesterday": return notification.createdAt >= yesterday && notification.createdAt < today;
      case "week": return notification.createdAt >= weekStart;
      case "allTime": return true;
      default: return true;
    }
  };

  const filteredNotifications = notifications
    .filter(n => filter === "all" ? true : filter === "unread" ? !n.read : n.read)
    .filter(n => filterByPeriod(n));

  const markAsRead = (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };

  const markAllAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const deleteNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const getTypeIcon = (type: string) => {
    switch(type) {
      case "success": return <CheckCircle className="w-5 h-5 text-success" />;
      case "warning": return <AlertCircle className="w-5 h-5 text-warning" />;
      case "error": return <XCircle className="w-5 h-5 text-danger" />;
      default: return <Info className="w-5 h-5 text-brand" />;
    }
  };

  const getTypeBg = (type: string) => {
    switch(type) {
      case "success": return "bg-subtle border-line";
      case "warning": return "bg-subtle border-line";
      case "error": return "bg-subtle border-line";
      default: return "bg-subtle border-brand/30";
    }
  };

  const formatDate = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return "Только что";
    if (minutes < 60) return `${minutes} мин назад`;
    if (hours < 24) return `${hours} ч назад`;
    return `${days} д назад`;
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <SettingsPage>
      <div className="flex justify-between items-center flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink font-mono flex items-center gap-2">
            <Bell className="w-6 h-6 text-brand" />
            Уведомления
            {unreadCount > 0 && (
              <span className="bg-danger text-white text-xs px-2 py-0.5 rounded-full">
                {unreadCount} новых
              </span>
            )}
          </h1>
          <p className="text-muted text-sm mt-1">Сообщения от администраторов, новые ордеры, апелляции</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              className="px-4 py-2 bg-subtle text-brand rounded-lg text-sm hover:bg-hover transition-colors"
            >
              Прочитать всё
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-3 justify-between items-center">
        <div className="flex flex-wrap gap-2">
          {[
            { value: "today", label: "Сегодня" },
            { value: "yesterday", label: "Вчера" },
            { value: "week", label: "Неделя" },
            { value: "allTime", label: "За всё время" },
          ].map((p) => (
            <button
              key={p.value}
              onClick={() => setPeriod(p.value as any)}
              className={`px-3 py-1.5 text-sm rounded-lg transition-all ${period === p.value ? "bg-brand text-white" : "bg-subtle text-secondary hover:bg-hover"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { value: "all", label: "Все" },
            { value: "unread", label: "Непрочитанные" },
            { value: "read", label: "Прочитанные" },
          ].map((f) => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value as any)}
              className={`px-3 py-1.5 text-sm rounded-lg transition-all ${filter === f.value ? "bg-subtle text-ink" : "bg-subtle text-secondary hover:bg-hover"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {filteredNotifications.length === 0 ? (
          <div className="text-center py-12">
            <Bell className="w-12 h-12 text-muted mx-auto mb-3" />
            <p className="text-muted">Нет уведомлений за выбранный период</p>
          </div>
        ) : (
          filteredNotifications.map((notification) => (
            <div
              key={notification.id}
              className={`p-4 rounded-xl border transition-all ${getTypeBg(notification.type)} ${!notification.read ? "border-l-4 border-l-[#38bdf8]" : ""}`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 flex-1">
                  {getTypeIcon(notification.type)}
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className={`font-medium ${!notification.read ? "text-ink" : "text-body"}`}>
                        {notification.title}
                      </h3>
                      <span className="text-xs text-muted">{formatDate(notification.createdAt)}</span>
                    </div>
                    <p className="text-sm text-secondary mt-1">{notification.message}</p>
                  </div>
                </div>
                <div className="flex gap-1">
                  {!notification.read && (
                    <button
                      onClick={() => markAsRead(notification.id)}
                      className="p-1.5 rounded-lg hover:bg-hover transition-colors"
                      title="Отметить как прочитанное"
                    >
                      <Eye className="w-4 h-4 text-muted" />
                    </button>
                  )}
                  <button
                    onClick={() => deleteNotification(notification.id)}
                    className="p-1.5 rounded-lg hover:bg-hover transition-colors"
                    title="Удалить"
                  >
                    <Trash2 className="w-4 h-4 text-muted hover:text-danger" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </SettingsPage>
  );
}
