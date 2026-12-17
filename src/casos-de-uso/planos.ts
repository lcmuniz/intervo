import { and, count, eq, ne } from "drizzle-orm";
import { organizacoes, type plano, usuarios } from "@/db/esquema";
import { type Contexto, ErroDeNegocio } from "./contexto";

export type IdDoPlano = (typeof plano.enumValues)[number];

/** Faixas mensais, da menor para a maior. Preço nulo: o Plano não pode ser assinado. Os mesmos valores estão no site. */
export const PLANOS: { id: IdDoPlano; nome: string; usuarios: number; precoEmCentavos: number | null }[] = [
  { id: "ate-5", nome: "Até 5 usuários", usuarios: 5, precoEmCentavos: 4900 },
  { id: "ate-20", nome: "Até 20 usuários", usuarios: 20, precoEmCentavos: 14900 },
  { id: "ate-50", nome: "Até 50 usuários", usuarios: 50, precoEmCentavos: 29900 },
];

const MAIOR = PLANOS[PLANOS.length - 1];

/** Quantas contas a Organização comporta: sem limite na instalação dedicada; o maior Plano no Teste grátis ou sem Plano. */
export function limiteDeUsuarios(org: { situacao: string; plano: IdDoPlano | null }) {
  if (org.situacao === "dedicada") return Infinity;
  if (org.situacao === "teste" || !org.plano) return MAIOR.usuarios;
  return PLANOS.find((p) => p.id === org.plano)!.usuarios;
}

/** Contas que contam no Plano: ativas (convite pendente incluído) e com papel diferente de externo. */
export async function contarUsuarios(ctx: Pick<Contexto, "db">, organizacaoId: string) {
  const [{ total }] = await ctx.db
    .select({ total: count() })
    .from(usuarios)
    .where(and(eq(usuarios.organizacaoId, organizacaoId), eq(usuarios.ativo, true), ne(usuarios.papel, "externo")));
  return total;
}

/**
 * Recusa uma conta a mais quando a Organização já está no limite, indicando o Plano que comporta.
 * shortcut: dois convites simultâneos podem passar do limite por um; travar a Organização se isso importar.
 */
export async function exigirVagaNoPlano(ctx: Pick<Contexto, "db">, organizacaoId: string) {
  const [org] = await ctx.db
    .select({ situacao: organizacoes.situacao, plano: organizacoes.plano })
    .from(organizacoes)
    .where(eq(organizacoes.id, organizacaoId));
  const limite = limiteDeUsuarios(org);
  const total = await contarUsuarios(ctx, organizacaoId);
  if (total < limite) return;
  const comporta = PLANOS.find((p) => p.usuarios > total);
  throw new ErroDeNegocio(
    comporta
      ? `Sua organização chegou ao limite de ${limite} usuários. Para ter mais, mude para o Plano ${comporta.nome}.`
      : `Sua organização chegou ao limite de ${limite} usuários, o do maior Plano.`,
  );
}
