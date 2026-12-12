import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";
import { abrirProjeto, entrarComo, irParaAba } from "./apoio";
import { pessoas, projetos } from "./dados";

test("o gestor liga a integração com Git e o webhook só aceita a assinatura certa", async ({ browser }) => {
  const admin = await entrarComo(browser, pessoas.admin);
  await abrirProjeto(admin, projetos.doTime);
  await irParaAba(admin, "Configurações");
  await admin.getByRole("button", { name: "Ligar integração" }).click();

  const secao = admin.getByRole("region", { name: "Integração com Git" });
  await secao.getByText("Mostrar segredo").click();
  const segredo = (await secao.locator("code").textContent())!;
  const endereco = (await secao.getByText(/\/webhooks\/git\//).textContent())!;
  const caminho = new URL(endereco).pathname;

  const corpo = JSON.stringify({ action: "opened", pull_request: { title: "Sem citação", body: null } });
  const assinar = (chave: string) => ({
    "content-type": "application/json",
    "x-github-event": "pull_request",
    "x-github-delivery": crypto.randomUUID(),
    "x-hub-signature-256": `sha256=${createHmac("sha256", chave).update(corpo).digest("hex")}`,
  });
  const recusada = await admin.request.post(caminho, { data: corpo, headers: assinar("errado") });
  expect(recusada.status()).toBe(401);
  const aceita = await admin.request.post(caminho, { data: corpo, headers: assinar(segredo) });
  expect(aceita.status()).toBe(200);
  expect(await aceita.text()).toBe("Nenhum Item citado.");

  // deixa o Projeto como estava para os outros testes
  await secao.getByRole("button", { name: "Desligar integração" }).click();
  await secao.getByRole("button", { name: "Confirmar: Desligar integração" }).click();
  await expect(admin.getByRole("button", { name: "Ligar integração" })).toBeVisible();
});
