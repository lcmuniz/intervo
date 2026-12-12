import { expect, test } from "@playwright/test";
import { codigoTotp, deBase32, PASSO_DO_TOTP_MS } from "../src/casos-de-uso/segredos";
import { entrarComo } from "./apoio";
import { pessoas, SENHA } from "./dados";

const codigoDoAplicativo = (chave: string) =>
  codigoTotp(deBase32(chave), Math.floor(Date.now() / PASSO_DO_TOTP_MS));

test("o Desenvolvedor ativa as duas etapas, entra com um código de recuperação e desativa", async ({
  browser,
}) => {
  const davi = await entrarComo(browser, pessoas.davi);
  await davi.goto("/conta");
  await davi.getByRole("link", { name: "Ativar" }).click();
  await expect(davi.getByRole("img", { name: "QR code com a chave do Intervo" })).toBeVisible();
  const chave = await davi.locator("code").innerText();
  await davi.getByLabel("Código do aplicativo").fill(codigoDoAplicativo(chave));
  await davi.getByRole("button", { name: "Ativar" }).click();
  const itens = davi.getByRole("list", { name: "Códigos de recuperação" }).getByRole("listitem");
  await expect(itens).toHaveCount(10);
  const codigos = await itens.allInnerTexts();
  await davi.getByRole("link", { name: "Continuar" }).click();

  // novo login: a senha certa leva ao pedido de código
  await davi.context().clearCookies();
  await davi.goto("/entrar");
  await davi.getByLabel("E-mail").fill(pessoas.davi.email);
  await davi.getByLabel("Senha").fill(SENHA);
  await davi.getByRole("button", { name: "Entrar" }).click();
  await expect(davi.getByRole("heading", { name: "Código de verificação" })).toBeVisible();
  await davi.getByLabel("Código").fill("000000");
  await davi.getByRole("button", { name: "Confirmar" }).click();
  await expect(davi.getByText("Código incorreto.")).toBeVisible();
  await davi.getByLabel("Código").fill(codigos[0]);
  await davi.getByRole("button", { name: "Confirmar" }).click();
  await expect(davi.getByRole("heading", { name: "Projetos", exact: true })).toBeVisible();

  await davi.goto("/conta");
  await expect(davi.getByRole("region", { name: "Verificação em duas etapas" })).toContainText(
    "Restam 9 de 10 códigos de recuperação.",
  );
  await davi.getByLabel("Código do aplicativo ou de recuperação").fill(codigos[1]);
  await davi.getByRole("button", { name: "Desativar" }).click();
  // desativada, a seção volta a oferecer a ativação
  await expect(davi.getByRole("link", { name: "Ativar" })).toBeVisible();
});
