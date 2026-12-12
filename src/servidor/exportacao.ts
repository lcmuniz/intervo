import "server-only";
import type { Usuario } from "@/casos-de-uso/acesso";
import { AcessoNegado, type Contexto } from "@/casos-de-uso/contexto";
import { contexto } from "./contexto";
import { gerarCsv, respostaCsv } from "./csv";
import { usuarioAtual } from "./sessao";

type Tabela = { cabecalho: string[]; linhas: Parameters<typeof gerarCsv>[1] };

/**
 * Download em CSV montado pelos casos de uso, com a autorização deles. Sem sessão ou sem acesso,
 * responde 404, como um endereço que não existe. O nome do arquivo ganha a data do dia.
 */
export async function exportarCsv(prefixo: string, montar: (ctx: Contexto, usuario: Usuario) => Promise<Tabela>) {
  const naoEncontrado = () => new Response("Não encontrado.", { status: 404 });
  const usuario = await usuarioAtual();
  if (!usuario) return naoEncontrado();
  const ctx = contexto();
  let tabela: Tabela;
  try {
    tabela = await montar(ctx, usuario);
  } catch (erro) {
    if (erro instanceof AcessoNegado) return naoEncontrado();
    throw erro;
  }
  return respostaCsv(`${prefixo}-${ctx.agora().toISOString().slice(0, 10)}.csv`, gerarCsv(tabela.cabecalho, tabela.linhas));
}
