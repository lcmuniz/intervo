import type { Metadata } from "next";
import Link from "next/link";
import { obterQuadro } from "@/casos-de-uso/quadro";
import { dia } from "@/componentes/chamados";
import { botaoSecundario, campo, rotulo } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { nomeDoStatusDoItem, nomeDoTipoDeItem } from "@/componentes/itens";
import { statusDoItem } from "@/db/esquema";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto, ou404 } from "@/servidor/projeto";
import { acaoMudarStatusDoItem } from "../sprints/acoes";

export const metadata: Metadata = { title: "Quadro" };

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
      <>
        <h1 className="text-lg font-semibold">Quadro</h1>
        <p className="mt-4 text-neutral-600">
          Não há Sprint ativa neste Projeto. Inicie uma na aba{" "}
          <Link href={`${base}/sprints`} className="underline">
            Sprints
          </Link>
          .
        </p>
      </>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">Quadro: {quadro.sprint.nome}</h1>
          <p className="text-sm text-neutral-600">
            {dia(quadro.sprint.inicio)} a {dia(quadro.sprint.fim)}
          </p>
        </div>
        <form className="flex items-end gap-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="responsavel" className={rotulo}>
              Responsável
            </label>
            <select
              id="responsavel"
              name="responsavel"
              defaultValue={quadro.responsavelId ?? ""}
              className={campo}
            >
              <option value="">Todos</option>
              {quadro.responsaveis.map((pessoa) => (
                <option key={pessoa.id} value={pessoa.id}>
                  {pessoa.nome}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className={`${botaoSecundario} py-2`}>
            Filtrar
          </button>
        </form>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {statusDoItem.enumValues.map((status) => (
          <section
            key={status}
            aria-labelledby={`coluna-${status}`}
            className="rounded-lg border border-neutral-200 bg-neutral-100 p-3"
          >
            <h2 id={`coluna-${status}`} className="text-sm font-semibold">
              {nomeDoStatusDoItem[status]}{" "}
              <span className="font-normal text-neutral-600">({quadro.colunas[status].length})</span>
            </h2>
            <ul className="mt-3 flex flex-col gap-2">
              {quadro.colunas[status].map((item) => (
                <li key={item.id} className="rounded-md border border-neutral-200 bg-white p-3">
                  <Link href={`${base}/itens/${item.id}`} className="font-medium underline">
                    {item.titulo}
                  </Link>
                  <p className="mt-1 text-sm text-neutral-600">
                    {nomeDoTipoDeItem[item.tipo]}
                    {item.pontos !== null && ` · ${item.pontos} ${item.pontos === 1 ? "ponto" : "pontos"}`}
                    {" · "}
                    {item.responsavel ?? "Sem responsável"}
                  </p>
                  {item.chamado && (
                    <p className="mt-0.5 text-sm">
                      Chamado:{" "}
                      <Link href={`${base}/chamados/${item.chamado.id}`} className="underline">
                        {item.chamado.titulo}
                      </Link>
                    </p>
                  )}
                  {!projeto.arquivado && (
                    <Formulario
                      acao={acaoMudarStatusDoItem}
                      enviar="Mover"
                      descricaoDoBotao={`Mover ${item.titulo} para a coluna escolhida`}
                      classeDoBotao={botaoSecundario}
                      className="mt-2 flex flex-wrap items-center gap-1"
                    >
                      <input type="hidden" name="itemId" value={item.id} />
                      <select
                        name="status"
                        required
                        defaultValue=""
                        aria-label={`Nova coluna para ${item.titulo}`}
                        className={`${campo} w-auto flex-1 py-1.5 text-sm`}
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
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
