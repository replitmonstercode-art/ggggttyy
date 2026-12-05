import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ArrowUpRight, Clock, Activity, TrendingUp, Calendar, Eye, Smartphone, ChevronRight, Percent, AlertTriangle, ShieldCheck } from "lucide-react";
import { format, isToday, isThisWeek, isThisMonth } from "date-fns";
import { AppLayout } from "@/components/AppLayout";
import { api } from "@/lib/api";

interface Order {
  id: number;
  order_id: string;
  amount: number;
  status: string;
  created_at: string;
}

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [trafficEnabled, setTrafficEnabled] = useState(false);
  const [activeDisputes, setActiveDisputes] = useState(0); // В будущем будем брать с сервера
  
  const [period, setPeriod] = useState<"today" | "week" | "month">("today");

  const traderCommissions = [
    { method: "Карты РФ", percent: 11 },
    { method: "СБП", percent: 12 },
    { method: "Трансграны", percent: 15 },
  ];

  const fetchData = useCallback(async () => {
    try {
      const ordersData = await api.getRecentOrders();
      setOrders(Array.isArray(ordersData) ? ordersData : []);
      const trafficData = await api.getTrafficStatus();
      setTrafficEnabled(trafficData.enabled);
      
      // Здесь в будущем будет запрос к API споров: 
      // const disputes = await api.getDisputes();
      // setActiveDisputes(disputes.length);
      
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 15000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const getFilteredOrders = () => {
    return orders.filter(o => {
      if (!o.created_at) return false;
      const date = new Date(o.created_at);
      if (period === "today") return isToday(date);
      if (period === "week") return isThisWeek(date, { weekStartsOn: 1 });
      if (period === "month") return isThisMonth(date);
      return false;
    });
  };

  const periodOrders = getFilteredOrders();
  const confirmedOrders = periodOrders.filter(o => o.status === "confirmed");
  const rejectedOrders = periodOrders.filter(o => o.status === "rejected");
  
  const totalProfit = confirmedOrders.reduce((sum, o) => sum + Number(o.amount) * 0.11, 0);
  const conversionRate = periodOrders.length > 0 ? (confirmedOrders.length / periodOrders.length) * 100 : 0;
  
  const recentOrders = orders.slice(0, 5);

  const fmtRub = (v: number) =>
    new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", minimumFractionDigits: 0 }).format(v);

  return (
    <AppLayout>
      <div className="space-y-6 p-4 md:p-6 page-transition font-sans">

        {/* Header */}
        <div className="flex justify-between items-center gap-3">
          <div>
            <h1 className="text-xl md:text-2xl font-bold tracking-tight uppercase flex items-center gap-2 font-mono">
              <Activity className="w-5 h-5 md:w-6 md:h-6 text-brand" /> Панель управления
            </h1>
            <p className="text-xs md:text-sm text-muted-foreground mt-1">Статистика и заработок</p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono border ${trafficEnabled ? "bg-success/10 border-success/20 text-success" : "bg-danger/10 border-danger/20 text-danger"}`}>
              <div className={`w-2 h-2 rounded-full ${trafficEnabled ? "bg-success animate-pulse" : "bg-danger"}`} />
              {trafficEnabled ? "Трафик ВКЛ" : "Трафик ВЫКЛ"}
            </span>
          </div>
        </div>

        {/* Верхний блок: Прибыль + Переключатель */}
        <div className="bg-surface border border-line rounded-2xl p-5 md:p-6 shadow-sm">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <p className="text-sm text-secondary font-medium mb-1">Чистая прибыль</p>
              <div className="text-3xl md:text-4xl font-bold text-ink font-mono tracking-tight">
                {loading ? <Skeleton className="h-10 w-32" /> : fmtRub(totalProfit)}
              </div>
            </div>
            <div className="flex bg-subtle rounded-lg p-1 w-full md:w-auto">
              {(["today", "week", "month"] as const).map((p) => (
                <button 
                  key={p}
                  onClick={() => setPeriod(p)} 
                  className={`flex-1 md:flex-none px-4 py-2 text-xs font-mono rounded-md transition-all ${period === p ? "bg-surface text-brand shadow-sm font-bold" : "text-muted hover:text-ink"}`}
                >
                  {p === "today" ? "Сегодня" : p === "week" ? "Неделя" : "Месяц"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Блоки: Качество заявок и Споры */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          
          {/* Конверсия */}
          <div className="bg-surface border border-line rounded-2xl p-5 flex items-center justify-between shadow-sm">
            <div>
              <p className="text-sm text-secondary font-medium mb-1">Конверсия</p>
              <div className="text-2xl font-bold text-ink font-mono">{loading ? <Skeleton className="h-8 w-16" /> : `${conversionRate.toFixed(1)}%`}</div>
            </div>
            <div className="relative w-12 h-12 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90">
                <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="4" fill="transparent" className="text-subtle" />
                <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="4" fill="transparent" 
                  strokeDasharray={125.6} 
                  strokeDashoffset={125.6 - (125.6 * conversionRate) / 100}
                  className="text-brand transition-all duration-1000 ease-out" 
                />
              </svg>
            </div>
          </div>

          {/* Заявки */}
          <div className="bg-surface border border-line rounded-2xl p-5 shadow-sm">
            <p className="text-sm text-secondary font-medium mb-3">Статус заявок</p>
            <div className="flex items-center gap-4">
              <div>
                <p className="text-2xl font-bold text-success font-mono">{confirmedOrders.length}</p>
                <p className="text-xs text-muted">Успешные</p>
              </div>
              <div className="w-px h-8 bg-line" />
              <div>
                <p className="text-2xl font-bold text-danger font-mono">{rejectedOrders.length}</p>
                <p className="text-xs text-muted">Отклонено</p>
              </div>
            </div>
          </div>

          {/* Споры */}
          <div className={`border rounded-2xl p-5 shadow-sm transition-colors ${activeDisputes >= 3 ? "bg-danger/5 border-danger/30" : "bg-surface border-line"}`}>
            <p className="text-sm text-secondary font-medium mb-3 flex items-center justify-between">
              Споры
              {activeDisputes >= 3 ? <AlertTriangle className="w-4 h-4 text-danger" /> : <ShieldCheck className="w-4 h-4 text-success" />}
            </p>
            {activeDisputes === 0 ? (
              <p className="text-sm text-muted">Нет активных споров</p>
            ) : (
              <div>
                <p className={`text-2xl font-bold font-mono ${activeDisputes >= 3 ? "text-danger" : "text-warning"}`}>{activeDisputes}</p>
                <p className={`text-xs mt-1 ${activeDisputes >= 3 ? "text-danger font-medium" : "text-muted"}`}>
                  {activeDisputes >= 3 ? "Внимание! Трафик может быть остановлен." : "Требуется ваше внимание."}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Комиссии */}
        <div className="bg-surface border border-line rounded-2xl p-5 shadow-sm">
          <h3 className="text-sm font-mono text-secondary mb-3 flex items-center gap-2">
            <Percent className="w-4 h-4 text-brand" /> Ваша комиссия по методам
          </h3>
          <div className="flex flex-wrap gap-3">
            {traderCommissions.map(c => (
              <div key={c.method} className="bg-subtle rounded-lg px-3 py-2 border border-line">
                <span className="text-ink text-sm">{c.method}</span>
                <span className="text-brand text-sm ml-2 font-mono font-bold">{c.percent}%</span>
              </div>
            ))}
          </div>
        </div>

        {/* Последние заказы */}
        <div className="bg-surface border border-line rounded-2xl overflow-hidden shadow-sm">
          <div className="p-4 border-b border-line flex justify-between items-center">
            <h2 className="text-base font-bold text-ink flex items-center gap-2 font-mono">
              <Clock className="w-4 h-4 text-brand" /> Последние заказы
            </h2>
            <button onClick={() => setLocation("/orders")} className="flex items-center gap-1 text-xs text-secondary hover:text-brand transition-colors font-medium">
              <Eye className="w-4 h-4" /> <span className="hidden sm:inline">Все заказы</span> <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-subtle">
                <tr className="text-left text-xs text-secondary uppercase tracking-wider font-mono">
                  <th className="p-3">Заказ</th>
                  <th className="p-3">Сумма</th>
                  <th className="p-3">Статус</th>
                  <th className="p-3">Дата</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {loading ? (
                  [...Array(3)].map((_, i) => <tr key={i}><td colSpan={4} className="p-3"><Skeleton className="h-8 w-full" /></td></tr>)
                ) : recentOrders.length === 0 ? (
                  <tr><td colSpan={4} className="p-8 text-center text-muted font-mono text-sm">Нет заказов</td></tr>
                ) : (
                  recentOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-hover transition-colors cursor-pointer" onClick={() => setLocation("/orders")}>
                      <td className="p-3 font-mono text-sm text-body">{order.order_id}</td>
                      <td className="p-3 text-brand font-bold font-mono">{fmtRub(order.amount)}</td>
                      <td className="p-3">
                        <Badge variant="outline" className={`font-mono text-[10px] uppercase px-2 py-0.5 ${
                          order.status === "pending" ? "bg-subtle text-warning border-line"
                          : order.status === "confirmed" ? "bg-subtle text-success border-line"
                          : "bg-subtle text-danger border-line"
                        }`}>
                          {order.status === "pending" ? "Ожидание" : order.status === "confirmed" ? "Успешно" : "Отклонён"}
                        </Badge>
                      </td>
                      <td className="p-3 text-secondary text-sm font-mono">
                        {order.created_at ? format(new Date(order.created_at), "dd.MM HH:mm") : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
