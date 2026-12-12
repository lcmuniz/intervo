import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import type { Usuario } from "./acesso";
import { abrirChamado, obterChamado } from "./chamados";
import { comentar, listarComentarios } from "./comentarios";
import { AcessoNegado } from "./contexto";
import { obterItem } from "./itens";
import { mesclarChamado } from "./mesclagem";
import { listarNotificacoes } from "./notificacoes";
import { mudarStatusDoItem } from "./quadro";
import { criarSprint, iniciarSprint, moverItemParaSprint } from "./sprints";

const { ctx, enviados } = contextoDeTeste();
const { administrador, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, chamadoAceito, item } = cenario(ctx, administrador);

const png = { nome: "tela.png", tipo: "image/png", dados: new Uint8Array(10) };
const abrir = (solicitante: Usuario, projetoId: string, titulo: string) =>
  abrirChamado(ctx, solicitante, {
    projetoId,
    titulo,
    descricao: "Tela em branco.",
    tipo: "problema",
    urgencia: "alta",
    anexos: [png],
  }).then(({ id }) => id);

test("mesclar recusa o duplicado e leva Itens não concluídos e anexos; comentários ficam", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const original = await chamadoAceito(nina, projeto.id, "Guia não emite");
  const duplicado = await chamadoAceito(nina, projeto.id, "Erro na guia");
  const pendente = await item(projeto.id, "Corrigir emissão", duplicado);
  const feito = await item(projeto.id, "Investigar log", duplicado);
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, inicio: "2026-02-02", fim: "2026-02-13" });
  await moverItemParaSprint(ctx, admin, feito, sprint.id);
  await iniciarSprint(ctx, admin, sprint.id);
  await mudarStatusDoItem(ctx, admin, feito, "concluido");
  await comentar(ctx, nina, duplicado, { texto: "Acontece desde ontem." });

  await mesclarChamado(ctx, admin, duplicado, original);

  const dup = await obterChamado(ctx, admin, duplicado);
  expect(dup.status).toBe("recusado");
  expect(dup.recusa).toMatchObject({ motivo: "Duplicado do Chamado #1, em que foi mesclado.", mesclado: true });
  expect(dup.recusa?.duplicadoDe?.id).toBe(original);
  expect((await obterItem(ctx, admin, pendente)).chamado?.id).toBe(original);
  expect((await obterItem(ctx, admin, feito)).chamado?.id).toBe(duplicado);
  expect((await listarComentarios(ctx, admin, duplicado)).map((c) => c.texto)).toEqual(["Acontece desde ontem."]);

  const orig = await obterChamado(ctx, admin, original);
  expect(orig.mesclados.map((c) => c.numero)).toEqual([2]);
  expect(orig.linhaDoTempo.at(-1)).toMatchObject({ tipo: "mesclado", item: "#2 Erro na guia" });
  expect(orig.itens.map((i) => i.titulo)).toEqual(["Corrigir emissão"]);
});

test("os anexos da abertura vão para o original", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const original = await abrir(nina, projeto.id, "Guia não emite");
  const duplicado = await abrir(nina, projeto.id, "Erro na guia");

  await mesclarChamado(ctx, admin, duplicado, original);

  expect((await obterChamado(ctx, admin, original)).anexos).toHaveLength(2);
  expect((await obterChamado(ctx, admin, duplicado)).anexos).toHaveLength(0);
});

test("o Solicitante do duplicado passa a ser avisado das mudanças de status do original", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const rui = await usuarioDeNegocio("Rui");
  const projeto = await projetoCom("Portal", nina, rui);
  const original = await chamadoAceito(nina, projeto.id, "Guia não emite");
  const duplicado = await abrir(rui, projeto.id, "Erro na guia");
  await mesclarChamado(ctx, admin, duplicado, original);
  enviados.length = 0;

  const itemId = await item(projeto.id, "Corrigir emissão", original);
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, inicio: "2026-02-02", fim: "2026-02-13" });
  await moverItemParaSprint(ctx, admin, itemId, sprint.id);

  const notificacoes = (await listarNotificacoes(ctx, rui)).notificacoes.map((n) => n.titulo);
  expect(notificacoes).toContain("Chamado #1 agora está Planejado");
  expect(enviados.some((m) => m.para === rui.email && m.texto.includes("em que o seu foi mesclado"))).toBe(true);
});

test("regras: mesmo Projeto, original em andamento, Itens só para original aceito, e só gestores", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const outro = await projetoCom("Folha", nina);
  const aberto = await abrir(nina, projeto.id, "Aberto");
  const comItem = await chamadoAceito(nina, projeto.id, "Com Item");
  await item(projeto.id, "Trabalho", comItem);
  const deOutro = await abrir(nina, outro.id, "De outro Projeto");

  await expect(mesclarChamado(ctx, admin, comItem, comItem)).rejects.toThrow(/nele mesmo/);
  await expect(mesclarChamado(ctx, admin, comItem, deOutro)).rejects.toThrow(/original/);
  await expect(mesclarChamado(ctx, admin, comItem, aberto)).rejects.toThrow(/Triagem/);
  await expect(mesclarChamado(ctx, davi, aberto, comItem)).rejects.toThrow(AcessoNegado);
  await mesclarChamado(ctx, admin, aberto, comItem);
  await expect(mesclarChamado(ctx, admin, comItem, aberto)).rejects.toThrow(/original precisa/);
});
