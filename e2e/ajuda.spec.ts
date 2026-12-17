import { expect, type Page, test } from "@playwright/test";
import { abrirProjeto, entrarComo, irParaAba } from "./apoio";
import { pessoas, projetos } from "./dados";

async function abrirAjuda(pagina: Page) {
  await pagina.getByRole("button", { name: "Ajuda desta tela" }).click();
  return pagina.getByRole("dialog", { name: "Ajuda desta tela" });
}

const carregou = (pagina: Page, alt: RegExp) =>
  expect
    .poll(() => pagina.getByRole("img", { name: alt }).evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);

test("a ajuda muda com a tela e com o papel, sem perder o que foi preenchido", async ({ browser }) => {
  const nina = await entrarComo(browser, pessoas.nina);
  await abrirProjeto(nina, projetos.doNegocio);
  let ajuda = await abrirAjuda(nina);
  await expect(ajuda.getByRole("heading", { name: "Fazer um pedido" })).toBeVisible();
  await expect(ajuda.getByRole("heading", { name: "Chamados parados" })).toHaveCount(0);
  await ajuda.getByRole("button", { name: "Fechar" }).click();
  await expect(ajuda).toBeHidden();

  await nina.getByRole("link", { name: "Abrir Chamado" }).click();
  await nina.getByLabel("Título").fill("Rascunho que não pode sumir");
  ajuda = await abrirAjuda(nina);
  await expect(ajuda.getByRole("heading", { name: "Preencher o pedido" })).toBeVisible();
  await carregou(nina, /Formulário de abertura/);
  await nina.keyboard.press("Escape");
  await expect(ajuda).toBeHidden();
  await expect(nina.getByLabel("Título")).toHaveValue("Rascunho que não pode sumir");

  const davi = await entrarComo(browser, pessoas.davi);
  await abrirProjeto(davi, projetos.doTime);
  await irParaAba(davi, "Backlog");
  await expect(davi).toHaveURL(/\/backlog$/);
  ajuda = await abrirAjuda(davi);
  await expect(ajuda.getByRole("heading", { name: "Quem define a ordem" })).toBeVisible();
  await ajuda.getByRole("link", { name: "Ver o guia completo do seu papel" }).click();
  await expect(davi.getByRole("heading", { name: "Guia: Desenvolvedor" })).toBeVisible();
  await expect(ajuda).toBeHidden();
  await expect(davi.getByRole("heading", { name: "Quadro", exact: true })).toBeVisible();
});

test("quem não tem conta também tem ajuda, com imagem", async ({ page }) => {
  await page.goto("/o/minha-organizacao/abrir-chamado");
  const ajuda = await abrirAjuda(page);
  await expect(ajuda.getByRole("heading", { name: "Fazer o pedido" })).toBeVisible();
  await carregou(page, /Formulário público/);
  await expect(ajuda.getByRole("link", { name: "Ver o guia completo" })).toHaveCount(0);
});
