import { expect, test } from "@playwright/test";
import { abrirChamado, abrirProjeto, entrarComo, irParaAba } from "./apoio";
import { pessoas, projetos } from "./dados";

test("o gestor cadastra um webhook de saída, vê a Entrega do Chamado aberto e apaga", async ({ browser }) => {
  const admin = await entrarComo(browser, pessoas.admin);
  await abrirProjeto(admin, projetos.doNegocio);
  await irParaAba(admin, "Configurações");

  const secao = admin.getByRole("region", { name: "Webhooks de saída" });
  await secao.getByLabel("URL").fill("https://receptor.exemplo.com/intervo");
  await secao.getByLabel("Status do chamado").uncheck();
  await secao.getByRole("button", { name: "Cadastrar webhook" }).click();
  await expect(secao.getByText("Webhook de saída cadastrado.")).toBeVisible();
  const item = secao.getByRole("listitem").filter({ hasText: "https://receptor.exemplo.com/intervo" });
  await expect(item).toContainText("Chamado aberto");
  await expect(item).not.toContainText("Status do chamado");
  await expect(item).toContainText("Nenhuma entrega ainda.");

  const nina = await entrarComo(browser, pessoas.nina);
  await abrirProjeto(nina, projetos.doNegocio);
  await abrirChamado(nina, "Webhook avisa outro sistema");

  await admin.reload();
  const linha = item.getByRole("table", { name: /Últimas entregas/ }).getByRole("row").nth(1);
  await expect(linha).toContainText("Chamado aberto");
  await expect(linha).toContainText("Pendente");

  await item.getByRole("button", { name: "Apagar" }).click();
  await item.getByRole("button", { name: "Confirmar: Apagar" }).click();
  await expect(item).toHaveCount(0);
});
