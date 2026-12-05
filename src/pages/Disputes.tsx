import { useState, useEffect, useCallback } from "react";
import { SettingsPage } from "@/components/SettingsPage";
import { AlertTriangle, Clock, Search, Eye, CheckCircle, XCircle, ShieldCheck } from "lucide-react";
import { useToast } from "@/components/Toast";

interface Dispute {
  id: number;
  order_id: string;
  amount: number;
  status: string;
  reason?: string;
  resolution?: string;
  created_at: string;
  expires_at?: string;
}

export default function Disputes() {
  const toast = useToast();
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"pending" | "history">("pending");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedDispute, setSelectedDispute] = useState<Dispute | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const token = localStorage.getItem("sessionToken");
    const role = localStorage.getItem("userRole");
    if (token) setSessionToken(token);
    if (role) setUserRole(role);
  }, []);

  // Обновление таймера каждую секунду
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchDisputes = useCallback(async () => {
    if (!sessionToken) { setLoading(false); return; }
    try {
      const res = await fetch(`/api/disputes`, {
        headers: { "x-session-token": sessionToken }
      });
      const data = await res.json();
      setDisputes(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setDisputes([]);
    } finally {
      setLoading(false);
    }
  }, [sessionToken]);

  useEffect(() => {
    fetchDisputes();
    const interval = setInterval(fetchDisputes, 15000);
    return () => clearInterval(interval);
  }, [fetchDisputes]);

  const resolveDispute = async (disputeId: number, inFavorOf: "trader" | "client") => {
    setResolving(true);
    try {
      const res = await fetch("/api/disputes/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-session-token": sessionToken || "" },
        body: JSON.stringify({ disputeId, inFavorOf })
      });
      if (res.ok) {
        toast.success("Спор закрыт", `Решение в пользу ${inFavorOf === "trader" ? "трейдера" : "клиента"}`);
        fetchDisputes();
        setShowDetails(false);
      } else {
        const data = await res.json();
        toast.error("Ошибка", data.error || "Не удалось закрыть спор");
      }
    } catch (err) {
      toast.error("Ошибка сети", "Попробуйте позже");
    } finally {
      setResolving(false);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  };

  const getTimeLeft = (expiresAt?: string) => {
    if (!expiresAt) return "—";
    const diff = new Date(expiresAt).getTime() - now;
    if (diff <= 0) return "Истекло";
    const mins = Math.floor(diff / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const filteredDisputes = disputes
    .filter(d => activeTab === "pending" ? d.status === "open" : d.status !== "open")
    .filter(d => d.order_id.toLowerCase().includes(searchQuery.toLowerCase()));

  const pendingCount = disputes.filter(d => d.status === "open").length;
  const isAdminOrOwner = userRole === "admin" || userRole === "owner";

  if (loading) {
    return <SettingsPage><div className="p-6 text-ink font-mono">Загрузка...</div></SettingsPage>;
  }

  return (
    <SettingsPage>
      <div className="space-y-4 font-sans">
        <div className="flex justify-between items-center gap-3">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-ink font-mono flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 md:w-6 md:h-6 text-brand" /> Апелляции
              {pendingCount > 0 && <span className="bg-danger text-white text-xs px-2 py-0.5 rounded-full">{pendingCount}</span>}
            </h1>
            <p className="text-muted text-xs md:text-sm mt-0.5">
              {isAdminOrOwner ? "Управление спорами между трейдерами и клиентами" : "Ваши активные споры. Решение принимает администратор."}
            </p>
          </div>
        </div>

        <div className="flex gap-2 border-b border-line">
          <button onClick={() => setActiveTab("pending")} className={`px-4 py-2 text-sm font-medium transition-all ${activeTab === "pending" ? "text-brand border-b-2 border-brand" : "text-muted hover:text-body"}`}>
            Активные {pendingCount > 0 && <span className="ml-1 bg-danger text-white text-[10px] px-1.5 py-0.5 rounded-full">{pendingCount}</span>}
          </button>
          <button onClick={() => setActiveTab("history")} className={`px-4 py-2 text-sm font-medium transition-all ${activeTab === "history" ? "text-brand border-b-2 border-brand" : "text-muted hover:text-body"}`}>
            История
          </button>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Поиск по ID заказа..." className="pl-9 pr-4 py-2.5 bg-subtle border border-line rounded-lg text-ink text-sm w-full focus:outline-none focus:border-brand" />
        </div>

        <div className="space-y-2">
          {filteredDisputes.length === 0 ? (
            <div className="text-center py-12"><p className="text-muted font-mono">Нет апелляций</p></div>
          ) : (
            filteredDisputes.map((dispute) => (
              <div key={dispute.id} className="bg-surface rounded-xl border border-line p-3 md:p-4 hover:border-brand/30 transition-all">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={`w-2 h-2 rounded-full ${dispute.status === "open" ? "bg-warning animate-pulse" : dispute.status === "resolved_trader" ? "bg-success" : "bg-danger"}`} />
                    <div>
                      <p className="text-ink font-mono text-sm">{dispute.order_id}</p>
                      <p className="text-muted text-xs">{formatDate(dispute.created_at)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-right">
                      <p className="text-ink font-bold text-sm font-mono">{dispute.amount.toLocaleString()} ₽</p>
                    </div>
                    {dispute.status === "open" ? (
                      <div className="bg-subtle text-warning text-xs px-2 py-1 rounded-full flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {getTimeLeft(dispute.expires_at)}
                      </div>
                    ) : dispute.status === "resolved_trader" ? (
                      <div className="bg-subtle text-success text-xs px-2 py-1 rounded-full flex items-center gap-1"><CheckCircle className="w-3 h-3" /> В пользу трейдера</div>
                    ) : (
                      <div className="bg-subtle text-danger text-xs px-2 py-1 rounded-full flex items-center gap-1"><XCircle className="w-3 h-3" /> В пользу клиента</div>
                    )}
                    <button onClick={() => { setSelectedDispute(dispute); setShowDetails(true); }} className="p-1.5 hover:bg-hover rounded-lg transition-colors"><Eye className="w-4 h-4 text-muted hover:text-brand" /></button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {showDetails && selectedDispute && (
          <div className="fixed inset-0 bg-slate-900/25 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4" onClick={() => setShowDetails(false)}>
            <div className="bg-surface rounded-t-2xl sm:rounded-2xl p-6 w-full sm:max-w-md border border-line max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="w-10 h-1 bg-subtle rounded-full mx-auto mb-4 sm:hidden" />
              <h2 className="text-xl font-bold text-ink mb-4 flex items-center gap-2 font-mono"><AlertTriangle className="w-5 h-5 text-brand" /> Детали апелляции</h2>
              <div className="space-y-3">
                <div className="flex justify-between"><span className="text-muted">Заказ:</span><span className="text-ink font-mono">{selectedDispute.order_id}</span></div>
                <div className="flex justify-between"><span className="text-muted">Сумма:</span><span className="text-ink font-bold font-mono">{selectedDispute.amount.toLocaleString()} ₽</span></div>
                <div className="flex justify-between"><span className="text-muted">Создана:</span><span className="text-ink font-mono">{formatDate(selectedDispute.created_at)}</span></div>
                {selectedDispute.reason && (
                  <div className="border-t border-line pt-2">
                    <p className="text-muted text-sm mb-1">Причина:</p>
                    <p className="text-ink text-sm">{selectedDispute.reason}</p>
                  </div>
                )}
                {selectedDispute.resolution && (
                  <div className="border-t border-line pt-2">
                    <p className="text-muted text-sm mb-1">Решение:</p>
                    <p className="text-ink text-sm">{selectedDispute.resolution}</p>
                  </div>
                )}
              </div>
              
              {selectedDispute.status === "open" && (
                <div className="mt-6 space-y-2">
                  {isAdminOrOwner ? (
                    <>
                      <button 
                        onClick={() => resolveDispute(selectedDispute.id, "trader")} 
                        disabled={resolving} 
                        className="w-full py-3 bg-subtle text-success rounded-lg font-bold hover:bg-hover transition-colors flex items-center justify-center gap-2"
                      >
                        <ShieldCheck className="w-4 h-4" /> В пользу трейдера
                      </button>
                      <button 
                        onClick={() => resolveDispute(selectedDispute.id, "client")} 
                        disabled={resolving} 
                        className="w-full py-3 bg-subtle text-danger rounded-lg font-bold hover:bg-hover transition-colors flex items-center justify-center gap-2"
                      >
                        <XCircle className="w-4 h-4" /> В пользу клиента
                      </button>
                    </>
                  ) : (
                    <button 
                      onClick={() => resolveDispute(selectedDispute.id, "client")} 
                      disabled={resolving} 
                      className="w-full py-3 bg-subtle text-danger rounded-lg font-bold hover:bg-hover transition-colors flex items-center justify-center gap-2"
                    >
                      <XCircle className="w-4 h-4" /> Закрыть в пользу клиента
                    </button>
                  )}
                </div>
              )}
              <button onClick={() => setShowDetails(false)} className="w-full mt-3 py-3 bg-subtle text-ink rounded-lg font-bold">Закрыть</button>
            </div>
          </div>
        )}
      </div>
    </SettingsPage>
  );
}
