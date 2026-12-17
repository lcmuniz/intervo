import { randomBytes } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import { organizacoes } from "@/db/esquema";
import type { Conexao } from "@/db";
import { type Contexto, ErroDeNegocio } from "./contexto";

const NOME_PADRAO = "Minha organização";
const SLUG_PADRAO = "minha-organizacao";

/** Slug para URLs públicas: minúsculas, sem acentos, palavras separadas por hífen. */
export const slugDoNome = (nome: string) =>
  nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "organizacao";

/** Cria uma Organização com slug derivado do nome; slug já usado ganha um sufixo aleatório. */
export async function criarOrganizacao(
  ctx: { db: Conexao },
  dados: Pick<typeof organizacoes.$inferInsert, "nome" | "situacao" | "testeAte" | "termosAceitosEm" | "versaoDosTermos">,
) {
  const base = slugDoNome(dados.nome);
  for (const slug of [base, `${base}-${randomBytes(3).toString("hex")}`]) {
    const [criada] = await ctx.db
      .insert(organizacoes)
      .values({ ...dados, slug })
      .onConflictDoNothing({ target: organizacoes.slug })
      .returning();
    if (criada) return criada;
  }
  throw new Error(`Não foi possível criar a Organização ${dados.nome}.`);
}

/**
 * A primeira Organização da instalação: numa instalação dedicada, a única. A migração já a cria;
 * um banco sem nenhuma (como o dos testes, esvaziado) ganha uma aqui.
 */
export async function organizacaoInicial(ctx: Pick<Contexto, "db">) {
  const [primeira] = await ctx.db.select().from(organizacoes).orderBy(asc(organizacoes.criadaEm)).limit(1);
  return primeira ?? criarOrganizacao(ctx, { nome: NOME_PADRAO, situacao: "dedicada" });
}

/**
 * Dá à Organização criada pela migração o nome de `ORGANIZACAO_NOME`. Só vale enquanto ela tem o
 * slug padrão: depois de nomeada, o slug está nas URLs públicas e não muda mais por aqui.
 */
export async function nomearOrganizacaoInicial(ctx: Pick<Contexto, "db">, nome: string) {
  const slug = slugDoNome(nome);
  await ctx.db.update(organizacoes).set({ nome, slug }).where(eq(organizacoes.slug, SLUG_PADRAO));
}

/** O Keycloak é configurado por variável de ambiente, para a instalação inteira: só serve a uma Organização. */
export async function exigirOrganizacaoUnicaParaOKeycloak(ctx: Pick<Contexto, "db">) {
  const achadas = await ctx.db.select({ id: organizacoes.id }).from(organizacoes).limit(2);
  if (achadas.length > 1) {
    throw new Error("O Keycloak só vale para instalação com uma Organização: tire KEYCLOAK_URL ou separe as Organizações.");
  }
}

/** Organização do cadastro público: convida outras pessoas só depois de confirmar o e-mail de quem a criou. */
export async function exigirEmailConfirmado(ctx: Pick<Contexto, "db">, organizacaoId: string) {
  const [org] = await ctx.db
    .select({ situacao: organizacoes.situacao, emailConfirmadoEm: organizacoes.emailConfirmadoEm })
    .from(organizacoes)
    .where(eq(organizacoes.id, organizacaoId));
  if (org?.situacao === "teste" && !org.emailConfirmadoEm) {
    throw new ErroDeNegocio("Confirme o seu e-mail pelo link que enviamos antes de convidar outras pessoas.");
  }
}
