import { and, eq, isNotNull, isNull, lte, sql } from "drizzle-orm";
import { organizacoes } from "@/db/esquema";
import type { Contexto } from "./contexto";
import { avisarAdministradores } from "./teste-gratis";

const UM_DIA_MS = 24 * 60 * 60 * 1000;
/** Prazo de guarda dos dados de Organização suspensa. */
export const DIAS_DE_GUARDA = 90;
/** O aviso por e-mail sai esta quantidade de dias antes da exclusão. */
export const DIAS_DE_AVISO = 7;

/**
 * Apaga uma Organização e tudo o que é dela, na ordem das chaves estrangeiras (nenhuma é em cascata).
 * Devolve as chaves dos anexos, para apagar os arquivos depois do commit.
 */
async function apagarOrganizacao(ctx: Contexto, organizacaoId: string) {
  return ctx.db.transaction(async (tx) => {
    const id = sql`${organizacaoId}::uuid`;
    const U = sql`(select id from usuarios where organizacao_id = ${id})`;
    const P = sql`(select id from projetos where organizacao_id = ${id})`;
    const C = sql`(select id from chamados where projeto_id in ${P})`;
    const I = sql`(select id from itens where projeto_id in ${P})`;
    const anexos = await tx.execute<{ chave: string }>(
      sql`select chave from anexos where chamado_id in ${C} or autor_id in ${U}`,
    );
    const comandos = [
      sql`delete from anexos_do_item where item_id in ${I}`,
      sql`delete from bloqueios where item_id in ${I} or bloqueado_por_id in ${I}`,
      sql`delete from alteracoes where chamado_id in ${C} or item_id in ${I} or autor_id in ${U}`,
      sql`delete from notificacoes where projeto_id in ${P} or chamado_id in ${C} or item_id in ${I} or usuario_id in ${U} or autor_id in ${U}`,
      sql`delete from eventos_do_chamado where chamado_id in ${C} or item_id in ${I} or autor_id in ${U}`,
      sql`delete from avisos_de_meta where chamado_id in ${C}`,
      sql`delete from entregas_de_webhook_de_saida where chamado_id in ${C}`,
      sql`delete from anexos where chamado_id in ${C} or autor_id in ${U}`,
      sql`delete from comentarios where chamado_id in ${C} or item_id in ${I} or autor_id in ${U}`,
      sql`delete from itens where projeto_id in ${P}`,
      sql`delete from chamados where projeto_id in ${P}`,
      sql`delete from sprints where projeto_id in ${P}`,
      sql`delete from epicos where projeto_id in ${P}`,
      sql`delete from vinculos where projeto_id in ${P} or usuario_id in ${U}`,
      sql`delete from entregas_de_webhook where projeto_id in ${P}`,
      sql`delete from webhooks_de_saida where projeto_id in ${P} or criado_por_id in ${U}`,
      sql`delete from automacoes where projeto_id in ${P} or alterada_por_id in ${U}`,
      sql`delete from sessoes where usuario_id in ${U}`,
      sql`delete from tokens_de_senha where usuario_id in ${U}`,
      sql`delete from codigos_de_recuperacao where usuario_id in ${U}`,
      sql`delete from tokens_de_api where usuario_id in ${U}`,
      sql`delete from projetos where organizacao_id = ${id}`,
      sql`delete from usuarios where organizacao_id = ${id}`,
      // as faturas vão junto, em cascata
      sql`delete from organizacoes where id = ${id}`,
    ];
    for (const comando of comandos) await tx.execute(comando);
    return anexos.rows.map((a) => a.chave);
  });
}

/**
 * Job: avisa os Administradores 7 dias antes e, passado o prazo de guarda, apaga a Organização suspensa,
 * com os arquivos dos anexos. A exclusão só vem 7 dias depois do aviso, mesmo que o job tenha ficado parado.
 */
export async function apagarOrganizacoesSuspensas(ctx: Contexto) {
  const agora = ctx.agora();
  const antes = (dias: number) => new Date(agora.getTime() - dias * UM_DIA_MS);

  const vencidas = await ctx.db
    .select({ id: organizacoes.id })
    .from(organizacoes)
    .where(
      and(
        eq(organizacoes.situacao, "suspensa"),
        lte(organizacoes.suspensaEm, antes(DIAS_DE_GUARDA)),
        lte(organizacoes.avisoDeExclusaoEm, antes(DIAS_DE_AVISO)),
      ),
    );
  for (const org of vencidas) {
    const chaves = await apagarOrganizacao(ctx, org.id);
    for (const chave of chaves) {
      try {
        await ctx.armazenamento.apagar(chave);
      } catch (erro) {
        console.error("Falha ao apagar arquivo de anexo", chave, erro);
      }
    }
  }

  const avisar = await ctx.db
    .update(organizacoes)
    .set({ avisoDeExclusaoEm: agora })
    .where(
      and(
        eq(organizacoes.situacao, "suspensa"),
        isNotNull(organizacoes.suspensaEm),
        lte(organizacoes.suspensaEm, antes(DIAS_DE_GUARDA - DIAS_DE_AVISO)),
        isNull(organizacoes.avisoDeExclusaoEm),
      ),
    )
    .returning({ id: organizacoes.id, nome: organizacoes.nome });
  for (const org of avisar)
    await avisarAdministradores(
      ctx,
      org.id,
      "Os dados da sua organização no Intervo serão apagados",
      `${org.nome} está suspensa há quase ${DIAS_DE_GUARDA} dias. Em ${DIAS_DE_AVISO} dias todos os dados (Projetos, Chamados, anexos e usuários) serão apagados de vez. Para evitar, assine ou pague a fatura em aberto.\n\n${ctx.urlBase}/assinatura`,
    );
  return { avisadas: avisar.length, apagadas: vencidas.length };
}
