import { useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { CreditCard, Plus, Trash2, Search, X } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";
import { usePlatformStore } from "@/context/PlatformStore";
import { METHODS, BANKS_RF, SBP_BANKS, BANKS_TJ, BANKS_UZ } from "@/lib/dictionaries";
import { api } from "@/lib/api";

export default function MyCards() {
  const toast = useToast();
  const { cards: rekvizits, refreshData } = usePlatformStore();
  const [showModal, setShowModal] = useState(false);
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  // Состояние формы
  const [method, setMethod] = useState("cards_rf");
  const [bank, setBank] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [holderName, setHolderName] = useState("");
  const [phone, setPhone] = useState("");
  const [minAmount, setMinAmount] = useState(100);
  const [maxAmount, setMaxAmount] = useState(100000);
  const [dailyLimit, setDailyLimit] = useState(500000);
  const [paymentsPerMinute, setPaymentsPerMinute] = useState(5);
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduleStart, setScheduleStart] = useState("00:00");
  const [scheduleEnd, setScheduleEnd] = useState("23:59");

  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; id: number; name: string }>({
    open: false, id: 0, name: ""
  });

  const resetForm = () => {
    setStep(1); setError(""); setMethod("cards_rf"); setBank(""); setCardNumber(""); setHolderName("");
    setPhone(""); setMinAmount(100); setMaxAmount(100000); setDailyLimit(500000); setPaymentsPerMinute(5);
    setScheduleEnabled(false); setScheduleStart("00:00"); setScheduleEnd("23:59");
  };

  const handleAdd = () => { setShowModal(true); resetForm(); };

  // Получить список банков в зависимости от метода
  const getBankList = () => {
    if (method === "sbp") return SBP_BANKS;
    if (method === "transgran_tj") return BANKS_TJ;
    if (method === "transgran_uz") return BANKS_UZ;
    return BANKS_RF;
  };

  const nextStep = () => {
    if (step === 1) {
      if (!method) { setError("Выберите метод"); return; }
      setStep(2); setError("");
      return;
    }

    if (step === 2) {
      // Проверка для СБП (телефон)
      if (method === "sbp") {
        if (!bank) { setError("Выберите банк"); return; }
        if (!phone) { setError("Введите номер телефона"); return; }
        
        const digitsOnly = phone.replace(/\D/g, "");
        if (digitsOnly.length < 10) {
          setError("Номер телефона должен содержать минимум 10 цифр");
          return;
        }
      } 
      // Проверка для карт (номер карты и ФИО)
      else {
        if (!bank) { setError("Выберите банк"); return; }
        if (!cardNumber) { setError("Введите номер карты"); return; }
        if (!holderName) { setError("Введите имя держателя"); return; }

        const cardDigits = cardNumber.replace(/\D/g, "");
        if (cardDigits.length < 16 || cardDigits.length > 19) {
          setError("Номер карты должен содержать от 16 до 19 цифр");
          return;
        }

        const nameParts = holderName.trim().split(/\s+/);
        if (nameParts.length < 2) {
          setError("Введите имя и фамилию (как на карте)");
          return;
        }
      }
      
      setStep(3); 
      setError("");
    }
  };

  const prevStep = () => { setStep(step - 1); setError(""); };

  const saveRekvizit = async () => {
    try {
      await api.addCard({
        method,
        bankName: bank,
        cardNumber: cardNumber || null,
        holderName: holderName || null,
        phone: phone || null,
        minAmount,
        maxAmount,
        dailyLimit,
        paymentsPerMinute,
        intervalMin: 1,
        intervalMax: 10,
        scheduleEnabled,
        scheduleStart,
        scheduleEnd
      });

      toast.success("Реквизит добавлен", "Готов к приёму платежей");
      setShowModal(false);
      await refreshData();
    } catch (err: any) {
      setError(err.message || "Ошибка сохранения");
    }
  };

  const toggleActive = (id: number) => {
    toast.warning("В разработке", "Функция появится позже");
  };

  const requestDelete = (id: number, name: string) => {
    setDeleteConfirm({ open: true, id, name });
  };

  const confirmDelete = () => {
    setDeleteConfirm({ open: false, id: 0, name: "" });
    toast.error("В разработке", "Удаление появится позже");
  };

  const filteredRekvizits = rekvizits.filter(r =>
    !searchQuery || r.bank_name.toLowerCase().includes(searchQuery.toLowerCase()) || r.card_number?.includes(searchQuery)
  );

  const inputCls = "w-full px-4 py-2.5 bg-subtle border border-line rounded-xl text-ink focus:outline-none focus:border-brand transition-colors text-sm";
  const selectCls = "w-full px-4 py-2.5 bg-subtle border border-line rounded-xl text-ink focus:outline-none focus:border-brand transition-colors text-sm";
  const labelCls = "block text-xs text-secondary uppercase tracking-wider mb-1.5 font-mono";

  return (
    <AppLayout>
      <div className="space-y-4 p-4 md:p-6">
        <div className="flex justify-between items-center gap-3">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-ink font-mono">Реквизиты</h1>
            <p className="text-muted text-xs md:text-sm mt-0.5">Управление методами приёма платежей</p>
          </div>
          <button onClick={handleAdd} className="flex items-center gap-1.5 px-4 py-2 bg-brand text-white rounded-lg font-bold hover:bg-brand-hover transition-colors text-sm">
            <Plus className="w-4 h-4" /> Добавить реквизит
          </button>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Поиск реквизитов..."
            className="w-full pl-9 pr-4 py-2 bg-surface border border-line rounded-lg text-ink text-sm focus:outline-none focus:border-brand"
          />
        </div>

        <div className="space-y-3">
          {filteredRekvizits.map((item) => (
            <div key={item.id} className="bg-surface rounded-xl border border-brand/25 p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-subtle flex items-center justify-center">
                    <CreditCard className="w-5 h-5 text-brand" />
                  </div>
                  <div>
                    <h3 className="text-ink font-semibold">{item.bank_name}</h3>
                    <p className="text-muted text-xs">{item.method} &bull; {item.card_number ? `****${item.card_number.slice(-4)}` : ""}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleActive(item.id)}
                    className="px-2.5 py-1 text-[10px] font-mono rounded-lg border border-line text-success bg-subtle"
                  >
                    {item.is_active ? "Активен" : "Неактивен"}
                  </button>
                  <button
                    onClick={() => requestDelete(item.id, item.bank_name)}
                    className="p-1.5 hover:bg-hover rounded-lg transition-colors text-muted hover:text-danger"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}

          {filteredRekvizits.length === 0 && (
            <div className="text-center py-16">
              <div className="w-16 h-16 rounded-2xl bg-subtle flex items-center justify-center mx-auto mb-4">
                <CreditCard className="w-8 h-8 text-muted" />
              </div>
              <p className="text-secondary font-medium">{searchQuery ? "Ничего не найдено" : "Нет реквизитов"}</p>
              {!searchQuery && (
                <button onClick={handleAdd} className="mt-3 px-4 py-2 bg-brand text-white rounded-lg text-sm font-bold hover:bg-brand-hover transition-colors">
                  Добавить первый реквизит
                </button>
              )}
            </div>
          )}
        </div>

        {showModal && (
          <div className="fixed inset-0 bg-slate-900/25 flex items-center justify-center z-50 p-4" onClick={() => setShowModal(false)}>
            <div className="bg-surface rounded-2xl p-6 w-full max-w-lg border border-brand/20 max-h-[90vh] overflow-y-auto shadow-2xl" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-xl font-bold text-ink font-mono">Добавить реквизит</h2>
                  <p className="text-muted text-xs mt-0.5">Шаг {step} из 3</p>
                </div>
                <button onClick={() => setShowModal(false)} className="text-muted hover:text-body transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {step === 1 && (
                <div>
                  <p className="text-secondary text-sm mb-4">Выберите метод</p>
                  <div className="grid grid-cols-2 gap-3 mb-6">
                    {METHODS.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => setMethod(m.id)}
                        className={`p-4 rounded-xl text-center transition-all border ${
                          method === m.id ? "bg-brand/10 border-brand" : "bg-subtle border-line hover:border-strong"
                        }`}
                      >
                        <p className="text-ink text-sm font-medium">{m.label}</p>
                      </button>
                    ))}
                  </div>
                  {error && <p className="text-danger text-sm bg-subtle border border-line rounded-lg px-3 py-2 mb-3">{error}</p>}
                  <button onClick={nextStep} className="w-full py-3 bg-brand text-white rounded-xl font-bold hover:bg-brand-hover transition-colors">Далее</button>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-3">
                  <p className="text-secondary text-sm mb-1">Введите реквизиты</p>

                  <div>
                    <label className={labelCls}>Банк</label>
                    <select value={bank} onChange={(e) => setBank(e.target.value)} className={selectCls}>
                      <option value="">Выберите банк</option>
                      {getBankList().map(b => <option key={b}>{b}</option>)}
                    </select>
                  </div>

                  {method === "sbp" ? (
                    <div>
                      <label className={labelCls}>Номер телефона</label>
                      <input 
                        type="tel" 
                        value={phone} 
                        onChange={(e) => {
                          const raw = e.target.value.replace(/[^\d+]/g, "");
                          setPhone(raw);
                        }} 
                        placeholder="+79991234567" 
                        className={inputCls} 
                      />
                      <p className="text-muted text-xs mt-1">Минимум 10 цифр</p>
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className={labelCls}>Номер карты</label>
                        <input 
                          type="text" 
                          inputMode="numeric"
                          value={cardNumber} 
                          onChange={(e) => {
                            const raw = e.target.value.replace(/\D/g, "");
                            setCardNumber(raw);
                          }} 
                          placeholder="1234 5678 9012 3456" 
                          className={inputCls} 
                          maxLength={19}
                        />
                        <p className="text-muted text-xs mt-1">Введите только цифры (16-19 знаков)</p>
                      </div>
                      <div>
                        <label className={labelCls}>Держатель</label>
                        <input type="text" value={holderName} onChange={(e) => setHolderName(e.target.value)} placeholder="IVAN IVANOV" className={inputCls} />
                      </div>
                    </>
                  )}

                  {error && <p className="text-danger text-sm bg-subtle border border-line rounded-lg px-3 py-2">{error}</p>}
                  <div className="flex gap-3 pt-1">
                    <button onClick={prevStep} className="flex-1 py-2.5 bg-subtle hover:bg-hover text-ink rounded-xl text-sm font-medium">Назад</button>
                    <button onClick={nextStep} className="flex-1 py-2.5 bg-brand hover:bg-brand-hover text-white rounded-xl text-sm font-bold">Далее</button>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-3">
                  <p className="text-secondary text-sm mb-1">Настройте лимиты</p>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Мин. сумма</label>
                      <input type="number" value={minAmount} onChange={(e) => setMinAmount(Number(e.target.value))} className={inputCls} />
                    </div>
                    <div>
                      <label className={labelCls}>Макс. сумма</label>
                      <input type="number" value={maxAmount} onChange={(e) => setMaxAmount(Number(e.target.value))} className={inputCls} />
                    </div>
                    <div>
                      <label className={labelCls}>Дневной лимит</label>
                      <input type="number" value={dailyLimit} onChange={(e) => setDailyLimit(Number(e.target.value))} className={inputCls} />
                    </div>
                    <div>
                      <label className={labelCls}>Платежей/мин</label>
                      <input type="number" value={paymentsPerMinute} onChange={(e) => setPaymentsPerMinute(Number(e.target.value))} className={inputCls} />
                    </div>
                  </div>

                  <div className="bg-subtle rounded-xl p-3 border border-line">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={scheduleEnabled} onChange={(e) => setScheduleEnabled(e.target.checked)} className="w-4 h-4" />
                      <span className="text-sm text-body">Включить расписание</span>
                    </label>
                    {scheduleEnabled && (
                      <div className="grid grid-cols-2 gap-3 mt-3">
                        <div>
                          <label className={labelCls}>Начало</label>
                          <input type="time" value={scheduleStart} onChange={(e) => setScheduleStart(e.target.value)} className={inputCls} />
                        </div>
                        <div>
                          <label className={labelCls}>Конец</label>
                          <input type="time" value={scheduleEnd} onChange={(e) => setScheduleEnd(e.target.value)} className={inputCls} />
                        </div>
                      </div>
                    )}
                  </div>

                  {error && <p className="text-danger text-sm bg-subtle border border-line rounded-lg px-3 py-2">{error}</p>}
                  <div className="flex gap-3 pt-1">
                    <button onClick={prevStep} className="flex-1 py-2.5 bg-subtle hover:bg-hover text-ink rounded-xl text-sm font-medium">Назад</button>
                    <button onClick={saveRekvizit} className="flex-1 py-2.5 bg-brand hover:bg-brand-hover text-white rounded-xl text-sm font-bold">Сохранить</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <ConfirmDialog
          open={deleteConfirm.open}
          title="Удалить реквизит?"
          message={`Реквизит «${deleteConfirm.name}» будет удалён.`}
          confirmText="Удалить"
          cancelText="Отмена"
          danger
          onConfirm={confirmDelete}
          onCancel={() => setDeleteConfirm({ open: false, id: 0, name: "" })}
        />
      </div>
    </AppLayout>
  );
}
