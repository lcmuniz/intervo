import { expect, test } from "@playwright/test";
import { abrirProjeto, entrarComo, irParaAba } from "./apoio";
import { pessoas } from "./dados";

test("o Administrador cria, renomeia, arquiva e desarquiva um Projeto", async ({ browser }) => {
  const admin = await entrarComo(browser, pessoas.admin);
  await admin.getByRole("button", { name: "Novo Projeto" }).click();
  const novo = admin.getByRole("dialog", { name: "Novo Projeto" });
  await novo.getByLabel("Nome").fill("Projeto provisório");
  await novo.getByRole("button", { name: "Criar Projeto" }).click();
  await expect(admin.getByRole("heading", { name: "Chamados", exact: true })).toBeVisible();

  await irParaAba(admin, "Configurações");
  const dados = admin.getByRole("region", { name: "Dados do Projeto" });
  await dados.getByLabel("Nome").fill("Projeto renomeado");
  await dados.getByRole("button", { name: "Salvar Projeto" }).click();
  await expect(dados.getByRole("status")).toContainText("Projeto salvo.");

  await irParaAba(admin, "Pessoas");
  await admin.getByRole("button", { name: "Arquivar este Projeto" }).click();
  await admin.getByRole("button", { name: "Confirmar: Arquivar este Projeto" }).click();
  await expect(admin.getByRole("heading", { name: "Projetos", exact: true })).toBeVisible();
  await expect(admin.getByRole("link", { name: "Projeto renomeado" })).toBeHidden();

  await admin.getByText("Projetos arquivados").click();
  await admin.getByRole("button", { name: "Desarquivar Projeto renomeado" }).click();
  // navegar antes de a ação terminar pode cancelá-la
  await expect(admin.getByRole("button", { name: "Desarquivar Projeto renomeado" })).toBeHidden();
  await abrirProjeto(admin, "Projeto renomeado");
});

test("Projeto só aparece no formulário público enquanto for público", async ({ browser, page }) => {
  const opcao = page.getByLabel("Projeto").getByRole("option", { name: "Folha interna" });
  const admin = await entrarComo(browser, pessoas.admin);
  await admin.getByRole("button", { name: "Novo Projeto" }).click();
  await admin.getByLabel("Nome").fill("Folha interna");
  await expect(admin.getByLabel(/^Projeto público/)).not.toBeChecked();
  await admin.getByRole("button", { name: "Criar Projeto" }).click();
  await expect(admin).toHaveURL(/\/projetos\/[\w-]+/);
  const configuracoes = `${new URL(admin.url()).pathname.match(/^\/projetos\/[\w-]+/)![0]}/configuracoes`;

  await page.goto("/o/minha-organizacao/abrir-chamado");
  await expect(opcao).toHaveCount(0);

  for (const publico of [true, false]) {
    await admin.goto(configuracoes);
    await admin.getByLabel(/^Projeto público/).setChecked(publico);
    await admin.getByRole("button", { name: "Salvar Projeto" }).click();
    await expect(admin.getByText("Projeto salvo.")).toBeVisible();
    await admin.reload();
    await expect(admin.getByLabel(/^Projeto público/)).toBeChecked({ checked: publico });
    await page.reload();
    await expect(opcao).toHaveCount(publico ? 1 : 0);
  }
});
