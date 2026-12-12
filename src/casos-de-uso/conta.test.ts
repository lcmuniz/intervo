import { expect, test } from "vitest";
import { atores, SENHA } from "../../testes/atores";
import { contextoDeTeste } from "../../testes/contexto";
import { CredenciaisInvalidas, entrar, usuarioDaSessao } from "./acesso";
import { alterarMeuNome, trocarMinhaSenha } from "./conta";

const { ctx, enviados } = contextoDeTeste();
const { usuarioDeNegocio } = atores(ctx, enviados);

const NOVA = "outra-senha-comprida";

test("troca a senha com a atual; a sessão em uso continua e as outras são encerradas", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const emUso = await entrar(ctx, { email: nina.email, senha: SENHA });
  const outra = await entrar(ctx, { email: nina.email, senha: SENHA });

  await trocarMinhaSenha(ctx, nina, { senhaAtual: SENHA, novaSenha: NOVA, tokenDaSessao: emUso.token });

  expect(await usuarioDaSessao(ctx, emUso.token)).not.toBeNull();
  expect(await usuarioDaSessao(ctx, outra.token)).toBeNull();
  await expect(entrar(ctx, { email: nina.email, senha: SENHA })).rejects.toThrow(CredenciaisInvalidas);
  await expect(entrar(ctx, { email: nina.email, senha: NOVA })).resolves.toBeDefined();
});

test("senha atual errada ou nova senha curta são recusadas, e nada muda", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const { token } = await entrar(ctx, { email: nina.email, senha: SENHA });

  await expect(
    trocarMinhaSenha(ctx, nina, { senhaAtual: "errada", novaSenha: NOVA, tokenDaSessao: token }),
  ).rejects.toThrow("A senha atual está incorreta.");
  await expect(
    trocarMinhaSenha(ctx, nina, { senhaAtual: SENHA, novaSenha: "curta", tokenDaSessao: token }),
  ).rejects.toThrow("A senha precisa ter pelo menos 6 caracteres.");

  await expect(entrar(ctx, { email: nina.email, senha: SENHA })).resolves.toBeDefined();
});

test("senhas atuais erradas contam no mesmo limite do login", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const { token } = await entrar(ctx, { email: nina.email, senha: SENHA });
  for (let i = 0; i < 5; i++) {
    await expect(
      trocarMinhaSenha(ctx, nina, { senhaAtual: "errada", novaSenha: NOVA, tokenDaSessao: token }),
    ).rejects.toThrow();
  }

  await expect(
    trocarMinhaSenha(ctx, nina, { senhaAtual: SENHA, novaSenha: NOVA, tokenDaSessao: token }),
  ).rejects.toThrow("Muitas tentativas");
  await expect(entrar(ctx, { email: nina.email, senha: SENHA })).rejects.toThrow(CredenciaisInvalidas);
});

test("corrige o próprio nome; vazio é recusado", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const { token } = await entrar(ctx, { email: nina.email, senha: SENHA });

  await alterarMeuNome(ctx, nina, { nome: "  Nina   Souza " });
  await expect(alterarMeuNome(ctx, nina, { nome: "   " })).rejects.toThrow("Informe o nome.");

  expect(await usuarioDaSessao(ctx, token)).toMatchObject({ nome: "Nina Souza" });
});
