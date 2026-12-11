import type { Metadata } from "next";
import Link from "next/link";
import { listarBacklog } from "@/casos-de-uso/itens";
import { listarSprints } from "@/casos-de-uso/sprints";
import { nomeDaUrgencia } from "@/componentes/chamados";
import { botaoPrimario, botaoSecundario, campo, cartao } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { nomeDoStatusDoItem, nomeDoTipoDeItem } from "@/componentes/itens";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto, ou404 } from "@/servidor/projeto";
import { acaoMoverItem } from "../itens/acoes";
import { acaoMoverParaSprint } from "../sprints/acoes";

export const metadata: Metadata = { title: "Backlog" };

const movimentos = [
  { movimento: "topo", texto: "Topo", descricao: "Mover para o topo" },
  { movimento: "cima", texto: "Subir", descricao: "Subir" },
  { movimento: "baixo", texto: "Descer", descricao: "Descer" },
] as const;

export default async function PaginaDoBacklog({ params }: { params: Promise<{ id: string }> }) {
  const { usuario, projeto } = await carregarProjeto((await params).id);
  const itens = await ou404(listarBacklog(contexto(), usuario, projeto.id));
  const sprintsAbertas = projeto.arquivado
    ? []
    : (await listarSprints(contexto(), usuario, projeto.id)).filter(
        (sprint) => sprint.situacao !== "encerrada",
      );
  const base = `/projetos/${projeto.id}`;
  const podeOrdenar = usuario.papel === "administrador" && !projeto.arquivado;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">Backlog</h1>
        {!projeto.arquivado && (
          <Link href={`${base}/itens/novo`} className={botaoPrimario}>
            Novo Item
          </Link>
        )}
      </div>

      {itens.length === 0 ? (
        <p className="mt-8 text-neutral-600">
          O Backlog está vazio. Crie um Item aqui ou a partir de um Chamado Em análise.
        </p>
      ) : (
        <ol className={`mt-6 divide-y divide-neutral-200 p-0 ${cartao}`}>
          {itens.map((item, indice) => (
            <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <span className="w-6 text-right text-sm text-neutral-500" aria-hidden="true">
                {indice + 1}
              </span>
              <div className="min-w-0 flex-1">
                <Link href={`${base}/itens/${item.id}`} className="font-medium underline">
                  {item.titulo}
                </Link>
                <p className="mt-0.5 text-sm text-neutral-600">
                  {/* Item devolvido por uma Sprint encerrada pode já ter sido começado */}
                  {item.status !== "a_fazer" && `${nomeDoStatusDoItem[item.status]} · `}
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
                    </Link>{" "}
                    <span className="text-neutral-600">
                      (Urgência {nomeDaUrgencia[item.chamado.urgencia]})
                    </span>
                  </p>
                )}
              </div>
              {sprintsAbertas.length > 0 && (
                <Formulario
                  acao={acaoMoverParaSprint}
                  enviar="Planejar"
                  descricaoDoBotao={`Planejar na Sprint escolhida: ${item.titulo}`}
                  classeDoBotao={botaoSecundario}
                  className="flex items-center gap-1"
                >
                  <input type="hidden" name="itemId" value={item.id} />
                  <select
                    name="sprintId"
                    required
                    defaultValue=""
                    aria-label={`Sprint para ${item.titulo}`}
                    className={`${campo} w-auto py-1.5 text-sm`}
                  >
                    <option value="" disabled>
                      Sprint…
                    </option>
                    {sprintsAbertas.map((sprint) => (
                      <option key={sprint.id} value={sprint.id}>
                        {sprint.nome}
                      </option>
                    ))}
                  </select>
                </Formulario>
              )}
              {podeOrdenar && (
                <div className="flex gap-1">
                  {movimentos.map(({ movimento, texto, descricao }) => (
                    <Formulario
                      key={movimento}
                      acao={acaoMoverItem}
                      enviar={texto}
                      descricaoDoBotao={`${descricao}: ${item.titulo}`}
                      classeDoBotao={botaoSecundario}
                      className="flex"
                    >
                      <input type="hidden" name="itemId" value={item.id} />
                      <input type="hidden" name="movimento" value={movimento} />
                    </Formulario>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
