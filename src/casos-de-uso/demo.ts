import { and, asc, eq } from "drizzle-orm";
import { usuarios } from "@/db/esquema";
import { criarSessao } from "./acesso";
import { type Contexto, ErroDeNegocio, NaoEncontrado } from "./contexto";

/** Os papéis que a demonstração oferece no login, na ordem dos botões. */
export const PAPEIS_DA_DEMO = ["administrador", "gerente", "desenvolvedor", "negocio"] as const;
export type PapelDaDemo = (typeof PAPEIS_DA_DEMO)[number];

/**
 * Na demonstração, qualquer visitante entra como qualquer pessoa de exemplo. O que mexe em
 * contas, credenciais ou fala com o mundo lá fora (e-mail, Webhooks, Git) fica desligado.
 */
export function exigirForaDaDemo(ctx: Contexto) {
  if (ctx.modoDemo) throw new ErroDeNegocio("Na demonstração isso fica desligado.");
}

/** A pessoa de exemplo de cada papel: a primeira ativa pelo nome. */
export async function pessoasDaDemo(ctx: Contexto) {
  if (!ctx.modoDemo) return [];
  const pessoas = await Promise.all(PAPEIS_DA_DEMO.map((papel) => pessoaDoPapel(ctx, papel)));
  return pessoas.filter((pessoa) => pessoa !== undefined);
}

/** Abre a sessão da pessoa de exemplo do papel, sem senha nem código. Só existe na demonstração. */
export async function entrarNaDemo(ctx: Contexto, papel: string) {
  if (!ctx.modoDemo) throw new NaoEncontrado("Demonstração", true);
  if (!(PAPEIS_DA_DEMO as readonly string[]).includes(papel)) throw new NaoEncontrado("Papel");
  const pessoa = await pessoaDoPapel(ctx, papel as PapelDaDemo);
  if (!pessoa) throw new NaoEncontrado("Pessoa de exemplo", true);
  return criarSessao(ctx, pessoa.id);
}

async function pessoaDoPapel(ctx: Contexto, papel: PapelDaDemo) {
  const [pessoa] = await ctx.db
    .select({ id: usuarios.id, nome: usuarios.nome, papel: usuarios.papel })
    .from(usuarios)
    .where(and(eq(usuarios.papel, papel), eq(usuarios.ativo, true)))
    .orderBy(asc(usuarios.nome))
    .limit(1);
  return pessoa;
}
