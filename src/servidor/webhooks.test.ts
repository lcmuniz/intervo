import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, test } from "vitest";
import { criarClienteDeWebhook } from "./webhooks";

let servidor: Server;
let porta: number;
const recebidos: { cabecalho?: string; corpo: string }[] = [];

beforeAll(async () => {
  servidor = createServer((pedido, resposta) => {
    let corpo = "";
    pedido.on("data", (parte) => (corpo += parte));
    pedido.on("end", () => {
      recebidos.push({ cabecalho: pedido.headers["x-intervo-evento"] as string, corpo });
      if (pedido.url === "/redireciona") {
        resposta.writeHead(302, { Location: "http://169.254.169.254/" }).end();
      } else {
        resposta.writeHead(201).end("x".repeat(2000));
      }
    });
  });
  await new Promise<void>((pronto) => servidor.listen(0, "127.0.0.1", pronto));
  porta = (servidor.address() as AddressInfo).port;
});
afterAll(() => new Promise((fim) => servidor.close(fim)));

const envio = { headers: { "X-Intervo-Evento": "chamado_aberto" }, body: '{"ok":true}' };

test("envia o POST e devolve o código e até 500 caracteres da resposta", async () => {
  const cliente = criarClienteDeWebhook(true);
  expect(await cliente.enviar(`http://localhost:${porta}/x`, envio)).toEqual({ status: 201, corpo: "x".repeat(500) });
  expect(recebidos.at(-1)).toEqual({ cabecalho: "chamado_aberto", corpo: '{"ok":true}' });
});

test("não segue redirecionamento", async () => {
  const cliente = criarClienteDeWebhook(true);
  expect((await cliente.enviar(`http://localhost:${porta}/redireciona`, envio)).status).toBe(302);
});

test("um nome que resolve para a rede interna é recusado na conexão", async () => {
  const cliente = criarClienteDeWebhook(false);
  const antes = recebidos.length;
  await expect(cliente.enviar(`http://localhost:${porta}/x`, envio)).rejects.toThrow("A URL aponta para a rede interna.");
  expect(recebidos.length).toBe(antes);
});
