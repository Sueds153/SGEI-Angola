"use client";

import { useState } from "react";
import { Copy, CheckCheck, Share2, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function OrderActions({ reference }: { reference: string }) {
  const [copiedRef, setCopiedRef] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  function copyRef() {
    navigator.clipboard?.writeText(reference);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 1500);
  }

  function copyLink() {
    const orderUrl = typeof window !== "undefined" ? `${window.location.origin}/pedido/${reference}` : "";
    if (orderUrl) {
      navigator.clipboard?.writeText(orderUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1500);
    }
  }

  return (
    <div className="flex flex-wrap gap-2 w-full sm:w-auto">
      <Button variant="outline" size="sm" rounded="lg" onClick={copyRef}>
        {copiedRef ? <CheckCheck className="h-4 w-4 text-success-600 shrink-0" /> : <Copy className="h-4 w-4 shrink-0" />}
        {copiedRef ? "Copiado" : "Copiar ref."}
      </Button>
      <Button variant="ghost" size="sm" rounded="lg" onClick={copyLink}>
        {copiedLink ? <CheckCheck className="h-4 w-4 text-success-600 shrink-0" /> : <Share2 className="h-4 w-4 shrink-0" />}
        {copiedLink ? "Link copiado" : "Copiar link"}
      </Button>
      <a
        href={`https://wa.me/244922058136?text=${encodeURIComponent(`Olá ImportEasy! Preciso de ajuda com o pedido #${reference}`)}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        <Button size="sm" rounded="lg" variant="brand">
          <MessageCircle className="h-4 w-4 shrink-0" /> Ajuda WhatsApp
        </Button>
      </a>
    </div>
  );
}
