import { expect, test } from "vitest";
import { clienteDaApi } from "../../testes/api";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import type { Usuario } from "@/casos-de-uso/acesso";
import { abrirChamado } from "@/casos-de-uso/chamados";
import { abrirChamadoExterno } from "@/casos-de-uso/chamado-externo";

const { ctx, enviados } = contextoDeTeste();
const { administrador, gerente, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom } = cenario(ctx, administrador);
const { tokenDe, chamar } = clienteDaApi(ctx);

const abrir = async (solicitante: Usuario, projetoId: string, titulo: string) =>
  (await abrirChamado(ctx, solicitante, { projetoId, titulo, descricao: "Detalhe.", tipo: "problema", urgencia: "media" })).id;

test("o Gerente faz a Triagem pela API: aceita, recusa, mescla e reabre", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const gil = await gerente();
  const projeto = await projetoCom("Portal", nina, gil);
  const original = await abrir(nina, projeto.id, "Boleto não abre");
  const recusado = await abrir(nina, projeto.id, "Quero tema escuro");
  const duplicado = await abrir(nina, projeto.id, "Boleto não abre de novo");
  const token = await tokenDe(gil);

  const { corpo: fila } = await chamar(token, "GET", "/triagem");
  expect(fila.map((c: { id: string }) => c.id)).toEqual([original, recusado, duplicado]);

  expect(await chamar(token, "POST", `/chamados/${original}/aceitar`)).toEqual({ status: 200, corpo: {} });
  expect((await chamar(token, "POST", `/chamados/${recusado}/recusar`, {})).status).toBe(422);
  expect((await chamar(token, "POST", `/chamados/${recusado}/recusar`, { motivo: "Fora do escopo." })).status).toBe(200);
  expect((await chamar(token, "POST", `/chamados/${duplicado}/mesclar`, { originalId: original })).status).toBe(200);

  const status = async (id: string) => (await chamar(token, "GET", `/chamados/${id}`)).corpo.status;
  expect([await status(original), await status(recusado), await status(duplicado)]).toEqual(["em_analise", "recusado", "recusado"]);
  expect((await chamar(token, "GET", "/triagem")).corpo).toEqual([]);

  expect((await chamar(token, "POST", `/chamados/${recusado}/reabrir`, {})).status).toBe(200);
  expect(await status(recusado)).toBe("em_analise");
});

test("o negócio repassa o Chamado externo para a Triagem", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  await abrirChamadoExterno(ctx, {
    projetoId: projeto.id,
    nome: "Paula Pública",
    email: "paula@cliente.com",
    titulo: "Boleto não abre",
    descricao: "Nada acontece.",
    tipo: "problema",
    urgencia: "media",
  });
  const token = await tokenDe(nina);
  const [{ id }] = (await chamar(token, "GET", `/projetos/${projeto.id}/chamados`)).corpo;

  expect((await chamar(token, "POST", `/chamados/${id}/repassar`)).status).toBe(200);
  expect((await chamar(token, "GET", `/chamados/${id}`)).corpo.status).toBe("aberto");
  expect((await chamar(token, "POST", `/chamados/${id}/repassar`)).status).toBe(422);
});

test("papéis: Desenvolvedor e negócio não fazem a Triagem", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const chamado = await abrir(nina, projeto.id, "Boleto não abre");

  for (const token of [await tokenDe(davi), await tokenDe(nina)]) {
    expect((await chamar(token, "GET", "/triagem")).status).toBe(404);
    expect((await chamar(token, "POST", `/chamados/${chamado}/aceitar`)).status).toBe(404);
    expect((await chamar(token, "POST", `/chamados/${chamado}/recusar`, { motivo: "Não." })).status).toBe(404);
  }
  // o Gerente não repassa: é decisão do negócio
  expect((await chamar(await tokenDe(await gerente()), "POST", `/chamados/${chamado}/repassar`)).status).toBe(404);
});
