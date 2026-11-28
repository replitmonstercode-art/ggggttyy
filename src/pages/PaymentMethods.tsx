import { useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Copy, Check, Coins, TrendingUp } from "lucide-react";

const USDT_TO_RUB_RATE = 88.5;
const MIN_DEPOSIT_USDT = 50;

export default function PaymentMethods() {
  const [amountUSDT, setAmountUSDT] = useState("");
  const [loading, setLoading] = useState(false);
  const [showWallet, setShowWallet] = useState(false);
  const [copied, setCopied] = useState(false);

  const usdtWallet = "TX5RqLHJbXkLrsrG6YoXkzPRLgfMsVcQKh"; // Замени на свой кошелёк

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const amount = parseFloat(amountUSDT);
    if (isNaN(amount) || amount < MIN_DEPOSIT_USDT) {
      alert(`Минимальная сумма пополнения ${MIN_DEPOSIT_USDT} USDT`);
      return;
    }

    setLoading(true);
    setTimeout(() => {
      setShowWallet(true);
      setLoading(false);
    }, 1000);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const rubAmount = parseFloat(amountUSDT) * USDT_TO_RUB_RATE;
  const formattedRubAmount = isNaN(rubAmount) ? 0 : rubAmount.toLocaleString();

  return (
    <AppLayout>
      <div className="space-y-6 p-6">
        <div className="border-b border-line pb-4">
          <h1 className="text-2xl font-bold tracking-tight font-mono text-ink flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-brand" />
            Пополнение баланса
          </h1>
          <p className="text-sm text-secondary mt-1">
            Пополнение через USDT TRC-20. Курс: 1 USDT = {USDT_TO_RUB_RATE} ₽
          </p>
        </div>

        <div className="glass-premium rounded-xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-subtle">
              <Coins className="w-6 h-6 text-brand" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-ink">USDT (TRC-20)</h2>
              <p className="text-xs text-secondary">Пополнение через USDT в сети TRC-20</p>
            </div>
          </div>

          {!showWallet ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-body mb-2">
                  Сумма пополнения (USDT)
                </label>
                <input
                  type="number"
                  value={amountUSDT}
                  onChange={(e) => setAmountUSDT(e.target.value)}
                  placeholder={`Минимум ${MIN_DEPOSIT_USDT} USDT`}
                  min={MIN_DEPOSIT_USDT}
                  step={1}
                  className="w-full px-4 py-3 bg-subtle border border-line rounded-lg text-ink placeholder:text-muted focus:outline-none focus:border-brand transition-colors"
                  required
                />
                {amountUSDT && parseFloat(amountUSDT) >= MIN_DEPOSIT_USDT && (
                  <div className="mt-2 p-2 bg-subtle rounded-lg">
                    <p className="text-sm text-body">
                      Вы получите: <span className="text-brand font-bold">{formattedRubAmount} ₽</span>
                    </p>
                    <p className="text-xs text-muted">Курс: 1 USDT = {USDT_TO_RUB_RATE} ₽</p>
                  </div>
                )}
                <p className="text-xs text-muted mt-1">
                  Минимальная сумма: {MIN_DEPOSIT_USDT} USDT | Максимальная: 10 000 USDT
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-brand text-white font-bold rounded-lg hover:bg-brand-hover transition-colors disabled:opacity-50"
              >
                {loading ? "Обработка..." : "Продолжить"}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="p-4 bg-subtle border border-line rounded-lg">
                <p className="text-success text-sm text-center">
                  ✅ Заявка на пополнение создана!
                </p>
                <p className="text-secondary text-xs text-center mt-1">
                  Сумма к зачислению: <span className="text-brand font-bold">{formattedRubAmount} ₽</span>
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-body mb-2">
                  Кошелёк для перевода (USDT TRC-20)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={usdtWallet}
                    readOnly
                    className="flex-1 px-4 py-3 bg-subtle border border-line rounded-lg text-ink font-mono text-sm"
                  />
                  <button
                    onClick={() => copyToClipboard(usdtWallet)}
                    className="p-3 rounded-lg bg-subtle text-brand hover:bg-hover transition-colors"
                  >
                    {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                  </button>
                </div>
                <p className="text-xs text-muted mt-2">
                  Отправьте <span className="text-brand font-bold">{amountUSDT} USDT</span> на указанный кошелёк.
                  После получения баланс пополнится автоматически.
                </p>
              </div>

              <div className="p-3 bg-subtle border border-line rounded-lg">
                <p className="text-warning text-xs">
                  ⚠️ Отправляйте ТОЛЬКО USDT (TRC-20). Переводы в других сетях приведут к потере средств.
                </p>
              </div>

              <button
                onClick={() => { setShowWallet(false); setAmountUSDT(""); }}
                className="w-full py-2 text-muted hover:text-body text-sm transition-colors"
              >
                ← Новая заявка
              </button>
            </div>
          )}
        </div>

        <div className="glass-premium rounded-xl p-4">
          <h3 className="text-sm font-semibold text-ink mb-2">📈 Курс конвертации</h3>
          <p className="text-xs text-secondary">
            Актуальный курс: <span className="text-brand">1 USDT = {USDT_TO_RUB_RATE} ₽</span>
          </p>
        </div>
      </div>
    </AppLayout>
  );
}
