import { obterAnexo } from "@/casos-de-uso/anexos";
import { AcessoNegado } from "@/casos-de-uso/contexto";
import { contexto } from "@/servidor/contexto";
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

  return new Response(Buffer.from(anexo.dados), {
    headers: {
      "Content-Type": anexo.tipo,
      "Content-Length": String(anexo.tamanho),
      // imagens aparecem na página; todo o resto é baixado, nunca aberto no navegador
      "Content-Disposition": `${anexo.ehImagem ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(anexo.nome)}`,
      // o arquivo veio de um usuário: o navegador não deve adivinhar o tipo nem executar nada dele
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store",
    },
  });
}
