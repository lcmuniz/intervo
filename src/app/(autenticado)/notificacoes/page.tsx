import type { Metadata } from "next";
import Link from "next/link";
import { listarNotificacoes } from "@/casos-de-uso/notificacoes";
import { dataEHora } from "@/componentes/chamados";
import { botaoSecundario } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { listaDeLinhas } from "@/componentes/linha-de-chamado";
import { CabecalhoDePagina, Vazio } from "@/componentes/pagina";
import { Selo } from "@/componentes/status";
import type { TipoDeNotificacao } from "@/db/esquema";
import { contexto } from "@/servidor/contexto";
import { exigirUsuario } from "@/servidor/sessao";
import {
  acaoAbrirNotificacao,
  acaoMarcarComoLida,
  acaoMarcarComoNaoLida,
  acaoMarcarTodasComoLidas,
} from "./acoes";

export const metadata: Metadata = { title: "Notificações" };

const etiquetaDoTipo: Record<
  TipoDeNotificacao,
  { nome: string; tom: "neutro" | "info" | "andamento" | "aviso" | "sucesso" | "erro" }
> = {
  chamado_aberto: { nome: "Novo Chamado", tom: "aviso" },
  status_alterado: { nome: "Status", tom: "andamento" },
  comentario_publico: { nome: "Comentário", tom: "info" },
  comentario_interno: { nome: "Nota interna", tom: "neutro" },
  item_atribuido: { nome: "Item atribuído", tom: "sucesso" },
  mencao: { nome: "Menção", tom: "info" },
  meta_perto: { nome: "Meta perto", tom: "aviso" },
  meta_estourada: { nome: "Meta estourada", tom: "erro" },
};

export default async function PaginaDeNotificacoes({
  searchParams,
}: {
  searchParams: Promise<{ filtro?: string }>;
}) {
  const ator = await exigirUsuario();
  const { filtro } = await searchParams;
  const somenteNaoLidas = filtro === "nao-lidas";
  const { notificacoes, naoLidas } = await listarNotificacoes(contexto(), ator, {
    somenteNaoLidas,
  });

  const descricao =
    naoLidas === 0
      ? "Todas as suas notificações foram lidas."
      : naoLidas === 1
        ? "Você tem 1 notificação não lida."
        : `Você tem ${naoLidas} notificações não lidas.`;

  return (
    <div className="mx-auto max-w-6xl">
      <CabecalhoDePagina titulo="Notificações" descricao={descricao}>
        {naoLidas > 0 && (
          <Formulario
            acao={acaoMarcarTodasComoLidas}
            enviar="Marcar todas como lidas"
            classeDoBotao={botaoSecundario}
            className="flex flex-col items-end gap-2"
          />
        )}
      </CabecalhoDePagina>

      <nav aria-label="Filtro de notificações" className="mt-5 flex flex-wrap gap-2">
        <Link
          href="/notificacoes"
          aria-current={!somenteNaoLidas ? "page" : undefined}
          className={`inline-flex min-h-10 items-center rounded-lg border px-3.5 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none ${
            !somenteNaoLidas
              ? "border-teal-escuro bg-teal-escuro text-white"
              : "border-linha bg-papel text-tinta hover:bg-suave"
          }`}
        >
          Todas
        </Link>
        <Link
          href="/notificacoes?filtro=nao-lidas"
          aria-current={somenteNaoLidas ? "page" : undefined}
          className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3.5 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none ${
            somenteNaoLidas
              ? "border-teal-escuro bg-teal-escuro text-white"
              : "border-linha bg-papel text-tinta hover:bg-suave"
          }`}
        >
          Não lidas
          {naoLidas > 0 && (
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${
                somenteNaoLidas ? "bg-white/20 text-white" : "bg-acao text-white"
              }`}
            >
              {naoLidas}
            </span>
          )}
        </Link>
      </nav>

      <div className="mt-5">
        {notificacoes.length === 0 ? (
          <Vazio>
            {somenteNaoLidas
              ? "Nenhuma notificação não lida."
              : "Nenhuma notificação ainda. Comentários, mudanças de status e atribuições aparecerão aqui."}
          </Vazio>
        ) : (
          <ul className={listaDeLinhas}>
            {notificacoes.map((item) => {
              const info = etiquetaDoTipo[item.tipo];
              return (
                <li
                  key={item.id}
                  className={`flex items-start gap-3 px-4 py-3.5 sm:px-5 ${
                    item.lida ? "bg-papel" : "bg-andamento-fundo/45"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`mt-2 size-2.5 shrink-0 rounded-full ${
                      item.lida ? "border border-linha bg-transparent" : "bg-acao"
                    }`}
                  />
                  <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-6 gap-y-3">
                    <div className="min-w-0 sm:flex-1">
                      <form action={acaoAbrirNotificacao}>
                        <input type="hidden" name="notificacaoId" value={item.id} />
                        <button
                          type="submit"
                          className={`cursor-pointer text-left break-words text-tinta underline decoration-transparent decoration-2 underline-offset-2 transition-colors duration-150 hover:decoration-teal-escuro motion-reduce:transition-none ${
                            item.lida ? "font-medium" : "font-semibold"
                          }`}
                        >
                          {item.titulo}
                        </button>
                      </form>
                      {item.detalhe && (
                        <p className="mt-1 text-sm break-words text-apoio">{item.detalhe}</p>
                      )}
                      <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-apoio">
                        <Selo tom={info.tom}>{info.nome}</Selo>
                        <span className="font-medium text-tinta">{item.projeto}</span>
                        <span>·</span>
                        <span>{item.autor}</span>
                        <span>·</span>
                        <span className="tabular-nums">{dataEHora(item.criadoEm)}</span>
                        <span className="sr-only">{item.lida ? " (lida)" : " (não lida)"}</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {item.lida ? (
                        <Formulario
                          acao={acaoMarcarComoNaoLida}
                          enviar="Marcar como não lida"
                          descricaoDoBotao={`Marcar como não lida: ${item.titulo}`}
                          classeDoBotao={botaoSecundario}
                          className="flex"
                        >
                          <input type="hidden" name="notificacaoId" value={item.id} />
                        </Formulario>
                      ) : (
                        <Formulario
                          acao={acaoMarcarComoLida}
                          enviar="Marcar como lida"
                          descricaoDoBotao={`Marcar como lida: ${item.titulo}`}
                          classeDoBotao={botaoSecundario}
                          className="flex"
                        >
                          <input type="hidden" name="notificacaoId" value={item.id} />
                        </Formulario>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
