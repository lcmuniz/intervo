import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";

type Quem = "administrador" | "gerente" | "desenvolvedor" | "negocio" | null;
type Dados = Record<
  "guias" | "portal" | "emDesenvolvimento" | "emHomologacao" | "recebido" | "item" | "codigoDeAcompanhamento",
  string
> & { sessoes: Record<string, string> };

const raiz = path.resolve(__dirname, "..");
// lido dentro do teste: o arquivo nasce no preparo do servidor
const dados = () => JSON.parse(readFileSync(path.join(raiz, "dados/ajuda/sessoes.json"), "utf8")) as Dados;

/** Deixa o título da seção no alto da imagem. */
const naSecao = (nome: string) => async (pagina: Page) => {
  await pagina
    .getByRole("heading", { name: nome, exact: true })
    .evaluate((titulo) => window.scrollTo(0, titulo.getBoundingClientRect().top + window.scrollY - 40));
};

const telas: [arquivo: string, quem: Quem, endereco: (d: Dados) => string, preparar?: (pagina: Page) => Promise<void>][] = [
  ["projetos", "negocio", () => "/"],
  [
    "novo-projeto",
    "administrador",
    () => "/",
    async (pagina) => {
      await pagina.getByRole("button", { name: "Novo Projeto" }).click();
      await pagina.getByLabel("Nome").fill("Nota fiscal avulsa");
      await pagina.getByLabel("Descrição (opcional)").fill("Emissão de nota fiscal por quem não tem inscrição estadual.");
    },
  ],
  ["painel", "gerente", () => "/painel"],
  ["triagem", "gerente", () => "/triagem"],
  ["chamados", "negocio", (d) => `/projetos/${d.guias}`],
  [
    "abrir-chamado",
    "negocio",
    (d) => `/projetos/${d.guias}/chamados/novo`,
    async (pagina) => {
      await pagina.getByLabel("Problema").check();
      await pagina.getByLabel("Média").check();
      await pagina.getByLabel("Título").fill("Guia de taxa sai sem o nome do contribuinte");
      await pagina
        .getByLabel("Descrição")
        .fill("Ao emitir uma guia de taxa, o campo do nome sai em branco.\n\nEsperado: o nome informado no cadastro.");
    },
  ],
  ["chamado", "negocio", (d) => `/projetos/${d.guias}/chamados/${d.emDesenvolvimento}`],
  ["homologacao", "negocio", (d) => `/projetos/${d.portal}/chamados/${d.emHomologacao}`, naSecao("Homologação")],
  ["repasse", "negocio", (d) => `/projetos/${d.portal}/chamados/${d.recebido}`],
  [
    "triagem-do-chamado",
    "gerente",
    () => "/triagem",
    async (pagina) => {
      await pagina.getByRole("link", { name: /Código de barras ilegível/ }).click();
      // a fila também tem o título "Triagem": espera sair dela
      await pagina.waitForURL(/\/chamados\//);
      await expect(pagina.getByRole("heading", { name: /Código de barras ilegível/ })).toBeVisible();
      await naSecao("Triagem")(pagina);
    },
  ],
  ["comentarios", "desenvolvedor", (d) => `/projetos/${d.guias}/chamados/${d.emDesenvolvimento}`, naSecao("Comentários")],
  ["progresso", "negocio", (d) => `/projetos/${d.guias}/progresso`],
  ["backlog", "gerente", (d) => `/projetos/${d.guias}/backlog`],
  ["item", "desenvolvedor", (d) => `/projetos/${d.guias}/itens/${d.item}`],
  ["epicos", "desenvolvedor", (d) => `/projetos/${d.guias}/epicos`],
  ["sprints", "desenvolvedor", (d) => `/projetos/${d.guias}/sprints`],
  ["quadro", "desenvolvedor", (d) => `/projetos/${d.guias}/quadro`],
  ["metricas", "desenvolvedor", (d) => `/projetos/${d.guias}/metricas`],
  ["pessoas", "administrador", (d) => `/projetos/${d.guias}/pessoas`],
  ["configuracoes", "administrador", (d) => `/projetos/${d.guias}/configuracoes`],
  ["metas", "gerente", (d) => `/projetos/${d.guias}/configuracoes`, naSecao("Metas de atendimento")],
  ["usuarios", "administrador", () => "/usuarios"],
  ["notificacoes", "gerente", () => "/notificacoes"],
  ["conta", "negocio", () => "/conta"],
  [
    "chamado-externo",
    null,
    () => "/abrir-chamado",
    async (pagina) => {
      await pagina.getByLabel("Projeto").selectOption({ label: "Portal do Contribuinte" });
      await pagina.getByLabel("Seu nome").fill("Jonas Meireles");
      await pagina.getByLabel("Seu e-mail").fill("jonas.meireles@exemplo.com");
      await pagina.getByLabel("Título").fill("Não consigo baixar a segunda via da certidão");
    },
  ],
  ["acompanhar", null, (d) => `/acompanhar/${d.codigoDeAcompanhamento}`],
];

for (const [arquivo, quem, endereco, preparar] of telas) {
  test(arquivo, async ({ context, page, baseURL }) => {
    const d = dados();
    if (quem) await context.addCookies([{ name: "intervo_sessao", value: d.sessoes[quem], url: baseURL! }]);
    const resposta = await page.goto(endereco(d));
    expect(resposta!.ok()).toBe(true);
    await expect(page).not.toHaveURL(/\/(entrar|duas-etapas)$/);
    await expect(page.getByText("Carregando…")).toHaveCount(0);
    await preparar?.(page);
    // sem o cursor piscando nem o contorno de foco de quem acabou de digitar
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(raiz, `public/ajuda/${arquivo}.png`), animations: "disabled" });
  });
}
