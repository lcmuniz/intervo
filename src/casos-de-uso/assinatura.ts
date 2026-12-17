import { and, desc, eq, inArray, isNull, lte } from "drizzle-orm";
import { eventosDoAsaas, faturas, organizacoes } from "@/db/esquema";
import { exigirAdministrador, type Usuario } from "./acesso";
import { type Contexto, ErroDeNegocio } from "./contexto";
import { contarUsuarios, PLANOS } from "./planos";
import { avisarAdministradores } from "./teste-gratis";

const UM_DIA_MS = 24 * 60 * 60 * 1000;
/** Dias de fatura vencida com acesso normal (Inadimplente) antes da suspensão. */
export const DIAS_DE_TOLERANCIA = 7;

export type SituacaoDaFatura = "pendente" | "vencida" | "paga" | "estornada" | "cancelada";

/** Dia em Brasília, "AAAA-MM-DD", como o Asaas espera. */
const diaEmBrasilia = (instante: Date) => instante.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

async function organizacaoDo(ctx: Contexto, ator: Usuario) {
  exigirAdministrador(ator);
  const [org] = await ctx.db.select().from(organizacoes).where(eq(organizacoes.id, ator.organizacaoId));
  return org;
}

/** Situação da Assinatura para a navegação e o aviso de fatura vencida. null para os demais papéis. */
export async function situacaoParaOAdministrador(ctx: Contexto, ator: Usuario) {
  if (ator.papel !== "administrador") return null;
  const [org] = await ctx.db
    .select({ situacao: organizacoes.situacao })
    .from(organizacoes)
    .where(eq(organizacoes.id, ator.organizacaoId));
  return org?.situacao ?? null;
}

/** Dados da tela da Assinatura. Só o Administrador. */
export async function minhaAssinatura(ctx: Contexto, ator: Usuario) {
  const org = await organizacaoDo(ctx, ator);
  const lista = await ctx.db
    .select()
    .from(faturas)
    .where(eq(faturas.organizacaoId, org.id))
    .orderBy(desc(faturas.vencimento))
    .limit(24);
  return {
    situacao: org.situacao,
    plano: org.plano,
    testeAte: org.testeAte,
    acessoAte: org.acessoAte,
    suspensaEm: org.suspensaEm,
    temAssinatura: org.asaasAssinaturaId !== null,
    cobrancaDisponivel: ctx.cobranca !== undefined,
    usuarios: await contarUsuarios(ctx, org.id),
    faturas: lista,
  };
}

/**
 * Cria cliente e assinatura no Asaas e devolve o link de pagamento da primeira fatura. No Teste grátis,
 * a primeira fatura vence no fim do teste. Uma tentativa anterior ainda não paga é removida no Asaas.
 * shortcut: dois cliques simultâneos podem criar duas assinaturas no Asaas; travar a Organização se acontecer.
 */
export async function assinar(ctx: Contexto, ator: Usuario, dados: { plano: string; cpfCnpj: string }) {
  const org = await organizacaoDo(ctx, ator);
  const cobranca = ctx.cobranca;
  if (!cobranca) throw new ErroDeNegocio("A cobrança não está configurada nesta instalação.");
  if (org.situacao === "dedicada") throw new ErroDeNegocio("Esta instalação não é cobrada.");
  if (org.asaasAssinaturaId && (org.situacao === "ativa" || org.situacao === "inadimplente"))
    throw new ErroDeNegocio("Sua organização já tem uma Assinatura.");
  const plano = PLANOS.find((p) => p.id === dados.plano);
  if (!plano) throw new ErroDeNegocio("Escolha um Plano.");
  if (plano.precoEmCentavos === null) throw new ErroDeNegocio("O preço deste Plano ainda não foi definido.");
  const cpfCnpj = dados.cpfCnpj.replace(/\D/g, "");
  if (cpfCnpj.length !== 11 && cpfCnpj.length !== 14) throw new ErroDeNegocio("Informe um CPF ou CNPJ válido.");
  const total = await contarUsuarios(ctx, org.id);
  if (total > plano.usuarios)
    throw new ErroDeNegocio(`Sua organização tem ${total} usuários. Escolha um Plano que comporte todos.`);

  if (org.asaasAssinaturaId) await cobranca.removerAssinatura(org.asaasAssinaturaId);
  let cliente = org.asaasClienteId;
  if (!cliente) {
    cliente = await cobranca.criarCliente({ nome: org.nome, email: ator.email, cpfCnpj, referencia: org.id });
    await ctx.db.update(organizacoes).set({ asaasClienteId: cliente }).where(eq(organizacoes.id, org.id));
  }
  const agora = ctx.agora();
  // no Teste grátis ou depois de cancelar, a primeira fatura vence quando o acesso já pago acabaria
  const vencimento =
    org.situacao === "teste" && org.testeAte && org.testeAte > agora
      ? org.testeAte
      : org.acessoAte && org.acessoAte > agora
        ? org.acessoAte
        : agora;
  const assinaturaId = await cobranca.criarAssinatura({
    cliente,
    valorEmCentavos: plano.precoEmCentavos,
    vencimento: diaEmBrasilia(vencimento),
    descricao: `Intervo, Plano ${plano.nome}`,
    referencia: org.id,
  });
  await ctx.db
    .update(organizacoes)
    .set({ asaasAssinaturaId: assinaturaId, plano: plano.id, acessoAte: null })
    .where(eq(organizacoes.id, org.id));
  return cobranca.linkDaPrimeiraFatura(assinaturaId);
}

function exigirAssinaturaAtual(org: { asaasAssinaturaId: string | null }) {
  if (!org.asaasAssinaturaId) throw new ErroDeNegocio("Sua organização não tem uma Assinatura.");
  return org.asaasAssinaturaId;
}

/** Troca de Plano: o novo valor vale a partir da próxima fatura. Para uma faixa menor, só se os usuários couberem. */
export async function trocarPlano(ctx: Contexto, ator: Usuario, idDoPlano: string) {
  const org = await organizacaoDo(ctx, ator);
  const assinaturaId = exigirAssinaturaAtual(org);
  if (!ctx.cobranca) throw new ErroDeNegocio("A cobrança não está configurada nesta instalação.");
  const plano = PLANOS.find((p) => p.id === idDoPlano);
  if (!plano) throw new ErroDeNegocio("Escolha um Plano.");
  if (plano.id === org.plano) throw new ErroDeNegocio("Este já é o seu Plano.");
  if (plano.precoEmCentavos === null) throw new ErroDeNegocio("O preço deste Plano ainda não foi definido.");
  const total = await contarUsuarios(ctx, org.id);
  if (total > plano.usuarios)
    throw new ErroDeNegocio(
      `Sua organização tem ${total} usuários e o Plano ${plano.nome} comporta ${plano.usuarios}. Desative usuários antes de trocar.`,
    );
  await ctx.cobranca.alterarAssinatura(assinaturaId, {
    valorEmCentavos: plano.precoEmCentavos,
    descricao: `Intervo, Plano ${plano.nome}`,
  });
  await ctx.db.update(organizacoes).set({ plano: plano.id }).where(eq(organizacoes.id, org.id));
}

/** Um mês depois do vencimento da última fatura paga: até lá o acesso já foi pago. */
async function fimDoPeriodoPago(ctx: Contexto, organizacaoId: string) {
  const [ultima] = await ctx.db
    .select({ vencimento: faturas.vencimento })
    .from(faturas)
    .where(and(eq(faturas.organizacaoId, organizacaoId), eq(faturas.situacao, "paga")))
    .orderBy(desc(faturas.vencimento))
    .limit(1);
  if (!ultima) return null;
  const fim = new Date(`${ultima.vencimento}T00:00:00-03:00`);
  fim.setUTCMonth(fim.getUTCMonth() + 1);
  return fim;
}

/**
 * Cancela a Assinatura no Asaas: nenhuma fatura nova, e as em aberto deixam de valer. O acesso segue até
 * o fim do período pago; sem período pago restante, a Organização fica suspensa (ou segue no Teste grátis).
 * Devolve até quando vai o acesso, ou null.
 */
export async function cancelarAssinatura(ctx: Contexto, ator: Usuario) {
  const org = await organizacaoDo(ctx, ator);
  const assinaturaId = exigirAssinaturaAtual(org);
  if (!ctx.cobranca) throw new ErroDeNegocio("A cobrança não está configurada nesta instalação.");
  const agora = ctx.agora();
  const fim = await fimDoPeriodoPago(ctx, org.id);
  const acessoAte = fim && fim > agora ? fim : null;
  const comAcesso = org.situacao === "ativa" || org.situacao === "inadimplente";
  // o banco primeiro: o evento de assinatura removida que o Asaas manda de volta já não acha a Organização
  await ctx.db
    .update(organizacoes)
    .set({
      asaasAssinaturaId: null,
      acessoAte,
      ...(comAcesso && !acessoAte && { situacao: "suspensa", suspensaEm: agora }),
      ...(comAcesso && acessoAte && { situacao: "ativa", vencidaDesde: null }),
    })
    .where(eq(organizacoes.id, org.id));
  try {
    await ctx.cobranca.removerAssinatura(assinaturaId);
  } catch (erro) {
    // o Asaas seguiria cobrando: desfaz e deixa a pessoa tentar de novo
    await ctx.db
      .update(organizacoes)
      .set({
        asaasAssinaturaId: assinaturaId,
        acessoAte: org.acessoAte,
        situacao: org.situacao,
        suspensaEm: org.suspensaEm,
        vencidaDesde: org.vencidaDesde,
      })
      .where(eq(organizacoes.id, org.id));
    throw erro;
  }
  await ctx.db
    .update(faturas)
    .set({ situacao: "cancelada" })
    .where(and(eq(faturas.organizacaoId, org.id), inArray(faturas.situacao, ["pendente", "vencida"])));
  return acessoAte;
}

/** Job: suspende as Organizações com Assinatura cancelada cujo período pago acabou. */
export async function encerrarAssinaturasCanceladas(ctx: Contexto) {
  const agora = ctx.agora();
  const encerradas = await ctx.db
    .update(organizacoes)
    .set({ situacao: "suspensa", suspensaEm: agora, acessoAte: null })
    .where(and(eq(organizacoes.situacao, "ativa"), isNull(organizacoes.asaasAssinaturaId), lte(organizacoes.acessoAte, agora)))
    .returning({ id: organizacoes.id });
  return encerradas.length;
}

/** Evento do webhook do Asaas; só os campos lidos. */
type EventoDoAsaas = {
  id?: unknown;
  event?: unknown;
  payment?: { id?: string; subscription?: string; value?: number; dueDate?: string; invoiceUrl?: string };
  subscription?: { id?: string };
};

const FATURA_DO_EVENTO: Record<string, SituacaoDaFatura> = {
  PAYMENT_CREATED: "pendente",
  PAYMENT_UPDATED: "pendente",
  PAYMENT_OVERDUE: "vencida",
  PAYMENT_CONFIRMED: "paga",
  PAYMENT_RECEIVED: "paga",
  PAYMENT_REFUNDED: "estornada",
  PAYMENT_CHARGEBACK_REQUESTED: "estornada",
};

// A situação da fatura só avança: eventos fora de ordem (vencida depois de paga) não voltam atrás.
const ORDEM: SituacaoDaFatura[] = ["pendente", "vencida", "paga", "estornada"];

const ok = (mensagem: string) => ({ status: 200, mensagem });

/**
 * Trata um evento do webhook do Asaas. O evento é gravado pelo id antes de agir, na mesma transação,
 * e um evento repetido não faz nada. Eventos de assinatura que não é a atual de nenhuma Organização são ignorados.
 * shortcut: evento que chega antes de gravarmos o id da assinatura é ignorado; só aconteceria pagando em milissegundos.
 */
export async function receberEventoDoAsaas(ctx: Contexto, evento: EventoDoAsaas) {
  if (typeof evento?.id !== "string" || typeof evento.event !== "string") return ok("Ignorado.");
  const tipo = evento.event;
  const novaSituacao = FATURA_DO_EVENTO[tipo];
  if (!novaSituacao && tipo !== "SUBSCRIPTION_DELETED") return ok("Ignorado.");
  const assinaturaId = novaSituacao ? evento.payment?.subscription : evento.subscription?.id;
  if (!assinaturaId) return ok("Ignorado.");

  const avisoDeVencida = await ctx.db.transaction(async (tx) => {
    const [org] = await tx
      .select()
      .from(organizacoes)
      .where(eq(organizacoes.asaasAssinaturaId, assinaturaId))
      .for("update");
    if (!org) return null;
    const gravado = await tx
      .insert(eventosDoAsaas)
      .values({ id: evento.id as string, tipo, recebidoEm: ctx.agora() })
      .onConflictDoNothing()
      .returning({ id: eventosDoAsaas.id });
    if (gravado.length === 0) return null;

    if (!novaSituacao) {
      // assinatura removida no Asaas: sem ela não há cobrança, então o acesso é suspenso
      const comAcesso = org.situacao === "ativa" || org.situacao === "inadimplente";
      await tx
        .update(organizacoes)
        .set({ asaasAssinaturaId: null, ...(comAcesso && { situacao: "suspensa", suspensaEm: ctx.agora() }) })
        .where(eq(organizacoes.id, org.id));
      return null;
    }

    const pagamento = evento.payment!;
    if (!pagamento.id || !pagamento.dueDate || typeof pagamento.value !== "number") return null;
    const [atual] = await tx.select().from(faturas).where(eq(faturas.asaasId, pagamento.id));
    const situacao =
      atual && ORDEM.indexOf(atual.situacao as SituacaoDaFatura) > ORDEM.indexOf(novaSituacao)
        ? (atual.situacao as SituacaoDaFatura)
        : novaSituacao;
    const valores = {
      organizacaoId: org.id,
      valorEmCentavos: Math.round(pagamento.value * 100),
      vencimento: pagamento.dueDate,
      situacao,
      url: pagamento.invoiceUrl ?? atual?.url ?? null,
    };
    await tx
      .insert(faturas)
      .values({ asaasId: pagamento.id, ...valores })
      .onConflictDoUpdate({ target: faturas.asaasId, set: valores });
    if (situacao === atual?.situacao) return null;

    if (situacao === "paga") {
      const vencidas = await tx
        .select({ id: faturas.asaasId })
        .from(faturas)
        .where(and(eq(faturas.organizacaoId, org.id), eq(faturas.situacao, "vencida")));
      if (vencidas.length === 0)
        await tx
          .update(organizacoes)
          .set({ situacao: "ativa", vencidaDesde: null, suspensaEm: null, avisoDeExclusaoEm: null, acessoAte: null })
          .where(eq(organizacoes.id, org.id));
      return null;
    }
    if (situacao === "estornada") {
      if (org.situacao === "ativa" || org.situacao === "inadimplente")
        await tx
          .update(organizacoes)
          .set({ situacao: "suspensa", suspensaEm: ctx.agora() })
          .where(eq(organizacoes.id, org.id));
      return null;
    }
    if (situacao === "vencida" && (org.situacao === "ativa" || org.situacao === "inadimplente")) {
      await tx
        .update(organizacoes)
        .set({ situacao: "inadimplente", vencidaDesde: org.vencidaDesde ?? ctx.agora() })
        .where(eq(organizacoes.id, org.id));
      return { organizacaoId: org.id, nome: org.nome, url: valores.url };
    }
    return null;
  });

  // e-mail depois do commit: uma falha de envio não desfaz o evento
  if (avisoDeVencida)
    await avisarAdministradores(
      ctx,
      avisoDeVencida.organizacaoId,
      "Fatura do Intervo vencida",
      `A fatura da Assinatura de ${avisoDeVencida.nome} venceu. O acesso continua normal por ${DIAS_DE_TOLERANCIA} dias; depois disso a conta fica suspensa até o pagamento.\n\n${avisoDeVencida.url ?? `${ctx.urlBase}/assinatura`}`,
    );
  return ok("Recebido.");
}

/** Job: suspende as Organizações com fatura vencida há mais de 7 dias, e avisa os Administradores. */
export async function suspenderInadimplentes(ctx: Contexto) {
  const suspensas = await ctx.db
    .update(organizacoes)
    .set({ situacao: "suspensa", suspensaEm: ctx.agora() })
    .where(
      and(
        eq(organizacoes.situacao, "inadimplente"),
        lte(organizacoes.vencidaDesde, new Date(ctx.agora().getTime() - DIAS_DE_TOLERANCIA * UM_DIA_MS)),
      ),
    )
    .returning({ id: organizacoes.id, nome: organizacoes.nome });
  for (const org of suspensas)
    await avisarAdministradores(
      ctx,
      org.id,
      "Conta do Intervo suspensa",
      `A fatura de ${org.nome} está vencida há mais de ${DIAS_DE_TOLERANCIA} dias e a conta foi suspensa. Os dados continuam guardados: pague a fatura para voltar a usar o Intervo.\n\n${ctx.urlBase}/assinatura`,
    );
  return suspensas.length;
}
