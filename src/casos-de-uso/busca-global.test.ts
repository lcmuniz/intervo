import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import type { Usuario } from "./acesso";
import { abrirChamado, buscarChamados, LIMITE_DA_BUSCA_GLOBAL } from "./chamados";
import { arquivarProjeto } from "./projetos";

const { ctx, enviados } = contextoDeTeste();
const { administrador, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom } = cenario(ctx, administrador);

const abrir = (ator: Usuario, projetoId: string, titulo: string, descricao = "Sem detalhes.") =>
  abrirChamado(ctx, ator, { projetoId, titulo, descricao, tipo: "problema", urgencia: "media" });
const achados = async (ator: Usuario, termo: string) =>
  (await buscarChamados(ctx, ator, termo)).map((c) => `${c.projeto} #${c.numero} ${c.titulo}`);

test("busca no título e na descrição em todos os Projetos alcançados, agrupando por Projeto", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const portal = await projetoCom("Portal", nina);
  const arrecadacao = await projetoCom("Arrecadação", nina);
  const bia = await usuarioDeNegocio("Bia");
  const alheio = await projetoCom("Alheio", bia);
  await abrir(nina, portal.id, "Guia não emite");
  await abrir(nina, portal.id, "Tela lenta", "A guia demora a abrir.");
  await abrir(nina, arrecadacao.id, "GUIA duplicada");
  await abrir(nina, arrecadacao.id, "Relatório vazio");
  await abrir(bia, alheio.id, "Guia de outro Projeto");

  expect(await achados(nina, "  guia ")).toEqual([
    "Arrecadação #1 GUIA duplicada",
    "Portal #2 Tela lenta",
    "Portal #1 Guia não emite",
  ]);
});

test('"#N" procura só pelo número, em cada Projeto alcançado', async () => {
  const nina = await usuarioDeNegocio("Nina");
  const portal = await projetoCom("Portal", nina);
  const arrecadacao = await projetoCom("Arrecadação", nina);
  await abrir(nina, portal.id, "Primeiro do Portal");
  await abrir(nina, portal.id, "Fala do #1");
  await abrir(nina, arrecadacao.id, "Primeiro da Arrecadação");

  expect(await achados(nina, "#2")).toEqual(["Portal #2 Fala do #1"]);
  expect(await achados(nina, "#1")).toEqual([
    "Arrecadação #1 Primeiro da Arrecadação",
    "Portal #1 Primeiro do Portal",
  ]);
  expect(await achados(nina, "#abc")).toEqual([]);
  expect(await achados(nina, "#99999999999")).toEqual([]);
});

test("Projeto arquivado e termo vazio ficam de fora; % e _ são texto", async () => {
  const davi = await desenvolvedor("Davi");
  const nina = await usuarioDeNegocio("Nina");
  const admin = await administrador();
  const portal = await projetoCom("Portal", davi, nina);
  const antigo = await projetoCom("Antigo", davi, nina);
  await abrir(nina, portal.id, "Desconto de 10% não aplica");
  await abrir(nina, portal.id, "Desconto de 10 reais");
  await abrir(nina, antigo.id, "Desconto antigo");
  await arquivarProjeto(ctx, admin, antigo.id);

  expect(await achados(davi, "10%")).toEqual(["Portal #1 Desconto de 10% não aplica"]);
  expect(await achados(admin, "desconto antigo")).toEqual([]);
  expect(await achados(davi, "   ")).toEqual([]);
});

test(`a busca volta no máximo ${LIMITE_DA_BUSCA_GLOBAL} Chamados`, async () => {
  const nina = await usuarioDeNegocio("Nina");
  const portal = await projetoCom("Portal", nina);
  for (let i = 0; i <= LIMITE_DA_BUSCA_GLOBAL; i++) await abrir(nina, portal.id, `Erro ${i}`);

  expect(await buscarChamados(ctx, nina, "erro")).toHaveLength(LIMITE_DA_BUSCA_GLOBAL);
});
