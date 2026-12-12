import { obterAnexoDoAcompanhamento } from "@/casos-de-uso/chamado-externo";
import { NaoEncontrado } from "@/casos-de-uso/contexto";
import { contexto } from "@/servidor/contexto";
import { respostaDeAnexo } from "@/servidor/resposta-de-anexo";

/** Anexo visto pelo link de acompanhamento: o código do link é a credencial. */
export async function GET(
  _requisicao: Request,
  { params }: { params: Promise<{ codigo: string; anexoId: string }> },
) {
  const { codigo, anexoId } = await params;
  try {
    return respostaDeAnexo(await obterAnexoDoAcompanhamento(contexto(), codigo, anexoId));
  } catch (erro) {
    if (erro instanceof NaoEncontrado) return new Response("Não encontrado.", { status: 404 });
    throw erro;
  }
}
