import { eq } from "drizzle-orm";
import { anexos, comentarios } from "@/db/esquema";
import { ehDoTime, type Usuario } from "./acesso";
import { ehImagem } from "./anexos-armazenados";
import { exigirAcessoAoChamado } from "./chamados";
import { AcessoNegado, type Contexto, ehId } from "./contexto";

export type { ArquivoRecebido } from "./anexos-armazenados";

/**
 * O arquivo, para quem pode ver o Chamado dele. O anexo de um Comentário interno
 * só é entregue ao Time. Sem acesso e inexistente respondem igual: AcessoNegado.
 */
export async function obterAnexo(ctx: Contexto, ator: Usuario, anexoId: string) {
  if (!ehId(anexoId)) throw new AcessoNegado();
  const [anexo] = await ctx.db
    .select({
      chamadoId: anexos.chamadoId,
      nome: anexos.nomeOriginal,
      tipo: anexos.tipo,
      tamanho: anexos.tamanho,
      chave: anexos.chave,
      // nulo quando o anexo é da abertura do Chamado
      interno: comentarios.interno,
    })
    .from(anexos)
    .leftJoin(comentarios, eq(comentarios.id, anexos.comentarioId))
    .where(eq(anexos.id, anexoId));
  if (!anexo) throw new AcessoNegado();
  await exigirAcessoAoChamado(ctx, ator, anexo.chamadoId);
  if (anexo.interno && !ehDoTime(ator.papel)) throw new AcessoNegado();

  return {
    nome: anexo.nome,
    tipo: anexo.tipo,
    tamanho: anexo.tamanho,
    ehImagem: ehImagem(anexo.tipo),
    dados: await ctx.armazenamento.ler(anexo.chave),
  };
}
