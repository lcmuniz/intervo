import { and, asc, eq, inArray, isNotNull, isNull, notInArray } from "drizzle-orm";
import { projetos, usuarios, vinculos } from "@/db/esquema";
import { exigirAdministrador, type Usuario } from "./acesso";
import { metasDoProjeto } from "./metas";
import {
  AcessoNegado,
  type Contexto,
  ehId,
  ErroDeNegocio,
  NaoEncontrado,
} from "./contexto";

type Vinculo = { usuarioId: string; projetoId: string };

/** Só os Projetos da Organização do ator: o Administrador tem passe livre nela, não na instalação. */
const daOrganizacao = (ator: Usuario) => eq(projetos.organizacaoId, ator.organizacaoId);

type DadosDoProjeto = {
  nome: string;
  descricao: string;
  /** Ausente: não público ao criar, sem mudança ao editar. */
  publico?: boolean;
};

function validarProjeto(dados: DadosDoProjeto) {
  const nome = dados.nome.trim();
  if (!nome) throw new ErroDeNegocio("Informe o nome do Projeto.");
  return { nome, descricao: dados.descricao.trim(), publico: dados.publico };
}

export async function criarProjeto(ctx: Contexto, ator: Usuario, dados: DadosDoProjeto) {
  exigirAdministrador(ator);
  const [projeto] = await ctx.db
    .insert(projetos)
    .values({ ...validarProjeto(dados), organizacaoId: ator.organizacaoId })
    .returning({ id: projetos.id });
  return projeto;
}

/** Projetos ativos que o ator alcança: todos para o Administrador, os vinculados para os demais. */
export async function listarProjetos(ctx: Contexto, ator: Usuario) {
  const colunas = { id: projetos.id, nome: projetos.nome, descricao: projetos.descricao };
  if (ator.papel === "administrador") {
    return ctx.db
      .select(colunas)
      .from(projetos)
      .where(and(daOrganizacao(ator), isNull(projetos.arquivadoEm)))
      .orderBy(asc(projetos.nome));
  }
  return ctx.db
    .select(colunas)
    .from(projetos)
    .innerJoin(vinculos, eq(vinculos.projetoId, projetos.id))
    .where(and(eq(vinculos.usuarioId, ator.id), isNull(projetos.arquivadoEm)))
    .orderBy(asc(projetos.nome));
}

/**
 * Porta de entrada de tudo que acontece dentro de um Projeto: devolve o Projeto
 * se o ator o alcança e lança AcessoNegado caso contrário, exista ele ou não.
 * Projeto arquivado só é alcançado pelo Administrador.
 */
export async function exigirAcessoAoProjeto(ctx: Contexto, ator: Usuario, projetoId: string) {
  if (!ehId(projetoId)) throw new AcessoNegado();
  const [projeto] = await ctx.db.select().from(projetos).where(and(eq(projetos.id, projetoId), daOrganizacao(ator)));
  if (!projeto) throw new AcessoNegado();
  if (ator.papel === "administrador") return projeto;

  const [vinculo] = await ctx.db
    .select()
    .from(vinculos)
    .where(and(eq(vinculos.projetoId, projetoId), eq(vinculos.usuarioId, ator.id)));
  if (!vinculo || projeto.arquivadoEm) throw new AcessoNegado();
  return projeto;
}

export async function obterProjeto(ctx: Contexto, ator: Usuario, projetoId: string) {
  const projeto = await exigirAcessoAoProjeto(ctx, ator, projetoId);
  const vinculados = await ctx.db
    .select({ id: usuarios.id, nome: usuarios.nome, papel: usuarios.papel })
    .from(vinculos)
    .innerJoin(usuarios, eq(usuarios.id, vinculos.usuarioId))
    .where(and(eq(vinculos.projetoId, projetoId), eq(usuarios.ativo, true)))
    .orderBy(asc(usuarios.nome));
  return {
    id: projeto.id,
    nome: projeto.nome,
    descricao: projeto.descricao,
    publico: projeto.publico,
    arquivado: projeto.arquivadoEm !== null,
    limitesDeParado: {
      entrada: projeto.diasAteParadoNaEntrada,
      homologacao: projeto.diasAteParadoNaHomologacao,
    },
    metasDeAtendimento: metasDoProjeto(projeto),
    vinculados,
  };
}

/** O Projeto sai das listas e fica inacessível a quem não é Administrador. Nada é apagado. */
export async function arquivarProjeto(ctx: Contexto, ator: Usuario, projetoId: string) {
  exigirAdministrador(ator);
  if (!ehId(projetoId)) throw new NaoEncontrado("Projeto");
  await ctx.db
    .update(projetos)
    .set({ arquivadoEm: ctx.agora() })
    .where(and(eq(projetos.id, projetoId), daOrganizacao(ator), isNull(projetos.arquivadoEm)));
}

/** Corrige nome e descrição e define se o Projeto é público. Projeto arquivado não aceita alterações: desarquive antes. */
export async function editarProjeto(
  ctx: Contexto,
  ator: Usuario,
  projetoId: string,
  dados: DadosDoProjeto,
) {
  exigirAdministrador(ator);
  if (!ehId(projetoId)) throw new NaoEncontrado("Projeto");
  const valores = validarProjeto(dados);
  const alterados = await ctx.db
    .update(projetos)
    .set(valores)
    .where(and(eq(projetos.id, projetoId), daOrganizacao(ator), isNull(projetos.arquivadoEm)))
    .returning({ id: projetos.id });
  if (!alterados.length) throw new NaoEncontrado("Projeto");
}

/** O Projeto volta às listas com tudo o que tinha; quem continua vinculado recupera o acesso. */
export async function desarquivarProjeto(ctx: Contexto, ator: Usuario, projetoId: string) {
  exigirAdministrador(ator);
  if (!ehId(projetoId)) throw new NaoEncontrado("Projeto");
  await ctx.db
    .update(projetos)
    .set({ arquivadoEm: null })
    .where(and(eq(projetos.id, projetoId), daOrganizacao(ator), isNotNull(projetos.arquivadoEm)));
}

export async function listarProjetosArquivados(ctx: Contexto, ator: Usuario) {
  exigirAdministrador(ator);
  return ctx.db
    .select({ id: projetos.id, nome: projetos.nome, arquivadoEm: projetos.arquivadoEm })
    .from(projetos)
    .where(and(daOrganizacao(ator), isNotNull(projetos.arquivadoEm)))
    .orderBy(asc(projetos.nome));
}

/** Pessoas que o Administrador ainda pode vincular ao Projeto: não Administradores, não desativadas, ainda sem vínculo. */
export async function listarVinculaveis(ctx: Contexto, ator: Usuario, projetoId: string) {
  exigirAdministrador(ator);
  if (!ehId(projetoId)) throw new NaoEncontrado("Projeto");
  return ctx.db
    .select({ id: usuarios.id, nome: usuarios.nome, papel: usuarios.papel })
    .from(usuarios)
    .where(
      and(
        eq(usuarios.organizacaoId, ator.organizacaoId),
        notInArray(usuarios.papel, ["administrador", "externo"]),
        eq(usuarios.ativo, true),
        notInArray(
          usuarios.id,
          ctx.db
            .select({ id: vinculos.usuarioId })
            .from(vinculos)
            .where(eq(vinculos.projetoId, projetoId)),
        ),
      ),
    )
    .orderBy(asc(usuarios.nome));
}

export async function vincularUsuario(ctx: Contexto, ator: Usuario, vinculo: Vinculo) {
  exigirAdministrador(ator);
  if (!ehId(vinculo.projetoId)) throw new NaoEncontrado("Projeto");
  if (!ehId(vinculo.usuarioId)) throw new NaoEncontrado("Usuário");

  const [projeto] = await ctx.db
    .select({ arquivadoEm: projetos.arquivadoEm })
    .from(projetos)
    .where(and(eq(projetos.id, vinculo.projetoId), daOrganizacao(ator)));
  if (!projeto) throw new NaoEncontrado("Projeto");
  if (projeto.arquivadoEm) throw new ErroDeNegocio("Este Projeto está arquivado.");

  const [usuario] = await ctx.db
    .select({ papel: usuarios.papel, ativo: usuarios.ativo })
    .from(usuarios)
    .where(and(eq(usuarios.id, vinculo.usuarioId), eq(usuarios.organizacaoId, ator.organizacaoId)));
  if (!usuario) throw new NaoEncontrado("Usuário");
  if (!usuario.ativo) throw new ErroDeNegocio("Este usuário está desativado.");
  if (usuario.papel === "administrador") {
    throw new ErroDeNegocio("Administradores já têm acesso a todos os Projetos.");
  }
  if (usuario.papel === "externo") throw new NaoEncontrado("Usuário");
  await ctx.db.insert(vinculos).values(vinculo).onConflictDoNothing();
}

export async function desvincularUsuario(ctx: Contexto, ator: Usuario, vinculo: Vinculo) {
  exigirAdministrador(ator);
  if (!ehId(vinculo.projetoId) || !ehId(vinculo.usuarioId)) return;
  await ctx.db
    .delete(vinculos)
    .where(
      and(
        eq(vinculos.usuarioId, vinculo.usuarioId),
        eq(vinculos.projetoId, vinculo.projetoId),
        inArray(vinculos.projetoId, ctx.db.select({ id: projetos.id }).from(projetos).where(daOrganizacao(ator))),
      ),
    );
}
