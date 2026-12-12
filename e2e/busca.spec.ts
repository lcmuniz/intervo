import { expect, test } from "@playwright/test";
import { abrirChamado, abrirProjeto, entrarComo, irParaAba } from "./apoio";
import { pessoas, projetos } from "./dados";

test("a busca global acha Chamados pelo texto e pelo número, com o atalho /", async ({ browser }) => {
  const nina = await entrarComo(browser, pessoas.nina);
  await abrirProjeto(nina, projetos.doNegocio);
  const endereco = await abrirChamado(nina, "Boleto com código de barras ilegível");
  const numero = (await nina.getByRole("heading", { name: "Boleto com código" }).innerText()).match(/#(\d+)/)![1];

  // "/" fora de um campo de texto leva à busca
  await nina.locator("body").press("/");
  const busca = nina.getByRole("searchbox", { name: "Buscar Chamados em todos os Projetos" });
  await expect(busca).toBeFocused();
  await busca.fill("barras ilegível");
  await busca.press("Enter");
  const resultados = nina.getByRole("region", { name: projetos.doNegocio });
  await expect(resultados).toBeVisible();

  // com uma busca já na caixa, "/" e o que se digita em seguida substituem a anterior
  await nina.locator("body").click();
  await nina.locator("body").press("/");
  await nina.keyboard.type("boleto");
  await expect(busca).toHaveValue("boleto");
  await busca.fill("barras ilegível");
  await resultados.getByRole("link", { name: /Boleto com código de barras ilegível/ }).click();
  await expect(nina).toHaveURL(endereco);

  // "#N" vai direto ao Chamado quando ele é o único com esse número; senão, lista os candidatos
  await busca.fill(`#${numero}`);
  await busca.press("Enter");
  await expect(nina.getByText("Boleto com código de barras ilegível").first()).toBeVisible();
});

test('o Time acha Itens pela busca, e "I-N" leva direto ao Item', async ({ browser }) => {
  const davi = await entrarComo(browser, pessoas.davi);
  await abrirProjeto(davi, projetos.doTime);
  await irParaAba(davi, "Backlog");
  await davi.getByRole("link", { name: "Novo Item" }).click();
  await expect(davi.getByRole("heading", { name: "Novo Item" })).toBeVisible();
  await davi.getByLabel("Título").fill("Impressoras do protocolo");
  await davi.getByLabel("Tarefa técnica").check();
  await davi.getByRole("button", { name: "Criar Item" }).click();
  const codigo = (await davi.getByRole("link", { name: /Impressoras do protocolo/ }).textContent())!.match(/I-\d+/)![0];

  const busca = davi.getByRole("searchbox", { name: "Buscar Chamados em todos os Projetos" });
  await busca.fill("impressora protocolo");
  await busca.press("Enter");
  await expect(davi.getByRole("region", { name: "Itens" })).toContainText("Impressoras do protocolo");

  await busca.fill(codigo);
  await busca.press("Enter");
  await expect(davi.getByRole("heading", { name: /Impressoras do protocolo/ })).toBeVisible();
});
