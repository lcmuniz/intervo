import { type Browser, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { ARQUIVO_DA_SESSAO_DO_ADMIN, pessoas, PORTA, SENHA } from "./dados";

/** Abre uma sessão própria para a pessoa: cada uma tem seus cookies, como em navegadores diferentes. */
export async function entrarComo(browser: Browser, pessoa: { email: string }) {
  const contexto = await browser.newContext();
  const pagina = await contexto.newPage();
  if (pessoa.email === pessoas.admin.email) {
    const token = readFileSync(ARQUIVO_DA_SESSAO_DO_ADMIN, "utf8");
    await contexto.addCookies([{ name: "intervo_sessao", value: token, url: `http://localhost:${PORTA}` }]);
    await pagina.goto("/");
  } else {
    await pagina.goto("/entrar");
    await pagina.getByLabel("E-mail").fill(pessoa.email);
    await pagina.getByLabel("Senha").fill(SENHA);
    await pagina.getByRole("button", { name: "Entrar" }).click();
  }
  await expect(pagina.getByRole("heading", { name: "Projetos", exact: true })).toBeVisible();
  return pagina;
}

/** Entra no Projeto pela lista e devolve o endereço base dele. */
export async function abrirProjeto(pagina: Page, nome: string) {
  await pagina.goto("/");
  await pagina.getByRole("link", { name: nome }).click();
  await expect(pagina.getByRole("heading", { name: "Chamados", exact: true })).toBeVisible();
  return new URL(pagina.url()).pathname;
}

const aba = (pagina: Page, nome: string) =>
  pagina.getByRole("navigation", { name: "Seções do Projeto" }).getByRole("link", { name: nome });

export const irParaAba = (pagina: Page, nome: string) => aba(pagina, nome).click();
export const temAba = (pagina: Page, nome: string) => aba(pagina, nome);

export async function abrirChamado(pagina: Page, titulo: string) {
  await pagina.getByRole("link", { name: "Abrir Chamado" }).click();
  await pagina.getByLabel("Título").fill(titulo);
  await pagina.getByLabel("Descrição").fill("Ao clicar em Emitir, aparece uma tela em branco.");
  await pagina.getByLabel("Problema").check();
  await pagina.getByLabel("Alta").check();
  await pagina.getByRole("button", { name: "Abrir Chamado" }).click();
  await expect(pagina.getByRole("heading", { name: titulo })).toBeVisible();
  return pagina.url();
}

/** O cartão do Chamado mostra o status com este nome. */
export const esperarStatus = (pagina: Page, status: string) =>
  expect(pagina.getByRole("article")).toContainText(`Status: ${status}`);

export async function criarItemNoChamado(pagina: Page, titulo: string) {
  await pagina.getByRole("link", { name: "Criar Item" }).click();
  await pagina.getByLabel("Título").fill(titulo);
  await pagina.getByLabel("História").check();
  await pagina.getByRole("button", { name: "Criar Item" }).click();
  await expect(pagina.getByRole("region", { name: "Itens" })).toContainText(titulo);
}

export async function criarSprint(pagina: Page, inicio: string, fim: string, nomeEsperado = "Sprint #1") {
  await irParaAba(pagina, "Sprints");
  await pagina.getByRole("button", { name: "Nova Sprint" }).click();
  await pagina.getByLabel("Início").fill(inicio);
  await pagina.getByLabel("Fim").fill(fim);
  await pagina.getByRole("button", { name: `Criar ${nomeEsperado}` }).click();
  await expect(pagina.getByRole("region", { name: new RegExp(nomeEsperado) })).toBeVisible();
}

export async function planejar(pagina: Page, item: string, sprint: string) {
  await irParaAba(pagina, "Backlog");
  await pagina.getByLabel(`Sprint para ${item}`).selectOption({ label: sprint });
  await pagina.getByRole("button", { name: `Planejar na Sprint escolhida: ${item}` }).click();
  await expect(pagina.getByRole("link", { name: item })).toBeHidden();
}

export async function moverNoQuadro(pagina: Page, item: string, coluna: string) {
  await irParaAba(pagina, "Quadro");
  await pagina
    .getByRole("listitem")
    .filter({ hasText: item })
    .getByText("Outra coluna")
    .click();
  await pagina.getByLabel(`Nova coluna para ${item}`).selectOption({ label: coluna });
  await pagina.getByRole("button", { name: `Mover ${item} para a coluna escolhida` }).click();
  await expect(pagina.getByRole("region", { name: new RegExp(`^${coluna}`) })).toContainText(item);
}
