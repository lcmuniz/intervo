import { expect, test } from "@playwright/test";
import { criarSprint, entrarComo } from "./apoio";
import { pessoas } from "./dados";

test("o Time renomeia e cancela uma Sprint planejada", async ({ browser }) => {
  const admin = await entrarComo(browser, pessoas.admin);
  await admin.getByRole("button", { name: "Novo Projeto" }).click();
  const novo = admin.getByRole("dialog", { name: "Novo Projeto" });
  await novo.getByLabel("Nome").fill("Projeto das Sprints");
  await novo.getByRole("button", { name: "Criar Projeto" }).click();
  await expect(admin.getByRole("heading", { name: "Chamados", exact: true })).toBeVisible();

  await criarSprint(admin, "2027-03-01", "2027-03-12");
  await admin.getByRole("button", { name: "Renomear" }).click();
  const renomear = admin.getByRole("dialog", { name: "Renomear: Sprint #1" });
  await renomear.getByRole("textbox", { name: "Nome" }).fill("Sprint do lançamento");
  await renomear.getByRole("button", { name: "Salvar nome de Sprint #1" }).click();
  const sprint = admin.getByRole("region", { name: "Sprint do lançamento" });
  await expect(sprint).toBeVisible();

  await sprint.getByRole("button", { name: "Cancelar Sprint do lançamento" }).click();
  await sprint.getByRole("button", { name: "Confirmar: Cancelar Sprint do lançamento" }).click();
  await expect(sprint).toBeHidden();
  await admin.getByText("Sprints canceladas (1)").click();
  await expect(admin.getByText("Sprint do lançamento, ")).toBeVisible();
});
