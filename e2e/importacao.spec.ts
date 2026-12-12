import { expect, test } from "@playwright/test";
import { abrirProjeto, entrarComo } from "./apoio";
import { pessoas, projetos } from "./dados";

const cabecalho = "Número;Título;Tipo;Urgência;Descrição;E-mail do Solicitante";
const arquivo = (...linhas: string[]) => ({
  name: "chamados.csv",
  mimeType: "text/csv",
  buffer: Buffer.from(`﻿${[cabecalho, ...linhas].join("\r\n")}\r\n`),
});

test("o Administrador confere a prévia com erros e importa Chamados do CSV", async ({ browser }) => {
  const admin = await entrarComo(browser, pessoas.admin);
  await abrirProjeto(admin, projetos.doNegocio);
  await admin.getByRole("link", { name: "Importar CSV" }).click();
  await expect(admin.getByRole("heading", { name: "Importar CSV" })).toBeVisible();

  await admin.getByLabel("Arquivo CSV").setInputFiles(
    arquivo(`1;Nota sem carimbo;Problema;Alta;O carimbo sumiu.;${pessoas.nina.email}`, "2;Sem dono;Problema;Alta;Algo.;ninguem@e2e.teste"),
  );
  await expect(admin.getByText("Linha 3: Nenhuma pessoa cadastrada com o e-mail ninguem@e2e.teste.")).toBeVisible();
  await expect(admin.getByRole("button", { name: /^Importar/ })).toHaveCount(0);

  await admin.getByLabel("Arquivo CSV").setInputFiles(arquivo(`1;Nota sem carimbo;Problema;Alta;O carimbo sumiu.;${pessoas.nina.email}`));
  await admin.getByRole("button", { name: "Importar 1 Chamado" }).click();
  await expect(admin.getByText("1 linha importada.")).toBeVisible();

  await abrirProjeto(admin, projetos.doNegocio);
  await expect(admin.getByRole("link", { name: /Nota sem carimbo/ })).toBeVisible();
});
