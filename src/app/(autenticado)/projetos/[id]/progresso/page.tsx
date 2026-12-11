import type { Metadata } from "next";
import Link from "next/link";
import { obterProgressoDasSprints } from "@/casos-de-uso/progresso";
import type { StatusDoChamado } from "@/casos-de-uso/chamados";
import { dia, nomeDoStatus } from "@/componentes/chamados";
import { cartao } from "@/componentes/estilos";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto } from "@/servidor/projeto";

export const metadata: Metadata = { title: "Progresso" };

function ChamadosDaSprint({
  base,
  chamados,
  vazio,
}: {
  base: string;
  chamados: { id: string; titulo: string; status: StatusDoChamado }[];
  vazio: string;
}) {
  if (chamados.length === 0) return <p className="mt-3 text-sm text-neutral-600">{vazio}</p>;
  return (
    <ul className="mt-3 divide-y divide-neutral-200">
      {chamados.map((chamado) => (
        <li key={chamado.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <Link href={`${base}/chamados/${chamado.id}`} className="underline">
            {chamado.titulo}
          </Link>
          <span className="text-sm text-neutral-600">{nomeDoStatus[chamado.status]}</span>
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
    <>
      <h1 className="text-lg font-semibold">Progresso</h1>

      <section aria-labelledby="sprint-ativa" className={`mt-4 ${cartao}`}>
        <h2 id="sprint-ativa" className="font-semibold">
          Sprint ativa{ativa && `: ${ativa.nome}`}
        </h2>
        {ativa ? (
          <>
            <p className="text-sm text-neutral-600">
              {dia(ativa.inicio)} a {dia(ativa.fim)}
            </p>
            <div className="mt-4">
              <label htmlFor="progresso" className="text-sm font-medium">
                Progresso da Sprint: {ativa.progresso}% do trabalho concluído
              </label>
              <progress
                id="progresso"
                value={ativa.progresso}
                max={100}
                className="mt-1.5 block h-3 w-full"
              />
            </div>
            <h3 className="mt-5 text-sm font-medium text-neutral-600">Chamados nesta Sprint</h3>
            <ChamadosDaSprint
              base={base}
              chamados={ativa.chamados}
              vazio="Nenhum Chamado deste Projeto está nesta Sprint."
            />
          </>
        ) : (
          <p className="mt-2 text-neutral-600">
            Não há Sprint em andamento neste Projeto no momento.
          </p>
        )}
      </section>

      {encerradas.length > 0 && (
        <>
          <h2 className="mt-8 font-semibold">Sprints encerradas</h2>
          <div className="mt-3 flex flex-col gap-4">
            {encerradas.map((sprint) => (
              <section key={`${sprint.nome}-${sprint.inicio}`} className={cartao}>
                <h3 className="font-semibold">{sprint.nome}</h3>
                <p className="text-sm text-neutral-600">
                  {dia(sprint.inicio)} a {dia(sprint.fim)}
                </p>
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
    </>
  );
}
