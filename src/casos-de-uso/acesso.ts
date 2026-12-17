import { and, eq, gt, lte, ne, sql } from "drizzle-orm";
import { organizacoes, type Papel, papel, projetos, sessoes, usuarios } from "@/db/esquema";
import { AcessoNegado, type Contexto, ErroDeNegocio } from "./contexto";
import { organizacaoInicial } from "./organizacoes";
import {
  gerarHashDaSenha,
  gerarToken,
  hashDoToken,
  normalizarEmail,
  normalizarUsername,
  senhaConfere,
  usernameDoEmail,
} from "./segredos";
import { devolverTentativas, limites, reservarTentativas, zerarTentativas } from "./tentativas";

const DURACAO_DA_SESSAO_MS = 7 * 24 * 60 * 60 * 1000;

export type Usuario = {
  id: string;
  organizacaoId: string;
  email: string;
  username: string;
  nome: string;
  papel: Papel;
  /** Organização suspensa: só o Administrador tem sessão, e só para a tela da Assinatura. */
  suspensa?: boolean;
};

/** Na Organização suspensa ninguém entra, exceto o Administrador (que vai para a tela da Assinatura). */
export class OrganizacaoSuspensa extends ErroDeNegocio {
  constructor() {
    super("O acesso da sua organização está suspenso. Fale com o Administrador dela.");
  }
}

/** E-mail/username desconhecido, senha errada e usuário desativado dão o mesmo erro, para não revelar quem tem conta. */
export class CredenciaisInvalidas extends ErroDeNegocio {
  constructor() {
    super("E-mail, username ou senha incorretos.");
  }
}

/** Com o Keycloak ligado, nenhum caminho de senha fica aberto ao lado dele. */
export function exigirLoginPorSenha(ctx: Contexto) {
  if (ctx.loginPeloKeycloak) throw new ErroDeNegocio("O Intervo não usa senha própria: entre com a conta institucional.");
  if (ctx.modoDemo) throw new ErroDeNegocio("Na demonstração não há senha: entre por um dos botões.");
}

/** Quem o Keycloak autenticou, mas o Intervo não deixa entrar. */
export class IdentidadeRecusada extends ErroDeNegocio {
  constructor(readonly motivo: "sem-acesso" | "email-nao-verificado") {
    super("Esta conta não tem acesso ao Intervo.");
  }
}

/** Quem entra no Intervo: o Solicitante externo e os usuários de sistema não têm conta. */
export const temConta = ne(usuarios.papel, "externo");
// predicado dos índices únicos parciais de e-mail e username de conta, para o ON CONFLICT
const indiceDeConta = sql`${usuarios.papel} <> 'externo'`;

/** Cria o Administrador inicial, na Organização dada ou na primeira, se o e-mail ainda não existir. Não altera um existente. */
export async function garantirAdministradorInicial(
  ctx: Pick<Contexto, "db">,
  dados: { email: string; username?: string; nome: string; senha: string; organizacaoId?: string },
) {
  const email = normalizarEmail(dados.email);
  const username = normalizarUsername(dados.username?.trim() || usernameDoEmail(email));
  await ctx.db
    .insert(usuarios)
    .values({
      organizacaoId: dados.organizacaoId ?? (await organizacaoInicial(ctx)).id,
      email,
      username,
      nome: dados.nome,
      senhaHash: await gerarHashDaSenha(dados.senha),
      papel: "administrador",
    })
    .onConflictDoNothing({ target: usuarios.email, where: indiceDeConta });
}

type SessaoAberta = { token: string; expiraEm: Date; aguardaCodigo: boolean };

/**
 * Depois de várias senhas erradas para a mesma pessoa ou da mesma origem, recusa novas
 * tentativas por um tempo com o mesmo erro de credenciais, sem revelar o bloqueio nem a conta.
 * `origem` é o endereço de quem tenta; sem ela, só vale o limite por pessoa.
 */
export async function entrar(
  ctx: Contexto,
  dados: { email: string; senha: string; origem?: string },
): Promise<SessaoAberta> {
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
  const chaveDaPessoa = usuario ? chaveDeLoginDaPessoa(usuario.id) : `login:identificador:${identificador}`;
  const chaveDaOrigem = dados.origem ? `login:origem:${dados.origem}` : null;
  const limite = limites(ctx);
  // a tentativa é reservada antes de conferir a senha, para que logins simultâneos não passem do limite
  const reservadas = await reservarTentativas(ctx, [
    { chave: chaveDaPessoa, limite: limite.loginPorUsuario },
    ...(chaveDaOrigem ? [{ chave: chaveDaOrigem, limite: limite.loginPorOrigem }] : []),
  ]);
  if (!reservadas) throw new CredenciaisInvalidas();

  const confere = await senhaConfere(dados.senha, usuario?.senhaHash);
  if (!usuario?.ativo || !confere) throw new CredenciaisInvalidas();
  // só depois da senha certa: a recusa não revela a quem não sabe a senha que a conta existe
  await exigirOrganizacaoAberta(ctx, usuario);
  // login certo não conta: devolve a reserva da origem e zera as falhas da pessoa
  await devolverTentativas(ctx, reservadas);
  await zerarTentativas(ctx, chaveDaPessoa);
  return abrirSessao(ctx, usuario);
}

/**
 * O Keycloak só diz quem é a pessoa; ela precisa já ter conta aqui, achada pelo e-mail. Sem e-mail
 * verificado, alguém poderia pôr o endereço de outra pessoa no próprio cadastro e entrar como ela.
 */
export async function entrarPeloKeycloak(
  ctx: Contexto,
  identidade: { email: string; emailVerificado: boolean },
): Promise<SessaoAberta> {
  const [usuario] = await ctx.db
    .select()
    .from(usuarios)
    .where(and(temConta, eq(usuarios.email, normalizarEmail(identidade.email))));
  if (!usuario?.ativo || usuario.papel === "externo") throw new IdentidadeRecusada("sem-acesso");
  if (!identidade.emailVerificado) throw new IdentidadeRecusada("email-nao-verificado");
  return abrirSessao(ctx, usuario);
}

async function exigirOrganizacaoAberta(ctx: Contexto, usuario: { organizacaoId: string; papel: Papel }) {
  if (usuario.papel === "administrador") return;
  const [org] = await ctx.db
    .select({ situacao: organizacoes.situacao })
    .from(organizacoes)
    .where(eq(organizacoes.id, usuario.organizacaoId));
  if (org?.situacao === "suspensa") throw new OrganizacaoSuspensa();
}

async function abrirSessao(ctx: Contexto, usuario: typeof usuarios.$inferSelect): Promise<SessaoAberta> {
  // aproveita o login para limpar as sessões vencidas deste usuário
  await ctx.db
    .delete(sessoes)
    .where(
      and(eq(sessoes.usuarioId, usuario.id), lte(sessoes.expiraEm, ctx.agora())),
    );

  // com duas etapas, o login certo só abre a espera pelo código
  if (usuario.duasEtapasAtivadaEm) {
    return { ...(await criarSessao(ctx, usuario.id, { aguardaCodigo: true })), aguardaCodigo: true };
  }
  return { ...(await criarSessao(ctx, usuario.id)), aguardaCodigo: false };
}

const DURACAO_DA_ESPERA_PELO_CODIGO_MS = 10 * 60 * 1000;

/** Grava uma sessão nova e devolve o token, que só existe aqui: o banco guarda o hash. */
export async function criarSessao(
  ctx: Contexto,
  usuarioId: string,
  { aguardaCodigo = false } = {},
) {
  const { token, tokenHash } = gerarToken();
  const duracao = aguardaCodigo ? DURACAO_DA_ESPERA_PELO_CODIGO_MS : DURACAO_DA_SESSAO_MS;
  const expiraEm = new Date(ctx.agora().getTime() + duracao);
  await ctx.db.insert(sessoes).values({ tokenHash, usuarioId, expiraEm, aguardaCodigo });
  return { token, expiraEm };
}

export async function usuarioDaSessao(
  ctx: Contexto,
  token: string,
): Promise<Usuario | null> {
  const [usuario] = await ctx.db
    .select({
      id: usuarios.id,
      organizacaoId: usuarios.organizacaoId,
      email: usuarios.email,
      username: usuarios.username,
      nome: usuarios.nome,
      papel: usuarios.papel,
      situacao: organizacoes.situacao,
    })
    .from(sessoes)
    .innerJoin(usuarios, eq(usuarios.id, sessoes.usuarioId))
    .innerJoin(organizacoes, eq(organizacoes.id, usuarios.organizacaoId))
    .where(
      and(
        eq(sessoes.tokenHash, hashDoToken(token)),
        gt(sessoes.expiraEm, ctx.agora()),
        eq(sessoes.aguardaCodigo, false),
        eq(usuarios.ativo, true),
      ),
    );
  if (!usuario) return null;
  const { situacao, ...resto } = usuario;
  if (situacao !== "suspensa") return resto;
  return resto.papel === "administrador" ? { ...resto, suspensa: true } : null;
}

export async function sair(ctx: Contexto, token: string) {
  await ctx.db.delete(sessoes).where(eq(sessoes.tokenHash, hashDoToken(token)));
}

/** Chave das senhas erradas de uma pessoa: o login e a troca de senha contam juntos. */
export const chaveDeLoginDaPessoa = (usuarioId: string) => `login:usuario:${usuarioId}`;

/** O Time são Administradores, Gerentes e Desenvolvedores, em oposição aos Usuários de negócio (e aos Solicitantes externos). */
export const ehDoTime = (papel: Papel) => papel !== "negocio" && papel !== "externo";

/** Os papéis do Time, para filtrar no banco. */
export const PAPEIS_DO_TIME = papel.enumValues.filter(ehDoTime);

/**
 * Quem conduz o trabalho do Time: faz a Triagem, reabre Chamados e ordena o Backlog.
 * O Administrador, em qualquer Projeto; o Gerente, nos Projetos a que está vinculado
 * (o vínculo é conferido pelo acesso ao Projeto, como para qualquer pessoa).
 */
export const ehGestor = (papel: Papel) => papel === "administrador" || papel === "gerente";

export function exigirGestor(ator: Usuario) {
  if (!ehGestor(ator.papel)) throw new AcessoNegado();
}

/**
 * Condição sobre `usuarios`: Administrador da Organização do Projeto, que o alcança sem vínculo.
 * Administrador de outra Organização não alcança.
 */
export const ehAdministradorDoProjeto = (projetoId: string) =>
  and(eq(usuarios.papel, "administrador"), daOrganizacaoDoProjeto(projetoId));

/** Condição sobre `usuarios`: da mesma Organização do Projeto. */
export const daOrganizacaoDoProjeto = (projetoId: string) =>
  eq(usuarios.organizacaoId, sql`(select ${projetos.organizacaoId} from ${projetos} where ${projetos.id} = ${projetoId})`);

export function exigirAdministrador(ator: Usuario) {
  if (ator.papel !== "administrador") throw new AcessoNegado();
}

/**
 * Autor das ações que o próprio sistema faz (Integração com Git, avisos de Meta de atendimento).
 * Um por Organização, criado na primeira vez, inativo e externo: nunca entra no sistema nem aparece na gestão.
 */
export async function usuarioDoSistema(
  ctx: Contexto,
  organizacaoId: string,
  identidade: { email: string; username: string; nome: string },
): Promise<Usuario> {
  // sem alvo no conflito: duas chamadas simultâneas podem colidir no e-mail ou no username
  await ctx.db
    .insert(usuarios)
    .values({ ...identidade, organizacaoId, papel: "externo", ativo: false, resumoDiario: false })
    .onConflictDoNothing();
  const [usuario] = await ctx.db
    .select({ id: usuarios.id, organizacaoId: usuarios.organizacaoId, email: usuarios.email, username: usuarios.username, nome: usuarios.nome, papel: usuarios.papel })
    .from(usuarios)
    .where(and(eq(usuarios.organizacaoId, organizacaoId), eq(usuarios.papel, "externo"), eq(usuarios.email, identidade.email)));
  // um Solicitante externo da Organização com o mesmo username impede a criação; trocar o username da identidade se acontecer
  if (!usuario) throw new Error(`Não foi possível criar o usuário de sistema ${identidade.email}.`);
  return usuario;
}
