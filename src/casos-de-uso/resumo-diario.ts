import { and, asc, eq, gt, inArray, isNull } from "drizzle-orm";
import { notificacoes, projetos, usuarios } from "@/db/esquema";
import type { Usuario } from "./acesso";
import type { Contexto } from "./contexto";

/** Quantas notificações o e-mail lista; o resto fica na página de Notificações. */
export const LIMITE_DO_RESUMO = 20;

const PAPEIS_DO_TIME = ["administrador", "gerente", "desenvolvedor"] as const;

/** Liga ou desliga o Resumo diário de quem está logado. */
export async function definirResumoDiario(ctx: Contexto, ator: Usuario, ligado: boolean) {
  await ctx.db.update(usuarios).set({ resumoDiario: ligado }).where(eq(usuarios.id, ator.id));
}

export async function obterResumoDiario(ctx: Contexto, ator: Usuario) {
  const [linha] = await ctx.db
    .select({ ligado: usuarios.resumoDiario })
    .from(usuarios)
    .where(eq(usuarios.id, ator.id));
  return linha?.ligado ?? false;
}

/**
 * Envia a cada pessoa ativa do Time, com o resumo ligado, as notificações não lidas criadas desde o
 * último resumo. Sem nada novo, não envia. Rodar de novo logo em seguida não repete nada, porque o
 * marco avança até a notificação mais recente incluída, antes do envio. Devolve quantos e-mails saíram.
 */
export async function enviarResumosDiarios(ctx: Contexto) {
  const pessoas = await ctx.db
    .select({ id: usuarios.id, nome: usuarios.nome, email: usuarios.email, desde: usuarios.ultimoResumoAte })
    .from(usuarios)
    .where(
      and(eq(usuarios.ativo, true), eq(usuarios.resumoDiario, true), inArray(usuarios.papel, [...PAPEIS_DO_TIME])),
    );

  let enviados = 0;
  for (const pessoa of pessoas) {
    const novas = await ctx.db
      .select({
        titulo: notificacoes.titulo,
        link: notificacoes.link,
        criadoEm: notificacoes.criadoEm,
        projeto: projetos.nome,
      })
      .from(notificacoes)
      .innerJoin(projetos, eq(projetos.id, notificacoes.projetoId))
      .where(
        and(
          eq(notificacoes.usuarioId, pessoa.id),
          isNull(notificacoes.lidaEm),
          pessoa.desde ? gt(notificacoes.criadoEm, pessoa.desde) : undefined,
        ),
      )
      .orderBy(asc(notificacoes.criadoEm));
    if (!novas.length) continue;

    // reserva o resumo avançando o marco antes do envio: outra execução simultânea do cron, que leu o
    // mesmo marco, não acha mais a linha e desiste, em vez de mandar o mesmo e-mail
    const ate = novas.at(-1)!.criadoEm;
    const doMarco = (marco: Date | null) =>
      marco ? eq(usuarios.ultimoResumoAte, marco) : isNull(usuarios.ultimoResumoAte);
    const reservado = await ctx.db
      .update(usuarios)
      .set({ ultimoResumoAte: ate })
      .where(and(eq(usuarios.id, pessoa.id), doMarco(pessoa.desde)))
      .returning({ id: usuarios.id });
    if (!reservado.length) continue;

    const listadas = novas.slice(-LIMITE_DO_RESUMO);
    const linhas = listadas.map((n) => `- [${n.projeto}] ${n.titulo}: ${ctx.urlBase}${n.link}`);
    if (novas.length > listadas.length) linhas.unshift(`(e mais ${novas.length - listadas.length} anteriores)`);
    try {
      await ctx.correio.enviar({
        para: pessoa.email,
        assunto: `Intervo: ${novas.length} ${novas.length === 1 ? "notificação não lida" : "notificações não lidas"}`,
        texto: `Olá, ${pessoa.nome}.\n\nVocê tem notificações não lidas desde o último resumo:\n\n${linhas.join("\n")}\n\nTodas as notificações: ${ctx.urlBase}/notificacoes\n\nPara não receber mais este resumo, desligue-o em Minha conta: ${ctx.urlBase}/conta`,
      });
    } catch (erro) {
      // devolve o marco: a próxima rodada tenta de novo com as mesmas notificações
      console.error(`Falha ao enviar o Resumo diário para ${pessoa.email}`, erro);
      await ctx.db
        .update(usuarios)
        .set({ ultimoResumoAte: pessoa.desde })
        .where(and(eq(usuarios.id, pessoa.id), doMarco(ate)));
      continue;
    }
    enviados++;
  }
  return enviados;
}
