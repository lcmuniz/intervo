import { expect, test } from "vitest";
import { clienteDaApi } from "../../testes/api";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";

const { ctx, enviados } = contextoDeTeste();
const { administrador, gerente, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, chamadoAceito, item } = cenario(ctx, administrador);
const { tokenDe, chamar } = clienteDaApi(ctx);

test("o Time cria, edita e cancela Itens, com Épico e Bloqueio, pela API", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const token = await tokenDe(davi);

  const { status, corpo: epico } = await chamar(token, "POST", `/projetos/${projeto.id}/epicos`, { titulo: "Boletos", descricao: "" });
  expect(status).toBe(201);
  const criado = await chamar(token, "POST", `/projetos/${projeto.id}/itens`, {
    titulo: "Corrigir boleto",
    tipo: "defeito",
    chamadoId,
    epicoId: epico.id,
    responsavelId: davi.id,
  });
  expect(criado).toEqual({ status: 201, corpo: { id: expect.any(String), numero: 1 } });
  const { corpo: outro } = await chamar(token, "POST", `/projetos/${projeto.id}/itens`, { titulo: "Revisar layout", tipo: "tarefa_tecnica" });

  // PATCH só muda o que vem; null limpa
  expect((await chamar(token, "PATCH", `/itens/${criado.corpo.id}`, { pontos: 3, responsavelId: null })).status).toBe(200);
  const { corpo: item } = await chamar(token, "GET", `/itens/${criado.corpo.id}`);
  expect(item).toMatchObject({
    titulo: "Corrigir boleto",
    pontos: 3,
    responsavel: null,
    chamado: { id: chamadoId },
    epico: { id: epico.id },
  });
  expect((await chamar(token, "PATCH", `/itens/${criado.corpo.id}`, { pontos: "três" })).status).toBe(422);
  const { corpo: alteracoes } = await chamar(token, "GET", `/itens/${criado.corpo.id}/alteracoes`);
  expect(alteracoes.map((a: { campo: string }) => a.campo)).toEqual(expect.arrayContaining(["pontos", "responsavel"]));

  expect((await chamar(token, "POST", `/itens/${criado.corpo.id}/bloqueios`, { numero: outro.numero })).status).toBe(200);
  expect((await chamar(token, "GET", `/itens/${criado.corpo.id}`)).corpo.bloqueadores).toEqual([
    expect.objectContaining({ id: outro.id, pendente: true }),
  ]);
  expect((await chamar(token, "DELETE", `/itens/${criado.corpo.id}/bloqueios/${outro.id}`)).status).toBe(200);
  expect((await chamar(token, "GET", `/itens/${criado.corpo.id}`)).corpo.bloqueadores).toEqual([]);

  expect((await chamar(token, "GET", `/projetos/${projeto.id}/backlog?epicoId=${epico.id}`)).corpo).toEqual([
    expect.objectContaining({ id: criado.corpo.id }),
  ]);
  expect((await chamar(token, "POST", `/itens/${outro.id}/cancelar`)).status).toBe(200);
  expect((await chamar(token, "GET", `/projetos/${projeto.id}/backlog`)).corpo.map((i: { id: string }) => i.id)).toEqual([criado.corpo.id]);

  expect((await chamar(token, "PATCH", `/epicos/${epico.id}`, { titulo: "Boletos e guias" })).status).toBe(200);
  expect((await chamar(token, "POST", `/epicos/${epico.id}/encerrar`)).status).toBe(200);
  expect((await chamar(token, "GET", `/epicos/${epico.id}`)).corpo).toMatchObject({ titulo: "Boletos e guias", encerrado: true });
  expect((await chamar(token, "POST", `/epicos/${epico.id}/reabrir`)).status).toBe(200);
  expect((await chamar(token, "GET", `/projetos/${projeto.id}/epicos`)).corpo).toEqual([
    expect.objectContaining({ id: epico.id, encerrado: false }),
  ]);
  expect((await chamar(token, "GET", `/projetos/${projeto.id}/responsaveis`)).corpo).toEqual(
    expect.arrayContaining([expect.objectContaining({ id: davi.id })]),
  );
});

test("o Gerente ordena o Backlog; Desenvolvedor não ordena e negócio não vê Itens", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const gil = await gerente();
  const projeto = await projetoCom("Portal", nina, davi, gil);
  const doGil = await tokenDe(gil);
  const criar = async (titulo: string) =>
    (await chamar(doGil, "POST", `/projetos/${projeto.id}/itens`, { titulo, tipo: "tarefa_tecnica" })).corpo.id;
  const primeiro = await criar("Primeiro");
  const segundo = await criar("Segundo");

  expect((await chamar(doGil, "POST", `/itens/${segundo}/ordem`, { movimento: "topo" })).status).toBe(200);
  const ordem = async () => (await chamar(doGil, "GET", `/projetos/${projeto.id}/backlog`)).corpo.map((i: { id: string }) => i.id);
  expect(await ordem()).toEqual([segundo, primeiro]);
  expect((await chamar(doGil, "POST", `/itens/${segundo}/ordem`, { movimento: "lado" })).status).toBe(422);

  expect((await chamar(await tokenDe(davi), "POST", `/itens/${primeiro}/ordem`, { movimento: "topo" })).status).toBe(404);
  const daNina = await tokenDe(nina);
  expect((await chamar(daNina, "GET", `/itens/${primeiro}`)).status).toBe(404);
  expect((await chamar(daNina, "GET", `/projetos/${projeto.id}/backlog`)).status).toBe(404);
  expect((await chamar(daNina, "POST", `/projetos/${projeto.id}/itens`, { titulo: "X", tipo: "tarefa_tecnica" })).status).toBe(404);
  expect((await chamar(daNina, "GET", `/projetos/${projeto.id}/epicos`)).status).toBe(404);
});

test("o Time comenta no Item e corrige o comentário pela API; o negócio não alcança", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const caminho = `/itens/${await item(projeto.id, "Corrigir boleto")}/comentarios`;
  const token = await tokenDe(davi);

  const criado = await chamar(token, "POST", caminho, { texto: "Falta indice." });
  expect(criado).toEqual({ status: 201, corpo: { id: expect.any(String) } });
  expect((await chamar(token, "PATCH", `/comentarios/${criado.corpo.id}`, { texto: "Falta índice." })).status).toBe(200);
  expect((await chamar(token, "GET", caminho)).corpo).toEqual([
    expect.objectContaining({ id: criado.corpo.id, texto: "Falta índice.", autor: "Davi", interno: true }),
  ]);
  expect((await chamar(token, "POST", caminho, {})).status).toBe(422);

  const daNina = await tokenDe(nina);
  expect((await chamar(daNina, "GET", caminho)).status).toBe(404);
  expect((await chamar(daNina, "POST", caminho, { texto: "Oi" })).status).toBe(404);
  expect((await chamar(daNina, "PATCH", `/comentarios/${criado.corpo.id}`, { texto: "Oi" })).status).toBe(404);
});
