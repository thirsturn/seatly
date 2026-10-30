"use client";

import React, { createContext, useContext, useState, useCallback } from "react";
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from "lucide-react";

export type ToastType = "success" | "error" | "info" | "warning";

export interface ToastMessage {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
  duration?: number;
}

interface ToastContextType {
  toast: {
    success: (message: string, title?: string, duration?: number) => void;
    error: (message: string, title?: string, duration?: number) => void;
    info: (message: string, title?: string, duration?: number) => void;
    warning: (message: string, title?: string, duration?: number) => void;
  };
}

const ToastContext = createContext<ToastContextType | null>(null);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context.toast;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (type: ToastType, message: string, title?: string, duration = 4000) => {
      const id = Math.random().toString(36).substring(2, 9);
      const newToast: ToastMessage = { id, type, title, message, duration };

      setToasts((prev) => [...prev, newToast]);

      if (duration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, duration);
      }
    },
    [removeToast]
  );

  const toastMethods = {
    success: (message: string, title?: string, duration?: number) =>
      addToast("success", message, title || "Success", duration),
    error: (message: string, title?: string, duration?: number) =>
      addToast("error", message, title || "Error", duration),
    info: (message: string, title?: string, duration?: number) =>
      addToast("info", message, title || "Information", duration),
    warning: (message: string, title?: string, duration?: number) =>
      addToast("warning", message, title || "Notice", duration),
  };

  return (
    <ToastContext.Provider value={{ toast: toastMethods }}>
      {children}

      {/* Floating Toast Notification Container */}
      <div className="fixed bottom-24 md:bottom-5 right-3 md:right-5 z-[9999] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-24px)] md:w-full pointer-events-none">
        {toasts.map((t) => {
          const isSuccess = t.type === "success";
          const isError = t.type === "error";
          const isWarning = t.type === "warning";
          const isInfo = t.type === "info";

          return (
            <div
              key={t.id}
              className={`pointer-events-auto rounded-2xl p-4 shadow-2xl border backdrop-blur-xl transition-all duration-300 animate-in slide-in-from-bottom-5 fade-in flex items-start gap-3 text-xs ${
                isSuccess
                  ? "bg-neutral-950/95 border-emerald-500/40 text-neutral-100 shadow-emerald-500/10"
                  : isError
                  ? "bg-neutral-950/95 border-rose-500/40 text-neutral-100 shadow-rose-500/10"
                  : isWarning
                  ? "bg-neutral-950/95 border-amber-500/40 text-neutral-100 shadow-amber-500/10"
                  : "bg-neutral-950/95 border-blue-500/40 text-neutral-100 shadow-blue-500/10"
              }`}
            >
              {/* Status Icon */}
              <div className="shrink-0 mt-0.5">
                {isSuccess && <CheckCircle2 className="w-5 h-5 text-emerald-400" />}
                {isError && <AlertCircle className="w-5 h-5 text-rose-400" />}
                {isWarning && <AlertTriangle className="w-5 h-5 text-amber-400" />}
                {isInfo && <Info className="w-5 h-5 text-blue-400" />}
              </div>

              {/* Title & Message */}
              <div className="flex-1 space-y-0.5 min-w-0">
                {t.title && (
                  <h5
                    className={`font-black text-xs tracking-tight ${
                      isSuccess
                        ? "text-emerald-400"
                        : isError
                        ? "text-rose-400"
                        : isWarning
                        ? "text-amber-400"
                        : "text-blue-400"
                    }`}
                  >
                    {t.title}
                  </h5>
                )}
                <p className="text-neutral-300 leading-relaxed font-medium">{t.message}</p>
              </div>

              {/* Dismiss Button */}
              <button
                onClick={() => removeToast(t.id)}
                className="text-neutral-500 hover:text-white shrink-0 p-1 rounded-lg transition-colors"
                title="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
