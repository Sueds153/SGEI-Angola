"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui";
import { Alert } from "@/components/ui";
import { Loader2 } from "lucide-react";

export function AccountForms() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/" + (mode === "login" ? "login" : "register"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          mode === "login"
            ? { emailOrPhone: email, password }
            : { name, email, phone, password, website }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erro. Tenta novamente.");
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const hasSelectedXianyuPlan = ["BASIC", "PRO", "RESELLER"].includes(params.get("plano") || "");
      router.push(hasSelectedXianyuPlan ? `${window.location.pathname}${window.location.search}#xianyu-planos` : "/pedidos");
      router.refresh();
    } catch {
      setError("Erro de ligação.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="flex gap-1 p-1 rounded-lg bg-ink-100 mb-6">
        <button
          type="button"
          aria-pressed={mode === "login"}
          onClick={() => setMode("login")}
          className={
            "flex-1 min-h-11 py-2 text-sm font-semibold rounded-md transition " +
            (mode === "login" ? "bg-white shadow-sm text-ink-900" : "text-ink-600")
          }
        >
          Entrar
        </button>
        <button
          type="button"
          aria-pressed={mode === "register"}
          onClick={() => setMode("register")}
          className={
            "flex-1 min-h-11 py-2 text-sm font-semibold rounded-md transition " +
            (mode === "register" ? "bg-white shadow-sm text-ink-900" : "text-ink-600")
          }
        >
          Criar conta
        </button>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        {mode === "register" && (
          <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
            <label htmlFor="website">Deixa este campo vazio</label>
            <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </div>
        )}
        {mode === "register" && (
          <>
            <Input label="Nome" value={name} onChange={(e) => setName(e.target.value)} required />
            <Input label="Telefone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="923 456 789" required />
          </>
        )}
        <Input
          label={mode === "login" ? "Email ou telefone" : "Email (opcional)"}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required={mode === "register" ? false : true}
        />
        <Input
          label="Palavra-passe"
          type="password"
          minLength={mode === "register" ? 8 : undefined}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {mode === "register" && <p className="-mt-2 text-xs text-ink-500">Usa pelo menos 8 caracteres.</p>}
        {error && <Alert variant="danger">{error}</Alert>}
        <Button type="submit" size="lg" fullWidth loading={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {mode === "login" ? "Entrar" : "Criar conta"}
        </Button>
      </form>

      <p className="mt-4 text-xs text-ink-500 text-center">
        Usa a conta de cliente para consultar pedidos e gerir a pesquisa Xianyu. O acesso de administrador é feito noutra página.
      </p>
    </div>
  );
}
