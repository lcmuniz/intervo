import { and, eq } from "drizzle-orm";
import { chamados, usuarios, vinculos } from "@/db/esquema";
import type { Contexto, Mensagem } from "./contexto";
import { nomeDoStatus, type StatusDoChamado } from "./derivacao";

/**
 * Envia um e-mail ao Solicitante do Chamado, se ele estiver ativo e ainda
 * vinculado ao Projeto: quem perdeu o acesso ao Chamado não recebe mais notícias dele. Chame depois
 * de a operação estar gravada: uma falha de envio é registrada no log do
 * servidor e não desfaz nem interrompe o que a originou.
 */
async function avisarSolicitante(
  ctx: Contexto,
  chamadoId: string,
  montar: (dados: { solicitante: string; titulo: string; link: string }) => Omit<Mensagem, "para">,
  /** Não avisa quando o Solicitante é quem fez a ação. */
  autorId?: string,
) {
  try {
    const [chamado] = await ctx.db
      .select({
        titulo: chamados.titulo,
        projetoId: chamados.projetoId,
        solicitanteId: usuarios.id,
        solicitante: usuarios.nome,
        email: usuarios.email,
        ativo: usuarios.ativo,
      })
      .from(chamados)
      .innerJoin(usuarios, eq(usuarios.id, chamados.solicitanteId))
      .innerJoin(
        vinculos,
        and(eq(vinculos.usuarioId, usuarios.id), eq(vinculos.projetoId, chamados.projetoId)),
      )
      .where(eq(chamados.id, chamadoId));
    if (!chamado?.ativo || chamado.solicitanteId === autorId) return;

    await ctx.correio.enviar({
      para: chamado.email,
      ...montar({
        solicitante: chamado.solicitante,
        titulo: chamado.titulo,
        link: `${ctx.urlBase}/projetos/${chamado.projetoId}/chamados/${chamadoId}`,
      }),
    });
  } catch (erro) {
    console.error(`Falha ao notificar o Solicitante do Chamado ${chamadoId}`, erro);
  }
}

export type MudancaDeStatus = {
  chamadoId: string;
  statusAnterior: StatusDoChamado;
  statusNovo: StatusDoChamado;
  /** Motivo da Recusa, ou "Reabertura". */
  detalhe?: string;
};

export function notificarMudancaDeStatus(ctx: Contexto, mudanca: MudancaDeStatus) {
  const complemento =
    mudanca.statusNovo === "recusado" && mudanca.detalhe
      ? `\n\nMotivo: ${mudanca.detalhe}`
      : mudanca.detalhe
        ? ` (${mudanca.detalhe})`
        : "";
  return avisarSolicitante(ctx, mudanca.chamadoId, ({ solicitante, titulo, link }) => ({
    assunto: `Chamado “${titulo}”: ${nomeDoStatus[mudanca.statusNovo]}`,
    texto: `Olá, ${solicitante}.\n\nO Chamado “${titulo}” passou de ${nomeDoStatus[mudanca.statusAnterior]} para ${nomeDoStatus[mudanca.statusNovo]}${complemento}${complemento.startsWith("\n") ? "" : "."}\n\nPara acompanhar, acesse:\n${link}`,
  }));
}

/** Só para Comentário público: quem chama garante que o interno nunca passa por aqui. */
export function notificarComentarioPublico(
  ctx: Contexto,
  comentario: { chamadoId: string; autorId: string; autor: string; texto: string },
) {
  return avisarSolicitante(
    ctx,
    comentario.chamadoId,
    ({ solicitante, titulo, link }) => ({
      assunto: `Novo comentário no Chamado “${titulo}”`,
      texto: `Olá, ${solicitante}.\n\n${comentario.autor} comentou no Chamado “${titulo}”:\n\n${comentario.texto}\n\nPara responder, acesse:\n${link}`,
    }),
    comentario.autorId,
  );
}
