import {
  createHash,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { and, eq, gt, lte } from "drizzle-orm";
import { type Papel, sessoes, usuarios } from "@/db/esquema";
import type { Contexto } from "./contexto";

const scryptAsync = promisify(scrypt);
const DURACAO_DA_SESSAO_MS = 7 * 24 * 60 * 60 * 1000;

export type Usuario = {
  id: string;
  email: string;
  nome: string;
  papel: Papel;
};

/** E-mail desconhecido e senha errada dão o mesmo erro, para não revelar quem tem conta. */
export class CredenciaisInvalidas extends Error {
  constructor() {
    super("E-mail ou senha incorretos.");
  }
}

async function gerarHashDaSenha(senha: string) {
  const sal = randomBytes(16);
  const hash = (await scryptAsync(senha, sal, 64)) as Buffer;
  return `${sal.toString("hex")}:${hash.toString("hex")}`;
}

async function senhaConfere(senha: string, guardado: string) {
  const [sal, hash] = guardado.split(":").map((p) => Buffer.from(p, "hex"));
  const calculado = (await scryptAsync(senha, sal, 64)) as Buffer;
  return timingSafeEqual(calculado, hash);
}

// Hash de uma senha que ninguém tem: gasta o mesmo tempo quando o e-mail não existe.
const hashDeMentira = gerarHashDaSenha(randomBytes(32).toString("hex"));

const hashDoToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

const normalizarEmail = (email: string) => email.trim().toLowerCase();

/** Cria o Administrador inicial se o e-mail ainda não existir. Não altera um existente. */
export async function garantirAdministradorInicial(
  ctx: Contexto,
  dados: { email: string; nome: string; senha: string },
) {
  await ctx.db
    .insert(usuarios)
    .values({
      email: normalizarEmail(dados.email),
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
  const [usuario] = await ctx.db
    .select()
    .from(usuarios)
    .where(eq(usuarios.email, normalizarEmail(dados.email)));

  const confere = await senhaConfere(
    dados.senha,
    usuario?.senhaHash ?? (await hashDeMentira),
  );
  if (!usuario || !confere) throw new CredenciaisInvalidas();

  // aproveita o login para limpar as sessões vencidas deste usuário
  await ctx.db
    .delete(sessoes)
    .where(
      and(eq(sessoes.usuarioId, usuario.id), lte(sessoes.expiraEm, ctx.agora())),
    );

  const token = randomBytes(32).toString("base64url");
  const expiraEm = new Date(ctx.agora().getTime() + DURACAO_DA_SESSAO_MS);
  await ctx.db
    .insert(sessoes)
    .values({ tokenHash: hashDoToken(token), usuarioId: usuario.id, expiraEm });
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
      nome: usuarios.nome,
      papel: usuarios.papel,
    })
    .from(sessoes)
    .innerJoin(usuarios, eq(usuarios.id, sessoes.usuarioId))
    .where(
      and(
        eq(sessoes.tokenHash, hashDoToken(token)),
        gt(sessoes.expiraEm, ctx.agora()),
      ),
    );
  return usuario ?? null;
}

export async function sair(ctx: Contexto, token: string) {
  await ctx.db.delete(sessoes).where(eq(sessoes.tokenHash, hashDoToken(token)));
}
