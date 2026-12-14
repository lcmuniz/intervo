import { expect, test } from "vitest";
import { clienteDaApi } from "../../testes/api";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";

const { ctx, enviados } = contextoDeTeste();
const { administrador, gerente, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, chamadoAceito, item } = cenario(ctx, administrador);
const { tokenDe, chamar } = clienteDaApi(ctx);

test("o Time conduz a Sprint pela API: cria, põe Itens, inicia, move no Quadro e encerra", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const gil = await gerente();
  const projeto = await projetoCom("Portal", nina, davi, gil);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const itemId = await item(projeto.id, "Corrigir boleto", chamadoId);
  const doGil = await tokenDe(gil);
  const doDavi = await tokenDe(davi);

  const criada = await chamar(doGil, "POST", `/projetos/${projeto.id}/sprints`, { inicio: "2026-02-02", fim: "2026-02-13" });
  expect(criada).toMatchObject({ status: 201, corpo: { id: expect.any(String), numero: 1 } });
  const sprintId = criada.corpo.id;
  expect((await chamar(doGil, "PATCH", `/sprints/${sprintId}`, { nome: "Boletos" })).status).toBe(200);
  expect((await chamar(doGil, "PATCH", `/sprints/${sprintId}`, { fim: "2026-02-20" })).status).toBe(422);
  expect((await chamar(doGil, "PATCH", `/sprints/${sprintId}`, { inicio: "2026-02-02", fim: "2026-02-20" })).status).toBe(200);

  expect((await chamar(doGil, "POST", `/itens/${itemId}/sprint`, {})).status).toBe(422);
  expect((await chamar(doGil, "POST", `/itens/${itemId}/sprint`, { sprintId })).status).toBe(200);
  expect((await chamar(doGil, "POST", `/sprints/${sprintId}/iniciar`)).status).toBe(200);
  const { corpo: sprints } = await chamar(doGil, "GET", `/projetos/${projeto.id}/sprints`);
  expect(sprints).toEqual([expect.objectContaining({ id: sprintId, nome: "Boletos", fim: "2026-02-20", situacao: "ativa" })]);

  // o Desenvolvedor move no Quadro
  expect(await chamar(doDavi, "POST", `/itens/${itemId}/status`, { status: "em_andamento" })).toEqual({
    status: 200,
    corpo: { bloqueadoPor: [] },
  });
  expect((await chamar(doDavi, "POST", `/itens/${itemId}/status`, { status: "pronto" })).status).toBe(422);
  const { corpo: quadro } = await chamar(doDavi, "GET", `/projetos/${projeto.id}/quadro`);
  expect(quadro.colunas.em_andamento).toEqual([expect.objectContaining({ id: itemId })]);
  expect((await chamar(doDavi, "POST", `/itens/${itemId}/status`, { status: "concluido" })).status).toBe(200);
  expect((await chamar(doGil, "GET", `/chamados/${chamadoId}`)).corpo.status).toBe("em_homologacao");

  expect((await chamar(doGil, "POST", `/sprints/${sprintId}/encerrar`)).status).toBe(200);
  expect((await chamar(doGil, "GET", `/projetos/${projeto.id}/metricas`)).status).toBe(200);
  // o negócio vê o Progresso da sprint, mas não as Sprints nem o Quadro
  const daNina = await tokenDe(nina);
  expect((await chamar(daNina, "GET", `/projetos/${projeto.id}/progresso`)).corpo.encerradas).toEqual([
    expect.objectContaining({ nome: "Boletos" }),
  ]);
  for (const caminho of ["sprints", "quadro", "metricas"]) {
    expect((await chamar(daNina, "GET", `/projetos/${projeto.id}/${caminho}`)).status, caminho).toBe(404);
  }
  expect((await chamar(daNina, "POST", `/projetos/${projeto.id}/sprints`, {})).status).toBe(404);
});

test("cancelar a Sprint devolve os Itens ao Backlog; null tira o Item da Sprint", async () => {
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", davi);
  const [primeiro, segundo] = [await item(projeto.id, "Primeiro"), await item(projeto.id, "Segundo")];
  const token = await tokenDe(davi);
  const { corpo: sprint } = await chamar(token, "POST", `/projetos/${projeto.id}/sprints`, {});
  await chamar(token, "POST", `/itens/${primeiro}/sprint`, { sprintId: sprint.id });
  await chamar(token, "POST", `/itens/${segundo}/sprint`, { sprintId: sprint.id });

  expect((await chamar(token, "POST", `/itens/${segundo}/sprint`, { sprintId: null })).status).toBe(200);
  expect((await chamar(token, "POST", `/sprints/${sprint.id}/cancelar`)).status).toBe(200);
  const { corpo: backlog } = await chamar(token, "GET", `/projetos/${projeto.id}/backlog`);
  expect(backlog.map((i: { id: string }) => i.id).sort()).toEqual([primeiro, segundo].sort());
});
