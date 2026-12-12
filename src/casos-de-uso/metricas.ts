import { and, asc, eq, isNotNull, isNull } from "drizzle-orm";
import { chamados, itens, sprints, type TipoDeChamado } from "@/db/esquema";
import type { Usuario } from "./acesso";
import type { Contexto } from "./contexto";
import { exigirTimeNoProjeto } from "./itens";

const UM_DIA_MS = 24 * 60 * 60 * 1000;
// as Sprints são dias de calendário da organização; a conclusão é um instante
const diaEmSaoPaulo = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });
export const diaDoInstante = (instante: Date) => diaEmSaoPaulo.format(instante);

/** Pontos concluídos em cada Sprint encerrada. Itens sem pontos são contados à parte. */
export function velocidade(
  lista: { nome: string; itens: { pontos: number | null }[] }[],
) {
  return lista.map(({ nome, itens: daSprint }) => ({
    nome,
    pontos: daSprint.reduce((soma, item) => soma + (item.pontos ?? 0), 0),
    semPontos: daSprint.filter((item) => item.pontos === null).length,
  }));
}

function diasEntre(inicio: string, fim: string) {
  const dias: string[] = [];
  for (let dia = new Date(`${inicio}T00:00:00Z`); dia <= new Date(`${fim}T00:00:00Z`); ) {
    dias.push(dia.toISOString().slice(0, 10));
    dia = new Date(dia.getTime() + UM_DIA_MS);
  }
  return dias;
}

/**
 * Pontos restantes ao fim de cada dia da Sprint, de início a fim. Dias depois de hoje ficam
 * sem valor. Só entram Itens com pontos; um Item concluído sem data (de antes da coluna
 * `concluido_em`) não entra, porque não se sabe em que dia ele saiu.
 */
export function pontosRestantes(
  sprint: { inicio: string; fim: string },
  daSprint: { pontos: number | null; concluido: boolean; concluidoEm: Date | null }[],
  hoje: string,
) {
  const contados = daSprint.filter(
    (item): item is typeof item & { pontos: number } =>
      item.pontos !== null && !(item.concluido && item.concluidoEm === null),
  );
  const total = contados.reduce((soma, item) => soma + item.pontos, 0);
  const dias = diasEntre(sprint.inicio, sprint.fim);
  return {
    total,
    dias: dias.map((dia, i) => ({
      dia,
      ideal: dias.length > 1 ? total * (1 - i / (dias.length - 1)) : 0,
      restantes:
        dia > hoje
          ? null
          : total -
            contados
              .filter((item) => item.concluidoEm && diaDoInstante(item.concluidoEm) <= dia)
              .reduce((soma, item) => soma + item.pontos, 0),
    })),
  };
}

/** Percentil com interpolação linear entre as posições vizinhas (como PERCENTIL.INC). */
export function percentil(valores: number[], p: number) {
  if (!valores.length) return null;
  const ordenados = [...valores].sort((a, b) => a - b);
  const posicao = (ordenados.length - 1) * p;
  const abaixo = Math.floor(posicao);
  const acima = Math.ceil(posicao);
  return ordenados[abaixo] + (ordenados[acima] - ordenados[abaixo]) * (posicao - abaixo);
}

/** Dias da abertura até a entrega para homologação, em mediana e percentil 85, por tipo de Chamado. */
export function tempoDeCiclo(lista: { tipo: TipoDeChamado; abertoEm: Date; homologadoEm: Date }[]) {
  const porTipo = Map.groupBy(lista, (chamado) => chamado.tipo);
  return [...porTipo.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([tipo, doTipo]) => {
      const dias = doTipo.map((c) => (c.homologadoEm.getTime() - c.abertoEm.getTime()) / UM_DIA_MS);
      return { tipo, quantidade: dias.length, mediana: percentil(dias, 0.5)!, p85: percentil(dias, 0.85)! };
    });
}

/** Métricas do Projeto, só para o Time. */
/** Média das notas dadas na Homologação; Chamados aceitos sem nota ficam de fora. */
export function notaMedia(notas: (number | null)[]) {
  const dadas = notas.filter((nota): nota is number => nota !== null);
  return dadas.length
    ? { media: dadas.reduce((soma, nota) => soma + nota, 0) / dadas.length, quantidade: dadas.length }
    : null;
}

export async function obterMetricas(ctx: Contexto, ator: Usuario, projetoId: string) {
  await exigirTimeNoProjeto(ctx, ator, projetoId);
  const [lista, daSprint, entregues] = await Promise.all([
    ctx.db
      .select({ id: sprints.id, nome: sprints.nome, situacao: sprints.situacao, inicio: sprints.inicio, fim: sprints.fim })
      .from(sprints)
      .where(eq(sprints.projetoId, projetoId))
      .orderBy(asc(sprints.numero)),
    ctx.db
      .select({ sprintId: itens.sprintId, pontos: itens.pontos, status: itens.status, concluidoEm: itens.concluidoEm })
      .from(itens)
      .where(and(eq(itens.projetoId, projetoId), isNotNull(itens.sprintId), isNull(itens.canceladoEm))),
    ctx.db
      .select({
        tipo: chamados.tipo,
        abertoEm: chamados.abertoEm,
        homologadoEm: chamados.homologadoEm,
        nota: chamados.notaDaAvaliacao,
      })
      .from(chamados)
      .where(and(eq(chamados.projetoId, projetoId), isNotNull(chamados.homologadoEm))),
  ]);
  const itensDa = (sprintId: string) => daSprint.filter((item) => item.sprintId === sprintId);
  const ativa = lista.find((sprint) => sprint.situacao === "ativa");
  const hoje = diaDoInstante(ctx.agora());

  return {
    velocidade: velocidade(
      lista
        .filter((sprint) => sprint.situacao === "encerrada")
        .map((sprint) => ({ nome: sprint.nome, itens: itensDa(sprint.id) })),
    ),
    pontosRestantes: ativa && {
      nome: ativa.nome,
      ...pontosRestantes(
        ativa,
        itensDa(ativa.id).map((item) => ({ ...item, concluido: item.status === "concluido" })),
        hoje,
      ),
    },
    tempoDeCiclo: tempoDeCiclo(
      entregues.map((chamado) => ({ ...chamado, homologadoEm: chamado.homologadoEm! })),
    ),
    notaMedia: notaMedia(entregues.map((chamado) => chamado.nota)),
  };
}
