import { codigoDoItem } from "@/casos-de-uso/integracao-git";
import type { Metadata } from "next";
import Link from "next/link";
import { listarSprints, sugerirProximaSprint } from "@/casos-de-uso/sprints";
import { Campo } from "@/componentes/campo";
import { dia } from "@/componentes/chamados";
import {
  botaoDeAcao,
  botaoPrimario,
  botaoSecundario,
  cartao,
  link,
  tituloDeSecao,
} from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { Janela } from "@/componentes/janela";
import {
  nomeDoStatusDoItem,
  nomeDoTipoDeItem,
  pontosPorExtenso,
  tomDoStatusDoItem,
} from "@/componentes/itens";
import { CabecalhoDePagina, Vazio } from "@/componentes/pagina";
import { Selo } from "@/componentes/status";
import type { SituacaoDaSprint } from "@/db/esquema";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto, ou404 } from "@/servidor/projeto";
import {
  acaoCancelarSprint,
  acaoEditarDatasDaSprint,
  acaoEncerrarSprint,
  acaoIniciarSprint,
  acaoMoverParaSprint,
  acaoRenomearSprint,
} from "./acoes";
import { FormularioNovaSprint } from "./formulario-nova-sprint";

export const metadata: Metadata = { title: "Sprints" };

const situacoes: Record<SituacaoDaSprint, { nome: string; tom: "andamento" | "info" | "neutro" }> = {
  ativa: { nome: "Ativa", tom: "andamento" },
  planejada: { nome: "Planejada", tom: "info" },
  encerrada: { nome: "Encerrada", tom: "neutro" },
  cancelada: { nome: "Cancelada", tom: "neutro" },
};

export default async function PaginaDeSprints({ params }: { params: Promise<{ id: string }> }) {
  const { usuario, projeto } = await carregarProjeto((await params).id);
  const ctx = contexto();
  const [todas, sugestao] = await Promise.all([
    ou404(listarSprints(ctx, usuario, projeto.id)),
    ou404(sugerirProximaSprint(ctx, usuario, projeto.id)),
  ]);
  const sprints = todas.filter((sprint) => sprint.situacao !== "cancelada");
  const canceladas = todas.filter((sprint) => sprint.situacao === "cancelada");
  const base = `/projetos/${projeto.id}`;
  const haAtiva = sprints.some((sprint) => sprint.situacao === "ativa");

  return (
    <div className="mx-auto max-w-6xl">
      <CabecalhoDePagina titulo="Sprints">
        <div className="flex flex-wrap items-center gap-2">
          <a href={`${base}/exportar/itens`} download className={botaoSecundario}>
            Exportar Itens (CSV)
          </a>
          <Link href={`${base}/configuracoes`} className={botaoSecundario}>
            Configurar cadência
          </Link>
          {!projeto.arquivado && (
            <Janela abrir="Nova Sprint" titulo={`Nova Sprint (${sugestao.nome})`} classeDoBotao={botaoDeAcao}>
              <FormularioNovaSprint projetoId={projeto.id} sugestao={sugestao} />
            </Janela>
          )}
        </div>
      </CabecalhoDePagina>

      {sprints.length === 0 && (
        <div className="mt-6">
          <Vazio>
            Nenhuma Sprint ainda. Crie a primeira em Nova Sprint e depois planeje os Itens a partir do Backlog.
          </Vazio>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-4">
        {sprints.map((sprint) => {
          const aberta = sprint.situacao !== "encerrada" && !projeto.arquivado;
          return (
            <section key={sprint.id} aria-labelledby={`sprint-${sprint.id}`} className={cartao}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 id={`sprint-${sprint.id}`} className={tituloDeSecao}>
                      {sprint.nome}
                    </h2>
                    <Selo tom={situacoes[sprint.situacao].tom}>{situacoes[sprint.situacao].nome}</Selo>
                  </div>
                  <p className="text-sm text-apoio tabular-nums">
                    {dia(sprint.inicio)} a {dia(sprint.fim)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {aberta && (
                    <Janela abrir="Renomear" titulo={`Renomear: ${sprint.nome}`} classeDoBotao={botaoSecundario}>
                      <Formulario
                        acao={acaoRenomearSprint}
                        enviar="Salvar nome"
                        descricaoDoBotao={`Salvar nome de ${sprint.nome}`}
                      >
                        <input type="hidden" name="sprintId" value={sprint.id} />
                        <Campo
                          nome={`nome-${sprint.id}`}
                          name="nome"
                          titulo="Nome"
                          required
                          maxLength={100}
                          defaultValue={sprint.nome}
                        />
                      </Formulario>
                    </Janela>
                  )}
                  {aberta && (
                    <Janela
                      abrir="Alterar datas"
                      titulo={`Alterar datas: ${sprint.nome}`}
                      classeDoBotao={botaoSecundario}
                    >
                      <Formulario
                        acao={acaoEditarDatasDaSprint}
                        enviar="Salvar datas"
                        descricaoDoBotao={`Salvar datas de ${sprint.nome}`}
                      >
                        <input type="hidden" name="sprintId" value={sprint.id} />
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Campo
                            nome={`inicio-${sprint.id}`}
                            name="inicio"
                            titulo="Início"
                            type="date"
                            required
                            defaultValue={sprint.inicio}
                          />
                          <Campo
                            nome={`fim-${sprint.id}`}
                            name="fim"
                            titulo="Fim"
                            type="date"
                            required
                            defaultValue={sprint.fim}
                          />
                        </div>
                      </Formulario>
                    </Janela>
                  )}
                  {sprint.situacao === "planejada" && !projeto.arquivado && (
                    <Formulario
                      acao={acaoIniciarSprint}
                      enviar="Iniciar Sprint"
                      descricaoDoBotao={`Iniciar ${sprint.nome}`}
                      classeDoBotao={haAtiva ? botaoSecundario : botaoPrimario}
                      className="flex flex-col items-end gap-1"
                    >
                      <input type="hidden" name="sprintId" value={sprint.id} />
                    </Formulario>
                  )}
                  {sprint.situacao === "planejada" && !projeto.arquivado && (
                    <Formulario
                      acao={acaoCancelarSprint}
                      enviar="Cancelar Sprint"
                      descricaoDoBotao={`Cancelar ${sprint.nome}`}
                      classeDoBotao={botaoSecundario}
                      confirmar="Os Itens voltam ao Backlog e a Sprint não pode ser retomada."
                      className="flex flex-col gap-2"
                    >
                      <input type="hidden" name="sprintId" value={sprint.id} />
                    </Formulario>
                  )}
                  {sprint.situacao === "ativa" && !projeto.arquivado && (
                    <Formulario
                      acao={acaoEncerrarSprint}
                      enviar="Encerrar Sprint"
                      descricaoDoBotao={`Encerrar ${sprint.nome}`}
                      classeDoBotao={botaoSecundario}
                      confirmar="Os Itens não concluídos voltam ao Backlog e a Sprint não pode ser reaberta."
                      className="flex flex-col gap-2"
                    >
                      <input type="hidden" name="sprintId" value={sprint.id} />
                    </Formulario>
                  )}
                </div>
              </div>

              {sprint.itens.length === 0 ? (
                <p className="mt-3 text-sm text-apoio">
                  {sprint.situacao === "encerrada" ? (
                    "Nenhum Item foi concluído nesta Sprint."
                  ) : (
                    <>
                      Sem Itens. Planeje a partir do{" "}
                      <Link href={`${base}/backlog`} className={link}>
                        Backlog
                      </Link>
                      .
                    </>
                  )}
                </p>
              ) : (
                <ul className="mt-4 overflow-hidden rounded-lg border border-linha">
                  {sprint.itens.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-linha px-4 py-3 first:border-t-0 odd:bg-papel even:bg-fundo"
                    >
                      <div className="min-w-0">
                        <Link href={`${base}/itens/${item.id}`} className={link}>
                          <span className="mr-1.5 font-normal text-apoio tabular-nums">{codigoDoItem(item.numero)}</span>
                          {item.titulo}
                        </Link>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-apoio">
                          <Selo tom={tomDoStatusDoItem[item.status]}>
                            {nomeDoStatusDoItem[item.status]}
                          </Selo>
                          <span className="tabular-nums">
                            {nomeDoTipoDeItem[item.tipo]}
                            {item.pontos !== null && `, ${pontosPorExtenso(item.pontos)}`},{" "}
                            {item.responsavel ?? "sem responsável"}
                          </span>
                        </p>
                        {item.chamado && (
                          <p className="mt-1 text-sm">
                            Chamado:{" "}
                            <Link href={`${base}/chamados/${item.chamado.id}`} className={link}>
                              <span className="font-mono text-apoio tabular-nums">
                                #{item.chamado.numero}
                              </span>{" "}
                              {item.chamado.titulo}
                            </Link>
                          </p>
                        )}
                      </div>
                      {/* Item Concluído não muda de Sprint */}
                      {aberta && item.status !== "concluido" && (
                        <Formulario
                          acao={acaoMoverParaSprint}
                          enviar="Devolver ao Backlog"
                          descricaoDoBotao={`Devolver ao Backlog: ${item.titulo}`}
                          classeDoBotao={botaoSecundario}
                          className="flex"
                        >
                          <input type="hidden" name="itemId" value={item.id} />
                          <input type="hidden" name="sprintId" value="" />
                        </Formulario>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {canceladas.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm text-apoio">
            Sprints canceladas ({canceladas.length})
          </summary>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {canceladas.map((sprint) => (
              <li key={sprint.id} className="tabular-nums">
                {sprint.nome}, {dia(sprint.inicio)} a {dia(sprint.fim)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
