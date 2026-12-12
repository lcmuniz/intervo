import "server-only";
import { lookup } from "node:dns/promises";
import type { ClienteDeWebhook } from "@/casos-de-uso/contexto";

export const clienteDeWebhook: ClienteDeWebhook = {
  async enviar(url, { headers, body }) {
    const resposta = await fetch(url, {
      method: "POST",
      headers,
      body,
      // um redirecionamento poderia levar à rede interna; conta como falha
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
    });
    return { status: resposta.status, corpo: (await resposta.text()).slice(0, 500) };
  },
  async resolver(nome) {
    return (await lookup(nome, { all: true })).map((endereco) => endereco.address);
  },
  permitirRedeLocal: process.env.WEBHOOKS_PERMITIR_REDE_LOCAL === "1",
};
