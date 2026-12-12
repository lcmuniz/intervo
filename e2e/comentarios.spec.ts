import { expect, test } from "@playwright/test";
import { abrirChamado, abrirProjeto, entrarComo } from "./apoio";
import { pessoas, projetos } from "./dados";

test("o autor corrige o próprio comentário e todos veem que foi editado", async ({ browser }) => {
  const nina = await entrarComo(browser, pessoas.nina);
  await abrirProjeto(nina, projetos.doNegocio);
  await abrirChamado(nina, "Comprovante sai sem carimbo");
  await nina.getByLabel("Novo comentário").fill("Acontece desde sengunda.");
  await nina.getByRole("button", { name: "Comentar" }).click();
  const comentario = nina.getByRole("region", { name: "Comentários" }).getByRole("listitem");
  await expect(comentario).toContainText("Acontece desde sengunda.");

  await comentario.getByRole("button", { name: "Editar" }).click();
  const janela = nina.getByRole("dialog", { name: "Editar comentário" });
  await janela.getByRole("textbox", { name: "Texto" }).fill("Acontece desde segunda.");
  await janela.getByRole("button", { name: "Salvar comentário" }).click();
  await expect(janela).toBeHidden();
  await expect(comentario).toContainText("Acontece desde segunda.");
  await expect(comentario).toContainText("(editado)");
  // o texto anterior fica no Registro de alterações, que só o Time vê
  await expect(nina.getByRole("region", { name: "Alterações" })).toHaveCount(0);

  const davi = await entrarComo(browser, pessoas.davi);
  await davi.goto(nina.url());
  const alteracoes = davi.getByRole("region", { name: "Alterações" });
  await expect(alteracoes).toContainText(`Comentário editado por ${pessoas.nina.nome}`);
  await alteracoes.getByText("Ver antes e depois").click();
  await expect(alteracoes).toContainText("Acontece desde sengunda.");
});
