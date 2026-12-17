import { eq } from "drizzle-orm";
import { afterEach, expect, test } from "vitest";
import { eventosDoAsaas, faturas, organizacoes, usuarios } from "@/db/esquema";
import { atores, SENHA } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { entrar, OrganizacaoSuspensa, usuarioDaSessao } from "./acesso";
import {
  assinar,
  cancelarAssinatura,
  encerrarAssinaturasCanceladas,
  minhaAssinatura,
  receberEventoDoAsaas,
  suspenderInadimplentes,
  trocarPlano,
} from "./assinatura";
import { criarConta } from "./cadastro";
import { abrirChamadoExterno, listarProjetosParaChamadoExterno } from "./chamado-externo";
import { AcessoNegado, type CobrancaAsaas, ErroDeNegocio } from "./contexto";
import { PLANOS } from "./planos";
import { encerrarTestes } from "./teste-gratis";
import { criarTokenDeApi, usuarioDoTokenDeApi } from "./tokens-de-api";

const { ctx: base, enviados, avancarDias } = contextoDeTeste();
const chamadas: { metodo: string; dados: unknown }[] = [];
let assinaturas = 0;
let asaasFora = false;
const cobranca: CobrancaAsaas = {
  async criarCliente(dados) {
    chamadas.push({ metodo: "criarCliente", dados });
    return "cus_1";
  },
  async criarAssinatura(dados) {
    chamadas.push({ metodo: "criarAssinatura", dados });
    return `sub_${++assinaturas}`;
  },
  async linkDaPrimeiraFatura(id) {
    return `https://sandbox.asaas.com/i/${id}`;
  },
  async removerAssinatura(id) {
    if (asaasFora) throw new Error("Asaas fora do ar");
    chamadas.push({ metodo: "removerAssinatura", dados: id });
  },
  async alterarAssinatura(id, dados) {
    chamadas.push({ metodo: "alterarAssinatura", dados: { id, ...dados } });
  },
};
const ctx = { ...base, cadastroPublico: true, cobranca };

afterEach(() => {
  chamadas.length = 0;
  assinaturas = 0;
  asaasFora = false;
  PLANOS.forEach((p, i) => (p.precoEmCentavos = precos[i]));
});
const precos = PLANOS.map((p) => p.precoEmCentavos);

async function rita() {
  const sessao = await criarConta(ctx, {
    organizacao: "Câmara",
    nome: "Rita",
    email: "rita@camara.gov.br",
    senha: "senha-da-rita",
    aceitouOsTermos: true,
  });
  enviados.length = 0;
  return (await usuarioDaSessao(ctx, sessao!.token))!;
}

const org = async (id: string) => (await ctx.db.select().from(organizacoes).where(eq(organizacoes.id, id)))[0];

// payloads no formato da documentação do Asaas
const pagamento = (id: string, event: string, extra: object = {}) => ({
  id,
  event,
  dateCreated: "2026-01-20 10:00:00",
  payment: {
    object: "payment",
    id: "pay_1",
    customer: "cus_1",
    subscription: "sub_1",
    value: 49.0,
    dueDate: "2026-01-19",
    billingType: "UNDEFINED",
    invoiceUrl: "https://sandbox.asaas.com/i/pay_1",
    ...extra,
  },
});

test("recusa assinar sem preço, fora do Administrador e na instalação dedicada", async () => {
  const r = await rita();
  PLANOS[0].precoEmCentavos = null;
  await expect(assinar(ctx, r, { plano: "ate-5", cpfCnpj: "123.456.789-09" })).rejects.toThrow(
    "O preço deste Plano ainda não foi definido.",
  );
  PLANOS[0].precoEmCentavos = precos[0];
  await expect(assinar(ctx, { ...r, papel: "gerente" }, { plano: "ate-5", cpfCnpj: "12345678909" })).rejects.toThrow(
    AcessoNegado,
  );
  await expect(assinar(ctx, r, { plano: "ate-5", cpfCnpj: "123" })).rejects.toThrow("CPF ou CNPJ");
  const dedicada = await atores(ctx, enviados, { organizacao: "Alfa" }).administrador();
  await expect(assinar(ctx, dedicada, { plano: "ate-5", cpfCnpj: "12345678909" })).rejects.toThrow(
    "Esta instalação não é cobrada.",
  );
  await expect(assinar(base, r, { plano: "ate-5", cpfCnpj: "12345678909" })).rejects.toThrow(ErroDeNegocio);
  expect(chamadas).toEqual([]);
});

test("no Teste grátis, cria cliente e assinatura com a primeira fatura no fim do teste e devolve o link", async () => {
  const r = await rita();
  const link = await assinar(ctx, r, { plano: "ate-20", cpfCnpj: "123.456.789-09" });
  expect(link).toBe("https://sandbox.asaas.com/i/sub_1");
  expect(chamadas).toEqual([
    {
      metodo: "criarCliente",
      dados: { nome: "Câmara", email: "rita@camara.gov.br", cpfCnpj: "12345678909", referencia: r.organizacaoId },
    },
    {
      metodo: "criarAssinatura",
      dados: {
        cliente: "cus_1",
        valorEmCentavos: 14900,
        vencimento: "2026-01-19",
        descricao: "Intervo, Plano Até 20 usuários",
        referencia: r.organizacaoId,
      },
    },
  ]);
  expect(await org(r.organizacaoId)).toMatchObject({
    situacao: "teste",
    plano: "ate-20",
    asaasClienteId: "cus_1",
    asaasAssinaturaId: "sub_1",
  });

  // nova tentativa antes de pagar: remove a assinatura anterior e reaproveita o cliente
  chamadas.length = 0;
  await assinar(ctx, r, { plano: "ate-5", cpfCnpj: "12345678909" });
  expect(chamadas.map((c) => c.metodo)).toEqual(["removerAssinatura", "criarAssinatura"]);
  expect((await org(r.organizacaoId)).asaasAssinaturaId).toBe("sub_2");
});

test("pagamento confirmado ativa; evento repetido e fora de ordem não mudam nada", async () => {
  const r = await rita();
  await assinar(ctx, r, { plano: "ate-5", cpfCnpj: "12345678909" });

  await receberEventoDoAsaas(ctx, pagamento("evt_1", "PAYMENT_CREATED"));
  expect((await minhaAssinatura(ctx, r)).faturas).toMatchObject([
    { asaasId: "pay_1", situacao: "pendente", valorEmCentavos: 4900, vencimento: "2026-01-19" },
  ]);
  await receberEventoDoAsaas(ctx, pagamento("evt_2", "PAYMENT_CONFIRMED"));
  expect((await org(r.organizacaoId)).situacao).toBe("ativa");

  // vencida chegando depois de paga: a fatura continua paga, sem aviso
  await receberEventoDoAsaas(ctx, pagamento("evt_3", "PAYMENT_OVERDUE"));
  await receberEventoDoAsaas(ctx, pagamento("evt_2", "PAYMENT_CONFIRMED"));
  expect((await org(r.organizacaoId)).situacao).toBe("ativa");
  expect((await ctx.db.select().from(faturas))[0].situacao).toBe("paga");
  expect(await ctx.db.select().from(eventosDoAsaas)).toHaveLength(3);
  expect(enviados).toEqual([]);
});

test("fatura vencida: Inadimplente com e-mail, suspensa depois de 7 dias, ativa de novo ao pagar", async () => {
  const r = await rita();
  await assinar(ctx, r, { plano: "ate-5", cpfCnpj: "12345678909" });
  await receberEventoDoAsaas(ctx, pagamento("evt_1", "PAYMENT_RECEIVED"));

  const segunda = { id: "pay_2", dueDate: "2026-02-19" };
  await receberEventoDoAsaas(ctx, pagamento("evt_2", "PAYMENT_OVERDUE", segunda));
  expect((await org(r.organizacaoId)).situacao).toBe("inadimplente");
  expect(enviados).toMatchObject([{ para: "rita@camara.gov.br", assunto: "Fatura do Intervo vencida" }]);
  expect(enviados[0].texto).toContain("https://sandbox.asaas.com/i/pay_1");
  expect((await usuarioDaSessao(ctx, (await entrar(ctx, { email: "rita@camara.gov.br", senha: "senha-da-rita" })).token))?.suspensa).toBeFalsy();

  avancarDias(6);
  expect(await suspenderInadimplentes(ctx)).toBe(0);
  avancarDias(2);
  expect(await suspenderInadimplentes(ctx)).toBe(1);
  expect(await suspenderInadimplentes(ctx)).toBe(0);
  expect(enviados.at(-1)).toMatchObject({ assunto: "Conta do Intervo suspensa" });

  await receberEventoDoAsaas(ctx, pagamento("evt_3", "PAYMENT_CONFIRMED", segunda));
  expect(await org(r.organizacaoId)).toMatchObject({ situacao: "ativa", vencidaDesde: null });
});

test("Teste vencido sem assinatura fica suspenso; pagar reativa", async () => {
  const r = await rita();
  await assinar(ctx, r, { plano: "ate-5", cpfCnpj: "12345678909" });
  avancarDias(15);
  await encerrarTestes(ctx);
  expect((await org(r.organizacaoId)).situacao).toBe("suspensa");
  await receberEventoDoAsaas(ctx, pagamento("evt_1", "PAYMENT_CONFIRMED"));
  expect((await org(r.organizacaoId)).situacao).toBe("ativa");
});

test("estorno, chargeback e assinatura removida suspendem; evento de outra assinatura é ignorado sem gravar", async () => {
  const r = await rita();
  await assinar(ctx, r, { plano: "ate-5", cpfCnpj: "12345678909" });
  await receberEventoDoAsaas(ctx, pagamento("evt_1", "PAYMENT_CONFIRMED"));
  await receberEventoDoAsaas(ctx, pagamento("evt_2", "PAYMENT_REFUNDED"));
  expect((await org(r.organizacaoId)).situacao).toBe("suspensa");

  await receberEventoDoAsaas(ctx, pagamento("evt_3", "PAYMENT_CONFIRMED", { id: "pay_2" }));
  await receberEventoDoAsaas(ctx, pagamento("evt_4", "PAYMENT_CHARGEBACK_REQUESTED", { id: "pay_2" }));
  expect((await org(r.organizacaoId)).situacao).toBe("suspensa");

  await receberEventoDoAsaas(ctx, pagamento("evt_5", "PAYMENT_CONFIRMED", { id: "pay_3" }));
  await receberEventoDoAsaas(ctx, pagamento("evt_x", "PAYMENT_OVERDUE", { subscription: "sub_antiga" }));
  await receberEventoDoAsaas(ctx, { id: "evt_y", event: "SUBSCRIPTION_DELETED", subscription: { id: "sub_antiga" } });
  expect((await org(r.organizacaoId)).situacao).toBe("ativa");
  await receberEventoDoAsaas(ctx, { id: "evt_6", event: "SUBSCRIPTION_DELETED", subscription: { object: "subscription", id: "sub_1" } } as never);
  expect(await org(r.organizacaoId)).toMatchObject({ situacao: "suspensa", asaasAssinaturaId: null });
  expect((await ctx.db.select().from(eventosDoAsaas)).map((e) => e.id).sort()).toEqual(
    ["evt_1", "evt_2", "evt_3", "evt_4", "evt_5", "evt_6"],
  );
  expect(await receberEventoDoAsaas(ctx, { lixo: true } as never)).toEqual({ status: 200, mensagem: "Ignorado." });
});

test("Organização suspensa: só o Administrador tem sessão; login, token e formulário público recusados", async () => {
  const alfa = atores(ctx, enviados, { organizacao: "Alfa" });
  const ana = await alfa.administrador();
  const gil = await alfa.gerente();
  const projeto = await cenario(ctx, alfa.administrador).projetoCom("Portal");
  const { token: tokenDoGil } = await criarTokenDeApi(ctx, gil, { nome: "CI", escrita: false });
  const { token: sessaoDoGil } = await entrar(ctx, { email: gil.email, senha: SENHA });
  await ctx.db.update(organizacoes).set({ situacao: "suspensa" }).where(eq(organizacoes.id, ana.organizacaoId));

  await expect(entrar(ctx, { email: gil.email, senha: SENHA })).rejects.toThrow(OrganizacaoSuspensa);
  expect(await usuarioDaSessao(ctx, sessaoDoGil)).toBeNull();
  expect(await usuarioDoTokenDeApi(ctx, tokenDoGil)).toBeNull();
  const { token } = await entrar(ctx, { email: ana.email, senha: SENHA });
  expect((await usuarioDaSessao(ctx, token))?.suspensa).toBe(true);
  expect(await listarProjetosParaChamadoExterno(ctx, "alfa")).toEqual([]);
  await expect(
    abrirChamadoExterno(ctx, {
      projetoId: projeto.id,
      nome: "Paula",
      email: "paula@cliente.com",
      titulo: "Boleto",
      descricao: "Não abre.",
      tipo: "problema",
      urgencia: "media",
    }),
  ).rejects.toThrow(ErroDeNegocio);
});

test("troca de Plano vale na próxima fatura; para baixo, só se os usuários couberem", async () => {
  const r = await rita();
  await assinar(ctx, r, { plano: "ate-20", cpfCnpj: "12345678909" });
  await receberEventoDoAsaas(ctx, pagamento("evt_1", "PAYMENT_CONFIRMED"));
  chamadas.length = 0;

  await trocarPlano(ctx, r, "ate-50");
  expect(chamadas).toEqual([
    { metodo: "alterarAssinatura", dados: { id: "sub_1", valorEmCentavos: 29900, descricao: "Intervo, Plano Até 50 usuários" } },
  ]);
  expect((await org(r.organizacaoId)).plano).toBe("ate-50");
  await expect(trocarPlano(ctx, r, "ate-50")).rejects.toThrow("Este já é o seu Plano.");

  // 6 contas não cabem no Plano Até 5
  for (let i = 0; i < 5; i++)
    await ctx.db.insert(usuarios).values({
      organizacaoId: r.organizacaoId,
      email: `p${i}@camara.gov.br`,
      username: `p${i}.camara`,
      nome: `P${i}`,
      papel: "negocio",
    });
  await expect(trocarPlano(ctx, r, "ate-5")).rejects.toThrow("Sua organização tem 6 usuários");
  await expect(trocarPlano(ctx, { ...r, papel: "gerente" }, "ate-20")).rejects.toThrow(AcessoNegado);
});

test("cancelar: acesso até o fim do período pago, depois suspensa; dá para assinar de novo antes disso", async () => {
  const r = await rita();
  await assinar(ctx, r, { plano: "ate-5", cpfCnpj: "12345678909" });
  await receberEventoDoAsaas(ctx, pagamento("evt_1", "PAYMENT_CONFIRMED"));
  await receberEventoDoAsaas(ctx, pagamento("evt_2", "PAYMENT_CREATED", { id: "pay_2", dueDate: "2026-02-19" }));
  chamadas.length = 0;

  const ate = await cancelarAssinatura(ctx, r);
  expect(ate?.toISOString()).toBe("2026-02-19T03:00:00.000Z");
  expect(chamadas).toEqual([{ metodo: "removerAssinatura", dados: "sub_1" }]);
  expect(await org(r.organizacaoId)).toMatchObject({ situacao: "ativa", asaasAssinaturaId: null });
  expect((await minhaAssinatura(ctx, r)).faturas.map((f) => f.situacao)).toEqual(["cancelada", "paga"]);
  // o Asaas avisa da assinatura removida: já não é a atual, nada muda
  await receberEventoDoAsaas(ctx, { id: "evt_3", event: "SUBSCRIPTION_DELETED", subscription: { id: "sub_1" } });
  expect((await org(r.organizacaoId)).situacao).toBe("ativa");
  await expect(cancelarAssinatura(ctx, r)).rejects.toThrow("não tem uma Assinatura");

  // assinar de novo: a primeira fatura vence quando o acesso pago acabaria
  chamadas.length = 0;
  await assinar(ctx, r, { plano: "ate-5", cpfCnpj: "12345678909" });
  expect(chamadas.at(-1)).toMatchObject({ metodo: "criarAssinatura", dados: { vencimento: "2026-02-19" } });
  await cancelarAssinatura(ctx, r);

  avancarDias(44);
  expect(await encerrarAssinaturasCanceladas(ctx)).toBe(0);
  avancarDias(1);
  expect(await encerrarAssinaturasCanceladas(ctx)).toBe(1);
  expect((await org(r.organizacaoId)).situacao).toBe("suspensa");
});

test("cancelar sem período pago restante suspende na hora; falha no Asaas desfaz", async () => {
  const r = await rita();
  await assinar(ctx, r, { plano: "ate-5", cpfCnpj: "12345678909" });
  await receberEventoDoAsaas(ctx, pagamento("evt_1", "PAYMENT_CONFIRMED"));
  // a fatura paga venceu em 19/1: o período pago acabou em 19/2
  avancarDias(46);

  asaasFora = true;
  await expect(cancelarAssinatura(ctx, r)).rejects.toThrow("Asaas fora do ar");
  expect(await org(r.organizacaoId)).toMatchObject({ situacao: "ativa", asaasAssinaturaId: "sub_1" });

  asaasFora = false;
  expect(await cancelarAssinatura(ctx, r)).toBeNull();
  expect(await org(r.organizacaoId)).toMatchObject({ situacao: "suspensa", asaasAssinaturaId: null });
});
