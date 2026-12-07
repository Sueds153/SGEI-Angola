"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Alert, Input } from "@/components/ui";
import { formatKzAmount } from "@/lib/money";
import type { XianyuAccessStatus, XianyuPlanDefinition } from "@/lib/xianyu/types";

interface SubscriptionApiState {
  authenticated: boolean;
  access: XianyuAccessStatus;
  subscription: {
    id: number;
    planCode: string;
    status: string;
    reference: string | null;
    expiresAt: string | null;
  } | null;
  plans: XianyuPlanDefinition[];
}

export function XianyuPlanPanel() {
  const [state, setState] = useState<SubscriptionApiState | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<"BASIC" | "PRO" | "RESELLER">("PRO");
  const [proofRef, setProofRef] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadStatus() {
    setLoading(true);
    try {
      const res = await fetch("/api/xianyu/subscription");
      const json = (await res.json()) as SubscriptionApiState;
      if (res.ok) setState(json);
    } catch {
      // Silencioso para não afetar o formulário principal de login
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadStatus();
  }, []);

  async function requestActivation(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/xianyu/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planCode: selectedPlan,
          reference: proofRef.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Não foi possível enviar o pedido.");
        return;
      }
      setMessage(
        `Pedido registado com referência ${json.reference}. Envia o comprovativo para a equipa validar e ativar o teu plano.`
      );
      setProofRef("");
      await loadStatus();
    } catch {
      setError("Erro de ligação ao enviar o pedido.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-ink-500 py-3">
        <Loader2 className="h-4 w-4 animate-spin" />
        A verificar acesso à pesquisa Xianyu...
      </div>
    );
  }

  if (!state) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-1.5 text-lg font-bold text-ink-900">
            <Sparkles className="h-4 w-4 text-emerald-700" />
            Pesquisa Xianyu (China)
          </h2>
          <p className="mt-1 text-xs text-ink-600">
            Estado atual:{" "}
            <span className="font-semibold text-ink-900">
              {state.access.subscriptionStatus === "ACTIVE"
                ? `Plano ${state.access.planCode} ativo`
                : state.access.subscriptionStatus === "PENDING_PAYMENT"
                  ? "Pagamento em verificação"
                  : "Acesso gratuito limitado"}
            </span>{" "}
            · {state.access.remainingToday} de {state.access.dailyLimit} buscas disponíveis hoje.
          </p>
        </div>
      </div>

      {state.subscription?.status === "ACTIVE" && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          <span>
            Assinatura ativa ({state.subscription.planCode}).
            {state.subscription.expiresAt
              ? ` Válida até ${new Date(state.subscription.expiresAt).toLocaleDateString("pt-PT")}.`
              : ""}
          </span>
        </div>
      )}

      {state.subscription?.status === "PENDING_PAYMENT" && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <Clock className="h-4 w-4 shrink-0 text-amber-700" />
          <span>
            Pedido {state.subscription.reference || ""} em validação pelo administrador.
          </span>
        </div>
      )}

      {!state.authenticated ? (
        <p className="text-xs text-ink-500">
          Inicia sessão acima para gerir ou pedir ativação de um plano mensal Xianyu.
        </p>
      ) : (
        <form onSubmit={requestActivation} className="space-y-3 pt-1">
          <div className="grid gap-2">
            {state.plans.map((plan) => (
              <label
                key={plan.code}
                className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 text-xs transition ${
                  selectedPlan === plan.code
                    ? "border-primary-500 bg-primary-50/50"
                    : "border-ink-200 hover:bg-ink-50"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <input
                    type="radio"
                    name="xianyuPlan"
                    value={plan.code}
                    checked={selectedPlan === plan.code}
                    onChange={() => setSelectedPlan(plan.code as "BASIC" | "PRO" | "RESELLER")}
                  />
                  <div>
                    <p className="font-bold text-ink-900">{plan.name}</p>
                    <p className="text-ink-500">{plan.dailySearchLimit} buscas/dia</p>
                  </div>
                </div>
                <span className="font-bold text-ink-950 tabular-nums">
                  {formatKzAmount(plan.priceKz)}/mês
                </span>
              </label>
            ))}
          </div>

          <Input
            label="Referência Multicaixa Express / IBAN (opcional)"
            placeholder="Ex.: MCX-987654"
            value={proofRef}
            onChange={(e) => setProofRef(e.target.value)}
          />

          {error && <Alert variant="danger">{error}</Alert>}
          {message && <Alert variant="success">{message}</Alert>}

          <Button type="submit" size="md" fullWidth loading={submitting}>
            Solicitar ativação do plano
          </Button>
        </form>
      )}
    </div>
  );
}
