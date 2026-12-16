import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Conexao } from "@/db";
import { chamados, itens, sprints, statusDoItem, type StatusDoItem, usuarios } from "@/db/esquema";
import { ehGestor, type Usuario } from "./acesso";
import { bloqueadoresPendentes } from "./bloqueios";
import { type Contexto, ErroDeNegocio } from "./contexto";
import type { StatusDoChamado } from "./derivacao";
import {
  exigirAcessoAoItem,
  exigirTimeEmProjetoAtivo,
  exigirTimeNoProjeto,
  ITEM_CANCELADO,
  listarResponsaveisPossiveis,
} from "./itens";
import { carregarStatus, comRecalculo, travarSprints } from "./status-do-chamado";

/** A Sprint ativa do Projeto, se houver. */
async function sprintAtiva(conexao: Conexao, projetoId: string) {
  const [sprint] = await conexao
    .select({ id: sprints.id, nome: sprints.nome, inicio: sprints.inicio, fim: sprints.fim })
    .from(sprints)
    .where(and(eq(sprints.projetoId, projetoId), eq(sprints.situacao, "ativa")));
  return sprint ?? null;
}

/**
 * Itens da Sprint ativa do Projeto, agrupados por Status do item. Sem Sprint
 * ativa, `sprint` é nulo e as colunas vêm vazias. O filtro por responsável que
 * não corresponde a ninguém do Time é ignorado.
 */
export async function obterQuadro(
  ctx: Contexto,
  ator: Usuario,
  projetoId: string,
  filtro: { responsavelId?: string } = {},
) {
  await exigirTimeNoProjeto(ctx, ator, projetoId);
  const responsaveis = await listarResponsaveisPossiveis(ctx, ator, projetoId);
  const responsavelId = responsaveis.find((pessoa) => pessoa.id === filtro.responsavelId)?.id;
  const sprint = await sprintAtiva(ctx.db, projetoId);

  const linhas = sprint
    ? await ctx.db
        .select({
          id: itens.id,
          numero: itens.numero,
          titulo: itens.titulo,
          tipo: itens.tipo,
          status: itens.status,
          pontos: itens.pontos,
          responsavel: usuarios.nome,
          chamadoId: chamados.id,
          chamadoNumero: chamados.numero,
          chamadoTitulo: chamados.titulo,
        })
        .from(itens)
        .leftJoin(usuarios, eq(usuarios.id, itens.responsavelId))
        .leftJoin(chamados, eq(chamados.id, itens.chamadoId))
        .where(
          and(
            eq(itens.sprintId, sprint.id),
            isNull(itens.canceladoEm),
            responsavelId ? eq(itens.responsavelId, responsavelId) : undefined,
          ),
        )
        .orderBy(asc(itens.ordem), asc(itens.criadoEm))
    : [];

  const bloqueados = await bloqueadoresPendentes(
    ctx.db,
    linhas.map((linha) => linha.id),
  );
  const statusDosChamados = await carregarStatus(ctx.db, [
    ...new Set(linhas.flatMap((linha) => linha.chamadoId ?? [])),
  ]);
  const colunas = Object.fromEntries(
    statusDoItem.enumValues.map((status) => [
      status,
      linhas
        .filter((linha) => linha.status === status)
        .map((linha) => ({
          id: linha.id,
          numero: linha.numero,
          titulo: linha.titulo,
          tipo: linha.tipo,
          pontos: linha.pontos,
          responsavel: linha.responsavel,
          bloqueadoPor: bloqueados.get(linha.id) ?? [],
          chamado:
            linha.chamadoId && linha.chamadoTitulo && linha.chamadoNumero !== null
              ? {
                  id: linha.chamadoId,
                  numero: linha.chamadoNumero,
                  titulo: linha.chamadoTitulo,
                  status: statusDosChamados.get(linha.chamadoId)!.status,
                }
              : null,
        })),
    ]),
  ) as Record<StatusDoItem, ItemDoQuadro[]>;

  return { sprint, colunas, responsaveis, responsavelId: responsavelId ?? null };
}

export type ItemDoQuadro = {
  id: string;
  numero: number;
  titulo: string;
  tipo: (typeof itens.tipo.enumValues)[number];
  pontos: number | null;
  responsavel: string | null;
  /** Números dos Itens que ainda o bloqueiam. */
  bloqueadoPor: number[];
  chamado: { id: string; numero: number; titulo: string; status: StatusDoChamado } | null;
};

/**
 * Se a pessoa pode tirar de Concluído um Item de Chamado neste status. Em homologação, puxar o Item
 * interrompe a conferência do negócio: só o gestor. Depois do aceite, só a Reabertura.
 */
export const podeRetomarItem = (ator: Pick<Usuario, "papel">, doChamado: StatusDoChamado) =>
  doChamado !== "concluido" && (doChamado !== "em_homologacao" || ehGestor(ator.papel));

/**
 * Move o Item para qualquer coluna do Quadro, salvo o já entregue ao negócio (ver podeRetomarItem). O status do Chamado de origem é recalculado junto (ADR 0001).
 * Item bloqueado também se move; a resposta traz os bloqueadores pendentes para quem quiser avisar.
 */
export async function mudarStatusDoItem(
  ctx: Contexto,
  ator: Usuario,
  itemId: string,
  status: StatusDoItem,
) {
  const item = await exigirAcessoAoItem(ctx, ator, itemId);
  await exigirTimeEmProjetoAtivo(ctx, ator, item.projetoId);
  if (!statusDoItem.enumValues.includes(status)) throw new ErroDeNegocio("Status inválido.");
  await aplicarStatusDoItem(ctx, ator, item, status);
  return { bloqueadoPor: (await bloqueadoresPendentes(ctx.db, [itemId])).get(itemId) ?? [] };
}

/**
 * Move o Item da Sprint ativa para o status, recalculando o Chamado. Não confere quem pede: isso
 * é de quem chama (o Quadro ou a integração com Git).
 */
export async function aplicarStatusDoItem(
  ctx: Contexto,
  ator: Usuario,
  item: { id: string; projetoId: string; chamadoId: string | null; canceladoEm: Date | null },
  status: StatusDoItem,
  /** Só muda se o Item ainda estiver num destes status, conferido no próprio UPDATE. */
  vindoDe?: StatusDoItem[],
  /** Texto que acompanha o evento de status do Chamado na Linha do tempo. */
  detalhe?: string,
) {
  const itemId = item.id;
  if (item.canceladoEm) throw new ErroDeNegocio(ITEM_CANCELADO);

  const idsDosChamados = async (tx: Conexao) => {
    // a Sprint ativa fica travada contra o encerramento enquanto o status muda
    await travarSprints(tx, [(await sprintAtiva(tx, item.projetoId))?.id], "share");
    return [item.chamadoId];
  };
  await comRecalculo(ctx, ator, idsDosChamados, async (tx) => {
    if (item.chamadoId && status !== "concluido") {
      // com o Chamado travado: a entrega ou o aceite podem ter chegado depois da leitura da página
      const doChamado = (await carregarStatus(tx, [item.chamadoId])).get(item.chamadoId);
      if (doChamado?.status === "concluido") {
        throw new ErroDeNegocio("O negócio já aceitou a entrega deste Item. Para retomá-lo, reabra o Chamado.");
      }
      if (doChamado && !podeRetomarItem(ator, doChamado.status)) {
        throw new ErroDeNegocio(
          "O negócio está conferindo a entrega deste Item. Para retomá-lo, peça ao Gerente ou ao Administrador.",
        );
      }
    }
    // as condições vão no UPDATE: o Item pode sair da Sprint ou ser cancelado entre a leitura e a gravação
    const ativa = await sprintAtiva(tx, item.projetoId);
    const mudados = ativa
      ? await tx
          .update(itens)
          .set({
            status,
            // mover um Item já Concluído para Concluído não muda a data da conclusão
            concluidoEm: status === "concluido" ? sql`coalesce(${itens.concluidoEm}, ${ctx.agora()})` : null,
          })
          .where(
            and(
              eq(itens.id, itemId),
              eq(itens.sprintId, ativa.id),
              isNull(itens.canceladoEm),
              vindoDe && inArray(itens.status, vindoDe),
            ),
          )
          .returning({ id: itens.id })
      : [];
    if (!mudados.length) {
      throw new ErroDeNegocio(
        vindoDe ? "O Item não está mais num status que permita a mudança." : "Só Itens da Sprint ativa mudam de status.",
      );
    }
  }, detalhe);
}
