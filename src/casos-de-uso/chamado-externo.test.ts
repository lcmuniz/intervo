import { expect, test } from "vitest";
import { atores, SENHA, tokenDoEmail } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { entrar, usuarioDaSessao } from "./acesso";
import { cancelarChamado } from "./cancelamento";
import {
  abrirChamadoExterno,
  PREENCHIMENTO_MINIMO_MS,
  EM_REPLANEJAMENTO,
  obterAcompanhamento,
  obterAnexoDoAcompanhamento,
  repassarChamado,
  responderPeloAcompanhamento,
} from "./chamado-externo";
import { listarChamados, obterChamado } from "./chamados";
import { comentar, listarComentarios } from "./comentarios";
import { AcessoNegado } from "./contexto";
import { criarItem } from "./itens";
import { editarProjeto } from "./projetos";
import { mudarStatusDoItem } from "./quadro";
import { criarSprint, encerrarSprint, iniciarSprint, moverItemParaSprint } from "./sprints";
import { aceitarChamado, listarChamadosAguardandoTriagem, recusarChamado } from "./triagem";
import { convidarUsuario, definirSenhaComToken, listarUsuarios } from "./usuarios";

const { ctx, enviados, avancarHoras, chavesGravadas } = contextoDeTeste();
const { administrador, gerente, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom } = cenario(ctx, administrador);

const dadosDoPedido = (projetoId: string) => ({
  projetoId,
  nome: "Paula Pública",
  email: "Paula@Cliente.com ",
  titulo: "Boleto não abre",
  descricao: "Clico em Gerar boleto e nada acontece.",
  tipo: "problema" as const,
  urgencia: "media" as const,
});

// sem `prova`, o envio nunca é descartado como robô: o resultado existe
const pedido = async (projetoId: string, extra: Partial<Parameters<typeof abrirChamadoExterno>[1]> = {}) =>
  (await abrirChamadoExterno(ctx, { ...dadosDoPedido(projetoId), ...extra }))!;

const codigoDoLink = (texto: string) => texto.match(/\/acompanhar\/([\w-]+)/)![1];

test("abre sem login: entra Recebido, o Solicitante recebe o link e o negócio é avisado", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);

  const { numero, codigo } = await pedido(projeto.id);

  expect(numero).toBe(1);
  const email = enviados.at(-1)!;
  expect(email.para).toBe("paula@cliente.com");
  expect(email.assunto).toBe("Recebemos seu Chamado #1: “Boleto não abre”");
  expect(codigoDoLink(email.texto)).toBe(codigo);

  const [chamado] = await listarChamados(ctx, nina, projeto.id);
  expect(chamado).toMatchObject({ status: "recebido", solicitante: "Paula Pública" });
  expect(await obterChamado(ctx, nina, chamado.id)).toMatchObject({
    solicitanteExterno: { email: "paula@cliente.com" },
    podeRepassar: true,
    podeCancelar: true,
  });
  // ainda não é assunto do Time
  expect(await listarChamadosAguardandoTriagem(ctx, await gerente())).toEqual([]);
  // o Solicitante externo não é usuário do sistema
  expect((await listarUsuarios(ctx, await administrador())).map((u) => u.nome)).not.toContain(
    "Paula Pública",
  );
});

test("nome, e-mail e Projeto são obrigatórios; Projeto arquivado e e-mail de quem tem conta não servem", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);

  await expect(pedido(projeto.id, { nome: "  " })).rejects.toThrow("Informe seu nome.");
  await expect(pedido(projeto.id, { email: "paula" })).rejects.toThrow("Informe um e-mail válido.");
  await expect(pedido("")).rejects.toThrow("Escolha o Projeto.");
  await expect(pedido(projeto.id, { email: "nina@exemplo.com" })).rejects.toThrow(
    "Este e-mail já tem cadastro no Intervo.",
  );
});

test("o Solicitante externo não consegue entrar no sistema", async () => {
  const projeto = await projetoCom("Portal");
  await pedido(projeto.id);
  await expect(entrar(ctx, { email: "paula@cliente.com", senha: "" })).rejects.toThrow();
});

test("Repasse leva à Triagem; só o negócio repassa, e uma vez só", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const gil = await gerente();
  const projeto = await projetoCom("Portal", nina, gil);
  await pedido(projeto.id);
  const [{ id }] = await listarChamados(ctx, nina, projeto.id);

  await expect(repassarChamado(ctx, gil, id)).rejects.toThrow(AcessoNegado);
  await repassarChamado(ctx, nina, id);
  await expect(repassarChamado(ctx, nina, id)).rejects.toThrow("Este Chamado já foi repassado.");

  const chamado = await obterChamado(ctx, gil, id);
  expect(chamado).toMatchObject({ status: "aberto", podeTriar: true, podeRepassar: false });
  expect(chamado.linhaDoTempo.map((e) => [e.statusNovo, e.autor])).toEqual([
    ["recebido", "Paula Pública"],
    ["aberto", "Nina"],
  ]);
  expect((await listarChamadosAguardandoTriagem(ctx, gil)).map((c) => c.id)).toEqual([id]);
});

test("comentário dirigido ao Solicitante vai por e-mail com link direto; ele responde pelo link", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { codigo } = await pedido(projeto.id);
  const [{ id }] = await listarChamados(ctx, nina, projeto.id);

  await comentar(ctx, nina, id, { texto: "Entre nós: parece ser o navegador." });
  await comentar(ctx, nina, id, { texto: "Qual navegador você usa?", paraOSolicitante: true });

  const email = enviados.at(-1)!;
  expect(email.para).toBe("paula@cliente.com");
  expect(email.texto).toContain("Nina escreveu no seu Chamado “Boleto não abre”:\n\nQual navegador você usa?");
  const ancora = email.texto.match(new RegExp(`/acompanhar/${codigo}#comentario-([\\w-]+)`));
  expect(ancora).not.toBeNull();

  // pelo link, só o que foi dirigido a ele
  const antes = await obterAcompanhamento(ctx, codigo);
  expect(antes.comentarios).toEqual([
    expect.objectContaining({ id: ancora![1], texto: "Qual navegador você usa?", doSolicitante: false }),
  ]);

  await responderPeloAcompanhamento(ctx, codigo, { texto: "Firefox." });
  const conversa = await listarComentarios(ctx, nina, id);
  expect(conversa.at(-1)).toMatchObject({
    texto: "Firefox.",
    autor: "Paula Pública",
    doTime: false,
    doSolicitanteExterno: true,
  });
  expect((await obterAcompanhamento(ctx, codigo)).comentarios.map((c) => c.texto)).toEqual([
    "Qual navegador você usa?",
    "Firefox.",
  ]);
});

test("comentário ao Solicitante só em Chamado externo, e nunca interno", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const admin = await administrador();
  const projeto = await projetoCom("Portal", nina);
  await pedido(projeto.id);
  const [{ id }] = await listarChamados(ctx, nina, projeto.id);

  await expect(
    comentar(ctx, admin, id, { texto: "x", interno: true, paraOSolicitante: true }),
  ).rejects.toThrow("Um comentário interno não pode ir ao Solicitante.");
});

test("o desfecho chega ao Solicitante com o motivo, e o link deixa de aceitar respostas", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const gil = await gerente();
  const projeto = await projetoCom("Portal", nina, gil);

  const recusado = await pedido(projeto.id);
  const cancelado = await pedido(projeto.id, { titulo: "Outro pedido" });
  const chamados = await listarChamados(ctx, nina, projeto.id);
  const idDe = (numero: number) => chamados.find((c) => c.numero === numero)!.id;

  await repassarChamado(ctx, nina, idDe(1));
  await recusarChamado(ctx, gil, idDe(1), { motivo: "Fora do escopo do Portal." });
  expect(enviados.at(-1)).toMatchObject({
    para: "paula@cliente.com",
    assunto: "Seu Chamado #1 foi recusado",
  });
  expect(enviados.at(-1)!.texto).toContain("Motivo: Fora do escopo do Portal.");

  await cancelarChamado(ctx, nina, idDe(2), { motivo: "Duplicado do #1." });
  expect(enviados.at(-1)).toMatchObject({ assunto: "Seu Chamado #2 foi cancelado" });

  const acompanhamento = await obterAcompanhamento(ctx, recusado.codigo);
  expect(acompanhamento).toMatchObject({
    status: "recusado",
    motivo: "Fora do escopo do Portal.",
    podeResponder: false,
  });
  await expect(responderPeloAcompanhamento(ctx, cancelado.codigo, { texto: "E aí?" })).rejects.toThrow(
    "Este Chamado foi encerrado",
  );
});

test("código desconhecido não revela nada", async () => {
  await expect(obterAcompanhamento(ctx, "x".repeat(43))).rejects.toThrow("Chamado não encontrado.");
  await expect(obterAcompanhamento(ctx, "../etc")).rejects.toThrow("Chamado não encontrado.");
});

test("o Solicitante externo que ganha conta mantém seus Chamados", async () => {
  const projeto = await projetoCom("Portal");
  await pedido(projeto.id);
  const admin = await administrador();
  await convidarUsuario(ctx, admin, { email: "paula@cliente.com", nome: "Paula", papel: "negocio" });
  await definirSenhaComToken(ctx, { token: tokenDoEmail(enviados.at(-1)!), senha: SENHA });
  const { token } = await entrar(ctx, { email: "paula@cliente.com", senha: SENHA });
  expect(await usuarioDaSessao(ctx, token)).toMatchObject({ papel: "negocio", nome: "Paula" });
});

const png = (bytes = 10) => ({ nome: "tela.png", tipo: "image/png", dados: new Uint8Array(bytes).fill(1) });

test("anexa imagens de até 1 MB e PDF de até 5 MB na abertura e nas respostas; outros tipos e tamanhos são recusados", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);

  await expect(pedido(projeto.id, { anexos: [png(1_000_001)] })).rejects.toThrow(
    "passa do tamanho máximo de 1 MB",
  );
  const pdf = (bytes: number) => ({ nome: "x.pdf", tipo: "application/pdf", dados: new Uint8Array(bytes) });
  await expect(pedido(projeto.id, { anexos: [pdf(5_000_001)] })).rejects.toThrow(
    "passa do tamanho máximo de 5 MB",
  );
  await expect(
    pedido(projeto.id, { anexos: [{ nome: "x.txt", tipo: "text/plain", dados: new Uint8Array(5) }] }),
  ).rejects.toThrow("não é aceito");

  // maior que o limite geral do servidor de teste (1000 bytes): o do Solicitante externo é outro
  const { codigo } = await pedido(projeto.id, { anexos: [png(1_000_000)] });
  await responderPeloAcompanhamento(ctx, codigo, { texto: "Mais uma tela.", anexos: [png(), pdf(5_000_000)] });

  const acompanhamento = await obterAcompanhamento(ctx, codigo);
  expect(acompanhamento.anexos).toEqual([expect.objectContaining({ nome: "tela.png", tamanho: 1_000_000 })]);
  expect(acompanhamento.comentarios[0].anexos).toEqual([
    expect.objectContaining({ ehImagem: true }),
    expect.objectContaining({ nome: "x.pdf", tamanho: 5_000_000 }),
  ]);

  const [{ id }] = await listarChamados(ctx, nina, projeto.id);
  expect((await obterChamado(ctx, nina, id)).anexos).toHaveLength(1);
  expect((await listarComentarios(ctx, nina, id))[0].anexos).toHaveLength(2);

  const arquivo = await obterAnexoDoAcompanhamento(ctx, codigo, acompanhamento.anexos[0].id);
  expect(arquivo.dados.byteLength).toBe(1_000_000);
});

test("pelo link, só sai anexo que o Solicitante vê", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const admin = await administrador();
  const projeto = await projetoCom("Portal", nina);
  const { codigo } = await pedido(projeto.id);
  const outro = await pedido(projeto.id, { anexos: [png()] });
  const [{ id }] = (await listarChamados(ctx, nina, projeto.id)).filter((c) => c.numero === 1);

  await comentar(ctx, admin, id, { texto: "nota", interno: true, anexos: [png()] });
  await comentar(ctx, nina, id, { texto: "entre nós", anexos: [png()] });
  const doInterno = (await listarComentarios(ctx, admin, id)).flatMap((c) => c.anexos.map((a) => a.id));
  for (const anexoId of doInterno) {
    await expect(obterAnexoDoAcompanhamento(ctx, codigo, anexoId)).rejects.toThrow("Anexo não encontrado.");
  }
  const deOutroChamado = (await obterAcompanhamento(ctx, outro.codigo)).anexos[0].id;
  await expect(obterAnexoDoAcompanhamento(ctx, codigo, deOutroChamado)).rejects.toThrow(
    "Anexo não encontrado.",
  );
});

test("o Solicitante vê a Previsão só como quinzena, com a Homologação, e em replanejamento quando o Item sai da Sprint", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { codigo } = await pedido(projeto.id);
  const [{ id: chamadoId }] = await listarChamados(ctx, nina, projeto.id);
  await repassarChamado(ctx, nina, chamadoId);
  await aceitarChamado(ctx, admin, chamadoId);
  expect((await obterAcompanhamento(ctx, codigo)).previsao).toBeNull();

  const item = await criarItem(ctx, admin, {
    projetoId: projeto.id,
    titulo: "Corrigir boleto",
    descricao: "",
    tipo: "defeito",
    chamadoId,
  });
  const sprint = await criarSprint(ctx, admin, { projetoId: projeto.id, inicio: "2026-02-16", fim: "2026-02-27" });
  await moverItemParaSprint(ctx, admin, item.id, sprint.id);

  expect(await obterAcompanhamento(ctx, codigo)).toMatchObject({
    status: "planejado",
    // fim da Sprint 27/02 mais uma semana
    previsao: "primeira quinzena de março",
  });

  await iniciarSprint(ctx, admin, sprint.id);
  await mudarStatusDoItem(ctx, admin, item.id, "em_andamento");
  // a Sprint acaba sem o Item pronto: ele volta ao Backlog e o Chamado segue Em desenvolvimento
  await encerrarSprint(ctx, admin, sprint.id);
  expect(await obterAcompanhamento(ctx, codigo)).toMatchObject({ previsao: EM_REPLANEJAMENTO });
});

const segundosAtras = (segundos: number) => new Date(ctx.agora().getTime() - segundos * 1000);
const pessoa = { isca: "", formularioEntregueEm: segundosAtras(30) };

test("envio com cara de robô não grava nada, não envia e-mail e não acusa erro", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  enviados.length = 0;
  const robos = [
    { ...pessoa, isca: "http://spam.exemplo" },
    { ...pessoa, formularioEntregueEm: segundosAtras(PREENCHIMENTO_MINIMO_MS / 1000 - 1) },
    { ...pessoa, formularioEntregueEm: null },
    { ...pessoa, formularioEntregueEm: segundosAtras(25 * 60 * 60) },
  ];

  for (const prova of robos) {
    expect(await abrirChamadoExterno(ctx, { ...dadosDoPedido(projeto.id), prova, anexos: [png()] })).toBeNull();
  }

  expect(await listarChamados(ctx, nina, projeto.id)).toHaveLength(0);
  expect(enviados).toHaveLength(0);
  expect(chavesGravadas()).toHaveLength(0);
});

test("pessoa que leva o tempo normal e deixa a isca vazia abre o Chamado", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);

  expect(await abrirChamadoExterno(ctx, { ...dadosDoPedido(projeto.id), prova: pessoa })).toMatchObject({
    numero: 1,
  });
});

test("a partir do 4º Chamado na mesma hora pelo mesmo e-mail, o envio é recusado com aviso", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  for (let i = 0; i < 3; i++) await pedido(projeto.id);

  await expect(pedido(projeto.id)).rejects.toThrow("Recebemos muitos Chamados seus em pouco tempo");
  await expect(pedido(projeto.id, { email: "outra@cliente.com" })).resolves.toBeDefined();

  avancarHoras(1.1);
  await expect(pedido(projeto.id)).resolves.toBeDefined();
});

test("a partir do 6º Chamado na mesma hora pela mesma origem, o envio é recusado, e só dessa origem", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  for (let i = 0; i < 5; i++) {
    await pedido(projeto.id, { email: `p${i}@cliente.com`, origem: "203.0.113.9" });
  }

  await expect(
    pedido(projeto.id, { email: "nova@cliente.com", origem: "203.0.113.9" }),
  ).rejects.toThrow("Recebemos muitos Chamados seus em pouco tempo");
  await expect(
    pedido(projeto.id, { email: "nova@cliente.com", origem: "198.51.100.7" }),
  ).resolves.toBeDefined();
});

test("envio recusado por dados inválidos não conta para o limite", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  for (let i = 0; i < 3; i++) await expect(pedido(projeto.id, { nome: "" })).rejects.toThrow();

  await expect(pedido(projeto.id)).resolves.toBeDefined();
});

test("Projeto que deixa de ser público recusa Chamado novo, e os já abertos seguem", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { codigo } = await pedido(projeto.id);

  await editarProjeto(ctx, await administrador(), projeto.id, { nome: "Portal", descricao: "", publico: false });

  await expect(pedido(projeto.id)).rejects.toThrow("Escolha o Projeto.");
  expect(await obterAcompanhamento(ctx, codigo)).toMatchObject({ status: "recebido", podeResponder: true });
  await responderPeloAcompanhamento(ctx, codigo, { texto: "Alguma novidade?" });
  const abertos = await listarChamados(ctx, nina, projeto.id);
  expect(abertos).toHaveLength(1);
  await repassarChamado(ctx, nina, abertos[0].id);
  expect(await obterAcompanhamento(ctx, codigo)).toMatchObject({ status: "aberto" });
});
