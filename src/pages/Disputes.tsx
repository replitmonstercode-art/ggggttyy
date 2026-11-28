import { useState, useEffect, useCallback } from "react";
import { SettingsPage } from "@/components/SettingsPage";
import { 
  AlertTriangle, Clock, CheckCircle, XCircle, 
  Search, Eye, Volume2, VolumeX
} from "lucide-react";

interface Dispute {
  id: string;
  orderId: string;
  amount: number;
  currency: string;
  cardLast4: string;
  cardBank: string;
  customerName: string;
  reason: string;
  createdAt: string;
  timeLeft: number;
  status: "pending" | "resolved_trader" | "resolved_client";
  resolution?: string;
}

export default function Disputes() {
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"pending" | "history">("pending");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedDispute, setSelectedDispute] = useState<Dispute | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [newDisputeAlert, setNewDisputeAlert] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("sessionToken");
    if (token) setSessionToken(token);
  }, []);

  const playSound = (type: "newDispute" | "timeout" | "resolved") => {
    if (!soundEnabled) return;
    const audio = new Audio();
    if (type === "newDispute") {
      audio.src = "https://www.soundjay.com/misc/sounds/bell-ringing-05.mp3";
    } else if (type === "timeout") {
      audio.src = "https://www.soundjay.com/misc/sounds/failed-01.mp3";
    } else {
      audio.src = "https://www.soundjay.com/misc/sounds/approved-01.mp3";
    }
    audio.volume = 0.5;
    audio.play().catch(e => console.log("Audio play failed", e));
  };

  const fetchDisputes = useCallback(async () => {
    if (!sessionToken) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`/api/disputes?status=${activeTab}`, {
        headers: { "x-session-token": sessionToken }
      });
      const data = await res.json();
      setDisputes(Array.isArray(data) ? data : []);
      
      // Проверка новых споров
      const pendingCount = data.filter((d: Dispute) => d.status === "pending").length;
      if (pendingCount > 0 && soundEnabled) {
        setNewDisputeAlert(true);
        playSound("newDispute");
        setTimeout(() => setNewDisputeAlert(false), 5000);
      }
    } catch (err) {
      console.error(err);
      setDisputes([]);
    } finally {
      setLoading(false);
    }
  }, [sessionToken, activeTab, soundEnabled]);

  useEffect(() => {
    fetchDisputes();
    const interval = setInterval(fetchDisputes, 30000);
    return () => clearInterval(interval);
  }, [fetchDisputes]);

  // Таймер обратного отсчёта (обновляется каждую секунду)
  useEffect(() => {
    const timer = setInterval(() => {
      setDisputes(prev => prev.map(dispute => {
        if (dispute.status !== "pending") return dispute;
        const newTimeLeft = dispute.timeLeft - 1;
        if (newTimeLeft <= 0) {
          playSound("timeout");
          return { 
            ...dispute, 
            status: "resolved_client", 
            timeLeft: 0,
            resolution: "Автоматически решён в пользу клиента по истечении 15 минут"
          };
        }
        return { ...dispute, timeLeft: newTimeLeft };
      }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const resolveForClient = async (disputeId: string, amount: number, currency: string) => {
    setResolving(true);
    try {
      const res = await fetch("/api/disputes/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-session-token": sessionToken || "" },
        body: JSON.stringify({ disputeId, inFavorOf: "client" })
      });
      if (res.ok) {
        playSound("resolved");
        fetchDisputes();
        setShowDetails(false);
        alert(`Спор закрыт в пользу клиента. Сумма ${amount} ${currency} списана с вашего баланса.`);
      } else {
        alert("Ошибка при закрытии спора");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setResolving(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const filteredDisputes = disputes.filter(d =>
    d.orderId.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.customerName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const pendingCount = disputes.filter(d => d.status === "pending").length;

  if (loading) {
    return (
      <SettingsPage>
        <div className="p-6 text-ink">Загрузка...</div>
      </SettingsPage>
    );
  }

  return (
    <SettingsPage>
      <div className="space-y-4">
        <div className="flex justify-between items-center gap-3">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-ink font-mono flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 md:w-6 md:h-6 text-brand" />
              Апелляции
              {pendingCount > 0 && (
                <span className="bg-danger text-white text-xs px-2 py-0.5 rounded-full">
                  {pendingCount}
                </span>
              )}
            </h1>
            <p className="text-muted text-xs md:text-sm mt-0.5">
              На решение апелляции даётся 15 минут. При проигрыше сумма списывается с баланса.
            </p>
          </div>
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`p-2 rounded-lg transition-colors ${soundEnabled ? "bg-subtle text-brand" : "bg-subtle text-muted"}`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>

        {newDisputeAlert && (
          <div className="bg-subtle border border-line rounded-lg p-3 animate-pulse">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-danger" />
              <span className="text-ink text-sm">Новая апелляция! Требуется внимание.</span>
            </div>
          </div>
        )}

        <div className="flex gap-2 border-b border-line">
          <button
            onClick={() => setActiveTab("pending")}
            className={`px-4 py-2 text-sm font-medium transition-all ${activeTab === "pending" ? "text-brand border-b-2 border-brand" : "text-muted hover:text-body"}`}
          >
            Активные
            {pendingCount > 0 && (
              <span className="ml-2 bg-danger text-white text-[10px] px-1.5 py-0.5 rounded-full">
                {pendingCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab("history")}
            className={`px-4 py-2 text-sm font-medium transition-all ${activeTab === "history" ? "text-brand border-b-2 border-brand" : "text-muted hover:text-body"}`}
          >
            История
          </button>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Поиск по ID заказа, плательщику..."
            className="pl-9 pr-4 py-2.5 bg-subtle border border-line rounded-lg text-ink text-sm w-full focus:outline-none focus:border-brand"
          />
        </div>

        <div className="space-y-2">
          {filteredDisputes.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted">Нет апелляций</p>
            </div>
          ) : (
            filteredDisputes.map((dispute) => (
              <div
                key={dispute.id}
                className={`bg-surface rounded-xl border p-3 md:p-4 transition-all ${
                  dispute.status === "pending" 
                    ? "border-line hover:border-brand/30" 
                    : dispute.status === "resolved_trader" 
                      ? "border-line" 
                      : "border-line"
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={`w-2 h-2 rounded-full ${
                      dispute.status === "pending" ? "bg-warning animate-pulse" :
                      dispute.status === "resolved_trader" ? "bg-success" : "bg-danger"
                    }`} />
                    <div>
                      <p className="text-ink font-mono text-sm">{dispute.orderId}</p>
                      <p className="text-muted text-xs hidden md:block">
                        {dispute.customerName} • {dispute.cardBank} ••{dispute.cardLast4}
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <div className="text-right">
                      <p className="text-ink font-bold text-sm">{dispute.amount} {dispute.currency}</p>
                      <p className="text-muted text-xs hidden sm:block">{formatDate(dispute.createdAt)}</p>
                    </div>
                    {dispute.status === "pending" && (
                      <div className="bg-subtle text-warning text-xs px-2 py-1 rounded-full flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatTime(dispute.timeLeft)}
                      </div>
                    )}
                    {dispute.status === "resolved_trader" && (
                      <div className="bg-subtle text-success text-xs px-2 py-1 rounded-full hidden sm:block">
                        Решён в пользу трейдера
                      </div>
                    )}
                    {dispute.status === "resolved_client" && (
                      <div className="bg-subtle text-danger text-xs px-2 py-1 rounded-full hidden sm:block">
                        Решён в пользу клиента
                      </div>
                    )}
                    <button
                      onClick={() => {
                        setSelectedDispute(dispute);
                        setShowDetails(true);
                      }}
                      className="p-1.5 hover:bg-hover rounded-lg transition-colors"
                    >
                      <Eye className="w-4 h-4 text-muted hover:text-brand" />
                    </button>
                  </div>
                </div>
                
                {/* Mobile additional info */}
                <div className="sm:hidden flex justify-between items-center mt-2 pt-2 border-t border-line">
                  <p className="text-muted text-xs">{dispute.customerName} • {dispute.cardBank} ••{dispute.cardLast4}</p>
                  {dispute.status === "resolved_trader" && (
                    <span className="text-success text-xs">Решён в пользу трейдера</span>
                  )}
                  {dispute.status === "resolved_client" && (
                    <span className="text-danger text-xs">Решён в пользу клиента</span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {showDetails && selectedDispute && (
          <div className="fixed inset-0 bg-slate-900/25 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4" onClick={() => setShowDetails(false)}>
            <div className="bg-surface rounded-t-2xl sm:rounded-2xl p-6 w-full sm:max-w-md border border-brand/20 max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="w-10 h-1 bg-subtle rounded-full mx-auto mb-4 sm:hidden" />
              <h2 className="text-xl font-bold text-ink mb-4 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-brand" />
                Детали апелляции
              </h2>
              <div className="space-y-3">
                <div className="flex justify-between"><span className="text-muted">Заказ:</span><span className="text-ink font-mono">{selectedDispute.orderId}</span></div>
                <div className="flex justify-between"><span className="text-muted">Сумма:</span><span className="text-ink font-bold">{selectedDispute.amount} {selectedDispute.currency}</span></div>
                <div className="flex justify-between"><span className="text-muted">Карта:</span><span className="text-ink">{selectedDispute.cardBank} ••{selectedDispute.cardLast4}</span></div>
                <div className="flex justify-between"><span className="text-muted">Плательщик:</span><span className="text-ink">{selectedDispute.customerName}</span></div>
                <div className="flex justify-between"><span className="text-muted">Создана:</span><span className="text-ink">{formatDate(selectedDispute.createdAt)}</span></div>
                {selectedDispute.status === "pending" && (
                  <div className="flex justify-between"><span className="text-muted">Осталось:</span><span className="text-warning font-mono">{formatTime(selectedDispute.timeLeft)}</span></div>
                )}
                <div className="border-t border-line pt-2">
                  <p className="text-muted text-sm mb-1">Причина:</p>
                  <p className="text-ink text-sm">{selectedDispute.reason}</p>
                </div>
                {selectedDispute.resolution && (
                  <div className="border-t border-line pt-2">
                    <p className="text-muted text-sm mb-1">Решение:</p>
                    <p className="text-ink text-sm">{selectedDispute.resolution}</p>
                  </div>
                )}
              </div>
              {selectedDispute.status === "pending" && (
                <button
                  onClick={() => resolveForClient(selectedDispute.id, selectedDispute.amount, selectedDispute.currency)}
                  disabled={resolving}
                  className="w-full mt-6 py-3 bg-subtle text-danger rounded-lg font-bold hover:bg-hover transition-colors"
                >
                  {resolving ? "Обработка..." : "Закрыть в пользу клиента"}
                </button>
              )}
              <button onClick={() => setShowDetails(false)} className="w-full mt-3 py-3 bg-subtle text-ink rounded-lg font-bold">Закрыть</button>
            </div>
          </div>
        )}
      </div>
    </SettingsPage>
  );
}
