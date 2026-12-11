import { and, asc, eq, inArray, isNotNull, isNull, ne } from "drizzle-orm";
import { chamados, itens, sprints, usuarios } from "@/db/esquema";
import type { Usuario } from "./acesso";
import { AcessoNegado, type Contexto, ehId, ErroDeNegocio, NaoEncontrado } from "./contexto";
import {
  exigirAcessoAoItem,
  exigirTimeEmProjetoAtivo,
  exigirTimeNoProjeto,
  ITEM_CANCELADO,
  recusarSeItemConcluido,
  recusarSeItemConcluidoAgora,
} from "./itens";
import { comRecalculo, travarSprints } from "./status-do-chamado";

const TAMANHO_MAXIMO_DO_NOME = 100;

/** AAAA-MM-DD que existe no calendário, em um ano plausível: 2026-02-30 e 0000-01-01 não passam. */
function ehDia(texto: string) {
  if (!/^(19|2\d)\d{2}-\d{2}-\d{2}$/.test(texto)) return false;
  const data = new Date(`${texto}T00:00:00Z`);
  // mês 13 dá data inválida; dia 30 de fevereiro "transborda" para março
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === texto;
}

async function exigirAcessoASprint(ctx: Contexto, ator: Usuario, sprintId: string) {
  if (!ehId(sprintId)) throw new AcessoNegado();
  const [sprint] = await ctx.db.select().from(sprints).where(eq(sprints.id, sprintId));
  if (!sprint) throw new AcessoNegado();
  await exigirTimeNoProjeto(ctx, ator, sprint.projetoId);
  return sprint;
}

/** A Sprint nasce planejada. Início e fim são dias de calendário, como AAAA-MM-DD. */
export async function criarSprint(
  ctx: Contexto,
  ator: Usuario,
  dados: { projetoId: string; nome: string; inicio: string; fim: string },
) {
  await exigirTimeEmProjetoAtivo(ctx, ator, dados.projetoId);
  const nome = dados.nome.trim();
  if (!nome) throw new ErroDeNegocio("Informe o nome da Sprint.");
  if (nome.length > TAMANHO_MAXIMO_DO_NOME) {
    throw new ErroDeNegocio(
      `O nome da Sprint pode ter no máximo ${TAMANHO_MAXIMO_DO_NOME} caracteres.`,
    );
  }
  if (!ehDia(dados.inicio) || !ehDia(dados.fim)) {
    throw new ErroDeNegocio("Informe datas válidas de início e fim.");
  }
  // AAAA-MM-DD compara como texto
  if (dados.fim < dados.inicio) {
    throw new ErroDeNegocio("O fim da Sprint não pode ser antes do início.");
  }

  const [sprint] = await ctx.db
    .insert(sprints)
    .values({
      projetoId: dados.projetoId,
      nome,
      inicio: dados.inicio,
      fim: dados.fim,
      criadoEm: ctx.agora(),
    })
    .returning({ id: sprints.id });
  return sprint;
}

/** Só uma Sprint ativa por Projeto: quem garante é um índice único do banco, e aqui o erro dele vira mensagem. */
export async function iniciarSprint(ctx: Contexto, ator: Usuario, sprintId: string) {
  const sprint = await exigirAcessoASprint(ctx, ator, sprintId);
  await exigirTimeEmProjetoAtivo(ctx, ator, sprint.projetoId);

  let iniciadas;
  try {
    iniciadas = await ctx.db
      .update(sprints)
      .set({ situacao: "ativa" })
      .where(and(eq(sprints.id, sprintId), eq(sprints.situacao, "planejada")))
      .returning({ id: sprints.id });
  } catch (erro) {
    // 23505: violação de unicidade, aqui a do índice sprints_uma_ativa_por_projeto
    const codigo = (erro as { cause?: { code?: string } }).cause?.code;
    if (codigo === "23505") throw new ErroDeNegocio("Já existe uma Sprint ativa neste Projeto.");
    throw erro;
  }
  if (!iniciadas.length) throw new ErroDeNegocio("Só uma Sprint planejada pode ser iniciada.");
}

/**
 * Encerra a Sprint ativa. Os Itens não concluídos voltam ao Backlog com o status
 * que tinham; os concluídos ficam na Sprint, como registro do que ela entregou.
 * Os Chamados com Itens nela são recalculados na mesma transação.
 */
export async function encerrarSprint(ctx: Contexto, ator: Usuario, sprintId: string) {
  const sprint = await exigirAcessoASprint(ctx, ator, sprintId);
  await exigirTimeEmProjetoAtivo(ctx, ator, sprint.projetoId);

  await comRecalculo(
    ctx,
    ator,
    async (tx) => {
      // com a Sprint travada, ninguém põe Item nela nem muda o status de um Item dela até o encerramento terminar
      await travarSprints(tx, [sprintId], "update");
      const afetados = await tx
        .selectDistinct({ chamadoId: itens.chamadoId })
        .from(itens)
        .where(and(eq(itens.sprintId, sprintId), isNotNull(itens.chamadoId)));
      return afetados.map((linha) => linha.chamadoId);
    },
    async (tx) => {
      // a condição vai no UPDATE: de dois encerramentos simultâneos, só um passa
      const encerradas = await tx
        .update(sprints)
        .set({ situacao: "encerrada" })
        .where(and(eq(sprints.id, sprintId), eq(sprints.situacao, "ativa")))
        .returning({ id: sprints.id });
      if (!encerradas.length) throw new ErroDeNegocio("Só a Sprint ativa pode ser encerrada.");

      // Itens cancelados ficam onde estão: não são trabalho a retomar
      await tx
        .update(itens)
        .set({ sprintId: null })
        .where(
          and(eq(itens.sprintId, sprintId), ne(itens.status, "concluido"), isNull(itens.canceladoEm)),
        );
    },
  );
}

/** Leva o Item para uma Sprint planejada ou ativa do Projeto, ou de volta ao Backlog (`sprintId` nulo). */
export async function moverItemParaSprint(
  ctx: Contexto,
  ator: Usuario,
  itemId: string,
  sprintId: string | null,
) {
  const item = await exigirAcessoAoItem(ctx, ator, itemId);
  await exigirTimeEmProjetoAtivo(ctx, ator, item.projetoId);
  if (item.canceladoEm) throw new ErroDeNegocio(ITEM_CANCELADO);
  recusarSeItemConcluido(item, "mudar de Sprint");

  if (sprintId) {
    const [sprint] = ehId(sprintId)
      ? await ctx.db
          .select({ situacao: sprints.situacao })
          .from(sprints)
          .where(and(eq(sprints.id, sprintId), eq(sprints.projetoId, item.projetoId)))
      : [];
    if (!sprint) throw new NaoEncontrado("Sprint", true);
    if (sprint.situacao === "encerrada") {
      throw new ErroDeNegocio("Uma Sprint encerrada não recebe Itens.");
    }
  }

  await comRecalculo(
    ctx,
    ator,
    async (tx) => {
      // a Sprint de origem e a de destino ficam travadas contra o encerramento
      await travarSprints(tx, [item.sprintId, sprintId], "share");
      return [item.chamadoId];
    },
    async (tx) => {
      await recusarSeItemConcluidoAgora(tx, itemId, "mudar de Sprint");
      if (sprintId) {
        // relida com a trava: pode ter sido encerrada desde a checagem acima
        const [destino] = await tx
          .select({ situacao: sprints.situacao })
          .from(sprints)
          .where(eq(sprints.id, sprintId));
        if (destino?.situacao === "encerrada") {
          throw new ErroDeNegocio("Uma Sprint encerrada não recebe Itens.");
        }
      }
      const movidos = await tx
        .update(itens)
        .set({ sprintId })
        .where(and(eq(itens.id, itemId), isNull(itens.canceladoEm)))
        .returning({ id: itens.id });
      if (!movidos.length) throw new ErroDeNegocio(ITEM_CANCELADO);
    },
  );
}

const ordemDaSituacao = { ativa: 0, planejada: 1, encerrada: 2 };

/** Sprints do Projeto com seus Itens: a ativa primeiro, depois as planejadas e as encerradas, cada grupo por data de início. */
export async function listarSprints(ctx: Contexto, ator: Usuario, projetoId: string) {
  await exigirTimeNoProjeto(ctx, ator, projetoId);
  const lista = await ctx.db
    .select({
      id: sprints.id,
      nome: sprints.nome,
      inicio: sprints.inicio,
      fim: sprints.fim,
      situacao: sprints.situacao,
    })
    .from(sprints)
    .where(eq(sprints.projetoId, projetoId))
    .orderBy(asc(sprints.inicio), asc(sprints.criadoEm));
  lista.sort((a, b) => ordemDaSituacao[a.situacao] - ordemDaSituacao[b.situacao]);

  const linhas = lista.length
    ? await ctx.db
        .select({
          id: itens.id,
          sprintId: itens.sprintId,
          titulo: itens.titulo,
          tipo: itens.tipo,
          status: itens.status,
          pontos: itens.pontos,
          responsavel: usuarios.nome,
          chamadoId: chamados.id,
          chamadoTitulo: chamados.titulo,
        })
        .from(itens)
        .leftJoin(usuarios, eq(usuarios.id, itens.responsavelId))
        .leftJoin(chamados, eq(chamados.id, itens.chamadoId))
        .where(
          and(
            inArray(
              itens.sprintId,
              lista.map((sprint) => sprint.id),
            ),
            isNull(itens.canceladoEm),
          ),
        )
        .orderBy(asc(itens.ordem), asc(itens.criadoEm))
    : [];

  return lista.map((sprint) => ({
    ...sprint,
    itens: linhas
      .filter((linha) => linha.sprintId === sprint.id)
      .map((linha) => ({
        id: linha.id,
        titulo: linha.titulo,
        tipo: linha.tipo,
        status: linha.status,
        pontos: linha.pontos,
        responsavel: linha.responsavel,
        chamado:
          linha.chamadoId && linha.chamadoTitulo
            ? { id: linha.chamadoId, titulo: linha.chamadoTitulo }
            : null,
      })),
  }));
}
