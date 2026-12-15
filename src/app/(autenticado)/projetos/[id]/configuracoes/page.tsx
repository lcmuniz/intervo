import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { ehGestor } from "@/casos-de-uso/acesso";
import { listarAutomacoes } from "@/casos-de-uso/automacoes";
import {
  diasDaSemana,
  DURACAO_MAXIMA_DA_SPRINT_EM_SEMANAS,
  DURACAO_MINIMA_DA_SPRINT_EM_SEMANAS,
  nomeDoDiaDaSemana,
} from "@/casos-de-uso/calendario-sprint";
import { obterSegredoDoWebhook } from "@/casos-de-uso/integracao-git";
import { LIMITE_MAXIMO_DA_META_EM_HORAS } from "@/casos-de-uso/metas";
import { LIMITE_MAXIMO_DE_PARADO_EM_DIAS } from "@/casos-de-uso/parados";
import { sugerirProximaSprint } from "@/casos-de-uso/sprints";
import {
  EVENTOS_DE_WEBHOOK,
  listarWebhooksDeSaida,
  nomeDoEvento,
  type EventoDeWebhook,
} from "@/casos-de-uso/webhooks-de-saida";
import { Campo } from "@/componentes/campo";
import { CampoProjetoPublico } from "@/componentes/campo-projeto-publico";
import { dataEHora, dia } from "@/componentes/chamados";
import { botaoSecundario, campo, cartao, rotulo, tituloDeSecao } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { CabecalhoDePagina } from "@/componentes/pagina";
import { contexto } from "@/servidor/contexto";
import { carregarProjeto, ou404 } from "@/servidor/projeto";
import { acaoEditarProjeto } from "../../../acoes";
import { acaoConfigurarSprints } from "../sprints/acoes";
import {
  acaoConfigurarLimitesDeParado,
  acaoApagarWebhookDeSaida,
  acaoConfigurarAutomacao,
  acaoConfigurarMetasDeAtendimento,
  acaoCriarWebhookDeSaida,
  acaoDesligarIntegracaoGit,
  acaoGerarSegredoDoWebhook,
  acaoGerarSegredoDoWebhookDeSaida,
  acaoReenviarEntrega,
} from "./acoes";

export const metadata: Metadata = { title: "Configurações" };

const nomeDaSituacao = { pendente: "Pendente", entregue: "Entregue", falhou: "Falhou" } as const;

const urgencias = [
  { chave: "alta", nome: "Alta" },
  { chave: "media", nome: "Média" },
  { chave: "baixa", nome: "Baixa" },
] as const;

export default async function PaginaDeConfiguracoes({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { usuario, projeto } = await carregarProjeto((await params).id);
  const sugestao = await ou404(sugerirProximaSprint(contexto(), usuario, projeto.id));
  const podeEditar = ehGestor(usuario.papel) && !projeto.arquivado;
  const segredo = podeEditar ? await obterSegredoDoWebhook(contexto(), usuario, projeto.id) : null;
  const webhooksDeSaida = podeEditar ? await listarWebhooksDeSaida(contexto(), usuario, projeto.id) : [];
  const automacoes = podeEditar ? await listarAutomacoes(contexto(), usuario, projeto.id) : [];
  const enderecoDoWebhook = `${process.env.APP_URL ?? "http://localhost:3000"}/webhooks/git/${projeto.id}`;
  const base = `/projetos/${projeto.id}`;
  const semanasTexto =
    sugestao.duracaoEmSemanas === 1 ? "1 semana" : `${sugestao.duracaoEmSemanas} semanas`;

  return (
    <div className="mx-auto max-w-6xl">
      <CabecalhoDePagina
        titulo="Configurações"
        descricao="Dados do Projeto, cadência das Sprints, metas de atendimento e limites para destacar Chamados parados."
      >
        <Link href={`${base}/sprints`} className={botaoSecundario}>
          Ver Sprints
        </Link>
      </CabecalhoDePagina>

      {usuario.papel === "administrador" && !projeto.arquivado && (
        <section aria-labelledby="dados-do-projeto" className={`mt-6 max-w-[32rem] ${cartao}`}>
          <h2 id="dados-do-projeto" className={`mb-4 ${tituloDeSecao}`}>
            Dados do Projeto
          </h2>
          <Formulario acao={acaoEditarProjeto} enviar="Salvar Projeto" limparAoConcluir={false}>
            <input type="hidden" name="projetoId" value={projeto.id} />
            <Campo nome="nome" titulo="Nome" required defaultValue={projeto.nome} />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="descricao" className={rotulo}>
                Descrição (opcional)
              </label>
              <textarea
                id="descricao"
                name="descricao"
                rows={3}
                defaultValue={projeto.descricao}
                className={campo}
              />
            </div>
            <CampoProjetoPublico publico={projeto.publico} />
          </Formulario>
        </section>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,32rem)_minmax(0,1fr)]">
        <section aria-labelledby="cadencia" className={cartao}>
          <h2 id="cadencia" className={`mb-4 ${tituloDeSecao}`}>
            Cadência das Sprints
          </h2>

          {podeEditar ? (
            <Formulario
              acao={acaoConfigurarSprints}
              enviar="Salvar configurações"
              limparAoConcluir={false}
            >
              <input type="hidden" name="projetoId" value={projeto.id} />
              <Campo
                nome="duracaoEmSemanas"
                titulo="Duração de cada Sprint (em semanas)"
                type="number"
                inputMode="numeric"
                min={DURACAO_MINIMA_DA_SPRINT_EM_SEMANAS}
                max={DURACAO_MAXIMA_DA_SPRINT_EM_SEMANAS}
                step={1}
                required
                defaultValue={sugestao.duracaoEmSemanas}
                dica="Usada para sugerir automaticamente a data de término ao criar uma nova Sprint."
              />
              <div className="flex flex-col gap-1.5">
                <label htmlFor="diaDeInicio" className={rotulo}>
                  Dia da semana de início
                </label>
                <select
                  id="diaDeInicio"
                  name="diaDeInicio"
                  required
                  defaultValue={sugestao.diaDeInicio}
                  aria-describedby="dica-dia-inicio"
                  className={campo}
                >
                  {diasDaSemana.map((item) => (
                    <option key={item.valor} value={item.valor}>
                      {item.nome}
                    </option>
                  ))}
                </select>
                <p id="dica-dia-inicio" className="text-sm text-apoio">
                  Se a Sprint anterior terminar em outro dia, a próxima sugerida pula para a próxima
                  ocorrência deste dia da semana.
                </p>
              </div>
            </Formulario>
          ) : (
            <dl className="flex flex-col gap-4 text-sm">
              <div>
                <dt className="text-apoio">Duração de cada Sprint</dt>
                <dd className="mt-0.5 font-semibold">{semanasTexto}</dd>
              </div>
              <div>
                <dt className="text-apoio">Dia da semana de início</dt>
                <dd className="mt-0.5 font-semibold">{nomeDoDiaDaSemana(sugestao.diaDeInicio)}</dd>
              </div>
              <p className="text-apoio">
                {projeto.arquivado
                  ? "Este Projeto está arquivado e não aceita alterações."
                  : "Apenas Administradores e Gerentes podem alterar a cadência das Sprints."}
              </p>
            </dl>
          )}
        </section>

        <section aria-labelledby="chamado-parado" className={cartao}>
          <h2 id="chamado-parado" className={tituloDeSecao}>
            Chamado parado
          </h2>
          <p className="mt-1 mb-4 text-sm text-apoio">
            Dias sem mudança de status até o Chamado aparecer destacado na Triagem e na lista de
            Chamados. Ninguém é avisado: é só um destaque.
          </p>
          {podeEditar ? (
            <Formulario
              acao={acaoConfigurarLimitesDeParado}
              enviar="Salvar limites"
              limparAoConcluir={false}
            >
              <input type="hidden" name="projetoId" value={projeto.id} />
              <Campo
                nome="entrada"
                titulo="Recebido ou Aberto (dias)"
                type="number"
                inputMode="numeric"
                min={1}
                max={LIMITE_MAXIMO_DE_PARADO_EM_DIAS}
                step={1}
                required
                defaultValue={projeto.limitesDeParado.entrada}
              />
              <Campo
                nome="homologacao"
                titulo="Em homologação (dias)"
                type="number"
                inputMode="numeric"
                min={1}
                max={LIMITE_MAXIMO_DE_PARADO_EM_DIAS}
                step={1}
                required
                defaultValue={projeto.limitesDeParado.homologacao}
              />
            </Formulario>
          ) : (
            <dl className="flex flex-col gap-4 text-sm">
              <div>
                <dt className="text-apoio">Recebido ou Aberto</dt>
                <dd className="mt-0.5 font-semibold">{projeto.limitesDeParado.entrada} dias</dd>
              </div>
              <div>
                <dt className="text-apoio">Em homologação</dt>
                <dd className="mt-0.5 font-semibold">{projeto.limitesDeParado.homologacao} dias</dd>
              </div>
            </dl>
          )}
        </section>

        <section aria-labelledby="metas-de-atendimento" className={cartao}>
          <h2 id="metas-de-atendimento" className={tituloDeSecao}>
            Metas de atendimento
          </h2>
          <p className="mt-1 mb-4 text-sm text-apoio">
            Horas corridas, por urgência, até a primeira resposta (Triagem ou comentário público do
            Time) e até a entrega (Em homologação ou Concluído). Os Gerentes são avisados perto do
            prazo e quando ele estoura.
          </p>
          {podeEditar ? (
            <Formulario
              acao={acaoConfigurarMetasDeAtendimento}
              enviar="Salvar metas"
              limparAoConcluir={false}
            >
              <input type="hidden" name="projetoId" value={projeto.id} />
              <div className="grid grid-cols-2 gap-3">
                {urgencias.map(({ chave, nome }) => (
                  <Fragment key={chave}>
                    <Campo
                      nome={`resposta-${chave}`}
                      titulo={`${nome}: resposta (horas)`}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={LIMITE_MAXIMO_DA_META_EM_HORAS}
                      step={1}
                      required
                      defaultValue={projeto.metasDeAtendimento[chave].resposta}
                    />
                    <Campo
                      nome={`entrega-${chave}`}
                      titulo={`${nome}: entrega (horas)`}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={LIMITE_MAXIMO_DA_META_EM_HORAS}
                      step={1}
                      required
                      defaultValue={projeto.metasDeAtendimento[chave].entrega}
                    />
                  </Fragment>
                ))}
              </div>
            </Formulario>
          ) : (
            <dl className="grid grid-cols-[auto_1fr_1fr] gap-x-6 gap-y-2 text-sm">
              <dt className="text-apoio">Urgência</dt>
              <dd className="text-apoio">Resposta</dd>
              <dd className="text-apoio">Entrega</dd>
              {urgencias.map(({ chave, nome }) => (
                <Fragment key={chave}>
                  <dt>{nome}</dt>
                  <dd className="font-semibold tabular-nums">
                    {projeto.metasDeAtendimento[chave].resposta} h
                  </dd>
                  <dd className="font-semibold tabular-nums">
                    {projeto.metasDeAtendimento[chave].entrega} h
                  </dd>
                </Fragment>
              ))}
            </dl>
          )}
        </section>

        <section aria-labelledby="proxima-sugestao" className={cartao}>
          <h2 id="proxima-sugestao" className={tituloDeSecao}>
            Próxima Sprint sugerida
          </h2>
          <p className="mt-1 text-sm text-apoio">
            Prévia das datas que serão preenchidas ao abrir Nova Sprint.
          </p>
          <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-linha pt-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-apoio">Sprint</dt>
              <dd className="mt-0.5 font-semibold">{sugestao.nome}</dd>
            </div>
            <div>
              <dt className="text-apoio">Período sugerido</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">
                {dia(sugestao.inicio)} a {dia(sugestao.fim)}
              </dd>
            </div>
            <div>
              <dt className="text-apoio">Duração</dt>
              <dd className="mt-0.5 font-medium">{semanasTexto}</dd>
            </div>
            <div>
              <dt className="text-apoio">Dia de início configurado</dt>
              <dd className="mt-0.5 font-medium">{nomeDoDiaDaSemana(sugestao.diaDeInicio)}</dd>
            </div>
          </dl>
        </section>

        {podeEditar && (
          <section aria-labelledby="integracao-git" className={cartao}>
            <h2 id="integracao-git" className={tituloDeSecao}>
              Integração com Git
            </h2>
            <p className="mt-1 text-sm text-apoio">
              Uma pull request (GitHub) ou merge request (GitLab) que cita um Item, como I-42, no título
              ou na descrição move o Item da Sprint ativa: aberta vai para Em revisão, mergeada vai para
              Concluído.
            </p>
            {segredo ? (
              <>
                <dl className="mt-4 flex flex-col gap-3 text-sm">
                  <div>
                    <dt className="text-apoio">Endereço do webhook</dt>
                    <dd className="mt-0.5 font-mono break-all">{enderecoDoWebhook}</dd>
                  </div>
                  <div>
                    <dt className="text-apoio">
                      Segredo (no GitHub, em Secret, com conteúdo application/json; no GitLab, em
                      Secret token)
                    </dt>
                    <dd className="mt-0.5">
                      <details>
                        <summary className="cursor-pointer">Mostrar segredo</summary>
                        <code className="mt-1 block font-mono break-all">{segredo}</code>
                      </details>
                    </dd>
                  </div>
                </dl>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Formulario
                    acao={acaoGerarSegredoDoWebhook}
                    enviar="Gerar novo segredo"
                    classeDoBotao={botaoSecundario}
                    confirmar="O segredo atual deixa de valer na hora. Gerar outro?"
                  >
                    <input type="hidden" name="projetoId" value={projeto.id} />
                  </Formulario>
                  <Formulario
                    acao={acaoDesligarIntegracaoGit}
                    enviar="Desligar integração"
                    classeDoBotao={botaoSecundario}
                    confirmar="O provedor de Git passa a receber erro ao chamar o webhook. Desligar?"
                  >
                    <input type="hidden" name="projetoId" value={projeto.id} />
                  </Formulario>
                </div>
              </>
            ) : (
              <div className="mt-4">
                <Formulario acao={acaoGerarSegredoDoWebhook} enviar="Ligar integração">
                  <input type="hidden" name="projetoId" value={projeto.id} />
                </Formulario>
              </div>
            )}
          </section>
        )}
        {podeEditar && (
          <section aria-labelledby="automacoes" className={cartao}>
            <h2 id="automacoes" className={tituloDeSecao}>
              Automações
            </h2>
            <p className="mt-1 text-sm text-apoio">
              Regras prontas que o Intervo aplica sozinho neste Projeto, verificadas de hora em hora.
            </p>
            <ul className="mt-4 flex flex-col divide-y divide-linha">
              {automacoes.map((regra) => (
                <li key={regra.chave} className="py-3">
                  <Formulario acao={acaoConfigurarAutomacao} enviar="Salvar" classeDoBotao={botaoSecundario} limparAoConcluir={false}>
                    <input type="hidden" name="projetoId" value={projeto.id} />
                    <input type="hidden" name="regra" value={regra.chave} />
                    <label className="flex items-center gap-2 text-sm font-semibold">
                      <input type="checkbox" name="ligada" defaultChecked={regra.ligada} />
                      {regra.nome}
                    </label>
                    <p className="text-sm text-apoio">{regra.descricao}</p>
                    {Object.entries(regra.parametros).map(([nome, parametro]) => (
                      <Campo
                        key={nome}
                        nome={`parametro:${nome}`}
                        id={`${regra.chave}-${nome}`}
                        titulo={parametro.nome}
                        type="number"
                        min={parametro.minimo}
                        max={parametro.maximo}
                        required
                        defaultValue={regra.valores[nome]}
                      />
                    ))}
                  </Formulario>
                </li>
              ))}
            </ul>
          </section>
        )}

        {podeEditar && (
          <section aria-labelledby="webhooks-de-saida" className={`lg:col-span-2 ${cartao}`}>
            <h2 id="webhooks-de-saida" className={tituloDeSecao}>
              Webhooks de saída
            </h2>
            <p className="mt-1 text-sm text-apoio">
              Avisa outro sistema, com um POST em JSON, quando um Chamado é aberto ou muda de status. O
              cabeçalho X-Intervo-Assinatura traz o HMAC-SHA256 do corpo com o segredo. Entregas que
              falham são tentadas de novo por cerca de 21 horas.
            </p>
            {webhooksDeSaida.length > 0 && (
              <ul className="mt-4 flex flex-col divide-y divide-linha text-sm">
                {webhooksDeSaida.map((webhook) => (
                  <li key={webhook.id} className="flex flex-col gap-2 py-3">
                    <div className="font-mono break-all">{webhook.url}</div>
                    <div className="text-apoio">
                      {webhook.eventos.map((evento) => nomeDoEvento[evento as EventoDeWebhook]).join(", ")}
                    </div>
                    <details>
                      <summary className="cursor-pointer">Mostrar segredo</summary>
                      <code className="mt-1 block font-mono break-all">{webhook.segredo}</code>
                    </details>
                    {webhook.entregas.length === 0 ? (
                      <p className="text-apoio">Nenhuma entrega ainda.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table
                          aria-label={`Últimas entregas para ${webhook.url}`}
                          className="w-full text-left text-xs tabular-nums [&_td]:py-1 [&_td]:pr-3 [&_td]:align-top [&_th]:py-1 [&_th]:pr-3 [&_th]:font-semibold"
                        >
                          <thead>
                            <tr>
                              <th>Quando</th>
                              <th>Evento</th>
                              <th>Chamado</th>
                              <th>Situação</th>
                              <th>Tentativas</th>
                              <th>HTTP</th>
                              <th>Último erro</th>
                              <th>
                                <span className="sr-only">Ações</span>
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {webhook.entregas.map((entrega) => (
                              <tr key={entrega.id}>
                                <td className="whitespace-nowrap">{dataEHora(entrega.criadaEm)}</td>
                                <td className="whitespace-nowrap">{nomeDoEvento[entrega.evento as EventoDeWebhook]}</td>
                                <td>
                                  <Link href={`${base}/chamados/${entrega.chamadoId}`} className="underline">
                                    #{entrega.numero}
                                  </Link>
                                </td>
                                <td className={entrega.situacao === "falhou" ? "font-semibold text-erro" : undefined}>
                                  {nomeDaSituacao[entrega.situacao]}
                                </td>
                                <td>{entrega.tentativas}</td>
                                <td>{entrega.ultimoCodigo ?? "–"}</td>
                                <td className="max-w-64 break-words text-apoio">{entrega.ultimoErro ?? ""}</td>
                                <td>
                                  {entrega.situacao === "falhou" && (
                                    <Formulario
                                      acao={acaoReenviarEntrega}
                                      enviar="Reenviar"
                                      classeDoBotao={botaoSecundario}
                                    >
                                      <input type="hidden" name="entregaId" value={entrega.id} />
                                    </Formulario>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-3">
                      <Formulario
                        acao={acaoGerarSegredoDoWebhookDeSaida}
                        enviar="Gerar novo segredo"
                        classeDoBotao={botaoSecundario}
                        confirmar="O segredo atual deixa de valer na hora. Gerar outro?"
                      >
                        <input type="hidden" name="webhookId" value={webhook.id} />
                      </Formulario>
                      <Formulario
                        acao={acaoApagarWebhookDeSaida}
                        enviar="Apagar"
                        classeDoBotao={botaoSecundario}
                        confirmar="As entregas pendentes e o histórico deste webhook somem junto. Apagar?"
                      >
                        <input type="hidden" name="webhookId" value={webhook.id} />
                      </Formulario>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 max-w-[32rem]">
              <Formulario acao={acaoCriarWebhookDeSaida} enviar="Cadastrar webhook">
                <input type="hidden" name="projetoId" value={projeto.id} />
                <Campo nome="url" titulo="URL" type="url" required placeholder="https://" />
                <fieldset className="flex flex-col gap-1.5">
                  <legend className={rotulo}>Eventos</legend>
                  {EVENTOS_DE_WEBHOOK.map((evento) => (
                    <label key={evento} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="eventos" value={evento} defaultChecked />
                      {nomeDoEvento[evento]}
                    </label>
                  ))}
                </fieldset>
              </Formulario>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
