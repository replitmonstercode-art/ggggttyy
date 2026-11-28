import { useEffect, useState, type FormEvent } from "react";
import { Link } from "wouter";
import { Battery, Clock, Download, Edit2, Plus, Smartphone, Trash2, Wifi, WifiOff, X } from "lucide-react";
import { AppLayout } from "@/components/AppLayout";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";
import { usePlatformStore, type Device } from "@/context/PlatformStore";

const brands = ["Samsung", "Xiaomi", "Huawei", "Google", "Sony", "LG", "Realme", "Oppo", "Vivo", "Poco", "Honor", "Asus", "ZTE", "Infinix", "Tecno", "Другой"];
const emptyForm = { name: "", brand: "Samsung", model: "", deviceId: "" };
const fieldClass = "w-full min-w-0 rounded-xl border border-line bg-subtle px-3 py-2.5 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15";

function formatDate(value: Date) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Нет данных";
  return date.toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function Terminals() {
  const { devices: terminals, activeDeviceCount, deviceMode, devicesError, refreshDevices, addDevice, updateDevice, toggleDevice, deleteDevice } = usePlatformStore();
  const toast = useToast();
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<Device | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!showModal) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowModal(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [showModal]);

  const openForm = (terminal?: Device) => {
    setEditingId(terminal?.id ?? null);
    setForm(terminal ? { name: terminal.name, brand: terminal.brand, model: terminal.model, deviceId: terminal.id } : emptyForm);
    setError("");
    setShowModal(true);
  };

  const saveTerminal = async (event: FormEvent) => {
    event.preventDefault();
    const name = form.name.trim(), brand = form.brand.trim(), model = form.model.trim(), deviceId = form.deviceId.trim();
    if (!name || !brand || !model) { setError("Укажите название, бренд и модель терминала."); return; }
    if (deviceId && terminals.some(terminal => terminal.id === deviceId && terminal.id !== editingId)) {
      setError("Терминал с таким ID уже добавлен.");
      return;
    }
    setSaving(true);
    try {
      if (editingId) await updateDevice(editingId, { name, brand, model });
      else await addDevice({ name, brand, model, deviceId });
      toast.success(editingId ? "Терминал обновлён" : "Терминал добавлен", name);
      setShowModal(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось сохранить терминал.");
    } finally {
      setSaving(false);
    }
  };

  const toggleTerminal = async (terminal: Device) => {
    setBusyId(terminal.id);
    try {
      await toggleDevice(terminal.id, !terminal.isActive);
      toast.success(terminal.isActive ? "Терминал отключён" : "Терминал включён", terminal.name);
    } catch (cause) {
      toast.error("Не удалось переключить терминал", cause instanceof Error ? cause.message : "Попробуйте снова.");
    } finally { setBusyId(null); }
  };

  const removeTerminal = async () => {
    if (!deleting) return;
    const terminal = deleting;
    setDeleting(null);
    setBusyId(terminal.id);
    try {
      await deleteDevice(terminal.id);
      toast.success("Терминал удалён", terminal.name);
    } catch (cause) {
      toast.error("Не удалось удалить терминал", cause instanceof Error ? cause.message : "Попробуйте снова.");
    } finally { setBusyId(null); }
  };

  return (
    <AppLayout>
      <div className="space-y-6 p-4 sm:p-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-2xl font-semibold text-ink"><Smartphone className="h-6 w-6 shrink-0 text-brand" />Терминалы</h1>
            <p className="mt-1 text-sm text-secondary">Android-устройства для автоматического подтверждения платежей.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link href="/download-apk" className="inline-flex items-center justify-center gap-2 rounded-xl border border-brand/20 bg-subtle px-4 py-2.5 text-sm font-medium text-brand transition hover:bg-hover"><Download className="h-4 w-4" />Приложение Android</Link>
            <button disabled={deviceMode === "loading" || deviceMode === "unavailable"} onClick={() => openForm()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"><Plus className="h-4 w-4" />Добавить терминал</button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          {[{ label: "Всего", count: terminals.length }, { label: "Включены", count: activeDeviceCount }, { label: "Отключены", count: terminals.length - activeDeviceCount }].map(stat => (
            <div key={stat.label} className="rounded-xl border border-brand/15 bg-surface p-3 sm:p-4">
              <p className="text-2xl font-semibold tabular-nums text-ink sm:text-3xl">{stat.count}</p>
              <p className="mt-1 text-xs text-secondary sm:text-sm">{stat.label}</p>
            </div>
          ))}
        </div>

        <section className="rounded-xl border border-brand/20 bg-gradient-to-r from-subtle to-transparent p-4 sm:p-5">
          <h2 className="mb-2 text-sm font-semibold text-brand">Как подключить терминал</h2>
          <ol className="list-inside list-decimal space-y-1.5 text-sm leading-relaxed text-secondary">
            <li>Установите ATLANTIC PAYMENTS Terminal на Android-смартфон.</li>
            <li>Войдите в приложение и разрешите доступ к банковским уведомлениям.</li>
            <li>Добавьте терминал здесь, указав название и данные устройства.</li>
          </ol>
        </section>

        {devicesError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-subtle p-4 text-sm text-danger"><p>{devicesError}</p><button onClick={() => void refreshDevices()} className="rounded-lg bg-subtle px-3 py-2 text-ink hover:bg-hover">Повторить</button></div>}

        <div className="grid gap-4 2xl:grid-cols-2">
          {deviceMode === "loading" ? <p role="status" className="col-span-full py-10 text-center text-sm text-secondary">Загрузка терминалов…</p> : terminals.length === 0 && deviceMode !== "unavailable" ? (
            <div className="col-span-full rounded-2xl border border-dashed border-brand/20 py-14 text-center">
              <Smartphone className="mx-auto mb-3 h-10 w-10 text-brand" />
              <p className="font-medium text-ink">Пока нет терминалов</p>
              <p className="mt-1 px-4 text-sm text-secondary">Добавьте первое устройство для работы с платежами.</p>
              <button onClick={() => openForm()} className="mt-4 rounded-lg px-4 py-2 text-sm font-medium text-brand hover:bg-hover">Добавить терминал</button>
            </div>
          ) : terminals.map(terminal => (
            <article key={terminal.id} className="min-w-0 rounded-2xl border border-brand/15 bg-surface p-4 transition hover:border-brand/30 sm:p-5">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-subtle"><Smartphone className="h-5 w-5 text-brand" /></div>
                  <div className="min-w-0">
                    <h2 className="break-words font-semibold text-ink">{terminal.name}</h2>
                    <p className="mt-0.5 break-words text-xs text-secondary">{terminal.brand} · {terminal.model}</p>
                    <span className={`mt-2 inline-flex rounded-full px-2 py-0.5 text-xs ${terminal.isActive ? "bg-subtle text-brand" : "bg-subtle text-secondary"}`}>{terminal.isActive ? "Включён" : "Отключён"}</span>
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button type="button" disabled={busyId !== null} onClick={() => void toggleTerminal(terminal)} aria-label={`${terminal.isActive ? "Отключить" : "Включить"} терминал ${terminal.name}`} title={terminal.isActive ? "Отключить" : "Включить"} className={`rounded-lg p-2.5 transition disabled:opacity-50 ${terminal.isActive ? "bg-subtle text-brand hover:bg-hover" : "bg-subtle text-secondary hover:bg-hover"}`}>{terminal.isActive ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}</button>
                  {deviceMode === "demo" && <button type="button" disabled={busyId !== null} onClick={() => openForm(terminal)} aria-label={`Изменить терминал ${terminal.name}`} title="Изменить" className="rounded-lg p-2.5 text-secondary transition hover:bg-hover hover:text-brand disabled:opacity-50"><Edit2 className="h-4 w-4" /></button>}
                  <button type="button" disabled={busyId !== null} onClick={() => setDeleting(terminal)} aria-label={`Удалить терминал ${terminal.name}`} title="Удалить" className="rounded-lg p-2.5 text-secondary transition hover:bg-hover hover:text-danger disabled:opacity-50"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
              <div className="mb-3 rounded-xl bg-surface p-3"><p className="text-xs text-muted">ID терминала</p><p className="mt-1 break-all text-xs text-body">{terminal.id}</p></div>
              <dl className="grid grid-cols-1 gap-3 text-xs min-[380px]:grid-cols-2">
                <div className="rounded-xl bg-surface p-3"><dt className="mb-1 text-muted">Добавлен</dt><dd className="tabular-nums text-body">{formatDate(terminal.registeredAt)}</dd></div>
                <div className="rounded-xl bg-surface p-3"><dt className="mb-1 flex items-center gap-1 text-muted"><Clock className="h-3 w-3" />Активность</dt><dd className="tabular-nums text-body">{formatDate(terminal.lastActive)}</dd></div>
                <div className="rounded-xl bg-surface p-3"><dt className="mb-1 flex items-center gap-1 text-muted"><Battery className="h-3 w-3" />Заряд</dt><dd className="tabular-nums text-body">{terminal.battery == null ? "Нет данных" : `${terminal.battery}%`}</dd></div>
                <div className="rounded-xl bg-surface p-3"><dt className="mb-1 text-muted">Сеть</dt><dd className="text-body">{terminal.network || "Нет данных"}</dd></div>
              </dl>
            </article>
          ))}
        </div>

        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/25 p-4 backdrop-blur-sm" onClick={() => setShowModal(false)}>
            <section role="dialog" aria-modal="true" aria-labelledby="terminal-form-title" className="my-auto max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-brand/20 bg-surface p-5 shadow-2xl sm:p-6" onClick={event => event.stopPropagation()}>
              <div className="mb-5 flex items-center justify-between gap-3"><h2 id="terminal-form-title" className="text-lg font-semibold text-ink">{editingId ? "Изменить терминал" : "Добавить терминал"}</h2><button onClick={() => setShowModal(false)} aria-label="Закрыть" className="rounded-lg p-2 text-secondary hover:bg-hover hover:text-ink"><X className="h-5 w-5" /></button></div>
              <form onSubmit={saveTerminal} className="space-y-4">
                <div><label htmlFor="terminal-name" className="mb-1.5 block text-sm text-body">Название</label><input id="terminal-name" autoFocus required maxLength={120} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} placeholder="Основной терминал" className={fieldClass} /></div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div><label htmlFor="terminal-brand" className="mb-1.5 block text-sm text-body">Бренд</label><select id="terminal-brand" value={form.brand} onChange={event => setForm({ ...form, brand: event.target.value })} className={fieldClass}>{!brands.includes(form.brand) && <option>{form.brand}</option>}{brands.map(brand => <option key={brand}>{brand}</option>)}</select></div>
                  <div><label htmlFor="terminal-model" className="mb-1.5 block text-sm text-body">Модель</label><input id="terminal-model" required maxLength={100} value={form.model} onChange={event => setForm({ ...form, model: event.target.value })} placeholder="Galaxy A54" className={fieldClass} /></div>
                </div>
                {deviceMode === "demo" && <div><label htmlFor="terminal-id" className="mb-1.5 block text-sm text-body">ID терминала {editingId ? "" : "(необязательно)"}</label><input id="terminal-id" maxLength={120} readOnly={Boolean(editingId)} value={form.deviceId} onChange={event => setForm({ ...form, deviceId: event.target.value })} placeholder="ID из приложения" className={`${fieldClass} read-only:opacity-60`} /><p className="mt-1.5 text-xs text-muted">{editingId ? "ID подключённого терминала не изменяется." : "Если оставить поле пустым, ID будет создан автоматически."}</p></div>}
                {error && <p role="alert" className="rounded-lg border border-line bg-subtle p-3 text-sm text-danger">{error}</p>}
                <div className="grid grid-cols-2 gap-3 pt-2"><button type="button" disabled={saving} onClick={() => setShowModal(false)} className="rounded-xl bg-subtle py-2.5 text-sm font-medium text-ink hover:bg-hover disabled:opacity-50">Отмена</button><button type="submit" disabled={saving} className="rounded-xl bg-brand py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">{saving ? "Сохранение…" : editingId ? "Сохранить" : "Добавить"}</button></div>
              </form>
            </section>
          </div>
        )}

        <ConfirmDialog open={Boolean(deleting)} title="Удалить терминал?" message={`Терминал «${deleting?.name ?? ""}» будет удалён из списка. При необходимости его можно добавить снова.`} confirmText="Удалить" danger onCancel={() => setDeleting(null)} onConfirm={() => void removeTerminal()} />
      </div>
    </AppLayout>
  );
}
