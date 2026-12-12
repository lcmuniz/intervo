import { lookup, type LookupAddress } from "node:dns";
import { promises as dns } from "node:dns";
import { request as requestHttp } from "node:http";
import { request as requestHttps } from "node:https";
import type { LookupFunction } from "node:net";
import type { ClienteDeWebhook } from "@/casos-de-uso/contexto";
import { ehEnderecoInterno } from "@/casos-de-uso/webhooks-de-saida";

const TEMPO_LIMITE_MS = 10_000;
const TAMANHO_DA_RESPOSTA = 500;

/**
 * Resolve o nome e recusa a rede interna na mesma consulta que a conexão usa: o IP conferido
 * é o IP conectado, e um DNS que mude de resposta entre a checagem e o envio não escapa.
 */
const lookupSeguro: LookupFunction = (nome, opcoes, callback) => {
  lookup(nome, { ...opcoes, all: true }, (erro, enderecos: LookupAddress[]) => {
    if (erro) return callback(erro, "", 0);
    if (enderecos.length === 0 || enderecos.some((endereco) => ehEnderecoInterno(endereco.address))) {
      return callback(new Error("A URL aponta para a rede interna."), "", 0);
    }
    if (opcoes.all) return (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, enderecos);
    callback(null, enderecos[0].address, enderecos[0].family);
  });
};

export function criarClienteDeWebhook(permitirRedeLocal: boolean): ClienteDeWebhook {
  return {
    enviar(url, { headers, body }) {
      const alvo = new URL(url);
      const request = alvo.protocol === "https:" ? requestHttps : requestHttp;
      return new Promise((resolve, reject) => {
        const pedido = request(
          alvo,
          {
            method: "POST",
            headers: { ...headers, "Content-Length": Buffer.byteLength(body) },
            // redirecionamentos não são seguidos: um 3xx volta como falha
            lookup: permitirRedeLocal ? undefined : lookupSeguro,
            // sem reaproveitar conexão: toda entrega passa pelo lookup
            agent: false,
            signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
          },
          (resposta) => {
            let corpo = "";
            resposta.setEncoding("utf8");
            resposta.on("data", (parte: string) => {
              if (corpo.length < TAMANHO_DA_RESPOSTA) corpo += parte;
            });
            resposta.on("end", () => resolve({ status: resposta.statusCode ?? 0, corpo: corpo.slice(0, TAMANHO_DA_RESPOSTA) }));
            resposta.on("error", reject);
          },
        );
        pedido.on("error", reject);
        pedido.end(body);
      });
    },
    async resolver(nome) {
      return (await dns.lookup(nome, { all: true })).map((endereco) => endereco.address);
    },
    permitirRedeLocal,
  };
}

export const clienteDeWebhook = criarClienteDeWebhook(process.env.WEBHOOKS_PERMITIR_REDE_LOCAL === "1");
