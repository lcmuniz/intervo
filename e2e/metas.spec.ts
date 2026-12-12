import { expect, test } from "@playwright/test";
import { abrirChamado, abrirProjeto, entrarComo, irParaAba } from "./apoio";
import { pessoas, projetos } from "./dados";

test("o gestor ajusta as metas; o Time vê cada meta e o negócio vê só se está no prazo", async ({ browser }) => {
  const admin = await entrarComo(browser, pessoas.admin);
  await abrirProjeto(admin, projetos.doNegocio);
  await irParaAba(admin, "Configurações");
  const secao = admin.getByRole("region", { name: "Metas de atendimento" });
  await secao.getByLabel("Alta: resposta (horas)").fill("2");
  await secao.getByRole("button", { name: "Salvar metas" }).click();
  await expect(secao.getByText("Metas de atendimento salvas.")).toBeVisible();

  const nina = await entrarComo(browser, pessoas.nina);
  await abrirProjeto(nina, projetos.doNegocio);
  await abrirChamado(nina, "Boleto vence no feriado");
  await expect(nina.getByText("Dentro do prazo")).toBeVisible();
  await expect(nina.getByText("Meta de primeira resposta")).toHaveCount(0);

  await admin.goto(nina.url());
  await expect(admin.getByText("Meta de primeira resposta")).toBeVisible();
  await expect(admin.getByText("No prazo").first()).toBeVisible();
});
