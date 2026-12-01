"use client";

import { useState, useRef, useId } from "react";
import {
  UploadCloud,
  CheckCircle2,
  FileText,
  AlertCircle,
  Eye,
  MessageCircle,
  Shield,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";

interface PaymentProofUploadProps {
  orderReference: string;
  currentProofUrl?: string | null;
  paymentStatus?: string;
  onSuccess?: (proofUrl: string) => void;
}

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB (compatível com limite serverless da Vercel)
const MAX_CLIENT_IMAGE_INPUT_BYTES = 15 * 1024 * 1024;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function compressImageIfNeeded(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;

  const shouldCompress =
    file.size > 700 * 1024 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type);

  if (!shouldCompress) return file;

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const maxSide = 1600;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const scale = maxSide / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              resolve(file);
              return;
            }
            if (blob.size < file.size || file.size > MAX_UPLOAD_BYTES) {
              const baseName = file.name.replace(/\.[^.]+$/, "") || "comprovativo";
              resolve(new File([blob], `${baseName}.jpg`, { type: "image/jpeg" }));
            } else {
              resolve(file);
            }
          },
          "image/jpeg",
          0.82
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

export function PaymentProofUpload({
  orderReference,
  currentProofUrl,
  paymentStatus,
  onSuccess,
}: PaymentProofUploadProps) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [transactionCode, setTransactionCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedProofUrl, setSavedProofUrl] = useState<string | null>(currentProofUrl || null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const txInputId = useId();

  const isReviewing = paymentStatus === "REVIEW" || paymentStatus === "SENT" || success;
  const isPaid = paymentStatus === "PAID";

  const clearSelectedFile = () => {
    setFile(null);
    setPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const processSelectedFile = async (selected: File | undefined) => {
    setError(null);
    if (!selected) return;

    if (!selected.type.startsWith("image/") && selected.type !== "application/pdf") {
      setError("Formato não suportado. Envia uma imagem (JPG, PNG, WEBP) ou PDF.");
      return;
    }

    if (selected.type === "application/pdf" && selected.size > MAX_UPLOAD_BYTES) {
      setError("O PDF é demasiado grande (máximo 4 MB).");
      return;
    }

    if (selected.size > MAX_CLIENT_IMAGE_INPUT_BYTES) {
      setError("A imagem selecionada excede 15 MB. Escolhe outra imagem.");
      return;
    }

    const prepared = await compressImageIfNeeded(selected);
    if (prepared.size > MAX_UPLOAD_BYTES) {
      setError("O ficheiro excede 4 MB após compressão. Tenta uma captura de ecrã mais leve.");
      return;
    }

    setFile(prepared);
    if (prepared.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () => setPreview(reader.result as string);
      reader.readAsDataURL(prepared);
    } else {
      setPreview(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    void processSelectedFile(e.target.files?.[0]);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    void processSelectedFile(e.dataTransfer.files?.[0]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file && !transactionCode.trim()) {
      setError("Anexa a foto do comprovativo ou indica o código da transação.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("reference", orderReference);
      if (file) formData.append("file", file);
      if (transactionCode.trim()) formData.append("transactionCode", transactionCode.trim());

      const res = await fetch("/api/orders/proof", {
        method: "POST",
        body: formData,
      });

      const rawText = await res.text();
      let data: { ok?: boolean; error?: string; proofUrl?: string } | null = null;
      try {
        data = rawText ? JSON.parse(rawText) : null;
      } catch {
        data = null;
      }

      if (res.status === 413) {
        throw new Error("O ficheiro é demasiado grande para envio (máximo 4 MB). Tenta uma imagem mais leve.");
      }

      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Não foi possível guardar o comprovativo. Tenta novamente.");
      }

      setSuccess(true);
      clearSelectedFile();
      if (data.proofUrl) setSavedProofUrl(data.proofUrl);
      if (onSuccess) onSuccess(data.proofUrl || "");
    } catch (err: any) {
      setError(err?.message || "Erro de ligação. Tenta novamente.");
    } finally {
      setLoading(false);
    }
  };

  if (isPaid) {
    return (
      <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-3 text-left">
        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
        <div className="min-w-0">
          <h4 className="font-semibold text-sm">Pagamento confirmado e aprovado</h4>
          <p className="text-xs text-emerald-800 mt-0.5 leading-relaxed">
            O comprovativo foi validado pela nossa equipa. O pedido está em processamento de compra.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-white border border-ink-200 p-4 sm:p-5 shadow-sm text-left">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-ink-100">
        <div className="flex items-center gap-2 min-w-0">
          <UploadCloud className="w-5 h-5 text-brand-600 shrink-0" />
          <h3 className="font-semibold text-ink-900 text-sm sm:text-base">
            Enviar comprovativo
          </h3>
        </div>
        {isReviewing ? (
          <span className="shrink-0 text-[11px] font-semibold bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            Em validação
          </span>
        ) : (
          <span className="shrink-0 text-[11px] font-semibold bg-brand-50 text-brand-700 px-2.5 py-1 rounded-full">
            Verificação direta
          </span>
        )}
      </div>

      {isReviewing && !file && (
        <div className="mt-3.5 space-y-2.5">
          {!success && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1">
              <p className="font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Comprovativo recebido para validação</span>
              </p>
              <p className="text-amber-800 leading-relaxed">
                A nossa equipa está a confirmar a transferência. O estado do pedido será atualizado automaticamente.
              </p>
            </div>
          )}

          {savedProofUrl && (
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-ink-50 border border-ink-200 text-xs text-ink-700">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-brand-600 shrink-0" />
                <span className="truncate font-medium">Comprovativo registado</span>
              </div>
              <a
                href={savedProofUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:text-brand-700 shrink-0 py-1 px-2 rounded-lg hover:bg-brand-50 transition"
              >
                <Eye className="w-3.5 h-3.5 shrink-0" /> Ver ficheiro
              </a>
            </div>
          )}

          <p className="text-[11px] text-ink-500">
            Precisas de enviar outro talão? Seleciona um novo ficheiro abaixo.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-3.5 space-y-4">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,application/pdf"
          onChange={handleFileChange}
          className="sr-only"
          aria-label="Selecionar ficheiro de comprovativo"
        />

        {file ? (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            className="rounded-xl border border-ink-200 bg-ink-50/70 p-3 space-y-3"
          >
            {preview ? (
              <div className="bg-white rounded-lg border border-ink-200/80 p-2 flex items-center justify-center overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preview}
                  alt="Pré-visualização do comprovativo"
                  className="max-h-44 w-auto rounded object-contain"
                />
              </div>
            ) : (
              <div className="bg-white rounded-lg border border-ink-200/80 p-4 flex items-center justify-center gap-2 text-ink-700">
                <FileText className="w-5 h-5 text-brand-600 shrink-0" />
                <span className="text-xs font-semibold">Documento PDF pronto para envio</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-brand-600 shrink-0" />
                <span className="text-xs font-medium text-ink-800 truncate">{file.name}</span>
              </div>
              <span className="text-[11px] text-ink-500 shrink-0 tabular-nums">
                {formatFileSize(file.size)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-10 px-3 py-2 rounded-lg border border-ink-200 bg-white hover:bg-ink-100 text-xs font-semibold text-ink-800 inline-flex items-center justify-center gap-1.5 transition"
              >
                <RefreshCw className="w-3.5 h-3.5 shrink-0" /> Trocar
              </button>
              <button
                type="button"
                onClick={clearSelectedFile}
                className="min-h-10 px-3 py-2 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-xs font-semibold text-red-700 inline-flex items-center justify-center gap-1.5 transition"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" /> Remover
              </button>
            </div>
          </div>
        ) : (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full border border-dashed border-ink-300 hover:border-brand-500 rounded-xl p-4 sm:p-5 text-center cursor-pointer transition bg-ink-50/60 hover:bg-brand-50/30 group"
            >
              <div className="space-y-1.5 py-1">
                <div className="w-10 h-10 rounded-full bg-brand-100 text-brand-600 grid place-items-center mx-auto group-hover:scale-105 transition">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <p className="text-xs sm:text-sm font-semibold text-ink-900">
                  Toca para anexar a foto ou captura do talão
                </p>
                <p className="text-[11px] text-ink-500">
                  JPG, PNG, WEBP ou PDF (até 4 MB)
                </p>
              </div>
            </button>
          </div>
        )}

        <div>
          <label htmlFor={txInputId} className="block text-xs font-medium text-ink-700 mb-1.5">
            Código da transação Multicaixa Express (opcional)
          </label>
          <input
            id={txInputId}
            type="text"
            value={transactionCode}
            onChange={(e) => setTransactionCode(e.target.value)}
            placeholder="Ex: 9841203"
            className="w-full min-h-11 px-3.5 py-2.5 rounded-xl border border-ink-200 bg-white text-base sm:text-sm text-ink-900 placeholder:text-ink-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-500/15 outline-none font-mono transition"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5 leading-relaxed"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span className="min-w-0">{error}</span>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2.5 leading-relaxed"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span className="min-w-0">
              Comprovativo enviado com sucesso! Vamos validar o pagamento no nosso painel.
            </span>
          </div>
        )}

        <Button
          type="submit"
          variant="brand"
          rounded="lg"
          fullWidth
          size="md"
          loading={loading}
          disabled={loading || (!file && !transactionCode.trim())}
          className="font-semibold"
        >
          {loading ? "A enviar comprovativo..." : "Enviar comprovativo"}
        </Button>
      </form>

      <div className="mt-4 pt-3 border-t border-ink-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-ink-500">
        <span className="inline-flex items-center gap-1.5">
          <Shield className="w-4 h-4 text-brand-600 shrink-0" />
          <span>Validação segura pela equipa</span>
        </span>
        <a
          href={`https://wa.me/244922058136?text=${encodeURIComponent(
            `Olá ImportEasy! Preciso de ajuda com o comprovativo do pedido #${orderReference}.`
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:text-emerald-800 py-1 transition"
        >
          <MessageCircle className="w-4 h-4 shrink-0" />
          <span>Apoio no WhatsApp (922 058 136)</span>
        </a>
      </div>
    </div>
  );
}
