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
  await abrirProjeto(admin, "Projeto renomeado");
});
