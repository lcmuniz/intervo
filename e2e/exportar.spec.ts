import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { abrirChamado, abrirProjeto, entrarComo, irParaAba } from "./apoio";
import { pessoas, projetos } from "./dados";

test("o negócio exporta os Chamados com o filtro da tela; os Itens são só do Time", async ({ browser }) => {
  const nina = await entrarComo(browser, pessoas.nina);
  const projeto = await abrirProjeto(nina, projetos.doNegocio);
  await abrirChamado(nina, "=SOMA(A1) no título");
  await irParaAba(nina, "Chamados");
  await nina.getByLabel("Buscar", { exact: true }).fill("SOMA");
  await nina.getByRole("button", { name: "Filtrar" }).click();
  await expect(nina).toHaveURL(/busca=SOMA/);

  const [download] = await Promise.all([
    nina.waitForEvent("download"),
    nina.getByRole("link", { name: "Exportar CSV" }).click(),
  ]);
  const conteudo = await readFile((await download.path())!, "utf8");
  const linhas = conteudo.replace(/^﻿/, "").trim().split("\r\n");
  expect(conteudo.startsWith("﻿Número;Título;")).toBe(true);
  expect(linhas).toHaveLength(2);
  expect(linhas[1]).toContain(";'=SOMA(A1) no título;");

  const resposta = await nina.request.get(`${projeto}/exportar/itens`);
  expect(resposta.status()).toBe(404);

  const davi = await entrarComo(browser, pessoas.davi);
  await abrirProjeto(davi, projetos.doNegocio);
  await irParaAba(davi, "Backlog");
  const [deItens] = await Promise.all([
    davi.waitForEvent("download"),
    davi.getByRole("link", { name: "Exportar Itens (CSV)" }).click(),
  ]);
  expect(await readFile((await deItens.path())!, "utf8")).toMatch(/^﻿Item;Onde;Título;Tipo;Status;/);
});
