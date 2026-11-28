import type { ReactNode } from "react";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { AppLayout } from "@/components/AppLayout";

export function SettingsPage({ children }: { children: ReactNode }) {
  return <AppLayout>
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6 md:p-8" data-settings-page>
      <Link href="/settings" className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2 text-sm font-medium text-brand transition-colors hover:bg-hover">
        <ArrowLeft className="h-4 w-4" />К разделам настроек
      </Link>
      {children}
    </div>
  </AppLayout>;
}
