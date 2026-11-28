import { useState, useEffect, useCallback } from "react";
import { BrandLogo } from "../components/BrandLogo";
import Login from "@/pages/Login";
import { auth } from "@/lib/auth";
import { useLocation } from "wouter";
import {
  Shield, Users, BarChart2, Settings, Database, Server,
  LogOut, Plus, Trash2, Ban, CheckCircle, Edit2, Download,
  Upload, Globe, Eye, EyeOff, ChevronRight, Activity,
  CreditCard, AlertTriangle, DollarSign, Clock, Key,
  RefreshCw, Search, Filter, TrendingUp, Cpu, HardDrive,
  Lock, Unlock, FileText, X, Check, AlertCircle, Power
} from "lucide-react";

const OWNER_TOKEN_KEY = "ownerToken";

// ─── Helpers ───────────────────────────────────────────────────────────────

function apiFetch(path: string, opts?: RequestInit) {
  const token = localStorage.getItem(OWNER_TOKEN_KEY) || "";
  return fetch(`/api/owner${path}`, {
    ...opts,
    headers: {
      "Content-Type": "application/json",
      "x-session-token": token,
      ...(opts?.headers || {}),
    },
  });
}

// ─── Sub-components ────────────────────────────────────────────────────────

function StatCard({ label, value, icon, color = "blue" }: { label: string; value: string | number; icon: React.ReactNode; color?: string }) {
  return (
    <div className={`bg-surface rounded-xl p-4 border ${color === "red" ? "border-line" : color === "green" ? "border-line" : "border-brand/20"}`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-secondary text-xs">{label}</span>
        {icon}
      </div>
      <p className={`text-2xl font-bold ${color === "red" ? "text-danger" : color === "green" ? "text-success" : "text-brand"}`}>{value}</p>
    </div>
  );
}

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-6">
      <h2 className="text-xl font-bold text-ink font-mono">{title}</h2>
      {subtitle && <p className="text-muted text-sm mt-1">{subtitle}</p>}
    </div>
  );
}

// ─── Tabs ──────────────────────────────────────────────────────────────────

const tabs = [
  { id: "dashboard", label: "Обзор", icon: BarChart2 },
  { id: "admins", label: "Администраторы", icon: Users },
  { id: "traders", label: "Трейдеры", icon: Users },
  { id: "orders", label: "Ордеры", icon: CreditCard },
  { id: "cards", label: "Карты", icon: CreditCard },
  { id: "disputes", label: "Диспуты", icon: AlertTriangle },
  { id: "config", label: "Настройки", icon: Settings },
  { id: "security", label: "Безопасность", icon: Shield },
  { id: "system", label: "Система", icon: Server },
];

// ─── Dashboard Tab ─────────────────────────────────────────────────────────

function DashboardTab() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [topTraders, setTopTraders] = useState<any[]>([]);

  useEffect(() => {
    apiFetch("/stats").then(r => r.json()).then(d => { setStats(d); setLoading(false); }).catch(() => setLoading(false));
    apiFetch("/top-traders").then(r => r.json()).then(d => setTopTraders(Array.isArray(d) ? d : [])).catch(() => {});
  }, []);

  const exportTopTraders = () => {
    const csv = ["Имя,Оборот,Диспуты,Комиссия", ...topTraders.map(t => `${t.name},${t.volume},${t.disputes},${t.commission}%`)].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "top_traders.csv"; a.click();
  };

  const s = stats || {};
  return (
    <div>
      <SectionHeader title="Обзор платформы" subtitle="Статистика в реальном времени" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Трейдеров" value={loading ? "..." : s.total_traders ?? 0} icon={<Users className="w-4 h-4 text-brand" />} />
        <StatCard label="Оборот сегодня" value={loading ? "..." : `${Number(s.today_volume ?? 0).toLocaleString()} ₽`} icon={<TrendingUp className="w-4 h-4 text-success" />} color="green" />
        <StatCard label="Ордеров сегодня" value={loading ? "..." : s.today_orders ?? 0} icon={<CreditCard className="w-4 h-4 text-brand" />} />
        <StatCard label="Диспутов" value={loading ? "..." : s.total_disputes ?? 0} icon={<AlertTriangle className="w-4 h-4 text-danger" />} color="red" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Прибыль (день)" value={loading ? "..." : `${Number(s.profit_day ?? 0).toLocaleString()} ₽`} icon={<DollarSign className="w-4 h-4 text-brand" />} />
        <StatCard label="Прибыль (неделя)" value={loading ? "..." : `${Number(s.profit_week ?? 0).toLocaleString()} ₽`} icon={<DollarSign className="w-4 h-4 text-brand" />} />
        <StatCard label="Прибыль (месяц)" value={loading ? "..." : `${Number(s.profit_month ?? 0).toLocaleString()} ₽`} icon={<DollarSign className="w-4 h-4 text-brand" />} />
        <StatCard label="Активных трейдеров" value={loading ? "..." : s.active_traders ?? 0} icon={<Activity className="w-4 h-4 text-success" />} color="green" />
      </div>

      {/* Топ трейдеров */}
      <div className="bg-surface rounded-xl border border-brand/20 overflow-x-auto">
        <div className="p-4 flex justify-between items-center border-b border-line">
          <h3 className="font-bold text-ink">Топ трейдеров по обороту</h3>
          <button onClick={exportTopTraders} className="flex items-center gap-1 px-3 py-1.5 text-xs bg-subtle text-brand rounded-lg hover:bg-hover">
            <Download className="w-3 h-3" /> Экспорт CSV
          </button>
        </div>
        <table className="w-full">
          <thead className="bg-subtle">
            <tr className="text-xs text-secondary text-left">
              <th className="p-3">#</th><th className="p-3">Имя</th><th className="p-3">Оборот</th><th className="p-3">Диспуты</th><th className="p-3">Комиссия</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {topTraders.length === 0 ? (
              <tr><td colSpan={5} className="p-6 text-center text-muted">Нет данных</td></tr>
            ) : topTraders.slice(0, 10).map((t, i) => (
              <tr key={t.id} className="hover:bg-hover">
                <td className="p-3 text-brand font-bold">#{i+1}</td>
                <td className="p-3 text-ink">{t.name}</td>
                <td className="p-3 text-success">{Number(t.volume ?? 0).toLocaleString()} ₽</td>
                <td className="p-3 text-danger">{t.disputes ?? 0}</td>
                <td className="p-3 text-body">{t.commission}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Admins Tab ────────────────────────────────────────────────────────────

function AdminsTab() {
  const [admins, setAdmins] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ login: "", name: "", role: "view", password: "", token: "" });
  const [logs, setLogs] = useState<any[]>([]);
  const [showLogs, setShowLogs] = useState(false);
  const [createdAdmin, setCreatedAdmin] = useState<any>(null);
  const [showDisputeLogs, setShowDisputeLogs] = useState(false);
  const [disputeLogs, setDisputeLogs] = useState<any[]>([]);

  const generateToken = () => "adm_" + crypto.randomUUID().replace(/-/g, "");

  const load = () => {
    apiFetch("/admins").then(r => r.json()).then(d => { setAdmins(Array.isArray(d) ? d : []); setLoading(false); }).catch(() => setLoading(false));
  };

  const loadLogs = () => {
    apiFetch("/admin-logs").then(r => r.json()).then(d => setLogs(Array.isArray(d) ? d : [])).catch(() => {});
    setShowLogs(true);
  };

  const loadDisputeLogs = () => {
    apiFetch("/dispute-logs").then(r => r.json()).then(d => setDisputeLogs(Array.isArray(d) ? d : [])).catch(() => {});
  };

  const exportLogs = () => {
    const csv = ["Администратор,Действие,ID ордера,В пользу,Изменение комиссии,IP,Время",
      ...logs.map(l => `${l.admin_name || l.action_by},${l.action},${l.order_id || ""},${l.favor || ""},${l.commission_change || ""},${l.ip || ""},${l.created_at}`)
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "admin_logs.csv"; a.click();
  };

  useEffect(() => { load(); }, []);

  const createAdmin = async () => {
    if (!form.name || !form.login || !form.password) return alert("Заполните все поля");
    const token = form.token || generateToken();
    const payload = { ...form, token };
    const res = await apiFetch("/admins", { method: "POST", body: JSON.stringify(payload) });
    const data = await res.json();
    if (!res.ok) return alert(data.error || "Не удалось создать администратора");
    setCreatedAdmin({ ...data, login: form.login, password: form.password, token });
    setShowCreate(false);
    setForm({ login: "", name: "", role: "view", password: "", token: "" });
    load();
  };

  const toggleAdmin = async (id: number, is_active: boolean) => {
    await apiFetch(`/admins/${id}/toggle`, { method: "POST", body: JSON.stringify({ is_active: !is_active }) });
    load();
  };

  const deleteAdmin = async (id: number) => {
    if (!confirm("Удалить администратора?")) return;
    await apiFetch(`/admins/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div>
      <SectionHeader title="Администраторы" subtitle="Управление аккаунтами администраторов" />

      <div className="flex flex-wrap gap-3 mb-6">
        <button onClick={() => setShowCreate(true)} className="flex items-center gap-2 px-4 py-2 bg-brand text-white rounded-lg font-bold text-sm">
          <Plus className="w-4 h-4" /> Создать администратора
        </button>
        <button onClick={loadLogs} className="flex items-center gap-2 px-4 py-2 bg-subtle text-ink rounded-lg text-sm">
          <FileText className="w-4 h-4" /> Логи действий
        </button>
        <button onClick={() => { setShowDisputeLogs(v => !v); if (!showDisputeLogs) loadDisputeLogs(); }} className="flex items-center gap-2 px-4 py-2 bg-subtle text-brand border border-brand/30 rounded-lg text-sm">
          <AlertTriangle className="w-4 h-4" /> Мониторинг споров
        </button>
      </div>

      {createdAdmin && (
        <div className="bg-subtle border border-line rounded-xl p-5 mb-6">
          <div className="flex justify-between items-start mb-3">
            <h3 className="font-bold text-success">✅ Администратор создан</h3>
            <button onClick={() => setCreatedAdmin(null)} className="text-secondary hover:text-ink"><X className="w-4 h-4" /></button>
          </div>
          <div className="space-y-2 text-sm font-mono">
            <div className="flex justify-between"><span className="text-secondary">Логин (email):</span><span className="text-ink">{createdAdmin.login}</span></div>
            <div className="flex justify-between"><span className="text-secondary">Пароль:</span><span className="text-ink">{createdAdmin.password}</span></div>
            <div className="flex justify-between"><span className="text-secondary">Токен:</span><span className="text-brand text-xs break-all">{createdAdmin.token}</span></div>
          </div>
          <p className="text-warning text-xs mt-3">⚠️ Сохраните эти данные — пароль не отображается повторно</p>
        </div>
      )}

      {showCreate && (
        <div className="bg-surface rounded-xl border border-brand/20 p-5 mb-6">
          <h3 className="font-bold text-ink mb-4">Создать администратора</h3>
          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="block text-xs text-secondary mb-1">Логин (email)</label>
              <input type="email" value={form.login} onChange={e => setForm({...form, login: e.target.value})} placeholder="admin@example.com" className="w-full px-4 py-2 bg-subtle border border-line rounded-lg text-ink" />
            </div>
            <div>
              <label className="block text-xs text-secondary mb-1">Отображаемое имя</label>
              <input value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="Имя администратора" className="w-full px-4 py-2 bg-subtle border border-line rounded-lg text-ink" />
            </div>
            <div>
              <label className="block text-xs text-secondary mb-1">Пароль</label>
              <input type="text" value={form.password} onChange={e => setForm({...form, password: e.target.value})} placeholder="Придумайте пароль" className="w-full px-4 py-2 bg-subtle border border-line rounded-lg text-ink font-mono" />
            </div>
            <div>
              <label className="block text-xs text-secondary mb-1">Токен (оставьте пустым для автогенерации)</label>
              <div className="flex gap-2">
                <input value={form.token} onChange={e => setForm({...form, token: e.target.value})} placeholder="adm_..." className="flex-1 px-4 py-2 bg-subtle border border-line rounded-lg text-ink font-mono text-sm" />
                <button type="button" onClick={() => setForm({...form, token: generateToken()})} className="px-3 py-2 bg-subtle text-body rounded-lg text-xs hover:bg-slate-200">Генерировать</button>
              </div>
            </div>
            <div>
              <label className="block text-xs text-secondary mb-1">Роль</label>
              <select value={form.role} onChange={e => setForm({...form, role: e.target.value})} className="w-full px-4 py-2 bg-subtle border border-line rounded-lg text-ink">
                <option value="view">Только просмотр</option>
                <option value="manage">Управление трейдерами</option>
                <option value="full">Полный доступ</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button onClick={createAdmin} className="flex-1 py-2 bg-brand text-white rounded-lg font-bold">Создать</button>
              <button onClick={() => setShowCreate(false)} className="flex-1 py-2 bg-subtle text-ink rounded-lg">Отмена</button>
            </div>
          </div>
        </div>
      )}

      {showDisputeLogs && (
        <div className="bg-surface rounded-xl border border-brand/30 mb-6 overflow-x-auto">
          <div className="p-4 flex justify-between items-center border-b border-line">
            <h3 className="font-bold text-ink flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-brand" />
              Мониторинг разрешений споров
            </h3>
            <button onClick={() => setShowDisputeLogs(false)} className="p-1 text-secondary hover:text-ink"><X className="w-4 h-4" /></button>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {disputeLogs.length === 0 ? (
              <p className="p-6 text-center text-muted">Нет записей о разрешении споров</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-subtle sticky top-0">
                  <tr className="text-xs text-secondary text-left">
                    <th className="p-3">Администратор</th>
                    <th className="p-3">Ордер</th>
                    <th className="p-3">Сумма</th>
                    <th className="p-3">В пользу</th>
                    <th className="p-3">Трейдер</th>
                    <th className="p-3">Дата/Время</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {disputeLogs.map((log, i) => (
                    <tr key={i} className="hover:bg-hover">
                      <td className="p-3 text-brand font-medium">{log.admin_name}</td>
                      <td className="p-3 font-mono text-xs text-brand">{log.order_id || "—"}</td>
                      <td className="p-3 text-ink">{log.amount ? `${Number(log.amount).toLocaleString()} ₽` : "—"}</td>
                      <td className="p-3 text-success">{log.favor || "—"}</td>
                      <td className="p-3 text-body">{log.trader_name || "—"}</td>
                      <td className="p-3 text-muted text-xs whitespace-nowrap">{new Date(log.created_at).toLocaleString("ru-RU")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {showLogs && (
        <div className="bg-surface rounded-xl border border-line mb-6 overflow-x-auto">
          <div className="p-4 flex justify-between items-center border-b border-line">
            <h3 className="font-bold text-ink">Логи действий администраторов</h3>
            <div className="flex gap-2">
              <button onClick={exportLogs} className="flex items-center gap-1 px-3 py-1.5 text-xs bg-subtle text-brand rounded-lg"><Download className="w-3 h-3" /> CSV</button>
              <button onClick={() => setShowLogs(false)} className="p-1 text-secondary hover:text-ink"><X className="w-4 h-4" /></button>
            </div>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {logs.length === 0 ? <p className="p-6 text-center text-muted">Нет логов</p> : logs.map((log, i) => (
              <div key={i} className="p-3 border-b border-line text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <span className="text-brand font-medium">{log.admin_name || log.action_by || "Система"}</span>
                    <span className="text-secondary"> — {log.action}</span>
                    {log.order_id && <span className="text-brand ml-1">#{log.order_id}</span>}
                    {log.favor && <span className="text-success ml-1">(в пользу: {log.favor})</span>}
                    {log.commission_change && <span className="text-warning ml-1">(комиссия: {log.commission_change})</span>}
                  </div>
                  <span className="text-muted text-xs whitespace-nowrap">{log.ip ? `${log.ip} • ` : ""}{new Date(log.created_at).toLocaleString("ru-RU")}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-surface rounded-xl border border-brand/20 overflow-x-auto">
        <table className="w-full">
          <thead className="bg-subtle">
            <tr className="text-xs text-secondary text-left">
              <th className="p-3">Имя</th><th className="p-3">Роль</th><th className="p-3">Токен</th><th className="p-3">Статус</th><th className="p-3">Действия</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {loading ? (
              <tr><td colSpan={5} className="p-6 text-center text-muted">Загрузка...</td></tr>
            ) : admins.length === 0 ? (
              <tr><td colSpan={5} className="p-6 text-center text-muted">Нет администраторов</td></tr>
            ) : admins.map(admin => (
              <tr key={admin.id} className="hover:bg-hover">
                <td className="p-3 text-ink font-medium">{admin.name}</td>
                <td className="p-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${admin.role === "full" ? "bg-subtle text-brand" : admin.role === "manage" ? "bg-subtle text-brand" : "bg-slate-200 text-secondary"}`}>
                    {admin.role === "full" ? "Полный доступ" : admin.role === "manage" ? "Управление" : "Просмотр"}
                  </span>
                </td>
                <td className="p-3 font-mono text-xs text-secondary">{admin.token?.slice(0, 12)}...</td>
                <td className="p-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${admin.is_active ? "bg-subtle text-success" : "bg-subtle text-danger"}`}>
                    {admin.is_active ? "Активен" : "Заблокирован"}
                  </span>
                </td>
                <td className="p-3">
                  <div className="flex items-center gap-2">
                    <button onClick={() => toggleAdmin(admin.id, admin.is_active)} className="p-1.5 rounded-lg hover:bg-hover text-secondary">
                      {admin.is_active ? <Ban className="w-3.5 h-3.5" /> : <CheckCircle className="w-3.5 h-3.5" />}
                    </button>
                    <button onClick={() => deleteAdmin(admin.id)} className="p-1.5 rounded-lg hover:bg-hover text-secondary hover:text-danger">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Traders Tab ───────────────────────────────────────────────────────────

function TradersTab() {
  const [traders, setTraders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [editId, setEditId] = useState<number | null>(null);
  const [editCommission, setEditCommission] = useState("");
  const [balanceModal, setBalanceModal] = useState<{id: number; name: string; mode: "add"|"deduct"} | null>(null);
  const [balanceAmount, setBalanceAmount] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createCommission, setCreateCommission] = useState("5");
  const [creating, setCreating] = useState(false);
  const [createdTrader, setCreatedTrader] = useState<any>(null);

  const load = () => {
    apiFetch("/traders").then(r => r.json()).then(d => { setTraders(Array.isArray(d) ? d : []); setLoading(false); }).catch(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const toggle = async (id: number, is_active: boolean) => {
    await apiFetch(`/traders/${id}/toggle`, { method: "POST", body: JSON.stringify({ is_active: !is_active }) });
    load();
  };

  const saveCommission = async (id: number) => {
    await apiFetch(`/traders/${id}/commission`, { method: "POST", body: JSON.stringify({ commission: parseFloat(editCommission) }) });
    setEditId(null); load();
  };

  const adjustBalance = async () => {
    if (!balanceModal) return;
    await apiFetch(`/traders/${balanceModal.id}/balance`, {
      method: "POST",
      body: JSON.stringify({ amount: parseFloat(balanceAmount), mode: balanceModal.mode })
    });
    setBalanceModal(null); setBalanceAmount(""); load();
  };

  const createTrader = async () => {
    if (!createName.trim()) return;
    setCreating(true);
    try {
      const r = await apiFetch("/traders/create", {
        method: "POST",
        body: JSON.stringify({ name: createName, profit_percent: parseFloat(createCommission) || 5 }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Ошибка создания");
      setCreatedTrader(data);
      setCreateName("");
      setCreateCommission("5");
      load();
    } catch (e: any) {
      alert(e.message);
    } finally {
      setCreating(false);
    }
  };

  const filtered = traders.filter(t => !search || t.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <SectionHeader title="Трейдеры" subtitle="Управление трейдерами платформы" />

      {/* Create Trader button */}
      <div className="flex gap-3 mb-4">
        <button
          onClick={() => { setShowCreateForm(v => !v); setCreatedTrader(null); }}
          className="flex items-center gap-2 px-4 py-2 bg-brand text-white rounded-lg font-bold text-sm"
        >
          <Plus className="w-4 h-4" />
          Создать трейдера
        </button>
      </div>

      {/* Create Trader Form */}
      {showCreateForm && (
        <div className="bg-surface border border-brand/30 rounded-xl p-5 mb-6">
          <h3 className="text-ink font-bold mb-4 flex items-center gap-2">
            <Users className="w-4 h-4 text-brand" />
            Новый трейдер
          </h3>
          {createdTrader ? (
            <div className="space-y-3">
              <p className="text-success text-sm font-semibold">✓ Трейдер создан. Сохраните учётные данные:</p>
              <div className="bg-subtle rounded-lg p-4 space-y-2 font-mono text-sm">
                <div className="flex justify-between"><span className="text-muted">Имя:</span><span className="text-ink">{createdTrader.name}</span></div>
                <div className="flex justify-between"><span className="text-muted">Логин:</span><span className="text-brand">{createdTrader.login}</span></div>
                <div className="flex justify-between"><span className="text-muted">Токен:</span><span className="text-brand break-all">{createdTrader.token}</span></div>
                <div className="flex justify-between"><span className="text-muted">Комиссия:</span><span className="text-ink">{createdTrader.profit_percent}%</span></div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    const text = `Логин: ${createdTrader.login}\nТокен: ${createdTrader.token}`;
                    navigator.clipboard.writeText(text);
                  }}
                  className="flex-1 py-2 bg-subtle text-brand rounded-lg text-sm"
                >
                  Скопировать данные
                </button>
                <button onClick={() => { setCreatedTrader(null); setShowCreateForm(false); }} className="flex-1 py-2 bg-subtle text-ink rounded-lg text-sm">Закрыть</button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-secondary text-xs mb-1">Имя / Никнейм</label>
                <input
                  value={createName}
                  onChange={e => setCreateName(e.target.value)}
                  placeholder="Например: Трейдер Иван"
                  className="w-full px-3 py-2 bg-subtle border border-line rounded-lg text-ink text-sm"
                />
              </div>
              <div>
                <label className="block text-secondary text-xs mb-1">Комиссия (%)</label>
                <input
                  type="number"
                  value={createCommission}
                  onChange={e => setCreateCommission(e.target.value)}
                  min="0" max="100" step="0.5"
                  className="w-full px-3 py-2 bg-subtle border border-line rounded-lg text-ink text-sm"
                />
              </div>
              <p className="text-muted text-xs">Логин, пароль и токен будут сгенерированы автоматически.</p>
              <div className="flex gap-2">
                <button
                  onClick={createTrader}
                  disabled={creating || !createName.trim()}
                  className="flex-1 py-2 bg-brand text-white rounded-lg font-bold text-sm disabled:opacity-50"
                >
                  {creating ? "Создание..." : "Создать"}
                </button>
                <button onClick={() => setShowCreateForm(false)} className="flex-1 py-2 bg-subtle text-ink rounded-lg text-sm">Отмена</button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Поиск трейдера..." className="w-full pl-9 pr-4 py-2 bg-subtle border border-line rounded-lg text-ink text-sm" />
        </div>
      </div>

      <div className="bg-surface rounded-xl border border-brand/20 overflow-x-auto">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-subtle">
              <tr className="text-xs text-secondary text-left">
                <th className="p-3">Имя</th><th className="p-3">Баланс</th><th className="p-3">Комиссия</th><th className="p-3">Статус</th><th className="p-3">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr><td colSpan={5} className="p-6 text-center text-muted">Загрузка...</td></tr>
              ) : filtered.map(t => (
                <tr key={t.id} className="hover:bg-hover">
                  <td className="p-3 text-ink font-medium">{t.name}</td>
                  <td className="p-3 text-brand">{Number(t.balance ?? 0).toFixed(2)} USDT</td>
                  <td className="p-3">
                    {editId === t.id ? (
                      <div className="flex items-center gap-1">
                        <input type="number" value={editCommission} onChange={e => setEditCommission(e.target.value)} className="w-16 px-2 py-1 bg-subtle border border-line rounded text-ink text-sm" />
                        <span className="text-secondary text-xs">%</span>
                        <button onClick={() => saveCommission(t.id)} className="p-1 text-success"><Check className="w-3 h-3" /></button>
                        <button onClick={() => setEditId(null)} className="p-1 text-danger"><X className="w-3 h-3" /></button>
                      </div>
                    ) : (
                      <span className="cursor-pointer hover:text-brand text-body" onClick={() => { setEditId(t.id); setEditCommission(String(t.profit_percent ?? 5)); }}>
                        {t.profit_percent ?? 5}%
                      </span>
                    )}
                  </td>
                  <td className="p-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${t.is_active ? "bg-subtle text-success" : "bg-subtle text-danger"}`}>
                      {t.is_active ? "Активен" : "Заблокирован"}
                    </span>
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-1">
                      <button onClick={() => toggle(t.id, t.is_active)} className={`p-1.5 rounded-lg text-xs ${t.is_active ? "bg-subtle text-danger" : "bg-subtle text-success"}`}>
                        {t.is_active ? <Ban className="w-3.5 h-3.5" /> : <CheckCircle className="w-3.5 h-3.5" />}
                      </button>
                      <button onClick={() => { setBalanceModal({id: t.id, name: t.name, mode:"add"}); }} className="p-1.5 rounded-lg bg-subtle text-success text-xs">
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => { setBalanceModal({id: t.id, name: t.name, mode:"deduct"}); }} className="p-1.5 rounded-lg bg-subtle text-danger text-xs">
                        <DollarSign className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {balanceModal && (
        <div className="fixed inset-0 bg-slate-900/25 flex items-center justify-center z-50 p-4">
          <div className="bg-surface rounded-2xl p-5 sm:p-6 w-full max-w-sm max-h-[90dvh] overflow-y-auto border border-brand/20">
            <h3 className="text-ink font-bold mb-4">
              {balanceModal.mode === "add" ? "Пополнить баланс" : "Списать с баланса"} — {balanceModal.name}
            </h3>
            <input type="number" value={balanceAmount} onChange={e => setBalanceAmount(e.target.value)} placeholder="Сумма USDT" className="w-full px-4 py-2 bg-subtle border border-line rounded-lg text-ink mb-3" />
            <div className="flex gap-2">
              <button onClick={adjustBalance} className={`flex-1 py-2 rounded-lg font-bold ${balanceModal.mode === "add" ? "bg-success text-white" : "bg-danger text-white"}`}>
                {balanceModal.mode === "add" ? "Пополнить" : "Списать"}
              </button>
              <button onClick={() => setBalanceModal(null)} className="flex-1 py-2 bg-subtle text-ink rounded-lg">Отмена</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Orders Tab ────────────────────────────────────────────────────────────

function OrdersTab() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const load = () => {
    apiFetch("/orders").then(r => r.json()).then(d => { setOrders(Array.isArray(d) ? d : []); setLoading(false); }).catch(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const confirm = async (id: number) => {
    await apiFetch(`/orders/${id}/confirm`, { method: "POST" });
    load();
  };

  const reject = async (id: number) => {
    await apiFetch(`/orders/${id}/reject`, { method: "POST" });
    load();
  };

  const filtered = orders.filter(o => {
    const matchSearch = !search || o.order_id?.includes(search) || o.trader_name?.toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === "all" || o.status === filter;
    return matchSearch && matchFilter;
  });

  return (
    <div>
      <SectionHeader title="Все ордеры" subtitle="Просмотр и ручное управление ордерами" />
      <div className="flex gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Поиск по ID или трейдеру..." className="w-full pl-9 pr-4 py-2 bg-subtle border border-line rounded-lg text-ink text-sm" />
        </div>
        <select value={filter} onChange={e => setFilter(e.target.value)} className="px-3 py-2 bg-subtle border border-line rounded-lg text-ink text-sm">
          <option value="all">Все статусы</option>
          <option value="pending">Ожидание</option>
          <option value="confirmed">Подтверждён</option>
          <option value="rejected">Отклонён</option>
        </select>
      </div>

      <div className="bg-surface rounded-xl border border-brand/20 overflow-x-auto">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-subtle">
              <tr className="text-xs text-secondary text-left">
                <th className="p-3">ID</th><th className="p-3">Трейдер</th><th className="p-3">Сумма</th><th className="p-3">Статус</th><th className="p-3">Дата</th><th className="p-3">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr><td colSpan={6} className="p-6 text-center text-muted">Загрузка...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={6} className="p-6 text-center text-muted">Нет ордеров</td></tr>
              ) : filtered.map(o => (
                <tr key={o.id} className="hover:bg-hover">
                  <td className="p-3 font-mono text-xs text-body">{o.order_id}</td>
                  <td className="p-3 text-ink">{o.trader_name}</td>
                  <td className="p-3 text-brand">{Number(o.amount).toLocaleString()} ₽</td>
                  <td className="p-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${o.status === "pending" ? "bg-subtle text-warning" : o.status === "confirmed" ? "bg-subtle text-success" : "bg-subtle text-danger"}`}>
                      {o.status === "pending" ? "Ожидание" : o.status === "confirmed" ? "Подтверждён" : "Отклонён"}
                    </span>
                  </td>
                  <td className="p-3 text-secondary text-xs">{o.created_at ? new Date(o.created_at).toLocaleString() : "—"}</td>
                  <td className="p-3">
                    {o.status === "pending" && (
                      <div className="flex gap-1">
                        <button onClick={() => confirm(o.id)} className="p-1.5 bg-subtle text-success rounded-lg"><Check className="w-3 h-3" /></button>
                        <button onClick={() => reject(o.id)} className="p-1.5 bg-subtle text-danger rounded-lg"><X className="w-3 h-3" /></button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── Cards Tab ─────────────────────────────────────────────────────────────

function CardsTab() {
  const [cards, setCards] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [countryFilter, setCountryFilter] = useState("all");

  const load = () => {
    apiFetch("/cards").then(r => r.json()).then(d => { setCards(Array.isArray(d) ? d : []); setLoading(false); }).catch(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const disableCard = async (id: number) => {
    await apiFetch(`/cards/${id}/disable`, { method: "POST" });
    load();
  };

  const filtered = cards.filter(c => !search || c.card_number?.includes(search) || c.bank_name?.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <SectionHeader title="Карты трейдеров" subtitle="Просмотр и управление всеми картами" />
      <div className="flex gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Поиск по карте или банку..." className="w-full pl-9 pr-4 py-2 bg-subtle border border-line rounded-lg text-ink text-sm" />
        </div>
      </div>
      <div className="bg-surface rounded-xl border border-brand/20 overflow-x-auto">
        <table className="w-full">
          <thead className="bg-subtle">
            <tr className="text-xs text-secondary text-left">
              <th className="p-3">Карта</th><th className="p-3">Банк</th><th className="p-3">Трейдер</th><th className="p-3">Статус</th><th className="p-3">Действия</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {loading ? <tr><td colSpan={5} className="p-6 text-center text-muted">Загрузка...</td></tr>
            : filtered.length === 0 ? <tr><td colSpan={5} className="p-6 text-center text-muted">Нет карт</td></tr>
            : filtered.map(c => (
              <tr key={c.id} className="hover:bg-hover">
                <td className="p-3 font-mono text-body">****{c.card_number?.slice(-4)}</td>
                <td className="p-3 text-ink">{c.bank_name}</td>
                <td className="p-3 text-secondary">{c.trader_name}</td>
                <td className="p-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${c.is_active ? "bg-subtle text-success" : "bg-subtle text-danger"}`}>
                    {c.is_active ? "Активна" : "Отключена"}
                  </span>
                </td>
                <td className="p-3">
                  {c.is_active && (
                    <button onClick={() => disableCard(c.id)} className="p-1.5 bg-subtle text-danger rounded-lg text-xs">
                      <Ban className="w-3 h-3" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Disputes Tab ──────────────────────────────────────────────────────────

function DisputesTab() {
  const [disputes, setDisputes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  const load = () => {
    apiFetch("/disputes").then(r => r.json()).then(d => { setDisputes(Array.isArray(d) ? d : []); setLoading(false); }).catch(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const resolve = async (id: number, favor: "trader" | "client") => {
    await apiFetch(`/disputes/${id}/resolve`, { method: "POST", body: JSON.stringify({ favor }) });
    load();
  };

  const filtered = disputes.filter(d => filter === "all" || d.status === filter);

  return (
    <div>
      <SectionHeader title="Диспуты" subtitle="Рассмотрение и разрешение апелляций" />
      <div className="flex gap-3 mb-6">
        <select value={filter} onChange={e => setFilter(e.target.value)} className="px-3 py-2 bg-subtle border border-line rounded-lg text-ink text-sm">
          <option value="all">Все</option>
          <option value="open">Открыты</option>
          <option value="resolved">Разрешены</option>
        </select>
      </div>
      <div className="bg-surface rounded-xl border border-brand/20 overflow-x-auto">
        <table className="w-full">
          <thead className="bg-subtle">
            <tr className="text-xs text-secondary text-left">
              <th className="p-3">ID</th><th className="p-3">Трейдер</th><th className="p-3">Сумма</th><th className="p-3">Статус</th><th className="p-3">Действия</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {loading ? <tr><td colSpan={5} className="p-6 text-center text-muted">Загрузка...</td></tr>
            : filtered.length === 0 ? <tr><td colSpan={5} className="p-6 text-center text-muted">Нет диспутов</td></tr>
            : filtered.map(d => (
              <tr key={d.id} className="hover:bg-hover">
                <td className="p-3 font-mono text-xs text-body">{d.order_id}</td>
                <td className="p-3 text-ink">{d.trader_name}</td>
                <td className="p-3 text-brand">{Number(d.amount ?? 0).toLocaleString()} ₽</td>
                <td className="p-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${d.status === "open" ? "bg-subtle text-warning" : "bg-subtle text-success"}`}>
                    {d.status === "open" ? "Открыт" : "Разрешён"}
                  </span>
                </td>
                <td className="p-3">
                  {d.status === "open" && (
                    <div className="flex gap-1">
                      <button onClick={() => resolve(d.id, "trader")} className="px-2 py-1 text-xs bg-subtle text-success rounded-lg">В пользу трейдера</button>
                      <button onClick={() => resolve(d.id, "client")} className="px-2 py-1 text-xs bg-subtle text-danger rounded-lg">В пользу клиента</button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Config Tab ────────────────────────────────────────────────────────────

function ConfigTab() {
  const [config, setConfig] = useState({
    global_commission: 5,
    min_payment: 100,
    max_payment: 500000,
    withdrawal_start: "10:00",
    withdrawal_end: "00:00",
    dispute_time: 30,
    maintenance_mode: false,
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    apiFetch("/config").then(r => r.json()).then(d => { if (d && typeof d === "object") setConfig(prev => ({...prev, ...d})); }).catch(() => {});
  }, []);

  const save = async () => {
    await apiFetch("/config", { method: "POST", body: JSON.stringify(config) });
    setSaved(true); setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div>
      <SectionHeader title="Настройки платформы" subtitle="Глобальные параметры и лимиты" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="bg-surface rounded-xl border border-brand/20 p-5">
          <h3 className="font-bold text-ink mb-4">Комиссия и лимиты</h3>
          <div className="space-y-3">
            <div>
              <label className="block text-sm text-body mb-1">Глобальная комиссия (%)</label>
              <input type="number" value={config.global_commission} onChange={e => setConfig({...config, global_commission: parseFloat(e.target.value)})} className="w-full px-4 py-2 bg-subtle border border-line rounded-lg text-ink" />
            </div>
            <div>
              <label className="block text-sm text-body mb-1">Мин. сумма платежа (₽)</label>
              <input type="number" value={config.min_payment} onChange={e => setConfig({...config, min_payment: parseInt(e.target.value)})} className="w-full px-4 py-2 bg-subtle border border-line rounded-lg text-ink" />
            </div>
            <div>
              <label className="block text-sm text-body mb-1">Макс. сумма платежа (₽)</label>
              <input type="number" value={config.max_payment} onChange={e => setConfig({...config, max_payment: parseInt(e.target.value)})} className="w-full px-4 py-2 bg-subtle border border-line rounded-lg text-ink" />
            </div>
          </div>
        </div>

        <div className="bg-surface rounded-xl border border-brand/20 p-5">
          <h3 className="font-bold text-ink mb-4">Время и диспуты</h3>
          <div className="space-y-3">
            <div>
              <label className="block text-sm text-body mb-1">Окно вывода — начало</label>
              <input type="time" value={config.withdrawal_start} onChange={e => setConfig({...config, withdrawal_start: e.target.value})} className="w-full px-4 py-2 bg-subtle border border-line rounded-lg text-ink" />
            </div>
            <div>
              <label className="block text-sm text-body mb-1">Окно вывода — конец</label>
              <input type="time" value={config.withdrawal_end} onChange={e => setConfig({...config, withdrawal_end: e.target.value})} className="w-full px-4 py-2 bg-subtle border border-line rounded-lg text-ink" />
            </div>
            <div>
              <label className="block text-sm text-body mb-1">Время разрешения диспута (мин)</label>
              <input type="number" value={config.dispute_time} onChange={e => setConfig({...config, dispute_time: parseInt(e.target.value)})} className="w-full px-4 py-2 bg-subtle border border-line rounded-lg text-ink" />
            </div>
          </div>
        </div>
      </div>

      {/* Режим обслуживания */}
      <div className="bg-surface rounded-xl border border-line p-5 mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-ink">Режим обслуживания</h3>
            <p className="text-muted text-sm mt-1">Отключает доступ для всех, кроме владельца</p>
          </div>
          <button
            onClick={() => setConfig({...config, maintenance_mode: !config.maintenance_mode})}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${config.maintenance_mode ? "bg-danger" : "bg-slate-200"}`}
          >
            <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${config.maintenance_mode ? "translate-x-6" : "translate-x-1"}`} />
          </button>
        </div>
        {config.maintenance_mode && (
          <div className="mt-3 p-3 bg-subtle rounded-lg">
            <p className="text-danger text-sm">⚠️ Режим обслуживания активен. Трейдеры и администраторы не могут войти.</p>
          </div>
        )}
      </div>

      <button onClick={save} className={`px-6 py-2 rounded-lg font-bold text-sm transition-all ${saved ? "bg-success text-white" : "bg-brand text-white hover:bg-brand-hover"}`}>
        {saved ? "✓ Сохранено" : "Сохранить настройки"}
      </button>
    </div>
  );
}

// ─── Security Tab ──────────────────────────────────────────────────────────

function SecurityTab() {
  const [blacklist, setBlacklist] = useState<string[]>([]);
  const [whitelist, setWhitelist] = useState<string[]>([]);
  const [newBlackIP, setNewBlackIP] = useState("");
  const [newWhiteIP, setNewWhiteIP] = useState("");
  const [sessions, setSessions] = useState<any[]>([]);
  const [apiKeys, setApiKeys] = useState<any[]>([]);

  useEffect(() => {
    apiFetch("/ip-blacklist").then(r => r.json()).then(d => setBlacklist(Array.isArray(d) ? d : [])).catch(() => {});
    apiFetch("/ip-whitelist").then(r => r.json()).then(d => setWhitelist(Array.isArray(d) ? d : [])).catch(() => {});
    apiFetch("/admin-sessions").then(r => r.json()).then(d => setSessions(Array.isArray(d) ? d : [])).catch(() => {});
    apiFetch("/merchant-api-keys").then(r => r.json()).then(d => setApiKeys(Array.isArray(d) ? d : [])).catch(() => {});
  }, []);

  const addBlackIP = async () => {
    if (!newBlackIP) return;
    await apiFetch("/ip-blacklist", { method: "POST", body: JSON.stringify({ ip: newBlackIP }) });
    setBlacklist([...blacklist, newBlackIP]); setNewBlackIP("");
  };

  const removeBlackIP = async (ip: string) => {
    await apiFetch("/ip-blacklist/remove", { method: "POST", body: JSON.stringify({ ip }) });
    setBlacklist(blacklist.filter(i => i !== ip));
  };

  const addWhiteIP = async () => {
    if (!newWhiteIP) return;
    await apiFetch("/ip-whitelist", { method: "POST", body: JSON.stringify({ ip: newWhiteIP }) });
    setWhitelist([...whitelist, newWhiteIP]); setNewWhiteIP("");
  };

  const removeWhiteIP = async (ip: string) => {
    await apiFetch("/ip-whitelist/remove", { method: "POST", body: JSON.stringify({ ip }) });
    setWhitelist(whitelist.filter(i => i !== ip));
  };

  const terminateSession = async (id: number) => {
    await apiFetch(`/admin-sessions/${id}`, { method: "DELETE" });
    setSessions(sessions.filter(s => s.id !== id));
  };

  const revokeApiKey = async (id: number) => {
    await apiFetch(`/merchant-api-keys/${id}/revoke`, { method: "POST" });
    setApiKeys(apiKeys.filter(k => k.id !== id));
  };

  return (
    <div className="space-y-6">
      <SectionHeader title="Безопасность" subtitle="IP-листы, сессии, ключи API" />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Blacklist */}
        <div className="bg-surface rounded-xl border border-line p-5">
          <h3 className="font-bold text-ink mb-3">IP Blacklist</h3>
          <div className="flex gap-2 mb-3">
            <input value={newBlackIP} onChange={e => setNewBlackIP(e.target.value)} placeholder="192.168.1.1" className="flex-1 px-3 py-2 bg-subtle border border-line rounded-lg text-ink text-sm" />
            <button onClick={addBlackIP} className="px-3 py-2 bg-subtle text-danger rounded-lg text-sm">Добавить</button>
          </div>
          <div className="space-y-1 max-h-40 overflow-y-auto">
            {blacklist.length === 0 ? <p className="text-muted text-sm">Пусто</p> : blacklist.map(ip => (
              <div key={ip} className="flex justify-between items-center p-2 bg-subtle rounded-lg">
                <span className="font-mono text-sm text-body">{ip}</span>
                <button onClick={() => removeBlackIP(ip)} className="text-danger hover:text-danger"><X className="w-3 h-3" /></button>
              </div>
            ))}
          </div>
        </div>

        {/* Whitelist */}
        <div className="bg-surface rounded-xl border border-line p-5">
          <h3 className="font-bold text-ink mb-3">IP Whitelist (владелец)</h3>
          <div className="flex gap-2 mb-3">
            <input value={newWhiteIP} onChange={e => setNewWhiteIP(e.target.value)} placeholder="192.168.1.1" className="flex-1 px-3 py-2 bg-subtle border border-line rounded-lg text-ink text-sm" />
            <button onClick={addWhiteIP} className="px-3 py-2 bg-subtle text-success rounded-lg text-sm">Добавить</button>
          </div>
          <div className="space-y-1 max-h-40 overflow-y-auto">
            {whitelist.length === 0 ? <p className="text-muted text-sm">Пусто (доступ отовсюду)</p> : whitelist.map(ip => (
              <div key={ip} className="flex justify-between items-center p-2 bg-subtle rounded-lg">
                <span className="font-mono text-sm text-body">{ip}</span>
                <button onClick={() => removeWhiteIP(ip)} className="text-danger hover:text-danger"><X className="w-3 h-3" /></button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Активные сессии администраторов */}
      <div className="bg-surface rounded-xl border border-brand/20 overflow-x-auto">
        <div className="p-4 border-b border-line">
          <h3 className="font-bold text-ink">Активные сессии администраторов</h3>
        </div>
        <div className="divide-y divide-line">
          {sessions.length === 0 ? <p className="p-4 text-center text-muted">Нет активных сессий</p> : sessions.map(s => (
            <div key={s.id} className="p-3 flex justify-between items-center">
              <div>
                <p className="text-ink text-sm">{s.admin_name}</p>
                <p className="text-muted text-xs">{s.ip} • {s.user_agent?.slice(0, 40)}</p>
              </div>
              <button onClick={() => terminateSession(s.id)} className="px-2 py-1 text-xs bg-subtle text-danger rounded-lg">Завершить</button>
            </div>
          ))}
        </div>
      </div>

      {/* Ключи API мерчантов */}
      <div className="bg-surface rounded-xl border border-brand/20 overflow-x-auto">
        <div className="p-4 border-b border-line">
          <h3 className="font-bold text-ink">API-ключи мерчантов</h3>
        </div>
        <div className="divide-y divide-line">
          {apiKeys.length === 0 ? <p className="p-4 text-center text-muted">Нет ключей</p> : apiKeys.map(k => (
            <div key={k.id} className="p-3 flex justify-between items-center">
              <div>
                <p className="text-ink text-sm">{k.merchant_name}</p>
                <p className="font-mono text-xs text-muted">{k.api_key?.slice(0, 20)}...</p>
              </div>
              <button onClick={() => revokeApiKey(k.id)} className="px-2 py-1 text-xs bg-subtle text-danger rounded-lg">Отозвать</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── System Tab ────────────────────────────────────────────────────────────

function SystemTab() {
  const [health, setHealth] = useState<any>(null);
  const [backupLoading, setBackupLoading] = useState(false);

  useEffect(() => {
    apiFetch("/server-health").then(r => r.json()).then(d => setHealth(d)).catch(() => {});
    const interval = setInterval(() => {
      apiFetch("/server-health").then(r => r.json()).then(d => setHealth(d)).catch(() => {});
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  const downloadBackup = async () => {
    setBackupLoading(true);
    try {
      const r = await apiFetch("/backup");
      const blob = await r.blob();
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `backup_${Date.now()}.json`; a.click();
    } catch {}
    setBackupLoading(false);
  };

  const h = health || {};

  return (
    <div className="space-y-6">
      <SectionHeader title="Система" subtitle="Мониторинг сервера и резервное копирование" />

      {/* Здоровье сервера */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="CPU" value={h.cpu !== undefined ? `${h.cpu}%` : "—"} icon={<Cpu className="w-4 h-4 text-brand" />} color={h.cpu > 80 ? "red" : "blue"} />
        <StatCard label="RAM" value={h.ram !== undefined ? `${h.ram}%` : "—"} icon={<Server className="w-4 h-4 text-brand" />} color={h.ram > 80 ? "red" : "blue"} />
        <StatCard label="Диск" value={h.disk !== undefined ? `${h.disk}%` : "—"} icon={<HardDrive className="w-4 h-4 text-brand" />} color={h.disk > 90 ? "red" : "blue"} />
        <StatCard label="Статус" value={h.online ? "Онлайн" : "—"} icon={<Activity className="w-4 h-4 text-success" />} color="green" />
      </div>

      {/* Резервное копирование */}
      <div className="bg-surface rounded-xl border border-brand/20 p-5">
        <h3 className="font-bold text-ink mb-4">Резервное копирование</h3>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={downloadBackup}
            disabled={backupLoading}
            className="flex items-center gap-2 px-4 py-2 bg-brand text-white rounded-lg font-bold text-sm disabled:opacity-50"
          >
            <Download className="w-4 h-4" /> {backupLoading ? "Создание..." : "Скачать резервную копию"}
          </button>
          <label className="flex items-center gap-2 px-4 py-2 bg-subtle text-ink rounded-lg font-bold text-sm cursor-pointer">
            <Upload className="w-4 h-4" /> Восстановить из файла
            <input type="file" className="hidden" accept=".json" onChange={async e => {
              const file = e.target.files?.[0]; if (!file) return;
              const text = await file.text();
              await apiFetch("/restore", { method: "POST", body: text, headers: {"Content-Type": "application/json"} });
              alert("Восстановление завершено");
            }} />
          </label>
        </div>
      </div>

      {/* Смена URL владельца */}
      <div className="bg-surface rounded-xl border border-brand/20 p-5">
        <h3 className="font-bold text-ink mb-2">Сменить URL входа владельца</h3>
        <p className="text-muted text-sm mb-4">Текущий URL: <span className="font-mono text-brand">/owner</span></p>
        <div className="flex gap-3">
          <input type="text" placeholder="Новый путь (например: /secret-admin-2026)" className="flex-1 px-4 py-2 bg-subtle border border-line rounded-lg text-ink font-mono text-sm" />
          <button className="px-4 py-2 bg-brand text-white rounded-lg font-bold text-sm">Применить</button>
        </div>
        <p className="text-warning text-xs mt-2">⚠️ После смены URL необходимо перезапустить сервер.</p>
      </div>

      {/* Фейковые домены */}
      <div className="bg-surface rounded-xl border border-brand/20 p-5">
        <h3 className="font-bold text-ink mb-4">Фейковые домены</h3>
        <div className="flex gap-3 mb-3">
          <input type="text" placeholder="example.com" className="flex-1 px-4 py-2 bg-subtle border border-line rounded-lg text-ink text-sm" />
          <button className="px-4 py-2 bg-subtle text-ink rounded-lg text-sm">Добавить</button>
        </div>
        <p className="text-muted text-xs">Домены-маскировки для скрытия реального назначения платформы</p>
      </div>

      {/* Кастомизация страницы входа */}
      <div className="bg-surface rounded-xl border border-brand/20 p-5">
        <h3 className="font-bold text-ink mb-4">Кастомизация страницы входа</h3>
        <div className="space-y-3">
          <div>
            <label className="block text-sm text-body mb-1">Логотип (URL или base64)</label>
            <input type="text" placeholder="https://..." className="w-full px-4 py-2 bg-subtle border border-line rounded-lg text-ink text-sm" />
          </div>
          <div>
            <label className="block text-sm text-body mb-1">Фоновый цвет</label>
            <div className="flex gap-2">
              <input type="color" defaultValue="#000000" className="h-10 w-16 rounded-lg border border-line bg-transparent cursor-pointer" />
              <input type="text" defaultValue="#000000" className="flex-1 px-4 py-2 bg-subtle border border-line rounded-lg text-ink font-mono text-sm" />
            </div>
          </div>
          <button className="px-4 py-2 bg-brand text-white rounded-lg font-bold text-sm">Сохранить вид</button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Owner Panel ───────────────────────────────────────────────────────

export default function OwnerPanel() {
  const [, setLocation] = useLocation();
  const [authenticated, setAuthenticated] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [checking, setChecking] = useState(() => Boolean(localStorage.getItem(OWNER_TOKEN_KEY)));
  const [activeTab, setActiveTab] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    const verify = () => {
      window.clearTimeout(timer);
      const stored = localStorage.getItem(OWNER_TOKEN_KEY);
      const expiresAt = Number(localStorage.getItem("sessionExpiresAt"));
      if (!stored || localStorage.getItem("userRole") !== "owner" || (expiresAt && expiresAt <= Date.now())) {
        setAuthenticated(false);
        setChecking(false);
        return;
      }
      setChecking(true);
      apiFetch("/server-health").then(async res => {
        if (!res.ok) throw new Error("Сессия владельца истекла");
        const data = await res.json();
        if (!active || localStorage.getItem(OWNER_TOKEN_KEY) !== stored) return;
        setDemoMode(Boolean(data.demo));
        setAuthenticated(true);
        if (expiresAt) timer = window.setTimeout(verify, Math.min(expiresAt - Date.now(), 2147483647));
      }).catch(() => {
        if (active && localStorage.getItem(OWNER_TOKEN_KEY) === stored) {
          auth.logout();
          setAuthenticated(false);
        }
      }).finally(() => { if (active) setChecking(false); });
    };
    verify();
    window.addEventListener("atlantic-auth-changed", verify);
    return () => { active = false; window.clearTimeout(timer); window.removeEventListener("atlantic-auth-changed", verify); };
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST", headers: { "x-session-token": localStorage.getItem(OWNER_TOKEN_KEY) || "" } }).catch(() => {});
    auth.logout();
    setAuthenticated(false);
    setLocation("/");
  };

  if (checking) return <div className="min-h-screen bg-subtle p-6 text-secondary">Проверка сессии…</div>;
  if (!authenticated) return <Login />;

  const activeTabObj = tabs.find(t => t.id === activeTab);

  return (
    <div className="flex min-h-screen bg-subtle">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? "translate-x-0" : "-translate-x-full"} md:translate-x-0 fixed md:sticky top-0 z-50 w-64 max-w-[85vw] border-r border-brand/20 bg-surface flex flex-col flex-shrink-0 h-dvh transition-transform`}>
        <div className="px-4 py-4 border-b border-brand/20">
          <BrandLogo variant="sidebar" />
          <p className="text-center text-secondary text-xs mt-2">Панель владельца{demoMode ? " · Локальное демо" : ""}</p>
        </div>
        <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-1">
          {tabs.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => { setActiveTab(tab.id); setSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all text-left ${activeTab === tab.id ? "bg-subtle text-brand border-l-2 border-brand" : "text-secondary hover:bg-hover hover:text-ink"}`}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span className="text-sm">{tab.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="p-3 border-t border-brand/20">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-secondary hover:bg-hover hover:text-danger transition-all w-full"
          >
            <LogOut className="w-4 h-4" />
            <span className="text-sm">Выйти</span>
          </button>
        </div>
      </aside>

      {/* Overlay mobile */}
      {sidebarOpen && <div className="fixed inset-0 bg-slate-900/25 z-40 md:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Main content */}
      <main className="flex-1 overflow-auto min-w-0">
        {/* Top bar */}
        <div className="sticky top-0 z-30 flex items-center gap-4 px-4 md:px-6 py-4 bg-subtle backdrop-blur border-b border-brand/20">
          <button onClick={() => setSidebarOpen(true)} aria-label="Открыть меню" className="md:hidden p-2 rounded-lg hover:bg-hover">
            <Shield className="w-5 h-5 text-brand" />
          </button>
          <div className="flex-1">
            <h1 className="text-lg font-bold text-ink font-mono">{activeTabObj?.label ?? ""}</h1>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-success animate-pulse" />
            <span className="text-xs text-secondary hidden sm:inline">Владелец</span>
          </div>
        </div>

        <div className="p-4 md:p-6">
          {activeTab === "dashboard" && <DashboardTab />}
          {activeTab === "admins" && <AdminsTab />}
          {activeTab === "traders" && <TradersTab />}
          {activeTab === "orders" && <OrdersTab />}
          {activeTab === "cards" && <CardsTab />}
          {activeTab === "disputes" && <DisputesTab />}
          {activeTab === "config" && <ConfigTab />}
          {activeTab === "security" && <SecurityTab />}
          {activeTab === "system" && <SystemTab />}
        </div>
      </main>
    </div>
  );
}
