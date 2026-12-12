import { randomBytes, timingSafeEqual } from "node:crypto";
import { and, count, eq, gt, isNull, lt, or } from "drizzle-orm";
import { codigosDeRecuperacao, sessoes, usuarios } from "@/db/esquema";
import { criarSessao, ehGestor, exigirAdministrador, type Usuario } from "./acesso";
import { type Contexto, ehId, ErroDeNegocio, NaoEncontrado } from "./contexto";
import {
  cifrar,
  codigoTotp,
  decifrar,
  hashDoToken,
  PASSO_DO_TOTP_MS,
  paraBase32,
} from "./segredos";
import { limites, reservarTentativas, zerarTentativas } from "./tentativas";

export const QUANTIDADE_DE_CODIGOS_DE_RECUPERACAO = 10;

export class CodigoInvalido extends ErroDeNegocio {
  constructor() {
    super("Código incorreto.");
  }
}

export class EsperaPeloCodigoVencida extends ErroDeNegocio {
  constructor() {
    super("O tempo para informar o código acabou. Entre de novo com a senha.");
  }
}

/** Para Administrador e Gerente a verificação é obrigatória; para os demais, opcional. */
export const duasEtapasObrigatorias = ehGestor;

// separada da chave das senhas erradas: acertar a senha não pode zerar as tentativas de código
const chaveDosCodigos = (usuarioId: string) => `duas-etapas:${usuarioId}`;

/** O código de recuperação vale com ou sem hífen, em maiúsculas ou minúsculas. */
const hashDoCodigoDeRecuperacao = (codigo: string) =>
  hashDoToken(codigo.toUpperCase().replace(/[^A-Z0-9]/g, ""));

async function lerUsuario(ctx: Contexto, usuarioId: string) {
  const [linha] = await ctx.db
    .select({
      email: usuarios.email,
      nome: usuarios.nome,
      segredo: usuarios.segredoDuasEtapas,
      ativadaEm: usuarios.duasEtapasAtivadaEm,
      ultimoPasso: usuarios.ultimoPassoDuasEtapas,
    })
    .from(usuarios)
    .where(eq(usuarios.id, usuarioId));
  return linha;
}

export async function situacaoDasDuasEtapas(ctx: Contexto, ator: Usuario) {
  const usuario = await lerUsuario(ctx, ator.id);
  const [{ restantes }] = await ctx.db
    .select({ restantes: count() })
    .from(codigosDeRecuperacao)
    .where(and(eq(codigosDeRecuperacao.usuarioId, ator.id), isNull(codigosDeRecuperacao.usadoEm)));
  return {
    ativa: usuario.ativadaEm !== null,
    obrigatoria: duasEtapasObrigatorias(ator.papel),
    codigosDeRecuperacaoRestantes: restantes,
  };
}

/** Administrador ou Gerente sem a verificação ativa não usa o sistema até ativá-la. */
export async function precisaAtivarDuasEtapas(ctx: Contexto, ator: Usuario) {
  if (!duasEtapasObrigatorias(ator.papel)) return false;
  return (await lerUsuario(ctx, ator.id)).ativadaEm === null;
}

/**
 * Começa a ativação, ou retoma a já começada: devolve a chave para o aplicativo autenticador,
 * em texto e como endereço otpauth (o QR code). Só vale depois de `confirmarAtivacao`.
 */
export async function prepararAtivacao(ctx: Contexto, ator: Usuario) {
  const usuario = await lerUsuario(ctx, ator.id);
  if (usuario.ativadaEm) throw new ErroDeNegocio("A verificação em duas etapas já está ativa.");
  let segredo: Uint8Array;
  if (usuario.segredo) {
    segredo = decifrar(ctx.segredoDaAplicacao, usuario.segredo);
  } else {
    segredo = randomBytes(20);
    await ctx.db
      .update(usuarios)
      .set({ segredoDuasEtapas: cifrar(ctx.segredoDaAplicacao, segredo) })
      .where(eq(usuarios.id, ator.id));
  }
  const chave = paraBase32(segredo);
  const rotulo = encodeURIComponent(`Intervo:${usuario.email}`);
  return { chave, uri: `otpauth://totp/${rotulo}?secret=${chave}&issuer=Intervo` };
}

/**
 * O passo do código TOTP dado, se ele confere com o passo atual ou um vizinho (relógios
 * desacertados em até 30 s) e ainda não foi usado; senão, null.
 */
function passoDoCodigo(ctx: Contexto, segredo: Uint8Array, codigo: string, ultimoPasso: number | null) {
  const atual = Math.floor(ctx.agora().getTime() / PASSO_DO_TOTP_MS);
  for (const passo of [atual - 1, atual, atual + 1]) {
    if (ultimoPasso !== null && passo <= ultimoPasso) continue;
    const esperado = Buffer.from(codigoTotp(segredo, passo));
    const dado = Buffer.from(codigo);
    if (esperado.length === dado.length && timingSafeEqual(esperado, dado)) return passo;
  }
  return null;
}

/** Erros de código contam no mesmo limite das senhas erradas, mas numa chave própria. */
async function comLimiteDeCodigos(ctx: Contexto, usuarioId: string, conferir: () => Promise<boolean>) {
  const chave = chaveDosCodigos(usuarioId);
  const reservadas = await reservarTentativas(ctx, [{ chave, limite: limites(ctx).loginPorUsuario }]);
  if (!reservadas || !(await conferir())) throw new CodigoInvalido();
  await zerarTentativas(ctx, chave);
}

/**
 * Confere um código de quem já tem a verificação ativa e o consome: o TOTP não vale de novo
 * no mesmo passo, e o código de recuperação é de uso único.
 */
async function consumirCodigo(ctx: Contexto, usuarioId: string, codigo: string) {
  await comLimiteDeCodigos(ctx, usuarioId, async () => {
    const limpo = codigo.replace(/\s/g, "");
    if (/^\d{6}$/.test(limpo)) {
      const usuario = await lerUsuario(ctx, usuarioId);
      if (!usuario.segredo || !usuario.ativadaEm) return false;
      const passo = passoDoCodigo(ctx, decifrar(ctx.segredoDaAplicacao, usuario.segredo), limpo, usuario.ultimoPasso);
      if (passo === null) return false;
      // a condição no UPDATE impede que duas requisições simultâneas usem o mesmo código
      const gravados = await ctx.db
        .update(usuarios)
        .set({ ultimoPassoDuasEtapas: passo })
        .where(
          and(
            eq(usuarios.id, usuarioId),
            or(isNull(usuarios.ultimoPassoDuasEtapas), lt(usuarios.ultimoPassoDuasEtapas, passo)),
          ),
        )
        .returning({ id: usuarios.id });
      return gravados.length > 0;
    }
    const usados = await ctx.db
      .update(codigosDeRecuperacao)
      .set({ usadoEm: ctx.agora() })
      .where(
        and(
          eq(codigosDeRecuperacao.hash, hashDoCodigoDeRecuperacao(limpo)),
          eq(codigosDeRecuperacao.usuarioId, usuarioId),
          isNull(codigosDeRecuperacao.usadoEm),
        ),
      )
      .returning({ hash: codigosDeRecuperacao.hash });
    return usados.length > 0;
  });
}

/**
 * Conclui a ativação com o primeiro código do aplicativo e devolve os códigos de recuperação.
 * Eles só aparecem aqui: o banco guarda apenas o hash de cada um.
 */
export async function confirmarAtivacao(ctx: Contexto, ator: Usuario, codigo: string) {
  let passo: number | null = null;
  await comLimiteDeCodigos(ctx, ator.id, async () => {
    const usuario = await lerUsuario(ctx, ator.id);
    if (usuario.ativadaEm) throw new ErroDeNegocio("A verificação em duas etapas já está ativa.");
    if (!usuario.segredo) throw new ErroDeNegocio("Comece a ativação de novo.");
    passo = passoDoCodigo(ctx, decifrar(ctx.segredoDaAplicacao, usuario.segredo), codigo.replace(/\s/g, ""), null);
    return passo !== null;
  });

  const codigos = Array.from({ length: QUANTIDADE_DE_CODIGOS_DE_RECUPERACAO }, () =>
    paraBase32(randomBytes(5)).replace(/^(.{4})/, "$1-"),
  );
  await ctx.db.transaction(async (tx) => {
    const ativados = await tx
      .update(usuarios)
      .set({ duasEtapasAtivadaEm: ctx.agora(), ultimoPassoDuasEtapas: passo })
      .where(and(eq(usuarios.id, ator.id), isNull(usuarios.duasEtapasAtivadaEm)))
      .returning({ id: usuarios.id });
    if (!ativados.length) throw new ErroDeNegocio("A verificação em duas etapas já está ativa.");
    await tx.delete(codigosDeRecuperacao).where(eq(codigosDeRecuperacao.usuarioId, ator.id));
    await tx.insert(codigosDeRecuperacao).values(
      codigos.map((c) => ({ hash: hashDoCodigoDeRecuperacao(c), usuarioId: ator.id })),
    );
  });
  return codigos;
}

/**
 * Segunda etapa do login: troca a sessão que aguarda código, aberta pela senha certa, por
 * uma sessão completa. Aceita o código do aplicativo ou um código de recuperação.
 */
export async function confirmarLoginComCodigo(ctx: Contexto, dados: { token: string; codigo: string }) {
  const [espera] = await ctx.db
    .select({ usuarioId: sessoes.usuarioId })
    .from(sessoes)
    .innerJoin(usuarios, eq(usuarios.id, sessoes.usuarioId))
    .where(
      and(
        eq(sessoes.tokenHash, hashDoToken(dados.token)),
        eq(sessoes.aguardaCodigo, true),
        gt(sessoes.expiraEm, ctx.agora()),
        eq(usuarios.ativo, true),
      ),
    );
  if (!espera) throw new EsperaPeloCodigoVencida();
  await consumirCodigo(ctx, espera.usuarioId, dados.codigo);
  await ctx.db.delete(sessoes).where(eq(sessoes.tokenHash, hashDoToken(dados.token)));
  return criarSessao(ctx, espera.usuarioId);
}

/** Desliga a verificação de quem não é obrigado a tê-la, mediante um código válido. */
export async function desativarDuasEtapas(ctx: Contexto, ator: Usuario, codigo: string) {
  if (duasEtapasObrigatorias(ator.papel)) {
    throw new ErroDeNegocio("Para Administrador e Gerente a verificação em duas etapas é obrigatória.");
  }
  await consumirCodigo(ctx, ator.id, codigo);
  await apagarDuasEtapas(ctx, ator.id);
}

async function apagarDuasEtapas(ctx: Contexto, usuarioId: string) {
  await ctx.db.transaction(async (tx) => {
    await tx
      .update(usuarios)
      .set({ segredoDuasEtapas: null, duasEtapasAtivadaEm: null, ultimoPassoDuasEtapas: null })
      .where(eq(usuarios.id, usuarioId));
    await tx.delete(codigosDeRecuperacao).where(eq(codigosDeRecuperacao.usuarioId, usuarioId));
  });
}

/**
 * O Administrador desfaz a verificação de quem perdeu o celular e os códigos. As sessões da
 * pessoa são encerradas; no próximo login ela ativa de novo, se for obrigatória para ela.
 */
export async function redefinirDuasEtapas(ctx: Contexto, ator: Usuario, usuarioId: string) {
  exigirAdministrador(ator);
  const usuario = ehId(usuarioId) ? await lerUsuario(ctx, usuarioId) : undefined;
  if (!usuario) throw new NaoEncontrado("Usuário");
  if (!usuario.segredo) throw new ErroDeNegocio("Esta pessoa não usa a verificação em duas etapas.");
  await apagarDuasEtapas(ctx, usuarioId);
  await ctx.db.delete(sessoes).where(eq(sessoes.usuarioId, usuarioId));
  try {
    await ctx.correio.enviar({
      para: usuario.email,
      assunto: "Verificação em duas etapas redefinida",
      texto: `Olá, ${usuario.nome}.\n\n${ator.nome} redefiniu a verificação em duas etapas da sua conta no Intervo. Os códigos de recuperação antigos não valem mais.\n\nSe a verificação for obrigatória para você, ela será pedida de novo no próximo login. Se você não pediu isso, avise o Administrador.`,
    });
  } catch (erro) {
    // a redefinição já valeu; o aviso é cortesia
    console.error("Falha ao avisar a redefinição das duas etapas", erro);
  }
}
