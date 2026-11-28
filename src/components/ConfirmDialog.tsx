import { AlertTriangle, X } from "lucide-react";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmText = "Подтвердить",
  cancelText = "Отмена",
  danger = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 bg-slate-900/25 flex items-center justify-center z-[9998] p-4"
      onClick={onCancel}
    >
      <div
        className="bg-surface rounded-2xl p-6 w-full max-w-sm border border-line shadow-2xl"
        style={{ boxShadow: "0 24px 64px rgba(23,34,51,0.12)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-4 mb-5">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${danger ? "bg-subtle" : "bg-subtle"}`}>
            <AlertTriangle className={`w-5 h-5 ${danger ? "text-danger" : "text-brand"}`} />
          </div>
          <div className="flex-1">
            <h3 className="text-ink font-bold text-base mb-1">{title}</h3>
            <p className="text-secondary text-sm leading-relaxed">{message}</p>
          </div>
          <button onClick={onCancel} className="text-muted hover:text-body transition-colors flex-shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 bg-subtle hover:bg-hover text-ink rounded-xl text-sm font-medium transition-colors"
          >
            {cancelText}
          </button>
          <button
            onClick={() => { onConfirm(); }}
            className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-colors ${
              danger
                ? "bg-danger hover:bg-danger text-white"
                : "bg-brand hover:bg-brand-hover text-white"
            }`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
