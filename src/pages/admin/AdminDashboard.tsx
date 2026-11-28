import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { auth } from "@/lib/auth";
import {
  Users, CreditCard, TrendingUp, AlertTriangle,
  Eye, Lock, Unlock, Edit2, Trash2, Search,
  Download, Calendar, CheckCircle, XCircle, Clock,
  DollarSign, BarChart3, PieChart, Settings,
  Mail, Server, Ban, Activity, Database, Paintbrush,
  FileUp, Percent, Timer, Key, MessageSquare,
  Bookmark, FlaskConical, History, Zap, X, LogOut
} from "lucide-react";

interface Dispute {
  id: number;
  orderId: string;
  amount: number;
  traderName: string;
  customerName: string;
  status: string;
  createdAt: Date;
  timeLeft: number;
}

interface Toast {
  id: number;
  message: string;
}

const demoUsers = [
  { id: 1, name: "Трейдер #1", email: "trader1@example.com", token: "tr_abc123", balance: 125000, commission: 5, isActive: true, totalOrders: 45, totalVolume: 1250000, disputes: 2, notes: "Надёжный трейдер", blockedUntil: null },
  { id: 2, name: "Трейдер #2", email: "trader2@example.com", token: "tr_def456", balance: 87000, commission: 5, isActive: true, totalOrders: 28, totalVolume: 870000, disputes: 1, notes: "", blockedUntil: null },
  { id: 3, name: "Трейдер #3", email: "trader3@example.com", token: "tr_ghi789", balance: 0, commission: 5, isActive: false, totalOrders: 0, totalVolume: 0, disputes: 0, notes: "Нарушал правила", blockedUntil: null },
];

const initialDisputes: Dispute[] = [
  { id: 1, orderId: "P2P-ABC123", amount: 15000, traderName: "Трейдер #1", customerName: "Алексей", status: "pending", createdAt: new Date(2026, 5, 6, 14, 30), timeLeft: 1200 },
  { id: 2, orderId: "P2P-DEF456", amount: 8500, traderName: "Трейдер #2", customerName: "Мария", status: "pending", createdAt: new Date(2026, 5, 6, 13, 15), timeLeft: 900 },
];

const demoIpBlacklist = ["192.168.1.100", "10.0.0.50"];
const demoAdminActions = [
  { id: 1, admin: "Администратор ATLANTIC PAYMENTS", action: "Заблокировал трейдера #2", orderId: null, favor: null, createdAt: new Date(2026, 5, 6, 14, 0) },
  { id: 2, admin: "Администратор ATLANTIC PAYMENTS", action: "Изменил комиссию трейдера #1 на 5%", orderId: null, favor: null, createdAt: new Date(2026, 5, 5, 12, 30) },
];

function playDisputeSound() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();
    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(880, ctx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.3);
    gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + 0.5);
  } catch {}
}

export default function AdminDashboard() {
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<"traders" | "disputes" | "analytics" | "settings" | "logs">("traders");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTrader, setSelectedTrader] = useState<any>(null);
  const [showTraderModal, setShowTraderModal] = useState(false);
  const [testMode, setTestMode] = useState(false);
  const [theme, setTheme] = useState("#0072b1");
  const [ipBlacklist, setIpBlacklist] = useState(demoIpBlacklist);
  const [newIp, setNewIp] = useState("");
  const [massMessage, setMassMessage] = useState("");
  const [quickActionMessage, setQuickActionMessage] = useState("");
  const [tempBlockHours, setTempBlockHours] = useState(24);
  const [disputes, setDisputes] = useState<Dispute[]>(initialDisputes);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastIdRef = useRef(0);

  const logOut = async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "x-session-token": localStorage.getItem("sessionToken") || "" },
    }).catch(() => {});
    auth.logout();
    setLocation("/");
  };

  const showToast = (message: string) => {
    const id = ++toastIdRef.current;
    setToasts(prev => [...prev, { id, message }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 6000);
  };

  const filteredTraders = demoUsers.filter(t =>
    t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.token.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const toggleTraderStatus = (id: number) => alert(`Статус трейдера ${id} изменён`);

  const resolveDispute = async (dispute: Dispute, inFavorOf: "trader" | "client") => {
    const now = new Date();
    const favor = inFavorOf === "trader" ? dispute.traderName : dispute.customerName;
    const msg = `Спор закрыт в пользу ${favor}, сумма: ${dispute.amount.toLocaleString()} ₽, время открытия: ${dispute.createdAt.toLocaleString("ru-RU")}, время закрытия: ${now.toLocaleString("ru-RU")}`;

    const adminName = localStorage.getItem("adminName") || "Admin";
    fetch("/api/admin/log-dispute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        admin_name: adminName,
        order_id: dispute.orderId,
        amount: dispute.amount,
        favor,
        trader_name: dispute.traderName,
      }),
    }).catch(() => {});

    setDisputes(prev => prev.filter(d => d.id !== dispute.id));
    showToast(msg);
    playDisputeSound();
  };

  const exportToCSV = () => alert("Экспорт в CSV выполнен");
  const backupDatabase = () => alert("Бэкап базы данных скачан");
  const importTradersCSV = () => alert("Импорт трейдеров из CSV (выберите файл)");
  const sendMassMessage = () => alert(`Сообщение отправлено всем трейдерам: ${massMessage}`);
  const sendQuickAction = () => alert(`Быстрое действие: ${quickActionMessage}`);
  const addIpToBlacklist = () => { if (newIp) setIpBlacklist([...ipBlacklist, newIp]); setNewIp(""); };
  const removeIpFromBlacklist = (ip: string) => setIpBlacklist(ipBlacklist.filter(i => i !== ip));

  const stats = {
    totalTraders: demoUsers.length,
    activeTraders: demoUsers.filter(u => u.isActive).length,
    totalVolume: demoUsers.reduce((sum, u) => sum + u.totalVolume, 0),
    totalDisputes: disputes.length,
    pendingDisputes: disputes.filter(d => d.status === "pending").length,
    totalCommission: demoUsers.reduce((sum, u) => sum + (u.totalVolume * (u.commission / 100)), 0),
  };

  return (
    <div className="space-y-6 p-6">
      {/* Toast notifications — bottom right */}
      <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-2 max-w-sm">
        {toasts.map(toast => (
          <div
            key={toast.id}
            className="bg-surface border border-line rounded-xl p-4 shadow-2xl shadow-slate-900/5 flex items-start gap-3 animate-in slide-in-from-right duration-300"
          >
            <CheckCircle className="w-5 h-5 text-success flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-success text-xs font-medium mb-0.5">Спор закрыт</p>
              <p className="text-body text-xs leading-relaxed">{toast.message}</p>
            </div>
            <button
              onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
              className="text-muted hover:text-ink transition-colors flex-shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Header */}
      <div className="flex justify-between items-center flex-wrap gap-4">
        <div>
          <p className="text-muted text-sm mt-1">Управление платформой, трейдерами и спорами</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setTestMode(!testMode)} className={`px-3 py-2 rounded-lg text-sm flex items-center gap-2 ${testMode ? "bg-subtle text-warning" : "bg-subtle text-secondary"}`}>
            <FlaskConical className="w-4 h-4" />
            {testMode ? "Тестовый режим" : "Режим"}
          </button>
          <button onClick={backupDatabase} className="px-3 py-2 bg-subtle rounded-lg text-sm flex items-center gap-2 hover:bg-hover">
            <Database className="w-4 h-4" />
            Бэкап
          </button>
          <button onClick={exportToCSV} className="px-3 py-2 bg-brand text-white rounded-lg text-sm flex items-center gap-2">
            <Download className="w-4 h-4" />
            Экспорт
          </button>
          <button onClick={() => void logOut()} className="px-3 py-2 bg-subtle rounded-lg text-sm flex items-center gap-2 hover:bg-hover">
            <LogOut className="w-4 h-4" />
            Выйти
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 2xl:grid-cols-8 gap-3">
        <StatCard title="Трейдеров" value={stats.totalTraders} sub={`Актив: ${stats.activeTraders}`} icon={<Users className="w-5 h-5" />} />
        <StatCard title="Оборот" value={`${(stats.totalVolume / 1000).toFixed(0)}K ₽`} sub={`≈ ${(stats.totalVolume / 88.5).toFixed(0)} USDT`} icon={<TrendingUp className="w-5 h-5" />} />
        <StatCard title="Комиссия" value={`${(stats.totalCommission / 1000).toFixed(0)}K ₽`} sub="Всего" icon={<DollarSign className="w-5 h-5" />} />
        <StatCard title="Споры" value={stats.totalDisputes} sub={`Актив: ${stats.pendingDisputes}`} icon={<AlertTriangle className="w-5 h-5" />} />
        <StatCard title="Загрузка CPU" value="23%" sub="Сервер" icon={<Server className="w-5 h-5" />} />
        <StatCard title="RAM" value="1.2/4 GB" sub="Сервер" icon={<Activity className="w-5 h-5" />} />
        <StatCard title="Топ страна" value="Россия" sub="73% платежей" icon={<PieChart className="w-5 h-5" />} />
        <StatCard title="Сегодня" value={`+12`} sub="новых трейдеров" icon={<Calendar className="w-5 h-5" />} />
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-line flex-wrap">
        {["traders", "disputes", "analytics", "settings", "logs"].map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab as any)} className={`px-4 py-2 text-sm font-medium transition-all capitalize ${activeTab === tab ? "text-brand border-b-2 border-brand" : "text-muted hover:text-body"}`}>
            {tab === "traders" && "Трейдеры"}
            {tab === "disputes" && (
              <span className="flex items-center gap-1.5">
                Споры
                {disputes.length > 0 && (
                  <span className="bg-danger text-white text-[10px] px-1.5 py-0.5 rounded-full font-bold">
                    {disputes.length}
                  </span>
                )}
              </span>
            )}
            {tab === "analytics" && "Аналитика"}
            {tab === "settings" && "Настройки"}
            {tab === "logs" && "Логи"}
          </button>
        ))}
      </div>

      {/* Tab: Traders */}
      {activeTab === "traders" && (
        <div>
          <div className="flex justify-between items-center mb-4 flex-wrap gap-2">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
              <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Поиск..." className="w-full pl-9 pr-4 py-2 bg-subtle border border-line rounded-lg text-ink" />
            </div>
            <div className="flex gap-2">
              <button onClick={importTradersCSV} className="px-3 py-2 bg-subtle rounded-lg text-sm flex items-center gap-2"><FileUp className="w-4 h-4" /> Импорт CSV</button>
            </div>
          </div>
          <div className="space-y-3">
            {filteredTraders.map(trader => (
              <div key={trader.id} className="bg-surface rounded-xl border border-line p-4">
                <div className="flex justify-between items-start flex-wrap gap-3">
                  <div><h3 className="text-ink font-medium">{trader.name}</h3><p className="text-muted text-xs">{trader.email} • {trader.token}</p></div>
                  <div className="flex gap-2">
                    <button onClick={() => toggleTraderStatus(trader.id)} className={`px-2 py-1 text-[10px] rounded ${trader.isActive ? "bg-subtle text-success" : "bg-subtle text-danger"}`}>{trader.isActive ? "Активен" : "Заблокирован"}</button>
                    <button onClick={() => { setSelectedTrader(trader); setShowTraderModal(true); }} className="p-1.5 rounded-lg hover:bg-hover"><Eye className="w-4 h-4 text-muted" /></button>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3 text-xs">
                  <div className="bg-subtle p-2 rounded"><p className="text-muted">Баланс</p><p className="text-ink">{trader.balance.toLocaleString()} ₽</p></div>
                  <div className="bg-subtle p-2 rounded"><p className="text-muted">Комиссия</p><p className="text-ink">{trader.commission}%</p></div>
                  <div className="bg-subtle p-2 rounded"><p className="text-muted">Оборот</p><p className="text-ink">{trader.totalVolume.toLocaleString()} ₽</p></div>
                  <div className="bg-subtle p-2 rounded"><p className="text-muted">Споры</p><p className="text-ink">{trader.disputes}</p></div>
                </div>
                {trader.notes && <p className="text-xs text-muted mt-2">📝 {trader.notes}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Disputes */}
      {activeTab === "disputes" && (
        <div className="space-y-3">
          {disputes.length === 0 ? (
            <div className="text-center py-12 text-muted">
              <CheckCircle className="w-12 h-12 mx-auto mb-3 text-success" />
              <p className="font-medium">Активных споров нет</p>
              <p className="text-sm mt-1">Все споры закрыты</p>
            </div>
          ) : disputes.map(dispute => (
            <div key={dispute.id} className="bg-surface rounded-xl border border-line p-4">
              <div className="flex justify-between items-start flex-wrap gap-3">
                <div>
                  <p className="text-ink font-mono">{dispute.orderId}</p>
                  <p className="text-muted text-xs">{dispute.traderName} vs {dispute.customerName} • {dispute.amount.toLocaleString()} ₽</p>
                  <p className="text-muted text-xs mt-1">Открыт: {dispute.createdAt.toLocaleString("ru-RU")}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => resolveDispute(dispute, "client")}
                    className="px-3 py-1.5 text-xs bg-subtle text-danger rounded-lg hover:bg-hover transition-colors flex items-center gap-1"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    В пользу клиента
                  </button>
                  <button
                    onClick={() => resolveDispute(dispute, "trader")}
                    className="px-3 py-1.5 text-xs bg-subtle text-success rounded-lg hover:bg-hover transition-colors flex items-center gap-1"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    В пользу трейдера
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab: Analytics */}
      {activeTab === "analytics" && (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-surface rounded-xl p-4 border border-line"><h3 className="text-ink font-medium mb-2">📊 Оборот по дням</h3><div className="h-32 flex items-center justify-center text-muted text-sm">[График]</div></div>
          <div className="bg-surface rounded-xl p-4 border border-line"><h3 className="text-ink font-medium mb-2">🥧 Страны плательщиков</h3><div className="h-32 flex items-center justify-center text-muted text-sm">Россия 73% • Таджикистан 12% • Узбекистан 8% • Другие 7%</div></div>
          <div className="bg-surface rounded-xl p-4 border border-line"><h3 className="text-ink font-medium mb-2">📈 Сравнение периодов</h3><div className="h-32 flex items-center justify-center text-muted text-sm">[График сравнения]</div></div>
          <div className="bg-surface rounded-xl p-4 border border-line"><h3 className="text-ink font-medium mb-2">🏆 Топ трейдеров по обороту</h3><ol className="text-sm text-body space-y-1"><li>1. Трейдер #1 — 1 250 000 ₽</li><li>2. Трейдер #2 — 870 000 ₽</li></ol></div>
        </div>
      )}

      {/* Tab: Settings */}
      {activeTab === "settings" && (
        <div className="space-y-4">
          <div className="bg-surface rounded-xl p-4 border border-line"><h3 className="text-ink font-medium mb-2">🎨 White Label</h3><div className="flex items-center gap-3"><input type="color" value={theme} onChange={(e) => setTheme(e.target.value)} className="w-10 h-10 rounded border border-line" /><span className="text-ink">Основной цвет: {theme}</span></div></div>
          <div className="bg-surface rounded-xl p-4 border border-line"><h3 className="text-ink font-medium mb-2">🚫 Чёрный список IP</h3><div className="flex gap-2 mb-2"><input type="text" value={newIp} onChange={(e) => setNewIp(e.target.value)} placeholder="IP адрес" className="flex-1 px-3 py-1 bg-subtle border border-line rounded" /><button onClick={addIpToBlacklist} className="px-3 py-1 bg-brand text-white rounded">Добавить</button></div><div className="space-y-1">{ipBlacklist.map(ip => <div key={ip} className="flex justify-between items-center"><span className="text-body">{ip}</span><button onClick={() => removeIpFromBlacklist(ip)} className="text-danger text-xs">Удалить</button></div>)}</div></div>
          <div className="bg-surface rounded-xl p-4 border border-line"><h3 className="text-ink font-medium mb-2">📧 Массовая рассылка</h3><textarea value={massMessage} onChange={(e) => setMassMessage(e.target.value)} placeholder="Сообщение для всех трейдеров..." className="w-full p-2 bg-subtle border border-line rounded text-ink text-sm" rows={2} /><button onClick={sendMassMessage} className="mt-2 px-4 py-1 bg-brand text-white rounded text-sm">Отправить</button></div>
        </div>
      )}

      {/* Tab: Logs */}
      {activeTab === "logs" && (
        <div className="space-y-2">
          {demoAdminActions.map(log => (
            <div key={log.id} className="bg-surface rounded-lg p-3 border border-line flex justify-between items-center flex-wrap gap-2">
              <div><p className="text-ink text-sm">{log.action}</p><p className="text-muted text-xs">{log.admin}</p></div>
              <p className="text-muted text-xs">{log.createdAt.toLocaleString()}</p>
            </div>
          ))}
        </div>
      )}

      {/* Trader modal */}
      {showTraderModal && selectedTrader && (
        <div className="fixed inset-0 bg-slate-900/25 flex items-center justify-center z-50 p-4" onClick={() => setShowTraderModal(false)}>
          <div className="bg-surface rounded-2xl p-6 w-full max-w-md" onClick={e => e.stopPropagation()}>
            <h2 className="text-xl font-bold text-ink mb-4">{selectedTrader.name}</h2>
            <div className="space-y-3">
              <div className="flex justify-between"><span className="text-muted">Email:</span><span className="text-ink">{selectedTrader.email}</span></div>
              <div className="flex justify-between"><span className="text-muted">Баланс:</span><span className="text-ink">{selectedTrader.balance.toLocaleString()} ₽</span></div>
              <div className="flex justify-between"><span className="text-muted">Комиссия:</span><span className="text-ink">{selectedTrader.commission}%</span></div>
              <div className="flex justify-between"><span className="text-muted">Оборот:</span><span className="text-ink">{selectedTrader.totalVolume.toLocaleString()} ₽</span></div>
              <div className="flex gap-2 mt-4"><button onClick={() => alert(`Изменить комиссию`)} className="flex-1 py-2 bg-subtle rounded text-ink">Изменить комиссию</button><button onClick={() => alert(`Временная блокировка`)} className="flex-1 py-2 bg-subtle text-danger rounded">Блокировка</button></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ title, value, sub, icon }: any) {
  return (
    <div className="bg-surface rounded-xl p-3 border border-line">
      <div className="flex items-center justify-between">
        <p className="text-muted text-xs">{title}</p>
        <div className="text-brand">{icon}</div>
      </div>
      <p className="text-xl font-bold text-ink mt-1">{value}</p>
      <p className="text-muted text-[10px] mt-0.5">{sub}</p>
    </div>
  );
}
