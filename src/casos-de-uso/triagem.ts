import { and, asc, eq, exists, isNull } from "drizzle-orm";
import { chamados, projetos, usuarios, vinculos } from "@/db/esquema";
import { exigirGestor, type Usuario } from "./acesso";
import { exigirAcessoAoChamado } from "./chamados";
import { type Contexto, ehId, ErroDeNegocio, NaoEncontrado } from "./contexto";
import { registrarMudancaDeStatus } from "./linha-do-tempo";
import { notificarMudancaDeStatus } from "./notificacoes";
import { carregarUltimaMudancaDeStatus, diasParado } from "./parados";

export const TAMANHO_MAXIMO_DO_MOTIVO = 2000;

/** Chamados Abertos dos Projetos ativos que o ator conduz (todos, para o Administrador; os vinculados, para o Gerente), do que espera há mais tempo ao mais recente. */
export async function listarChamadosAguardandoTriagem(ctx: Contexto, ator: Usuario) {
  exigirGestor(ator);
  const doAtor =
    ator.papel === "administrador"
      ? undefined
      : exists(
          ctx.db
            .select({ um: vinculos.usuarioId })
            .from(vinculos)
            .where(and(eq(vinculos.usuarioId, ator.id), eq(vinculos.projetoId, chamados.projetoId))),
        );
  const linhas = await ctx.db
    .select({
      id: chamados.id,
      numero: chamados.numero,
      projetoId: chamados.projetoId,
      projeto: projetos.nome,
      titulo: chamados.titulo,
      tipo: chamados.tipo,
      urgencia: chamados.urgencia,
      solicitante: usuarios.nome,
      abertoEm: chamados.abertoEm,
      limiteDeEntrada: projetos.diasAteParadoNaEntrada,
      limiteDeHomologacao: projetos.diasAteParadoNaHomologacao,
    })
    .from(chamados)
    .innerJoin(projetos, eq(projetos.id, chamados.projetoId))
    .innerJoin(usuarios, eq(usuarios.id, chamados.solicitanteId))
    .where(and(eq(projetos.organizacaoId, ator.organizacaoId), eq(chamados.situacao, "aberto"), isNull(projetos.arquivadoEm), doAtor))
    .orderBy(asc(chamados.abertoEm), asc(chamados.numero));
  const mudancas = await carregarUltimaMudancaDeStatus(
    ctx.db,
    linhas.map((linha) => linha.id),
  );
  return linhas.map(({ limiteDeEntrada, limiteDeHomologacao, ...chamado }) => ({
    ...chamado,
    paradoHaDias: diasParado(
      "aberto",
      mudancas.get(chamado.id),
      { entrada: limiteDeEntrada, homologacao: limiteDeHomologacao },
      ctx.agora(),
    ),
  }));
}

/**
 * Tira o Chamado de Aberto e registra a mudança na Linha do tempo. A condição
 * vai no próprio UPDATE, para que duas Triagens simultâneas não passem as duas.
 */
async function concluirTriagem(
  ctx: Contexto,
  ator: Usuario,
  chamadoId: string,
  resultado:
    | { situacao: "em_analise" }
    | { situacao: "recusado"; motivoDaRecusa: string; duplicadoDeId: string | null },
) {
  const mudanca = {
    chamadoId,
    statusAnterior: "aberto",
    statusNovo: resultado.situacao,
    autorId: ator.id,
    detalhe: resultado.situacao === "recusado" ? resultado.motivoDaRecusa : undefined,
  } as const;
  await ctx.db.transaction(async (tx) => {
    const mudados = await tx
      .update(chamados)
      .set(resultado)
      .where(and(eq(chamados.id, chamadoId), eq(chamados.situacao, "aberto")))
      .returning({ id: chamados.id });
    if (!mudados.length) throw new ErroDeNegocio("Este Chamado já passou pela Triagem.");

    await registrarMudancaDeStatus(tx, ctx, ator, mudanca);
  });
  // depois de gravado: falha de envio não desfaz a Triagem
  await notificarMudancaDeStatus(ctx, mudanca);
}

/** O Chamado a triar, se o ator pode triá-lo. A fila não mostra Projetos arquivados; a Triagem também não os aceita. */
async function chamadoParaTriagem(ctx: Contexto, ator: Usuario, chamadoId: string) {
  exigirGestor(ator);
  const chamado = await exigirAcessoAoChamado(ctx, ator, chamadoId);
  if (chamado.projetoArquivado) throw new ErroDeNegocio("Este Projeto está arquivado.");
  return chamado;
}

export async function aceitarChamado(ctx: Contexto, ator: Usuario, chamadoId: string) {
  await chamadoParaTriagem(ctx, ator, chamadoId);
  await concluirTriagem(ctx, ator, chamadoId, { situacao: "em_analise" });
}

/** O motivo é obrigatório e fica visível ao negócio. Um duplicado pode apontar para o Chamado original. */
export async function recusarChamado(
  ctx: Contexto,
  ator: Usuario,
  chamadoId: string,
  dados: { motivo: string; duplicadoDeId?: string },
) {
  const chamado = await chamadoParaTriagem(ctx, ator, chamadoId);

  const motivo = dados.motivo.trim();
  if (!motivo) throw new ErroDeNegocio("Informe o motivo da Recusa.");
  if (motivo.length > TAMANHO_MAXIMO_DO_MOTIVO) {
    throw new ErroDeNegocio(
      `O motivo pode ter no máximo ${TAMANHO_MAXIMO_DO_MOTIVO} caracteres.`,
    );
  }

  const duplicadoDeId = dados.duplicadoDeId || null;
  if (duplicadoDeId) {
    if (duplicadoDeId === chamado.id) {
      throw new ErroDeNegocio("Um Chamado não pode ser duplicado dele mesmo.");
    }
    const [original] = ehId(duplicadoDeId)
      ? await ctx.db
          .select({ projetoId: chamados.projetoId })
          .from(chamados)
          .where(eq(chamados.id, duplicadoDeId))
      : [];
    if (!original) throw new NaoEncontrado("Chamado original");
    if (original.projetoId !== chamado.projetoId) {
      throw new ErroDeNegocio("O Chamado original precisa ser do mesmo Projeto.");
    }
  }

  await concluirTriagem(ctx, ator, chamadoId, {
    situacao: "recusado",
    motivoDaRecusa: motivo,
    duplicadoDeId,
  });
}
