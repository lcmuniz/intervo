import type { Metadata } from "next";
import Link from "next/link";
import { ehDoTime } from "@/casos-de-uso/acesso";
import {
  type EventoDaLinhaDoTempo,
  listarChamados,
  TAMANHO_MAXIMO_DO_TITULO,
} from "@/casos-de-uso/chamados";
import { listarComentarios, TAMANHO_MAXIMO_DO_COMENTARIO } from "@/casos-de-uso/comentarios";
import { TAMANHO_MAXIMO_DO_MOTIVO } from "@/casos-de-uso/triagem";
import { dataEHora, dia, nomeDaUrgencia, nomeDoStatus, nomeDoTipo } from "@/componentes/chamados";
import { botaoPrimario, botaoSecundario, campo, cartao, rotulo } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { CampoDeAnexos, ListaDeAnexos } from "@/componentes/anexos";
import { Campo } from "@/componentes/campo";
import { nomeDoStatusDoItem, nomeDoTipoDeItem } from "@/componentes/itens";
import { tipoDeItem } from "@/db/esquema";
import { contexto } from "@/servidor/contexto";
import {
  acaoAceitarChamado,
  acaoComentar,
  acaoReabrirChamado,
  acaoRecusarChamado,
} from "../acoes";
import { carregarChamado, type ParametrosDoChamado } from "./carregar";

export const metadata: Metadata = { title: "Chamado" };

function descricaoDoEvento(evento: EventoDaLinhaDoTempo) {
  // eventos antigos de vínculo podem não ter o título gravado
  const item = evento.item ? `: ${evento.item}` : "";
  if (evento.tipo === "item_vinculado") return `Item vinculado${item}`;
  if (evento.tipo === "item_desvinculado") return `Item desvinculado${item}`;
  if (!evento.statusNovo) return "";
  return evento.statusAnterior
    ? `De ${nomeDoStatus[evento.statusAnterior]} para ${nomeDoStatus[evento.statusNovo]}`
    : "Chamado aberto";
}

export default async function PaginaDoChamado(props: ParametrosDoChamado) {
  const { usuario, projeto, chamado } = await carregarChamado(props);
  const base = `/projetos/${projeto.id}`;
  const comentarios = await listarComentarios(contexto(), usuario, chamado.id);
  const outrosChamados = chamado.podeTriar
    ? (await listarChamados(contexto(), usuario, projeto.id)).filter((c) => c.id !== chamado.id)
    : [];

  return (
    <div className="flex flex-col gap-6">
      <article className={cartao}>
        <p className="text-sm">
          <Link href={base} className="underline">
            Chamados
          </Link>
        </p>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-xl font-semibold">{chamado.titulo}</h1>
          {chamado.podeEditar && (
            <Link href={`${base}/chamados/${chamado.id}/editar`} className={botaoSecundario}>
              Editar
            </Link>
          )}
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
          {[
            ["Status", nomeDoStatus[chamado.status]],
            ["Previsão", chamado.previsao ? dia(chamado.previsao) : "Sem previsão"],
            ["Tipo", nomeDoTipo[chamado.tipo]],
            ["Urgência", nomeDaUrgencia[chamado.urgencia]],
            ["Solicitante", chamado.solicitante.nome],
            ["Aberto em", dataEHora(chamado.abertoEm)],
          ].map(([termo, valor]) => (
            <div key={termo}>
              <dt className="text-neutral-600">{termo}</dt>
              <dd className="font-medium">{valor}</dd>
            </div>
          ))}
        </dl>

        {chamado.recusa && (
          <section
            aria-labelledby="recusa"
            className="mt-6 rounded-md border border-red-200 bg-red-50 p-4"
          >
            <h2 id="recusa" className="text-sm font-semibold text-red-900">
              Motivo da Recusa
            </h2>
            <p className="mt-1 whitespace-pre-wrap">{chamado.recusa.motivo}</p>
            {chamado.recusa.duplicadoDe && (
              <p className="mt-2 text-sm">
                Duplicado de{" "}
                <Link
                  href={`${base}/chamados/${chamado.recusa.duplicadoDe.id}`}
                  className="font-medium underline"
                >
                  {chamado.recusa.duplicadoDe.titulo}
                </Link>
              </p>
            )}
          </section>
        )}

        <h2 className="mt-6 text-sm font-medium text-neutral-600">Descrição</h2>
        <p className="mt-1 whitespace-pre-wrap">{chamado.descricao}</p>
        {chamado.anexos.length > 0 && (
          <>
            <h2 className="mt-6 text-sm font-medium text-neutral-600">Anexos</h2>
            <ListaDeAnexos anexos={chamado.anexos} />
          </>
        )}
      </article>

      {chamado.podeTriar && (
        <section aria-labelledby="triagem" className={cartao}>
          <h2 id="triagem" className="text-lg font-semibold">
            Triagem
          </h2>
          <p className="mt-1 text-sm text-neutral-600">
            Para pedir mais informações ao Solicitante, deixe o Chamado Aberto.
          </p>
          <div className="mt-4 grid gap-6 sm:grid-cols-2">
            <div>
              <h3 className="font-medium">Aceitar</h3>
              <p className="mt-1 mb-3 text-sm text-neutral-600">
                O Chamado passa a Em análise e pode receber Itens.
              </p>
              <Formulario
                acao={acaoAceitarChamado}
                enviar="Aceitar Chamado"
                className="flex flex-col items-start gap-2"
              >
                <input type="hidden" name="chamadoId" value={chamado.id} />
              </Formulario>
            </div>
            <div>
              <h3 className="mb-3 font-medium">Recusar</h3>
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
                  <p id="dica-do-motivo" className="text-sm text-neutral-600">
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
                          {outro.titulo}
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
          <h2 id="reabertura" className="text-lg font-semibold">
            Reabertura
          </h2>
          {chamado.status === "recusado" ? (
            <>
              <p className="mt-1 mb-4 text-sm text-neutral-600">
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
              <p className="mt-1 text-sm text-neutral-600">
                O status do Chamado decorre dos Itens. Para reabri-lo, diga qual trabalho falta:
                reabra um Item Concluído ou crie um Item novo.
              </p>
              <div className="mt-4 grid gap-6 sm:grid-cols-2">
                <div>
                  <h3 className="mb-3 font-medium">Reabrir um Item</h3>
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
                  <h3 className="mb-3 font-medium">Criar um Item novo</h3>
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
                          <label key={valor} className="flex items-center gap-2">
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

      <section aria-labelledby="itens" className={cartao}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="itens" className="text-lg font-semibold">
            Itens
          </h2>
          {chamado.podeReceberItens && (
            <Link href={`${base}/itens/novo?chamado=${chamado.id}`} className={botaoSecundario}>
              Criar Item
            </Link>
          )}
        </div>
        {chamado.itens.length === 0 ? (
          <p className="mt-2 text-neutral-600">
            Nenhum Item ainda. O Time cria os Itens depois de aceitar o Chamado.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-neutral-200">
            {chamado.itens.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                {ehDoTime(usuario.papel) ? (
                  <Link href={`${base}/itens/${item.id}`} className="underline">
                    {item.titulo}
                  </Link>
                ) : (
                  <span>{item.titulo}</span>
                )}
                <span className="text-sm text-neutral-600">
                  {item.cancelado
                    ? "Cancelado"
                    : `${nomeDoStatusDoItem[item.status]} · ${item.sprint ?? "Ainda sem Sprint"}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="comentarios" className={cartao}>
        <h2 id="comentarios" className="text-lg font-semibold">
          Comentários
        </h2>
        {comentarios.length === 0 ? (
          <p className="mt-2 text-neutral-600">Nenhum comentário ainda.</p>
        ) : (
          <ol className="mt-3 flex flex-col gap-3">
            {comentarios.map((comentario) => (
              <li
                key={comentario.id}
                className={`rounded-md border p-3 ${
                  comentario.interno
                    ? "border-amber-300 bg-amber-50"
                    : "border-neutral-200 bg-neutral-50"
                }`}
              >
                <p className="text-sm">
                  <span className="font-medium">{comentario.autor}</span>
                  {comentario.doTime && <span className="text-neutral-600"> (Time)</span>}{" "}
                  <span className="text-neutral-600">em {dataEHora(comentario.criadoEm)}</span>
                  {comentario.interno && (
                    <span className="ml-2 rounded bg-amber-200 px-1.5 py-0.5 text-xs font-medium text-amber-950">
                      Interno: só o Time vê
                    </span>
                  )}
                </p>
                <p className="mt-1 whitespace-pre-wrap">{comentario.texto}</p>
                <ListaDeAnexos anexos={comentario.anexos} />
              </li>
            ))}
          </ol>
        )}

        <div className="mt-5 border-t border-neutral-200 pt-4">
          <Formulario acao={acaoComentar} enviar="Comentar" classeDoBotao={`${botaoPrimario} self-start`}>
            <input type="hidden" name="chamadoId" value={chamado.id} />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="texto" className={rotulo}>
                Novo comentário
              </label>
              <textarea
                id="texto"
                name="texto"
                rows={3}
                required
                maxLength={TAMANHO_MAXIMO_DO_COMENTARIO}
                className={campo}
              />
            </div>
            <CampoDeAnexos id="anexos-do-comentario" limites={contexto().limitesDeAnexo} />
            {ehDoTime(usuario.papel) && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="interno" value="sim" />
                Comentário interno (só o Time vê)
              </label>
            )}
          </Formulario>
        </div>
      </section>

      <section aria-labelledby="linha-do-tempo" className={cartao}>
        <h2 id="linha-do-tempo" className="text-lg font-semibold">
          Linha do tempo
        </h2>
        {chamado.linhaDoTempo.length === 0 ? (
          <p className="mt-2 text-neutral-600">Sem registros.</p>
        ) : (
          <ol className="mt-3 flex flex-col gap-3 border-l border-neutral-300 pl-4">
            {chamado.linhaDoTempo.map((evento, indice) => (
              <li key={indice} className="text-sm">
                <p>
                  <span className="font-medium">{descricaoDoEvento(evento)}</span>{" "}
                  <span className="text-neutral-600">
                    por {evento.autor} em {dataEHora(evento.em)}
                  </span>
                </p>
                {evento.detalhe && (
                  <p className="mt-0.5 whitespace-pre-wrap text-neutral-700">{evento.detalhe}</p>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
