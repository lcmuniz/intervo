import { expect, test } from "@playwright/test";
import { projetos } from "./dados";

// a proteção contra robôs (campo isca e tempo mínimo de preenchimento) não pode barrar uma pessoa
test("pessoa de fora abre um Chamado pelo formulário público", async ({ page }) => {
  await page.goto("/abrir-chamado");
  await page.getByLabel("Projeto").selectOption({ label: projetos.doNegocio });
  await page.getByLabel("Seu nome").fill("Paula Pública");
  await page.getByLabel("Seu e-mail").fill("paula@cliente.exemplo");
  await page.getByLabel("Título").fill("Boleto não abre");
  await page.getByLabel("Descrição").fill("Clico em Gerar boleto e nada acontece.");
  await page.getByLabel("Problema").check();
  await page.getByLabel("Alta").check();
  // uma pessoa leva mais que o tempo mínimo; o teste, não
  await page.waitForTimeout(3_100);
  await page.getByRole("button", { name: "Enviar Chamado" }).click();

  await expect(page).toHaveURL(/\/acompanhar\/[\w-]+\?novo=1$/);
  await expect(page.getByRole("heading", { name: "Boleto não abre" })).toBeVisible();
});
