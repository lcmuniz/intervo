import { and, asc, desc, eq, inArray, isNotNull, isNull, ne } from "drizzle-orm";
import { chamados, itens, projetos, sprints, usuarios } from "@/db/esquema";
import { exigirGestor, type Usuario } from "./acesso";
import {
  calcularFimDaSprint,
  DURACAO_MAXIMA_DA_SPRINT_EM_SEMANAS,
  DURACAO_MINIMA_DA_SPRINT_EM_SEMANAS,
  ehDia,
  nomeDaSprint,
  sugerirDatasDaProximaSprint,
} from "./calendario-sprint";
import { AcessoNegado, type Contexto, ehId, ErroDeNegocio, NaoEncontrado } from "./contexto";
import {
  exigirAcessoAoItem,
  exigirTimeEmProjetoAtivo,
  exigirTimeNoProjeto,
  ITEM_CANCELADO,
  recusarSeItemConcluido,
  recusarSeItemConcluidoAgora,
} from "./itens";
import { comRecalculo, travarSprints } from "./status-do-chamado";

export type ConfiguracaoDeSprints = {
  duracaoEmSemanas: number;
  diaDeInicio: number;
};

async function exigirAcessoASprint(ctx: Contexto, ator: Usuario, sprintId: string) {
  if (!ehId(sprintId)) throw new AcessoNegado();
  const [sprint] = await ctx.db.select().from(sprints).where(eq(sprints.id, sprintId));
  if (!sprint) throw new AcessoNegado();
  await exigirTimeNoProjeto(ctx, ator, sprint.projetoId);
  return sprint;
}

function validarDatas(inicio: string, fim: string) {
  if (!ehDia(inicio) || !ehDia(fim)) {
    throw new ErroDeNegocio("Informe datas válidas de início e fim.");
  }
  // AAAA-MM-DD compara como texto
  if (fim < inicio) {
    throw new ErroDeNegocio("O fim da Sprint não pode ser antes do início.");
  }
}

export async function obterConfiguracaoDeSprints(
  ctx: Contexto,
  ator: Usuario,
  projetoId: string,
): Promise<ConfiguracaoDeSprints> {
  const projeto = await exigirTimeNoProjeto(ctx, ator, projetoId);
  return {
    duracaoEmSemanas: projeto.duracaoDaSprintEmSemanas,
    diaDeInicio: projeto.diaDeInicioDaSprint,
  };
}

/** Configura a cadência padrão das Sprints do Projeto: duração em semanas e dia da semana de início. */
export async function configurarSprints(
  ctx: Contexto,
  ator: Usuario,
  projetoId: string,
  dados: ConfiguracaoDeSprints,
) {
  exigirGestor(ator);
  await exigirTimeEmProjetoAtivo(ctx, ator, projetoId);

  if (
    !Number.isInteger(dados.duracaoEmSemanas) ||
    dados.duracaoEmSemanas < DURACAO_MINIMA_DA_SPRINT_EM_SEMANAS ||
    dados.duracaoEmSemanas > DURACAO_MAXIMA_DA_SPRINT_EM_SEMANAS
  ) {
    throw new ErroDeNegocio(
      `A duração da Sprint deve ser um número inteiro de ${DURACAO_MINIMA_DA_SPRINT_EM_SEMANAS} a ${DURACAO_MAXIMA_DA_SPRINT_EM_SEMANAS} semanas.`,
    );
  }
  if (!Number.isInteger(dados.diaDeInicio) || dados.diaDeInicio < 0 || dados.diaDeInicio > 6) {
    throw new ErroDeNegocio("Escolha um dia da semana válido para o início das Sprints.");
  }

  await ctx.db
    .update(projetos)
    .set({
      duracaoDaSprintEmSemanas: dados.duracaoEmSemanas,
      diaDeInicioDaSprint: dados.diaDeInicio,
    })
    .where(eq(projetos.id, projetoId));
}

/** Próximo número, nome e datas sugeridas para uma nova Sprint do Projeto. */
export async function sugerirProximaSprint(ctx: Contexto, ator: Usuario, projetoId: string) {
  const projeto = await exigirTimeNoProjeto(ctx, ator, projetoId);
  const [ultima] = await ctx.db
    .select({ numero: sprints.numero, fim: sprints.fim })
    .from(sprints)
    .where(eq(sprints.projetoId, projetoId))
    .orderBy(desc(sprints.numero))
    .limit(1);

  const numero = (ultima?.numero ?? 0) + 1;
  const { inicio, fim } = sugerirDatasDaProximaSprint({
    ultimaSprintFim: ultima?.fim ?? null,
    hoje: ctx.agora().toISOString().slice(0, 10),
    duracaoEmSemanas: projeto.duracaoDaSprintEmSemanas,
    diaDeInicio: projeto.diaDeInicioDaSprint,
  });

  return {
    numero,
    nome: nomeDaSprint(numero),
    inicio,
    fim,
    duracaoEmSemanas: projeto.duracaoDaSprintEmSemanas,
    diaDeInicio: projeto.diaDeInicioDaSprint,
  };
}

/**
 * A Sprint nasce planejada e numerada automaticamente a partir de #1 por Projeto.
 * Início e fim são dias de calendário, como AAAA-MM-DD; quando omitidos, seguem a cadência do Projeto.
 */
export async function criarSprint(
  ctx: Contexto,
  ator: Usuario,
  dados: { projetoId: string; inicio?: string; fim?: string },
) {
  await exigirTimeEmProjetoAtivo(ctx, ator, dados.projetoId);

  return ctx.db.transaction(async (tx) => {
    const [projeto] = await tx
      .select({
        duracaoDaSprintEmSemanas: projetos.duracaoDaSprintEmSemanas,
        diaDeInicioDaSprint: projetos.diaDeInicioDaSprint,
      })
      .from(projetos)
      .where(eq(projetos.id, dados.projetoId))
      .for("update");

    const [ultima] = await tx
      .select({ numero: sprints.numero, fim: sprints.fim })
      .from(sprints)
      .where(eq(sprints.projetoId, dados.projetoId))
      .orderBy(desc(sprints.numero))
      .limit(1);

    const numero = (ultima?.numero ?? 0) + 1;
    const nome = nomeDaSprint(numero);

    let inicio: string;
    let fim: string;
    if (dados.inicio !== undefined && dados.fim !== undefined) {
      inicio = dados.inicio;
      fim = dados.fim;
    } else if (dados.inicio !== undefined) {
      if (!ehDia(dados.inicio)) throw new ErroDeNegocio("Informe datas válidas de início e fim.");
      inicio = dados.inicio;
      fim = calcularFimDaSprint(inicio, projeto.duracaoDaSprintEmSemanas);
    } else {
      const sugerido = sugerirDatasDaProximaSprint({
        ultimaSprintFim: ultima?.fim ?? null,
        hoje: ctx.agora().toISOString().slice(0, 10),
        duracaoEmSemanas: projeto.duracaoDaSprintEmSemanas,
        diaDeInicio: projeto.diaDeInicioDaSprint,
      });
      inicio = sugerido.inicio;
      fim = dados.fim ?? sugerido.fim;
    }

    validarDatas(inicio, fim);

    const [sprint] = await tx
      .insert(sprints)
      .values({
        projetoId: dados.projetoId,
        numero,
        nome,
        inicio,
        fim,
        criadoEm: ctx.agora(),
      })
      .returning({
        id: sprints.id,
        numero: sprints.numero,
        nome: sprints.nome,
        inicio: sprints.inicio,
        fim: sprints.fim,
      });
    return sprint;
  });
}

/** Altera as datas de início e fim de uma Sprint planejada ou ativa. A Previsão dos Chamados acompanha o novo fim. */
export async function editarDatasDaSprint(
  ctx: Contexto,
  ator: Usuario,
  sprintId: string,
  dados: { inicio: string; fim: string },
) {
  const sprint = await exigirAcessoASprint(ctx, ator, sprintId);
  await exigirTimeEmProjetoAtivo(ctx, ator, sprint.projetoId);
  if (sprint.situacao === "encerrada") {
    throw new ErroDeNegocio("Uma Sprint encerrada não pode ter as datas alteradas.");
  }
  validarDatas(dados.inicio, dados.fim);

  const alteradas = await ctx.db
    .update(sprints)
    .set({ inicio: dados.inicio, fim: dados.fim })
    .where(and(eq(sprints.id, sprintId), ne(sprints.situacao, "encerrada")))
    .returning({ id: sprints.id });
  if (!alteradas.length) {
    throw new ErroDeNegocio("Uma Sprint encerrada não pode ter as datas alteradas.");
  }
}

/** Só uma Sprint ativa por Projeto: quem garante é um índice único do banco, e aqui o erro dele vira mensagem. */
export async function iniciarSprint(ctx: Contexto, ator: Usuario, sprintId: string) {
  const sprint = await exigirAcessoASprint(ctx, ator, sprintId);
  await exigirTimeEmProjetoAtivo(ctx, ator, sprint.projetoId);

  let iniciadas;
  try {
    iniciadas = await ctx.db
      .update(sprints)
      .set({ situacao: "ativa" })
      .where(and(eq(sprints.id, sprintId), eq(sprints.situacao, "planejada")))
      .returning({ id: sprints.id });
  } catch (erro) {
    // 23505: violação de unicidade, aqui a do índice sprints_uma_ativa_por_projeto
    const codigo = (erro as { cause?: { code?: string } }).cause?.code;
    if (codigo === "23505") throw new ErroDeNegocio("Já existe uma Sprint ativa neste Projeto.");
    throw erro;
  }
  if (!iniciadas.length) throw new ErroDeNegocio("Só uma Sprint planejada pode ser iniciada.");
}

/**
 * Encerra a Sprint ativa. Os Itens não concluídos voltam ao Backlog com o status
 * que tinham; os concluídos ficam na Sprint, como registro do que ela entregou.
 * Os Chamados com Itens nela são recalculados na mesma transação.
 */
export async function encerrarSprint(ctx: Contexto, ator: Usuario, sprintId: string) {
  const sprint = await exigirAcessoASprint(ctx, ator, sprintId);
  await exigirTimeEmProjetoAtivo(ctx, ator, sprint.projetoId);

  await comRecalculo(
    ctx,
    ator,
    async (tx) => {
      // com a Sprint travada, ninguém põe Item nela nem muda o status de um Item dela até o encerramento terminar
      await travarSprints(tx, [sprintId], "update");
      const afetados = await tx
        .selectDistinct({ chamadoId: itens.chamadoId })
        .from(itens)
        .where(and(eq(itens.sprintId, sprintId), isNotNull(itens.chamadoId)));
      return afetados.map((linha) => linha.chamadoId);
    },
    async (tx) => {
      // a condição vai no UPDATE: de dois encerramentos simultâneos, só um passa
      const encerradas = await tx
        .update(sprints)
        .set({ situacao: "encerrada" })
        .where(and(eq(sprints.id, sprintId), eq(sprints.situacao, "ativa")))
        .returning({ id: sprints.id });
      if (!encerradas.length) throw new ErroDeNegocio("Só a Sprint ativa pode ser encerrada.");

      // Itens cancelados ficam onde estão: não são trabalho a retomar
      await tx
        .update(itens)
        .set({ sprintId: null })
        .where(
          and(eq(itens.sprintId, sprintId), ne(itens.status, "concluido"), isNull(itens.canceladoEm)),
        );
    },
  );
}

/** Leva o Item para uma Sprint planejada ou ativa do Projeto, ou de volta ao Backlog (`sprintId` nulo). */
export async function moverItemParaSprint(
  ctx: Contexto,
  ator: Usuario,
  itemId: string,
  sprintId: string | null,
) {
  const item = await exigirAcessoAoItem(ctx, ator, itemId);
  await exigirTimeEmProjetoAtivo(ctx, ator, item.projetoId);
  if (item.canceladoEm) throw new ErroDeNegocio(ITEM_CANCELADO);
  recusarSeItemConcluido(item, "mudar de Sprint");

  if (sprintId) {
    const [sprint] = ehId(sprintId)
      ? await ctx.db
          .select({ situacao: sprints.situacao })
          .from(sprints)
          .where(and(eq(sprints.id, sprintId), eq(sprints.projetoId, item.projetoId)))
      : [];
    if (!sprint) throw new NaoEncontrado("Sprint", true);
    if (sprint.situacao === "encerrada") {
      throw new ErroDeNegocio("Uma Sprint encerrada não recebe Itens.");
    }
  }

  await comRecalculo(
    ctx,
    ator,
    async (tx) => {
      // a Sprint de origem e a de destino ficam travadas contra o encerramento
      await travarSprints(tx, [item.sprintId, sprintId], "share");
      return [item.chamadoId];
    },
    async (tx) => {
      await recusarSeItemConcluidoAgora(tx, itemId, "mudar de Sprint");
      if (sprintId) {
        // relida com a trava: pode ter sido encerrada desde a checagem acima
        const [destino] = await tx
          .select({ situacao: sprints.situacao })
          .from(sprints)
          .where(eq(sprints.id, sprintId));
        if (destino?.situacao === "encerrada") {
          throw new ErroDeNegocio("Uma Sprint encerrada não recebe Itens.");
        }
      }
      const movidos = await tx
        .update(itens)
        .set({ sprintId })
        .where(and(eq(itens.id, itemId), isNull(itens.canceladoEm)))
        .returning({ id: itens.id });
      if (!movidos.length) throw new ErroDeNegocio(ITEM_CANCELADO);
    },
  );
}

const ordemDaSituacao = { ativa: 0, planejada: 1, encerrada: 2 };

/** Sprints do Projeto com seus Itens: a ativa primeiro, depois as planejadas e as encerradas, cada grupo por número. */
export async function listarSprints(ctx: Contexto, ator: Usuario, projetoId: string) {
  await exigirTimeNoProjeto(ctx, ator, projetoId);
  const lista = await ctx.db
    .select({
      id: sprints.id,
      numero: sprints.numero,
      nome: sprints.nome,
      inicio: sprints.inicio,
      fim: sprints.fim,
      situacao: sprints.situacao,
    })
    .from(sprints)
    .where(eq(sprints.projetoId, projetoId))
    .orderBy(asc(sprints.inicio), asc(sprints.numero));
  lista.sort((a, b) => ordemDaSituacao[a.situacao] - ordemDaSituacao[b.situacao]);

  const linhas = lista.length
    ? await ctx.db
        .select({
          id: itens.id,
          sprintId: itens.sprintId,
          titulo: itens.titulo,
          tipo: itens.tipo,
          status: itens.status,
          pontos: itens.pontos,
          responsavel: usuarios.nome,
          chamadoId: chamados.id,
          chamadoNumero: chamados.numero,
          chamadoTitulo: chamados.titulo,
        })
        .from(itens)
        .leftJoin(usuarios, eq(usuarios.id, itens.responsavelId))
        .leftJoin(chamados, eq(chamados.id, itens.chamadoId))
        .where(
          and(
            inArray(
              itens.sprintId,
              lista.map((sprint) => sprint.id),
            ),
            isNull(itens.canceladoEm),
          ),
        )
        .orderBy(asc(itens.ordem), asc(itens.criadoEm))
    : [];

  return lista.map((sprint) => ({
    ...sprint,
    itens: linhas
      .filter((linha) => linha.sprintId === sprint.id)
      .map((linha) => ({
        id: linha.id,
        titulo: linha.titulo,
        tipo: linha.tipo,
        status: linha.status,
        pontos: linha.pontos,
        responsavel: linha.responsavel,
        chamado:
          linha.chamadoId && linha.chamadoTitulo && linha.chamadoNumero !== null
            ? { id: linha.chamadoId, numero: linha.chamadoNumero, titulo: linha.chamadoTitulo }
            : null,
      })),
  }));
}
