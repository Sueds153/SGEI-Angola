"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Package } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui";

export function OrderLookupForm() {
  const router = useRouter();
  const [reference, setReference] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const ref = reference.trim().toUpperCase().replace(/^#/, "");
      if (!ref) {
        setError("Indica a referência do pedido.");
        return;
      }
      const normalizedRef = ref.startsWith("SG-") ? ref : `SG-${ref.replace(/^SG/, "")}`;
      const res = await fetch(`/api/orders/lookup?reference=${encodeURIComponent(normalizedRef)}`);
      if (!res.ok) {
        setError("Pedido não encontrado. Verifica a referência ou inicia sessão para consultar um pedido antigo.");
        return;
      }
      router.push(`/pedido/${normalizedRef}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Input
        label="Referência do pedido"
        placeholder="Ex: SG-A1B2C3D4E5F678901234ABCD"
        value={reference}
        onChange={(e) => setReference(e.target.value)}
      />

      {error && <p className="text-sm text-danger-600">{error}</p>}

      <Button type="submit" loading={loading} size="lg">
        <Search className="h-4 w-4" /> Consultar pedido
      </Button>

      <p className="text-xs text-ink-500">
        A referência funciona como chave privada do pedido. Guarda-a e não a partilhes publicamente.
      </p>
    </form>
  );
}
