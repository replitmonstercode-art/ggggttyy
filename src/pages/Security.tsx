import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { SettingsPage } from "@/components/SettingsPage";
import { Bell, Check, CheckCircle, Copy, Key, Laptop, ShieldCheck, Smartphone, Trash2, X } from "lucide-react";
import { useToast } from "@/components/Toast";

type Device = { id: string; name: string; trusted: boolean; lastLogin: string; userAgent: string };
type SecurityStatus = { twoFactorEnabled: boolean; loginNotificationsEnabled: boolean; trustedDevices: number };

async function securityRequest<T>(path: string, options?: RequestInit): Promise<T> {
  const sessionToken = localStorage.getItem("sessionToken") || "";
  const response = await fetch(`/api/security${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", "x-session-token": sessionToken, ...(options?.headers ?? {}) },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "Не удалось выполнить действие");
  return payload as T;
}

export default function Security() {
  const token = localStorage.getItem("sessionToken") || "";
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState<SecurityStatus | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const [setup, setSetup] = useState<{ otpauthUrl: string; qrDataUrl: string } | null>(null);
  const [setupCode, setSetupCode] = useState("");
  const [disableMode, setDisableMode] = useState(false);
  const [disableCode, setDisableCode] = useState("");
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const load = async () => {
    try {
      const [nextStatus, nextDevices] = await Promise.all([securityRequest<SecurityStatus>("/status"), securityRequest<Device[]>("/devices")]);
      setStatus(nextStatus); setDevices(nextDevices);
    } catch (error: any) { toast.error("Ошибка безопасности", error.message); }
  };
  useEffect(() => { void load(); }, []);

  const handleCopy = () => navigator.clipboard.writeText(token).then(() => { setCopied(true); toast.success("Скопировано", "Токен скопирован в буфер обмена"); setTimeout(() => setCopied(false), 2000); });
  const startTwoFactor = async () => { setLoading(true); try { const response = await securityRequest<{ otpauthUrl: string }>("/2fa/setup", { method: "POST" }); const qrDataUrl = await QRCode.toDataURL(response.otpauthUrl, { width: 240, margin: 1, errorCorrectionLevel: "M", color: { dark: "#07101f", light: "#ffffff" } }); setSetup({ ...response, qrDataUrl }); } catch (error: any) { toast.error("Не удалось начать настройку", error.message); } finally { setLoading(false); } };
  const confirmTwoFactor = async () => { setLoading(true); try { await securityRequest("/2fa/confirm", { method: "POST", body: JSON.stringify({ code: setupCode }) }); setSetup(null); setSetupCode(""); await load(); toast.success("2FA подключена", "При следующем входе потребуется код из приложения-аутентификатора"); } catch (error: any) { toast.error("Код не принят", error.message); } finally { setLoading(false); } };
  const disableTwoFactor = async () => { setLoading(true); try { await securityRequest("/2fa/disable", { method: "POST", body: JSON.stringify({ code: disableCode }) }); setDisableMode(false); setDisableCode(""); await load(); toast.success("2FA отключена", "Вход с кодом из приложения больше не требуется"); } catch (error: any) { toast.error("Код не принят", error.message); } finally { setLoading(false); } };
  const updateNotifications = async (enabled: boolean) => { try { await securityRequest("/login-notifications", { method: "POST", body: JSON.stringify({ enabled }) }); setStatus((current) => current ? { ...current, loginNotificationsEnabled: enabled } : current); toast.success(enabled ? "Уведомления включены" : "Уведомления отключены", enabled ? "Каждый вход будет отображён во вкладке «Уведомления»." : "Новые уведомления о входе создаваться не будут."); } catch (error: any) { toast.error("Не удалось изменить настройку", error.message); } };
  const setTrusted = async (id: string, trusted: boolean) => { try { await securityRequest(`/devices/${encodeURIComponent(id)}/trust`, { method: "POST", body: JSON.stringify({ trusted }) }); await load(); } catch (error: any) { toast.error("Не удалось обновить устройство", error.message); } };
  const removeDevice = async (id: string) => { try { await securityRequest(`/devices/${encodeURIComponent(id)}`, { method: "DELETE" }); await load(); toast.success("Устройство удалено", "При следующем входе оно будет определено как новое."); } catch (error: any) { toast.error("Не удалось удалить устройство", error.message); } };
  const formatDate = (value: string) => new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

  return <SettingsPage>
    <div><h1 className="text-2xl font-bold text-ink font-mono">Безопасность</h1><p className="text-muted text-sm mt-1">Управляйте защитой входа и подключёнными устройствами.</p></div>

    <section className="bg-surface border border-brand/25 rounded-xl p-5"><div className="flex items-center gap-2 mb-4"><Key className="w-4 h-4 text-brand" /><p className="text-ink font-semibold text-sm">Сессионный токен</p></div><p className="text-muted text-xs mb-3">Никому не передавайте его и не сохраняйте в мессенджерах.</p><div className="flex items-center gap-3 bg-surface border border-brand/20 rounded-lg px-4 py-3"><span className="font-mono text-sm text-body flex-1 truncate">{token || "—"}</span><button onClick={handleCopy} className="text-muted hover:text-brand transition-colors" title="Копировать токен">{copied ? <Check className="w-4 h-4 text-success" /> : <Copy className="w-4 h-4" />}</button></div></section>

    <section className="bg-surface border border-brand/25 rounded-xl p-5"><div className="flex flex-wrap gap-4 justify-between items-start"><div className="flex gap-3"><ShieldCheck className={`w-6 h-6 shrink-0 mt-0.5 ${status?.twoFactorEnabled ? "text-success" : "text-brand"}`} /><div><h2 className="text-ink font-semibold">Двухфакторная аутентификация</h2><p className="text-muted text-sm mt-1">Коды из Google Authenticator, Microsoft Authenticator, 1Password и аналогичных приложений.</p></div></div>{status?.twoFactorEnabled ? <button onClick={() => setDisableMode(true)} className="px-3 py-2 text-sm rounded-lg bg-subtle text-danger hover:bg-hover">Отключить</button> : <button disabled={loading} onClick={startTwoFactor} className="px-3 py-2 text-sm rounded-lg bg-brand text-white hover:bg-brand-hover disabled:opacity-50">Подключить</button>}</div><div className={`mt-4 text-xs flex items-center gap-2 ${status?.twoFactorEnabled ? "text-success" : "text-muted"}`}><CheckCircle className="w-4 h-4" />{status?.twoFactorEnabled ? "Защита входа активна" : "Защита входа пока не подключена"}</div>
      {setup && <div className="mt-5 p-4 rounded-lg border border-brand/30 bg-surface space-y-4"><div className="flex items-start justify-between gap-4"><div><p className="text-ink text-sm font-medium">Отсканируйте QR-код</p><p className="text-muted text-xs mt-1">Откройте Google Authenticator → «+» → «Сканировать QR-код».</p></div><button onClick={() => setSetup(null)} className="text-muted hover:text-ink"><X className="w-4 h-4" /></button></div><div className="rounded-xl bg-white p-3 w-fit max-w-full mx-auto"><img src={setup.qrDataUrl} width="240" height="240" alt="QR-код для подключения двухфакторной аутентификации" /></div><p className="text-center text-xs text-muted">После сканирования введите временный код из приложения.</p><div className="flex flex-col sm:flex-row gap-2"><input value={setupCode} onChange={(event) => setSetupCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-значный код" className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-surface border border-line text-ink text-center font-mono tracking-widest" /><button disabled={loading || setupCode.length !== 6} onClick={confirmTwoFactor} className="px-4 py-2 rounded-lg bg-brand text-white text-sm disabled:opacity-50">Подтвердить</button></div></div>}
      {disableMode && <div className="mt-5 p-4 rounded-lg border border-line bg-subtle"><p className="text-ink text-sm">Для отключения введите текущий код из приложения.</p><div className="flex flex-col sm:flex-row gap-2 mt-3"><input value={disableCode} onChange={(event) => setDisableCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-значный код" className="flex-1 px-3 py-2 rounded-lg bg-surface border border-line text-ink text-center font-mono tracking-widest" /><button disabled={loading || disableCode.length !== 6} onClick={disableTwoFactor} className="px-4 py-2 rounded-lg bg-danger text-white text-sm disabled:opacity-50">Отключить</button><button onClick={() => { setDisableMode(false); setDisableCode(""); }} className="px-3 py-2 rounded-lg bg-subtle text-body text-sm">Отмена</button></div></div>}
    </section>

    <section className="bg-surface border border-brand/25 rounded-xl p-5"><div className="flex flex-wrap gap-4 justify-between items-center"><div className="flex gap-3"><Bell className="w-6 h-6 shrink-0 text-brand" /><div><h2 className="text-ink font-semibold">Уведомления о входе</h2><p className="text-muted text-sm mt-1">Каждый успешный вход появляется во вкладке «Уведомления» — включая вход с этого устройства.</p></div></div><button onClick={() => void updateNotifications(!status?.loginNotificationsEnabled)} className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${status?.loginNotificationsEnabled ? "bg-brand" : "bg-subtle"}`} aria-label="Переключить уведомления"><span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${status?.loginNotificationsEnabled ? "translate-x-6" : "translate-x-1"}`} /></button></div></section>

    <section className="bg-surface border border-brand/25 rounded-xl p-5"><div className="flex gap-3 mb-4"><Laptop className="w-6 h-6 shrink-0 text-brand" /><div><h2 className="text-ink font-semibold">Доверенные устройства</h2><p className="text-muted text-sm mt-1">Доверенных: {status?.trustedDevices ?? 0}. Новое устройство можно отметить после проверки.</p></div></div><div className="space-y-3">{devices.length === 0 ? <p className="text-muted text-sm py-3">Устройств пока нет. Они появятся после следующего входа.</p> : devices.map((device) => <div key={device.id} className="rounded-lg border border-line bg-surface p-4 flex flex-wrap gap-3 justify-between items-center"><div className="flex items-center gap-3"><Smartphone className="w-5 h-5 text-secondary" /><div><p className="text-ink text-sm">{device.name}</p><p className="text-muted text-xs mt-1">Последний вход: {formatDate(device.lastLogin)}</p></div></div><div className="flex flex-wrap items-center gap-2">{device.trusted && <span className="text-xs text-success flex items-center gap-1"><CheckCircle className="w-3.5 h-3.5" />Доверенное</span>}<button onClick={() => void setTrusted(device.id, !device.trusted)} className="px-2.5 py-1.5 text-xs rounded-lg bg-subtle text-brand hover:bg-hover">{device.trusted ? "Не доверять" : "Доверять"}</button><button onClick={() => void removeDevice(device.id)} className="p-1.5 rounded-lg text-muted hover:text-danger hover:bg-hover" title="Удалить устройство"><Trash2 className="w-4 h-4" /></button></div></div>)}</div></section>
  </SettingsPage>;
}
