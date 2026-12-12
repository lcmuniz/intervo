import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { buscarChamados, LIMITE_DA_BUSCA_GLOBAL } from "@/casos-de-uso/chamados";
import { buscarItens } from "@/casos-de-uso/itens";
import { link, tituloDeSecao } from "@/componentes/estilos";
import { listaDeLinhas } from "@/componentes/linha-de-chamado";
import { CabecalhoDePagina, Vazio } from "@/componentes/pagina";
import { contexto } from "@/servidor/contexto";
import { exigirUsuario } from "@/servidor/sessao";

export const metadata: Metadata = { title: "Busca" };

const enderecoDoChamado = (chamado: { projetoId: string; id: string }) =>
  `/projetos/${chamado.projetoId}/chamados/${chamado.id}`;

export default async function PaginaDeBusca({ searchParams }: { searchParams: Promise<{ q?: unknown }> }) {
  const usuario = await exigirUsuario();
  const { q } = await searchParams;
  const termo = typeof q === "string" ? q.trim() : "";
  const [resultados, itens] = await Promise.all([
    buscarChamados(contexto(), usuario, termo),
    buscarItens(contexto(), usuario, termo),
  ]);
  // "#123" com um único Chamado, ou "I-42" com um único Item, leva direto a ele
  if (termo.startsWith("#") && resultados.length === 1) redirect(enderecoDoChamado(resultados[0]));
  if (/^I-\d+$/i.test(termo) && itens.length === 1) {
    redirect(`/projetos/${itens[0].projetoId}/itens/${itens[0].id}`);
  }

  const porProjeto = Map.groupBy(resultados, (chamado) => chamado.projetoId);

  return (
    <div className="mx-auto max-w-4xl">
      <CabecalhoDePagina titulo="Busca" />
      {!termo ? (
        <p className="mt-6 text-apoio">
          Digite um número (como #123 ou I-42) ou palavras do título ou da descrição na caixa de busca.
        </p>
      ) : resultados.length === 0 && itens.length === 0 ? (
        <div className="mt-6">
          <Vazio>Nada encontrado para “{termo}” nos seus Projetos.</Vazio>
        </div>
      ) : (
        <>
          <p className="mt-6 text-sm text-apoio" role="status">
            {resultados.length === LIMITE_DA_BUSCA_GLOBAL
              ? `Mostrando os primeiros ${LIMITE_DA_BUSCA_GLOBAL} Chamados para “${termo}”. Refine a busca para ver outros.`
              : `${resultados.length} ${resultados.length === 1 ? "Chamado encontrado" : "Chamados encontrados"} para “${termo}”.`}
          </p>
          {[...porProjeto.values()].map((chamados) => (
            <section key={chamados[0].projetoId} aria-labelledby={`projeto-${chamados[0].projetoId}`} className="mt-6">
              <h2 id={`projeto-${chamados[0].projetoId}`} className={tituloDeSecao}>
                {chamados[0].projeto}
              </h2>
              <ul className={`mt-2 ${listaDeLinhas}`}>
                {chamados.map((chamado) => (
                  <li key={chamado.id} className="px-4 py-3">
                    <Link href={enderecoDoChamado(chamado)} className={link}>
                      <span className="font-mono text-apoio tabular-nums">#{chamado.numero}</span>{" "}
                      {chamado.titulo}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {itens.length > 0 && (
            <section aria-labelledby="itens-encontrados" className="mt-8">
              <h2 id="itens-encontrados" className={tituloDeSecao}>
                Itens
              </h2>
              <ul className={`mt-2 ${listaDeLinhas}`}>
                {itens.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-x-4 px-4 py-3">
                    <Link href={`/projetos/${item.projetoId}/itens/${item.id}`} className={link}>
                      <span className="font-mono text-apoio tabular-nums">I-{item.numero}</span> {item.titulo}
                    </Link>
                    <span className="text-sm text-apoio">{item.projeto}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
