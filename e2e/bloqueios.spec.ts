import { expect, test } from "@playwright/test";
import { abrirProjeto, entrarComo, irParaAba } from "./apoio";
import { pessoas, projetos } from "./dados";

async function novoItem(pagina: import("@playwright/test").Page, titulo: string) {
  await irParaAba(pagina, "Backlog");
  await pagina.getByRole("link", { name: "Novo Item" }).click();
  await expect(pagina.getByRole("heading", { name: "Novo Item" })).toBeVisible();
  await pagina.getByLabel("Título").fill(titulo);
  await pagina.getByLabel("Tarefa técnica").check();
  await pagina.getByRole("button", { name: "Criar Item" }).click();
  await expect(pagina.getByRole("heading", { name: "Backlog", exact: true })).toBeVisible();
}

test("o Time marca um Item como bloqueado e o selo aparece no Item e no Backlog", async ({ browser }) => {
  const davi = await entrarComo(browser, pessoas.davi);
  await abrirProjeto(davi, projetos.doTime);
  await novoItem(davi, "Criar tabela de guias");
  await novoItem(davi, "Tela que usa a tabela");
  const bloqueador = (await davi.getByRole("link", { name: /Criar tabela de guias/ }).textContent())!.match(/I-\d+/)![0];

  await davi.getByRole("link", { name: /Tela que usa a tabela/ }).click();
  await davi.getByLabel("Bloqueado por (ex.: I-12)").fill(bloqueador);
  await davi.getByRole("button", { name: "Adicionar bloqueio" }).click();
  await expect(davi.getByText(`Bloqueado por ${bloqueador}`)).toBeVisible();

  await irParaAba(davi, "Backlog");
  await expect(davi.getByRole("listitem").filter({ hasText: "Tela que usa a tabela" })).toContainText(
    `Bloqueado por ${bloqueador}`,
  );
});
