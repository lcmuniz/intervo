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
  await criarSprint(admin, "2027-01-04", "2027-01-15");
  await planejar(admin, "Corrigir gerador de PDF", "Sprint #1");

  await nina.reload();
  await esperarStatus(nina, "Planejado");
  await expect(nina.getByRole("article")).toContainText("Previsão15/01/2027");

  await irParaAba(admin, "Sprints");
  await admin.getByRole("button", { name: "Iniciar Sprint #1" }).click();
  await expect(admin.getByRole("button", { name: "Encerrar Sprint #1" })).toBeVisible();
  await moverNoQuadro(admin, "Corrigir gerador de PDF", "Concluído");

  await nina.reload();
  // o trabalho do Time terminou: quem encerra o Chamado é a Solicitante, ao aceitar a entrega
  await esperarStatus(nina, "Em homologação");
  await nina.getByRole("radio", { name: "5" }).check();
  await nina.getByRole("button", { name: "Aceitar entrega" }).click();
  await esperarStatus(nina, "Concluído");
  // aceito pelo negócio, o Item não sai mais de Concluído no Quadro
  await irParaAba(admin, "Quadro");
  const entregue = admin.getByRole("listitem").filter({ hasText: "Corrigir gerador de PDF" });
  await expect(entregue).toContainText("Concluído");
  await expect(entregue.getByText("Outra coluna")).toHaveCount(0);
  const linhaDoTempo = nina.getByRole("region", { name: "Linha do tempo" });
  await expect(linhaDoTempo).toContainText("Chamado aberto");
  await expect(linhaDoTempo).toContainText("De Aberto para Em análise");
  await expect(linhaDoTempo).toContainText("De Planejado para Em homologação");
  await expect(linhaDoTempo).toContainText("De Em homologação para Concluído");
  await expect(linhaDoTempo).toContainText("Avaliação: 5 de 5.");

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

  await criarSprint(davi, "2027-02-01", "2027-02-12");
  await planejar(davi, "Consulta de arrecadação", "Sprint #1");
  await planejar(davi, "Tela do relatório", "Sprint #1");
  await irParaAba(davi, "Sprints");
  await davi.getByRole("button", { name: "Iniciar Sprint #1" }).click();
  await expect(davi.getByRole("button", { name: "Encerrar Sprint #1" })).toBeVisible();

  await moverNoQuadro(davi, "Consulta de arrecadação", "Em andamento");
  // o Item da Sprint ativa abre na aba Quadro, não no Backlog
  await davi.getByRole("link", { name: "Consulta de arrecadação" }).click();
  await expect(davi.getByRole("heading", { name: "Consulta de arrecadação" })).toBeVisible();
  await expect(temAba(davi, "Quadro")).toHaveAttribute("aria-current", "page");
  await expect(temAba(davi, "Backlog")).not.toHaveAttribute("aria-current", "page");
  await moverNoQuadro(davi, "Consulta de arrecadação", "Concluído");
  await moverNoQuadro(davi, "Tela do relatório", "Concluído");

  await irParaAba(davi, "Sprints");
  await davi.getByRole("button", { name: "Encerrar Sprint #1" }).click();
  await davi.getByRole("button", { name: "Confirmar: Encerrar Sprint #1" }).click();
  const sprint = davi.getByRole("region", { name: /Sprint #1/ });
  await expect(sprint).toContainText("Encerrada");
  await expect(sprint).toContainText("Consulta de arrecadação");
  await expect(sprint).toContainText("Tela do relatório");

  // o Chamado acompanhou sozinho, até esperar o aceite do negócio
  await davi.goto(chamado);
  await esperarStatus(davi, "Em homologação");
  await expect(davi.getByRole("button", { name: "Aceitar entrega" })).toHaveCount(0);

  // o negócio lê as Notas da Sprint no Progresso
  await nina.goto(chamado);
  await irParaAba(nina, "Progresso");
  const notas = nina.getByText("Notas da Sprint").locator("..");
  await expect(notas).toContainText("Relatório de arrecadação");
});
