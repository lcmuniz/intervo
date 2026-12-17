import { createHash, timingSafeEqual } from "node:crypto";
import { receberEventoDoAsaas } from "@/casos-de-uso/assinatura";
import { contexto } from "@/servidor/contexto";

const TAMANHO_MAXIMO = 256 * 1024;

const resposta = (mensagem: string, status: number) =>
  new Response(mensagem, { status, headers: { "content-type": "text/plain; charset=utf-8" } });

// compara os hashes: tempo constante mesmo com tamanhos diferentes
const hash = (valor: string) => createHash("sha256").update(valor).digest();
function tokenConfere(recebido: string | null) {
  const esperado = process.env.ASAAS_WEBHOOK_TOKEN;
  if (!esperado || !recebido) return false;
  return timingSafeEqual(hash(recebido), hash(esperado));
}

/** Webhook do Asaas, autenticado pelo token configurado no painel do Asaas (cabeçalho asaas-access-token). */
export async function POST(requisicao: Request) {
  if (!tokenConfere(requisicao.headers.get("asaas-access-token"))) return resposta("Token inválido.", 401);
  const corpo = await requisicao.text();
  if (corpo.length > TAMANHO_MAXIMO) return resposta("Corpo grande demais.", 413);
  let evento;
  try {
    evento = JSON.parse(corpo);
  } catch {
    return resposta("Ignorado.", 200);
  }
  // erro inesperado vira 500, e o Asaas tenta de novo
  const { status, mensagem } = await receberEventoDoAsaas(contexto(), evento);
  return resposta(mensagem, status);
}
