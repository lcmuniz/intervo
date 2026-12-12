import type { Metadata } from "next";
import Link from "next/link";
import { codigoDoEpico, listarEpicos } from "@/casos-de-uso/epicos";
import { Campo } from "@/componentes/campo";
import { campo, cartao, link, rotulo, tituloDeSecao } from "@/componentes/estilos";
import { ProgressoDoEpico } from "@/componentes/epicos";
import { Formulario } from "@/componentes/formulario";
import { listaDeLinhas } from "@/componentes/linha-de-chamado";
import { CabecalhoDePagina, Vazio } from "@/componentes/pagina";
import { Selo } from "@/componentes/status";
import { TAMANHO_MAXIMO_DA_DESCRICAO, TAMANHO_MAXIMO_DO_TITULO } from "@/casos-de-uso/chamados";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto, ou404 } from "@/servidor/projeto";
import { acaoCriarEpico } from "./acoes";

export const metadata: Metadata = { title: "Épicos" };

export default async function PaginaDeEpicos({ params }: { params: Promise<{ id: string }> }) {
  const { usuario, projeto } = await carregarProjeto((await params).id);
  const epicos = await ou404(listarEpicos(contexto(), usuario, projeto.id));
  const base = `/projetos/${projeto.id}`;

  return (
    <div className="mx-auto max-w-6xl">
      <CabecalhoDePagina
        titulo="Épicos"
        descricao="Agrupam Itens em torno de um objetivo maior. O progresso conta pontos concluídos; sem pontos, conta Itens."
      />
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {epicos.length === 0 ? (
          <div className="self-start">
            <Vazio>Nenhum Épico ainda.</Vazio>
          </div>
        ) : (
          <ul className={`self-start ${listaDeLinhas}`}>
            {epicos.map((epico) => (
              <li key={epico.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-5">
                <div className="min-w-0">
                  <Link href={`${base}/epicos/${epico.id}`} className={link}>
                    <span className="mr-1.5 font-normal text-apoio tabular-nums">{codigoDoEpico(epico.numero)}</span>
                    {epico.titulo}
                  </Link>
                  {epico.encerrado && (
                    <span className="ml-2">
                      <Selo>Encerrado</Selo>
                    </span>
                  )}
                </div>
                <ProgressoDoEpico progresso={epico.progresso} rotulo={`Progresso de ${codigoDoEpico(epico.numero)}`} />
              </li>
            ))}
          </ul>
        )}
        {!projeto.arquivado && (
          <section aria-labelledby="novo-epico" className={`self-start ${cartao}`}>
            <h2 id="novo-epico" className={`mb-4 ${tituloDeSecao}`}>
              Novo Épico
            </h2>
            <Formulario acao={acaoCriarEpico} enviar="Criar Épico">
              <input type="hidden" name="projetoId" value={projeto.id} />
              <Campo nome="titulo" titulo="Título" required maxLength={TAMANHO_MAXIMO_DO_TITULO} />
              <div className="flex flex-col gap-1.5">
                <label htmlFor="descricao" className={rotulo}>
                  Descrição (opcional)
                </label>
                <textarea
                  id="descricao"
                  name="descricao"
                  rows={3}
                  maxLength={TAMANHO_MAXIMO_DA_DESCRICAO}
                  className={campo}
                />
              </div>
            </Formulario>
          </section>
        )}
      </div>
    </div>
  );
}
