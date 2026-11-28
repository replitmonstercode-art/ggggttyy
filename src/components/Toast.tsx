import { createContext, useContext, useState, useCallback, useRef, ReactNode } from "react";
import { CheckCircle, XCircle, AlertTriangle, Info, X } from "lucide-react";

type ToastType = "success" | "error" | "warning" | "info";

interface ToastItem {
  id: number;
  type: ToastType;
  title: string;
  message?: string;
}

interface ToastContextValue {
  toast: (type: ToastType, title: string, message?: string) => void;
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  warning: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const toast = useCallback((type: ToastType, title: string, message?: string) => {
    const id = ++idRef.current;
    setToasts(prev => [...prev, { id, type, title, message }]);
    setTimeout(() => dismiss(id), 4000);
  }, [dismiss]);

  const success = useCallback((title: string, message?: string) => toast("success", title, message), [toast]);
  const error = useCallback((title: string, message?: string) => toast("error", title, message), [toast]);
  const warning = useCallback((title: string, message?: string) => toast("warning", title, message), [toast]);
  const info = useCallback((title: string, message?: string) => toast("info", title, message), [toast]);

  const icons = {
    success: <CheckCircle className="w-4 h-4 text-success flex-shrink-0" />,
    error: <XCircle className="w-4 h-4 text-danger flex-shrink-0" />,
    warning: <AlertTriangle className="w-4 h-4 text-warning flex-shrink-0" />,
    info: <Info className="w-4 h-4 text-brand flex-shrink-0" />,
  };

  const borders = {
    success: "border-line",
    error: "border-line",
    warning: "border-line",
    info: "border-brand/40",
  };

  const titleColors = {
    success: "text-success",
    error: "text-danger",
    warning: "text-warning",
    info: "text-brand",
  };

  return (
    <ToastContext.Provider value={{ toast, success, error, warning, info }}>
      {children}
      <div aria-live="polite" className="atlantic-toast-stack fixed bottom-6 right-4 z-[9999] flex flex-col gap-2 pointer-events-none">
        {toasts.map(t => (
          <div
            key={t.id}
            className={`bg-surface border ${borders[t.type]} rounded-xl p-4 shadow-2xl flex items-start gap-3 pointer-events-auto animate-in slide-in-from-right-4 duration-300`}
            style={{ boxShadow: "0 8px 32px rgba(23,34,51,0.10)" }}
          >
            <div className="mt-0.5">{icons[t.type]}</div>
            <div className="flex-1 min-w-0">
              <p className={`text-sm font-semibold ${titleColors[t.type]}`}>{t.title}</p>
              {t.message && <p className="text-xs text-secondary mt-0.5 leading-relaxed">{t.message}</p>}
            </div>
            <button
              aria-label="Закрыть уведомление"
              onClick={() => dismiss(t.id)}
              className="text-muted hover:text-body transition-colors flex-shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
