import { and, eq, gt, isNull, notInArray } from "drizzle-orm";
import { automacoes, chamados, eventosDoChamado, projetos, usuarios, vinculos } from "@/db/esquema";
import { exigirGestor, type Usuario, usuarioDoSistema } from "./acesso";
import { type Contexto, ErroDeNegocio } from "./contexto";
import { exigirTimeEmProjetoAtivo } from "./itens";
import { carregarUltimaMudancaDeStatus } from "./parados";
import { carregarStatus } from "./status-do-chamado";

type Parametro = { nome: string; unidade: string; padrao: number; minimo: number; maximo: number };
type Regra = { nome: string; descricao: string; parametros: Record<string, Parametro> };

/** Catálogo fixo de Automações. Uma regra nova entra aqui e em `rodarAutomacoes`. */
export const CATALOGO = {
  lembrar_homologacao: {
    nome: "Lembrar homologação",
    descricao:
      "Manda e-mail aos Usuários de negócio do Projeto quando um Chamado passa alguns dias Em homologação, uma vez a cada passagem.",
    parametros: { dias: { nome: "Dias em Em homologação", unidade: "dias", padrao: 3, minimo: 1, maximo: 30 } },
  },
} satisfies Record<string, Regra>;

export type ChaveDaRegra = keyof typeof CATALOGO;

const ehRegra = (chave: string): chave is ChaveDaRegra => Object.hasOwn(CATALOGO, chave);

const AUTOMACAO = { email: "automacao@intervo.invalid", username: "automacao", nome: "Automação" };
const UM_DIA_MS = 24 * 60 * 60 * 1000;

const padroes = (regra: Regra) =>
  Object.fromEntries(Object.entries(regra.parametros).map(([chave, parametro]) => [chave, parametro.padrao]));

/** Todas as regras do catálogo, com o que o Projeto ligou e ajustou. Só os gestores do Projeto. */
export async function listarAutomacoes(ctx: Contexto, ator: Usuario, projetoId: string) {
  exigirGestor(ator);
  await exigirTimeEmProjetoAtivo(ctx, ator, projetoId);
  const gravadas = new Map(
    (await ctx.db.select().from(automacoes).where(eq(automacoes.projetoId, projetoId))).map((a) => [a.regra, a]),
  );
  return Object.entries(CATALOGO).map(([chave, regra]) => {
    const gravada = gravadas.get(chave);
    return {
      chave: chave as ChaveDaRegra,
      ...regra,
      ligada: gravada?.ligada ?? false,
      valores: { ...padroes(regra), ...gravada?.parametros },
    };
  });
}

export async function configurarAutomacao(
  ctx: Contexto,
  ator: Usuario,
  projetoId: string,
  chave: string,
  dados: { ligada: boolean; parametros: Record<string, number> },
) {
  exigirGestor(ator);
  await exigirTimeEmProjetoAtivo(ctx, ator, projetoId);
  if (!ehRegra(chave)) throw new ErroDeNegocio("Automação desconhecida.");
  const parametros: Record<string, number> = {};
  for (const [nome, parametro] of Object.entries(CATALOGO[chave].parametros) as [string, Parametro][]) {
    const valor = dados.parametros[nome];
    if (!Number.isInteger(valor) || valor < parametro.minimo || valor > parametro.maximo) {
      throw new ErroDeNegocio(
        `${parametro.nome}: informe um número inteiro de ${parametro.minimo} a ${parametro.maximo} ${parametro.unidade}.`,
      );
    }
    parametros[nome] = valor;
  }
  const valores = { ligada: dados.ligada, parametros, alteradaPorId: ator.id, alteradaEm: ctx.agora() };
  await ctx.db
    .insert(automacoes)
    .values({ projetoId, regra: chave, ...valores })
    .onConflictDoUpdate({ target: [automacoes.projetoId, automacoes.regra], set: valores });
}

/** Roda as regras ligadas em todos os Projetos ativos. Feito para o cron de hora em hora; repetir não repete efeito. */
export async function rodarAutomacoes(ctx: Contexto) {
  return { lembretesDeHomologacao: await lembrarHomologacao(ctx) };
}

/**
 * Lembra os Usuários de negócio ativos do Projeto dos Chamados Em homologação há N dias ou mais.
 * Só eles (e o Administrador, que não é lembrado) podem aceitar ou reprovar; o Solicitante
 * externo não decide e não recebe. Um lembrete por passagem: o evento na Linha do tempo marca.
 */
async function lembrarHomologacao(ctx: Contexto) {
  const ligadas = await ctx.db
    .select({ projetoId: projetos.id, projeto: projetos.nome, organizacaoId: projetos.organizacaoId, parametros: automacoes.parametros })
    .from(automacoes)
    .innerJoin(projetos, eq(projetos.id, automacoes.projetoId))
    .where(and(eq(automacoes.regra, "lembrar_homologacao"), eq(automacoes.ligada, true), isNull(projetos.arquivadoEm)));
  let lembretes = 0;
  for (const { projetoId, projeto, organizacaoId, parametros } of ligadas) {
    const dias = parametros.dias ?? CATALOGO.lembrar_homologacao.parametros.dias.padrao;
    // homologadoEm preenchido: aceito; Recusado e Cancelado não voltam à homologação
    const candidatos = await ctx.db
      .select({ id: chamados.id, numero: chamados.numero, titulo: chamados.titulo })
      .from(chamados)
      .where(
        and(
          eq(chamados.projetoId, projetoId),
          isNull(chamados.homologadoEm),
          notInArray(chamados.situacao, ["recusado", "cancelado"]),
        ),
      );
    if (!candidatos.length) continue;
    const ids = candidatos.map((chamado) => chamado.id);
    const status = await carregarStatus(ctx.db, ids);
    const entradas = await carregarUltimaMudancaDeStatus(ctx.db, ids);
    const agora = ctx.agora();
    const vencidos = candidatos.filter((chamado) => {
      const entrada = entradas.get(chamado.id);
      return (
        status.get(chamado.id)?.status === "em_homologacao" &&
        entrada !== undefined &&
        agora.getTime() - entrada.getTime() >= dias * UM_DIA_MS
      );
    });
    if (!vencidos.length) continue;
    const sistema = await usuarioDoSistema(ctx, organizacaoId, AUTOMACAO);
    const negocio = await ctx.db
      .select({ nome: usuarios.nome, email: usuarios.email })
      .from(vinculos)
      .innerJoin(usuarios, eq(usuarios.id, vinculos.usuarioId))
      .where(and(eq(vinculos.projetoId, projetoId), eq(usuarios.papel, "negocio"), eq(usuarios.ativo, true)));

    for (const chamado of vencidos) {
      const entrada = entradas.get(chamado.id)!;
      // trava o Chamado: duas execuções simultâneas não gravam dois lembretes da mesma passagem
      const gravado = await ctx.db.transaction(async (tx) => {
        await tx.select({ id: chamados.id }).from(chamados).where(eq(chamados.id, chamado.id)).for("update");
        const [jaLembrado] = await tx
          .select({ id: eventosDoChamado.id })
          .from(eventosDoChamado)
          .where(
            and(
              eq(eventosDoChamado.chamadoId, chamado.id),
              eq(eventosDoChamado.tipo, "lembrete_de_homologacao"),
              gt(eventosDoChamado.em, entrada),
            ),
          );
        if (jaLembrado) return false;
        await tx.insert(eventosDoChamado).values({
          chamadoId: chamado.id,
          autorId: sistema.id,
          em: agora,
          tipo: "lembrete_de_homologacao",
        });
        return true;
      });
      if (!gravado) continue;
      lembretes++;
      const decorridos = Math.floor((agora.getTime() - entrada.getTime()) / UM_DIA_MS);
      const link = `${ctx.urlBase}/projetos/${projetoId}/chamados/${chamado.id}`;
      for (const pessoa of negocio) {
        try {
          await ctx.correio.enviar({
            para: pessoa.email,
            assunto: `Chamado #${chamado.numero} aguarda homologação há ${decorridos} dias`,
            texto: `Olá, ${pessoa.nome}.\n\nO Chamado “${chamado.titulo}”, do Projeto ${projeto}, está Em homologação há ${decorridos} dias, esperando que alguém do negócio confira a entrega.\n\nAceitar encerra o Chamado como Concluído. Reprovar devolve ao desenvolvimento, com o motivo que você der.\n\nPara decidir, acesse:\n${link}`,
          });
        } catch (erro) {
          console.error(`Falha ao lembrar a homologação do Chamado ${chamado.id}`, erro);
        }
      }
    }
  }
  return lembretes;
}
