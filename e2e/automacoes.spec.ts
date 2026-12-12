import { expect, test } from "@playwright/test";
import { abrirProjeto, entrarComo, irParaAba } from "./apoio";
import { pessoas, projetos } from "./dados";

test("o gestor liga Lembrar homologação e ajusta os dias", async ({ browser }) => {
  const admin = await entrarComo(browser, pessoas.admin);
  await abrirProjeto(admin, projetos.doTime);
  await irParaAba(admin, "Configurações");

  const secao = admin.getByRole("region", { name: "Automações" });
  await expect(secao.getByLabel("Lembrar homologação")).not.toBeChecked();
  await secao.getByLabel("Lembrar homologação").check();
  await secao.getByLabel("Dias em Em homologação").fill("5");
  await secao.getByRole("button", { name: "Salvar" }).click();
  await expect(secao.getByText("Automação salva.")).toBeVisible();

  await admin.reload();
  await expect(secao.getByLabel("Lembrar homologação")).toBeChecked();
  await expect(secao.getByLabel("Dias em Em homologação")).toHaveValue("5");

  // deixa o Projeto como estava para os outros testes
  await secao.getByLabel("Lembrar homologação").uncheck();
  await secao.getByRole("button", { name: "Salvar" }).click();
  await expect(secao.getByText("Automação salva.")).toBeVisible();
});
