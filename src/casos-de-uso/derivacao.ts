import type { chamados, StatusDoItem } from "@/db/esquema";

/** A parte do status que alguém decide, na Triagem. */
export type SituacaoManual = (typeof chamados.situacao.enumValues)[number];

/** O Status do chamado que o negócio vê. De Planejado em diante ninguém o escolhe: ele decorre dos Itens (ADR 0001). */
export type StatusDoChamado =
  | SituacaoManual
  | "planejado"
  | "em_desenvolvimento"
  | "em_homologacao"
  | "concluido";

export const statusDoChamado = [
  "recebido",
  "aberto",
  "em_analise",
  "planejado",
  "em_desenvolvimento",
  "em_homologacao",
  "concluido",
  "recusado",
  "cancelado",
] as const satisfies readonly StatusDoChamado[];

/** Como cada status aparece para as pessoas, na tela e nos e-mails. */
export const nomeDoStatus: Record<StatusDoChamado, string> = {
  recebido: "Recebido",
  aberto: "Aberto",
  em_analise: "Em análise",
  planejado: "Planejado",
  em_desenvolvimento: "Em desenvolvimento",
  em_homologacao: "Em homologação",
  concluido: "Concluído",
  recusado: "Recusado",
  cancelado: "Cancelado",
};

export type ItemParaDerivacao = {
  status: StatusDoItem;
  cancelado: boolean;
  /** Último dia da Sprint do Item, como AAAA-MM-DD, ou null se ele está no Backlog. */
  fimDaSprint: string | null;
};

/**
 * Status do chamado e Previsão a partir da parte manual e dos Itens vinculados.
 * Função pura: é a única fonte dessa regra, para a tela, a lista e a Linha do tempo.
 */
export type StatusEPrevisao = { status: StatusDoChamado; previsao: string | null };

export function derivarStatus(
  situacao: SituacaoManual,
  itens: ItemParaDerivacao[],
  /** O negócio já aceitou a entrega. Só conta enquanto todos os Itens seguem concluídos. */
  homologado = false,
): StatusEPrevisao {
  // Recebido espera o Repasse, Aberto e Recusado são resultado da Triagem, Cancelado é decisão do negócio: nenhum depende de Itens
  if (situacao !== "em_analise") return { status: situacao, previsao: null };

  const validos = itens.filter((item) => !item.cancelado);
  if (validos.length > 0 && validos.every((item) => item.status === "concluido")) {
    // o trabalho do Time acabou; quem encerra o Chamado é o negócio, ao aceitar a entrega
    return { status: homologado ? "concluido" : "em_homologacao", previsao: null };
  }

  // fim da Sprint mais distante entre os Itens que ainda faltam. AAAA-MM-DD ordena como texto.
  // Itens pendentes ainda no Backlog não entram na conta: a Previsão vale para o que já foi planejado.
  const previsao =
    validos
      .filter((item) => item.status !== "concluido" && item.fimDaSprint)
      .map((item) => item.fimDaSprint!)
      .sort()
      .at(-1) ?? null;

  if (validos.some((item) => item.status !== "a_fazer")) {
    return { status: "em_desenvolvimento", previsao };
  }
  if (validos.some((item) => item.fimDaSprint)) return { status: "planejado", previsao };
  return { status: "em_analise", previsao: null };
}

const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

/** Dias somados ao fim da Sprint, na Previsão do Solicitante externo, para a Homologação. */
export const FOLGA_PARA_HOMOLOGACAO_EM_DIAS = 7;

/**
 * Previsão como o Solicitante externo a vê: o fim da Sprint mais uma semana para a Homologação,
 * e só a quinzena, nunca o dia, porque a data muda quando Itens trocam de Sprint.
 * `previsao` e `hoje` em AAAA-MM-DD; o ano só aparece quando não é o de hoje.
 */
export function previsaoAproximada(previsao: string, hoje: string) {
  const data = new Date(`${previsao}T00:00:00Z`);
  data.setUTCDate(data.getUTCDate() + FOLGA_PARA_HOMOLOGACAO_EM_DIAS);
  const [ano, mes, dia] = [data.getUTCFullYear(), data.getUTCMonth() + 1, data.getUTCDate()];
  const quinzena = dia <= 15 ? "primeira" : "segunda";
  const doAno = ano === Number(hoje.slice(0, 4)) ? "" : ` de ${ano}`;
  return `${quinzena} quinzena de ${MESES[mes - 1]}${doAno}`;
}
