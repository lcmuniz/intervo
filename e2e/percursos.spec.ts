import { expect, test } from "@playwright/test";
import {
  abrirChamado,
  abrirProjeto,
  criarItemNoChamado,
  criarSprint,
  entrarComo,
  esperarStatus,
  irParaAba,
  moverNoQuadro,
  planejar,
  temAba,
} from "./apoio";
import { pessoas, projetos } from "./dados";

test("percurso do negócio: abrir um Chamado e acompanhá-lo até Concluído", async ({ browser }) => {
  const nina = await entrarComo(browser, pessoas.nina);
  const projeto = await abrirProjeto(nina, projetos.doNegocio);
  const chamado = await abrirChamado(nina, "Guia de ITCD não emite");
  await esperarStatus(nina, "Aberto");
  await expect(nina.getByRole("article")).toContainText("Sem previsão");

  // o Time trabalha: Triagem, conversa interna, Item, Sprint
  const admin = await entrarComo(browser, pessoas.admin);
  await admin.getByRole("link", { name: "Triagem" }).click();
  await admin.getByRole("link", { name: "Guia de ITCD não emite" }).click();
  await admin.getByRole("button", { name: "Aceitar Chamado" }).click();
  await esperarStatus(admin, "Em análise");
  await admin.getByLabel("Novo comentário").fill("Suspeita de dívida técnica no gerador de PDF.");
  await admin.getByLabel("Comentário interno (só o Time vê)").check();
  await admin.getByRole("button", { name: "Comentar" }).click();
  await expect(admin.getByText("Interno: só o Time vê")).toBeVisible();
  await criarItemNoChamado(admin, "Corrigir gerador de PDF");
  await criarSprint(admin, "Sprint do negócio", "2027-01-04", "2027-01-15");
  await planejar(admin, "Corrigir gerador de PDF", "Sprint do negócio");

  await nina.reload();
  await esperarStatus(nina, "Planejado");
  await expect(nina.getByRole("article")).toContainText("Previsão15/01/2027");

  await irParaAba(admin, "Sprints");
  await admin.getByRole("button", { name: "Iniciar Sprint do negócio" }).click();
  await expect(admin.getByRole("button", { name: "Encerrar Sprint do negócio" })).toBeVisible();
  await moverNoQuadro(admin, "Corrigir gerador de PDF", "Concluído");

  await nina.reload();
  await esperarStatus(nina, "Concluído");
  const linhaDoTempo = nina.getByRole("region", { name: "Linha do tempo" });
  await expect(linhaDoTempo).toContainText("Chamado aberto");
  await expect(linhaDoTempo).toContainText("De Aberto para Em análise");
  await expect(linhaDoTempo).toContainText("De Planejado para Concluído");

  // o que o negócio não vê: a conversa interna do Time e o Quadro
  await expect(nina.getByText("Suspeita de dívida técnica")).toHaveCount(0);
  await expect(nina.getByText("Interno: só o Time vê")).toHaveCount(0);
  await expect(nina.getByLabel("Comentário interno (só o Time vê)")).toHaveCount(0);
  await expect(temAba(nina, "Progresso")).toBeVisible();
  await expect(temAba(nina, "Quadro")).toHaveCount(0);
  await nina.goto(`${projeto}/quadro`);
  await expect(nina.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
  expect(chamado).toContain(projeto);
});

test("percurso do Time: Triagem, Itens, Sprint, Quadro e encerramento", async ({ browser }) => {
  // um Chamado para o Time trabalhar
  const nina = await entrarComo(browser, pessoas.nina);
  await abrirProjeto(nina, projetos.doTime);
  const chamado = await abrirChamado(nina, "Relatório de arrecadação");

  const admin = await entrarComo(browser, pessoas.admin);
  await admin.getByRole("link", { name: "Triagem" }).click();
  await admin.getByRole("link", { name: "Relatório de arrecadação" }).click();
  await admin.getByRole("button", { name: "Aceitar Chamado" }).click();
  await esperarStatus(admin, "Em análise");

  const davi = await entrarComo(browser, pessoas.davi);
  await abrirProjeto(davi, projetos.doTime);
  await davi.getByRole("link", { name: "Relatório de arrecadação" }).click();
  await criarItemNoChamado(davi, "Consulta de arrecadação");
  await criarItemNoChamado(davi, "Tela do relatório");

  await criarSprint(davi, "Sprint do Time", "2027-02-01", "2027-02-12");
  await planejar(davi, "Consulta de arrecadação", "Sprint do Time");
  await planejar(davi, "Tela do relatório", "Sprint do Time");
  await irParaAba(davi, "Sprints");
  await davi.getByRole("button", { name: "Iniciar Sprint do Time" }).click();
  await expect(davi.getByRole("button", { name: "Encerrar Sprint do Time" })).toBeVisible();

  await moverNoQuadro(davi, "Consulta de arrecadação", "Em andamento");
  await moverNoQuadro(davi, "Consulta de arrecadação", "Concluído");
  await moverNoQuadro(davi, "Tela do relatório", "Concluído");

  await irParaAba(davi, "Sprints");
  await davi.getByRole("button", { name: "Encerrar Sprint do Time" }).click();
  const sprint = davi.getByRole("region", { name: /Sprint do Time/ });
  await expect(sprint).toContainText("Encerrada");
  await expect(sprint).toContainText("Consulta de arrecadação");
  await expect(sprint).toContainText("Tela do relatório");

  // o Chamado acompanhou sozinho
  await davi.goto(chamado);
  await esperarStatus(davi, "Concluído");
});
