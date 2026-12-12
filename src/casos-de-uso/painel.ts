import { and, desc, inArray, isNotNull, or } from "drizzle-orm";
import { chamados } from "@/db/esquema";
import { exigirGestor, type Usuario } from "./acesso";
import { listarChamados } from "./chamados";
import type { Contexto } from "./contexto";
import { obterProgressoDasSprints } from "./progresso";
import { listarProjetos } from "./projetos";
import { listarChamadosAguardandoTriagem } from "./triagem";

export const AVALIACOES_NO_PAINEL = 3;

/**
 * O Painel do gestor: um resumo por Projeto que o ator alcança. Cada contagem sai
 * da mesma lista que o número abre, para os dois nunca divergirem.
 */
export async function obterPainel(ctx: Contexto, ator: Usuario) {
  exigirGestor(ator);
  const [lista, triagem] = await Promise.all([
    listarProjetos(ctx, ator),
    listarChamadosAguardandoTriagem(ctx, ator),
  ]);
  if (!lista.length) return [];
  // shortcut: lê todos os Chamados de cada Projeto, como a lista; se o painel ficar lento, contar no banco.
  const [porProjeto, avaliacoes] = await Promise.all([
    Promise.all(
      lista.map((projeto) =>
        Promise.all([
          listarChamados(ctx, ator, projeto.id),
          obterProgressoDasSprints(ctx, ator, projeto.id),
        ]),
      ),
    ),
    ctx.db
      .select({
        id: chamados.id,
        projetoId: chamados.projetoId,
        numero: chamados.numero,
        titulo: chamados.titulo,
        nota: chamados.notaDaAvaliacao,
        comentario: chamados.comentarioDaAvaliacao,
        em: chamados.homologadoEm,
      })
      .from(chamados)
      .where(
        and(
          inArray(
            chamados.projetoId,
            lista.map((projeto) => projeto.id),
          ),
          isNotNull(chamados.homologadoEm),
          or(isNotNull(chamados.notaDaAvaliacao), isNotNull(chamados.comentarioDaAvaliacao)),
        ),
      )
      .orderBy(desc(chamados.homologadoEm)),
  ]);

  return lista.map((projeto, i) => {
    const [doProjeto, progresso] = porProjeto[i];
    const contar = (filtro: (chamado: (typeof doProjeto)[number]) => boolean) =>
      doProjeto.filter(filtro).length;
    return {
      id: projeto.id,
      nome: projeto.nome,
      triagem: triagem.filter((chamado) => chamado.projetoId === projeto.id).length,
      parados: contar((chamado) => chamado.paradoHaDias !== null),
      metasPerto: contar((chamado) => chamado.alertaDeMeta === "perto"),
      metasEstouradas: contar((chamado) => chamado.alertaDeMeta === "estourada"),
      sprintAtiva: progresso.ativa && {
        nome: progresso.ativa.nome,
        fim: progresso.ativa.fim,
        progresso: progresso.ativa.progresso,
      },
      avaliacoes: avaliacoes
        .filter((avaliacao) => avaliacao.projetoId === projeto.id)
        .slice(0, AVALIACOES_NO_PAINEL)
        .map(({ id, numero, titulo, nota, comentario }) => ({ id, numero, titulo, nota, comentario })),
    };
  });
}
