import { useState, useEffect, useCallback } from "react";
import { ArrowDownLeft, ArrowUpRight, History, Clock, Lock, AlertTriangle, Coins, User, X, Copy, Check } from "lucide-react";
import { AppLayout } from "@/components/AppLayout";

const USDT_TO_RUB = 88.5;
const SECURITY_DEPOSIT_USDT = 1000;
const MIN_WITHDRAWAL_USDT = 500;
const MIN_DEPOSIT_USDT = 50;

interface BalanceInfo {
  total: number;
  working: number;
  security: number;
}

interface Transaction {
  id: string;
  type: "deposit" | "withdraw";
  amount: number;
  currency: "RUB" | "USDT";
  status: "completed" | "pending" | "failed";
  createdAt: string;
  destination?: string;
}

const fmtRub = (amount: number) => `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(amount)} ₽`;
const fmtUsdt = (amount: number) => `${new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount)} USDT`;

export default function Wallet() {
  const [balance, setBalance] = useState<BalanceInfo | null>(null);
  const [loadingBalance, setLoadingBalance] = useState(true);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [sessionToken, setSessionToken] = useState<string | null>(null);

  const totalUSDT = balance ? balance.total / USDT_TO_RUB : null;
  const workingRUB = balance?.working ?? 0;
  const workingUSDT = workingRUB / USDT_TO_RUB;
  const securityRUB = balance?.security ?? 0;
  const securityUSDT = securityRUB / USDT_TO_RUB;

  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawMethod, setWithdrawMethod] = useState<"trc20" | "bybit_uid">("trc20");
  const [withdrawAddress, setWithdrawAddress] = useState("");
  const [withdrawError, setWithdrawError] = useState("");
  const [withdrawSuccess, setWithdrawSuccess] = useState("");

  const [showDepositModal, setShowDepositModal] = useState(false);
  const [depositAmount, setDepositAmount] = useState("");
  const [depositMethod, setDepositMethod] = useState<"trc20" | "bybit_uid">("trc20");
  const [depositStep, setDepositStep] = useState<"form" | "instructions">("form");
  const [copied, setCopied] = useState(false);

  // TODO: Эти данные должны приходить из API или переменных окружения сервера
  const DEPOSIT_WALLET_TRC20 = "TRwBqR6S5MvK9XpL2NcFjH7YtG8kVbD3eW";
  const DEPOSIT_BYBIT_UID = "123456789";

  useEffect(() => {
    const token = localStorage.getItem("sessionToken");
    if (token) setSessionToken(token);
  }, []);

  const fetchBalance = useCallback(async () => {
    if (!sessionToken) { setLoadingBalance(false); return; }
    try {
      const res = await fetch("/api/balance", { headers: { "x-session-token": sessionToken } });
      if (!res.ok) throw new Error("Не удалось загрузить баланс");
      const data = await res.json();
      const total = Number(data.total);
      if (!Number.isFinite(total)) throw new Error("Некорректная сумма баланса");
      const security = Number.isFinite(Number(data.security)) ? Number(data.security) : Math.min(SECURITY_DEPOSIT_USDT * USDT_TO_RUB, total);
      const working = Number.isFinite(Number(data.working)) ? Number(data.working) : Math.max(0, total - security);
      setBalance({ total, security, working });
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingBalance(false);
    }
  }, [sessionToken]);

  const fetchTransactions = useCallback(async () => {
    if (!sessionToken) return;
    try {
      const res = await fetch("/api/transactions", { headers: { "x-session-token": sessionToken } });
      const data = await res.json();
      setTransactions(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setTransactions([]);
    }
  }, [sessionToken]);

  useEffect(() => {
    fetchBalance();
    fetchTransactions();
    const interval = setInterval(() => { fetchBalance(); fetchTransactions(); }, 15000);
    return () => clearInterval(interval);
  }, [fetchBalance, fetchTransactions]);

  const canWithdraw = () => {
    const hours = new Date().getHours();
    return hours >= 10 && hours < 24;
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawError("");
    setWithdrawSuccess("");

    if (!canWithdraw()) { setWithdrawError("Вывод средств доступен только с 10:00 до 00:00"); return; }
    const amount = parseFloat(withdrawAmount);
    if (isNaN(amount) || amount <= 0) { setWithdrawError("Введите корректную сумму"); return; }
    if (amount < MIN_WITHDRAWAL_USDT) { setWithdrawError(`Минимальная сумма вывода: ${MIN_WITHDRAWAL_USDT} USDT`); return; }
    if (amount > workingUSDT) { setWithdrawError(`Недостаточно рабочего баланса. Доступно: ${workingUSDT.toFixed(2)} USDT`); return; }
    if (!withdrawAddress.trim()) { setWithdrawError(withdrawMethod === "trc20" ? "Введите TRC-20 адрес кошелька" : "Введите Bybit UID"); return; }

    try {
      const res = await fetch("/api/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-session-token": sessionToken || "" },
        body: JSON.stringify({ amount, address: withdrawAddress, method: withdrawMethod })
      });
      const data = await res.json();
      if (res.ok) {
        setBalance(prev => prev && ({ ...prev, total: Math.max(0, prev.total - amount * USDT_TO_RUB), working: Math.max(0, prev.working - amount * USDT_TO_RUB) }));
        setWithdrawSuccess(`Заявка на вывод ${amount} USDT создана`);
        setWithdrawAmount("");
        setWithdrawAddress("");
        setShowWithdrawModal(false);
        fetchTransactions();
        setTimeout(() => setWithdrawSuccess(""), 4000);
      } else {
        setWithdrawError(data.error || "Ошибка при создании заявки");
      }
    } catch (err) {
      setWithdrawError("Ошибка сети");
    }
  };

  const handleDepositSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(depositAmount);
    if (isNaN(amount) || amount < MIN_DEPOSIT_USDT) {
      alert(`Минимальная сумма пополнения: ${MIN_DEPOSIT_USDT} USDT`);
      return;
    }
    setDepositStep("instructions");
  };

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatAmount = (amount: number, currency: "RUB" | "USDT") =>
    currency === "RUB" ? `${amount.toLocaleString()} ₽` : `${amount.toFixed(2)} USDT`;

  return (
    <AppLayout>
      <div className="space-y-6 p-4 md:p-6 font-sans">
        {withdrawSuccess && (
          <div className="bg-subtle border border-line rounded-lg p-3 text-success text-sm">
            {withdrawSuccess}
          </div>
        )}

        <h1 className="text-2xl font-semibold text-ink font-mono">Баланс</h1>

        <div className="bg-surface border border-line rounded-2xl p-6">
          <p className="text-secondary text-sm mb-1">Общий баланс</p>
          <p className="text-4xl font-bold text-brand font-mono">
            {loadingBalance ? "..." : balance ? fmtRub(balance.total) : "—"}
          </p>
          <p className="text-secondary text-xs mt-2 font-mono">{balance ? fmtUsdt(totalUSDT ?? 0) : "—"}</p>
        </div>

        <div className="bg-surface rounded-2xl p-4 border border-line">
          <div className="flex items-center gap-3">
            <Lock className="w-5 h-5 text-brand flex-shrink-0" />
            <div>
              <p className="text-brand text-sm font-medium">Страховой депозит</p>
              <p className="text-2xl font-bold text-ink mt-0.5 font-mono">{balance ? fmtRub(securityRUB) : "—"}</p>
              <p className="text-secondary text-xs mt-1 font-mono">{balance ? fmtUsdt(securityUSDT) : "—"}</p>
            </div>
          </div>
        </div>

        <div className="bg-surface rounded-2xl p-4 border border-line">
          <p className="text-secondary text-xs mb-1">Рабочий баланс</p>
          <p className="text-3xl font-bold text-success font-mono">{balance ? fmtRub(workingRUB) : "—"}</p>
          <p className="text-secondary text-xs mt-1 font-mono">{balance ? fmtUsdt(workingUSDT) : "—"}</p>
        </div>

        <div className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-secondary">
          Курс: <span className="font-medium text-body font-mono">1 USDT = {USDT_TO_RUB.toLocaleString("ru-RU", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ₽</span>
        </div>

        {workingUSDT <= 0 && totalUSDT !== null && (
          <div className="flex items-center gap-2 p-3 bg-subtle border border-line rounded-lg">
            <AlertTriangle className="w-4 h-4 text-danger flex-shrink-0" />
            <p className="text-danger text-xs">Рабочий баланс исчерпан. Трафик остановлен. Пополните баланс для возобновления работы.</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <button onClick={() => { setShowDepositModal(true); setDepositStep("form"); setDepositAmount(""); }} className="flex items-center justify-center gap-2 p-3 bg-brand text-white font-bold rounded-xl hover:bg-brand-hover transition-colors">
            <ArrowUpRight className="w-4 h-4" /> Пополнить
          </button>
          <button onClick={() => setShowWithdrawModal(true)} className="flex items-center justify-center gap-2 p-3 bg-subtle border border-line rounded-xl text-ink hover:border-brand transition-colors">
            <ArrowDownLeft className="w-4 h-4" /> Вывести USDT
          </button>
        </div>

        {!canWithdraw() && (
          <div className="flex items-center gap-2 p-3 bg-subtle border border-line rounded-lg">
            <Clock className="w-4 h-4 text-warning" />
            <p className="text-warning text-xs">Вывод средств доступен только с 10:00 до 00:00</p>
          </div>
        )}

        <div>
          <h2 className="text-lg font-bold text-ink mb-3 flex items-center gap-2 font-mono">
            <History className="w-4 h-4 text-brand" /> История транзакций
          </h2>
          <div className="space-y-2">
            {transactions.length === 0 ? (
              <p className="text-muted text-sm text-center py-8 font-mono">Нет транзакций</p>
            ) : (
              transactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between p-3 bg-surface rounded-lg border border-line">
                  <div>
                    <p className="text-ink text-sm">{tx.type === "deposit" ? "Пополнение" : "Вывод"}</p>
                    <p className="text-muted text-xs font-mono">
                      {new Date(tx.createdAt).toLocaleString()}
                      {tx.destination && ` • ${tx.destination}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm font-medium font-mono ${tx.type === "deposit" ? "text-success" : "text-danger"}`}>
                      {tx.type === "deposit" ? "+" : "-"}{formatAmount(tx.amount, tx.currency)}
                    </p>
                    <p className={`text-xs font-mono ${tx.status === "completed" ? "text-success" : tx.status === "pending" ? "text-warning" : "text-danger"}`}>
                      {tx.status === "completed" ? "Выполнено" : tx.status === "pending" ? "В обработке" : "Ошибка"}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* TOP-UP MODAL */}
        {showDepositModal && (
          <div className="fixed inset-0 bg-slate-900/25 flex items-center justify-center z-50 p-4" onClick={() => setShowDepositModal(false)}>
            <div className="bg-surface rounded-2xl p-6 w-full max-w-md border border-line" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-ink font-mono">Пополнение баланса</h2>
                <button onClick={() => setShowDepositModal(false)} className="p-1 rounded-lg hover:bg-hover"><X className="w-5 h-5 text-secondary" /></button>
              </div>

              {depositStep === "form" ? (
                <form onSubmit={handleDepositSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm text-body mb-2">Метод пополнения</label>
                    <div className="grid grid-cols-2 gap-2">
                      {(["trc20", "bybit_uid"] as const).map((m) => (
                        <button key={m} type="button" onClick={() => setDepositMethod(m)} className={`p-3 rounded-lg text-xs border transition-all flex flex-col items-center gap-1 ${depositMethod === m ? "bg-subtle border-brand text-brand" : "bg-subtle border-line text-secondary"}`}>
                          {m === "trc20" ? <Coins className="w-4 h-4" /> : <User className="w-4 h-4" />}
                          {m === "trc20" ? "USDT TRC-20" : "Bybit UID"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm text-body mb-1">Сумма пополнения (USDT)</label>
                    <input type="number" value={depositAmount} onChange={e => setDepositAmount(e.target.value)} placeholder={`Минимум ${MIN_DEPOSIT_USDT} USDT`} min={MIN_DEPOSIT_USDT} step={1} className="w-full px-4 py-3 bg-subtle border border-line rounded-lg text-ink focus:outline-none focus:border-brand" required />
                    {depositAmount && parseFloat(depositAmount) >= MIN_DEPOSIT_USDT && (
                      <p className="text-xs text-muted mt-1 font-mono">≈ {(parseFloat(depositAmount) * USDT_TO_RUB).toLocaleString()} ₽ по курсу {USDT_TO_RUB} ₽/USDT</p>
                    )}
                  </div>

                  <div className="flex gap-3">
                    <button type="button" onClick={() => setShowDepositModal(false)} className="flex-1 py-2 bg-subtle text-ink rounded-lg hover:bg-hover">Отмена</button>
                    <button type="submit" className="flex-1 py-2 bg-brand text-white rounded-lg font-bold hover:bg-brand-hover">Продолжить</button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 bg-subtle border border-line rounded-lg text-center">
                    <p className="text-success text-sm font-medium">Заявка создана</p>
                    <p className="text-secondary text-xs mt-1 font-mono">Сумма: <span className="text-brand font-bold">{depositAmount} USDT</span></p>
                  </div>

                  {depositMethod === "trc20" && (
                    <div>
                      <label className="block text-sm text-body mb-1">Кошелёк для перевода (USDT TRC-20)</label>
                      <div className="flex items-center gap-2">
                        <input type="text" value={DEPOSIT_WALLET_TRC20} readOnly className="flex-1 px-4 py-3 bg-subtle border border-line rounded-lg text-body font-mono text-sm" />
                        <button onClick={() => copyText(DEPOSIT_WALLET_TRC20)} className="p-3 rounded-lg bg-subtle text-brand hover:bg-hover transition-colors">
                          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        </button>
                      </div>
                      <p className="text-xs text-muted mt-1">Отправьте ровно <span className="text-brand font-bold">{depositAmount} USDT</span> на указанный адрес в сети TRC-20.</p>
                    </div>
                  )}

                  {depositMethod === "bybit_uid" && (
                    <div>
                      <label className="block text-sm text-body mb-1">UID получателя (Bybit)</label>
                      <div className="flex items-center gap-2">
                        <input type="text" value={DEPOSIT_BYBIT_UID} readOnly className="flex-1 px-4 py-3 bg-subtle border border-line rounded-lg text-brand font-mono text-sm" />
                        <button onClick={() => copyText(DEPOSIT_BYBIT_UID)} className="p-3 rounded-lg bg-subtle text-brand hover:bg-hover transition-colors">
                          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        </button>
                      </div>
                      <p className="text-xs text-muted mt-1">В Bybit: Активы → P2P → Перевод по UID → укажите <span className="text-brand font-bold">{depositAmount} USDT</span> и UID выше.</p>
                    </div>
                  )}

                  <button onClick={() => { setDepositStep("form"); setDepositAmount(""); }} className="w-full py-2 text-muted hover:text-body text-sm transition-colors">Новая заявка</button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* WITHDRAW MODAL */}
        {showWithdrawModal && (
          <div className="fixed inset-0 bg-slate-900/25 flex items-center justify-center z-50 p-4" onClick={() => setShowWithdrawModal(false)}>
            <div className="bg-surface rounded-2xl p-6 w-full max-w-md border border-line" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-xl font-bold text-ink font-mono">Вывод USDT</h2>
                <button onClick={() => setShowWithdrawModal(false)} className="p-1 rounded-lg hover:bg-hover"><X className="w-5 h-5 text-secondary" /></button>
              </div>
              <p className="text-muted text-xs mb-4 font-mono">Минимальная сумма: {MIN_WITHDRAWAL_USDT} USDT • Доступно: {workingUSDT.toFixed(2)} USDT</p>

              <form onSubmit={handleWithdraw} className="space-y-4">
                <div>
                  <label className="block text-sm text-body mb-2">Метод вывода</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(["trc20", "bybit_uid"] as const).map((m) => (
                      <button key={m} type="button" onClick={() => setWithdrawMethod(m)} className={`p-3 rounded-lg text-sm border transition-all ${withdrawMethod === m ? "bg-subtle border-brand text-brand" : "bg-subtle border-line text-secondary"}`}>
                        {m === "trc20" ? "USDT TRC-20" : "Bybit UID"}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-body mb-1">{withdrawMethod === "trc20" ? "Адрес кошелька TRC-20" : "Bybit UID"}</label>
                  <input type="text" value={withdrawAddress} onChange={e => setWithdrawAddress(e.target.value)} placeholder={withdrawMethod === "trc20" ? "T... (TRC-20 адрес)" : "Ваш Bybit UID"} className="w-full px-4 py-3 bg-subtle border border-line rounded-lg text-ink font-mono text-sm focus:outline-none focus:border-brand" required />
                </div>

                <div>
                  <label className="block text-sm text-body mb-1">Сумма (USDT)</label>
                  <input type="number" value={withdrawAmount} onChange={e => setWithdrawAmount(e.target.value)} placeholder={`Минимум ${MIN_WITHDRAWAL_USDT} USDT`} min={MIN_WITHDRAWAL_USDT} step={1} className="w-full px-4 py-3 bg-subtle border border-line rounded-lg text-ink focus:outline-none focus:border-brand" required />
                  {withdrawAmount && parseFloat(withdrawAmount) >= MIN_WITHDRAWAL_USDT && (
                    <p className="text-xs text-muted mt-1 font-mono">≈ {(parseFloat(withdrawAmount) * USDT_TO_RUB).toLocaleString()} ₽</p>
                  )}
                </div>

                {withdrawError && <p className="text-danger text-sm">{withdrawError}</p>}

                <div className="flex gap-3">
                  <button type="button" onClick={() => setShowWithdrawModal(false)} className="flex-1 py-2 bg-subtle text-ink rounded-lg hover:bg-hover">Отмена</button>
                  <button type="submit" className="flex-1 py-2 bg-brand text-white rounded-lg font-bold hover:bg-brand-hover">Вывести</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
