import { expect, test } from "@playwright/test";
import { abrirChamado, abrirProjeto, entrarComo, irParaAba, temAba } from "./apoio";
import { pessoas, projetos } from "./dados";

test("o negócio acha pelo nome um arquivo do Projeto e volta ao Chamado dele", async ({ browser }) => {
  const nina = await entrarComo(browser, pessoas.nina);
  await abrirProjeto(nina, projetos.doNegocio);
  const chamado = await abrirChamado(nina, "Ofício pede nova guia");
  await nina.getByLabel("Novo comentário").fill("Segue o ofício.");
  await nina.getByLabel("Anexos (opcional)").setInputFiles([
    { name: "ofício 12.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") },
    { name: "observacoes.txt", mimeType: "text/plain", buffer: Buffer.from("nada") },
  ]);
  await nina.getByRole("button", { name: "Comentar" }).click();
  await expect(nina.getByRole("link", { name: "ofício 12.pdf" })).toBeVisible();

  await irParaAba(nina, "Arquivos");
  await expect(nina.getByRole("heading", { name: "Arquivos", exact: true })).toBeVisible();
  await expect(temAba(nina, "Arquivos")).toHaveAttribute("aria-current", "page");
  await nina.getByLabel("Buscar pelo nome").fill("oficio");
  await nina.getByLabel("Tipo").selectOption("pdf");
  await nina.getByRole("button", { name: "Filtrar" }).click();
  const lista = nina.getByRole("list", { name: "Arquivos" }).getByRole("listitem");
  await expect(lista).toHaveCount(1);
  await expect(lista.getByRole("link", { name: "ofício 12.pdf" })).toHaveAttribute("target", "_blank");
  await nina.screenshot({ path: "test-results/arquivos.png" });
  await lista.getByRole("link", { name: /Ofício pede nova guia/ }).click();
  await expect(nina).toHaveURL(chamado);
});
