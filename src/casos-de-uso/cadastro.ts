import { randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { organizacoes, usuarios } from "@/db/esquema";
import { criarSessao, temConta } from "./acesso";
import { pareceRobo, type ProvaDePessoa } from "./chamado-externo";
import { type Contexto, ErroDeNegocio, NaoEncontrado } from "./contexto";
import { criarOrganizacao } from "./organizacoes";
import { assinar, gerarHashDaSenha, lerAssinado, normalizarEmail, usernameDoEmail } from "./segredos";
import { limites, reservarTentativas } from "./tentativas";
import { TAMANHO_MINIMO_DA_SENHA } from "./usuarios";

export const DIAS_DE_TESTE = 14;
/** Muda quando os Termos de uso mudam: fica gravada com o aceite. */
export const VERSAO_DOS_TERMOS = "2026-12";
export const ENDERECO_DOS_TERMOS = "https://www.eficaztech.com/intervo/termos/";
const TAMANHO_MAXIMO_DO_NOME = 200;
const UM_DIA_MS = 24 * 60 * 60 * 1000;

export type DadosDoCadastro = {
  organizacao: string;
  nome: string;
  email: string;
  senha: string;
  aceitouOsTermos: boolean;
  /** Ausente só fora do formulário, como nos testes. */
  prova?: ProvaDePessoa;
  origem?: string;
};

function validar(dados: DadosDoCadastro) {
  const organizacao = dados.organizacao.replace(/\s+/g, " ").trim();
  const nome = dados.nome.replace(/\s+/g, " ").trim();
  const email = normalizarEmail(dados.email);
  if (!organizacao) throw new ErroDeNegocio("Informe o nome da organização.");
  if (!nome) throw new ErroDeNegocio("Informe o seu nome.");
  if (organizacao.length > TAMANHO_MAXIMO_DO_NOME || nome.length > TAMANHO_MAXIMO_DO_NOME) {
    throw new ErroDeNegocio(`Os nomes podem ter no máximo ${TAMANHO_MAXIMO_DO_NOME} caracteres.`);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ErroDeNegocio("Informe um e-mail válido.");
  if (dados.senha.length < TAMANHO_MINIMO_DA_SENHA) {
    throw new ErroDeNegocio(`A senha precisa ter pelo menos ${TAMANHO_MINIMO_DA_SENHA} caracteres.`);
  }
  if (!dados.aceitouOsTermos) throw new ErroDeNegocio("Para criar a conta, aceite os Termos de uso.");
  return { organizacao, nome, email };
}

/** Username de conta é único na instalação: o da parte local do e-mail, ou ele com um sufixo. */
async function usernameLivre(ctx: Contexto, email: string) {
  const base = usernameDoEmail(email).padEnd(2, "0");
  const [ocupado] = await ctx.db
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(and(eq(usuarios.username, base), temConta));
  return ocupado ? `${base}-${randomBytes(3).toString("hex")}` : base;
}

/**
 * Cadastro público: cria a Organização em Teste grátis e o Administrador dela numa transação,
 * envia o link de confirmação do e-mail e devolve a sessão. Envio com cara de robô devolve
 * null sem gravar nada, como no formulário de Chamado externo.
 */
export async function criarConta(ctx: Contexto, dados: DadosDoCadastro) {
  if (!ctx.cadastroPublico) throw new NaoEncontrado("Página");
  if (dados.prova && pareceRobo(ctx, dados.prova)) return null;
  const { organizacao, nome, email } = validar(dados);

  if (dados.origem) {
    const reservadas = await reservarTentativas(ctx, [
      { chave: `cadastro:origem:${dados.origem}`, limite: limites(ctx).loginPorOrigem },
    ]);
    if (!reservadas) throw new ErroDeNegocio("Muitas tentativas a partir da sua rede. Tente de novo mais tarde.");
  }
  const [existente] = await ctx.db
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(and(eq(usuarios.email, email), temConta));
  if (existente) throw new ErroDeNegocio("Já existe uma conta com este e-mail. Entre por ela.");

  const username = await usernameLivre(ctx, email);
  const senhaHash = await gerarHashDaSenha(dados.senha);
  const agora = ctx.agora();
  const { organizacaoId, usuarioId } = await ctx.db.transaction(async (tx) => {
    const criada = await criarOrganizacao(
      { db: tx },
      {
        nome: organizacao,
        situacao: "teste",
        testeAte: new Date(agora.getTime() + DIAS_DE_TESTE * UM_DIA_MS),
        termosAceitosEm: agora,
        versaoDosTermos: VERSAO_DOS_TERMOS,
      },
    );
    const [admin] = await tx
      .insert(usuarios)
      .values({ organizacaoId: criada.id, email, username, nome, senhaHash, papel: "administrador" })
      .onConflictDoNothing()
      .returning({ id: usuarios.id });
    // outro cadastro com o mesmo e-mail ou username chegou primeiro
    if (!admin) throw new ErroDeNegocio("Já existe uma conta com este e-mail. Entre por ela.");
    return { organizacaoId: criada.id, usuarioId: admin.id };
  });

  await enviarConfirmacaoDoEmail(ctx, { organizacaoId, nome, email });
  return criarSessao(ctx, usuarioId);
}

async function enviarConfirmacaoDoEmail(ctx: Contexto, dados: { organizacaoId: string; nome: string; email: string }) {
  const link = `${ctx.urlBase}/confirmar-email?token=${encodeURIComponent(assinar(ctx.segredoDaAplicacao, dados.organizacaoId))}`;
  try {
    await ctx.correio.enviar({
      para: dados.email,
      assunto: "Confirme o seu e-mail no Intervo",
      texto: `Olá, ${dados.nome}.\n\nSua conta no Intervo está criada, com ${DIAS_DE_TESTE} dias de Teste grátis. Para convidar outras pessoas, confirme o seu e-mail:\n\n${link}`,
    });
  } catch (erro) {
    // a conta já existe; sem a confirmação, só o convite fica esperando
    console.error("Falha ao enviar a confirmação de e-mail do cadastro", erro);
  }
}

/** Confirma o e-mail de quem criou a Organização. Link repetido não faz mal. */
export async function confirmarEmail(ctx: Contexto, token: string) {
  const organizacaoId = lerAssinado(ctx.segredoDaAplicacao, token);
  if (!organizacaoId) throw new ErroDeNegocio("Este link de confirmação não é válido.");
  await ctx.db
    .update(organizacoes)
    .set({ emailConfirmadoEm: ctx.agora() })
    .where(and(eq(organizacoes.id, organizacaoId), isNull(organizacoes.emailConfirmadoEm)));
}
