import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  ArrowUpRight, Clock, Activity,
  TrendingUp, Calendar, Download, Eye, Smartphone, ChevronRight,
  BarChart2
} from "lucide-react";
import { format } from "date-fns";
import { AppLayout } from "@/components/AppLayout";
import { usePlatformStore } from "@/context/PlatformStore";

interface Order {
  id: number;
  orderId: string;
  order_id: string;
  amount: number;
  status: string;
  paymentMethod?: string;
  payment_method?: string;
  commissionPercent?: number;
  commission_percent?: number;
  createdAt?: string;
  created_at?: string;
}

interface Stats {
  activeCards?: number;
  active_cards?: number;
  balance?: number;
  today_profit?: number;
  today_count?: number;
}

interface DeviceInfo {
  total: number;
  active: number;
  offline: number;
  lastActive: Date;
}

const USDT_TO_RUB = 88.5;

const DAILY_BARS = [
  { label: "Пн", pct: 42, val: "13.6к" },
  { label: "Вт", pct: 61, val: "21.2к" },
  { label: "Ср", pct: 54, val: "17.5к" },
  { label: "Чт", pct: 73, val: "25.2к" },
  { label: "Пт", pct: 88, val: "31.8к" },
  { label: "Сб", pct: 67, val: "23.1к" },
  { label: "Вс", pct: 52, val: "17.7к" },
];

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const [stats, setStats] = useState<Stats | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [statsLoading, setStatsLoading] = useState(true);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [weeklyProfit, setWeeklyProfit] = useState(150100);
  const [monthlyProfit, setMonthlyProfit] = useState(620500);
  const commissionByMethod = [
    { method: "Карты РФ", percent: 10 },
    { method: "СБП", percent: 12 },
    { method: "Мобильная коммерция", percent: 17 },
  ];

  const getOrderCommission = (order: Order) => {
    const explicitPercent = Number(order.commissionPercent ?? order.commission_percent);
    if (Number.isFinite(explicitPercent) && explicitPercent >= 0) return explicitPercent;

    const method = order.paymentMethod ?? order.payment_method ?? "Карты РФ";
    return commissionByMethod.find((item) => item.method === method)?.percent ?? 0;
  };

  const {
    activeDeviceCount,
    totalDeviceCount,
    offlineDeviceCount,
    devices: storeDevices,
  } = usePlatformStore();

  const lastActiveDevice = storeDevices
    .filter(d => d.isActive)
    .sort((a, b) => b.lastActive.getTime() - a.lastActive.getTime())[0];

  // Получаем sessionToken из localStorage
  useEffect(() => {
    const token = localStorage.getItem("sessionToken");
    if (token) setSessionToken(token);
  }, []);

  const fetchStats = useCallback(async () => {
    if (!sessionToken) { setStatsLoading(false); return; }
    try {
      const res = await fetch("/api/trader/stats", {
        headers: { "x-session-token": sessionToken }
      });
      const data = await res.json();
      setStats(data);
    } catch (err) {
      setStats(null);
    } finally {
      setStatsLoading(false);
    }
  }, [sessionToken]);

  const fetchOrders = useCallback(async () => {
    if (!sessionToken) { setOrdersLoading(false); return; }
    try {
      const res = await fetch("/api/orders/recent", {
        headers: { "x-session-token": sessionToken }
      });
      const data = await res.json();
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      setOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  }, [sessionToken]);

  useEffect(() => {
    if (!sessionToken) return;
    fetchStats();
    fetchOrders();
    const interval = setInterval(() => {
      fetchStats();
      fetchOrders();
    }, 15000);
    return () => clearInterval(interval);
  }, [sessionToken, fetchStats, fetchOrders]);

  const recentOrders = orders.slice(0, 5);
  const activeOrders = Number(stats?.today_count ?? 0);
  const todayProfit = Number(stats?.today_profit ?? 0) * USDT_TO_RUB;

  const fmtRub = (v: number) =>
    new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", minimumFractionDigits: 0 }).format(v);

  return (
    <AppLayout>
      <div className="space-y-6 p-4 md:p-6 page-transition">

        {/* Header */}
        <div className="flex justify-between items-center gap-3">
          <div>
            <h1 className="text-xl md:text-2xl font-bold tracking-tight font-mono uppercase flex items-center gap-2">
              <Activity className="w-5 h-5 md:w-6 md:h-6 text-brand" />
              Системная панель
            </h1>
            <p className="text-xs md:text-sm text-muted-foreground mt-1">Реальная статистика и прогнозы</p>
          </div>
          <button className="gradient-btn px-3 py-2 rounded-lg text-xs md:text-sm flex items-center gap-1.5 flex-shrink-0">
            <Download className="w-3.5 h-3.5 md:w-4 md:h-4" />
            <span className="hidden sm:inline">Экспорт</span>
          </button>
        </div>

        {/* Stat cards — clickable */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
          <StatCard
            title="Прибыль сегодня"
            value={fmtRub(todayProfit)}
            icon={<TrendingUp className="h-4 w-4 text-success" />}
            loading={statsLoading}
            color="blue"
          />
          <StatCard
            title="Активных ордеров"
            value={String(activeOrders)}
            icon={<Calendar className="h-4 w-4 text-brand" />}
            loading={statsLoading}
            color="blue"
            onClick={() => setLocation("/orders")}
          />
        </div>

        {/* Комиссия по методам (мини-виджет) */}
        <div className="glass-premium rounded-xl p-4">
          <h3 className="text-sm font-mono text-secondary mb-2">Комиссия по методам</h3>
          <div className="flex flex-wrap gap-3">
            {commissionByMethod.map(c => (
              <div key={c.method} className="bg-subtle rounded-lg px-3 py-1.5">
                <span className="text-ink text-xs">{c.method}</span>
                <span className="text-brand text-xs ml-2 font-mono">{c.percent}%</span>
              </div>
            ))}
          </div>
        </div>

        {/* Devices + Daily Income */}
        <div className="grid md:grid-cols-2 gap-4 md:gap-6">

          {/* Devices widget */}
          <button
            className="glass-premium rounded-xl p-4 md:p-6 text-left w-full hover:border-brand/50 transition-colors"
            onClick={() => setLocation("/terminals")}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base md:text-lg font-bold font-mono text-ink flex items-center gap-2">
                <Smartphone className="w-4 h-4 md:w-5 md:h-5 text-brand" />
                Терминалы
              </h2>
              <div className="flex items-center gap-2">
                {activeDeviceCount > 0 && <div className="h-2 w-2 rounded-full bg-success animate-pulse" />}
                <span className="text-xs text-secondary">
                  {activeDeviceCount > 0 ? `Онлайн: ${activeDeviceCount}` : "Нет онлайн"}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="bg-subtle rounded-lg p-3">
                <p className="text-xl md:text-2xl font-bold text-ink font-mono">{totalDeviceCount}</p>
                <p className="text-xs text-muted mt-0.5">Всего</p>
              </div>
              <div className="bg-subtle rounded-lg p-3">
                <p className={`text-xl md:text-2xl font-bold font-mono ${activeDeviceCount > 0 ? "text-success" : "text-muted"}`}>{activeDeviceCount}</p>
                <p className="text-xs text-muted mt-0.5">Активны</p>
              </div>
              <div className="bg-subtle rounded-lg p-3">
                <p className={`text-xl md:text-2xl font-bold font-mono ${offlineDeviceCount > 0 ? "text-danger" : "text-muted"}`}>{offlineDeviceCount}</p>
                <p className="text-xs text-muted mt-0.5">Офлайн</p>
              </div>
            </div>
            <div className="flex items-center justify-between mt-4">
              <p className="text-xs text-muted">
                {lastActiveDevice
                  ? `Активность: ${lastActiveDevice.lastActive.toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`
                  : totalDeviceCount > 0 ? "Все устройства офлайн" : "Нет устройств"}
              </p>
              <span className="text-brand text-xs flex items-center gap-1">
                Управление <ChevronRight className="w-3 h-3" />
              </span>
            </div>
          </button>

          {/* Daily Income */}
          <div className="glass-premium rounded-xl p-4 md:p-6">
            <h2 className="text-base md:text-lg font-bold font-mono text-ink flex items-center gap-2 mb-5">
              <BarChart2 className="w-4 h-4 md:w-5 md:h-5 text-brand" />
              Доход по дням
            </h2>
            <div className="flex items-end justify-between gap-1.5 h-28">
              {DAILY_BARS.map((bar, i) => (
                <div key={i} className="flex flex-col items-center gap-1 flex-1">
                  <span className="text-[9px] text-muted font-mono">{bar.val}₽</span>
                  <div
                    className="w-full rounded-t-md bg-brand/80 hover:bg-brand-hover transition-colors"
                    style={{ height: `${bar.pct * 0.8}px` }}
                  />
                  <span className="text-[10px] text-muted font-mono">{bar.label}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-3 border-t border-line flex items-center justify-between text-xs text-muted">
              <span className="font-mono">Неделя: <span className="text-brand">{fmtRub(weeklyProfit)}</span></span>
              <span className="font-mono">Месяц: <span className="text-brand">{fmtRub(monthlyProfit)}</span></span>
            </div>
          </div>
        </div>

        {/* Recent orders (оставляем как есть) */}
        <div className="glass-premium rounded-xl overflow-hidden">
          <div className="p-4 border-b border-line flex justify-between items-center">
            <h2 className="text-base md:text-lg font-bold font-mono text-ink flex items-center gap-2">
              <Clock className="w-4 h-4 md:w-5 md:h-5 text-brand" />
              Последние заказы
            </h2>
            <button
              onClick={() => setLocation("/orders")}
              className="flex items-center gap-1 text-xs text-secondary hover:text-brand transition-colors"
            >
              <Eye className="w-4 h-4" />
              <span className="hidden sm:inline">Все заказы</span>
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>

          {/* Desktop table (оставляем твой оригинальный код) */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full">
              <thead className="bg-subtle">
                <tr className="text-left text-xs text-secondary uppercase tracking-wider font-mono">
                  <th className="p-3">Заказ</th>
                  <th className="p-3">Сумма</th>
                  <th className="p-3">Прибыль</th>
                  <th className="p-3">Статус</th>
                  <th className="p-3">Дата</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {ordersLoading
                  ? [...Array(5)].map((_, i) => (
                      <tr key={i}><td colSpan={5} className="p-3"><Skeleton className="h-8 w-full" /></td></tr>
                    ))
                  : recentOrders.length === 0
                    ? <tr><td colSpan={5} className="p-8 text-center text-muted font-mono text-sm">Нет активных заказов</td></tr>
                    : recentOrders.map((order) => {
                        const dateStr = order.createdAt ?? order.created_at ?? "";
                        const orderId = order.orderId ?? order.order_id;
                        const paymentMethod = order.paymentMethod ?? order.payment_method ?? "Карты РФ";
                        const commissionPercent = getOrderCommission(order);
                        return (
                          <tr key={order.id} className="hover:bg-hover transition-colors cursor-pointer" onClick={() => setLocation("/orders")}>
                            <td className="p-3 font-mono text-sm text-body">
                              <p>{orderId}</p>
                              <p className="mt-0.5 text-[10px] text-muted">{paymentMethod} · {commissionPercent}%</p>
                            </td>
                            <td className="p-3 text-brand font-bold font-mono">{fmtRub(order.amount)}</td>
                            <td className="p-3 text-success font-mono text-sm">+{fmtRub(order.amount * (commissionPercent / 100))}</td>
                            <td className="p-3">
                              <Badge variant="outline" className={`font-mono text-[10px] uppercase px-2 py-0.5 ${
                                order.status === "pending" ? "bg-subtle text-warning border border-line"
                                : order.status === "confirmed" ? "bg-subtle text-success border border-line"
                                : "bg-subtle text-danger border border-line"
                              }`}>
                                {order.status === "pending" ? "Ожидание" : order.status === "confirmed" ? "Подтверждён" : "Отклонён"}
                              </Badge>
                            </td>
                            <td className="p-3 text-secondary text-sm font-mono">
                              {dateStr ? format(new Date(dateStr), "dd.MM HH:mm") : "—"}
                            </td>
                          </tr>
                        );
                      })
                }
              </tbody>
            </table>
          </div>

          {/* Mobile list (оставляем твой оригинальный код) */}
          <div className="sm:hidden divide-y divide-line">
            {ordersLoading
              ? [...Array(3)].map((_, i) => <div key={i} className="p-4"><Skeleton className="h-12 w-full" /></div>)
              : recentOrders.length === 0
                ? <p className="p-8 text-center text-muted text-sm">Нет активных заказов</p>
                : recentOrders.map((order) => {
                    const dateStr = order.createdAt ?? order.created_at ?? "";
                    const commissionPercent = getOrderCommission(order);
                    return (
                      <div key={order.id} className="p-4 flex items-center justify-between gap-3" onClick={() => setLocation("/orders")}>
                        <div>
                          <p className="text-ink font-mono text-sm">{order.orderId ?? order.order_id}</p>
                          <p className="text-muted text-xs mt-0.5 font-mono">{dateStr ? format(new Date(dateStr), "dd.MM HH:mm") : "—"}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-brand font-bold text-sm font-mono">{fmtRub(order.amount)}</p>
                          <p className="text-success text-[10px] font-mono">+{fmtRub(order.amount * (commissionPercent / 100))}</p>
                          <Badge className={`font-mono text-[10px] uppercase px-2 py-0.5 mt-1 ${
                            order.status === "pending" ? "bg-subtle text-warning"
                            : order.status === "confirmed" ? "bg-subtle text-success"
                            : "bg-subtle text-danger"
                          }`}>
                            {order.status === "pending" ? "Ожидание" : order.status === "confirmed" ? "Подтверждён" : "Отклонён"}
                          </Badge>
                        </div>
                      </div>
                    );
                  })
            }
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

function StatCard({
  title, value, icon, loading, color = "default", onClick
}: {
  title: string;
  value: string;
  icon: React.ReactNode;
  loading: boolean;
  color?: string;
  onClick?: () => void;
}) {
  return (
    <Card
      className={`border-border/50 transition-all ${color === "blue" ? "bg-gradient-to-r from-subtle to-transparent" : "bg-card/50"} ${onClick ? "cursor-pointer hover:border-brand/50 hover:shadow-lg" : ""}`}
      onClick={onClick}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 pt-3 px-3 md:px-6 md:pt-6 md:pb-2">
        <CardTitle className="text-[10px] md:text-xs font-medium tracking-wider text-muted-foreground uppercase leading-tight font-mono">
          {title}
        </CardTitle>
        <div className="flex items-center gap-1">
          {icon}
          {onClick && <ArrowUpRight className="w-3 h-3 text-muted" />}
        </div>
      </CardHeader>
      <CardContent className="px-3 pb-3 md:px-6 md:pb-6">
        {loading
          ? <Skeleton className="h-6 w-20 md:h-7 md:w-24" />
          : <div className="text-lg md:text-2xl font-bold text-brand font-mono">{value}</div>
        }
      </CardContent>
    </Card>
  );
}
