import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TAMANHO_MAXIMO_DA_DESCRICAO, TAMANHO_MAXIMO_DO_TITULO } from "@/casos-de-uso/chamados";
import { codigoDoEpico, obterEpico } from "@/casos-de-uso/epicos";
import { codigoDoItem } from "@/casos-de-uso/integracao-git";
import { Campo } from "@/componentes/campo";
import { ProgressoDoEpico } from "@/componentes/epicos";
import {
  botaoDeAcao,
  botaoSecundario,
  campo,
  cartao,
  link,
  rotulo,
  tituloDePagina,
  tituloDeSecao,
} from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { nomeDoStatusDoItem, nomeDoTipoDeItem, pontosPorExtenso, tomDoStatusDoItem } from "@/componentes/itens";
import { listaDeLinhas } from "@/componentes/linha-de-chamado";
import { Vazio } from "@/componentes/pagina";
import { Selo } from "@/componentes/status";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto, ou404 } from "@/servidor/projeto";
import { acaoEditarEpico, acaoEncerrarEpico } from "../acoes";

export const metadata: Metadata = { title: "Épico" };

export default async function PaginaDoEpico({
  params,
}: {
  params: Promise<{ id: string; epicoId: string }>;
}) {
  const { id, epicoId } = await params;
  const { usuario, projeto } = await carregarProjeto(id);
  const epico = await ou404(obterEpico(contexto(), usuario, epicoId));
  if (epico.projetoId !== projeto.id) notFound();
  const base = `/projetos/${projeto.id}`;
  const codigo = codigoDoEpico(epico.numero);

  return (
    <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex min-w-0 flex-col gap-6">
        <article className={cartao}>
          <p className="text-sm">
            <Link href={`${base}/epicos`} className={link}>
              Épicos
            </Link>
          </p>
          <h1 className={`mt-3 ${tituloDePagina}`}>
            <span className="mr-2 font-normal text-apoio tabular-nums">{codigo}</span>
            {epico.titulo}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {epico.encerrado && <Selo>Encerrado</Selo>}
            <ProgressoDoEpico progresso={epico.progresso} rotulo={`Progresso de ${codigo}`} />
          </div>
          {epico.descricao && <p className="mt-4 max-w-prose whitespace-pre-wrap">{epico.descricao}</p>}
        </article>

        <section aria-labelledby="itens-do-epico">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 id="itens-do-epico" className={tituloDeSecao}>
              Itens
            </h2>
            {!epico.encerrado && !projeto.arquivado && (
              <Link href={`${base}/itens/novo?epico=${epico.id}`} className={botaoDeAcao}>
                Novo Item neste Épico
              </Link>
            )}
          </div>
          {epico.itens.length === 0 ? (
            <Vazio>Nenhum Item neste Épico. Escolha o Épico ao criar ou editar um Item.</Vazio>
          ) : (
            <ul className={listaDeLinhas}>
              {epico.itens.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 sm:px-5">
                  <Link href={`${base}/itens/${item.id}`} className={link}>
                    <span className="mr-1.5 font-normal text-apoio tabular-nums">{codigoDoItem(item.numero)}</span>
                    {item.titulo}
                  </Link>
                  <span className="flex items-center gap-2 text-sm text-apoio tabular-nums">
                    {nomeDoTipoDeItem[item.tipo]}
                    {item.pontos !== null && `, ${pontosPorExtenso(item.pontos)}`}
                    <Selo tom={tomDoStatusDoItem[item.status]}>{nomeDoStatusDoItem[item.status]}</Selo>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {!projeto.arquivado && (
        <section aria-labelledby="editar-epico" className={`self-start ${cartao}`}>
          <h2 id="editar-epico" className={`mb-4 ${tituloDeSecao}`}>
            Editar Épico
          </h2>
          <Formulario acao={acaoEditarEpico} enviar="Salvar Épico" limparAoConcluir={false}>
            <input type="hidden" name="epicoId" value={epico.id} />
            <Campo nome="titulo" titulo="Título" required maxLength={TAMANHO_MAXIMO_DO_TITULO} defaultValue={epico.titulo} />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="descricao" className={rotulo}>
                Descrição (opcional)
              </label>
              <textarea
                id="descricao"
                name="descricao"
                rows={4}
                maxLength={TAMANHO_MAXIMO_DA_DESCRICAO}
                defaultValue={epico.descricao}
                className={campo}
              />
            </div>
          </Formulario>
          <div className="mt-4 border-t border-linha pt-4">
            <Formulario
              acao={acaoEncerrarEpico}
              enviar={epico.encerrado ? "Reabrir Épico" : "Encerrar Épico"}
              classeDoBotao={botaoSecundario}
            >
              <input type="hidden" name="epicoId" value={epico.id} />
              <input type="hidden" name="encerrar" value={epico.encerrado ? "nao" : "sim"} />
              <p className="text-sm text-apoio">
                {epico.encerrado
                  ? "Reaberto, o Épico volta a receber Itens."
                  : "Encerrado, o Épico não recebe Itens novos. Os que já tem continuam nele."}
              </p>
            </Formulario>
          </div>
        </section>
      )}
    </div>
  );
}
