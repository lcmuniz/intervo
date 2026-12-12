import type { StatusDoItem, TipoDeItem } from "@/db/esquema";

export const nomeDoTipoDeItem: Record<TipoDeItem, string> = {
  historia: "História",
  defeito: "Defeito",
  tarefa_tecnica: "Tarefa técnica",
};

export const nomeDoStatusDoItem: Record<StatusDoItem, string> = {
  a_fazer: "A fazer",
  em_andamento: "Em andamento",
  em_revisao: "Em revisão",
  concluido: "Concluído",
};

/** Tom do selo de cada status de Item (ver Selo em status.tsx). */
export const tomDoStatusDoItem = {
  a_fazer: "neutro",
  em_andamento: "andamento",
  em_revisao: "info",
  concluido: "sucesso",
} as const;

export const pontosPorExtenso = (pontos: number) => `${pontos} ${pontos === 1 ? "ponto" : "pontos"}`;
