import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, Smartphone, Copy, ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import { SettingsPage } from "@/components/SettingsPage";
import { useToast } from "@/components/Toast";

// Configure a release URL at build time; never redirect users to a legacy domain.
function getDownloadUrl() {
  const value = import.meta.env.VITE_TERMINAL_APK_URL?.trim();
  if (!value) return "";
  try {
    const url = new URL(value, window.location.origin);
    return url.protocol === "https:" || url.origin === window.location.origin ? url.href : "";
  } catch { return ""; }
}

export default function DownloadApk() {
  const [downloadUrl] = useState(getDownloadUrl);
  const [qr, setQr] = useState("");
  const toast = useToast();

  useEffect(() => {
    if (!downloadUrl) return;
    let active = true;
    void QRCode.toDataURL(downloadUrl, { width: 240, margin: 2 })
      .then(value => { if (active) setQr(value); })
      .catch(() => { if (active) setQr(""); });
    return () => { active = false; };
  }, [downloadUrl]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(downloadUrl); toast.success("Ссылка скопирована"); }
    catch { toast.error("Не удалось скопировать", "Выделите ссылку и скопируйте её вручную."); }
  };

  return <SettingsPage>
    <Link href="/terminals" className="inline-flex items-center gap-2 text-sm text-brand hover:text-brand"><ArrowLeft className="h-4 w-4" />Терминалы</Link>
    <header><h1 className="text-2xl font-semibold text-ink">Приложение Android</h1><p className="mt-1 text-sm text-secondary">ATLANTIC PAYMENTS Terminal для работы с банковскими уведомлениями.</p></header>
    <section className="rounded-2xl border border-brand/20 bg-surface p-5 sm:p-6">
      <div className="flex items-center gap-3 mb-5"><div className="rounded-xl bg-subtle p-3"><Smartphone className="h-6 w-6 text-brand" /></div><h2 className="text-lg font-semibold text-ink">ATLANTIC PAYMENTS<br /><span className="text-sm font-normal text-secondary">Terminal · Android</span></h2></div>
      {downloadUrl ? <div className="grid gap-6 sm:grid-cols-[1fr_auto]">
        <div className="min-w-0 space-y-4">
          <label htmlFor="apk-url" className="block text-sm text-secondary">Ссылка для скачивания</label>
          <div className="flex gap-2"><input id="apk-url" readOnly value={downloadUrl} className="w-full min-w-0 rounded-xl border border-brand/20 bg-surface p-3 text-sm" /><button onClick={() => void copy()} aria-label="Скопировать ссылку" className="shrink-0 rounded-xl bg-subtle p-3 text-brand hover:bg-hover"><Copy className="h-5 w-5" /></button></div>
          <a href={downloadUrl} download className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand p-3 font-semibold text-white hover:bg-brand-hover"><Download className="h-4 w-4" />Скачать APK</a>
        </div>
        {qr && <figure className="mx-auto w-40 max-w-full"><img src={qr} alt="QR-код ссылки на приложение ATLANTIC PAYMENTS Terminal" width={240} height={240} className="rounded-xl" /><figcaption className="mt-2 text-center text-xs text-secondary">Откройте на телефоне</figcaption></figure>}
      </div> : <div className="rounded-xl border border-brand/15 bg-subtle p-4"><p className="text-sm text-brand">Ссылка на приложение пока не опубликована.</p><p className="mt-1 text-sm text-secondary">После публикации здесь появятся APK-файл и QR-код для скачивания.</p><button disabled className="mt-4 inline-flex items-center gap-2 rounded-xl bg-subtle px-4 py-3 text-sm text-secondary"><Download className="h-4 w-4" />Скачать APK</button></div>}
    </section>
    <section className="rounded-2xl border border-brand/15 bg-surface p-5 sm:p-6"><h2 className="font-semibold text-ink">Подключение терминала</h2><ol className="mt-4 list-inside list-decimal space-y-3 text-sm leading-relaxed text-secondary"><li>Скачайте опубликованный APK на Android-смартфон.</li><li>Установите приложение и войдите в свой аккаунт.</li><li>Разрешите доступ к банковским уведомлениям.</li><li>Добавьте устройство в разделе «Терминалы».</li></ol></section>
  </SettingsPage>;
}
