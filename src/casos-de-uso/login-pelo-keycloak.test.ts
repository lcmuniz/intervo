import { eq } from "drizzle-orm";
import { expect, test } from "vitest";
import { usuarios } from "@/db/esquema";
import { atores, SENHA } from "../../testes/atores";
import { contextoDeTeste } from "../../testes/contexto";
import { entrar, entrarPeloKeycloak, usuarioDaSessao } from "./acesso";
import { trocarMinhaSenha } from "./conta";
import { organizacaoInicial } from "./organizacoes";
import type { Contexto } from "./contexto";
import { confirmarAtivacao, prepararAtivacao } from "./duas-etapas";
import { codigoTotp, deBase32, PASSO_DO_TOTP_MS } from "./segredos";
import {
  convidarUsuario,
  definirSenhaComToken,
  desativarUsuario,
  editarUsuario,
  listarUsuarios,
  pedirRedefinicaoDeSenha,
} from "./usuarios";

const { ctx, enviados } = contextoDeTeste();
const { administrador, desenvolvedor } = atores(ctx, enviados);
const comKeycloak: Contexto = { ...ctx, loginPeloKeycloak: true };

const entrarCom = (email: string, emailVerificado = true) =>
  entrarPeloKeycloak(comKeycloak, { email, emailVerificado });

test("quem o Keycloak autentica entra com o papel que tem no Intervo", async () => {
  const davi = await desenvolvedor("Davi");
  const sessao = await entrarCom(" Davi@Exemplo.com");
  expect(await usuarioDaSessao(comKeycloak, sessao.token)).toEqual(davi);
});

test("sem cadastro, desativado, Solicitante externo e e-mail não verificado são recusados", async () => {
  const ana = await administrador();
  const davi = await desenvolvedor("Davi");
  await ctx.db.insert(usuarios).values({ organizacaoId: (await organizacaoInicial(ctx)).id, email: "eva@exemplo.com", username: "eva", nome: "Eva", papel: "externo" });

  await expect(entrarCom(davi.email, false)).rejects.toMatchObject({ motivo: "email-nao-verificado" });
  await desativarUsuario(ctx, ana, davi.id);
  for (const email of ["ninguem@exemplo.com", "", davi.email, "eva@exemplo.com"]) {
    await expect(entrarCom(email)).rejects.toMatchObject({ motivo: "sem-acesso" });
  }
  // nenhuma conta nasce do login
  expect(await ctx.db.select().from(usuarios).where(eq(usuarios.email, "ninguem@exemplo.com"))).toEqual([]);
});

test("quem ligou as duas etapas informa o código também depois do Keycloak", async () => {
  const davi = await desenvolvedor("Davi");
  const { chave } = await prepararAtivacao(ctx, davi);
  await confirmarAtivacao(ctx, davi, codigoTotp(deBase32(chave), Math.floor(ctx.agora().getTime() / PASSO_DO_TOTP_MS)));

  const sessao = await entrarCom(davi.email);
  expect(sessao.aguardaCodigo).toBe(true);
  expect(await usuarioDaSessao(comKeycloak, sessao.token)).toBeNull();
});

test("com o Keycloak, nenhum caminho de senha funciona", async () => {
  const davi = await desenvolvedor("Davi");
  for (const tentativa of [
    entrar(comKeycloak, { email: davi.email, senha: SENHA }),
    pedirRedefinicaoDeSenha(comKeycloak, { email: davi.email }),
    definirSenhaComToken(comKeycloak, { token: "qualquer", senha: SENHA }),
    trocarMinhaSenha(comKeycloak, davi, { senhaAtual: SENHA, novaSenha: "outra-senha", tokenDaSessao: "" }),
  ]) {
    await expect(tentativa).rejects.toThrow(/não usa senha própria/);
  }
});

test("a pessoa convidada já pode entrar, sem link de senha, e convidar de novo não muda o papel dela", async () => {
  const ana = await administrador();
  const bia = { email: "bia@exemplo.com", nome: "Bia", papel: "administrador" as const };
  await convidarUsuario(comKeycloak, ana, bia);

  expect(enviados.at(-1)!.texto).toContain("https://intervo.teste/entrar");
  expect(enviados.at(-1)!.texto).not.toContain("definir-senha");
  expect((await listarUsuarios(comKeycloak, ana)).find((u) => u.email === bia.email)?.situacao).toBe("ativo");
  expect((await entrarCom(bia.email)).aguardaCodigo).toBe(false);
  await expect(convidarUsuario(comKeycloak, ana, { ...bia, papel: "negocio" })).rejects.toThrow(/Já existe/);
  // Bia não tem senha, mas entra: conta como outro Administrador
  await editarUsuario(comKeycloak, ana, ana.id, { ...ana, papel: "gerente" });
});
