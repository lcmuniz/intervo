import {
  entrar,
  garantirAdministradorInicial,
  usuarioDaSessao,
} from "../src/casos-de-uso/acesso";
import type { Contexto, Mensagem } from "../src/casos-de-uso/contexto";
import { convidarUsuario, definirSenhaComToken } from "../src/casos-de-uso/usuarios";
import type { Papel } from "../src/db/esquema";

export const SENHA = "senha-bem-comprida";

/** Extrai o token do link de definição de senha de um e-mail. */
export function tokenDoEmail(mensagem: Mensagem) {
  const achado = mensagem.texto.match(/\/definir-senha\?token=([\w-]+)/);
  if (!achado) throw new Error(`E-mail sem link de senha: ${mensagem.texto}`);
  return achado[1];
}

/** Cria atores pelos mesmos casos de uso que a aplicação usa: convite, senha e login. */
export function atores(ctx: Contexto, enviados: Mensagem[]) {
  async function entrarComo(email: string) {
    const { token } = await entrar(ctx, { email, senha: SENHA });
    return (await usuarioDaSessao(ctx, token))!;
  }

  async function administrador() {
    const email = "admin@exemplo.com";
    await garantirAdministradorInicial(ctx, { email, nome: "Ana Admin", senha: SENHA });
    return entrarComo(email);
  }

  async function convidado(papel: Papel, nome: string) {
    const email = `${nome.toLowerCase()}@exemplo.com`;
    await convidarUsuario(ctx, await administrador(), { email, nome, papel });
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
