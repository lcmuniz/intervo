import { eq } from "drizzle-orm";
import { chamados } from "@/db/esquema";
import type { Usuario } from "./acesso";
import { exigirAcessoAoChamado, podeCancelar } from "./chamados";
import { AcessoNegado, type Contexto, ErroDeNegocio } from "./contexto";
import { carregarStatus, comRecalculo } from "./status-do-chamado";
import { TAMANHO_MAXIMO_DO_MOTIVO } from "./triagem";

/**
 * Cancelamento: qualquer Usuário de negócio vinculado ao Projeto desiste do Chamado,
 * em qualquer status menos Concluído. O motivo é obrigatório e vai para a Linha do tempo,
 * com quem cancelou. Os Itens vinculados não mudam: o Time decide o que fazer com eles.
 */
export async function cancelarChamado(
  ctx: Contexto,
  ator: Usuario,
  chamadoId: string,
  dados: { motivo: string },
) {
  const chamado = await exigirAcessoAoChamado(ctx, ator, chamadoId);
  if (ator.papel !== "negocio") throw new AcessoNegado();
  if (chamado.projetoArquivado) throw new ErroDeNegocio("Este Projeto está arquivado.");
  const motivo = dados.motivo.trim();
  if (!motivo) throw new ErroDeNegocio("Informe o motivo do Cancelamento.");
  if (motivo.length > TAMANHO_MAXIMO_DO_MOTIVO) {
    throw new ErroDeNegocio(`O motivo pode ter no máximo ${TAMANHO_MAXIMO_DO_MOTIVO} caracteres.`);
  }

  await comRecalculo(
    ctx,
    ator,
    [chamadoId],
    async (tx) => {
      // conferido com o Chamado travado: o status pode ter mudado desde a leitura da página
      const status = (await carregarStatus(tx, [chamadoId])).get(chamadoId)!.status;
      if (!podeCancelar(ator, chamado, status)) {
        throw new ErroDeNegocio(
          status === "cancelado"
            ? "Este Chamado já foi cancelado."
            : "Um Chamado Concluído não pode ser cancelado.",
        );
      }
      await tx
        .update(chamados)
        .set({
          situacao: "cancelado",
          canceladoEm: ctx.agora(),
          canceladoPorId: ator.id,
          motivoDoCancelamento: motivo,
          // deixam de valer: o Chamado não está mais Recusado
          motivoDaRecusa: null,
          duplicadoDeId: null,
        })
        .where(eq(chamados.id, chamadoId));
    },
    motivo,
  );
}
