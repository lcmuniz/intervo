import { randomBytes } from "node:crypto";
import { and, asc, eq, isNull, ne, or, sql } from "drizzle-orm";
import { anexos, chamados, comentarios, organizacoes, projetos, type TipoDeChamado, usuarios } from "@/db/esquema";
import type { Usuario } from "./acesso";
import {
  type ArquivoRecebido,
  ehImagem,
  guardarAnexos,
  LIMITES_DO_SOLICITANTE_EXTERNO,
  listarAnexosDoChamado,
  listarAnexosDosComentarios,
  validarAnexos,
} from "./anexos-armazenados";
import {
  type Conteudo,
  exigirAcessoAoChamado,
  gravarChamado,
  podeRepassar,
  validarConteudo,
  validarTipo,
} from "./chamados";
import { validarTextoDoComentario } from "./comentarios";
import { AcessoNegado, type Contexto, ehId, ErroDeNegocio, NaoEncontrado } from "./contexto";
import { previsaoAproximada, type StatusDoChamado } from "./derivacao";
import { registrarMudancaDeStatus } from "./linha-do-tempo";
import {
  notificarChamadoAberto,
  notificarChamadoRecebido,
  notificarComentarioPublico,
  notificarMudancaDeStatus,
} from "./notificacoes";
import { gerarToken, normalizarEmail } from "./segredos";
import { limites, reservarTentativas } from "./tentativas";
import { carregarStatus } from "./status-do-chamado";

const TAMANHO_MAXIMO_DO_NOME = 200;
const ENCERRADOS: StatusDoChamado[] = ["concluido", "recusado", "cancelado"];
const FORMATO_DO_CODIGO = /^[\w-]{20,100}$/;

/** Projetos que aceitam Chamado externo: os públicos que não foram arquivados. */
const aceitaChamadoExterno = and(
  eq(projetos.publico, true),
  isNull(projetos.arquivadoEm),
  // Organização suspensa não recebe Chamados novos pelo formulário público
  sql`(select ${organizacoes.situacao} from ${organizacoes} where ${organizacoes.id} = ${projetos.organizacaoId}) <> 'suspensa'`,
);

/**
 * Projetos do formulário público da Organização do slug. Sem slug, o da única Organização da
 * instalação, para não quebrar links de `/abrir-chamado` já divulgados. `null`: esse formulário não existe.
 */
export async function listarProjetosParaChamadoExterno(ctx: Contexto, slug?: string) {
  const achadas = await ctx.db
    .select({ id: organizacoes.id, situacao: organizacoes.situacao })
    .from(organizacoes)
    .where(slug === undefined ? undefined : eq(organizacoes.slug, slug))
    .limit(2);
  if (achadas.length !== 1) return null;
  // suspensa: o formulário existe, mas não recebe Chamados novos
  if (achadas[0].situacao === "suspensa") return [];
  return ctx.db
    .select({ id: projetos.id, nome: projetos.nome })
    .from(projetos)
    .where(and(eq(projetos.organizacaoId, achadas[0].id), aceitaChamadoExterno))
    .orderBy(asc(projetos.nome));
}

/**
 * O Solicitante externo é guardado como usuário de papel "externo", sem senha: nunca entra
 * no sistema, mas assina o Chamado, os comentários e a Linha do tempo como qualquer pessoa.
 * O mesmo e-mail reaproveita o mesmo registro.
 */
async function registrarSolicitanteExterno(
  ctx: Contexto,
  organizacaoId: string,
  nome: string,
  email: string,
): Promise<Usuario> {
  // quem tem conta na mesma Organização entra para abrir o Chamado; conta em outra Organização não conta aqui
  const [conta] = await ctx.db
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(and(eq(usuarios.organizacaoId, organizacaoId), eq(usuarios.email, email), ne(usuarios.papel, "externo")));
  if (conta) {
    throw new ErroDeNegocio(
      "Este e-mail já tem cadastro no Intervo. Entre com sua conta para abrir o Chamado.",
    );
  }
  const [usuario] = await ctx.db
    .insert(usuarios)
    .values({ organizacaoId, email, nome, username: `externo-${randomBytes(6).toString("hex")}`, papel: "externo" })
    // o nome mais recente vale
    .onConflictDoUpdate({
      target: [usuarios.organizacaoId, usuarios.email],
      targetWhere: sql`${usuarios.papel} = 'externo'`,
      set: { nome },
    })
    .returning();
  return usuario;
}

/** Menos que isto entre receber o formulário e enviá-lo, só um robô. */
export const PREENCHIMENTO_MINIMO_MS = 3000;
// formulário mais velho que isto não vale: impede reaproveitar um carimbo para sempre
const PREENCHIMENTO_MAXIMO_MS = 24 * 60 * 60 * 1000;

/**
 * Sinais de envio automatizado vindos do formulário público: o campo isca, que pessoas não veem,
 * e quando o formulário foi entregue (null se o carimbo não conferiu).
 */
export type ProvaDePessoa = { isca: string; formularioEntregueEm: Date | null };

export function pareceRobo(ctx: Contexto, prova: ProvaDePessoa) {
  if (prova.isca.trim() || !prova.formularioEntregueEm) return true;
  const decorrido = ctx.agora().getTime() - prova.formularioEntregueEm.getTime();
  return decorrido < PREENCHIMENTO_MINIMO_MS || decorrido > PREENCHIMENTO_MAXIMO_MS;
}

/**
 * Abertura sem login: o Chamado entra como Recebido e espera o Repasse da área de negócio.
 * Envio com cara de robô devolve null sem gravar nada, e quem chama responde como se tivesse dado
 * certo, para não ensinar o robô. Acima do limite de envios, a recusa é explícita: pode ser uma pessoa.
 */
export async function abrirChamadoExterno(
  ctx: Contexto,
  dados: Conteudo & {
    projetoId: string;
    tipo: TipoDeChamado;
    nome: string;
    email: string;
    anexos?: ArquivoRecebido[];
    /** Ausente só fora do formulário público, como nos testes e scripts. */
    prova?: ProvaDePessoa;
    origem?: string;
  },
): Promise<{ numero: number; codigo: string } | null> {
  if (dados.prova && pareceRobo(ctx, dados.prova)) return null;
  const nome = dados.nome.replace(/\s+/g, " ").trim();
  const email = normalizarEmail(dados.email);
  if (!nome) throw new ErroDeNegocio("Informe seu nome.");
  if (nome.length > TAMANHO_MAXIMO_DO_NOME) {
    throw new ErroDeNegocio(`O nome pode ter no máximo ${TAMANHO_MAXIMO_DO_NOME} caracteres.`);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ErroDeNegocio("Informe um e-mail válido.");
  if (!ehId(dados.projetoId)) throw new ErroDeNegocio("Escolha o Projeto.");
  const [projeto] = await ctx.db
    .select({ id: projetos.id, organizacaoId: projetos.organizacaoId })
    .from(projetos)
    .where(and(eq(projetos.id, dados.projetoId), aceitaChamadoExterno));
  if (!projeto) throw new ErroDeNegocio("Escolha o Projeto.");
  const conteudo = validarConteudo(dados);
  const tipo = validarTipo(dados.tipo);
  const anexosValidados = validarAnexos(ctx, dados.anexos, LIMITES_DO_SOLICITANTE_EXTERNO);

  // por Organização: o limite de uma não barra quem pede a outra
  const chaveDoEmail = `chamado-externo:${projeto.organizacaoId}:email:${email}`;
  const chaveDaOrigem = dados.origem ? `chamado-externo:${projeto.organizacaoId}:origem:${dados.origem}` : null;
  const limite = limites(ctx);
  const reservadas = await reservarTentativas(ctx, [
    { chave: chaveDoEmail, limite: limite.chamadoExternoPorEmail },
    ...(chaveDaOrigem ? [{ chave: chaveDaOrigem, limite: limite.chamadoExternoPorOrigem }] : []),
  ]);
  if (!reservadas) {
    throw new ErroDeNegocio(
      "Recebemos muitos Chamados seus em pouco tempo. Tente de novo daqui a uma hora.",
    );
  }

  const solicitante = await registrarSolicitanteExterno(ctx, projeto.organizacaoId, nome, email);
  const codigo = gerarToken().token;
  const criado = await gravarChamado(ctx, solicitante, {
    ...conteudo,
    tipo,
    projetoId: projeto.id,
    situacao: "recebido",
    codigoDeAcompanhamento: codigo,
    anexos: anexosValidados,
  });
  await notificarChamadoRecebido(ctx, {
    projetoId: projeto.id,
    chamadoId: criado.id,
    numero: criado.numero,
    titulo: conteudo.titulo,
    autorId: solicitante.id,
    autor: solicitante.nome,
  });
  return { numero: criado.numero, codigo };
}

/** O Chamado do link de acompanhamento. Código malformado ou desconhecido dá o mesmo erro. */
async function chamadoDoCodigo(ctx: Contexto, codigo: string) {
  if (!FORMATO_DO_CODIGO.test(codigo)) throw new NaoEncontrado("Chamado");
  const [chamado] = await ctx.db
    .select({
      id: chamados.id,
      numero: chamados.numero,
      titulo: chamados.titulo,
      descricao: chamados.descricao,
      tipo: chamados.tipo,
      abertoEm: chamados.abertoEm,
      motivoDaRecusa: chamados.motivoDaRecusa,
      motivoDoCancelamento: chamados.motivoDoCancelamento,
      projeto: projetos.nome,
      projetoArquivado: projetos.arquivadoEm,
      solicitanteId: usuarios.id,
      solicitante: usuarios.nome,
    })
    .from(chamados)
    .innerJoin(projetos, eq(projetos.id, chamados.projetoId))
    .innerJoin(usuarios, eq(usuarios.id, chamados.solicitanteId))
    .where(eq(chamados.codigoDeAcompanhamento, codigo));
  if (!chamado) throw new NaoEncontrado("Chamado");
  const { status, previsao } = (await carregarStatus(ctx.db, [chamado.id])).get(chamado.id)!;
  return { ...chamado, status, previsao };
}

export const EM_REPLANEJAMENTO = "em replanejamento";

/**
 * O que o Solicitante externo vê pelo link: o pedido, o status, o desfecho e só os
 * comentários dirigidos a ele, além dos que ele mesmo escreveu. A conversa interna
 * da organização, mesmo a pública, fica de fora.
 */
export async function obterAcompanhamento(ctx: Contexto, codigo: string) {
  const chamado = await chamadoDoCodigo(ctx, codigo);
  const conversa = await ctx.db
    .select({
      id: comentarios.id,
      texto: comentarios.texto,
      autor: usuarios.nome,
      autorId: comentarios.autorId,
      criadoEm: comentarios.criadoEm,
      editadoEm: comentarios.editadoEm,
    })
    .from(comentarios)
    .innerJoin(usuarios, eq(usuarios.id, comentarios.autorId))
    .where(
      and(
        eq(comentarios.chamadoId, chamado.id),
        eq(comentarios.interno, false),
        or(eq(comentarios.paraOSolicitante, true), eq(comentarios.autorId, chamado.solicitanteId)),
      ),
    )
    .orderBy(asc(comentarios.sequencia));
  const anexosDosComentarios = await listarAnexosDosComentarios(
    ctx.db,
    conversa.map((comentario) => comentario.id),
  );
  return {
    numero: chamado.numero,
    titulo: chamado.titulo,
    descricao: chamado.descricao,
    tipo: chamado.tipo,
    projeto: chamado.projeto,
    solicitante: chamado.solicitante,
    abertoEm: chamado.abertoEm,
    status: chamado.status,
    motivo:
      chamado.status === "recusado"
        ? chamado.motivoDaRecusa
        : chamado.status === "cancelado"
          ? chamado.motivoDoCancelamento
          : null,
    // só enquanto o trabalho está planejado ou em andamento, e aproximada (veja previsaoAproximada).
    // Sem Sprint (Homologação reprovada, Item devolvido ao Backlog), diz que está em replanejamento.
    previsao:
      chamado.status === "planejado" || chamado.status === "em_desenvolvimento"
        ? chamado.previsao
          ? previsaoAproximada(chamado.previsao, ctx.agora().toISOString().slice(0, 10))
          : EM_REPLANEJAMENTO
        : null,
    anexos: await listarAnexosDoChamado(ctx.db, chamado.id),
    comentarios: conversa.map(({ autorId, ...comentario }) => ({
      ...comentario,
      doSolicitante: autorId === chamado.solicitanteId,
      anexos: anexosDosComentarios.get(comentario.id) ?? [],
    })),
    podeResponder: !ENCERRADOS.includes(chamado.status) && !chamado.projetoArquivado,
  };
}

/** Resposta do Solicitante externo pelo link: vira Comentário público, visível ao Time e ao negócio. */
export async function responderPeloAcompanhamento(
  ctx: Contexto,
  codigo: string,
  dados: { texto: string; anexos?: ArquivoRecebido[] },
) {
  const chamado = await chamadoDoCodigo(ctx, codigo);
  if (ENCERRADOS.includes(chamado.status) || chamado.projetoArquivado) {
    throw new ErroDeNegocio("Este Chamado foi encerrado e não recebe mais mensagens.");
  }
  const texto = validarTextoDoComentario(dados.texto);
  const anexosValidados = validarAnexos(ctx, dados.anexos, LIMITES_DO_SOLICITANTE_EXTERNO);
  await ctx.db.transaction(async (tx) => {
    const [comentario] = await tx
      .insert(comentarios)
      .values({ chamadoId: chamado.id, autorId: chamado.solicitanteId, texto, criadoEm: ctx.agora() })
      .returning({ id: comentarios.id });
    await guardarAnexos(
      tx,
      ctx,
      { id: chamado.solicitanteId },
      { chamadoId: chamado.id, comentarioId: comentario.id },
      anexosValidados,
    );
  });
  await notificarComentarioPublico(ctx, {
    chamadoId: chamado.id,
    autorId: chamado.solicitanteId,
    autor: chamado.solicitante,
    texto,
  });
}

/**
 * Um anexo pelo link de acompanhamento: só os que o Solicitante vê na página, os da
 * abertura e os dos comentários dirigidos a ele ou escritos por ele. Qualquer outro
 * caso, inclusive o anexo de outro Chamado, responde como inexistente.
 */
export async function obterAnexoDoAcompanhamento(ctx: Contexto, codigo: string, anexoId: string) {
  if (!ehId(anexoId)) throw new NaoEncontrado("Anexo");
  const chamado = await chamadoDoCodigo(ctx, codigo);
  const [anexo] = await ctx.db
    .select({
      nome: anexos.nomeOriginal,
      tipo: anexos.tipo,
      tamanho: anexos.tamanho,
      chave: anexos.chave,
      comentarioId: anexos.comentarioId,
      interno: comentarios.interno,
      paraOSolicitante: comentarios.paraOSolicitante,
      autorDoComentario: comentarios.autorId,
    })
    .from(anexos)
    .leftJoin(comentarios, eq(comentarios.id, anexos.comentarioId))
    .where(and(eq(anexos.id, anexoId), eq(anexos.chamadoId, chamado.id)));
  const visivel =
    anexo &&
    (anexo.comentarioId === null ||
      (!anexo.interno &&
        (anexo.paraOSolicitante || anexo.autorDoComentario === chamado.solicitanteId)));
  if (!visivel) throw new NaoEncontrado("Anexo");
  return {
    nome: anexo.nome,
    tipo: anexo.tipo,
    tamanho: anexo.tamanho,
    ehImagem: ehImagem(anexo.tipo),
    dados: await ctx.armazenamento.ler(anexo.chave),
  };
}

/**
 * Repasse: a área de negócio leva o Chamado externo à Triagem do Time. Ele passa de
 * Recebido a Aberto e entra na fila, como se um Usuário de negócio o tivesse aberto.
 */
export async function repassarChamado(ctx: Contexto, ator: Usuario, chamadoId: string) {
  const chamado = await exigirAcessoAoChamado(ctx, ator, chamadoId);
  if (ator.papel !== "negocio") throw new AcessoNegado();
  if (chamado.projetoArquivado) throw new ErroDeNegocio("Este Projeto está arquivado.");
  if (!podeRepassar(ator, chamado)) throw new ErroDeNegocio("Este Chamado já foi repassado.");

  const mudanca = {
    chamadoId,
    statusAnterior: "recebido",
    statusNovo: "aberto",
    autorId: ator.id,
    detalhe: "Repasse",
  } as const;
  await ctx.db.transaction(async (tx) => {
    // a condição vai no próprio UPDATE: dois Repasses ou um Cancelamento simultâneos não passam juntos
    const mudados = await tx
      .update(chamados)
      .set({ situacao: "aberto" })
      .where(and(eq(chamados.id, chamadoId), eq(chamados.situacao, "recebido")))
      .returning({ id: chamados.id });
    if (!mudados.length) throw new ErroDeNegocio("Este Chamado já foi repassado.");
    await registrarMudancaDeStatus(tx, ctx, ator, mudanca);
  });
  await notificarMudancaDeStatus(ctx, mudanca);
  await notificarChamadoAberto(ctx, {
    projetoId: chamado.projetoId,
    chamadoId,
    numero: chamado.numero,
    titulo: chamado.titulo,
    autorId: ator.id,
    autor: ator.nome,
  });
}
