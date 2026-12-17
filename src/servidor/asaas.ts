import "server-only";
import type { CobrancaAsaas } from "@/casos-de-uso/contexto";

type Resposta = Record<string, unknown> & { data?: { invoiceUrl?: string }[] };

/** Cliente da API v3 do Asaas; sem ASAAS_API_KEY a cobrança fica desligada. */
export function cobrancaAsaasDaConfiguracao(): CobrancaAsaas | undefined {
  const chave = process.env.ASAAS_API_KEY;
  if (!chave) return undefined;
  const base = (process.env.ASAAS_URL ?? "https://api-sandbox.asaas.com/v3").replace(/\/$/, "");

  async function chamar(metodo: string, caminho: string, corpo?: object, aceitar404 = false): Promise<Resposta> {
    const resposta = await fetch(`${base}${caminho}`, {
      method: metodo,
      headers: { access_token: chave!, "content-type": "application/json", "user-agent": "Intervo" },
      body: corpo ? JSON.stringify(corpo) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
    if (aceitar404 && resposta.status === 404) return {};
    const json = (await resposta.json().catch(() => ({}))) as Resposta & { errors?: { code?: string }[] };
    // a mensagem leva só o status e o código do erro: nunca a chave nem o corpo
    if (!resposta.ok) throw new Error(`Asaas ${metodo} ${caminho.split("/")[1]}: HTTP ${resposta.status} ${json.errors?.[0]?.code ?? ""}`);
    return json;
  }

  return {
    async criarCliente({ nome, email, cpfCnpj, referencia }) {
      const r = await chamar("POST", "/customers", { name: nome, email, cpfCnpj, externalReference: referencia });
      return r.id as string;
    },
    async criarAssinatura({ cliente, valorEmCentavos, vencimento, descricao, referencia }) {
      const r = await chamar("POST", "/subscriptions", {
        customer: cliente,
        // quem paga escolhe Pix, boleto ou cartão na página da fatura
        billingType: "UNDEFINED",
        value: valorEmCentavos / 100,
        nextDueDate: vencimento,
        cycle: "MONTHLY",
        description: descricao,
        externalReference: referencia,
      });
      return r.id as string;
    },
    async linkDaPrimeiraFatura(assinaturaId) {
      const r = await chamar("GET", `/subscriptions/${encodeURIComponent(assinaturaId)}/payments`);
      return r.data?.[0]?.invoiceUrl ?? null;
    },
    async alterarAssinatura(assinaturaId, { valorEmCentavos, descricao }) {
      await chamar("PUT", `/subscriptions/${encodeURIComponent(assinaturaId)}`, {
        value: valorEmCentavos / 100,
        description: descricao,
        updatePendingPayments: false,
      });
    },
    async removerAssinatura(assinaturaId) {
      await chamar("DELETE", `/subscriptions/${encodeURIComponent(assinaturaId)}`, undefined, true);
    },
  };
}
