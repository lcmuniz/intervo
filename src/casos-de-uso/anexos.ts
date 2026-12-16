import { and, desc, eq, inArray, isNull, notInArray, or, sql } from "drizzle-orm";
import { anexos, chamados, comentarios, usuarios } from "@/db/esquema";
import { ehDoTime, type Usuario } from "./acesso";
import { ehImagem, IMAGENS, PDF, resumo } from "./anexos-armazenados";
import { exigirAcessoAoChamado, padraoDeBusca, TAMANHO_MAXIMO_DA_BUSCA } from "./chamados";
import { AcessoNegado, type Contexto, ehId } from "./contexto";
import { exigirAcessoAoProjeto } from "./projetos";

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

export const ARQUIVOS_POR_PAGINA = 30;

/**
 * Os anexos de todos os Chamados do Projeto, do mais novo ao mais antigo. Como em `obterAnexo`,
 * o de Comentário interno só aparece para o Time. `tipo` fora de imagem, pdf e outros não filtra.
 */
export async function listarArquivosDoProjeto(
  ctx: Contexto,
  ator: Usuario,
  projetoId: string,
  { busca = "", tipo = "", pagina = 1 }: { busca?: string; tipo?: string; pagina?: number } = {},
) {
  await exigirAcessoAoProjeto(ctx, ator, projetoId);
  // NFC: o macOS manda nomes de arquivo com o acento separado da letra
  const termo = busca.trim().slice(0, TAMANHO_MAXIMO_DA_BUSCA).normalize("NFC");
  const linhas = await ctx.db
    .select({
      anexo: anexos,
      autor: usuarios.nome,
      interno: comentarios.interno,
      chamado: { id: chamados.id, numero: chamados.numero, titulo: chamados.titulo },
    })
    .from(anexos)
    .innerJoin(chamados, eq(chamados.id, anexos.chamadoId))
    .innerJoin(usuarios, eq(usuarios.id, anexos.autorId))
    .leftJoin(comentarios, eq(comentarios.id, anexos.comentarioId))
    .where(
      and(
        eq(chamados.projetoId, projetoId),
        // sem comentário: anexo da abertura do Chamado
        ehDoTime(ator.papel) ? undefined : or(isNull(anexos.comentarioId), eq(comentarios.interno, false)),
        termo
          ? sql`unaccent(normalize(${anexos.nomeOriginal}, NFC)) ILIKE unaccent(${padraoDeBusca(termo)})`
          : undefined,
        tipo === "imagem" ? inArray(anexos.tipo, IMAGENS) : undefined,
        tipo === "pdf" ? eq(anexos.tipo, PDF) : undefined,
        tipo === "outros" ? notInArray(anexos.tipo, [...IMAGENS, PDF]) : undefined,
      ),
    )
    .orderBy(desc(anexos.sequencia))
    .offset((pagina - 1) * ARQUIVOS_POR_PAGINA)
    // um a mais, só para saber se há outra página
    .limit(ARQUIVOS_POR_PAGINA + 1);

  return {
    arquivos: linhas.slice(0, ARQUIVOS_POR_PAGINA).map(({ anexo, autor, interno, chamado }) => ({
      ...resumo(anexo),
      autor,
      enviadoEm: anexo.criadoEm,
      interno: interno ?? false,
      chamado,
    })),
    temMais: linhas.length > ARQUIVOS_POR_PAGINA,
  };
}
