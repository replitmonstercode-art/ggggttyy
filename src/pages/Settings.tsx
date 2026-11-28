import { Link } from "wouter";
import { ChevronRight, LogOut, Settings as SettingsIcon } from "lucide-react";
import { AppLayout, logOutTrader, settingsItems } from "@/components/AppLayout";

export default function Settings() {
  return <AppLayout>
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6 md:p-8">
      <header>
        <h1 className="flex items-center gap-3 text-2xl font-semibold text-ink"><SettingsIcon className="h-6 w-6 text-brand" />Настройки</h1>
        <p className="mt-2 text-sm text-secondary">Управление уведомлениями, безопасностью и приложением.</p>
      </header>
      <nav aria-label="Настройки аккаунта" className="space-y-2">
        {settingsItems.map(item => <Link key={item.href} href={item.href}
          className="flex min-h-16 items-center gap-4 rounded-2xl border border-brand/15 bg-surface px-4 py-3 text-body transition hover:border-brand/40 hover:bg-hover sm:px-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-subtle text-brand"><item.icon className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1 font-medium">{item.name}</span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
        </Link>)}
        <button type="button" onClick={() => void logOutTrader()}
          className="flex min-h-16 w-full items-center gap-4 rounded-2xl border border-brand/15 bg-surface px-4 py-3 text-left text-body transition hover:border-strong hover:bg-hover sm:px-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-subtle text-body"><LogOut className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1 font-medium">Выйти</span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
        </button>
      </nav>
    </div>
  </AppLayout>;
}
