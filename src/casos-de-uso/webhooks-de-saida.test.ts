import { createHmac } from "node:crypto";
import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { entregasDeWebhookDeSaida } from "@/db/esquema";
import { AcessoNegado, ErroDeNegocio } from "./contexto";
import { recusarChamado } from "./triagem";
import {
  apagarWebhookDeSaida,
  criarWebhookDeSaida,
  ehEnderecoInterno,
  entregarWebhooks,
  listarWebhooksDeSaida,
  reenviarEntrega,
} from "./webhooks-de-saida";
import { abrirChamado } from "./chamados";

const { ctx, enviados, avancarHoras, webhooksRecebidos, responderWebhook, resolverNome } = contextoDeTeste();
const { administrador, gerente, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom, chamadoAceito } = cenario(ctx, administrador);

async function montar(eventos = ["chamado_aberto", "status_do_chamado"], url = "https://receptor.exemplo.com/intervo") {
  const nina = await usuarioDeNegocio("Nina");
  const gil = await gerente("Gil");
  const projeto = await projetoCom("Portal", nina, gil);
  await criarWebhookDeSaida(ctx, gil, { projetoId: projeto.id, url, eventos });
  const [webhook] = await listarWebhooksDeSaida(ctx, gil, projeto.id);
  return { nina, gil, projeto, webhook };
}

const abrir = (nina: Awaited<ReturnType<typeof montar>>["nina"], projetoId: string) =>
  abrirChamado(ctx, nina, { projetoId, titulo: "Erro ao emitir guia", descricao: "Tela em branco.", tipo: "problema", urgencia: "alta" });

const entregas = () => ctx.db.select().from(entregasDeWebhookDeSaida);

test("só o gestor vinculado cadastra, com URL https fora da rede interna e ao menos um evento", async () => {
  const { projeto, gil } = await montar();
  const davi = await desenvolvedor("Davi");
  const outroGerente = await gerente("Gabi");
  const valido = { projetoId: projeto.id, url: "https://a.exemplo.com", eventos: ["chamado_aberto"] };
  await expect(criarWebhookDeSaida(ctx, davi, valido)).rejects.toThrow(AcessoNegado);
  await expect(criarWebhookDeSaida(ctx, outroGerente, valido)).rejects.toThrow(AcessoNegado);
  for (const url of ["http://a.exemplo.com", "https://localhost/x", "https://10.0.0.1/x", "https://[::1]/x", "nada"]) {
    await expect(criarWebhookDeSaida(ctx, gil, { ...valido, url })).rejects.toThrow(ErroDeNegocio);
  }
  await expect(criarWebhookDeSaida(ctx, gil, { ...valido, eventos: ["outro"] })).rejects.toThrow("Escolha ao menos um evento.");
  await criarWebhookDeSaida(ctx, gil, valido);
  expect(await listarWebhooksDeSaida(ctx, gil, projeto.id)).toHaveLength(2);
});

test("abrir um Chamado envia o evento assinado com o segredo", async () => {
  const { nina, projeto, webhook } = await montar();
  const { id } = await abrir(nina, projeto.id);
  expect(await entregarWebhooks(ctx)).toEqual({ entregues: 1, falhas: 0 });
  const [recebido] = webhooksRecebidos;
  expect(recebido.url).toBe("https://receptor.exemplo.com/intervo");
  expect(recebido.headers["X-Intervo-Evento"]).toBe("chamado_aberto");
  expect(recebido.headers["X-Intervo-Assinatura"]).toBe(
    `sha256=${createHmac("sha256", webhook.segredo).update(recebido.body).digest("hex")}`,
  );
  const corpo = JSON.parse(recebido.body);
  expect(corpo).toMatchObject({
    evento: "chamado_aberto",
    entrega: recebido.headers["X-Intervo-Entrega"],
    projeto: { id: projeto.id, nome: "Portal" },
    chamado: { id, numero: 1, status: "aberto", urgencia: "alta", link: `https://intervo.teste/projetos/${projeto.id}/chamados/${id}` },
  });
  expect(corpo.mudanca).toBeUndefined();
  const [entrega] = await entregas();
  expect(entrega).toMatchObject({ situacao: "entregue", tentativas: 1, ultimoCodigo: 200, ultimoErro: null });
  // nada mais a enviar
  expect(await entregarWebhooks(ctx)).toEqual({ entregues: 0, falhas: 0 });
});

test("mudança de status vai só para quem assina o evento", async () => {
  const { nina, gil, projeto } = await montar(["status_do_chamado"]);
  await criarWebhookDeSaida(ctx, gil, { projetoId: projeto.id, url: "https://b.exemplo.com", eventos: ["chamado_aberto"] });
  const { id } = await abrir(nina, projeto.id);
  await recusarChamado(ctx, gil, id, { motivo: "Fora do escopo." });
  await entregarWebhooks(ctx);
  const porUrl = Object.fromEntries(webhooksRecebidos.map((r) => [r.url, JSON.parse(r.body)]));
  expect(porUrl["https://b.exemplo.com/"].evento).toBe("chamado_aberto");
  expect(porUrl["https://receptor.exemplo.com/intervo"]).toMatchObject({
    evento: "status_do_chamado",
    chamado: { status: "recusado" },
    mudanca: { de: "aberto", para: "recusado" },
  });
  expect(webhooksRecebidos).toHaveLength(2);
});

test("falhas voltam à fila com espera crescente e desistem depois da sétima tentativa", async () => {
  const { nina, projeto } = await montar();
  await abrir(nina, projeto.id);
  responderWebhook(async () => ({ status: 503, corpo: "fora do ar" }));
  expect(await entregarWebhooks(ctx)).toEqual({ entregues: 0, falhas: 1 });
  let [entrega] = await entregas();
  expect(entrega).toMatchObject({ situacao: "pendente", tentativas: 1, ultimoCodigo: 503, ultimoErro: "fora do ar" });
  expect(entrega.proximaTentativaEm.getTime() - ctx.agora().getTime()).toBe(60_000);
  // antes da hora, não tenta
  await entregarWebhooks(ctx);
  expect(webhooksRecebidos).toHaveLength(1);
  for (let tentativa = 2; tentativa <= 7; tentativa++) {
    avancarHoras(13);
    await entregarWebhooks(ctx);
  }
  [entrega] = await entregas();
  expect(entrega).toMatchObject({ situacao: "falhou", tentativas: 7 });
  avancarHoras(13);
  await entregarWebhooks(ctx);
  expect(webhooksRecebidos).toHaveLength(7);
});

test("erro de rede conta como falha, e o mesmo id de entrega se repete na nova tentativa", async () => {
  const { nina, projeto } = await montar();
  await abrir(nina, projeto.id);
  responderWebhook(async () => {
    throw new Error("ECONNREFUSED");
  });
  await entregarWebhooks(ctx);
  expect((await entregas())[0].ultimoErro).toBe("ECONNREFUSED");
  responderWebhook(async () => ({ status: 204, corpo: "" }));
  avancarHoras(1);
  await entregarWebhooks(ctx);
  expect((await entregas())[0]).toMatchObject({ situacao: "entregue", tentativas: 2 });
  expect(webhooksRecebidos[0].headers["X-Intervo-Entrega"]).toBe(webhooksRecebidos[1].headers["X-Intervo-Entrega"]);
  expect(webhooksRecebidos[0].body).toBe(webhooksRecebidos[1].body);
});

test("nome que resolve para a rede interna não recebe nada", async () => {
  const { nina, projeto } = await montar(undefined, "https://interno.exemplo.com/x");
  resolverNome("interno.exemplo.com", ["203.0.113.5", "192.168.0.9"]);
  await abrir(nina, projeto.id);
  await entregarWebhooks(ctx);
  expect(webhooksRecebidos).toHaveLength(0);
  expect((await entregas())[0].ultimoErro).toBe("A URL aponta para a rede interna.");
});

test("endereços internos reconhecidos", () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.169.254", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1"]) {
    expect(ehEnderecoInterno(ip), ip).toBe(true);
  }
  for (const ip of ["203.0.113.10", "8.8.8.8", "2001:4860:4860::8888"]) {
    expect(ehEnderecoInterno(ip), ip).toBe(false);
  }
});

test("duas execuções simultâneas não entregam a mesma Entrega duas vezes", async () => {
  const { nina, projeto } = await montar();
  for (let i = 0; i < 5; i++) await abrir(nina, projeto.id);
  await Promise.all([entregarWebhooks(ctx), entregarWebhooks(ctx)]);
  expect(webhooksRecebidos).toHaveLength(5);
  expect(new Set(webhooksRecebidos.map((r) => r.headers["X-Intervo-Entrega"])).size).toBe(5);
});

test("apagar o webhook leva as Entregas junto; Entregas com mais de 30 dias são apagadas", async () => {
  const { nina, gil, projeto, webhook } = await montar();
  await abrir(nina, projeto.id);
  await entregarWebhooks(ctx);
  avancarHoras(31 * 24);
  await entregarWebhooks(ctx);
  expect(await entregas()).toHaveLength(0);
  await chamadoAceito(nina, projeto.id);
  expect((await entregas()).length).toBeGreaterThan(0);
  await apagarWebhookDeSaida(ctx, gil, webhook.id);
  expect(await entregas()).toHaveLength(0);
  expect(await listarWebhooksDeSaida(ctx, gil, projeto.id)).toHaveLength(0);
});

test("o histórico mostra as últimas Entregas, e só a que falhou pode ser reenviada", async () => {
  const { nina, gil, projeto } = await montar();
  const davi = await desenvolvedor("Davi");
  for (let i = 0; i < 22; i++) await abrir(nina, projeto.id);
  responderWebhook(async () => ({ status: 410, corpo: "sumiu" }));
  for (let tentativa = 1; tentativa <= 7; tentativa++) {
    await entregarWebhooks(ctx);
    avancarHoras(13);
  }
  let [webhook] = await listarWebhooksDeSaida(ctx, gil, projeto.id);
  expect(webhook.entregas).toHaveLength(20);
  expect(webhook.entregas[0]).toMatchObject({ numero: 22, situacao: "falhou", tentativas: 7, ultimoCodigo: 410, ultimoErro: "sumiu" });

  const alvo = webhook.entregas[0].id;
  await expect(reenviarEntrega(ctx, davi, alvo)).rejects.toThrow(AcessoNegado);
  responderWebhook(async () => ({ status: 200, corpo: "ok" }));
  await reenviarEntrega(ctx, gil, alvo);
  await expect(reenviarEntrega(ctx, gil, alvo)).rejects.toThrow("Só uma Entrega que falhou pode ser reenviada.");
  expect(await entregarWebhooks(ctx)).toEqual({ entregues: 1, falhas: 0 });
  [webhook] = await listarWebhooksDeSaida(ctx, gil, projeto.id);
  expect(webhook.entregas[0]).toMatchObject({ situacao: "entregue", tentativas: 1, ultimoErro: null });
});
