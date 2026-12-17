import { and, asc, eq, exists, ne, or, type SQL } from "drizzle-orm";
import { comentarios, usuarios, vinculos } from "@/db/esquema";
import { ehAdministradorDoProjeto, ehDoTime, type Usuario } from "./acesso";
import {
  type ArquivoRecebido,
  guardarAnexos,
  listarAnexosDosComentarios,
  validarAnexos,
} from "./anexos-armazenados";
import { registrarAlteracoes } from "./alteracoes";
import { exigirAcessoAoChamado } from "./chamados";
import { exigirAcessoAoItem } from "./itens";
import { exigirAcessoAoProjeto } from "./projetos";
import {
  notificarComentarioAoSolicitante,
  notificarComentarioInterno,
  notificarComentarioNoItem,
  notificarComentarioPublico,
  notificarMencoes,
} from "./notificacoes";
import { AcessoNegado, type Contexto, ehId, ErroDeNegocio, NaoEncontrado } from "./contexto";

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
  const notificacao = { chamadoId, autorId: ator.id, autor: ator.nome, texto };
  const citados = await notificarMencoes(ctx, { ...notificacao, interno });
  // o interno nunca sai por e-mail nem vai para o negócio: só entra na central do Time
  if (interno) {
    await notificarComentarioInterno(ctx, notificacao, citados);
  } else {
    await notificarComentarioPublico(ctx, notificacao, citados);
  }
  return comentarioId;
}

/** Comentário em um Item: sempre interno, porque Item é assunto do Time. Sem anexos: eles são do Chamado. */
export async function comentarNoItem(ctx: Contexto, ator: Usuario, itemId: string, dados: { texto: string }) {
  await exigirAcessoAoItem(ctx, ator, itemId);
  const texto = validarTextoDoComentario(dados.texto);
  const [comentario] = await ctx.db
    .insert(comentarios)
    .values({ itemId, autorId: ator.id, texto, interno: true, criadoEm: ctx.agora() })
    .returning({ id: comentarios.id });
  await notificarComentarioNoItem(ctx, { itemId, autorId: ator.id, autor: ator.nome, texto });
  return comentario.id;
}

/**
 * O autor corrige o texto do próprio comentário; nem um Administrador corrige o de outra
 * pessoa. Visibilidade e anexos não mudam, o texto anterior fica no Registro de alterações
 * e a correção não notifica ninguém. Salvar o mesmo texto não conta como edição.
 */
export async function editarComentario(
  ctx: Contexto,
  ator: Usuario,
  comentarioId: string,
  dados: { texto: string },
) {
  const [comentario] = ehId(comentarioId)
    ? await ctx.db
        .select({ chamadoId: comentarios.chamadoId, itemId: comentarios.itemId, autorId: comentarios.autorId })
        .from(comentarios)
        .where(eq(comentarios.id, comentarioId))
    : [];
  if (!comentario) throw new NaoEncontrado("Comentário");
  // o banco garante um dos dois
  const alvo = comentario.itemId ? { itemId: comentario.itemId } : { chamadoId: comentario.chamadoId! };
  if (alvo.itemId !== undefined) await exigirAcessoAoItem(ctx, ator, alvo.itemId);
  else await exigirAcessoAoChamado(ctx, ator, alvo.chamadoId);
  if (comentario.autorId !== ator.id) throw new AcessoNegado();
  const texto = validarTextoDoComentario(dados.texto);

  await ctx.db.transaction(async (tx) => {
    const [antes] = await tx
      .select({ texto: comentarios.texto })
      .from(comentarios)
      .where(eq(comentarios.id, comentarioId))
      .for("update");
    if (antes.texto === texto) return;
    await tx
      .update(comentarios)
      .set({ texto, editadoEm: ctx.agora() })
      .where(eq(comentarios.id, comentarioId));
    await registrarAlteracoes(
      tx,
      ctx,
      ator,
      { ...alvo, comentarioId },
      { comentario: antes.texto },
      { comentario: texto },
    );
  });
}

/**
 * Comentários do Chamado, do mais antigo ao mais novo. Para o Usuário de negócio
 * os internos são filtrados na consulta: nem o texto nem a existência deles sai daqui.
 */
export async function listarComentarios(ctx: Contexto, ator: Usuario, chamadoId: string) {
  await exigirAcessoAoChamado(ctx, ator, chamadoId);
  return ler(
    ctx,
    ator,
    and(eq(comentarios.chamadoId, chamadoId), ehDoTime(ator.papel) ? undefined : eq(comentarios.interno, false))!,
  );
}

/** Comentários do Item, do mais antigo ao mais novo. Só o Time alcança Itens. */
export async function listarComentariosDoItem(ctx: Contexto, ator: Usuario, itemId: string) {
  await exigirAcessoAoItem(ctx, ator, itemId);
  return ler(ctx, ator, eq(comentarios.itemId, itemId));
}

/** Não confere acesso: `filtro` já precisa deixar de fora o que o ator não pode ver. */
async function ler(ctx: Contexto, ator: Usuario, filtro: SQL) {
  const linhas = await ctx.db
    .select({
      id: comentarios.id,
      texto: comentarios.texto,
      autor: usuarios.nome,
      papelDoAutor: usuarios.papel,
      interno: comentarios.interno,
      paraOSolicitante: comentarios.paraOSolicitante,
      criadoEm: comentarios.criadoEm,
      editadoEm: comentarios.editadoEm,
      autorId: comentarios.autorId,
    })
    .from(comentarios)
    .innerJoin(usuarios, eq(usuarios.id, comentarios.autorId))
    .where(filtro)
    .orderBy(asc(comentarios.sequencia));
  // só dos comentários já filtrados acima: anexo de interno não chega ao negócio
  const anexos = await listarAnexosDosComentarios(
    ctx.db,
    linhas.map((linha) => linha.id),
  );
  return linhas.map(({ papelDoAutor, autorId, ...comentario }) => ({
    ...comentario,
    doAtor: autorId === ator.id,
    doTime: ehDoTime(papelDoAutor),
    doSolicitanteExterno: papelDoAutor === "externo",
    anexos: anexos.get(comentario.id) ?? [],
  }));
}

/**
 * Pessoas que o ator pode citar com @username nos comentários do Projeto: as ativas vinculadas
 * a ele e os Administradores, menos o próprio ator. `negocio` serve para a tela avisar que um
 * Usuário de negócio citado em Comentário interno não é notificado.
 */
export async function listarPessoasMencionaveis(ctx: Contexto, ator: Usuario, projetoId: string) {
  await exigirAcessoAoProjeto(ctx, ator, projetoId);
  const linhas = await ctx.db
    .select({ username: usuarios.username, nome: usuarios.nome, papel: usuarios.papel })
    .from(usuarios)
    .where(
      and(
        eq(usuarios.ativo, true),
        ne(usuarios.id, ator.id),
        ne(usuarios.papel, "externo"),
        or(
          ehAdministradorDoProjeto(projetoId),
          exists(
            ctx.db
              .select({ um: vinculos.usuarioId })
              .from(vinculos)
              .where(and(eq(vinculos.usuarioId, usuarios.id), eq(vinculos.projetoId, projetoId))),
          ),
        ),
      ),
    )
    .orderBy(asc(usuarios.nome));
  return linhas.map(({ papel, ...pessoa }) => ({ ...pessoa, negocio: papel === "negocio" }));
}
