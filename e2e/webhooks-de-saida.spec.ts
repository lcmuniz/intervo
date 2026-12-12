import { expect, test } from "@playwright/test";
import { abrirProjeto, entrarComo, irParaAba } from "./apoio";
import { pessoas, projetos } from "./dados";

test("o gestor cadastra e apaga um webhook de saída", async ({ browser }) => {
  const admin = await entrarComo(browser, pessoas.admin);
  await abrirProjeto(admin, projetos.doTime);
  await irParaAba(admin, "Configurações");

  const secao = admin.getByRole("region", { name: "Webhooks de saída" });
  await secao.getByLabel("URL").fill("https://receptor.exemplo.com/intervo");
  await secao.getByLabel("Chamado aberto").uncheck();
  await secao.getByRole("button", { name: "Cadastrar webhook" }).click();
  await expect(secao.getByText("Webhook de saída cadastrado.")).toBeVisible();
  const item = secao.getByRole("listitem").filter({ hasText: "https://receptor.exemplo.com/intervo" });
  await expect(item).toContainText("Status do chamado");
  await expect(item).not.toContainText("Chamado aberto");

  await item.getByRole("button", { name: "Apagar" }).click();
  await item.getByRole("button", { name: "Confirmar: Apagar" }).click();
  await expect(item).toHaveCount(0);
});
