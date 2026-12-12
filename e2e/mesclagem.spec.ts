import { expect, test } from "@playwright/test";
import { abrirChamado, abrirProjeto, entrarComo, esperarStatus } from "./apoio";
import { pessoas, projetos } from "./dados";

test("o gestor mescla um Chamado duplicado no original", async ({ browser }) => {
  const nina = await entrarComo(browser, pessoas.nina);
  await abrirProjeto(nina, projetos.doNegocio);
  const original = await abrirChamado(nina, "Extrato não abre no celular");
  await abrirProjeto(nina, projetos.doNegocio);
  const duplicado = await abrirChamado(nina, "Extrato em branco no celular");

  const admin = await entrarComo(browser, pessoas.admin);
  await admin.goto(duplicado);
  const secao = admin.getByRole("region", { name: "Mesclar em outro Chamado" });
  const opcao = secao.locator("option", { hasText: "Extrato não abre no celular" });
  await secao.getByLabel("Chamado original").selectOption((await opcao.getAttribute("value"))!);
  await secao.getByRole("button", { name: "Mesclar" }).click();
  await esperarStatus(admin, "Recusado");
  await expect(admin.getByText("Mesclado em")).toBeVisible();

  await admin.goto(original);
  await expect(admin.getByRole("region", { name: "Duplicados mesclados" })).toContainText(
    "Extrato em branco no celular",
  );
  await expect(admin.getByText(/mesclado neste/)).toBeVisible();
});

