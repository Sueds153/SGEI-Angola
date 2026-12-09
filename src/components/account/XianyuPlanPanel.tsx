"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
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
  paymentRequest: {
    id: number;
    planCode: string;
    amountKz: number;
    status: string;
    reference: string;
    paymentReference: string | null;
    createdAt: string;
  } | null;
  plans: XianyuPlanDefinition[];
}

export function XianyuPlanPanel() {
  const searchParams = useSearchParams();
  const requestedPlan = searchParams.get("plano");
  const validRequestedPlan = requestedPlan === "BASIC" || requestedPlan === "PRO" || requestedPlan === "RESELLER"
    ? requestedPlan
    : null;
  const [state, setState] = useState<SubscriptionApiState | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPlanOverride, setSelectedPlanOverride] = useState<"BASIC" | "PRO" | "RESELLER" | null>(null);
  const selectedPlan = selectedPlanOverride || validRequestedPlan || "PRO";
  const [proofRef, setProofRef] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function loadStatus() {
    return fetch("/api/xianyu/subscription")
      .then(async (res) => ({ res, json: (await res.json()) as SubscriptionApiState }))
      .then(({ res, json }) => {
        if (res.ok) setState(json);
      })
      .catch(() => {
        // Silencioso para não afectar o formulário principal de login
      })
      .finally(() => setLoading(false));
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
    <div id="xianyu-planos" className="space-y-4">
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
                : "Acesso gratuito"}
            </span>{" "}
            · {state.access.periodType === "MONTHLY"
              ? `${state.access.remainingInPeriod} de ${state.access.periodLimit} pesquisas novas disponíveis neste período.`
              : `${state.access.remainingInPeriod} de ${state.access.periodLimit} pesquisas gratuitas disponíveis hoje.`}
          </p>
        </div>
      </div>

      {state.access.subscriptionStatus === "ACTIVE" && state.subscription?.status === "ACTIVE" && (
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

      {state.paymentRequest?.status === "PENDING_PAYMENT" && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <Clock className="h-4 w-4 shrink-0 text-amber-700" />
          <span>
            Pedido {state.paymentRequest.reference} ({state.paymentRequest.planCode}, {formatKzAmount(state.paymentRequest.amountKz)}) em validação. O acesso actual mantém-se até à confirmação.
            {state.paymentRequest.paymentReference ? ` Referência de pagamento: ${state.paymentRequest.paymentReference}.` : ""}
          </span>
        </div>
      )}

      {!state.authenticated ? (
        <div className="space-y-3">
          <div className="grid gap-2">
            {state.plans.map((plan) => (
              <div key={plan.code} className="flex items-center justify-between gap-2 rounded-xl border border-ink-200 p-3 text-sm">
                <span><strong>{plan.name}</strong><span className="block text-xs text-ink-500">{plan.monthlySearchLimit} pesquisas novas/mês</span></span>
                <strong className="shrink-0">{formatKzAmount(plan.priceKz)}/mês</strong>
              </div>
            ))}
          </div>
          <p className="text-xs text-ink-500">Para pedir um plano, inicia sessão ou cria uma conta de cliente ImportEasy. O login de administrador é separado.</p>
          <Link href={`/conta?plano=${selectedPlan}#dados-conta`} className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-primary-600 px-4 text-sm font-semibold text-white">
            Entrar ou criar conta de cliente
          </Link>
        </div>
      ) : state.paymentRequest?.status === "PENDING_PAYMENT" ? null : (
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
                    onChange={() => setSelectedPlanOverride(plan.code as "BASIC" | "PRO" | "RESELLER")}
                  />
                  <div>
                    <p className="font-bold text-ink-900">{plan.name}</p>
                    <p className="text-ink-500">{plan.monthlySearchLimit} pesquisas novas/mês</p>
                  </div>
                </div>
                <span className="font-bold text-ink-950 tabular-nums">
                  {formatKzAmount(plan.priceKz)}/mês
                </span>
              </label>
            ))}
          </div>

          <div className="rounded-xl border border-ink-200 bg-ink-50 p-3 text-xs leading-5 text-ink-700">
            <p className="font-semibold text-ink-900">Pagamento Multicaixa</p>
            <p>Transfere o valor do plano seleccionado para <strong>929 423 278</strong> no Multicaixa Express ou usa a referência Multicaixa <strong>Entidade 10116 · Referência 929 423 278</strong>.</p>
            <p className="mt-1">Depois de pagares, indica a referência da operação abaixo. A equipa confirma o pagamento antes de activar o plano.</p>
          </div>

          <Input
            label="Referência da operação (opcional)"
            placeholder="Referência indicada pelo Multicaixa"
            value={proofRef}
            onChange={(e) => setProofRef(e.target.value)}
          />

          {error && <Alert variant="danger">{error}</Alert>}
          {message && <Alert variant="success">{message}</Alert>}

          <Button type="submit" size="md" fullWidth loading={submitting}>
            Já paguei — registar para confirmação
          </Button>
        </form>
      )}
    </div>
  );
}
