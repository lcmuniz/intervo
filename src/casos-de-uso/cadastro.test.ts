import { eq } from "drizzle-orm";
import { expect, test } from "vitest";
import { organizacoes, usuarios } from "@/db/esquema";
import { atores } from "../../testes/atores";
import { contextoDeTeste } from "../../testes/contexto";
import { usuarioDaSessao } from "./acesso";
import { confirmarEmail, criarConta, type DadosDoCadastro, VERSAO_DOS_TERMOS } from "./cadastro";
import { NaoEncontrado } from "./contexto";
import { LIMITES_PADRAO } from "./tentativas";
import { convidarUsuario } from "./usuarios";

const { ctx: base, enviados } = contextoDeTeste();
const ctx = { ...base, cadastroPublico: true };
const { administrador } = atores(base, enviados);

const dados = (extra: Partial<DadosDoCadastro> = {}): DadosDoCadastro => ({
  organizacao: "  Prefeitura de  Itapecuru ",
  nome: "Rita Rocha",
  email: "Rita@Itapecuru.gov.br",
  senha: "senha-da-rita",
  aceitouOsTermos: true,
  ...extra,
});

const tokenDaConfirmacao = () =>
  decodeURIComponent(enviados.at(-1)!.texto.match(/\/confirmar-email\?token=(\S+)/)![1]);

test("sem CADASTRO_PUBLICO o cadastro não existe", async () => {
  await expect(criarConta(base, dados())).rejects.toThrow(NaoEncontrado);
});

test("cria a Organização em Teste grátis de 14 dias e entra como Administrador dela", async () => {
  const sessao = await criarConta(ctx, dados());
  const rita = await usuarioDaSessao(ctx, sessao!.token);
  expect(rita).toMatchObject({ nome: "Rita Rocha", email: "rita@itapecuru.gov.br", username: "rita", papel: "administrador" });

  const [org] = await ctx.db.select().from(organizacoes).where(eq(organizacoes.id, rita!.organizacaoId));
  expect(org).toMatchObject({
    nome: "Prefeitura de Itapecuru",
    slug: "prefeitura-de-itapecuru",
    situacao: "teste",
    testeAte: new Date(ctx.agora().getTime() + 14 * 24 * 60 * 60 * 1000),
    termosAceitosEm: ctx.agora(),
    versaoDosTermos: VERSAO_DOS_TERMOS,
    emailConfirmadoEm: null,
  });
  expect(enviados.at(-1)).toMatchObject({ para: "rita@itapecuru.gov.br", assunto: "Confirme o seu e-mail no Intervo" });
});

test("recusa sem aceite dos Termos, com e-mail de conta já usado e com senha curta", async () => {
  await expect(criarConta(ctx, dados({ aceitouOsTermos: false }))).rejects.toThrow("Termos de uso");
  await expect(criarConta(ctx, dados({ senha: "123" }))).rejects.toThrow("pelo menos");
  await administrador();
  await expect(criarConta(ctx, dados({ email: "admin@exemplo.com" }))).rejects.toThrow("Já existe uma conta");
  expect(await ctx.db.select().from(organizacoes)).toHaveLength(1);
});

test("username ocupado ganha sufixo", async () => {
  await administrador();
  const sessao = await criarConta(ctx, dados({ email: "admin@outro.com" }));
  const pessoa = await usuarioDaSessao(ctx, sessao!.token);
  expect(pessoa!.username).toMatch(/^admin-[0-9a-f]{6}$/);
});

test("robô não cria nada; muitas contas da mesma origem são recusadas", async () => {
  expect(await criarConta(ctx, dados({ prova: { isca: "x", formularioEntregueEm: null } }))).toBeNull();
  expect(await ctx.db.select().from(usuarios)).toHaveLength(0);

  const limitado = {
    ...ctx,
    limitesDeTentativas: { ...LIMITES_PADRAO, loginPorOrigem: { maximo: 2, janelaMs: 60 * 60 * 1000 } },
  };
  const deMesmaOrigem = (i: number) => criarConta(limitado, dados({ email: `p${i}@exemplo.com`, origem: "203.0.113.7" }));
  await deMesmaOrigem(1);
  await deMesmaOrigem(2);
  await expect(deMesmaOrigem(3)).rejects.toThrow("Muitas tentativas");
});

test("só convida depois de confirmar o e-mail", async () => {
  const sessao = await criarConta(ctx, dados());
  const rita = (await usuarioDaSessao(ctx, sessao!.token))!;
  const convite = { email: "davi@itapecuru.gov.br", nome: "Davi", papel: "desenvolvedor" as const };
  await expect(convidarUsuario(ctx, rita, convite)).rejects.toThrow("Confirme o seu e-mail");

  await expect(confirmarEmail(ctx, `${rita.organizacaoId}.forjado`)).rejects.toThrow("não é válido");
  await confirmarEmail(ctx, tokenDaConfirmacao());
  await confirmarEmail(ctx, tokenDaConfirmacao());
  await expect(convidarUsuario(ctx, rita, convite)).resolves.toBeTruthy();
});
