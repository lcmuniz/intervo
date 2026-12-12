import type { Conexao } from "@/db";
import { eventosDoChamado } from "@/db/esquema";
import type { Usuario } from "./acesso";
import type { Contexto } from "./contexto";
import type { StatusDoChamado } from "./derivacao";
import { enfileirarWebhooks } from "./webhooks-de-saida";

/**
 * Acrescenta à Linha do tempo uma mudança de status e enfileira os Webhooks de saída.
 * Chame na mesma transação que a causou.
 */
export async function registrarMudancaDeStatus(
  conexao: Conexao,
  ctx: Contexto,
  autor: Usuario,
  mudanca: {
    chamadoId: string;
    statusAnterior: StatusDoChamado | null;
    statusNovo: StatusDoChamado;
    detalhe?: string;
  },
) {
  await conexao.insert(eventosDoChamado).values({ ...mudanca, autorId: autor.id, em: ctx.agora() });
  await enfileirarWebhooks(conexao, ctx, mudanca);
}

/** Acrescenta à Linha do tempo que um Item entrou no Chamado ou saiu dele. Chame na mesma transação. */
export async function registrarVinculoComItem(
  conexao: Conexao,
  ctx: Contexto,
  autor: Usuario,
  vinculo: {
    chamadoId: string;
    itemId: string;
    tipo: "item_vinculado" | "item_desvinculado";
    /** Gravado no evento: depois de desvinculado, o Item deixa de ser assunto do negócio, e o que ele virar não aparece aqui. */
    tituloDoItem: string;
  },
) {
  const { tituloDoItem, ...evento } = vinculo;
  await conexao
    .insert(eventosDoChamado)
    .values({ ...evento, detalhe: tituloDoItem, autorId: autor.id, em: ctx.agora() });
}
