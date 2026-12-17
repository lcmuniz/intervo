import { eq } from "drizzle-orm";
import { expect, test } from "vitest";
import { projetos } from "@/db/esquema";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { abrirChamadoExterno, listarProjetosParaChamadoExterno } from "./chamado-externo";
import { abrirChamado, buscarChamados, obterChamado } from "./chamados";
import { comentar, listarPessoasMencionaveis } from "./comentarios";
import { AcessoNegado, NaoEncontrado } from "./contexto";
import { redefinirDuasEtapas } from "./duas-etapas";
import { buscarItens, criarItem, listarResponsaveisPossiveis, obterItem } from "./itens";
import { contarNotificacoesNaoLidas } from "./notificacoes";
import { exigirOrganizacaoUnicaParaOKeycloak } from "./organizacoes";
import {
  arquivarProjeto,
  desarquivarProjeto,
  desvincularUsuario,
  editarProjeto,
  listarProjetos,
  listarProjetosArquivados,
  listarVinculaveis,
  obterProjeto,
  vincularUsuario,
} from "./projetos";
import { listarChamadosAguardandoTriagem } from "./triagem";
import { desativarUsuario, editarUsuario, listarUsuarios, reativarUsuario } from "./usuarios";

// Cada caso de uso que lê ou altera dados, visto do Administrador de uma Organização sobre a outra.
const { ctx, enviados, avancarHoras } = contextoDeTeste();
const a = atores(ctx, enviados, { organizacao: "Alfa" });
const b = atores(ctx, enviados, { organizacao: "Beta" });
const cenarioA = cenario(ctx, a.administrador);
const cenarioB = cenario(ctx, b.administrador);

/** A Organização Beta com um Projeto público, uma Usuária de negócio vinculada e um Chamado Aberto. */
async function beta() {
  const nina = await b.usuarioDeNegocio("Nina");
  const projeto = await cenarioB.projetoCom("Segredo da Beta", nina);
  const chamado = await abrirChamado(ctx, nina, {
    projetoId: projeto.id,
    titulo: "Erro secreto",
    descricao: "Só a Beta vê.",
    tipo: "problema",
    urgencia: "alta",
  });
  const item = await cenarioB.item(projeto.id, "Item secreto");
  return { nina, projeto, chamado, item };
}

test("o Administrador não alcança Projeto, Chamado nem Item de outra Organização", async () => {
  const { projeto, chamado, item } = await beta();
  const ana = await a.administrador();
  await expect(obterProjeto(ctx, ana, projeto.id)).rejects.toThrow(AcessoNegado);
  await expect(obterChamado(ctx, ana, chamado.id)).rejects.toThrow(AcessoNegado);
  await expect(obterItem(ctx, ana, item)).rejects.toThrow(AcessoNegado);
  await expect(comentar(ctx, ana, chamado.id, { texto: "oi" })).rejects.toThrow(AcessoNegado);
});

test("listas, busca e Triagem mostram só a própria Organização", async () => {
  await beta();
  const ana = await a.administrador();
  await cenarioA.projetoCom("Portal da Alfa");
  expect((await listarProjetos(ctx, ana)).map((p) => p.nome)).toEqual(["Portal da Alfa"]);
  expect(await listarChamadosAguardandoTriagem(ctx, ana)).toEqual([]);
  expect(await buscarChamados(ctx, ana, "secreto")).toEqual([]);
  expect(await buscarItens(ctx, ana, "secreto")).toEqual([]);
  expect((await listarUsuarios(ctx, ana)).map((u) => u.nome)).toEqual(["Ana Admin"]);
});

test("o Administrador não arquiva, edita nem desarquiva Projeto de outra Organização", async () => {
  const { projeto } = await beta();
  const ana = await a.administrador();
  await arquivarProjeto(ctx, ana, projeto.id);
  await expect(editarProjeto(ctx, ana, projeto.id, { nome: "Meu", descricao: "", publico: false })).rejects.toThrow(
    NaoEncontrado,
  );
  const [linha] = await ctx.db.select().from(projetos).where(eq(projetos.id, projeto.id));
  expect(linha).toMatchObject({ nome: "Segredo da Beta", arquivadoEm: null });

  await arquivarProjeto(ctx, await b.administrador(), projeto.id);
  await desarquivarProjeto(ctx, ana, projeto.id);
  expect(await listarProjetosArquivados(ctx, ana)).toEqual([]);
  expect(await listarProjetosArquivados(ctx, await b.administrador())).toHaveLength(1);
});

test("vínculos só entre pessoas e Projetos da mesma Organização", async () => {
  const { nina, projeto } = await beta();
  const ana = await a.administrador();
  const daAlfa = await cenarioA.projetoCom("Portal da Alfa");
  await expect(vincularUsuario(ctx, ana, { usuarioId: nina.id, projetoId: daAlfa.id })).rejects.toThrow(NaoEncontrado);
  const davi = await a.desenvolvedor();
  await expect(vincularUsuario(ctx, ana, { usuarioId: davi.id, projetoId: projeto.id })).rejects.toThrow(NaoEncontrado);
  expect((await listarVinculaveis(ctx, ana, daAlfa.id)).map((p) => p.nome)).toEqual(["Davi"]);

  await desvincularUsuario(ctx, ana, { usuarioId: nina.id, projetoId: projeto.id });
  await expect(obterProjeto(ctx, nina, projeto.id)).resolves.toBeTruthy();
});

test("gestão de usuários não alcança pessoas de outra Organização", async () => {
  const { nina } = await beta();
  const ana = await a.administrador();
  const dados = { email: "nina@beta.exemplo.com", nome: "Nina", papel: "negocio" as const };
  await expect(editarUsuario(ctx, ana, nina.id, dados)).rejects.toThrow(NaoEncontrado);
  await expect(desativarUsuario(ctx, ana, nina.id)).rejects.toThrow(NaoEncontrado);
  await expect(reativarUsuario(ctx, ana, nina.id)).rejects.toThrow(NaoEncontrado);
  await expect(redefinirDuasEtapas(ctx, ana, nina.id)).rejects.toThrow(NaoEncontrado);
});

test("o Administrador de outra Organização não conta como o Administrador ativo que resta", async () => {
  await b.administrador();
  const ana = await a.administrador();
  await expect(
    editarUsuario(ctx, ana, ana.id, { email: ana.email, nome: ana.nome, username: ana.username, papel: "gerente" }),
  ).rejects.toThrow("O Intervo precisa de ao menos um Administrador ativo.");
});

test("notificações e menções não chegam ao Administrador de outra Organização", async () => {
  const anaDaBeta = await b.administrador();
  const antes = await contarNotificacoesNaoLidas(ctx, anaDaBeta);
  const nina = await a.usuarioDeNegocio("Nina");
  const projeto = await cenarioA.projetoCom("Portal da Alfa", nina);
  const chamado = await abrirChamado(ctx, nina, {
    projetoId: projeto.id,
    titulo: "Erro",
    descricao: `Ajuda, @${anaDaBeta.username}`,
    tipo: "problema",
    urgencia: "alta",
  });
  await comentar(ctx, await a.administrador(), chamado.id, { texto: `@${anaDaBeta.username} veja` });
  avancarHoras(1);
  expect(await contarNotificacoesNaoLidas(ctx, anaDaBeta)).toBe(antes);

  const ana = await a.administrador();
  const mencionaveis = await listarPessoasMencionaveis(ctx, nina, projeto.id);
  expect(mencionaveis.map((p) => p.username)).toEqual([ana.username]);
  expect((await listarResponsaveisPossiveis(ctx, ana, projeto.id)).map((p) => p.id)).toEqual([ana.id]);
  await expect(
    criarItem(ctx, ana, { projetoId: projeto.id, titulo: "X", descricao: "", tipo: "historia", responsavelId: anaDaBeta.id }),
  ).rejects.toThrow();
});

test("formulário público por Organização; sem slug, só com uma Organização na instalação", async () => {
  await cenarioA.projetoCom("Portal da Alfa");
  expect((await listarProjetosParaChamadoExterno(ctx))?.map((p) => p.nome)).toEqual(["Portal da Alfa"]);
  await expect(exigirOrganizacaoUnicaParaOKeycloak(ctx)).resolves.toBeUndefined();

  await cenarioB.projetoCom("Portal da Beta");
  expect(await listarProjetosParaChamadoExterno(ctx)).toBeNull();
  expect((await listarProjetosParaChamadoExterno(ctx, "beta"))?.map((p) => p.nome)).toEqual(["Portal da Beta"]);
  expect(await listarProjetosParaChamadoExterno(ctx, "nao-existe")).toBeNull();
  await expect(exigirOrganizacaoUnicaParaOKeycloak(ctx)).rejects.toThrow("Keycloak");
});

test("o limite de Chamados externos de uma Organização não barra a outra", async () => {
  const alfa = await cenarioA.projetoCom("Portal da Alfa");
  const betaP = await cenarioB.projetoCom("Portal da Beta");
  const pedido = (projetoId: string) =>
    abrirChamadoExterno(ctx, {
      projetoId,
      nome: "Paula",
      email: "paula@cliente.com",
      titulo: "Boleto",
      descricao: "Não abre.",
      tipo: "problema",
      urgencia: "media",
    });
  let barrado = false;
  for (let i = 0; i < 50 && !barrado; i++) {
    barrado = await pedido(alfa.id).then(
      () => false,
      () => true,
    );
  }
  expect(barrado).toBe(true);
  await expect(pedido(betaP.id)).resolves.toBeTruthy();
});
