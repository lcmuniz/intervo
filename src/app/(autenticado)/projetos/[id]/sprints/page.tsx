import type { Metadata } from "next";
import Link from "next/link";
import { listarSprints } from "@/casos-de-uso/sprints";
import { Campo } from "@/componentes/campo";
import { dia } from "@/componentes/chamados";
import { botaoPrimario, botaoSecundario, cartao } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { nomeDoStatusDoItem, nomeDoTipoDeItem } from "@/componentes/itens";
import type { SituacaoDaSprint } from "@/db/esquema";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto, ou404 } from "@/servidor/projeto";
import {
  acaoCriarSprint,
  acaoEncerrarSprint,
  acaoIniciarSprint,
  acaoMoverParaSprint,
} from "./acoes";

export const metadata: Metadata = { title: "Sprints" };

const nomeDaSituacao: Record<SituacaoDaSprint, string> = {
  ativa: "Ativa",
  planejada: "Planejada",
  encerrada: "Encerrada",
};

export default async function PaginaDeSprints({ params }: { params: Promise<{ id: string }> }) {
  const { usuario, projeto } = await carregarProjeto((await params).id);
  const sprints = await ou404(listarSprints(contexto(), usuario, projeto.id));
  const base = `/projetos/${projeto.id}`;
  const haAtiva = sprints.some((sprint) => sprint.situacao === "ativa");

  return (
    <>
      <h1 className="text-lg font-semibold">Sprints</h1>

      {sprints.length === 0 && (
        <p className="mt-4 text-neutral-600">
          Nenhuma Sprint ainda. Crie uma abaixo e depois planeje os Itens a partir do Backlog.
        </p>
      )}

      <div className="mt-4 flex flex-col gap-4">
        {sprints.map((sprint) => {
          const aberta = sprint.situacao !== "encerrada" && !projeto.arquivado;
          return (
            <section key={sprint.id} aria-labelledby={`sprint-${sprint.id}`} className={cartao}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 id={`sprint-${sprint.id}`} className="font-semibold">
                    {sprint.nome}
                    <span className="ml-2 rounded bg-neutral-200 px-2 py-0.5 text-xs font-normal">
                      {nomeDaSituacao[sprint.situacao]}
                    </span>
                  </h2>
                  <p className="text-sm text-neutral-600">
                    {dia(sprint.inicio)} a {dia(sprint.fim)}
                  </p>
                </div>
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
                {sprint.situacao === "ativa" && !projeto.arquivado && (
                  <Formulario
                    acao={acaoEncerrarSprint}
                    enviar="Encerrar Sprint"
                    descricaoDoBotao={`Encerrar ${sprint.nome}`}
                    classeDoBotao={botaoSecundario}
                    className="flex max-w-xs flex-col items-end gap-1"
                  >
                    <input type="hidden" name="sprintId" value={sprint.id} />
                    <p className="text-right text-xs text-neutral-600">
                      Os Itens não concluídos voltam ao Backlog. Não dá para desfazer.
                    </p>
                  </Formulario>
                )}
              </div>

              {sprint.itens.length === 0 ? (
                <p className="mt-3 text-sm text-neutral-600">
                  {sprint.situacao === "encerrada" ? (
                    "Nenhum Item foi concluído nesta Sprint."
                  ) : (
                    <>
                      Sem Itens. Planeje a partir do{" "}
                      <Link href={`${base}/backlog`} className="underline">
                        Backlog
                      </Link>
                      .
                    </>
                  )}
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-neutral-200">
                  {sprint.itens.map((item) => (
                    <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <div className="min-w-0">
                        <Link href={`${base}/itens/${item.id}`} className="font-medium underline">
                          {item.titulo}
                        </Link>
                        <p className="text-sm text-neutral-600">
                          {nomeDoStatusDoItem[item.status]} · {nomeDoTipoDeItem[item.tipo]}
                          {item.pontos !== null && ` · ${item.pontos} ${item.pontos === 1 ? "ponto" : "pontos"}`}
                          {" · "}
                          {item.responsavel ?? "Sem responsável"}
                          {item.chamado && ` · Chamado: ${item.chamado.titulo}`}
                        </p>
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

      {!projeto.arquivado && (
        <section aria-labelledby="nova-sprint" className={`mt-8 max-w-lg ${cartao}`}>
          <h2 id="nova-sprint" className="mb-4 text-lg font-semibold">
            Nova Sprint
          </h2>
          <Formulario acao={acaoCriarSprint} enviar="Criar Sprint">
            <input type="hidden" name="projetoId" value={projeto.id} />
            <Campo nome="nome" titulo="Nome" required maxLength={100} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo nome="inicio" titulo="Início" type="date" required />
              <Campo nome="fim" titulo="Fim" type="date" required />
            </div>
          </Formulario>
        </section>
      )}
    </>
  );
}
