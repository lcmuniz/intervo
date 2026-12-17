import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { BlockList, isIP } from "node:net";
import { and, asc, desc, eq, inArray, lt, lte } from "drizzle-orm";
import type { Conexao } from "@/db";
import { chamados, entregasDeWebhookDeSaida, projetos, webhooksDeSaida } from "@/db/esquema";
import { exigirGestor, type Usuario } from "./acesso";
import { type Contexto, ErroDeNegocio, ehId, NaoEncontrado } from "./contexto";
import type { StatusDoChamado } from "./derivacao";
import { exigirTimeEmProjetoAtivo } from "./itens";
import { exigirForaDaDemo } from "./demo";

export const EVENTOS_DE_WEBHOOK = ["chamado_aberto", "status_do_chamado"] as const;
export type EventoDeWebhook = (typeof EVENTOS_DE_WEBHOOK)[number];

export const nomeDoEvento: Record<EventoDeWebhook, string> = {
  chamado_aberto: "Chamado aberto",
  status_do_chamado: "Status do chamado",
};

export const TAMANHO_MAXIMO_DA_URL = 2000;

/** Minutos até cada nova tentativa: depois da sétima falha, a Entrega desiste (cerca de 21 horas). */
const ESPERAS_EM_MINUTOS = [1, 5, 30, 120, 360, 720];
const DIAS_DE_HISTORICO = 30;
// tempo em que uma Entrega pega por uma execução fica fora do alcance das outras
const RESERVA_EM_MINUTOS = 10;
const LOTE = 50;
export const ENTREGAS_NO_HISTORICO = 20;

const redeInterna = new BlockList();
for (const [rede, prefixo] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.168.0.0", 16],
  ["224.0.0.0", 3],
] as const) {
  redeInterna.addSubnet(rede, prefixo, "ipv4");
}
for (const [rede, prefixo] of [
  ["::", 127],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const) {
  redeInterna.addSubnet(rede, prefixo, "ipv6");
}

/** Loopback, rede privada, link local, multicast e os IPv4 embutidos em IPv6 (::ffff:10.0.0.1). */
export function ehEnderecoInterno(ip: string) {
  const embutido = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)?.[1];
  if (embutido) return redeInterna.check(embutido, "ipv4");
  const versao = isIP(ip);
  if (versao === 0) return true;
  return redeInterna.check(ip, versao === 4 ? "ipv4" : "ipv6");
}

const ipDoNome = (nome: string) => nome.replace(/^\[|\]$/g, "");

/** Confere o que dá para conferir sem rede. O nome é resolvido de novo a cada entrega. */
function validarUrl(ctx: Contexto, bruta: string) {
  const texto = bruta.trim();
  if (texto.length > TAMANHO_MAXIMO_DA_URL) throw new ErroDeNegocio("URL longa demais.");
  let url: URL;
  try {
    url = new URL(texto);
  } catch {
    throw new ErroDeNegocio("Informe uma URL completa, como https://exemplo.com/intervo.");
  }
  const local = ctx.webhooks?.permitirRedeLocal ?? false;
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) {
    throw new ErroDeNegocio("A URL precisa começar com https://.");
  }
  if (url.username || url.password) throw new ErroDeNegocio("A URL não pode levar usuário e senha.");
  const nome = ipDoNome(url.hostname);
  if (!local && (nome === "localhost" || nome.endsWith(".localhost") || (isIP(nome) && ehEnderecoInterno(nome)))) {
    throw new ErroDeNegocio("A URL não pode apontar para a rede interna.");
  }
  return url.toString();
}

function validarEventos(eventos: string[]) {
  const validos = EVENTOS_DE_WEBHOOK.filter((evento) => eventos.includes(evento));
  if (validos.length === 0) throw new ErroDeNegocio("Escolha ao menos um evento.");
  return validos;
}

const novoSegredo = () => randomBytes(24).toString("base64url");

async function exigirGestorDoWebhook(ctx: Contexto, ator: Usuario, webhookId: string) {
  exigirGestor(ator);
  if (!ehId(webhookId)) throw new NaoEncontrado("Webhook");
  const [webhook] = await ctx.db
    .select({ projetoId: webhooksDeSaida.projetoId })
    .from(webhooksDeSaida)
    .where(eq(webhooksDeSaida.id, webhookId));
  if (!webhook) throw new NaoEncontrado("Webhook");
  await exigirTimeEmProjetoAtivo(ctx, ator, webhook.projetoId);
}

export async function criarWebhookDeSaida(
  ctx: Contexto,
  ator: Usuario,
  dados: { projetoId: string; url: string; eventos: string[] },
) {
  exigirForaDaDemo(ctx);
  exigirGestor(ator);
  await exigirTimeEmProjetoAtivo(ctx, ator, dados.projetoId);
  const [webhook] = await ctx.db
    .insert(webhooksDeSaida)
    .values({
      projetoId: dados.projetoId,
      url: validarUrl(ctx, dados.url),
      eventos: validarEventos(dados.eventos),
      segredo: novoSegredo(),
      criadoPorId: ator.id,
      criadoEm: ctx.agora(),
    })
    .returning({ id: webhooksDeSaida.id });
  return webhook.id;
}

/** Inclui o segredo e as últimas Entregas de cada um: só os gestores do Projeto chegam aqui. */
export async function listarWebhooksDeSaida(ctx: Contexto, ator: Usuario, projetoId: string) {
  exigirGestor(ator);
  await exigirTimeEmProjetoAtivo(ctx, ator, projetoId);
  const webhooks = await ctx.db
    .select({
      id: webhooksDeSaida.id,
      url: webhooksDeSaida.url,
      eventos: webhooksDeSaida.eventos,
      segredo: webhooksDeSaida.segredo,
      criadoEm: webhooksDeSaida.criadoEm,
    })
    .from(webhooksDeSaida)
    .where(eq(webhooksDeSaida.projetoId, projetoId))
    .orderBy(asc(webhooksDeSaida.criadoEm));
  return Promise.all(
    webhooks.map(async (webhook) => ({
      ...webhook,
      entregas: await ctx.db
        .select({
          id: entregasDeWebhookDeSaida.id,
          evento: entregasDeWebhookDeSaida.evento,
          chamadoId: entregasDeWebhookDeSaida.chamadoId,
          numero: chamados.numero,
          situacao: entregasDeWebhookDeSaida.situacao,
          tentativas: entregasDeWebhookDeSaida.tentativas,
          ultimoCodigo: entregasDeWebhookDeSaida.ultimoCodigo,
          ultimoErro: entregasDeWebhookDeSaida.ultimoErro,
          criadaEm: entregasDeWebhookDeSaida.criadaEm,
        })
        .from(entregasDeWebhookDeSaida)
        .innerJoin(chamados, eq(chamados.id, entregasDeWebhookDeSaida.chamadoId))
        .where(eq(entregasDeWebhookDeSaida.webhookId, webhook.id))
        .orderBy(desc(entregasDeWebhookDeSaida.criadaEm), desc(chamados.numero))
        .limit(ENTREGAS_NO_HISTORICO),
    })),
  );
}

/** Devolve à fila uma Entrega que Falhou, com as tentativas zeradas. O próximo `pnpm webhooks` envia. */
export async function reenviarEntrega(ctx: Contexto, ator: Usuario, entregaId: string) {
  exigirForaDaDemo(ctx);
  exigirGestor(ator);
  if (!ehId(entregaId)) throw new NaoEncontrado("Entrega", true);
  const [entrega] = await ctx.db
    .select({ webhookId: entregasDeWebhookDeSaida.webhookId, situacao: entregasDeWebhookDeSaida.situacao })
    .from(entregasDeWebhookDeSaida)
    .where(eq(entregasDeWebhookDeSaida.id, entregaId));
  if (!entrega) throw new NaoEncontrado("Entrega", true);
  await exigirGestorDoWebhook(ctx, ator, entrega.webhookId);
  if (entrega.situacao !== "falhou") throw new ErroDeNegocio("Só uma Entrega que falhou pode ser reenviada.");
  await ctx.db
    .update(entregasDeWebhookDeSaida)
    .set({ situacao: "pendente", tentativas: 0, proximaTentativaEm: ctx.agora() })
    .where(and(eq(entregasDeWebhookDeSaida.id, entregaId), eq(entregasDeWebhookDeSaida.situacao, "falhou")));
}

export async function gerarNovoSegredoDoWebhookDeSaida(ctx: Contexto, ator: Usuario, webhookId: string) {
  exigirForaDaDemo(ctx);
  await exigirGestorDoWebhook(ctx, ator, webhookId);
  await ctx.db.update(webhooksDeSaida).set({ segredo: novoSegredo() }).where(eq(webhooksDeSaida.id, webhookId));
}

/** Apaga também o histórico de Entregas, inclusive as pendentes. */
export async function apagarWebhookDeSaida(ctx: Contexto, ator: Usuario, webhookId: string) {
  await exigirGestorDoWebhook(ctx, ator, webhookId);
  await ctx.db.delete(webhooksDeSaida).where(eq(webhooksDeSaida.id, webhookId));
}

/**
 * Cria uma Entrega por Webhook de saída do Projeto que assina o evento. Chame na mesma
 * transação da mudança: se ela desfizer, a Entrega some junto.
 */
export async function enfileirarWebhooks(
  conexao: Conexao,
  ctx: Contexto,
  mudanca: { chamadoId: string; statusAnterior: StatusDoChamado | null; statusNovo: StatusDoChamado },
) {
  const evento: EventoDeWebhook = mudanca.statusAnterior === null ? "chamado_aberto" : "status_do_chamado";
  const alvos = await conexao
    .select({
      webhookId: webhooksDeSaida.id,
      eventos: webhooksDeSaida.eventos,
      projetoId: projetos.id,
      projetoNome: projetos.nome,
      numero: chamados.numero,
      titulo: chamados.titulo,
      urgencia: chamados.urgencia,
    })
    .from(chamados)
    .innerJoin(projetos, eq(projetos.id, chamados.projetoId))
    .innerJoin(webhooksDeSaida, eq(webhooksDeSaida.projetoId, chamados.projetoId))
    .where(eq(chamados.id, mudanca.chamadoId));
  const assinantes = alvos.filter((alvo) => alvo.eventos.includes(evento));
  if (assinantes.length === 0) return;
  const agora = ctx.agora();
  await conexao.insert(entregasDeWebhookDeSaida).values(
    assinantes.map((alvo) => {
      const id = randomUUID();
      const corpo = {
        evento,
        entrega: id,
        ocorridoEm: agora.toISOString(),
        projeto: { id: alvo.projetoId, nome: alvo.projetoNome },
        chamado: {
          id: mudanca.chamadoId,
          numero: alvo.numero,
          titulo: alvo.titulo,
          status: mudanca.statusNovo,
          urgencia: alvo.urgencia,
          link: `${ctx.urlBase}/projetos/${alvo.projetoId}/chamados/${mudanca.chamadoId}`,
        },
        ...(evento === "status_do_chamado" && { mudanca: { de: mudanca.statusAnterior, para: mudanca.statusNovo } }),
      };
      return {
        id,
        webhookId: alvo.webhookId,
        chamadoId: mudanca.chamadoId,
        evento,
        corpo: JSON.stringify(corpo),
        proximaTentativaEm: agora,
        criadaEm: agora,
      };
    }),
  );
}

export const assinar = (segredo: string, corpo: string) =>
  `sha256=${createHmac("sha256", segredo).update(corpo).digest("hex")}`;

type Resultado = { codigo: number | null; erro: string | null };

async function enviar(ctx: Contexto, destino: string, cabecalhos: Record<string, string>, corpo: string): Promise<Resultado> {
  const cliente = ctx.webhooks!;
  try {
    const url = new URL(destino);
    if (!cliente.permitirRedeLocal) {
      if (url.protocol !== "https:") return { codigo: null, erro: "A URL precisa usar https." };
      const nome = ipDoNome(url.hostname);
      // checagem antecipada, para o erro ficar claro; o cliente real confere de novo o IP em que conecta
      const enderecos = isIP(nome) ? [nome] : await cliente.resolver(nome);
      if (enderecos.length === 0 || enderecos.some(ehEnderecoInterno)) {
        return { codigo: null, erro: "A URL aponta para a rede interna." };
      }
    }
    const resposta = await cliente.enviar(destino, { headers: cabecalhos, body: corpo });
    const ok = resposta.status >= 200 && resposta.status < 300;
    return { codigo: resposta.status, erro: ok ? null : resposta.corpo.slice(0, 500) || `HTTP ${resposta.status}` };
  } catch (erro) {
    return { codigo: null, erro: (erro instanceof Error ? erro.message : String(erro)).slice(0, 500) };
  }
}

/**
 * Envia as Entregas vencidas e agenda novas tentativas para as que falharem. Feito para rodar
 * a cada minuto; duas execuções simultâneas não pegam a mesma Entrega. Apaga as Entregas antigas.
 */
export async function entregarWebhooks(ctx: Contexto) {
  if (!ctx.webhooks) throw new Error("Contexto sem cliente de webhook.");
  const contagem = { entregues: 0, falhas: 0 };
  await ctx.db
    .delete(entregasDeWebhookDeSaida)
    .where(lt(entregasDeWebhookDeSaida.criadaEm, new Date(ctx.agora().getTime() - DIAS_DE_HISTORICO * 86_400_000)));
  for (;;) {
    const agora = ctx.agora();
    const vencidas = ctx.db
      .select({ id: entregasDeWebhookDeSaida.id })
      .from(entregasDeWebhookDeSaida)
      .where(
        and(
          eq(entregasDeWebhookDeSaida.situacao, "pendente"),
          lte(entregasDeWebhookDeSaida.proximaTentativaEm, agora),
        ),
      )
      .orderBy(asc(entregasDeWebhookDeSaida.proximaTentativaEm))
      .limit(LOTE)
      .for("update", { skipLocked: true });
    const lote = await ctx.db
      .update(entregasDeWebhookDeSaida)
      .set({ proximaTentativaEm: new Date(agora.getTime() + RESERVA_EM_MINUTOS * 60_000) })
      .where(inArray(entregasDeWebhookDeSaida.id, vencidas))
      .returning({
        id: entregasDeWebhookDeSaida.id,
        webhookId: entregasDeWebhookDeSaida.webhookId,
        evento: entregasDeWebhookDeSaida.evento,
        corpo: entregasDeWebhookDeSaida.corpo,
        tentativas: entregasDeWebhookDeSaida.tentativas,
      });
    if (lote.length === 0) return contagem;
    const destinos = new Map(
      (
        await ctx.db
          .select({ id: webhooksDeSaida.id, url: webhooksDeSaida.url, segredo: webhooksDeSaida.segredo })
          .from(webhooksDeSaida)
          .where(inArray(webhooksDeSaida.id, [...new Set(lote.map((entrega) => entrega.webhookId))]))
      ).map((webhook) => [webhook.id, webhook]),
    );
    await Promise.all(
      lote.map(async (entrega) => {
        const destino = destinos.get(entrega.webhookId);
        // apagado entre a reserva e o envio: a Entrega foi junto
        if (!destino) return;
        const resultado = await enviar(
          ctx,
          destino.url,
          {
            "Content-Type": "application/json",
            "User-Agent": "Intervo-Webhook",
            "X-Intervo-Evento": entrega.evento,
            "X-Intervo-Entrega": entrega.id,
            "X-Intervo-Assinatura": assinar(destino.segredo, entrega.corpo),
          },
          entrega.corpo,
        );
        const tentativas = entrega.tentativas + 1;
        const entregue = resultado.erro === null;
        const espera = ESPERAS_EM_MINUTOS[tentativas - 1];
        if (entregue) contagem.entregues++;
        else contagem.falhas++;
        await ctx.db
          .update(entregasDeWebhookDeSaida)
          .set({
            tentativas,
            ultimoCodigo: resultado.codigo,
            ultimoErro: resultado.erro,
            situacao: entregue ? "entregue" : espera === undefined ? "falhou" : "pendente",
            ...(!entregue && espera !== undefined && {
              proximaTentativaEm: new Date(ctx.agora().getTime() + espera * 60_000),
            }),
          })
          .where(eq(entregasDeWebhookDeSaida.id, entrega.id));
      }),
    );
  }
}
