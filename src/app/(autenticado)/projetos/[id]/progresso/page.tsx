import type { Metadata } from "next";
import Link from "next/link";
import { obterProgressoDasSprints } from "@/casos-de-uso/progresso";
import type { StatusDoChamado } from "@/casos-de-uso/chamados";
import { dia } from "@/componentes/chamados";
import { cartao, link, tituloDeSecao } from "@/componentes/estilos";
import { CabecalhoDePagina } from "@/componentes/pagina";
import { SeloDeStatus } from "@/componentes/status";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto } from "@/servidor/projeto";

export const metadata: Metadata = { title: "Progresso" };

function ChamadosDaSprint({
  base,
  chamados,
  vazio,
}: {
  base: string;
  chamados: { id: string; numero: number; titulo: string; status: StatusDoChamado }[];
  vazio: string;
}) {
  if (chamados.length === 0) return <p className="mt-3 text-sm text-apoio">{vazio}</p>;
  return (
    <ul className="mt-3 divide-y divide-linha">
      {chamados.map((chamado) => (
        <li key={chamado.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
          <Link href={`${base}/chamados/${chamado.id}`} className={link}>
            <span className="mr-1.5 font-mono text-apoio tabular-nums">#{chamado.numero}</span>
            {chamado.titulo}
          </Link>
          <SeloDeStatus status={chamado.status} />
        </li>
      ))}
    </ul>
  );
}

export default async function PaginaDeProgresso({ params }: { params: Promise<{ id: string }> }) {
  const { usuario, projeto } = await carregarProjeto((await params).id);
  const { ativa, encerradas } = await obterProgressoDasSprints(contexto(), usuario, projeto.id);
  const base = `/projetos/${projeto.id}`;

  return (
    <div className="mx-auto max-w-6xl">
      <CabecalhoDePagina titulo="Progresso" />

      <section aria-labelledby="sprint-ativa" className={`mt-6 ${cartao}`}>
        <h2 id="sprint-ativa" className={tituloDeSecao}>
          Sprint ativa{ativa && `: ${ativa.nome}`}
        </h2>
        {ativa ? (
          <>
            <p className="text-sm text-apoio tabular-nums">
              {dia(ativa.inicio)} a {dia(ativa.fim)}
            </p>
            <div className="mt-4">
              <label htmlFor="progresso" className="flex items-baseline gap-2">
                <span className="text-3xl font-bold tracking-tight tabular-nums">{ativa.progresso}%</span>
                <span className="text-sm text-apoio">do trabalho da Sprint concluído</span>
              </label>
              <progress
                id="progresso"
                value={ativa.progresso}
                max={100}
                className="mt-2 block h-3 w-full"
              />
            </div>
            <h3 className="mt-6 text-sm font-semibold">Chamados nesta Sprint</h3>
            <ChamadosDaSprint
              base={base}
              chamados={ativa.chamados}
              vazio="Nenhum Chamado deste Projeto está nesta Sprint."
            />
          </>
        ) : (
          <p className="mt-2 text-apoio">
            Não há Sprint ativa neste Projeto no momento.
          </p>
        )}
      </section>

      {encerradas.length > 0 && (
        <>
          <h2 className={`mt-10 ${tituloDeSecao}`}>Sprints encerradas</h2>
          <div className="mt-3 flex flex-col gap-4">
            {encerradas.map((sprint) => (
              <section key={`${sprint.nome}-${sprint.inicio}`} className={cartao}>
                <h3 className="font-semibold">{sprint.nome}</h3>
                <p className="text-sm text-apoio tabular-nums">
                  {dia(sprint.inicio)} a {dia(sprint.fim)}
                </p>
                {sprint.entregues && (
                  <div className="mt-3 rounded-lg bg-andamento-fundo p-3">
                    <h4 className="text-sm font-semibold">Notas da Sprint</h4>
                    {sprint.entregues.length === 0 ? (
                      <p className="mt-1 text-sm">Nenhum Chamado ficou pronto nesta Sprint.</p>
                    ) : (
                      <>
                        <p className="mt-1 text-sm">Ficaram prontos para conferência ou foram concluídos:</p>
                        <ul className="mt-1 list-disc pl-5 text-sm">
                          {sprint.entregues.map((chamado) => (
                            <li key={chamado.id}>
                              <Link href={`${base}/chamados/${chamado.id}`} className={link}>
                                <span className="font-mono tabular-nums">#{chamado.numero}</span> {chamado.titulo}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                )}
                <ChamadosDaSprint
                  base={base}
                  chamados={sprint.chamados}
                  vazio="Nenhum Chamado teve trabalho concluído nesta Sprint."
                />
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
