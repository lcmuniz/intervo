import { expect, test } from "@playwright/test";

test("entra pelo botão do papel, sem senha, e convite fica desligado", async ({ page }) => {
  await page.goto("/entrar");
  await expect(page.getByRole("note")).toHaveText("Demonstração: os dados voltam ao início todo dia às 4h.");
  await expect(page.getByLabel("Senha")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Esqueci minha senha" })).toHaveCount(0);

  await page.getByRole("button", { name: /^Entrar como Administrador/ }).click();
  await expect(page.getByRole("heading", { name: "Projetos", exact: true })).toBeVisible();
  await expect(page.getByRole("note")).toBeVisible();

  await page.getByRole("link", { name: "Usuários" }).click();
  await page.getByRole("button", { name: "Convidar pessoa" }).click();
  const convite = page.getByRole("dialog", { name: "Convidar pessoa" });
  await convite.getByLabel("Nome").fill("Rui Rocha");
  await convite.getByLabel("Username").fill("rui");
  await convite.getByLabel("E-mail").fill("rui@exemplo.com");
  await convite.getByLabel("Papel").selectOption({ label: "Desenvolvedor" });
  await convite.getByRole("button", { name: "Enviar convite" }).click();
  await expect(convite.getByRole("alert")).toContainText("Na demonstração isso fica desligado.");
});

test("cada papel tem o seu botão", async ({ page }) => {
  await page.goto("/entrar");
  for (const papel of ["Administrador", "Gerente", "Desenvolvedor", "Usuário de negócio"]) {
    await expect(page.getByRole("button", { name: new RegExp(`^Entrar como ${papel}: `) })).toBeVisible();
  }
  await page.getByRole("button", { name: /^Entrar como Usuário de negócio/ }).click();
  await expect(page.getByRole("heading", { name: "Projetos", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Usuários" })).toHaveCount(0);
});
