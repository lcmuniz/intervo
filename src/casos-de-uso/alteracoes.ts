import { asc, eq, type SQL } from "drizzle-orm";
import type { Conexao } from "@/db";
import { alteracoes, usuarios } from "@/db/esquema";
import { ehDoTime, type Usuario } from "./acesso";
import { exigirAcessoAoChamado } from "./chamados";
import { AcessoNegado, type Contexto } from "./contexto";
import { exigirAcessoAoItem } from "./itens";

export type CampoAlterado =
  | "titulo"
  | "descricao"
  | "tipo"
  | "urgencia"
  | "pontos"
  | "responsavel"
  | "chamado"
  | "sprint"
  | "epico"
  | "comentario";

/** Valores de cada campo, já como texto legível; nulo é "vazio". */
export type Valores = Partial<Record<CampoAlterado, string | null>>;

type Alvo = { chamadoId: string; comentarioId?: string } | { itemId: string; comentarioId?: string };

/**
 * Grava uma linha por campo que mudou entre `antes` e `depois`; campos iguais não geram nada.
 * Chame na mesma transação da edição.
 */
export async function registrarAlteracoes(
  conexao: Conexao,
  ctx: Contexto,
  autor: Usuario,
  alvo: Alvo,
  antes: Valores,
  depois: Valores,
) {
  const campos = (Object.keys(depois) as CampoAlterado[]).filter(
    (campo) => (antes[campo] ?? null) !== (depois[campo] ?? null),
  );
  if (!campos.length) return;
  const em = ctx.agora();
  await conexao.insert(alteracoes).values(
    campos.map((campo) => ({
      ...alvo,
      campo,
      valorAnterior: antes[campo] ?? null,
      valorNovo: depois[campo] ?? null,
      autorId: autor.id,
      em,
    })),
  );
}

async function ler(ctx: Contexto, filtro: SQL) {
  const linhas = await ctx.db
    .select({
      campo: alteracoes.campo,
      valorAnterior: alteracoes.valorAnterior,
      valorNovo: alteracoes.valorNovo,
      comentarioId: alteracoes.comentarioId,
      autor: usuarios.nome,
      em: alteracoes.em,
    })
    .from(alteracoes)
    .innerJoin(usuarios, eq(usuarios.id, alteracoes.autorId))
    .where(filtro)
    .orderBy(asc(alteracoes.sequencia));
  return linhas as (Omit<(typeof linhas)[number], "campo"> & {
    campo: CampoAlterado;
  })[];
}

/** Alterações do Chamado e de seus comentários, da mais antiga à mais nova. Só o Time vê. */
export async function listarAlteracoesDoChamado(
  ctx: Contexto,
  ator: Usuario,
  chamadoId: string,
) {
  if (!ehDoTime(ator.papel)) throw new AcessoNegado();
  await exigirAcessoAoChamado(ctx, ator, chamadoId);
  return ler(ctx, eq(alteracoes.chamadoId, chamadoId));
}

/** Alterações do Item e de seus comentários, da mais antiga à mais nova. Só o Time vê. */
export async function listarAlteracoesDoItem(
  ctx: Contexto,
  ator: Usuario,
  itemId: string,
) {
  if (!ehDoTime(ator.papel)) throw new AcessoNegado();
  await exigirAcessoAoItem(ctx, ator, itemId);
  return ler(ctx, eq(alteracoes.itemId, itemId));
}
