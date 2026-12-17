import { expect, test } from "@playwright/test";
import { abrirProjeto, entrarComo } from "./apoio";
import { pessoas, projetos } from "./dados";

test("escolher Problema preenche a descrição com o roteiro, sem apagar o que a pessoa escreveu", async ({
  browser,
}) => {
  const nina = await entrarComo(browser, pessoas.nina);
  await abrirProjeto(nina, projetos.doNegocio);
  await nina.getByRole("link", { name: "Abrir Chamado" }).click();
  const descricao = nina.getByLabel("Descrição");

  await nina.getByLabel("Problema").check();
  await expect(descricao).toHaveValue(/^Passos para reproduzir:/);
  await nina.getByLabel("Funcionalidade").check();
  await expect(descricao).toHaveValue("");

  await descricao.fill("Quero exportar a lista.");
  await nina.getByLabel("Problema").check();
  await expect(descricao).toHaveValue("Quero exportar a lista.");
});

test("o formulário público também oferece o roteiro", async ({ page }) => {
  await page.goto("/o/minha-organizacao/abrir-chamado");
  await page.getByLabel("Problema").check();
  await expect(page.getByLabel("Descrição")).toHaveValue(/^Passos para reproduzir:/);
});
