import { useState, useEffect, useCallback } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Search, Clock, CheckCircle, XCircle, Eye, Download } from "lucide-react";
import { format, isToday, isYesterday, isThisWeek, subWeeks } from "date-fns";
import { api } from "@/lib/api";

interface Order {
  id: number;
  order_id: string;
  amount: number;
  status: string;
  created_at: string;
}

export default function Orders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [period, setPeriod] = useState<"today" | "yesterday" | "week" | "lastWeek" | "all">("today");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchOrders = useCallback(async () => {
    try {
      const data = await api.getRecentOrders();
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(fetchOrders, 15000);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  const filterByPeriod = (order: Order) => {
    if (!order.created_at) return false;
    const orderDate = new Date(order.created_at);
    const now = new Date();

    switch(period) {
      case "today": return isToday(orderDate);
      case "yesterday": return isYesterday(orderDate);
      case "week": return isThisWeek(orderDate, { weekStartsOn: 1 });
      case "lastWeek": {
        const lastWeekStart = subWeeks(now, 1);
        return orderDate >= lastWeekStart && orderDate < subWeeks(now, 0); 
      }
      case "all": return true;
      default: return true;
    }
  };

  const filteredOrders = orders
    .filter(order => filterByPeriod(order))
    .filter(order => 
      order.order_id.toLowerCase().includes(searchQuery.toLowerCase())
    );

  const exportToCSV = () => {
    const headers = ["ID заказа", "Сумма", "Статус", "Дата создания"];
    const rows = filteredOrders.map(order => [
      order.order_id,
      order.amount.toString(),
      order.status === "pending" ? "Ожидание" : order.status === "confirmed" ? "Подтверждён" : "Отклонён",
      new Date(order.created_at).toLocaleString("ru-RU")
    ]);
    const csvContent = [headers, ...rows].map(row => row.join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `orders_${period}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getStatusIcon = (status: string) => {
    switch(status) {
      case "pending": return <Clock className="w-3.5 h-3.5 text-warning" />;
      case "confirmed": return <CheckCircle className="w-3.5 h-3.5 text-success" />;
      case "rejected": return <XCircle className="w-3.5 h-3.5 text-danger" />;
      default: return null;
    }
  };

  const getStatusText = (status: string) => {
    switch(status) {
      case "pending": return "Ожидание";
      case "confirmed": return "Успешно";
      case "rejected": return "Отклонён";
      default: return status;
    }
  };

  const getStatusColor = (status: string) => {
    switch(status) {
      case "pending": return "bg-subtle text-warning border border-line";
      case "confirmed": return "bg-subtle text-success border border-line";
      case "rejected": return "bg-subtle text-danger border border-line";
      default: return "bg-subtle text-muted border border-line";
    }
  };

  const formatDate = (dateStr: string) => {
    return format(new Date(dateStr), "dd.MM.yyyy HH:mm");
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="p-6 text-ink font-mono">Загрузка...</div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-4 p-4 md:p-6">
        <div className="flex justify-between items-center gap-3">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-ink font-mono">Заявки</h1>
            <p className="text-muted text-xs md:text-sm mt-0.5">История ваших платежей</p>
          </div>
          <button
            onClick={exportToCSV}
            className="flex items-center gap-1.5 px-3 py-2 bg-brand text-white rounded-lg font-bold hover:bg-brand-hover transition-colors text-sm flex-shrink-0"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">CSV</span>
          </button>
        </div>

        <div className="space-y-3">
          <div className="flex gap-2 flex-wrap">
            {[
              { value: "today", label: "Сегодня" },
              { value: "yesterday", label: "Вчера" },
              { value: "week", label: "Неделя" },
              { value: "lastWeek", label: "Прош. неделя" },
              { value: "all", label: "Все" },
            ].map((p) => (
              <button
                key={p.value}
                onClick={() => setPeriod(p.value as any)}
                className={`px-3 py-1.5 text-xs md:text-sm rounded-lg transition-all font-mono ${period === p.value ? "bg-brand text-white" : "bg-subtle text-secondary hover:bg-hover"}`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск по ID заказа..."
              className="pl-9 pr-4 py-2.5 bg-subtle border border-line rounded-lg text-ink text-sm w-full focus:outline-none focus:border-brand"
            />
          </div>
        </div>

        <div className="space-y-2">
          {filteredOrders.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted font-mono">Нет заявок за выбранный период</p>
            </div>
          ) : (
            filteredOrders.map((order) => (
              <div key={order.id} className="bg-surface rounded-xl border border-line p-3 md:p-4 hover:border-brand/30 transition-all">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 md:gap-3 min-w-0">
                    <div className="min-w-0">
                      <p className="text-ink font-mono text-xs md:text-sm truncate">{order.order_id}</p>
                      <p className="text-muted text-xs font-mono">{formatDate(order.created_at)}</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2 md:gap-4 flex-shrink-0">
                    <div className="text-right">
                      <p className="text-ink font-bold text-sm font-mono">{order.amount.toLocaleString()} ₽</p>
                    </div>
                    <div className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(order.status)} flex items-center gap-1`}>
                      {getStatusIcon(order.status)}
                      <span className="hidden md:inline">{getStatusText(order.status)}</span>
                    </div>
                    <button
                      onClick={() => {
                        setSelectedOrder(order);
                        setShowDetails(true);
                      }}
                      className="p-1.5 md:p-2 hover:bg-hover rounded-lg transition-colors"
                    >
                      <Eye className="w-4 h-4 text-muted hover:text-brand" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {showDetails && selectedOrder && (
          <div className="fixed inset-0 bg-slate-900/25 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4" onClick={() => setShowDetails(false)}>
            <div className="bg-surface rounded-t-2xl sm:rounded-2xl p-6 w-full sm:max-w-md border border-brand/20 max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="w-10 h-1 bg-subtle rounded-full mx-auto mb-4 sm:hidden" />
              <h2 className="text-xl font-bold text-ink mb-4 font-mono">Детали заявки</h2>
              <div className="space-y-3">
                <div className="flex justify-between"><span className="text-muted">ID заявки:</span><span className="text-ink font-mono text-sm">{selectedOrder.order_id}</span></div>
                <div className="flex justify-between"><span className="text-muted">Сумма:</span><span className="text-ink font-bold font-mono">{selectedOrder.amount.toLocaleString()} ₽</span></div>
                <div className="flex justify-between"><span className="text-muted">Создана:</span><span className="text-ink font-mono">{formatDate(selectedOrder.created_at)}</span></div>
                <div className="flex justify-between"><span className="text-muted">Статус:</span>
                  <span className={`flex items-center gap-1 px-2 py-1 rounded text-xs ${getStatusColor(selectedOrder.status)}`}>
                    {getStatusIcon(selectedOrder.status)}{getStatusText(selectedOrder.status)}
                  </span>
                </div>
              </div>
              <button onClick={() => setShowDetails(false)} className="w-full mt-6 py-3 bg-brand text-white rounded-lg font-bold">Закрыть</button>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
