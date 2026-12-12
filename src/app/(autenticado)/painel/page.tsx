import type { Metadata } from "next";
import Link from "next/link";
import { obterPainel } from "@/casos-de-uso/painel";
import { dia } from "@/componentes/chamados";
import { cartao, link } from "@/componentes/estilos";
import { CabecalhoDePagina, Vazio } from "@/componentes/pagina";
import { contexto } from "@/servidor/contexto";
import { ou404 } from "@/servidor/projeto";
import { exigirUsuario } from "@/servidor/sessao";

export const metadata: Metadata = { title: "Painel" };

/** Um número que abre a lista de onde ele saiu. Em destaque quando há algo a olhar. */
function Contagem({
  titulo,
  valor,
  href,
  tom,
}: {
  titulo: string;
  valor: number;
  href: string;
  tom: "aviso" | "erro";
}) {
  const cor = valor === 0 ? "text-apoio" : tom === "erro" ? "text-erro" : "text-aviso";
  return (
    <Link
      href={href}
      className="flex flex-col gap-0.5 rounded-lg border border-linha px-3 py-2 transition-colors duration-150 hover:border-teal hover:bg-fundo motion-reduce:transition-none"
    >
      <span className={`text-2xl font-bold tabular-nums ${cor}`}>{valor}</span>
      <span className="text-sm text-apoio">{titulo}</span>
    </Link>
  );
}

export default async function PaginaDoPainel() {
  const ator = await exigirUsuario();
  const painel = await ou404(obterPainel(contexto(), ator));

  return (
    <div className="mx-auto max-w-6xl">
      <CabecalhoDePagina
        titulo="Painel"
        descricao="O que pede atenção em cada Projeto. Cada número abre a lista correspondente."
      />
      {painel.length === 0 ? (
        <div className="mt-6">
          <Vazio>Você ainda não está em nenhum Projeto.</Vazio>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 xl:grid-cols-2">
          {painel.map((projeto) => {
            const base = `/projetos/${projeto.id}`;
            // status vazio no endereço: a lista ignora o status lembrado e mostra o mesmo que o número contou
            const lista = (filtro: string) => `${base}?status=&${filtro}`;
            return (
              <section key={projeto.id} aria-labelledby={`projeto-${projeto.id}`} className={cartao}>
                <h2 id={`projeto-${projeto.id}`} className="font-semibold">
                  <Link href={base} className={link}>
                    {projeto.nome}
                  </Link>
                </h2>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Contagem titulo="Na Triagem" valor={projeto.triagem} href="/triagem" tom="aviso" />
                  <Contagem
                    titulo="Parados"
                    valor={projeto.parados}
                    href={lista("parados=sim")}
                    tom="aviso"
                  />
                  <Contagem
                    titulo="Metas perto"
                    valor={projeto.metasPerto}
                    href={lista("prazo=perto")}
                    tom="aviso"
                  />
                  <Contagem
                    titulo="Metas estouradas"
                    valor={projeto.metasEstouradas}
                    href={lista("prazo=estourada")}
                    tom="erro"
                  />
                </div>
                <div className="mt-4 grid gap-4 border-t border-linha pt-3 text-sm sm:grid-cols-2">
                  <div>
                    <h3 className="text-apoio">Sprint ativa</h3>
                    {projeto.sprintAtiva ? (
                      <Link href={`${base}/progresso`} className="mt-1 block">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="font-semibold">{projeto.sprintAtiva.nome}</span>
                          <span className="text-apoio tabular-nums">
                            {projeto.sprintAtiva.progresso}%, até {dia(projeto.sprintAtiva.fim)}
                          </span>
                        </span>
                        <progress
                          value={projeto.sprintAtiva.progresso}
                          max={100}
                          aria-label={`Progresso da ${projeto.sprintAtiva.nome}`}
                          className="mt-1.5 block h-2 w-full"
                        />
                      </Link>
                    ) : (
                      <p className="mt-1">Nenhuma em andamento.</p>
                    )}
                  </div>
                  <div>
                    <h3 className="text-apoio">Últimas avaliações</h3>
                    {projeto.avaliacoes.length ? (
                      <ul className="mt-1 flex flex-col gap-1">
                        {projeto.avaliacoes.map((avaliacao) => (
                          <li key={avaliacao.id} className="truncate">
                            <span className="font-semibold tabular-nums">
                              {avaliacao.nota ? `${avaliacao.nota}/5` : "Sem nota"}
                            </span>{" "}
                            <Link href={`${base}/chamados/${avaliacao.id}`} className={link}>
                              #{avaliacao.numero}
                            </Link>{" "}
                            <span className="text-apoio">
                              {avaliacao.comentario ?? avaliacao.titulo}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1">Nenhuma ainda.</p>
                    )}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
