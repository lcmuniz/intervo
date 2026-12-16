import { eq } from "drizzle-orm";
import { expect, test } from "vitest";
import { comentarios, itens } from "@/db/esquema";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { listarAlteracoesDoItem } from "./alteracoes";
import { comentarNoItem, editarComentario, listarComentarios, listarComentariosDoItem } from "./comentarios";
import { AcessoNegado, ErroDeNegocio } from "./contexto";
import { listarNotificacoes } from "./notificacoes";
import { desvincularUsuario } from "./projetos";
import type { Usuario } from "./acesso";

const { ctx, enviados } = contextoDeTeste();
const { administrador, gerente, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, chamadoAceito, item } = cenario(ctx, administrador);

const titulos = async (pessoa: Usuario) => (await listarNotificacoes(ctx, pessoa)).notificacoes.map((n) => n.titulo);

test("o Time conversa no Item, e nada disso aparece no Chamado de origem nem para o negócio", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const chamadoId = await chamadoAceito(nina, projeto.id);
  const itemId = await item(projeto.id, "Corrigir guia", chamadoId);

  await comentarNoItem(ctx, davi, itemId, { texto: "  Falta índice.  " });
  await comentarNoItem(ctx, await administrador(), itemId, { texto: "Pode criar." });

  const lista = await listarComentariosDoItem(ctx, davi, itemId);
  expect(lista.map((c) => [c.texto, c.interno, c.doAtor])).toEqual([
    ["Falta índice.", true, true],
    ["Pode criar.", true, false],
  ]);
  expect(await listarComentarios(ctx, davi, chamadoId)).toEqual([]);
  await expect(listarComentariosDoItem(ctx, nina, itemId)).rejects.toThrow(AcessoNegado);
  await expect(comentarNoItem(ctx, nina, itemId, { texto: "Oi" })).rejects.toThrow(AcessoNegado);
});

test("quem não é do Projeto não lê nem comenta, e comentário vazio é recusado", async () => {
  const davi = await desenvolvedor("Davi");
  const rui = await desenvolvedor("Rui");
  const projeto = await projetoCom("Portal", davi);
  const itemId = await item(projeto.id, "Corrigir guia");

  await expect(listarComentariosDoItem(ctx, rui, itemId)).rejects.toThrow(AcessoNegado);
  await expect(comentarNoItem(ctx, rui, itemId, { texto: "Oi" })).rejects.toThrow(AcessoNegado);
  await expect(comentarNoItem(ctx, davi, itemId, { texto: "   " })).rejects.toThrow(ErroDeNegocio);
});

test("só o autor edita, e o texto anterior fica nas alterações do Item", async () => {
  const davi = await desenvolvedor("Davi");
  const gil = await gerente("Gil");
  const projeto = await projetoCom("Portal", davi, gil);
  const itemId = await item(projeto.id, "Corrigir guia");
  const id = await comentarNoItem(ctx, davi, itemId, { texto: "Falta indice." });

  await expect(editarComentario(ctx, gil, id, { texto: "Outro" })).rejects.toThrow(AcessoNegado);
  await editarComentario(ctx, davi, id, { texto: "Falta índice." });

  expect((await listarComentariosDoItem(ctx, gil, itemId))[0]).toMatchObject({
    texto: "Falta índice.",
    editadoEm: ctx.agora(),
  });
  expect(await listarAlteracoesDoItem(ctx, gil, itemId)).toEqual([
    expect.objectContaining({ campo: "comentario", valorAnterior: "Falta indice.", valorNovo: "Falta índice." }),
  ]);

  // sem acesso ao Projeto, nem o autor edita mais
  await desvincularUsuario(ctx, await administrador(), { usuarioId: davi.id, projetoId: projeto.id });
  await expect(editarComentario(ctx, davi, id, { texto: "X" })).rejects.toThrow(AcessoNegado);
});

test("são avisados os citados do Time, o responsável e quem já comentou, uma vez cada e só com acesso", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const rui = await desenvolvedor("Rui");
  const gil = await gerente("Gil");
  const lia = await desenvolvedor("Lia");
  const saiu = await desenvolvedor("Saulo");
  const projeto = await projetoCom("Portal", nina, davi, rui, gil, lia, saiu);
  const itemId = await item(projeto.id, "Corrigir guia");
  await ctx.db.update(itens).set({ responsavelId: rui.id }).where(eq(itens.id, itemId));
  await comentarNoItem(ctx, saiu, itemId, { texto: "Começo eu." });
  await desvincularUsuario(ctx, await administrador(), { usuarioId: saiu.id, projetoId: projeto.id });
  await comentarNoItem(ctx, davi, itemId, { texto: "Vi o erro." });
  const correios = enviados.length;

  await comentarNoItem(ctx, gil, itemId, { texto: `@${rui.username} @${nina.username} @${gil.username} vejam` });

  expect(await titulos(rui)).toEqual([
    "Gil citou você no Item I-1",
    "Davi comentou no Item I-1",
    "Saulo comentou no Item I-1",
  ]);
  expect(await titulos(davi)).toEqual(["Gil comentou no Item I-1"]);
  expect((await listarNotificacoes(ctx, davi)).notificacoes[0].link).toBe(`/projetos/${projeto.id}/itens/${itemId}`);
  // o autor, quem não participa, o negócio e quem saiu do Projeto não recebem
  expect(await titulos(gil)).toEqual([]);
  expect(await titulos(lia)).toEqual([]);
  expect((await titulos(nina)).filter((t) => t.includes("I-1"))).toEqual([]);
  expect(await titulos(saiu)).toEqual([]);
  expect(enviados).toHaveLength(correios);
});

test("o banco recusa comentário de Item visível ao negócio e comentário sem alvo", async () => {
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", davi);
  const itemId = await item(projeto.id, "Corrigir guia");
  const base = { autorId: davi.id, texto: "Oi", criadoEm: ctx.agora() };

  await expect(ctx.db.insert(comentarios).values({ ...base, itemId, interno: false })).rejects.toThrow();
  await expect(ctx.db.insert(comentarios).values({ ...base, interno: true })).rejects.toThrow();
});
