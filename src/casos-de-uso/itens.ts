import { and, asc, desc, eq, exists, gt, isNull, lt, max, min, or } from "drizzle-orm";
import {
  chamados,
  itens,
  tipoDeItem,
  type TipoDeItem,
  usuarios,
  vinculos,
} from "@/db/esquema";
import { ehDoTime, exigirAdministrador, type Usuario } from "./acesso";
import {
  registrarVinculoComItem,
  TAMANHO_MAXIMO_DA_DESCRICAO,
  TAMANHO_MAXIMO_DO_TITULO,
} from "./chamados";
import { AcessoNegado, type Contexto, ehId, ErroDeNegocio, NaoEncontrado } from "./contexto";
import { exigirAcessoAoProjeto } from "./projetos";

export const PONTOS_MAXIMOS = 999;

/** O que o Time preenche em um Item. Na edição, o que não vier fica vazio: não há "manter como está". */
export type DadosDoItem = {
  titulo: string;
  descricao: string;
  tipo: TipoDeItem;
  responsavelId?: string | null;
  pontos?: number | null;
  chamadoId?: string | null;
};

/** Itens e Backlog são do Time: o Usuário de negócio só vê os Itens dos Chamados, e pelo Chamado. */
async function exigirTimeNoProjeto(ctx: Contexto, ator: Usuario, projetoId: string) {
  if (!ehDoTime(ator.papel)) throw new AcessoNegado();
  return exigirAcessoAoProjeto(ctx, ator, projetoId);
}

async function exigirAcessoAoItem(ctx: Contexto, ator: Usuario, itemId: string) {
  if (!ehDoTime(ator.papel) || !ehId(itemId)) throw new AcessoNegado();
  const [item] = await ctx.db.select().from(itens).where(eq(itens.id, itemId));
  if (!item) throw new AcessoNegado();
  await exigirAcessoAoProjeto(ctx, ator, item.projetoId);
  return item;
}

const consultaDeResponsaveis = (ctx: Contexto, projetoId: string) =>
  ctx.db
    .select({ id: usuarios.id, nome: usuarios.nome })
    .from(usuarios)
    .where(
      and(
        eq(usuarios.ativo, true),
        or(
          eq(usuarios.papel, "administrador"),
          and(
            eq(usuarios.papel, "desenvolvedor"),
            exists(
              ctx.db
                .select()
                .from(vinculos)
                .where(and(eq(vinculos.usuarioId, usuarios.id), eq(vinculos.projetoId, projetoId))),
            ),
          ),
        ),
      ),
    )
    .orderBy(asc(usuarios.nome));

/** Quem pode ser responsável por um Item do Projeto: Administradores e Desenvolvedores vinculados. */
export async function listarResponsaveisPossiveis(ctx: Contexto, ator: Usuario, projetoId: string) {
  await exigirTimeNoProjeto(ctx, ator, projetoId);
  return consultaDeResponsaveis(ctx, projetoId);
}

/** Valida e limpa os dados do Item. `chamadoAtualId` é o vínculo que o Item já tem, que não precisa ser revalidado. */
async function validar(
  ctx: Contexto,
  projetoId: string,
  dados: DadosDoItem,
  chamadoAtualId: string | null = null,
) {
  const titulo = dados.titulo.trim();
  const descricao = dados.descricao.trim();
  if (!titulo) throw new ErroDeNegocio("Informe o título.");
  if (titulo.length > TAMANHO_MAXIMO_DO_TITULO) {
    throw new ErroDeNegocio(
      `O título pode ter no máximo ${TAMANHO_MAXIMO_DO_TITULO} caracteres.`,
    );
  }
  if (descricao.length > TAMANHO_MAXIMO_DA_DESCRICAO) {
    throw new ErroDeNegocio(
      `A descrição pode ter no máximo ${TAMANHO_MAXIMO_DA_DESCRICAO} caracteres.`,
    );
  }
  if (!tipoDeItem.enumValues.includes(dados.tipo)) {
    throw new ErroDeNegocio("Escolha o tipo do Item.");
  }

  const pontos = dados.pontos ?? null;
  if (pontos !== null && !(Number.isInteger(pontos) && pontos >= 0 && pontos <= PONTOS_MAXIMOS)) {
    throw new ErroDeNegocio(
      `Os pontos devem ser um número inteiro de 0 a ${PONTOS_MAXIMOS}.`,
    );
  }

  const responsavelId = dados.responsavelId || null;
  if (responsavelId) {
    const possiveis = ehId(responsavelId) ? await consultaDeResponsaveis(ctx, projetoId) : [];
    if (!possiveis.some((pessoa) => pessoa.id === responsavelId)) {
      throw new ErroDeNegocio("O responsável precisa ser do Time deste Projeto.");
    }
  }

  const chamadoId = dados.chamadoId || null;
  if (chamadoId && chamadoId !== chamadoAtualId) {
    const [chamado] = ehId(chamadoId)
      ? await ctx.db
          .select({ situacao: chamados.situacao })
          .from(chamados)
          .where(and(eq(chamados.id, chamadoId), eq(chamados.projetoId, projetoId)))
      : [];
    if (!chamado) throw new NaoEncontrado("Chamado");
    if (chamado.situacao !== "em_analise") {
      throw new ErroDeNegocio("Só um Chamado Em análise pode receber Itens.");
    }
  }

  return { titulo, descricao, tipo: dados.tipo, pontos, responsavelId, chamadoId };
}

/** O Item nasce A fazer, no fim do Backlog do Projeto. */
export async function criarItem(
  ctx: Contexto,
  ator: Usuario,
  dados: DadosDoItem & { projetoId: string },
) {
  await exigirTimeNoProjeto(ctx, ator, dados.projetoId);
  const valores = await validar(ctx, dados.projetoId, dados);

  return ctx.db.transaction(async (tx) => {
    const [{ ultima }] = await tx
      .select({ ultima: max(itens.ordem) })
      .from(itens)
      .where(eq(itens.projetoId, dados.projetoId));
    const [item] = await tx
      .insert(itens)
      .values({
        ...valores,
        projetoId: dados.projetoId,
        ordem: (ultima ?? 0) + 1,
        criadoEm: ctx.agora(),
      })
      .returning({ id: itens.id });
    if (valores.chamadoId) {
      await registrarVinculoComItem(tx, ctx, ator, {
        chamadoId: valores.chamadoId,
        itemId: item.id,
        tipo: "item_vinculado",
      });
    }
    return item;
  });
}

/** Trocar o Chamado do Item registra a saída de um e a entrada no outro, na Linha do tempo de cada um. */
export async function editarItem(ctx: Contexto, ator: Usuario, itemId: string, dados: DadosDoItem) {
  const item = await exigirAcessoAoItem(ctx, ator, itemId);
  if (item.canceladoEm) throw new ErroDeNegocio("Este Item foi cancelado.");
  const valores = await validar(ctx, item.projetoId, dados, item.chamadoId);

  await ctx.db.transaction(async (tx) => {
    await tx.update(itens).set(valores).where(eq(itens.id, itemId));
    if (valores.chamadoId === item.chamadoId) return;
    if (item.chamadoId) {
      await registrarVinculoComItem(tx, ctx, ator, {
        chamadoId: item.chamadoId,
        itemId,
        tipo: "item_desvinculado",
      });
    }
    if (valores.chamadoId) {
      await registrarVinculoComItem(tx, ctx, ator, {
        chamadoId: valores.chamadoId,
        itemId,
        tipo: "item_vinculado",
      });
    }
  });
}

/** O Item sai do Backlog e não muda mais. Nada é apagado: o Chamado continua a mostrá-lo como cancelado. */
export async function cancelarItem(ctx: Contexto, ator: Usuario, itemId: string) {
  await exigirAcessoAoItem(ctx, ator, itemId);
  const cancelados = await ctx.db
    .update(itens)
    .set({ canceladoEm: ctx.agora() })
    .where(and(eq(itens.id, itemId), isNull(itens.canceladoEm)))
    .returning({ id: itens.id });
  if (!cancelados.length) throw new ErroDeNegocio("Este Item foi cancelado.");
}

export async function obterItem(ctx: Contexto, ator: Usuario, itemId: string) {
  const item = await exigirAcessoAoItem(ctx, ator, itemId);
  const [chamado] = item.chamadoId
    ? await ctx.db
        .select({ id: chamados.id, titulo: chamados.titulo, urgencia: chamados.urgencia })
        .from(chamados)
        .where(eq(chamados.id, item.chamadoId))
    : [];
  const [responsavel] = item.responsavelId
    ? await ctx.db
        .select({ id: usuarios.id, nome: usuarios.nome })
        .from(usuarios)
        .where(eq(usuarios.id, item.responsavelId))
    : [];
  return {
    id: item.id,
    projetoId: item.projetoId,
    titulo: item.titulo,
    descricao: item.descricao,
    tipo: item.tipo,
    status: item.status,
    pontos: item.pontos,
    chamado: chamado ?? null,
    responsavel: responsavel ?? null,
    cancelado: item.canceladoEm !== null,
  };
}

const noBacklogDo = (projetoId: string) =>
  and(eq(itens.projetoId, projetoId), isNull(itens.canceladoEm));

/** Itens do Projeto que aguardam trabalho, na Ordem definida pelo Administrador. */
export async function listarBacklog(ctx: Contexto, ator: Usuario, projetoId: string) {
  await exigirTimeNoProjeto(ctx, ator, projetoId);
  const linhas = await ctx.db
    .select({
      id: itens.id,
      titulo: itens.titulo,
      tipo: itens.tipo,
      status: itens.status,
      pontos: itens.pontos,
      responsavel: usuarios.nome,
      chamadoId: chamados.id,
      chamadoTitulo: chamados.titulo,
      chamadoUrgencia: chamados.urgencia,
    })
    .from(itens)
    .leftJoin(usuarios, eq(usuarios.id, itens.responsavelId))
    .leftJoin(chamados, eq(chamados.id, itens.chamadoId))
    .where(noBacklogDo(projetoId))
    .orderBy(asc(itens.ordem), asc(itens.criadoEm));
  return linhas.map(({ chamadoId, chamadoTitulo, chamadoUrgencia, ...item }) => ({
    ...item,
    chamado:
      chamadoId && chamadoTitulo && chamadoUrgencia
        ? { id: chamadoId, titulo: chamadoTitulo, urgencia: chamadoUrgencia }
        : null,
  }));
}

export type Movimento = "cima" | "baixo" | "topo";

/** A Ordem do Backlog é do Administrador. Nas pontas, mover para fora não faz nada. */
export async function moverItemNoBacklog(
  ctx: Contexto,
  ator: Usuario,
  itemId: string,
  movimento: Movimento,
) {
  exigirAdministrador(ator);
  const item = await exigirAcessoAoItem(ctx, ator, itemId);
  if (item.canceladoEm) throw new ErroDeNegocio("Este Item foi cancelado.");
  const backlog = noBacklogDo(item.projetoId);

  await ctx.db.transaction(async (tx) => {
    if (movimento === "topo") {
      const [{ primeira }] = await tx.select({ primeira: min(itens.ordem) }).from(itens).where(backlog);
      if (primeira !== null && primeira < item.ordem) {
        await tx.update(itens).set({ ordem: primeira - 1 }).where(eq(itens.id, itemId));
      }
      return;
    }
    // troca de posição com o vizinho imediato
    const [vizinho] = await tx
      .select({ id: itens.id, ordem: itens.ordem })
      .from(itens)
      .where(
        and(backlog, movimento === "cima" ? lt(itens.ordem, item.ordem) : gt(itens.ordem, item.ordem)),
      )
      .orderBy(movimento === "cima" ? desc(itens.ordem) : asc(itens.ordem))
      .limit(1);
    if (!vizinho) return;
    await tx.update(itens).set({ ordem: vizinho.ordem }).where(eq(itens.id, itemId));
    await tx.update(itens).set({ ordem: item.ordem }).where(eq(itens.id, vizinho.id));
  });
}
