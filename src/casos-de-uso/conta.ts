import { and, eq, ne } from "drizzle-orm";
import { sessoes, usuarios } from "@/db/esquema";
import { chaveDeLoginDaPessoa, exigirLoginPorSenha, type Usuario } from "./acesso";
import { type Contexto, ErroDeNegocio } from "./contexto";
import { gerarHashDaSenha, hashDoToken, senhaConfere } from "./segredos";
import { devolverTentativas, limites, reservarTentativas, zerarTentativas } from "./tentativas";
import { validarNovaSenha } from "./usuarios";

const TAMANHO_MAXIMO_DO_NOME = 200;

/** A própria pessoa corrige o nome com que aparece. E-mail e papel, só o Administrador muda. */
export async function alterarMeuNome(ctx: Contexto, ator: Usuario, dados: { nome: string }) {
  const nome = dados.nome.replace(/\s+/g, " ").trim();
  if (!nome) throw new ErroDeNegocio("Informe o nome.");
  if (nome.length > TAMANHO_MAXIMO_DO_NOME) {
    throw new ErroDeNegocio(`O nome pode ter no máximo ${TAMANHO_MAXIMO_DO_NOME} caracteres.`);
  }
  await ctx.db.update(usuarios).set({ nome }).where(eq(usuarios.id, ator.id));
}

/**
 * Troca a senha de quem está logado, mediante a senha atual. A sessão em uso continua; as demais
 * são encerradas. Senha atual errada conta no mesmo limite do login: a troca não serve de atalho
 * para adivinhar senhas numa sessão esquecida aberta.
 */
export async function trocarMinhaSenha(
  ctx: Contexto,
  ator: Usuario,
  dados: { senhaAtual: string; novaSenha: string; tokenDaSessao: string },
) {
  exigirLoginPorSenha(ctx);
  const chave = chaveDeLoginDaPessoa(ator.id);
  const [{ senhaHash }] = await ctx.db
    .select({ senhaHash: usuarios.senhaHash })
    .from(usuarios)
    .where(eq(usuarios.id, ator.id));
  // quem chega aqui já está logado: dizer que há bloqueio não revela nada
  const limite = limites(ctx).loginPorUsuario;
  const reservadas = await reservarTentativas(ctx, [{ chave, limite }]);
  if (!reservadas) {
    throw new ErroDeNegocio(
      `Muitas tentativas com a senha errada. Tente de novo em ${Math.ceil(limite.janelaMs / 60000)} minutos.`,
    );
  }
  if (!(await senhaConfere(dados.senhaAtual, senhaHash))) {
    throw new ErroDeNegocio("A senha atual está incorreta.");
  }
  await devolverTentativas(ctx, reservadas);
  validarNovaSenha(dados.novaSenha);
  const novoHash = await gerarHashDaSenha(dados.novaSenha);

  await ctx.db.transaction(async (tx) => {
    await tx.update(usuarios).set({ senhaHash: novoHash }).where(eq(usuarios.id, ator.id));
    await tx
      .delete(sessoes)
      .where(
        and(eq(sessoes.usuarioId, ator.id), ne(sessoes.tokenHash, hashDoToken(dados.tokenDaSessao))),
      );
  });
  await zerarTentativas(ctx, chave);
}
