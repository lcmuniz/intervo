import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LIMITES_DO_SOLICITANTE_EXTERNO } from "@/casos-de-uso/anexos-armazenados";
import { EM_REPLANEJAMENTO, obterAcompanhamento } from "@/casos-de-uso/chamado-externo";
import { CampoDeAnexos, ListaDeAnexos } from "@/componentes/anexos";
import { TAMANHO_MAXIMO_DO_COMENTARIO } from "@/casos-de-uso/comentarios";
import { TextoComMencoes } from "@/componentes/texto-com-mencoes";
import { NaoEncontrado } from "@/casos-de-uso/contexto";
import type { StatusDoChamado } from "@/casos-de-uso/derivacao";
import { dataEHora, nomeDoTipo } from "@/componentes/chamados";
import { botaoPrimario, campo, cartao, rotulo, tituloDePagina, tituloDeSecao } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { AjudaDaTela } from "@/componentes/ajuda-da-tela";
import { Logo } from "@/componentes/logo";
import { SeloDeStatus } from "@/componentes/status";
import { contexto } from "@/servidor/contexto";
import { acaoResponder } from "./acoes";

// o link é a credencial do Solicitante: não vai para buscadores nem para outros sites
export const metadata: Metadata = {
  title: "Acompanhar Chamado",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const explicacao: Record<StatusDoChamado, string> = {
  recebido: "Seu pedido chegou e está com a área responsável, que vai encaminhá-lo à equipe.",
  aberto: "Seu pedido foi encaminhado e aguarda a análise da equipe.",
  em_analise: "A equipe está analisando o seu pedido.",
  planejado: "O trabalho do seu pedido já está planejado.",
  em_desenvolvimento: "A equipe está trabalhando no seu pedido.",
  em_homologacao: "O trabalho foi feito e está sendo conferido.",
  concluido: "Seu pedido foi atendido.",
  recusado: "Seu pedido não será atendido.",
  cancelado: "Seu pedido foi cancelado.",
};

export default async function PaginaDeAcompanhamento({
  params,
  searchParams,
}: {
  params: Promise<{ codigo: string }>;
  searchParams: Promise<{ novo?: string }>;
}) {
  const { codigo } = await params;
  const { novo } = await searchParams;
  const chamado = await obterAcompanhamento(contexto(), codigo).catch((erro) => {
    if (erro instanceof NaoEncontrado) notFound();
    throw erro;
  });
  const baseDosAnexos = `/acompanhar/${codigo}/anexos`;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p translate="no" className="flex items-center gap-3 text-2xl font-bold tracking-tight text-teal-escuro">
          <Logo className="size-10" />
          Intervo
        </p>
        <AjudaDaTela
          papel="externo"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-teal-escuro hover:underline"
        />
      </div>

      {novo && (
        <p role="status" className="rounded-lg bg-sucesso-fundo px-4 py-3 text-sucesso">
          Chamado enviado. Enviamos este link para o seu e-mail: guarde-o para acompanhar o pedido e
          responder à equipe.
        </p>
      )}

      <article className={cartao}>
        <p className="text-sm text-apoio">{chamado.projeto}</p>
        <h1 className={`mt-1 ${tituloDePagina}`}>
          <span className="mr-2 font-mono text-apoio tabular-nums">#{chamado.numero}</span>
          {chamado.titulo}
        </h1>
        <p className="mt-3 flex flex-wrap items-center gap-3">
          <span className="sr-only">Status: </span>
          <SeloDeStatus status={chamado.status} />
          <span className="text-sm text-apoio">{explicacao[chamado.status]}</span>
        </p>
        {chamado.previsao && (
          <p className="mt-3 text-sm">
            <span className="font-medium">Previsão:</span> {chamado.previsao}.{" "}
            <span className="text-apoio">
              {chamado.previsao === EM_REPLANEJAMENTO
                ? "A equipe está reorganizando o trabalho; uma nova data aparece aqui em breve."
                : "É uma estimativa, já contando a conferência da entrega, e pode mudar."}
            </span>
          </p>
        )}
        {chamado.motivo && (
          <section aria-labelledby="motivo" className="mt-5 rounded-lg border border-linha bg-suave p-4">
            <h2 id="motivo" className="text-sm font-semibold">
              Motivo
            </h2>
            <p className="mt-1 whitespace-pre-wrap">{chamado.motivo}</p>
          </section>
        )}
        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-linha pt-5 text-sm sm:grid-cols-3">
          {[
            ["Solicitante", chamado.solicitante],
            ["Tipo", nomeDoTipo[chamado.tipo]],
            ["Aberto em", dataEHora(chamado.abertoEm)],
          ].map(([termo, valor]) => (
            <div key={termo}>
              <dt className="text-apoio">{termo}</dt>
              <dd className="font-medium tabular-nums">{valor}</dd>
            </div>
          ))}
        </dl>
        <h2 className="mt-6 text-sm font-semibold">Descrição</h2>
        <p className="mt-1 max-w-prose break-words whitespace-pre-wrap">{chamado.descricao}</p>
        {chamado.anexos.length > 0 && (
          <>
            <h2 className="mt-6 text-sm font-semibold">Anexos</h2>
            <ListaDeAnexos anexos={chamado.anexos} base={baseDosAnexos} />
          </>
        )}
      </article>

      <section aria-labelledby="conversa" className={cartao}>
        <h2 id="conversa" className={tituloDeSecao}>
          Mensagens
        </h2>
        {chamado.comentarios.length === 0 ? (
          <p className="mt-2 text-apoio">
            Nenhuma mensagem ainda. Quando a equipe tiver uma pergunta, ela aparece aqui e você recebe
            um e-mail.
          </p>
        ) : (
          <ol className="mt-3 flex flex-col gap-3">
            {chamado.comentarios.map((comentario) => (
              <li
                key={comentario.id}
                id={`comentario-${comentario.id}`}
                // o e-mail aponta para a mensagem: ela fica em destaque ao abrir o link
                className={`scroll-mt-6 rounded-lg border p-3 target:ring-2 target:ring-acao ${
                  comentario.doSolicitante ? "border-linha bg-fundo" : "border-teal/40 bg-andamento-fundo"
                }`}
              >
                <p className="text-sm">
                  <span className="font-medium">{comentario.doSolicitante ? "Você" : comentario.autor}</span>{" "}
                  <span className="text-apoio tabular-nums">em {dataEHora(comentario.criadoEm)}</span>
                  {comentario.editadoEm && <span className="text-apoio"> (editado)</span>}
                </p>
                <p className="mt-1 max-w-prose break-words whitespace-pre-wrap">
                  <TextoComMencoes texto={comentario.texto} />
                </p>
                <ListaDeAnexos anexos={comentario.anexos} base={baseDosAnexos} />
              </li>
            ))}
          </ol>
        )}

        {chamado.podeResponder ? (
          <div className="mt-5 border-t border-linha pt-4">
            <Formulario acao={acaoResponder} enviar="Enviar mensagem" classeDoBotao={`${botaoPrimario} self-start`}>
              <input type="hidden" name="codigo" value={codigo} />
              <div className="flex flex-col gap-1.5">
                <label htmlFor="texto" className={rotulo}>
                  Responder ou acrescentar informações
                </label>
                <textarea
                  id="texto"
                  name="texto"
                  rows={4}
                  required
                  maxLength={TAMANHO_MAXIMO_DO_COMENTARIO}
                  className={campo}
                />
              </div>
              <CampoDeAnexos
                id="anexos-da-resposta"
                limites={LIMITES_DO_SOLICITANTE_EXTERNO}
                titulo="Imagens ou PDF (opcional)"
                tipos="Capturas de tela ou fotos (PNG, JPG, GIF ou WebP) e documentos PDF."
              />
            </Formulario>
          </div>
        ) : (
          <p className="mt-5 border-t border-linha pt-4 text-sm text-apoio">
            Este Chamado foi encerrado e não recebe mais mensagens.
          </p>
        )}
      </section>
    </main>
  );
}
