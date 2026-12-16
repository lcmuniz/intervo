import { codigoDoItem } from "@/casos-de-uso/integracao-git";
import type { Metadata } from "next";
import Link from "next/link";
import { obterQuadro, podeRetomarItem } from "@/casos-de-uso/quadro";
import { dia } from "@/componentes/chamados";
import { botaoSecundario, campo, link } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { nomeDoStatusDoItem, nomeDoTipoDeItem, pontosPorExtenso } from "@/componentes/itens";
import { LembrarFiltros } from "@/componentes/lembrar-filtros";
import { CabecalhoDePagina, Vazio } from "@/componentes/pagina";
import { CartaoDoQuadro, ColunaDoQuadro } from "@/componentes/quadro-arrastavel";
import { Selo, SeloDeStatus } from "@/componentes/status";
import { textoDoBloqueio } from "@/casos-de-uso/bloqueios";
import { Avatar } from "@/componentes/avatar";
import { statusDoItem, type StatusDoItem } from "@/db/esquema";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto, ou404 } from "@/servidor/projeto";
import { FiltroDeResponsavel } from "./filtro-de-responsavel";
import { acaoMudarStatusDoItem } from "../sprints/acoes";

export const metadata: Metadata = { title: "Quadro" };

const corDaColuna: Record<StatusDoItem, string> = {
  a_fazer: "bg-apoio",
  em_andamento: "bg-teal",
  em_revisao: "bg-info",
  concluido: "bg-sucesso",
};

const tomDoTipo = { historia: "info", defeito: "erro", tarefa_tecnica: "neutro" } as const;

// A coluna seguinte de cada status: o movimento de todo dia, com um clique.
const proximo: Partial<Record<StatusDoItem, StatusDoItem>> = {
  a_fazer: "em_andamento",
  em_andamento: "em_revisao",
  em_revisao: "concluido",
};

export default async function PaginaDoQuadro({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ responsavel?: string }>;
}) {
  const { usuario, projeto } = await carregarProjeto((await params).id);
  const { responsavel } = await searchParams;
  const quadro = await ou404(
    obterQuadro(contexto(), usuario, projeto.id, {
      responsavelId: typeof responsavel === "string" ? responsavel : undefined,
    }),
  );
  const base = `/projetos/${projeto.id}`;

  if (!quadro.sprint) {
    return (
      <div className="mx-auto max-w-6xl">
        <CabecalhoDePagina titulo="Quadro" />
        <div className="mt-6">
          <Vazio>
            Não há Sprint ativa neste Projeto. Inicie uma na aba{" "}
            <Link href={`${base}/sprints`} className={link}>
              Sprints
            </Link>
            .
          </Vazio>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      <LembrarFiltros />
      <CabecalhoDePagina
        titulo={`Quadro: ${quadro.sprint.nome}`}
        descricao={`${dia(quadro.sprint.inicio)} a ${dia(quadro.sprint.fim)}`}
      >
        <FiltroDeResponsavel responsavelId={quadro.responsavelId} responsaveis={quadro.responsaveis} />
      </CabecalhoDePagina>

      <p className="mt-4 hidden text-sm text-apoio lg:block">
        Arraste um cartão para outra coluna, ou use os botões do cartão.
      </p>
      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {statusDoItem.enumValues.map((status) => (
          <ColunaDoQuadro
            key={status}
            status={status}
            acao={acaoMudarStatusDoItem}
            rotuladaPor={`coluna-${status}`}
          >
            <h2 id={`coluna-${status}`} className="flex items-center gap-2 text-sm font-semibold">
              <span aria-hidden="true" className={`size-2.5 rounded-full ${corDaColuna[status]}`} />
              {nomeDoStatusDoItem[status]}{" "}
              <span className="ml-auto rounded-full bg-papel px-2 py-0.5 text-xs font-semibold text-apoio tabular-nums">
                {quadro.colunas[status].length}
              </span>
            </h2>
            <ul className="mt-3 flex min-h-16 flex-1 flex-col gap-2">
              {quadro.colunas[status].map((item) => {
                const podeMover =
                  !projeto.arquivado && (!item.chamado || podeRetomarItem(usuario, item.chamado.status));
                return (
                <CartaoDoQuadro
                  key={item.id}
                  itemId={item.id}
                  status={status}
                  arrastavel={podeMover}
                >
                  <p className="flex items-center justify-between gap-2">
                    <Selo tom={tomDoTipo[item.tipo]}>{nomeDoTipoDeItem[item.tipo]}</Selo>
                    {item.pontos !== null && (
                      <span
                        title={pontosPorExtenso(item.pontos)}
                        className="rounded-full border border-linha px-2 py-0.5 text-xs font-bold tabular-nums"
                      >
                        {item.pontos}
                        <span className="sr-only"> {item.pontos === 1 ? "ponto" : "pontos"}</span>
                      </span>
                    )}
                  </p>
                  <Link href={`${base}/itens/${item.id}`} className={`mt-1 block py-2.5 lg:mt-2 lg:py-0 ${link}`}>
                    <span className="mr-1.5 font-normal text-apoio tabular-nums">{codigoDoItem(item.numero)}</span>
                    {item.titulo}
                  </Link>
                  {item.bloqueadoPor.length > 0 && (
                    <p className="mt-1.5">
                      <Selo tom="aviso">{textoDoBloqueio(item.bloqueadoPor)}</Selo>
                    </p>
                  )}
                  {item.chamado && (
                    <p className="mt-1.5 text-sm text-apoio">
                      Chamado:{" "}
                      <Link href={`${base}/chamados/${item.chamado.id}`} className={link}>
                        <span className="font-mono text-apoio tabular-nums">#{item.chamado.numero}</span>{" "}
                        {item.chamado.titulo}
                      </Link>
                    </p>
                  )}
                  {/* o trabalho do Time acabou; o selo diz se o negócio já aceitou */}
                  {status === "concluido" && item.chamado && (
                    <p className="mt-1.5">
                      <SeloDeStatus status={item.chamado.status} />
                    </p>
                  )}
                  <p className="mt-2.5 flex items-center gap-2 text-sm text-apoio">
                    {item.responsavel ? (
                      <>
                        <Avatar nome={item.responsavel} className="size-6 text-xs" />
                        {item.responsavel}
                      </>
                    ) : (
                      "Sem responsável"
                    )}
                  </p>
                  {podeMover && proximo[status] && (
                    <Formulario
                      acao={acaoMudarStatusDoItem}
                      enviar={`Avançar para ${nomeDoStatusDoItem[proximo[status]]}`}
                      descricaoDoBotao={`Avançar ${item.titulo} para ${nomeDoStatusDoItem[proximo[status]]}`}
                      classeDoBotao={`${botaoSecundario} w-full`}
                      className="mt-3 flex flex-col gap-2"
                    >
                      <input type="hidden" name="itemId" value={item.id} />
                      <input type="hidden" name="status" value={proximo[status]} />
                    </Formulario>
                  )}
                  {podeMover && (
                    <details className="mt-2 text-sm">
                      <summary className="flex min-h-11 cursor-pointer items-center font-medium text-teal-escuro sm:min-h-8">
                        Outra coluna
                      </summary>
                      <Formulario
                        acao={acaoMudarStatusDoItem}
                        enviar="Mover"
                        descricaoDoBotao={`Mover ${item.titulo} para a coluna escolhida`}
                        classeDoBotao={botaoSecundario}
                        className="mt-1 flex flex-wrap items-center gap-2"
                      >
                        <input type="hidden" name="itemId" value={item.id} />
                        <select
                          name="status"
                          required
                          defaultValue=""
                          aria-label={`Nova coluna para ${item.titulo}`}
                          className={`${campo} w-auto flex-1 text-sm`}
                        >
                          <option value="" disabled>
                            Mover para…
                          </option>
                          {statusDoItem.enumValues
                            .filter((outro) => outro !== status)
                            .map((outro) => (
                              <option key={outro} value={outro}>
                                {nomeDoStatusDoItem[outro]}
                              </option>
                            ))}
                        </select>
                      </Formulario>
                    </details>
                  )}
                </CartaoDoQuadro>
                );
              })}
            </ul>
          </ColunaDoQuadro>
        ))}
      </div>
    </div>
  );
}
