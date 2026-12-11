import { and, desc, eq, ilike, or } from "drizzle-orm";
import {
  chamados,
  tipoDeChamado,
  type TipoDeChamado,
  urgencia,
  type Urgencia,
  usuarios,
} from "@/db/esquema";
import type { Usuario } from "./acesso";
import { AcessoNegado, type Contexto, ehId, ErroDeNegocio } from "./contexto";
import { exigirAcessoAoProjeto } from "./projetos";

const TAMANHO_MAXIMO_DO_TITULO = 200;

// Por enquanto o Status do chamado é só a parte manual; os derivados dos Itens chegam com as Sprints (ADR 0001).
export type StatusDoChamado = (typeof chamados.situacao.enumValues)[number];

type Conteudo = { titulo: string; descricao: string; urgencia: Urgencia };

/** Valida e limpa o que o Solicitante escreve, na abertura e na edição. */
function validarConteudo(dados: Conteudo): Conteudo {
  const titulo = dados.titulo.trim();
  const descricao = dados.descricao.trim();
  if (!titulo) throw new ErroDeNegocio("Informe o título.");
  if (titulo.length > TAMANHO_MAXIMO_DO_TITULO) {
    throw new ErroDeNegocio(
      `O título pode ter no máximo ${TAMANHO_MAXIMO_DO_TITULO} caracteres.`,
    );
  }
  if (!descricao) throw new ErroDeNegocio("Informe a descrição.");
  if (!urgencia.enumValues.includes(dados.urgencia)) {
    throw new ErroDeNegocio("Escolha a Urgência.");
  }
  return { titulo, descricao, urgencia: dados.urgencia };
}

export async function abrirChamado(
  ctx: Contexto,
  ator: Usuario,
  dados: Conteudo & { projetoId: string; tipo: TipoDeChamado },
) {
  if (ator.papel !== "negocio") throw new AcessoNegado();
  await exigirAcessoAoProjeto(ctx, ator, dados.projetoId);
  const conteudo = validarConteudo(dados);
  if (!tipoDeChamado.enumValues.includes(dados.tipo)) {
    throw new ErroDeNegocio("Escolha o tipo do Chamado.");
  }

  const [chamado] = await ctx.db
    .insert(chamados)
    .values({
      ...conteudo,
      tipo: dados.tipo,
      projetoId: dados.projetoId,
      solicitanteId: ator.id,
      abertoEm: ctx.agora(),
    })
    .returning({ id: chamados.id });
  return chamado;
}

/** Devolve o Chamado se o ator alcança o Projeto dele; AcessoNegado caso contrário, exista ele ou não. */
async function exigirAcessoAoChamado(ctx: Contexto, ator: Usuario, chamadoId: string) {
  if (!ehId(chamadoId)) throw new AcessoNegado();
  const [chamado] = await ctx.db.select().from(chamados).where(eq(chamados.id, chamadoId));
  if (!chamado) throw new AcessoNegado();
  await exigirAcessoAoProjeto(ctx, ator, chamado.projetoId);
  return chamado;
}

const podeEditar = (ator: Usuario, chamado: { solicitanteId: string; situacao: string }) =>
  chamado.solicitanteId === ator.id && chamado.situacao === "aberto";

export async function obterChamado(ctx: Contexto, ator: Usuario, chamadoId: string) {
  const chamado = await exigirAcessoAoChamado(ctx, ator, chamadoId);
  const [solicitante] = await ctx.db
    .select({ id: usuarios.id, nome: usuarios.nome })
    .from(usuarios)
    .where(eq(usuarios.id, chamado.solicitanteId));
  return {
    id: chamado.id,
    projetoId: chamado.projetoId,
    titulo: chamado.titulo,
    descricao: chamado.descricao,
    tipo: chamado.tipo,
    urgencia: chamado.urgencia,
    status: chamado.situacao as StatusDoChamado,
    abertoEm: chamado.abertoEm,
    solicitante,
    podeEditar: podeEditar(ator, chamado),
  };
}

/** Só o Solicitante edita, e só enquanto o Chamado está Aberto: depois da Triagem o escopo não muda em silêncio. */
export async function editarChamado(
  ctx: Contexto,
  ator: Usuario,
  chamadoId: string,
  dados: Conteudo,
) {
  const chamado = await exigirAcessoAoChamado(ctx, ator, chamadoId);
  if (chamado.solicitanteId !== ator.id) throw new AcessoNegado();
  if (chamado.situacao !== "aberto") {
    throw new ErroDeNegocio("Este Chamado já passou pela Triagem e não pode mais ser editado.");
  }
  await ctx.db
    .update(chamados)
    .set(validarConteudo(dados))
    // repete a condição no banco: a Triagem pode acontecer entre a leitura e a gravação
    .where(and(eq(chamados.id, chamadoId), eq(chamados.situacao, "aberto")));
}

export type FiltroDeChamados = {
  status?: StatusDoChamado;
  tipo?: TipoDeChamado;
  busca?: string;
};

/** Todos os Chamados do Projeto, de qualquer Solicitante, do mais novo ao mais antigo. */
export async function listarChamados(
  ctx: Contexto,
  ator: Usuario,
  projetoId: string,
  filtro: FiltroDeChamados = {},
) {
  await exigirAcessoAoProjeto(ctx, ator, projetoId);
  const busca = filtro.busca?.trim();
  // % e _ digitados pelo usuário são texto, não curingas
  const padrao = busca && `%${busca.replace(/[\\%_]/g, "\\$&")}%`;

  return ctx.db
    .select({
      id: chamados.id,
      titulo: chamados.titulo,
      tipo: chamados.tipo,
      urgencia: chamados.urgencia,
      status: chamados.situacao,
      abertoEm: chamados.abertoEm,
      solicitante: usuarios.nome,
    })
    .from(chamados)
    .innerJoin(usuarios, eq(usuarios.id, chamados.solicitanteId))
    .where(
      and(
        eq(chamados.projetoId, projetoId),
        filtro.status && eq(chamados.situacao, filtro.status),
        filtro.tipo && eq(chamados.tipo, filtro.tipo),
        padrao ? or(ilike(chamados.titulo, padrao), ilike(chamados.descricao, padrao)) : undefined,
      ),
    )
    .orderBy(desc(chamados.abertoEm));
}
