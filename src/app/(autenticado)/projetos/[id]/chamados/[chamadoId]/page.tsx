import type { Metadata } from "next";
import Link from "next/link";
import { ehDoTime } from "@/casos-de-uso/acesso";
import { listarAlteracoesDoChamado } from "@/casos-de-uso/alteracoes";
import { SecaoDeAlteracoes } from "@/componentes/alteracoes";
import {
  type EventoDaLinhaDoTempo,
  listarChamados,
  TAMANHO_MAXIMO_DO_TITULO,
} from "@/casos-de-uso/chamados";
import {
  listarComentarios,
  listarPessoasMencionaveis,
  TAMANHO_MAXIMO_DO_COMENTARIO,
} from "@/casos-de-uso/comentarios";
import type { StatusDoChamado } from "@/casos-de-uso/derivacao";
import { codigoDoEpico } from "@/casos-de-uso/epicos";
import { TAMANHO_MAXIMO_DO_COMENTARIO_DA_AVALIACAO } from "@/casos-de-uso/homologacao";
import { ProgressoDoEpico } from "@/componentes/epicos";
import type { EstadoDaMeta } from "@/casos-de-uso/metas";
import { TAMANHO_MAXIMO_DO_MOTIVO } from "@/casos-de-uso/triagem";
import { dataEHora, dia, nomeDaUrgencia, nomeDoStatus, nomeDoTipo } from "@/componentes/chamados";
import {
  botaoDeAcao,
  botaoPrimario,
  botaoSecundario,
  campo,
  cartao,
  link,
  rotulo,
  tituloDePagina,
  tituloDeSecao,
} from "@/componentes/estilos";
import { CampoDeComentario } from "@/componentes/campo-de-comentario";
import { Formulario } from "@/componentes/formulario";
import { TextoComMencoes } from "@/componentes/texto-com-mencoes"; import { Janela } from "@/componentes/janela";
import { previsaoVencida } from "@/componentes/linha-de-chamado";
import { CampoDeAnexos, ListaDeAnexos } from "@/componentes/anexos";
import { Campo } from "@/componentes/campo";
import { nomeDoStatusDoItem, nomeDoTipoDeItem, tomDoStatusDoItem } from "@/componentes/itens";
import { Percurso, Selo, SeloDeStatus } from "@/componentes/status";
import { tipoDeItem } from "@/db/esquema";
import { contexto } from "@/servidor/contexto";
import {
  acaoAceitarChamado,
  acaoAceitarHomologacao,
  acaoCancelarChamado,
  acaoComentar, acaoMesclarChamado, acaoEditarComentario,
  acaoReabrirChamado,
  acaoRecusarChamado,
  acaoRepassarChamado,
  acaoReprovarHomologacao,
} from "../acoes";
import { carregarChamado, type ParametrosDoChamado } from "./carregar";

export const metadata: Metadata = { title: "Chamado" };

const estadoDaMeta: Record<EstadoDaMeta, [string, "sucesso" | "erro" | "neutro" | "aviso"]> = {
  cumprida: ["Cumprida", "sucesso"],
  fora: ["Cumprida fora do prazo", "erro"],
  no_prazo: ["No prazo", "neutro"],
  perto: ["Perto do prazo", "aviso"],
  estourada: ["Estourada", "erro"],
};

function descricaoDoEvento(evento: EventoDaLinhaDoTempo) {
  // eventos antigos de vínculo podem não ter o título gravado
  const item = evento.item ? `: ${evento.item}` : "";
  if (evento.tipo === "item_vinculado") return `Item vinculado${item}`;
  if (evento.tipo === "item_desvinculado") return `Item desvinculado${item}`;
  if (evento.tipo === "mesclado") return `Chamado ${evento.item ?? ""} mesclado neste`;
  if (evento.tipo === "lembrete_de_homologacao") return "Lembrete de homologação enviado ao negócio";
  if (!evento.statusNovo) return "";
  return evento.statusAnterior
    ? `De ${nomeDoStatus[evento.statusAnterior]} para ${nomeDoStatus[evento.statusNovo]}`
    : evento.statusNovo === "recebido"
      ? "Chamado recebido pelo formulário externo"
      : "Chamado aberto";
}

export default async function PaginaDoChamado(props: ParametrosDoChamado) {
  const { usuario, projeto, chamado } = await carregarChamado(props);
  const alteracoes = ehDoTime(usuario.papel)
    ? await listarAlteracoesDoChamado(contexto(), usuario, chamado.id)
    : null;
  const base = `/projetos/${projeto.id}`;
  // quando o Chamado chegou a cada status, pela última vez
  const datas: Partial<Record<StatusDoChamado, string>> = {};
  for (const evento of chamado.linhaDoTempo) {
    if (evento.statusNovo) datas[evento.statusNovo] = dataEHora(evento.em).split(",")[0];
  }
  // Concluído e Em homologação mostram quando o trabalho terminou; Recusado não tem prazo; os demais, a Previsão
  const prazo: [string, string][] =
    chamado.status === "concluido"
      ? [["Concluído em", datas.concluido ?? ""]]
      : chamado.status === "em_homologacao"
        ? [["Entregue em", datas.em_homologacao ?? ""]]
        : chamado.status === "recusado" || chamado.status === "cancelado" || chamado.status === "recebido"
          ? []
          : [["Previsão", chamado.previsao ? dia(chamado.previsao) : "Sem previsão"]];
  const vencida = previsaoVencida(
    chamado.status,
    chamado.previsao,
    contexto().agora().toISOString().slice(0, 10),
  );
  const [comentarios, mencionaveis] = await Promise.all([
    listarComentarios(contexto(), usuario, chamado.id),
    listarPessoasMencionaveis(contexto(), usuario, projeto.id),
  ]);
  const outrosChamados =
    chamado.podeTriar || chamado.podeMesclar
      ? (await listarChamados(contexto(), usuario, projeto.id)).filter((c) => c.id !== chamado.id)
      : [];
  const destinosDaMesclagem = outrosChamados.filter(
    (c) => c.status !== "recusado" && c.status !== "cancelado" && c.status !== "recebido",
  );

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <article className={cartao}>
        <p className="text-sm">
          <Link href={base} className={link}>
            Chamados
          </Link>
        </p>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <h1 className={`max-w-prose ${tituloDePagina}`}>
            <span className="mr-2 font-mono text-apoio tabular-nums">#{chamado.numero}</span>
            {chamado.titulo}
          </h1>
          {chamado.podeEditar && (
            <Link href={`${base}/chamados/${chamado.id}/editar`} className={botaoSecundario}>
              Editar
            </Link>
          )}
        </div>
        {/* o percurso já diz o status; o selo só aparece fora dele (Recebido, Recusado, Cancelado) */}
        {chamado.status === "recusado" || chamado.status === "cancelado" || chamado.status === "recebido" ? (
          <p className="mt-3">
            <span className="sr-only">Status: </span>
            <SeloDeStatus status={chamado.status} />
          </p>
        ) : (
          <div className="mt-5">
            <p className="sr-only">Status: {nomeDoStatus[chamado.status]}</p>
            <Percurso status={chamado.status} datas={datas} />
          </div>
        )}

        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-linha pt-5 text-sm sm:grid-cols-3 lg:grid-cols-5">
          {[
            ...prazo,
            ["Tipo", nomeDoTipo[chamado.tipo]],
            ["Urgência", nomeDaUrgencia[chamado.urgencia]],
            [
              "Solicitante",
              chamado.solicitanteExterno
                ? `${chamado.solicitante.nome} (externo, ${chamado.solicitanteExterno.email})`
                : chamado.solicitante.nome,
            ],
            ["Aberto em", dataEHora(chamado.abertoEm)],
            ...(chamado.homologacao?.por
              ? [["Homologado por", chamado.homologacao.por.nome] as [string, string]]
              : []),
          ].map(([termo, valor]) => (
            <div key={termo}>
              <dt className="text-apoio">{termo}</dt>
              <dd
                className={`tabular-nums ${termo === prazo[0]?.[0] && valor !== "Sem previsão" ? "text-lg font-bold" : "font-medium"}`}
              >
                {valor}
              </dd>
              {termo === "Previsão" && vencida && (
                <dd className="mt-1">
                  <Selo tom="aviso">Previsão vencida</Selo>
                </dd>
              )}
              {termo === "Previsão" && !chamado.previsao && (
                <dd className="mt-0.5 text-apoio">Aparece quando o trabalho entra em uma Sprint.</dd>
              )}
            </div>
          ))}
        </dl>

        {chamado.metas ? (
          <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3 text-sm">
            {(["resposta", "entrega"] as const).map((meta) => {
              const situacao = chamado.metas?.[meta];
              if (!situacao) return null;
              const [nome, tom] = estadoDaMeta[situacao.estado];
              return (
                <div key={meta}>
                  <dt className="text-apoio">
                    {meta === "resposta" ? "Meta de primeira resposta" : "Meta de entrega"}
                  </dt>
                  <dd className="mt-1 flex flex-wrap items-center gap-2">
                    <Selo tom={tom}>{nome}</Selo>
                    <span className="tabular-nums">prazo {dataEHora(situacao.prazo)}</span>
                  </dd>
                </div>
              );
            })}
          </dl>
        ) : (
          chamado.prazo && (
            <p className="mt-4">
              <Selo tom={chamado.prazo === "fora" ? "erro" : "sucesso"}>
                {chamado.prazo === "fora" ? "Fora do prazo" : "Dentro do prazo"}
              </Selo>
            </p>
          )
        )}

        {chamado.recusa && (
          <section
            aria-labelledby="recusa"
            className="mt-6 rounded-lg border border-erro/30 bg-erro-fundo p-4"
          >
            <h2 id="recusa" className="text-sm font-semibold text-erro">
              Motivo da Recusa
            </h2>
            <p className="mt-1 whitespace-pre-wrap">{chamado.recusa.motivo}</p>
            {chamado.recusa.duplicadoDe && (
              <p className="mt-2 text-sm">
                {chamado.recusa.mesclado ? "Mesclado em" : "Duplicado de"}{" "}
                <Link
                  href={`${base}/chamados/${chamado.recusa.duplicadoDe.id}`}
                  className={link}
                >
                  #{chamado.recusa.duplicadoDe.numero} {chamado.recusa.duplicadoDe.titulo}
                </Link>
              </p>
            )}
          </section>
        )}

        {chamado.cancelamento && (
          <section
            aria-labelledby="cancelamento"
            className="mt-6 rounded-lg border border-linha bg-suave p-4"
          >
            <h2 id="cancelamento" className="text-sm font-semibold">
              Motivo do Cancelamento
            </h2>
            <p className="mt-1 whitespace-pre-wrap">{chamado.cancelamento.motivo}</p>
            <p className="mt-2 text-sm text-apoio tabular-nums">
              Cancelado
              {chamado.cancelamento.por && ` por ${chamado.cancelamento.por.nome}`}
              {chamado.cancelamento.em && ` em ${dataEHora(chamado.cancelamento.em)}`}
            </p>
          </section>
        )}

        <h2 className="mt-6 text-sm font-semibold">Descrição</h2>
        <p className="mt-1 max-w-prose break-words whitespace-pre-wrap">{chamado.descricao}</p>
        {chamado.anexos.length > 0 && (
          <>
            <h2 className="mt-6 text-sm font-semibold">Anexos</h2>
            <ListaDeAnexos anexos={chamado.anexos} />
          </>
        )}
      </article>

      {chamado.podeRepassar && (
        <section aria-labelledby="repasse" className={`border-acao/50 ${cartao}`}>
          <h2 id="repasse" className={tituloDeSecao}>
            Repasse
          </h2>
          <p className="mt-1 mb-4 max-w-prose text-sm text-apoio">
            Este Chamado veio do formulário externo. Confira o pedido e, se for o caso, pergunte ao
            Solicitante pelos comentários. Repassado, ele vai à Triagem do Time. Se não fizer sentido,
            cancele com um motivo: o Solicitante recebe a resposta por e-mail.
          </p>
          <Formulario
            acao={acaoRepassarChamado}
            enviar="Repassar ao Time"
            classeDoBotao={botaoDeAcao}
            className="flex flex-col items-start gap-2"
          >
            <input type="hidden" name="chamadoId" value={chamado.id} />
          </Formulario>
        </section>
      )}

      {chamado.podeHomologar && (
        <section aria-labelledby="homologacao" className={`border-acao/50 ${cartao}`}>
          <h2 id="homologacao" className={tituloDeSecao}>
            Homologação
          </h2>
          <p className="mt-1 max-w-prose text-sm text-apoio">
            O Time concluiu o trabalho deste Chamado. Confira o resultado e diga se ele atende ao que
            foi pedido.
          </p>
          <div className="mt-4 grid gap-6 sm:grid-cols-2">
            <div>
              <h3 className="font-semibold">Aceitar a entrega</h3>
              <p className="mt-1 mb-3 text-sm text-apoio">O Chamado é encerrado como Concluído.</p>
              <Formulario
                acao={acaoAceitarHomologacao}
                enviar="Aceitar entrega"
                classeDoBotao={botaoDeAcao}
                className="flex flex-col items-start gap-2"
              >
                <input type="hidden" name="chamadoId" value={chamado.id} />
                <fieldset className="flex flex-col gap-1.5">
                  <legend className={rotulo}>Nota da entrega (opcional)</legend>
                  <div className="flex gap-3">
                    {[1, 2, 3, 4, 5].map((nota) => (
                      <label key={nota} className="flex items-center gap-1 text-sm">
                        <input type="radio" name="nota" value={nota} />
                        {nota}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="flex w-full flex-col gap-1.5">
                  <label htmlFor="comentario-da-avaliacao" className={rotulo}>
                    Comentário (opcional)
                  </label>
                  <textarea
                    id="comentario-da-avaliacao"
                    name="comentario"
                    rows={2}
                    maxLength={TAMANHO_MAXIMO_DO_COMENTARIO_DA_AVALIACAO}
                    className={campo}
                  />
                </div>
              </Formulario>
            </div>
            <div>
              <h3 className="mb-3 font-semibold">Reprovar</h3>
              <Formulario
                acao={acaoReprovarHomologacao}
                enviar="Reprovar entrega"
                classeDoBotao={`${botaoSecundario} self-start`}
              >
                <input type="hidden" name="chamadoId" value={chamado.id} />
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="motivo-da-reprovacao" className={rotulo}>
                    O que não ficou como esperado
                  </label>
                  <textarea
                    id="motivo-da-reprovacao"
                    name="motivo"
                    rows={3}
                    required
                    maxLength={TAMANHO_MAXIMO_DO_MOTIVO}
                    aria-describedby="dica-da-reprovacao"
                    className={campo}
                  />
                  <p id="dica-da-reprovacao" className="text-sm text-apoio">
                    O Chamado volta ao Time, com este texto em um Item novo no Backlog.
                  </p>
                </div>
              </Formulario>
            </div>
          </div>
        </section>
      )}

      {chamado.podeTriar && (
        <section aria-labelledby="triagem" className={cartao}>
          <h2 id="triagem" className={tituloDeSecao}>
            Triagem
          </h2>
          <p className="mt-1 text-sm text-apoio">
            Para pedir mais informações ao Solicitante, deixe o Chamado Aberto.
          </p>
          <div className="mt-4 grid gap-6 sm:grid-cols-2">
            <div>
              <h3 className="font-semibold">Aceitar</h3>
              <p className="mt-1 mb-3 text-sm text-apoio">
                O Chamado passa a Em análise e pode receber Itens.
              </p>
              <Formulario
                acao={acaoAceitarChamado}
                enviar="Aceitar Chamado"
                classeDoBotao={botaoDeAcao}
                className="flex flex-col items-start gap-2"
              >
                <input type="hidden" name="chamadoId" value={chamado.id} />
              </Formulario>
            </div>
            <div>
              <h3 className="mb-3 font-semibold">Recusar</h3>
              <Formulario
                acao={acaoRecusarChamado}
                enviar="Recusar Chamado"
                classeDoBotao={`${botaoSecundario} self-start`}
              >
                <input type="hidden" name="chamadoId" value={chamado.id} />
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="motivo" className={rotulo}>
                    Motivo
                  </label>
                  <textarea
                    id="motivo"
                    name="motivo"
                    rows={3}
                    required
                    maxLength={TAMANHO_MAXIMO_DO_MOTIVO}
                    aria-describedby="dica-do-motivo"
                    className={campo}
                  />
                  <p id="dica-do-motivo" className="text-sm text-apoio">
                    O Solicitante e os demais vinculados verão este texto.
                  </p>
                </div>
                {outrosChamados.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="duplicadoDeId" className={rotulo}>
                      Duplicado de (opcional)
                    </label>
                    <select id="duplicadoDeId" name="duplicadoDeId" defaultValue="" className={campo}>
                      <option value="">Não é duplicado</option>
                      {outrosChamados.map((outro) => (
                        <option key={outro.id} value={outro.id}>
                          #{outro.numero} — {outro.titulo}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </Formulario>
            </div>
          </div>
        </section>
      )}

      {chamado.podeReabrir && (
        <section aria-labelledby="reabertura" className={cartao}>
          <h2 id="reabertura" className={tituloDeSecao}>
            Reabertura
          </h2>
          {chamado.status === "recusado" ? (
            <>
              <p className="mt-1 mb-4 text-sm text-apoio">
                O Chamado volta a Em análise. O motivo da Recusa continua na Linha do tempo.
              </p>
              <Formulario
                acao={acaoReabrirChamado}
                enviar="Reabrir Chamado"
                classeDoBotao={botaoSecundario}
                className="flex flex-col items-start gap-2"
              >
                <input type="hidden" name="chamadoId" value={chamado.id} />
              </Formulario>
            </>
          ) : (
            <>
              <p className="mt-1 text-sm text-apoio">
                O status do Chamado decorre dos Itens. Para reabri-lo, diga qual trabalho falta:
                reabra um Item Concluído ou crie um Item novo.
              </p>
              <div className="mt-4 grid gap-6 sm:grid-cols-2">
                <div>
                  <h3 className="mb-3 font-semibold">Reabrir um Item</h3>
                  <Formulario
                    acao={acaoReabrirChamado}
                    enviar="Reabrir com este Item"
                    classeDoBotao={`${botaoSecundario} self-start`}
                  >
                    <input type="hidden" name="chamadoId" value={chamado.id} />
                    <input type="hidden" name="modo" value="item" />
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="itemId" className={rotulo}>
                        Item que volta a A fazer
                      </label>
                      <select id="itemId" name="itemId" required className={campo}>
                        {chamado.itens
                          .filter((item) => item.status === "concluido" && !item.cancelado)
                          .map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.titulo}
                            </option>
                          ))}
                      </select>
                    </div>
                  </Formulario>
                </div>
                <div>
                  <h3 className="mb-3 font-semibold">Criar um Item novo</h3>
                  <Formulario
                    acao={acaoReabrirChamado}
                    enviar="Reabrir com Item novo"
                    classeDoBotao={`${botaoSecundario} self-start`}
                  >
                    <input type="hidden" name="chamadoId" value={chamado.id} />
                    <input type="hidden" name="modo" value="novo" />
                    <Campo
                      nome="titulo"
                      titulo="Título do Item"
                      required
                      maxLength={TAMANHO_MAXIMO_DO_TITULO}
                    />
                    <fieldset>
                      <legend className={rotulo}>Tipo</legend>
                      <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-2">
                        {tipoDeItem.enumValues.map((valor) => (
                          <label key={valor} className="flex min-h-11 items-center gap-2 sm:min-h-6">
                            <input type="radio" name="tipo" value={valor} required />
                            {nomeDoTipoDeItem[valor]}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  </Formulario>
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {chamado.mesclados.length > 0 && (
        <section aria-labelledby="mesclados" className={cartao}>
          <h2 id="mesclados" className={tituloDeSecao}>
            Duplicados mesclados
          </h2>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {chamado.mesclados.map((m) => (
              <li key={m.id}>
                <Link href={`${base}/chamados/${m.id}`} className={link}>
                  #{m.numero} {m.titulo}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="itens" className={cartao}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="itens" className={tituloDeSecao}>
            Itens
          </h2>
          {chamado.podeReceberItens && (
            <Link href={`${base}/itens/novo?chamado=${chamado.id}`} className={botaoSecundario}>
              Criar Item
            </Link>
          )}
        </div>
        {chamado.itens.length === 0 ? (
          <p className="mt-2 text-apoio">
            Nenhum Item ainda. O Time cria os Itens depois de aceitar o Chamado.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-linha">
            {chamado.itens.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                {ehDoTime(usuario.papel) ? (
                  <Link href={`${base}/itens/${item.id}`} className={`inline-block py-2.5 sm:py-0 ${link}`}>
                    {item.titulo}
                  </Link>
                ) : (
                  <span>{item.titulo}</span>
                )}
                <span className="flex flex-wrap items-center gap-2 text-sm text-apoio">
                  {item.cancelado ? (
                    <Selo>Cancelado</Selo>
                  ) : (
                    <>
                      {item.sprint ?? "Ainda sem Sprint"}
                      <Selo tom={tomDoStatusDoItem[item.status]}>{nomeDoStatusDoItem[item.status]}</Selo>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        {chamado.epicos.length > 0 && (
          <div className="mt-5 border-t border-linha pt-4">
            <h3 className="text-sm font-semibold">Épicos</h3>
            <ul className="mt-2 flex flex-col gap-2">
              {chamado.epicos.map((epico) => (
                <li key={epico.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
                  <span>
                    <span className="mr-1.5 text-apoio tabular-nums">{codigoDoEpico(epico.numero)}</span>
                    {ehDoTime(usuario.papel) ? (
                      <Link href={`${base}/epicos/${epico.id}`} className={link}>
                        {epico.titulo}
                      </Link>
                    ) : (
                      epico.titulo
                    )}
                    {epico.encerrado && <span className="text-apoio"> (encerrado)</span>}
                  </span>
                  <ProgressoDoEpico progresso={epico.progresso} rotulo={`Progresso de ${codigoDoEpico(epico.numero)}`} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section aria-labelledby="comentarios" className={cartao}>
        <h2 id="comentarios" className={tituloDeSecao}>
          Comentários
        </h2>
        {comentarios.length === 0 ? (
          <p className="mt-2 text-apoio">Nenhum comentário ainda.</p>
        ) : (
          <ol className="mt-3 flex flex-col gap-3">
            {comentarios.map((comentario) => (
              <li
                key={comentario.id}
                className={`rounded-lg border p-3 ${
                  comentario.interno
                    ? "border-aviso/40 bg-aviso-fundo"
                    : "border-linha bg-fundo"
                }`}
              >
                <p className="text-sm">
                  <span className="font-medium">{comentario.autor}</span>
                  {comentario.doTime && <span className="text-apoio"> (Time)</span>}
                  {comentario.doSolicitanteExterno && (
                    <span className="text-apoio"> (Solicitante externo)</span>
                  )}{" "}
                  <span className="text-apoio tabular-nums">em {dataEHora(comentario.criadoEm)}</span>
                  {comentario.editadoEm && (
                    <span className="text-apoio" title={`Editado em ${dataEHora(comentario.editadoEm)}`}>
                      {" "}
                      (editado)
                    </span>
                  )}
                  {comentario.paraOSolicitante && (
                    <span className="ml-2 rounded-full bg-papel px-2 py-0.5 text-xs font-semibold text-teal-escuro">
                      Enviado ao Solicitante
                    </span>
                  )}
                  {comentario.interno && (
                    <span className="ml-2 rounded-full bg-papel px-2 py-0.5 text-xs font-semibold text-aviso">
                      Interno: só o Time vê
                    </span>
                  )}
                </p>
                <p className="mt-1 max-w-prose break-words whitespace-pre-wrap">
                  <TextoComMencoes texto={comentario.texto} />
                </p>
                <ListaDeAnexos anexos={comentario.anexos} />
                {comentario.doAtor && (
                  <div className="mt-2">
                    <Janela abrir="Editar" titulo="Editar comentário" classeDoBotao={botaoSecundario}>
                      <Formulario
                        acao={acaoEditarComentario}
                        enviar="Salvar comentário"
                        classeDoBotao={`${botaoPrimario} self-start`}
                      >
                        <input type="hidden" name="comentarioId" value={comentario.id} />
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor={`texto-${comentario.id}`} className={rotulo}>
                            Texto
                          </label>
                          <textarea
                            id={`texto-${comentario.id}`}
                            name="texto"
                            rows={4}
                            required
                            maxLength={TAMANHO_MAXIMO_DO_COMENTARIO}
                            defaultValue={comentario.texto}
                            className={campo}
                          />
                        </div>
                      </Formulario>
                    </Janela>
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}

        <div className="mt-5 border-t border-linha pt-4">
          <Formulario acao={acaoComentar} enviar="Comentar" classeDoBotao={`${botaoPrimario} self-start`}>
            <input type="hidden" name="chamadoId" value={chamado.id} />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="texto" className={rotulo}>
                Novo comentário
              </label>
              <CampoDeComentario
                pessoas={mencionaveis}
                id="texto"
                name="texto"
                rows={3}
                required
                maxLength={TAMANHO_MAXIMO_DO_COMENTARIO}
                aria-describedby="dica-do-comentario"
                className={campo}
              />
              <p id="dica-do-comentario" className="text-sm text-apoio">
                Digite @ para citar alguém do Projeto; a pessoa citada é notificada.
              </p>
            </div>
            <CampoDeAnexos id="anexos-do-comentario" limites={contexto().limitesDeAnexo} />
            {chamado.solicitanteExterno && (
              <label className="flex min-h-11 items-center gap-2 text-sm sm:min-h-6">
                <input type="checkbox" name="paraOSolicitante" value="sim" />
                Enviar ao Solicitante externo (ele recebe por e-mail e responde pelo link)
              </label>
            )}
            {ehDoTime(usuario.papel) && (
              <label className="flex min-h-11 items-center gap-2 text-sm sm:min-h-6">
                <input type="checkbox" name="interno" value="sim" />
                Comentário interno (só o Time vê)
              </label>
            )}
          </Formulario>
        </div>
      </section>

      {chamado.podeMesclar && destinosDaMesclagem.length > 0 && (
        <section aria-labelledby="mesclar" className={cartao}>
          <h2 id="mesclar" className={tituloDeSecao}>
            Mesclar em outro Chamado
          </h2>
          <p className="mt-1 mb-4 max-w-prose text-sm text-apoio">
            Use quando este Chamado repete outro. Ele é recusado como duplicado, os Itens não
            concluídos e os anexos da abertura vão para o original, e os comentários ficam aqui. O
            Solicitante passa a ser avisado das mudanças de status do original.
          </p>
          <Formulario
            acao={acaoMesclarChamado}
            enviar="Mesclar"
            classeDoBotao={`${botaoSecundario} self-start`}
          >
            <input type="hidden" name="chamadoId" value={chamado.id} />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="originalId" className={rotulo}>
                Chamado original
              </label>
              <select id="originalId" name="originalId" required defaultValue="" className={campo}>
                <option value="" disabled>
                  Escolha o Chamado
                </option>
                {destinosDaMesclagem.map((outro) => (
                  <option key={outro.id} value={outro.id}>
                    #{outro.numero} — {outro.titulo}
                  </option>
                ))}
              </select>
            </div>
          </Formulario>
        </section>
      )}

      {chamado.podeCancelar && (
        <section aria-labelledby="cancelar" className={cartao}>
          <h2 id="cancelar" className={tituloDeSecao}>
            Cancelar Chamado
          </h2>
          <p className="mt-1 mb-4 max-w-prose text-sm text-apoio">
            Use quando o pedido deixou de fazer sentido. O Chamado sai do percurso e o cancelamento
            fica registrado na Linha do tempo, com seu nome e o motivo.
          </p>
          <Formulario
            acao={acaoCancelarChamado}
            enviar="Cancelar este Chamado"
            classeDoBotao={`${botaoSecundario} self-start`}
          >
            <input type="hidden" name="chamadoId" value={chamado.id} />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="motivo-do-cancelamento" className={rotulo}>
                Motivo
              </label>
              <textarea
                id="motivo-do-cancelamento"
                name="motivo"
                rows={3}
                required
                maxLength={TAMANHO_MAXIMO_DO_MOTIVO}
                className={campo}
              />
            </div>
          </Formulario>
        </section>
      )}

      <section aria-labelledby="linha-do-tempo" className={cartao}>
        <h2 id="linha-do-tempo" className={tituloDeSecao}>
          Linha do tempo
        </h2>
        {chamado.linhaDoTempo.length === 0 ? (
          <p className="mt-2 text-apoio">Sem registros.</p>
        ) : (
          <ol className="mt-3 flex flex-col gap-3 border-l-2 border-linha pl-4">
            {chamado.linhaDoTempo.map((evento, indice) => (
              <li key={indice} className="text-sm">
                <p>
                  <span className="font-medium">{descricaoDoEvento(evento)}</span>{" "}
                  <span className="text-apoio tabular-nums">
                    por {evento.autor} em {dataEHora(evento.em)}
                  </span>
                </p>
                {evento.detalhe && (
                  <p className="mt-0.5 whitespace-pre-wrap text-apoio">{evento.detalhe}</p>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>

      {alteracoes && <SecaoDeAlteracoes alteracoes={alteracoes} />}
    </div>
  );
}
