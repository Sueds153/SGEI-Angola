"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { Card } from "@/components/ui";

interface AdminSubRow {
  id: number;
  userId: number;
  planCode: string;
  status: string;
  amountKz: number;
  reference: string | null;
  paymentReference: string | null;
  subscriptionExpiresAt: string | null;
  email: string | null;
  phone: string | null;
  customerName: string | null;
}

export function XianyuSubscriptionsManager() {
  const [rows, setRows] = useState<AdminSubRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/xianyu/subscriptions");
      if (res.ok) {
        const json = await res.json();
        setRows(json.subscriptions || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAction(paymentRequestId: number, action: "APPROVE" | "REJECT") {
    setBusyId(paymentRequestId);
    try {
      const res = await fetch("/api/admin/xianyu/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentRequestId, action }),
      });
      if (res.ok) await load();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card className="mt-8 rounded-2xl overflow-hidden">
      <div className="border-b border-ink-100 px-5 py-4">
        <h2 className="text-lg font-semibold text-ink-900">Assinaturas de Pesquisa Xianyu</h2>
        <p className="text-xs text-ink-500">
          Ativação manual de planos mensais de pesquisa na Xianyu após confirmação do pagamento.
        </p>
      </div>
      {loading ? (
        <div className="flex items-center gap-2 p-6 text-sm text-ink-500">
          <Loader2 className="h-4 w-4 animate-spin" /> A carregar assinaturas...
        </div>
      ) : rows.length === 0 ? (
        <div className="p-6 text-center text-sm text-ink-500">
          Ainda não existem pedidos de assinatura Xianyu.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full admin-table text-sm">
            <thead className="bg-ink-50 text-xs uppercase tracking-wide text-ink-500">
              <tr>
                <th className="px-5 py-3 text-left font-medium">Cliente</th>
                <th className="px-5 py-3 text-left font-medium">Plano</th>
                <th className="px-5 py-3 text-left font-medium">Referência</th>
                <th className="px-5 py-3 text-left font-medium">Estado</th>
                <th className="px-5 py-3 text-left font-medium">Valor</th>
                <th className="px-5 py-3 text-right font-medium">Ação</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-ink-100">
                  <td className="px-5 py-3">
                    <div className="font-medium text-ink-900">
                      {row.customerName || row.email || row.phone || `Utilizador #${row.userId}`}
                    </div>
                    <div className="text-xs text-ink-500">{row.phone || row.email || ""}</div>
                  </td>
                  <td className="px-5 py-3 font-medium">
                    {row.planCode} ({row.amountKz.toLocaleString("pt-PT")} Kz)
                  </td>
                <td className="px-5 py-3 text-ink-600">
                  <span className="block">Pedido: {row.reference || "—"}</span>
                  <span className="block text-xs">Pagamento: {row.paymentReference || "não indicado"}</span>
                </td>
                  <td className="px-5 py-3 font-semibold">{row.status}</td>
                  <td className="px-5 py-3 text-xs text-ink-600">
                    {row.subscriptionExpiresAt ? new Date(row.subscriptionExpiresAt).toLocaleDateString("pt-PT") : "—"}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      {row.status === "PENDING_PAYMENT" && (
                        <button
                          type="button"
                          disabled={busyId === row.id}
                          onClick={() => handleAction(row.id, "APPROVE")}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" /> Confirmar pagamento
                        </button>
                      )}
                      {row.status === "PENDING_PAYMENT" && (
                        <button
                          type="button"
                          disabled={busyId === row.id}
                          onClick={() => handleAction(row.id, "REJECT")}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                        >
                          <X className="h-3.5 w-3.5" /> Rejeitar
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
