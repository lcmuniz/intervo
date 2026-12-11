import { and, asc, eq } from "drizzle-orm";
import { comentarios, usuarios } from "@/db/esquema";
import type { Usuario } from "./acesso";
import { exigirAcessoAoChamado } from "./chamados";
import { AcessoNegado, type Contexto, ErroDeNegocio } from "./contexto";

export const TAMANHO_MAXIMO_DO_COMENTARIO = 10_000;

/** Comentário interno é conversa do Time: o Usuário de negócio não o cria nem o lê. */
const ehDoTime = (usuario: Usuario) => usuario.papel !== "negocio";

/** Público por padrão; `interno` precisa ser pedido explicitamente, e só pelo Time. */
export async function comentar(
  ctx: Contexto,
  ator: Usuario,
  chamadoId: string,
  dados: { texto: string; interno?: boolean },
) {
  await exigirAcessoAoChamado(ctx, ator, chamadoId);
  const interno = dados.interno === true;
  if (interno && !ehDoTime(ator)) throw new AcessoNegado();
  const texto = dados.texto.trim();
  if (!texto) throw new ErroDeNegocio("Escreva o comentário.");
  if (texto.length > TAMANHO_MAXIMO_DO_COMENTARIO) {
    throw new ErroDeNegocio(
      `O comentário pode ter no máximo ${TAMANHO_MAXIMO_DO_COMENTARIO} caracteres.`,
    );
  }
  await ctx.db.insert(comentarios).values({
    chamadoId,
    autorId: ator.id,
    texto,
    interno,
    criadoEm: ctx.agora(),
  });
}

/**
 * Comentários do Chamado, do mais antigo ao mais novo. Para o Usuário de negócio
 * os internos são filtrados na consulta: nem o texto nem a existência deles sai daqui.
 */
export async function listarComentarios(ctx: Contexto, ator: Usuario, chamadoId: string) {
  await exigirAcessoAoChamado(ctx, ator, chamadoId);
  const linhas = await ctx.db
    .select({
      id: comentarios.id,
      texto: comentarios.texto,
      autor: usuarios.nome,
      papelDoAutor: usuarios.papel,
      interno: comentarios.interno,
      criadoEm: comentarios.criadoEm,
    })
    .from(comentarios)
    .innerJoin(usuarios, eq(usuarios.id, comentarios.autorId))
    .where(
      and(
        eq(comentarios.chamadoId, chamadoId),
        ehDoTime(ator) ? undefined : eq(comentarios.interno, false),
      ),
    )
    .orderBy(asc(comentarios.sequencia));
  return linhas.map(({ papelDoAutor, ...comentario }) => ({
    ...comentario,
    doTime: papelDoAutor !== "negocio",
  }));
}
