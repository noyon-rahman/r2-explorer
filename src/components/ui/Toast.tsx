import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from "lucide-react";
import type { ToastMessage } from "@/types";
import { cn, uid } from "@/lib/utils";

interface ToastContextValue {
  toast: (msg: Omit<ToastMessage, "id">) => string;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider />");
  return ctx;
}

const ICONS = {
  default: Info,
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
} as const;

const STYLES: Record<ToastMessage["variant"], string> = {
  default: "border-slate-200 dark:border-slate-700",
  success: "border-emerald-200 dark:border-emerald-900/60",
  error: "border-red-200 dark:border-red-900/60",
  warning: "border-amber-200 dark:border-amber-900/60",
};

const ICON_STYLES: Record<ToastMessage["variant"], string> = {
  default: "text-slate-500 dark:text-slate-400",
  success: "text-emerald-500 dark:text-emerald-400",
  error: "text-red-500 dark:text-red-400",
  warning: "text-amber-500 dark:text-amber-400",
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const timers = useRef<Map<string, number>>(new Map());

  const dismiss = useCallback((id: string) => {
    setToasts((t) => t.filter((m) => m.id !== id));
    const handle = timers.current.get(id);
    if (handle) {
      window.clearTimeout(handle);
      timers.current.delete(id);
    }
  }, []);

  const toast = useCallback(
    (msg: Omit<ToastMessage, "id">) => {
      const id = uid("t-");
      const full: ToastMessage = { id, ...msg };
      setToasts((t) => [...t, full]);
      const handle = window.setTimeout(() => dismiss(id), 4500);
      timers.current.set(id, handle);
      return id;
    },
    [dismiss],
  );

  useEffect(() => {
    return () => {
      timers.current.forEach((h) => window.clearTimeout(h));
      timers.current.clear();
    };
  }, []);

  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-4 sm:right-4 sm:left-auto sm:top-auto sm:items-end">
        {toasts.map((t) => {
          const Icon = ICONS[t.variant];
          return (
            <div
              key={t.id}
              role="status"
              className={cn(
                "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border bg-white p-3 shadow-lg dark:bg-slate-900",
                "animate-slide-in-right",
                STYLES[t.variant],
              )}
            >
              <Icon className={cn("mt-0.5 h-5 w-5 flex-shrink-0", ICON_STYLES[t.variant])} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {t.title}
                </p>
                {t.description ? (
                  <p className="mt-0.5 text-xs text-slate-500 break-words dark:text-slate-400">
                    {t.description}
                  </p>
                ) : null}
              </div>
              <button
                onClick={() => dismiss(t.id)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                aria-label="Dismiss"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
