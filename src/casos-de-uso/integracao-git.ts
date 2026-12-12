import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, inArray, lt } from "drizzle-orm";
import { entregasDeWebhook, itens, projetos, sprints, type StatusDoItem, usuarios } from "@/db/esquema";
import { exigirGestor, type Usuario } from "./acesso";
import { type Contexto, ehId, ErroDeNegocio } from "./contexto";
import { exigirTimeEmProjetoAtivo } from "./itens";
import { aplicarStatusDoItem } from "./quadro";

/** Como um Item aparece na interface e como é citado numa pull request. */
export const codigoDoItem = (numero: number) => `I-${numero}`;

/** Números dos Itens citados como I-42 num texto, sem repetição. */
export function itensCitados(texto: string) {
  const numeros = [...texto.matchAll(/(?<![\w-])I-(\d{1,9})(?![\w-])/gi)].map((achado) => Number(achado[1]));
  return [...new Set(numeros)];
}

export type EventoDePullRequest = {
  /** Identificador da entrega dado pelo provedor; nulo quando ele não manda. */
  entrega: string | null;
  acao: "aberta" | "mergeada";
  texto: string;
  /** Como a mudança aparece na Linha do tempo, por exemplo "Pull request #12 de @davi". */
  referencia: string;
};

export type LeituraDoWebhook =
  | { tipo: "nao_autorizado" }
  | { tipo: "ignorado"; motivo: string }
  | { tipo: "evento"; evento: EventoDePullRequest };

const iguais = (a: string, b: string) => {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
};

const RETENCAO_DAS_ENTREGAS_MS = 30 * 24 * 60 * 60 * 1000;

/** Corpo maior que isto é recusado antes de qualquer leitura; os payloads de PR ficam bem abaixo. */
export const TAMANHO_MAXIMO_DO_WEBHOOK = 1024 * 1024;

/** Confere a assinatura e traduz o corpo de um webhook do GitHub ou do GitLab. Não toca no banco. */
export function lerWebhook(cabecalhos: Headers, corpo: string, segredo: string): LeituraDoWebhook {
  const doGitHub = cabecalhos.get("x-github-event");
  const doGitLab = cabecalhos.get("x-gitlab-event");

  if (doGitHub) {
    const assinatura = cabecalhos.get("x-hub-signature-256") ?? "";
    const esperada = `sha256=${createHmac("sha256", segredo).update(corpo).digest("hex")}`;
    if (!iguais(assinatura, esperada)) return { tipo: "nao_autorizado" };
    if (doGitHub !== "pull_request") return { tipo: "ignorado", motivo: `evento ${doGitHub}` };
    const dados = JSON.parse(corpo);
    const pr = dados.pull_request ?? {};
    // PR de fork vem de fora do repositório: num projeto público, qualquer pessoa poderia mover Itens
    if ((pr.head?.repo?.full_name ?? null) !== (pr.base?.repo?.full_name ?? null)) {
      return { tipo: "ignorado", motivo: "pull request de fork" };
    }
    const acao =
      ["opened", "reopened", "ready_for_review"].includes(dados.action) && !pr.draft
        ? "aberta"
        : dados.action === "closed" && pr.merged
          ? "mergeada"
          : null;
    if (!acao) return { tipo: "ignorado", motivo: `ação ${dados.action}` };
    return {
      tipo: "evento",
      evento: {
        entrega: cabecalhos.get("x-github-delivery"),
        acao,
        texto: `${pr.title ?? ""}\n${pr.body ?? ""}`,
        referencia: `Pull request #${pr.number ?? "?"} de @${pr.user?.login ?? "?"}`,
      },
    };
  }

  if (doGitLab) {
    if (!iguais(cabecalhos.get("x-gitlab-token") ?? "", segredo)) return { tipo: "nao_autorizado" };
    if (doGitLab !== "Merge Request Hook") return { tipo: "ignorado", motivo: `evento ${doGitLab}` };
    const dados = JSON.parse(corpo);
    const mr = dados.object_attributes ?? {};
    if (mr.source_project_id !== mr.target_project_id) return { tipo: "ignorado", motivo: "merge request de fork" };
    const acao =
      ["open", "reopen"].includes(mr.action) && !mr.draft ? "aberta" : mr.action === "merge" ? "mergeada" : null;
    if (!acao) return { tipo: "ignorado", motivo: `ação ${mr.action}` };
    return {
      tipo: "evento",
      evento: {
        entrega: cabecalhos.get("idempotency-key") ?? cabecalhos.get("x-gitlab-event-uuid"),
        acao,
        texto: `${mr.title ?? ""}\n${mr.description ?? ""}`,
        referencia: `Merge request !${mr.iid ?? "?"} de @${dados.user?.username ?? "?"}`,
      },
    };
  }

  return { tipo: "nao_autorizado" };
}

const INTEGRACAO = { email: "integracao@intervo.invalid", username: "integracao", nome: "Integração" };

/**
 * O autor das mudanças vindas do Git. Login e e-mail do payload não provam quem é a pessoa no Intervo,
 * então a mudança é sempre da "Integração", e quem abriu a PR vai no detalhe do evento. O usuário é
 * inativo e externo: nunca entra no sistema nem aparece na gestão.
 */
async function usuarioDaIntegracao(ctx: Contexto): Promise<Usuario> {
  // shortcut: se alguém já tiver o username "integracao", a criação falha; trocar o username aqui se acontecer
  await ctx.db
    .insert(usuarios)
    .values({ ...INTEGRACAO, papel: "externo", ativo: false, resumoDiario: false })
    .onConflictDoNothing({ target: usuarios.email });
  const [integracao] = await ctx.db
    .select({ id: usuarios.id, email: usuarios.email, username: usuarios.username, nome: usuarios.nome, papel: usuarios.papel })
    .from(usuarios)
    .where(eq(usuarios.email, INTEGRACAO.email));
  return integracao;
}

const DESTINO: Record<EventoDePullRequest["acao"], { status: StatusDoItem; vindoDe: StatusDoItem[] }> = {
  // PR aberta não puxa de volta um Item que já passou da revisão
  aberta: { status: "em_revisao", vindoDe: ["a_fazer", "em_andamento"] },
  mergeada: { status: "concluido", vindoDe: ["a_fazer", "em_andamento", "em_revisao"] },
};

/**
 * Recebe um webhook de Git do Projeto e move os Itens citados. Responde com o status HTTP e um
 * resumo do que fez. Projeto sem integração ligada responde 404, como um endereço que não existe.
 */
export async function receberWebhookDeGit(
  ctx: Contexto,
  projetoId: string,
  cabecalhos: Headers,
  corpo: string,
): Promise<{ status: number; mensagem: string }> {
  const [projeto] = ehId(projetoId)
    ? await ctx.db
        .select({ segredo: projetos.segredoDoWebhook, arquivadoEm: projetos.arquivadoEm })
        .from(projetos)
        .where(eq(projetos.id, projetoId))
    : [];
  if (!projeto?.segredo) return { status: 404, mensagem: "Não encontrado." };

  let leitura: LeituraDoWebhook;
  try {
    leitura = lerWebhook(cabecalhos, corpo, projeto.segredo);
  } catch {
    return { status: 400, mensagem: "Corpo inválido." };
  }
  if (leitura.tipo === "nao_autorizado") return { status: 401, mensagem: "Assinatura inválida." };
  if (leitura.tipo === "ignorado") return { status: 200, mensagem: `Ignorado: ${leitura.motivo}.` };
  if (projeto.arquivadoEm) return { status: 200, mensagem: "Ignorado: Projeto arquivado." };
  const { evento } = leitura;

  const numeros = itensCitados(evento.texto);
  if (!numeros.length) return { status: 200, mensagem: "Nenhum Item citado." };

  if (evento.entrega) {
    const novas = await ctx.db
      .insert(entregasDeWebhook)
      .values({ projetoId, entrega: evento.entrega, recebidaEm: ctx.agora() })
      .onConflictDoNothing()
      .returning({ entrega: entregasDeWebhook.entrega });
    if (!novas.length) return { status: 200, mensagem: "Entrega já processada." };
    // limpeza oportunista: reenvios chegam em dias, não em meses
    await ctx.db
      .delete(entregasDeWebhook)
      .where(lt(entregasDeWebhook.recebidaEm, new Date(ctx.agora().getTime() - RETENCAO_DAS_ENTREGAS_MS)));
  }

  try {
    const ator = await usuarioDaIntegracao(ctx);
    const destino = DESTINO[evento.acao];
    const citados = await ctx.db
      .select({
        id: itens.id,
        numero: itens.numero,
        projetoId: itens.projetoId,
        chamadoId: itens.chamadoId,
        canceladoEm: itens.canceladoEm,
        status: itens.status,
        situacaoDaSprint: sprints.situacao,
      })
      .from(itens)
      .leftJoin(sprints, eq(sprints.id, itens.sprintId))
      .where(and(eq(itens.projetoId, projetoId), inArray(itens.numero, numeros)));

    const movidos: string[] = [];
    for (const item of citados) {
      const codigo = codigoDoItem(item.numero);
      if (item.canceladoEm || item.situacaoDaSprint !== "ativa") {
        console.info(`Webhook de Git: ${codigo} ignorado, fora da Sprint ativa ou cancelado (Projeto ${projetoId}).`);
        continue;
      }
      if (!destino.vindoDe.includes(item.status)) continue;
      try {
        // o status é conferido de novo no UPDATE: outra entrega pode ter movido o Item desde a leitura
        await aplicarStatusDoItem(ctx, ator, item, destino.status, destino.vindoDe, evento.referencia);
        movidos.push(codigo);
      } catch (erro) {
        if (!(erro instanceof ErroDeNegocio)) throw erro;
        console.info(`Webhook de Git: ${codigo} não mudou (${erro.message}).`);
      }
    }
    return { status: 200, mensagem: movidos.length ? `Itens movidos: ${movidos.join(", ")}.` : "Nenhum Item mudou." };
  } catch (erro) {
    // libera a entrega: o provedor reenvia e a nova tentativa precisa valer
    if (evento.entrega) {
      await ctx.db
        .delete(entregasDeWebhook)
        .where(and(eq(entregasDeWebhook.projetoId, projetoId), eq(entregasDeWebhook.entrega, evento.entrega)));
    }
    throw erro;
  }
}

/** Liga a integração ou troca o segredo; o segredo anterior deixa de valer na hora. */
export async function gerarSegredoDoWebhook(ctx: Contexto, ator: Usuario, projetoId: string) {
  exigirGestor(ator);
  await exigirTimeEmProjetoAtivo(ctx, ator, projetoId);
  await ctx.db
    .update(projetos)
    .set({ segredoDoWebhook: randomBytes(24).toString("base64url") })
    .where(eq(projetos.id, projetoId));
}

export async function desligarIntegracaoGit(ctx: Contexto, ator: Usuario, projetoId: string) {
  exigirGestor(ator);
  await exigirTimeEmProjetoAtivo(ctx, ator, projetoId);
  await ctx.db.update(projetos).set({ segredoDoWebhook: null }).where(eq(projetos.id, projetoId));
}

/** O segredo atual, para o Gerente configurar o provedor. Nulo com a integração desligada. */
export async function obterSegredoDoWebhook(ctx: Contexto, ator: Usuario, projetoId: string) {
  exigirGestor(ator);
  await exigirTimeEmProjetoAtivo(ctx, ator, projetoId);
  const [projeto] = await ctx.db
    .select({ segredo: projetos.segredoDoWebhook })
    .from(projetos)
    .where(eq(projetos.id, projetoId));
  return projeto?.segredo ?? null;
}
