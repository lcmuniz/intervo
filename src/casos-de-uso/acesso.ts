import { and, eq, gt, lte } from "drizzle-orm";
import { type Papel, sessoes, usuarios } from "@/db/esquema";
import { AcessoNegado, type Contexto, ErroDeNegocio } from "./contexto";
import {
  gerarHashDaSenha,
  gerarToken,
  hashDoToken,
  normalizarEmail,
  normalizarUsername,
  senhaConfere,
  usernameDoEmail,
} from "./segredos";

const DURACAO_DA_SESSAO_MS = 7 * 24 * 60 * 60 * 1000;

export type Usuario = {
  id: string;
  email: string;
  username: string;
  nome: string;
  papel: Papel;
};

/** E-mail/username desconhecido, senha errada e usuário desativado dão o mesmo erro, para não revelar quem tem conta. */
export class CredenciaisInvalidas extends ErroDeNegocio {
  constructor() {
    super("E-mail, username ou senha incorretos.");
  }
}

/** Cria o Administrador inicial se o e-mail ainda não existir. Não altera um existente. */
export async function garantirAdministradorInicial(
  ctx: Pick<Contexto, "db">,
  dados: { email: string; username?: string; nome: string; senha: string },
) {
  const email = normalizarEmail(dados.email);
  const username = normalizarUsername(dados.username?.trim() || usernameDoEmail(email));
  await ctx.db
    .insert(usuarios)
    .values({
      email,
      username,
      nome: dados.nome,
      senhaHash: await gerarHashDaSenha(dados.senha),
      papel: "administrador",
    })
    .onConflictDoNothing({ target: usuarios.email });
}

// shortcut: sem limite de tentativas de login; adicionar antes de expor o sistema à internet.
export async function entrar(
  ctx: Contexto,
  dados: { email: string; senha: string },
): Promise<{ token: string; expiraEm: Date }> {
  const identificador = normalizarEmail(dados.email);
  const [usuario] = await ctx.db
    .select()
    .from(usuarios)
    .where(
      identificador.includes("@")
        ? eq(usuarios.email, identificador)
        : eq(usuarios.username, identificador),
    );

  const confere = await senhaConfere(dados.senha, usuario?.senhaHash);
  if (!usuario?.ativo || !confere) throw new CredenciaisInvalidas();

  // aproveita o login para limpar as sessões vencidas deste usuário
  await ctx.db
    .delete(sessoes)
    .where(
      and(eq(sessoes.usuarioId, usuario.id), lte(sessoes.expiraEm, ctx.agora())),
    );

  const { token, tokenHash } = gerarToken();
  const expiraEm = new Date(ctx.agora().getTime() + DURACAO_DA_SESSAO_MS);
  await ctx.db.insert(sessoes).values({ tokenHash, usuarioId: usuario.id, expiraEm });
  return { token, expiraEm };
}

export async function usuarioDaSessao(
  ctx: Contexto,
  token: string,
): Promise<Usuario | null> {
  const [usuario] = await ctx.db
    .select({
      id: usuarios.id,
      email: usuarios.email,
      username: usuarios.username,
      nome: usuarios.nome,
      papel: usuarios.papel,
    })
    .from(sessoes)
    .innerJoin(usuarios, eq(usuarios.id, sessoes.usuarioId))
    .where(
      and(
        eq(sessoes.tokenHash, hashDoToken(token)),
        gt(sessoes.expiraEm, ctx.agora()),
        eq(usuarios.ativo, true),
      ),
    );
  return usuario ?? null;
}

export async function sair(ctx: Contexto, token: string) {
  await ctx.db.delete(sessoes).where(eq(sessoes.tokenHash, hashDoToken(token)));
}

/** O Time são Administradores, Gerentes e Desenvolvedores, em oposição aos Usuários de negócio (e aos Solicitantes externos). */
export const ehDoTime = (papel: Papel) => papel !== "negocio" && papel !== "externo";

/**
 * Quem conduz o trabalho do Time: faz a Triagem, reabre Chamados e ordena o Backlog.
 * O Administrador, em qualquer Projeto; o Gerente, nos Projetos a que está vinculado
 * (o vínculo é conferido pelo acesso ao Projeto, como para qualquer pessoa).
 */
export const ehGestor = (papel: Papel) => papel === "administrador" || papel === "gerente";

export function exigirGestor(ator: Usuario) {
  if (!ehGestor(ator.papel)) throw new AcessoNegado();
}

export function exigirAdministrador(ator: Usuario) {
  if (ator.papel !== "administrador") throw new AcessoNegado();
}
