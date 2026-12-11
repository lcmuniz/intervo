import { and, asc, eq, isNull } from "drizzle-orm";
import { projetos, usuarios, vinculos } from "@/db/esquema";
import { exigirAdministrador, type Usuario } from "./acesso";
import { AcessoNegado, type Contexto, ErroDeNegocio } from "./contexto";

type Vinculo = { usuarioId: string; projetoId: string };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function criarProjeto(
  ctx: Contexto,
  ator: Usuario,
  dados: { nome: string; descricao: string },
) {
  exigirAdministrador(ator);
  const nome = dados.nome.trim();
  if (!nome) throw new ErroDeNegocio("Informe o nome do Projeto.");

  const [projeto] = await ctx.db
    .insert(projetos)
    .values({ nome, descricao: dados.descricao.trim() })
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
      .where(isNull(projetos.arquivadoEm))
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
  if (!UUID.test(projetoId)) throw new AcessoNegado();
  const [projeto] = await ctx.db.select().from(projetos).where(eq(projetos.id, projetoId));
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
    arquivado: projeto.arquivadoEm !== null,
    vinculados,
  };
}

/** O Projeto sai das listas e fica inacessível a quem não é Administrador. Nada é apagado. */
export async function arquivarProjeto(ctx: Contexto, ator: Usuario, projetoId: string) {
  exigirAdministrador(ator);
  await ctx.db
    .update(projetos)
    .set({ arquivadoEm: ctx.agora() })
    .where(and(eq(projetos.id, projetoId), isNull(projetos.arquivadoEm)));
}

export async function vincularUsuario(ctx: Contexto, ator: Usuario, vinculo: Vinculo) {
  exigirAdministrador(ator);
  const [usuario] = await ctx.db
    .select({ papel: usuarios.papel })
    .from(usuarios)
    .where(eq(usuarios.id, vinculo.usuarioId));
  if (!usuario) throw new ErroDeNegocio("Usuário não encontrado.");
  if (usuario.papel === "administrador") {
    throw new ErroDeNegocio("Administradores já têm acesso a todos os Projetos.");
  }
  await ctx.db.insert(vinculos).values(vinculo).onConflictDoNothing();
}

export async function desvincularUsuario(ctx: Contexto, ator: Usuario, vinculo: Vinculo) {
  exigirAdministrador(ator);
  await ctx.db
    .delete(vinculos)
    .where(
      and(
        eq(vinculos.usuarioId, vinculo.usuarioId),
        eq(vinculos.projetoId, vinculo.projetoId),
      ),
    );
}
