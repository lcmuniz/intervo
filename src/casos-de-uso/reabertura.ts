import { and, eq, isNull } from "drizzle-orm";
import { chamados, itens, sprints } from "@/db/esquema";
import { exigirGestor, type Usuario } from "./acesso";
import { exigirAcessoAoChamado } from "./chamados";
import { type Contexto, ehId, ErroDeNegocio } from "./contexto";
import { type DadosDoItem, inserirItem, validarItem } from "./itens";
import { carregarStatus, comRecalculo } from "./status-do-chamado";

/**
 * Reabertura, do Administrador ou do Gerente do Projeto. Um Chamado Recusado volta a Em análise. Um
 * Chamado Concluído só sai de Concluído se houver trabalho a fazer, porque o
 * status dele decorre dos Itens (ADR 0001): por isso exige um Item novo ou a
 * volta de um Item Concluído a A fazer, na mesma operação.
 */
export async function reabrirChamado(
  ctx: Contexto,
  ator: Usuario,
  chamadoId: string,
  trabalho: { itemId?: string; novoItem?: Omit<DadosDoItem, "chamadoId"> } = {},
) {
  exigirGestor(ator);
  const chamado = await exigirAcessoAoChamado(ctx, ator, chamadoId);
  if (chamado.projetoArquivado) throw new ErroDeNegocio("Este Projeto está arquivado.");
  // validado antes de abrir a transação; o vínculo com o Chamado é acrescentado depois, à parte da regra de Concluído
  const novoItem =
    trabalho.novoItem && (await validarItem(ctx, chamado.projetoId, { ...trabalho.novoItem, chamadoId: null }));

  await comRecalculo(
    ctx,
    ator,
    [chamadoId],
    async (tx) => {
      // conferido com o Chamado travado: o status pode ter mudado desde a leitura da página
      const status = (await carregarStatus(tx, [chamadoId])).get(chamadoId)?.status;

      if (status === "recusado") {
        await tx
          .update(chamados)
          .set({ situacao: "em_analise", motivoDaRecusa: null, duplicadoDeId: null })
          .where(eq(chamados.id, chamadoId));
        return;
      }
      if (status !== "concluido") {
        throw new ErroDeNegocio("Só um Chamado Concluído ou Recusado pode ser reaberto.");
      }

      if (novoItem) {
        await inserirItem(tx, ctx, ator, chamado.projetoId, { ...novoItem, chamadoId });
        return;
      }
      if (trabalho.itemId === undefined) {
        throw new ErroDeNegocio(
          "Para reabrir um Chamado Concluído, crie um Item ou reabra um existente.",
        );
      }
      const [item] = ehId(trabalho.itemId)
        ? await tx
            .select({ id: itens.id, sprintEncerrada: eq(sprints.situacao, "encerrada") })
            .from(itens)
            .leftJoin(sprints, eq(sprints.id, itens.sprintId))
            .where(
              and(
                eq(itens.id, trabalho.itemId),
                eq(itens.chamadoId, chamadoId),
                eq(itens.status, "concluido"),
                isNull(itens.canceladoEm),
              ),
            )
        : [];
      if (!item) {
        throw new ErroDeNegocio("O Item a reabrir precisa ser um Item Concluído deste Chamado.");
      }
      // uma Sprint encerrada não guarda trabalho pendente: o Item volta ao Backlog
      await tx
        .update(itens)
        .set({ status: "a_fazer", concluidoEm: null, ...(item.sprintEncerrada ? { sprintId: null } : {}) })
        .where(eq(itens.id, item.id));
    },
    "Reabertura",
  );
}
