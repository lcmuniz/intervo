import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { AcessoNegado } from "./contexto";
import { editarItem } from "./itens";
import {
  pontosRestantes,
  diaDoInstante,
  notaMedia,
  obterMetricas,
  percentil,
  tempoDeCiclo,
  velocidade,
} from "./metricas";
import { mudarStatusDoItem } from "./quadro";
import { criarSprint, encerrarSprint, iniciarSprint, moverItemParaSprint } from "./sprints";

const { ctx, enviados } = contextoDeTeste();
const { administrador, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, item } = cenario(ctx, administrador);

test("velocidade soma os pontos e conta à parte os Itens sem pontos", () => {
  expect(
    velocidade([
      { nome: "Sprint #1", itens: [{ pontos: 3 }, { pontos: 5 }, { pontos: null }] },
      { nome: "Sprint #2", itens: [] },
    ]),
  ).toEqual([
    { nome: "Sprint #1", pontos: 8, semPontos: 1 },
    { nome: "Sprint #2", pontos: 0, semPontos: 0 },
  ]);
});

// 21h de 03/03 em Brasília já é 04/03 em UTC: o dia conta pelo fuso da organização
const em = (texto: string) => new Date(texto);
test.each([
  {
    caso: "conclusões ao longo dos dias, futuro sem valor",
    itens: [
      { pontos: 5, concluido: true, concluidoEm: em("2026-03-03T12:00:00-03:00") },
      { pontos: 3, concluido: true, concluidoEm: em("2026-03-03T21:00:00-03:00") },
      { pontos: 2, concluido: false, concluidoEm: null },
    ],
    hoje: "2026-03-04",
    restantes: [10, 2, 2, null],
  },
  {
    caso: "sem pontos ou concluído sem data não entra",
    itens: [
      { pontos: null, concluido: true, concluidoEm: em("2026-03-02T12:00:00-03:00") },
      { pontos: 8, concluido: true, concluidoEm: null },
      { pontos: 4, concluido: false, concluidoEm: null },
    ],
    hoje: "2026-03-10",
    restantes: [4, 4, 4, 4],
  },
])("pontos restantes: $caso", ({ itens, hoje, restantes }) => {
  const resultado = pontosRestantes({ inicio: "2026-03-02", fim: "2026-03-05" }, itens, hoje);
  expect(resultado.dias.map((dia) => dia.restantes)).toEqual(restantes);
  expect(resultado.dias[0].ideal).toBe(resultado.total);
  expect(resultado.dias.at(-1)!.ideal).toBe(0);
});

test.each([
  [[], 0.5, null],
  [[4], 0.85, 4],
  [[1, 3], 0.5, 2],
  [[10, 1, 2, 3, 4], 0.5, 3],
  [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.85, 8.65],
])("percentil de %o em %s é %s", (valores, p, esperado) => {
  const resultado = percentil(valores, p);
  if (esperado === null) expect(resultado).toBeNull();
  else expect(resultado).toBeCloseTo(esperado);
});

test("tempo de ciclo por tipo, em dias", () => {
  const aberto = em("2026-03-01T00:00:00Z");
  const depois = (dias: number) => new Date(aberto.getTime() + dias * 86_400_000);
  expect(
    tempoDeCiclo([
      { tipo: "problema", abertoEm: aberto, homologadoEm: depois(2) },
      { tipo: "problema", abertoEm: aberto, homologadoEm: depois(4) },
      { tipo: "funcionalidade", abertoEm: aberto, homologadoEm: depois(10) },
    ]),
  ).toEqual([
    { tipo: "funcionalidade", quantidade: 1, mediana: 10, p85: 10 },
    { tipo: "problema", quantidade: 2, mediana: 3, p85: 3.7 },
  ]);
});

test("as métricas usam a data de conclusão gravada pelo Quadro, e só o Time as vê", async () => {
  const davi = await desenvolvedor("Davi");
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", davi, nina);
  const a = await item(projeto.id, "A");
  const b = await item(projeto.id, "B");
  for (const [id, pontos] of [[a, 3], [b, 5]] as const) {
    await editarItem(ctx, davi, id, { titulo: id === a ? "A" : "B", descricao: "", tipo: "historia", pontos });
  }
  const hoje = diaDoInstante(ctx.agora());
  const sprint = await criarSprint(ctx, davi, { projetoId: projeto.id, inicio: hoje, fim: hoje });
  await moverItemParaSprint(ctx, davi, a, sprint.id);
  await moverItemParaSprint(ctx, davi, b, sprint.id);
  await iniciarSprint(ctx, davi, sprint.id);
  await mudarStatusDoItem(ctx, davi, a, "concluido");

  expect((await obterMetricas(ctx, davi, projeto.id)).pontosRestantes).toMatchObject({
    total: 8,
    dias: [{ dia: hoje, restantes: 5 }],
  });
  await encerrarSprint(ctx, davi, sprint.id);
  expect((await obterMetricas(ctx, davi, projeto.id)).velocidade).toEqual([
    { nome: "Sprint #1", pontos: 3, semPontos: 0 },
  ]);
  await expect(obterMetricas(ctx, nina, projeto.id)).rejects.toThrow(AcessoNegado);
});

test("a nota média ignora os aceites sem nota", () => {
  expect(notaMedia([5, null, 4, 3])).toEqual({ media: 4, quantidade: 3 });
  expect(notaMedia([null])).toBeNull();
});
