import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { abrirChamado, obterChamado } from "./chamados";
import { comentar, listarComentarios } from "./comentarios";
import { criarItem, editarItem } from "./itens";
import {
  abrirNotificacao,
  contarNotificacoesNaoLidas,
  listarNotificacoes,
  marcarNotificacaoComoLida,
  marcarNotificacaoComoNaoLida,
  marcarTodasComoLidas,
} from "./notificacoes";
import { desvincularUsuario } from "./projetos";
import { mudarStatusDoItem } from "./quadro";
import { aceitarHomologacao } from "./homologacao";
import { reabrirChamado } from "./reabertura";
import { criarSprint, iniciarSprint, moverItemParaSprint } from "./sprints";
import { aceitarChamado, recusarChamado } from "./triagem";
import { desativarUsuario } from "./usuarios";

const { ctx, enviados, derrubarCorreio } = contextoDeTeste();
const { administrador, gerente, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, item } = cenario(ctx, administrador);

/** Um Chamado Aberto da solicitante, com a caixa de e-mails zerada depois da montagem. */
async function chamadoAberto(...pessoas: Parameters<typeof projetoCom>[1][]) {
  const [solicitante] = pessoas;
  const projeto = await projetoCom("Portal", ...pessoas);
  const { id } = await abrirChamado(ctx, solicitante, {
    projetoId: projeto.id,
    titulo: "Erro ao emitir guia",
    descricao: "Tela em branco.",
    tipo: "problema",
    urgencia: "alta",
  });
  enviados.length = 0;
  return { chamadoId: id, projetoId: projeto.id, link: `https://intervo.teste/projetos/${projeto.id}/chamados/${id}` };
}

test("abrir um Chamado não envia e-mail ao próprio Solicitante", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  enviados.length = 0;

  await abrirChamado(ctx, nina, {
    projetoId: projeto.id,
    titulo: "x",
    descricao: "x",
    tipo: "problema",
    urgencia: "baixa",
  });

  expect(enviados).toEqual([]);
});

test("o aceite avisa o Solicitante, com o status anterior, o novo e o link do Chamado", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const { chamadoId, link } = await chamadoAberto(nina);

  await aceitarChamado(ctx, admin, chamadoId);

  expect(enviados).toEqual([
    {
      para: "nina@exemplo.com",
      assunto: "Chamado “Erro ao emitir guia”: Em análise",
      texto: expect.stringContaining("passou de Aberto para Em análise"),
    },
  ]);
  expect(enviados[0].texto).toContain("Olá, Nina.");
  expect(enviados[0].texto).toContain(link);
});

test("a Recusa avisa o Solicitante com o motivo", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const { chamadoId, link } = await chamadoAberto(nina);

  await recusarChamado(ctx, admin, chamadoId, { motivo: "Fora do escopo do Projeto." });

  expect(enviados).toHaveLength(1);
  expect(enviados[0]).toMatchObject({
    para: "nina@exemplo.com",
    assunto: "Chamado “Erro ao emitir guia”: Recusado",
  });
  expect(enviados[0].texto).toContain("passou de Aberto para Recusado");
  expect(enviados[0].texto).toContain("Motivo: Fora do escopo do Projeto.");
  expect(enviados[0].texto).toContain(link);
});

test("cada mudança do status calculado a partir dos Itens avisa o Solicitante", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const { chamadoId, projetoId } = await chamadoAberto(nina);
  await aceitarChamado(ctx, admin, chamadoId);
  const a = await item(projetoId, "A", chamadoId);
  const sprint = await criarSprint(ctx, admin, {
    projetoId,
    inicio: "2026-02-02",
    fim: "2026-02-13",
  });
  enviados.length = 0;

  await moverItemParaSprint(ctx, admin, a, sprint.id);
  await iniciarSprint(ctx, admin, sprint.id);
  await mudarStatusDoItem(ctx, admin, a, "em_andamento");
  // mudança de coluna que não muda o status do Chamado não gera e-mail
  await mudarStatusDoItem(ctx, admin, a, "em_revisao");
  await mudarStatusDoItem(ctx, admin, a, "concluido");
  await aceitarHomologacao(ctx, admin, chamadoId);
  await reabrirChamado(ctx, admin, chamadoId, { itemId: a });

  expect(enviados.map((e) => e.assunto)).toEqual([
    "Chamado “Erro ao emitir guia”: Planejado",
    "Chamado “Erro ao emitir guia”: Em desenvolvimento",
    "Chamado “Erro ao emitir guia”: Em homologação",
    "Chamado “Erro ao emitir guia”: Concluído",
    "Chamado “Erro ao emitir guia”: Planejado",
  ]);
  expect(enviados[2].texto).toContain("passou de Em desenvolvimento para Em homologação");
  expect(enviados[2].texto).toContain("aceite ou reprove a entrega");
  expect(enviados[4].texto).toContain("Reabertura");
  expect(enviados.every((e) => e.para === "nina@exemplo.com")).toBe(true);
});

test("Comentário público de outra pessoa avisa o Solicitante; o do próprio Solicitante, não", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const bia = await usuarioDeNegocio("Bia");
  const davi = await desenvolvedor("Davi");
  const { chamadoId, link } = await chamadoAberto(nina, bia, davi);

  await comentar(ctx, nina, chamadoId, { texto: "Esqueci de dizer: é no Chrome." });
  expect(enviados).toEqual([]);

  await comentar(ctx, davi, chamadoId, { texto: "Pode mandar uma captura de tela?" });
  await comentar(ctx, bia, chamadoId, { texto: "Aqui também acontece." });

  expect(enviados).toHaveLength(2);
  expect(enviados[0]).toMatchObject({
    para: "nina@exemplo.com",
    assunto: "Novo comentário no Chamado “Erro ao emitir guia”",
  });
  expect(enviados[0].texto).toContain("Davi comentou");
  expect(enviados[0].texto).toContain("Pode mandar uma captura de tela?");
  expect(enviados[0].texto).toContain(link);
  expect(enviados[1].texto).toContain("Bia comentou");
});

test("Comentário interno nunca envia e-mail nem aparece em e-mail algum", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const { chamadoId } = await chamadoAberto(nina, davi);

  await comentar(ctx, davi, chamadoId, { texto: "Segredo do Time", interno: true });
  expect(enviados).toEqual([]);

  // os e-mails seguintes não carregam o interno
  await comentar(ctx, davi, chamadoId, { texto: "Vamos olhar." });
  await aceitarChamado(ctx, admin, chamadoId);
  expect(enviados).toHaveLength(2);
  expect(JSON.stringify(enviados)).not.toContain("Segredo do Time");
});

test("Solicitante desativado não recebe e-mail", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const { chamadoId } = await chamadoAberto(nina, davi);
  await desativarUsuario(ctx, admin, nina.id);

  await aceitarChamado(ctx, admin, chamadoId);
  await comentar(ctx, davi, chamadoId, { texto: "Alguém aí?" });

  expect(enviados).toEqual([]);
});

test("falha no envio não desfaz a operação que a originou", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const { chamadoId } = await chamadoAberto(nina, davi);
  derrubarCorreio();

  await aceitarChamado(ctx, admin, chamadoId);
  await comentar(ctx, davi, chamadoId, { texto: "Recebido." });

  expect((await obterChamado(ctx, nina, chamadoId)).status).toBe("em_analise");
  expect(await listarComentarios(ctx, nina, chamadoId)).toHaveLength(1);
});

test("operação recusada não envia e-mail", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const { chamadoId } = await chamadoAberto(nina);

  await expect(recusarChamado(ctx, admin, chamadoId, { motivo: " " })).rejects.toThrow();

  expect(enviados).toEqual([]);
});

test("Solicitante desvinculado do Projeto não recebe mais e-mails do Chamado", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const { chamadoId, projetoId } = await chamadoAberto(nina, davi);
  await desvincularUsuario(ctx, admin, { usuarioId: nina.id, projetoId });

  await aceitarChamado(ctx, admin, chamadoId);
  await comentar(ctx, davi, chamadoId, { texto: "Ainda está aí?" });

  expect(enviados).toEqual([]);
});

test("quebras de linha no título não chegam ao assunto do e-mail", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { id } = await abrirChamado(ctx, nina, {
    projetoId: projeto.id,
    titulo: "Erro\r\nBcc: alguem@exemplo.com",
    descricao: "x",
    tipo: "problema",
    urgencia: "baixa",
  });
  enviados.length = 0;

  await aceitarChamado(ctx, admin, id);

  expect(enviados[0].assunto).toBe("Chamado “Erro Bcc: alguem@exemplo.com”: Em análise");
  expect((await obterChamado(ctx, nina, id)).titulo).toBe("Erro Bcc: alguem@exemplo.com");
});

test("central de notificações registra abertura, comentários, atribuição e homologação com controle de lidas e não lidas", async () => {
  const admin = await administrador();
  const gil = await gerente("Gil");
  const davi = await desenvolvedor("Davi");
  const nina = await usuarioDeNegocio("Nina");
  const otavio = await usuarioDeNegocio("Otávio");
  const projeto = await projetoCom("ITCD", gil, davi, nina, otavio);

  // 1. Abertura de Chamado avisa Gerente e Admin na central (nunca o próprio Solicitante)
  const { id: chamadoId } = await abrirChamado(ctx, nina, {
    projetoId: projeto.id,
    titulo: "Erro no cálculo",
    descricao: "Detalhe",
    tipo: "problema",
    urgencia: "alta",
  });
  expect(await contarNotificacoesNaoLidas(ctx, gil)).toBe(1);
  expect(await contarNotificacoesNaoLidas(ctx, admin)).toBe(1);
  expect(await contarNotificacoesNaoLidas(ctx, nina)).toBe(0);

  // 2. Aceite avisa Solicitante; Item atribuído ao Davi avisa o Davi
  await aceitarChamado(ctx, gil, chamadoId);
  const { id: itemId } = await criarItem(ctx, gil, {
    projetoId: projeto.id,
    chamadoId,
    titulo: "Corrigir cálculo",
    descricao: "",
    tipo: "defeito",
    responsavelId: davi.id,
  });
  expect(await contarNotificacoesNaoLidas(ctx, davi)).toBe(1);
  expect((await listarNotificacoes(ctx, davi)).notificacoes[0]).toMatchObject({
    tipo: "item_atribuido",
    link: `/projetos/${projeto.id}/itens/${itemId}`,
    lida: false,
  });

  // 3. Comentário público da Nina avisa Gil (Gerente), Admin e Davi (responsável pelo Item)
  await comentar(ctx, nina, chamadoId, { texto: "Segue o cenário de teste." });
  expect((await listarNotificacoes(ctx, davi)).notificacoes[0]).toMatchObject({
    tipo: "comentario_publico",
    detalhe: "Segue o cenário de teste.",
  });
  expect((await listarNotificacoes(ctx, admin)).notificacoes[0]).toMatchObject({
    tipo: "comentario_publico",
    detalhe: "Segue o cenário de teste.",
  });

  // 4. Comentário interno do Davi avisa o Time (Gil e Admin), mas NUNCA chega a Nina nem Otávio
  const antesNina = await contarNotificacoesNaoLidas(ctx, nina);
  await comentar(ctx, davi, chamadoId, { texto: "Bug na query SQL", interno: true });
  expect(await contarNotificacoesNaoLidas(ctx, nina)).toBe(antesNina);
  expect(await contarNotificacoesNaoLidas(ctx, otavio)).toBe(0);
  expect((await listarNotificacoes(ctx, gil)).notificacoes[0]).toMatchObject({
    tipo: "comentario_interno",
    detalhe: "Bug na query SQL",
  });
  expect((await listarNotificacoes(ctx, admin)).notificacoes[0]).toMatchObject({
    tipo: "comentario_interno",
    detalhe: "Bug na query SQL",
  });

  // 5. Quando entra Em homologação, TODOS os Usuários de negócio do Projeto são avisados
  const sprint = await criarSprint(ctx, gil, {
    projetoId: projeto.id,
    inicio: "2026-02-02",
    fim: "2026-02-13",
  });
  await moverItemParaSprint(ctx, gil, itemId, sprint.id);
  await iniciarSprint(ctx, gil, sprint.id);
  await mudarStatusDoItem(ctx, davi, itemId, "concluido");
  expect(await contarNotificacoesNaoLidas(ctx, otavio)).toBe(1);
  expect((await listarNotificacoes(ctx, otavio)).notificacoes[0]).toMatchObject({
    tipo: "status_alterado",
    titulo: "Chamado #1 agora está Em homologação",
  });

  // 6. Marcar lida, não lida, abrir e marcar todas como lidas (isolado por usuário)
  const listaGil = await listarNotificacoes(ctx, gil);
  const primeira = listaGil.notificacoes[0]!;
  // outro usuário não consegue alterar a notificação do Gil
  await marcarNotificacaoComoLida(ctx, davi, primeira.id);
  expect(await contarNotificacoesNaoLidas(ctx, gil)).toBe(listaGil.naoLidas);

  await marcarNotificacaoComoLida(ctx, gil, primeira.id);
  expect(await contarNotificacoesNaoLidas(ctx, gil)).toBe(listaGil.naoLidas - 1);

  await marcarNotificacaoComoNaoLida(ctx, gil, primeira.id);
  expect(await contarNotificacoesNaoLidas(ctx, gil)).toBe(listaGil.naoLidas);

  const destino = await abrirNotificacao(ctx, gil, primeira.id);
  expect(destino).toBe(`/projetos/${projeto.id}/chamados/${chamadoId}`);
  expect(await contarNotificacoesNaoLidas(ctx, gil)).toBe(listaGil.naoLidas - 1);

  await marcarTodasComoLidas(ctx, gil);
  expect(await contarNotificacoesNaoLidas(ctx, gil)).toBe(0);
  expect((await listarNotificacoes(ctx, gil, { somenteNaoLidas: true })).notificacoes).toEqual([]);

  // 7. Reatribuir Item na edição notifica o novo responsável (mas manter igual não duplica)
  const antesDavi = await contarNotificacoesNaoLidas(ctx, davi);
  await editarItem(ctx, gil, itemId, {
    titulo: "Corrigir cálculo v2",
    descricao: "",
    tipo: "defeito",
    responsavelId: davi.id,
    chamadoId,
  });
  expect(await contarNotificacoesNaoLidas(ctx, davi)).toBe(antesDavi);
});
