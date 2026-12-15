import Link from "next/link";
import { listarChamados } from "@/casos-de-uso/chamados";
import { nomeDoStatus, statusDoChamado } from "@/casos-de-uso/derivacao";
import { obterProgressoDasSprints } from "@/casos-de-uso/progresso";
import { listarProjetos, listarProjetosArquivados } from "@/casos-de-uso/projetos";
import { Campo } from "@/componentes/campo";
import { CampoProjetoPublico } from "@/componentes/campo-projeto-publico";
import { dia } from "@/componentes/chamados";
import { BarraDeStatus, contarPorStatus } from "@/componentes/distribuicao";
import { botaoDeAcao, botaoSecundario, campo, cartao, rotulo, tituloDeSecao } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { Janela } from "@/componentes/janela";
import { CabecalhoDePagina, Vazio } from "@/componentes/pagina";
import { MarcadorDeStatus } from "@/componentes/status";
import { contexto } from "@/servidor/contexto";
import { exigirUsuario } from "@/servidor/sessao";
import { listaDeLinhas } from "@/componentes/linha-de-chamado";
import { acaoCriarProjeto, acaoDesarquivarProjeto } from "./acoes";

export default async function PaginaDeProjetos() {
  const usuario = await exigirUsuario();
  const ctx = contexto();
  const projetos = await listarProjetos(ctx, usuario);
  const ehAdministrador = usuario.papel === "administrador";
  const arquivados = ehAdministrador ? await listarProjetosArquivados(ctx, usuario) : [];
  // shortcut: duas consultas por Projeto; trocar por uma consulta agregada se a lista de Projetos passar de algumas dezenas
  const resumos = await Promise.all(
    projetos.map(async (projeto) => {
      const [chamados, { ativa }] = await Promise.all([
        listarChamados(ctx, usuario, projeto.id),
        obterProgressoDasSprints(ctx, usuario, projeto.id),
      ]);
      return { projeto, contagem: contarPorStatus(chamados), total: chamados.length, ativa };
    }),
  );
  const geral = contarPorStatus([]);
  let totalGeralDeChamados = 0;
  for (const { contagem, total } of resumos) {
    totalGeralDeChamados += total;
    for (const status of statusDoChamado) geral[status] += contagem[status];
  }
  const emAberto = statusDoChamado.filter((status) => status !== "recusado" && status !== "cancelado");

  return (
    <div className="mx-auto max-w-6xl">
      <CabecalhoDePagina
        titulo="Projetos"
        descricao={
          projetos.length > 0
            ? "Selecione um Projeto para acompanhar os Chamados e a Sprint em andamento."
            : undefined
        }
      >
        {ehAdministrador && (
          <Janela abrir="Novo Projeto" titulo="Novo Projeto" classeDoBotao={botaoDeAcao}>
            <Formulario acao={acaoCriarProjeto} enviar="Criar Projeto">
              <Campo nome="nome" titulo="Nome" required />
              <div className="flex flex-col gap-1.5">
                <label htmlFor="descricao" className={rotulo}>
                  Descrição (opcional)
                </label>
                <textarea id="descricao" name="descricao" rows={3} className={campo} />
              </div>
              <CampoProjetoPublico />
            </Formulario>
          </Janela>
        )}
      </CabecalhoDePagina>

      <div className="mt-6">
        {projetos.length === 0 ? (
          <Vazio>
            {ehAdministrador
              ? "Ainda não há Projetos. Crie o primeiro em Novo Projeto."
              : "Você ainda não está vinculado a nenhum Projeto. Peça o vínculo ao Administrador."}
          </Vazio>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {resumos.map(({ projeto, contagem, total, ativa }) => (
              <li key={projeto.id}>
                <Link
                  href={`/projetos/${projeto.id}`}
                  className={`flex h-full flex-col transition-colors duration-150 hover:border-teal motion-reduce:transition-none ${cartao}`}
                >
                  <h2 className="text-lg font-semibold">{projeto.nome}</h2>
                  {projeto.descricao && (
                    <p className="mt-1 text-sm text-apoio">{projeto.descricao}</p>
                  )}

                  <div className="mt-4">
                    <p className="mb-2 text-sm">
                      <span className="font-semibold tabular-nums">{total}</span>{" "}
                      <span className="text-apoio">{total === 1 ? "Chamado" : "Chamados"}</span>
                    </p>
                    <BarraDeStatus contagem={contagem} />
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-apoio">
                      {statusDoChamado
                        .filter((status) => contagem[status] > 0)
                        .map((status) => (
                          <span key={status} className="inline-flex items-center gap-1.5">
                            <MarcadorDeStatus status={status} className="size-3.5" />
                            <span className="font-semibold text-tinta tabular-nums">{contagem[status]}</span>
                            {nomeDoStatus[status]}
                          </span>
                        ))}
                    </p>
                  </div>

                  <div className="mt-4 border-t border-linha pt-4 text-sm lg:mt-auto">
                    {ativa ? (
                      <>
                        <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                          <span className="font-semibold">{ativa.nome}</span>
                          <span className="text-apoio tabular-nums">termina em {dia(ativa.fim)}</span>
                        </p>
                        <div className="mt-2 flex items-center gap-3">
                          <progress
                            value={ativa.progresso}
                            max={100}
                            aria-label={`Progresso da ${ativa.nome}`}
                            className="block h-2 flex-1"
                          />
                          <span className="font-semibold tabular-nums">{ativa.progresso}%</span>
                        </div>
                      </>
                    ) : (
                      <p className="text-apoio">Sem Sprint ativa.</p>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {projetos.length > 1 && (
        <section aria-labelledby="resumo-chamados" className="mt-10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="resumo-chamados" className={tituloDeSecao}>
              Resumo de Chamados (todos os Projetos)
            </h2>
            <p className="text-sm text-apoio tabular-nums">
              {totalGeralDeChamados} {totalGeralDeChamados === 1 ? "Chamado" : "Chamados"} no total
            </p>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {emAberto.map((status) => (
              <div
                key={status}
                className="flex flex-col-reverse justify-end rounded-xl border border-linha bg-papel px-4 py-3"
              >
                <dt className="mt-1 flex items-center gap-2 text-sm font-medium text-apoio">
                  <MarcadorDeStatus status={status} />
                  {nomeDoStatus[status]}
                </dt>
                <dd className="text-3xl font-bold tracking-tight tabular-nums">{geral[status]}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {arquivados.length > 0 && (
        <details className="mt-10">
          <summary className={`cursor-pointer ${tituloDeSecao}`}>
            Projetos arquivados ({arquivados.length})
          </summary>
          <ul className={`mt-3 ${listaDeLinhas}`}>
            {arquivados.map((projeto) => (
              <li
                key={projeto.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5"
              >
                <Link href={`/projetos/${projeto.id}`} className="font-semibold hover:underline">
                  {projeto.nome}
                </Link>
                <Formulario
                  acao={acaoDesarquivarProjeto}
                  enviar="Desarquivar"
                  descricaoDoBotao={`Desarquivar ${projeto.nome}`}
                  classeDoBotao={botaoSecundario}
                  className="flex flex-col items-start gap-2"
                >
                  <input type="hidden" name="projetoId" value={projeto.id} />
                </Formulario>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
