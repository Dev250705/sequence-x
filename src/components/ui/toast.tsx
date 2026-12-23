"use client";

import React, { createContext, useContext, useState, useCallback, useRef } from "react";
import { Check, AlertCircle, Info } from "lucide-react";

type ToastTone = "info" | "success" | "error";

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextType {
  showToast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, tone: ToastTone = "info") => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast({ id: Date.now(), message, tone });
    timerRef.current = setTimeout(() => {
      setToast(null);
    }, 2800);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          key={toast.id}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[120] animate-toast-in pointer-events-none"
        >
          <div className="flex items-center gap-2 rounded-full bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] px-4 py-2 text-sm font-medium shadow-[0_8px_28px_rgba(0,0,0,0.3)] whitespace-nowrap max-w-[92vw]">
            {toast.tone === "success" && (
              <span className="w-5 h-5 rounded-full bg-[#14965A]/15 text-[#14965A] flex items-center justify-center shrink-0">
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              </span>
            )}
            {toast.tone === "error" && (
              <span className="w-5 h-5 rounded-full bg-[#D63838]/15 text-[#D63838] flex items-center justify-center shrink-0">
                <AlertCircle className="w-3.5 h-3.5 stroke-[2.5]" />
              </span>
            )}
            {toast.tone === "info" && (
              <span className="w-5 h-5 rounded-full bg-[#123D30]/10 text-[#123D30] flex items-center justify-center shrink-0">
                <Info className="w-3.5 h-3.5 stroke-[2.5]" />
              </span>
            )}
            <span className="truncate">{toast.message}</span>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}
