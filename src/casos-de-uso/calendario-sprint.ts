export const DURACAO_MINIMA_DA_SPRINT_EM_SEMANAS = 1;
export const DURACAO_MAXIMA_DA_SPRINT_EM_SEMANAS = 12;

export const diasDaSemana = [
  { valor: 0, nome: "Domingo" },
  { valor: 1, nome: "Segunda-feira" },
  { valor: 2, nome: "Terça-feira" },
  { valor: 3, nome: "Quarta-feira" },
  { valor: 4, nome: "Quinta-feira" },
  { valor: 5, nome: "Sexta-feira" },
  { valor: 6, nome: "Sábado" },
] as const;

export type DiaDaSemana = (typeof diasDaSemana)[number]["valor"];

export const nomeDoDiaDaSemana = (dia: number) =>
  diasDaSemana.find((item) => item.valor === dia)?.nome ?? "Segunda-feira";

/** AAAA-MM-DD que existe no calendário, em um ano plausível: 2026-02-30 e 0000-01-01 não passam. */
export function ehDia(texto: string) {
  if (!/^(19|2\d)\d{2}-\d{2}-\d{2}$/.test(texto)) return false;
  const data = new Date(`${texto}T00:00:00Z`);
  // mês 13 dá data inválida; dia 30 de fevereiro "transborda" para março
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === texto;
}

export function adicionarDias(diaIso: string, dias: number): string {
  const data = new Date(`${diaIso}T00:00:00Z`);
  data.setUTCDate(data.getUTCDate() + dias);
  return data.toISOString().slice(0, 10);
}

export function diaDaSemanaDe(diaIso: string): DiaDaSemana {
  return new Date(`${diaIso}T00:00:00Z`).getUTCDay() as DiaDaSemana;
}

/**
 * Calcula a data de término sugerida a partir do início e da duração em semanas.
 * Para semanas completas iniciadas na segunda-feira (ou domingo), evita encerrar
 * no fim de semana, fechando na sexta-feira da última semana.
 */
export function calcularFimDaSprint(inicio: string, duracaoEmSemanas: number): string {
  const fimBruto = adicionarDias(inicio, duracaoEmSemanas * 7 - 1);
  const diaSemanaFim = diaDaSemanaDe(fimBruto);
  if (diaSemanaFim === 0) return adicionarDias(fimBruto, -2);
  if (diaSemanaFim === 6) return adicionarDias(fimBruto, -1);
  return fimBruto;
}

/**
 * Sugere início e fim da próxima Sprint.
 * Quando já existe uma Sprint anterior, começa na próxima ocorrência do dia da
 * semana configurado estritamente após o fim da Sprint anterior (ex.: fim na
 * quinta + início configurado para segunda => pula a sexta e começa na segunda).
 * Sem Sprint anterior, usa a próxima ocorrência a partir de `hoje` (inclusive).
 */
export function sugerirDatasDaProximaSprint(params: {
  ultimaSprintFim: string | null;
  hoje: string;
  duracaoEmSemanas: number;
  diaDeInicio: number;
}): { inicio: string; fim: string } {
  const base = params.ultimaSprintFim ? adicionarDias(params.ultimaSprintFim, 1) : params.hoje;
  const avanco = (params.diaDeInicio - diaDaSemanaDe(base) + 7) % 7;
  const inicio = adicionarDias(base, avanco);
  const fim = calcularFimDaSprint(inicio, params.duracaoEmSemanas);
  return { inicio, fim };
}

export const nomeDaSprint = (numero: number) => `Sprint #${numero}`;
