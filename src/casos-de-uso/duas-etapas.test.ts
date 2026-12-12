import { expect, test } from "vitest";
import { atores, SENHA } from "../../testes/atores";
import { contextoDeTeste } from "../../testes/contexto";
import { entrar, type Usuario, usuarioDaSessao } from "./acesso";
import { AcessoNegado } from "./contexto";
import {
  CodigoInvalido,
  confirmarAtivacao,
  confirmarLoginComCodigo,
  desativarDuasEtapas,
  EsperaPeloCodigoVencida,
  precisaAtivarDuasEtapas,
  prepararAtivacao,
  redefinirDuasEtapas,
  situacaoDasDuasEtapas,
} from "./duas-etapas";
import { codigoTotp, deBase32, PASSO_DO_TOTP_MS } from "./segredos";

const { ctx, enviados, avancarHoras } = contextoDeTeste();
const { administrador, desenvolvedor, gerente } = atores(ctx, enviados);

/** O que o aplicativo autenticador faz: lê a chave em Base32 e calcula o código do instante. */
function codigoDoAplicativo(chave: string, deslocamentoEmPassos = 0) {
  const passo = Math.floor(ctx.agora().getTime() / PASSO_DO_TOTP_MS) + deslocamentoEmPassos;
  return codigoTotp(deBase32(chave), passo);
}

async function ativar(pessoa: Usuario) {
  const { chave } = await prepararAtivacao(ctx, pessoa);
  const codigos = await confirmarAtivacao(ctx, pessoa, codigoDoAplicativo(chave));
  // o código da ativação já foi usado: o próximo login espera o passo seguinte
  avancarSegundos(30);
  return { chave, codigos };
}

const avancarSegundos = (segundos: number) => avancarHoras(segundos / 3600);

const loginComSenha = (pessoa: Usuario) => entrar(ctx, { email: pessoa.email, senha: SENHA });

test("a ativação pede o primeiro código do aplicativo e devolve dez códigos de recuperação", async () => {
  const davi = await desenvolvedor("Davi");
  const { chave, uri } = await prepararAtivacao(ctx, davi);
  expect(uri).toBe(`otpauth://totp/Intervo%3Adavi%40exemplo.com?secret=${chave}&issuer=Intervo`);
  // retomar a ativação devolve a mesma chave
  expect((await prepararAtivacao(ctx, davi)).chave).toBe(chave);

  await expect(confirmarAtivacao(ctx, davi, "000000")).rejects.toThrow(CodigoInvalido);
  const codigos = await confirmarAtivacao(ctx, davi, codigoDoAplicativo(chave));

  expect(codigos).toHaveLength(10);
  expect(codigos[0]).toMatch(/^[A-Z2-7]{4}-[A-Z2-7]{4}$/);
  expect(await situacaoDasDuasEtapas(ctx, davi)).toEqual({
    ativa: true,
    obrigatoria: false,
    codigosDeRecuperacaoRestantes: 10,
  });
});

test("com a verificação ativa, a senha certa só abre a espera pelo código", async () => {
  const davi = await desenvolvedor("Davi");
  const { chave } = await ativar(davi);

  const espera = await loginComSenha(davi);
  expect(espera.aguardaCodigo).toBe(true);
  expect(await usuarioDaSessao(ctx, espera.token)).toBeNull();

  await expect(confirmarLoginComCodigo(ctx, { token: espera.token, codigo: "123456" })).rejects.toThrow(
    CodigoInvalido,
  );
  const sessao = await confirmarLoginComCodigo(ctx, { token: espera.token, codigo: codigoDoAplicativo(chave) });
  expect((await usuarioDaSessao(ctx, sessao.token))?.id).toBe(davi.id);
  // a espera foi trocada pela sessão completa
  await expect(
    confirmarLoginComCodigo(ctx, { token: espera.token, codigo: codigoDoAplicativo(chave) }),
  ).rejects.toThrow(EsperaPeloCodigoVencida);
});

test("o mesmo código do aplicativo não vale duas vezes; o do passo vizinho vale", async () => {
  const davi = await desenvolvedor("Davi");
  const { chave } = await ativar(davi);
  const codigo = codigoDoAplicativo(chave);

  await confirmarLoginComCodigo(ctx, { token: (await loginComSenha(davi)).token, codigo });
  await expect(
    confirmarLoginComCodigo(ctx, { token: (await loginComSenha(davi)).token, codigo }),
  ).rejects.toThrow(CodigoInvalido);
  // relógio do celular 30 s adiantado
  const adiantado = codigoDoAplicativo(chave, 1);
  await confirmarLoginComCodigo(ctx, { token: (await loginComSenha(davi)).token, codigo: adiantado });
});

test("o código de recuperação entra uma única vez, com ou sem hífen", async () => {
  const davi = await desenvolvedor("Davi");
  const { codigos } = await ativar(davi);
  const semHifen = codigos[3].replace("-", "").toLowerCase();

  await confirmarLoginComCodigo(ctx, { token: (await loginComSenha(davi)).token, codigo: semHifen });
  await expect(
    confirmarLoginComCodigo(ctx, { token: (await loginComSenha(davi)).token, codigo: codigos[3] }),
  ).rejects.toThrow(CodigoInvalido);
  expect((await situacaoDasDuasEtapas(ctx, davi)).codigosDeRecuperacaoRestantes).toBe(9);
});

test("depois de cinco códigos errados, nem o certo entra até a janela passar", async () => {
  const davi = await desenvolvedor("Davi");
  const { chave } = await ativar(davi);
  const { token } = await loginComSenha(davi);
  for (let i = 0; i < 5; i++) {
    await expect(confirmarLoginComCodigo(ctx, { token, codigo: "000000" })).rejects.toThrow(CodigoInvalido);
  }
  await expect(confirmarLoginComCodigo(ctx, { token, codigo: codigoDoAplicativo(chave) })).rejects.toThrow(
    CodigoInvalido,
  );
  // acertar a senha de novo não zera as tentativas de código
  const novaEspera = await loginComSenha(davi);
  await expect(
    confirmarLoginComCodigo(ctx, { token: novaEspera.token, codigo: codigoDoAplicativo(chave) }),
  ).rejects.toThrow(CodigoInvalido);
});

test("a espera pelo código vence em dez minutos", async () => {
  const davi = await desenvolvedor("Davi");
  const { chave } = await ativar(davi);
  const { token } = await loginComSenha(davi);

  avancarSegundos(10 * 60 + 1);

  await expect(confirmarLoginComCodigo(ctx, { token, codigo: codigoDoAplicativo(chave) })).rejects.toThrow(
    EsperaPeloCodigoVencida,
  );
});

test("Administrador e Gerente precisam ativar; os demais, não", async () => {
  const ana = await administrador();
  const gil = await gerente("Gil");
  const davi = await desenvolvedor("Davi");

  expect(await precisaAtivarDuasEtapas(ctx, ana)).toBe(true);
  expect(await precisaAtivarDuasEtapas(ctx, gil)).toBe(true);
  expect(await precisaAtivarDuasEtapas(ctx, davi)).toBe(false);
  await ativar(gil);
  expect(await precisaAtivarDuasEtapas(ctx, gil)).toBe(false);
});

test("quem não é obrigado desativa com um código; o Gerente não desativa", async () => {
  const davi = await desenvolvedor("Davi");
  const gil = await gerente("Gil");
  const { chave } = await ativar(davi);
  const daGil = await ativar(gil);

  await expect(desativarDuasEtapas(ctx, gil, codigoDoAplicativo(daGil.chave))).rejects.toThrow(/obrigatória/);
  await expect(desativarDuasEtapas(ctx, davi, "000000")).rejects.toThrow(CodigoInvalido);
  await desativarDuasEtapas(ctx, davi, codigoDoAplicativo(chave));

  expect((await situacaoDasDuasEtapas(ctx, davi)).ativa).toBe(false);
  expect((await loginComSenha(davi)).aguardaCodigo).toBe(false);
});

test("o Administrador redefine a verificação: sessões encerradas, códigos anulados e aviso por e-mail", async () => {
  const ana = await administrador();
  const gil = await gerente("Gil");
  const { codigos } = await ativar(gil);
  const espera = await loginComSenha(gil);
  const davi = await desenvolvedor("Davi");

  await expect(redefinirDuasEtapas(ctx, davi, gil.id)).rejects.toThrow(AcessoNegado);
  await redefinirDuasEtapas(ctx, ana, gil.id);

  expect(enviados.at(-1)).toMatchObject({ para: gil.email, assunto: "Verificação em duas etapas redefinida" });
  await expect(confirmarLoginComCodigo(ctx, { token: espera.token, codigo: codigos[0] })).rejects.toThrow(
    EsperaPeloCodigoVencida,
  );
  expect(await precisaAtivarDuasEtapas(ctx, gil)).toBe(true);
  expect((await loginComSenha(gil)).aguardaCodigo).toBe(false);
});
