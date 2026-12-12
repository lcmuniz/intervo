import { expect, test } from "@playwright/test";
import { abrirChamado, abrirProjeto, entrarComo } from "./apoio";
import { pessoas, projetos } from "./dados";

test("citar alguém com @ pelo teclado notifica a pessoa e destaca a menção", async ({ browser }) => {
  const nina = await entrarComo(browser, pessoas.nina);
  await abrirProjeto(nina, projetos.doNegocio);
  await abrirChamado(nina, "Nota fiscal sem o CNPJ");

  const campo = nina.getByRole("combobox", { name: "Novo comentário" });
  await campo.pressSequentially("Pode olhar, @da");
  const sugestoes = nina.getByRole("listbox", { name: "Pessoas para citar" });
  await expect(sugestoes.getByRole("option", { name: /Davi Dev/ })).toBeVisible();
  await campo.press("Enter");
  await expect(campo).toHaveValue("Pode olhar, @davi ");
  await expect(sugestoes).toBeHidden();

  await campo.pressSequentially("e @fantasma?");
  await expect(nina.getByText("@fantasma não é ninguém deste Projeto e não será notificado.")).toBeVisible();
  await nina.getByRole("button", { name: "Comentar" }).click();
  const comentario = nina.getByRole("region", { name: "Comentários" }).getByRole("listitem");
  await expect(comentario.locator("strong", { hasText: "@davi" })).toBeVisible();

  const davi = await entrarComo(browser, pessoas.davi);
  await davi.getByRole("link", { name: /Notificações/ }).click();
  await expect(davi.getByText("Nina Negócio citou você no Chamado")).toBeVisible();
});
