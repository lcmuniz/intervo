import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import type { Usuario } from "@/casos-de-uso/acesso";
import { listarComentarios } from "@/casos-de-uso/comentarios";
import { LIMITES_PADRAO } from "@/casos-de-uso/tentativas";
import { criarTokenDeApi, listarTokensDeApi, revogarTokenDeApi } from "@/casos-de-uso/tokens-de-api";
import type { Contexto } from "@/casos-de-uso/contexto";
import { responderARotaDaApi, rotas } from "./rotas-da-api";

const { ctx, enviados } = contextoDeTeste();
const { administrador, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, chamadoAceito, item } = cenario(ctx, administrador);

const pedido = (token: string | null, corpo?: unknown, url = "http://intervo.teste/api/v1/x") =>
  new Request(url, {
    method: corpo ? "POST" : "GET",
    headers: { ...(token && { authorization: `Bearer ${token}` }), "content-type": "application/json" },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
/** Refaz o pedido no método e caminho dados e o entrega ao despachante, como faria o `route.ts`. */
const chamar = async (c: Contexto, p: Request, metodo: string, caminho: string) => {
  const corpo = await p.text();
  return responderARotaDaApi(
    c,
    new Request(`http://intervo.teste/api/v1${caminho}`, { method: metodo, headers: p.headers, body: corpo || undefined }),
  );
};
const api = {
  listarProjetos: (c: Contexto, p: Request) => chamar(c, p, "GET", "/projetos"),
  listarChamados: (c: Contexto, p: Request, id: string) => chamar(c, p, "GET", `/projetos/${id}/chamados`),
  abrirChamado: (c: Contexto, p: Request, id: string) => chamar(c, p, "POST", `/projetos/${id}/chamados`),
  obterChamado: (c: Contexto, p: Request, id: string) => chamar(c, p, "GET", `/chamados/${id}`),
  comentar: (c: Contexto, p: Request, id: string) => chamar(c, p, "POST", `/chamados/${id}/comentarios`),
  listarItens: (c: Contexto, p: Request, id: string) => chamar(c, p, "GET", `/projetos/${id}/itens`),
};
const tokenDe = async (ator: Usuario, escrita = false) => (await criarTokenDeApi(ctx, ator, { nome: "Integração", escrita })).token;

test("um token válido lê com os acessos de quem o criou; escrever exige token de escrita", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const leitura = await tokenDe(nina);
  const escrita = await tokenDe(nina, true);
  expect(leitura).toMatch(/^intervo_/);

  const projetos = await api.listarProjetos(ctx, pedido(leitura));
  expect(projetos.status).toBe(200);
  expect(await projetos.json()).toEqual([{ id: projeto.id, nome: "Portal" }]);

  const novo = { titulo: "Guia não emite", descricao: "Tela em branco.", tipo: "problema", urgencia: "alta" };
  expect((await api.abrirChamado(ctx, pedido(leitura, novo), projeto.id)).status).toBe(403);
  const aberto = await api.abrirChamado(ctx, pedido(escrita, novo), projeto.id);
  expect(aberto.status).toBe(201);
  const { id, numero } = await aberto.json();
  expect(numero).toBe(1);

  const lista = await (await api.listarChamados(ctx, pedido(leitura), projeto.id)).json();
  expect(lista).toEqual([expect.objectContaining({ id, numero: 1, titulo: "Guia não emite", status: "aberto" })]);
  expect(await (await api.obterChamado(ctx, pedido(leitura), id)).json()).toMatchObject({ id, descricao: "Tela em branco." });

  expect((await api.comentar(ctx, pedido(escrita, { texto: "Mais um detalhe." }), id)).status).toBe(201);
  expect((await listarComentarios(ctx, nina, id)).map((c) => c.texto)).toEqual(["Mais um detalhe."]);

  const invalido = await api.abrirChamado(ctx, pedido(escrita, { titulo: "" }), projeto.id);
  expect(invalido.status).toBe(422);
  expect(await invalido.json()).toEqual({ erro: "Informe o título." });
});

test("token ausente, inválido ou revogado recebe 401; a revogação vale na hora", async () => {
  const nina = await usuarioDeNegocio("Nina");
  await projetoCom("Portal", nina);
  const token = await tokenDe(nina);
  expect((await api.listarProjetos(ctx, pedido(token))).status).toBe(200);
  expect((await listarTokensDeApi(ctx, nina))[0]).toMatchObject({ nome: "Integração", escrita: false, ultimoUsoEm: expect.any(Date) });

  await revogarTokenDeApi(ctx, nina, (await listarTokensDeApi(ctx, nina))[0].id);
  for (const tentativa of [token, null, "intervo_inventado", "outro"]) {
    const resposta = await api.listarProjetos(ctx, pedido(tentativa));
    expect(resposta.status).toBe(401);
    expect(resposta.headers.get("www-authenticate")).toBe("Bearer");
  }
});

test("sem acesso ao Projeto ou ao Chamado, a resposta é 404, como se não existisse", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const bia = await usuarioDeNegocio("Bia");
  const davi = await desenvolvedor("Davi");
  const alheio = await projetoCom("Alheio", bia, davi);
  const chamado = await chamadoAceito(bia, alheio.id, "Do outro Projeto");
  await item(alheio.id, "Tarefa do Time");
  const token = await tokenDe(nina, true);

  expect((await api.listarChamados(ctx, pedido(token), alheio.id)).status).toBe(404);
  expect((await api.obterChamado(ctx, pedido(token), chamado)).status).toBe(404);
  expect((await api.comentar(ctx, pedido(token, { texto: "Oi" }), chamado)).status).toBe(404);
  expect((await api.obterChamado(ctx, pedido(token), "nao-e-id")).status).toBe(404);
  // Itens são do Time: o negócio não os lista nem no próprio Projeto
  expect((await api.listarItens(ctx, pedido(await tokenDe(bia)), alheio.id)).status).toBe(404);
  const itens = await (await api.listarItens(ctx, pedido(await tokenDe(davi)), alheio.id)).json();
  expect(itens).toEqual([expect.objectContaining({ numero: 1, titulo: "Tarefa do Time", sprint: null })]);
});

test("acima do limite de requisições do token, 429", async () => {
  const nina = await usuarioDeNegocio("Nina");
  await projetoCom("Portal", nina);
  const token = await tokenDe(nina);
  const outro = await tokenDe(nina);
  const limitado = { ...ctx, limitesDeTentativas: { ...LIMITES_PADRAO, apiPorToken: { maximo: 2, janelaMs: 60_000 } } };

  expect((await api.listarProjetos(limitado, pedido(token))).status).toBe(200);
  expect((await api.listarProjetos(limitado, pedido(token))).status).toBe(200);
  const recusada = await api.listarProjetos(limitado, pedido(token));
  expect(recusada.status).toBe(429);
  expect(recusada.headers.get("retry-after")).toBe("60");
  // o limite é por token
  expect((await api.listarProjetos(limitado, pedido(outro))).status).toBe(200);
});

test("GET /eu devolve quem é o dono do token e se ele escreve", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const resposta = await chamar(ctx, pedido(await tokenDe(nina, true)), "GET", "/eu");
  expect(resposta.status).toBe(200);
  expect(await resposta.json()).toEqual({ id: nina.id, nome: nina.nome, email: nina.email, papel: "negocio", escrita: true });
  expect(await (await chamar(ctx, pedido(await tokenDe(nina)), "GET", "/eu")).json()).toMatchObject({ escrita: false });
});

test("caminho desconhecido dá 404; método não aceito dá 405 com Allow", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const token = await tokenDe(nina, true);
  for (const caminho of ["/inexistente", "/projetos/x/y/z", "/eu/mais"]) {
    expect((await chamar(ctx, pedido(token), "GET", caminho)).status).toBe(404);
  }
  const recusada = await chamar(ctx, pedido(token), "DELETE", "/projetos/abc/chamados");
  expect(recusada.status).toBe(405);
  expect(recusada.headers.get("allow")).toBe("GET, POST");
});

test("toda rota que não é GET exige token de escrita", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const leitura = await tokenDe(nina);
  for (const rota of rotas.filter((r) => r.metodo !== "GET")) {
    const caminho = rota.caminho.replace(/:\w+/g, "abc");
    expect((await chamar(ctx, pedido(leitura, {}), rota.metodo, caminho)).status, `${rota.metodo} ${rota.caminho}`).toBe(403);
  }
});

test("docs/api.md lista toda rota da tabela", () => {
  const documentacao = readFileSync("docs/api.md", "utf8");
  const faltando = rotas
    .map((rota) => `${rota.metodo} /api/v1${rota.caminho.replace(/:(\w+)/g, "{$1}")}`)
    .filter((linha) => !documentacao.includes(`\`${linha}\``));
  expect(faltando).toEqual([]);
});
