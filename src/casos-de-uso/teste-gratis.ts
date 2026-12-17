import { and, eq, isNull, lte } from "drizzle-orm";
import { organizacoes, usuarios } from "@/db/esquema";
import type { Usuario } from "./acesso";
import type { Contexto } from "./contexto";

const UM_DIA_MS = 24 * 60 * 60 * 1000;
export const DIAS_DO_PRIMEIRO_AVISO = 3;

/** Dias que faltam do Teste grátis, para o aviso do Administrador. null fora do teste ou para os demais papéis. */
export async function diasRestantesDoTeste(ctx: Contexto, ator: Usuario): Promise<number | null> {
  if (ator.papel !== "administrador") return null;
  const [org] = await ctx.db
    .select({ situacao: organizacoes.situacao, testeAte: organizacoes.testeAte })
    .from(organizacoes)
    .where(eq(organizacoes.id, ator.organizacaoId));
  if (org?.situacao !== "teste" || !org.testeAte) return null;
  return Math.max(0, Math.ceil((org.testeAte.getTime() - ctx.agora().getTime()) / UM_DIA_MS));
}

export async function avisarAdministradores(ctx: Contexto, organizacaoId: string, assunto: string, texto: string) {
  const admins = await ctx.db
    .select({ nome: usuarios.nome, email: usuarios.email })
    .from(usuarios)
    .where(and(eq(usuarios.organizacaoId, organizacaoId), eq(usuarios.papel, "administrador"), eq(usuarios.ativo, true)));
  for (const admin of admins) {
    try {
      await ctx.correio.enviar({ para: admin.email, assunto, texto: `Olá, ${admin.nome}.\n\n${texto}` });
    } catch (erro) {
      console.error("Falha ao enviar aviso aos Administradores", erro);
    }
  }
}

/**
 * Job: avisa por e-mail 3 dias antes do fim do Teste grátis e, no fim, suspende a Organização e avisa
 * de novo. Cada aviso sai uma vez: a mudança no banco vem antes do envio, e só quem a fez envia.
 */
export async function encerrarTestes(ctx: Contexto) {
  const agora = ctx.agora();
  const vencidas = await ctx.db
    .update(organizacoes)
    .set({ situacao: "suspensa", suspensaEm: agora, avisoDoTeste: "fim" })
    .where(and(eq(organizacoes.situacao, "teste"), lte(organizacoes.testeAte, agora)))
    .returning({ id: organizacoes.id, nome: organizacoes.nome });
  for (const org of vencidas) {
    await avisarAdministradores(
      ctx,
      org.id,
      "Seu Teste grátis do Intervo terminou",
      `O Teste grátis de ${org.nome} terminou e a conta está suspensa. Os dados continuam guardados: assine um Plano para voltar a usar o Intervo.\n\n${ctx.urlBase}`,
    );
  }

  const perto = await ctx.db
    .update(organizacoes)
    .set({ avisoDoTeste: "3-dias" })
    .where(
      and(
        eq(organizacoes.situacao, "teste"),
        isNull(organizacoes.avisoDoTeste),
        lte(organizacoes.testeAte, new Date(agora.getTime() + DIAS_DO_PRIMEIRO_AVISO * UM_DIA_MS)),
      ),
    )
    .returning({ id: organizacoes.id, nome: organizacoes.nome });
  for (const org of perto) {
    await avisarAdministradores(
      ctx,
      org.id,
      `Faltam ${DIAS_DO_PRIMEIRO_AVISO} dias do seu Teste grátis do Intervo`,
      `O Teste grátis de ${org.nome} termina em ${DIAS_DO_PRIMEIRO_AVISO} dias. Para não perder o acesso, assine um Plano.\n\n${ctx.urlBase}`,
    );
  }
  return { avisadas: perto.length, suspensas: vencidas.length };
}
