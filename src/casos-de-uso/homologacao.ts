import { eq } from "drizzle-orm";
import { chamados } from "@/db/esquema";
import type { Usuario } from "./acesso";
import { exigirAcessoAoChamado, podeHomologar, TAMANHO_MAXIMO_DO_TITULO } from "./chamados";
import { AcessoNegado, type Contexto, ErroDeNegocio } from "./contexto";
import { inserirItem, validarItem } from "./itens";
import { carregarStatus, comRecalculo } from "./status-do-chamado";
import { TAMANHO_MAXIMO_DO_MOTIVO } from "./triagem";

const FORA_DE_HOMOLOGACAO = "Só um Chamado Em homologação pode ser aceito ou reprovado.";

/**
 * Homologação: quando o Time conclui todos os Itens, o Chamado espera o aceite
 * de qualquer Usuário de negócio vinculado ao Projeto — ou do Administrador (ADR 0003).
 */
async function chamadoParaHomologar(ctx: Contexto, ator: Usuario, chamadoId: string) {
  const chamado = await exigirAcessoAoChamado(ctx, ator, chamadoId);
  if (chamado.projetoArquivado) throw new ErroDeNegocio("Este Projeto está arquivado.");
  if (!podeHomologar(ator, chamado)) throw new AcessoNegado();
  return chamado;
}

/** O aceite encerra o Chamado: ele passa a Concluído e registra quem homologou. */
export async function aceitarHomologacao(ctx: Contexto, ator: Usuario, chamadoId: string) {
  await chamadoParaHomologar(ctx, ator, chamadoId);
  await comRecalculo(ctx, ator, [chamadoId], async (tx) => {
    // conferido com o Chamado travado: o status pode ter mudado desde a leitura da página
    if ((await carregarStatus(tx, [chamadoId])).get(chamadoId)?.status !== "em_homologacao") {
      throw new ErroDeNegocio(FORA_DE_HOMOLOGACAO);
    }
    await tx
      .update(chamados)
      .set({ homologadoEm: ctx.agora(), homologadoPorId: ator.id })
      .where(eq(chamados.id, chamadoId));
  });
}

/**
 * A reprovação devolve o Chamado ao Time: o motivo vira um Defeito no Backlog,
 * ligado ao Chamado. Os Itens já concluídos e a Sprint deles não mudam.
 */
export async function reprovarHomologacao(
  ctx: Contexto,
  ator: Usuario,
  chamadoId: string,
  dados: { motivo: string },
) {
  const chamado = await chamadoParaHomologar(ctx, ator, chamadoId);
  const motivo = dados.motivo.trim();
  if (!motivo) throw new ErroDeNegocio("Diga o que não ficou como esperado.");
  if (motivo.length > TAMANHO_MAXIMO_DO_MOTIVO) {
    throw new ErroDeNegocio(`O motivo pode ter no máximo ${TAMANHO_MAXIMO_DO_MOTIVO} caracteres.`);
  }
  // o vínculo com o Chamado é acrescentado depois, à parte da regra que só aceita Itens em Chamado Em análise
  const defeito = await validarItem(ctx, chamado.projetoId, {
    titulo: `Reprovado na homologação: ${chamado.titulo}`.slice(0, TAMANHO_MAXIMO_DO_TITULO),
    descricao: motivo,
    tipo: "defeito",
    chamadoId: null,
  });

  await comRecalculo(
    ctx,
    ator,
    [chamadoId],
    async (tx) => {
      if ((await carregarStatus(tx, [chamadoId])).get(chamadoId)?.status !== "em_homologacao") {
        throw new ErroDeNegocio(FORA_DE_HOMOLOGACAO);
      }
      await inserirItem(tx, ctx, ator, chamado.projetoId, { ...defeito, chamadoId });
    },
    `Reprovado na homologação: ${motivo}`,
  );
}
