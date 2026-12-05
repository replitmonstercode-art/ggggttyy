import { useState, useEffect, useCallback } from "react";
import { Link } from "wouter";
import { Battery, Clock, Download, Plus, Smartphone, Trash2, Wifi, WifiOff, X, QrCode } from "lucide-react";
import { AppLayout } from "@/components/AppLayout";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";

interface Device {
  id: number;
  device_id: string;
  app_version: string;
  battery: number;
  network: string;
  last_seen_at: string;
  is_active: boolean;
  brand?: string;
  model?: string;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Нет данных";
  return date.toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function Terminals() {
  const toast = useToast();
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Device | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("sessionToken");
    if (token) setSessionToken(token);
  }, []);

  const fetchDevices = useCallback(async () => {
    if (!sessionToken) return;
    try {
      // В будущем здесь будет запрос к /api/apk/devices
      // Пока ставим заглушку, чтобы не было ошибки
      setDevices([]);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [sessionToken]);

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices]);

  const generateQrCode = async () => {
    try {
      // Здесь будет запрос к /api/apk/generate-qr
      // Пока генерируем фейковый код для теста
      const code = `LINK-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      setQrCode(code);
      setShowQrModal(true);
    } catch (err) {
      toast.error("Ошибка", "Не удалось создать код");
    }
  };

  const removeTerminal = async () => {
    if (!deleting) return;
    const terminal = deleting;
    setDeleting(null);
    try {
      // Здесь будет запрос к /api/apk/devices/:id
      setDevices(prev => prev.filter(d => d.id !== terminal.id));
      toast.success("Терминал удалён", terminal.device_id);
    } catch (err) {
      toast.error("Ошибка", "Не удалось удалить");
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6 p-4 sm:p-6 font-sans">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-2xl font-semibold text-ink font-mono">
              <Smartphone className="h-6 w-6 shrink-0 text-brand" /> Терминалы
            </h1>
            <p className="mt-1 text-sm text-secondary">Android-устройства для автоматического подтверждения платежей.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link href="/download-apk" className="inline-flex items-center justify-center gap-2 rounded-xl border border-brand/20 bg-subtle px-4 py-2.5 text-sm font-medium text-brand transition hover:bg-hover">
              <Download className="h-4 w-4" /> Скачать APK
            </Link>
            <button onClick={generateQrCode} className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover">
              <Plus className="h-4 w-4" /> Привязать устройство
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          {[
            { label: "Всего", count: devices.length }, 
            { label: "Включены", count: devices.filter(d => d.is_active).length }, 
            { label: "Отключены", count: devices.filter(d => !d.is_active).length }
          ].map(stat => (
            <div key={stat.label} className="rounded-xl border border-line bg-surface p-3 sm:p-4">
              <p className="text-2xl font-semibold tabular-nums text-ink font-mono sm:text-3xl">{stat.count}</p>
              <p className="mt-1 text-xs text-secondary sm:text-sm">{stat.label}</p>
            </div>
          ))}
        </div>

        <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
          <h2 className="mb-2 text-sm font-semibold text-brand font-mono">Как подключить терминал</h2>
          <ol className="list-inside list-decimal space-y-1.5 text-sm leading-relaxed text-secondary">
            <li>Установите ATLANTIC PAYMENTS Terminal на Android-смартфон.</li>
            <li>Нажмите «Привязать устройство» на этой странице и отсканируйте QR-код в приложении.</li>
            <li>Разрешите доступ к уведомлениям. Устройство появится в списке автоматически.</li>
          </ol>
        </section>

        <div className="grid gap-4 2xl:grid-cols-2">
          {loading ? (
            <p className="col-span-full py-10 text-center text-sm text-secondary font-mono">Загрузка терминалов...</p>
          ) : devices.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-line py-14 text-center">
              <Smartphone className="mx-auto mb-3 h-10 w-10 text-muted" />
              <p className="font-medium text-ink">Нет привязанных устройств</p>
              <p className="mt-1 px-4 text-sm text-secondary">Нажмите «Привязать устройство», чтобы начать.</p>
            </div>
          ) : (
            devices.map(terminal => (
              <article key={terminal.id} className="min-w-0 rounded-2xl border border-line bg-surface p-4 transition hover:border-brand/30 sm:p-5">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-subtle">
                      <Smartphone className="h-5 w-5 text-brand" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="break-words font-semibold text-ink">{terminal.brand || 'Android'} {terminal.model || ''}</h2>
                      <p className="mt-0.5 break-words text-xs text-secondary font-mono">ID: {terminal.device_id}</p>
                      <span className={`mt-2 inline-flex rounded-full px-2 py-0.5 text-xs ${terminal.is_active ? "bg-subtle text-success" : "bg-subtle text-secondary"}`}>
                        {terminal.is_active ? "Включён" : "Отключён"}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button disabled title="Функция в разработке" className="rounded-lg p-2.5 text-secondary transition bg-subtle hover:bg-hover disabled:opacity-50">
                      {terminal.is_active ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
                    </button>
                    <button onClick={() => setDeleting(terminal)} className="rounded-lg p-2.5 text-secondary transition bg-subtle hover:bg-hover hover:text-danger">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <dl className="grid grid-cols-1 gap-3 text-xs min-[380px]:grid-cols-2">
                  <div className="rounded-xl bg-surface p-3">
                    <dt className="mb-1 text-muted">Активность</dt>
                    <dd className="tabular-nums text-body">{formatDate(terminal.last_seen_at)}</dd>
                  </div>
                  <div className="rounded-xl bg-surface p-3">
                    <dt className="mb-1 flex items-center gap-1 text-muted"><Battery className="h-3 w-3" /> Заряд</dt>
                    <dd className="tabular-nums text-body">{terminal.battery == null ? "Нет данных" : `${terminal.battery}%`}</dd>
                  </div>
                  <div className="rounded-xl bg-surface p-3">
                    <dt className="mb-1 text-muted">Сеть</dt>
                    <dd className="text-body">{terminal.network || "Нет данных"}</dd>
                  </div>
                  <div className="rounded-xl bg-surface p-3">
                    <dt className="mb-1 text-muted">Версия APK</dt>
                    <dd className="text-body font-mono">{terminal.app_version || "Неизвестно"}</dd>
                  </div>
                </dl>
              </article>
            ))
          )}
        </div>

        {/* МОДАЛКА QR-КОДА */}
        {showQrModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-sm" onClick={() => setShowQrModal(false)}>
            <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-2xl text-center" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-ink font-mono">Привязка устройства</h2>
                <button onClick={() => setShowQrModal(false)} className="rounded-lg p-2 text-secondary hover:bg-hover">
                  <X className="h-5 w-5" />
                </button>
              </div>
              
              <div className="bg-white p-4 rounded-xl inline-block mx-auto mb-4 border border-line">
                <div className="w-48 h-48 bg-subtle flex flex-col items-center justify-center text-secondary rounded">
                  <QrCode className="w-12 h-12 mb-2 text-muted" />
                  <span className="text-sm font-mono">{qrCode}</span>
                </div>
              </div>
              
              <p className="text-sm text-secondary mb-4">
                Откройте приложение на телефоне и отсканируйте этот QR-код, чтобы привязать устройство к вашему аккаунту.
              </p>
              
              <button onClick={() => setShowQrModal(false)} className="w-full py-2.5 bg-brand text-white rounded-xl text-sm font-bold hover:bg-brand-hover transition-colors">
                Готово
              </button>
            </div>
          </div>
        )}

        <ConfirmDialog 
          open={Boolean(deleting)} 
          title="Удалить терминал?" 
          message={`Терминал «${deleting?.device_id ?? ""}» будет удалён.`} 
          confirmText="Удалить" 
          danger 
          onCancel={() => setDeleting(null)} 
          onConfirm={() => void removeTerminal()} 
        />
      </div>
    </AppLayout>
  );
}
