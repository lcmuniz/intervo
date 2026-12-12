import { and, asc, eq } from "drizzle-orm";
import { comentarios, usuarios } from "@/db/esquema";
import { ehDoTime, type Usuario } from "./acesso";
import {
  type ArquivoRecebido,
  guardarAnexos,
  listarAnexosDosComentarios,
  validarAnexos,
} from "./anexos-armazenados";
import { exigirAcessoAoChamado } from "./chamados";
import {
  notificarComentarioAoSolicitante,
  notificarComentarioInterno,
  notificarComentarioPublico,
} from "./notificacoes";
import { AcessoNegado, type Contexto, ErroDeNegocio } from "./contexto";

export const TAMANHO_MAXIMO_DO_COMENTARIO = 10_000;

/** Limpa e valida o texto de um comentário, venha ele de dentro do sistema ou do link de acompanhamento. */
export function validarTextoDoComentario(bruto: string) {
  // o navegador envia quebras de linha como CRLF, mas conta cada uma como um caractere no limite do campo
  const texto = bruto.replace(/\r\n/g, "\n").trim();
  if (!texto) throw new ErroDeNegocio("Escreva o comentário.");
  if (texto.length > TAMANHO_MAXIMO_DO_COMENTARIO) {
    throw new ErroDeNegocio(
      `O comentário pode ter no máximo ${TAMANHO_MAXIMO_DO_COMENTARIO} caracteres.`,
    );
  }
  return texto;
}

/**
 * Público por padrão; `interno` precisa ser pedido explicitamente, e só pelo Time:
 * o Usuário de negócio não cria Comentário interno nem o lê. `paraOSolicitante` dirige
 * um comentário público ao Solicitante externo, que o recebe por e-mail.
 */
export async function comentar(
  ctx: Contexto,
  ator: Usuario,
  chamadoId: string,
  dados: { texto: string; interno?: boolean; paraOSolicitante?: boolean; anexos?: ArquivoRecebido[] },
) {
  const chamado = await exigirAcessoAoChamado(ctx, ator, chamadoId);
  const interno = dados.interno === true;
  const paraOSolicitante = dados.paraOSolicitante === true;
  if (interno && !ehDoTime(ator.papel)) throw new AcessoNegado();
  if (paraOSolicitante && interno) {
    throw new ErroDeNegocio("Um comentário interno não pode ir ao Solicitante.");
  }
  if (paraOSolicitante && !chamado.codigoDeAcompanhamento) {
    throw new ErroDeNegocio("Este Chamado não tem Solicitante externo.");
  }
  const texto = validarTextoDoComentario(dados.texto);
  const anexos = validarAnexos(ctx, dados.anexos);

  const comentarioId = await ctx.db.transaction(async (tx) => {
    const [comentario] = await tx
      .insert(comentarios)
      .values({ chamadoId, autorId: ator.id, texto, interno, paraOSolicitante, criadoEm: ctx.agora() })
      .returning({ id: comentarios.id });
    // o anexo herda a visibilidade do comentário
    await guardarAnexos(tx, ctx, ator, { chamadoId, comentarioId: comentario.id }, anexos);
    return comentario.id;
  });
  if (paraOSolicitante) {
    await notificarComentarioAoSolicitante(ctx, { chamadoId, comentarioId, autor: ator.nome, texto });
  }
  // o interno nunca sai por e-mail nem vai para o negócio: só entra na central do Time
  if (interno) {
    await notificarComentarioInterno(ctx, { chamadoId, autorId: ator.id, autor: ator.nome, texto });
  } else {
    await notificarComentarioPublico(ctx, { chamadoId, autorId: ator.id, autor: ator.nome, texto });
  }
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
      paraOSolicitante: comentarios.paraOSolicitante,
      criadoEm: comentarios.criadoEm,
    })
    .from(comentarios)
    .innerJoin(usuarios, eq(usuarios.id, comentarios.autorId))
    .where(
      and(
        eq(comentarios.chamadoId, chamadoId),
        ehDoTime(ator.papel) ? undefined : eq(comentarios.interno, false),
      ),
    )
    .orderBy(asc(comentarios.sequencia));
  // só dos comentários já filtrados acima: anexo de interno não chega ao negócio
  const anexos = await listarAnexosDosComentarios(
    ctx.db,
    linhas.map((linha) => linha.id),
  );
  return linhas.map(({ papelDoAutor, ...comentario }) => ({
    ...comentario,
    doTime: ehDoTime(papelDoAutor),
    doSolicitanteExterno: papelDoAutor === "externo",
    anexos: anexos.get(comentario.id) ?? [],
  }));
}
