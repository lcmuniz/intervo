import type { Usuario } from "@/casos-de-uso/acesso";
import { type ArquivoRecebido, MAXIMO_DE_ARQUIVOS } from "@/casos-de-uso/anexos-armazenados";
import { AcessoNegado, type Contexto, ErroDeNegocio, NaoEncontrado } from "@/casos-de-uso/contexto";
import { limites, reservarTentativas } from "@/casos-de-uso/tentativas";
import { usuarioDoTokenDeApi } from "@/casos-de-uso/tokens-de-api";

const TAMANHO_MAXIMO_DO_CORPO = 1_000_000;

export const json = (corpo: unknown, status: number, cabecalhos: Record<string, string> = {}) =>
  Response.json(corpo, { status, headers: { "Cache-Control": "private, no-store", ...cabecalhos } });

function objetoJson(texto: string): Record<string, unknown> {
  try {
    const corpo: unknown = JSON.parse(texto);
    if (corpo && typeof corpo === "object" && !Array.isArray(corpo)) return corpo as Record<string, unknown>;
  } catch {}
  throw new ErroDeNegocio("O corpo precisa ser um objeto JSON.");
}

/** O corpo JSON da requisição, como objeto. Malformado ou grande demais é erro de negócio (422). */
export async function corpoJson(requisicao: Request): Promise<Record<string, unknown>> {
  const texto = await requisicao.text();
  if (texto.length > TAMANHO_MAXIMO_DO_CORPO) throw new ErroDeNegocio("Corpo grande demais.");
  return objetoJson(texto);
}

/**
 * O corpo das rotas que aceitam anexos: JSON, ou `multipart/form-data` com o mesmo JSON na
 * parte `dados` e os arquivos nas partes `anexos`. Tipo e tamanho de cada arquivo, o caso de uso confere.
 */
export async function corpoComAnexos(
  ctx: Contexto,
  requisicao: Request,
): Promise<{ corpo: Record<string, unknown>; anexos: ArquivoRecebido[] }> {
  if (!requisicao.headers.get("content-type")?.startsWith("multipart/form-data")) {
    return { corpo: await corpoJson(requisicao), anexos: [] };
  }
  // conferido antes de ler: o corpo inteiro vai para a memória
  const tamanho = Number(requisicao.headers.get("content-length"));
  const maximo = MAXIMO_DE_ARQUIVOS * ctx.limitesDeAnexo.tamanhoMaximoEmBytes + TAMANHO_MAXIMO_DO_CORPO;
  if (!tamanho || tamanho > maximo) throw new ErroDeNegocio("Corpo grande demais ou sem Content-Length.");
  let formulario: FormData;
  try {
    formulario = await requisicao.formData();
  } catch {
    throw new ErroDeNegocio("Corpo multipart malformado.");
  }
  const dados = formulario.get("dados");
  const arquivos = formulario.getAll("anexos").filter((valor): valor is File => valor instanceof File);
  return {
    corpo: objetoJson(typeof dados === "string" ? dados : "{}"),
    anexos: await Promise.all(
      arquivos.map(async (arquivo) => ({
        nome: arquivo.name,
        tipo: arquivo.type,
        dados: new Uint8Array(await arquivo.arrayBuffer()),
      })),
    ),
  };
}

export const textoDe = (valor: unknown) => (typeof valor === "string" ? valor : "");

/**
 * Atende uma rota de `/api/v1`: confere o token do cabeçalho Authorization (Bearer), o escopo
 * de escrita e o limite de requisições do token, e roda `executar` com o ator do token. Os casos
 * de uso decidem o acesso como fariam na tela. Sem acesso e inexistente dão o mesmo 404.
 */
export async function responderDaApi(
  ctx: Contexto,
  requisicao: Request,
  opcoes: { escrita?: boolean; criado?: boolean },
  executar: (ator: Usuario, escrita: boolean) => Promise<unknown>,
) {
  const token = requisicao.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1] ?? "";
  const dono = token ? await usuarioDoTokenDeApi(ctx, token) : null;
  if (!dono) return json({ erro: "Token ausente, inválido ou revogado." }, 401, { "WWW-Authenticate": "Bearer" });
  if (opcoes.escrita && !dono.escrita) return json({ erro: "Este token é só de leitura." }, 403);
  const reservado = await reservarTentativas(ctx, [{ chave: `api:token:${dono.tokenId}`, limite: limites(ctx).apiPorToken }]);
  if (!reservado) {
    return json({ erro: "Limite de requisições do token atingido. Tente de novo em instantes." }, 429, { "Retry-After": "60" });
  }
  try {
    const resultado = await executar(dono.usuario, dono.escrita);
    // um arquivo (o download de anexo) já vem como resposta pronta
    if (resultado instanceof Response) return resultado;
    return json(resultado, opcoes.criado ? 201 : 200);
  } catch (erro) {
    if (erro instanceof AcessoNegado || erro instanceof NaoEncontrado) return json({ erro: "Não encontrado." }, 404);
    if (erro instanceof ErroDeNegocio) return json({ erro: erro.message }, 422);
    throw erro;
  }
}
