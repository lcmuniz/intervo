import { expect, test } from "vitest";
import { clienteDaApi } from "../../testes/api";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import type { Usuario } from "@/casos-de-uso/acesso";
import { mudarStatusDoItem } from "@/casos-de-uso/quadro";
import { criarSprint, iniciarSprint, moverItemParaSprint } from "@/casos-de-uso/sprints";

const { ctx, enviados } = contextoDeTeste();
const { administrador, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, chamadoAceito, item } = cenario(ctx, administrador);
const { tokenDe, chamar } = clienteDaApi(ctx);

/** Um Chamado com o único Item concluído numa Sprint ativa: espera a homologação. */
async function chamadoEmHomologacao(solicitante: Usuario, projetoId: string) {
  const admin = await administrador();
  const chamadoId = await chamadoAceito(solicitante, projetoId);
  const itemId = await item(projetoId, "Corrigir tela", chamadoId);
  const sprint = await criarSprint(ctx, admin, { projetoId, inicio: "2026-02-02", fim: "2026-02-13" });
  await moverItemParaSprint(ctx, admin, itemId, sprint.id);
  await iniciarSprint(ctx, admin, sprint.id);
  await mudarStatusDoItem(ctx, admin, itemId, "concluido");
  return chamadoId;
}

test("o Solicitante edita só os campos enviados, comenta, edita o comentário e cancela", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const token = await tokenDe(nina);
  const { corpo: aberto } = await chamar(token, "POST", `/projetos/${projeto.id}/chamados`, {
    titulo: "Guia não emite",
    descricao: "Tela em branco.",
    tipo: "problema",
    urgencia: "alta",
  });

  expect(await chamar(token, "PATCH", `/chamados/${aberto.id}`, { urgencia: "baixa" })).toEqual({ status: 200, corpo: {} });
  const { corpo: chamado } = await chamar(token, "GET", `/chamados/${aberto.id}`);
  expect(chamado).toMatchObject({ titulo: "Guia não emite", descricao: "Tela em branco.", urgencia: "baixa" });
  expect(chamado.linhaDoTempo).toEqual([expect.objectContaining({ tipo: "status", statusNovo: "aberto", autor: "Nina" })]);
  expect((await chamar(token, "PATCH", `/chamados/${aberto.id}`, { titulo: 7 })).status).toBe(422);

  const { corpo: comentario } = await chamar(token, "POST", `/chamados/${aberto.id}/comentarios`, { texto: "Primeiro" });
  expect((await chamar(token, "PATCH", `/comentarios/${comentario.id}`, { texto: "Corrigido" })).status).toBe(200);
  const { corpo: comentarios } = await chamar(token, "GET", `/chamados/${aberto.id}/comentarios`);
  expect(comentarios).toEqual([expect.objectContaining({ texto: "Corrigido", doAtor: true, editadoEm: expect.any(String) })]);

  expect((await chamar(token, "POST", `/chamados/${aberto.id}/cancelar`, { motivo: "Resolvido sozinho." })).status).toBe(200);
  expect((await chamar(token, "GET", `/chamados/${aberto.id}`)).corpo.status).toBe("cancelado");
});

test("o Solicitante homologa pela API: reprova e depois aceita com nota", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const token = await tokenDe(nina);
  const chamadoId = await chamadoEmHomologacao(nina, projeto.id);

  expect((await chamar(token, "POST", `/chamados/${chamadoId}/homologacao/aceitar`, { nota: "cinco" })).status).toBe(422);
  expect((await chamar(token, "POST", `/chamados/${chamadoId}/homologacao/aceitar`, { nota: 5 })).status).toBe(200);
  expect((await chamar(token, "GET", `/chamados/${chamadoId}`)).corpo.status).toBe("concluido");

  const outro = await chamadoEmHomologacao(nina, (await projetoCom("Folha", nina)).id);
  expect((await chamar(token, "POST", `/chamados/${outro}/homologacao/reprovar`, { motivo: "Ainda falha." })).status).toBe(200);
  expect((await chamar(token, "GET", `/chamados/${outro}`)).corpo.status).not.toBe("em_homologacao");
});

test("papéis: alterações, Itens na busca e edição alheia ficam com quem a tela deixa", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const chamadoId = await chamadoAceito(nina, projeto.id, "Boleto duplicado");
  await item(projeto.id, "Boleto duplicado na fila");
  const daNina = await tokenDe(nina);
  const doDavi = await tokenDe(davi);

  // o Registro de alterações é só do Time
  expect((await chamar(daNina, "GET", `/chamados/${chamadoId}/alteracoes`)).status).toBe(404);
  expect(await chamar(doDavi, "GET", `/chamados/${chamadoId}/alteracoes`)).toEqual({ status: 200, corpo: [] });

  // só o Solicitante edita o Chamado e homologa
  expect((await chamar(doDavi, "PATCH", `/chamados/${chamadoId}`, { urgencia: "baixa" })).status).toBe(404);
  expect((await chamar(doDavi, "POST", `/chamados/${chamadoId}/homologacao/aceitar`, {})).status).toBe(404);

  // a busca traz Itens só para o Time
  const busca = (token: string) => chamar(token, "GET", "/busca?q=boleto");
  expect((await busca(daNina)).corpo).toEqual({ chamados: [expect.objectContaining({ id: chamadoId })], itens: [] });
  expect((await busca(doDavi)).corpo.itens).toEqual([expect.objectContaining({ titulo: "Boleto duplicado na fila" })]);

  const { corpo: pessoas } = await chamar(doDavi, "GET", `/projetos/${projeto.id}/pessoas-mencionaveis`);
  expect(pessoas).toEqual(expect.arrayContaining([expect.objectContaining({ nome: "Nina", negocio: true })]));
});
