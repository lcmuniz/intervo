import { obterAnexo } from "@/casos-de-uso/anexos";
import { AcessoNegado } from "@/casos-de-uso/contexto";
import { contexto } from "@/servidor/contexto";
import { respostaDeAnexo } from "@/servidor/resposta-de-anexo";
import { usuarioAtual } from "@/servidor/sessao";

const naoEncontrado = () => new Response("Não encontrado.", { status: 404 });

/** Entrega um anexo a quem pode ver o Chamado dele. Sem sessão, sem acesso e inexistente respondem igual. */
export async function GET(_requisicao: Request, { params }: { params: Promise<{ anexoId: string }> }) {
  const usuario = await usuarioAtual();
  if (!usuario) return naoEncontrado();

  let anexo;
  try {
    anexo = await obterAnexo(contexto(), usuario, (await params).anexoId);
  } catch (erro) {
    if (erro instanceof AcessoNegado) return naoEncontrado();
    throw erro;
  }

  return respostaDeAnexo(anexo);
}
