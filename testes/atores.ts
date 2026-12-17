import {
  entrar,
  garantirAdministradorInicial,
  usuarioDaSessao,
} from "../src/casos-de-uso/acesso";
import type { Contexto, Mensagem } from "../src/casos-de-uso/contexto";
import { criarOrganizacao, slugDoNome } from "../src/casos-de-uso/organizacoes";
import { convidarUsuario, definirSenhaComToken } from "../src/casos-de-uso/usuarios";
import { eq } from "drizzle-orm";
import { organizacoes, type Papel } from "../src/db/esquema";

export const SENHA = "senha-bem-comprida";

/** Extrai o token do link de definição de senha de um e-mail. */
export function tokenDoEmail(mensagem: Mensagem) {
  const achado = mensagem.texto.match(/\/definir-senha\?token=([\w-]+)/);
  if (!achado) throw new Error(`E-mail sem link de senha: ${mensagem.texto}`);
  return achado[1];
}

/**
 * Cria atores pelos mesmos casos de uso que a aplicação usa: convite, senha e login.
 * Sem `organizacao`, todos ficam na primeira Organização; com ela, numa Organização com esse nome,
 * e os e-mails ganham o slug dela (e-mail de conta é único na instalação).
 */
export function atores(ctx: Contexto, enviados: Mensagem[], { organizacao }: { organizacao?: string } = {}) {
  const dominio = organizacao ? `${slugDoNome(organizacao)}.exemplo.com` : "exemplo.com";
  // username de conta também é único na instalação
  const username = (local: string) => (organizacao ? `${local}.${slugDoNome(organizacao)}` : undefined);

  // sempre explícita: com várias Organizações, a "primeira" depende de quem foi criada antes no teste
  async function organizacaoId() {
    const nome = organizacao ?? "Minha organização";
    const [existente] = await ctx.db
      .select({ id: organizacoes.id })
      .from(organizacoes)
      .where(eq(organizacoes.slug, slugDoNome(nome)));
    return existente?.id ?? (await criarOrganizacao(ctx, { nome, situacao: "dedicada" })).id;
  }

  async function entrarComo(email: string) {
    const { token } = await entrar(ctx, { email, senha: SENHA });
    return (await usuarioDaSessao(ctx, token))!;
  }

  async function administrador() {
    const email = `admin@${dominio}`;
    await garantirAdministradorInicial(ctx, { email, username: username("admin"), nome: "Ana Admin", senha: SENHA, organizacaoId: await organizacaoId() });
    return entrarComo(email);
  }

  async function convidado(papel: Papel, nome: string) {
    const email = `${nome.toLowerCase()}@${dominio}`;
    await convidarUsuario(ctx, await administrador(), { email, username: username(nome.toLowerCase()), nome, papel });
    await definirSenhaComToken(ctx, { token: tokenDoEmail(enviados.at(-1)!), senha: SENHA });
    return entrarComo(email);
  }

  return {
    administrador,
    gerente: (nome = "Gil") => convidado("gerente", nome),
    desenvolvedor: (nome = "Davi") => convidado("desenvolvedor", nome),
    usuarioDeNegocio: (nome = "Nina") => convidado("negocio", nome),
  };
}
