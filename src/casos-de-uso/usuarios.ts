import { and, asc, eq, gt, isNotNull, ne, or, sql } from "drizzle-orm";
import { type Papel, sessoes, tokensDeSenha, usuarios } from "@/db/esquema";
import { chaveDeLoginDaPessoa, exigirAdministrador, exigirLoginPorSenha, temConta, type Usuario } from "./acesso";
import { type Contexto, ehId, ErroDeNegocio, NaoEncontrado } from "./contexto";
import {
  gerarHashDaSenha,
  gerarToken,
  hashDoToken,
  normalizarEmail,
  normalizarUsername,
  usernameDoEmail,
} from "./segredos";
import { limites, reservarTentativas, zerarTentativas } from "./tentativas";
import { exigirForaDaDemo } from "./demo";
import { exigirEmailConfirmado } from "./organizacoes";
import { exigirVagaNoPlano } from "./planos";

const HORA_MS = 60 * 60 * 1000;
const VALIDADE_DO_CONVITE_MS = 7 * 24 * HORA_MS;
const VALIDADE_DA_REDEFINICAO_MS = HORA_MS;
export const TAMANHO_MINIMO_DA_SENHA = 6;
const PADRAO_DE_USERNAME = /^[a-z0-9._-]{2,50}$/;

/** Troca qualquer link anterior do usuário por um novo e devolve o endereço para o e-mail. */
async function gerarLinkDeSenha(ctx: Contexto, usuarioId: string, validadeMs: number) {
  const { token, tokenHash } = gerarToken();
  await ctx.db.delete(tokensDeSenha).where(eq(tokensDeSenha.usuarioId, usuarioId));
  await ctx.db.insert(tokensDeSenha).values({
    tokenHash,
    usuarioId,
    expiraEm: new Date(ctx.agora().getTime() + validadeMs),
  });
  return `${ctx.urlBase}/definir-senha?token=${token}`;
}

type Cadastro = { email: string; username?: string; nome: string; papel: Papel };

/** Valida e normaliza os dados que o Administrador informa ao convidar ou editar alguém. */
function validarCadastro(dados: Cadastro) {
  // Solicitante externo não é convidado nem editado aqui: nasce do formulário público
  if (dados.papel === "externo") throw new ErroDeNegocio("Escolha um papel.");
  const email = normalizarEmail(dados.email);
  const nome = dados.nome.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ErroDeNegocio("Informe um e-mail válido.");
  }
  if (!nome) throw new ErroDeNegocio("Informe o nome.");
  const username = normalizarUsername(dados.username?.trim() || usernameDoEmail(email));
  if (!PADRAO_DE_USERNAME.test(username)) {
    throw new ErroDeNegocio(
      "Use apenas letras, números, ponto, hífen ou sublinhado no username (mínimo 2 caracteres).",
    );
  }
  return { email, nome, username, papel: dados.papel };
}

/**
 * Convida uma pessoa por e-mail. Convidar de novo quem ainda não definiu a
 * senha reenvia o convite com um link novo. Com o Keycloak não há senha a definir: a pessoa já
 * pode entrar, e o e-mail só avisa.
 */
export async function convidarUsuario(
  ctx: Contexto,
  ator: Usuario,
  dados: Cadastro,
) {
  exigirForaDaDemo(ctx);
  exigirAdministrador(ator);
  const { email, nome, username, papel } = validarCadastro(dados);
  await exigirEmailConfirmado(ctx, ator.organizacaoId);
  // a conta, em qualquer Organização, ou o Solicitante externo desta Organização
  const achados = await ctx.db
    .select()
    .from(usuarios)
    .where(and(eq(usuarios.email, email), or(temConta, eq(usuarios.organizacaoId, ator.organizacaoId))));
  let usuario = achados.find((achado) => achado.papel !== "externo") ?? achados[0];
  const jaEntra = ctx.loginPeloKeycloak ? usuario && usuario.papel !== "externo" : usuario?.senhaHash;
  // convite pendente de outra Organização também barra: e-mail de conta é único na instalação
  if (jaEntra || usuario?.ativo === false || (usuario && usuario.organizacaoId !== ator.organizacaoId)) {
    throw new ErroDeNegocio("Já existe um usuário com este e-mail.");
  }
  const [conflitoDeUsername] = await ctx.db
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(and(eq(usuarios.username, username), ne(usuarios.email, email), temConta));
  if (conflitoDeUsername) {
    throw new ErroDeNegocio("Já existe um usuário com este username.");
  }
  // reenviar convite pendente não cria conta nova; a conta nova (ou o Solicitante externo que passa a ter conta) conta no Plano
  if (!usuario || usuario.papel === "externo") await exigirVagaNoPlano(ctx, ator.organizacaoId);
  // convite pendente (ou Solicitante externo que passa a ter conta): o envio também corrige nome, username e papel
  [usuario] = usuario
    ? await ctx.db.update(usuarios).set({ nome, username, papel }).where(eq(usuarios.id, usuario.id)).returning()
    : await ctx.db
        .insert(usuarios)
        .values({ organizacaoId: ator.organizacaoId, email, username, nome, papel })
        .onConflictDoNothing({ target: usuarios.email, where: sql`${usuarios.papel} <> 'externo'` })
        .returning();
  // outro convite com o mesmo e-mail chegou primeiro
  if (!usuario) throw new ErroDeNegocio("Já existe um usuário com este e-mail.");

  const comoEntrar = ctx.loginPeloKeycloak
    ? `Para entrar, use a sua conta institucional (${email}) em:\n\n${ctx.urlBase}/entrar`
    : `Para definir sua senha e entrar, acesse:\n\n${await gerarLinkDeSenha(ctx, usuario.id, VALIDADE_DO_CONVITE_MS)}\n\nO link vale por 7 dias.`;
  try {
    await ctx.correio.enviar({
      para: email,
      assunto: "Convite para o Intervo",
      texto: `Olá, ${nome}.\n\n${ator.nome} convidou você para o Intervo. ${comoEntrar}`,
    });
  } catch (erro) {
    console.error("Falha ao enviar convite", erro);
    throw new ErroDeNegocio(
      ctx.loginPeloKeycloak
        ? "A pessoa foi cadastrada e já pode entrar, mas o e-mail de aviso não pôde ser enviado."
        : "O convite foi registrado, mas o e-mail não pôde ser enviado. Use Reenviar convite.",
    );
  }  return { id: usuario.id };
}

/**
 * Não revela se o e-mail tem conta: sempre termina sem erro, e o envio não é
 * aguardado, para que nem a demora nem uma falha do SMTP denunciem a conta.
 * Pedidos acima do limite, por e-mail ou por origem, também terminam sem erro e sem envio.
 */
export async function pedirRedefinicaoDeSenha(
  ctx: Contexto,
  dados: { email: string; origem?: string },
) {
  exigirLoginPorSenha(ctx);
  const identificador = normalizarEmail(dados.email);
  const [usuario] = await ctx.db
    .select()
    .from(usuarios)
    .where(
      and(
        temConta,
        identificador.includes("@")
          ? eq(usuarios.email, identificador)
          : eq(usuarios.username, identificador),
      ),
    );

  // e-mail e username da mesma pessoa contam juntos
  const chaveDaPessoa = usuario
    ? `redefinicao:usuario:${usuario.id}`
    : `redefinicao:identificador:${identificador}`;
  const chaveDaOrigem = dados.origem ? `redefinicao:origem:${dados.origem}` : null;
  const limite = limites(ctx);
  const reservadas = await reservarTentativas(ctx, [
    { chave: chaveDaPessoa, limite: limite.redefinicaoPorUsuario },
    ...(chaveDaOrigem ? [{ chave: chaveDaOrigem, limite: limite.redefinicaoPorOrigem }] : []),
  ]);
  if (!reservadas) return;
  if (!usuario?.ativo || !usuario.senhaHash) return;

  const link = await gerarLinkDeSenha(ctx, usuario.id, VALIDADE_DA_REDEFINICAO_MS);
  ctx.correio
    .enviar({
      para: usuario.email,
      assunto: "Redefinição de senha do Intervo",
      texto: `Olá, ${usuario.nome}.\n\nPara escolher uma nova senha, acesse:\n\n${link}\n\nO link vale por 1 hora. Se você não pediu a redefinição, ignore este e-mail.`,
    })
    .catch((erro) => console.error("Falha ao enviar redefinição de senha", erro));
}

export function validarNovaSenha(senha: string) {
  if (senha.length < TAMANHO_MINIMO_DA_SENHA) {
    throw new ErroDeNegocio(
      `A senha precisa ter pelo menos ${TAMANHO_MINIMO_DA_SENHA} caracteres.`,
    );
  }
}

/** De quem é o link, para a tela mostrar qual conta muda. Nulo se o link não vale mais. */
export async function emailDoLinkDeSenha(ctx: Contexto, token: string) {
  const [dono] = await ctx.db
    .select({ email: usuarios.email })
    .from(tokensDeSenha)
    .innerJoin(usuarios, eq(usuarios.id, tokensDeSenha.usuarioId))
    .where(
      and(
        eq(tokensDeSenha.tokenHash, hashDoToken(token)),
        gt(tokensDeSenha.expiraEm, ctx.agora()),
        eq(usuarios.ativo, true),
      ),
    );
  return dono?.email ?? null;
}

/** Conclui tanto o convite quanto a redefinição: o link recebido por e-mail é o mesmo. */
export async function definirSenhaComToken(
  ctx: Contexto,
  dados: { token: string; senha: string },
) {
  exigirLoginPorSenha(ctx);
  validarNovaSenha(dados.senha);
  const senhaHash = await gerarHashDaSenha(dados.senha);

  const usuarioId = await ctx.db.transaction(async (tx) => {
    // apagar e devolver numa só instrução garante o uso único mesmo com dois envios simultâneos
    const [usado] = await tx
      .delete(tokensDeSenha)
      .where(
        and(
          eq(tokensDeSenha.tokenHash, hashDoToken(dados.token)),
          gt(tokensDeSenha.expiraEm, ctx.agora()),
        ),
      )
      .returning();
    if (!usado) throw new ErroDeNegocio("Este link é inválido ou expirou.");

    const alterados = await tx
      .update(usuarios)
      .set({ senhaHash })
      .where(and(eq(usuarios.id, usado.usuarioId), eq(usuarios.ativo, true)))
      .returning({ id: usuarios.id });
    if (!alterados.length) throw new ErroDeNegocio("Este link é inválido ou expirou.");

    await tx.delete(sessoes).where(eq(sessoes.usuarioId, usado.usuarioId));
    return usado.usuarioId;
  });
  // as senhas erradas de antes não podem barrar a senha nova
  await zerarTentativas(ctx, chaveDeLoginDaPessoa(usuarioId));
}

export type SituacaoDoUsuario = "ativo" | "convidado" | "desativado";

export async function listarUsuarios(ctx: Contexto, ator: Usuario) {
  exigirAdministrador(ator);
  // Solicitantes externos não são usuários do sistema: não entram, não aparecem aqui
  const linhas = await ctx.db
    .select()
    .from(usuarios)
    .where(and(eq(usuarios.organizacaoId, ator.organizacaoId), ne(usuarios.papel, "externo")))
    .orderBy(asc(usuarios.nome));
  return linhas.map((u) => ({
    id: u.id,
    email: u.email,
    username: u.username,
    nome: u.nome,
    papel: u.papel,
    situacao: (!u.ativo
      ? "desativado"
      : u.senhaHash || ctx.loginPeloKeycloak
        ? "ativo"
        : "convidado") as SituacaoDoUsuario,
    duasEtapas: u.duasEtapasAtivadaEm !== null,
  }));
}

/** O usuário perde o acesso na hora; seu histórico permanece. */
export async function desativarUsuario(ctx: Contexto, ator: Usuario, usuarioId: string) {
  exigirForaDaDemo(ctx);
  exigirAdministrador(ator);
  if (usuarioId === ator.id) {
    throw new ErroDeNegocio("Você não pode desativar a si mesmo.");
  }
  await usuarioDaGestao(ctx, ator, usuarioId);
  await ctx.db.transaction(async (tx) => {
    await tx.update(usuarios).set({ ativo: false }).where(eq(usuarios.id, usuarioId));
    await tx.delete(sessoes).where(eq(sessoes.usuarioId, usuarioId));
    await tx.delete(tokensDeSenha).where(eq(tokensDeSenha.usuarioId, usuarioId));
  });
}

/** Outro Administrador da Organização que consegue entrar: ativo e, sem o Keycloak, com senha definida (convite pendente não conta). */
async function haOutroAdministradorAtivo(ctx: Contexto, organizacaoId: string, usuarioId: string) {
  const [outro] = await ctx.db
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(
      and(
        eq(usuarios.organizacaoId, organizacaoId),
        eq(usuarios.papel, "administrador"),
        eq(usuarios.ativo, true),
        ctx.loginPeloKeycloak ? undefined : isNotNull(usuarios.senhaHash),
        ne(usuarios.id, usuarioId),
      ),
    )
    .limit(1);
  return Boolean(outro);
}

/** Usuário da Organização do ator que a gestão alcança. */
async function usuarioDaGestao(ctx: Contexto, ator: Usuario, usuarioId: string) {
  if (!ehId(usuarioId)) throw new NaoEncontrado("Usuário");
  const [usuario] = await ctx.db
    .select()
    .from(usuarios)
    .where(and(eq(usuarios.id, usuarioId), eq(usuarios.organizacaoId, ator.organizacaoId)));
  // Solicitante externo não é usuário do sistema: para a gestão de usuários, ele não existe
  if (!usuario || usuario.papel === "externo") throw new NaoEncontrado("Usuário");
  return usuario;
}

/**
 * Corrige nome, e-mail, username e papel. Os vínculos com Projetos ficam, qualquer que seja o
 * novo papel. Trocar o e-mail encerra as sessões e invalida links de senha enviados ao endereço antigo.
 */
export async function editarUsuario(
  ctx: Contexto,
  ator: Usuario,
  usuarioId: string,
  dados: Cadastro,
) {
  exigirForaDaDemo(ctx);
  exigirAdministrador(ator);
  const atual = await usuarioDaGestao(ctx, ator, usuarioId);
  const { email, nome, username, papel } = validarCadastro(dados);

  if (
    atual.papel === "administrador" &&
    papel !== "administrador" &&
    atual.ativo &&
    !(await haOutroAdministradorAtivo(ctx, ator.organizacaoId, usuarioId))
  ) {
    throw new ErroDeNegocio("O Intervo precisa de ao menos um Administrador ativo.");
  }
  const conflitos = await ctx.db
    .select({ email: usuarios.email })
    .from(usuarios)
    .where(and(ne(usuarios.id, usuarioId), temConta, or(eq(usuarios.email, email), eq(usuarios.username, username))));
  if (conflitos.some((c) => c.email === email)) {
    throw new ErroDeNegocio("Já existe um usuário com este e-mail.");
  }
  if (conflitos.length) throw new ErroDeNegocio("Já existe um usuário com este username.");

  await ctx.db.transaction(async (tx) => {
    await tx.update(usuarios).set({ email, nome, username, papel }).where(eq(usuarios.id, usuarioId));
    if (email !== atual.email) {
      await tx.delete(sessoes).where(eq(sessoes.usuarioId, usuarioId));
      await tx.delete(tokensDeSenha).where(eq(tokensDeSenha.usuarioId, usuarioId));
    }
  });
}

/** Devolve o acesso a quem foi desativado, com o histórico e a senha que tinha. Sem senha, volta a convidado. */
export async function reativarUsuario(ctx: Contexto, ator: Usuario, usuarioId: string) {
  exigirForaDaDemo(ctx);
  exigirAdministrador(ator);
  const usuario = await usuarioDaGestao(ctx, ator, usuarioId);
  if (!usuario.ativo) await exigirVagaNoPlano(ctx, ator.organizacaoId);
  await ctx.db.update(usuarios).set({ ativo: true }).where(eq(usuarios.id, usuarioId));
}
