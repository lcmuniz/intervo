import { randomBytes } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import { organizacoes, tokensDeApi, usuarios } from "@/db/esquema";
import type { Usuario } from "./acesso";
import { type Contexto, ErroDeNegocio, ehId, NaoEncontrado } from "./contexto";
import { hashDoToken } from "./segredos";
import { exigirForaDaDemo } from "./demo";

export const PREFIXO_DO_TOKEN = "intervo_";
const TAMANHO_MAXIMO_DO_NOME = 80;

/** Cria um token pessoal. O valor volta só aqui: o banco guarda o hash. */
export async function criarTokenDeApi(ctx: Contexto, ator: Usuario, dados: { nome: string; escrita: boolean }) {
  exigirForaDaDemo(ctx);
  const nome = dados.nome.replace(/\s+/g, " ").trim();
  if (!nome) throw new ErroDeNegocio("Dê um nome ao token, como o sistema que vai usá-lo.");
  if (nome.length > TAMANHO_MAXIMO_DO_NOME) {
    throw new ErroDeNegocio(`O nome pode ter no máximo ${TAMANHO_MAXIMO_DO_NOME} caracteres.`);
  }
  const token = `${PREFIXO_DO_TOKEN}${randomBytes(32).toString("base64url")}`;
  await ctx.db.insert(tokensDeApi).values({
    usuarioId: ator.id,
    nome,
    tokenHash: hashDoToken(token),
    escrita: dados.escrita,
    criadoEm: ctx.agora(),
  });
  return { token };
}

/** Os tokens do próprio ator, sem o segredo. */
export async function listarTokensDeApi(ctx: Contexto, ator: Usuario) {
  return ctx.db
    .select({
      id: tokensDeApi.id,
      nome: tokensDeApi.nome,
      escrita: tokensDeApi.escrita,
      criadoEm: tokensDeApi.criadoEm,
      ultimoUsoEm: tokensDeApi.ultimoUsoEm,
    })
    .from(tokensDeApi)
    .where(eq(tokensDeApi.usuarioId, ator.id))
    .orderBy(asc(tokensDeApi.criadoEm));
}

/** Apaga o token: a próxima requisição com ele já é recusada. Só o dono revoga. */
export async function revogarTokenDeApi(ctx: Contexto, ator: Usuario, tokenId: string) {
  const apagados = ehId(tokenId)
    ? await ctx.db
        .delete(tokensDeApi)
        .where(and(eq(tokensDeApi.id, tokenId), eq(tokensDeApi.usuarioId, ator.id)))
        .returning({ id: tokensDeApi.id })
    : [];
  if (!apagados.length) throw new NaoEncontrado("Token");
}

/** Quem o token representa, ou null se ele não existe, foi revogado ou a pessoa foi desativada. */
export async function usuarioDoTokenDeApi(ctx: Contexto, token: string) {
  if (!token.startsWith(PREFIXO_DO_TOKEN)) return null;
  const [linha] = await ctx.db
    .select({
      tokenId: tokensDeApi.id,
      escrita: tokensDeApi.escrita,
      id: usuarios.id,
      organizacaoId: usuarios.organizacaoId,
      email: usuarios.email,
      username: usuarios.username,
      nome: usuarios.nome,
      papel: usuarios.papel,
      ativo: usuarios.ativo,
      situacao: organizacoes.situacao,
    })
    .from(tokensDeApi)
    .innerJoin(usuarios, eq(usuarios.id, tokensDeApi.usuarioId))
    .innerJoin(organizacoes, eq(organizacoes.id, usuarios.organizacaoId))
    .where(eq(tokensDeApi.tokenHash, hashDoToken(token)));
  // Organização suspensa: a API fecha para todos; o Administrador resolve pela tela da Assinatura
  if (!linha?.ativo || linha.situacao === "suspensa") return null;
  await ctx.db.update(tokensDeApi).set({ ultimoUsoEm: ctx.agora() }).where(eq(tokensDeApi.id, linha.tokenId));
  const usuario: Usuario = { id: linha.id, organizacaoId: linha.organizacaoId, email: linha.email, username: linha.username, nome: linha.nome, papel: linha.papel };
  return { tokenId: linha.tokenId, escrita: linha.escrita, usuario };
}
