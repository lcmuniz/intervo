import { expect, test } from "@playwright/test";

test("visitante cria a conta, entra em Teste grátis e só convida depois de confirmar o e-mail", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByRole("link", { name: "Crie a sua, com Teste grátis" }).click();
  await page.getByLabel("Nome da organização").fill("Câmara de Exemplo");
  await page.getByLabel("Seu nome").fill("Rita Rocha");
  await page.getByLabel("Seu e-mail").fill("rita@camara.e2e.teste");
  await page.getByLabel("Senha", { exact: true }).fill("senha-da-rita");
  await page.getByLabel("Repita a senha").fill("senha-da-rita");
  await page.getByLabel("Li e aceito os Termos de uso").check();
  // uma pessoa leva mais que o tempo mínimo; o teste, não
  await page.waitForTimeout(3_100);
  await page.getByRole("button", { name: "Criar conta" }).click();

  await expect(page.getByRole("status").filter({ hasText: "Teste grátis" })).toHaveText("Teste grátis: faltam 14 dias. Assinar");
  await page.getByRole("link", { name: "Usuários" }).click();
  await page.getByRole("button", { name: "Convidar pessoa" }).click();
  const convite = page.getByRole("dialog", { name: "Convidar pessoa" });
  await convite.getByLabel("Nome").fill("Davi");
  await convite.getByLabel("Username").fill("davi.camara");
  await convite.getByLabel("E-mail").fill("davi@camara.e2e.teste");
  await convite.getByLabel("Papel").selectOption({ label: "Desenvolvedor" });
  await convite.getByRole("button", { name: "Enviar convite" }).click();
  await expect(convite.getByRole("alert")).toContainText("Confirme o seu e-mail");

  await page.keyboard.press("Escape");

  // sem ASAAS_API_KEY no E2E, a tela da Assinatura avisa que a cobrança não está configurada
  await page.getByRole("link", { name: "Assinatura" }).click();
  await expect(page.getByRole("heading", { name: "Assinatura", level: 1 })).toBeVisible();
  await expect(page.getByText("A cobrança online não está configurada nesta instalação.")).toBeVisible();
});
