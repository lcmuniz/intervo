import { expect, test } from "@playwright/test";
import { entrarComo } from "./apoio";
import { pessoas, projetos } from "./dados";

test("o gestor abre o Painel e cada número leva à lista filtrada", async ({ browser }) => {
  const admin = await entrarComo(browser, pessoas.admin);
  await admin.getByRole("navigation").getByRole("link", { name: "Painel" }).click();
  await expect(admin.getByRole("heading", { name: "Painel", exact: true })).toBeVisible();

  const projeto = admin.getByRole("region", { name: projetos.doNegocio });
  await projeto.getByRole("link", { name: /Parados/ }).click();
  await expect(admin.getByRole("heading", { name: "Chamados", exact: true })).toBeVisible();
  await expect(admin.getByLabel("Só parados")).toBeChecked();

  await admin.goBack();
  await projeto.getByRole("link", { name: /Metas estouradas/ }).click();
  await expect(admin.getByLabel("Prazo")).toHaveValue("estourada");
});

test("o Desenvolvedor não tem Painel", async ({ browser }) => {
  const davi = await entrarComo(browser, pessoas.davi);
  await expect(davi.getByRole("link", { name: "Painel" })).toHaveCount(0);
  await davi.goto("/painel");
  await expect(davi.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
});
