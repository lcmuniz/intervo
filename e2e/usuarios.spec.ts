import { expect, test } from "@playwright/test";
import { entrarComo } from "./apoio";
import { pessoas, projetos } from "./dados";

test("o Administrador convida, edita, promove, rebaixa, desativa e reativa uma pessoa", async ({ browser }) => {
  const admin = await entrarComo(browser, pessoas.admin);
  await admin.getByRole("link", { name: "Usuários" }).click();

  await admin.getByRole("button", { name: "Convidar pessoa" }).click();
  const convite = admin.getByRole("dialog", { name: "Convidar pessoa" });
  await convite.getByLabel("Nome").fill("Rui Rocha");
  await convite.getByLabel("Username").fill("rui");
  await convite.getByLabel("E-mail").fill("rui@e2e.teste");
  await convite.getByLabel("Papel").selectOption({ label: "Desenvolvedor" });
  await convite.getByRole("button", { name: "Enviar convite" }).click();
  // sem servidor de e-mail nos testes, o convite fica registrado e a janela avisa
  await expect(convite.getByRole("alert")).toContainText("O convite foi registrado");
  await convite.getByRole("button", { name: "Fechar" }).click();
  const linha = admin.getByRole("listitem").filter({ hasText: "rui@e2e.teste" });
  await expect(linha).toContainText("Convite pendente");

  await linha.getByRole("button", { name: "Editar" }).click();
  const edicao = admin.getByRole("dialog", { name: "Editar Rui Rocha" });
  await edicao.getByLabel("Nome").fill("Rui Rocha Lima");
  await edicao.getByLabel("Papel").selectOption({ label: "Gerente" });
  await edicao.getByRole("button", { name: "Salvar" }).click();
  await expect(edicao).toBeHidden();
  await expect(linha).toContainText("Rui Rocha Lima");
  await expect(linha).toContainText("Gerente");

  // rebaixar: de Gerente de volta a Desenvolvedor
  await linha.getByRole("button", { name: "Editar" }).click();
  const rebaixamento = admin.getByRole("dialog", { name: "Editar Rui Rocha Lima" });
  await rebaixamento.getByLabel("Papel").selectOption({ label: "Desenvolvedor" });
  await rebaixamento.getByRole("button", { name: "Salvar" }).click();
  await expect(rebaixamento).toBeHidden();
  // o texto da linha inclui as opções escondidas da janela; o que vale é o selo visível
  const papel = (nome: string) => linha.getByText(nome, { exact: true }).filter({ visible: true });
  await expect(papel("Desenvolvedor")).toBeVisible();
  await expect(papel("Gerente")).toHaveCount(0);

  await linha.getByRole("button", { name: "Desativar Rui Rocha Lima" }).click();
  await linha.getByRole("button", { name: "Confirmar: Desativar Rui Rocha Lima" }).click();
  await expect(linha).toContainText("Desativado");

  await linha.getByRole("button", { name: "Reativar Rui Rocha Lima" }).click();
  await expect(linha).toContainText("Convite pendente");
});

test("qualquer pessoa chega a Minha conta pelo próprio nome no menu", async ({ browser }) => {
  const nina = await entrarComo(browser, pessoas.nina);
  await nina.getByRole("link", { name: /^Minha conta/ }).click();

  await expect(nina.getByRole("heading", { name: "Minha conta", exact: true })).toBeVisible();
  await expect(nina.getByText(pessoas.nina.email)).toBeVisible();
  await expect(nina.getByLabel("Nome de exibição")).toHaveValue(pessoas.nina.nome);
  // o Resumo diário é só do Time
  await expect(nina.getByRole("heading", { name: "Resumo diário" })).toHaveCount(0);
});

test("o Desenvolvedor desliga o Resumo diário em Minha conta", async ({ browser }) => {
  const davi = await entrarComo(browser, pessoas.davi);
  await davi.goto("/conta");
  const opcao = davi.getByRole("checkbox", { name: /Receber uma vez por dia/ });
  await expect(opcao).toBeChecked();

  await opcao.uncheck();
  await davi.getByRole("button", { name: "Salvar preferência" }).click();
  await expect(davi.getByText("Resumo diário desligado.")).toBeVisible();
  await davi.reload();
  await expect(opcao).not.toBeChecked();
});

test("a pessoa cria um token de API, usa na API e revoga", async ({ browser, request }) => {
  const nina = await entrarComo(browser, pessoas.nina);
  await nina.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await nina.goto("/conta");
  const secao = nina.getByRole("region", { name: "Tokens de API" });
  await secao.getByLabel("Nome").fill("ERP da prefeitura");
  await secao.getByRole("button", { name: "Criar token" }).click();
  const aviso = secao.getByRole("status");
  await expect(aviso).toContainText("Copie agora");
  const token = (await aviso.innerText()).match(/intervo_\S+/)![0];
  await aviso.getByRole("button", { name: "Copiar" }).click();
  await expect(aviso).toContainText("Copiado");
  expect(await nina.evaluate(() => navigator.clipboard.readText())).toBe(token);
  await expect(secao.getByText("Só leitura")).toBeVisible();

  const autorizado = { headers: { authorization: `Bearer ${token}` } };
  const resposta = await request.get("/api/v1/projetos", autorizado);
  expect(resposta.status()).toBe(200);
  expect(await resposta.json()).toContainEqual(expect.objectContaining({ nome: projetos.doNegocio }));

  await secao.getByRole("button", { name: "Revogar o token ERP da prefeitura" }).click();
  await secao.getByRole("button", { name: "Confirmar: Revogar o token ERP da prefeitura" }).click();
  await expect(secao.getByText("Só leitura")).toHaveCount(0);
  expect((await request.get("/api/v1/projetos", autorizado)).status()).toBe(401);
});
