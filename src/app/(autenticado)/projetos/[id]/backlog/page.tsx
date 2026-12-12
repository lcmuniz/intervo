import { codigoDoItem } from "@/casos-de-uso/integracao-git";
import type { Metadata } from "next";
import { ehGestor } from "@/casos-de-uso/acesso";
import Link from "next/link";
import { listarBacklog } from "@/casos-de-uso/itens";
import { listarSprints } from "@/casos-de-uso/sprints";
import { nomeDaUrgencia } from "@/componentes/chamados";
import { botaoDeAcao, botaoSecundario, campo, link } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import {
  nomeDoStatusDoItem,
  nomeDoTipoDeItem,
  pontosPorExtenso,
  tomDoStatusDoItem,
} from "@/componentes/itens";
import { listaDeLinhas } from "@/componentes/linha-de-chamado";
import { CabecalhoDePagina, Vazio } from "@/componentes/pagina";
import { Selo } from "@/componentes/status";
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
        (sprint) => sprint.situacao === "planejada" || sprint.situacao === "ativa",
      );
  const base = `/projetos/${projeto.id}`;
  const podeOrdenar = ehGestor(usuario.papel) && !projeto.arquivado;

  return (
    <div className="mx-auto max-w-6xl">
      <CabecalhoDePagina titulo="Backlog">
        <div className="flex flex-wrap items-center gap-2">
          <a href={`${base}/exportar/itens`} download className={botaoSecundario}>
            Exportar Itens (CSV)
          </a>
          {!projeto.arquivado && (
            <Link href={`${base}/itens/novo`} className={botaoDeAcao}>
              Novo Item
            </Link>
          )}
        </div>
      </CabecalhoDePagina>

      {itens.length === 0 ? (
        <div className="mt-6">
          <Vazio>O Backlog está vazio. Crie um Item aqui ou a partir de um Chamado Em análise.</Vazio>
        </div>
      ) : (
        <ol className={`mt-6 ${listaDeLinhas}`}>
          {itens.map((item, indice) => (
            <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-5">
              <span className="w-6 text-right text-sm font-semibold text-apoio tabular-nums" aria-hidden="true">
                {indice + 1}
              </span>
              <div className="min-w-48 flex-1">
                <Link href={`${base}/itens/${item.id}`} className={link}>
                  <span className="mr-1.5 font-normal text-apoio tabular-nums">{codigoDoItem(item.numero)}</span>
                  {item.titulo}
                </Link>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-apoio">
                  {/* Item devolvido por uma Sprint encerrada pode já ter sido começado */}
                  {item.status !== "a_fazer" && (
                    <Selo tom={tomDoStatusDoItem[item.status]}>{nomeDoStatusDoItem[item.status]}</Selo>
                  )}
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
                      <span className="font-mono text-apoio tabular-nums">#{item.chamado.numero}</span>{" "}
                      {item.chamado.titulo}
                    </Link>{" "}
                    <span className="text-apoio">
                      (urgência {nomeDaUrgencia[item.chamado.urgencia].toLowerCase()})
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
                  className="flex items-center gap-2"
                >
                  <input type="hidden" name="itemId" value={item.id} />
                  <select
                    name="sprintId"
                    required
                    defaultValue=""
                    aria-label={`Sprint para ${item.titulo}`}
                    className={`${campo} w-auto text-sm`}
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
                <div className="flex gap-2">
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
    </div>
  );
}
