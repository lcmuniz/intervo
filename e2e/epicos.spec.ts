import { expect, test } from "@playwright/test";
import { abrirProjeto, entrarComo, irParaAba } from "./apoio";
import { pessoas, projetos } from "./dados";

test("o Time cria um Épico, põe um Item nele e filtra o Backlog pelo Épico", async ({ browser }) => {
  const davi = await entrarComo(browser, pessoas.davi);
  await abrirProjeto(davi, projetos.doTime);
  await irParaAba(davi, "Épicos");
  await davi.getByLabel("Título").fill("Emissão de guias");
  await davi.getByRole("button", { name: "Criar Épico" }).click();
  await davi.getByRole("link", { name: /Emissão de guias/ }).click();
  await expect(davi.getByRole("heading", { name: /Emissão de guias/ })).toBeVisible();

  await davi.getByRole("link", { name: "Novo Item neste Épico" }).click();
  await expect(davi.getByRole("heading", { name: "Novo Item" })).toBeVisible();
  await davi.getByLabel("Título").fill("Tela de emissão");
  await davi.getByLabel("História").check();
  await davi.getByLabel("Pontos (opcional)").fill("3");
  await davi.getByRole("button", { name: "Criar Item" }).click();
  await expect(davi.getByRole("heading", { name: "Backlog", exact: true })).toBeVisible();

  await davi.getByLabel("Épico").selectOption({ label: "E-1 — Emissão de guias" });
  await davi.getByRole("button", { name: "Filtrar" }).click();
  await expect(davi.getByRole("link", { name: /Tela de emissão/ })).toBeVisible();
  await davi.getByRole("link", { name: /^E-\d+$/ }).first().click();
  await expect(davi.getByText("0% (0 de 3 pontos)")).toBeVisible();
});
