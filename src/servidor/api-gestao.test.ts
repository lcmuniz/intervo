import { expect, test } from "vitest";
import { clienteDaApi } from "../../testes/api";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";

const { ctx, enviados } = contextoDeTeste();
const { administrador, gerente, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom } = cenario(ctx, administrador);
const { tokenDe, chamar } = clienteDaApi(ctx);

test("o Administrador gere Projetos, vínculos e usuários pela API", async () => {
  const token = await tokenDe(await administrador());

  const { status, corpo: projeto } = await chamar(token, "POST", "/projetos", { nome: "Portal", descricao: "" });
  expect(status).toBe(201);
  expect((await chamar(token, "PATCH", `/projetos/${projeto.id}`, { descricao: "Portal do cliente" })).status).toBe(200);
  expect((await chamar(token, "GET", `/projetos/${projeto.id}`)).corpo).toMatchObject({ nome: "Portal", descricao: "Portal do cliente", publico: false });
  expect((await chamar(token, "PATCH", `/projetos/${projeto.id}`, { publico: true })).status).toBe(200);
  expect((await chamar(token, "PATCH", `/projetos/${projeto.id}`, { nome: "Portal" })).status).toBe(200);
  expect((await chamar(token, "GET", `/projetos/${projeto.id}`)).corpo).toMatchObject({ descricao: "Portal do cliente", publico: true });

  const convite = await chamar(token, "POST", "/usuarios", { email: "bot@exemplo.com", nome: "Agente", papel: "desenvolvedor" });
  expect(convite).toEqual({ status: 201, corpo: { id: expect.any(String) } });
  expect(enviados.at(-1)!.para).toBe("bot@exemplo.com");
  const agenteId = convite.corpo.id;
  expect((await chamar(token, "PATCH", `/usuarios/${agenteId}`, { nome: "Agente de IA" })).status).toBe(200);
  expect((await chamar(token, "PATCH", "/usuarios/nao-existe", { nome: "X" })).status).toBe(404);

  expect((await chamar(token, "GET", `/projetos/${projeto.id}/vinculaveis`)).corpo).toEqual([
    expect.objectContaining({ id: agenteId, nome: "Agente de IA" }),
  ]);
  expect((await chamar(token, "POST", `/projetos/${projeto.id}/vinculos`, { usuarioId: agenteId })).status).toBe(200);
  expect((await chamar(token, "GET", `/projetos/${projeto.id}`)).corpo.vinculados).toEqual([
    expect.objectContaining({ id: agenteId }),
  ]);
  expect((await chamar(token, "DELETE", `/projetos/${projeto.id}/vinculos/${agenteId}`)).status).toBe(200);

  expect((await chamar(token, "POST", `/usuarios/${agenteId}/desativar`)).status).toBe(200);
  const situacao = async () =>
    (await chamar(token, "GET", "/usuarios")).corpo.find((u: { id: string }) => u.id === agenteId).situacao;
  expect(await situacao()).toBe("desativado");
  expect((await chamar(token, "POST", `/usuarios/${agenteId}/reativar`)).status).toBe(200);
  expect(await situacao()).not.toBe("desativado");

  expect((await chamar(token, "POST", `/projetos/${projeto.id}/arquivar`)).status).toBe(200);
  expect((await chamar(token, "GET", "/projetos/arquivados")).corpo).toEqual([expect.objectContaining({ id: projeto.id })]);
  expect((await chamar(token, "POST", `/projetos/${projeto.id}/desarquivar`)).status).toBe(200);
  expect((await chamar(token, "GET", "/projetos/arquivados")).corpo).toEqual([]);
});

test("o Gerente configura o Projeto pela API e lê o Painel", async () => {
  const gil = await gerente();
  const projeto = await projetoCom("Portal", gil);
  const token = await tokenDe(gil);
  const base = `/projetos/${projeto.id}`;

  expect((await chamar(token, "PUT", `${base}/configuracoes/sprints`, { duracaoEmSemanas: 3, diaDeInicio: 3 })).status).toBe(200);
  expect((await chamar(token, "GET", `${base}/configuracoes/sprints`)).corpo).toEqual({ duracaoEmSemanas: 3, diaDeInicio: 3 });
  expect((await chamar(token, "PUT", `${base}/configuracoes/sprints`, { duracaoEmSemanas: "3", diaDeInicio: 3 })).status).toBe(422);

  expect((await chamar(token, "PUT", `${base}/configuracoes/limites-de-parado`, { entrada: 2, homologacao: 5 })).status).toBe(200);
  expect((await chamar(token, "GET", `${base}/configuracoes/limites-de-parado`)).corpo).toEqual({ entrada: 2, homologacao: 5 });

  const metas = { alta: { resposta: 4, entrega: 24 }, media: { resposta: 8, entrega: 48 }, baixa: { resposta: 24, entrega: 120 } };
  expect((await chamar(token, "PUT", `${base}/configuracoes/metas`, metas)).status).toBe(200);
  expect((await chamar(token, "GET", `${base}/configuracoes/metas`)).corpo).toEqual(metas);

  expect((await chamar(token, "PUT", `${base}/automacoes/lembrar_homologacao`, { ligada: true, parametros: { dias: 5 } })).status).toBe(200);
  expect((await chamar(token, "GET", `${base}/automacoes`)).corpo).toEqual([
    expect.objectContaining({ ligada: true, valores: { dias: 5 } }),
  ]);
  expect((await chamar(token, "PUT", `${base}/automacoes/inexistente`, { ligada: true })).status).toBe(422);

  const criado = await chamar(token, "POST", `${base}/webhooks`, { url: "https://a.exemplo.com", eventos: ["chamado_aberto"] });
  expect(criado).toEqual({ status: 201, corpo: { id: expect.any(String) } });
  const segredo = async () => (await chamar(token, "GET", `${base}/webhooks`)).corpo[0].segredo;
  const antes = await segredo();
  expect((await chamar(token, "POST", `/webhooks/${criado.corpo.id}/segredo`)).status).toBe(200);
  expect(await segredo()).not.toBe(antes);
  expect((await chamar(token, "DELETE", `/webhooks/${criado.corpo.id}`)).status).toBe(200);
  expect((await chamar(token, "GET", `${base}/webhooks`)).corpo).toEqual([]);

  expect((await chamar(token, "GET", "/painel")).status).toBe(200);
});

test("papéis: gestão é do Administrador; Configurações e Painel, dos gestores", async () => {
  const gil = await gerente();
  const davi = await desenvolvedor("Davi");
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", gil, davi, nina);
  const doGil = await tokenDe(gil);

  expect((await chamar(doGil, "POST", "/projetos", { nome: "Outro", descricao: "" })).status).toBe(404);
  expect((await chamar(doGil, "GET", "/usuarios")).status).toBe(404);
  expect((await chamar(doGil, "POST", `/projetos/${projeto.id}/vinculos`, { usuarioId: davi.id })).status).toBe(404);
  expect((await chamar(doGil, "POST", `/usuarios/${davi.id}/desativar`)).status).toBe(404);

  for (const token of [await tokenDe(davi), await tokenDe(nina)]) {
    expect((await chamar(token, "GET", "/painel")).status).toBe(404);
    expect((await chamar(token, "GET", `/projetos/${projeto.id}/webhooks`)).status).toBe(404);
    expect((await chamar(token, "PUT", `/projetos/${projeto.id}/configuracoes/limites-de-parado`, { entrada: 2, homologacao: 5 })).status).toBe(404);
  }
});
