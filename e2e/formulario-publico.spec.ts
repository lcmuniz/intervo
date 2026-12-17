import { expect, test } from "@playwright/test";
import { projetos } from "./dados";

// a proteção contra robôs (campo isca e tempo mínimo de preenchimento) não pode barrar uma pessoa
test("pessoa de fora abre um Chamado pelo formulário público", async ({ page }) => {
  await page.goto("/o/minha-organizacao/abrir-chamado");
  await page.getByLabel("Projeto").selectOption({ label: projetos.doNegocio });
  await page.getByLabel("Seu nome").fill("Paula Pública");
  await page.getByLabel("Seu e-mail").fill("paula@cliente.exemplo");
  await page.getByLabel("Título").fill("Boleto não abre");
  await page.getByLabel("Descrição").fill("Clico em Gerar boleto e nada acontece.");
  await page.getByLabel("Problema").check();
  await page.getByLabel("Alta").check();
  await page.getByLabel("Imagens ou PDF (opcional)").setInputFiles({
    name: "boleto.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n%%EOF"),
  });
  // uma pessoa leva mais que o tempo mínimo; o teste, não
  await page.waitForTimeout(3_100);
  await page.getByRole("button", { name: "Enviar Chamado" }).click();

  await expect(page).toHaveURL(/\/acompanhar\/[\w-]+\?novo=1$/);
  await expect(page.getByRole("heading", { name: "Boleto não abre" })).toBeVisible();

  // quem lê abre o PDF em janela própria, sem baixar
  const pdf = page.getByRole("link", { name: "boleto.pdf" });
  await expect(pdf).toHaveAttribute("target", "_blank");
  const resposta = await page.request.get((await pdf.getAttribute("href"))!);
  expect(resposta.headers()["content-type"]).toBe("application/pdf");
  expect(resposta.headers()["content-disposition"]).toMatch(/^inline/);
});

// o cadastro público cria outras Organizações: aqui o formulário vai sempre pelo endereço da Organização
test("Organização que não existe não tem formulário público", async ({ page }) => {
  const resposta = await page.goto("/o/nao-existe/abrir-chamado");
  expect(resposta?.status()).toBe(404);
});
