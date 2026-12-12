import { expect, test } from "@playwright/test";
import { abrirProjeto, entrarComo, irParaAba, temAba } from "./apoio";
import { pessoas, projetos } from "./dados";

test("a aba Métricas é do Time; o negócio não a vê nem pelo endereço", async ({ browser }) => {
  const davi = await entrarComo(browser, pessoas.davi);
  const projeto = await abrirProjeto(davi, projetos.doTime);
  await irParaAba(davi, "Métricas");
  await expect(davi.getByRole("heading", { name: "Velocidade" })).toBeVisible();

  const nina = await entrarComo(browser, pessoas.nina);
  await abrirProjeto(nina, projetos.doTime);
  await expect(temAba(nina, "Métricas")).toHaveCount(0);
  await nina.goto(`${projeto}/metricas`);
  await expect(nina.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
});
