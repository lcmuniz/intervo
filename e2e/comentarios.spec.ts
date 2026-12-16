import { expect, test } from "@playwright/test";
import { abrirChamado, abrirProjeto, entrarComo, irParaAba } from "./apoio";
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

test("o Time comenta no Item citando alguém, que chega a ele pela notificação", async ({ browser }) => {
  const admin = await entrarComo(browser, pessoas.admin);
  await abrirProjeto(admin, projetos.doTime);
  await irParaAba(admin, "Backlog");
  await admin.getByRole("link", { name: "Novo Item" }).click();
  await expect(admin.getByRole("heading", { name: "Novo Item" })).toBeVisible();
  await admin.getByLabel("Título").fill("Trocar a fonte do carimbo");
  await admin.getByLabel("Tarefa técnica").check();
  await admin.getByRole("button", { name: "Criar Item" }).click();
  await admin.getByRole("link", { name: /Trocar a fonte do carimbo/ }).click();

  const campo = admin.getByRole("combobox", { name: "Novo comentário" });
  await campo.pressSequentially("Veja isso, @da");
  const sugestoes = admin.getByRole("listbox", { name: "Pessoas para citar" });
  await expect(sugestoes.getByRole("option", { name: /Davi Dev/ })).toBeVisible();
  await campo.press("Enter");
  await expect(campo).toHaveValue("Veja isso, @davi ");
  await admin.getByRole("button", { name: "Comentar" }).click();
  const comentarios = admin.getByRole("region", { name: "Comentários" });
  await expect(comentarios.getByRole("listitem")).toContainText("Veja isso, @davi");
  await expect(comentarios).toContainText("Interno: só o Time vê");

  const davi = await entrarComo(browser, pessoas.davi);
  await davi.goto("/notificacoes");
  await davi.getByText(/citou você no Item/).first().click();
  await expect(davi).toHaveURL(/\/itens\//);
  await expect(davi.getByRole("region", { name: "Comentários" }).getByRole("listitem")).toContainText("Veja isso, @davi");
});
