import { expect, test } from "vitest";
import { derivarStatus, type ItemParaDerivacao } from "./derivacao";

const item = (
  status: ItemParaDerivacao["status"],
  fimDaSprint: string | null = null,
  cancelado = false,
): ItemParaDerivacao => ({ status, fimDaSprint, cancelado });

const cancelado = (status: ItemParaDerivacao["status"], fimDaSprint: string | null = null) =>
  item(status, fimDaSprint, true);

test.each([
  // a parte manual que não é Em análise passa direto, tenha Itens ou não
  ["Aberto, sem Itens", "aberto", [], "aberto", null],
  ["Recusado, sem Itens", "recusado", [], "recusado", null],
  ["Recusado, com Item em Sprint", "recusado", [item("em_andamento", "2026-02-13")], "recusado", null],

  ["sem Itens", "em_analise", [], "em_analise", null],
  ["Itens só no Backlog", "em_analise", [item("a_fazer"), item("a_fazer")], "em_analise", null],

  ["um Item em Sprint", "em_analise", [item("a_fazer", "2026-02-13"), item("a_fazer")], "planejado", "2026-02-13"],
  [
    "Itens em Sprints diferentes: vale a mais distante",
    "em_analise",
    [item("a_fazer", "2026-02-13"), item("a_fazer", "2026-02-27")],
    "planejado",
    "2026-02-27",
  ],

  ["um Item em andamento", "em_analise", [item("em_andamento", "2026-02-13"), item("a_fazer")], "em_desenvolvimento", "2026-02-13"],
  ["um Item em revisão", "em_analise", [item("em_revisao", "2026-02-13")], "em_desenvolvimento", "2026-02-13"],
  [
    "um concluído e outro ainda no Backlog: em desenvolvimento, sem previsão",
    "em_analise",
    [item("concluido", "2026-02-13"), item("a_fazer")],
    "em_desenvolvimento",
    null,
  ],
  [
    "a previsão ignora a Sprint de Item já concluído",
    "em_analise",
    [item("concluido", "2026-03-27"), item("em_andamento", "2026-02-13")],
    "em_desenvolvimento",
    "2026-02-13",
  ],

  ["todos concluídos", "em_analise", [item("concluido", "2026-02-13"), item("concluido", "2026-02-27")], "concluido", null],

  ["só Itens cancelados: como se não tivesse Itens", "em_analise", [cancelado("em_andamento", "2026-02-13")], "em_analise", null],
  [
    "cancelado em Sprint não planeja o Chamado",
    "em_analise",
    [cancelado("a_fazer", "2026-02-13"), item("a_fazer")],
    "em_analise",
    null,
  ],
  [
    "cancelado não impede a conclusão",
    "em_analise",
    [item("concluido", "2026-02-13"), cancelado("a_fazer")],
    "concluido",
    null,
  ],
  [
    "a previsão ignora a Sprint de Item cancelado",
    "em_analise",
    [item("a_fazer", "2026-02-13"), cancelado("a_fazer", "2026-03-27")],
    "planejado",
    "2026-02-13",
  ],
] as const)("%s", (_caso, situacao, itens, status, previsao) => {
  expect(derivarStatus(situacao, [...itens])).toEqual({ status, previsao });
});
