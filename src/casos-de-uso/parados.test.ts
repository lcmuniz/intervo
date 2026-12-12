import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { abrirChamado, listarChamados } from "./chamados";
import { AcessoNegado } from "./contexto";
import { configurarLimitesDeParado, diasParado } from "./parados";
import { obterProjeto } from "./projetos";
import { listarChamadosAguardandoTriagem } from "./triagem";

const { ctx, enviados, avancarDias, avancarHoras } = contextoDeTeste();
const { administrador, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, chamadoAceito } = cenario(ctx, administrador);

const DIA = 24 * 60 * 60 * 1000;
const limites = { entrada: 3, homologacao: 5 };
const agora = new Date("2026-03-10T12:00:00Z");
const atras = (dias: number) => new Date(agora.getTime() - dias * DIA);

test.each([
  ["aberto", 3, null],
  ["aberto", 3.01, 3],
  ["recebido", 4.5, 4],
  ["em_homologacao", 5, null],
  ["em_homologacao", 6, 6],
  ["em_analise", 30, null],
  ["concluido", 30, null],
] as const)("%s há %s dias: parado há %s", (status, dias, esperado) => {
  expect(diasParado(status, atras(dias), limites, agora)).toBe(esperado);
});

test("um Chamado Aberto além do limite aparece parado na lista e na Triagem, e sai ao ser aceito", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const abrir = (titulo: string) =>
    abrirChamado(ctx, nina, { projetoId: projeto.id, titulo, descricao: "x", tipo: "problema", urgencia: "media" });
  await abrir("Antigo");
  avancarDias(2);
  await abrir("Recente");
  await chamadoAceito(nina, projeto.id, "Aceito");
  avancarDias(1);
  avancarHoras(1);

  expect(
    (await listarChamados(ctx, admin, projeto.id)).map((c) => [c.titulo, c.paradoHaDias]),
  ).toEqual([
    ["Aceito", null],
    ["Recente", null],
    ["Antigo", 3],
  ]);
  expect((await listarChamados(ctx, admin, projeto.id, { parados: true })).map((c) => c.titulo)).toEqual([
    "Antigo",
  ]);
  // o destaque é de gestão: o negócio não o vê, e o filtro não esconde nada dele
  expect((await listarChamados(ctx, nina, projeto.id)).every((c) => c.paradoHaDias === null)).toBe(true);
  expect(await listarChamados(ctx, nina, projeto.id, { parados: true })).toHaveLength(3);
  expect((await listarChamadosAguardandoTriagem(ctx, admin)).map((c) => [c.titulo, c.paradoHaDias])).toEqual([
    ["Antigo", 3],
    ["Recente", null],
  ]);
});

test("o Gerente muda os limites do Projeto; o Desenvolvedor não", async () => {
  const admin = await administrador();
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", davi);
  expect((await obterProjeto(ctx, admin, projeto.id)).limitesDeParado).toEqual({ entrada: 3, homologacao: 5 });

  await configurarLimitesDeParado(ctx, admin, projeto.id, { entrada: 1, homologacao: 10 });

  expect((await obterProjeto(ctx, admin, projeto.id)).limitesDeParado).toEqual({ entrada: 1, homologacao: 10 });
  await expect(configurarLimitesDeParado(ctx, davi, projeto.id, limites)).rejects.toThrow(AcessoNegado);
  for (const invalido of [{ entrada: 0, homologacao: 5 }, { entrada: 3, homologacao: 2.5 }]) {
    await expect(configurarLimitesDeParado(ctx, admin, projeto.id, invalido)).rejects.toThrow(
      "Os limites de Chamado parado devem ser números inteiros de 1 a 365 dias.",
    );
  }
});
