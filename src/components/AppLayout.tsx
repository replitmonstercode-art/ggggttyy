import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { Bell, CreditCard, Download, LogOut, PlusCircle, Receipt, Settings, Shield, Smartphone, Wallet, AlertTriangle } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { auth } from "@/lib/auth";

const primaryItems = [
  { name: "Пополнить", href: "/wallet", icon: PlusCircle },
  { name: "Баланс", href: "/wallet", icon: Wallet },
  { name: "Ордеры", href: "/orders", icon: Receipt },
  { name: "Реквизиты", href: "/cards", icon: CreditCard },
  { name: "Терминалы", href: "/terminals", icon: Smartphone },
  { name: "Настройки", href: "/settings", icon: Settings },
];

export const settingsItems = [
  { name: "Уведомления", href: "/notifications", icon: Bell },
  { name: "Апелляции", href: "/disputes", icon: AlertTriangle },
  { name: "Скачать APK", href: "/download-apk", icon: Download },
  { name: "Безопасность", href: "/security", icon: Shield },
];

const settingsPaths = new Set(["/settings", ...settingsItems.map(item => item.href)]);

export async function logOutTrader() {
  await fetch("/api/auth/logout", {
    method: "POST",
    headers: { "x-session-token": localStorage.getItem("sessionToken") || "" },
  }).catch(() => {});
  auth.logout();
  window.location.assign("/");
}

function HomeLogo({ small = false }: { small?: boolean }) {
  return <Link href="/dashboard" aria-label="ATLANTIC PAYMENTS — главная" title="Главная">
    <BrandLogo variant={small ? "mark" : "sidebar"} />
  </Link>;
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [trafficEnabled, setTrafficEnabled] = useState(false);
  const [trafficLoading, setTrafficLoading] = useState(false);
  const sessionToken = localStorage.getItem("sessionToken");

  useEffect(() => {
    const expiresAt = Number(localStorage.getItem("sessionExpiresAt"));
    if (!expiresAt) return;
    const remaining = expiresAt - Date.now();
    if (remaining <= 0) { void logOutTrader(); return; }
    const timeout = window.setTimeout(() => void logOutTrader(), remaining);
    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (!sessionToken) return;
    let active = true;
    const loadTraffic = async () => {
      try {
        const response = await fetch("/api/traffic/status", { headers: { "x-session-token": sessionToken } });
        if (!response.ok) return;
        const data = await response.json();
        if (active) setTrafficEnabled(Boolean(data.enabled));
      } catch { /* Keep the last displayed state while offline. */ }
    };
    void loadTraffic();
    const interval = window.setInterval(() => void loadTraffic(), 15000);
    return () => { active = false; window.clearInterval(interval); };
  }, [sessionToken]);

  const toggleTraffic = async () => {
    if (!sessionToken || trafficLoading) return;
    setTrafficLoading(true);
    try {
      const response = await fetch("/api/traffic/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-session-token": sessionToken },
        body: JSON.stringify({ enabled: !trafficEnabled }),
      });
      if (!response.ok) throw new Error("Не удалось изменить трафик");
      const data = await response.json();
      setTrafficEnabled(Boolean(data.enabled));
    } catch (error) {
      console.error(error);
    } finally {
      setTrafficLoading(false);
    }
  };

  const trafficControl = <div className="flex flex-col items-center gap-2 border-b border-line px-2 py-4 xl:flex-row xl:justify-between xl:px-4" aria-label="Трафик">
    <span className="hidden text-sm text-body xl:block">Трафик</span>
    <span className="text-[10px] font-medium uppercase tracking-wide text-secondary xl:hidden">Трафик</span>
    <button type="button" role="switch" aria-label="Трафик" aria-checked={trafficEnabled} disabled={trafficLoading}
      onClick={() => void toggleTraffic()}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${trafficEnabled ? "bg-brand" : "bg-slate-200"}`}>
      <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${trafficEnabled ? "translate-x-5" : "translate-x-0"}`} />
    </button>
  </div>;

  const itemLink = (item: typeof primaryItems[number], mobile = false) => {
    const active = item.name === "Настройки" ? settingsPaths.has(location) : item.name !== "Пополнить" && location === item.href;
    const Icon = item.icon;
    return <Link key={item.name} href={item.href} title={item.name}
      onClick={item.name === "Пополнить" ? () => {
        sessionStorage.setItem("atlantic-open-deposit", "1");
        window.dispatchEvent(new Event("atlantic-open-deposit"));
      } : undefined}
      aria-label={item.name}
      aria-current={active ? "page" : undefined}
      className={mobile
        ? `flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-2 ${active ? "bg-subtle text-brand" : "text-secondary"}`
        : `flex min-h-11 items-center justify-center gap-3 rounded-xl px-3 py-3 text-sm font-medium xl:justify-start ${active ? "bg-subtle text-brand" : "text-secondary hover:bg-hover hover:text-ink"} ${item.name === "Пополнить" ? "!bg-brand !text-white hover:!bg-brand-hover" : ""}`}>
      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
      {!mobile && <span className="hidden xl:inline">{item.name}</span>}
      {mobile && <span className="sr-only">{item.name}</span>}
    </Link>;
  };

  return <div className="atlantic-shell flex min-h-dvh">
    <aside className="atlantic-sidebar sticky top-0 hidden h-dvh w-[76px] shrink-0 flex-col border-r border-line md:flex xl:w-64" aria-label="Основное меню">
      <div className="flex h-20 shrink-0 items-center justify-center border-b border-line xl:h-28">
        <div className="xl:hidden"><HomeLogo small /></div>
        <div className="hidden xl:block"><HomeLogo /></div>
      </div>
      {trafficControl}
      <nav aria-label="Разделы" className="scrollbar-atlantic flex-1 space-y-2 overflow-y-auto overscroll-contain p-2 xl:p-3">
        {primaryItems.map(item => itemLink(item))}
      </nav>
    </aside>

    <header className="atlantic-mobile-header fixed inset-x-0 top-0 z-40 flex h-14 items-center border-b border-line px-4 md:hidden">
      <HomeLogo small />
    </header>

    <main className="atlantic-main min-w-0 flex-1 pb-20 pt-14 md:pb-0 md:pt-0">
      <div className="atlantic-page">{children}</div>
    </main>

    <nav aria-label="Мобильная навигация" className="atlantic-bottom-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 gap-1 border-t border-line px-2 py-2 md:hidden">
      {primaryItems.map(item => itemLink(item, true))}
    </nav>
  </div>;
}
