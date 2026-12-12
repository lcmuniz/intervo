import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { contextoDeTeste } from "../../testes/contexto";
import type { Usuario } from "./acesso";
import { abrirChamado, obterChamado } from "./chamados";
import { comentar, editarComentario, listarComentarios } from "./comentarios";
import { AcessoNegado } from "./contexto";
import { contarNotificacoesNaoLidas, listarNotificacoes } from "./notificacoes";
import { criarProjeto, vincularUsuario } from "./projetos";

const { ctx, enviados, avancarHoras } = contextoDeTeste();
const { administrador, desenvolvedor, gerente, usuarioDeNegocio } = atores(ctx, enviados);

/** Um Projeto com as pessoas dadas vinculadas e um Chamado aberto pela primeira delas. */
async function chamadoCom(solicitante: Usuario, ...outros: Usuario[]) {
  const admin = await administrador();
  const projeto = await criarProjeto(ctx, admin, { nome: "Portal", descricao: "" });
  for (const pessoa of [solicitante, ...outros]) {
    await vincularUsuario(ctx, admin, { usuarioId: pessoa.id, projetoId: projeto.id });
  }
  const { id } = await abrirChamado(ctx, solicitante, {
    projetoId: projeto.id,
    titulo: "Erro ao emitir guia",
    descricao: "Tela em branco.",
    tipo: "problema",
    urgencia: "alta",
  });
  return id;
}

const textos = (comentarios: { texto: string }[]) => comentarios.map((c) => c.texto);

test("o Usuário de negócio comenta em qualquer Chamado do Projeto, não só nos seus", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const bia = await usuarioDeNegocio("Bia");
  const chamadoId = await chamadoCom(nina, bia);

  await comentar(ctx, bia, chamadoId, { texto: "Aqui também acontece." });

  expect(await listarComentarios(ctx, nina, chamadoId)).toEqual([
    {
      id: expect.any(String),
      texto: "Aqui também acontece.",
      autor: "Bia",
      doTime: false,
      doSolicitanteExterno: false,
      interno: false,
      paraOSolicitante: false,
      criadoEm: new Date("2026-01-05T12:00:00Z"),
      editadoEm: null,
      doAtor: false,
      anexos: [],
    },
  ]);
});

test("os comentários aparecem em ordem cronológica", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const chamadoId = await chamadoCom(nina, davi);

  await comentar(ctx, nina, chamadoId, { texto: "Primeiro" });
  await comentar(ctx, davi, chamadoId, { texto: "Segundo, no mesmo instante" });
  avancarHoras(1);
  await comentar(ctx, nina, chamadoId, { texto: "Terceiro" });

  expect(textos(await listarComentarios(ctx, nina, chamadoId))).toEqual([
    "Primeiro",
    "Segundo, no mesmo instante",
    "Terceiro",
  ]);
});

test("o comentário do Time é público, a menos que seja marcado como interno", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const chamadoId = await chamadoCom(nina, davi);

  await comentar(ctx, davi, chamadoId, { texto: "Pode mandar uma captura de tela?" });

  expect(await listarComentarios(ctx, nina, chamadoId)).toEqual([
    expect.objectContaining({ texto: "Pode mandar uma captura de tela?", doTime: true, interno: false }),
  ]);
});

test("o Comentário interno é visto pelo Time e nunca pelo Usuário de negócio", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const bia = await usuarioDeNegocio("Bia");
  const davi = await desenvolvedor("Davi");
  const chamadoId = await chamadoCom(nina, bia, davi);
  await comentar(ctx, nina, chamadoId, { texto: "Público da Nina" });
  await comentar(ctx, davi, chamadoId, { texto: "Parece dívida técnica", interno: true });
  await comentar(ctx, admin, chamadoId, { texto: "Concordo, vou recusar", interno: true });

  for (const membroDoTime of [davi, admin]) {
    expect(await listarComentarios(ctx, membroDoTime, chamadoId)).toEqual([
      expect.objectContaining({ texto: "Público da Nina", interno: false }),
      expect.objectContaining({ texto: "Parece dívida técnica", interno: true }),
      expect.objectContaining({ texto: "Concordo, vou recusar", interno: true }),
    ]);
  }
  for (const doNegocio of [nina, bia]) {
    expect(textos(await listarComentarios(ctx, doNegocio, chamadoId))).toEqual(["Público da Nina"]);
  }
});

test("nada do que o Usuário de negócio lê denuncia que existem Comentários internos", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const chamadoId = await chamadoCom(nina, davi);
  const semInternos = JSON.stringify([
    await listarComentarios(ctx, nina, chamadoId),
    await obterChamado(ctx, nina, chamadoId),
  ]);

  await comentar(ctx, davi, chamadoId, { texto: "Segredo do Time", interno: true });

  expect(
    JSON.stringify([
      await listarComentarios(ctx, nina, chamadoId),
      await obterChamado(ctx, nina, chamadoId),
    ]),
  ).toBe(semInternos);
});

test("o Usuário de negócio não cria Comentário interno, nem forçando", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const chamadoId = await chamadoCom(nina, davi);

  await expect(
    comentar(ctx, nina, chamadoId, { texto: "Tentativa", interno: true }),
  ).rejects.toThrow(AcessoNegado);
  expect(await listarComentarios(ctx, davi, chamadoId)).toEqual([]);
});

test("comentário vazio ou grande demais é recusado", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const chamadoId = await chamadoCom(nina);

  await expect(comentar(ctx, nina, chamadoId, { texto: "  \n " })).rejects.toThrow(
    "Escreva o comentário.",
  );
  await expect(comentar(ctx, nina, chamadoId, { texto: "x".repeat(10_001) })).rejects.toThrow(
    "O comentário pode ter no máximo 10000 caracteres.",
  );
});

test("comentar não altera o status do Chamado nem a Linha do tempo", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const chamadoId = await chamadoCom(nina);
  const antes = await obterChamado(ctx, nina, chamadoId);

  await comentar(ctx, await administrador(), chamadoId, { texto: "Qual navegador você usa?" });

  expect(await obterChamado(ctx, nina, chamadoId)).toEqual(antes);
});

test("quem não está vinculado ao Projeto não comenta nem lê comentários", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const bia = await usuarioDeNegocio("Bia");
  const davi = await desenvolvedor("Davi");
  const chamadoId = await chamadoCom(nina);
  await comentar(ctx, nina, chamadoId, { texto: "Só para vinculados" });

  for (const estranho of [bia, davi]) {
    await expect(comentar(ctx, estranho, chamadoId, { texto: "Oi" })).rejects.toThrow(AcessoNegado);
    await expect(listarComentarios(ctx, estranho, chamadoId)).rejects.toThrow(AcessoNegado);
  }
  await expect(listarComentarios(ctx, nina, "x")).rejects.toThrow(AcessoNegado);
});

test("quebras de linha vindas do navegador contam como um caractere cada", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const chamadoId = await chamadoCom(nina);

  await comentar(ctx, nina, chamadoId, { texto: "a\r\n".repeat(5_000).trim() });

  expect((await listarComentarios(ctx, nina, chamadoId))[0].texto).toHaveLength(9_999);
});

test("o autor corrige o próprio comentário, que passa a mostrar quando foi editado", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const chamadoId = await chamadoCom(nina, davi);
  await comentar(ctx, davi, chamadoId, { texto: "Corrijido.", interno: true });
  const [comentario] = await listarComentarios(ctx, davi, chamadoId);
  expect(comentario).toMatchObject({ doAtor: true, editadoEm: null });
  avancarHoras(1);

  await editarComentario(ctx, davi, comentario.id, { texto: "  Corrigido. " });

  expect((await listarComentarios(ctx, davi, chamadoId))[0]).toMatchObject({
    texto: "Corrigido.",
    interno: true,
    editadoEm: ctx.agora(),
  });
});

test("só o autor edita o comentário, nem o Administrador edita o de outra pessoa", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const admin = await administrador();
  const chamadoId = await chamadoCom(nina, davi);
  await comentar(ctx, nina, chamadoId, { texto: "Ainda não funciona." });
  const [comentario] = await listarComentarios(ctx, davi, chamadoId);
  expect(comentario.doAtor).toBe(false);

  await expect(editarComentario(ctx, davi, comentario.id, { texto: "Outro" })).rejects.toThrow(AcessoNegado);
  await expect(editarComentario(ctx, admin, comentario.id, { texto: "Outro" })).rejects.toThrow(AcessoNegado);
  await expect(editarComentario(ctx, nina, comentario.id, { texto: "  " })).rejects.toThrow("Escreva o comentário.");
  await expect(editarComentario(ctx, nina, "nao-e-id", { texto: "Outro" })).rejects.toThrow(
    "Comentário não encontrado.",
  );
  expect(textos(await listarComentarios(ctx, davi, chamadoId))).toEqual(["Ainda não funciona."]);
});

test("editar um comentário não notifica ninguém nem envia e-mail", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const chamadoId = await chamadoCom(nina, davi);
  await comentar(ctx, davi, chamadoId, { texto: "Vamos olhar." });
  const [comentario] = await listarComentarios(ctx, davi, chamadoId);
  const notificacoes = await contarNotificacoesNaoLidas(ctx, nina);
  const emails = enviados.length;

  await editarComentario(ctx, davi, comentario.id, { texto: "Vamos olhar hoje." });

  expect(await contarNotificacoesNaoLidas(ctx, nina)).toBe(notificacoes);
  expect(enviados.length).toBe(emails);
});

/** Tipo e título das notificações da pessoa, da mais nova à mais antiga. */
const avisos = async (ator: Usuario) =>
  (await listarNotificacoes(ctx, ator)).notificacoes.map((n) => `${n.tipo}: ${n.titulo}`);

test("quem é citado com @username recebe uma notificação de menção, no lugar do aviso comum", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const bia = await usuarioDeNegocio("Bia");
  const chamadoId = await chamadoCom(nina, davi);
  const antesDaBia = await avisos(bia);

  await comentar(ctx, nina, chamadoId, { texto: "@davi pode olhar? @Davi, @nina, @bia e @fantasma também." });

  expect(await avisos(davi)).toEqual(["mencao: Nina citou você no Chamado #1"]);
  // a autora não se notifica, e Bia não está vinculada ao Projeto
  expect(await avisos(bia)).toEqual(antesDaBia);
  expect((await avisos(nina)).filter((aviso) => aviso.startsWith("mencao"))).toEqual([]);
});

test("o Usuário de negócio citado em Comentário interno não é notificado; o Time é", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const gil = await gerente("Gil");
  const chamadoId = await chamadoCom(nina, davi, gil);
  const antesDaNina = await avisos(nina);

  await comentar(ctx, davi, chamadoId, { texto: "@nina @gil veja isto.", interno: true });

  expect(await avisos(nina)).toEqual(antesDaNina);
  expect((await avisos(gil))[0]).toBe("mencao: Davi citou você no Chamado #1");
  expect((await avisos(gil)).filter((aviso) => aviso.startsWith("comentario_interno"))).toEqual([]);
});
