"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { type StatusDoChamado, statusDoChamado } from "@/casos-de-uso/derivacao";
import { nomeDoStatus } from "@/componentes/chamados";
import { link } from "@/componentes/estilos";
import { MarcadorDeStatus } from "@/componentes/status";

const NOME_DO_COOKIE = "intervo_chamados_status";
const UM_ANO_EM_SEGUNDOS = 60 * 60 * 24 * 365;

function gravarCookieDeStatus(valor: string | null) {
  if (valor === null) {
    document.cookie = `${NOME_DO_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
    return;
  }
  document.cookie = `${NOME_DO_COOKIE}=${encodeURIComponent(valor)}; Path=/; Max-Age=${UM_ANO_EM_SEGUNDOS}; SameSite=Lax`;
}

export function FiltroDeStatus({
  base,
  selecionado,
  contagem,
  tipo,
  busca,
  parados,
  foraDoPrazo,
}: {
  base: string;
  selecionado: StatusDoChamado | null;
  contagem: Record<StatusDoChamado, number>;
  tipo: string;
  busca: string;
  parados: boolean;
  foraDoPrazo: boolean;
}) {
  const router = useRouter();
  const [atualizando, iniciar] = useTransition();

  // um status por vez; clicar no marcado volta a mostrar todos
  const alternar = (status: StatusDoChamado) => {
    const valor = status === selecionado ? null : status;
    gravarCookieDeStatus(valor);

    const params = new URLSearchParams();
    if (valor) params.set("status", valor);
    if (tipo) params.set("tipo", tipo);
    if (busca.trim()) params.set("busca", busca.trim());
    if (parados) params.set("parados", "sim");
    if (foraDoPrazo) params.set("fora", "sim");
    iniciar(() => {
      const consulta = params.toString();
      router.replace(consulta ? `${base}?${consulta}` : base, { scroll: false });
    });
  };

  return (
    <nav aria-label="Chamados por status" aria-busy={atualizando} className="mt-5">
      <ul className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {statusDoChamado.map((status) => {
          const marcado = status === selecionado;
          return (
            <li key={status}>
              <button
                type="button"
                aria-pressed={marcado}
                onClick={() => alternar(status)}
                className={`flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors duration-150 motion-reduce:transition-none sm:w-auto ${
                  marcado
                    ? "border-teal-escuro bg-andamento-fundo font-semibold text-tinta"
                    : "border-linha bg-papel text-apoio hover:border-teal hover:text-tinta"
                }`}
              >
                <MarcadorDeStatus status={status} />
                <span className="min-w-0 flex-1 truncate text-left sm:overflow-visible">
                  {nomeDoStatus[status]}
                </span>
                <span className="font-bold tabular-nums sm:ml-1">{contagem[status]}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function BotaoLimparFiltro({ base }: { base: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        gravarCookieDeStatus(null);
        router.replace(base, { scroll: false });
      }}
      className={`inline-flex min-h-11 cursor-pointer items-center text-sm sm:min-h-10 ${link}`}
    >
      Limpar
    </button>
  );
}
