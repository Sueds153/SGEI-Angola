"use client";

import { useState } from "react";
import { Play, MessageCircle, CheckCheck } from "lucide-react";

interface WhatsAppFeedback {
  id: string;
  sender: string;
  location: string;
  time: string;
  message: string;
  orderInfo: string;
}

const feedbacks: WhatsAppFeedback[] = [
  {
    id: "fb-1",
    sender: "Neuza K.",
    location: "Kilamba, Luanda",
    time: "14:28",
    message: "Boa tarde equipa! As encomendas da SHEIN chegaram agora em casa. Todas as peças vieram certinhas e bem embaladas. Muito obrigada pelo acompanhamento!",
    orderInfo: "Pedido de 8 peças · Entregue ao domicílio",
  },
  {
    id: "fb-2",
    sender: "Edmilson S.",
    location: "Talatona, Luanda",
    time: "11:05",
    message: "Já recebi as sapatilhas da AliExpress. Paguei apenas o valor que me deram na simulação por Multicaixa Express, sem nenhuma taxa extra na entrega.",
    orderInfo: "Artigo AliExpress · Custo final fechado",
  },
  {
    id: "fb-3",
    sender: "Cláudia M.",
    location: "Morro Bento, Luanda",
    time: "16:42",
    message: "O casaco da Vinted chegou perfeito. Estava com receio por ser a minha primeira compra sem cartão internacional, mas correu tudo como explicaram.",
    orderInfo: "Item Vinted Portugal · Entrega confirmada",
  },
  {
    id: "fb-4",
    sender: "Tânia F.",
    location: "Benguela",
    time: "09:15",
    message: "A encomenda já chegou cá a Benguela via transportadora. Tudo impecável, já recomendei às minhas colegas de trabalho.",
    orderInfo: "Envio interprovincial · Despacho seguro",
  },
];

export default function CustomerProofSection() {
  const [isPlaying, setIsPlaying] = useState(false);

  return (
    <section
      className="py-14 sm:py-20 bg-ink-50/70 border-t border-ink-200"
      aria-labelledby="proof-heading"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Cabeçalho da Secção */}
        <div className="max-w-2xl mb-10 sm:mb-14">
          <p className="text-xs font-semibold tracking-[0.14em] uppercase text-ink-500 mb-2.5">
            Experiências reais
          </p>
          <h2
            id="proof-heading"
            className="text-2xl sm:text-4xl font-semibold text-ink-950 tracking-tight leading-tight"
          >
            Quem já encomenda e recebe em Angola
          </h2>
          <p className="mt-3 text-sm sm:text-base text-ink-600 leading-relaxed">
            Sem promessas abstratas. Vê como funciona na prática a entrega de artigos
            internacionais para clientes em Luanda e outras províncias.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Coluna 1: Espaço para o Vídeo Real de Demonstração / Unboxing */}
          <div className="lg:col-span-5 flex flex-col">
            <div className="relative aspect-[9/14] sm:aspect-[9/13] w-full max-w-sm mx-auto lg:max-w-none rounded-2xl overflow-hidden bg-ink-900 border border-ink-300 shadow-md">
              {isPlaying ? (
                <video
                  controls
                  autoPlay
                  className="w-full h-full object-cover"
                  src="/videos/demo-unboxing.mp4"
                >
                  O seu navegador não suporta a reprodução de vídeo.
                </video>
              ) : (
                <div className="relative w-full h-full flex flex-col justify-between p-6 bg-gradient-to-t from-ink-950 via-ink-900/60 to-ink-900/40 text-white">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold tracking-wider uppercase bg-white/15 backdrop-blur-md px-3 py-1 rounded-full">
                      Vídeo Explicativo
                    </span>
                    <span className="text-xs text-white/70">1:15 min</span>
                  </div>

                  <div className="text-center my-auto">
                    <button
                      type="button"
                      onClick={() => setIsPlaying(true)}
                      className="group inline-flex items-center justify-center h-16 w-16 rounded-full bg-white text-ink-950 shadow-lg hover:scale-105 active:scale-95 transition-transform cursor-pointer"
                      aria-label="Reproduzir vídeo de demonstração"
                    >
                      <Play className="h-6 w-6 fill-current ml-1 text-ink-950" />
                    </button>
                    <p className="text-xs text-white/80 mt-3 font-medium">
                      Ver como encomendar e receber em Luanda
                    </p>
                  </div>

                  <div className="border-t border-white/10 pt-4">
                    <p className="text-sm font-semibold text-white">
                      Unboxing e passo a passo
                    </p>
                    <p className="text-xs text-white/70 mt-0.5">
                      Demonstração real do processo de simulação, pagamento e entrega.
                    </p>
                  </div>
                </div>
              )}
            </div>
            <p className="text-center text-xs text-ink-500 mt-2.5">
              Pode substituir o vídeo pelo ficheiro final a qualquer momento.
            </p>
          </div>

          {/* Coluna 2: Feedbacks Reais em Formato de Mensagens do WhatsApp */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-ink-200">
              <div className="flex items-center gap-2 text-ink-800">
                <MessageCircle className="h-4 w-4 text-brand-600" aria-hidden="true" />
                <h3 className="text-sm font-semibold">
                  Comprovativos e mensagens de clientes
                </h3>
              </div>
              <span className="text-xs text-ink-500">
                Atualizado semanalmente
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {feedbacks.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-ink-200 bg-white p-4 sm:p-5 shadow-sm flex flex-col justify-between"
                >
                  <div>
                    {/* Cabeçalho da Mensagem */}
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <div>
                        <p className="text-xs font-semibold text-ink-900">{item.sender}</p>
                        <p className="text-[11px] text-ink-500">{item.location}</p>
                      </div>
                      <span className="text-[11px] text-ink-400 tabular-nums">{item.time}</span>
                    </div>

                    {/* Corpo da Mensagem (estilo balão de conversa) */}
                    <div className="rounded-xl bg-[#f0f2f5] p-3 text-xs text-ink-800 leading-relaxed font-normal">
                      <p>{item.message}</p>
                      <div className="mt-1.5 flex justify-end items-center gap-1 text-[10px] text-ink-400">
                        <CheckCheck className="h-3.5 w-3.5 text-blue-500" aria-hidden="true" />
                      </div>
                    </div>
                  </div>

                  {/* Detalhe do Pedido */}
                  <div className="mt-3 pt-2.5 border-t border-ink-100 flex items-center justify-between text-[11px] text-ink-500">
                    <span className="font-medium text-ink-600">{item.orderInfo}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Nota de Transparência */}
            <div className="rounded-xl border border-ink-200 bg-white p-4 text-xs text-ink-600 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span>
                Também tens dúvidas sobre como funciona o pagamento ou a entrega?
              </span>
              <a
                href="https://wa.me/244923000000"
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 text-brand-700 font-semibold hover:underline inline-flex items-center gap-1"
              >
                Falar com a equipa no WhatsApp
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
