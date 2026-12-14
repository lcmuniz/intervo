import { type Browser, expect, type APIRequestContext, test } from "@playwright/test";
import { entrarComo } from "./apoio";
import { pessoas } from "./dados";

/** Cria, pela tela de Minha conta, um token de escrita para a pessoa e devolve o texto dele. */
async function tokenDeEscrita(browser: Browser, pessoa: { email: string }) {
  const pagina = await entrarComo(browser, pessoa);
  await pagina.goto("/conta");
  const secao = pagina.getByRole("region", { name: "Tokens de API" });
  await secao.getByLabel("Nome").fill("Agente de IA");
  await secao.getByLabel(/Permitir escrita/).check();
  await secao.getByRole("button", { name: "Criar token" }).click();
  const aviso = secao.getByRole("status");
  await expect(aviso).toContainText("Copie agora");
  const token = (await aviso.innerText()).match(/intervo_\S+/)![0];
  await pagina.context().close();
  return token;
}

/** Um cliente da API com o token da pessoa: devolve o corpo JSON e confere o status esperado. */
function cliente(request: APIRequestContext, token: string) {
  const headers = { authorization: `Bearer ${token}` };
  return async (metodo: "GET" | "POST", caminho: string, corpo?: object, status = 200) => {
    const resposta = await request.fetch(`/api/v1${caminho}`, { method: metodo, headers, data: corpo });
    expect(resposta.status(), `${metodo} ${caminho}: ${await resposta.text()}`).toBe(status);
    return resposta.json();
  };
}

test("um agente faz o ciclo inteiro só pela API: do Chamado aberto à homologação", async ({ browser, request }) => {
  const doAdmin = cliente(request, await tokenDeEscrita(browser, pessoas.admin));
  const tokenDaNina = await tokenDeEscrita(browser, pessoas.nina);
  const daNina = cliente(request, tokenDaNina);

  // o Administrador prepara o Projeto
  expect(await doAdmin("GET", "/eu")).toMatchObject({ papel: "administrador", escrita: true });
  const projeto = await doAdmin("POST", "/projetos", { nome: `Projeto do agente ${Date.now()}`, descricao: "" }, 201);
  const nina = (await doAdmin("GET", "/usuarios")).find((u: { email: string }) => u.email === pessoas.nina.email);
  await doAdmin("POST", `/projetos/${projeto.id}/vinculos`, { usuarioId: nina.id });

  // o negócio abre o Chamado com uma captura de tela, em multipart
  const aberto = await request.post(`/api/v1/projetos/${projeto.id}/chamados`, {
    headers: { authorization: `Bearer ${tokenDaNina}` },
    multipart: {
      dados: JSON.stringify({ titulo: "Guia não emite", descricao: "Tela em branco.", tipo: "problema", urgencia: "alta" }),
      anexos: { name: "tela.png", mimeType: "image/png", buffer: Buffer.from("bytes-da-imagem") },
    },
  });
  expect(aberto.status(), await aberto.text()).toBe(201);
  const chamado = await aberto.json();

  // o Time faz a Triagem, planeja e entrega
  expect((await doAdmin("GET", "/triagem")).map((c: { id: string }) => c.id)).toContain(chamado.id);
  await doAdmin("POST", `/chamados/${chamado.id}/aceitar`);
  const item = await doAdmin("POST", `/projetos/${projeto.id}/itens`, { titulo: "Corrigir a guia", tipo: "defeito", chamadoId: chamado.id }, 201);
  const sprint = await doAdmin("POST", `/projetos/${projeto.id}/sprints`, {}, 201);
  await doAdmin("POST", `/itens/${item.id}/sprint`, { sprintId: sprint.id });
  await doAdmin("POST", `/sprints/${sprint.id}/iniciar`);
  await doAdmin("POST", `/itens/${item.id}/status`, { status: "em_andamento" });
  await doAdmin("POST", `/itens/${item.id}/status`, { status: "concluido" });

  // o negócio homologa e baixa o anexo que enviou
  const emHomologacao = await daNina("GET", `/chamados/${chamado.id}`);
  expect(emHomologacao.status).toBe("em_homologacao");
  await daNina("POST", `/chamados/${chamado.id}/homologacao/aceitar`, { nota: 5, comentario: "Funcionou." });
  expect((await daNina("GET", `/chamados/${chamado.id}`)).status).toBe("concluido");
  const anexo = await request.get(`/api/v1/anexos/${emHomologacao.anexos[0].id}`, {
    headers: { authorization: `Bearer ${tokenDaNina}` },
  });
  expect(await anexo.text()).toBe("bytes-da-imagem");

  // o histórico mostra quem fez cada passo
  const linha = (await daNina("GET", `/chamados/${chamado.id}`)).linhaDoTempo.map((e: { statusNovo: string; autor: string }) => [e.statusNovo, e.autor]);
  expect(linha).toContainEqual(["em_analise", pessoas.admin.nome]);
  expect(linha).toContainEqual(["concluido", pessoas.nina.nome]);
});
