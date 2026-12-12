import { and, eq, inArray, isNull, ne } from "drizzle-orm";
import { anexos, chamados, eventosDoChamado, itens } from "@/db/esquema";
import { exigirGestor, type Usuario } from "./acesso";
import { exigirAcessoAoChamado, STATUS_MESCLAVEIS } from "./chamados";
import { type Contexto, ehId, ErroDeNegocio, NaoEncontrado } from "./contexto";
import { registrarVinculoComItem } from "./linha-do-tempo";
import { carregarStatus, comRecalculo } from "./status-do-chamado";

/**
 * Mesclagem: o duplicado é recusado apontando para o original, e os Itens não concluídos e
 * os anexos da abertura vão para o original. Comentários (e anexos de comentários) ficam no
 * duplicado, que segue acessível. O Solicitante do duplicado passa a ser avisado das
 * mudanças de status do original. Só Administrador e Gerente.
 */
export async function mesclarChamado(ctx: Contexto, ator: Usuario, duplicadoId: string, originalId: string) {
  exigirGestor(ator);
  const duplicado = await exigirAcessoAoChamado(ctx, ator, duplicadoId);
  if (duplicado.projetoArquivado) throw new ErroDeNegocio("Este Projeto está arquivado.");
  if (duplicadoId === originalId) throw new ErroDeNegocio("Um Chamado não pode ser mesclado nele mesmo.");
  const [original] = ehId(originalId)
    ? await ctx.db
        .select({ id: chamados.id, numero: chamados.numero, titulo: chamados.titulo, projetoId: chamados.projetoId })
        .from(chamados)
        .where(eq(chamados.id, originalId))
    : [];
  if (!original || original.projetoId !== duplicado.projetoId) throw new NaoEncontrado("Chamado original");

  const motivo = `Duplicado do Chamado #${original.numero}, em que foi mesclado.`;
  await comRecalculo(
    ctx,
    ator,
    [duplicadoId, originalId],
    async (tx) => {
      // conferido com os dois Chamados travados
      const status = await carregarStatus(tx, [duplicadoId, originalId]);
      const doDuplicado = status.get(duplicadoId)!.status;
      const doOriginal = status.get(originalId)!.status;
      if (!STATUS_MESCLAVEIS.includes(doDuplicado)) {
        throw new ErroDeNegocio("Só um Chamado Aberto ou em andamento pode ser mesclado em outro.");
      }
      if (doOriginal === "recusado" || doOriginal === "cancelado" || doOriginal === "recebido") {
        throw new ErroDeNegocio("O Chamado original precisa estar Aberto ou em andamento.");
      }

      const aMover = await tx
        .select({ id: itens.id, titulo: itens.titulo })
        .from(itens)
        .where(and(eq(itens.chamadoId, duplicadoId), ne(itens.status, "concluido"), isNull(itens.canceladoEm)));
      if (aMover.length && doOriginal === "aberto") {
        throw new ErroDeNegocio("Aceite o Chamado original na Triagem antes: ele vai receber Itens.");
      }
      if (aMover.length && doOriginal === "concluido") {
        throw new ErroDeNegocio("O Chamado original está Concluído. Para receber Itens, ele precisa ser reaberto.");
      }

      await tx
        .update(chamados)
        .set({ situacao: "recusado", motivoDaRecusa: motivo, duplicadoDeId: originalId, mescladoEm: ctx.agora() })
        .where(eq(chamados.id, duplicadoId));
      if (aMover.length) {
        await tx
          .update(itens)
          .set({ chamadoId: originalId })
          .where(inArray(itens.id, aMover.map((item) => item.id)));
        for (const item of aMover) {
          for (const [chamadoId, tipo] of [
            [duplicadoId, "item_desvinculado"],
            [originalId, "item_vinculado"],
          ] as const) {
            await registrarVinculoComItem(tx, ctx, ator, { chamadoId, itemId: item.id, tipo, tituloDoItem: item.titulo });
          }
        }
      }
      await tx
        .update(anexos)
        .set({ chamadoId: originalId })
        .where(and(eq(anexos.chamadoId, duplicadoId), isNull(anexos.comentarioId)));
      await tx.insert(eventosDoChamado).values({
        chamadoId: originalId,
        tipo: "mesclado",
        detalhe: `#${duplicado.numero} ${duplicado.titulo}`,
        autorId: ator.id,
        em: ctx.agora(),
      });
    },
    (chamadoId) => (chamadoId === duplicadoId ? motivo : `Recebeu o Chamado #${duplicado.numero}, mesclado nele`),
  );
}
