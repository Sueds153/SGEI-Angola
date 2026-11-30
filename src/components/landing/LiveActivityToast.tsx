"use client";

import { useEffect, useState } from "react";
import { PackageCheck, X } from "lucide-react";

interface ActivityItem {
  id: string;
  action: string;
  location: string;
  timeAgo: string;
}

const activities: ActivityItem[] = [
  {
    id: "act-1",
    action: "Simulação de 6 vestidos SHEIN",
    location: "Kilamba, Luanda",
    timeAgo: "há 3 min",
  },
  {
    id: "act-2",
    action: "Carga AliExpress despachada",
    location: "Benguela",
    timeAgo: "há 12 min",
  },
  {
    id: "act-3",
    action: "Casaco Vinted desalfandegado",
    location: "Aeroporto Luanda",
    timeAgo: "há 19 min",
  },
  {
    id: "act-4",
    action: "Lote de calçado para revenda",
    location: "Talatona, Luanda",
    timeAgo: "há 26 min",
  },
  {
    id: "act-5",
    action: "Encomenda recebida com sucesso",
    location: "Morro Bento, Luanda",
    timeAgo: "há 34 min",
  },
  {
    id: "act-6",
    action: "Despacho interprovincial confirmado",
    location: "Lubango, Huíla",
    timeAgo: "há 45 min",
  },
];

export default function LiveActivityToast() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    if (isDismissed) return;

    // Inicia após 4 segundos da página carregar
    const initialTimer = setTimeout(() => {
      setIsVisible(true);
    }, 4000);

    // Ciclo a cada 18 segundos: 6s visível + 12s escondido
    const interval = setInterval(() => {
      setIsVisible(false);
      setTimeout(() => {
        setCurrentIndex((prev) => (prev + 1) % activities.length);
        setIsVisible(true);
      }, 1000);
    }, 16000);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [isDismissed]);

  if (isDismissed) return null;

  const currentActivity = activities[currentIndex];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed z-30 bottom-20 left-4 right-4 sm:right-auto sm:left-6 sm:bottom-6 sm:max-w-sm transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        isVisible
          ? "translate-y-0 opacity-100 pointer-events-auto"
          : "translate-y-4 opacity-0 pointer-events-none"
      }`}
    >
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-ink-200/90 bg-white/95 p-3 sm:p-3.5 shadow-lg backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <PackageCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-semibold text-ink-950 leading-tight">
              {currentActivity.action}
            </p>
            <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-ink-500">
              <span className="font-medium text-brand-700">{currentActivity.location}</span>
              <span aria-hidden="true">·</span>
              <span>{currentActivity.timeAgo}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsDismissed(true)}
          className="p-1 rounded-lg text-ink-400 hover:text-ink-600 hover:bg-ink-100 transition-colors"
          title="Fechar notificação"
          aria-label="Fechar notificação"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
