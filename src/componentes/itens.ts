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
