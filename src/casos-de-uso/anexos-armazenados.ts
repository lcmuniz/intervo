import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { Conexao } from "@/db";
import { anexos, anexosDoItem } from "@/db/esquema";
import type { Usuario } from "./acesso";
import { type Contexto, ErroDeNegocio, type LimitesDeAnexo } from "./contexto";

/** Um arquivo como chega do formulário. Nome e tipo são o que o navegador declarou: não são confiáveis. */
export type ArquivoRecebido = { nome: string; tipo: string; dados: Uint8Array };

export const MAXIMO_DE_ARQUIVOS = 5;
const TAMANHO_MAXIMO_DO_NOME = 200;

// Só estes são mostrados dentro da página. SVG fica de fora de propósito: pode carregar script.
export const IMAGENS = ["image/png", "image/jpeg", "image/gif", "image/webp"];
export const ehImagem = (tipo: string) => IMAGENS.includes(tipo);

export const PDF = "application/pdf";
export const ehPdf = (tipo: string) => tipo === PDF;

/** O Solicitante externo envia só imagens pequenas, como capturas de tela, e PDF, qualquer que seja a configuração do servidor. */
export const LIMITES_DO_SOLICITANTE_EXTERNO: LimitesDeAnexo = {
  tamanhoMaximoEmBytes: 1_000_000,
  tamanhoMaximoDoPdfEmBytes: 5_000_000,
  tiposAceitos: [...IMAGENS, PDF],
};

/** 1500 vira "1,5 KB". Unidades decimais, como os sistemas mostram ao usuário. */
export function tamanhoLegivel(bytes: number) {
  const formatar = (valor: number) => valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  if (bytes < 1000) return `${bytes} bytes`;
  if (bytes < 1_000_000) return `${formatar(bytes / 1000)} KB`;
  return `${formatar(bytes / 1_000_000)} MB`;
}

/** Só o último trecho do caminho, sem caracteres de controle. É o nome mostrado e sugerido no download, nunca o do arquivo gravado. */
function limparNome(nome: string) {
  const semCaminho = nome.split(/[/\\]/).at(-1) ?? "";
  const limpo = semCaminho.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return limpo.slice(0, TAMANHO_MAXIMO_DO_NOME) || "arquivo";
}

/**
 * Confere quantidade, tipo e tamanho contra os limites da configuração. Chame
 * antes de criar o Chamado ou o comentário: se um arquivo não serve, nada é criado.
 */
export function validarAnexos(
  ctx: Contexto,
  arquivos: ArquivoRecebido[] = [],
  limites: LimitesDeAnexo = ctx.limitesDeAnexo,
) {
  if (arquivos.length > MAXIMO_DE_ARQUIVOS) {
    throw new ErroDeNegocio(`Envie no máximo ${MAXIMO_DE_ARQUIVOS} arquivos por vez.`);
  }
  const { tamanhoMaximoEmBytes, tamanhoMaximoDoPdfEmBytes = tamanhoMaximoEmBytes, tiposAceitos } = limites;
  return arquivos.map((arquivo) => {
    const nome = limparNome(arquivo.nome);
    if (!tiposAceitos.includes(arquivo.tipo)) {
      throw new ErroDeNegocio(`O tipo do arquivo “${nome}” não é aceito.`);
    }
    if (arquivo.dados.byteLength === 0) throw new ErroDeNegocio(`O arquivo “${nome}” está vazio.`);
    const maximo = ehPdf(arquivo.tipo) ? tamanhoMaximoDoPdfEmBytes : tamanhoMaximoEmBytes;
    if (arquivo.dados.byteLength > maximo) {
      throw new ErroDeNegocio(
        `O arquivo “${nome}” passa do tamanho máximo de ${tamanhoLegivel(maximo)}.`,
      );
    }
    return { nome, tipo: arquivo.tipo, dados: arquivo.dados };
  });
}

/**
 * Grava os bytes no armazenamento, com nome gerado aqui, e registra os anexos.
 * Chame dentro da transação que cria o Chamado ou o comentário: se ela for
 * desfeita, os registros somem (o arquivo órfão no armazenamento é inofensivo).
 */
export async function guardarAnexos(
  tx: Conexao,
  ctx: Contexto,
  autor: Pick<Usuario, "id">,
  destino: { chamadoId: string; comentarioId?: string },
  validados: ReturnType<typeof validarAnexos>,
) {
  for (const arquivo of validados) {
    const chave = randomUUID();
    await ctx.armazenamento.gravar(chave, arquivo.dados);
    await tx.insert(anexos).values({
      ...destino,
      autorId: autor.id,
      nomeOriginal: arquivo.nome,
      tipo: arquivo.tipo,
      tamanho: arquivo.dados.byteLength,
      chave,
      criadoEm: ctx.agora(),
    });
  }
}

export const resumo = (anexo: { id: string; nomeOriginal: string; tipo: string; tamanho: number }) => ({
  id: anexo.id,
  nome: anexo.nomeOriginal,
  tipo: anexo.tipo,
  tamanho: anexo.tamanho,
  ehImagem: ehImagem(anexo.tipo),
});

export type Anexo = ReturnType<typeof resumo>;

/** Anexos enviados na abertura do Chamado. */
export async function listarAnexosDoChamado(conexao: Conexao, chamadoId: string) {
  const linhas = await conexao
    .select()
    .from(anexos)
    .where(and(eq(anexos.chamadoId, chamadoId), isNull(anexos.comentarioId)))
    .orderBy(asc(anexos.sequencia));
  return linhas.map(resumo);
}

/** Todos os anexos do Chamado, da abertura e de qualquer comentário, inclusive internos. Só para o Time. */
export async function listarTodosOsAnexosDoChamado(conexao: Conexao, chamadoId: string) {
  const linhas = await conexao
    .select()
    .from(anexos)
    .where(eq(anexos.chamadoId, chamadoId))
    .orderBy(asc(anexos.sequencia));
  return linhas.map(resumo);
}

/** Anexos do Chamado que foram levados para o Item. */
export async function listarAnexosDoItem(conexao: Conexao, itemId: string) {
  const linhas = await conexao
    .select({ anexo: anexos })
    .from(anexosDoItem)
    .innerJoin(anexos, eq(anexos.id, anexosDoItem.anexoId))
    .where(eq(anexosDoItem.itemId, itemId))
    .orderBy(asc(anexos.sequencia));
  return linhas.map((linha) => resumo(linha.anexo));
}

/** Anexos de cada comentário dado. Quem chama já filtrou os comentários que o leitor pode ver. */
export async function listarAnexosDosComentarios(conexao: Conexao, comentarioIds: string[]) {
  const porComentario = new Map<string, Anexo[]>();
  if (!comentarioIds.length) return porComentario;
  const linhas = await conexao
    .select()
    .from(anexos)
    .where(inArray(anexos.comentarioId, comentarioIds))
    .orderBy(asc(anexos.sequencia));
  for (const linha of linhas) {
    const lista = porComentario.get(linha.comentarioId!) ?? [];
    lista.push(resumo(linha));
    porComentario.set(linha.comentarioId!, lista);
  }
  return porComentario;
}
